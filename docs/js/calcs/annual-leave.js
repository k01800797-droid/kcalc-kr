import { won, comma } from '../lib/money.js?v=204412d2dc';

/** 월 통상임금을 시급으로 바꿀 때 쓰는 월 소정근로시간 (주 40시간 기준) */
const MONTHLY_HOURS = 209;

/**
 * 발생 연차일수 (근로기준법 제60조).
 *  - 1년 미만: 개근한 달마다 1일 (최대 11일)
 *  - 1년 이상 3년 미만: 15일
 *  - 3년 이상: 15일 + (계속근로연수 − 1) ÷ 2 의 몫, 최대 25일
 *
 * @param {number} years 계속근로연수
 */
export function accruedDays(years) {
  if (years < 1) return 11;
  if (years < 3) return 15;
  return Math.min(25, 15 + Math.floor((years - 1) / 2));
}

/**
 * 연차수당 = 1일 통상임금 × 미사용 연차일수
 * 1일 통상임금 = 월 통상임금 ÷ 209시간 × 8시간
 */
export function computeAnnualLeave({ monthlyOrdinaryWage, unusedDays }) {
  const hourlyOrdinaryWage = won(monthlyOrdinaryWage / MONTHLY_HOURS);
  const dailyOrdinaryWage = hourlyOrdinaryWage * 8;
  const allowance = dailyOrdinaryWage * Math.max(0, unusedDays);

  return { hourlyOrdinaryWage, dailyOrdinaryWage, allowance };
}

export default {
  slug: 'annual-leave',
  category: '급여·노동',
  title: '연차수당 계산기 2026 — 미사용 연차 수당·발생 연차일수',
  h1: '연차수당 계산기',
  summary:
    '월 통상임금과 미사용 연차일수를 넣으면 연차수당을 계산합니다. 근속연수별로 며칠의 연차가 발생하는지도 함께 알려줍니다.',
  keywords: ['연차수당 계산기', '연차 개수 계산', '미사용 연차수당', '연차 발생 기준'],

  accruedDays,

  inputs: [
    {
      name: 'monthlyOrdinaryWage',
      label: '월 통상임금',
      type: 'number',
      unit: '원',
      default: 3_000_000,
      min: 0,
      step: 100_000,
      hint: '기본급 + 고정수당입니다. 성과급·연장근로수당처럼 변동하는 금액은 빼세요.',
    },
    {
      name: 'unusedDays',
      label: '미사용 연차일수',
      type: 'number',
      unit: '일',
      default: 5,
      min: 0,
      max: 25,
      step: 1,
    },
    {
      name: 'years',
      label: '계속근로연수',
      type: 'number',
      unit: '년',
      default: 3,
      min: 0,
      max: 40,
      step: 1,
      hint: '발생 연차일수를 함께 계산하는 데 씁니다.',
    },
  ],

  compute(v) {
    const r = computeAnnualLeave(v);
    const accrued = accruedDays(v.years ?? 1);

    return {
      ...r,
      accrued,
      headline: [
        { label: '연차수당', value: r.allowance, unit: '원', primary: true },
        { label: '1일 통상임금', value: r.dailyOrdinaryWage, unit: '원' },
        { label: `근속 ${v.years ?? 1}년 발생 연차`, value: accrued, unit: '일' },
      ],
      steps: [
        {
          label: '통상시급',
          value: r.hourlyOrdinaryWage,
          formula: `${comma(v.monthlyOrdinaryWage)}원 ÷ ${MONTHLY_HOURS}시간`,
          note: '209시간은 주 40시간 근무자의 월 소정근로시간입니다.',
        },
        {
          label: '1일 통상임금',
          value: r.dailyOrdinaryWage,
          formula: `통상시급 × 8시간`,
        },
        {
          label: '연차수당',
          value: r.allowance,
          formula: `1일 통상임금 × 미사용 ${v.unusedDays}일`,
          highlight: true,
        },
        {
          label: `근속 ${v.years ?? 1}년 발생 연차`,
          value: accrued,
          unit: '일',
          kind: 'days',
          formula:
            (v.years ?? 1) < 1
              ? '1년 미만: 개근한 달마다 1일 (최대 11일)'
              : (v.years ?? 1) < 3
                ? '1년 이상 3년 미만: 15일'
                : `15일 + (${v.years} − 1) ÷ 2 = ${accrued}일 (최대 25일)`,
        },
      ],
      notes: [
        '연차수당은 <strong>연차사용촉진제도</strong>를 적법하게 시행한 사업장에서는 지급 의무가 없어질 수 있습니다. 회사가 서면으로 사용을 촉구했는지 확인하세요.',
        '연차수당도 임금이므로 <strong>퇴직 시 평균임금에 3/12만큼 산입</strong>됩니다. 퇴직금 계산기에 함께 넣어보세요.',
        '5인 미만 사업장은 연차휴가 의무 적용 대상이 아닙니다.',
      ],
    };
  },

  faq: [
    {
      q: '연차는 몇 개 생기나요?',
      a: '입사 1년 미만이면 개근한 달마다 1일씩 최대 11일, 1년 이상 3년 미만이면 15일입니다. 3년째부터는 2년마다 1일씩 늘어나 최대 25일까지 발생합니다.',
    },
    {
      q: '통상임금에는 무엇이 들어가나요?',
      a: '기본급과 정기적·일률적·고정적으로 지급되는 수당이 들어갑니다. 직책수당·기술수당·식대(고정 지급 시) 등은 포함되고, 실적에 따라 달라지는 성과급이나 연장근로수당은 제외됩니다.',
    },
    {
      q: '미사용 연차는 언제까지 청구할 수 있나요?',
      a: '임금채권 소멸시효는 3년입니다. 연차수당 청구권이 발생한 날부터 3년 이내에 청구해야 합니다.',
    },
  ],

  related: ['salary', 'severance', 'minimum-wage'],
};
