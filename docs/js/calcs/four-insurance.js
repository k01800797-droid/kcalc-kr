import {
  NATIONAL_PENSION,
  HEALTH_INSURANCE,
  LONG_TERM_CARE,
  EMPLOYMENT_INSURANCE,
  RATES_2027,
} from '../data/rates.js?v=ca9fa0d62b';
import { won, percent } from '../lib/money.js?v=ca9fa0d62b';

/**
 * 연도별 4대보험 요율을 고른다.
 *   2026 — rates.js 의 기본 상수(국민연금 9.5%·건강보험 7.19%·장기요양 13.14%·고용보험 0.9%)
 *   2027 — 2027년 1월 급여부터 적용되는 확정 요율(국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%))
 * 그 밖의 값은 2026년 요율로 떨어진다(기존 호출부와 테스트 호환).
 */
export function insuranceRates(year = 2026) {
  if (Number(year) === 2027) {
    return {
      year: 2027,
      nationalPension: RATES_2027.nationalPension,
      healthInsurance: RATES_2027.healthInsurance,
      longTermCare: RATES_2027.longTermCare,
      employmentInsurance: RATES_2027.employmentInsurance,
    };
  }
  return {
    year: 2026,
    nationalPension: NATIONAL_PENSION,
    healthInsurance: HEALTH_INSURANCE,
    longTermCare: LONG_TERM_CARE,
    employmentInsurance: EMPLOYMENT_INSURANCE,
  };
}

/**
 * 보수월액에서 근로자가 부담하는 4대보험료를 계산한다.
 * 산재보험은 사업주가 전액 부담하므로 근로자 부담분에 없다.
 *
 * @param {number} monthlyIncome 보수월액(비과세 제외, 원)
 * @param {number|string} [year=2026] 적용 요율 연도 (2026 | 2027)
 */
export function employeePremiums(monthlyIncome, year = 2026) {
  const rates = insuranceRates(year);
  if (!(monthlyIncome > 0)) {
    return { pension: 0, health: 0, healthCapped: false, longTermCare: 0, employment: 0, total: 0, pensionBase: 0, year: rates.year };
  }

  // 국민연금만 기준소득월액 상·하한이 있다.
  const pensionBase = Math.min(
    Math.max(monthlyIncome, rates.nationalPension.floor),
    rates.nationalPension.ceiling,
  );
  const pension = won(pensionBase * rates.nationalPension.employeeRate);
  // 직장가입자 보수월액보험료에는 상한이 있다(가입자+사업주 합계 기준). 근로자 몫은 그 절반.
  // 2026년 4,591,740원, 2027년 4,715,790원 — 보건복지부고시 제2025-222호·제2026-280호.
  const healthUncapped = won(monthlyIncome * rates.healthInsurance.employeeRate);
  const employeeCap =
    rates.healthInsurance.employeeCap ?? Math.floor((rates.healthInsurance.monthlyCap ?? Infinity) / 2);
  const healthCapped = healthUncapped > employeeCap;
  const health = healthCapped ? employeeCap : healthUncapped;
  // 장기요양보험료는 소득이 아니라 "건강보험료"에 요율을 곱한다.
  const longTermCare = won(health * rates.longTermCare.rateOfHealthPremium);
  const employment = won(monthlyIncome * rates.employmentInsurance.employeeRate);

  return {
    year: rates.year,
    pensionBase,
    pension,
    health,
    healthCapped,
    longTermCare,
    employment,
    total: pension + health + longTermCare + employment,
  };
}

