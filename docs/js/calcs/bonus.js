import { computeSalary } from './salary.js?v=f54cf17c5b';
import { NATIONAL_PENSION } from '../data/rates.js?v=f54cf17c5b';
import { comma } from '../lib/money.js?v=f54cf17c5b';

/**
 * 성과급·상여금 실수령액.
 *
 * 핵심은 "성과급만 따로 세금을 매기는 게 아니다"라는 것이다.
 * 성과급은 그해 근로소득에 합산되어 이미 쌓인 소득 **위에** 얹히므로,
 * 평소 실효세율이 아니라 **한계세율**을 맞는다. 그래서 체감보다 훨씬 많이 떼인다.
 *
 * 계산 방법은 단순하고 정확하다 — 성과급이 없을 때와 있을 때의 연간 실수령액 차이를
 * 그대로 성과급의 실수령액으로 본다. 별도의 상여 세액 특례를 흉내내지 않는다.
 */
export function computeBonus({
  baseSalary,
  bonusAmount = 0,
  bonusRate = 0,
  monthlyBase = 0,
  mode = 'amount',
  nonTaxableMonthly = 200_000,
  dependents = 1,
  rateYear = 2026,
}) {
  const salary = Math.max(0, baseSalary || 0);
  const rate = Math.max(0, bonusRate || 0);

  // 산정 기준이 회사마다 다르다. 삼성 OPI·하이닉스 PS 는 연봉 대비,
  // 삼성 TAI·하이닉스 PI 는 월 기본급 대비다. 기준이 다르면 금액이 완전히 달라진다.
  let amount;
  if (mode === 'rate') amount = Math.round((salary * rate) / 100);
  else if (mode === 'monthlyBase') amount = Math.round((Math.max(0, monthlyBase || 0) * rate) / 100);
  else amount = Math.max(0, bonusAmount || 0);

  const opts = { nonTaxableMonthly, dependents, rateYear };
  const without = computeSalary({ annualSalary: salary, ...opts });
  const withBonus = computeSalary({ annualSalary: salary + amount, ...opts });

  const bonusNet = withBonus.annualNet - without.annualNet;
  const bonusDeduction = amount - bonusNet;

  // 항목별 증가분 — 성과급 때문에 늘어난 몫
  const pensionDelta = (withBonus.insurance.pension - without.insurance.pension) * 12;
  const healthDelta =
    (withBonus.insurance.health + withBonus.insurance.longTermCare
      - without.insurance.health - without.insurance.longTermCare) * 12;
  const employmentDelta = (withBonus.insurance.employment - without.insurance.employment) * 12;
  const taxDelta =
    withBonus.annualIncomeTax + withBonus.annualLocalTax
    - without.annualIncomeTax - without.annualLocalTax;

  return {
    rateYear: withBonus.rateYear,
    bonusAmount: amount,
    bonusNet,
    bonusDeduction,
    bonusEffectiveRate: amount > 0 ? bonusDeduction / amount : 0,
    baseEffectiveRate: salary > 0 ? (salary - without.annualNet) / salary : 0,
    pensionDelta,
    healthDelta,
    employmentDelta,
    taxDelta,
    without,
    withBonus,
    /** 국민연금 기준소득월액 상한을 이미 넘겼는지 */
    pensionCapped: pensionDelta === 0 && amount > 0,
  };
}

