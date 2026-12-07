import {
  FREELANCE_WITHHOLDING,
  SIMPLE_EXPENSE_RATE,
  BUSINESS_STANDARD_TAX_CREDIT,
  BASIC_DEDUCTION_RULE,
  INCOME_TAX_BRACKETS,
  INCOME_TAX_META,
  LOCAL_INCOME_TAX_RATE,
} from '../data/rates.js?v=2026-12-07';
import { progressiveTax } from '../lib/tax.js?v=2026-12-07';
import { comma } from '../lib/money.js?v=2026-12-07';

/**
 * 사업소득 원천징수 3.3%
 *   소득세 3% + 개인지방소득세(소득세의 10% = 0.3%)
 * 실제 지급할 때는 원 단위 절사 후 지방소득세를 다시 계산한다.
 */
export function withholdFreelance(gross) {
  const g = Math.max(0, Math.round(gross || 0));
  const incomeTax = Math.floor(g * FREELANCE_WITHHOLDING.incomeTaxRate);
  const localTax = Math.floor(incomeTax * FREELANCE_WITHHOLDING.localRateOfIncomeTax);
  const total = incomeTax + localTax;
  return { gross: g, incomeTax, localTax, total, net: g - total };
}

/**
 * 원하는 실수령액에서 세전 청구액을 역산한다.
 * 절사 때문에 단순 나눗셈으로는 1원이 어긋날 수 있어, 조건을 만족하는 가장 작은 금액을 찾는다.
 */
export function grossFromNet(desiredNet) {
  const target = Math.max(0, Math.round(desiredNet || 0));
  if (target === 0) return 0;

  let g = Math.ceil(target / (1 - FREELANCE_WITHHOLDING.totalRate));
  while (withholdFreelance(g).net < target) g += 1;
  while (g > 0 && withholdFreelance(g - 1).net >= target) g -= 1;
  return g;
}

/**
 * 5월 종합소득세 참고 계산 (사업소득만 있는 인적용역 프리랜서).
 *
 * 장부 없이 신고할 때 쓰는 단순경비율로 필요경비를 추정한다.
 * 인적용역(업종코드 940xxx)은 수입 4천만원까지 기본율, 넘는 부분은 초과율을 쓴다.
 * 소득공제는 본인 기본공제만, 세액공제는 사업소득자 표준세액공제 7만원만 반영했다.
 */
export function simulateAnnualTax({
  annualIncome = 0,
  baseRatePct = SIMPLE_EXPENSE_RATE.example.baseRate * 100,
  excessRatePct = SIMPLE_EXPENSE_RATE.example.excessRate * 100,
  dependents = 1,
}) {
  const income = Math.max(0, annualIncome);
  const threshold = SIMPLE_EXPENSE_RATE.excessThreshold;
  const baseRate = Math.min(Math.max(baseRatePct, 0), 100) / 100;
  const excessRate = Math.min(Math.max(excessRatePct, 0), 100) / 100;

  const withinThreshold = Math.min(income, threshold);
  const overThreshold = Math.max(0, income - threshold);
  const expense = Math.round(withinThreshold * baseRate + overThreshold * excessRate);
  const businessIncome = Math.max(0, income - expense);

  const basicDeduction = BASIC_DEDUCTION_RULE.perPerson * Math.max(1, Math.floor(dependents || 1));
  const taxBase = Math.max(0, businessIncome - basicDeduction);

  const computedTax = progressiveTax(taxBase, INCOME_TAX_BRACKETS);
  const standardCredit = Math.min(BUSINESS_STANDARD_TAX_CREDIT.amount, computedTax);
  const decidedTax = Math.max(0, computedTax - standardCredit);
  const localTax = Math.floor(decidedTax * LOCAL_INCOME_TAX_RATE);

  // 기납부: 3.3% 중 소득세 3% 와 그 10% 지방소득세
  const prepaidIncomeTax = Math.floor(income * FREELANCE_WITHHOLDING.incomeTaxRate);
  const prepaidLocalTax = Math.floor(prepaidIncomeTax * FREELANCE_WITHHOLDING.localRateOfIncomeTax);
  const prepaid = prepaidIncomeTax + prepaidLocalTax;

  const due = decidedTax + localTax;

  return {
    income,
    expense,
    businessIncome,
    basicDeduction,
    taxBase,
    computedTax,
    standardCredit,
    decidedTax,
    localTax,
    due,
    prepaid,
    prepaidIncomeTax,
    prepaidLocalTax,
    refund: prepaid - due,
    effectiveRate: income > 0 ? due / income : 0,
  };
}

