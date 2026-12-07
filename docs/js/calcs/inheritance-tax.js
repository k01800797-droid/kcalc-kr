import { INHERITANCE_TAX, GIFT_TAX_BRACKETS } from '../data/rates.js?v=204412d2dc';
import { progressiveTax } from '../lib/tax.js?v=204412d2dc';
import { won, comma } from '../lib/money.js?v=204412d2dc';

/**
 * 상속세 (상속세 및 증여세법) — 현행 유산세 방식.
 *
 * 2026년 8월 현재 유산취득세 전환은 국회 미통과다. 2024년 개편안(자녀공제 5억 등)도
 * 국회에서 부결되어 시행되지 않았다. 검색하면 그 값이 많이 잡히니 주의할 것.
 *
 * 배우자 법정상속지분: 배우자 1.5, 자녀 각 1.
 */
export function computeInheritance({
  estate,
  hasSpouse = false,
  spouseInherited = 0,
  children = 0,
  financialAssets = 0,
  debts = 0,
  filedOnTime = true,
}) {
  const netEstate = Math.max(0, estate - debts);

  // --- 일괄공제: max(기초공제 2억 + 인적공제, 5억) ---
  const personalDeductions = INHERITANCE_TAX.childDeduction * Math.max(0, children);
  const itemized = INHERITANCE_TAX.basicDeduction + personalDeductions;
  const lumpSumDeduction = Math.max(itemized, INHERITANCE_TAX.lumpSumDeduction);

  // --- 배우자상속공제 ---
  // 한도 = 상속재산 × 배우자 법정상속지분. 최소 5억 보장, 최대 30억.
  let spouseDeduction = 0;
  let spouseShare = 0;
  if (hasSpouse) {
    spouseShare = 1.5 / (1.5 + Math.max(0, children));
    const limit = netEstate * spouseShare;
    spouseDeduction = Math.max(
      INHERITANCE_TAX.spouse.minimum,
      Math.min(spouseInherited, limit, INHERITANCE_TAX.spouse.maximum),
    );
    spouseDeduction = Math.min(spouseDeduction, INHERITANCE_TAX.spouse.maximum);
  }

  // --- 금융재산상속공제 ---
  const net = Math.max(0, financialAssets);
  let financialDeduction = 0;
  if (net > 0) {
    financialDeduction =
      net <= INHERITANCE_TAX.financial.smallThreshold
        ? net
        : Math.min(
            Math.max(won(net * INHERITANCE_TAX.financial.rate), INHERITANCE_TAX.financial.smallThreshold),
            INHERITANCE_TAX.financial.cap,
          );
  }

  const totalDeduction = lumpSumDeduction + spouseDeduction + financialDeduction;
  const taxBase = Math.max(0, netEstate - totalDeduction);
  const computedTax = progressiveTax(taxBase, GIFT_TAX_BRACKETS);
  const filingCredit = filedOnTime ? won(computedTax * INHERITANCE_TAX.filingCreditRate) : 0;
  const finalTax = computedTax - filingCredit;

  return {
    netEstate,
    itemized,
    lumpSumDeduction,
    spouseDeduction,
    spouseShare,
    financialDeduction,
    totalDeduction,
    taxBase,
    computedTax,
    filingCredit,
    finalTax,
    effectiveRate: estate > 0 ? finalTax / estate : 0,
    netReceived: netEstate - finalTax,
  };
}

