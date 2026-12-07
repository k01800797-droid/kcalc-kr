import { RETIREMENT_TAX, INCOME_TAX_BRACKETS, INCOME_TAX_META, LOCAL_INCOME_TAX_RATE } from '../data/rates.js?v=2026-12-07';
import { progressiveTax } from '../lib/tax.js?v=2026-12-07';
import { won, comma } from '../lib/money.js?v=2026-12-07';

/** 근속연수공제 (소득세법 제48조) */
export function serviceYearDeduction(years) {
  const b = RETIREMENT_TAX.serviceYearBrackets.find((x) => years <= x.upTo);
  return b.base + b.perYear * (years - b.from);
}

/** 환산급여공제 */
export function convertedSalaryDeduction(converted) {
  const b = RETIREMENT_TAX.convertedBrackets.find((x) => converted <= x.upTo);
  return won(b.base + (converted - b.from) * b.rate);
}

/**
 * 퇴직소득세.
 *
 * 연분연승(年分年乘): 근속연수로 나눠 1년치로 환산 → 세율 적용 → 다시 근속연수를 곱한다.
 * 세율은 반드시 **환산급여 과세표준**에 적용해야 한다. 순서를 바꾸면 누진구간이
 * 달라져 틀린 값이 나온다.
 */
export function computeRetirementTax({ severancePay, years }) {
  const pay = Math.max(0, severancePay || 0);
  // 1년 미만 단수는 1년으로 절상
  const effectiveYears = Math.max(1, Math.ceil(years || 1));

  const deduction = serviceYearDeduction(effectiveYears);
  // 퇴직소득금액이 공제보다 적으면 공제액을 퇴직소득금액까지만 인정 → 과세표준 0
  const afterDeduction = Math.max(0, pay - deduction);

  const convertedSalary = won((afterDeduction / effectiveYears) * 12);
  const convertedDeduction = convertedSalaryDeduction(convertedSalary);
  const taxBase = Math.max(0, convertedSalary - convertedDeduction);

  const convertedTax = progressiveTax(taxBase, INCOME_TAX_BRACKETS);
  const incomeTax = won((convertedTax / 12) * effectiveYears);
  const localTax = won(incomeTax * LOCAL_INCOME_TAX_RATE);
  const totalTax = incomeTax + localTax;

  return {
    effectiveYears,
    serviceYearDeduction: deduction,
    afterDeduction,
    convertedSalary,
    convertedDeduction,
    taxBase,
    convertedTax,
    incomeTax,
    localTax,
    totalTax,
    netReceived: pay - totalTax,
    effectiveRate: pay > 0 ? totalTax / pay : 0,
  };
}

