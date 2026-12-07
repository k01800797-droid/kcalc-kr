import { won, comma } from '../lib/money.js?v=204412d2dc';

/**
 * 퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365)
 * 근로자퇴직급여 보장법 제8조. 계속근로기간 1년 이상, 주 15시간 이상이어야 한다.
 */
export function computeSeverance({
  wageLast3Months,
  daysInPeriod,
  daysWorked,
  annualBonus = 0,
  annualLeaveAllowance = 0,
}) {
  // 연간 상여금과 연차수당은 3/12만 평균임금 산정 기간에 더한다.
  const wageBase = wageLast3Months + (annualBonus * 3) / 12 + (annualLeaveAllowance * 3) / 12;
  const averageDailyWage = daysInPeriod > 0 ? wageBase / daysInPeriod : 0;
  const eligible = daysWorked >= 365;
  const severancePay = eligible ? won(averageDailyWage * 30 * (daysWorked / 365)) : 0;

  return {
    wageBase,
    averageDailyWage,
    eligible,
    severancePay,
    years: daysWorked / 365,
  };
}

export default {
  slug: 'severance',
  category: '급여·노동',
  title: '퇴직금 계산기 2026 — 평균임금 기준 퇴직금 자동 계산',
  h1: '퇴직금 계산기',
  summary:
    '퇴직 전 3개월 임금과 재직일수를 넣으면 평균임금과 퇴직금을 계산합니다. 연간 상여금·연차수당이 평균임금에 어떻게 반영되는지 한 줄씩 보여줍니다.',
  keywords: ['퇴직금 계산기', '평균임금 계산', '퇴직금 계산 방법', '퇴직금 얼마'],
  featured: true,

  inputs: [
    {
      name: 'wageLast3Months',
      label: '퇴직 전 3개월 임금 총액',
      type: 'number',
      unit: '원',
      default: 9_000_000,
      min: 0,
      step: 100_000,
      hint: '기본급 + 각종 수당을 모두 더한 세전 금액입니다.',
    },
    {
      name: 'daysInPeriod',
      label: '그 3개월의 총 일수',
      type: 'number',
      unit: '일',
      default: 92,
      min: 1,
      max: 92,
      step: 1,
      hint: '보통 89~92일입니다. 달력상 실제 일수를 넣으세요.',
    },
    {
      name: 'daysWorked',
      label: '총 재직일수',
      type: 'number',
      unit: '일',
      default: 1095,
      min: 0,
      step: 1,
      hint: '입사일부터 퇴사일까지의 일수입니다. 3년이면 1,095일.',
    },
    {
      name: 'annualBonus',
      label: '연간 상여금',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 100_000,
      hint: '퇴직 전 1년간 받은 상여금 총액. 없으면 0.',
    },
    {
      name: 'annualLeaveAllowance',
      label: '연간 연차수당',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 100_000,
      hint: '퇴직 전 1년간 받은 연차수당. 없으면 0.',
    },
  ],

  compute(v) {
    const r = computeSeverance(v);

    if (!r.eligible) {
      return {
        ...r,
        headline: [{ label: '퇴직금', value: 0, unit: '원', primary: true }],
        steps: [],
        notes: [
          `계속근로기간이 <strong>1년 미만(${v.daysWorked}일)</strong>이라 법정 퇴직금 지급 대상이 아닙니다. 근로자퇴직급여 보장법 제4조는 계속근로기간 1년 이상인 근로자에게 퇴직급여를 지급하도록 정하고 있습니다.`,
        ],
      };
    }

    return {
      ...r,
      headline: [
        { label: '예상 퇴직금', value: r.severancePay, unit: '원', primary: true },
        { label: '1일 평균임금', value: Math.round(r.averageDailyWage), unit: '원' },
        { label: '재직기간', value: r.years, unit: '년', kind: 'years' },
      ],
      steps: [
        {
          label: '평균임금 산정 기준 임금',
          value: Math.round(r.wageBase),
          formula:
            v.annualBonus || v.annualLeaveAllowance
              ? `3개월 임금 ${comma(v.wageLast3Months)}원 + 상여금 ${comma(v.annualBonus)}원 × 3/12 + 연차수당 ${comma(v.annualLeaveAllowance)}원 × 3/12`
              : `퇴직 전 3개월 임금 총액`,
          note: '연간 단위로 받은 상여금·연차수당은 3개월분(3/12)만 반영합니다.',
        },
        {
          label: '1일 평균임금',
          value: Math.round(r.averageDailyWage),
          formula: `${comma(Math.round(r.wageBase))}원 ÷ ${v.daysInPeriod}일`,
        },
        {
          label: '30일분 평균임금',
          value: Math.round(r.averageDailyWage * 30),
          formula: '1일 평균임금 × 30일',
          note: '재직 1년당 30일분의 평균임금이 퇴직금입니다.',
        },
        {
          label: '재직기간 환산',
          value: r.years,
          kind: 'years',
          formula: `${comma(v.daysWorked)}일 ÷ 365일`,
        },
        {
          label: '퇴직금',
          value: r.severancePay,
          formula: '30일분 평균임금 × 재직연수',
          highlight: true,
        },
      ],
      notes: [
        '평균임금이 <strong>통상임금보다 적으면 통상임금을 기준</strong>으로 계산해야 합니다 (근로기준법 제2조 제2항). 상여금 없이 기본급만 받는 달에 퇴직하면 이 경우에 해당할 수 있습니다.',
        '여기 나온 금액은 <strong>세전</strong>입니다. 퇴직소득세는 근속연수공제와 환산급여공제가 적용돼 일반 소득세보다 훨씬 가볍습니다 — 실제로 얼마가 빠지는지는 <a href="../retirement-tax/">퇴직소득세 계산기</a>에서 확인하세요.',
        '주 소정근로시간이 15시간 미만인 주가 많으면 그 기간은 계속근로기간에서 빠질 수 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '퇴직금은 언제부터 받을 수 있나요?',
      a: '계속근로기간이 1년 이상이고 4주 평균 주 소정근로시간이 15시간 이상이어야 합니다. 아르바이트·계약직·수습기간도 이 조건만 채우면 정규직과 동일하게 받습니다.',
    },
    {
      q: '평균임금에는 무엇이 들어가나요?',
      a: '기본급, 직책수당, 식대, 연장·야간·휴일근로수당 등 근로의 대가로 받은 모든 금품이 들어갑니다. 연간 단위로 지급되는 상여금과 연차수당은 3개월분(3/12)만 산입합니다.',
    },
    {
      q: '퇴직금은 언제까지 줘야 하나요?',
      a: '퇴직일로부터 14일 이내입니다. 당사자 합의로 기일을 연장할 수 있고, 기한을 넘기면 지연이자(연 20%)가 붙습니다.',
    },
  ],

  related: ['retirement-tax', 'salary', 'annual-leave', 'unemployment'],
};
