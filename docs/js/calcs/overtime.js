import { won, comma } from '../lib/money.js?v=204412d2dc';

/** 월 통상임금 → 통상시급 환산 기준 시간 (주 40시간 근무자) */
const MONTHLY_HOURS = 209;

const LAW = {
  source: 'https://casenote.kr/법령/근로기준법/제56조',
  sourceLabel: '근로기준법 제56조(연장·야간 및 휴일 근로)',
  asOf: '현행',
};

/**
 * 시간외수당 (근로기준법 제56조).
 *
 * 배수 정리:
 *   연장근로       통상임금 × 1.5   (기본 1.0 + 가산 0.5)
 *   야간근로       통상임금 × 0.5   (가산분만 — 그 시간의 기본임금은 소정근로나 연장근로에 이미 포함)
 *   휴일근로 8h 이내  통상임금 × 1.5
 *   휴일근로 8h 초과  통상임금 × 2.0
 *
 * 상시근로자 5인 미만 사업장은 가산 의무가 없어 통상임금(1.0배)만 지급한다.
 * 이때 야간근로는 "가산분만" 있는 항목이므로 0원이 된다.
 */
export function computeOvertime({
  monthlyOrdinaryWage,
  overtimeHours = 0,
  nightHours = 0,
  holidayHours = 0,
  holidayOverHours = 0,
  under5 = false,
}) {
  const hourlyOrdinaryWage = won(monthlyOrdinaryWage / MONTHLY_HOURS);
  const h = (n) => Math.max(0, n || 0);

  const rates = under5
    ? { overtime: 1.0, night: 0, holiday: 1.0, holidayOver: 1.0 }
    : { overtime: 1.5, night: 0.5, holiday: 1.5, holidayOver: 2.0 };

  const overtimePay = won(hourlyOrdinaryWage * h(overtimeHours) * rates.overtime);
  const nightPay = won(hourlyOrdinaryWage * h(nightHours) * rates.night);
  const holidayPay = won(hourlyOrdinaryWage * h(holidayHours) * rates.holiday);
  const holidayOverPay = won(hourlyOrdinaryWage * h(holidayOverHours) * rates.holidayOver);

  return {
    hourlyOrdinaryWage,
    rates,
    overtimePay,
    nightPay,
    holidayPay,
    holidayOverPay,
    total: overtimePay + nightPay + holidayPay + holidayOverPay,
    totalHours: h(overtimeHours) + h(holidayHours) + h(holidayOverHours),
  };
}

