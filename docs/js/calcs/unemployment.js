import { UNEMPLOYMENT_BENEFIT, UNEMPLOYMENT_BENEFIT_2027 } from '../data/rates.js?v=ca9fa0d62b';
import { won, comma } from '../lib/money.js?v=ca9fa0d62b';

/**
 * 이직일 기준 연도의 구직급여 상·하한을 고른다.
 *   2026 — 2026년 12월 31일 이전 이직자: 하한 66,048원 · 상한 68,100원
 *   2027 — 2027년 1월 1일 이후 이직자: 하한 68,480원 · 상한 약 70,568원
 *          (고용보험법 시행령 제68조, 대통령령 제37052호, 2026.12.31 공포·2027.1.1 시행)
 * 그 밖의 값은 2026년 기준(종전 금액)으로 떨어진다.
 */
export function unemploymentRates(year = 2026) {
  return Number(year) === 2027 ? UNEMPLOYMENT_BENEFIT_2027 : UNEMPLOYMENT_BENEFIT;
}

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
 * @param {object} p
 * @param {number} [p.quitYear=2026] 이직일 기준 연도 (2026 | 2027)
 */
export function computeUnemployment({ dailyAverageWage, age, insuredYears, quitYear = 2026 }) {
  const rates = unemploymentRates(quitYear);
  const year = rates === UNEMPLOYMENT_BENEFIT_2027 ? 2027 : 2026;
  const raw = won(dailyAverageWage * rates.rateOfAverageWage);
  const capped = Math.min(raw, rates.dailyCeiling);
  const dailyBenefit = Math.max(capped, rates.dailyFloor);
  const days = benefitDays(age, insuredYears);

  return {
    quitYear: year,
    raw,
    dailyBenefit,
    benefitDays: days,
    totalBenefit: dailyBenefit * days,
    monthlyBenefit: dailyBenefit * 30,
    hitCeiling: raw > rates.dailyCeiling,
    hitFloor: capped < rates.dailyFloor,
  };
}

