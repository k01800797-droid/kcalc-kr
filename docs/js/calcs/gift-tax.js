import {
  GIFT_TAX_BRACKETS,
  GIFT_TAX_META,
  GIFT_DEDUCTIONS,
  MARRIAGE_BIRTH_GIFT_DEDUCTION,
  GIFT_FILING_CREDIT_RATE,
} from '../data/rates.js?v=2026-12-07';
import { progressiveTax } from '../lib/tax.js?v=2026-12-07';
import { won, comma } from '../lib/money.js?v=2026-12-07';

/**
 * 증여재산공제액을 구한다 (상증세법 제53조).
 * 공제 한도는 수증자 기준 10년 합산이므로 이미 쓴 만큼 줄어든다.
 */
export function giftDeduction({ relation, isMinor = false, priorGifts = 0, marriageOrBirth = false }) {
  let base;
  if (relation === 'spouse') base = GIFT_DEDUCTIONS.spouse.amount;
  else if (relation === 'linealAscendant')
    base = isMinor ? GIFT_DEDUCTIONS.linealAscendantMinor.amount : GIFT_DEDUCTIONS.linealAscendant.amount;
  else if (relation === 'linealDescendant') base = GIFT_DEDUCTIONS.linealDescendant.amount;
  else if (relation === 'otherRelative') base = GIFT_DEDUCTIONS.otherRelative.amount;
  else base = GIFT_DEDUCTIONS.other.amount;

  const remaining = Math.max(0, base - priorGifts);
  // 혼인·출산 공제는 일반 공제와 별도로 최대 1억원이 더해진다.
  return remaining + (marriageOrBirth ? MARRIAGE_BIRTH_GIFT_DEDUCTION : 0);
}

export function computeGiftTax({
  amount,
  relation = 'linealAscendant',
  isMinor = false,
  priorGifts = 0,
  marriageOrBirth = false,
  filedOnTime = true,
}) {
  const deduction = giftDeduction({ relation, isMinor, priorGifts, marriageOrBirth });
  const taxBase = Math.max(0, amount - deduction);
  const computedTax = progressiveTax(taxBase, GIFT_TAX_BRACKETS);
  const filingCredit = filedOnTime ? won(computedTax * GIFT_FILING_CREDIT_RATE) : 0;
  const finalTax = computedTax - filingCredit;

  return {
    deduction,
    taxBase,
    computedTax,
    filingCredit,
    finalTax,
    netReceived: amount - finalTax,
    effectiveRate: amount > 0 ? finalTax / amount : 0,
  };
}