export default {
  slug: 'overtime',
  category: '급여·노동',
  title: '시간외수당 계산기 — 연장·야간·휴일근로 가산수당',
  h1: '시간외수당 계산기',
  summary:
    '연장·야간·휴일근로 시간을 넣으면 근로기준법 제56조에 따른 가산수당을 항목별로 계산합니다. 5인 미만 사업장 여부까지 반영합니다.',
  keywords: ['시간외수당 계산기', '연장근로수당 계산', '야간수당 계산', '휴일근로수당', '초과근무수당'],
  featured: true,

  inputs: [
    {
      name: 'monthlyOrdinaryWage',
      label: '월 통상임금',
      type: 'number',
      unit: '원',
      default: 2_500_000,
      min: 0,
      step: 100_000,
      hint: '기본급 + 고정수당입니다. 성과급처럼 변동하는 금액은 빼세요.',
    },
    {
      name: 'overtimeHours',
      label: '연장근로 시간',
      type: 'number',
      unit: '시간',
      default: 10,
      min: 0,
      step: 1,
      hint: '1일 8시간 또는 1주 40시간을 넘겨 일한 시간.',
    },
    {
      name: 'nightHours',
      label: '야간근로 시간',
      type: 'number',
      unit: '시간',
      default: 0,
      min: 0,
      step: 1,
      hint: '밤 10시 ~ 다음날 오전 6시 사이에 일한 시간. 가산분 0.5배만 붙습니다.',
    },
    {
      name: 'holidayHours',
      label: '휴일근로 시간 (8시간 이내)',
      type: 'number',
      unit: '시간',
      default: 0,
      min: 0,
      max: 8,
      step: 1,
    },
    {
      name: 'holidayOverHours',
      label: '휴일근로 시간 (8시간 초과분)',
      type: 'number',
      unit: '시간',
      default: 0,
      min: 0,
      step: 1,
    },
    {
      name: 'under5',
      label: '상시근로자 5인 미만 사업장',
      type: 'checkbox',
      default: false,
      hint: '5인 미만이면 가산수당 지급 의무가 없습니다.',
    },
  ],

  compute(v) {
    const r = computeOvertime(v);
    const x = (n) => `${n}배`;

    return {
      ...r,
      headline: [
        { label: '시간외수당 합계', value: r.total, unit: '원', primary: true },
        { label: '통상시급', value: r.hourlyOrdinaryWage, unit: '원' },
        { label: '가산 대상 시간', value: r.totalHours, unit: '시간', kind: 'hours' },
      ],
      steps: [
        {
          label: '통상시급',
          value: r.hourlyOrdinaryWage,
          formula: `${comma(v.monthlyOrdinaryWage)}원 ÷ ${MONTHLY_HOURS}시간`,
          note: '209시간은 주 40시간 근무자의 월 소정근로시간입니다.',
        },
        {
          label: '연장근로수당',
          value: r.overtimePay,
          formula: `${comma(r.hourlyOrdinaryWage)}원 × ${v.overtimeHours ?? 0}시간 × ${x(r.rates.overtime)}`,
          note: v.under5 ? '5인 미만이라 가산 없이 통상임금만 계산했습니다.' : '기본 1배 + 가산 0.5배',
          source: LAW,
        },
        {
          label: '야간근로수당',
          value: r.nightPay,
          formula: `${comma(r.hourlyOrdinaryWage)}원 × ${v.nightHours ?? 0}시간 × ${x(r.rates.night)}`,
          note: v.under5
            ? '5인 미만은 야간 가산 의무가 없습니다. 야간수당은 가산분만 있는 항목이라 0원이 됩니다.'
            : '가산분 0.5배만 더합니다. 그 시간의 기본임금은 이미 소정근로나 연장근로에 들어가 있기 때문입니다.',
          source: LAW,
        },
        {
          label: '휴일근로수당 (8시간 이내)',
          value: r.holidayPay,
          formula: `${comma(r.hourlyOrdinaryWage)}원 × ${v.holidayHours ?? 0}시간 × ${x(r.rates.holiday)}`,
          source: LAW,
        },
        {
          label: '휴일근로수당 (8시간 초과)',
          value: r.holidayOverPay,
          formula: `${comma(r.hourlyOrdinaryWage)}원 × ${v.holidayOverHours ?? 0}시간 × ${x(r.rates.holidayOver)}`,
          note: '휴일에 8시간을 넘겨 일하면 연장근로 가산이 한 번 더 붙어 2배가 됩니다.',
          source: LAW,
        },
        { label: '시간외수당 합계', value: r.total, highlight: true },
      ],
      notes: [
        '연장·야간이 <strong>겹치면 가산도 겹칩니다.</strong> 밤 11시에 연장근로를 했다면 1.5배(연장) + 0.5배(야간) = 2배입니다. 이 경우 연장근로 시간과 야간근로 시간에 그 시간을 <strong>둘 다</strong> 넣으세요.',
        '주 12시간을 넘는 연장근로는 <strong>당사자가 합의해도 위법</strong>입니다(근로기준법 제53조). 수당을 줬다고 적법해지지 않습니다.',
        '<strong>5인 미만 사업장</strong>은 가산수당 의무가 없지만, 최저임금과 주휴수당은 똑같이 적용됩니다.',
        '포괄임금제라도 <strong>실제 근로시간에 따른 법정수당이 약정액보다 많으면 차액을 청구</strong>할 수 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '야간수당은 왜 0.5배만 계산하나요?',
      a: '야간근로 가산은 "그 시간에 일한 대가"가 아니라 "밤에 일한 것에 대한 추가 보상"이기 때문입니다. 그 시간의 기본임금은 이미 소정근로나 연장근로에 포함돼 지급되므로, 야간에는 가산분 0.5배만 더합니다. 만약 밤 11시에 연장근로를 했다면 연장 1.5배 + 야간 0.5배 = 총 2배를 받습니다.',
    },
    {
      q: '휴일에 10시간 일하면 얼마를 받나요?',
      a: '8시간까지는 1.5배, 넘는 2시간은 2배입니다. 통상시급 1만원이면 8시간 × 1.5 × 1만 = 12만원, 2시간 × 2 × 1만 = 4만원, 합계 16만원입니다.',
    },
    {
      q: '5인 미만 사업장은 정말 초과수당을 안 줘도 되나요?',
      a: '가산수당(1.5배·2배)은 의무가 아닙니다. 다만 <b>일한 시간에 대한 통상임금은 반드시 줘야 합니다.</b> 연장근로 10시간을 했다면 최소한 통상시급 × 10시간은 받아야 합니다. 최저임금과 주휴수당도 5인 미만에 그대로 적용됩니다.',
    },
    {
      q: '포괄임금제면 초과수당을 못 받나요?',
      a: '아닙니다. 포괄임금 약정이 유효하더라도, 실제 근로시간으로 계산한 법정수당이 약정된 금액보다 많으면 그 차액을 청구할 수 있습니다. 근로시간 기록을 남겨두는 것이 중요합니다.',
    },
  ],

  related: ['minimum-wage', 'annual-leave', 'salary'],
};
