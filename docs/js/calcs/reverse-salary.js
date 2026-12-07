import { computeSalary } from './salary.js?v=204412d2dc';
import { comma } from '../lib/money.js?v=204412d2dc';

/** 탐색 단위 — 연봉 1만원 */
const STEP = 10_000;
/** 탐색 상한 — 연봉 100억 */
const MAX_UNITS = 1_000_000;

/**
 * 목표 월 실수령액을 채우는 **최소 연봉**을 찾는다.
 *
 * 실수령액은 연봉에 대해 단조증가한다(테스트로 1,880개 구간 전수 확인).
 * 따라서 이분탐색이 성립한다. 공식이 아니라 탐색인 이유는,
 * 4대보험 상한·구간별 공제·세액공제 한도가 얽혀 역함수를 닫힌 형태로 쓸 수 없기 때문이다.
 */
export function computeReverseSalary({ targetMonthlyNet, nonTaxableMonthly = 200_000, dependents = 1 }) {
  const target = Math.max(0, targetMonthlyNet || 0);
  const netAt = (units) =>
    computeSalary({ annualSalary: units * STEP, nonTaxableMonthly, dependents }).monthlyNet;

  if (target === 0) {
    return {
      requiredAnnualSalary: 0,
      requiredMonthlyGross: 0,
      annualDeduction: 0,
      iterations: 0,
      detail: computeSalary({ annualSalary: 0, nonTaxableMonthly, dependents }),
    };
  }

  let lo = 0;
  let hi = MAX_UNITS;
  let iterations = 0;
  while (lo < hi) {
    iterations += 1;
    const mid = Math.floor((lo + hi) / 2);
    if (netAt(mid) >= target) hi = mid;
    else lo = mid + 1;
  }

  const requiredAnnualSalary = lo * STEP;
  const detail = computeSalary({ annualSalary: requiredAnnualSalary, nonTaxableMonthly, dependents });

  return {
    requiredAnnualSalary,
    requiredMonthlyGross: detail.monthlyGross,
    annualDeduction: requiredAnnualSalary - detail.monthlyNet * 12,
    iterations,
    detail,
  };
}

export default {
  slug: 'reverse-salary',
  category: '급여·노동',
  title: '실수령액 역산 계산기 — 원하는 실수령액을 받으려면 연봉이 얼마여야 하나',
  h1: '실수령액 역산 계산기',
  summary:
    '받고 싶은 월 실수령액을 넣으면 그 금액을 채우는 데 필요한 최소 세전 연봉을 찾아줍니다. 연봉 협상이나 이직 조건을 따질 때 쓰세요.',
  keywords: ['실수령액 역산', '실수령액 역계산', '월 실수령 300 연봉', '희망 연봉 계산', '연봉 협상 계산기'],
  featured: true,

  inputs: [
    {
      name: 'targetMonthlyNet',
      label: '받고 싶은 월 실수령액',
      type: 'number',
      unit: '원',
      default: 3_000_000,
      min: 0,
      step: 100_000,
    },
    {
      name: 'nonTaxableMonthly',
      label: '월 비과세액',
      type: 'number',
      unit: '원',
      default: 200_000,
      min: 0,
      step: 10_000,
      hint: '식대는 월 20만원까지 비과세입니다.',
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
    const r = computeReverseSalary(v);
    const d = r.detail;

    return {
      ...r,
      headline: [
        { label: '필요한 세전 연봉', value: r.requiredAnnualSalary, unit: '원', primary: true },
        { label: '세전 월급', value: r.requiredMonthlyGross, unit: '원' },
        { label: '실제 월 실수령액', value: d.monthlyNet, unit: '원' },
        { label: '연간 총 공제액', value: r.annualDeduction, unit: '원' },
      ],
      steps: [
        {
          label: '목표 월 실수령액',
          value: v.targetMonthlyNet,
        },
        {
          label: '필요한 세전 연봉',
          value: r.requiredAnnualSalary,
          formula: `이분탐색 ${r.iterations}회 (1만원 단위)`,
          note: '실수령액은 연봉에 대해 단조증가하므로 이분탐색으로 최소값을 정확히 찾을 수 있습니다. 4대보험 상한과 구간별 공제가 얽혀 있어 닫힌 공식으로는 역산되지 않습니다.',
          highlight: true,
        },
        {
          label: '이 연봉의 실제 월 실수령액',
          value: d.monthlyNet,
          formula: `목표보다 ${comma(d.monthlyNet - v.targetMonthlyNet)}원 많음`,
          note: '1만원 단위로 찾기 때문에 목표를 살짝 넘습니다. 이보다 1만원 낮은 연봉은 목표를 채우지 못합니다.',
        },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '세전 월급', value: d.monthlyGross },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '국민연금', value: -d.insurance.pension },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '건강보험', value: -d.insurance.health },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '장기요양보험', value: -d.insurance.longTermCare },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '고용보험', value: -d.insurance.employment },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '소득세', value: -d.monthlyIncomeTax },
        { section: '이 연봉에서 빠져나가는 돈 (월)', label: '지방소득세', value: -d.monthlyLocalTax },
        {
          section: '이 연봉에서 빠져나가는 돈 (월)',
          label: '월 실수령액',
          value: d.monthlyNet,
          highlight: true,
        },
      ],
      notes: [
        '이 계산기도 <strong>연말정산 기준</strong>입니다. 매달 통장에 찍히는 금액은 간이세액표를 따르므로 다를 수 있습니다.',
        '연봉 협상에서는 <strong>비과세 항목을 늘리는 것</strong>이 연봉을 올리는 것보다 효율적일 수 있습니다. 식대 20만원은 4대보험료와 소득세를 모두 피해가기 때문입니다.',
        '퇴직금이 연봉에 포함된 계약(연봉÷13)이라면 여기서 나온 연봉보다 더 높게 계약해야 합니다.',
      ],
    };
  },

  faq: [
    {
      q: '월 실수령 300만원을 받으려면 연봉이 얼마여야 하나요?',
      a: '부양가족 본인 1명, 월 비과세 20만원 기준으로 약 4,100만원대가 필요합니다. 정확한 금액은 위 계산기에서 확인하세요. 부양가족이 늘면 필요한 연봉은 줄어듭니다.',
    },
    {
      q: '왜 공식으로 바로 안 나오고 탐색을 하나요?',
      a: '연봉이 오르면 국민연금은 상한(월 659만원)에서 멈추고, 근로소득공제율은 구간마다 달라지고, 근로소득세액공제 한도도 총급여 구간별로 꺾입니다. 이 조건들이 얽혀 있어 역함수를 하나의 식으로 쓸 수 없습니다. 대신 실수령액이 연봉에 대해 반드시 증가한다는 성질을 이용해 이분탐색으로 정확한 최소값을 찾습니다.',
    },
    {
      q: '연봉을 올리는 것과 비과세를 늘리는 것 중 뭐가 유리한가요?',
      a: '비과세가 훨씬 효율적입니다. 비과세액은 4대보험료 산정 기준에서도 빠지고 과세표준에서도 빠집니다. 식대 20만원을 비과세로 받으면 연봉을 약 300만원 올린 것과 비슷한 효과가 납니다.',
    },
  ],

  related: ['salary', 'four-insurance', 'overtime'],
};