export default {
  slug: 'gift-tax',
  category: '세금',
  title: '증여세 계산기 — 증여재산공제·신고세액공제 반영 실제 납부액',
  h1: '증여세 계산기',
  summary:
    '증여 금액과 관계를 넣으면 증여재산공제를 빼고 세율을 적용해 실제 납부할 증여세를 계산합니다. 10년 합산 공제 한도와 혼인·출산 공제까지 반영합니다.',
  keywords: ['증여세 계산기', '증여세 면제 한도', '자녀 증여세', '증여세율', '혼인 증여 공제'],
  featured: true,

  inputs: [
    {
      name: 'amount',
      label: '증여 금액',
      type: 'number',
      unit: '원',
      default: 200_000_000,
      min: 0,
      step: 10_000_000,
    },
    {
      name: 'relation',
      label: '증여자와의 관계',
      type: 'select',
      default: 'linealAscendant',
      options: [
        { value: 'linealAscendant', label: '부모·조부모 → 나 (공제 5천만원)' },
        { value: 'spouse', label: '배우자 (공제 6억원)' },
        { value: 'linealDescendant', label: '자녀 → 부모 (공제 5천만원)' },
        { value: 'otherRelative', label: '기타 친족 (공제 1천만원)' },
        { value: 'other', label: '타인 (공제 없음)' },
      ],
    },
    {
      name: 'isMinor',
      label: '받는 사람이 미성년자',
      type: 'checkbox',
      default: false,
      hint: '만 19세 미만이면 직계존속 공제가 2천만원으로 줄어듭니다.',
    },
    {
      name: 'priorGifts',
      label: '10년 내 이미 증여받은 금액',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 10_000_000,
      hint: '같은 사람에게서 10년 내 받은 금액. 공제 한도가 그만큼 줄어듭니다.',
    },
    {
      name: 'marriageOrBirth',
      label: '혼인·출산 증여 (1억원 추가 공제)',
      type: 'checkbox',
      default: false,
      hint: '혼인신고일 전후 2년 이내 또는 출산일부터 2년 이내의 증여.',
    },
    {
      name: 'filedOnTime',
      label: '기한 내 신고 (3% 세액공제)',
      type: 'checkbox',
      default: true,
      hint: '증여일이 속한 달의 말일부터 3개월 이내에 신고하면 3%를 깎아줍니다.',
    },
  ],

  compute(v) {
    const r = computeGiftTax(v);

    return {
      ...r,
      headline: [
        { label: '납부할 증여세', value: r.finalTax, unit: '원', primary: true },
        { label: '실제 손에 남는 금액', value: r.netReceived, unit: '원' },
        { label: '과세표준', value: r.taxBase, unit: '원' },
        { label: '실효세율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      breakdown: {
        title: '증여받은 돈 중 실제로 남는 몫',
        segments: [
          { label: '실제 남는 금액', value: r.netReceived },
          { label: '증여세', value: r.finalTax },
        ],
      },
      steps: [
        { label: '증여 금액', value: v.amount },
        {
          label: '− 증여재산공제',
          value: -r.deduction,
          formula: [
            v.marriageOrBirth ? '기본공제 + 혼인·출산 공제 1억원' : '기본공제',
            v.priorGifts > 0 ? `(10년 내 사용분 ${comma(v.priorGifts)}원 차감)` : '',
          ]
            .filter(Boolean)
            .join(' '),
          note: '공제 한도는 증여받는 사람 기준으로 10년간 합산합니다.',
        },
        { label: '= 과세표준', value: r.taxBase, highlight: true },
        {
          label: '산출세액',
          value: r.computedTax,
          formula: '과세표준 × 세율 − 누진공제 (10%~50% 5단계)',
          source: GIFT_TAX_META,
        },
        {
          label: '− 신고세액공제',
          value: -r.filingCredit,
          formula: v.filedOnTime ? '산출세액 × 3%' : '기한 내 신고하지 않아 공제 없음',
        },
        { label: '= 납부할 증여세', value: r.finalTax, highlight: true },
      ],
      notes: [
        '증여세는 <strong>받는 사람</strong>이 냅니다. 증여자가 대신 내주면 그 세금도 증여로 보아 다시 과세됩니다.',
        '신고·납부 기한은 증여일이 속한 달의 <strong>말일부터 3개월</strong>입니다. 기한 내 신고하면 3%를 깎아주고, 넘기면 무신고 가산세 20%가 붙습니다.',
        '부동산을 증여하면 증여세와 별도로 <strong>취득세 3.5%</strong>가 붙습니다.',
        '10년마다 공제 한도가 되살아납니다. 자녀에게 5천만원씩 10년 간격으로 나눠 증여하면 세금 없이 넘길 수 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '자녀에게 얼마까지 세금 없이 줄 수 있나요?',
      a: '성년 자녀는 10년간 5,000만원, 미성년 자녀는 2,000만원까지 세금이 없습니다. 혼인신고 전후 2년 이내나 출산 후 2년 이내라면 1억원이 추가되어 최대 1억 5,000만원까지 무세 증여가 가능합니다.',
    },
    {
      q: '왜 10년 단위인가요?',
      a: '한꺼번에 주면 높은 세율을 맞으니 쪼개서 주는 걸 막기 위해, 같은 사람에게서 10년 내 받은 증여를 모두 합산해 과세합니다. 반대로 10년이 지나면 공제 한도가 초기화됩니다.',
    },
    {
      q: '부모가 준 돈을 안 갚는 차용증으로 처리하면 되나요?',
      a: '실제로 이자를 주고받고 원금을 갚은 기록이 없으면 국세청은 증여로 봅니다. 적정이자율(연 4.6%)보다 낮게 빌려주면 그 차액도 증여로 계산합니다. 다만 그 차액이 연 1,000만원 미만이면 과세하지 않습니다.',
    },
    {
      q: '결혼할 때 받은 축의금도 증여세 대상인가요?',
      a: '통상적인 수준의 축의금은 사회통념상 인정되는 금품이라 비과세입니다. 다만 축의금으로 부동산을 사는 등 자산 취득에 쓰면 자금출처 조사 대상이 될 수 있습니다.',
    },
  ],

  related: ['acquisition-tax', 'salary'],
};
