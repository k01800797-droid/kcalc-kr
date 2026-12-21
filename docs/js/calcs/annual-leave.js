import { won, comma } from '../lib/money.js?v=6c1a10e16f';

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
  title: '연차수당 계산기 2026 — 남은 연차 하루 값과 퇴직 정산',
  h1: '연차수당 계산기',
  summary:
    '남은 연차가 며칠인지 넣으면 월 통상임금을 209시간으로 나눠 하루 값과 연차수당을 계산합니다. 근속연수별 발생 연차일수와 반차·사용촉진·퇴직 정산 기준도 예시로 풀었습니다.',
  keywords: ['연차수당 계산기', '연차 개수 계산', '미사용 연차수당', '연차 발생 기준', '연차수당 퇴직 정산'],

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
      hint: '기본급에 매달 빠짐없이 받는 수당을 더한 금액입니다. 실적에 따라 달라지는 성과급·연장근로수당은 빼세요.',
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
      hint: '쓰지 않고 남은 연차 일수입니다. 반차를 썼다면 0.5일로 넣으세요.',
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
      hint: '입사한 해부터 지금까지의 근속연수입니다. 발생 연차일수를 함께 계산합니다.',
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
        '회사가 <strong>연차사용촉진제도</strong>를 근로기준법 제61조에 따라 적법하게 시행했다면, 쓰지 않은 연차분에 대한 수당 지급 의무가 사라질 수 있습니다. 근로자별 서면 촉구와 통보 두 단계를 밟았는지 확인해 보세요.',
        '연차수당도 임금이라 퇴직금을 계산할 때 <strong>평균임금에 3/12만큼</strong> 들어갑니다(근로기준법 시행령 제2조). 퇴직금 계산기에 함께 넣어 비교해 보세요.',
        '상시근로자 5명 미만 사업장에는 연차 유급휴가 규정이 적용되지 않습니다. 다만 주휴수당은 적용됩니다.',
        '2027년 6월 10일부터 연차를 반일 등으로 나눠 청구할 권리가 법으로 시행될 예정이지만, 반일 단위·연 5일 등 세부 기준은 아직 시행령 입안 단계입니다.',
      ],
    };
  },

  faq: [
    {
      q: '근속연수별로 연차는 며칠씩 생기나요?',
      a: '1년 미만이면 한 달 개근할 때마다 1일씩 최대 11일, 1년 이상 3년 미만이면 15일입니다. 3년 이상은 15일에 계속근로연수에서 1을 뺀 값을 2로 나눈 몫을 더해 2년마다 1일씩 늘어나고, 25일을 넘지 않습니다.',
    },
    {
      q: '연차수당의 기준이 되는 통상임금은 어디까지 포함하나요?',
      a: '기본급처럼 매달 빠짐없이 지급되는 금액과, 정기적·일률적·고정적으로 주는 직책수당·기술수당·고정 식대 같은 수당이 들어갑니다. 실적에 따라 달라지는 성과급이나 실제 연장 근로 시간만큼 나오는 연장근로수당은 제외합니다.',
    },
    {
      q: '못 쓴 연차수당은 언제까지 받을 수 있나요?',
      a: '청구권이 생긴 날부터 3년 안에 청구하면 됩니다(임금채권 소멸시효). 퇴직했다면 퇴직일부터 14일 이내에 정산받아야 하며, 회사가 정산을 미루면 임금체불에 해당합니다.',
    },
  ],

  related: ['salary', 'severance', 'minimum-wage'],
};