export default {
  slug: 'four-insurance',
  category: '급여·노동',
  title: '4대보험 계산기 2026~2027 — 국민연금·건강보험·고용보험 근로자 부담금',
  h1: '4대보험 계산기',
  summary:
    '보수월액을 넣으면 국민연금·건강보험·장기요양보험·고용보험 근로자 부담금을 항목별로 계산합니다. 2026년 요율(국민연금 9.5%·건강보험 7.19%·장기요양 13.14%·고용보험 0.9%)과 2027년 1월부터 적용되는 확정 요율(국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%))을 골라 계산할 수 있습니다.',
  keywords: ['4대보험 계산기', '국민연금 계산', '건강보험료 계산', '고용보험료', '2026 4대보험 요율', '2027 4대보험 요율'],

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
    {
      name: 'rateYear',
      label: '적용 요율',
      type: 'select',
      default: '2026',
      options: [
        { value: '2026', label: '2026년 요율 (국민연금 9.5%·건강보험 7.19%·장기요양 13.14%·고용보험 0.9%)' },
        { value: '2027', label: '2027년 1월부터 (국민연금 10%·건강보험 7.19%·장기요양 13.90%·고용보험 2.0%)' },
      ],
      hint: '2027년 1월 급여부터 국민연금 10%(근로자 5%)·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)가 적용됩니다. 2027년 요율은 2026년 12월 31일 공포된 시행령(대통령령 제37052호·제37053호)과 위원회 의결을 반영한 값입니다. 국민연금 기준소득월액 상한은 2027년 6월 30일까지 659만원이 이어집니다.',
    },
  ],

  compute({ monthlyIncome, rateYear = '2026' }) {
    const p = employeePremiums(monthlyIncome, rateYear);
    const rates = insuranceRates(rateYear);
    const np = rates.nationalPension;
    const hi = rates.healthInsurance;
    const ltc = rates.longTermCare;
    const ei = rates.employmentInsurance;
    const is2027 = rates.year === 2027;

    return {
      ...p,
      rateYear: rates.year,
      total: p.total,
      headline: [
        { label: `근로자 부담 합계 (월, ${rates.year}년 요율)`, value: p.total, unit: '원', primary: true },
        { label: '연간 부담액', value: p.total * 12, unit: '원' },
      ],
      breakdown: {
        title: `근로자 부담 4대보험료 구성 (${rates.year}년 요율)`,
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
          formula: `${p.pensionBase.toLocaleString('ko-KR')}원 × ${percent(np.employeeRate)}`,
          note:
            p.pensionBase !== monthlyIncome
              ? `기준소득월액 ${p.pensionBase === np.ceiling ? '상한' : '하한'}액이 적용됐습니다.`
              : `총 ${percent(np.totalRate, 1)}를 근로자·사업주가 절반씩 부담합니다.${is2027 ? ' 2027년 1월부터 9.5%→10%로 올랐습니다(근로자 4.75%→5%).' : ''}`,
          source: np,
        },
        {
          label: '건강보험',
          value: p.health,
          formula: `${monthlyIncome.toLocaleString('ko-KR')}원 × ${percent(hi.employeeRate)}`,
          note: is2027
            ? '2027년에도 7.19%로 동결됐습니다(2026.9.8 건강보험정책심의위원회 의결). 직장가입자 보수월액보험료는 월 9,431,580원(근로자 몫 4,715,790원)이 상한이라, 보수월액이 약 1억 3,117만원을 넘으면 더 늘지 않습니다(보건복지부고시 제2026-280호).'
            : '직장가입자 보수월액보험료에는 상한이 있습니다. 2026년 상한은 월 9,183,480원(근로자 몫 4,591,740원)이고, 보수월액 1억 2,772만원 이하에서는 소득에 그대로 비례합니다.',
          source: hi,
        },
        {
          label: '장기요양보험',
          value: p.longTermCare,
          formula: `건강보험료 ${p.health.toLocaleString('ko-KR')}원 × ${percent(ltc.rateOfHealthPremium, 2)}`,
          note: is2027
            ? '2027년부터 건강보험료의 13.14%→13.90%(소득 대비 0.9448%→0.9994%)가 적용됩니다. 소득이 아니라 건강보험료에 요율을 곱합니다.'
            : '소득이 아니라 건강보험료에 요율을 곱합니다. 2026년에 처음 13%를 넘었습니다.',
          source: ltc,
        },
        {
          label: '고용보험',
          value: p.employment,
          formula: `${monthlyIncome.toLocaleString('ko-KR')}원 × ${percent(ei.employeeRate)}`,
          note: is2027
            ? '실업급여 부담분입니다. 2027년 1월 1일부터 1.8%→2.0%로 올라 근로자는 1.0%를 냅니다(고용산재보험료징수법 시행령 제12조, 대통령령 제37053호). 고용안정·직업능력개발 사업분은 사업주가 전액 냅니다.'
            : '실업급여 부담분입니다. 고용안정·직업능력개발 사업분은 사업주가 전액 냅니다.',
          source: ei,
        },
      ],
      notes: [
        is2027
          ? '<strong>2027년 요율</strong>은 국민연금 10%(근로자 5%)·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)로 계산했습니다. 국민연금 기준소득월액 상·하한은 2027년 6월 30일까지 41만~659만원이 이어지고, 7월부터 새 상한은 2027년 3월 말까지 고시됩니다. 고용보험은 대통령령 제37053호(2026.12.31 공포, 2027.1.1 시행)로 1.8%에서 2.0%로 올랐습니다.'
          : '<strong>2026년 요율</strong>은 국민연금 9.5%(근로자 4.75%)·건강보험 7.19%·장기요양 13.14%·고용보험 0.9%입니다. 2027년 1월 급여부터는 국민연금 10%·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)가 적용되므로, 위 "적용 요율"을 2027년으로 바꿔 확인하세요.',
        '산재보험료는 전액 사업주 부담이라 근로자 공제 항목에 없습니다.',
        '보험료는 원 단위로 절사해 계산했습니다. 실제 고지서와 10원 내외로 차이날 수 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '2026년 국민연금 요율이 정말 올랐나요?',
      a: '네. 1998년 이후 9%로 고정돼 있던 국민연금 보험료율이 2026년 9.5%로 인상됐습니다. 근로자 부담은 4.5%에서 4.75%로 늘었고, 2027년에는 10%(근로자 5%)가 됩니다. 2025년 4월 국민연금법 개정으로 2033년 13%까지 매년 0.5%p씩 오릅니다.',
    },
    {
      q: '2027년에는 4대보험료가 얼마나 오르나요?',
      a: '보수월액 300만원 기준으로 근로자 부담은 2026년 291,521원에서 2027년 302,841원으로 월 11,320원(연 135,840원) 늘어납니다. 국민연금이 142,500원→150,000원(7,500원), 장기요양이 14,171원→14,991원(820원), 고용보험이 27,000원→30,000원(3,000원) 늘고, 건강보험(107,850원)은 그대로입니다. 위 계산기에서 "적용 요율"을 2027년으로 바꾸면 같은 숫자가 나옵니다.',
    },
    {
      q: '기준소득월액 상한 659만원은 무슨 뜻인가요?',
      a: '월 소득이 659만원을 넘어도 국민연금 보험료는 659만원까지만 계산합니다. 2026년 요율(4.75%)이면 근로자 부담은 월 313,025원이 최대이고, 2027년 요율(5%)이면 329,500원이 최대입니다. 이 상·하한액은 매년 7월 1일에 바뀌며, 659만원은 2026년 7월 1일부터 2027년 6월 30일까지 적용됩니다.',
    },
    {
      q: '장기요양보험료는 왜 따로 붙나요?',
      a: '건강보험과 별개 제도지만 건강보험료에 얹어서 함께 걷습니다. 소득이 아니라 이미 계산된 건강보험료에 비율을 곱하는 구조입니다. 2026년은 13.14%, 2027년은 13.90%입니다.',
    },
  ],

  related: ['salary', 'minimum-wage'],
};
