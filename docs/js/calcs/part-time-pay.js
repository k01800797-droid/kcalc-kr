import { MINIMUM_WAGE } from '../data/rates.js?v=204412d2dc';
import { weeklyHolidayHours } from './minimum-wage.js?v=204412d2dc';
import { employeePremiums } from './four-insurance.js?v=204412d2dc';
import { withholdFreelance } from './freelancer-tax.js?v=204412d2dc';
import { comma } from '../lib/money.js?v=204412d2dc';

/**
 * 주휴수당 포함 알바 급여 (근로기준법 제55조·근로기준법 시행령 제30조)
 *
 * 주 소정근로시간이 15시간 이상이면 주휴수당이 발생한다.
 *   주휴시간 = min(주 소정근로시간, 40) ÷ 40 × 8
 * 주휴수당은 유급으로 처리되므로 월 환산 시간에 그대로 더해진다.
 */
export function computePartTimePay({
  hourlyWage = 0,
  dailyHours = 0,
  weeklyDays = 0,
  deductionType = 'none',
}) {
  const wage = Math.max(0, hourlyWage || 0);
  const hours = Math.max(0, dailyHours || 0);
  const days = Math.max(0, weeklyDays || 0);

  const weeklyHours = hours * days;
  const holidayHours = weeklyHolidayHours(weeklyHours);
  const weeklyBase = Math.round(weeklyHours * wage);
  const weeklyHolidayPay = Math.round(holidayHours * wage);
  const weeklyPay = weeklyBase + weeklyHolidayPay;

  // 월 환산: (주 소정근로 + 주휴) × 365 ÷ 12 ÷ 7 — 월 평균 4.345주
  const monthlyHours = Math.round(((weeklyHours + holidayHours) * 365) / 12 / 7);
  const monthlyPay = monthlyHours * wage;

  const options = {
    none: { key: 'none', label: '공제 없음', amount: 0, net: monthlyPay },
    freelance: (() => {
      const w = withholdFreelance(monthlyPay);
      return { key: 'freelance', label: '3.3% 사업소득 원천징수', amount: w.total, net: w.net };
    })(),
    insurance: (() => {
      const p = employeePremiums(monthlyPay);
      return { key: 'insurance', label: '4대보험 약식 (근로자 부담)', amount: p.total, net: monthlyPay - p.total, premiums: p };
    })(),
  };
  const chosen = options[deductionType] ?? options.none;

  const meetsMinimum = wage >= MINIMUM_WAGE.hourly;

  return {
    wage,
    dailyHours: hours,
    weeklyDays: days,
    weeklyHours,
    holidayHours,
    weeklyBase,
    weeklyHolidayPay,
    weeklyPay,
    monthlyHours,
    monthlyPay,
    annualPay: monthlyPay * 12,
    holidayEligible: weeklyHours >= 15,
    meetsMinimum,
    shortfallPerHour: meetsMinimum ? 0 : MINIMUM_WAGE.hourly - wage,
    deductionType: chosen.key,
    deductionAmount: chosen.amount,
    netPay: chosen.net,
    options,
  };
}

