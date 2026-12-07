import { MINIMUM_WAGE } from '../data/rates.js?v=204412d2dc';
import { comma } from '../lib/money.js?v=204412d2dc';

/** 주휴수당 지급 기준: 1주 소정근로시간 15시간 이상 */
const WEEKLY_HOLIDAY_THRESHOLD = 15;
/** 주휴수당 산정 상한: 주 40시간(= 8시간분) */
const FULL_TIME_WEEKLY_HOURS = 40;

/**
 * 주휴수당 시간 = min(주 소정근로시간, 40) ÷ 40 × 8
 * 주 15시간 미만이면 0.
 */
export function weeklyHolidayHours(weeklyHours) {
  if (weeklyHours < WEEKLY_HOLIDAY_THRESHOLD) return 0;
  return (Math.min(weeklyHours, FULL_TIME_WEEKLY_HOURS) / FULL_TIME_WEEKLY_HOURS) * 8;
}

export function computeMinimumWage({ hourlyWage, weeklyHours }) {
  const holidayHours = weeklyHolidayHours(weeklyHours);
  const weeklyHolidayPay = Math.round(holidayHours * hourlyWage);
  const weeklyPay = Math.round(weeklyHours * hourlyWage) + weeklyHolidayPay;

  // 월 소정근로시간 = (주 근로시간 + 주휴시간) × 365일 ÷ 12개월 ÷ 7일
  // 주 40시간이면 208.57 -> 209시간 (법정 환산 기준과 일치)
  const monthlyHours = Math.round(((weeklyHours + holidayHours) * 365) / 12 / 7);
  const monthlyPay = monthlyHours * hourlyWage;

  const meetsMinimum = hourlyWage >= MINIMUM_WAGE.hourly;

  return {
    weeklyHolidayHours: holidayHours,
    weeklyHolidayPay,
    weeklyPay,
    monthlyHours,
    monthlyPay,
    annualPay: monthlyPay * 12,
    dailyPay: Math.round(hourlyWage * 8),
    meetsMinimum,
    shortfallPerHour: meetsMinimum ? 0 : MINIMUM_WAGE.hourly - hourlyWage,
  };
}