export default {
  slug: 'inheritance-tax',
  category: '세금',
  title: '상속세 계산기 — 일괄공제·배우자공제 반영 실제 납부액',
  h1: '상속세 계산기',
  summary:
    '상속재산과 가족관계를 넣으면 일괄공제·배우자상속공제·금융재산공제를 적용해 실제 납부할 상속세를 계산합니다.',
  keywords: ['상속세 계산기', '상속세 면제 한도', '배우자 상속공제', '일괄공제 5억', '상속세율'],
  featured: true,

  inputs: [
    {
      name: 'estate',
      label: '상속재산 총액',
      type: 'number',
      unit: '원',
      default: 1_500_000_000,
      min: 0,
      step: 100_000_000,
    },
    {
      name: 'debts',
      label: '피상속인의 채무·장례비',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 10_000_000,
      hint: '상속재산에서 빼는 금액입니다.',
    },
    {
      name: 'hasSpouse',
      label: '배우자가 있다',
      type: 'checkbox',
      default: true,
    },
    {
      name: 'spouseInherited',
      label: '배우자가 실제 상속받는 금액',
      type: 'number',
      unit: '원',
      default: 500_000_000,
      min: 0,
      step: 100_000_000,
      hint: '5억원 미만이어도 최소 5억원은 공제됩니다.',
    },
    {
      name: 'children',
      label: '자녀 수',
      type: 'number',
      unit: '명',
      default: 2,
      min: 0,
      max: 10,
      step: 1,
    },
    {
      name: 'financialAssets',
      label: '순금융재산 (예금·주식 등)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 10_000_000,
      hint: '금융재산에서 금융채무를 뺀 금액. 추가로 공제됩니다.',
    },
    {
      name: 'filedOnTime',
      label: '기한 내 신고 (3% 세액공제)',
      type: 'checkbox',
      default: true,
      hint: '상속개시일이 속한 달의 말일부터 6개월 이내.',
    },
  ],

  compute(v) {
    const r = computeInheritance(v);

    return {
      ...r,
      headline: [
        { label: '납부할 상속세', value: r.finalTax, unit: '원', primary: true },
        { label: '총 공제액', value: r.totalDeduction, unit: '원' },
        { label: '과세표준', value: r.taxBase, unit: '원' },
        { label: '실효세율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      breakdown: {
        title: '상속재산 중 실제로 남는 몫',
        segments: [
          { label: '실제 남는 금액', value: r.netReceived },
          { label: '상속세', value: r.finalTax },
        ],
      },
      steps: [
        { label: '상속재산 총액', value: v.estate },
        { label: '− 채무·장례비', value: -(v.debts ?? 0) },
        { label: '= 상속세 과세가액', value: r.netEstate, highlight: true },
        {
          label: '− 일괄공제',
          value: -r.lumpSumDeduction,
          formula: `max(기초공제 2억 + 자녀 ${v.children}명 × 5천만 = ${comma(r.itemized)}원, 일괄공제 5억)`,
          note: '기초공제와 인적공제를 합한 금액이 5억원보다 적으면 5억원을 공제합니다. 대부분의 경우 5억원이 적용됩니다.',
          source: INHERITANCE_TAX,
        },
        {
          label: '− 배우자상속공제',
          value: -r.spouseDeduction,
          formula: v.hasSpouse
            ? `min(실제 상속액, 한도 ${comma(won(r.netEstate * r.spouseShare))}원, 30억) — 최소 5억 보장`
            : '배우자 없음',
          note: v.hasSpouse
            ? `한도는 상속재산 × 배우자 법정상속지분(${(r.spouseShare * 100).toFixed(1)}%)입니다. 배우자가 실제로 상속받지 않아도 5억원은 공제됩니다.`
            : undefined,
        },
        {
          label: '− 금융재산상속공제',
          value: -r.financialDeduction,
          formula:
            v.financialAssets > 0
              ? `순금융재산 ${comma(v.financialAssets)}원 → ${v.financialAssets <= 20_000_000 ? '전액' : '20% (최소 2천만, 한도 2억)'}`
              : '해당 없음',
        },
        { label: '= 과세표준', value: r.taxBase, highlight: true },
        {
          label: '산출세액',
          value: r.computedTax,
          formula: '과세표준 × 세율 − 누진공제 (10%~50% 5단계)',
          note: '상속세와 증여세는 세율표가 같습니다.',
        },
        {
          label: '− 신고세액공제',
          value: -r.filingCredit,
          formula: v.filedOnTime ? '산출세액 × 3%' : '기한 내 신고하지 않아 공제 없음',
        },
        { label: '= 납부할 상속세', value: r.finalTax, highlight: true },
      ],
      notes: [
        '<strong>유산취득세 전환은 아직 시행되지 않았습니다.</strong> 2026년 8월 현재 국회 미통과이며, 정부 목표 시행일은 2028년입니다. 이 계산기는 현행 유산세 방식(피상속인의 전체 재산에 과세)으로 계산합니다.',
        '2024년에 논의된 <strong>자녀공제 5억원 개편안은 국회에서 부결</strong>되어 시행되지 않았습니다. 자녀공제는 여전히 1명당 5,000만원입니다.',
        '반영하지 않은 공제: <strong>동거주택상속공제</strong>(주택가액 100%, 한도 6억), 미성년자·연로자·장애인 공제, 재해손실공제. 해당된다면 실제 세금은 이보다 적습니다.',
        '배우자상속공제를 받으려면 <strong>신고기한 다음날부터 9개월 이내에 재산 분할을 마치고 등기·신고</strong>해야 합니다. 분할하지 않으면 5억원만 공제됩니다.',
        '상속인이 피상속인의 자녀가 아닌 직계비속(손자녀 등)이면 <strong>세대생략 할증 30%</strong>가 붙습니다. 이 계산기에는 반영돼 있지 않습니다.',
      ],
    };
  },

  faq: [
    {
      q: '상속재산이 얼마부터 세금이 나오나요?',
      a: '배우자와 자녀가 있으면 일괄공제 5억원 + 배우자공제 최소 5억원 = <b>10억원까지는 세금이 없습니다.</b> 배우자가 없고 자녀만 있으면 일괄공제 5억원까지입니다. 여기에 금융재산공제(최대 2억)와 동거주택공제(최대 6억)가 더해질 수 있습니다.',
    },
    {
      q: '2026년에 상속세가 바뀌었나요?',
      a: '아닙니다. 유산취득세 전환은 국회 미통과 상태이고, 2024년에 발표된 자녀공제 5억원 개편안도 국회에서 부결됐습니다. 검색하면 개편안 수치가 많이 나오는데 <b>시행된 것이 아니니 주의하세요.</b> 현행은 기존과 동일합니다.',
    },
    {
      q: '배우자공제 한도는 어떻게 정해지나요?',
      a: '상속재산 × 배우자의 법정상속지분이 한도이고, 최대 30억원입니다. 배우자 법정상속지분은 자녀 수에 따라 달라집니다(배우자 1.5 : 자녀 각 1). 자녀가 2명이면 배우자 지분은 1.5/3.5 = 42.9%입니다. 실제 상속받은 금액이 그보다 적으면 적은 쪽이 공제되지만, 최소 5억원은 보장됩니다.',
    },
    {
      q: '상속세는 언제까지 신고하나요?',
      a: '상속개시일(사망일)이 속한 달의 말일부터 6개월 이내입니다. 기한 내 신고하면 산출세액의 3%를 깎아주고, 넘기면 무신고 가산세 20%가 붙습니다.',
    },
  ],

  related: ['gift-tax', 'acquisition-tax'],
};