export default {
  slug: 'part-time-pay',
  category: '급여·노동',
  title: '알바 급여 계산기 2026 — 주휴수당 포함 주급·월급과 3.3%·4대보험 공제',
  h1: '주휴수당 포함 알바 급여 계산기',
  summary:
    '시급·하루 근무시간·주 근무일수를 넣으면 주 소정근로시간을 구해 주휴수당을 자동으로 더하고, 주급과 월급을 계산합니다. 2026년 최저임금(시급 10,320원) 미달 여부와 공제 방식별 실수령액도 함께 비교합니다.',
  keywords: [
    '알바 급여 계산기',
    '주휴수당 계산기',
    '아르바이트 월급 계산',
    '시급 주급 월급 환산',
    '알바 3.3% 실수령',
  ],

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
      name: 'dailyHours',
      label: '하루 근무시간',
      type: 'number',
      unit: '시간',
      default: 4,
      min: 0,
      max: 24,
      step: 0.5,
    },
    {
      name: 'weeklyDays',
      label: '주 근무일수',
      type: 'number',
      unit: '일',
      default: 5,
      min: 0,
      max: 7,
      step: 1,
    },
    {
      name: 'deductionType',
      label: '공제 방식',
      type: 'select',
      default: 'none',
      options: [
        { value: 'none', label: '공제 없음 (세전)' },
        { value: 'freelance', label: '3.3% 사업소득 원천징수' },
        { value: 'insurance', label: '4대보험 약식 (근로자 부담)' },
      ],
      hint: '사업소득(프리랜서)으로 계약했는지, 근로계약(4대보험)인지에 따라 고르세요.',
    },
  ],

  compute(v) {
    const r = computePartTimePay(v);

    const compareRows = ['none', 'freelance', 'insurance'].map((key) => {
      const o = r.options[key];
      return [o.label, `${comma(o.amount)}원`, `${comma(o.net)}원`];
    });

    return {
      ...r,
      headline: [
        { label: '월급 (주휴수당 포함, 세전)', value: r.monthlyPay, unit: '원', primary: true },
        { label: '월 실수령 (선택한 공제)', value: r.netPay, unit: '원' },
        { label: '주급', value: r.weeklyPay, unit: '원' },
        { label: '주휴수당 (주)', value: r.weeklyHolidayPay, unit: '원' },
      ],
      breakdown: {
        title: '주급에서 주휴수당이 차지하는 몫',
        segments: [
          { label: '근로시간분', value: r.weeklyBase },
          { label: '주휴수당', value: r.weeklyHolidayPay },
        ],
      },
      steps: [
        {
          label: '최저임금 충족 여부',
          value: r.meetsMinimum ? '충족' : '미달',
          kind: 'text',
          formula: `시급 ${comma(r.wage)}원 vs 최저임금 ${comma(MINIMUM_WAGE.hourly)}원`,
          note: r.meetsMinimum
            ? '2026년 최저임금 기준을 충족합니다.'
            : `시급이 ${comma(r.shortfallPerHour)}원 부족합니다. 최저임금 미달은 3년 이하 징역 또는 2천만원 이하 벌금 대상입니다.`,
          source: MINIMUM_WAGE,
          highlight: true,
          status: r.meetsMinimum ? 'ok' : 'warn',
        },
        {
          label: '주 소정근로시간',
          value: r.weeklyHours,
          kind: 'hours',
          formula: `${r.dailyHours}시간 × ${r.weeklyDays}일`,
          note: '쉬는 시간과 무관하게, 근로하기로 정한 시간(소정근로시간)으로 계산합니다.',
        },
        {
          label: '주휴수당 시간',
          value: r.holidayHours,
          kind: 'hours',
          formula: r.holidayEligible
            ? `min(${r.weeklyHours}, 40) ÷ 40 × 8시간`
            : '주 15시간 미만이라 주휴수당 없음',
          note: r.holidayEligible
            ? '주 15시간 이상이고 그 주에 개근하면 발생합니다. 주 40시간을 넘는 부분은 주휴시간 계산에서 잘립니다.'
            : '주 소정근로시간이 15시간 미만이면 주휴수당이 발생하지 않습니다.',
        },
        {
          label: '주휴수당 (주)',
          value: r.weeklyHolidayPay,
          formula: `${r.holidayHours}시간 × ${comma(r.wage)}원`,
        },
        {
          label: '주급',
          value: r.weeklyPay,
          formula: `(${r.weeklyHours}시간 × ${comma(r.wage)}원) + 주휴수당 ${comma(r.weeklyHolidayPay)}원`,
          highlight: true,
        },
        {
          label: '월 소정근로시간',
          value: r.monthlyHours,
          kind: 'hours',
          formula: `(${r.weeklyHours} + ${r.holidayHours})시간 × 365 ÷ 12 ÷ 7`,
          note: '월 평균 4.345주입니다. 주 40시간 근무자의 209시간이 여기서 나옵니다.',
        },
        {
          label: '월급 (세전)',
          value: r.monthlyPay,
          formula: `${r.monthlyHours}시간 × ${comma(r.wage)}원`,
          highlight: true,
        },
        {
          label: `공제 — ${r.options[r.deductionType].label}`,
          value: r.deductionAmount,
          formula:
            r.deductionType === 'none'
              ? '공제 없음'
              : r.deductionType === 'freelance'
                ? `${comma(r.monthlyPay)}원 × 3.3% (소득세 3% + 지방소득세 0.3%)`
                : `국민연금·건강보험·장기요양·고용보험 근로자 부담`,
          note:
            r.deductionType === 'insurance'
              ? '4대보험은 1개월 이상 근무하면서 월 60시간 이상일 때 적용됩니다. 소득세는 이 계산에 넣지 않았습니다(단시간 근로는 대부분 과세미달).'
              : r.deductionType === 'freelance'
                ? '사업소득으로 계약한 경우입니다. 5월에 종합소득세 신고를 해야 합니다.'
                : '세전 금액입니다. 실제 입금액은 공제 방식에 따라 달라집니다.',
          highlight: r.deductionType !== 'none',
        },
        {
          label: '월 실수령액',
          value: r.netPay,
          formula: `${comma(r.monthlyPay)}원 − ${comma(r.deductionAmount)}원`,
          highlight: true,
        },
      ],
      table: {
        title: '공제 방식별 비교 (월)',
        columns: ['공제 방식', '공제액', '실수령액'],
        rows: compareRows,
      },
      notes: [
        '주휴수당은 <strong>주 15시간 이상 + 그 주 개근</strong>이 조건입니다. 지각·조퇴·결근이 있으면 그 주 주휴수당이 깎일 수 있습니다.',
        '주 40시간을 넘는 근로는 연장근로가 되어 통상임금의 1.5배를 지급해야 합니다. 이 계산기는 연장·야간·휴일 가산을 반영하지 않습니다.',
        '5인 미만 사업장은 가산수당 의무가 없지만, <strong>최저임금과 주휴수당은 똑같이 적용됩니다.</strong>',
        '4대보험 약식은 2026년 요율(국민연금 4.75%, 건강보험 3.595%, 장기요양 건강보험료의 13.14%, 고용보험 0.9%)로 계산했습니다. 산재보험은 사업주 전액 부담이라 빠져 있습니다.',
        '3.3%는 사업소득 원천징수입니다. 근로계약을 맺은 아르바이트에는 적용되지 않고, 대신 근로소득 간이세액표로 소득세를 뗍니다.',
      ],
    };
  },

  faq: [
    {
      q: '주 15시간 미만이면 주휴수당을 못 받나요?',
      a: '못 받습니다. 근로기준법상 1주 소정근로시간이 15시간 미만인 근로자는 주휴수당 대상이 아닙니다. 주 3일 × 4시간(12시간)이면 발생하지 않고, 주 4일 × 4시간(16시간)이면 발생합니다.',
    },
    {
      q: '주휴수당은 어떻게 계산하나요?',
      a: '주 소정근로시간 ÷ 40 × 8시간이 주휴시간입니다. 주 20시간 근무자는 4시간분, 주 40시간 이상은 8시간분(상한)입니다. 여기에 시급을 곱하면 주휴수당이 됩니다. 주 20시간·시급 10,320원이면 41,280원입니다.',
    },
    {
      q: '알바도 4대보험이 적용되나요?',
      a: '1개월 이상 계속 근무하고 월 60시간(주 15시간) 이상이면 적용됩니다. 주 15시간 이상이면 주휴수당 대상과 거의 겹칩니다. 다만 3개월 미만 단기 근무 등 예외가 있으니 사업장에 확인하세요.',
    },
    {
      q: '월급은 주급 × 4주로 계산하면 안 되나요?',
      a: '4주로 곱하면 한 달을 28일로 보는 셈이라 실제보다 적습니다. 한 달은 평균 4.345주(365÷12÷7)이므로, 주급 × 4.345로 계산해야 1년치와 맞습니다. 이 계산기는 월 소정근로시간을 구해 시급을 곱하는 방식(주 40시간이면 209시간)을 씁니다.',
    },
  ],

  related: ['minimum-wage', 'salary', 'freelancer-tax'],
};