export default {
  slug: 'bonus',
  category: '급여·노동',
  title: '성과급·인센티브 실수령액 계산기 2026·2027 — OPI·PS 세금 공제율',
  h1: '성과급·인센티브 실수령액 계산기',
  summary:
    '성과급·인센티브(OPI·PS·TAI·PI)를 받을 때 소득세와 4대보험을 떼고 실제로 들어오는 금액을 계산합니다. 연봉 6,000만원에 성과급 3,000만원이면 실수령 2,165만원·공제율 27.8%(평소 실효세율 16.0%). 2026년과 2027년 1월 요율을 골라 확인하세요.',
  keywords: ['성과급 계산기', '성과급 실수령액', '인센티브 세금 계산', '인센티브 실수령', '상여금 세금', 'OPI 실수령액', 'PS 성과급 세금', '2027 성과급 세금', '삼성 성과급 계산기', '하이닉스 성과급 계산기'],
  featured: true,

  inputs: [
    {
      name: 'baseSalary',
      label: '기본 연봉 (성과급 제외)',
      type: 'number',
      unit: '원',
      default: 60_000_000,
      min: 0,
      step: 1_000_000,
      hint: '성과급을 뺀 평소 연봉입니다.',
    },
    {
      name: 'rateYear',
      label: '적용 요율',
      type: 'select',
      default: '2026',
      options: [
        { value: '2026', label: '2026년 요율 (국민연금 9.5%·건강보험 7.19%·장기요양 13.14%·고용보험 0.9%)' },
        { value: '2027', label: '2027년 1월부터 (국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%)' },
      ],
      hint: '2027년 1월 급여부터 국민연금 10%(근로자 5%)·장기요양 13.90%가 적용됩니다. 고용보험 2.0%(근로자 1.0%) 인상은 2026-12-29 국무회의에서 의결돼 2027-01-01 시행 예정이며, 이 계산은 공포 전 현행 0.9%로 계산합니다.',
    },
    {
      name: 'mode',
      label: '성과급 입력 방식',
      type: 'select',
      default: 'amount',
      options: [
        { value: 'amount', label: '금액으로 입력' },
        { value: 'rate', label: '연봉 대비 % (삼성전자 OPI 방식)' },
        { value: 'monthlyBase', label: '월 기본급 대비 % (삼성 TAI·SK하이닉스 PS·PI·현대차·LG전자 방식)' },
      ],
    },
    {
      name: 'monthlyBase',
      label: '월 기본급',
      type: 'number',
      unit: '원',
      default: 3_500_000,
      min: 0,
      step: 100_000,
      hint: '수당을 뺀 기본급입니다.',
      showWhen: { field: 'mode', values: ['monthlyBase'] },
    },
    {
      name: 'bonusAmount',
      label: '성과급 금액 (세전)',
      type: 'number',
      unit: '원',
      default: 30_000_000,
      min: 0,
      step: 1_000_000,
      showWhen: { field: 'mode', values: ['amount'] },
    },
    {
      name: 'bonusRate',
      label: '지급률 (%)',
      type: 'number',
      unit: '%',
      default: 50,
      min: 0,
      max: 5000,
      step: 5,
      hint: '선택한 입력 방식의 기준에 대한 비율입니다. 삼성전자 OPI는 연봉의 최대 50%, SK하이닉스 PS·LG전자 경영성과급·현대차 성과급은 월 기본급 대비 %로 발표됩니다. 발표된 지급률을 넣으세요.',
      showWhen: { field: 'mode', values: ['rate', 'monthlyBase'] },
    },
    {
      name: 'nonTaxableMonthly',
      label: '월 비과세액',
      type: 'number',
      unit: '원',
      default: 200_000,
      min: 0,
      step: 10_000,
    },
    {
      name: 'dependents',
      label: '부양가족 수 (본인 포함)',
      type: 'number',
      unit: '명',
      default: 1,
      min: 1,
      max: 10,
      step: 1,
    },
  ],

  compute(v) {
    const r = computeBonus(v);

    return {
      ...r,
      headline: [
        { label: `성과급 실수령액 (${r.rateYear}년 요율)`, value: r.bonusNet, unit: '원', primary: true },
        { label: '세전 성과급', value: r.bonusAmount, unit: '원' },
        { label: '떼이는 금액', value: r.bonusDeduction, unit: '원' },
        { label: '성과급 공제율', value: r.bonusEffectiveRate, unit: '%', kind: 'percent' },
      ],

      breakdown: {
        title: `세전 성과급 ${comma(r.bonusAmount)}원 중 실제로 남는 몫`,
        segments: [
          { label: '실수령액', value: r.bonusNet },
          { label: '4대보험 증가분', value: r.pensionDelta + r.healthDelta + r.employmentDelta },
          { label: '소득세 + 지방소득세 증가분', value: r.taxDelta },
        ],
      },

      steps: [
        {
          section: '성과급이 없다면',
          label: '연봉',
          value: v.baseSalary,
        },
        {
          section: '성과급이 없다면',
          label: '연 실수령액',
          value: r.without.annualNet,
          formula: `실효세율 ${(r.baseEffectiveRate * 100).toFixed(1)}%`,
        },

        {
          section: '성과급을 받으면',
          label: '연봉 + 성과급',
          value: v.baseSalary + r.bonusAmount,
          formula: `${comma(v.baseSalary)}원 + ${comma(r.bonusAmount)}원`,
        },
        {
          section: '성과급을 받으면',
          label: '연 실수령액',
          value: r.withBonus.annualNet,
        },
        {
          section: '성과급을 받으면',
          label: '= 성과급 실수령액',
          value: r.bonusNet,
          formula: '두 실수령액의 차이',
          note: '성과급만 따로 세금을 매기는 게 아니라, 그해 소득에 합산해 다시 계산한 차액이 실제로 손에 들어오는 돈입니다.',
          highlight: true,
        },

        {
          section: '성과급 때문에 늘어난 공제',
          label: '국민연금',
          value: -r.pensionDelta,
          formula: r.pensionCapped
            ? `기준소득월액 상한 ${comma(NATIONAL_PENSION.ceiling)}원을 이미 넘겨 늘지 않음`
            : '보수월액이 늘어난 만큼',
          note: r.pensionCapped
            ? '국민연금은 상한이 있어 고연봉자는 성과급을 받아도 더 내지 않습니다. 이 구간에서는 성과급 공제가 세금 위주로 구성됩니다.'
            : undefined,
          status: r.pensionCapped ? 'ok' : undefined,
        },
        { section: '성과급 때문에 늘어난 공제', label: '건강보험 + 장기요양', value: -r.healthDelta },
        { section: '성과급 때문에 늘어난 공제', label: '고용보험', value: -r.employmentDelta },
        {
          section: '성과급 때문에 늘어난 공제',
          label: '소득세 + 지방소득세',
          value: -r.taxDelta,
          note: '성과급은 이미 쌓인 소득 위에 얹히므로 가장 높은 세율 구간부터 맞습니다.',
        },
        {
          section: '성과급 때문에 늘어난 공제',
          label: '= 떼이는 금액 합계',
          value: r.bonusDeduction,
          highlight: true,
        },
        {
          section: '성과급 때문에 늘어난 공제',
          label: '성과급 공제율 vs 평소 실효세율',
          value: `${(r.bonusEffectiveRate * 100).toFixed(1)}% vs ${(r.baseEffectiveRate * 100).toFixed(1)}%`,
          kind: 'text',
          note: '성과급에서 떼이는 비율이 평소보다 높은 것이 정상입니다. 잘못 계산된 것이 아닙니다.',
          status: 'warn',
        },
      ],

      notes: [
        ...(r.rateYear === 2027
          ? ['<strong>2027년 요율 기준입니다.</strong> 국민연금 10%(근로자 5%)·건강보험 7.19% 동결·장기요양 13.90%를 적용했습니다. 고용보험 2.0%(근로자 1.0%) 인상안은 2026-12-29 국무회의에서 의결돼 2027년 1월 1일 시행 예정이지만 공포 전이라 현행 0.9%로 계산했습니다. 2027년 7월 이후 국민연금 기준소득월액 상한은 아직 고시되지 않아 6월까지의 659만원을 그대로 적용했습니다.']
          : []),
        '<strong>회사가 성과급을 줄 때 떼는 금액과는 다를 수 있습니다.</strong> 지급 시점에는 국세청 간이세액표(상여금 특례)로 원천징수하고, 최종 금액은 연말정산에서 정해집니다. 이 계산기는 <strong>연말정산까지 끝난 최종 기준</strong>입니다.',
        '성과급은 <strong>퇴직금에도 영향을 줍니다.</strong> 퇴직 전 1년간 받은 상여금은 3/12만큼 평균임금에 산입됩니다. <a href="/severance/">퇴직금 계산기</a>에 넣어보세요.',
        '<strong>회사별 성과급 제도는 이름과 기준이 제각각입니다.</strong> 삼성전자는 OPI(초과이익성과급, 연봉의 최대 50%)와 TAI(목표달성장려금, 기본급 기준 연 2회), SK하이닉스는 PS(초과이익분배금)와 PI(생산성격려금)를 씁니다. 지급률은 매년 사업부별로 달라지므로 <strong>이 계산기는 지급률을 가정하지 않고 직접 입력받습니다.</strong>',
        '스톡옵션 행사이익이나 우리사주는 과세 방식이 달라 이 계산기로는 계산되지 않습니다.',
        '회사별 제도에 맞춘 페이지도 있습니다 — <a href="/bonus/samsung/">삼성전자</a> · <a href="/bonus/sk-hynix/">SK하이닉스</a> · <a href="/bonus/hyundai/">현대자동차</a> · <a href="/bonus/lg/">LG전자</a>. 산정 기준(연봉 대비 / 기본급 대비)이 미리 맞춰져 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '성과급 3,000만원을 받으면 실제로 얼마가 들어오나요?',
      a: '기본 연봉에 따라 다릅니다. 연봉 6,000만원인 사람이 3,000만원을 받으면 실수령은 <b>2,165만원</b>이고 835만원이 빠집니다. 공제율 27.8%인데, 같은 사람의 평소 실효세율은 16.0%입니다. 성과급이 이미 쌓인 소득 <b>위에</b> 얹혀 한계세율을 맞기 때문입니다. 연봉 1억이면 성과급 공제율은 37.7%까지 올라갑니다.',
    },
    {
      q: '왜 성과급에서 유독 많이 떼이나요?',
      a: '소득세는 누진세라 소득이 쌓일수록 높은 세율 구간에 들어갑니다. 연봉 6,000만원이면 이미 24% 구간에 있고, 성과급은 그 위에 얹히므로 24%(또는 35%) 구간부터 과세됩니다. 평소 월급의 실효세율은 여러 구간의 평균이라 낮게 보이지만, 성과급은 가장 높은 구간만 맞습니다.',
    },
    {
      q: '삼성전자 OPI, SK하이닉스 PS 지급률은 얼마인가요?',
      a: '매년 사업부 실적에 따라 달라집니다. 삼성전자 OPI는 연봉의 최대 50%가 상한으로 알려져 있고, SK하이닉스 PS는 월 기본급(보도상 연봉의 1/20) 대비 지급률로 발표되며 2025년 9월 노사 합의로 기존 1,000% 상한이 폐지되어 상한이 없습니다(2025년 실적분 2,964%). 실제 지급률은 해마다 발표됩니다. 이 계산기는 <b>지급률을 가정하지 않습니다</b> — 확정되지 않은 수치를 넣으면 계산 전체가 틀리기 때문입니다. 발표된 지급률을 직접 넣으세요.',
    },
    {
      q: '고연봉자는 성과급 세금이 더 무거운가요?',
      a: '세금은 그렇습니다. 다만 <b>국민연금은 반대</b>입니다. 기준소득월액 상한(월 659만원, 연 7,908만원)을 이미 넘긴 사람은 성과급을 받아도 국민연금이 늘지 않습니다. 건강보험은 상한이 없어 계속 늘어납니다.',
    },
    {
      q: '성과급이 퇴직금에 반영되나요?',
      a: '네. 퇴직 전 1년간 지급받은 상여금은 3/12(3개월분)만큼 평균임금에 산입됩니다. 성과급을 받은 직후에 퇴직하면 퇴직금이 늘어납니다.',
    },
    {
      q: '2027년 1월에 받는 성과급은 세금이 더 늘어나나요?',
      a: '2027년 1월 급여부터 국민연금 10%(근로자 5%)·장기요양 13.90%가 적용됩니다. 연봉 6,000만원·성과급 3,000만원 기준으로 실수령은 2026년 요율 2,165만 2,860원에서 2027년 요율 <b>2,162만 3,100원</b>으로 약 29,760원 줄어듭니다. 고용보험 2.0%(근로자 1.0%) 인상은 2026-12-29 국무회의에서 의결돼 2027-01-01 시행 예정이지만 공포 전이라 현행 0.9%로 계산했습니다. 인상이 시행되면 지급액의 0.1%가 더 빠집니다(3,000만원이면 30,000원). 위 계산기의 “적용 요율”에서 2027년을 고르면 확인할 수 있습니다.',
    },
    {
      q: '성과급 세금을 줄이려면 연말정산에서 무엇을 해야 하나요?',
      a: '성과급은 근로소득에 합산돼 누진세율로 과세되므로 지급 자체를 조절하기 어렵다면 결정세액을 직접 줄이는 세액공제를 써야 합니다. 대표적으로 연금저축·IRP가 12월 31일까지 낸 금액에 대해 총급여 5,500만원 이하면 15%(지방소득세 포함 16.5%), 초과하면 12%(13.2%)를 세액공제합니다. 연금저축 600만원, IRP까지 합쳐 900만원이 한도라 900만원을 채우면 총급여 5,500만원 초과 기준 <b>118만 8,000원</b>, 이하 기준 <b>148만 5,000원</b>을 돌려받습니다. 자세한 내용은 <a href="/guides/bonus-take-home-pay-tax-2026/#save">세금 아끼는 법</a>과 <a href="/pension-tax/">연금저축·IRP 세액공제 계산기</a>에서 확인하세요.',
    },
  ],

  related: ['salary', 'year-end', 'severance'],
};
