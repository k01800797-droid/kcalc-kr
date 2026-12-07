import {
  NATIONAL_PENSION,
  HEALTH_INSURANCE,
  LONG_TERM_CARE,
  EMPLOYMENT_INSURANCE,
} from '../data/rates.js?v=2026-12-07';
import { won, percent } from '../lib/money.js?v=2026-12-07';

/**
 * 보수월액에서 근로자가 부담하는 4대보험료를 계산한다.
 * 산재보험은 사업주가 전액 부담하므로 근로자 부담분에 없다.
 *
 * @param {number} monthlyIncome 보수월액(비과세 제외, 원)
 */
export function employeePremiums(monthlyIncome) {
  if (!(monthlyIncome > 0)) {
    return { pension: 0, health: 0, longTermCare: 0, employment: 0, total: 0, pensionBase: 0 };
  }

  // 국민연금만 기준소득월액 상·하한이 있다.
  const pensionBase = Math.min(
    Math.max(monthlyIncome, NATIONAL_PENSION.floor),
    NATIONAL_PENSION.ceiling,
  );
  const pension = won(pensionBase * NATIONAL_PENSION.employeeRate);
  const health = won(monthlyIncome * HEALTH_INSURANCE.employeeRate);
  // 장기요양보험료는 소득이 아니라 "건강보험료"에 요율을 곱한다.
  const longTermCare = won(health * LONG_TERM_CARE.rateOfHealthPremium);
  const employment = won(monthlyIncome * EMPLOYMENT_INSURANCE.employeeRate);

  return {
    pensionBase,
    pension,
    health,
    longTermCare,
    employment,
    total: pension + health + longTermCare + employment,
  };
}

export default {
  slug: 'four-insurance',
  category: '급여·노동',
  title: '4대보험 계산기 2026 — 국민연금·건강보험·고용보험 근로자 부담금',
  h1: '4대보험 계산기',
  summary:
    '보수월액을 넣으면 2026년 요율로 국민연금·건강보험·장기요양보험·고용보험 근로자 부담금을 항목별로 계산합니다. 국민연금 9.5% 인상과 기준소득월액 상한 659만원이 반영돼 있습니다.',
  keywords: ['4대보험 계산기', '국민연금 계산', '건강보험료 계산', '고용보험료', '2026 4대보험 요율'],

  inputs: [
    {
      name: 'monthlyIncome',
      label: '보수월액 (비과세 제외 월급)',
      type: 'number',
      unit: '원',
      default: 3_000_000,
      min: 0,
      step: 100_000,
      hint: '식대 등 비과세 수당을 뺀 금액입니다.',
    },
  ],

  compute({ monthlyIncome }) {
    const p = employeePremiums(monthlyIncome);

    return {
      total: p.total,
      headline: [
        { label: '근로자 부담 합계 (월)', value: p.total, unit: '원', primary: true },
        { label: '연간 부담액', value: p.total * 12, unit: '원' },
      ],
      breakdown: {
        title: '근로자 부담 4대보험료 구성',
        segments: [
          { label: '국민연금', value: p.pension },
          { label: '건강보험 + 장기요양', value: p.health + p.longTermCare },
          { label: '고용보험', value: p.employment },
        ],
      },
      steps: [
        {
          label: '국민연금',
          value: p.pension,
          formula: `${p.pensionBase.toLocaleString('ko-KR')}원 × ${percent(NATIONAL_PENSION.employeeRate)}`,
          note:
            p.pensionBase !== monthlyIncome
              ? `기준소득월액 ${p.pensionBase === NATIONAL_PENSION.ceiling ? '상한' : '하한'}액이 적용됐습니다.`
              : '총 9.5%를 근로자·사업주가 절반씩 부담합니다.',
          source: NATIONAL_PENSION,
        },
        {
          label: '건강보험',
          value: p.health,
          formula: `${monthlyIncome.toLocaleString('ko-KR')}원 × ${percent(HEALTH_INSURANCE.employeeRate)}`,
          note: '건강보험료에는 상한이 없어 소득에 그대로 비례합니다.',
          source: HEALTH_INSURANCE,
        },
        {
          label: '장기요양보험',
          value: p.longTermCare,
          formula: `건강보험료 ${p.health.toLocaleString('ko-KR')}원 × ${percent(LONG_TERM_CARE.rateOfHealthPremium, 2)}`,
          note: '소득이 아니라 건강보험료에 요율을 곱합니다. 2026년에 처음 13%를 넘었습니다.',
          source: LONG_TERM_CARE,
        },
        {
          label: '고용보험',
          value: p.employment,
          formula: `${monthlyIncome.toLocaleString('ko-KR')}원 × ${percent(EMPLOYMENT_INSURANCE.employeeRate)}`,
          note: '실업급여 부담분입니다. 고용안정·직업능력개발 사업분은 사업주가 전액 냅니다.',
          source: EMPLOYMENT_INSURANCE,
        },
      ],
      notes: [
        '산재보험료는 전액 사업주 부담이라 근로자 공제 항목에 없습니다.',
        '보험료는 원 단위로 절사해 계산했습니다. 실제 고지서와 10원 내외로 차이날 수 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '2026년 국민연금 요율이 정말 올랐나요?',
      a: '네. 1998년 이후 9%로 고정돼 있던 국민연금 보험료율이 2026년 9.5%로 인상됐습니다. 근로자 부담은 4.5%에서 4.75%로 늘었습니다.',
    },
    {
      q: '기준소득월액 상한 659만원은 무슨 뜻인가요?',
      a: '월 소득이 659만원을 넘어도 국민연금 보험료는 659만원까지만 계산합니다. 따라서 근로자 부담 국민연금은 월 313,025원이 최대입니다. 이 상·하한액은 매년 7월 1일에 바뀌며, 659만원은 2026년 7월 1일부터 적용된 금액입니다.',
    },
    {
      q: '장기요양보험료는 왜 따로 붙나요?',
      a: '건강보험과 별개 제도지만 건강보험료에 얹어서 함께 걷습니다. 소득이 아니라 이미 계산된 건강보험료에 13.14%를 곱하는 구조입니다.',
    },
  ],

  related: ['salary', 'minimum-wage'],
};