export default {
  slug: 'unemployment',
  category: '급여·노동',
  title: '실업급여 계산기 2027 — 구직급여 1일 지급액·총 수령액 (2026년 이직자 포함)',
  h1: '실업급여 계산기',
  summary:
    '1일 평균임금과 고용보험 가입기간을 넣으면 이직일 기준 상·하한액을 적용한 구직급여 1일 지급액과 소정급여일수, 총 수령액을 계산합니다. 2027년 1월 1일 이후 이직자는 하한 68,480원·상한 약 70,568원, 2026년 12월 31일 이전 이직자는 종전 66,048~68,100원이 적용됩니다.',
  keywords: ['실업급여 계산기', '구직급여 계산', '실업급여 얼마', '실업급여 상한액 2027', '실업급여 68,480'],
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
    {
      name: 'quitYear',
      label: '이직일 기준 (마지막 근무일)',
      type: 'select',
      default: '2027',
      options: [
        { value: '2027', label: '2027년 1월 1일 이후 이직 — 하한 68,480원 · 상한 약 70,568원' },
        { value: '2026', label: '2026년 12월 31일 이전 이직 — 하한 66,048원 · 상한 68,100원' },
      ],
      hint: '금액은 신청일이 아니라 이직일(마지막 근무일) 기준입니다. 2026년 12월 31일까지 이직했다면 2027년에 신청해도 종전 금액이 적용됩니다.',
    },
  ],

  compute(v) {
    const r = computeUnemployment(v);
    const rates = unemploymentRates(v.quitYear);
    const is2027 = r.quitYear === 2027;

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
          formula: `하한 ${comma(rates.dailyFloor)}원 ~ 상한 ${is2027 ? '약 ' : ''}${comma(rates.dailyCeiling)}원`,
          note: r.hitFloor
            ? `계산값이 하한액보다 낮아 하한액이 적용됐습니다. 하한액은 이직일 최저임금의 80% × 8시간입니다(${is2027 ? '10,700원 × 8 × 80% = 68,480원' : '10,320원 × 8 × 80% = 66,048원'}).`
            : r.hitCeiling
              ? is2027
                ? '계산값이 상한액을 넘어 상한액이 적용됐습니다. 2027년 상한은 기초일액 상한(10,700원 × 8시간 × 1.374 = 117,614.4원)의 60%인 70,568.64원을 원 단위로 절사한 약 70,568원입니다(고용보험법 시행령 제68조).'
                : '계산값이 상한액을 넘어 상한액이 적용됐습니다. 2026년 이직자 상한은 68,100원입니다.'
              : '상·하한 사이라 계산값이 그대로 적용됩니다.',
          source: rates,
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
        is2027
          ? '<strong>2027년 1월 1일 이후 이직자</strong> 기준입니다. 1일 하한액은 <strong>68,480원</strong>(최저임금 10,700원 × 8시간 × 80%), 상한액은 <strong>약 70,568원</strong>(기초일액 상한 10,700원 × 8시간 × 1.374 = 117,614.4원의 60% = 70,568.64원, 원 단위 절사)입니다. 시행령에 원 미만 처리 규정이 없어 상한은 “약 70,568원”으로 표기하며 실제 지급 단위는 고용센터에서 확인하세요. 2026년 12월 31일 이전 이직자는 2027년에 신청해도 종전 66,048~68,100원이 적용됩니다(고용보험법 시행령 부칙 제2조).'
          : '<strong>2026년 12월 31일 이전 이직자</strong> 기준입니다. 2026년 구직급여 상한액은 <strong>68,100원</strong>, 하한액은 <strong>66,048원</strong>이며, 2027년에 신청해도 이직일 기준 금액이 그대로 적용됩니다. 2027년 1월 1일 이후 이직자는 위 “이직일 기준”을 2027년으로 바꾸세요(하한 68,480원·상한 약 70,568원).',
        '<strong>고용보험 가입 기준이 2027년 1월 1일부터 “월 소정근로시간 60시간 이상”에서 “월 보수 80만원 이상”으로 바뀌었습니다</strong>(고용보험법 시행령 제3조, 대통령령 제37052호, 2026.12.31 공포·2027.1.1 시행). 한 사업장에서 월 보수 80만원 이상이면 근로시간과 관계없이 가입되고, 80만원에 못 미쳐도 여러 사업의 보수를 합쳐 80만원 이상이면 본인이 신청해 가입할 수 있습니다.',
        '자발적 퇴사는 원칙적으로 수급 대상이 아닙니다. 다만 임금체불, 사업장 이전으로 통근 3시간 이상, 질병, 직장 내 괴롭힘 등은 정당한 이직 사유로 인정됩니다.',
        '이직일 이전 18개월간 피보험 단위기간이 <strong>180일 이상</strong>이어야 합니다. 가입기간(연수)과는 다른 조건이니 함께 확인하세요.',
        '구직급여를 주 7일에서 6일분으로 줄이는 고용보험법 개정안(의안 2223756)은 2027년 1월 2일 현재 국회 본회의 의결 전입니다. 법안 부칙상 시행일은 2027년 4월 1일이므로, 지금 신청·수급하는 사람은 현행 주 7일 기준 그대로입니다.',
      ],
    };
  },

  faq: [
    {
      q: '2027년 실업급여 상한액과 하한액은 얼마인가요?',
      a: '2027년 1월 1일 이후 이직자(1일 8시간 기준)는 하한 <b>68,480원</b>(최저임금 10,700원 × 8시간 × 80%), 상한 <b>약 70,568원</b>(기초일액 상한 10,700원 × 8시간 × 1.374 = 117,614.4원의 60% = 70,568.64원, 원 단위 절사)입니다. 2026년 12월 31일까지 이직했다면 2027년에 신청해도 종전 하한 66,048원·상한 68,100원이 적용됩니다(고용보험법 시행령 제68조, 대통령령 제37052호, 2026.12.31 공포·2027.1.1 시행).',
    },
    {
      q: '실업급여 상·하한 차이가 왜 이렇게 작나요?',
      a: '하한액은 최저임금의 80%(8시간 기준)에 연동돼 매년 오르는데, 상한액은 2019년부터 66,000원, 2026년 68,100원으로 정액에 묶여 있어 2027년에는 하한(68,480원)이 상한(68,100원)을 넘어버릴 상황이었습니다. 그래서 2027년부터 상한액도 최저임금에 연동(기초일액 상한 = 최저임금 × 8시간 × 1.374, 구직급여일액 상한 = 그 60%)해 하한의 약 103%로 정했습니다. 그 결과 2027년 폭은 2,088원으로 여전히 작아, 대부분의 수급자가 비슷한 금액을 받습니다.',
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