export default {
  slug: 'retirement-tax',
  category: '급여·노동',
  title: '퇴직소득세 계산기 — 퇴직금에서 떼는 세금과 실수령액',
  h1: '퇴직소득세 계산기',
  summary:
    '퇴직금과 근속연수를 넣으면 근속연수공제·환산급여공제를 적용해 퇴직소득세와 실수령액을 계산합니다. 근속이 짧을수록 세금이 급등하는 이유까지 보여줍니다.',
  keywords: ['퇴직소득세 계산기', '퇴직금 세금', '근속연수공제', '환산급여공제', '퇴직금 실수령액'],
  featured: true,

  inputs: [
    {
      name: 'severancePay',
      label: '퇴직금 (세전)',
      type: 'number',
      unit: '원',
      default: 50_000_000,
      min: 0,
      step: 1_000_000,
      hint: '퇴직금 계산기로 먼저 금액을 구한 뒤 넣으세요.',
    },
    {
      name: 'years',
      label: '근속연수',
      type: 'number',
      unit: '년',
      default: 10,
      min: 1,
      max: 45,
      step: 1,
      hint: '1년 미만 단수는 1년으로 올려서 계산합니다.',
    },
  ],

  compute(v) {
    const r = computeRetirementTax(v);

    return {
      ...r,
      headline: [
        { label: '실수령 퇴직금', value: r.netReceived, unit: '원', primary: true },
        { label: '퇴직소득세', value: r.incomeTax, unit: '원' },
        { label: '지방소득세', value: r.localTax, unit: '원' },
        { label: '실효세율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      breakdown: {
        title: '퇴직금에서 세금이 차지하는 몫',
        segments: [
          { label: '실수령 퇴직금', value: r.netReceived },
          { label: '퇴직소득세', value: r.incomeTax },
          { label: '지방소득세', value: r.localTax },
        ],
      },
      steps: [
        { label: '퇴직소득금액', value: v.severancePay, formula: '퇴직급여액 − 비과세소득' },
        {
          label: '− 근속연수공제',
          value: -r.serviceYearDeduction,
          formula:
            r.effectiveYears <= 5
              ? `100만원 × ${r.effectiveYears}년`
              : r.effectiveYears <= 10
                ? `500만 + 200만 × (${r.effectiveYears} − 5)`
                : r.effectiveYears <= 20
                  ? `1,500만 + 250만 × (${r.effectiveYears} − 10)`
                  : `4,000만 + 300만 × (${r.effectiveYears} − 20)`,
          note: '오래 다닐수록 공제가 커집니다.',
          source: RETIREMENT_TAX,
        },
        {
          label: '환산급여',
          value: r.convertedSalary,
          formula: `${comma(r.afterDeduction)}원 ÷ ${r.effectiveYears}년 × 12`,
          note: '퇴직금을 1년치 급여 수준으로 환산합니다. 여기가 퇴직소득세의 핵심입니다 — 근속이 짧으면 이 값이 커져 높은 세율 구간에 걸립니다.',
          highlight: true,
        },
        {
          label: '− 환산급여공제',
          value: -r.convertedDeduction,
          formula:
            r.convertedSalary <= 8_000_000
              ? '800만원 이하는 전액 공제'
              : r.convertedSalary <= 70_000_000
                ? '800만 + 초과분 × 60%'
                : r.convertedSalary <= 100_000_000
                  ? '4,520만 + 초과분 × 55%'
                  : r.convertedSalary <= 300_000_000
                    ? '6,170만 + 초과분 × 45%'
                    : '1억5,170만 + 초과분 × 35%',
        },
        { label: '= 과세표준', value: r.taxBase, highlight: true },
        {
          label: '환산산출세액',
          value: r.convertedTax,
          formula: '과세표준 × 기본세율 − 누진공제',
          note: '세율은 환산급여 기준으로 적용합니다. 퇴직금 전체에 바로 세율을 매기지 않습니다.',
          source: INCOME_TAX_META,
        },
        {
          label: '퇴직소득세',
          value: r.incomeTax,
          formula: `${comma(r.convertedTax)}원 ÷ 12 × ${r.effectiveYears}년`,
          note: '환산했던 것을 다시 근속연수만큼 되돌립니다(연분연승).',
          highlight: true,
        },
        { label: '지방소득세', value: r.localTax, formula: '퇴직소득세 × 10%' },
        {
          label: '실수령 퇴직금',
          value: r.netReceived,
          formula: `${comma(v.severancePay)}원 − 세금 ${comma(r.totalTax)}원`,
          highlight: true,
        },
      ],
      notes: [
        '퇴직소득세는 <strong>다른 소득과 합산하지 않고 따로 과세</strong>합니다(분류과세). 연말정산이나 종합소득세 신고에 넣지 않습니다.',
        '<strong>퇴직연금(IRP)으로 받으면 세금이 이연됩니다.</strong> 일시금으로 받지 않고 IRP 계좌로 이체하면 당장 내지 않고, 나중에 연금으로 수령할 때 퇴직소득세의 60~70%만 냅니다(연금소득세).',
        '근속 1년 미만이면 법정 퇴직금 지급 대상이 아닙니다. 이 계산기는 1년 이상을 전제로 합니다.',
        '임원 퇴직금은 별도의 한도 규정이 있어 초과분이 근로소득으로 과세될 수 있습니다. 반영하지 않았습니다.',
      ],
    };
  },

  faq: [
    {
      q: '퇴직금 세금이 왜 이렇게 적은가요?',
      a: '퇴직소득세는 <b>연분연승</b> 구조이기 때문입니다. 퇴직금을 근속연수로 나눠 1년치로 환산한 다음 세율을 적용하고, 그 결과에 다시 근속연수를 곱합니다. 오래 모은 돈을 한 해에 받았다고 높은 누진세율을 맞지 않도록 설계된 것입니다. 5,000만원을 10년 근속으로 받으면 세금은 74만 8천원(실효세율 1.5%)에 불과합니다.',
    },
    {
      q: '근속연수가 짧으면 세금이 얼마나 늘어나나요?',
      a: '많이 늘어납니다. 같은 5,000만원이라도 근속 10년이면 환산급여가 4,200만원이지만, 근속 3년이면 1억 8,800만원이 되어 훨씬 높은 세율 구간에 걸립니다. 세금은 74만원에서 400만원대로 5배 넘게 뜁니다.',
    },
    {
      q: 'IRP로 받으면 정말 유리한가요?',
      a: '당장은 세금을 내지 않고 이연됩니다. 나중에 만 55세 이후 연금으로 나눠 받으면 원래 퇴직소득세의 70%(수령 10년 초과분은 60%)만 냅니다. 다만 중도에 일시금으로 빼면 이연됐던 퇴직소득세를 그대로 내야 합니다.',
    },
    {
      q: '퇴직소득세는 언제 내나요?',
      a: '회사가 퇴직금을 지급할 때 원천징수합니다. 따로 신고할 필요가 없고, 연말정산이나 5월 종합소득세 신고에도 포함하지 않습니다.',
    },
  ],

  related: ['severance', 'salary', 'unemployment'],
};