export default {
  slug: 'freelancer-tax',
  category: '세금',
  title: '프리랜서 3.3% 실수령액 계산기 — 원천징수 후 얼마 받나, 5월에 환급될까',
  h1: '프리랜서 3.3% 실수령·환급 계산기',
  summary:
    '세전 계약금액에서 사업소득 원천징수 3.3%를 뗀 실수령액을 계산하고, 원하는 실수령액에서 세전 청구액을 역산합니다. 연간 수입 기준으로 5월 종합소득세 환급·추납도 참고 계산합니다.',
  keywords: [
    '프리랜서 3.3% 계산기',
    '사업소득 원천징수',
    '3.3 실수령액',
    '프리랜서 종합소득세 환급',
    '용역비 세금 계산',
  ],
  featured: true,

  inputs: [
    {
      name: 'mode',
      label: '계산 방향',
      type: 'select',
      default: 'net',
      options: [
        { value: 'net', label: '세전 계약금액 → 실수령액' },
        { value: 'reverse', label: '원하는 실수령액 → 세전 청구액' },
      ],
    },
    {
      name: 'grossAmount',
      label: '세전 계약금액 (월)',
      type: 'number',
      unit: '원',
      default: 3_000_000,
      min: 0,
      step: 100_000,
      hint: '세금계산서·용역계약에 적힌 금액입니다.',
    },
    {
      name: 'desiredNet',
      label: '원하는 실수령액 (월)',
      type: 'number',
      unit: '원',
      default: 2_901_000,
      min: 0,
      step: 100_000,
      hint: '위에서 "원하는 실수령액 → 세전 청구액"을 골랐을 때만 씁니다.',
    },
    {
      name: 'annualIncome',
      label: '연간 수입 (세전)',
      type: 'number',
      unit: '원',
      default: 36_000_000,
      min: 0,
      step: 1_000_000,
      advanced: true,
      hint: '5월 종합소득세 참고 계산에 씁니다. 월 계약금액 × 12를 넣으면 됩니다.',
    },
    {
      name: 'baseRatePct',
      label: '단순경비율 (4천만원까지)',
      type: 'number',
      unit: '%',
      default: 64.1,
      min: 0,
      max: 100,
      step: 0.1,
      advanced: true,
      hint: '국세청 고시 업종별 값. 기본값 64.1%는 인적용역(940909) 2025년 귀속 예시입니다.',
    },
    {
      name: 'excessRatePct',
      label: '단순경비율 (4천만원 초과분)',
      type: 'number',
      unit: '%',
      default: 49.7,
      min: 0,
      max: 100,
      step: 0.1,
      advanced: true,
      hint: '인적용역은 수입 4천만원을 넘는 부분에 낮은 초과율을 씁니다.',
    },
    {
      name: 'dependents',
      label: '기본공제 인원 (본인 포함)',
      type: 'number',
      unit: '명',
      default: 1,
      min: 1,
      max: 10,
      step: 1,
      advanced: true,
      hint: '본인 1명은 150만원. 배우자·자녀 등 부양가족이 있으면 늘리세요.',
    },
  ],

  compute(v) {
    const reverse = v.mode === 'reverse';
    const gross = reverse ? grossFromNet(v.desiredNet) : Math.max(0, Math.round(v.grossAmount || 0));
    const w = withholdFreelance(gross);
    const annual = simulateAnnualTax({
      annualIncome: v.annualIncome,
      baseRatePct: v.baseRatePct,
      excessRatePct: v.excessRatePct,
      dependents: v.dependents,
    });

    const refundLabel = annual.refund >= 0 ? '5월 예상 환급' : '5월 예상 추납';

    return {
      ...w,
      annual,
      headline: [
        { label: '실수령액 (월)', value: w.net, unit: '원', primary: true },
        { label: '원천징수 3.3%', value: w.total, unit: '원' },
        { label: reverse ? '세전 청구액 (월)' : '세전 계약금액 (월)', value: gross, unit: '원' },
        {
          label: refundLabel,
          value: Math.abs(annual.refund),
          unit: '원',
        },
      ],
      breakdown: {
        title: '세전 계약금액이 어디로 가는가',
        segments: [
          { label: '실수령', value: w.net },
          { label: '소득세 3%', value: w.incomeTax },
          { label: '지방소득세', value: w.localTax },
        ],
      },
      steps: [
        {
          label: '세전 계약금액',
          value: gross,
          section: '원천징수 3.3%',
          formula: reverse
            ? `원하는 실수령액 ${comma(v.desiredNet)}원 ÷ (1 − 3.3%) → 절사 보정`
            : '계약서·세금계산서 금액',
          note: reverse
            ? '원 단위 절사 때문에 단순히 나누기만 하면 1원이 모자랄 수 있어, 실수령액이 목표 이상이 되는 가장 작은 금액을 찾았습니다.'
            : undefined,
          highlight: true,
        },
        {
          label: '소득세 (3%)',
          value: w.incomeTax,
          section: '원천징수 3.3%',
          formula: `${comma(gross)}원 × 3%`,
          source: FREELANCE_WITHHOLDING,
        },
        {
          label: '개인지방소득세',
          value: w.localTax,
          section: '원천징수 3.3%',
          formula: `소득세 ${comma(w.incomeTax)}원 × 10%`,
          note: '소득세의 10%라서 결과적으로 계약금액의 0.3%가 됩니다.',
          source: FREELANCE_WITHHOLDING,
        },
        {
          label: '실수령액',
          value: w.net,
          section: '원천징수 3.3%',
          formula: `${comma(gross)}원 − ${comma(w.total)}원`,
          highlight: true,
        },
        {
          label: '필요경비 (단순경비율)',
          value: annual.expense,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `${comma(Math.min(annual.income, SIMPLE_EXPENSE_RATE.excessThreshold))}원 × ${v.baseRatePct}% + ${comma(Math.max(0, annual.income - SIMPLE_EXPENSE_RATE.excessThreshold))}원 × ${v.excessRatePct}%`,
          note: '장부 없이 신고할 때 쓰는 추정 경비입니다. 업종별 단순경비율은 국세청 고시를 확인하세요.',
          source: SIMPLE_EXPENSE_RATE,
        },
        {
          label: '사업소득금액',
          value: annual.businessIncome,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `수입 ${comma(annual.income)}원 − 필요경비 ${comma(annual.expense)}원`,
        },
        {
          label: '소득공제 (기본공제)',
          value: annual.basicDeduction,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `150만원 × ${Math.max(1, Math.floor(v.dependents || 1))}명`,
          source: BASIC_DEDUCTION_RULE,
        },
        {
          label: '과세표준',
          value: annual.taxBase,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `${comma(annual.businessIncome)}원 − ${comma(annual.basicDeduction)}원`,
        },
        {
          label: '산출세액',
          value: annual.computedTax,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `과세표준 ${comma(annual.taxBase)}원 × 기본세율 − 누진공제`,
          source: INCOME_TAX_META,
        },
        {
          label: '표준세액공제',
          value: annual.standardCredit,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: '사업소득자 7만원 (산출세액 한도)',
          note: '보험료·의료비·연금계좌 같은 특별세액공제를 신청하면 7만원 대신 그 금액이 적용됩니다. 이 계산기는 표준세액공제만 넣었습니다.',
          source: BUSINESS_STANDARD_TAX_CREDIT,
        },
        {
          label: '결정세액 + 지방소득세',
          value: annual.due,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `${comma(annual.decidedTax)}원 + ${comma(annual.localTax)}원 (지방소득세 10%)`,
          highlight: true,
        },
        {
          label: '기납부 원천징수 (3.3%)',
          value: annual.prepaid,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula: `${comma(annual.prepaidIncomeTax)}원 + ${comma(annual.prepaidLocalTax)}원`,
        },
        {
          label: refundLabel,
          value: annual.refund,
          section: `5월 종합소득세 참고 (연 수입 ${comma(annual.income)}원)`,
          formula:
            annual.refund >= 0
              ? `기납부 ${comma(annual.prepaid)}원 − 결정세액 ${comma(annual.due)}원`
              : `결정세액 ${comma(annual.due)}원 − 기납부 ${comma(annual.prepaid)}원`,
          note:
            annual.refund >= 0
              ? '미리 낸 3.3%가 실제 세금보다 많아 5월에 돌려받는 금액입니다.'
              : '미리 낸 3.3%보다 실제 세금이 많아 5월에 더 내는 금액입니다.',
          highlight: true,
        },
      ],
      notes: [
        '3.3%는 <strong>사업소득</strong> 원천징수입니다. 근로계약을 맺고 일하는 아르바이트(근로소득)에는 적용되지 않습니다.',
        '3.3%를 뗐다고 세금이 끝나는 것이 아닙니다. 다음 해 5월에 <strong>종합소득세 신고</strong>를 해야 하고, 그때 실제 세금이 정해집니다. 신고하지 않으면 무신고 가산세가 붙습니다.',
        '위 5월 계산은 <strong>참고용</strong>입니다. 실제로는 장부 기장, 노란우산·연금저축 공제, 부양가족, 다른 소득, 감면에 따라 크게 달라집니다.',
        '단순경비율은 업종마다 다르고 해마다 국세청이 새로 고시합니다. 기본값은 인적용역(940909)의 2025년 귀속 값이며, 2026년 귀속 고시는 2027년 3월에 나옵니다.',
        '직전 연도 수입이 일정 기준을 넘으면 단순경비율을 쓸 수 없고 장부를 갖춰야 합니다. 인적용역은 직전 연도 3,600만원, 그 밖 업종은 2,400만~6,000만원이 기준입니다.',
      ],
    };
  },

  faq: [
    {
      q: '3.3%는 어떻게 3%와 0.3%로 나뉘나요?',
      a: '소득세 3%를 떼고, 그 소득세의 10%인 개인지방소득세 0.3%를 함께 뗍니다. 합쳐서 계약금액의 3.3%입니다. 세전 300만원이면 9만 9,000원이 빠지고 290만 1,000원을 받습니다.',
    },
    {
      q: '3.3%를 뗐는데 왜 5월에 또 신고하나요?',
      a: '3.3%는 미리 내는 돈(원천징수)일 뿐입니다. 1년치 수입과 경비를 모아 실제 세금을 계산하고, 미리 낸 세금과 차액을 정산합니다. 실제 세금이 적으면 환급, 많으면 추납입니다.',
    },
    {
      q: '프리랜서도 4대보험에 가입해야 하나요?',
      a: '근로자가 아니라 사업소득자이므로 사업장 4대보험 대상은 아닙니다. 대신 지역가입자로 건강보험료를 내고, 국민연금은 소득이 있으면 가입 대상이 됩니다. 소득이 없다는 이유로 건강보험료가 0원이 되지는 않습니다.',
    },
    {
      q: '원하는 실수령액에서 세전 금액을 구할 때 왜 1원이 다르나요?',
      a: '원천징수는 원 단위로 절사하기 때문입니다. 290만 1,000원을 받으려면 300만원을 청구해야 하고, 단순히 0.967로 나눈 값(2,999,xxx원)으로는 1원이 모자랄 수 있습니다. 이 계산기는 목표를 만족하는 가장 작은 세전 금액을 찾습니다.',
    },
  ],

  related: ['part-time-pay', 'pension-tax', 'year-end'],
};