export default {
  slug: 'minimum-wage',
  category: '급여·노동',
  title: '2026 최저임금·주휴수당 계산기 — 시급 10,320원 월급 환산',
  h1: '최저임금·주휴수당 계산기',
  summary:
    '시급과 주 근로시간을 넣으면 주휴수당을 포함한 주급·월급·연봉을 환산하고, 2026년 최저임금(시급 10,320원) 기준을 충족하는지 판정합니다.',
  keywords: ['최저임금 2026', '주휴수당 계산기', '시급 월급 계산', '최저시급 10320원', '209시간'],
  featured: true,

  inputs: [
    {
      name: 'hourlyWage',
      label: '시급',
      type: 'number',
      unit: '원',
      default: MINIMUM_WAGE.hourly,
      min: 0,
      step: 10,
      hint: `2026년 최저임금은 ${comma(MINIMUM_WAGE.hourly)}원입니다.`,
    },
    {
      name: 'weeklyHours',
      label: '주 소정근로시간',
      type: 'number',
      unit: '시간',
      default: 40,
      min: 0,
      max: 68,
      step: 1,
      hint: '주 15시간 이상이어야 주휴수당이 발생합니다.',
    },
  ],

  compute(v) {
    const r = computeMinimumWage(v);

    return {
      ...r,
      headline: [
        { label: '월급 (주휴수당 포함)', value: r.monthlyPay, unit: '원', primary: true },
        { label: '주급', value: r.weeklyPay, unit: '원' },
        { label: '주휴수당 (주)', value: r.weeklyHolidayPay, unit: '원' },
        { label: '연봉 환산', value: r.annualPay, unit: '원' },
      ],
      breakdown: {
        title: '주급에서 주휴수당이 차지하는 몫',
        segments: [
          { label: '근로시간분', value: Math.round(v.weeklyHours * v.hourlyWage) },
          { label: '주휴수당', value: r.weeklyHolidayPay },
        ],
      },
      steps: [
        {
          label: '최저임금 충족 여부',
          value: r.meetsMinimum ? '충족' : '미달',
          kind: 'text',
          formula: `시급 ${comma(v.hourlyWage)}원 vs 최저임금 ${comma(MINIMUM_WAGE.hourly)}원`,
          note: r.meetsMinimum
            ? '2026년 최저임금 기준을 충족합니다.'
            : `시급이 ${comma(r.shortfallPerHour)}원 부족합니다. 최저임금 미달은 3년 이하 징역 또는 2천만원 이하 벌금 대상입니다.`,
          source: MINIMUM_WAGE,
          highlight: true,
          status: r.meetsMinimum ? 'ok' : 'warn',
        },
        {
          label: '주휴수당 시간',
          value: r.weeklyHolidayHours,
          unit: '시간',
          kind: 'hours',
          formula:
            r.weeklyHolidayHours > 0
              ? `min(${v.weeklyHours}, 40) ÷ 40 × 8시간`
              : '주 15시간 미만이라 주휴수당 없음',
        },
        {
          label: '주휴수당',
          value: r.weeklyHolidayPay,
          formula: `${r.weeklyHolidayHours}시간 × ${comma(v.hourlyWage)}원`,
        },
        {
          label: '주급',
          value: r.weeklyPay,
          formula: `(${v.weeklyHours}시간 × ${comma(v.hourlyWage)}원) + 주휴수당`,
        },
        {
          label: '월 소정근로시간',
          value: r.monthlyHours,
          unit: '시간',
          kind: 'hours',
          formula: `(${v.weeklyHours} + ${r.weeklyHolidayHours})시간 × 365 ÷ 12 ÷ 7`,
          note: '주 40시간 근무자의 209시간이 여기서 나옵니다.',
        },
        {
          label: '월급',
          value: r.monthlyPay,
          formula: `${r.monthlyHours}시간 × ${comma(v.hourlyWage)}원`,
          highlight: true,
        },
      ],
      notes: [
        '이 금액은 <strong>세전</strong>입니다. 4대보험과 소득세를 뗀 실수령액은 실수령액 계산기에서 확인하세요.',
        '주 40시간을 넘는 근로는 연장근로가 되며 통상임금의 1.5배를 지급해야 합니다. 이 계산기는 연장근로 가산을 반영하지 않습니다.',
        '5인 미만 사업장은 연장·야간·휴일근로 가산수당 의무가 없지만, <strong>최저임금과 주휴수당은 똑같이 적용됩니다.</strong>',
      ],
    };
  },

  faq: [
    {
      q: '2026년 최저임금은 얼마인가요?',
      a: `시간급 ${comma(MINIMUM_WAGE.hourly)}원입니다. 2025년 10,030원에서 290원(2.9%) 올랐습니다. 주 40시간 기준 월 환산액은 ${comma(MINIMUM_WAGE.monthly)}원(209시간)이고, 1일 8시간 기준 일급은 ${comma(MINIMUM_WAGE.daily)}원입니다.`,
    },
    {
      q: '209시간은 어디서 나온 숫자인가요?',
      a: '주 40시간을 일하면 유급주휴 8시간이 붙어 주 48시간이 유급 처리됩니다. 48시간 × 365일 ÷ 12개월 ÷ 7일 = 208.57시간이고, 이를 반올림한 209시간이 월 소정근로시간의 관행적 기준입니다.',
    },
    {
      q: '주휴수당은 아르바이트도 받나요?',
      a: '네. 1주 소정근로시간이 15시간 이상이고 그 주에 개근했다면 고용형태와 무관하게 받습니다. 주 20시간 근무자는 20÷40×8 = 4시간분의 주휴수당이 발생합니다.',
    },
    {
      q: '주휴수당을 안 주면 어떻게 되나요?',
      a: '임금체불에 해당합니다. 고용노동부에 진정을 넣을 수 있고, 퇴사 후 3년 이내라면 소급해서 청구할 수 있습니다.',
    },
  ],

  related: ['salary', 'annual-leave', 'four-insurance'],
};
