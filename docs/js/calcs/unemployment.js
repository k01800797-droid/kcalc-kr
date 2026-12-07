import { UNEMPLOYMENT_BENEFIT } from '../data/rates.js?v=2026-12-07';
import { won, comma } from '../lib/money.js?v=2026-12-07';

/**
 * 소정급여일수 (고용보험법 별표1).
 * 50세 이상이거나 장애인이면 한 단계 더 받는다.
 */
export function benefitDays(age, insuredYears) {
  if (insuredYears < 1) return 120;
  const older = age >= 50;
  if (insuredYears < 3) return older ? 180 : 150;
  if (insuredYears < 5) return older ? 210 : 180;
  if (insuredYears < 10) return older ? 240 : 210;
  return older ? 270 : 240;
}

/**
 * 구직급여 = min(max(1일 평균임금 × 60%, 하한액), 상한액) × 소정급여일수
 */
export function computeUnemployment({ dailyAverageWage, age, insuredYears }) {
  const raw = won(dailyAverageWage * UNEMPLOYMENT_BENEFIT.rateOfAverageWage);
  const capped = Math.min(raw, UNEMPLOYMENT_BENEFIT.dailyCeiling);
  const dailyBenefit = Math.max(capped, UNEMPLOYMENT_BENEFIT.dailyFloor);
  const days = benefitDays(age, insuredYears);

  return {
    raw,
    dailyBenefit,
    benefitDays: days,
    totalBenefit: dailyBenefit * days,
    monthlyBenefit: dailyBenefit * 30,
    hitCeiling: raw > UNEMPLOYMENT_BENEFIT.dailyCeiling,
    hitFloor: capped < UNEMPLOYMENT_BENEFIT.dailyFloor,
  };
}

export default {
  slug: 'unemployment',
  category: '급여·노동',
  title: '실업급여 계산기 2026 — 구직급여 1일 지급액·총 수령액',
  h1: '실업급여 계산기',
  summary:
    '1일 평균임금과 고용보험 가입기간을 넣으면 2026년 상·하한액을 적용한 구직급여 1일 지급액과 소정급여일수, 총 수령액을 계산합니다.',
  keywords: ['실업급여 계산기', '구직급여 계산', '실업급여 얼마', '실업급여 상한액 2026'],
  featured: true,

  inputs: [
    {
      name: 'dailyAverageWage',
      label: '1일 평균임금',
      type: 'number',
      unit: '원',
      default: 120_000,
      min: 0,
      step: 1_000,
      hint: '퇴직 전 3개월 임금 총액 ÷ 그 기간 총일수. 월급 300만원이면 대략 10만원입니다.',
    },
    {
      name: 'age',
      label: '퇴사 당시 만 나이',
      type: 'number',
      unit: '세',
      default: 35,
      min: 15,
      max: 80,
      step: 1,
      hint: '만 50세 이상이면 소정급여일수가 한 단계 늘어납니다.',
    },
    {
      name: 'insuredYears',
      label: '고용보험 가입기간',
      type: 'number',
      unit: '년',
      default: 4,
      min: 0,
      max: 40,
      step: 0.5,
    },
  ],

  compute(v) {
    const r = computeUnemployment(v);

    return {
      ...r,
      headline: [
        { label: '1일 지급액', value: r.dailyBenefit, unit: '원', primary: true },
        { label: '소정급여일수', value: r.benefitDays, unit: '일' },
        { label: '총 예상 수령액', value: r.totalBenefit, unit: '원' },
        { label: '월 환산(30일)', value: r.monthlyBenefit, unit: '원' },
      ],
      steps: [
        {
          label: '평균임금의 60%',
          value: r.raw,
          formula: `${comma(v.dailyAverageWage)}원 × 60%`,
        },
        {
          label: '상·하한 적용',
          value: r.dailyBenefit,
          formula: `하한 ${comma(UNEMPLOYMENT_BENEFIT.dailyFloor)}원 ~ 상한 ${comma(UNEMPLOYMENT_BENEFIT.dailyCeiling)}원`,
          note: r.hitFloor
            ? '계산값이 하한액보다 낮아 하한액이 적용됐습니다. 하한액은 최저임금의 80% × 8시간입니다.'
            : r.hitCeiling
              ? '계산값이 상한액을 넘어 상한액이 적용됐습니다.'
              : '상·하한 사이라 계산값이 그대로 적용됩니다.',
          source: UNEMPLOYMENT_BENEFIT,
          highlight: true,
        },
        {
          label: '소정급여일수',
          value: r.benefitDays,
          unit: '일',
          formula: `만 ${v.age}세 · 가입 ${v.insuredYears}년`,
          note:
            v.age >= 50
              ? '만 50세 이상이라 한 단계 위 일수가 적용됐습니다.'
              : '만 50세 미만 기준입니다.',
        },
        {
          label: '총 예상 수령액',
          value: r.totalBenefit,
          formula: `${comma(r.dailyBenefit)}원 × ${r.benefitDays}일`,
          highlight: true,
        },
      ],
      notes: [
        '2026년 구직급여 상한액은 <strong>68,100원</strong>, 하한액은 <strong>66,048원</strong>입니다. 상·하한 폭이 2,052원밖에 안 되기 때문에 <strong>월급이 어느 정도만 되면 거의 모두가 하한액~상한액 사이에 걸립니다.</strong>',
        '자발적 퇴사는 원칙적으로 수급 대상이 아닙니다. 다만 임금체불, 사업장 이전으로 통근 3시간 이상, 질병, 직장 내 괴롭힘 등은 정당한 이직 사유로 인정됩니다.',
        '이직일 이전 18개월간 피보험 단위기간이 <strong>180일 이상</strong>이어야 합니다. 가입기간(연수)과는 다른 조건이니 함께 확인하세요.',
      ],
    };
  },

  faq: [
    {
      q: '실업급여 상한액과 하한액 차이가 왜 이렇게 작나요?',
      a: '하한액은 최저임금에 연동(최저임금의 80% × 8시간)돼 매년 오르는데, 상한액은 2019년부터 66,000원으로 오래 묶여 있었습니다. 2026년에 7년 만에 68,100원으로 올랐지만 하한액도 함께 올라 차이는 2,052원에 불과합니다. 사실상 대부분의 수급자가 비슷한 금액을 받습니다.',
    },
    {
      q: '1일 평균임금은 어떻게 구하나요?',
      a: '퇴직 전 3개월간 받은 임금 총액을 그 기간의 총 일수(보통 89~92일)로 나눕니다. 상여금과 연차수당은 연간 지급액의 3/12만 더합니다.',
    },
    {
      q: '소정급여일수는 어떻게 정해지나요?',
      a: '고용보험 가입기간과 퇴사 당시 만 나이로 정해집니다. 가입 1년 미만은 120일, 10년 이상이면 240일(만 50세 이상은 270일)까지 받습니다.',
    },
  ],

  related: ['severance', 'salary'],
};
