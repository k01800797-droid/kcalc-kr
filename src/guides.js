/**
 * 실속 가이드 — 검색으로 들어오는 사람이 궁금해하는 질문에 답하는 정보 글.
 *
 * 원칙:
 *  1. 본문의 표와 예시 숫자는 **계산 엔진에서 직접 뽑는다.** 손으로 적으면 요율이 바뀔 때
 *     계산기와 글이 어긋나고, 어긋난 글은 계산기보다 더 큰 신뢰 손실을 만든다.
 *  2. 광고 단위·제휴 링크를 넣지 않는다. 애드센스 심사 중인 사이트의 본문에 광고를 손으로
 *     배치하면 정책 위반 소지가 있다. 광고는 <head> 스니펫 하나로만 둔다.
 *  3. 법령·요율을 단정할 때는 기준일과 근거를 함께 적는다. 확인하지 않은 수치는 쓰지 않는다.
 */
import { comma, won as truncate } from './lib/money.js';
import { SITE } from './site.js';
import { computeSalary } from './calcs/salary.js';
import { computeBonus } from './calcs/bonus.js';
import { computeOvertime } from './calcs/overtime.js';
import { computePensionTax } from './calcs/pension-tax.js';
import { computeBrokerageFee } from './calcs/brokerage-fee.js';
import { computeLoan } from './calcs/loan.js';
import { computeStockAverage } from './calcs/stock-average.js';
import { computePartTimePay } from './calcs/part-time-pay.js';
import { cardDeduction, computeYearEnd } from './calcs/year-end.js';
import { evaluateDividend } from './calcs/dividend.js';
import { computeOverseasStockTax } from './calcs/overseas-stock-tax.js';
import { computeDsr, maxPrincipalFor } from './calcs/dsr.js';
import { simulateAnnualTax, withholdFreelance, grossFromNet } from './calcs/freelancer-tax.js';
import { computeSeverance } from './calcs/severance.js';
import { computeRetirementTax } from './calcs/retirement-tax.js';
import { computeTransferTax, longTermDeductionRate } from './calcs/transfer-tax.js';
import { computeAcquisitionTax } from './calcs/acquisition-tax.js';
import { computeUnemployment, benefitDays } from './calcs/unemployment.js';
import { employeePremiums } from './calcs/four-insurance.js';
import { accruedDays, computeAnnualLeave } from './calcs/annual-leave.js';
import { computeMinimumWage } from './calcs/minimum-wage.js';
import { computeGiftTax } from './calcs/gift-tax.js';
import { computeInheritance } from './calcs/inheritance-tax.js';
import { computeCarTax } from './calcs/car-tax.js';
import { computeVat } from './calcs/vat.js';
import { computeDeposit } from './calcs/deposit.js';
import { computeJeonse, toDeposit } from './calcs/jeonse.js';
import { computePyeong } from './calcs/pyeong.js';
import { computePropertyTax } from './calcs/property-tax.js';
import { computeDiscount } from './calcs/discount.js';
import { progressiveTax, earnedIncomeTaxCredit } from './lib/tax.js';
import {
  MINIMUM_WAGE,
  INCOME_TAX_BRACKETS,
  BUSINESS_STANDARD_TAX_CREDIT,
  LOCAL_INCOME_TAX_RATE,
  STANDARD_TAX_CREDIT,
  UNEMPLOYMENT_BENEFIT,
  NATIONAL_PENSION,
  HEALTH_INSURANCE,
  LONG_TERM_CARE,
  EMPLOYMENT_INSURANCE,
  GIFT_TAX_BRACKETS,
  GIFT_DEDUCTIONS,
  MARRIAGE_BIRTH_GIFT_DEDUCTION,
  INHERITANCE_TAX,
  CAR_TAX,
  PENSION_ACCOUNT_CREDIT,
  PENSION_CREDIT_META,
  BROKERAGE_FEE,
  PYEONG_TO_SQM,
  PROPERTY_TAX,
} from './data/rates.js';

/** 가이드 페이지는 /guides/<slug>/ 에 놓이므로 사이트 루트까지 두 단계 올라간다. */
const UP = '../../';

const num = (n) => comma(Math.round(n));
const won = (n) => `${num(n)}원`;
const manwon = (n) => `${num(n / 10_000)}만원`;
const pct = (r, digits = 1) => `${(r * 100).toFixed(digits)}%`;
const plain = (html) => html.replace(/<[^>]+>/g, ' ');

/** 연봉별 표에 쓰는 구간 — 100만원 단위가 아니라 사람들이 실제로 비교하는 단위로 끊는다. */
const SALARY_TABLE_ANNUALS = [
  30_000_000, 35_000_000, 40_000_000, 45_000_000, 50_000_000, 60_000_000, 70_000_000, 80_000_000,
  90_000_000, 100_000_000,
];

/** 연봉 표의 한 행 — 계산기와 같은 코드(computeSalary)로 계산한다. */
function salaryRow(annual) {
  const r = computeSalary({ annualSalary: annual, nonTaxableMonthly: 200_000, dependents: 1 });
  return {
    annual,
    monthlyGross: r.monthlyGross,
    insurance: r.insurance.total,
    tax: r.monthlyIncomeTax + r.monthlyLocalTax,
    monthlyNet: r.monthlyNet,
    annualNet: r.annualNet,
    effective: r.effectiveTaxRate,
  };
}

function salaryTable() {
  const rows = SALARY_TABLE_ANNUALS.map(salaryRow);
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연봉(세전)</th><th>월 세전</th><th>4대보험</th><th>소득세+지방세</th><th>월 실수령액</th><th>실효세율</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr>
    <td class="val">${manwon(r.annual)}</td>
    <td class="val">${num(r.monthlyGross)}</td>
    <td class="val">${num(r.insurance)}</td>
    <td class="val">${num(r.tax)}</td>
    <td class="val"><strong>${num(r.monthlyNet)}</strong></td>
    <td class="val">${pct(r.effective, 2)}</td>
  </tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부양가족 본인 1명·월 비과세 20만원(식대) 기준. <a href="${UP}salary-table/">100만원 단위 전체 표</a>도 있습니다.</p>`;
}

/** 5,000만원 한 건을 월·연 단위로 끝까지 푼 표. */
function salaryBreakdown() {
  const v = { annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 };
  const r = computeSalary(v);
  const ins = r.insurance;
  const rows = [
    ['월 세전 급여', r.monthlyGross, `연봉 ${manwon(v.annualSalary)} ÷ 12`],
    ['비과세(식대)', -r.nonTaxable, '세금·보험료 대상에서 빠짐'],
    ['국민연금', -ins.pension, `${num(ins.pensionBase)} × 4.75%`],
    ['건강보험', -ins.health, `${num(r.taxableMonthly)} × 3.595%`],
    ['장기요양보험', -ins.longTermCare, '건강보험료 × 13.14%'],
    ['고용보험', -ins.employment, `${num(r.taxableMonthly)} × 0.9%`],
    ['소득세', -r.monthlyIncomeTax, `연간 결정세액 ${num(r.annualIncomeTax)} ÷ 12`],
    ['지방소득세', -r.monthlyLocalTax, '소득세의 10%'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>월 급여에서 빠지는 것</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, formula]) =>
      `<tr><td>${label}</td><td class="val">${value < 0 ? '-' : ''}${num(Math.abs(value))}</td><td class="note">${formula}</td></tr>`,
  )
  .join('\n')}
  <tr class="hl"><td>월 실수령액</td><td class="val">${num(r.monthlyNet)}</td><td class="note">세전 ${num(r.monthlyGross)} − 공제 ${num(r.monthlyDeductionTotal)}</td></tr>
  <tr><td>연 실수령액</td><td class="val">${num(r.annualNet)}</td><td class="note">월 실수령액 × 12</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 같은 조건으로 <a href="${UP}salary/">연봉 실수령액 계산기</a>에서 직접 바꿔 볼 수 있습니다.</p>`;
}

/** 연말정산 기준 소득세가 나온 과정 — 표 하나로 보여준다. */
function salaryTaxSteps() {
  const v = { annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 };
  const r = computeSalary(v);
  const rows = [
    ['총급여액', r.grossForTax, `연봉 − 비과세 ${num(r.nonTaxable * 12)}`],
    ['− 근로소득공제', -r.earnedDeduction, '소득세법 제47조 (한도 2,000만원)'],
    ['− 기본공제', -r.personalDeduction, '본인 1명 × 150만원'],
    ['− 연금보험료공제', -r.annualPension, '국민연금 본인부담 연액'],
    ['− 보험료 특별소득공제', -r.insuranceDeduction, '건강·장기요양·고용보험 본인부담 연액'],
    ['= 과세표준', r.taxBase, ''],
    ['산출세액', r.computedTax, '과세표준 × 15% − 누진공제 126만원'],
    ['− 근로소득세액공제', -r.taxCredit, '총급여 구간별 한도'],
    ['− 표준세액공제', -130_000, '특별세액공제를 받지 않았을 때'],
    ['= 연간 결정세액', r.annualIncomeTax, ''],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연간 소득세 계산</th><th>금액</th><th>근거</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, note]) =>
      `<tr${label.startsWith('=') ? ' class="hl"' : ''}><td>${label}</td><td class="val">${value < 0 ? '-' : ''}${num(Math.abs(value))}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 지방소득세는 결정세액의 10%로 따로 ${num(r.annualLocalTax)}원입니다.</p>`;
}

/** 연금계좌 세액공제 — 총급여 구간별로 실제 돌아오는 금액. */
function pensionCreditTable() {
  const cases = [
    { gross: 50_000_000, label: '총급여 5,000만원' },
    { gross: 60_000_000, label: '총급여 6,000만원' },
  ];
  const rows = [];
  for (const c of cases) {
    for (const [ps, irp] of [
      [3_000_000, 0],
      [6_000_000, 0],
      [6_000_000, 3_000_000],
    ]) {
      const p = computePensionTax({ annualIncome: c.gross, incomeType: 'earned', pensionSaving: ps, irp });
      rows.push(
        `<tr><td>${c.label}</td><td class="val">${manwon(ps + irp)}</td><td class="val">${pct(p.rate, 0)}</td><td class="val"><strong>${num(p.totalCredit)}</strong></td><td class="val">${num(p.excluded)}</td></tr>`,
      );
    }
  }
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>납입액</th><th>공제율</th><th>돌려받는 세금</th><th>공제 못 받는 금액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연금저축 단독 한도 600만원, IRP·퇴직연금 합산 900만원. 돌려받는 세금은 소득세 공제액에 지방소득세 10%를 더한 값입니다.</p>`;
}

/** 신용카드 소득공제 — 같은 지출이라도 결제수단에 따라 공제액이 달라진다. */
function cardDeductionTable() {
  const cases = [
    { gross: 50_000_000, label: '신용카드만 2,000만', spend: { credit: 20_000_000 } },
    { gross: 50_000_000, label: '신용 1,250만 + 체크 750만', spend: { credit: 12_500_000, debit: 7_500_000 } },
    { gross: 50_000_000, label: '신용 1,250만 + 체크 500만 + 전통시장 150만 + 대중교통 100만', spend: { credit: 12_500_000, debit: 5_000_000, market: 1_500_000, transit: 1_000_000 } },
    { gross: 80_000_000, label: '신용카드만 2,500만', spend: { credit: 25_000_000 } },
    { gross: 80_000_000, label: '신용 2,000만 + 체크 500만', spend: { credit: 20_000_000, debit: 5_000_000 } },
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>결제수단별 사용액</th><th>소득공제액</th></tr></thead>
  <tbody>
${cases
  .map(
    (c) =>
      `<tr><td class="val">${manwon(c.gross)}</td><td>${c.label}</td><td class="val"><strong>${num(cardDeduction(c.gross, c.spend, 0))}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 자녀 없음 기준. 소득공제액에 한계세율(총급여 5,000만원이면 15%)을 곱한 만큼 세금이 줄어듭니다.</p>`;
}

/** 배당소득 종합과세 — 배당만 있을 때의 세금. */
function dividendOnlyTable() {
  const rows = [10_000_000, 20_000_000, 30_000_000, 50_000_000, 100_000_000, 200_000_000].map((d) => {
    const r = evaluateDividend({ domestic: d, otherIncome: 0, dependents: 1 });
    return `<tr><td class="val">${manwon(d)}</td><td class="val">${num(r.prepaid)}</td><td class="val">${num(r.additional)}</td><td class="val"><strong>${num(r.netDividend)}</strong></td><td class="val">${pct(r.effectiveRate, 2)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>국내 배당(세전)</th><th>원천징수 15.4%</th><th>5월 추가 납부</th><th>세후 수령</th><th>실효세율</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 다른 소득(연봉 등)이 전혀 없고 국내 배당만 있는 경우입니다. 지방소득세 포함.</p>`;
}

/** 배당소득 + 근로소득 — 다른 소득이 있으면 추가 부담이 생기는 지점을 보여준다. */
function dividendWithSalaryTable() {
  const cases = [
    { gross: 50_000_000, dividend: 10_000_000 },
    { gross: 50_000_000, dividend: 30_000_000 },
    { gross: 50_000_000, dividend: 50_000_000 },
    { gross: 100_000_000, dividend: 30_000_000 },
  ];
  const rows = cases.map((c) => {
    const r = evaluateDividend({ domestic: c.dividend, otherIncome: c.gross, dependents: 1 });
    const total = r.prepaid + r.additional;
    return `<tr><td class="val">${manwon(c.gross)}</td><td class="val">${manwon(c.dividend)}</td><td class="val">${num(r.prepaid)}</td><td class="val">${num(r.additional)}</td><td class="val"><strong>${num(total)}</strong></td><td class="val">${pct(r.effectiveRate, 2)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연봉</th><th>국내 배당</th><th>원천징수</th><th>5월 추가 납부</th><th>배당에 붙은 세금 합계</th><th>실효세율</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부양가족 본인 1명 기준. 배당세액공제(배당가산 10%만큼)와 비교과세를 반영한 결과입니다.</p>`;
}

const salaryGuide = {
  slug: 'salary-take-home-pay-2026',
  category: '급여·연말정산',
  h1: '연봉 5,000만 실수령액 357만 원?',
  title: '연봉 5,000만 실수령액 357만 원? — 2026~2027 연봉 실수령액 표, 3,000만·5,000만·1억 세금 공제',
  description:
    '2026년 요율(국민연금 9.5%, 건강보험 7.19%)로 계산한 연봉 3,000만~1억원 실수령액 표와 4대보험·소득세 공제 구조를 연봉 5,000만원 사례로 끝까지 풀었습니다.',
  summary:
    '연봉 3,000만~1억원의 월 실수령액 표와, 5,000만원 한 건이 4대보험·소득세로 빠지는 순서를 계산 과정까지 풀어 정리했습니다.',
  keywords: ['연봉 실수령액', '2026 실수령액 표', '월급 실수령액', '4대보험 공제', '연봉 5000 실수령액'],
  relatedGuides: [
    'four-insurance-rates-2026-2027',
    'year-end-tax-refund-checklist-2026',
    'severance-retirement-tax-irp-2026',
    'freelancer-33-refund-2026',
  ],
  related: ['salary', 'salary-table', 'four-insurance', 'reverse-salary'],
  faq: [
    {
      q: '계산기마다 실수령액이 다른데 어느 쪽이 맞나요?',
      a: '둘 다 틀리지 않았을 수 있습니다. 대부분의 계산기는 회사가 매달 임시로 떼는 <b>근로소득 간이세액표</b>를 쓰고, 이 사이트는 <b>연말정산으로 확정되는 1년 치 세금</b>을 12로 나눕니다. 연말정산 때 정산되므로 두 값의 차이가 곧 환급액 또는 추가 납부액입니다.',
    },
    {
      q: '연봉이 2배가 되면 실수령액도 2배가 되나요?',
      a: '아닙니다. 4대보험은 요율이 일정하지만 국민연금에 상한(기준소득월액 659만원)이 있고, 소득세는 구간별로 세율이 올라갑니다. 연봉 3,000만원의 월 실수령액은 225만원대, 6,000만원은 420만원대로 세전이 2배가 되어도 실수령액은 1.87배 정도입니다.',
    },
    {
      q: '2026년에 실수령액이 줄었나요?',
      a: '같은 연봉이라면 2025년보다 조금 줄었습니다. 국민연금 요율이 9%에서 9.5%로, 건강보험이 7.09%에서 7.19%로, 장기요양보험이 건강보험료 대비 12.95%에서 13.14%로 모두 올랐기 때문입니다.',
    },
    {
      q: '표의 금액이 제 통장 입금액과 다른 이유는?',
      a: '표는 부양가족 본인 1명, 비과세 식대 20만원, 특별세액공제 없음, 연말정산이 끝난 상태를 가정합니다. 부양가족이 많거나 연금계좌·의료비·월세 공제가 있으면 실제 세금은 더 적어지고, 반대로 성과급이 많거나 이직을 했다면 더 낼 수도 있습니다.',
    },
  ],
  body: () => `
<p class="lead">연봉 3,000만원과 5,000만원은 세전으로 2,000만원 차이지만, 통장에 들어오는 돈은 그만큼 차이 나지 않습니다. 4대보험료와 소득세가 단순 비례가 아니라 <strong>구간과 상한</strong>으로 붙기 때문입니다. 이 글은 2026년 요율로 연봉 3,000만~1억원의 실수령액을 표로 정리하고, 5,000만원 한 건을 계산 순서대로 끝까지 풀어봅니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#order">월급에서 빠지는 돈의 순서</a></li>
    <li><a href="#table">2026년 연봉별 월 실수령액 표</a></li>
    <li><a href="#breakdown">연봉 5,000만원, 숫자로 끝까지</a></li>
    <li><a href="#pension-cap">국민연금은 659만원에서 멈춘다</a></li>
    <li><a href="#why-different">다른 계산기와 금액이 다른 이유</a></li>
    <li><a href="#increase">실수령액을 늘리는 네 가지</a></li>
  </ol>
</nav>

<h2 id="order">1. 월급에서 빠지는 돈의 순서</h2>
<p>세전 월급에서 먼저 빠지는 것은 세금이 아니라 <strong>4대보험료</strong>입니다. 보험료는 월급 전액이 아니라 비과세액(식대 등)을 뺀 <em>보수월액</em>에 요율을 곱해 떼고, 소득세는 1년 치 세금을 미리 나눠 떼는 방식이라 4대보험보다 계산이 복잡합니다.</p>

<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>항목</th><th>2026년 근로자 부담</th><th>비고</th></tr></thead>
  <tbody>
    <tr><td>국민연금</td><td class="val">4.75%</td><td class="note">총 9.5%. 1998년 이후 첫 인상</td></tr>
    <tr><td>건강보험</td><td class="val">3.595%</td><td class="note">총 7.19%. 보수월액보험료 상한 월 9,183,480원(근로자 4,591,740원)</td></tr>
    <tr><td>장기요양보험</td><td class="val">건강보험료의 13.14%</td><td class="note">소득 대비 0.9448%</td></tr>
    <tr><td>고용보험</td><td class="val">0.9%</td><td class="note">실업급여 부담분만. 나머지는 사업주</td></tr>
    <tr><td>산재보험</td><td class="val">0%</td><td class="note">전액 사업주 부담 — 급여에서 빠지지 않음</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">2026년 1월 1일 이후 적용분. 국민연금 기준소득월액 상·하한은 2026년 7월 1일부터 상한 6,590,000원 / 하한 410,000원입니다. 전체 요율은 <a href="${UP}rates/">2026년 요율 총정리</a>에 출처와 함께 모아 두었습니다.</p>

<p>4대보험을 떼고 나면 소득세와 지방소득세가 남습니다. 회사는 국세청 <strong>근로소득 간이세액표</strong>로 매달 임시 금액을 떼고, 다음 해 2월 연말정산에서 1년 치 실제 세금을 다시 계산해 차액을 돌려주거나 더 받습니다. 그래서 &ldquo;월 실수령액&rdquo;은 두 가지 뜻이 될 수 있습니다 — 매달 통장에 찍히는 금액과, 연말정산까지 끝난 뒤의 평균 금액입니다. 이 사이트는 <strong>뒤쪽</strong>을 씁니다.</p>

<h2 id="table">2. 2026년 연봉별 월 실수령액 표</h2>
<p>아래 표는 <a href="${UP}salary/">연봉 실수령액 계산기</a>와 <strong>같은 코드</strong>로 계산했습니다. 부양가족은 본인 1명, 비과세 식대는 월 20만원, 특별세액공제(의료비·교육비·카드·월세)는 반영하지 않았습니다.</p>
${salaryTable()}

<p>표에서 눈여겨볼 지점은 세 가지입니다.</p>
<ul class="notes">
  <li><strong>연봉이 500만원 오르면 실수령액은 32만원만 늘어납니다.</strong> 3,500만원에서 4,000만원으로 오르면 세전 월급은 416,667원 늘지만, 4대보험 40,489원과 소득세·지방세 55,131원이 함께 늘어 321,047원이 남습니다. 세전 인상분의 약 77%만 통장에 들어오는 셈입니다.</li>
  <li><strong>고연봉 구간에서는 4대보험 비중이 줄어듭니다.</strong> 연봉 5,000만원은 4대보험이 월급의 9.25%지만, 1억원은 8.60%입니다. 국민연금이 상한에서 멈추기 때문입니다.</li>
  <li><strong>실효세율은 세금만의 비율입니다.</strong> 5,000만원이 5.17%, 1억원이 12.21%입니다. 4대보험은 세금이 아니라 보험료라 이 비율에서 뺐습니다.</li>
</ul>

<h2 id="breakdown">3. 연봉 5,000만원, 숫자로 끝까지</h2>
<p>가장 많이 찾는 연봉 5,000만원을 예로, 세전 월급이 어떻게 나뉘는지 보겠습니다. 월 세전은 4,166,666원, 여기서 비과세 식대 20만원을 빼면 보험료와 세금을 매기는 기준금액이 됩니다.</p>
${salaryBreakdown()}

<p>월 단위 숫자는 이렇게 나옵니다. 이제 같은 금액의 <strong>연간 소득세</strong>가 어떻게 정해지는지 보겠습니다. 순서는 연말정산과 똑같습니다 — 소득공제로 과세표준을 줄이고, 거기에 세율을 곱해 산출세액을 구한 뒤, 세액공제로 깎습니다.</p>
${salaryTaxSteps()}

<p>여기서 중요한 것은 <strong>표준세액공제 13만원만 넣었다는 점</strong>입니다. 의료비·교육비·기부금·월세·신용카드 공제를 하나도 받지 않은 상태입니다. 카드 공제나 연금계좌 세액공제가 있다면 실제 세금은 이보다 적고, 그만큼 실수령액이 늘어납니다. 어떤 공제가 남아 있는지는 <a href="${UP}year-end/">연말정산 환급금 계산기</a>에서 확인할 수 있습니다.</p>

<div class="callout">
  <strong>숫자 하나만 기억한다면</strong>
  <p>연봉 5,000만원의 월 실수령액은 약 <strong>${num(computeSalary({ annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 }).monthlyNet)}원</strong>입니다. 부양가족을 1명 추가하면 월 2만원 안팎이, 연금저축·IRP 900만원을 채우면 연 148만 5,000원(월 12만원)이 더해집니다.</p>
</div>

<h2 id="pension-cap">4. 국민연금은 659만원에서 멈춘다</h2>
<p>국민연금은 월급이 아무리 높아도 <strong>기준소득월액 상한 659만원</strong>까지만 보험료를 냅니다. 근로자 부담 4.75%를 곱하면 월 최대 <strong>313,025원</strong>입니다. 연봉 1억원(월 833만원)인 사람도 국민연금은 이 금액에서 더 늘지 않습니다.</p>
<p>이 상한은 <strong>매년 7월 1일</strong>에 바뀝니다. 2026년 6월 30일까지는 637만원이었고, 2026년 7월 1일부터 659만원이 적용됐습니다. 검색으로 만나는 자료 중 637만원으로 계산하는 곳은 상반기 기준입니다. 건강보험은 상한이 아주 높아(2026년 보수월액보험료 상한 월 9,183,480원·보수월액 1억 2,772만원, 2027년 월 9,431,580원·1억 3,117만원) 일반적인 연봉에서는 소득에 그대로 비례하므로, 연봉이 높을수록 4대보험에서 국민연금이 차지하는 몫은 작아집니다.</p>
<p>4대보험을 항목별로 직접 확인하려면 <a href="${UP}four-insurance/">4대보험 계산기</a>를 쓰세요. 보수월액을 넣으면 국민연금·건강보험·장기요양·고용보험이 각각 얼마인지 나옵니다. 2026년에 국민연금이 9.5%로 오르고 건강보험이 동결된 배경과 사업주 부담분까지는 <a href="../four-insurance-rates-2026-2027/">2026~2027 4대보험 요율 가이드</a>에 정리했습니다.</p>

<h2 id="why-different">5. 다른 계산기와 금액이 다른 이유</h2>
<p>같은 연봉 5,000만원이라도 사이트마다 월 실수령액이 몇만원씩 다르게 나옵니다. 어느 쪽이 틀린 것이 아니라 <strong>기준이 다릅니다</strong>.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th></th><th>간이세액표 방식</th><th>연말정산 방식(이 사이트)</th></tr></thead>
  <tbody>
    <tr><td>쓰는 값</td><td>국세청 근로소득 간이세액표</td><td>1년 치 결정세액 ÷ 12</td></tr>
    <tr><td>성격</td><td>회사가 매달 임시로 떼는 금액</td><td>연말정산으로 확정된 세금</td></tr>
    <tr><td>차이</td><td colspan="2" class="note">두 값의 차이가 연말정산 환급액 또는 추가 납부액이 됩니다. 간이세액표는 부양가족·공제를 단순화한 근사값이라, 공제가 많을수록 환급이 커집니다.</td></tr>
  </tbody>
</table>
</div>
<p>그래서 &ldquo;내 통장에 찍히는 금액&rdquo;을 알고 싶으면 급여명세서를, &ldquo;1년 동안 실제로 손에 쥐는 금액&rdquo;을 알고 싶으면 이 표를 보면 됩니다. 반대로 실수령액에서 연봉을 역산하려면 <a href="${UP}reverse-salary/">실수령액 역산 계산기</a>를 쓰세요. 두 값의 차이를 실제로 돌려받는 절차는 <a href="../year-end-tax-refund-checklist-2026/">12월 31일 전 연말정산 환급금 늘리는 5가지</a>에서, 성과급·퇴직금처럼 연봉과 따로 계산되는 돈은 <a href="../severance-retirement-tax-irp-2026/">퇴직금·퇴직소득세 가이드</a>에서 이어서 볼 수 있습니다.</p>

<h2 id="increase">6. 실수령액을 늘리는 네 가지</h2>
<p>연봉 협상 없이도 월 실수령액을 늘릴 수 있는 항목은 정해져 있습니다. 회사에 서류를 내야 하는 것과 본인이 선택하는 것으로 나뉩니다.</p>
<ol class="checklist">
  <li>
    <strong>비과세액을 빠짐없이 신고했는지 확인</strong>
    <p>식대는 월 20만원까지 비과세이고, 자가운전보조금·출산·보육수당도 각각 월 20만원까지 비과세입니다. 비과세액은 4대보험료와 소득세 양쪽에서 빠지므로 실수령액이 늘어납니다. 연봉 5,000만원 기준으로 비과세 식대 20만원을 신고하면 월 4만 7,000원이 늘어납니다. 급여명세서에 비과세 항목이 비어 있다면 인사팀에 확인하세요.</p>
  </li>
  <li>
    <strong>부양가족을 정확히 등록</strong>
    <p>기본공제는 1인당 150만원입니다. 소득이 100만원 이하인 배우자, 만 20세 이하 자녀, 만 60세 이상 부모님이 대상입니다. 부모님을 등록하면 <a href="${UP}salary/">연봉 실수령액 계산기</a>의 부양가족 수를 늘려 차이를 미리 확인할 수 있습니다.</p>
  </li>
  <li>
    <strong>자녀세액공제 대상인지 확인</strong>
    <p>2026년 귀속부터 대상 연령이 만 9세 이상으로 올랐습니다. 1명 25만원, 2명 55만원, 3명부터는 1명당 40만원이 추가됩니다. 부양가족 수와 별도로 챙겨야 하는 항목입니다.</p>
  </li>
  <li>
    <strong>연금저축·IRP로 900만원 채우기</strong>
    <p>총급여 5,500만원 이하면 납입액의 16.5%(지방소득세 포함), 넘으면 13.2%가 돌아옵니다. 900만원을 채우면 각각 148만 5,000원, 118만 8,000원입니다. 12월 31일까지 넣어야 그해 귀속분으로 인정됩니다. 자세한 한도는 <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>에서 확인하세요.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 연봉으로 바로 계산하기</strong>
    <p>부양가족 수와 비과세액을 넣으면 4대보험부터 결정세액까지 한 줄씩 펼쳐 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}salary/">연봉 실수령액 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}salary-table/">연봉별 실수령액표 (100만원 단위)</a>
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}bonus/">성과급 실수령액 계산기</a>
  <a href="${UP}year-end/">연말정산 환급금 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

const yearEndGuide = {
  slug: 'year-end-tax-refund-checklist-2026',
  category: '급여·연말정산',
  h1: '12월 31일 전 연말정산 환급금 늘리는 5가지',
  title: '12월 31일 전 연말정산 환급금 늘리는 5가지 — 연금저축·카드 비율·의료비·월세',
  description:
    '2026년 귀속 연말정산(2027년 2월) 전에 12월 31일까지 끝내야 하는 연금저축·IRP 900만원, 신용카드·체크카드 황금비율, 의료비·월세·부양가족 체크리스트를 실제 계산 예시와 함께 정리했습니다.',
  summary:
    '12월 31일이 지나면 되돌릴 수 없는 연금계좌 납입, 카드 결제 비율, 의료비·월세·부양가족 공제를 실제 금액 예시로 정리했습니다.',
  keywords: ['연말정산 환급금', '연말정산 체크리스트', '연금저축 900만원', '신용카드 체크카드 황금비율', '월세 세액공제'],
  relatedGuides: [
    'salary-take-home-pay-2026',
    'freelancer-33-refund-2026',
    'severance-retirement-tax-irp-2026',
    'four-insurance-rates-2026-2027',
  ],
  related: ['year-end', 'pension-tax', 'salary', 'freelancer-tax'],
  faq: [
    {
      q: '12월 31일이 지나면 정말 아무것도 못 하나요?',
      a: '그해 귀속분으로 인정되는 납입·지출은 12월 31일로 끝납니다. 다만 회사에 제출하는 서류는 다음 해 1월에도 준비할 수 있고, 놓친 공제는 5년 안에 <b>경정청구</b>로 돌려받을 수 있습니다. 다만 경정청구는 번거롭고 시간이 걸리므로 12월에 끝내는 편이 낫습니다.',
    },
    {
      q: '연금저축과 IRP 중 어디에 넣어야 하나요?',
      a: '세액공제만 놓고 보면 순서가 정해져 있습니다. 연금저축은 600만원까지만 공제되므로, 900만원을 채우려면 <b>연금저축 600만원 + IRP 300만원</b>으로 나눠야 합니다. 연금저축에 900만원을 넣으면 300만원은 공제되지 않습니다. 다만 IRP는 중도 인출이 어렵고 투자 가능한 상품이 제한되므로, 여유 자금으로 넣어야 합니다.',
    },
    {
      q: '체크카드만 쓰는 게 무조건 유리한가요?',
      a: '아닙니다. 총급여의 25%까지는 어차피 공제 대상에서 차감되므로, 그 구간은 혜택이 큰 신용카드로 채우는 편이 낫습니다. 25%를 넘는 지출부터 체크카드·현금영수증(30%)이 유리합니다. 다만 카드 포인트·할인 같은 혜택과 공제율은 서로 다른 것이므로, 한쪽만 보고 결정하면 손해를 볼 수 있습니다.',
    },
    {
      q: '환급금이 마이너스(추가 납부)로 나왔습니다.',
      a: '성과급이 많았거나, 이직·퇴사로 소득이 두 곳에서 발생했거나, 부업 소득(3.3% 원천징수)이 있었던 경우입니다. 회사는 급여별로 간이세액표를 적용하므로 소득이 합산되면 실제 세율이 높아집니다. 부업 소득은 5월 종합소득세에서 따로 정산되니 <a href="../../freelancer-tax/">프리랜서 원천징수 계산기</a>로 미리 확인해 보세요.',
    },
  ],
  body: () => `
<p class="lead">연말정산은 &ldquo;더 받는 방법&rdquo;이 따로 있는 제도가 아닙니다. <strong>이미 낸 세금과 실제로 내야 할 세금의 차이</strong>를 정산하는 절차이고, 그 차이를 키우는 항목은 법에 정해져 있습니다. 문제는 그 항목들이 대부분 <strong>12월 31일</strong>에 닫힌다는 점입니다. 2026년 귀속분 연말정산은 2027년 2월에 회사로 제출하지만, 납입·지출은 2026년 12월 31일로 끝납니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#two-kinds">소득공제와 세액공제, 뭐가 다른가</a></li>
    <li><a href="#pension">① 연금저축·IRP 900만원</a></li>
    <li><a href="#card">② 카드 — 25%는 신용, 그 위는 체크</a></li>
    <li><a href="#medical">③ 의료비 — 총급여 3% 넘는 부분</a></li>
    <li><a href="#rent">④ 월세 — 무주택 세대주만</a></li>
    <li><a href="#family">⑤ 부양가족·자녀</a></li>
    <li><a href="#minus">환급금이 줄어드는 경우</a></li>
    <li><a href="#deadline">12월 31일까지 끝내야 하는 것</a></li>
  </ol>
</nav>

<h2 id="two-kinds">1. 소득공제와 세액공제, 뭐가 다른가</h2>
<p>이름이 비슷해 헷갈리지만 효과가 다릅니다. <strong>소득공제</strong>는 세금을 매기는 기준(과세표준)을 줄이고, <strong>세액공제</strong>는 계산된 세금에서 직접 뺍니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th></th><th>소득공제</th><th>세액공제</th></tr></thead>
  <tbody>
    <tr><td>대표 항목</td><td>신용카드, 연금보험료, 부양가족</td><td>연금계좌, 의료비, 월세, 자녀</td></tr>
    <tr><td>작동 방식</td><td>과세표준을 줄임</td><td>산출세액에서 직접 뺌</td></tr>
    <tr><td>1만원의 효과</td><td>한계세율만큼 (15~24% → 1,500~2,400원)</td><td>1만원 + 지방소득세 1,000원 = 1만 1,000원</td></tr>
    <tr><td>한도</td><td>항목별 한도 있음 (카드 300만/250만 등)</td><td>대부분 한도 없음 (의료비 700만, 월세 1,000만 등)</td></tr>
  </tbody>
</table>
</div>
<p>같은 1만원이라도 <strong>세액공제가 4~7배 효과가 큽니다.</strong> 그래서 12월에 여유 자금이 있다면 카드 사용액을 늘리는 것보다 연금계좌에 넣는 쪽이 훨씬 유리합니다. 반대로 여유 자금이 없다면 이미 쓴 카드·의료비·월세를 빠짐없이 챙기는 것이 우선입니다.</p>

<h2 id="pension">2. ① 연금저축·IRP — 12월 31일까지 900만원</h2>
<p>연말정산에서 가장 효과가 큰 항목입니다. 한도가 두 겹이라 구조를 알아야 합니다. <strong>연금저축은 연 600만원</strong>까지만 공제 대상이고, <strong>IRP·퇴직연금까지 합친 금액은 900만원</strong>을 넘을 수 없습니다. 연금저축에 900만원을 넣으면 300만원은 공제되지 않습니다.</p>
${pensionCreditTable()}
<p>표의 &ldquo;돌려받는 세금&rdquo;은 소득세 공제액에 지방소득세 10%를 더한 실제 환급액입니다. 총급여 5,000만원인 사람이 900만원을 채우면 <strong>148만 5,000원</strong>, 6,000만원이면 <strong>118만 8,000원</strong>이 돌아옵니다. 납입한 돈이 그대로 남는 것이 아니라 연금으로 묶이는 것이므로, <strong>당장 쓰지 않을 여유 자금</strong>으로 넣어야 합니다.</p>
<div class="callout">
  <strong>주의 — 12월 31일 납입분까지</strong>
  <p>연금계좌는 <strong>12월 31일 입금분</strong>까지 그해 귀속으로 인정됩니다. 1월 초에 넣으면 다음 해 공제가 됩니다. ISA 만기 자금을 60일 안에 연금계좌로 옮기면 전환액의 10%(최대 300만원)가 한도에 더해지므로, ISA 만기가 12월이라면 함께 확인하세요. 전체 계산은 <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>에서 할 수 있습니다.</p>
</div>

<h2 id="card">3. ② 카드 — 25%는 신용, 그 위는 체크</h2>
<p>신용카드 소득공제는 &ldquo;쓴 만큼 다 돌려주는&rdquo; 제도가 아닙니다. 먼저 <strong>총급여의 25%</strong>를 채워야 하고, 그 초과분에만 공제율이 붙습니다. 공제율은 결제수단마다 다릅니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>결제수단</th><th>공제율</th><th>비고</th></tr></thead>
  <tbody>
    <tr><td>신용카드</td><td class="val">15%</td><td class="note">25% 기준을 채우는 데 먼저 차감됨</td></tr>
    <tr><td>체크카드·현금영수증</td><td class="val">30%</td><td class="note">직불·선불카드 포함</td></tr>
    <tr><td>도서·공연·영화·박물관, 수영장·체력단련장</td><td class="val">30%</td><td class="note">총급여 7,000만원 이하만</td></tr>
    <tr><td>전통시장·대중교통</td><td class="val">40%</td><td class="note">추가 한도 대상</td></tr>
  </tbody>
</table>
</div>
${cardDeductionTable()}
<p>총급여 5,000만원인 사람이 2,000만원을 모두 신용카드로 쓰면 공제액은 <strong>112만 5,000원</strong>입니다. 같은 2,000만원을 신용카드 1,250만원(25% 기준)과 체크카드 750만원으로 나누면 <strong>225만원</strong>이 됩니다. 지출은 같고 공제액만 두 배입니다.</p>
<p>기본한도는 총급여 7,000만원 이하 300만원, 초과 250만원이고, <strong>2026년 귀속부터 자녀 수에 따라 한도가 올라갑니다</strong>(자녀 1명 350만원, 2명 이상 400만원). 전통시장·대중교통 사용액은 기본한도와 별도로 추가 한도(300만원/200만원)가 있습니다. 내 카드 사용액으로 정확히 계산하려면 <a href="${UP}year-end/">연말정산 환급금 계산기</a>에 결제수단별 금액을 넣어 보세요.</p>

<h2 id="medical">4. ③ 의료비 — 총급여 3% 넘는 부분</h2>
<p>의료비는 <strong>총급여의 3%를 넘는 금액</strong>에만 15% 세액공제가 붙습니다. 총급여 5,000만원이면 150만원까지는 공제가 없고, 150만원을 넘는 부분부터 계산됩니다. 한도는 일반 의료비 700만원이고, <strong>본인·65세 이상·장애인·6세 이하·중증질환자</strong>의 의료비는 한도가 없습니다.</p>
<p>예를 들어 총급여 5,000만원인 사람이 한 해 의료비로 300만원을 썼다면, (300만 − 150만) × 15% = <strong>22만 5,000원</strong>이 돌아옵니다. 금액이 크지 않아 보이지만, 12월에 예정된 치과 치료·임플란트·안경(시력교정용) 구입이 있다면 미루지 말고 그해에 결제하는 편이 낫습니다. 다만 <strong>미용·성형 목적</strong>은 공제 대상이 아니고, 안경·콘택트렌즈는 시력교정 목적만 인정됩니다.</p>

<h2 id="rent">5. ④ 월세 — 무주택 세대주만</h2>
<p>월세 세액공제는 조건이 명확합니다. <strong>총급여 8,000만원 이하 무주택 세대주</strong>이고, 주민등록상 전입신고가 되어 있어야 합니다. 공제율은 총급여 5,500만원 이하 17%, 5,500만~8,000만원 15%이고, 한도는 연 1,000만원입니다.</p>
<p>월세 60만원(연 720만원)을 내는 총급여 5,000만원 직장인이라면 720만 × 17% = <strong>122만 4,000원</strong>이 돌아옵니다. 12월에 남은 월세를 <strong>현금영수증이나 계좌이체</strong>로 납부하고 증빙을 남겨야 합니다. 집주인에게 현금으로 주고 영수증을 받지 않았다면 공제를 받을 수 없으니, 12월분부터라도 계좌이체로 바꾸세요.</p>

<h2 id="family">6. ⑤ 부양가족·자녀 — 빠뜨리기 쉬운 것</h2>
<p>기본공제는 1인당 150만원입니다. 대상은 <strong>연간 소득금액 100만원 이하</strong>이면서, 배우자·만 20세 이하 자녀·만 60세 이상 부모님·만 20세 이하 형제자매 등입니다. 부모님을 등록하면 경로우대 추가공제도 함께 확인해야 합니다.</p>
<p>자녀가 있으면 <strong>자녀세액공제</strong>를 따로 챙겨야 합니다. 2026년 귀속부터 대상 연령이 만 9세 이상 20세 이하로 올랐고, 1명 25만원·2명 55만원·3명부터 1명당 40만원입니다. 부양가족 수(소득공제)와 자녀 수(세액공제)는 별개 항목이므로 둘 다 입력해야 합니다. <a href="${UP}salary/">연봉 실수령액 계산기</a>에서 두 값을 바꿔 보면 차이를 바로 볼 수 있습니다.</p>

<h2 id="minus">7. 환급금이 줄어드는 경우</h2>
<p>공제를 챙겼는데도 환급이 줄거나 추가 납부가 나오는 경우가 있습니다. 대부분 <strong>소득이 한 곳에서 예상보다 많이 잡혔기 때문</strong>입니다.</p>
<ul class="notes">
  <li><strong>성과급</strong> — 그해 근로소득에 합산되어 한계세율을 맞습니다. 평소 실효세율보다 훨씬 많이 빠지므로, 지급 때 떼인 세금과 연말정산 결과가 크게 달라질 수 있습니다.</li>
  <li><strong>이직·퇴사</strong> — 두 회사가 각각 간이세액표로 세금을 뗐다면, 합산 소득 기준으로 다시 계산하면서 추가 납부가 생깁니다.</li>
  <li><strong>부업 소득(3.3%)</strong> — 원천징수된 3.3%는 최종 세금이 아닙니다. 본업 소득과 합산되면 더 높은 세율이 적용됩니다. <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>로 예상 세금을 확인하세요.</li>
  <li><strong>건강보험료 정산</strong> — 보수월액이 바뀌면 건강보험료가 다음 해에 정산됩니다. 세금 환급과는 별개로 통장에서 빠져나갑니다.</li>
</ul>

<h2 id="deadline">8. 12월 31일까지 끝내야 하는 것</h2>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>할 일</th><th>마감</th><th>놓치면</th></tr></thead>
  <tbody>
    <tr><td>연금저축·IRP 납입 (최대 900만원)</td><td class="val">12월 31일</td><td class="note">다음 해 귀속으로 넘어감</td></tr>
    <tr><td>연말정산 미리보기로 공제 항목 점검</td><td class="val">12월 중</td><td class="note">빠진 서류를 1월에 급히 구해야 함</td></tr>
    <tr><td>월세 계좌이체·현금영수증 발급</td><td class="val">12월 31일</td><td class="note">증빙이 없으면 공제 불가</td></tr>
    <tr><td>의료비·교육비 결제 (예정된 지출)</td><td class="val">12월 31일</td><td class="note">다음 해 의료비로 잡힘</td></tr>
    <tr><td>기부금 영수증 발급 요청</td><td class="val">12월 31일</td><td class="note">연말에 몰리면 발급이 늦어짐</td></tr>
    <tr><td>부양가족·자녀 정보 회사 제출</td><td class="val">1월 제출 전</td><td class="note">1월에도 가능하지만 미리 확인 권장</td></tr>
  </tbody>
</table>
</div>
<ol class="checklist">
  <li><strong>연금계좌 900만원</strong> — 연금저축 600만원 + IRP 300만원. 12월 31일 입금분까지.</li>
  <li><strong>카드 비율</strong> — 총급여 25%까지는 신용카드, 초과분은 체크카드·현금영수증.</li>
  <li><strong>의료비</strong> — 총급여 3% 초과분. 12월 예정된 치료·안경은 그해에 결제.</li>
  <li><strong>월세</strong> — 총급여 8,000만원 이하 무주택 세대주, 계좌이체 증빙.</li>
  <li><strong>부양가족·자녀</strong> — 기본공제 150만원과 자녀세액공제를 각각 확인.</li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 공제로 환급금 계산하기</strong>
    <p>총급여와 카드·의료비·월세·연금계좌 납입액을 넣으면 예상 환급액을 계산합니다.</p>
  </div>
  <a class="btn" href="${UP}year-end/">연말정산 환급금 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

const dividendGuide = {
  slug: 'dividend-tax-financial-income-2026',
  category: '금융·세금',
  h1: '배당소득세와 금융소득종합과세 2,000만원 기준',
  title: '배당소득세·금융소득종합과세 총정리 2026 — 배당주·미국 ETF 투자 전 확인할 것',
  description:
    '배당소득 15.4% 원천징수, 금융소득종합과세 2,000만원 기준과 비교과세·배당가산 10%, 미국 ETF 배당의 15% 원천징수와 5월 신고, 고배당기업 분리과세(2026~2028)를 계산 예시와 정리했습니다.',
  summary:
    '배당 15.4%로 끝나는 경우와 2,000만원을 넘을 때 달라지는 세금, 미국 ETF 배당의 신고 방식까지 계산 예시로 정리했습니다.',
  keywords: ['배당소득세', '금융소득종합과세', '배당소득 2000만원', '미국 배당주 세금', '배당가산'],
  relatedGuides: [
    'overseas-stock-capital-gains-tax-2026',
    'salary-take-home-pay-2026',
    'year-end-tax-refund-checklist-2026',
  ],
  related: ['dividend', 'overseas-stock-tax', 'stock-average', 'rates'],
  faq: [
    {
      q: '배당소득 2,000만원을 넘으면 초과분만 종합과세되나요?',
      a: '아닙니다. 합계가 2,000만원을 넘으면 <b>금융소득 전액</b>이 종합소득에 합산됩니다. 다만 세액을 계산할 때 2,000만원까지는 14%로 계산하는 비교과세가 적용되어, 실제로 늘어나는 세금은 2,000만원을 넘긴 부분에서 생깁니다.',
    },
    {
      q: '미국 배당주는 15%만 떼면 끝인가요?',
      a: '현지에서 15%(한미 조세조약 기준)를 떼지만, 국내에서는 <b>원천징수된 소득이 아니어서 5월 종합소득세 신고 대상</b>입니다. 다른 소득과 합산되고, 외국납부세액공제로 이미 낸 세금을 공제받습니다. 2,000만원 이하라도 신고해야 하는 점이 국내 배당과 다릅니다.',
    },
    {
      q: '고배당기업 배당은 세금이 더 낮다던데요?',
      a: '배당성향 40% 이상(또는 25% 이상이면서 이익배당금이 전년 대비 10% 이상 증가)인 기업의 2026~2028년 지급분에 한해, 신청하면 종합과세 대신 14~30% 분리과세를 선택할 수 있습니다. 요건 확인 없이 적용하면 가산세 문제가 생길 수 있으니 금융사 안내를 확인하세요.',
    },
    {
      q: '배당이 2,000만원을 넘으면 건강보험료도 오르나요?',
      a: '직장가입자의 피부양자 자격 요건은 연 소득 2,000만원 이하입니다. 금융소득이 이 기준을 넘으면 피부양자 자격을 잃거나, 직장가입자라면 보수외소득에 대한 건강보험료가 부과될 수 있습니다. 이 글의 계산은 세금만 다룹니다.',
    },
  ],
  body: () => `
<p class="lead">배당주와 미국 ETF를 고를 때 사람들이 가장 먼저 보는 것은 배당률입니다. 그런데 세후로 얼마가 남는지는 배당률보다 <strong>금융소득이 연 2,000만원을 넘느냐</strong>에 더 크게 좌우됩니다. 같은 15.4%처럼 보이는 세금이, 2,000만원을 넘는 순간 계산 방식 자체가 바뀌기 때문입니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#three">배당소득세는 세 갈래</a></li>
    <li><a href="#under">2,000만원 이하 — 원천징수로 종결</a></li>
    <li><a href="#over">2,000만원 초과 — 전액이 종합과세로</a></li>
    <li><a href="#salary">근로소득이 있으면 더 일찍 늘어난다</a></li>
    <li><a href="#foreign">미국 ETF·해외 배당은 다르다</a></li>
    <li><a href="#separate">고배당기업 분리과세 (2026~2028)</a></li>
    <li><a href="#checklist">투자 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="three">1. 배당소득세는 &lsquo;15.4%&rsquo;로 끝나지 않는다</h2>
<p>국내 상장주식 배당금을 받으면 증권사가 <strong>소득세 14% + 지방소득세 1.4% = 15.4%</strong>를 떼고 줍니다. 여기서 끝나는 경우가 많지만, 조건에 따라 세 가지 길로 갈립니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>상황</th><th>세금</th><th>신고</th></tr></thead>
  <tbody>
    <tr><td>이자·배당 합계 연 2,000만원 이하</td><td class="val">15.4% 원천징수로 종결</td><td class="note">국내 배당만 있으면 신고 없음</td></tr>
    <tr><td>합계 연 2,000만원 초과</td><td class="val">전액 종합과세 (비교과세)</td><td class="note">5월 종합소득세 신고</td></tr>
    <tr><td>고배당기업 배당 (2026~2028, 신청 시)</td><td class="val">14~30% 분리과세</td><td class="note">종합과세 대신 선택</td></tr>
  </tbody>
</table>
</div>
<p>여기서 기준이 되는 &ldquo;금융소득&rdquo;은 <strong>이자소득 + 배당소득</strong>입니다. 예금 이자, 주식 배당, ETF 분배금이 모두 합산됩니다. 부부는 각자 계산하므로 합치지 않습니다.</p>

<h2 id="under">2. 2,000만원 이하 — 원천징수로 세금이 끝난다</h2>
<p>금융소득이 연 2,000만원 이하이고 원천징수된 소득이라면 종합소득에 합산하지 않습니다. 배당 1,000만원을 받으면 154만원을 떼고 846만원이 들어오고, 5월에 따로 신고할 것이 없습니다. ISA나 연금저축 안에서 받는 배당은 과세이연·분리과세 구조라 이 계산과 다릅니다.</p>
<p>주의할 점은 <strong>국내 배당만 해당</strong>된다는 것입니다. 미국 배당은 국내에서 원천징수되지 않아 2,000만원 이하라도 5월 신고 대상입니다. 아래 5번에서 따로 설명합니다.</p>

<h2 id="over">3. 2,000만원 초과 — 초과분이 아니라 전액이 합산된다</h2>
<p>가장 많이 오해하는 부분입니다. 금융소득 합계가 2,000만원을 넘으면 <strong>넘는 부분만</strong> 다른 소득과 합치는 것이 아니라 <strong>금융소득 전액</strong>이 종합소득 과세표준에 들어갑니다. 다만 세액을 계산할 때 두 방식을 비교해 <strong>큰 금액</strong>을 적용하는 장치(비교과세)가 있습니다.</p>
<ul class="notes">
  <li><strong>① 합산 방식</strong> — 2,000만원 × 14% + (2,000만원 초과분 + 다른 종합소득) × 기본세율</li>
  <li><strong>② 분리 방식</strong> — 금융소득 전액 × 14% + 다른 종합소득만의 세액</li>
  <li>두 금액 중 큰 쪽이 산출세액이 됩니다. ②가 크면 금융소득은 사실상 14%(지방세 포함 15.4%)로 끝납니다.</li>
</ul>
<p>국내 상장주식 배당에는 <strong>배당가산(Gross-up)</strong>이 붙습니다. 2,000만원을 넘는 국내 배당의 10%(2027년 1월 1일 이후 지급분부터 11%)를 배당소득에 더해 과세표준을 계산하고, 같은 금액을 <strong>배당세액공제</strong>로 돌려받습니다. 배당가산은 국내 상장주식 배당에만 붙고, 해외 배당·국내 ETF 분배금·리츠 배당에는 붙지 않습니다.</p>
${dividendOnlyTable()}
<p>배당만 있고 다른 소득이 없다면 배당이 1억원이 될 때까지 실효세율은 15.4%로 유지됩니다. ① 합산 방식이 ②보다 커져도 배당세액공제가 그 차이를 상쇄해 주기 때문입니다. 배당이 <strong>2억원</strong>이 되면 배당세액공제 한도(배당가산액)를 넘어서 실효세율이 ${pct(evaluateDividend({ domestic: 200_000_000, otherIncome: 0, dependents: 1 }).effectiveRate, 2)}로 올라갑니다. &ldquo;2,000만원을 넘으면 세금이 확 뛴다&rdquo;는 말은 <strong>다른 소득이 있을 때</strong> 더 정확합니다.</p>

<h2 id="salary">4. 근로소득이 있으면 더 일찍 늘어난다</h2>
<p>직장인은 근로소득 과세표준 위에 금융소득이 얹히므로, 한계세율이 이미 높은 상태입니다. 배당 3,000만원이면 2,000만원 초과분 1,000만원이 15~24% 구간에 붙고, 배당세액공제가 이를 일부 상쇄합니다.</p>
${dividendWithSalaryTable()}
<p>연봉 5,000만원 + 배당 5,000만원까지는 배당세액공제가 추가 부담을 상쇄해 실효세율이 15.4%로 유지됩니다. 그러나 <strong>연봉 1억원 + 배당 3,000만원</strong>이면 16.28%로 올라가고, 5월에 26만 4,000원을 더 내야 합니다. 같은 연봉에서 배당이 1억원으로 커지면 실효세율이 ${pct(evaluateDividend({ domestic: 100_000_000, otherIncome: 100_000_000, dependents: 1 }).effectiveRate, 2)}까지 오릅니다. 내 조건으로 계산하려면 <a href="${UP}dividend/">배당금 실수령액·금융소득종합과세 계산기</a>에 연봉과 배당을 함께 넣으세요.</p>

<h2 id="foreign">5. 미국 ETF·해외 배당은 계산이 다르다</h2>
<p>미국 배당주나 미국 상장 ETF에서 배당을 받으면 <strong>현지에서 먼저 세금을 뗍니다.</strong> 한미 조세조약 기준 보통 15%(지분 10% 이상 보유 시 10%)이고, 국내 증권사가 대신 원천징수하지는 않습니다. 그래서 세 가지가 달라집니다.</p>
<ol class="checklist">
  <li>
    <strong>2,000만원 이하라도 5월에 신고해야 합니다</strong>
    <p>국내에서 원천징수된 소득이 아니기 때문입니다. 금융소득이 2,000만원을 넘지 않아도 다른 소득과 합산해 신고합니다.</p>
  </li>
  <li>
    <strong>외국납부세액공제를 받습니다</strong>
    <p>현지에서 낸 세금은 국내 세금에서 공제됩니다. 공제 한도는 금융소득에 대해 계산된 세액을 넘지 않습니다. 해외 배당이 전체 금융소득에서 차지하는 비율만큼 한도가 잡힙니다.</p>
  </li>
  <li>
    <strong>환율과 배당가산을 따로 봐야 합니다</strong>
    <p>원화 환산 금액으로 계산하고, 해외 배당에는 배당가산 10%가 붙지 않습니다. 국내 배당과 섞여 있으면 2,000만원을 채우는 순서(이자 → 해외 배당 → 국내 배당)에 따라 배당가산 대상 금액이 달라집니다.</p>
  </li>
</ol>
<p>예를 들어 연봉 5,000만원인 사람이 미국 배당 2,000만원(세전)을 받으면 현지에서 300만원(15%)이 빠지고, 국내 추가 납부는 0원입니다. 총 부담은 15%로 국내 배당(15.4%)보다 오히려 조금 낮습니다. 다만 <strong>신고 의무</strong>가 생기고, 금액이 커지면 국내 세율이 붙습니다. 해외주식 매매 차익은 또 다른 세금(양도소득세, 기본공제 250만원·22%)이므로 <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>로 따로 확인하세요.</p>

<h2 id="separate">6. 고배당기업 분리과세 (2026~2028 한시)</h2>
<p>2026년 1월 1일 이후 지급분부터 2028년까지, <strong>배당성향 40% 이상</strong>(또는 25% 이상이면서 이익배당금이 전년 대비 10% 이상 증가)인 기업의 배당은 종합과세 대신 <strong>분리과세</strong>를 선택할 수 있습니다. 세율은 배당 규모에 따라 14%·20%·25%·30%이고, 지방소득세 10%가 더 붙습니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>배당소득</th><th>분리과세 세율</th><th>지방세 포함</th></tr></thead>
  <tbody>
    <tr><td>2,000만원 이하</td><td class="val">14%</td><td class="val">15.4%</td></tr>
    <tr><td>2,000만~3억원</td><td class="val">20%</td><td class="val">22%</td></tr>
    <tr><td>3억~50억원</td><td class="val">25%</td><td class="val">27.5%</td></tr>
    <tr><td>50억원 초과</td><td class="val">30%</td><td class="val">33%</td></tr>
  </tbody>
</table>
</div>
<p>종합세율이 14%보다 높은 고소득자에게 유리한 제도입니다. 다만 대상 기업인지 확인하지 않고 적용하면 가산세 문제가 생길 수 있으므로, 금융사가 안내하는 대상 여부를 확인한 뒤 선택해야 합니다. ISA·연금저축처럼 이미 분리과세·과세이연 구조인 계좌에는 적용되지 않습니다.</p>

<h2 id="checklist">7. 배당 투자 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>올해 금융소득이 2,000만원에 가까운가</strong>
    <p>예금 이자까지 합쳐 계산해야 합니다. 금융소득이 2,000만원을 넘으면 전액이 종합과세 대상이 되고, 다른 소득이 클수록 추가 부담이 커집니다. 배당 지급 시기를 다음 해로 미루거나 ISA·연금계좌로 옮기는 방법이 있습니다.</p>
  </li>
  <li>
    <strong>ISA·연금저축 한도를 먼저 쓰고 있는가</strong>
    <p>같은 배당이라도 계좌 안에서는 과세가 미뤄지거나 분리과세됩니다. 세액공제 한도(연금저축 600만원·IRP 포함 900만원)는 <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>로 확인하세요.</p>
  </li>
  <li>
    <strong>국내 배당과 해외 배당을 구분했는가</strong>
    <p>국내는 15.4% 원천징수로 끝나지만, 해외는 5월 신고와 외국납부세액공제를 직접 챙겨야 합니다.</p>
  </li>
  <li>
    <strong>건강보험 피부양자 요건을 확인했는가</strong>
    <p>금융소득이 연 2,000만원을 넘으면 피부양자 자격을 잃거나 보수외소득 건강보험료가 부과될 수 있습니다. 세금보다 부담이 클 수 있습니다.</p>
  </li>
  <li>
    <strong>배당가산 11% 적용 시점을 알고 있는가</strong>
    <p>2027년 1월 1일 이후 지급분부터 배당가산율이 10%에서 11%로 올라갑니다. 2026년 안에 받는 배당과 2027년 배당은 계산이 다릅니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 배당으로 세후 금액 계산하기</strong>
    <p>국내·해외 배당과 연봉을 넣으면 원천징수, 5월 추가 납부, 실효세율을 한 번에 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}dividend/">배당금 실수령액 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>
  <a href="${UP}stock-average/">주식 평단가·물타기 계산기</a>
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

/** 해외주식 양도소득세 — 연간 양도차익별 세액. 계산기와 같은 함수로 뽑는다. */
function overseasTaxTable() {
  /** 첫 열은 사람이 읽는 단위로 — 1억원부터는 만원 단위가 오히려 읽기 어렵다. */
  const bigwon = (n) => (n >= 100_000_000 ? `${num(n / 100_000_000)}억원` : manwon(n));
  const rows = [5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000, 300_000_000].map((gain) => {
    const r = computeOverseasStockTax({ mode: 'profit', gain });
    return `<tr><td class="val">${bigwon(gain)}</td><td class="val">${num(r.taxBase)}</td><td class="val">${num(r.incomeTax)}</td><td class="val">${num(r.localTax)}</td><td class="val"><strong>${num(r.total)}</strong></td><td class="val">${pct(r.effectiveRate, 2)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연간 양도차익</th><th>과세표준</th><th>소득세 20%</th><th>지방소득세</th><th>납부할 세액</th><th>차익 대비</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 국내·해외 손익을 합친 연간 양도차익에서 기본공제 250만원을 뺀 금액에 20%를 매기고, 소득세의 10%를 지방소득세로 더했습니다. 외국납부세액공제는 반영하지 않았습니다.</p>`;
}

/** 매도 3,000만원 한 건 — 세금이 정해지는 순서를 그대로 표로 만든다. */
function overseasBreakdown() {
  const v = { mode: 'trade', proceeds: 30_000_000, cost: 20_000_000, fees: 100_000 };
  const r = computeOverseasStockTax(v);
  const rows = [
    ['양도가액 (매도 금액)', r.grossGain + v.cost + v.fees, '실지거래가액 — 매도 결제대금'],
    ['취득가액 (매수 금액)', -v.cost, '실지거래가액 — 매수 결제대금'],
    ['필요경비 (수수료)', -v.fees, '증권사 수수료·해외 거래세 등'],
    ['= 양도차익', r.grossGain, '매도 − 매수 − 필요경비'],
    ['기본공제', -r.deduction, '국내·해외 합산 연 250만원, 1년에 한 번'],
    ['= 과세표준', r.taxBase, '250만원을 넘는 부분만 과세'],
    ['소득세 20%', r.incomeTax, `과세표준 ${num(r.taxBase)} × 20%`],
    ['+ 지방소득세', r.localTax, `소득세 ${num(r.incomeTax)} × 10%`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>매도 3,000만원 한 건</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, note]) =>
      `<tr${label.startsWith('=') ? ' class="hl"' : ''}><td>${label}</td><td class="val">${value < 0 ? '-' : ''}${num(Math.abs(value))}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  <tr class="hl"><td>납부할 세액</td><td class="val">${num(r.total)}</td><td class="note">소득세 + 지방소득세</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 매도금액 3,000만원의 ${pct(r.total / v.proceeds, 2)}만 세금입니다. 22%는 &lsquo;번 돈&rsquo;에 붙는 비율이지 매도금액에 붙는 비율이 아닙니다.</p>`;
}

/** 손익통산 — 같은 날 합쳐서 신고했을 때와 따로 계산했을 때. */
function offsetTable() {
  const cases = [
    { label: '이익 1,000만원만', gain: 10_000_000 },
    { label: '이익 1,000만 − 손실 500만', gain: 5_000_000 },
    { label: '이익 1,200만 − 손실 500만', gain: 7_000_000 },
    { label: '이익 300만 − 손실 800만', gain: -5_000_000 },
    { label: '이익 2,000만 − 손실 500만', gain: 15_000_000 },
  ];
  const rows = cases.map((c) => {
    const r = computeOverseasStockTax({ mode: 'profit', gain: c.gain });
    return `<tr><td>${c.label}</td><td class="val">${c.gain < 0 ? '-' : ''}${num(Math.abs(c.gain))}</td><td class="val">${num(r.taxBase)}</td><td class="val"><strong>${num(r.total)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>한 해 실현손익</th><th>통산 후 양도차익</th><th>과세표준</th><th>납부할 세액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 손실이 이익보다 크면 양도차익이 마이너스가 되어 세액은 0원이지만, 그 손실은 다음 해로 넘어가지 않습니다.</p>`;
}

/** RIA(국내시장복귀계좌) 50% 공제 — 12월에 매도·결제하는 경우. */
function riaTable() {
  const gain = 20_000_000;
  const rate = 0.5;
  const none = computeOverseasStockTax({ mode: 'profit', gain });
  const applied = computeOverseasStockTax({ mode: 'profit', gain: gain - gain * rate });
  const saving = none.total - applied.total;
  const rows = [
    ['일반 계좌에서 매도', 0, none],
    ['RIA에서 매도 (8~12월, 50% 공제)', gain * rate, applied],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>양도차익 2,000만원을 어디서 팔았나</th><th>공제액</th><th>과세표준</th><th>납부할 세액</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, deducted, r]) =>
      `<tr><td>${label}</td><td class="val">${num(deducted)}</td><td class="val">${num(r.taxBase)}</td><td class="val"><strong>${num(r.total)}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. RIA 공제는 양도소득금액에서 먼저 빼고, 남은 금액에서 다시 기본공제 250만원을 뺍니다. 두 경우의 차액은 ${num(saving)}원입니다. 2026년 1~5월 매도는 100%, 6~7월은 80%, 8~12월은 50%가 적용됩니다.</p>`;
}

const overseasTaxGuide = {
  slug: 'overseas-stock-capital-gains-tax-2026',
  category: '금융·세금',
  h1: '해외주식 양도소득세 250만원 공제·22% 계산',
  title: '해외주식 양도소득세 총정리 2026 — 250만원 공제·22% 계산과 12월 31일 전에 할 일',
  description:
    '해외주식 양도소득세를 250만원 기본공제와 22%(소득세 20%+지방소득세 2%)로 계산하는 순서, 같은 해에만 되는 손익통산, 이월공제가 없는 이유, 12월 결제일 함정과 RIA 국내시장복귀계좌 50% 공제, 2027년 5월 신고 대상까지 계산 예시로 정리했습니다.',
  summary:
    '250만원 공제와 22% 계산 순서, 같은 해에만 되는 손익통산, 12월 결제일 함정과 2026년 한시 RIA 공제까지 실제 금액으로 정리했습니다.',
  keywords: [
    '해외주식 양도소득세',
    '해외주식 양도세 250만원',
    '미국주식 양도소득세',
    '해외주식 손익통산',
    '해외주식 양도세 신고기한',
    'RIA 국내시장복귀계좌',
  ],
  relatedGuides: [
    'dividend-tax-financial-income-2026',
    'one-house-capital-gains-exemption-2026',
    'salary-take-home-pay-2026',
  ],
  related: ['overseas-stock-tax', 'dividend', 'stock-average', 'transfer-tax'],
  faq: [
    {
      q: '양도차익이 250만원 이하면 신고하지 않아도 되나요?',
      a: '납부할 세액은 0원이지만, 법 조문은 과세표준이 없거나 결손금액이 있는 경우에도 확정신고 규정이 적용된다고 정하고 있습니다(소득세법 제110조 제2항). 국세청도 해외주식은 양도소득이 발생하면 확정신고 대상이라고 안내합니다. 납부할 세액이 없으면 붙을 가산세도 없지만, 신고해 두는 편이 안전합니다.',
    },
    {
      q: '올해 손실을 내년 이익과 상계할 수 있나요?',
      a: '할 수 없습니다. 해외주식 양도차손은 같은 해(1월 1일~12월 31일) 안에서만 통산되고 다음 해로 이월되지 않습니다. 기본공제 250만원도 쓰지 못한 부분은 사라집니다. 금융투자소득세 도입 당시 예정됐던 손실 이월공제는 금투세 폐지와 함께 없어졌습니다.',
    },
    {
      q: '3억원이 넘으면 세율이 25%로 오르나요?',
      a: '해외주식은 아닙니다. 20% 단일세율이고, 지방소득세를 더해 22%입니다. 과세표준 3억원 초과분에 25%를 매기는 누진세율은 국내주식 대주주에게 적용되는 세율입니다. 해외주식은 중소기업이 발행한 주식만 10%입니다.',
    },
    {
      q: '12월 31일에 팔면 올해 거래로 계산되나요?',
      a: '결제일이 기준입니다. 양도 시기는 대금을 청산한 날로 보기 때문에(소득세법 제98조), 체결일이 12월 31일이어도 결제가 1월로 넘어가면 다음 해 귀속이 됩니다. 미국 주식은 체결 다음 영업일에 결제되므로, 증권사가 공지하는 연내 결제 마지막 매매일을 확인해야 합니다.',
    },
    {
      q: '국내에 상장된 미국 S&P500 ETF도 같은 세금인가요?',
      a: '아닙니다. 국내 증시에 상장된 ETF를 국내 계좌에서 사고팔면 매매차익이 양도소득세가 아니라 배당소득으로 잡혀 15.4%가 원천징수됩니다. 250만원 공제가 없고, 금융소득 2,000만원을 넘으면 종합과세로 넘어갑니다. 미국 거래소에 상장된 ETF를 직접 사야 이 글의 양도소득세 계산이 적용됩니다.',
    },
  ],
  body: () => `
<p class="lead">해외주식 양도소득세를 &ldquo;매도금액의 22%&rdquo;로 알고 있는 경우가 많습니다. 실제로는 한 해 동안 <strong>번 만큼</strong>에서 250만원을 빼고, 남은 금액에 22%를 매기는 세금입니다. 그리고 이 계산의 대부분은 <strong>12월 31일</strong>에 닫힙니다. 손익을 합칠 수 있는 기간도, 2026년에만 열린 RIA 공제도, 결제일이 12월 31일을 넘으면 다음 해로 밀립니다. 2026년 12월 8일 기준 법령으로 계산 순서부터 신고까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#order">22%는 &lsquo;번 돈&rsquo;에만 붙는다</a></li>
    <li><a href="#table">연간 양도차익별 세액</a></li>
    <li><a href="#offset">손익통산 — 같은 해, 같은 사람 안에서만</a></li>
    <li><a href="#noloss">이월공제가 없다는 것의 의미</a></li>
    <li><a href="#december">12월 31일의 함정 — 결제일과 환율</a></li>
    <li><a href="#ria">RIA 국내시장복귀계좌 (2026년 한시)</a></li>
    <li><a href="#file">신고 — 250만원 이하도 대상이다</a></li>
    <li><a href="#checklist">12월과 5월에 할 일</a></li>
  </ol>
</nav>

<h2 id="order">1. 22%는 &lsquo;번 돈&rsquo;에만 붙는다</h2>
<p>계산은 네 단계입니다. ① 판 금액에서 산 금액과 필요경비를 빼서 <strong>양도차익</strong>을 구하고, ② 같은 해 다른 주식의 손익과 합쳐 <strong>양도소득금액</strong>을 만들고, ③ 여기서 <strong>기본공제 250만원</strong>을 빼서 과세표준을 정하고, ④ 20%를 곱한 뒤 소득세의 10%를 <strong>지방소득세</strong>로 더합니다. 20% + 2% = 22%는 이 마지막 단계의 비율입니다.</p>
${overseasBreakdown()}
<p>매도 3,000만원 가운데 세금은 162만 8,000원, 매도금액의 ${pct(
    computeOverseasStockTax({ mode: 'trade', proceeds: 30_000_000, cost: 20_000_000, fees: 100_000 }).total /
      30_000_000,
    2,
  )}입니다. 여기서 눈여겨볼 것은 두 가지입니다. 수수료는 <strong>필요경비로 빼주기</strong> 때문에 영수증을 모아둘 이유가 되고, 기본공제 250만원은 <strong>차익이 없으면 쓰이지 않고 사라진다</strong>는 점입니다.</p>
<div class="callout">
  <strong>법이 정한 근거</strong>
  <p>과세 대상은 소득세법 제94조 제1항 제3호, 필요경비는 제97조·제118조의4, 기본공제 250만원은 제103조, 세율 20%는 제104조·제118조의5, 외국납부세액공제는 제118조의6입니다. 신고·납부는 제110조부터 제112조까지를 준용합니다. 외국납부세액공제는 <strong>산출세액을 한도</strong>로 하므로, 현지에서 낸 세금이 국내 세금보다 많아도 넘는 부분은 돌려받지 못하고 이월되지도 않습니다.</p>
</div>

<h2 id="table">2. 연간 양도차익별 세액</h2>
<p>아래 표는 <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>와 <strong>같은 코드</strong>로 계산했습니다. 국내·해외 손익을 합친 연간 양도차익에서 250만원을 뺀 금액에 22%를 적용한 결과입니다.</p>
${overseasTaxTable()}
<p>표에서 읽을 것은 세 가지입니다.</p>
<ul class="notes">
  <li><strong>250만원까지는 세금이 0원입니다.</strong> 차익 200만원이면 과세표준이 없어 납부할 세액도 없습니다. 다만 <strong>신고 대상 여부는 따로</strong>입니다(7번 참고).</li>
  <li><strong>차익이 커질수록 22%에 가까워집니다.</strong> 고정된 250만원 공제의 비중이 줄어들기 때문입니다. 차익 500만원은 11.00%, 3억원은 21.82%입니다.</li>
  <li><strong>3억원을 넘어도 25% 구간이 없습니다.</strong> 국내주식 대주주에게 적용되는 과세표준 3억원 초과 25% 누진세율은 해외주식에 적용되지 않습니다. 해외주식은 20% 단일세율이고, 중소기업이 발행한 주식만 10%입니다.</li>
</ul>

<h2 id="offset">3. 손익통산 — 같은 해, 같은 사람 안에서만</h2>
<p>양도소득세는 <strong>한 해 동안의 이익과 손실을 합쳐서</strong> 계산합니다. 종목이 달라도, 미국·일본처럼 나라가 달라도, 증권사가 달라도 한 사람의 1월 1일부터 12월 31일까지 손익은 모두 합산됩니다. 2020년 양도분부터는 <strong>과세 대상 국내주식</strong>(상장법인 대주주, 비상장주식, 장외거래)의 손익과도 통산됩니다.</p>
${offsetTable()}
<p>같은 1,000만원의 이익이라도 손실 500만원과 합치면 세금이 165만원에서 55만원으로 줄어듭니다. 반대로 <strong>합산되지 않는 손실</strong>도 분명히 있습니다.</p>
<ul class="notes">
  <li><strong>일반 국내 상장주식의 손실은 통산되지 않습니다.</strong> 대주주가 아닌 사람이 장내에서 거래한 국내주식은 애초에 양도소득세 과세 대상이 아니어서, 세금을 매길 소득 자체가 없습니다. 손실만 따로 떼어 해외주식 이익에서 빼는 것은 안 됩니다.</li>
  <li><strong>배당·이자와는 통산되지 않습니다.</strong> 배당소득은 금융소득종합과세로 따로 계산합니다. 배당으로 번 돈과 주식 매매손실을 상계할 수 없습니다.</li>
  <li><strong>가족과는 통산되지 않습니다.</strong> 배우자 계좌의 손실과 본인 계좌의 이익은 합칠 수 없고, 기본공제 250만원도 각자 따로 받습니다. 부부가 각자 계좌로 투자한다면 한 해 최대 500만원까지 세금 없이 차익을 실현하는 셈입니다.</li>
  <li><strong>합치는 순서가 정해져 있습니다.</strong> 손실은 같은 세율이 적용되는 자산의 이익에서 먼저 빼고, 남는 금액은 다른 세율 자산의 이익에서 소득 비율로 나눠 뺍니다(소득세법 시행령 제167조의2). 국내 중소기업 주식(10%)과 해외주식(20%)이 섞여 있으면 손실이 어디에 먼저 붙는지에 따라 결과가 달라집니다.</li>
</ul>

<h2 id="noloss">4. 이월공제가 없다는 것의 의미</h2>
<p>가장 중요한 규칙입니다. <strong>해외주식 양도차손은 다음 해로 넘어가지 않습니다.</strong> 위 표의 마지막 줄처럼 이익 300만원과 손실 800만원을 합쳐 500만원 손실이 되면 올해 세금은 0원이지만, 그 500만원은 내년 이익에서 빼주지 않습니다. 250만원 기본공제도 마찬가지로, 차익이 100만원뿐이었다면 남은 150만원은 그대로 사라집니다.</p>
<p>미국·일본·영국·캐나다 등은 해외주식 손실을 다음 해로 넘겨 공제해 주고, 일본은 3년, 영국·캐나다는 기한 없이 이월합니다. 우리나라는 2025년 시행 예정이던 금융투자소득세가 폐지되면서 손실 이월공제 논의도 함께 없어졌습니다. 2026년 12월 7일 한국경제 보도에 따르면 증권업계가 자본시장대전환위원회 출범을 계기로 이 제도를 다시 논의해야 한다고 주장하고 있지만, <strong>2026년 귀속분에는 이월공제가 없습니다</strong>.</p>
<p>그래서 12월에 하는 판단은 하나로 좁혀집니다. <strong>올해 이미 실현한 이익이 250만원을 넘었는가.</strong> 넘었다면, 내년에 팔 생각이었던 평가손실 종목을 올해 안에 정리하는 것만으로 세금이 달라집니다.</p>
<div class="callout">
  <strong>숫자로 보면</strong>
  <p>이익 2,000만원을 이미 실현한 상태에서 손실 500만원짜리 종목을 12월에 정리하면, 양도차익이 1,500만원으로 줄어 세금이 ${num(
    computeOverseasStockTax({ mode: 'profit', gain: 20_000_000 }).total,
  )}원에서 ${num(
    computeOverseasStockTax({ mode: 'profit', gain: 15_000_000 }).total,
  )}원으로 ${num(
    computeOverseasStockTax({ mode: 'profit', gain: 20_000_000 }).total -
      computeOverseasStockTax({ mode: 'profit', gain: 15_000_000 }).total,
  )}원 줄어듭니다. 손실을 확정하지 않고 넘기면 이 ${num(
    computeOverseasStockTax({ mode: 'profit', gain: 20_000_000 }).total -
      computeOverseasStockTax({ mode: 'profit', gain: 15_000_000 }).total,
  )}원은 그냥 사라집니다.</p>
</div>
<p>다만 두 가지는 분명히 해둘 필요가 있습니다. 국내 세법에는 미국식 <strong>워시세일 규정이 없어</strong> 손실을 확정한 뒤 다시 사도 손실이 부인되지 않습니다. 그렇다고 <strong>세금 때문에 투자 판단을 뒤집는 것은 순서가 바뀐 결정</strong>입니다. 팔고 싶지 않은 종목을 세금만 보고 파는 것이 유리한지는 그 종목의 전망이 결정합니다. 이 글이 말하는 것은 &ldquo;팔아야 할 종목을 내년으로 미루고 있다면 시기를 앞당길 이유가 있다&rdquo;는 정도입니다.</p>

<h2 id="december">5. 12월 31일의 함정 — 결제일과 환율</h2>
<p>양도 시기는 주문한 날이 아니라 <strong>대금을 청산한 날</strong>입니다(소득세법 제98조, 시행령 제162조). 미국 주식은 2024년 5월 28일부터 체결 다음 영업일에 결제되므로(T+1), 현지 12월 31일에 팔면 결제가 다음 해 1월로 넘어가 <strong>2027년 귀속</strong>이 됩니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>기준이 되는 날</th><th>근거</th></tr></thead>
  <tbody>
    <tr><td>귀속 연도</td><td class="val">결제일</td><td class="note">소득세법 제98조 · 시행령 제162조</td></tr>
    <tr><td>양도가액 환산</td><td class="val">매도대금이 입금된 날의 기준환율</td><td class="note">시행령 제178조의5 · 국세청 국제세원-229</td></tr>
    <tr><td>취득가액 환산</td><td class="val">매수대금이 출금된 날의 기준환율</td><td class="note">같은 근거</td></tr>
    <tr><td>양도비 환산</td><td class="val">수수료가 출금된 날의 기준환율</td><td class="note">같은 근거</td></tr>
  </tbody>
</table>
</div>
<p>2026년 12월 31일은 목요일이고, 다음 날인 1월 1일은 휴장입니다. 달력만 놓고 보면 12월 30일(수) 체결분까지가 12월 31일 결제로 올해 귀속이 되는 계산이 되지만, 시장별 휴장일과 증권사의 처리 일정에 따라 달라질 수 있습니다. <strong>증권사가 12월에 공지하는 &lsquo;연내 결제 마지막 매매일&rsquo;을 직접 확인</strong>하는 것이 정확합니다.</p>
<p>환율도 연말에 흔들립니다. 매수한 날과 판 날의 환율이 다르면 달러 기준으로는 이익인데 원화 기준으로는 손실이 될 수도 있고, 그 반대도 가능합니다. 신고할 때 쓰는 환율은 은행에서 환전할 때의 환율이 아니라 <strong>서울외국환중개가 고시한 기준환율(재정환율)</strong>입니다.</p>

<h2 id="ria">6. RIA 국내시장복귀계좌 — 2026년 한시</h2>
<p>2026년에만 열려 있는 제도가 하나 있습니다. <strong>국내시장복귀계좌(RIA, Reshoring Investment Account)</strong>를 통해 해외주식을 팔고 그 대금을 국내 주식에 다시 투자하면, 해외주식 양도소득을 매도 시기에 따라 <strong>100%·80%·50%</strong> 공제해 주는 특례입니다. 조세특례제한법 제91조의26으로 2026년 4월 21일 신설됐고, <strong>2026년 12월 31일까지 양도분</strong>이 대상입니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>양도(매도 결제) 시기</th><th>공제율</th></tr></thead>
  <tbody>
    <tr><td>2026년 1월 1일 ~ 5월 31일</td><td class="val">양도소득금액의 100%</td></tr>
    <tr><td>2026년 6월 1일 ~ 7월 31일</td><td class="val">80%</td></tr>
    <tr><td class="hl">2026년 8월 1일 ~ 12월 31일 (지금)</td><td class="val"><strong>50%</strong></td></tr>
  </tbody>
</table>
</div>
<p>요건이 네 가지라 아무나 쓸 수 있는 제도는 아닙니다. ① <strong>2025년 12월 23일 이전에 보유하던 해외주식</strong>이어야 하고, ② 그 주식을 <strong>RIA 계좌로 옮겨</strong> 팔아야 하며, ③ 매도대금을 원화로 납입한 뒤 <strong>1년 동안 인출하지 않아야</strong> 하고, ④ 납입 한도는 <strong>5,000만원</strong>(모든 금융회사 합산, 금융기관별 1계좌)입니다. 계좌 안에서는 국내 상장주식과 국내주식형 펀드·ETF, 예탁금만 담을 수 있습니다.</p>
${riaTable()}
<p>주의할 점도 분명합니다. RIA를 개설한 사람이 <strong>다른 계좌에서 해외주식을 순매수</strong>하면 그 금액에 비례해 공제가 줄어듭니다(1~5월 순매수 100%, 6~7월 80%, 8~12월 50% 가중). 1년이 지나기 전에 납입금을 인출하면 공제받은 세액에 이자상당가산액을 더해 토해내야 합니다. 그리고 이 공제는 2026년에 매도한 것에 대한 것이므로, 실제 세금 정산은 <strong>2027년 5월 확정신고</strong> 때 이뤄집니다.</p>
<p>결국 RIA는 &ldquo;세금을 아끼는 계좌&rdquo;가 아니라 &ldquo;<strong>해외주식을 팔아 국내주식으로 옮길 생각이 이미 있는 사람</strong>에게 주는 보너스&rdquo;입니다. 옮길 생각이 없는데 공제율 50%가 아까워 국내주식을 사는 것이라면, 1년간 묶이는 돈과 투자 판단을 바꾸는 비용이 아낀 세금보다 클 수 있습니다.</p>

<h2 id="file">7. 신고 — 250만원 이하도 대상이다</h2>
<p>해외주식은 예정신고가 없고 <strong>확정신고 한 번</strong>으로 끝납니다. 2026년에 판 주식은 <strong>2027년 5월 1일부터 5월 31일까지</strong>(5월 31일이 월요일) 홈택스에서 신고·납부합니다. 2025년 귀속분은 5월 31일이 일요일이라 기한이 2026년 6월 1일까지였습니다.</p>
<p>여기서 많이 틀리는 지점이 있습니다. <strong>과세표준이 0원이거나 결손이어도 신고 대상</strong>입니다. 소득세법 제110조 제2항은 과세표준이 없거나 결손금액이 있는 경우에도 확정신고 규정이 적용된다고 정하고 있고, 국세청도 &ldquo;국내주식은 대주주나 비상장주식에 한하여 신고 의무가 있지만, 해외주식은 양도소득이 발생했다면 누구나 확정신고를 해야 한다&rdquo;고 안내합니다. 납부할 세액이 0원이면 무신고 가산세도 0원이지만, 신고 자체를 미루면 배우자·부양가족 인적공제 판단(연간 소득금액 100만원 초과)에서 불리해질 수 있습니다.</p>
<p>해외 배당을 받았다면 양도소득과 별개로 5월에 금융소득 신고를 해야 합니다. 배당 2,000만원 문턱과 배당가산·배당세액공제, 미국 배당의 원천징수는 <a href="../dividend-tax-financial-income-2026/">배당소득세·금융소득종합과세 가이드</a>에서 계산 예시로 확인하세요. 배당은 양도차익과 달리 손익통산이 되지 않고, 금융소득이 2,000만원을 넘으면 근로소득과 합산됩니다.</p>
<ul class="notes">
  <li><strong>규모를 보면 이미 흔한 일입니다.</strong> 국세청이 2026년 5월에 보낸 2025년 귀속 양도소득세 확정신고 안내 대상 22만 명 중 18만 2,000명이 국외주식이었습니다.</li>
  <li><strong>준비물은 증권사 자료로 대부분 해결됩니다.</strong> 증권사가 발급하는 양도소득금액 계산자료(주식등 양도소득금액 계산명세서)에 종목별 양도가액·취득가액·필요경비가 정리돼 있습니다. 여러 증권사를 썼다면 모두 합산해야 합니다.</li>
  <li><strong>신고 방법</strong>은 홈택스·손택스 전자신고, 세무서 서면 신고, 일부 증권사의 신고 대행 서비스입니다.</li>
  <li><strong>가산세</strong>는 신고를 아예 하지 않으면 무신고납부세액의 20%(부정행위는 40%), 늦게 내면 납부지연 가산세가 1일 0.022% 붙습니다.</li>
  <li><strong>다음 해 세법은 아직 확정이 아닙니다.</strong> 2026년 8월 3일 발표된 정부 세제개편안에는 해외주식 양도소득세율이나 기본공제를 바꾸는 내용이 없었지만, 국회 심의 결과는 신고 시점에 다시 확인하는 것이 좋습니다.</li>
</ul>

<h2 id="checklist">8. 12월과 5월에 할 일</h2>
<ol class="checklist">
  <li>
    <strong>12월: 올해 실현손익을 한 번에 합산</strong>
    <p>증권사별 양도소득 자료를 내려받아 이익과 손실을 모두 더합니다. 250만원을 넘었는지, 어느 증권사에 손실이 몰려 있는지 확인하는 것이 출발점입니다. <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>에 합산 금액을 넣으면 세액이 바로 나옵니다.</p>
  </li>
  <li>
    <strong>12월: 평가손실 종목을 팔지 말지 결정</strong>
    <p>내년에 어차피 정리할 종목이라면 올해 안에 팔아 손실을 확정하는 편이 세금상 유리합니다. 팔 생각이 없는 종목은 그대로 두는 것이 맞습니다.</p>
  </li>
  <li>
    <strong>12월: 결제일 기준 마지막 매매일 확인</strong>
    <p>체결일이 아니라 결제일이 귀속 연도를 정합니다. 증권사 공지에서 연내 결제 마지막 매매일을 확인하고, 매도 주문은 그날보다 며칠 앞서 넣으세요.</p>
  </li>
  <li>
    <strong>12월: RIA 대상인지 확인 (해당된다면)</strong>
    <p>2025년 12월 23일 이전부터 보유한 해외주식이 있고, 국내주식으로 옮길 생각이 있었다면 12월 31일 결제분까지가 50% 구간입니다. 계좌 개설과 입고에 며칠이 걸리므로 남은 기간을 먼저 확인하세요.</p>
  </li>
  <li>
    <strong>5월: 신고와 납부</strong>
    <p>2027년 5월 1~31일에 홈택스에서 확정신고합니다. 배당소득이 있다면 <a href="${UP}dividend/">배당금 실수령액·금융소득종합과세 계산기</a>로 금융소득 2,000만원 기준도 함께 확인하세요. 두 세금은 계산 구조가 다르지만, 5월에 함께 정리하면 놓치는 항목이 줄어듭니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 매매로 세금 계산하기</strong>
    <p>매도·매수 금액과 수수료를 넣으면 양도차익부터 납부할 세액까지 한 줄씩 펼쳐 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>
  <a href="${UP}dividend/">배당금 실수령액·금융소득종합과세 계산기</a>
  <a href="${UP}stock-average/">주식 평단가·물타기 계산기</a>
  <a href="${UP}transfer-tax/">부동산 양도소득세 계산기</a>
</div>
`,
};

/**
 * DSR 가이드 — 표와 본문 숫자는 전부 computeDsr·maxPrincipalFor 로 뽑는다.
 * 계산기(/dsr/)와 같은 함수를 쓰므로 요율이 바뀌면 글과 계산기가 함께 움직인다.
 */

/** 1억원부터는 억·만원으로 끊어 읽는다 — 136,540,000원은 눈으로 세기 어렵다. */
function eokwon(n) {
  const v = Math.max(0, Math.round(n));
  const eok = Math.floor(v / 100_000_000);
  const man = Math.round((v % 100_000_000) / 10_000);
  if (eok > 0 && man > 0) return `${num(eok)}억 ${num(man)}만원`;
  if (eok > 0) return `${num(eok)}억원`;
  return `${num(man)}만원`;
}

/** 가이드 예시의 기준 조건 — 2026년 10월 은행권 주담대 평균금리 4.98%(한국은행). */
const DSR_BASE = {
  annualIncome: 60_000_000,
  existingAnnualRepayment: 12_000_000,
  annualRate: 0.0498,
  months: 360,
  method: 'equal-payment',
  sector: 'bank',
  loanType: 'mortgage',
  region: 'metro',
  stress: true,
};

/** 기준 조건에서 일부만 바꿔 계산한다. */
const dsr = (over = {}) => computeDsr({ ...DSR_BASE, ...over });

/** 연소득 6,000만원 한 건을 DSR 한도에서 대출 원금까지 끝까지 푼 표. */
function dsrStepsTable() {
  const v = DSR_BASE;
  const r = dsr();
  const rows = [
    ['연소득 (증빙소득)', won(r.annualIncome), '은행이 인정하는 소득. 통장에 찍힌 금액과 다를 수 있음', false],
    ['DSR 한도', pct(r.limitRate, 0), '은행권 차주단위 DSR 40%', false],
    ['연간 상환 여력', won(r.annualCapacity), `연소득 × ${pct(r.limitRate, 0)}`, false],
    ['기존 대출 연 원리금', `-${num(r.existingAnnualRepayment)}`, '주담대·신용대출·카드론의 1년 원리금 합계', false],
    ['= 신규 대출에 쓸 수 있는 연 원리금', num(r.room), '월 100만원씩 갚는 셈', true],
    ['스트레스 금리', `+${(r.addon * 100).toFixed(2)}%p`, '수도권·규제지역 주담대 3.0%p (지방은 0.75%p)', false],
    ['심사에 쓰는 금리', pct(r.stressedRate, 2), `실제 금리 ${pct(v.annualRate, 2)} + 스트레스 ${(r.addon * 100).toFixed(2)}%p`, false],
    [
      '= 최대 대출',
      eokwon(r.maxLoan),
      `${v.months}개월 원리금균등으로 갚는 원금을 역산하고 만원 단위로 내림`,
      true,
    ],
    ['월 상환액', `${num(r.monthlyPayment)}원`, `실제 금리 ${pct(v.annualRate, 2)} 기준`, false],
    ['DSR', `심사 ${pct(r.dsrAtLimit, 0)} · 실제 금리 ${pct(r.dsrActual, 2)}`, '심사는 40%에 맞춰지고, 실제 금리로 갚으면 더 낮다', false],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연소득 6,000만원 한 건</th><th>값</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, note, hl]) =>
      `<tr${hl ? ' class="hl"' : ''}><td>${label}</td><td class="val">${value}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 기존 대출 연 원리금 1,200만원, 신규 주담대 금리 4.98%, 30년 원리금균등, 수도권, 은행권 기준입니다. <a href="${UP}dsr/">DSR 대출한도 계산기</a>에 같은 값을 넣으면 같은 금액이 나옵니다.</p>`;
}

/** 연소득별 한도 — 수도권과 지방의 차이를 한 표에 둔다. */
function dsrIncomeTable() {
  const incomes = [40_000_000, 50_000_000, 60_000_000, 80_000_000, 100_000_000];
  const rows = incomes.map((income) => {
    const metro = dsr({ annualIncome: income, existingAnnualRepayment: 0 });
    const local = dsr({ annualIncome: income, existingAnnualRepayment: 0, region: 'local' });
    return `<tr><td class="val">${eokwon(income)}</td><td class="val">${eokwon(metro.maxLoan)}</td><td class="val">${eokwon(local.maxLoan)}</td><td class="val">+${eokwon(local.maxLoan - metro.maxLoan)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연소득</th><th>수도권·규제지역</th><th>지방</th><th>지방이 더 빌리는 금액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">기존 대출 없음, 금리 4.98%, 30년 원리금균등, 은행권 기준. 수도권은 스트레스 3.0%p, 지방은 0.75%p가 붙습니다.</p>`;
}

/** 스트레스 금리를 켜고 끈 차이. */
function dsrStressTable() {
  const incomes = [50_000_000, 60_000_000, 100_000_000];
  const rows = incomes.map((income) => {
    const off = dsr({ annualIncome: income, existingAnnualRepayment: 0, stress: false });
    const on = dsr({ annualIncome: income, existingAnnualRepayment: 0 });
    const cut = off.maxLoan - on.maxLoan;
    return `<tr><td class="val">${eokwon(income)}</td><td class="val">${eokwon(off.maxLoan)}</td><td class="val"><strong>${eokwon(on.maxLoan)}</strong></td><td class="val">-${eokwon(cut)}</td><td class="val">${pct(cut / off.maxLoan, 1)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연소득</th><th>스트레스 미적용</th><th>적용 (수도권)</th><th>줄어든 한도</th><th>비율</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">기존 대출 없음, 금리 4.98%, 30년, 은행권 기준. 스트레스 미적용 값은 제도가 없었다면의 가정치입니다.</p>`;
}

/** 금리별 한도 — 여력이 고정이라 금리가 올라도 월 상환액은 거의 그대로다. */
function dsrRateTable() {
  const rates = [0.04, 0.045, 0.0498, 0.055, 0.06];
  const rows = rates.map((rate) => {
    const r = dsr({ annualRate: rate });
    return `<tr><td class="val">${pct(rate, 2)}</td><td class="val">${pct(r.stressedRate, 2)}</td><td class="val"><strong>${eokwon(r.maxLoan)}</strong></td><td class="val">${num(r.monthlyPayment)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>실제 금리</th><th>심사 금리</th><th>최대 대출</th><th>월 상환액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연소득 6,000만원, 기존 대출 연 1,200만원, 30년, 수도권, 은행권. 월 상환액은 실제 금리로 갚을 때의 금액입니다.</p>`;
}

/** 기간별 한도. */
function dsrTermTable() {
  const terms = [240, 360, 420, 480];
  const base = dsr({ months: 360 });
  const rows = terms.map((months) => {
    const r = dsr({ months });
    const diff = r.maxLoan - base.maxLoan;
    const label = `${months / 12}년`;
    const diffText = months === 360 ? '—' : `${diff > 0 ? '+' : '-'}${eokwon(Math.abs(diff))}`;
    return `<tr${months === 360 ? ' class="hl"' : ''}><td>${label}</td><td class="val"><strong>${eokwon(r.maxLoan)}</strong></td><td class="val">${num(r.monthlyPayment)}</td><td class="val">${diffText}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>기간</th><th>최대 대출</th><th>월 상환액</th><th>30년 대비 한도</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연소득 6,000만원, 기존 대출 연 1,200만원, 금리 4.98%, 수도권, 은행권. 40년(480개월) 만기는 취급하는 상품이 한정돼 있습니다.</p>`;
}

/** 금융권·상품별 비교 — 같은 소득·기존 대출에서 한도가 어떻게 갈리는지. */
function dsrKindTable() {
  const cases = [
    ['은행 주담대 · 수도권', { sector: 'bank', region: 'metro', loanType: 'mortgage', annualRate: 0.0498, months: 360 }],
    ['은행 주담대 · 지방', { sector: 'bank', region: 'local', loanType: 'mortgage', annualRate: 0.0498, months: 360 }],
    ['2금융 주담대 · 수도권', { sector: 'nonbank', region: 'metro', loanType: 'mortgage', annualRate: 0.0498, months: 360 }],
    ['은행 신용대출 · 5년', { sector: 'bank', loanType: 'credit', annualRate: 0.0643, months: 60 }],
  ];
  const rows = cases.map(([label, over]) => {
    const r = dsr(over);
    return `<tr><td>${label}</td><td class="val">${pct(r.limitRate, 0)}</td><td class="val">${r.addon === 0 ? '0%' : `+${(r.addon * 100).toFixed(2)}%p`}</td><td class="val"><strong>${eokwon(r.maxLoan)}</strong></td><td class="val">${num(r.monthlyPayment)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>DSR 한도</th><th>스트레스 금리</th><th>최대 대출</th><th>월 상환액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연소득 6,000만원, 기존 대출 연 1,200만원 기준. 주담대는 4.98%·30년, 신용대출은 6.43%·5년으로 계산했습니다. 신용대출은 총잔액이 1억원을 넘을 때만 스트레스 금리가 붙는데, 이 예시는 스트레스 없이 계산한 한도가 1억원을 넘지 않아 0%로 잡혔습니다.</p>`;
}

/* ── 프리랜서 3.3% 가이드 ────────────────────────────────────────────────
 * 원천징수·5월 정산 숫자는 전부 freelancer-tax.js 의 계산기 코드로 뽑는다.
 * 계산기에 없는 항목(노란우산 소득공제)만 같은 상수·세율 함수로 따로 계산한다.
 */

/** 환급 표에 쓰는 연 수입 구간 — 사람들이 자기 수입을 대보는 단위로 끊는다. */
const FREELANCE_INCOMES = [
  10_000_000, 15_000_000, 20_000_000, 30_000_000, 40_000_000, 45_000_000, 50_000_000, 55_000_000,
  60_000_000, 70_000_000,
];
/** 계산기 기본값과 같은 연 수입 — 글 전체의 기준 사례. */
const FREELANCE_CASE = 30_000_000;

/** 3.3% 원천징수 표 */
function freelanceWithholdingTable() {
  const rows = [1_000_000, 2_000_000, 3_000_000, 4_000_000, 5_000_000, 10_000_000]
    .map((gross) => {
      const w = withholdFreelance(gross);
      return `<tr><td class="val">${num(gross)}</td><td class="val">${num(w.incomeTax)}</td><td class="val">${num(w.localTax)}</td><td class="val">${num(w.total)}</td><td class="val"><strong>${num(w.net)}</strong></td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세전 계약금액</th><th>소득세 3%</th><th>지방소득세 0.3%</th><th>원천징수 합계</th><th>실수령액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 소득세를 원 미만 버림으로 계산한 뒤 그 10%를 다시 버림으로 계산하므로, 합계가 계약금액의 정확히 3.3%가 아닌 줄이 있습니다.</p>`;
}

/** 수입 3,000만원 한 건을 5월 정산까지 끝까지 푼 표 */
function freelanceWalkthroughTable(annualIncome = FREELANCE_CASE) {
  const r = simulateAnnualTax({ annualIncome });
  const rows = [
    ['연 수입금액 (원천징수 전)', r.income, '월 계약금액 × 12', ''],
    ['− 필요경비 (단순경비율)', -r.expense, '4,000만원까지 64.1% + 초과분 49.7%', ''],
    ['= 사업소득금액', r.businessIncome, '수입 − 필요경비', 'hl'],
    ['− 기본공제', -r.basicDeduction, '본인 1명 150만원', ''],
    ['= 과세표준', r.taxBase, '사업소득금액 − 소득공제', 'hl'],
    ['산출세액', r.computedTax, '과세표준 × 6~45% 누진', ''],
    ['− 표준세액공제', -r.standardCredit, '사업소득자 7만원', ''],
    ['= 결정세액', r.decidedTax, '산출세액 − 세액공제', ''],
    ['+ 지방소득세', r.localTax, '결정세액의 10%', ''],
    ['= 납부할 세액', r.due, '결정세액 + 지방소득세', 'hl'],
    ['− 기납부 (3.3%)', -r.prepaid, `소득세 ${num(r.prepaidIncomeTax)} + 지방세 ${num(r.prepaidLocalTax)}`, ''],
    ['= 5월에 돌려받을 돈', r.refund, '기납부 − 납부할 세액', 'hl'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>5월 종합소득세 계산</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, note, cls]) =>
      `<tr${cls ? ` class="${cls}"` : ''}><td>${label}</td><td class="val">${value < 0 ? '-' : ''}${num(Math.abs(value))}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 같은 조건에서 <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>에서 “원천징수 구분”을 2026년으로 두고 연 수입을 넣으면 같은 값이 나옵니다.</p>`;
}

/** 연 수입별 환급·추납 */
function freelanceRefundTable() {
  const rows = FREELANCE_INCOMES.map((income) => {
    const r = simulateAnnualTax({ annualIncome: income });
    const diff = r.refund >= 0 ? `+${num(r.refund)}` : `-${num(-r.refund)}`;
    return `<tr${income === FREELANCE_CASE ? ' class="hl"' : ''}>\n    <td class="val">${manwon(income)}</td>\n    <td class="val">${num(r.expense)}</td>\n    <td class="val">${num(r.businessIncome)}</td>\n    <td class="val">${num(r.due)}</td>\n    <td class="val">${num(r.prepaid)}</td>\n    <td class="val"><strong>${diff}</strong></td>\n    <td class="val">${pct(r.effectiveRate, 2)}</td>\n  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연 수입</th><th>필요경비</th><th>사업소득금액</th><th>납부할 세액</th><th>기납부 3.3%</th><th>환급 + / 추납 −</th><th>실효세율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 단순경비율(940909) 적용, 본인 기본공제만, 다른 소득 없음 가정. 실효세율은 납부할 세액 ÷ 수입금액입니다. 수입 7,500만원 이상은 단순경비율을 쓸 수 없어 이 표의 가정이 깨집니다.</p>`;
}

/** 업종코드별 경비율이 환급을 얼마나 바꾸는지 */
function freelanceJobTable() {
  const jobs = [
    ['940909 컴퓨터프로그래머 등 기타 인적용역', 64.1, 49.7],
    ['940926 소프트웨어프리랜서', 64.4, 50.2],
    ['940903 재단사·학원강사', 61.7, 46.4],
    ['940100 작가', 58.7, 42.2],
    ['940906 보험설계사', 77.6, 68.6],
  ];
  const rows = jobs.map(([label, base, excess]) => {
    const a = simulateAnnualTax({ annualIncome: 30_000_000, baseRatePct: base, excessRatePct: excess });
    const b = simulateAnnualTax({ annualIncome: 40_000_000, baseRatePct: base, excessRatePct: excess });
    return `<tr><td>${label}</td><td class="val">${base}% / ${excess}%</td><td class="val">${num(a.businessIncome)}</td><td class="val"><strong>${num(a.refund)}</strong></td><td class="val">${num(b.refund)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>업종코드</th><th>단순경비율 (기본/초과)</th><th>소득금액 (수입 3,000만)</th><th>환급 (3,000만)</th><th>환급 (4,000만)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 국세청 2025년 귀속 경비율 고시(국세청고시 제2026-14호, 2026년 3월 30일 시행)의 인적용역 코드 값입니다. 2026년 귀속 고시는 2027년 3월에 나옵니다.</p>`;
}

/** 부양가족 수가 환급을 얼마나 바꾸는지 */
function freelanceDependentsTable() {
  const rows = [1, 2, 3, 4].map((dependents) => {
    const a = simulateAnnualTax({ annualIncome: 30_000_000, dependents });
    const b = simulateAnnualTax({ annualIncome: 40_000_000, dependents });
    return `<tr${dependents === 1 ? ' class="hl"' : ''}><td class="val">${dependents}명</td><td class="val">${num(a.basicDeduction)}</td><td class="val"><strong>${num(a.refund)}</strong></td><td class="val">${num(b.refund)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>기본공제 인원 (본인 포함)</th><th>기본공제</th><th>환급 (수입 3,000만)</th><th>환급 (수입 4,000만)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부양가족은 연 소득 100만원 이하 등 소득세법 제50조 요건을 채워야 합니다.</p>`;
}

/** 연금계좌 세액공제 — 프리랜서는 총급여가 아니라 종합소득금액 4,500만원이 기준 */
function freelancePensionTable() {
  const income = simulateAnnualTax({ annualIncome: FREELANCE_CASE }).businessIncome;
  const cases = [
    [3_000_000, 0],
    [6_000_000, 0],
    [6_000_000, 3_000_000],
  ];
  const rows = cases.map(([pensionSaving, irp]) => {
    const p = computePensionTax({ annualIncome: income, incomeType: 'mixed', pensionSaving, irp });
    return `<tr><td class="val">${manwon(pensionSaving)}</td><td class="val">${irp > 0 ? manwon(irp) : '—'}</td><td class="val">${pct(p.rate, 0)}</td><td class="val">${num(p.eligible)}</td><td class="val"><strong>${num(p.totalCredit)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연금저축</th><th>IRP</th><th>공제율</th><th>공제 대상액</th><th>세액공제 (지방세 포함)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 종합소득금액 4,500만원 이하라 15%가 적용됐습니다(지방소득세까지 더하면 16.5%). 연금저축 단독 600만원, IRP 합산 900만원이 한도입니다.</p>`;
}

/**
 * 노란우산공제 소득공제를 하나 더 넣었을 때의 5월 정산.
 * simulateAnnualTax 와 같은 상수·같은 세율 함수를 쓰되, 소득공제만 추가한다.
 */
function freelanceWithExtraDeduction(extra = 6_000_000) {
  const base = simulateAnnualTax({ annualIncome: FREELANCE_CASE });
  const taxBase = Math.max(0, base.taxBase - extra);
  const computedTax = progressiveTax(taxBase, INCOME_TAX_BRACKETS);
  const standardCredit = Math.min(BUSINESS_STANDARD_TAX_CREDIT.amount, computedTax);
  const decidedTax = Math.max(0, computedTax - standardCredit);
  const localTax = Math.floor(decidedTax * LOCAL_INCOME_TAX_RATE);
  const due = decidedTax + localTax;
  return { taxBase, computedTax, due, refund: base.prepaid - due, saved: base.due - due };
}

const dsrGuide = {
  slug: 'dsr-loan-limit-2026',
  category: '금융·세금',
  h1: '2026~2027 DSR 대출한도 계산법',
  title: 'DSR 대출한도 계산법 2026~2027 — 40%·50%와 스트레스 금리 3.0%로 역산하기',
  description:
    'DSR 40%로 대출한도를 역산하는 순서, 2026년 12월 기준 수도권 3.0%·지방 0.75% 스트레스 금리, 연소득별·금리별·기간별 한도 표, 2027년 6월 30일까지 연장된 지방 주담대 2단계와 경과규정, LTV·6억원 한도까지 계산기와 같은 코드로 계산해 정리했습니다.',
  summary:
    'DSR 40%로 한도를 역산하는 순서와 스트레스 금리 3.0%·0.75%가 깎는 금액, 2027년 상반기 지방 주담대 2단계 유지까지 실제 숫자로 정리했습니다.',
  keywords: [
    'DSR 계산',
    'DSR 대출한도',
    '스트레스 DSR',
    '스트레스 금리 3.0',
    '주택담보대출 한도 계산',
    '2027 지방 주담대 DSR',
  ],
  relatedGuides: [
    'one-house-capital-gains-exemption-2026',
    'apartment-acquisition-tax-2026',
    'salary-take-home-pay-2026',
  ],
  related: ['dsr', 'loan', 'jeonse'],
  faq: [
    {
      q: 'DSR 40%면 연봉의 40%까지 빌릴 수 있다는 뜻인가요?',
      a: `아니요. 1년에 갚는 원리금이 연소득의 40%를 넘지 않는다는 뜻입니다. 연소득 6,000만원이면 연 원리금 상한이 2,400만원이고, 여기서 기존 대출 원리금을 빼고 남은 금액으로 신규 대출 원금을 역산합니다. 기존 대출이 연 1,200만원이면 4.98%·30년 기준으로 ${eokwon(dsr().maxLoan)}이고, 기존 대출이 없으면 ${eokwon(dsr({ existingAnnualRepayment: 0 }).maxLoan)}입니다.`,
    },
    {
      q: '스트레스 금리는 실제로 내는 이자인가요?',
      a: '아닙니다. 대출 한도를 심사할 때만 더하는 가상의 금리입니다. 실제 금리가 4.98%면 4.98%로 갚고, 심사에서만 7.98%(수도권 주담대 3.0%p 가산)로 DSR을 계산합니다. 그래서 한도는 줄지만 실제 DSR은 심사 DSR보다 낮게 나옵니다. 스트레스 금리는 6월과 12월에 다시 정해 다음 6개월에 적용합니다.',
    },
    {
      q: '계산기 한도보다 은행에서 적게 나옵니다.',
      a: 'DSR 외에 LTV, 주택가격별 한도(수도권·규제지역 15억원 이하 6억원·15~25억원 4억원·25억원 초과 2억원), 소득 인정 범위, 기존 부채 산정 방식이 함께 걸리기 때문입니다. 마이너스통장은 쓴 금액이 아니라 한도 전체가 총대출액에 잡히고, 신용대출은 일시상환이면 5년, 분할상환이면 최장 10년으로 나눠 원리금을 잡습니다. 같은 DSR이라도 금융회사 심사에 따라 한도가 달라집니다.',
    },
    {
      q: '지방 주담대는 언제 3단계로 바뀌나요?',
      a: `금융위원회가 2026년 12월 10일 가계부채 점검회의에서 지방 주담대의 2단계 적용을 2027년 6월 30일까지 한 차례 더 연장했습니다. 그래서 2027년 1월 1일부터 6월 30일 접수분까지는 지금과 같은 0.75%p(1.5%p의 50%)가 적용됩니다. 2027년 상반기에 쓸 스트레스 금리 값은 12월 말 은행연합회 고시로 정해지므로, 그 값이 바뀌면 한도도 조금 달라집니다. 3단계로 넘어가면 같은 조건(연소득 5,000만원·4.98%·30년)에서 지방 한도는 ${eokwon(dsr({ annualIncome: 50_000_000, existingAnnualRepayment: 0, region: 'local' }).maxLoan)}에서 ${eokwon(maxPrincipalFor({ annualPayment: 20_000_000, annualRate: 0.0648, months: 360 }))}으로 줄어드는 계산이 됩니다.`,
    },
    {
      q: '2금융권은 DSR 50%라서 은행보다 무조건 유리한가요?',
      a: `DSR만 보면 한도가 큽니다. 같은 조건에서 은행 ${eokwon(dsr().maxLoan)} vs 2금융 ${eokwon(dsr({ sector: 'nonbank' }).maxLoan)}입니다. 다만 금리가 높아 월 상환 부담이 커집니다. 2금융 주담대가 4.98%로 같다면 월 ${num(dsr({ sector: 'nonbank' }).monthlyPayment)}원으로 은행 ${num(dsr().monthlyPayment)}원보다 50% 많습니다. 실제 2금융권 금리는 은행보다 높으므로 한도 차이는 더 줄어듭니다.`,
    },
    {
      q: '기존 대출만으로 DSR 40%를 넘으면 신규 대출이 불가능한가요?',
      a: '차주단위 DSR 규제상 신규 대출은 어렵습니다. 기존 대출을 갚아 총부채를 줄이거나, 정책모기지·중도금·이주비처럼 DSR이 적용되지 않는 대출을 이용하는 방법이 있습니다. 긴급 생활안정자금처럼 여신심사위원회 승인을 거쳐 예외로 취급하는 경우도 있지만, 금융회사 심사 사항이라 미리 확인해야 합니다.',
    },
  ],
  body: () => `
<p class="lead">DSR(총부채원리금상환비율)은 &ldquo;연봉의 40%까지 빌릴 수 있다&rdquo;는 뜻이 아닙니다. <strong>1년에 갚는 모든 가계대출의 원리금이 연소득의 40%를 넘지 않는다</strong>는 뜻이고, 그 안에서 신규 대출의 원금을 역산합니다. 2026년 12월에는 두 가지가 겹쳐 있습니다. 은행권 주담대 평균금리는 4.98%(2026년 10월)까지 올랐고 기준금리는 11월 26일 3.25%로 인상됐으며, 지방 주담대의 스트레스 DSR 2단계는 2027년 6월 30일까지로 연장됐습니다(금융위 2026년 12월 10일). 2026년 12월 15일 기준 규정과 <a href="${UP}dsr/">DSR 대출한도 계산기</a>와 같은 코드로 계산한 숫자로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#order">40%는 연봉의 40%가 아니다</a></li>
    <li><a href="#now">2026년 12월에 적용되는 숫자</a></li>
    <li><a href="#income">연소득별 한도 — 수도권과 지방</a></li>
    <li><a href="#stress">스트레스 금리가 깎는 금액</a></li>
    <li><a href="#rate">금리와 기간이 한도를 바꾼다</a></li>
    <li><a href="#kind">금융권·상품에 따라 갈리는 한도</a></li>
    <li><a href="#limit">DSR 말고도 걸리는 한도</a></li>
    <li><a href="#2027">2027년 상반기, 지방 주담대</a></li>
    <li><a href="#checklist">은행에서 더 적게 나오는 이유와 준비</a></li>
  </ol>
</nav>

<h2 id="order">1. 40%는 연봉의 40%가 아니다</h2>
<p>계산은 네 단계입니다. ① 연소득에 DSR 한도(은행 40%·2금융 50%)를 곱해 <strong>1년에 갚을 수 있는 원리금</strong>을 구하고, ② 여기서 기존 대출의 연 원리금을 빼서 <strong>신규 대출에 쓸 수 있는 금액</strong>을 만들고, ③ 신규 대출 금리에 스트레스 금리를 더한 <strong>심사 금리</strong>로 ④ 그 원리금을 갚을 수 있는 <strong>원금</strong>을 역산합니다. 마지막 원금은 은행 관행대로 만원 단위로 내립니다.</p>
${dsrStepsTable()}
<p>표에서 눈여겨볼 줄은 마지막입니다. 한도는 심사 DSR 40%에 맞춰지지만, 실제 금리 4.98%로 갚으면 연 원리금은 ${won(dsr().existingAnnualRepayment + dsr().newAnnualRepayment)}이라 실제 DSR은 ${pct(dsr().dsrActual, 2)}입니다. 스트레스 금리 3.0%p가 만든 여유이고, 금리가 내려가면 이 여유가 한도로 돌아옵니다. 반대로 금리가 오르면 같은 소득에서 빌릴 수 있는 원금이 줄어듭니다.</p>
<div class="callout">
  <strong>법이 정한 근거</strong>
  <p>DSR 40%·50%는 은행업감독규정 별표 6, 상호저축은행업감독규정 별표 5 등 업권별 감독규정이 근거이고, <strong>총대출액(신청분 포함)이 1억원을 초과</strong>하는 차주에게 적용됩니다. 마이너스통장은 실제 사용액이 아니라 한도 전체가 총대출액에 들어갑니다. 스트레스 DSR은 금융위원회 행정지도(스트레스 DSR 제도, 관리번호 제2024-002호)로 운영되며, 2026년 하반기분은 2026년 6월 18일 공고 제2026-362호로 변경·시행 중이고(2026.7.1~12.31), 2027년 상반기 운영 방안은 2026년 12월 10일 가계부채 점검회의에서 확정됐습니다 — 지방 주담대는 2027년 6월 30일까지 2단계를 유지합니다. 스트레스 금리는 예금은행 가계대출 신규취급 가중평균금리의 5년 최고치(2022년 12월 5.64%)와 현재 금리의 차이로 산정하고, 하한 1.5%·상한 3.0%를 둡니다.</p>
</div>

<h2 id="now">2. 2026년 12월에 적용되는 숫자</h2>
<p>반기마다 6월과 12월에 다시 정해지므로, 아래 값은 2026년 12월 15일 기준입니다. 2027년 1월 1일부터 6월 30일까지는 단계와 적용비율이 지금과 같고(지방 주담대 2단계 유지), 2027년 상반기에 쓸 스트레스 금리 값은 12월 말 은행연합회 고시 예정입니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>지금 적용되는 값</th><th>비고</th></tr></thead>
  <tbody>
    <tr><td>은행권 차주단위 DSR</td><td class="val"><strong>40%</strong></td><td class="note">총대출액 1억원 초과 차주</td></tr>
    <tr><td>2금융권 차주단위 DSR</td><td class="val"><strong>50%</strong></td><td class="note">저축은행·보험·여전·상호금융</td></tr>
    <tr><td>스트레스 금리 기본</td><td class="val">1.5%p</td><td class="note">3단계, 2025.7.1 시행</td></tr>
    <tr><td>수도권·규제지역 주담대</td><td class="val"><strong>3.0%p</strong></td><td class="note">2025.10.16부터, 기본 적용비율 100%</td></tr>
    <tr><td>지방 주담대</td><td class="val"><strong>0.75%p</strong></td><td class="note">1.5%p의 50%, 2027.6.30까지(2026.12.10 연장)</td></tr>
    <tr><td>신용대출</td><td class="val">1.5%p</td><td class="note">총잔액 1억원 초과 시에만</td></tr>
    <tr><td>기타대출</td><td class="val">1.5%p</td><td class="note">주담대를 뺀 가계대출</td></tr>
    <tr><td>금리유형별 적용비율</td><td class="val">변동 100%</td><td class="note">5년 미만 고정 100%, 고정 30% 미만 80%, 30~50% 60%, 50~70% 40%, 70% 이상 0% (혼합형 기준, 주기형은 40·30·20·10%)</td></tr>
    <tr><td>2027.1.1~6.30 지방 주담대</td><td class="val">2단계 유지</td><td class="note">0.75%p 그대로, 스트레스 금리 값은 12월 말 고시</td></tr>
    <tr><td>2027.7.1 이후 지방 주담대</td><td class="val">미정</td><td class="note">하반기 방침은 아직 발표되지 않음</td></tr>
  </tbody>
</table>
</div>
<p>표의 &lsquo;적용비율&rsquo;은 같은 스트레스 금리라도 상품에 따라 덜 붙는다는 뜻입니다. 30년 만기 주담대에 5년 고정(만기의 16.7%)을 넣은 혼합형은 80%만, 5년 주기형은 40%만 반영됩니다. 같은 3.0%p가 2.4%p·1.2%p로 줄어 한도가 커지므로, 금리유형은 한도에도 영향을 줍니다.</p>

<h2 id="income">3. 연소득별 한도 — 수도권과 지방</h2>
<p>기존 대출이 없을 때 연소득별로 얼마까지 빌릴 수 있는지 계산했습니다. 같은 소득이라도 지방 주담대는 스트레스 금리가 0.75%p라 한도가 25% 이상 큽니다.</p>
${dsrIncomeTable()}
<p>이 표는 DSR만 본 값입니다. 실제로는 뒤에서 다루는 LTV와 주택가격별 한도가 먼저 걸리는 경우가 많습니다. 예를 들어 연소득 6,000만원으로 12억원 집을 규제지역에서 산다면, DSR 한도 ${eokwon(dsr({ existingAnnualRepayment: 0 }).maxLoan)}보다 LTV 40%인 4억 8,000만원이 더 크므로 DSR이 먼저 막습니다. 반대로 연소득 1억원이면 DSR ${eokwon(dsr({ annualIncome: 100_000_000, existingAnnualRepayment: 0 }).maxLoan)}보다 LTV 4억 8,000만원이 작아 LTV가 먼저 막습니다.</p>

<h2 id="stress">4. 스트레스 금리가 깎는 금액</h2>
<p>스트레스 금리를 끄면 한도가 얼마나 커지는지 보면 제도의 무게가 보입니다. 연소득 6,000만원이면 ${eokwon(dsr({ existingAnnualRepayment: 0, stress: false }).maxLoan)}에서 ${eokwon(dsr({ existingAnnualRepayment: 0 }).maxLoan)}으로, <strong>${eokwon(dsr({ existingAnnualRepayment: 0, stress: false }).maxLoan - dsr({ existingAnnualRepayment: 0 }).maxLoan)}</strong>이 스트레스 금리 때문에 사라집니다. 비율로는 26.9%입니다.</p>
${dsrStressTable()}
<p>스트레스 금리는 심사에만 쓰므로 실제로는 더 낮은 DSR로 갚게 됩니다. 그런데도 한도를 줄이는 이유는, 금리가 오를 때 상환 부담이 커지는 것을 미리 반영하기 위해서입니다. 2026년 11월 기준금리 인상처럼 금리가 오르는 국면에서는 이 장치가 실제로 한도를 줄입니다.</p>

<h2 id="rate">5. 금리와 기간이 한도를 바꾼다</h2>
<p>금리가 2.0%p 오르면 한도는 ${eokwon(dsr({ annualRate: 0.04 }).maxLoan - dsr({ annualRate: 0.06 }).maxLoan)} 줄어듭니다. 그런데 월 상환액은 ${num(dsr({ annualRate: 0.04 }).monthlyPayment)}원에서 ${num(dsr({ annualRate: 0.06 }).monthlyPayment)}원으로 ${num(dsr({ annualRate: 0.06 }).monthlyPayment - dsr({ annualRate: 0.04 }).monthlyPayment)}원만 늘어납니다. 연 원리금 여력이 1,200만원으로 고정돼 있어서, 금리가 오르면 &lsquo;같은 월 상환액으로 빌릴 수 있는 원금&rsquo;이 줄어드는 구조입니다.</p>
${dsrRateTable()}
<p>기간을 늘리면 한도는 늘고 월 상환액은 줄어듭니다. 20년에서 40년으로 늘리면 한도가 ${eokwon(dsr({ months: 480 }).maxLoan - dsr({ months: 240 }).maxLoan)} 늘고 월 상환액은 ${num(dsr({ months: 240 }).monthlyPayment - dsr({ months: 480 }).monthlyPayment)}원 줄어듭니다. 다만 갚는 기간이 두 배가 되므로 총 이자는 크게 늘어납니다.</p>
${dsrTermTable()}
<p>총 이자는 <a href="${UP}loan/">대출 이자 계산기</a>에 같은 조건을 넣어 비교하는 편이 정확합니다. DSR 한도는 &lsquo;얼마까지 빌릴 수 있나&rsquo;이고, 총 이자는 &lsquo;그 돈을 빌리면 얼마를 더 내나&rsquo;라서 두 숫자를 함께 봐야 합니다.</p>

<h2 id="kind">6. 금융권·상품에 따라 갈리는 한도</h2>
<p>같은 소득, 같은 기존 대출이라도 금융권과 상품에 따라 한도가 두 배 가까이 벌어집니다. 2금융권은 DSR 한도가 50%로 높지만 금리가 높아 월 부담이 커집니다.</p>
${dsrKindTable()}
<p>2금융 주담대는 은행보다 ${eokwon(dsr({ sector: 'nonbank' }).maxLoan - dsr().maxLoan)} 더 빌릴 수 있지만, 월 상환액은 ${num(dsr({ sector: 'nonbank' }).monthlyPayment - dsr().monthlyPayment)}원 많습니다. DSR은 50% 안이지만 실제 DSR이 ${pct(dsr({ sector: 'nonbank' }).dsrActual, 2)}로 은행(40% 한도)보다 높은 상태입니다. 한도가 커진 만큼 갚는 돈도 커진다는 뜻입니다.</p>

<h2 id="limit">7. DSR 말고도 걸리는 한도</h2>
<p>DSR은 여러 한도 중 하나입니다. 수도권·규제지역 주택구입 목적 주담대에는 아래 규제가 함께 걸리고, 이 중 가장 작은 값이 실제 한도가 됩니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>규제</th><th>내용</th><th>적용 대상</th></tr></thead>
  <tbody>
    <tr><td>LTV</td><td class="val">무주택 40%</td><td class="note">규제지역 주택구입 목적 주담대 (종전 70%)</td></tr>
    <tr><td>주택가격별 한도</td><td class="val">6억 / 4억 / 2억원</td><td class="note">수도권·규제지역, 시가 15억 이하 / 15~25억 / 25억 초과</td></tr>
    <tr><td>DTI</td><td class="val">50% / 40%</td><td class="note">조정대상지역 / 투기과열지구 아파트</td></tr>
    <tr><td>전세대출</td><td class="val">원금 제외</td><td class="note">1주택자의 수도권·규제지역 전세대출은 이자 상환분을 DSR에 반영 (2025.10.29~)</td></tr>
    <tr><td>정책모기지·중도금</td><td class="val">DSR 미적용</td><td class="note">디딤돌·보금자리론, 중도금·이주비. 중도금 원리금은 나중 신규 대출 DSR에 반영</td></tr>
  </tbody>
</table>
</div>
<p>12억원 집을 20억원으로 바꾸면 LTV 40%는 8억원이지만 주택가격별 한도가 4억원이라 4억원에서 막힙니다. 반대로 12억원 집은 LTV 4억 8,000만원과 6억원 한도 중 작은 LTV가 기준이 됩니다. DSR 계산기 결과가 6억원을 넘어도 실제 한도는 6억원을 넘지 않습니다.</p>
<p>대출과 함께 봐야 하는 것이 세금입니다. 취득 단계에서 내는 세금은 <a href="../apartment-acquisition-tax-2026/">아파트 취득세 가이드</a>에, 나중에 팔 때 1세대 1주택으로 비과세를 받는 요건은 <a href="../one-house-capital-gains-exemption-2026/">1세대 1주택 양도소득세 비과세 가이드</a>에 정리했습니다. 대출 한도가 넉넉해도 취득세·중개보수까지 현금으로 준비해야 하므로, 자기자본 계획은 한도와 따로 세워야 합니다.</p>

<h2 id="2027">8. 2027년 상반기, 지방 주담대</h2>
<p>지방 주담대는 2025년 7월 3단계 시행 때부터 2단계로 유예됐고, 2025년 말과 2026년 6월 18일 두 번 연장돼 2026년 12월 31일까지 0.75%p였습니다. <strong>금융위원회는 2026년 12월 10일 가계부채 점검회의에서 이 유예를 2027년 6월 30일까지 한 차례 더 연장했습니다.</strong> 지방 부동산·건설경기와 가계부채 부담을 고려한 결정입니다. 그래서 <strong>2027년 1월 1일부터 6월 30일 접수분까지는 0.75%p와 2단계 적용비율이 그대로</strong> 이어집니다.</p>
<p>다만 그대로인 것은 단계와 적용비율이고, 스트레스 금리 <em>값</em>은 2027년 상반기분이 12월 말 은행연합회 고시로 새로 정해집니다. 스트레스 금리는 예금은행 가계대출 신규취급 가중평균금리의 5년 최고치(2022년 12월 5.64%)와 현재 금리의 차이로 산정되고 하한 1.5%·상한 3.0%가 걸려 있어, 현재 금리 수준이 비슷하다면 1.5%에서 크게 벗어나지 않습니다. 정확한 값은 고시 이후 <a href="${UP}dsr/">DSR 대출한도 계산기</a>에 반영합니다.</p>
<p>연소득 5,000만원·4.98%·30년 지방 기준으로 지금 한도는 ${eokwon(dsr({ annualIncome: 50_000_000, existingAnnualRepayment: 0, region: 'local' }).maxLoan)}입니다. 7월 이후 3단계로 넘어간다고 가정해 같은 공식에 1.5%p를 넣으면 ${eokwon(maxPrincipalFor({ annualPayment: 20_000_000, annualRate: 0.0648, months: 360 }))}으로 약 7.7% 줄어듭니다. 금리유형이 혼합형·주기형이면 적용비율도 2단계에서 3단계로 올라 차이가 더 커집니다.</p>
<p>&ldquo;12월 31일 전에 접수해야 한다&rdquo;는 말은 이제 지난 이야기지만, 경과규정 확인은 여전히 필요합니다. 2026년 6월 공고는 &ldquo;그간 단계별 확대 시행 시 적용한 경과규정을 유지&rdquo;한다고만 적었습니다. 과거에는 매매계약 체결과 계약금 납부, 입주자모집공고가 난 단지의 잔금대출에 종전 기준을 적용했으므로, 2027년 7월 이후 실행이 예정된 잔금대출이라면 새 행정지도에서 경과규정이 어떻게 정해지는지 확인해야 합니다. 은행에는 <strong>접수일·승인일·실행일 중 무엇으로 적용 기준을 정하는지</strong>를 확인하고, 접수 사실이 남는 서류를 받아 두세요.</p>

<h2 id="checklist">9. 은행에서 더 적게 나오는 이유와 준비</h2>
<ol class="checklist">
  <li>
    <strong>기존 부채를 빠짐없이 넣었는가</strong>
    <p>주담대·신용대출·카드론·마이너스통장을 모두 넣습니다. 마이너스통장은 쓴 금액이 아니라 <strong>한도 전체</strong>가 총대출액과 DSR에 잡히므로, 쓰지 않는 통장은 해지하는 편이 한도에 유리합니다.</p>
  </li>
  <li>
    <strong>소득을 어떻게 인정받는가</strong>
    <p>직장인은 원천징수영수증·급여명세서, 사업자는 소득금액증명원이 기준입니다. 통장에 찍힌 금액, 상여·수당 포함 여부에 따라 인정 소득이 달라지므로, 계산기에 넣는 소득은 <strong>금융회사가 인정할 소득</strong>으로 잡아야 합니다.</p>
  </li>
  <li>
    <strong>금리유형의 고정 비중을 확인했는가</strong>
    <p>변동형은 스트레스 금리를 100% 반영하지만, 5년 고정 혼합형은 80%, 5년 주기형은 40%만 반영됩니다. 같은 금리라도 고정 비중이 큰 상품이 한도에 유리할 수 있습니다. 대신 고정 기간이 끝난 뒤 금리가 오를 수 있습니다.</p>
  </li>
  <li>
    <strong>LTV·주택가격별 한도를 함께 계산했는가</strong>
    <p>DSR 한도가 6억원을 넘어도 수도권·규제지역 15억원 이하 주택은 6억원, 15~25억원은 4억원, 25억원 초과는 2억원에서 막힙니다. 규제지역 무주택 LTV는 40%입니다.</p>
  </li>
  <li>
    <strong>연말 총량과 접수일을 확인했는가</strong>
    <p>12월은 은행이 연말 총량을 맞추느라 승인이 늦어질 수 있습니다. 지방 주담대 2단계는 2027년 6월 30일까지 연장됐지만, 2027년 7월 이후 실행 예정이라면 접수일·승인일·실행일 중 어느 날짜로 기준을 정하는지 미리 확인하세요.</p>
  </li>
  <li>
    <strong>두세 가지 시나리오를 비교했는가</strong>
    <p>금리 0.5%p 차이, 기간 30년과 40년, 은행과 2금융권을 함께 넣어 보면 한도와 월 부담이 같이 보입니다. <a href="${UP}dsr/">DSR 대출한도 계산기</a>에서 조건을 바꿔 가며 확인하세요.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 소득·기존 대출로 한도 계산하기</strong>
    <p>연소득과 기존 상환액, 금리·기간·지역을 넣으면 DSR 40%·50% 안에서 빌릴 수 있는 원금과 월 상환액을 한 줄씩 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}dsr/">DSR 대출한도 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}dsr/">DSR 대출한도 계산기</a>
  <a href="${UP}loan/">대출 이자 계산기</a>
  <a href="${UP}jeonse/">전세대출 이자 계산기</a>
  <a href="${UP}transfer-tax/">부동산 양도소득세 계산기</a>
</div>
`,
};

const freelanceGuide = {
  slug: 'freelancer-33-refund-2026',
  category: '금융·세금',
  h1: '프리랜서 3.3% 원천징수와 5월 종합소득세 환급',
  title:
    '프리랜서 3.3% 환급 계산 2026~2027 — 5월 종합소득세로 얼마 돌려받나, 단순경비율과 업종코드',
  description:
    '프리랜서 3.3% 원천징수 구조와 2027년 5월 종합소득세 신고 일정, 연 수입별 환급·추납 표, 4,000만원에서 환급이 꺾이는 이유, 업종코드별 단순경비율 차이, 부양가족·노란우산·연금계좌 공제, 단순경비율 3,600만원 요건과 기한후 신고·경정청구 5년까지 계산기와 같은 코드로 계산해 정리했습니다.',
  summary:
    '3.3%는 미리 낸 세금입니다. 연 수입별 환급·추납과 4,000만원에서 꺾이는 이유, 업종코드·공제로 환급을 늘리는 법을 계산기와 같은 숫자로 정리했습니다.',
  keywords: [
    '프리랜서 3.3% 환급',
    '3.3 원천징수',
    '프리랜서 종합소득세',
    '단순경비율 3,600만원',
    '프리랜서 종합소득세 환급',
    '2027년 5월 종합소득세',
  ],
  relatedGuides: [
    'year-end-tax-refund-checklist-2026',
    'four-insurance-rates-2026-2027',
    'salary-take-home-pay-2026',
  ],
  related: ['freelancer-tax', 'pension-tax', 'year-end'],
  faq: [
    {
      q: '3.3%를 뗐는데 왜 5월에 또 신고해야 하나요?',
      a: `3.3%는 미리 낸 돈(예납)이고, 실제 세금은 5월에 1년치 수입과 경비를 모아 다시 계산합니다. 수입 ${manwon(FREELANCE_CASE)}·단순경비율 64.1%·본인 기본공제만인 경우 기납부 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).prepaid)} 중 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).due)}만 실제 세금이라 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).refund)}을 돌려받습니다.`,
    },
    {
      q: '수입이 얼마까지면 환급이 나오나요?',
      a: `단순경비율(940909)을 쓸 수 있고 본인 기본공제만 받는다고 가정하면, 환급은 수입 ${manwon(40_000_000)}에서 ${won(simulateAnnualTax({ annualIncome: 40_000_000 }).refund)}으로 가장 크고, ${manwon(53_000_000)} 부근에서 0이 됩니다. ${manwon(55_000_000)}이면 ${won(-simulateAnnualTax({ annualIncome: 55_000_000 }).refund)}을 오히려 더 냅니다. 직전 연도 수입이 3,600만원을 넘어 단순경비율을 못 쓰면 같은 수입이라도 추납이 커집니다.`,
    },
    {
      q: '5월에 신고하지 않으면 어떻게 되나요?',
      a: '미리 낸 3.3%가 실제 세금보다 많아도 신고하지 않으면 환급금이 지급되지 않습니다. 낼 세금이 남는 경우에는 무신고 가산세와 납부지연가산세가 붙습니다. 신고를 놓친 해는 세무서가 결정·통지하기 전까지 기한후 신고를 할 수 있고, 이미 신고했다면 법정신고기한이 지난 후 5년 안에 경정청구로 돌려받을 수 있습니다.',
    },
    {
      q: '단순경비율 3,600만원은 올해 수입인가요?',
      a: '직전 연도 수입금액입니다. 2026년 귀속 신고에서는 2025년 수입금액이 3,600만원 미만이어야 하고, 2026년 수입금액도 7,500만원 미만이어야 단순경비율을 씁니다. 그해 새로 사업을 시작했다면 직전 연도 조건 없이 7,500만원 미만이면 됩니다.',
    },
    {
      q: '노란우산공제와 연금저축은 얼마나 도움이 되나요?',
      a: `노란우산공제는 사업소득금액에서 빼는 소득공제입니다. 수입 ${manwon(FREELANCE_CASE)}·사업소득금액 ${manwon(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).businessIncome)}이면 600만원까지 공제되어 환급이 ${won(freelanceWithExtraDeduction().refund)}까지 늘어납니다. 연금저축·IRP는 세액공제라서 산출세액 한도 안에서만 효과가 있습니다. 같은 수입의 산출세액이 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).computedTax)}뿐이라 900만원을 넣어도 그 이상은 줄지 않습니다.`,
    },
    {
      q: '11월에 중간예납을 냈으면 5월 환급이 줄어드나요?',
      a: '중간예납으로 낸 세금도 기납부세액에 들어가 함께 정산되므로, 환급액 자체가 줄기보다는 이미 낸 돈의 일부를 11월에 당겨 낸 셈이 됩니다. 다만 중간예납은 소득세만 있고 개인지방소득세는 없어서, 소득세는 환급인데 지방소득세는 낼 세금이 남는 경우가 생깁니다.',
    },
  ],
  body: () => `
<p class="lead">3.3%는 세금이 아니라 <strong>미리 낸 돈</strong>입니다. 2026년에 인적용역 대가를 받으며 3.3%를 떼였다면 2027년 5월 1일부터 5월 31일까지 종합소득세를 신고해 1년치를 다시 계산하고, 많이 냈으면 돌려받습니다. 2026년 12월 10일 기준 법령과 <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>와 같은 코드로 계산한 숫자로, 얼마를 돌려받는지와 어디서 갈리는지를 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#structure">3.3%는 소득세 3% + 지방소득세 0.3%</a></li>
    <li><a href="#order">5월에 다시 계산하는 순서</a></li>
    <li><a href="#range">수입이 얼마까지면 환급이 나오나</a></li>
    <li><a href="#cliff">4,000만원에서 환급이 꺾이는 이유</a></li>
    <li><a href="#job">업종코드 하나로 환급이 갈린다</a></li>
    <li><a href="#deduction">공제로 환급 늘리기</a></li>
    <li><a href="#who">신고 대상인가, 단순경비율을 쓸 수 있나</a></li>
    <li><a href="#schedule">2027년 5월 일정과 돈이 들어오는 날</a></li>
    <li><a href="#checklist">신고 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="structure">1. 3.3%는 소득세 3% + 지방소득세 0.3%</h2>
<p>3.3%는 하나의 세율이 아니라 두 세목의 합입니다. 소득세법 제129조 제1항 제3호가 원천징수대상 사업소득에 3%를 매기고, 지방세법 제103조의13 제1항이 그 소득세의 10%를 개인지방소득세로 함께 떼도록 합니다. 3%의 10분의 1이 0.3%라서 합이 3.3%가 됩니다.</p>
<p>대상은 부가가치세가 면세되는 인적용역입니다(소득세법 시행령 제184조 제1항 → 부가가치세법 제26조 제1항 제5호·제15호). 디자인·번역·개발·강의·집필처럼 사람이 직접 제공하는 용역이 여기 들어갑니다. 물건을 팔거나 부가세가 붙는 용역을 주면 3.3%가 아니라 세금계산서와 부가세 신고의 문제입니다. 3.3%를 떼는 거래의 증빙이 세금계산서가 아니라 계산서인 이유도 그래서입니다. 계산서에는 떼기 전 금액을 적고, 통장에는 3.3%를 뺀 금액이 들어옵니다.</p>
${freelanceWithholdingTable()}
<p>소액이라고 빠지지도 않습니다. 2024년 7월 1일 이후 지급분부터 인적용역 사업소득은 원천징수세액이 1,000원 미만이어도 원천징수해야 합니다. 다른 소득에 적용되는 소액부징수(1,000원 미만이면 징수하지 않음)와 다른 점입니다.</p>
<div class="callout">
  <strong>떼는 사람은 사업자·법인으로 한정됩니다</strong>
  <p>소득세법 제127조 제1항은 사업소득을 지급하는 자를 &ldquo;사업자 등 대통령령으로 정하는 자&rdquo;로 좁혀 두었고, 시행령 제184조 제3항이 사업자·법인·국가·지방자치단체·법인격이 있는 단체로 열거합니다. 사업자가 아닌 개인이 용역비를 주면 3.3%를 떼지 않습니다. 세금이 없어진 것이 아니라, 5월에 직접 낼 사람만 없을 뿐입니다.</p>
</div>
<p>원 단위 절사도 기억해 두세요. 소득세를 원 미만 버림으로 계산하고 그 10%를 다시 버림으로 계산하기 때문에 1~2원 차이가 생깁니다. 실수령 ${won(2_901_000)}을 받으려면 세전 ${won(grossFromNet(2_901_000))}부터 청구하면 되고, ${won(3_000_000)}을 청구하면 2원 더 받습니다. <a href="${UP}freelancer-tax/">계산기</a>가 &lsquo;원하는 실수령액 → 세전 청구액&rsquo;에서 목표를 만족하는 가장 작은 금액을 찾는 이유입니다.</p>

<h2 id="order">2. 5월에 다시 계산하는 순서</h2>
<p>확정신고는 3.3%를 떼기 전 수입에서 시작해 실제 세금을 다시 구하고, 이미 낸 3.3%와 비교하는 절차입니다. 수입 ${manwon(FREELANCE_CASE)} 프리랜서를 예로 끝까지 계산했습니다.</p>
${freelanceWalkthroughTable()}
<p>${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).prepaid)}을 미리 냈는데 실제로 낼 세금은 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).due)}이라 <strong>${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).refund)}</strong>을 돌려받습니다. 수입의 3.3%를 냈는데 실제 부담은 ${pct(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).effectiveRate, 2)}로 끝나는 셈입니다. 차이는 세 군데서 생깁니다. 필요경비 ${manwon(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).expense)}이 소득에서 빠지고, 기본공제 150만원이 또 빠지고, 남은 과세표준 ${manwon(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).taxBase)}에는 최저세율 6%가 적용됩니다. 3.3%는 수입 전체에 일률로 매기지만, 실제 세금은 경비와 공제를 뺀 소득에만 누진으로 매기기 때문입니다.</p>
<p>표준세액공제 7만원은 사업소득자가 보험료·의료비·교육비·기부금 같은 특별세액공제를 신청하지 않았을 때 받는 금액입니다(소득세법 제59조의4). 이 계산기는 이 7만원만 넣었습니다. 실제 신고에서는 여기에 부양가족, 국민연금, 노란우산, 연금계좌가 더해집니다.</p>

<h2 id="range">3. 수입이 얼마까지면 환급이 나오나</h2>
<p>같은 조건(단순경비율 940909, 본인 기본공제만, 다른 소득 없음)에서 연 수입만 바꿔 계산했습니다. 3.3%는 수입 전체에 붙고 실제 세금은 경비·공제 뒤 소득에만 붙기 때문에, 한 지점까지는 수입이 늘수록 환급도 늘어납니다.</p>
${freelanceRefundTable()}
<p>정점은 수입 ${manwon(40_000_000)}으로 ${won(simulateAnnualTax({ annualIncome: 40_000_000 }).refund)}입니다. 그 위로는 환급이 줄어 ${manwon(53_000_000)}에서 ${won(simulateAnnualTax({ annualIncome: 53_000_000 }).refund)}까지 내려가고, ${manwon(55_000_000)}이면 ${won(-simulateAnnualTax({ annualIncome: 55_000_000 }).refund)}을 <strong>더 내야</strong> 합니다. 손익분기는 ${manwon(53_000_000)} 언저리입니다.</p>
<p>이 표는 <strong>단순경비율을 쓸 수 있다는 가정</strong>입니다. 직전 연도 수입이 3,600만원을 넘으면 이 가정이 깨지고, 같은 수입이라도 소득금액이 커져 추납으로 바뀝니다(7번 항목). 해가 바뀌어 수입이 늘면 단순경비율 자격부터 확인해야 하는 이유입니다.</p>

<h2 id="cliff">4. 4,000만원에서 환급이 꺾이는 이유</h2>
<p>두 장치가 같은 지점에서 겹칩니다. 첫째, 인적용역 단순경비율은 수입 4,000만원까지 기본율(940909 64.1%)을 쓰고, 넘는 부분에는 더 낮은 초과율(49.7%)을 씁니다. 수입이 늘어도 경비로 인정되는 비율이 떨어지니 소득금액이 빨리 커집니다. 둘째, 과세표준 1,400만원을 넘으면 6%가 아니라 15%가 붙습니다.</p>
<p>계산기로 확인하면 경계가 보입니다. 수입 ${manwon(40_000_000)}의 과세표준은 ${won(simulateAnnualTax({ annualIncome: 40_000_000 }).taxBase)}으로 6% 구간 끝자락이고, ${manwon(43_000_000)}이면 ${won(simulateAnnualTax({ annualIncome: 43_000_000 }).taxBase)}으로 15% 구간에 들어섭니다. 그래서 환급은 ${won(simulateAnnualTax({ annualIncome: 40_000_000 }).refund)}에서 ${won(simulateAnnualTax({ annualIncome: 43_000_000 }).refund)}으로 꺾입니다. 수입이 ${manwon(53_000_000)}을 넘으면 3.3%로 낸 돈보다 실제 세금이 커집니다.</p>
<p>여기서 나오는 실무 결론은 하나입니다. 수입이 4,000만원을 넘어서면 <strong>경비를 증빙으로 남기는 편</strong>이 낫습니다. 단순경비율은 4,000만원 초과분에 49.7%만 인정하지만, 장부로 실제 경비를 쓰면 그 이상도 인정될 수 있습니다.</p>

<h2 id="job">5. 업종코드 하나로 환급이 갈린다</h2>
<p>같은 수입 ${manwon(FREELANCE_CASE)}이라도 업종코드에 따라 경비율이 달라 환급이 ${won(simulateAnnualTax({ annualIncome: 30_000_000, baseRatePct: 58.7, excessRatePct: 42.2 }).refund)}에서 ${won(simulateAnnualTax({ annualIncome: 30_000_000, baseRatePct: 77.6, excessRatePct: 68.6 }).refund)}까지 벌어집니다. 국세청 고시의 2025년 귀속 인적용역 경비율로 계산했습니다.</p>
${freelanceJobTable()}
<p>940909는 다른 업종코드가 없을 때 쓰는 기타 인적용역 코드입니다. 고시 표에서 번호만 보고 고르지 말고 이름과 함께 확인하세요. 같은 인적용역이라도 <strong>기장의무는 7,500만원, 경비율은 3,600만원</strong>으로 판단 기준이 갈리는 점도 헷갈리기 쉽습니다. 2026년 귀속 경비율 고시는 2027년 3월에 나오므로, 2027년 5월 신고 때는 그 고시로 다시 계산해야 합니다.</p>

<h2 id="deduction">6. 공제로 환급 늘리기 — 부양가족·노란우산·연금</h2>
<p>공제는 신청주의입니다. 요건을 갖췄어도 신고서에 적지 않으면 반영되지 않습니다. 국세청이 미리 채워 보내는 모두채움 안내문도 추가 공제는 직접 넣으라고 안내합니다.</p>
<h3>부양가족 기본공제</h3>
<p>본인 150만원, 배우자·자녀·부모 등 부양가족 1명당 150만원입니다(소득세법 제50조). 부양가족의 연 소득이 100만원을 넘으면 대상에서 빠집니다. 수입 ${manwon(FREELANCE_CASE)} 프리랜서가 부양가족 수를 늘리면 이렇게 달라집니다.</p>
${freelanceDependentsTable()}
<h3>노란우산공제</h3>
<p>사업소득이 있는 프리랜서도 사업자등록 없이 무등록 소상공인으로 가입할 수 있고, 낸 부금은 사업소득금액에서 빼 줍니다(조세특례제한법 제86조의3). 2026년 7월 1일부터 분기 300만원 한도가 사라지고 연 1,800만원(월 5만~150만원)까지 납입할 수 있게 바뀌었습니다. 소득공제 한도는 사업소득금액에 따라 달라집니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>사업소득금액</th><th>연 소득공제 한도</th></tr></thead>
  <tbody>
    <tr><td>4,000만원 이하</td><td class="val"><strong>600만원</strong></td></tr>
    <tr><td>4,000만원 초과 ~ 6,000만원 이하</td><td class="val">500만원</td></tr>
    <tr><td>6,000만원 초과 ~ 1억원 이하</td><td class="val">400만원</td></tr>
    <tr><td>1억원 초과</td><td class="val">200만원</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">납입액과 위 한도 중 적은 금액을 공제합니다. 부동산임대업 소득은 공제 대상이 아니고, 소득공제 종합한도(2,500만원)에 함께 묶입니다.</p>
<p>수입 ${manwon(FREELANCE_CASE)}(사업소득금액 ${manwon(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).businessIncome)})이면 600만원 한도까지 공제됩니다. 600만원을 넣으면 과세표준이 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).taxBase)}에서 ${won(freelanceWithExtraDeduction().taxBase)}으로 줄고, 환급은 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).refund)}에서 <strong>${won(freelanceWithExtraDeduction().refund)}</strong>으로 ${won(freelanceWithExtraDeduction().saved)} 늘어납니다. 다만 중도 해지하면 그동안 공제받은 금액이 기타소득으로 과세되므로, 끝까지 낼 수 있는 금액으로 정해야 합니다.</p>
<h3>연금계좌 세액공제 — 소득이 낮으면 효과가 작습니다</h3>
<p>프리랜서는 총급여가 아니라 <strong>종합소득금액 4,500만원</strong>이 공제율 기준입니다. 그 이하면 15%(지방세 포함 16.5%), 넘으면 12%(13.2%)이고, 연금저축 600만원·IRP 합산 900만원까지 공제됩니다(소득세법 제59조의3).</p>
${freelancePensionTable()}
<p>주의할 점은 세액공제가 <strong>산출세액을 넘을 수 없다</strong>는 것입니다. 수입 ${manwon(FREELANCE_CASE)}의 산출세액은 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).computedTax)}뿐이라, 900만원을 넣어 공제 한도 ${won(computePensionTax({ annualIncome: simulateAnnualTax({ annualIncome: FREELANCE_CASE }).businessIncome, incomeType: 'mixed', pensionSaving: 6_000_000, irp: 3_000_000 }).totalCredit)}을 채워도 실제로 줄어드는 소득세는 산출세액까지입니다. 환급은 이미 낸 ${won(simulateAnnualTax({ annualIncome: FREELANCE_CASE }).prepaid)}을 넘지 않습니다. 반대로 수입 ${manwon(60_000_000)}이면 산출세액이 ${won(simulateAnnualTax({ annualIncome: 60_000_000 }).computedTax)}이라 공제 한도를 온전히 쓸 수 있어, 추납이 환급으로 바뀝니다. 소득이 낮은 해에는 소득을 줄이는 공제(부양가족·노란우산)가, 높은 해에는 세액공제(연금계좌)가 유리합니다.</p>
<h3>그 밖에 챙길 것</h3>
<ul class="notes">
  <li><strong>국민연금 연금보험료공제</strong> — 사업소득자 본인이 낸 국민연금 보험료 전액이 소득공제됩니다(소득세법 제51조의3).</li>
  <li><strong>자녀세액공제</strong> — 종합소득이 있으면 받습니다. 1명 25만원, 2명 55만원, 3명 이상은 55만원 + 2명 초과 1명당 40만원(3명 95만원)입니다. 2026년 과세기간은 만 9세 이상이 대상입니다.</li>
  <li><strong>기장세액공제</strong> — 간편장부대상자가 복식부기로 장부를 갖춰 신고하면 산출세액 × 사업소득 비율의 20%, 한도 100만원을 공제받습니다(소득세법 제56조의2). 개인지방소득세도 따로 10만원 한도로 있습니다.</li>
  <li><strong>월세 세액공제는 해당 없음</strong> — 월세액 세액공제는 근로소득이 있는 거주자를 대상으로 하므로, 사업소득만 있는 프리랜서는 받지 못합니다.</li>
</ul>
<p>근로소득과 사업소득이 한 해에 섞여 있다면 공제가 겹치거나 갈립니다. 근로 쪽에서 챙길 항목과 12월 31일 기한은 <a href="../year-end-tax-refund-checklist-2026/">연말정산 환급금 늘리는 5가지</a>에, 지역가입자로 내는 4대보험료는 <a href="../four-insurance-rates-2026-2027/">2026~2027 4대보험 요율 가이드</a>에 정리했습니다. 월급생활자와 실수령액을 비교하려면 <a href="../salary-take-home-pay-2026/">연봉 실수령액 총정리</a>를 보세요.</p>

<h2 id="who">7. 신고 대상인가, 단순경비율을 쓸 수 있나</h2>
<p>2026년 귀속 종합소득세는 2027년 5월 1일부터 5월 31일(월)까지 신고·납부합니다(소득세법 제70조). 3.3%를 뗀 사업소득이 있으면 원칙적으로 신고 대상입니다.</p>
<p>예외는 세 줄입니다. 독립된 자격으로 보험가입자를 모집하는 사람, 방문판매원, 사업장 없이 음료품을 계약배달하는 사람이 <strong>간편장부대상자이고 그 소득만 있을 때</strong>는 신고하지 않아도 됩니다(소득세법 제73조 제1항 제4호, 시행령 제137조). 개발자·디자이너·강사·작가는 이 목록에 없어 해당되지 않습니다. &ldquo;연 2,400만원 이하면 신고 안 해도 된다&rdquo;는 말도 신고 면제 규정이 아닙니다. 2,400만원은 다른 업종의 경비율 기준선입니다.</p>
<h3>단순경비율 요건 — 직전 연도를 봅니다</h3>
<p>장부가 없을 때 경비를 추정하는 단순경비율은 두 조건을 함께 봅니다. ① 이번 과세기간에 새로 사업을 시작했거나 직전 과세기간 수입금액이 3,600만원(인적용역) 미만이고 ② 이번 수입금액이 7,500만원 미만이어야 합니다(소득세법 시행령 제143조 제4항, 제208조 제5항). 작년에 3,800만원을 번 사람이 올해 2,000만원만 벌어도 단순경비율 대상이 아닙니다. 반대로 계속 사업자라도 직전 수입이 0원이면 요건을 채웁니다.</p>
<p>전문직(의사·변호사·세무사 등)은 수입과 관계없이 복식부기의무자이고, 현금영수증가맹점에 가입해야 하는 사업자가 가입하지 않은 과세기간도 단순경비율에서 빠집니다.</p>
<h3>기준경비율로 넘어가면</h3>
<p>단순경비율을 못 쓰면 기준경비율(940909 17.4%)로 계산합니다. 매입비용·임차료·인건비를 증빙으로 빼고 남은 금액에 17.4%를 곱하는 방식이라, 증빙이 없으면 소득금액이 크게 뜁니다. 수입 6,000만원에 증빙 경비가 없으면 소득금액이 ${manwon(60_000_000 * (1 - 0.174))}까지 올라가 단순경비율일 때(${manwon(simulateAnnualTax({ annualIncome: 60_000_000 }).businessIncome)})의 두 배가 됩니다. 다만 기준경비율로 구한 소득금액이 단순경비율 소득금액의 2.8배(간편장부대상자, 복식부기의무자는 3.4배)를 넘으면 그 배율로 깎아 주는 상한이 2027년 12월 31일이 속하는 과세기간까지 적용됩니다(시행령 제143조 제3항 제1호 단서).</p>
<h3>장부 없이 신고하면 가산세</h3>
<p>직전 연도 수입금액이 4,800만원 이상인 간편장부대상자가 장부 없이 추계신고하면 무기장가산세가 붙습니다. 산출세액 × 무기장 소득금액 비율 × 20%입니다. 신규 개업자와 직전 수입 4,800만원 미만은 이 가산세에서 빠지고, 복식부기의무자가 장부 없이 신고하면 신고하지 않은 것으로 봅니다(소득세법 제70조 제4항).</p>
<h3>3.3%가 안 떼인 돈, 3.3%가 아닌 소득</h3>
<p>사업자가 아닌 개인에게 받은 용역비는 3.3%가 없습니다. 미리 낸 돈이 없으니 5월에 낼 세금 전부를 한 번에 냅니다. 환급이 없는 대신 부담이 5월에 몰립니다.</p>
<p>일시적으로 한 강연료·원고료는 기타소득입니다. 받은 금액의 60%를 필요경비로 인정하고 남은 40%에 20%(지방세 포함 22%)를 매겨 결과적으로 8.8%를 뗍니다. 계속·반복하면 사업소득 3.3%입니다(소득세법 제19조·제21조). 기타소득금액이 연 300만원 이하면 분리과세를 선택해 종합소득에 합산하지 않고 끝낼 수 있습니다.</p>

<h2 id="schedule">8. 2027년 5월 일정과 돈이 들어오는 날</h2>
<p>2026년 귀속 신고 기간은 2027년 5월 1일부터 5월 31일(월)까지입니다. 5월 31일이 월요일이라 다음 날로 밀리지 않습니다. 성실신고확인서를 내는 사업자는 6월 30일(수)까지입니다. 개인지방소득세도 같은 기한까지 시·군·구에 따로 신고합니다.</p>
<p>환급금은 정기신고분이 보통 6월 말에서 7월 초에 일괄 입금됩니다. 소득세 환급금이 지급되는 달의 다음 달에 그 10%인 개인지방소득세가 따로 들어옵니다(2026년 3월 회차 국세청 안내). 국세환급가산금은 연 3.1%(1,000분의 31)가 붙습니다.</p>
<p>기한을 넘겼다면 기한후 신고입니다. 세무서가 세액을 결정해 통지하기 전까지 할 수 있고, 신고일부터 3개월 안에 결정한 뒤 결정일부터 30일 안에 지급합니다(국세기본법 제45조의3, 제51조). 이미 신고했는데 공제를 빠뜨렸다면 경정청구입니다. 법정신고기한이 지난 후 5년 안에 청구할 수 있고, 청구를 받은 날부터 2개월 안에 결정합니다. 국세청은 2026년 9월부터 기한후 환급 서비스로 2021~2025년 귀속분을 한 번에 조회·신청하게 했습니다.</p>
<h3>11월 중간예납</h3>
<p>직전 연도 종합소득세가 100만원 이상이면 11월 30일까지 그 절반을 중간예납으로 냅니다(소득세법 제65조). 세무서가 고지합니다. 신규 사업자, 상반기 휴·폐업자, 자영예술가·직업선수·보험모집인처럼 정해진 소득만 있는 사람, 중간예납세액이 50만원 미만인 사람은 빠집니다. 낸 중간예납은 5월 신고에서 기납부세액으로 차감됩니다. 중간예납은 소득세만 있고 개인지방소득세는 없어서, 소득세는 환급인데 지방소득세는 낼 세금이 남는 경우가 생깁니다.</p>
<h3>국세청이 미리 계산해 주는 경우</h3>
<p>수입이 단순한 프리랜서에게는 국세청이 수입금액과 환급세액을 채운 모두채움 안내문을 보냅니다. 홈택스·손택스에서 확인하거나 ARS(1544-9944)로 &ldquo;이대로 신고하기&rdquo;를 고를 수 있습니다. 다만 안내문은 부양가족·노란우산·연금 같은 추가 공제를 직접 넣으라고 안내하므로, 해당되면 고쳐서 신고해야 환급이 커집니다.</p>

<h2 id="checklist">9. 신고 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>수입금액이 지급받은 돈과 맞는가</strong>
    <p>3.3%를 떼기 전 금액이 수입금액입니다. 여러 곳에서 받았다면 모두 합칩니다. 지급한 회사가 이듬해 3월 10일까지 제출하는 지급명세서를 홈택스에서 조회해 대조하세요.</p>
  </li>
  <li>
    <strong>업종코드와 경비율을 확인했는가</strong>
    <p>코드에 따라 환급이 수십만원 갈립니다. 940909는 다른 코드가 없을 때 쓰는 기타 인적용역입니다. 2026년 귀속 고시는 2027년 3월에 나옵니다.</p>
  </li>
  <li>
    <strong>단순경비율 자격이 되는가</strong>
    <p>직전 연도 수입 3,600만원 미만, 이번 수입 7,500만원 미만입니다. 직전 연도 기준이라는 점이 가장 많이 걸리는 부분입니다.</p>
  </li>
  <li>
    <strong>공제를 빠뜨리지 않았는가</strong>
    <p>부양가족, 국민연금, 노란우산, 연금계좌, 자녀세액공제를 확인하세요. 신청하지 않으면 반영되지 않습니다.</p>
  </li>
  <li>
    <strong>중간예납·원천징수를 모두 넣었는가</strong>
    <p>기납부세액이 빠지면 환급이 줄어듭니다. 11월에 중간예납을 냈다면 홈택스 납부내역에서 확인하세요.</p>
  </li>
  <li>
    <strong>지방소득세도 신고했는가</strong>
    <p>종합소득세와 별개로 신고해야 하고, 환급도 따로 들어옵니다. 소득세만 신고하고 지방소득세를 빠뜨리는 경우가 흔합니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 계약금액으로 실수령액과 5월 환급 계산하기</strong>
    <p>세전 계약금액을 넣으면 3.3%를 뗀 실수령액을, 연 수입을 넣으면 5월에 돌려받을 금액을 계산 과정과 함께 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}freelancer-tax/">프리랜서 원천징수 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}freelancer-tax/">프리랜서 원천징수 실수령·환급 계산기</a>
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}year-end/">연말정산 환급 계산기</a>
  <a href="${UP}part-time-pay/">알바 주휴수당 계산기</a>
</div>
`,
};

/* ─────────────────────────────────────────────────────────────────────────
 * 퇴직금·퇴직소득세 가이드 (2026-12-11)
 *
 * 표의 모든 금액은 계산기와 같은 함수(computeSeverance·computeRetirementTax)를
 * 직접 호출해 만든다. 손으로 적은 숫자가 하나라도 섞이면 요율이 바뀔 때
 * 글과 계산기가 어긋난다.
 * ───────────────────────────────────────────────────────────────────────── */

/** 기준 사례 — 퇴직 전 3개월 임금 월 300만원, 그 3개월 92일. */
const SEV_MONTHLY = 3_000_000;
const SEV_DAYS = 92;

function sev(daysWorked, extra = {}) {
  return computeSeverance({
    wageLast3Months: SEV_MONTHLY * 3,
    daysInPeriod: SEV_DAYS,
    daysWorked,
    ...extra,
  });
}

function rtax(severancePay, years) {
  return computeRetirementTax({ severancePay, years });
}

/** 통상임금 일급 = 월 통상임금 ÷ 209시간 × 8시간 (근로기준법 시행령 제6조). */
const MONTHLY_HOURS = 209;
const ordinaryDaily = (monthly) => (monthly / MONTHLY_HOURS) * 8;

function severanceTermTable() {
  const rows = [1, 3, 5, 10, 15, 20].map((y) => {
    const r = sev(y * 365);
    return `<tr><td class="val">${y}년</td><td class="val">${num(y * 365)}</td><td class="val">${num(
      r.averageDailyWage,
    )}</td><td class="val"><strong>${num(r.severancePay)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>근속연수</th><th>재직일수</th><th>1일 평균임금</th><th>퇴직금(세전)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 퇴직 전 3개월 임금 900만원(월 300만원)·그 3개월 92일 기준입니다. 상여금·연차수당이 없을 때의 값입니다.</p>`;
}

function averageWageTable() {
  const base = sev(3650);
  const withBonus = sev(3650, { annualBonus: 4_000_000, annualLeaveAllowance: 1_200_000 });
  // 통상임금 일급을 3개월분으로 환산해 같은 함수에 넣는다 — 계산기와 같은 경로로 값이 나온다.
  const ordinary = computeSeverance({
    wageLast3Months: ordinaryDaily(SEV_MONTHLY) * SEV_DAYS,
    daysInPeriod: SEV_DAYS,
    daysWorked: 3650,
  });
  const rows = [
    ['3개월 임금만 (기본급 300만원)', base, '상여·연차 없음'],
    ['+ 상여 400만·연차 1,200만의 3/12', withBonus, '1,300,000원을 3개월 임금에 더함'],
    ['평균임금이 통상임금보다 작을 때', ordinary, `통상임금 일급 ${num(ordinaryDaily(SEV_MONTHLY))}원 적용`],
  ].map(
    ([label, r, note]) =>
      `<tr><td>${label}</td><td class="val">${num(r.averageDailyWage)}</td><td class="val"><strong>${num(
        r.severancePay,
      )}</strong></td><td class="note">${note}</td></tr>`,
  );
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>평균임금 산정 기준</th><th>1일 평균임금</th><th>퇴직금(10년)</th><th>비고</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 모두 재직 3,650일(10년) 기준입니다. 세 번째 줄만 <a href="${UP}severance/">퇴직금 계산기</a>의 입력값을 통상임금 일급으로 바꿔 계산한 값입니다.</p>`;
}

function retirementStepsTable() {
  const pay = 50_000_000;
  const years = 10;
  const r = rtax(pay, years);
  const rows = [
    ['퇴직급여 (세전)', pay, '비과세소득 없음'],
    ['− 근속연수공제', -r.serviceYearDeduction, `${manwon(5_000_000)} + ${manwon(2_000_000)} × (${years} − 5)`],
    ['환산급여', r.convertedSalary, `${num(r.afterDeduction)} ÷ ${years}년 × 12`],
    ['− 환산급여공제', -r.convertedDeduction, `${manwon(8_000_000)} + (${manwon(r.convertedSalary)} − ${manwon(8_000_000)}) × 60%`],
    ['= 과세표준', r.taxBase, '환산급여 − 환산급여공제'],
    ['환산산출세액', r.convertedTax, '과세표준 × 6% (1,400만원 이하)'],
    ['퇴직소득세', r.incomeTax, `${num(r.convertedTax)} ÷ 12 × ${years}년`],
    ['지방소득세', r.localTax, '퇴직소득세 × 10%'],
    ['실수령 퇴직금', r.netReceived, `${num(pay)} − ${num(r.totalTax)}`],
  ]
    .map(
      ([label, value, note]) =>
        `<tr${label.startsWith('= ') || label === '실수령 퇴직금' ? ' class="hl"' : ''}><td>${label.replace(
          '= ',
          '',
        )}</td><td class="val">${value < 0 ? '−' : ''}${num(Math.abs(value))}</td><td class="note">${note}</td></tr>`,
    )
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 퇴직금 5,000만원·근속 10년. <a href="${UP}retirement-tax/">퇴직소득세 계산기</a>에 같은 값을 넣으면 같은 표가 나옵니다.</p>`;
}

function retirementMatrix() {
  const pays = [30_000_000, 50_000_000, 100_000_000];
  const yearsList = [5, 10, 20];
  const rows = [];
  for (const pay of pays) {
    for (const years of yearsList) {
      const r = rtax(pay, years);
      rows.push(
        `<tr><td class="val">${eokwon(pay)}</td><td class="val">${years}년</td><td class="val">${num(
          r.serviceYearDeduction,
        )}</td><td class="val">${num(r.taxBase)}</td><td class="val"><strong>${num(
          r.totalTax,
        )}</strong></td><td class="val">${num(r.netReceived)}</td><td class="val">${pct(
          r.effectiveRate,
          2,
        )}</td></tr>`,
      );
    }
  }
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>퇴직금</th><th>근속</th><th>근속연수공제</th><th>과세표준</th><th>퇴직소득세+지방세</th><th>실수령액</th><th>실효세율</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 비과세소득이 없는 세전 퇴직금 기준이고, 지방소득세(퇴직소득세의 10%)를 포함한 금액입니다.</p>`;
}

function retirementYearsTable() {
  const pay = 50_000_000;
  const rows = [1, 3, 5, 7, 10, 15, 20].map((years) => {
    const r = rtax(pay, years);
    return `<tr><td class="val">${years}년</td><td class="val">${num(r.serviceYearDeduction)}</td><td class="val">${num(
      r.convertedSalary,
    )}</td><td class="val">${num(r.taxBase)}</td><td class="val"><strong>${num(r.totalTax)}</strong></td><td class="val">${pct(
      r.effectiveRate,
      2,
    )}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>근속연수</th><th>근속연수공제</th><th>환산급여</th><th>과세표준</th><th>세금 합계</th><th>실효세율</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 퇴직금 5,000만원 고정, 근속연수만 바꾼 값입니다. 근속이 짧을수록 환산급여가 커져 높은 세율 구간에 걸립니다.</p>`;
}

function irpCompareTable() {
  const cases = [
    [30_000_000, 5],
    [50_000_000, 10],
    [100_000_000, 20],
    [100_000_000, 10],
  ];
  const rows = cases.map(([pay, years]) => {
    const r = rtax(pay, years);
    return `<tr><td class="val">${eokwon(pay)} · ${years}년</td><td class="val">${num(
      r.totalTax,
    )}</td><td class="val">${num(r.totalTax * 0.7)}</td><td class="val">${num(
      r.totalTax * 0.6,
    )}</td><td class="val">${num(r.totalTax * 0.5)}</td><td class="val"><strong>${num(
      r.totalTax * 0.5,
    )}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>퇴직금 · 근속</th><th>일시금 (100%)</th><th>연금 10년 이하 (70%)</th><th>연금 11~20년차 (60%)</th><th>연금 21년차~ (50%)</th><th>가장 많이 아끼는 금액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 지방소득세 포함. 연금수령한도 안에서 인출한 금액에만 이 비율이 적용되고, 한도를 넘긴 금액은 100%입니다.</p>`;
}

function timingTable() {
  const cases = [
    [30_000_000, 5, 6],
    [50_000_000, 10, 11],
    [100_000_000, 20, 21],
  ];
  const rows = cases.map(([pay, before, after]) => {
    const a = rtax(pay, before);
    const b = rtax(pay, after);
    return `<tr><td class="val">${eokwon(pay)}</td><td class="val">${before}년 (12월 31일)</td><td class="val">${num(
      a.totalTax,
    )}</td><td class="val">${after}년 (1월 1일)</td><td class="val">${num(b.totalTax)}</td><td class="val"><strong>${num(
      a.totalTax - b.totalTax,
    )}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>퇴직금</th><th>12월 31일 퇴직</th><th>세금</th><th>1월 1일 퇴직</th><th>세금</th><th>차이</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 퇴직금 금액은 두 경우가 같다고 두고, 근속연수가 1년 절상되는 효과만 계산했습니다. 실제로는 하루치 퇴직금이 더해집니다.</p>`;
}

const retirementGuide = {
  slug: 'severance-retirement-tax-irp-2026',
  category: '급여·연말정산',
  h1: '퇴직금 계산과 퇴직소득세 — IRP 30~50% 절세',
  title:
    '퇴직금 계산법과 퇴직소득세 2026~2027 — 근속 5·10·20년 실수령액, IRP로 받으면 30~50% 절세',
  description:
    '퇴직금 산식(평균임금×30일×재직일수÷365)과 평균임금·통상임금 비교, 상여금·연차수당 3/12 반영, 근속 5·10·20년과 퇴직금 3천만·5천만·1억원별 퇴직소득세·실수령액 표, IRP 과세이연과 연금수령 30~50% 감면(2026년 3단계), 12월 말 퇴직과 1월 1일 퇴직의 차이까지 계산기와 같은 코드로 계산해 정리했습니다.',
  summary:
    '퇴직금 산식과 평균임금 함정, 근속 5·10·20년 실수령액 표, IRP로 받으면 30~50% 줄어드는 퇴직소득세와 12월 말·1월 1일 퇴직 차이를 계산기와 같은 숫자로 정리했습니다.',
  keywords: [
    '퇴직금 계산법',
    '퇴직소득세 계산',
    '퇴직금 실수령액',
    'IRP 퇴직금 수령',
    '퇴직소득세 30% 감면',
    '근속연수공제',
    '2026 퇴직소득세',
  ],
  relatedGuides: [
    'salary-take-home-pay-2026',
    'unemployment-benefit-conditions-2026',
    'year-end-tax-refund-checklist-2026',
    'four-insurance-rates-2026-2027',
  ],
  related: ['severance', 'retirement-tax', 'pension-tax', 'year-end'],
  faq: [
    {
      q: '퇴직금은 1년을 못 채우면 한 푼도 못 받나요?',
      a: '법정 퇴직금은 4주 평균 주 소정근로시간 15시간 이상이면서 계속근로기간 1년 이상일 때 발생합니다(근로자퇴직급여 보장법 제4조). 1년을 하루 못 채우면 지급 의무가 없고 계산기도 0원으로 보여줍니다. 다만 취업규칙이나 근로계약이 더 넉넉한 기준을 정했다면 그 기준이 적용됩니다. 1년을 채우면 그때부터 전 기간이 반영되므로, 1년 하루 차이로 받는 금액이 크게 달라집니다.',
    },
    {
      q: '상여금이 있는데 퇴직금에 얼마나 들어가나요?',
      a: `퇴직 전 1년 동안 지급된 상여금의 3/12만 3개월 임금에 더합니다. 연 400만원이면 ${won(
        1_000_000,
      )}이 더해져 1일 평균임금이 ${won(
        sev(3650, { annualBonus: 4_000_000 }).averageDailyWage - sev(3650).averageDailyWage,
      )} 오르고, 10년 근속이면 퇴직금이 ${won(
        sev(3650, { annualBonus: 4_000_000 }).severancePay - sev(3650).severancePay,
      )} 늘어납니다. 지급 의무가 있는 상여여야 하고, 퇴직 전 1년 밖의 상여는 빠집니다.`,
    },
    {
      q: '퇴직소득세가 0원이 될 수도 있나요?',
      a: `됩니다. 근속 20년에 퇴직금 ${manwon(50_000_000)}이면 근속연수공제가 ${manwon(
        rtax(50_000_000, 20).serviceYearDeduction,
      )}으로 퇴직금의 80%를 덮고, 남은 ${manwon(
        rtax(50_000_000, 20).afterDeduction,
      )}을 1년치로 환산한 ${manwon(
        rtax(50_000_000, 20).convertedSalary,
      )}이 환산급여공제(800만원 이하 전액)에 걸려 과세표준이 0이 됩니다. 근속이 길고 퇴직금이 작을수록 0원에 가깝습니다. 같은 근속 20년이라도 퇴직금 ${eokwon(100_000_000)}이면 ${won(rtax(100_000_000, 20).totalTax)}입니다.`,
    },
    {
      q: 'IRP로 받으면 실제로 얼마나 아끼나요?',
      a: `퇴직금 ${manwon(50_000_000)}·근속 10년이면 일시금으로 받을 때 세금이 ${won(
        rtax(50_000_000, 10).totalTax,
      )}인데, IRP에서 연금으로 10년 이하로 나눠 받으면 70%인 ${won(
        rtax(50_000_000, 10).totalTax * 0.7,
      )}만 냅니다. 11~20년차에 받는 금액은 60%, 21년차부터는 50%(2026년 1월 1일 이후 수령분)입니다. 다만 이 감면은 연금수령한도 안에서 인출한 금액에만 붙고, 한도를 넘기거나 중도해지하면 100%를 냅니다.`,
    },
    {
      q: 'IRP에 넣은 퇴직금을 중간에 뺄 수 있나요?',
      a: '원칙적으로 안 됩니다. 무주택자가 본인 명의로 집을 살 때, 무주택자가 전세보증금을 부담할 때(사업장당 1회), 6개월 이상 요양이 필요한 의료비가 있을 때, 회생·파산, 천재지변 같은 법정 사유만 중도인출이 됩니다(근로자퇴직급여 보장법 시행령 제2조). 그 밖의 사유로 계좌를 깨면 이연됐던 퇴직소득세를 100% 내고, 세액공제를 받았던 개인 납입금과 운용수익에는 기타소득세 16.5%가 붙습니다.',
    },
    {
      q: '12월 31일과 1월 1일 중 어느 쪽이 유리한가요?',
      a: `근속연수 1년 미만을 1년으로 올리는 규칙 때문에, 하루 차이로 근속연수가 1년 늘어나는 구간이면 1월 1일 퇴직이 세금이 적습니다. 퇴직금 ${manwon(
        50_000_000,
      )}에서 근속 10년이 11년이 되면 ${won(
        rtax(50_000_000, 10).totalTax - rtax(50_000_000, 11).totalTax,
      )}, ${eokwon(100_000_000)}에서 20년이 21년이 되면 ${won(
        rtax(100_000_000, 20).totalTax - rtax(100_000_000, 21).totalTax,
      )} 줄어듭니다. 다만 퇴직금은 하루치 늘어나고(1일 평균임금 ${num(
        sev(3650).averageDailyWage,
      )}원이면 ${won((sev(3650).averageDailyWage * 30) / 365)}), 상여금 지급일·연말정산·건강보험 정산·다음 직장 입사일도 함께 봐야 합니다.`,
    },
  ],
  body: () => `
<p class="lead">퇴직금은 계산이 두 번입니다. <strong>얼마를 받는지</strong>와 <strong>그중 얼마를 떼는지</strong>입니다. 첫 번째는 법이 산식을 정해 두었고, 두 번째는 근속연수가 결과를 크게 바꿉니다. 같은 ${manwon(
    50_000_000,
  )}이라도 근속 20년이면 세금이 ${won(
    rtax(50_000_000, 20).totalTax,
  )}, 근속 5년이면 ${won(rtax(50_000_000, 5).totalTax)}입니다. 그리고 2026년 1월 1일부터는 IRP에서 연금으로 받는 기간이 20년을 넘는 금액의 원천징수율이 50%로 낮아졌습니다. 2026년 12월 11일 기준 법령(소득세법은 2025년 12월 23일 개정분까지 반영)과 <a href="${UP}severance/">퇴직금 계산기</a>·<a href="${UP}retirement-tax/">퇴직소득세 계산기</a>와 같은 코드로 계산한 숫자로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#requirement">퇴직금 요건과 산식 — 1년, 주 15시간</a></li>
    <li><a href="#average">평균임금과 통상임금 — 상여금은 3/12만</a></li>
    <li><a href="#tax-steps">퇴직소득세 네 단계 — 연분연승</a></li>
    <li><a href="#table">퇴직금·근속연수별 실수령액</a></li>
    <li><a href="#irp">IRP로 받으면 30~50% — 과세이연과 연금 감면</a></li>
    <li><a href="#timing">12월 말 퇴직 vs 1월 1일 퇴직</a></li>
    <li><a href="#checklist">퇴직 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="requirement">1. 퇴직금 요건과 산식 — 1년, 주 15시간</h2>
<p>법정 퇴직금은 두 조건을 모두 채운 근로자에게 발생합니다. 4주간을 평균해 1주 소정근로시간이 15시간 이상이고, 계속근로기간이 1년 이상이어야 합니다(근로자퇴직급여 보장법 제4조 제1항). 정규직만의 제도가 아닙니다. 계약직·아르바이트·수습기간도 이 두 조건을 채우면 똑같이 받습니다. 반대로 1년을 하루 못 채우면 법정 퇴직금은 없습니다.</p>
<p>금액은 <strong>1일 평균임금 × 30일 × (재직일수 ÷ 365)</strong>입니다. 근로자퇴직급여 보장법 제8조 제1항이 &ldquo;계속근로기간 1년에 대하여 30일분 이상의 평균임금&rdquo;을 정하고, 고용노동부도 같은 식으로 안내합니다. 30일분이 1년치이고, 365로 나누는 것은 1년이 안 되는 재직일수를 일할로 반영하기 위해서입니다.</p>
${severanceTermTable()}
<p>재직일수는 입사일부터 퇴직일까지입니다. 퇴직일은 마지막으로 근무한 날의 다음 날이므로, 마지막 근무일이 12월 30일이면 퇴직일은 12월 31일이 되어 하루가 더 붙습니다. 이 하루가 근속연수를 1년 올리는 경우도 있습니다(6번 항목).</p>
<h3>언제, 어떤 계좌로 받나</h3>
<p>지급기한은 퇴직일부터 14일입니다(같은 법 제9조 제1항). 특별한 사정이 있으면 당사자 합의로 미룰 수 있지만, 합의해도 14일이 지난 다음 날부터 연 20%의 지연이자는 남습니다(근로기준법 제37조, 같은 법 시행령 제17조). 1,000만원이 30일 늦으면 약 ${won((10_000_000 * 0.2 * 30) / 365)}이 붙는 계산입니다.</p>
<p>2022년 4월 14일부터는 퇴직금을 <strong>본인이 지정한 IRP 계정으로 이전하는 방법</strong>으로 지급해야 합니다(같은 법 제9조 제2항). 예외는 55세 이후 퇴직, 퇴직급여 300만원 이하, 사망, 취업 체류자격 외국인 근로자의 출국 등입니다(시행령 제3조의2 제1항). IRP로 받을지 말지를 고르는 문제가 아니라, 300만원을 넘으면 IRP로 들어가는 것이 원칙입니다. 선택은 그다음에 생깁니다(5번 항목).</p>

<h2 id="average">2. 평균임금과 통상임금 — 상여금은 3/12만</h2>
<p>평균임금은 퇴직 전 3개월에 지급된 임금 총액을 그 기간의 역일수(총 날짜 수)로 나눈 값입니다(근로기준법 제2조 제1항 제6호). 92일이면 92로, 2월이 끼어 89일이면 89로 나눕니다. 그래서 같은 3개월 임금이라도 <strong>2월이 낀 기간에 퇴직하면 평균임금이 커집니다</strong>. 3개월 900만원이면 92일 기준 1일 ${won(
    sev(3650).averageDailyWage,
  )}이지만, 89일 기준이면 ${won(
    computeSeverance({ wageLast3Months: 9_000_000, daysInPeriod: 89, daysWorked: 3650 }).averageDailyWage,
  )}이 되어 10년 근속 퇴직금이 ${won(
    computeSeverance({ wageLast3Months: 9_000_000, daysInPeriod: 89, daysWorked: 3650 }).severancePay,
  )}이 됩니다.</p>
<p>산정기간에서 빼는 기간도 정해져 있습니다. 수습을 시작한 날부터 3개월, 사용자 귀책 사유의 휴업, 출산전후휴가, 업무상 재해 요양, 육아휴직, 쟁의행위, 병역 의무 기간 등은 그 기간과 그 기간에 지급된 임금을 모두 빼고 계산합니다(같은 법 시행령 제2조 제1항).</p>
<h3>상여금·연차수당은 3개월분(3/12)만</h3>
<p>연 단위로 지급되는 상여금과 연차수당은 지급된 달의 임금으로 넣지 않고, 퇴직 전 1년 동안 받은 금액의 3/12을 3개월 임금에 더합니다. 고용노동부 행정해석이 이 방식을 유지하고 있습니다. 여기에 함정이 하나 있습니다. <strong>퇴직 때문에 비로소 발생한 그해 연차수당은 평균임금에 넣지 않습니다.</strong> 퇴직 전에 이미 발생해 미사용으로 남아 있던 연차수당의 3/12만 반영합니다. 계산기의 &lsquo;연간 연차수당&rsquo; 칸에는 이 금액을 넣어야 합니다.</p>
${averageWageTable()}
<p>상여 400만원과 연차수당 120만원이 있으면 3/12인 ${won(
    1_300_000,
  )}이 3개월 임금에 더해져 1일 평균임금이 ${won(sev(3650).averageDailyWage)}에서 ${won(
    sev(3650, { annualBonus: 4_000_000, annualLeaveAllowance: 1_200_000 }).averageDailyWage,
  )}으로 오릅니다. 10년 근속이면 퇴직금 차이가 ${won(
    sev(3650, { annualBonus: 4_000_000, annualLeaveAllowance: 1_200_000 }).severancePay - sev(3650).severancePay,
  )}입니다. 상여를 받은 달에 퇴직하지 않아도 1년 안에 받은 것이면 반영된다는 점이 중요합니다.</p>
<h3>평균임금이 통상임금보다 적으면 통상임금</h3>
<p>계산한 평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 씁니다(근로기준법 제2조 제2항). 통상임금은 정기적·일률적으로 소정근로의 대가로 지급하기로 정한 임금이고(시행령 제6조 제1항), 월급이면 209시간으로 나눠 시급을 구한 뒤 8시간을 곱해 일급으로 바꿉니다(같은 조 제2항·제3항).</p>
<p>월 300만원을 기본급만 받는 사람이 상여 없이 퇴직하는 달이 대표적인 경우입니다. 평균임금은 1일 ${won(
    sev(3650).averageDailyWage,
  )}인데 통상임금 일급은 ${won(
    ordinaryDaily(SEV_MONTHLY),
  )}이라, 통상임금을 적용하면 퇴직금이 ${won(sev(3650).severancePay)}에서 ${won(
    computeSeverance({
      wageLast3Months: ordinaryDaily(SEV_MONTHLY) * SEV_DAYS,
      daysInPeriod: SEV_DAYS,
      daysWorked: 3650,
    }).severancePay,
  )}으로 ${won(
    computeSeverance({
      wageLast3Months: ordinaryDaily(SEV_MONTHLY) * SEV_DAYS,
      daysInPeriod: SEV_DAYS,
      daysWorked: 3650,
    }).severancePay - sev(3650).severancePay,
  )}(17.4%) 늘어납니다. 회사가 평균임금으로만 계산했다면 이 차이를 확인해 볼 만합니다.</p>

<h2 id="tax-steps">3. 퇴직소득세 네 단계 — 연분연승</h2>
<p>퇴직소득세는 다른 소득과 합산하지 않고 따로 매기는 <strong>분류과세</strong>입니다. 연말정산이나 5월 종합소득세 신고에 들어가지 않고, 회사가 퇴직금을 줄 때 원천징수하면 끝납니다. 계산은 소득세법 제48조와 제55조 제2항이 정한 순서를 그대로 따릅니다.</p>
<ol>
  <li><strong>퇴직소득금액</strong> — 퇴직급여에서 비과세소득을 뺍니다.</li>
  <li><strong>근속연수공제</strong> — 5년 이하는 근속연수 × 100만원, 5~10년은 500만원 + 연 200만원, 10~20년은 1,500만원 + 연 250만원, 20년 초과는 4,000만원 + 연 300만원입니다(제48조 제1항 제1호).</li>
  <li><strong>환산급여와 환산급여공제</strong> — (퇴직소득금액 − 근속연수공제) ÷ 근속연수 × 12로 1년치로 환산한 뒤, 800만원 이하는 전액, 7,000만원 이하는 800만원 + 초과분 60%, 1억원 이하는 4,520만원 + 55%, 3억원 이하는 6,170만원 + 45%, 3억원 초과는 1억5,170만원 + 35%를 뺍니다.</li>
  <li><strong>기본세율 적용 후 되돌리기</strong> — 환산급여 과세표준에 기본세율을 적용해 환산산출세액을 구하고, 그 금액을 12로 나눈 뒤 근속연수를 곱합니다(제55조 제2항). 여기에 퇴직소득세의 10%인 개인지방소득세가 붙습니다.</li>
</ol>
<p>근속연수는 1년 미만의 기간이 있으면 1년으로 올립니다. 9년 11개월이면 10년, 10년 1일이면 11년입니다. 이 절상 규칙이 6번 항목의 연말·연초 차이를 만듭니다.</p>
${retirementStepsTable()}
<p>퇴직금 ${manwon(50_000_000)}·근속 10년이면 세금이 ${won(
    rtax(50_000_000, 10).totalTax,
  )}으로 세전의 ${pct(rtax(50_000_000, 10).effectiveRate, 2)}입니다. 이유는 세율을 퇴직금 전체에 바로 매기지 않기 때문입니다. 근속연수로 나눠 1년치(환산급여 ${manwon(
    rtax(50_000_000, 10).convertedSalary,
  )})로 만든 뒤 세율을 적용하므로, 10년치를 한꺼번에 받았는데도 1년치 소득처럼 낮은 구간에서 계산됩니다. 이것을 연분연승(年分年乘)이라고 합니다.</p>
${retirementYearsTable()}
<p>같은 ${manwon(50_000_000)}이 근속 3년이면 ${won(
    rtax(50_000_000, 3).totalTax,
  )}(${pct(rtax(50_000_000, 3).effectiveRate, 2)}), 근속 1년이면 ${won(
    rtax(50_000_000, 1).totalTax,
  )}(${pct(rtax(50_000_000, 1).effectiveRate, 2)})까지 뜁니다. 환산급여가 ${num(Math.round(rtax(50_000_000, 1).convertedSalary / 10_000))}만원으로 커져 높은 누진구간에 걸리기 때문입니다. 퇴직소득세가 &lsquo;오래 다닌 사람에게 유리한 세금&rsquo;인 이유가 여기에 있습니다.</p>

<h2 id="table">4. 퇴직금·근속연수별 실수령액</h2>
<p>실제로 많이 비교하는 세 금액(3천만·5천만·1억원)과 근속 5·10·20년을 조합해 계산했습니다. 표의 세금에는 지방소득세가 포함돼 있습니다.</p>
${retirementMatrix()}
<p>먼저 눈에 들어오는 줄은 근속 20년입니다. 퇴직금 ${manwon(50_000_000)}이면 근속연수공제 ${manwon(
    rtax(50_000_000, 20).serviceYearDeduction,
  )}이 퇴직금의 80%를 덮고, 남은 ${manwon(
    rtax(50_000_000, 20).afterDeduction,
  )}을 1년치로 환산한 ${manwon(
    rtax(50_000_000, 20).convertedSalary,
  )}이 800만원 이하 전액 공제에 걸려 과세표준이 0이 됩니다. 세금도 0원입니다. 근속 20년에 ${manwon(
    30_000_000,
  )}도 마찬가지입니다.</p>
<p>반대로 근속이 짧으면 같은 금액이라도 세금이 확 올라갑니다. ${eokwon(100_000_000)}을 근속 5년으로 받으면 세금이 ${won(
    rtax(100_000_000, 5).totalTax,
  )}(${pct(rtax(100_000_000, 5).effectiveRate, 2)})인데, 근속 20년이면 ${won(
    rtax(100_000_000, 20).totalTax,
  )}(${pct(rtax(100_000_000, 20).effectiveRate, 2)})입니다. 같은 1억원이어도 장기근속자의 퇴직금과 단기근속자의 퇴직금은 다른 소득입니다. 이직이 잦다면 퇴직금을 중간에 정산하지 않고 다음 직장으로 이어가는 방식(퇴직연금제도)이 세금에 유리한 이유도 여기에 있습니다.</p>
<p>임원의 퇴직금은 별도의 한도 규정이 있어 한도를 넘는 금액이 근로소득으로 과세될 수 있습니다. 이 계산기와 표에는 반영하지 않았습니다.</p>

<h2 id="irp">5. IRP로 받으면 30~50% — 과세이연과 연금 감면</h2>
<p>퇴직금이 IRP 계정으로 들어가면 세금을 바로 내지 않습니다. 소득세법 제146조 제2항은 퇴직일 현재 연금계좌에 있거나 연금계좌로 지급되는 퇴직소득, 그리고 지급받은 날부터 60일 안에 연금계좌에 입금한 퇴직소득에 대해 <strong>연금외수령하기 전까지 원천징수하지 않는다</strong>고 정합니다. 이게 과세이연입니다. 여기서 두 가지 이득이 겹칩니다.</p>
<ul class="notes">
  <li><strong>세금이 계좌에 남습니다.</strong> 당장 낼 세금을 떼지 않으니 그만큼이 운용 재원이 되고, 운용수익에도 세금이 붙지 않습니다.</li>
  <li><strong>연금으로 받으면 세율이 깎입니다.</strong> 만 55세 이후 연금으로 인출하면 퇴직소득세의 70%만 냅니다(소득세법 제129조 제1항 제5호의3).</li>
</ul>
<p>이 감면이 2026년 1월 1일부터 3단계로 넓어졌습니다. 2025년까지는 연금 실제 수령연차 10년 이하 70%, 10년 초과 60%의 두 단계였는데, 20년을 넘겨 받는 금액은 50%로 낮아졌습니다(소득세법 일부개정법률 제21221호, 2025년 12월 23일 공포·2026년 1월 1일 시행). 그래서 지금은 &lsquo;30~40% 절세&rsquo;가 아니라 <strong>수령 기간에 따라 30~50% 절세</strong>입니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연금 실제 수령연차</th><th>내는 퇴직소득세</th><th>절세</th></tr></thead>
  <tbody>
    <tr><td>10년 이하</td><td class="val"><strong>70%</strong></td><td class="val">30%</td></tr>
    <tr><td>10년 초과 ~ 20년 이하</td><td class="val">60%</td><td class="val">40%</td></tr>
    <tr><td>20년 초과 (2026년 1월 1일 이후 수령분)</td><td class="val">50%</td><td class="val">50%</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">소득세법 제129조 제1항 제5호의3. 2025년까지는 20년 초과분도 60%였습니다.</p>
${irpCompareTable()}
<p>퇴직금 ${eokwon(100_000_000)}·근속 10년을 일시금으로 받으면 세금이 ${won(
    rtax(100_000_000, 10).totalTax,
  )}인데, IRP에서 10년 이하로 나눠 받으면 ${won(rtax(100_000_000, 10).totalTax * 0.7)}만 냅니다. ${won(
    rtax(100_000_000, 10).totalTax * 0.3,
  )}이 줄어듭니다. 20년 넘게 받으면 ${won(
    rtax(100_000_000, 10).totalTax * 0.5,
  )}만 내므로 절세액이 ${won(rtax(100_000_000, 10).totalTax * 0.5)}까지 커집니다.</p>
<h3>연금으로 인정받는 조건</h3>
<p>① 만 55세 이후 연금수령 개시를 신청하고, ② 가입일부터 5년이 지난 뒤 인출해야 합니다. 다만 퇴직금 재원에는 5년 요건이 적용되지 않습니다(소득세법 시행령 제40조의2 제3항). ③ 한 해 인출액이 연금수령한도(<strong>평가액 ÷ (11 − 연금수령연차) × 120%</strong>) 안이어야 합니다. 11년차부터는 한도가 없어 전액이 연금으로 인정됩니다.</p>
<p>한도를 넘겨 찾으면 초과분은 연금외수령이 되어 퇴직소득세 100%를 냅니다. 10년차까지 30% 감면으로 받은 돈이라도 한도를 넘긴 부분에는 감면이 없습니다. 연금수령연차는 실제로 연금을 받은 해로 세므로, 1만원이라도 매년 받으면 연차가 쌓입니다. 55세에 시작해 21년차까지 이어가면 76세 이후 인출분부터 50% 구간이 됩니다.</p>
<h3>중간에 뺄 수는 없습니다</h3>
<p>IRP는 원칙적으로 중도인출이 안 됩니다. 무주택자가 본인 명의로 주택을 사는 경우, 무주택자가 전세보증금을 부담하는 경우(사업장당 1회), 6개월 이상 요양이 필요한 의료비, 회생·파산, 천재지변 같은 법정 사유만 됩니다(근로자퇴직급여 보장법 시행령 제2조). 그 밖의 사정으로 계좌를 깨면 이연됐던 퇴직소득세를 전액 냅니다. <strong>55세까지 이 돈이 필요 없는지</strong>를 먼저 따져야 하는 이유입니다. 당장 목돈이 필요하면 IRP에서 연금외수령으로 꺼내는 편이 낫고, 그때는 일시금과 같은 세금을 냅니다.</p>
<h3>이미 세후로 받았다면 60일</h3>
<p>IRP를 거치지 않고 세금을 뗀 채 통장으로 받았더라도, 받은 날부터 60일 안에 연금계좌에 넣으면 그 퇴직소득은 이연퇴직소득이 되고 이미 낸 퇴직소득세를 환급 신청할 수 있습니다(소득세법 제146조 제2항). IRP에 입금하면서 <strong>과세이연계좌신고서</strong>를 내면 금융회사가 회사로 넘기고, 회사가 세무서에 환급을 신청합니다(시행령 제202조의3). 환급금은 통장이 아니라 IRP 계좌로 들어옵니다. 60일은 퇴직일이 아니라 퇴직금을 지급받은 날부터 세므로, 지급일을 확인해 두세요.</p>
<div class="callout">
  <strong>IRP에 넣은 퇴직금은 세액공제 대상이 아닙니다</strong>
  <p>퇴직금을 IRP에 넣었다고 연말정산에서 연금계좌 세액공제(연금저축·IRP 합산 900만원 한도)를 받는 것은 아닙니다. 과세가 이연된 소득은 공제 대상 납입액에서 빠집니다(소득세법 제59조의3 제1항). 세액공제는 내 돈으로 새로 넣는 납입액에만 붙습니다. 내가 넣는 몫의 공제는 <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>에서 확인할 수 있습니다.</p>
</div>

<h2 id="timing">6. 12월 말 퇴직 vs 1월 1일 퇴직</h2>
<p>퇴직일 하루 차이로 근속연수가 1년 늘어나는 구간이 있습니다. 근속연수는 1년 미만을 1년으로 올리므로, 10년을 채운 12월 31일 퇴직은 10년이지만 하루 뒤인 1월 1일 퇴직은 10년 1일이 되어 <strong>11년</strong>이 됩니다. 근속연수공제가 한 단계 올라가고 환산급여가 내려가 세금이 줄어듭니다.</p>
${timingTable()}
<p>퇴직금 ${manwon(50_000_000)}에서 10년이 11년이 되면 세금이 ${won(
    rtax(50_000_000, 10).totalTax - rtax(50_000_000, 11).totalTax,
  )} 줄고, ${eokwon(100_000_000)}에서 20년이 21년이 되면 ${won(
    rtax(100_000_000, 20).totalTax - rtax(100_000_000, 21).totalTax,
  )} 줄어듭니다. 근속 5년에서 6년으로 넘어가는 구간은 차이가 더 큽니다. ${manwon(
    30_000_000,
  )}에서 ${won(rtax(30_000_000, 5).totalTax - rtax(30_000_000, 6).totalTax)}입니다 — 환산급여가 1억원 아래로 내려오면서 환산급여공제율이 55%에서 60%로 올라가기 때문입니다.</p>
<p>다만 1월 1일로 미루는 것이 언제나 답은 아닙니다. 퇴직금 자체는 하루치 늘어납니다. 1일 평균임금 ${won(
    sev(3650).averageDailyWage,
  )}이면 하루치 퇴직금은 ${won(
    (sev(3650).averageDailyWage * 30) / 365,
  )}이고, 이 금액에도 다시 세금이 붙습니다. 여기에 연말정산(그해 근로소득이 하루 줄어드는 효과는 거의 없습니다), 건강보험 정산, 다음 직장 입사일, 퇴직금을 받는 시점이 함께 걸립니다. 세금만 보고 날짜를 정하기보다 회사에 퇴직일을 확정하기 전에 두 경우의 원천징수액을 비교해 보는 편이 낫습니다.</p>
<h3>상여금 지급일도 확인하세요</h3>
<p>퇴직금을 늘리는 가장 확실한 방법은 상여금을 받은 뒤에 퇴직하는 것입니다. 연 400만원 상여를 받고 퇴직하면 3/12인 ${won(
    1_000_000,
  )}이 3개월 임금에 더해져 10년 근속 퇴직금이 ${won(
    sev(3650, { annualBonus: 4_000_000 }).severancePay - sev(3650).severancePay,
  )} 늘어납니다. 반대로 상여 지급일 직전에 퇴직하면 그 상여는 평균임금 산정에서 빠집니다. 회사의 상여 지급일과 퇴직일을 맞춰 볼 만한 이유입니다.</p>

<h2 id="checklist">7. 퇴직 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>입사일과 퇴직일로 재직일수를 확정했는가</strong>
    <p>퇴직일은 마지막 근무일의 다음 날입니다. 하루 차이로 근속연수가 1년 절상되기도 합니다. 수습·휴직·쟁의행위 기간 중 평균임금 산정에서 빠지는 기간도 확인하세요.</p>
  </li>
  <li>
    <strong>3개월 임금 총액에 수당을 모두 넣었는가</strong>
    <p>기본급뿐 아니라 직책수당·식대·연장·야간·휴일근로수당처럼 근로의 대가로 받은 금품이 모두 들어갑니다. 상여금과 연차수당은 3/12만 더합니다.</p>
  </li>
  <li>
    <strong>연차수당은 퇴직 전 발생분인가</strong>
    <p>퇴직 때문에 새로 발생한 그해 연차수당은 평균임금에서 빠집니다. 퇴직 전에 이미 발생해 남아 있던 연차수당의 3/12만 넣으세요.</p>
  </li>
  <li>
    <strong>평균임금과 통상임금을 비교했는가</strong>
    <p>상여 없이 기본급만 받는 달에 퇴직하면 통상임금이 더 클 수 있습니다. 월 300만원이면 1일 평균임금 ${won(
      sev(3650).averageDailyWage,
    )} vs 통상임금 일급 ${won(ordinaryDaily(SEV_MONTHLY))}입니다.</p>
  </li>
  <li>
    <strong>퇴직소득세와 실수령액을 미리 계산했는가</strong>
    <p>근속연수에 따라 세금이 몇 배씩 달라집니다. <a href="${UP}retirement-tax/">퇴직소득세 계산기</a>에 퇴직금과 근속연수를 넣으면 근속연수공제·환산급여·과세표준까지 한 줄씩 나옵니다.</p>
  </li>
  <li>
    <strong>IRP에서 언제 꺼낼지 정했는가</strong>
    <p>55세까지 기다릴 수 있으면 연금수령으로 30~50% 감면을 받습니다. 중간에 목돈이 필요하면 연금외수령이 되어 100%를 냅니다. 무주택 주택구입·전세보증금·6개월 요양 같은 중도인출 사유에 해당하는지도 확인하세요.</p>
  </li>
  <li>
    <strong>IRP 계좌를 미리 열어 두었는가</strong>
    <p>퇴직급여가 300만원을 넘으면 IRP 계정으로 지급해야 합니다. 계좌를 늦게 열면 14일 지급기한을 넘겨 회사가 지연이자를 부담하는 일이 생깁니다. 퇴직 전에 계좌를 만들어 두는 편이 안전합니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 임금으로 퇴직금과 세금 계산하기</strong>
    <p>3개월 임금과 재직일수를 넣으면 평균임금과 퇴직금을, 퇴직금과 근속연수를 넣으면 근속연수공제·환산급여·퇴직소득세와 실수령액을 계산 과정과 함께 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}severance/">퇴직금 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}severance/">퇴직금 계산기</a>
  <a href="${UP}retirement-tax/">퇴직소득세 계산기</a>
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}unemployment/">실업급여 계산기</a>
</div>
`,
};

/* ────────────────────────────────────────────────────────────────
 * 부동산 양도소득세 — 1세대 1주택 비과세 가이드
 *
 * 계산기(/transfer-tax/)와 같은 computeTransferTax 를 그대로 호출한다.
 * 표의 숫자를 손으로 적으면 요율이 바뀔 때 글만 옛 숫자로 남는다.
 * ──────────────────────────────────────────────────────────────── */

/** 기준 사례 — 15억원에 팔고 8억원에 산 1세대 1주택, 필요경비 3,000만원, 15년 보유·10년 거주. */
const TRANSFER_CASE = {
  salePrice: 1_500_000_000,
  purchasePrice: 800_000_000,
  expenses: 30_000_000,
  holdingYears: 15,
  residenceYears: 10,
  householdType: 'one',
};
const tx = (over = {}) => computeTransferTax({ ...TRANSFER_CASE, ...over });

/** 과세표준에 기본세율을 매긴 세액 — 기본공제를 2,500만원으로 바꿔 볼 때 쓴다. */
function taxOn(taxable) {
  const t = Math.max(0, Math.round(taxable));
  const income = progressiveTax(t, INCOME_TAX_BRACKETS);
  const local = Math.round(income * LOCAL_INCOME_TAX_RATE);
  return { income, local, total: income + local };
}

/** 비과세 네 가지 조건 — 법 조문과 확인 서류를 함께 둔다. */
function transferRequirementTable() {
  const rows = [
    ['1세대 1주택', '양도일 현재 세대 전체가 국내에 주택 1채(배우자 명의 포함)', '소득세법 제89조 제1항 제3호, 시행령 제154조 제1항', '주민등록등본·건축물대장'],
    ['2년 이상 보유', '취득일부터 양도일까지 2년 이상', '같은 조', '등기사항전부증명서'],
    ['2년 이상 거주', '취득 당시 조정대상지역 주택은 보유기간 중 2년 이상 거주', '시행령 제154조 제1항 제2호·제6항', '주민등록초본(전입·전출일)'],
    ['양도가액 12억원 이하', '12억원을 넘으면 넘는 비율만큼 과세(비과세 제외)', '시행령 제156조 제1항, 제160조 제1항', '매매계약서·실거래가'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>요건</th><th>내용</th><th>근거</th><th>확인 서류</th></tr></thead>
  <tbody>
${rows.map(([a, b, c, d]) => `<tr><td><strong>${a}</strong></td><td>${b}</td><td class="note">${c}</td><td class="note">${d}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">2년 거주 요건은 2017년 8월 3일 이후 취득한 주택에 적용합니다. 취득일이 그 전이면 거주하지 않아도 비과세됩니다.</p>`;
}

/** 고가주택 한 건을 끝까지 푼 표 — 국세청 계산 사례와 같은 조건. */
function transferHighValueWalk() {
  const r = tx();
  const rows = [
    ['양도가액', r.sale, '실지거래가액'],
    ['− 취득가액', -r.purchase, '취득 당시 실지거래가액'],
    ['− 필요경비', -r.expenses, '취득세·중개수수료·자본적지출·양도비'],
    ['양도차익', r.gain, `양도가액 ${num(r.sale)} − 취득가액 ${num(r.purchase)} − 필요경비 ${num(r.expenses)}`],
    ['고가주택 과세 비율', 0, `(양도가액 ${num(r.sale)} − 12억원) ÷ 양도가액 ${num(r.sale)} = ${pct(r.highValueRatio, 2)}`, 'text'],
    ['과세 양도차익', r.taxableGain, `양도차익 ${num(r.gain)} × ${pct(r.highValueRatio, 2)}`],
    ['− 장기보유특별공제', -r.lthdAmount, `양도차익 ${num(r.gain)} × ${pct(r.deductionRate.totalRate, 0)} × ${pct(r.highValueRatio, 2)}`],
    ['양도소득금액', r.gain * r.highValueRatio - r.lthdAmount, '과세 양도차익 − 장기보유특별공제'],
    ['− 기본공제', -2_500_000, '연 250만원'],
    ['과세표준', r.taxableIncome, '양도소득금액 − 기본공제'],
    ['산출세액', r.incomeTax, `과세표준 ${num(r.taxableIncome)} × 15% − 누진공제 1,260,000`],
    ['지방소득세', r.localTax, `산출세액 ${num(r.incomeTax)} × 10%`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 단계</th><th>금액</th><th>계산식</th></tr></thead>
  <tbody>
${rows
  .map(([label, value, formula, kind]) =>
    kind === 'text'
      ? `<tr><td>${label}</td><td class="val"><strong>${pct(r.highValueRatio, 2)}</strong></td><td class="note">${formula}</td></tr>`
      : `<tr><td>${label}</td><td class="val">${value < 0 ? '-' : ''}${num(Math.abs(value))}</td><td class="note">${formula}</td></tr>`,
  )
  .join('\n')}
  <tr class="hl"><td>총 납부세액</td><td class="val">${num(r.total)}</td><td class="note">양도소득세 ${num(r.incomeTax)} + 지방소득세 ${num(r.localTax)}</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 15억원 양도·8억원 취득·필요경비 3,000만원·15년 보유·10년 거주. 국세청이 안내하는 고가주택 계산 사례와 같은 순서입니다. <a href="${UP}transfer-tax/">계산기</a>에 같은 값을 넣으면 이 표가 그대로 나옵니다.</p>`;
}

/** 12억원 경계 — 1억원이 넘는 순간과 8억원 넘는 순간의 차이. */
function transferHighValueTable() {
  const sales = [1_200_000_000, 1_201_000_000, 1_300_000_000, 1_500_000_000, 2_000_000_000];
  const rows = sales.map((sale) => {
    const r = tx({ salePrice: sale, purchasePrice: 600_000_000, expenses: 20_000_000, holdingYears: 10, residenceYears: 10 });
    const ratio = r.exempt ? '—' : pct(r.highValueRatio, 2);
    return `<tr${r.exempt ? ' class="hl"' : ''}><td class="val">${eokwon(sale)}</td><td class="val">${ratio}</td><td class="val">${num(r.taxableGain)}</td><td class="val">${num(r.lthdAmount)}</td><td class="val">${num(r.taxableIncome)}</td><td class="val"><strong>${r.exempt ? '비과세 0' : num(r.total)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>양도가액</th><th>과세 비율</th><th>과세 양도차익</th><th>장특공제</th><th>과세표준</th><th>총 세액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 취득가액 6억원·필요경비 2,000만원·10년 보유·10년 거주. 12억원을 살짝 넘긴 12억 100만원은 과세표준이 0원이라 세금도 0원이지만, 신고 의무는 생깁니다.</p>`;
}

/** 보유 15년에서 거주기간만 바꾼 표 — 표2 80%가 얼마짜리인지. */
function transferResidenceTaxTable() {
  const rows = [0, 2, 5, 10].map((residenceYears) => {
    const r = tx({ residenceYears });
    return `<tr${residenceYears === 10 ? ' class="hl"' : ''}><td class="val">${residenceYears}년</td><td class="val">${r.deductionRate.table === '표2' ? '표2' : '표1'}</td><td class="val">${pct(r.deductionRate.totalRate, 0)}</td><td class="val">${num(r.lthdAmount)}</td><td class="val">${num(r.taxableIncome)}</td><td class="val"><strong>${num(r.total)}</strong></td></tr>`;
  });
  const zero = tx({ residenceYears: 0 }).total;
  const full = tx({ residenceYears: 10 }).total;
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>거주기간</th><th>공제표</th><th>공제율</th><th>장특공제액</th><th>과세표준</th><th>총 세액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 15억원 양도·8억원 취득·필요경비 3,000만원·15년 보유. 거주 0년과 10년의 세액 차이는 ${won(zero - full)}입니다. 거주 2년을 못 채우면 표2가 아니라 표1(연 2%, 최대 30%)입니다.</p>`;
}

/** 공제율표 — 표1과 표2를 같은 줄에 놓는다. */
function transferRateTable() {
  const years = [3, 4, 5, 6, 7, 8, 9, 10, 15];
  const rows = years.map((holding) => {
    const one2 = longTermDeductionRate({ householdType: 'one', holdingYears: holding, residenceYears: 2 });
    const oneSame = longTermDeductionRate({ householdType: 'one', holdingYears: holding, residenceYears: holding });
    const general = longTermDeductionRate({ householdType: 'multi2', holdingYears: holding });
    const label = holding >= 15 ? '15년 이상' : holding === 10 ? '10년 이상' : `${holding}년`;
    return `<tr><td>${label}</td><td class="val">${pct(general.totalRate, 0)}</td><td class="val">${pct(one2.totalRate, 0)}</td><td class="val"><strong>${pct(oneSame.totalRate, 0)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보유기간</th><th>표1 (보유만)</th><th>표2 (거주 2년)</th><th>표2 (보유·거주 같음)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">소득세법 제95조 제2항 표1·표2. 표2는 보유기간 연 4%(최대 40%)와 거주기간 연 4%(최대 40%)를 더합니다. 거주 2년 미만이면 표1로 내려가고, 3년 미만 보유면 공제가 없습니다.</p>`;
}

/** 조정대상지역에서 취득한 집의 거주요건 — 0원과 2억원을 가르는 2년. */
function transferRegulatedTable() {
  const rows = [0, 1, 2].map((residenceYears) => {
    const r = tx({
      salePrice: 1_200_000_000,
      purchasePrice: 600_000_000,
      expenses: 20_000_000,
      holdingYears: 5,
      residenceYears,
      acquiredRegulated: 'yes',
    });
    return `<tr${r.exempt ? ' class="hl"' : ''}><td class="val">${residenceYears}년</td><td>${r.exempt ? '충족' : '미충족'}</td><td class="val">${pct(r.deductionRate.totalRate, 0)}</td><td class="val">${num(r.taxableIncome)}</td><td class="val"><strong>${num(r.total)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>거주기간</th><th>2년 거주요건</th><th>공제율</th><th>과세표준</th><th>총 세액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 12억원 양도·6억원 취득·필요경비 2,000만원·5년 보유·취득 당시 조정대상지역. 거주요건을 못 채우면 12억원 이하여도 전액 과세되고, 표2도 못 받아 표1(5년 10%)만 적용됩니다.</p>`;
}

/** 2년을 못 채우고 팔 때 — 단기보유 세율. */
function transferShortTable() {
  const cases = [
    [0.8, '1년 미만'],
    [1.5, '1년 이상 2년 미만'],
    [2.5, '2년 이상'],
  ];
  const rows = cases.map(([holdingYears, label]) => {
    const r = tx({ salePrice: 800_000_000, purchasePrice: 600_000_000, expenses: 10_000_000, holdingYears, residenceYears: holdingYears });
    return `<tr${r.exempt ? ' class="hl"' : ''}><td>${label}</td><td class="val">${r.shortTerm ? pct(r.shortTerm.rate, 0) : '기본세율'}</td><td class="val">${r.exempt ? '—' : pct(r.deductionRate.totalRate, 0)}</td><td class="val"><strong>${r.exempt ? '비과세 0' : num(r.total)}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보유기간</th><th>적용 세율</th><th>장특공제</th><th>총 세액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 8억원 양도·6억원 취득·필요경비 1,000만원. 양도차익 ${eokwon(190_000_000)}에 세율이 그대로 붙어, 2년을 채우지 못하면 세금이 양도차익의 60~76%까지 올라갑니다.</p>`;
}

/** 다주택 중과 — 2026년 5월 10일 재개 이후. */
function transferSurchargeTable() {
  const one = tx({ salePrice: 2_500_000_000, purchasePrice: 1_500_000_000, expenses: 50_000_000, holdingYears: 6, residenceYears: 6 });
  const twoReg = tx({ salePrice: 2_500_000_000, purchasePrice: 1_500_000_000, expenses: 50_000_000, holdingYears: 6, householdType: 'multi2', regulated: 'yes' });
  const twoFree = tx({ salePrice: 2_500_000_000, purchasePrice: 1_500_000_000, expenses: 50_000_000, holdingYears: 6, householdType: 'multi2', regulated: 'no' });
  const rows = [
    ['1세대 1주택', '표2 48%', one.total],
    ['2주택 · 비조정대상지역', '표1 12%', twoFree.total],
    ['2주택 · 조정대상지역', '중과 +20%p, 공제 배제', twoReg.total],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세대 구분</th><th>적용</th><th>총 세액</th></tr></thead>
  <tbody>
${rows.map(([a, b, v]) => `<tr><td>${a}</td><td class="note">${b}</td><td class="val"><strong>${num(v)}</strong></td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 25억원 양도·15억원 취득·필요경비 5,000만원·6년 보유·6년 거주. 같은 집이라도 조정대상지역 2주택이면 1주택의 ${(twoReg.total / one.total).toFixed(1)}배를 냅니다.</p>`;
}

/** 2027년부터 늘어나는 기본공제 — 2,500만원은 고가주택에서만 체감된다. */
function transferBasicDeductionTable() {
  const cases = [
    [2_000_000_000, 1_000_000_000],
    [3_000_000_000, 1_500_000_000],
  ];
  const rows = cases.map(([sale, purchase]) => {
    const r = tx({ salePrice: sale, purchasePrice: purchase, expenses: 0, holdingYears: 20, residenceYears: 20 });
    const incomeBefore = r.gain * r.highValueRatio - r.lthdAmount;
    const now = taxOn(incomeBefore - 2_500_000);
    const next = taxOn(incomeBefore - 25_000_000);
    return `<tr><td class="val">${eokwon(sale)} (${eokwon(purchase)})</td><td class="val">${num(incomeBefore)}</td><td class="val">${num(now.total)}</td><td class="val"><strong>${num(next.total)}</strong></td><td class="val">-${num(now.total - next.total)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>양도가액(취득가액)</th><th>양도소득금액</th><th>현행 (250만원)</th><th>2027년 (2,500만원)</th><th>차이</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원, 지방소득세 포함. 20년 보유·20년 거주·장특공제 80%·필요경비 없음. 현행 열은 <a href="${UP}transfer-tax/">계산기</a> 결과와 같고, 2027년 열은 기본공제만 2,500만원으로 바꿔 같은 세율표로 계산했습니다.</p>`;
}

/** 2028년 장기거주 소득공제 — 5억원 차익이 공제율에 따라 어떻게 줄어드나. */
function transferReformTable() {
  const gain = 500_000_000;
  const rows = [
    ['2027년까지 (현행)', '보유 연 4% + 거주 연 4%', 0.48, 0.3],
    ['2028년', '보유 연 2% + 거주 연 6%', 0.32, 0.15],
    ['2029년부터', '거주 연 8%만', 0.16, 0],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>양도 시기</th><th>1세대 1주택 공제율</th><th>보유 10년·거주 2년</th><th>보유 15년·거주 0년</th></tr></thead>
  <tbody>
${rows
  .map(
    ([when, rule, rateLong, rateShort]) => `<tr><td>${when}</td><td class="note">${rule}</td><td class="val">${pct(rateLong, 0)} · ${num(gain * rateLong)}</td><td class="val">${pct(rateShort, 0)} · ${num(gain * rateShort)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 양도차익 5억원 기준 장기거주 소득공제액입니다. 2026년 12월 2일 국회를 통과한 개정안(공포 전)의 공제율표를 그대로 적용했고, 계산기는 아직 현행법 기준이라 이 표는 반영돼 있지 않습니다.</p>`;
}

const transferGuide = {
  slug: 'one-house-capital-gains-exemption-2026',
  category: '세금·부동산',
  h1: '1세대 1주택 양도세 비과세 조건',
  title: '1세대 1주택 양도세 비과세 2026~2027 — 2년 보유·거주와 12억원, 장특공제 80%, 2028 장기거주 소득공제',
  description:
    '1세대 1주택 양도소득세 비과세 요건(주택 수·2년 보유·조정대상지역 2년 거주·12억원)과 고가주택 초과분 과세 계산, 장기보유특별공제 표2 80%와 거주 2년을 못 채웠을 때의 세액 차이, 조정대상지역 취득 주택의 거주요건, 단기보유 70%·60%, 일시적 2주택 2년·3년, 2027년 기본공제 2,500만원과 2028년 장기거주 소득공제 전환까지 계산기와 같은 코드로 계산해 정리했습니다.',
  summary:
    '거주 2년이 2억원을 가릅니다. 비과세 네 가지 요건과 80% 공제, 2028년 개편까지 계산기와 같은 숫자로 정리했습니다.',
  keywords: [
    '1세대 1주택 비과세',
    '양도소득세 비과세 요건',
    '12억 고가주택 양도세',
    '장기보유특별공제 80%',
    '양도세 거주요건 2년',
    '일시적 2주택 비과세',
    '장기거주 소득공제 2028',
  ],
  relatedGuides: ['apartment-acquisition-tax-2026', 'dsr-loan-limit-2026', 'overseas-stock-capital-gains-tax-2026'],
  related: ['transfer-tax', 'acquisition-tax', 'property-tax', 'brokerage-fee'],
  faq: [
    {
      q: '1세대 1주택인데 세금이 나왔습니다. 왜 그런가요?',
      a: `가장 흔한 세 가지입니다. ① 양도가액이 12억원을 넘었다 ② 취득 당시 조정대상지역 주택인데 2년을 살지 않았다 ③ 양도일 현재 세대에 다른 주택이 있다. ②가 특히 큽니다. 12억원에 팔고 6억원에 산 조정대상지역 주택을 5년 보유하고 한 번도 살지 않았다면 세금이 ${eokwon(
        tx({ salePrice: 1_200_000_000, purchasePrice: 600_000_000, expenses: 20_000_000, holdingYears: 5, residenceYears: 0, acquiredRegulated: 'yes' }).total,
      )}이고, 2년을 살았다면 0원입니다.`,
    },
    {
      q: '12억원을 넘으면 양도차익 전부에 세금이 붙나요?',
      a: `아니요. 12억원을 넘는 비율만큼의 양도차익만 과세합니다. 15억원에 팔고 양도차익이 ${eokwon(
        tx().gain,
      )}이라면 (15억 − 12억) ÷ 15억 = ${pct(
        tx().highValueRatio,
        0,
      )}인 ${eokwon(tx().taxableGain)}만 과세대상이고, 장기보유특별공제도 같은 비율로 줄어 ${eokwon(
        tx().lthdAmount,
      )}이 됩니다. 12억원 이하 부분의 양도차익은 그대로 비과세입니다.`,
    },
    {
      q: '거주기간이 세액을 얼마나 바꾸나요?',
      a: `15억원 양도·8억원 취득·15년 보유 기준으로, 한 번도 살지 않으면 ${won(
        tx({ residenceYears: 0 }).total,
      )}, 2년 살면 ${won(tx({ residenceYears: 2 }).total)}, 10년 살면 ${won(
        tx().total,
      )}입니다. 같은 집, 같은 보유기간인데 거주 2년을 채우는 것만으로 ${won(
        tx({ residenceYears: 0 }).total - tx({ residenceYears: 2 }).total,
      )}이 줄어듭니다. 표2(보유 연 4% + 거주 연 4%, 최대 80%)를 받으려면 3년 이상 보유와 2년 이상 거주가 모두 필요합니다.`,
    },
    {
      q: '비과세면 신고하지 않아도 되나요?',
      a: '네, 양도소득세가 비과세되는 1세대 1주택은 예정신고·확정신고 의무가 없습니다. 다만 12억원을 넘는 고가주택은 넘는 부분에 세금이 생기므로 신고해야 합니다. 12억원을 살짝 넘겨 과세표준이 0원이 되는 경우에도 신고 대상입니다 — 세금이 0원인 것과 신고 의무가 없는 것은 다릅니다.',
    },
    {
      q: '부부 공동명의면 1세대 1주택인가요?',
      a: '부부가 같은 주소에서 생계를 같이 하면 두 사람은 하나의 세대입니다. 부부 공동명의 1주택은 1세대 1주택으로 봅니다. 12억원 고가주택 판정도 지분과 관계없이 주택 전체 실지거래가액으로 합니다. 다만 양도소득세는 지분별로 각자 신고하므로, 12억원을 넘는 경우 부부 각자의 양도차익과 공제를 따로 계산합니다.',
    },
    {
      q: '2028년 이후에 팔면 세금이 더 많아지나요?',
      a: `거주기간에 따라 갈립니다. 1세대 1주택 장기보유특별공제는 2028년부터 장기거주 소득공제로 바뀌어, 2029년부터는 거주 연 8%만 인정합니다(2026년 12월 2일 국회 통과, 공포 전). 보유 10년·거주 10년이면 지금과 같은 80%지만, 보유 15년·거주 2년이면 양도차익 5억원 기준 공제가 ${eokwon(
        500_000_000 * 0.48,
      )}에서 ${eokwon(
        500_000_000 * 0.16,
      )}으로 줄어듭니다. 반대로 거주 10년 이상인 1세대 1주택은 2027년 양도분부터 기본공제가 2,500만원으로 늘어 유리해집니다.`,
    },
  ],
  body: () => `
<p class="lead">집을 팔 때 &ldquo;1세대 1주택이니 세금이 없다&rdquo;는 말은 네 가지 조건이 모두 맞을 때만 참입니다. 2년을 보유했는지, 그 집에 2년을 살았는지, 양도가액이 12억원을 넘지 않는지, 양도일 현재 세대가 정말 1주택인지입니다. 조건이 하나 어긋나면 12억원에 판 집도 0원이 아니라 ${eokwon(tx({ salePrice: 1_200_000_000, purchasePrice: 600_000_000, expenses: 20_000_000, holdingYears: 5, residenceYears: 0, acquiredRegulated: 'yes' }).total)}이 됩니다. 2026년 12월 12일 기준 법령(소득세법 시행령은 12월 3일 시행본)과 <a href="${UP}transfer-tax/">양도소득세 계산기</a>와 같은 코드로 계산한 숫자로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#requirement">비과세 네 가지 조건</a></li>
    <li><a href="#period">1세대와 보유·거주기간 계산</a></li>
    <li><a href="#high-value">12억원 고가주택 — 초과분만 과세</a></li>
    <li><a href="#lthd">장기보유특별공제 — 거주 2년이 80%를 만든다</a></li>
    <li><a href="#fail">요건을 못 채웠을 때 — 조정지역 거주와 단기보유</a></li>
    <li><a href="#special">일시적 2주택·상속·합가 특례</a></li>
    <li><a href="#reform">2027~2029년에 달라지는 것</a></li>
    <li><a href="#file">신고·납부 기한과 체크리스트</a></li>
  </ol>
</nav>

<h2 id="requirement">1. 비과세 네 가지 조건</h2>
<p>근거는 소득세법 제89조 제1항 제3호와 같은 법 시행령 제154조 제1항입니다. 네 조건은 따로 판정하고, 하나라도 빠지면 비과세가 되지 않습니다. 네 조건을 다 채웠더라도 양도가액이 12억원을 넘으면 넘는 부분만큼은 과세됩니다.</p>
${transferRequirementTable()}
<h3>세대는 양도일 현재로 본다</h3>
<p>세대는 거주자와 배우자, 그리고 같은 주소나 거소에서 생계를 같이 하는 직계존비속·형제자매로 구성됩니다(소득세법 제88조 제6호). 취학·질병 요양·근무상 형편으로 잠시 떨어져 사는 사람도 세대원으로 봅니다. 그래서 <strong>배우자 명의 주택이 하나라도 있으면 세대 전체로 2주택</strong>이 되어 1세대 1주택 비과세가 깨집니다. 반대로 부부 공동명의 1주택은 한 채로 봅니다. 부모를 모시고 사는 집이 따로 있으면 그 주택도 세대 주택 수에 들어갑니다.</p>
<h3>2년 거주 요건은 조정대상지역 주택에만</h3>
<p>보유 2년은 모든 주택에 붙지만, 거주 2년은 <strong>취득 당시 조정대상지역</strong>에 있던 주택에만 붙습니다(2017년 8월 3일 이후 취득분). 취득 뒤에 조정대상지역에서 빠졌더라도 취득 당시 지정돼 있었다면 2년 거주 요건이 그대로 적용됩니다. 반대로 취득 뒤에 조정대상지역으로 지정됐다면 거주 요건은 없습니다.</p>
<p>2026년 12월 현재 조정대상지역은 서울 25개 구 전역과 경기 15곳입니다(국토교통부공고 제2026-882호). 서울 25개 구는 2025년 10월 16일 지정됐고, 경기 화성시 동탄구·용인시 기흥구·구리시가 2026년 7월 1일 추가됐습니다. 나머지 경기 12곳은 수원 장안·팔달·영통, 성남 수정·중원·분당, 안양 동안, 과천, 용인 수지, 광명, 하남, 의왕입니다. 지정 공고일 이전에 매매계약을 맺고 계약금을 지급한 사실이 증빙으로 확인되고 그때 세대가 무주택이었다면 거주 요건이 적용되지 않습니다(시행령 제154조 제1항 제5호).</p>
<div class="callout">
  <strong>지정은 수시로 바뀝니다</strong>
  <p>조정대상지역은 반기마다 유지 필요성을 검토하고, 해제·추가 지정 공고가 나면 그날부터 효력이 생깁니다. 계약 전에 국토교통부 공고와 실거래가 공개시스템의 규제지역 정보로 해당 주소의 구·시가 목록에 있는지 직접 확인하세요.</p>
</div>

<h2 id="period">2. 1세대와 보유·거주기간 계산</h2>
<p>보유기간은 취득일부터 양도일까지입니다(소득세법 제95조 제4항). 여기서 <strong>취득일과 양도일은 잔금을 치른 날</strong>이고, 잔금 전에 소유권이전등기를 먼저 했다면 등기접수일입니다(소득세법 제98조, 시행령 제162조 제1항). 계약일은 기간 계산에 들어가지 않습니다.</p>
<p>이 규칙이 연말에 걸리면 연도가 바뀝니다. 2026년 12월에 계약하고 잔금을 2027년 1월에 받으면 양도일은 2027년이 되어, 2027년에 달라지는 기본공제(7번 항목)와 장기거주 소득공제 적용 시기를 함께 따져야 합니다. 반대로 잔금은 2027년인데 등기를 2026년 12월에 먼저 넘겼다면 양도일은 2026년입니다.</p>
<ul class="notes">
  <li><strong>상속</strong>은 상속개시일, <strong>증여</strong>는 증여일이 취득일입니다. 다만 배우자나 직계존비속에게 증여받은 뒤 10년 안에 팔면 이월과세가 적용되어(소득세법 제97조의2), 증여자가 취득한 날부터 보유기간을 셉니다.</li>
  <li><strong>거주기간</strong>은 주민등록표의 전입일부터 전출일까지입니다(시행령 제154조 제6항). 전입신고만 하고 실제로 살지 않은 기간은 인정되지 않습니다.</li>
  <li><strong>재개발·재건축 입주권</strong>은 관리처분계획 인가 전 권리 취득일을 기산점으로 보는 등 별도 규정이 있습니다. 이 계산기와 글은 일반 주택 매매만 다룹니다.</li>
</ul>

<h2 id="high-value">3. 12억원 고가주택 — 초과분만 과세</h2>
<p>1세대 1주택 비과세는 양도가액이 12억원을 넘으면 적용되지 않습니다(소득세법 제89조 제1항 제3호). 다만 양도차익 전체에 세금이 붙는 것은 아닙니다. <strong>12억원을 넘는 비율만큼의 양도차익</strong>만 과세하고, 장기보유특별공제액도 같은 비율로 줄입니다(시행령 제160조 제1항).</p>
<p>과세 양도차익 = 전체 양도차익 × (양도가액 − 12억원) ÷ 양도가액</p>
<p>15억원에 팔고 8억원에 산 집(필요경비 3,000만원, 15년 보유·10년 거주)을 끝까지 계산하면 이렇습니다.</p>
${transferHighValueWalk()}
<p>양도차익 ${eokwon(tx().gain)} 가운데 ${pct(tx().highValueRatio, 0)}인 ${eokwon(tx().taxableGain)}만 과세되고, 여기서 장특공제 ${eokwon(tx().lthdAmount)}을 빼면 양도소득금액이 ${eokwon(tx().gain * tx().highValueRatio - tx().lthdAmount)}입니다. 기본공제 250만원을 빼고 15% 구간에 걸려 총 세액이 ${won(tx().total)}입니다. 12억원 이하 부분의 양도차익 ${eokwon(tx().gain * (1 - tx().highValueRatio))}은 비과세입니다.</p>
${transferHighValueTable()}
<p>표에서 눈에 띄는 줄이 두 개입니다. 12억 100만원은 과세표준이 0원이라 세금이 0원이고, 13억원은 ${won(tx({ salePrice: 1_300_000_000, purchasePrice: 600_000_000, expenses: 20_000_000, holdingYears: 10, residenceYears: 10 }).total)}입니다. 12억원 문턱을 넘으면 바로 큰 세금이 나오는 것이 아니라, 넘는 비율만큼 서서히 올라갑니다. 반대로 20억원이면 ${won(tx({ salePrice: 2_000_000_000, purchasePrice: 600_000_000, expenses: 20_000_000, holdingYears: 10, residenceYears: 10 }).total)}까지 뜁니다.</p>
<p>고가주택 여부는 소유지분과 관계없이 주택과 부수토지 전체의 실지거래가액으로 판정합니다(국세청 안내). 부부 공동명의라도 집값이 12억원을 넘으면 각자 지분만큼 과세 대상이 됩니다.</p>

<h2 id="lthd">4. 장기보유특별공제 — 거주 2년이 80%를 만든다</h2>
<p>과세되는 양도차익에서 빼 주는 장기보유특별공제는 두 표로 나뉩니다. 일반 자산과 다주택은 <strong>표1</strong>로 3년 이상 보유 시 연 2%, 최대 30%입니다. 1세대 1주택은 <strong>표2</strong>로 보유 연 4%와 거주 연 4%를 각각 최대 40%씩, 합계 80%까지 받습니다(소득세법 제95조 제2항).</p>
<p>표2에는 자격이 따로 있습니다. 양도일 현재 1세대 1주택이면서 <strong>3년 이상 보유하고 보유기간 중 2년 이상 거주</strong>해야 합니다(시행령 제159조의4). 비과세는 2년 보유로 되지만, 80% 공제는 3년 보유에 2년 거주까지 있어야 한다는 뜻입니다. 보유 2년짜리 1주택이 12억원을 넘으면 표2가 아니라 표1(그것도 3년 미만이면 0%)만 남습니다.</p>
${transferRateTable()}
<p>같은 15억원 양도·8억원 취득·15년 보유에서 거주기간만 바꿔 보면 차이가 분명해집니다.</p>
${transferResidenceTaxTable()}
<p>한 번도 살지 않으면 표1 30%로 세금이 ${won(tx({ residenceYears: 0 }).total)}이고, 2년을 살면 표2로 넘어가 ${won(tx({ residenceYears: 2 }).total)}이 됩니다. 10년을 살면 ${won(tx().total)}까지 내려갑니다. 거주 2년의 값이 ${won(tx({ residenceYears: 0 }).total - tx({ residenceYears: 2 }).total)}, 거주 10년의 값이 ${won(tx({ residenceYears: 0 }).total - tx().total)}인 셈입니다.</p>
<p>집값이 클수록 차이는 더 커집니다. 20억원에 팔고 10억원에 산 집을 20년 보유했다면, 20년 거주 시 ${won(tx({ salePrice: 2_000_000_000, purchasePrice: 1_000_000_000, expenses: 50_000_000, holdingYears: 20, residenceYears: 20 }).total)}, 한 번도 살지 않았다면 ${won(tx({ salePrice: 2_000_000_000, purchasePrice: 1_000_000_000, expenses: 50_000_000, holdingYears: 20, residenceYears: 0 }).total)}입니다. 12억원을 넘는 고가주택에서 거주기간은 세율 조정보다 큰 절세 수단입니다.</p>
<div class="callout">
  <strong>거주 2년을 채울 수 없다면</strong>
  <p>표2를 포기하고 표1로 계산해야 하니, 12억원에 가까운 집이라면 양도 시점을 조정해 2년을 채우는 편이 유리한지 먼저 계산해 보세요. 취득가액·필요경비 증빙이 부족해 <a href="${UP}transfer-tax/">환산취득가액</a>으로 계산해야 하는 경우에는 양도차익 자체가 커져 차이가 더 벌어집니다.</p>
</div>

<h2 id="fail">5. 요건을 못 채웠을 때 — 조정지역 거주와 단기보유</h2>
<p>거주요건이 붙는 주택에서 2년을 살지 않으면 비과세가 아니라 <strong>전액 과세</strong>입니다. 12억원 이하라도 마찬가지입니다.</p>
${transferRegulatedTable()}
<p>12억원에 팔고 6억원에 산 조정대상지역 주택을 5년 보유하고 한 번도 살지 않았다면 세금이 ${eokwon(tx({ salePrice: 1_200_000_000, purchasePrice: 600_000_000, expenses: 20_000_000, holdingYears: 5, residenceYears: 0, acquiredRegulated: 'yes' }).total)}입니다. 2년을 살았다면 0원이었을 집입니다. 표2 자격도 없어 표1(5년 10%)만 적용되는 것이 겹칩니다.</p>
<h3>2년을 못 채우고 팔면 60~70%</h3>
<p>보유 2년 미만 주택은 1년 미만 70%, 1년 이상 2년 미만 60%의 단기보유 세율이 적용되고 장기보유특별공제가 없습니다(소득세법 제104조 제1항).</p>
${transferShortTable()}
<p>8억원에 팔고 6억원에 산 집이면 양도차익이 ${eokwon(190_000_000)}인데, 2년을 넘기면 0원, 1년 반에 팔면 ${eokwon(tx({ salePrice: 800_000_000, purchasePrice: 600_000_000, expenses: 10_000_000, holdingYears: 1.5, residenceYears: 1.5 }).total)}, 1년을 못 채우면 ${eokwon(tx({ salePrice: 800_000_000, purchasePrice: 600_000_000, expenses: 10_000_000, holdingYears: 0.8, residenceYears: 0.8 }).total)}입니다. 취득세·중개수수료를 넣으면 남는 것이 거의 없습니다. 이사 일정이 있다면 잔금일을 몇 달 조정하는 것만으로 세금이 0원이 될 수 있습니다.</p>
<h3>다주택이면 중과가 겹칩니다</h3>
<p>조정대상지역 주택을 파는 1세대 2주택은 기본세율에 20%포인트, 3주택 이상은 30%포인트가 붙고 장기보유특별공제가 배제됩니다. 2022년 5월부터 이어진 중과 유예가 2026년 5월 9일로 끝나 <strong>5월 10일부터 다시 적용</strong>되고 있습니다.</p>
${transferSurchargeTable()}
<p>2026년 8월 3일 정부가 발표하고 12월 2일 국회를 통과한 개정안(공포 전)에는 이 중과세율을 2027년 2주택 +5%포인트·3주택 +10%포인트, 2028년 2주택 +10%포인트·3주택 +15%포인트로 낮추고 2029년부터 다시 +20·+30%포인트로 돌리는 내용이 담겼습니다. 완화 기간에도 장기보유특별공제는 배제됩니다. 공포와 시행령을 확인한 뒤 적용하세요.</p>

<h2 id="special">6. 일시적 2주택·상속·합가 특례</h2>
<p>세대에 주택이 2채여도 1주택으로 봐 주는 경우가 있습니다(소득세법 제89조 제1항 제3호 나목, 시행령 제155조). 대표적인 것이 일시적 2주택입니다.</p>
<ol>
  <li><strong>1년 요건</strong> — 종전 주택을 취득한 날부터 1년 이상 지난 뒤 신규 주택을 취득해야 합니다.</li>
  <li><strong>처분기한</strong> — 신규 주택 취득일부터 3년 안에 종전 주택을 팔아야 합니다. 다만 <strong>2026년 8월 4일 이후</strong> 조정대상지역에 있는 신규 주택을 취득했고 종전 주택도 조정대상지역이라면 <strong>2년</strong>입니다(2026년 10월 1일 시행, 대통령령 제36737호). 두 주택 중 하나라도 조정대상지역이 아니면 3년입니다.</li>
  <li><strong>종전 주택의 비과세 요건</strong> — 2년 보유, 취득 당시 조정대상지역이면 2년 거주도 채워야 합니다. 기한을 지켜도 이 요건이 빠지면 비과세가 아닙니다.</li>
</ol>
<p>기한이 지났더라도 한국자산관리공사에 매각을 의뢰했거나 경매·공매가 진행 중인 등 사유가 있으면 기한 안에 판 것으로 봅니다(시행령 제155조 제18항). 수도권 법인·공공기관이 지방으로 이전하면서 임직원 세대가 그 지역에 신규 주택을 취득했다면 3년이 5년으로 늘어납니다(같은 조 제16항).</p>
<h3>상속주택과 동거봉양 합가</h3>
<p>상속으로 주택을 받아 2주택이 된 세대가 <strong>상속주택이 아닌 일반주택</strong>을 팔면, 그 일반주택은 1주택으로 보아 비과세합니다(시행령 제155조 제2항). 상속개시일부터 소급해 2년 안에 피상속인에게 증여받은 주택은 이 특례에서 빠집니다. 부모를 모시려고 세대를 합쳐 2주택이 된 경우에는 60세 이상 직계존속을 동거봉양하기 위해 합친 것이고, 합치기 전부터 보유하던 주택이면 상속주택 특례와 같은 방식으로 봅니다.</p>
<p>특례는 &ldquo;1세대 1주택으로 본다&rdquo;는 것뿐입니다. 2년 보유·2년 거주·12억원 요건은 그대로 적용되므로, 특례에 해당한다고 세금이 자동으로 0원이 되지는 않습니다.</p>

<h2 id="reform">7. 2027~2029년에 달라지는 것</h2>
<p>2026년 12월 2일 국회 본회의를 통과한 소득세법 개정안(공포 전)이 1세대 1주택 계산을 두 군데서 바꿉니다. 확정된 법률과 시행령이 나오면 달라질 수 있으니, 실제 신고 전에 다시 확인하세요.</p>
<h3>2027년부터 기본공제 2,500만원 — 거주 10년이 조건</h3>
<p>보유기간 중 <strong>10년 이상 거주</strong>하고 양도가액이 <strong>30억원 이하</strong>인 1세대 1주택을 2027년 1월 1일 이후 양도하면 기본공제가 연 250만원에서 2,500만원으로 늘어납니다(개정 소득세법 제103조 제1항 단서). 늘어난 2,250만원은 그 주택의 양도소득금액에서만 공제합니다. 특수관계인에게 파는 경우와 비거주자는 빠집니다.</p>
<p>12억원 이하 주택은 비과세라 공제할 소득이 없으니, 실제로 혜택을 보는 것은 12억원 초과~30억원 이하 고가주택입니다.</p>
${transferBasicDeductionTable()}
<h3>2028년부터 장기거주 소득공제 — 보유는 빠지고 거주가 남습니다</h3>
<p>장기보유특별공제는 2028년 1월 1일 이후 양도분부터 <strong>장기거주 소득공제</strong>로 바뀝니다. 1세대 1주택은 2028년에 보유 연 2% + 거주 연 6%, 2029년부터는 거주 연 8%(최대 80%)만 적용합니다. 공제액 한도도 새로 생겨 2028년 20억원, 2029년부터 10억원입니다. 취학·근무·질병 등 부득이한 사유로 다른 시·군으로 이주한 기간은 최대 4년까지 거주기간으로 인정하고, 어린이집으로 쓴 기간과 공동주택 리모델링 공사기간도 일부 인정합니다. 다만 이 인정은 공제율 계산에만 쓰이고, 비과세의 2년 거주 요건에는 쓰이지 않습니다.</p>
${transferReformTable()}
<p>정리하면 이렇습니다. <strong>12억원 이하 1세대 1주택</strong>은 지금과 2028년 이후가 같습니다. <strong>12억원을 넘는 고가주택</strong>은 거주기간이 길수록 지금이 유리하고, 거주 10년 이상이면 2027년 기본공제 확대가 이를 일부 상쇄합니다. <strong>보유만 길고 거주가 짧은 집</strong>은 2029년 이후 공제가 0에 가까워지므로, 2027년까지 파는 것과 2029년 이후 파는 것을 같은 조건으로 계산해 비교해 보는 편이 좋습니다. 계산기는 아직 2026년 현행법 기준이므로, 개정안 적용 세액은 세무사 확인이 필요합니다.</p>

<h2 id="file">8. 신고·납부 기한과 체크리스트</h2>
<p>비과세되는 1세대 1주택은 양도소득세 예정신고·확정신고 의무가 없습니다. 세금이 나오는 경우(고가주택, 요건 미충족, 다주택)는 <strong>양도일이 속한 달의 말일부터 2개월</strong> 안에 예정신고·납부해야 합니다(소득세법 제105조). 11월에 팔면 1월 31일, 12월에 팔면 2월 말이 기한입니다. 예정신고를 마쳤다면 원칙적으로 다음 해 5월 확정신고는 하지 않아도 되지만, 같은 해에 다른 부동산을 함께 팔아 합산해야 하면 5월 1~31일 확정신고를 해야 합니다.</p>
<ul class="notes">
  <li><strong>분납</strong> — 납부할 세액이 1,000만원을 넘으면 신고서에 적어 2개월 안에 나눠 낼 수 있습니다. 2,000만원 이하면 1,000만원 초과분, 2,000만원 초과면 절반 이하입니다(소득세법 제112조).</li>
  <li><strong>가산세</strong> — 무신고 20%, 과소신고 10%, 부정행위는 40%에 납부지연 가산세가 하루 0.022%씩 붙습니다(국세기본법 제47조의2·제47조의4).</li>
  <li><strong>홈택스 모의계산</strong> — 취득가액 평가(환산취득가·감정가), 감면, 같은 해 다른 양도소득과의 합산은 이 글과 계산기에 반영되지 않았습니다. 신고 전에 홈택스 모의계산으로 한 번 더 확인하세요.</li>
</ul>
<ol class="checklist">
  <li>
    <strong>양도일 현재 세대가 1주택인가</strong>
    <p>배우자·자녀 명의까지 확인하세요. 부모를 모시고 있다면 그 주택도 세대 주택 수에 들어갑니다. 양도일은 잔금일과 등기접수일 중 빠른 날입니다.</p>
  </li>
  <li>
    <strong>취득 당시 조정대상지역이었는가</strong>
    <p>그렇다면 보유기간 중 2년 이상 실제로 살았는지 주민등록초본으로 확인하세요. 거주 2년을 못 채우면 12억원 이하여도 전액 과세됩니다.</p>
  </li>
  <li>
    <strong>양도가액이 12억원을 넘는가</strong>
    <p>넘으면 초과 비율만큼 과세되고 신고 의무가 생깁니다. 부수토지·주차장 등 실지거래가액을 합쳐 판정합니다.</p>
  </li>
  <li>
    <strong>취득가액과 필요경비 증빙이 있는가</strong>
    <p>취득세·중개수수료·자본적지출(확장·발코니 개조 등) 영수증을 모으세요. 증빙이 없으면 환산취득가액으로 계산해 양도차익이 커지고, 장특공제 효과도 줄어듭니다.</p>
  </li>
  <li>
    <strong>보유·거주기간을 일 단위로 셌는가</strong>
    <p>2년·3년 요건이 걸린 집은 잔금일과 전입일을 날짜로 확정하세요. 며칠 차이로 표1과 표2가 갈립니다.</p>
  </li>
  <li>
    <strong>2027년 이후 양도 계획이 있는가</strong>
    <p>기본공제 2,500만원(거주 10년·30억원 이하)과 2028년 장기거주 소득공제 전환을 함께 계산해 보세요. 잔금일을 어느 해로 둘지가 세액을 바꿉니다.</p>
  </li>
  <li>
    <strong>신고 기한을 달력에 적었는가</strong>
    <p>양도일이 속한 달의 말일부터 2개월입니다. 기한이 토요일·공휴일이면 다음 날까지 가능하지만, 미루면 무신고 20%와 납부지연 가산세가 붙습니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 집으로 양도세 계산하기</strong>
    <p>양도가액·취득가액·필요경비와 보유·거주기간을 넣으면 비과세 판정부터 고가주택 안분, 장기보유특별공제, 세율, 지방소득세까지 계산 과정과 함께 보여줍니다. 취득세와 중개수수료도 <a href="${UP}acquisition-tax/">취득세 계산기</a>·<a href="${UP}brokerage-fee/">중개수수료 계산기</a>로 함께 확인하세요.</p>
  </div>
  <a class="btn" href="${UP}transfer-tax/">양도소득세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}transfer-tax/">양도소득세 계산기</a>
  <a href="${UP}acquisition-tax/">취득세 계산기</a>
  <a href="${UP}property-tax/">재산세 계산기</a>
  <a href="${UP}brokerage-fee/">중개수수료 계산기</a>
</div>
`,
};

/**
 * 취득세 가이드 — 표와 본문 숫자는 computeAcquisitionTax 로 뽑는다.
 * 생애최초 감면은 계산기 입력에 아직 없으므로, 같은 함수가 낸 취득세액에 감면 규칙
 * (지방세특례제한법 제36조의3)만 얹어 계산한다.
 */
const ACQ_BASE = { price: 700_000_000, area: 84, homes: 1, regulated: false };
const acq = (over = {}) => computeAcquisitionTax({ ...ACQ_BASE, ...over });

/**
 * 생애최초 감면 후 납부액.
 *  - 감면은 산출 취득세액에서 한도(200만·300만)를 빼는 방식이다.
 *  - 산출세액이 한도 이하면 전액 면제이고, 면제는 감면율 100%로 보아 지방교육세도 함께 면제된다
 *    (지방세특례제한법 제182조 제1항, 지방세법 제151조 제1항 제1호 다목).
 *  - 한도를 넘으면 지방교육세는 감면 전과 같다(금액 감면이라 감면율이 정해지지 않는다).
 *  - 전용 85㎡ 초과 주택은 감면받은 세액의 20%가 농어촌특별세로 따로 붙는다
 *    (농어촌특별세법 제5조 제1항 제1호).
 */
function firstHome(price, { area = 84, limit = 2_000_000 } = {}) {
  const r = acq({ price, area });
  const relief = Math.min(limit, r.acquisitionTax);
  const exempted = r.acquisitionTax <= limit;
  const education = exempted ? 0 : r.localEducationTax;
  const rural = r.ruralRate > 0 ? r.ruralTax + Math.round(relief * 0.2) : 0;
  const tax = r.acquisitionTax - relief;
  const total = tax + education + rural;
  return { r, relief, exempted, education, rural, tax, total, saved: r.total - total };
}

/** 취득세에 딸려 오는 세금 세 가지 — 6억원 84㎡ 1주택 한 건. */
function acqPartsTable() {
  const r = acq({ price: 600_000_000 });
  const rows = [
    ['취득세', '취득가액 × 1~3%', '1%', r.acquisitionTax, '지방세법 제11조 제1항 제8호'],
    ['지방교육세', '취득세율의 1/2 × 20% (취득세액의 10%)', '0.1%', r.localEducationTax, '지방세법 제151조 제1항 제1호'],
    ['농어촌특별세', '전용 85㎡ 초과만 · 표준세율 2%로 계산한 취득세액의 10%', '0.2%', r.ruralTax, '농어촌특별세법 제4조·제5조'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세목</th><th>계산 방법</th><th>6억원 기준 세율</th><th>금액</th><th>근거</th></tr></thead>
  <tbody>
${rows
  .map(
    ([name, how, rate, amount, law]) =>
      `<tr><td><strong>${name}</strong></td><td>${how}</td><td class="val">${rate}</td><td class="val">${num(amount)}</td><td class="note">${law}</td></tr>`,
  )
  .join('\n')}
  <tr class="hl"><td>합계</td><td>취득세 + 지방교육세 + 농어촌특별세</td><td class="val">1.1%</td><td class="val">${num(r.total)}</td><td class="note">85㎡를 넘으면 1.3%</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 6억원·전용 84㎡·1주택. <a href="${UP}acquisition-tax/">취득세 계산기</a>에 같은 값을 넣으면 세목별로 이 금액이 그대로 나옵니다.</p>`;
}

/** 6억~9억 구간 — 고정 세율이 아니라 가액에 따라 오르는 산식. */
function acqRateTable() {
  const prices = [600_000_000, 650_000_000, 700_000_000, 750_000_000, 800_000_000, 850_000_000, 900_000_000];
  const base = 6_000_000;
  const rows = prices.map((price) => {
    const r = acq({ price });
    const formula = `(${(price / 100_000_000).toFixed(2).replace(/\.?0+$/, '')} × 2/3 − 3)%`;
    const extra = r.acquisitionTax - base;
    return `<tr${price === 750_000_000 ? ' class="hl"' : ''}><td class="val">${eokwon(price)}</td><td class="note">${formula}</td><td class="val">${pct(r.rate, 3)}</td><td class="val">${num(r.acquisitionTax)}</td><td class="val">${extra === 0 ? '—' : `+${num(extra)}`}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>취득가액</th><th>산식</th><th>적용 세율</th><th>취득세</th><th>6억원보다 더</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 6억원에서 1%, 9억원에서 3%가 되도록 만든 1차식이라 6억원을 넘는 순간 세금이 두 배로 뛰지 않습니다. 6억 100만원은 취득세 ${num(acq({ price: 600_100_000 }).acquisitionTax)}, 9억 100만원은 ${num(acq({ price: 900_100_000 }).acquisitionTax)}입니다.</p>`;
}

/** 가격대별 총액 — 84㎡와 85㎡ 초과를 나란히 둔다. */
function acqPriceTable() {
  const prices = [300, 500, 600, 700, 800, 900, 1_200, 1_500].map((x) => x * 1_000_000);
  const rows = prices.map((price) => {
    const small = acq({ price, area: 84 });
    const big = acq({ price, area: 86 });
    return `<tr><td class="val">${eokwon(price)}</td><td class="val">${pct(small.rate, 3)}</td><td class="val">${num(small.acquisitionTax)}</td><td class="val">${num(small.localEducationTax)}</td><td class="val">${num(big.ruralTax)}</td><td class="val"><strong>${num(small.total)}</strong></td><td class="val">${num(big.total)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>취득가액</th><th>세율</th><th>취득세</th><th>지방교육세</th><th>농특세<br>(85㎡ 초과)</th><th>84㎡ 총액</th><th>85㎡ 초과 총액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 1주택·매매(유상거래). 84㎡는 농어촌특별세가 없고, 85㎡를 넘으면 취득가액의 0.2%가 더 붙습니다.</p>`;
}

/** 다주택 중과 — 8억원 한 건으로 비교. */
function acqMultiTable() {
  const price = 800_000_000;
  const cases = [
    { homes: 1, regulated: false, label: '1주택', note: '지역 무관 1~3%' },
    { homes: 2, regulated: false, label: '2주택 · 비조정', note: '일반세율' },
    { homes: 2, regulated: true, label: '2주택 · 조정', note: '중과 8%' },
    { homes: 3, regulated: false, label: '3주택 · 비조정', note: '중과 8%' },
    { homes: 3, regulated: true, label: '3주택 · 조정', note: '중과 12%' },
  ];
  const rows = cases.map(({ homes, regulated, label, note }) => {
    const r = acq({ price, homes, regulated });
    const big = acq({ price, area: 86, homes, regulated });
    return `<tr${regulated ? ' class="hl"' : ''}><td><strong>${label}</strong></td><td class="note">${note}</td><td class="val">${pct(r.rate, 2)}</td><td class="val">${num(r.acquisitionTax)}</td><td class="val">${num(r.localEducationTax)}</td><td class="val">${num(r.total)}</td><td class="val">${num(big.total)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>취득 후 주택 수</th><th>세율 구분</th><th>세율</th><th>취득세</th><th>지방교육세</th><th>총액 84㎡</th><th>총액 85㎡ 초과</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 취득가액 8억원. 중과되면 지방교육세는 취득세액의 10%가 아니라 취득가액의 0.4%로 고정되고, 농어촌특별세도 0.2%에서 0.6%(8% 중과)·1.0%(12% 중과)로 올라갑니다. 4주택 이상과 법인은 지역과 관계없이 12%입니다(계산기는 3주택까지 제공).</p>`;
}

/** 생애최초 감면 — 12억원 이하 84㎡, 한도 200만원. */
function acqFirstHomeTable() {
  const prices = [200, 250, 300, 500, 600, 700, 800, 900, 1_200].map((x) => x * 1_000_000);
  const rows = prices.map((price) => {
    const f = firstHome(price);
    return `<tr${price === 600_000_000 ? ' class="hl"' : ''}><td class="val">${eokwon(price)}</td><td class="val">${num(f.r.acquisitionTax)}</td><td class="val">${f.exempted ? '전액 면제' : `− ${num(f.relief)}`}</td><td class="val">${num(f.tax)}</td><td class="val">${num(f.education)}</td><td class="val"><strong>${num(f.total)}</strong></td><td class="val">− ${num(f.saved)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>취득가액</th><th>취득세(감면 전)</th><th>감면</th><th>감면 후 취득세</th><th>지방교육세</th><th>총 납부액</th><th>줄어드는 돈</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 1주택·전용 84㎡·매매. 2억원 이하에서는 취득세가 한도(200만원) 이하라 전액 면제되고, 이때는 감면율 100%로 보아 지방교육세도 함께 면제됩니다. 2억원을 넘으면 지방교육세는 감면 전과 같습니다.</p>`;
}

/** 85㎡를 넘는 생애최초 — 감면액의 20%가 농어촌특별세로 돌아온다. */
function acqFirstHomeRuralTable() {
  const prices = [600, 800, 1_200].map((x) => x * 1_000_000);
  const rows = prices.map((price) => {
    const s = firstHome(price, { area: 84 });
    const b = firstHome(price, { area: 101 });
    return `<tr><td class="val">${eokwon(price)}</td><td class="val">${num(s.total)}</td><td class="val">${num(b.r.ruralTax)}</td><td class="val">${num(b.relief * 0.2)}</td><td class="val">${num(b.rural)}</td><td class="val"><strong>${num(b.total)}</strong></td><td class="val">− ${num(b.saved)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>취득가액</th><th>84㎡ 총액</th><th>농특세 0.2%</th><th>감면액의 20%</th><th>농특세 합계</th><th>101㎡ 총액</th><th>줄어드는 돈</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 전용 85㎡를 넘으면 감면으로 아낀 200만원 가운데 40만원이 농어촌특별세로 다시 나가, 실제로 줄어드는 돈은 160만원입니다.</p>`;
}

const acquisitionGuide = {
  slug: 'apartment-acquisition-tax-2026',
  category: '세금·부동산',
  h1: '아파트 취득세 계산과 생애최초 감면',
  title:
    '아파트 취득세 계산 2026 — 6억·9억 세율과 생애최초 200만원 감면, 다주택 8%·12% 중과',
  description:
    '주택 취득세는 6억원 이하 1%, 6억~9억원 (가액 × 2/3 − 3)%, 9억원 초과 3%에 지방교육세 0.1~0.3%와 전용 85㎡ 초과 시 농어촌특별세 0.2%가 붙습니다. 가격대별 취득세·지방교육세·농어촌특별세 총액 표, 6억~9억 구간 산식과 경계 계산, 다주택 중과 8%·12%와 일시적 2주택 처분기한, 생애최초 주택 200만원(소형·인구감소지역 300만원) 감면 요건과 감면 후 납부액, 3년 내 매각 시 추징, 60일 신고·납부 기한까지 계산기와 같은 코드로 계산해 정리했습니다.',
  summary:
    '6억원과 9억원 사이는 고정 세율이 아닙니다. 가격대별 총액과 생애최초 200만원 감면 후 금액을 계산기와 같은 숫자로 정리했습니다.',
  keywords: [
    '아파트 취득세',
    '취득세 계산',
    '생애최초 취득세 감면',
    '취득세 6억 9억',
    '다주택 취득세 중과',
    '농어촌특별세 85제곱미터',
    '취득세 신고 60일',
  ],
  relatedGuides: ['one-house-capital-gains-exemption-2026', 'dsr-loan-limit-2026'],
  related: ['acquisition-tax', 'property-tax', 'transfer-tax', 'brokerage-fee'],
  faq: [
    {
      q: '6억원과 6억 100만원의 취득세가 크게 차이 나나요?',
      a: `아니요. 6억원 이하는 1%, 9억원을 넘으면 3%지만, 그 사이는 (취득가액 × 2/3 − 3)%로 가격에 따라 조금씩 올라갑니다. 6억원 취득세가 ${won(acq({ price: 600_000_000 }).acquisitionTax)}이고, 6억 100만원은 ${won(acq({ price: 600_100_000 }).acquisitionTax)}입니다. 차이는 ${won(acq({ price: 600_100_000 }).acquisitionTax - acq({ price: 600_000_000 }).acquisitionTax)}뿐입니다. 2020년 이전처럼 6억원을 넘는 순간 세율이 두 배로 뛰던 구조는 없어졌습니다.`,
    },
    {
      q: '84㎡ 아파트인데 농어촌특별세가 나왔습니다. 왜인가요?',
      a: `농어촌특별세는 전용면적 85㎡를 넘을 때만 붙습니다(농어촌특별세법 제4조 제11호). 84㎡는 국민주택 규모 이하라 비과세이고, 85㎡도 붙지 않습니다. 86㎡라면 6억원 기준 ${won(acq({ price: 600_000_000, area: 86 }).ruralTax)}이 붙습니다. 다만 수도권을 제외한 도시지역이 아닌 읍·면 지역은 100㎡까지 비과세라, 같은 90㎡라도 지역에 따라 갈립니다. 공급면적(24평·34평)이 아니라 전용면적으로 판단합니다.`,
    },
    {
      q: '생애최초면 취득세가 0원인가요?',
      a: `취득세만 0원이 되는 것은 2억원 이하 주택입니다. 그때는 취득세가 200만원 이하라 전액 면제되고 지방교육세도 함께 면제되어 정말 0원입니다. 2억원을 넘으면 취득세에서 200만원만 빠지고 지방교육세는 그대로 남습니다. 6억원 84㎡라면 취득세 ${won(firstHome(600_000_000).tax)}에 지방교육세 ${won(firstHome(600_000_000).education)}을 더해 ${won(firstHome(600_000_000).total)}입니다.`,
    },
    {
      q: '2주택이 되면 무조건 8%인가요?',
      a: `조정대상지역에서 2주택이 될 때 8%이고, 비조정지역 2주택은 1~3% 일반세율입니다. 3주택은 조정대상지역 12%, 비조정지역 8%입니다. 이사·학업·취업 때문에 잠깐 2주택이 된 경우(일시적 2주택)에는 종전 주택을 기한 안에 팔면 1주택으로 보아 일반세율을 적용합니다. 기한은 두 주택이 모두 조정대상지역이면 신규 주택 취득일부터 2년, 그 밖의 경우 3년입니다(지방세법 시행령 제28조의5, 2026년 10월 1일 이후 납세의무 성립분).`,
    },
    {
      q: '감면받은 집을 3년 안에 팔면 어떻게 되나요?',
      a: '감면받은 취득세를 다시 냅니다. 현행 조문은 취득일부터 3년 이내에 그 주택을 매각·증여하거나 임대 등 다른 용도로 사용하면 추징한다고 정합니다(지방세특례제한법 제36조의3 제4항). 배우자에게 지분을 넘기는 경우는 빠집니다. 세입자가 있는 집을 사서 임대인 지위를 승계했고 남은 임대차 기간이 1년 이내라면, 3년은 취득일이 아니라 임대차 만료일부터 셉니다.',
    },
    {
      q: '취득세는 언제까지 내야 하나요?',
      a: '취득한 날부터 60일 이내입니다(지방세법 제20조 제1항). 매매에서는 잔금을 치른 날이 취득일이고, 등기를 먼저 하면 등기 전까지 내야 합니다. 기한을 넘기면 무신고 가산세 20%(기한 후 1개월 안에 신고하면 10%)와 납부지연 가산세가 하루 0.022%씩 붙습니다. 위택스에서 신고하고 납부할 수 있습니다.',
    },
  ],
  body: () => `
<p class="lead">집을 살 때 준비할 돈은 집값과 중개수수료만이 아닙니다. 잔금을 치른 날부터 60일 안에 취득세를 신고·납부해야 하고, 그 취득세에는 지방교육세가 따라붙고 전용 85㎡를 넘는 집에는 농어촌특별세가 또 붙습니다. 6억원짜리 84㎡ 아파트를 1주택으로 사면 세 가지를 합쳐 ${eokwon(acq({ price: 600_000_000 }).total)}이고, 같은 6억원이라도 전용면적이 85㎡를 넘으면 ${eokwon(acq({ price: 600_000_000, area: 86 }).total)}입니다. 생애최초로 사는 집이라면 취득세에서 200만원을 빼 줍니다. 2026년 12월 13일 기준 법령(지방세법 법률 제21308호, 지방세특례제한법 법률 제21738호)과 <a href="${UP}acquisition-tax/">취득세 계산기</a>가 쓰는 같은 코드로 계산한 숫자로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#parts">취득세에 딸려 오는 세금 세 가지</a></li>
    <li><a href="#rate">1주택 세율 — 6억과 9억 사이는 산식</a></li>
    <li><a href="#price">가격대별 총액</a></li>
    <li><a href="#area">85㎡ 경계와 오피스텔</a></li>
    <li><a href="#multi">다주택 중과 8%·12%</a></li>
    <li><a href="#first">생애최초 200만원 감면</a></li>
    <li><a href="#limit">감면받아도 줄지 않는 세금</a></li>
    <li><a href="#file">신고·납부와 다음에 내는 세금</a></li>
  </ol>
</nav>

<h2 id="parts">1. 취득세에 딸려 오는 세금 세 가지</h2>
<p>취득세는 하나의 세금이 아니라 세목 셋이 한꺼번에 나오는 구조입니다. 취득세 신고서 한 장에 지방교육세와 농어촌특별세가 함께 적혀 나오기 때문에, 처음 집을 사는 사람은 고지서를 보고 &ldquo;이런 세금이 또 있었나&rdquo; 하게 됩니다.</p>
${acqPartsTable()}
<p>취득세는 취득가액에 세율을 곱합니다. 세율은 취득 후 세대가 몇 주택이 되는지, 그 주택이 조정대상지역인지에 따라 1%에서 12%까지 달라집니다. 지방교육세는 취득세율의 절반에 20%를 곱한 비율, 다시 말해 취득세액의 10%입니다. 중과세율이 적용되면 이 계산이 아니라 취득가액의 0.4%로 고정됩니다. 농어촌특별세는 전용 85㎡를 넘는 주택에만 붙고, 표준세율 2%로 계산한 취득세액의 10%이므로 취득가액의 0.2%가 됩니다.</p>

<h2 id="rate">2. 1주택 세율 — 6억과 9억 사이는 산식</h2>
<p>주택을 매매로 취득할 때의 표준세율은 지방세법 제11조 제1항 제8호에 있습니다. 6억원 이하는 1%, 9억원을 넘으면 3%입니다. 문제는 그 사이입니다. 2020년 이전에는 6억원을 넘는 순간 세율이 1%에서 2%로 뛰어 &ldquo;1원 차이로 수백만원&rdquo;이 생겼습니다. 지금은 그 구간을 <strong>(취득가액[억원] × 2/3 − 3)%</strong> 산식으로 바꿔, 6억원에서 1%, 9억원에서 3%가 되도록 매끄럽게 이어 놓았습니다.</p>
${acqRateTable()}
<p>계산해 보면 7억 5,000만원이 정확히 2%가 되는 지점입니다. 그 아래로는 1%대, 위로는 2%대이고, 9억원을 넘으면 다시 3% 고정입니다. 9억원과 9억 100만원의 취득세 차이는 ${won(acq({ price: 900_100_000 }).acquisitionTax - acq({ price: 900_000_000 }).acquisitionTax)}뿐입니다.</p>
<div class="callout">
  <strong>세율은 반올림해서 씁니다</strong>
  <p>법은 이 구간의 세율을 소수점 아래에서 반올림해 쓰도록 정하고 있습니다. 계산기는 세율을 0.001% 단위로 반영하므로, 반올림 자릿수에 따라 관할 구청 고지서와 2~3천원 차이가 날 수 있습니다. 금액이 크게 어긋난다면 세율이 아니라 <strong>주택 수나 전용면적</strong>을 먼저 확인하세요.</p>
</div>

<h2 id="price">3. 가격대별 총액</h2>
<p>1주택으로 사는 경우를 가격대별로 끝까지 계산했습니다. 세목을 나눠 두고 마지막 두 열에 84㎡와 85㎡ 초과 총액을 나란히 두었습니다.</p>
${acqPriceTable()}
<p>눈에 익혀 둘 숫자가 두 개입니다. <strong>84㎡는 취득가액의 1.1%(6억원 이하) 또는 3.3%(9억원 초과)</strong>, <strong>85㎡를 넘으면 각각 1.3%와 3.5%</strong>입니다. 6억원 이하 구간에서는 취득가액이 얼마든 부담률이 같습니다. 9억원을 넘으면 취득세율이 3%로 고정되어, 12억원이든 15억원이든 부담률이 3.3%로 같습니다.</p>

<h2 id="area">4. 85㎡ 경계와 오피스텔</h2>
<p>농어촌특별세를 가르는 것은 공급면적이 아니라 <strong>전용면적 85㎡</strong>입니다. 흔히 말하는 24평·34평은 공급면적이라 기준이 되지 않고, 등기부등본과 건축물대장의 전용면적을 봐야 합니다. 84㎡(전용 25평 남짓)는 국민주택 규모 이하로 농어촌특별세가 없고, 86㎡면 6억원 기준 ${won(acq({ price: 600_000_000, area: 86 }).ruralTax)}이 붙습니다. 취득세와는 별개 세목이라, 6억원 86㎡의 부담률은 1%가 아니라 1.3%가 됩니다.</p>
<p>예외가 하나 있습니다. 수도권을 제외한 도시지역이 아닌 읍·면 지역은 100㎡까지 국민주택 규모로 봅니다(농어촌특별세법 시행령 제4조 제5항). 지방의 넓은 단독주택을 살 때 해당됩니다. 반대로 오피스텔은 주택이 아니라 건축물로 보아 취득세 4%, 지방교육세 0.4%, 농어촌특별세 0.2%가 적용됩니다. 2억원 오피스텔이면 취득세만 800만원에 부대세를 더해 ${eokwon(200_000_000 * 0.046)}입니다. 건축물대장에 주택으로 올라 있지 않으면 1~3% 세율을 받을 수 없습니다.</p>
<div class="callout">
  <strong>84㎡와 85㎡ 사이</strong>
  <p>전용 85㎡ 이하는 비과세, 85㎡를 넘으면 과세입니다. 85㎡ 딱 맞는 집은 붙지 않습니다. 계약 전에 건축물대장의 전용면적을 숫자로 확인하세요. 같은 단지에서 84㎡와 86㎡가 섞여 있는 경우가 많습니다.</p>
</div>

<h2 id="multi">5. 다주택 중과 8%·12%</h2>
<p>취득세가 무서운 것은 다주택이 될 때입니다. 취득 후 세대 주택 수와 조정대상지역 여부로 세율이 정해집니다(지방세법 제13조의2).</p>
${acqMultiTable()}
<p>8억원 84㎡ 한 채를 사는데 1주택이면 ${eokwon(acq({ price: 800_000_000 }).total)}이지만, 조정대상지역 2주택이 되면 ${eokwon(acq({ price: 800_000_000, homes: 2, regulated: true }).total)}, 3주택이 되면 ${eokwon(acq({ price: 800_000_000, homes: 3, regulated: true }).total)}입니다. 같은 집인데 ${eokwon(acq({ price: 800_000_000, homes: 3, regulated: true }).total - acq({ price: 800_000_000, homes: 1 }).total)}이 더 나갑니다. 85㎡를 넘으면 농어촌특별세까지 올라 12% 중과에 1.0%가 붙어 13.4%가 됩니다.</p>
<h3>일시적 2주택 — 기한 안에 팔면 1주택으로 본다</h3>
<p>이사·학업·취업 때문에 새 집을 먼저 사고 종전 집을 나중에 파는 경우가 있습니다. 이때는 신규 주택에 중과세율을 적용하지 않고 1주택으로 봅니다(지방세법 시행령 제28조의5). 기한은 <strong>2026년 10월 1일 이후 납세의무가 성립하는 분부터, 두 주택이 모두 조정대상지역이면 신규 주택 취득일부터 2년, 그 밖의 경우는 3년</strong>입니다. 개정 전에 계약하고 계약금을 낸 사실이 증빙으로 확인되면 종전 3년이 적용되는 경과규정이 있습니다. 기한을 넘기면 중과세율과의 차액을 추가로 내야 합니다.</p>
<h3>주택 수는 세대 단위로 센다</h3>
<p>주택 수는 취득하는 사람과 주민등록표에 함께 있는 가족, 배우자를 합쳐 셉니다(지방세법 시행령 제28조의3). 배우자 명의 주택도 들어가고, 30세 미만 미혼 자녀는 따로 살아도 같은 세대로 봅니다. 분양권과 조합원입주권, 주거용 오피스텔도 주택 수에 포함됩니다(같은 영 제28조의4). 반대로 시가표준액이 수도권 1억원(비수도권 2억원) 이하인 주택은 중과 대상에서 빠집니다. 상속주택처럼 시행령이 따로 정한 주택도 있어, 주택 수 판단이 애매하면 계약 전에 관할 구청 세무과에 확인하는 편이 안전합니다. 2026년 12월 현재 조정대상지역 목록은 서울 25개 구와 경기 15곳이며, <a href="${UP}guides/one-house-capital-gains-exemption-2026/">1세대 1주택 양도세 글</a>에 정리해 두었습니다.</p>

<h2 id="first">6. 생애최초 200만원 감면</h2>
<p>본인과 배우자가 주택을 소유한 사실이 없고, 직접 살 목적으로 12억원 이하 주택을 매매로 사면 취득세를 줄여 줍니다(지방세특례제한법 제36조의3). 조건은 네 가지입니다. 대한민국 국민이고 미성년자가 아닐 것, 본인과 배우자가 주택을 가진 적이 없을 것, 본인이 거주할 목적일 것, 취득당시가액 12억원 이하 주택을 유상거래로 취득할 것(부담부증여 제외)입니다. <strong>소득 기준은 없습니다.</strong> 연봉이 높아도, 맞벌이여도 됩니다.</p>
<p>세율을 낮추는 방식이 아니라 <strong>산출된 취득세액에서 정해진 금액을 빼는</strong> 방식입니다. 산출세액이 한도 이하면 취득세를 면제하고, 한도를 넘으면 한도만큼 공제합니다. 적용 기한은 2028년 12월 31일 취득분까지입니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>한도</th><th>대상</th></tr></thead>
  <tbody>
    <tr><td class="val">300만원</td><td>전용 60㎡ 이하이면서 3억원(수도권 6억원) 이하인 <strong>아파트가 아닌</strong> 공동주택·도시형 생활주택, 같은 조건 다가구주택의 60㎡ 이하 호, 인구감소지역 주택(아파트 포함)</td></tr>
    <tr><td class="val">200만원</td><td>위에 해당하지 않는 12억원 이하 주택 — 아파트는 면적과 가격이 작아도 여기입니다</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">지방세특례제한법 제36조의3 제1항. 2026년 1월 1일부터 인구감소지역 주택의 한도가 200만원에서 300만원으로 올랐습니다. 인구감소지역은 행정안전부 고시(제2026-61호, 2026년 10월 19일)로 92개 시·군·구가 지정돼 있습니다.</p>
${acqFirstHomeTable()}
<p>표에서 가장 중요한 줄은 2억원입니다. 취득세가 200만원이라 한도와 같고, 그래서 전액 면제됩니다. 이때는 감면율 100%로 보아 지방교육세도 함께 면제되므로 정말로 0원입니다. 2억원을 넘으면 취득세에서 200만원만 빠지고 지방교육세는 그대로 남아, &ldquo;200만원 감면&rdquo;이 그대로 체감되지 않습니다. 6억원 84㎡라면 ${eokwon(firstHome(600_000_000).r.total)}이 ${eokwon(firstHome(600_000_000).total)}이 됩니다.</p>
<h3>같은 5억원, 59㎡ 아파트와 빌라는 다르다</h3>
<p>한도는 집값이 아니라 주택의 종류가 정합니다. 전용 59㎡ 아파트 5억원은 200만원 한도라 취득세 ${eokwon(firstHome(500_000_000).tax)}에 지방교육세 ${eokwon(firstHome(500_000_000).education)}을 더해 ${eokwon(firstHome(500_000_000).total)}입니다. 같은 5억원의 59㎡ 연립·다세대는 300만원 한도라 취득세 ${eokwon(firstHome(500_000_000, { limit: 3_000_000 }).tax)}에 지방교육세 ${eokwon(firstHome(500_000_000, { limit: 3_000_000 }).education)}을 더해 ${eokwon(firstHome(500_000_000, { limit: 3_000_000 }).total)}입니다. 100만원 차이입니다. 공동명의로 사도 한도가 두 배가 되지 않고, 그 주택의 총 감면액이 200만원(300만원 대상은 300만원)을 넘을 수 없습니다.</p>
<h3>받은 뒤 3년 — 지키지 않으면 토해낸다</h3>
<p>감면은 조건부입니다. 취득일부터 <strong>3년 이내에 그 주택을 매각·증여하거나 임대 등 다른 용도로 사용하면 감면받은 취득세를 추징</strong>합니다(같은 조 제4항). 배우자에게 지분을 매각·증여하는 경우는 빠집니다. 세입자가 있는 집을 사서 임대인 지위를 승계했고 남은 임대차 기간이 1년 이내라면, 3년은 취득일이 아니라 임대차 만료일부터 셉니다.</p>
<p>2025년 12월 31일 개정으로 요건이 완화됐습니다. 예전에는 3개월 안에 전입하지 않거나 3년 이상 상시 거주하지 않으면 추징했지만, 이제는 3년 안에 팔거나 세 놓는 경우만 봅니다. 다만 &ldquo;본인이 거주할 목적&rdquo;이라는 요건 자체는 그대로이므로, 전세를 끼고 사는 갭투자 방식으로는 감면을 받을 수 없습니다.</p>
<div class="callout">
  <strong>2027년에 바뀔 수 있습니다</strong>
  <p>정부는 2026년 8월 26일 개편안에서 주거용 오피스텔을 감면 대상에 넣고, 40세 미만 청년의 한도를 300만원으로 올리며, 소형주택을 처분한 뒤 다시 살 때 한 번 더 감면하는 방안을 내놓았습니다. 2026년 12월 13일 현재 국회 심사 중이라 확정되지 않았습니다. 지금 사는 집에는 현행 기준이 적용됩니다.</p>
</div>

<h2 id="limit">7. 감면받아도 줄지 않는 세금</h2>
<p>감면은 취득세 한 세목에만 적용됩니다. 지방교육세는 감면 전 취득세를 기준으로 계산되므로 그대로 남습니다. 전용 85㎡를 넘는 집은 한 가지가 더 있습니다. 감면받은 세액의 20%가 농어촌특별세로 다시 붙습니다(농어촌특별세법 제5조 제1항 제1호). 200만원을 감면받으면 40만원을 따로 내는 셈입니다.</p>
${acqFirstHomeRuralTable()}
<p>그래서 85㎡를 넘는 집의 생애최초 감면은 &ldquo;200만원 이득&rdquo;이 아니라 <strong>160만원 이득</strong>입니다. 85㎡ 이하라면 두 몫 모두 비과세이므로(같은 법 제4조 제9호·제11호) 감면액이 그대로 남습니다. 감면을 받을지 결정할 때 전용면적을 함께 보는 이유입니다.</p>

<h2 id="file">8. 신고·납부와 다음에 내는 세금</h2>
<p>취득세는 취득한 날부터 <strong>60일 이내</strong>에 신고·납부합니다(지방세법 제20조 제1항). 매매에서는 잔금을 치른 날이 취득일이고, 잔금 전에 등기를 먼저 넘겼다면 등기 접수일까지 내야 합니다. 상속은 상속개시일이 속한 달의 말일부터 6개월입니다. 기한을 넘기면 무신고 가산세 20%(기한 후 1개월 안에 신고하면 10%), 과소신고 10%, 납부지연 가산세 하루 0.022%가 붙습니다.</p>
<p>신고는 위택스에서 하거나 잔금일이 정해지면 관할 구청에 문의해 준비할 수 있습니다. 취득세를 내야 등기를 넘길 수 있으므로, 잔금일과 등기일 사이에 며칠 여유를 두는 편이 좋습니다. 취득세를 냈다고 끝이 아닙니다. 보유하는 동안 매년 7월과 9월에 재산세를 절반씩 내고, 1세대 1주택자는 공시가격 9억원 이하일 때 표준세율보다 0.05%포인트 낮은 특례세율을 적용받습니다. 이 특례의 일몰이 2026년 12월 31일이라 연장 여부를 국회가 심사 중입니다. <a href="${UP}property-tax/">재산세 계산기</a>와 <a href="${UP}brokerage-fee/">중개수수료 계산기</a>로 함께 확인해 두면 잔금 당일 필요한 돈이 정리됩니다.</p>
<ul class="notes">
  <li><strong>취득가액</strong> — 유상거래는 실지거래가액(매매가)이 과세표준입니다. 시가표준액(공시가격)이 아닙니다.</li>
  <li><strong>증여·상속</strong> — 세율이 다릅니다. 증여 3.5%(조정대상지역 공시가격 3억원 이상은 12%), 상속 2.8%입니다. 이 글과 계산기는 매매 기준입니다.</li>
  <li><strong>지분 취득</strong> — 지분으로 사도 전체 주택 가액으로 세율을 정한 뒤 지분만큼 냅니다(지방세법 제11조 제1항 제8호 후단).</li>
  <li><strong>분양권</strong> — 준공 뒤 취득할 때 다시 취득세를 냅니다. 분양권 상태에서는 취득세가 없지만 주택 수에는 들어갑니다.</li>
</ul>
<ol class="checklist">
  <li>
    <strong>취득 후 세대 주택 수가 몇인가</strong>
    <p>배우자·자녀 명의와 분양권·입주권·주거용 오피스텔까지 셉니다. 여기서 1주택과 2주택이 갈리고, 8% 중과가 붙느냐가 결정됩니다.</p>
  </li>
  <li>
    <strong>그 주택이 조정대상지역인가</strong>
    <p>2주택 중과는 조정대상지역에만 붙습니다. 계약 전에 국토교통부 공고로 해당 구·시가 목록에 있는지 확인하세요. 계약금을 낸 날이 지정 고시일 전이면 지정 전 취득으로 봅니다.</p>
  </li>
  <li>
    <strong>전용면적이 85㎡를 넘는가</strong>
    <p>넘으면 농어촌특별세 0.2%가 붙고, 생애최초 감면을 받으면 감면액의 20%가 다시 나갑니다. 건축물대장의 전용면적으로 확인하세요.</p>
  </li>
  <li>
    <strong>생애최초 요건에 맞는가</strong>
    <p>본인과 배우자가 주택을 가진 적이 없어야 하고, 12억원 이하면 됩니다. 소득 기준은 없습니다. 과거 보유 이력이 있으면 대상이 아니므로, 무주택으로 봐 주는 예외(상속 지분 처분, 20㎡ 이하 주택 등)에 해당하는지 구청에 문의하세요.</p>
  </li>
  <li>
    <strong>한도가 200만원인지 300만원인지</strong>
    <p>아파트는 200만원입니다. 전용 60㎡ 이하 비아파트·도시형 생활주택, 인구감소지역 주택만 300만원입니다.</p>
  </li>
  <li>
    <strong>3년 안에 팔거나 세 놓을 계획이 있는가</strong>
    <p>있다면 감면을 받아도 추징됩니다. 임대를 계획하고 있다면 감면 없이 계산하는 편이 안전합니다.</p>
  </li>
  <li>
    <strong>잔금일과 신고 기한을 달력에 적었는가</strong>
    <p>잔금일부터 60일, 등기를 먼저 하면 등기 전까지입니다. 잔금일에 취득세를 함께 준비해 두면 등기 일정이 밀리지 않습니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 집으로 취득세 계산하기</strong>
    <p>취득가액과 전용면적, 취득 후 주택 수, 조정대상지역 여부를 넣으면 취득세·지방교육세·농어촌특별세와 세율이 정해진 과정을 한 줄씩 보여줍니다. 생애최초 감면은 계산기 아래 안내를 보고 그만큼 빼면 됩니다. 85㎡ 경계와 다주택 중과도 같은 화면에서 비교할 수 있습니다.</p>
  </div>
  <a class="btn" href="${UP}acquisition-tax/">취득세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}acquisition-tax/">취득세 계산기</a>
  <a href="${UP}property-tax/">재산세 계산기</a>
  <a href="${UP}transfer-tax/">양도소득세 계산기</a>
  <a href="${UP}brokerage-fee/">중개수수료 계산기</a>
</div>
`,
};

/**
 * 실업급여 가이드 — 표와 본문 숫자는 전부 computeUnemployment·benefitDays 로 뽑는다.
 * 계산기(/unemployment/)가 쓰는 함수와 같으므로 상·하한액이 바뀌면 글도 함께 움직인다.
 */

/** 계산기와 같은 함수를 부르는 짧은 이름 — 인자는 계산기 입력과 같다. */
const unemp = (dailyAverageWage, age = 35, insuredYears = 4) =>
  computeUnemployment({ dailyAverageWage, age, insuredYears });

/** 2026년 상한·하한이 실제로 적용되는 1일 금액 — 엔진 결과에서 가져온다. */
const UNEMP_FLOOR = unemp(100_000).dailyBenefit; // 66,048원
const UNEMP_CEIL = unemp(200_000).dailyBenefit; // 68,100원
/** 하한·상한이 걸리기 시작하는 1일 평균임금 (하한 ÷ 60%, 상한 ÷ 60%). */
const FLOOR_EDGE_WAGE = UNEMP_FLOOR / UNEMPLOYMENT_BENEFIT.rateOfAverageWage; // 110,080원
const CEIL_EDGE_WAGE = UNEMP_CEIL / UNEMPLOYMENT_BENEFIT.rateOfAverageWage; // 113,500원
/** 그 경계를 퇴직 전 3개월 임금으로 환산한 값 — 92일 기준. */
const FLOOR_EDGE_3M = Math.round(FLOOR_EDGE_WAGE * 92);
const CEIL_EDGE_3M = Math.round(CEIL_EDGE_WAGE * 92);
/** 만원 단위로 끊어 읽되 원 단위까지 남긴다 — 10,127,360원은 '1,012만 7,360원'. */
const manwonWon = (n) => {
  const v = Math.round(n);
  const man = Math.floor(v / 10_000);
  const rest = v % 10_000;
  return rest > 0 ? `${num(man)}만 ${num(rest)}원` : `${num(man)}만원`;
};

/** 1일 평균임금이 어디에 걸리는지 — 하한·상한·60% 그대로. */
function unemploymentBand(r) {
  if (r.hitFloor) return '하한 적용';
  if (r.hitCeiling) return '상한 적용';
  return '60% 그대로';
}

/** 1일 평균임금 계단 — 66,048원과 68,100원 사이가 얼마나 좁은지 보여준다. */
function unempWageTable() {
  const wages = [80_000, 100_000, 105_000, Math.round(FLOOR_EDGE_WAGE), Math.round(CEIL_EDGE_WAGE), 130_000, 200_000];
  const rows = wages.map((wage) => {
    const r = unemp(wage);
    const edge = wage === Math.round(FLOOR_EDGE_WAGE) || wage === Math.round(CEIL_EDGE_WAGE);
    return `<tr${edge ? ' class="hl"' : ''}><td class="val">${num(wage)}</td><td class="val">${num(r.raw)}</td><td class="val"><strong>${num(r.dailyBenefit)}</strong></td><td class="note">${unemploymentBand(r)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>1일 평균임금</th><th>60%</th><th>1일 구직급여</th><th>어디에 걸렸나</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년 1월 1일 이후 이직자, 하루 8시간 기준. 상한 ${num(UNEMP_CEIL)}원·하한 ${num(UNEMP_FLOOR)}원 사이 폭은 ${num(UNEMP_CEIL - UNEMP_FLOOR)}원입니다.</p>`;
}

/** 퇴직 전 3개월 임금에서 1일 급여까지 — 사람들이 실제로 들고 오는 숫자로 시작한다. */
function unempThreeMonthTable() {
  const totals = [6_000_000, 9_000_000, 10_000_000, FLOOR_EDGE_3M, 10_250_000, CEIL_EDGE_3M, 15_000_000];
  const rows = totals.map((total) => {
    const avg = Math.round(total / 92);
    const r = unemp(avg);
    const edge = total === FLOOR_EDGE_3M || total === CEIL_EDGE_3M;
    return `<tr${edge ? ' class="hl"' : ''}><td class="val">${num(total)}</td><td class="val">${num(avg)}</td><td class="val">${num(r.raw)}</td><td class="val"><strong>${num(r.dailyBenefit)}</strong></td><td class="val">${num(r.monthlyBenefit)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>3개월 임금 총액</th><th>1일 평균임금</th><th>60%</th><th>1일 구직급여</th><th>월 환산(30일)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 3개월을 92일로 나눴습니다. 상여금·연차수당은 연간 지급액의 3/12을 더해 총액에 넣습니다. 같은 조건으로 <a href="${UP}unemployment/">실업급여 계산기</a>에서 직접 바꿔 볼 수 있습니다.</p>`;
}

/** 소정급여일수 — 나이 두 줄 × 가입기간 다섯 칸. */
function unempDaysTable() {
  const years = [0.5, 2, 4, 7, 12];
  const row = (age, label) =>
    `<tr><td>${label}</td>${years
      .map((y) => `<td class="val">${benefitDays(age, y)}일</td>`)
      .join('')}</tr>`;
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>이직일 현재 나이</th><th>1년 미만</th><th>1~3년</th><th>3~5년</th><th>5~10년</th><th>10년 이상</th></tr></thead>
  <tbody>
${row(35, '50세 미만')}
${row(52, '50세 이상·장애인')}
  </tbody>
</table>
</div>
<p class="table-note">고용보험법 별표 1. 2019년 10월 1일 이후 이직자 기준이고, 장애인은 나이와 관계없이 50세 이상 줄을 씁니다.</p>`;
}

/** 받는 날별 총액 — 하한과 상한 두 줄이면 2026년의 폭이 다 보인다. */
function unempTotalTable() {
  const rows = [120, 150, 180, 210, 240, 270].map(
    (days) =>
      `<tr${days === 180 ? ' class="hl"' : ''}><td class="val">${days}일</td><td class="val">${num(UNEMP_FLOOR * days)}</td><td class="val">${num(UNEMP_CEIL * days)}</td><td class="val">${num(UNEMP_CEIL * days - UNEMP_FLOOR * days)}</td></tr>`,
  );
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>소정급여일수</th><th>하한 ${num(UNEMP_FLOOR)}원</th><th>상한 ${num(UNEMP_CEIL)}원</th><th>차이</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 하루 8시간 기준 전일제. 한 달(30일)로 환산하면 ${num(UNEMP_FLOOR * 30)}~${num(UNEMP_CEIL * 30)}원입니다.</p>`;
}

/** 나이·가입기간이 총액을 얼마나 바꾸는지 — 같은 4년이라도 나이에서 갈린다. */
function unempCaseTable() {
  const cases = [
    [29, 2, '29세 · 2년'],
    [35, 4, '35세 · 4년'],
    [45, 8, '45세 · 8년'],
    [52, 12, '52세 · 12년'],
    [58, 3, '58세 · 3년'],
  ];
  const rows = cases.map(([age, years, label]) => {
    const days = benefitDays(age, years);
    return `<tr><td>${label}</td><td class="val">${days}일</td><td class="val"><strong>${num(UNEMP_FLOOR * days)}</strong></td><td class="val">${num(UNEMP_CEIL * days)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>퇴사 당시 나이·가입기간</th><th>받는 날</th><th>하한 기준 총액</th><th>상한 기준 총액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 가입기간은 이전 직장까지 합산한 피보험기간입니다.</p>`;
}

/** 조기재취업수당 — 남은 일수의 절반에 일액을 곱한다. */
function unempEarlyTable() {
  const rows = [60, 75, 90, 105, 120, 135, 180, 240].map(
    (days) =>
      `<tr${days === 120 ? ' class="hl"' : ''}><td class="val">${days}일</td><td class="val">${num(UNEMP_FLOOR * days / 2)}</td><td class="val">${num(UNEMP_CEIL * days / 2)}</td></tr>`,
  );
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>재취업 전날 남은 일수</th><th>하한 일액 기준</th><th>상한 일액 기준</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 구직급여일액 × 남은 일수 × 1/2 (고용보험법 제64조 제3항, 시행령 제85조). 남은 일수는 소정급여일수의 1/2 이상이어야 합니다.</p>`;
}

const unemploymentGuide = {
  slug: 'unemployment-benefit-conditions-2026',
  category: '급여·노동',
  h1: '실업급여 하루 68,100원 받는 조건',
  title:
    '실업급여 하루 68,100원 받는 조건 — 2026 수급 조건 180일·비자발적 이직, 120~270일 총액',
  description:
    '실업급여(구직급여)는 이직 전 18개월 중 피보험단위기간 180일 이상과 비자발적 이직 등 네 가지 요건을 모두 채워야 받습니다. 2026년 1일 상한 68,100원·하한 66,048원, 퇴직 전 3개월 임금별 1일 지급액, 나이·가입기간별 소정급여일수 120~270일과 총액, 자발적 퇴사도 인정되는 정당한 사유, 신청·실업인정 절차, 수급 중 아르바이트 신고, 조기재취업수당, 2027년 하한 역전과 주 6일 지급 개편까지 계산기와 같은 코드로 계산해 정리했습니다.',
  summary:
    '2026년에는 상·하한 차이가 2,052원뿐입니다. 내 1일 지급액과 받는 날(120~270일), 총액을 계산기와 같은 숫자로 정리했습니다.',
  // 노동 안내 글이라 기본(세무) 디스클레이머 대신 수급 판정 안내를 쓴다.
  disclaimer:
    '이 글의 2026년 요율·한도는 2026년 제도 기준이며, 2027년 1월 1일 이후 이직자 금액은 2027-01-02 다시 확인했습니다(고용보험법 시행령 제68조, 대통령령 제37052호). 계산 결과와 글의 숫자는 참고용으로, 법률 자문이 아닙니다. 수급자격과 실제 지급액은 이직 사유·피보험기간·임금 내역을 따져 관할 고용센터가 결정하므로, 신청 전에 고용센터(1350)에 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '실업급여 수급 조건',
    '실업급여 계산',
    '구직급여 180일',
    '실업급여 2026 상한액',
    '실업급여 소정급여일수',
    '자발적 퇴사 실업급여',
    '조기재취업수당',
  ],
  relatedGuides: [
    'severance-retirement-tax-irp-2026',
    'salary-take-home-pay-2026',
    'four-insurance-rates-2026-2027',
  ],
  related: ['unemployment', 'severance', 'salary', 'four-insurance'],
  faq: [
    {
      q: '6개월을 다녔는데 180일이 안 된다고 합니다. 왜인가요?',
      a: `피보험단위기간은 달력 날짜가 아니라 보수 지급의 기초가 된 날을 세기 때문입니다(고용보험법 제41조). 주 5일제라면 일한 5일과 유급 주휴일 1일이 들어가고 무급휴무일은 빠져, 한 주에 6일씩 쌓입니다. 6개월이면 180일에 살짝 못 미치는 경우가 많아, 실제로는 7개월가량 다녀야 채워집니다. 정확한 일수는 고용24나 관할 고용센터에서 확인할 수 있습니다.`,
    },
    {
      q: '권고사직으로 그만뒀는데 회사가 이직확인서를 안 줍니다.',
      a: '근로자가 요청하면 사업주는 10일 이내에 이직확인서를 발급해야 합니다. 회사가 상실신고 자체를 하지 않으면 수급자격 신청이 진행되지 않으니, 고용산재보험 토탈서비스에서 상실신고 내역을 먼저 확인하고, 없으면 관할 고용센터에 사실을 알리세요. 고용센터가 사업주에게 제출을 요구하고, 그래도 응하지 않으면 직권으로 처리합니다.',
    },
    {
      q: '자진퇴사인데 실업급여를 받을 수 있나요?',
      a: `원칙적으로는 받지 못합니다. 다만 고용보험법 시행규칙 별표2가 정한 정당한 이직 사유에 해당하고 객관적으로 입증되면 인정됩니다. 임금의 3할 이상을 1년 안에 2개월 이상 받지 못한 경우, 근로조건이 2할 이상 나빠진 상태가 2개월 이상 이어진 경우, 통근 왕복 3시간 이상, 의사 소견이 있는 질병·부상, 직장 내 괴롭힘·성희롱, 육아·출산 때문에 휴직을 허용받지 못한 경우 등입니다. 사직서에 사유를 사실대로 적고 급여명세서·통장 내역·진단서 같은 자료를 남겨 두는 것이 결정적입니다.`,
    },
    {
      q: '수급 중에 하루 아르바이트를 하면 실업급여가 끊기나요?',
      a: `짧게 일한 것만으로 수급이 끝나지는 않지만, 금액과 관계없이 실업인정일에 근로 사실과 소득을 신고해야 합니다. 한 달 60시간(주 15시간) 이상이거나 3개월 이상 계속 일하면 취업으로 보아 그 전날까지의 급여만 지급되고, 그보다 짧으면 일한 날만 빼고 지급됩니다. 신고하지 않고 받으면 부정수급으로 받은 금액을 반환하고 추가 징수를 당할 수 있습니다(고용보험법 제61조·제62조).`,
    },
    {
      q: '실업급여를 받는 동안 국민연금은 어떻게 되나요?',
      a: `실업크레딧으로 국민연금 보험료의 75%를 국가가 지원합니다(고용보험법 제55조의2). 인정소득은 실직 전 3개월 평균소득의 절반(최대 70만원)이고, 본인은 보험료의 25%만 냅니다. 생애 12개월까지 지원되고, 소정급여일수가 끝나는 달의 다음 달 15일까지 신청해야 합니다. 재산세 과세표준 합계 6억원 초과나 종합소득 1,680만원 초과면 제외됩니다.`,
    },
    {
      q: '2027년에 퇴사하면 금액이 달라지나요?',
      a: `달라집니다. 2027년 1월 1일 이후 이직자(마지막 근무일 기준)는 2027년 최저임금 10,700원으로 계산한 하한액이 ${won(10_700 * 8 * 0.8)}이고, 상한액은 기초일액 상한(10,700원 × 8시간 × 1.374 = 117,614.4원)의 60%인 70,568.64원을 원 단위로 절사한 <strong>약 ${won(70_568)}</strong>입니다(고용보험법 시행령 제68조, 대통령령 제37052호, 2026.12.31 공포·2027.1.1 시행). 2026년 12월 31일 이전 이직자는 2027년에 신청해도 종전 ${won(UNEMP_FLOOR)}~${won(UNEMP_CEIL)}이 적용됩니다(부칙 제2조).`,
    },
  ],
  body: () => `
<p class="lead">회사를 그만두면 가장 먼저 궁금한 것이 &ldquo;실업급여를 얼마나, 며칠 받나&rdquo;입니다. 2026년 12월 14일 기준으로 하루 금액은 <strong>${won(UNEMP_FLOOR)}에서 ${won(UNEMP_CEIL)} 사이</strong>이고, 받는 날은 퇴사 당시 나이와 고용보험 가입기간에 따라 <strong>120~270일</strong>입니다. 두 금액의 차이가 ${num(UNEMP_CEIL - UNEMP_FLOOR)}원뿐이라, 퇴직 전 3개월 임금이 ${manwonWon(FLOOR_EDGE_3M)}을 넘으면 상한이, 그 아래면 하한이 적용됩니다. 2026년에는 월급이 얼마였는지보다 <strong>며칠 받는지</strong>가 총액을 정합니다. 그래서 총액이 ${manwonWon(UNEMP_FLOOR * 120)}에서 ${manwonWon(UNEMP_CEIL * 270)}까지 벌어집니다. 2026년 12월 14일 기준 법령(고용보험법·시행령·시행규칙)과 <a href="${UP}unemployment/">실업급여 계산기</a>가 쓰는 같은 코드로 계산한 숫자로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#require">수급 요건 네 가지 — 180일은 6개월이 아니다</a></li>
    <li><a href="#voluntary">자발적으로 그만둬도 받는 경우</a></li>
    <li><a href="#amount">하루 얼마 — 66,048원과 68,100원 사이</a></li>
    <li><a href="#days">며칠 받나 — 나이와 가입기간</a></li>
    <li><a href="#total">총 얼마 — 받는 날이 총액을 정한다</a></li>
    <li><a href="#apply">신청부터 실업인정까지</a></li>
    <li><a href="#side">수급 중 아르바이트 — 금액과 상관없이 신고</a></li>
    <li><a href="#early">조기재취업수당 — 남은 절반의 절반</a></li>
    <li><a href="#change">2027년에 달라지는 것</a></li>
    <li><a href="#trap">놓치기 쉬운 것</a></li>
  </ol>
</nav>

<h2 id="require">1. 수급 요건 네 가지 — 180일은 6개월이 아니다</h2>
<p>구직급여(실업급여)를 받으려면 고용보험법 제40조 제1항이 정한 네 가지를 모두 채워야 합니다. 하나라도 빠지면 계산기 숫자는 의미가 없으니, 금액보다 이 요건부터 확인하세요.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>요건</th><th>내용</th><th>근거</th></tr></thead>
  <tbody>
    <tr><td>피보험단위기간</td><td>이직일 이전 18개월 동안 보수를 받은 것으로 보는 날이 통산 <strong>180일 이상</strong></td><td class="note">법 제40조 제1항 제1호·제41조</td></tr>
    <tr><td>실업 상태</td><td>근로의 의사와 능력이 있는데 취업하지 못한 상태</td><td class="note">법 제40조 제1항 제2호</td></tr>
    <tr><td>이직 사유</td><td>수급자격 제한 사유(자발적 이직·중대한 귀책사유 해고)에 해당하지 않을 것</td><td class="note">법 제40조 제1항 제3호·제58조</td></tr>
    <tr><td>재취업 노력</td><td>재취업을 위한 노력을 적극적으로 할 것</td><td class="note">법 제40조 제1항 제4호</td></tr>
  </tbody>
</table>
</div>
<p>가장 많이 걸리는 곳이 첫 번째입니다. 피보험단위기간은 달력 날짜가 아니라 <strong>보수 지급의 기초가 된 날</strong>을 세므로(제41조), 주 5일제 직장이라면 일한 5일과 유급 주휴일 1일이 들어가고 무급휴무일(보통 토요일)은 빠집니다. 한 주에 7일이 아니라 6일씩 쌓이니 6개월을 다녀도 180일에 못 미치는 일이 생깁니다. 넉넉히 7개월은 다녀야 채워지는 경우가 많습니다.</p>
<p>기준기간은 마지막 이직일 이전 18개월입니다. 예술인은 24개월 중 9개월, 노무제공자는 24개월 중 12개월로 따로 정합니다(고용보험법 시행령). 일용근로자는 수급자격 인정 신청일이 속한 달의 직전 달 초일부터 신청일까지 근로일수가 그 기간 총일수의 3분의 1 미만이면 인정됩니다. 내 피보험단위기간은 고용24나 관할 고용센터에서 확인하는 것이 정확합니다.</p>

<h2 id="voluntary">2. 자발적으로 그만둬도 받는 경우</h2>
<p>원칙은 자기 사정으로 그만두면 받지 못합니다. 다만 고용보험법 시행규칙 별표2가 정한 &ldquo;수급자격이 제한되지 않는 정당한 이직 사유&rdquo;에 해당하고 객관적으로 입증되면 자발적 퇴사라도 인정됩니다. 실무에서 자주 인정되는 것들은 이렇습니다.</p>
<ul class="notes">
  <li><strong>임금체불</strong> — 1년 안에 2개월 이상, 임금의 3할 이상을 받지 못한 경우(지급 지연 포함).</li>
  <li><strong>근로조건 저하</strong> — 채용 때보다 실제 근로조건이 2할 이상 낮아진 상태가 1년 안에 2개월 이상 이어진 경우.</li>
  <li><strong>법 위반 상태</strong> — 최저임금에 못 미치는 임금, 연장근로 한도(주 12시간) 위반, 휴업으로 평균임금의 70% 미만을 받은 경우.</li>
  <li><strong>통근 곤란</strong> — 사업장 이전·전근·배우자와의 동거를 위한 이사 등으로 통상 교통수단 기준 왕복 3시간 이상이 된 경우.</li>
  <li><strong>질병·부상</strong> — 의사 소견으로 업무 수행이 어렵고, 사업주가 직무 전환이나 병가를 허용하지 않은 경우.</li>
  <li><strong>임신·출산·육아</strong> — 만 8세 이하 또는 초등학교 2학년 이하 자녀의 육아, 병역 의무 등으로 휴가·휴직을 허용받지 못한 경우.</li>
  <li><strong>직장 내 괴롭힘·성희롱</strong> — 사업장이나 노동지청 신고로 사실이 인정된 경우.</li>
  <li><strong>비자발적 사유</strong> — 계약기간 만료, 정년, 권고사직, 정리해고, 사업 양도·합병, 도산·폐업.</li>
</ul>
<p>반대로 중대한 귀책사유로 해고되면 받지 못합니다. 금고 이상의 형이 확정된 경우, 공금 횡령·회사 기밀 누설로 회사에 큰 손해를 끼친 경우, 정당한 사유 없이 장기간 무단 결근한 경우입니다. 계약직이라도 회사가 재계약을 원했는데 본인이 거절했다면 &ldquo;계약 만료&rdquo;로 인정되지 않습니다.</p>
<div class="callout">
  <strong>사직서에 뭐라고 쓸지가 결과를 바꾼다</strong>
  <p>이직 사유는 사직서와 이직확인서에 적힌 내용을 기준으로 판단합니다. 임금체불이나 괴롭힘 때문에 그만두면서 &ldquo;개인 사정&rdquo;으로 사직서를 내면 나중에 증빙으로 뒤집기 어렵습니다. 그만두기 전에 사유를 사실대로 적고, 급여명세서·통장 내역·진단서·신고 접수증 같은 자료를 모아 두세요.</p>
</div>

<h2 id="amount">3. 하루 얼마 — 66,048원과 68,100원 사이</h2>
<p>1일 구직급여액은 <strong>기초일액의 60%</strong>입니다(고용보험법 제46조 제1항 제1호). 기초일액은 이직 전 3개월 평균임금이고, 평균임금이 통상임금보다 적으면 통상임금을 씁니다(제45조 제2항). 여기에 위아래 한도가 붙습니다.</p>
<ul>
  <li><strong>상한</strong> — 기초일액이 ${num(CEIL_EDGE_WAGE)}원을 넘으면 ${num(CEIL_EDGE_WAGE)}원으로 깎고, 그 60%인 ${won(UNEMP_CEIL)}이 1일 상한입니다(제45조 제5항, 시행령 제68조 제1항). 2019년 이후 7년 만에 66,000원에서 올랐습니다.</li>
  <li><strong>하한</strong> — 최저임금 × 1일 소정근로시간 × 80%입니다. 2026년 최저임금 10,320원, 하루 8시간이면 ${won(UNEMP_FLOOR)}입니다(제45조 제4항, 제46조). 하루 4시간 근무자라면 하한도 절반인 33,024원으로 내려갑니다.</li>
</ul>
${unempWageTable()}
<p>표의 두 경계를 외워 두면 계산기를 켜지 않아도 됩니다. 1일 평균임금이 ${num(FLOOR_EDGE_WAGE)}원이면 60%가 정확히 하한과 같아지고, ${num(CEIL_EDGE_WAGE)}원을 넘으면 상한입니다. 그 사이 폭이 ${num(CEIL_EDGE_WAGE - FLOOR_EDGE_WAGE)}원뿐입니다.</p>
<p>그래서 퇴직 전 3개월 임금으로 보면 더 단순해집니다(3개월 92일 기준).</p>
${unempThreeMonthTable()}
<p>경계는 3개월 임금 <strong>${manwonWon(FLOOR_EDGE_3M)}</strong>과 <strong>${manwonWon(CEIL_EDGE_3M)}</strong>입니다. 그 아래면 하한, 그 위면 상한이고, ${manwonWon(CEIL_EDGE_3M - FLOOR_EDGE_3M)} 남짓 구간에서만 60%가 그대로 적용됩니다. 상한이 오른 만큼 최저임금 연동 하한도 함께 올라 두 값이 거의 붙어 버린 결과입니다.</p>
<div class="callout">
  <strong>상여금과 연차수당도 평균임금에 들어간다</strong>
  <p>평균임금은 퇴직 전 3개월 임금 총액을 그 기간 일수로 나눈 값이고, 상여금과 연차수당은 연간 지급액의 3/12을 더합니다. 다만 &ldquo;퇴직으로 발생한 연차수당&rdquo;은 빠집니다. 퇴직금과 같은 규칙이라 <a href="${UP}severance/">퇴직금 계산기</a>에서 평균임금을 먼저 확인해 두면 여기에 그대로 넣을 수 있습니다.</p>
</div>

<h2 id="days">4. 며칠 받나 — 나이와 가입기간</h2>
<p>받는 날(소정급여일수)은 이직일 현재 만 나이와 고용보험 가입기간(피보험기간)으로 정해집니다(고용보험법 제50조 제1항, 별표 1).</p>
${unempDaysTable()}
<p>만 50세 이상이거나 장애인(장애인고용촉진법 제2조)이면 한 단계 위 일수가 적용됩니다. 가입기간은 이번 직장만 세는 것이 아니라, 이전 직장에서 피보험자격을 잃은 날부터 3년 안에 다시 들어왔다면 그 기간도 합칩니다(제50조 제4항). 다만 이전 직장에서 구직급여를 이미 받았다면 그 기간은 빠집니다.</p>
<p>실무에서 가장 많이 갈리는 곳이 &ldquo;1년 이상 3년 미만&rdquo; 경계입니다. 11개월을 다닌 사람과 12개월을 채운 사람이 150일과 180일로 갈리기 때문입니다. 하한 기준으로 ${manwonWon(UNEMP_FLOOR * 30)} 차이입니다.</p>

<h2 id="total">5. 총 얼마 — 받는 날이 총액을 정한다</h2>
<p>총액은 1일 지급액 × 받는 날입니다. 2026년에는 일액이 좁은 범위에 몰려 있어, 받는 날수가 총액을 거의 다 정합니다.</p>
${unempTotalTable()}
<p>받는 날이 30일 차이 나면 하한 기준으로 ${manwonWon(UNEMP_FLOOR * 30)} 차이가 납니다. 나이와 가입기간이 만드는 차이는 이렇게 큽니다.</p>
${unempCaseTable()}
<p>같은 4년을 다녔어도 29세에 그만두면 150일, 52세에 그만두면 270일입니다. 하한 기준으로 ${manwonWon(UNEMP_FLOOR * 150)}과 ${manwonWon(UNEMP_FLOOR * 270)}, ${manwonWon(UNEMP_FLOOR * 120)} 차이입니다.</p>
<p>한 가지 더. 수급기간은 이직일 다음 날부터 <strong>12개월</strong>입니다(제48조 제1항). 소정급여일수가 남아 있어도 12개월이 지나면 받을 수 없고, 수급자격 인정일부터 7일은 대기기간이라 급여가 나오지 않습니다(제49조). 첫 입금액이 예상보다 적어 보이는 이유가 여기 있습니다.</p>

<h2 id="apply">6. 신청부터 실업인정까지</h2>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>할 일</th><th>어디서</th></tr></thead>
  <tbody>
    <tr><td>1. 이직 확인</td><td>사업주의 상실신고와 이직확인서 제출 확인. 요청하면 10일 이내 발급 의무</td><td class="note">고용산재보험 토탈서비스</td></tr>
    <tr><td>2. 구직 등록</td><td>구직신청서 작성</td><td class="note">고용24(work24.go.kr)</td></tr>
    <tr><td>3. 수급자격 신청</td><td>수급자격인정신청서 제출, 온라인 교육 수강</td><td class="note">거주지 관할 고용센터(신분증)</td></tr>
    <tr><td>4. 대기 7일</td><td>수급자격 인정일부터 7일은 급여 없음</td><td class="note">법 제49조</td></tr>
    <tr><td>5. 실업인정</td><td>지정된 실업인정일에 재취업활동 내역 신고. 인터넷 신청은 당일 17시까지</td><td class="note">고용센터 또는 고용24</td></tr>
    <tr><td>6. 입금</td><td>실업인정 후 보통 다음 날 본인 계좌로 지급</td><td class="note">등록한 계좌</td></tr>
  </tbody>
</table>
</div>
<p>실업인정일은 실업 신고일부터 1~4주의 범위에서 고용센터가 지정합니다. 그날 &ldquo;재취업을 위해 무엇을 했는지&rdquo;를 신고해야 급여가 나오고, 차수에 따라 요구하는 활동 횟수가 달라집니다. 일반 수급자는 1·4·8차에 출석하고 나머지는 인터넷으로 처리하는 경우가 많으며, 4차부터는 구직활동을 1회 이상 포함해야 하고 8차부터는 구직활동만 인정됩니다(고용24 안내). 최근 5년간 3회 이상 받은 반복 수급자나 60세 이상은 기준이 다르므로, 고용센터가 준 개인별 안내(취업드림수첩)가 우선입니다.</p>
<p>재취업활동은 입사지원·면접·채용박람회 참가 같은 구직활동과 직업훈련·취업특강 같은 구직 외 활동으로 나뉩니다. 지원한 공고는 내려가기 전에 회사명·직무·지원일이 보이게 캡처해 두세요. 증빙을 나중에 찾으려다 인정을 못 받는 일이 흔합니다.</p>

<h2 id="side">7. 수급 중 아르바이트 — 금액과 상관없이 신고</h2>
<p>실업급여를 받는 동안 하루라도 일하고 돈을 받았다면 실업인정일에 근로 사실과 소득을 신고해야 합니다. 금액 기준으로 신고를 면제해 주는 규정은 없습니다. 하루 몇만원짜리 일용근로, 배달·대리운전 같은 플랫폼 일, 프리랜서 용역도 해당하고, 일했는데 아직 돈을 못 받았거나 무급으로 도왔더라도 일한 사실은 적습니다.</p>
<p>신고한 뒤 처리는 두 갈래입니다. 한 달 60시간(주 15시간) 이상이거나 3개월 이상 계속 일할 계획이면 <strong>취업</strong>으로 보아 구직급여가 끝나고 그 전날까지의 급여만 받습니다. 그보다 짧으면 일한 날만 빼고 지급합니다. 판단은 고용센터가 하므로, 애매하면 빼지 말고 신고한 뒤 안내를 받는 편이 안전합니다. 신고하지 않고 받으면 부정수급으로 받은 금액을 반환하고 추가로 징수당하며 형사처벌 대상이 될 수 있습니다(고용보험법 제61조·제62조).</p>

<h2 id="early">8. 조기재취업수당 — 남은 절반의 절반</h2>
<p>수급 중에 빨리 재취업하면 남은 구직급여의 절반을 한꺼번에 받습니다(고용보험법 제64조, 시행령 제84조·제85조). 요건은 네 가지입니다.</p>
<ul>
  <li>실업 신고일부터 <strong>14일이 지난 뒤</strong> 재취업(사업 개시)</li>
  <li>재취업한 날의 전날을 기준으로 소정급여일수의 <strong>1/2 이상</strong>이 남아 있을 것</li>
  <li><strong>12개월 이상</strong> 계속 고용(또는 사업 영위). 이직일 당시 65세 이상이고 65세 전부터 피보험자격을 유지한 사람은 6개월</li>
  <li>재취업일 이전 <strong>2년</strong> 안에 조기재취업수당을 받은 적이 없을 것</li>
</ul>
<p>금액은 <strong>구직급여일액 × 남은 일수 × 1/2</strong>입니다.</p>
${unempEarlyTable()}
<p>받을 수 없는 경우도 분명합니다. 마지막 직장의 사업주(또는 관련 사업주)에게 다시 고용된 경우, 실업 신고 전에 채용을 약속한 곳에 들어간 경우, 공무원으로 채용된 경우, 그리고 새 직장의 월 임금이 기준을 넘는 경우입니다. 이 기준은 <strong>2026년 11월 1일 이후 수급자격을 신청한 사람부터 월 300만원</strong>입니다(고용노동부고시 제2026-71호). 그 전에 신청했다면 월 574만원이었습니다.</p>
<p>수당은 재취업하자마자 나오지 않습니다. 재취업일부터 12개월을 채운 뒤 청구해야 하고(시행령 제86조), 그 사이 고용이 하루라도 끊기면 12개월을 다시 채워야 합니다. 회사가 바뀌어도 공백 없이 이어지면 합산됩니다.</p>

<h2 id="change">9. 2027년에 달라지는 것</h2>
<p>2027년 최저임금은 시간급 10,700원이고(고용노동부고시 제2026-60호, 2026년 8월 5일), 2026년 12월 31일 공포된 시행령 두 건으로 실업급여 관련 기준이 확정됐습니다.</p>
<h3>하한 ${won(10_700 * 8 * 0.8)} · 상한 약 ${won(70_568)} — 2027년 1월 1일 이후 이직자</h3>
<p>하한액은 10,700원 × 8시간 × 80%로 <strong>${won(10_700 * 8 * 0.8)}</strong>입니다. 이는 2026년 상한 ${won(UNEMP_CEIL)}보다 ${num(10_700 * 8 * 0.8 - UNEMP_CEIL)}원 높아, 그대로 두면 하한이 상한을 넘는 역전이 생길 상황이었습니다. 그래서 정부는 상한액을 하한액에 연동하도록 고용보험법 시행령 제68조를 고쳤습니다(2026년 12월 29일 국무회의 의결, 12월 31일 대통령령 제37052호 공포, 2027년 1월 1일 시행). 기초일액 상한이 최저임금 × 8시간 × 1.374 = 117,614.4원이고, 구직급여일액 상한은 그 60%인 70,568.64원을 원 단위로 절사한 <strong>약 ${won(70_568)}</strong>(하한의 약 103%)입니다. 시행령에 원 미만 처리 규정은 없어 실제 지급 단위는 고용센터에서 확인하세요. 2026년 12월 31일 이전 이직자는 부칙 제2조에 따라 종전 ${won(UNEMP_FLOOR)}~${won(UNEMP_CEIL)}이 그대로 적용됩니다.</p>
<h3>실업급여 보험료율 1.8% → 2.0%, 가입 기준은 월 보수 80만원</h3>
<p>실업급여 계정 보험료율은 고용산재보험료징수법 시행령 제12조 개정(대통령령 제37053호, 2026.12.31 공포·2027.1.1 시행)으로 1.8%에서 2.0%(노사 각 1.0%)로 올랐습니다. 고용보험 가입 기준도 같은 날부터 “한 사업장에서 월 소정근로시간 60시간 이상”에서 “<strong>월 보수 80만원 이상</strong>”으로 바뀌었습니다(고용보험법 시행령 제3조, 대통령령 제37052호). 한 곳에서 80만원에 못 미쳐도 여러 곳의 보수를 합쳐 80만원 이상이면 본인이 신청해 가입할 수 있습니다.</p>
<h3>주 6일 지급 — 국회 본회의 의결 전</h3>
<p>정부는 2026년 9월 1일 고용보험위원회에서 구직급여를 주 7일에서 무급휴일을 뺀 <strong>주 6일</strong> 기준으로 지급하는 개편 방안을 확정했습니다. 총 지급액과 소정급여일수(120~270일)는 그대로 두고, 한 달에 들어오는 돈을 7분의 6으로 줄이는 대신 받는 기간을 늘리는 방식입니다. 150일 수급자라면 월 ${manwonWon(UNEMP_FLOOR * 30)}이 ${manwonWon((UNEMP_FLOOR * 30 * 6) / 7)}으로 줄고, 받는 기간은 5개월에서 5.8개월로 늘어나는 식입니다.</p>
<p>이 내용을 담은 고용보험법 개정안(대안, 의안 2223756)은 2026년 12월 8일 법제사법위원회를 통과했지만, 2027년 1월 2일 현재 <strong>본회의 의결 전</strong>입니다. 부칙에는 주 6일 지급 조항의 시행일을 2027년 4월 1일로 적어 두었으므로, 지금 신청하거나 받는 사람은 현행 주 7일 기준 그대로입니다.</p>

<h2 id="trap">10. 놓치기 쉬운 것</h2>
<ul class="notes">
  <li><strong>12개월</strong> — 수급기간은 이직일 다음 날부터 12개월입니다(제48조 제1항). 소정급여일수가 남아 있어도 12개월이 지나면 소멸하니, 퇴사 후 미루지 마세요.</li>
  <li><strong>7일 대기</strong> — 수급자격 인정일부터 7일은 급여가 나오지 않습니다(제49조). 소정급여일수는 이 대기기간이 끝난 다음 날부터 셉니다.</li>
  <li><strong>실업크레딧</strong> — 구직급여를 받는 동안 국민연금 보험료의 75%를 국가가 지원합니다(고용보험법 제55조의2). 인정소득은 실직 전 3개월 평균소득의 절반(최대 70만원), 본인 부담은 보험료의 25%이고, 생애 12개월까지입니다. 소정급여일수가 끝나는 달의 다음 달 15일까지 신청해야 합니다.</li>
  <li><strong>반복 수급</strong> — 최근 5년간 3회 이상 받았다면 출석과 재취업활동 기준이 더 촘촘해집니다. 국회에 계류 중인 개정안은 반복 부정수급에 대한 제재도 강화합니다.</li>
  <li><strong>이직확인서</strong> — 회사가 상실신고를 하지 않으면 신청이 막힙니다. 요청하면 사업주는 10일 이내에 이직확인서를 발급해야 합니다.</li>
  <li><strong>수급자격 불인정</strong> — 결과에 이의가 있으면 통지를 받은 날부터 90일 이내에 심사 또는 재심사를 청구할 수 있습니다.</li>
</ul>
<ol class="checklist">
  <li>
    <strong>이직 전 18개월 중 180일을 채웠나</strong>
    <p>무급휴무일은 빠지니 6개월로는 부족할 수 있습니다. 고용24에서 피보험단위기간을 먼저 확인하세요.</p>
  </li>
  <li>
    <strong>마지막 이직 사유가 수급 제한 사유인가</strong>
    <p>자발적 퇴사라면 시행규칙 별표2의 정당한 사유에 해당하는지, 그것을 증빙할 자료가 있는지 봅니다. 사직서에 적은 사유가 기준이 됩니다.</p>
  </li>
  <li>
    <strong>3개월 임금으로 1일 급여를 계산했나</strong>
    <p>3개월 임금이 ${manwonWon(FLOOR_EDGE_3M)} 아래면 하한 ${won(UNEMP_FLOOR)}, ${manwonWon(CEIL_EDGE_3M)}을 넘으면 상한 ${won(UNEMP_CEIL)}입니다.</p>
  </li>
  <li>
    <strong>나이와 가입기간으로 받는 날을 확인했나</strong>
    <p>이전 직장 기간을 합산할 수 있는지, 만 50세 이상·장애인에 해당하는지 봅니다. 1년 경계에서 30일이 갈립니다.</p>
  </li>
  <li>
    <strong>12개월 안에 신청하고 다 받을 계획인가</strong>
    <p>수급기간은 이직일 다음 날부터 12개월입니다. 재취업 계획이 있어도 신청해 두고, 취업하면 신고하는 편이 낫습니다.</p>
  </li>
  <li>
    <strong>수급 중 일할 계획이 있나</strong>
    <p>있다면 실업인정일에 근로일과 소득을 신고하세요. 월 60시간을 넘기면 취업으로 보아 수급이 끝납니다.</p>
  </li>
  <li>
    <strong>조기재취업수당을 노린다면 시점을 셌나</strong>
    <p>재취업 전날 기준으로 소정급여일수의 1/2 이상이 남아야 하고, 새 직장 월 임금이 300만원(2026년 11월 1일 이후 수급자격 신청자) 이상이면 받지 못합니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 실업급여 계산하기</strong>
    <p>1일 평균임금(또는 퇴직 전 3개월 임금), 퇴사 당시 나이, 고용보험 가입기간을 넣으면 2026년 상·하한을 적용한 1일 지급액과 소정급여일수, 총 수령액을 한 줄씩 보여줍니다. 상한에 걸렸는지 하한에 걸렸는지도 함께 표시합니다.</p>
  </div>
  <a class="btn" href="${UP}unemployment/">실업급여 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}unemployment/">실업급여 계산기</a>
  <a href="${UP}severance/">퇴직금 계산기</a>
  <a href="${UP}retirement-tax/">퇴직소득세 계산기</a>
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
</div>
`,
};

/* ─────────────────────────────────────────────────────────────────────────
 * 4대보험 요율 가이드 (2026-12-15)
 *
 * 2026년 열은 계산기와 같은 함수(employeePremiums)를 호출해 만든다.
 * 2027년 열은 계산기 데이터(rates.js)가 아직 2026년 기준이라, 확정 요율을
 * 같은 구조로 계산하는 헬퍼(premiums2027)로 뽑는다 — 2027년 요율이 바뀌면
 * 아래 RATE_2027 상수와 rates.js를 함께 고쳐야 한다.
 * ───────────────────────────────────────────────────────────────────────── */

/**
 * 2027년 요율.
 *  - 국민연금 10%(근로자 5%): 2025년 4월 국민연금법 개정, 2026~2033년 매년 0.5%p 인상
 *  - 건강보험 7.19% 동결: 2026.9.8 건강보험정책심의위원회 의결 (보수월액보험료 상한 9,431,580원·근로자 4,715,790원: 보건복지부고시 제2026-280호)
 *  - 장기요양 건강보험료의 13.90%(소득 대비 0.9994%): 2026.10.30 장기요양위원회 의결
 *  - 고용보험 2.0%(노사 각 1.0%): 고용산재보험료징수법 시행령 제12조, 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)
 */
const RATE_2027 = {
  pensionTotal: 0.1,
  pensionEmployee: 0.05,
  healthTotal: 0.0719,
  healthEmployee: 0.03595,
  ltcOfHealth: 0.139,
  ltcOfIncome: 0.009994,
  employmentTotal: 0.02,
  employmentEmployee: 0.01,
};

/** 사업주 몫 — 근로자와 같은 요율에 규모별 고용안정·직능과 산재 평균(2026년 1.47%)을 더한다. */
const EMPLOYER_2026 = {
  stabilityMin: 0.0025,
  stabilityMax: 0.0085,
  injuryAverage: 0.0147,
};

/** 근로자 부담 합계 요율 — 2026년 9.7174%, 2027년 10.0947%. */
const EMPLOYEE_TOTAL_2026 =
  NATIONAL_PENSION.employeeRate +
  HEALTH_INSURANCE.employeeRate +
  LONG_TERM_CARE.rateOfHealthPremium * HEALTH_INSURANCE.employeeRate +
  EMPLOYMENT_INSURANCE.employeeRate;
const EMPLOYEE_TOTAL_2027 =
  RATE_2027.pensionEmployee +
  RATE_2027.healthEmployee +
  RATE_2027.healthEmployee * RATE_2027.ltcOfHealth +
  RATE_2027.employmentEmployee;

/** 표에 쓰는 보수월액 구간 — 국민연금 상한 659만원 앞뒤를 반드시 넣는다. */
const FOUR_WAGES = [
  2_000_000, 2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000, 6_000_000, 6_590_000, 7_000_000,
  8_000_000,
];

/** 2027년 요율로 근로자 부담을 계산한다 — 계산기와 같은 함수(employeePremiums, 2027)를 쓴다. */
function premiums2027(monthlyIncome) {
  return employeePremiums(monthlyIncome, 2027);
}

/** 사업주 부담 — 근로자 몫(국민연금·건강보험·장기요양은 절반씩)에 사업주 전용 항목을 더한다. */
function employerPremiums(monthlyIncome, { stability = EMPLOYER_2026.stabilityMin, injury = EMPLOYER_2026.injuryAverage } = {}) {
  const p = employeePremiums(monthlyIncome);
  const employment = truncate(monthlyIncome * EMPLOYMENT_INSURANCE.employeeRate);
  const stabilityFee = truncate(monthlyIncome * stability);
  const injuryFee = truncate(monthlyIncome * injury);
  return {
    pension: p.pension,
    health: p.health,
    longTermCare: p.longTermCare,
    employment,
    stability: stabilityFee,
    injury: injuryFee,
    total: p.pension + p.health + p.longTermCare + employment + stabilityFee + injuryFee,
  };
}

/** 2026년 요율표 — 부과 기준과 근거를 함께 적는다. */
function fourRateTable() {
  const rows = [
    ['국민연금', '기준소득월액 (41만~659만원)', pct(NATIONAL_PENSION.totalRate, 1), pct(NATIONAL_PENSION.employeeRate, 2), pct(NATIONAL_PENSION.employeeRate, 2), '국민연금법 제88조'],
    ['건강보험', '보수월액', pct(HEALTH_INSURANCE.totalRate, 2), pct(HEALTH_INSURANCE.employeeRate, 3), pct(HEALTH_INSURANCE.employeeRate, 3), '국민건강보험법 시행령'],
    ['장기요양보험', '건강보험료', pct(LONG_TERM_CARE.rateOfHealthPremium, 2), '절반 (0.4724%)', '절반 (0.4724%)', '노인장기요양보험법 시행령'],
    ['고용보험(실업급여)', '보수월액', pct(EMPLOYMENT_INSURANCE.employeeRate * 2, 1), pct(EMPLOYMENT_INSURANCE.employeeRate, 1), pct(EMPLOYMENT_INSURANCE.employeeRate, 1), '보험료징수법 제13조·제14조'],
    ['고용안정·직능', '보수월액', '0.25~0.85%', '없음', '전액', '보험료징수법 시행령 제12조'],
    ['산재보험', '보수월액', '업종별 0.56~18.56%', '없음', '전액', '고시 제2025-91호'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보험</th><th>무엇에 곱하나</th><th>전체 요율</th><th>근로자</th><th>사업주</th><th>근거</th></tr></thead>
  <tbody>
${rows
  .map(
    ([name, base, total, employee, employer, note]) =>
      `<tr><td><strong>${name}</strong></td><td class="note">${base}</td><td class="val">${total}</td><td class="val">${employee}</td><td class="val">${employer}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">2026년 1월 1일 이후 적용분입니다. 장기요양보험료율은 건강보험료에 곱하는 값이라 소득 대비로 환산하면 0.9448%입니다. 산재보험은 28개 사업종류 요율(5~185‰)에 출퇴근재해 0.6‰를 더한 범위이고, 평균은 1.47%입니다.</p>`;
}

/** 보수월액별 근로자 부담 — 계산기와 같은 함수를 쓴다. */
function employeePremiumTable() {
  const rows = FOUR_WAGES.map((w) => {
    const p = employeePremiums(w);
    return `<tr${w === 3_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(w)}</td><td class="val">${num(p.pension)}</td><td class="val">${num(p.health)}</td><td class="val">${num(p.longTermCare)}</td><td class="val">${num(p.employment)}</td><td class="val"><strong>${num(p.total)}</strong></td><td class="val">${pct(p.total / w, 2)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보수월액</th><th>국민연금</th><th>건강보험</th><th>장기요양</th><th>고용보험</th><th>근로자 합계</th><th>월급 대비</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년 요율, 비과세 수당이 없는 보수월액 기준입니다. <a href="${UP}four-insurance/">4대보험 계산기</a>에 같은 금액을 넣으면 같은 값이 나옵니다.</p>`;
}

/** 국민연금 상한이 걸린 구간 — 연금만 멈추고 건강보험은 계속 오른다. */
function pensionCapTable() {
  const rows = [5_000_000, 6_000_000, 6_590_000, 7_000_000, 8_000_000].map((w) => {
    const p = employeePremiums(w);
    return `<tr${w === NATIONAL_PENSION.ceiling ? ' class="hl"' : ''}><td class="val">${manwon(w)}</td><td class="val">${num(p.pensionBase)}</td><td class="val"><strong>${num(p.pension)}</strong></td><td class="val">${num(p.health + p.longTermCare)}</td><td class="val">${num(p.total)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보수월액</th><th>기준소득월액</th><th>국민연금</th><th>건강보험+장기요양</th><th>근로자 합계</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년 7월 1일~2027년 6월 30일 적용분입니다. 659만원을 넘는 보수월액은 기준소득월액이 659만원으로 잘려 국민연금이 더 늘지 않습니다.</p>`;
}

/** 사업주 부담 — 300만·500만 두 건. */
function employerTable() {
  const rows = [3_000_000, 5_000_000].map((w) => {
    const e = employerPremiums(w);
    return `<tr><td class="val">${manwon(w)}</td><td class="val">${num(e.pension)}</td><td class="val">${num(e.health)}</td><td class="val">${num(e.longTermCare)}</td><td class="val">${num(e.employment)}</td><td class="val">${num(e.stability)}</td><td class="val">${num(e.injury)}</td><td class="val"><strong>${num(e.total)}</strong></td><td class="val">${pct(e.total / w, 2)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보수월액</th><th>국민연금</th><th>건강보험</th><th>장기요양</th><th>고용보험</th><th>고용안정·직능</th><th>산재(평균)</th><th>사업주 합계</th><th>급여 대비</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년 요율, 상시근로자 150명 미만 사업장(고용안정·직능 0.25%)과 산재 평균 1.47% 기준입니다. 계산기는 근로자 부담만 보여주므로, 사업주 몫은 같은 요율을 사업주 쪽에 적용해 더한 값입니다.</p>`;
}

/** 2027년 요율·상태표 — 확정과 미확정을 같은 표에서 구분한다. */
function rate2027Table() {
  const rows = [
    ['국민연금', pct(NATIONAL_PENSION.totalRate, 1), '10%', '<strong>확정</strong> — 2025년 4월 국민연금법 개정(2026~2033년 매년 0.5%p)'],
    ['건강보험', pct(HEALTH_INSURANCE.totalRate, 2), pct(RATE_2027.healthTotal, 2), '<strong>확정</strong> — 2026.9.8 건강보험정책심의위원회 의결(동결)'],
    ['장기요양보험', pct(LONG_TERM_CARE.rateOfHealthPremium, 2), '13.90%', '<strong>확정</strong> — 2026.10.30 장기요양위원회 의결(소득 대비 0.9994%)'],
    ['고용보험(실업급여)', '1.8%', '2.0%', '<strong>확정</strong> — 고용산재보험료징수법 시행령 제12조, 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행), 노사 각 1.0%'],
    ['산재보험(평균)', '1.47%', '미고시', '2026년 고시는 12월 31일까지 효력 — 2027년 고시는 12월 말경 예상'],
    ['국민연금 상한', '659만원', '659만원', '2027년 6월 30일까지 유지, 7월부터 새 상한(2027년 3월 말까지 고시)'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>항목</th><th>2026년</th><th>2027년</th><th>상태·근거</th></tr></thead>
  <tbody>
${rows
  .map(
    ([name, y26, y27, note]) =>
      `<tr><td><strong>${name}</strong></td><td class="val">${y26}</td><td class="val">${y27}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">2027년 1월 2일 확인 기준입니다. 고용보험료율은 보험료징수법 시행령 제12조의 숫자를 대통령령으로 고치는 사안으로, 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 1천분의 20으로 확정됐습니다.</p>`;
}

/** 2026년과 2027년, 같은 보수월액에서 근로자가 더 내는 금액. */
function rate2027DiffTable() {
  const rows = FOUR_WAGES.map((w) => {
    const a = employeePremiums(w);
    const b = premiums2027(w);
    const diff = b.total - a.total;
    return `<tr${w === 3_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(w)}</td><td class="val">${num(a.total)}</td><td class="val"><strong>${num(b.total)}</strong></td><td class="val">+${num(diff)}</td><td class="val">+${num(diff * 12)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보수월액</th><th>2026년 근로자 부담</th><th>2027년 근로자 부담</th><th>차이(월)</th><th>차이(연)</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년은 계산기와 같은 코드, 2027년은 확정 요율(국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%)로 같은 구조를 계산한 값입니다. 기준소득월액 상한은 2027년 6월까지 659만원으로 두었습니다.</p>`;
}

/* ────────────────────────── 연차수당·주휴수당 ────────────────────────── */

/**
 * 2027년 최저임금 — 고용노동부고시 제2026-60호(2026. 8. 5.).
 * 계산 엔진은 2026년 값(10,320원)만 갖고 있어, 2027년 비교표는 글에서만 이 값으로 계산한다.
 */
const MIN_WAGE_2027 = 10_700;

/** 연차 발생 표에 쓰는 근속연수 — 1년 미만·가산이 시작되는 3년·한도에 닿는 21년을 넣는다. */
const ACCRUAL_YEARS = [0, 1, 2, 3, 5, 7, 9, 11, 15, 19, 21];

/** 근속연수별 발생 연차일수 — 계산기(accruedDays)와 같은 함수로 뽑는다. */
function accrualTable() {
  const rows = ACCRUAL_YEARS.map((y) => {
    const days = accruedDays(y);
    const rule =
      y < 1
        ? '1개월 개근 시 1일 (최대 11일)'
        : y < 3
          ? '1년간 80% 이상 출근'
          : `15일 + (${y} − 1) ÷ 2 = ${days}일`;
    return `<tr${y === 3 ? ' class="hl"' : ''}><td class="val">${y < 1 ? '1년 미만' : `${y}년`}</td><td class="val"><strong>${days}일</strong></td><td class="note">${rule}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계속근로</th><th>발생 연차</th><th>근거</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">1년 미만은 개근한 달마다 1일씩 최대 11일, 1년 이상 3년 미만은 15일, 3년 이상은 최초 1년을 넘는 2년마다 1일을 더해 최대 25일입니다(근로기준법 제60조 제1항·제2항·제4항). <a href="${UP}annual-leave/">연차수당 계산기</a>에 근속연수를 넣으면 같은 일수가 나옵니다.</p>`;
}

/** 연차수당 3단계 — 월 통상임금 300만원, 미사용 5일. */
function allowanceStepsTable() {
  const wage = 3_000_000;
  const days = 5;
  const r = computeAnnualLeave({ monthlyOrdinaryWage: wage, unusedDays: days });
  const rows = [
    ['① 시간급 통상임금', r.hourlyOrdinaryWage, `월 통상임금 ${num(wage)} ÷ 209시간`],
    ['② 1일 통상임금', r.dailyOrdinaryWage, `① × 1일 소정근로 8시간`],
    ['③ 연차수당', r.allowance, `② × 미사용 ${days}일`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, formula], i) =>
      `<tr${i === rows.length - 1 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${num(value)}</td><td class="note">${formula}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월 통상임금 ${manwon(wage)}·미사용 ${days}일 기준입니다. 시간급에서 원 미만을 버리기 때문에 소수점을 끝까지 살려 계산하는 급여 프로그램과 몇 원 차이가 날 수 있습니다.</p>`;
}

/** 월 통상임금 × 미사용 일수 — 연차수당이 얼마인지 한눈에 보는 표. */
const ALLOWANCE_WAGES = [2_500_000, 3_000_000, 4_000_000, 5_000_000, 6_000_000];
const ALLOWANCE_DAYS = [3, 5, 10, 15];

function allowanceTable() {
  const rows = ALLOWANCE_WAGES.map((w) => {
    const daily = computeAnnualLeave({ monthlyOrdinaryWage: w, unusedDays: 1 }).dailyOrdinaryWage;
    const cells = ALLOWANCE_DAYS.map(
      (d) => `<td class="val">${num(computeAnnualLeave({ monthlyOrdinaryWage: w, unusedDays: d }).allowance)}</td>`,
    ).join('');
    return `<tr${w === 3_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(w)}</td><td class="val">${num(daily)}</td>${cells}</tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>월 통상임금</th><th>1일 통상임금</th>${ALLOWANCE_DAYS.map((d) => `<th>${d}일</th>`).join('')}</tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 주 40시간·1일 8시간 근무자의 통상임금입니다. <a href="${UP}annual-leave/">연차수당 계산기</a>에 같은 금액과 일수를 넣으면 같은 값이 나옵니다.</p>`;
}

/** 주 소정근로시간별 주휴수당 — 2026년·2027년 최저임금으로 각각 계산한다. */
const HOLIDAY_WEEKS = [40, 35, 30, 25, 20, 15];

function weeklyHolidayTable() {
  const rows = HOLIDAY_WEEKS.map((h) => {
    const a = computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: h });
    const b = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: h });
    return `<tr${h === 20 ? ' class="hl"' : ''}><td class="val">${h}시간</td><td class="val">${a.weeklyHolidayHours}시간</td><td class="val">${num(a.weeklyHolidayPay)}</td><td class="val">${num(a.monthlyPay)}</td><td class="val">${num(b.weeklyHolidayPay)}</td><td class="val">${num(b.monthlyPay)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>주 소정근로</th><th>주휴시간</th><th>2026년 주휴수당</th><th>2026년 월급</th><th>2027년 주휴수당</th><th>2027년 월급</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년 시급 ${num(MINIMUM_WAGE.hourly)}원, 2027년 시급 ${num(MIN_WAGE_2027)}원(고용노동부고시 제2026-60호) 기준입니다. 월급은 (주 소정근로 + 주휴) × 365 ÷ 12 ÷ 7로 환산한 월 소정근로시간에 시급을 곱한 값이라, 주 40시간이면 209시간·${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 40 }).monthlyPay)}원입니다.</p>`;
}

const fourInsuranceGuide = {
  slug: 'four-insurance-rates-2026-2027',
  category: '급여·노동',
  h1: '4대보험료 월 63만, 2027년 인상률',
  title:
    '4대보험료 월 63만, 2027년 인상률 — 2026~2027 요율, 국민연금 9.5→10%·건강보험 7.19% 동결',
  description: `2026년 요율(국민연금 9.5%·건강보험 7.19%·장기요양 13.14%·고용보험 1.8%)과 2027년 확정 요율(국민연금 10%·건강보험 동결·장기요양 13.90%·고용보험 2.0%)을 근로자·사업주 몫으로 나눠 정리했습니다. 보수월액 200만~800만원별 근로자 부담, 국민연금 상한 659만원, 사업주 12.34%, 2027년에 늘어나는 금액까지 계산기와 같은 코드로 계산했습니다.`,
  summary:
    '국민연금 9.5→10%, 건강보험 7.19% 동결, 장기요양 13.90%, 고용보험 1.8→2.0%. 2026·2027년 요율과 보수월액별 근로자·사업주 부담을 계산기와 같은 숫자로 정리했습니다.',
  keywords: [
    '4대보험 요율',
    '2027 4대보험 요율',
    '국민연금 10%',
    '건강보험료율 7.19%',
    '장기요양보험료율',
    '4대보험 사업주 부담',
    '4대보험 계산',
  ],
  relatedGuides: [
    'salary-take-home-pay-2026',
    'freelancer-33-refund-2026',
    'unemployment-benefit-conditions-2026',
  ],
  related: ['four-insurance', 'salary', 'unemployment', 'rates'],
  // 노동·보험료 안내 글이라 기본(세무) 디스클레이머 대신 보험료 안내를 쓴다.
  disclaimer:
    '이 글의 요율·상한은 2027년 1월 2일 다시 확인했습니다. 2027년 요율은 2026년 12월 31일 공포된 시행령(대통령령 제37052호·제37053호)과 위원회 의결을 반영했고, 산재보험료율처럼 아직 확정되지 않은 항목은 본문에 그 상태를 적었습니다. 계산 결과와 글의 숫자는 참고용이며, 실제 고지액은 사업장의 보수월액 산정·업종·규모에 따라 달라지므로 4대사회보험 정보연계센터나 근로복지공단 고지서로 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  faq: [
    {
      q: '2027년에 4대보험료가 얼마나 오르나요?',
      a: `보수월액 ${manwon(3_000_000)} 기준으로 근로자 부담이 ${won(employeePremiums(3_000_000).total)}에서 ${won(premiums2027(3_000_000).total)}으로 월 ${won(premiums2027(3_000_000).total - employeePremiums(3_000_000).total)} 늘어납니다(연 ${won((premiums2027(3_000_000).total - employeePremiums(3_000_000).total) * 12)}). 요율로는 ${pct(EMPLOYEE_TOTAL_2026, 2)}에서 ${pct(EMPLOYEE_TOTAL_2027, 2)}가 됩니다. 늘어나는 몫은 국민연금(4.75→5%, 7,500원), 장기요양보험료율(13.14→13.90%, 820원), 고용보험(0.9→1.0%, 3,000원)입니다. 건강보험료율은 동결입니다. 고용보험은 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 1.8%에서 2.0%로 올랐습니다.`,
    },
    {
      q: '국민연금 보험료율이 28년 만에 올랐다는데, 앞으로도 계속 오르나요?',
      a: '네. 1998년 7월 이후 9%로 고정돼 있던 요율이 2025년 4월 국민연금법 개정으로 2026년 9.5%가 됐고, 2033년 13%까지 매년 0.5%p씩 오릅니다. 근로자 몫은 4.5%에서 2026년 4.75%, 2027년 5%, 2033년 6.5%가 됩니다. 사업주도 같은 비율로 함께 오르므로 총 부담은 2033년 13%입니다.',
    },
    {
      q: '건강보험료에도 상한이 있나요?',
      a: `있습니다. 국민연금은 기준소득월액에 상한을 두지만, 건강보험은 계산된 보험료 자체에 상한을 둡니다. 2026년 기준 월 보험료 상한은 ${won(9_183_480)}(근로자 몫 ${won(4_591_740)})이고, 2027년 1월분부터는 ${won(9_431_580)}(근로자 몫 ${won(4_715_790)})으로 오릅니다(보건복지부고시 제2026-280호). 이를 역산한 보수월액은 2026년 ${won(127_725_731)}, 2027년 ${won(131_176_356)}입니다. 반대로 하한도 있어 월 보험료 ${won(20_160)}(근로자 ${won(10_080)}) 아래로는 내려가지 않습니다. 이 글의 표(보수월액 ${manwon(8_000_000)} 이하)는 상한에 닿지 않습니다.`,
    },
    {
      q: '아르바이트생도 4대보험을 떼나요?',
      a: '2026년까지 고용보험은 한 사업장에서 월 60시간(주 15시간) 미만이면 적용에서 빠지는 것이 원칙이었고, 3개월 이상 계속 일하거나 일용근로자면 다시 대상이 됐습니다. 2027년 1월 1일부터는 고용보험 적용 기준이 근로시간에서 보수로 바뀌었습니다(고용보험법 제10조, 법률 제21473호, 고용보험법 시행령 제3조, 대통령령 제37052호). 한 사업장에서 월 보수 80만원 이상이면 근로시간과 관계없이 가입되고, 80만원에 못 미쳐도 여러 사업의 보수를 합쳐 80만원 이상이면 본인이 신청해 가입할 수 있습니다. 국민연금·건강보험은 초단시간 근로자를 사업장가입자에서 제외하는 규칙이 있어 함께 빠지는 경우가 있습니다. 산재보험은 근로시간과 관계없이 전 근로자에게 적용됩니다.',
    },
    {
      q: '프리랜서나 자영업자는 4대보험을 어떻게 내나요?',
      a: `직장가입자처럼 절반을 회사가 내주지 않습니다. 지역가입자로 국민연금 ${pct(NATIONAL_PENSION.totalRate, 1)}(2027년 10%)를 전액 본인이 내고, 건강보험료도 소득과 재산을 기준으로 전액 부담합니다. 인적용역 원천징수(2027년 1월 1일 이후 지급분부터 일반 프리랜서 2.2%, 3.3% 유지 업종은 3.3%)는 소득세 예납이라 4대보험료와는 별개입니다. 프리랜서의 5월 정산은 <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>에서 확인할 수 있습니다.`,
    },
    {
      q: '산재보험료는 왜 급여명세서에 없나요?',
      a: '산재보험은 전액 사업주가 부담하기 때문입니다(보험료징수법 제13조 제5항). 근로자 몫이 0%라 공제 줄이 아예 없습니다. 사업주는 업종별 요율(2026년 5~185‰)에 출퇴근재해 0.6‰를 더해 냅니다. 2026년 평균은 1.47%로 2024년 이후 같은 수준입니다.',
    },
  ],
  body: () => `
<p class="lead">2026년은 국민연금 보험료율이 1998년 이후 처음으로 오른 해입니다. 9%에서 9.5%가 되면서 근로자 몫이 4.5%에서 4.75%로 올랐고, 2027년에는 10%가 됩니다. 건강보험료율은 2027년에도 7.19%로 동결되지만, 건강보험료에 얹어 걷는 장기요양보험료율이 13.90%로 오르고, 고용보험도 1.8%에서 2.0%(근로자 0.9%→1.0%)로 오릅니다(대통령령 제37053호, 2026.12.31 공포·2027.1.1 시행). 그래서 근로자가 내는 4대보험료는 보수월액의 ${pct(EMPLOYEE_TOTAL_2026, 2)}에서 ${pct(EMPLOYEE_TOTAL_2027, 2)}로, 보수월액 ${manwon(3_000_000)} 기준 ${won(employeePremiums(3_000_000).total)}에서 ${won(premiums2027(3_000_000).total)}으로 늘어납니다. 2027년 1월 2일 다시 확인한 법령·고시·위원회 의결과 <a href="${UP}four-insurance/">4대보험 계산기</a>와 같은 코드로 계산한 숫자로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#rates">2026년 요율 — 한 표로</a></li>
    <li><a href="#employee">보수월액별 근로자 부담</a></li>
    <li><a href="#base">세 보험은 떼는 기준이 다르다</a></li>
    <li><a href="#cap">국민연금은 659만원에서 멈춘다</a></li>
    <li><a href="#employer">사업주는 근로자보다 더 낸다</a></li>
    <li><a href="#y2027">2027년 — 확정된 것과 아닌 것</a></li>
    <li><a href="#why">명세서 금액과 다른 이유</a></li>
    <li><a href="#checklist">체크리스트</a></li>
  </ol>
</nav>

<h2 id="rates">1. 2026년 요율 — 한 표로</h2>
<p>&ldquo;4대보험&rdquo;이라고 부르지만 급여명세서에 찍히는 줄은 네 개입니다. 국민연금·건강보험·장기요양보험·고용보험이고, 산재보험은 사업주만 내서 근로자 공제에 없습니다. 요율을 정하는 주체도 제각각이라, 같은 1월 1일 적용이라도 확정되는 시점과 근거가 다릅니다 — 국민연금은 법률, 건강보험은 시행령과 건강보험정책심의위원회, 장기요양은 장기요양위원회, 고용보험은 시행령, 산재보험은 매년 말 고시입니다.</p>
${fourRateTable()}
<p>근로자 몫을 다 더하면 <strong>${pct(EMPLOYEE_TOTAL_2026, 2)}</strong>입니다(국민연금 4.75% + 건강보험 3.595% + 장기요양 0.4724% + 고용보험 0.9%). 사업주는 같은 몫에 고용안정·직업능력개발(0.25~0.85%)과 산재보험(평균 1.47%)이 더 붙어 <strong>${pct(EMPLOYEE_TOTAL_2026 + EMPLOYER_2026.stabilityMin + EMPLOYER_2026.injuryAverage, 2)}~${pct(EMPLOYEE_TOTAL_2026 + EMPLOYER_2026.stabilityMax + EMPLOYER_2026.injuryAverage, 2)}</strong>를 냅니다. 2026년에 오른 것은 국민연금(9→9.5%), 건강보험(7.09→7.19%), 장기요양(12.95→13.14%) 세 가지이고, 고용보험과 산재보험은 그대로입니다.</p>

<h2 id="employee">2. 보수월액별 근로자 부담</h2>
<p>보수월액은 식대 같은 비과세 수당을 뺀 월 보수입니다. 이 금액을 넣으면 <a href="${UP}four-insurance/">4대보험 계산기</a>가 항목별로 나눠 보여줍니다. 아래 표는 같은 함수로 계산했으므로 계산기와 100% 같습니다.</p>
${employeePremiumTable()}
<p>읽는 법은 세 가지입니다.</p>
<ul class="notes">
  <li><strong>${manwon(NATIONAL_PENSION.floor)}부터 ${manwon(NATIONAL_PENSION.ceiling)}까지는 정확히 ${pct(EMPLOYEE_TOTAL_2026, 2)}입니다.</strong> 이 구간에서는 월급이 얼마든 같은 비율이 빠집니다. ${manwon(3_000_000)}이면 ${won(employeePremiums(3_000_000).total)}(연 ${won(employeePremiums(3_000_000).total * 12)}), ${manwon(5_000_000)}이면 ${won(employeePremiums(5_000_000).total)}입니다.</li>
  <li><strong>${manwon(NATIONAL_PENSION.ceiling)}을 넘으면 비율이 떨어집니다.</strong> 국민연금이 상한에서 멈추기 때문입니다. ${manwon(7_000_000)}은 ${pct(employeePremiums(7_000_000).total / 7_000_000, 2)}, ${manwon(8_000_000)}은 ${pct(employeePremiums(8_000_000).total / 8_000_000, 2)}입니다. 연봉이 높을수록 4대보험의 비중이 작아지는 이유입니다.</li>
  <li><strong>하한도 있습니다.</strong> 보수월액이 ${manwon(NATIONAL_PENSION.floor)}보다 적으면 국민연금은 ${manwon(NATIONAL_PENSION.floor)} 기준으로 계산합니다. ${manwon(410_000)}이면 근로자 부담 합계가 ${won(employeePremiums(410_000).total)}입니다.</li>
</ul>
<div class="callout">
  <strong>비과세 식대 20만원이 만드는 차이</strong>
  <p>월급 ${manwon(3_000_000)} 중 식대 20만원이 비과세라면 보험료를 매기는 보수월액은 ${manwon(2_800_000)}이 됩니다. 근로자 부담은 ${won(employeePremiums(3_000_000).total)}에서 ${won(employeePremiums(2_800_000).total)}으로 월 ${won(employeePremiums(3_000_000).total - employeePremiums(2_800_000).total)}, 연 ${won((employeePremiums(3_000_000).total - employeePremiums(2_800_000).total) * 12)} 줄어듭니다. 급여명세서에 비과세 항목이 비어 있다면 인사팀에 먼저 확인하세요.</p>
</div>

<h2 id="base">3. 세 보험은 떼는 기준이 다르다</h2>
<p>같은 월급이라도 보험마다 곱하는 대상이 다릅니다. 이 차이를 모르면 계산기와 실제 고지서가 왜 다른지 설명할 수 없습니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보험</th><th>곱하는 대상</th><th>상·하한</th><th>언제 바뀌나</th></tr></thead>
  <tbody>
    <tr><td>국민연금</td><td>기준소득월액 (천원 미만 절사)</td><td class="val">${manwon(NATIONAL_PENSION.floor)}~${manwon(NATIONAL_PENSION.ceiling)}</td><td class="note">매년 7월 1일</td></tr>
    <tr><td>건강보험</td><td>보수월액 (비과세 제외)</td><td class="note">보험료 기준 상한·하한</td><td class="note">매년 4월 보수월액 재산정</td></tr>
    <tr><td>장기요양</td><td>건강보험료</td><td class="note">건강보험료를 따라감</td><td class="note">건강보험료와 같은 달</td></tr>
    <tr><td>고용보험</td><td>보수월액</td><td class="note">없음</td><td class="note">보수 변동 시</td></tr>
  </tbody>
</table>
</div>
<p>가장 많이 틀리는 곳이 장기요양입니다. 장기요양보험료는 월급에 0.4724%를 곱하는 것이 아니라, <strong>이미 계산된 건강보험료에 13.14%</strong>를 곱합니다. 두 방식은 상한에 닿기 전에는 거의 같지만, 건강보험료가 상한에 걸리면 결과가 달라집니다. 그래서 장기요양은 소득 대비 요율(0.9448%)이 참고값일 뿐, 실제 계산은 건강보험료에서 출발합니다.</p>
<p>국민연금 기준소득월액은 신고한 소득월액에서 <strong>천원 미만을 절사</strong>한 뒤 요율을 곱합니다. 건강보험 보수월액은 전년도 보수총액을 근무월수로 나눈 값이라, 상여금이 많았던 해에는 다음 해 4월부터 보험료가 오릅니다. 같은 해에 성과급을 받았다고 그달 보험료가 바로 오르지는 않지만, 이듬해 정산으로 돌아옵니다.</p>

<h2 id="cap">4. 국민연금은 659만원에서 멈춘다</h2>
<p>국민연금은 월급이 아무리 높아도 <strong>기준소득월액 상한 ${manwon(NATIONAL_PENSION.ceiling)}</strong>까지만 보험료를 냅니다. 근로자 부담 ${pct(NATIONAL_PENSION.employeeRate, 2)}를 곱하면 월 최대 <strong>${won(NATIONAL_PENSION.ceiling * NATIONAL_PENSION.employeeRate)}</strong>입니다. 2027년에는 요율이 5%로 올라 같은 상한에서 <strong>${won(NATIONAL_PENSION.ceiling * RATE_2027.pensionEmployee)}</strong>이 됩니다.</p>
${pensionCapTable()}
<p>표에서 보이듯 ${manwon(NATIONAL_PENSION.ceiling)}을 넘으면 국민연금은 그대로인데 건강보험과 장기요양은 계속 늘어납니다. 건강보험에는 소득 상한이 없고 보험료 자체에만 상한이 있어서, 웬만한 월급으로는 닿지 않습니다(2026년 기준 월 보험료 상한 ${won(9_183_480)}, 보수월액 ${won(127_725_731)}).</p>
<p>이 상한은 <strong>매년 7월 1일</strong>에 바뀝니다. 2026년 6월 30일까지는 637만원이었고, 2026년 7월 1일부터 ${manwon(NATIONAL_PENSION.ceiling)}이 적용됐습니다. 2027년에도 6월 30일까지는 ${manwon(NATIONAL_PENSION.ceiling)}이 그대로이고, 7월부터 적용할 새 상한은 보건복지부가 <strong>2027년 3월 말까지</strong> 고시합니다. 2026년 12월 15일 현재 확정된 값은 없습니다.</p>

<h2 id="employer">5. 사업주는 근로자보다 더 낸다</h2>
<p>사업주 부담은 근로자 몫에 끝나지 않습니다. 국민연금·건강보험·장기요양은 근로자와 절반씩이지만, 고용보험은 실업급여 몫(0.9%) 위에 <strong>고용안정·직업능력개발</strong>이 붙고, <strong>산재보험</strong>은 전액 사업주 몫입니다.</p>
${employerTable()}
<p>보수월액 ${manwon(3_000_000)}이면 사업주가 ${won(employerPremiums(3_000_000).total)}, 급여의 ${pct(employerPremiums(3_000_000).total / 3_000_000, 2)}를 냅니다. 근로자 부담 ${won(employeePremiums(3_000_000).total)}까지 더하면 이 직원 한 명에 붙는 4대보험료가 월 <strong>${won(employeePremiums(3_000_000).total + employerPremiums(3_000_000).total)}</strong>, 급여의 ${pct((employeePremiums(3_000_000).total + employerPremiums(3_000_000).total) / 3_000_000, 2)}입니다. 채용을 계산할 때 급여만 보면 이 몫을 놓칩니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>사업 규모</th><th>고용안정·직능(사업주)</th></tr></thead>
  <tbody>
    <tr><td>상시근로자 150명 미만</td><td class="val">0.25%</td></tr>
    <tr><td>150명 이상 우선지원대상기업</td><td class="val">0.45%</td></tr>
    <tr><td>150명 이상 ~ 1,000명 미만</td><td class="val">0.65%</td></tr>
    <tr><td>1,000명 이상, 국가·지방자치단체</td><td class="val">0.85%</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">우선지원대상기업은 업종별로 상시근로자 기준이 다릅니다(제조업 500명 이하, 건설·운수·창고업 300명 이하, 도소매·숙박·음식점 200명 이하, 그 밖의 업종 100명 이하).</p>
<p>산재보험은 업종에 따라 크게 갈립니다. 2026년 기준 28개 사업종류 요율이 <strong>5‰(금융·보험업)에서 185‰(석탄광업·채석업)</strong>이고, 건설업은 35‰, 도소매·음식·숙박업은 8‰입니다. 여기에 전 업종 공통으로 출퇴근재해 0.6‰가 더해지고, 사업종류별 평균(1.41%)과 출퇴근재해를 합친 <strong>전체 평균이 1.47%</strong>입니다. 평균은 참고값일 뿐, 실제 고지서에는 내 사업장 업종 요율이 찍힙니다.</p>

<h2 id="y2027">6. 2027년 — 확정된 것과 아닌 것</h2>
<p>2027년 요율은 다섯 항목의 결정 주체가 달라서, 확정·동결·미확정이 섞여 있습니다. 검색하면 확정된 것처럼 섞여 나오는 값이 많으니 표의 상태 열부터 보세요.</p>
${rate2027Table()}
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>항목</th><th>내용</th><th>근거</th></tr></thead>
  <tbody>
    <tr><td>국민연금</td><td>9.5% → <strong>10%</strong> (근로자 5%)</td><td class="note">국민연금법 제88조, 2025년 4월 개정 · 2033년 13%까지 매년 0.5%p</td></tr>
    <tr><td>건강보험</td><td>7.19% <strong>동결</strong></td><td class="note">건강보험정책심의위원회 2026.9.8 의결</td></tr>
    <tr><td>장기요양</td><td>건강보험료의 13.14% → <strong>13.90%</strong> (소득 대비 0.9994%)</td><td class="note">장기요양위원회 2026.10.30 의결, 전년 대비 5.78% 인상</td></tr>
    <tr><td>고용보험</td><td>1.8% → <strong>2.0%</strong> (노사 각 1.0%)</td><td class="note">고용산재보험료징수법 시행령 제12조, 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)</td></tr>
    <tr><td>산재보험</td><td><strong>미고시</strong>(2026년 평균 1.47%)</td><td class="note">2026년 고시는 12.31까지 효력, 2027년 고시는 12월 말경 예상</td></tr>
  </tbody>
</table>
</div>
<p>건강보험료율이 동결인데도 체감 부담이 늘어나는 이유는 장기요양보험료율이 올랐기 때문입니다. 건강보험료율과 소득 대비 장기요양보험료율을 합치면 2026년 8.1348%에서 2027년 8.1894%가 됩니다. 보건복지부는 가입자 세대당 월평균 장기요양보험료가 19,029원에서 20,129원으로 1,100원 늘어날 것으로 봤습니다.</p>
<p>고용보험 2.0% 인상은 <strong>확정됐습니다</strong>. 고용노동부가 2026년 9월 1일 고용보험위원회에서 실업급여 계정 요율을 1.8%에서 2.0%로 올리는 방안을 내놓고, 9월 22일부터 11월 2일까지 시행령 개정안을 입법예고한 뒤, 2026년 12월 29일 국무회의를 거쳐 12월 31일 대통령령 제37053호로 공포됐습니다(2027년 1월 1일 시행). 보험료징수법 시행령 제12조 제1항 제2호의 실업급여 보험료율이 1천분의 18에서 1천분의 20으로 바뀌어, 2027년 1월 급여부터 근로자 몫이 1.0%가 됩니다. 보수월액 ${manwon(3_000_000)} 기준 월 ${won(3_000_000 * 0.001)}이 더 빠집니다.</p>
<p>같은 개편에는 고용보험 가입 기준을 근로시간에서 보수로 바꾸는 내용도 들어 있습니다. 이쪽은 법률(고용보험법, 법률 제21473호)이 이미 공포돼 <strong>2027년 1월 1일 시행</strong>이 확정됐고, 시행령 제3조(대통령령 제37052호)가 기준을 “한 사업장에서 월 보수 80만원 미만”으로 정했습니다. 여러 사업의 보수를 합쳐 80만원 이상이면 본인이 신청해 가입할 수 있습니다.</p>
<p>이 요율이 그대로 적용됐을 때 근로자 부담이 얼마나 달라지는지가 아래 표입니다. 근로자 몫이 없는 산재보험은 빠져 있습니다.</p>
${rate2027DiffTable()}
<p>보수월액 ${manwon(3_000_000)}이면 월 ${won(premiums2027(3_000_000).total - employeePremiums(3_000_000).total)}, 연 ${won((premiums2027(3_000_000).total - employeePremiums(3_000_000).total) * 12)}이 늘어납니다. 요율로는 ${pct(EMPLOYEE_TOTAL_2026, 2)}에서 ${pct(EMPLOYEE_TOTAL_2027, 2)}로, 근로자 4대보험이 사실상 10%가 되는 셈입니다. 상한에 걸린 ${manwon(8_000_000)} 구간은 국민연금 인상분에 장기요양 인상분까지 붙어 ${won(premiums2027(8_000_000).total - employeePremiums(8_000_000).total)} 늘어납니다.</p>
<div class="callout">
  <strong>2027년에 확인할 세 날짜</strong>
  <p>① 1월 1일 — 국민연금 10%, 장기요양 13.90%, 고용보험 2.0%(근로자 1.0%), 건강보험 7.19% 동결·보수월액보험료 상한 월 9,431,580원 적용. ② 3월 31일 — 국민연금 기준소득월액 새 상한·하한 고시(7월 1일부터 적용). ③ 12월 말 — 2028년 산재보험료율 고시.</p>
</div>

<h2 id="why">7. 명세서 금액과 다른 이유</h2>
<p>계산기 금액과 급여명세서가 몇백원에서 몇만원 다를 수 있습니다. 대부분 아래 여섯 가지 중 하나입니다.</p>
<ul class="notes">
  <li><strong>원 단위 절사</strong> — 보험료는 원 미만을 버립니다. 요율이 딱 떨어지지 않아 항목마다 1원 안팎 차이가 생깁니다.</li>
  <li><strong>보수월액 재산정</strong> — 건강보험은 매년 4월, 국민연금은 7월에 기준이 바뀝니다. 상여·성과급이 많았던 해에는 다음 해 보험료가 올라갑니다.</li>
  <li><strong>상한·하한</strong> — 국민연금은 ${manwon(NATIONAL_PENSION.ceiling)}, 건강보험은 보험료 상한에 걸리면 계산식과 금액이 달라집니다. 반대로 보수가 적으면 하한이 적용됩니다.</li>
  <li><strong>비과세·현물</strong> — 식대·자가운전보조금처럼 비과세인 수당은 보수월액에서 빠집니다. 반대로 현물로 받은 급여는 보수에 포함될 수 있습니다.</li>
  <li><strong>4대보험료는 세금이 아니다</strong> — 국민연금 보험료는 전액 소득공제되고, 건강·장기요양·고용보험료도 보험료 특별소득공제로 빠집니다. 연말정산에서 일부 돌아오므로, 명세서의 공제액이 곧 최종 부담은 아닙니다. 공제 구조는 <a href="${UP}guides/salary-take-home-pay-2026/">연봉 실수령액 가이드</a>에 정리해 두었습니다.</li>
  <li><strong>퇴직·이직 정산</strong> — 그만둔 뒤에도 건강보험료 정산이 남을 수 있고, 국민연금은 7월 기준으로 다시 매겨집니다.</li>
</ul>
<p>지역가입자와 프리랜서는 구조가 다릅니다. 회사가 절반을 내주지 않아 국민연금 ${pct(NATIONAL_PENSION.totalRate, 1)}(2027년 10%)를 전액 본인이 내고, 건강보험료도 소득·재산을 기준으로 전액 부담합니다. 인적용역 원천징수(2027년 1월 1일 이후 지급분부터 일반 프리랜서 2.2%)는 소득세 예납이라 4대보험료와는 다른 돈입니다.</p>

<h2 id="checklist">8. 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>내 보수월액이 얼마인지 확인했나</strong>
    <p>식대 등 비과세를 뺀 금액입니다. 급여명세서의 &lsquo;과세 대상 급여&rsquo;가 보수월액과 가깝습니다. <a href="${UP}four-insurance/">4대보험 계산기</a>에 넣어 항목별 금액을 확인하세요.</p>
  </li>
  <li>
    <strong>국민연금 상한에 걸렸나</strong>
    <p>보수월액이 ${manwon(NATIONAL_PENSION.ceiling)}을 넘으면 국민연금은 ${won(NATIONAL_PENSION.ceiling * NATIONAL_PENSION.employeeRate)}에서 더 늘지 않습니다. 7월에 상한이 바뀌면 금액도 바뀝니다.</p>
  </li>
  <li>
    <strong>비과세 수당을 빠짐없이 신고했나</strong>
    <p>식대·자가운전보조금·보육수당은 각각 월 20만원까지 비과세입니다. ${manwon(3_000_000)} 기준으로 식대 20만원만 챙겨도 월 ${won(employeePremiums(3_000_000).total - employeePremiums(2_800_000).total)}이 줄어듭니다.</p>
  </li>
  <li>
    <strong>2027년 예산을 세울 때 확정 요율만 넣었나</strong>
    <p>국민연금 10%·장기요양 13.90%·고용보험 2.0%는 확정, 건강보험 7.19%는 동결, 산재보험료율만 미고시입니다. 사업주라면 고용안정·직능과 업종별 산재 요율까지 넣어야 실제 인건비가 나옵니다.</p>
  </li>
  <li>
    <strong>사업주 부담까지 계산했나</strong>
    <p>보수월액 ${manwon(3_000_000)} 한 명에 붙는 4대보험료는 근로자 ${won(employeePremiums(3_000_000).total)}과 사업주 ${won(employerPremiums(3_000_000).total)}을 합쳐 월 ${won(employeePremiums(3_000_000).total + employerPremiums(3_000_000).total)}입니다.</p>
  </li>
  <li>
    <strong>명세서와 차이가 나면 근거를 확인했나</strong>
    <p>4월(건강보험)·7월(국민연금)에 기준이 바뀝니다. 그 달에 금액이 달라졌다면 오류가 아니라 재산정일 가능성이 큽니다. 4대사회보험 정보연계센터에서 사업장별 고지 내역을 볼 수 있습니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 보수월액으로 4대보험료 계산하기</strong>
    <p>보수월액을 넣으면 국민연금·건강보험·장기요양·고용보험 근로자 부담을 항목별로, 국민연금 상한에 걸렸는지까지 함께 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}four-insurance/">4대보험 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}unemployment/">실업급여 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
  <a href="${UP}salary-table/">연봉별 실수령액표</a>
</div>
`,
};

const leaveAllowanceGuide = {
  slug: 'annual-leave-allowance-weekly-holiday-pay-2026',
  category: '급여·노동',
  h1: '연차수당 얼마? 12월 31일 전에 확인',
  title:
    '연차수당 얼마? 12월 31일 전에 확인 — 2026 연차수당 계산·미사용 연차 소멸, 주휴수당 조건(주 15시간)',
  description:
    '12월 31일에 사라지는 미사용 연차의 연차수당 계산법(월 통상임금 ÷ 209 × 8 × 남은 일수)과 사용촉진 요건, 소멸 뒤 3년 시효, 2027년 6월 10일부터 시행되는 반차 청구권, 주 15시간·개근 기준 주휴수당까지 계산기와 같은 코드로 정리했습니다. 시급 10,320원과 2027년 10,700원 기준 금액도 함께 담았습니다.',
  summary:
    '월 통상임금 300만원·5일이면 574,160원. 연차수당 계산 3단계와 사용촉진 요건, 주휴수당 조건을 정리했습니다.',
  keywords: [
    '연차수당 계산',
    '미사용 연차수당',
    '연차 소멸',
    '연차 사용촉진',
    '주휴수당 조건',
    '주휴수당 계산',
    '2027 최저임금',
    '반차 연차',
  ],
  relatedGuides: [
    'salary-take-home-pay-2026',
    'four-insurance-rates-2026-2027',
    'unemployment-benefit-conditions-2026',
  ],
  related: ['annual-leave', 'part-time-pay', 'minimum-wage', 'salary'],
  // 노동·휴가 안내 글이라 기본(세무) 디스클레이머 대신 노무 안내를 쓴다.
  disclaimer:
    '이 글의 연차·주휴 규정과 최저임금은 2026년 12월 16일 확인 기준이며, 2026년 최저임금(시급 10,320원)과 2027년 최저임금(10,700원, 고용노동부고시 제2026-60호)으로 계산했습니다. 2027년 6월 10일 시행 예정인 연차 분할 청구의 단위·일수는 시행령 입법예고안(반일·연 5일)을 인용한 것으로 아직 확정되지 않았습니다. 계산 결과와 글의 숫자는 참고용이며 법률·노무 자문이 아닙니다. 취업규칙·근로계약과 사실관계에 따라 결론이 달라질 수 있으니 개별 사안은 고용노동부(1350)나 노무사에게 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  faq: [
    {
      q: '12월 31일에 연차가 정말 사라지나요?',
      a: '회계연도(1월 1일~12월 31일) 기준으로 연차를 주는 회사라면 그렇습니다. 2026년 1월 1일에 생긴 연차의 사용기간이 2026년 12월 31일까지이고, 쓰지 못하면 소멸합니다(근로기준법 제60조 제7항, 2027년 6월 10일부터는 제8항). 다만 회사가 제61조의 사용촉진을 적법하게 하지 않았다면 휴가만 사라질 뿐 미사용수당 청구권은 남습니다. 입사일 기준 회사는 소멸일이 입사일 전날입니다.',
    },
    {
      q: '회사가 연차를 안 써도 된다고 하면 수당을 받을 수 있나요?',
      a: '받을 수 있습니다. 다만 회사가 사용기간이 끝나기 6개월 전에 근로자별 서면으로 촉구하고 2개월 전까지 시기를 서면으로 통보하는 두 단계를 모두 마쳤다면 보상 의무가 면제됩니다. 사내 공고·구두로 했거나 1차 없이 2차만 했다면 요건을 못 채운 것이므로 수당을 청구할 수 있습니다. 12월 중순에 처음 촉구하는 것으로는 올해 연차를 소멸시키지 못합니다.',
    },
    {
      q: '연차수당은 얼마로 계산하나요?',
      a: `1일 통상임금 × 남은 일수입니다. 월 통상임금 ${manwon(3_000_000)}이면 시간급 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 3_000_000, unusedDays: 1 }).hourlyOrdinaryWage)}원(${num(3_000_000)} ÷ 209), 1일 통상임금 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 3_000_000, unusedDays: 1 }).dailyOrdinaryWage)}원, 5일이면 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 3_000_000, unusedDays: 5 }).allowance)}원입니다. 취업규칙에 정한 바가 없으면 통상임금이 기준이고, 휴가청구권이 살아 있던 마지막 달의 임금으로 계산합니다.`,
    },
    {
      q: '1년만 일하고 그만두면 연차수당을 못 받나요?',
      a: '15일분은 받기 어렵습니다. 15일 연차는 1년간의 근로를 마친 다음 날에도 근로관계가 남아 있어야 발생하기 때문입니다(대법원 2021다227100, 고용노동부 해석 변경). 대신 1년 미만 기간에 개근한 달마다 생긴 월 단위 연차(최대 11일)는 청구할 수 있습니다. 퇴사일을 며칠 늦추는 것만으로 정산 금액이 크게 달라집니다.',
    },
    {
      q: '주휴수당은 5인 미만 사업장이나 주 15시간 미만 알바도 받나요?',
      a: `5인 미만은 받습니다. 근로기준법 시행령 별표 1에 제55조 제1항(주휴일)이 들어 있기 때문입니다. 반면 연차(제60조)는 5인 미만에 적용되지 않습니다. 4주 평균 1주 소정근로시간이 15시간 미만이면 주휴·연차가 모두 적용되지 않습니다. 2026년 시급 ${num(MINIMUM_WAGE.hourly)}원으로 주 20시간 일하면 주휴수당은 ${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).weeklyHolidayPay)}원입니다.`,
    },
    {
      q: '반차나 시간 단위 연차는 언제부터 쓸 수 있나요?',
      a: '법에 근거한 청구권은 2027년 6월 10일부터입니다(개정 근로기준법 제60조 제5항, 법률 제21784호). 단위와 일수는 시행령이 정하는데, 2026년 12월 16일 현재 반일·연 5일이라는 입법예고안(공고 제2026-361호)만 있고 공포되지 않았습니다. 그때까지는 취업규칙과 노사 합의에 따릅니다.',
    },
    {
      q: '연차수당도 퇴직금에 들어가나요?',
      a: '들어갑니다. 연차수당은 퇴직 전 3개월 임금에 포함되어 평균임금을 올리므로, 퇴직 직전에 정산받으면 퇴직금도 늘어납니다. 반대로 퇴직금 산정에서 연차수당을 빼고 정산하는 관행은 근로기준법에 어긋납니다.',
    },
  ],
  body: () => `
<p class="lead">12월이면 회사와 직원 사이에 가장 자주 오가는 질문이 &lsquo;남은 연차 어떻게 되나&rsquo;입니다. 회계연도(1월 1일~12월 31일) 기준으로 연차를 주는 회사는 2026년 12월 31일이 2026년 연차의 마지막 날이고, 오늘(12월 16일)부터 15일 남았습니다. 월 통상임금 ${manwon(3_000_000)}인 사람이 5일을 못 쓰고 넘기면 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 3_000_000, unusedDays: 5 }).allowance)}원이 연차수당으로 남습니다. 반대로 회사가 근로기준법 제61조의 사용촉진을 적법하게 마쳤다면 그 돈은 사라집니다. 이 글은 ① 12월 31일에 무엇이 사라지는지, ② 연차수당을 어떤 순서로 계산하는지, ③ 주휴수당은 누구에게 얼마가 붙는지를 2026년 12월 16일 확인한 법령과 <a href="${UP}annual-leave/">계산기</a>와 같은 코드로 정리했습니다. 2027년 6월 10일부터 시행되는 반차(분할) 청구권도 확정된 것과 아닌 것을 나눠 적었습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#dec31">12월 31일에 사라지는 연차</a></li>
    <li><a href="#accrual">연차는 며칠 생기나</a></li>
    <li><a href="#calc">연차수당 계산 3단계</a></li>
    <li><a href="#ordinary">통상임금에 무엇이 들어가나</a></li>
    <li><a href="#table">며칠 남았을 때 얼마</a></li>
    <li><a href="#promotion">사용촉진 — 서면 절차를 밟았나</a></li>
    <li><a href="#claim">소멸 뒤에 청구하기</a></li>
    <li><a href="#y2027">2027년 6월 10일부터 반차</a></li>
    <li><a href="#weekly">주휴수당 조건과 계산</a></li>
    <li><a href="#scope">5인 미만·주 15시간 미만</a></li>
    <li><a href="#checklist">체크리스트</a></li>
  </ol>
</nav>

<h2 id="dec31">1. 12월 31일에 사라지는 연차</h2>
<p>근로기준법은 연차를 &lsquo;1년간&rsquo; 쓰는 것으로 정합니다. 그 1년이 언제 시작하는지는 법에 없고 취업규칙이 정합니다. 직원마다 입사일을 기산일로 삼는 <strong>입사일 기준</strong>과 전 직원을 1월 1일~12월 31일로 묶는 <strong>회계연도 기준</strong> 두 가지가 쓰입니다. 고용노동부는 원칙이 입사일 기준이지만 노무관리 편의를 위해 취업규칙으로 회계연도를 쓸 수 있고, 그때도 근로자에게 불리하지 않아야 한다고 봅니다(임금근로시간정책팀-489, 2008. 2. 28.; 근로개선정책과-5352, 2011. 12. 19.).</p>
<p>회계연도 기준 회사라면 <strong>2026년 1월 1일에 생긴 연차의 사용기간이 2026년 12월 31일까지</strong>입니다. 이 연차는 2025년 한 해 출근율로 생긴 것입니다. 2027년 1월 1일에는 2026년 출근율로 새 연차가 생기고, 쓰지 못한 지난 연차는 그날 사라집니다.</p>
<p>입사일 기준이면 날짜가 다릅니다. 3월 1일 입사자는 3월 1일부터 이듬해 2월 말까지가 사용기간이라 소멸은 2월 말입니다. 자기 회사가 어느 쪽인지는 취업규칙(또는 취업규칙을 대신하는 인사규정·근로계약서)의 연차 조항에 &lsquo;회계연도&rsquo; 또는 &lsquo;1월 1일&rsquo;이 적혀 있는지로 확인합니다.</p>
<p>중도 입사자는 회계연도 기준에서도 손해가 없어야 합니다. 입사 첫해는 근속기간에 비례해 다음 연도 1월 1일에 주고(15일 × 재직일수 ÷ 365), 1년 미만 기간의 월 단위 연차(최대 11일)는 입사일 기준으로 따로 줍니다. 퇴직할 때는 회계연도 기준으로 준 일수와 입사일 기준으로 계산한 일수를 비교해 <strong>부족하면 차액을 수당으로 정산</strong>해야 합니다.</p>
<div class="callout">
  <strong>쓰는 것이 대체로 유리합니다</strong>
  <p>연차는 쓸 때 하루 통상임금만큼의 유급휴가이고, 못 쓰면 같은 금액이 수당으로 남습니다. 금액은 같아 보이지만 수당은 근로소득으로 과세되고, 회사가 사용촉진을 마쳤다면 아예 없어집니다. 12월 말에 몰아 쓰기 어렵다면 반차처럼 나눠 쓰는 편이 안전합니다.</p>
</div>
<p>쓰지 못한 연차를 다음 해로 넘기는 것은 근로자와 회사가 합의하면 가능하지만, 회사가 일방적으로 넘기거나 없앨 수는 없습니다(고용노동부 행정해석). 이월한 연차도 기한이 지나면 결국 수당으로 정산해야 합니다.</p>

<h2 id="accrual">2. 연차는 며칠 생기나</h2>
<p>근로기준법 제60조는 일수를 세 갈래로 정합니다. 1년간 80% 이상 출근하면 15일(제1항), 1년 미만이거나 출근율이 80%에 못 미치면 1개월 개근에 1일(제2항, 최대 11일), 3년 이상 계속 근로하면 최초 1년을 넘는 2년마다 1일을 더해 최대 25일(제4항)입니다.</p>
${accrualTable()}
<p>출근율을 셀 때 결근으로 치지 않는 기간도 있습니다. 업무상 부상·질병으로 쉰 기간, 출산전후휴가, 육아휴직, 육아기·임신기 근로시간 단축으로 줄인 시간은 출근한 것으로 봅니다(같은 조 제6항, 2027년 6월 10일부터는 제7항). 육아휴직을 다녀왔다고 그해 연차가 깎이지 않는 이유입니다.</p>
<p>주의할 점이 하나 있습니다. <strong>1년 계약직으로 딱 1년만 일하고 퇴사하면 15일 연차는 생기지 않습니다.</strong> 15일은 1년간의 근로를 마친 다음 날에도 근로관계가 남아 있어야 발생하기 때문입니다. 대법원 2021다227100 판결 뒤 고용노동부 해석이 이렇게 바뀌었고, 그 경우 청구할 수 있는 것은 1년 미만 기간의 월 단위 연차(최대 11일)뿐입니다. 퇴사일을 며칠 늦추는 것만으로 정산 금액이 크게 달라지는 이유입니다.</p>

<h2 id="calc">3. 연차수당 계산 3단계</h2>
<p>공식은 한 줄입니다. <strong>연차수당 = 1일 통상임금 × 미사용 연차일수.</strong> 1일 통상임금을 만드는 데 두 단계가 더 필요합니다.</p>
${allowanceStepsTable()}
<p>209시간은 주 40시간 근무자의 월 통상임금 산정 기준시간 수입니다. (주 소정근로 40시간 + 유급주휴 8시간) × 365일 ÷ 7일 ÷ 12개월 = 208.57시간인데, 최저임금 월 환산액도 같은 209시간을 씁니다(근로기준법 시행령 제6조 제2항 제4호). 8시간은 1일 소정근로시간이고(같은 영 제6조 제3항), 1일 7시간 근무자라면 7시간을 곱합니다.</p>
<p>기준이 되는 임금은 통상임금입니다. 취업규칙이 평균임금으로 정했다면 평균임금을 쓰지만, 정한 바가 없으면 통상임금이 원칙입니다(대법원 2018다239110). 그리고 <strong>언제의 임금인지</strong>가 중요합니다. 소멸한 뒤 월급이 올라도 소급되지 않고, 휴가청구권이 살아 있던 마지막 달의 통상임금으로 계산합니다(근로개선정책과-4218, 2013. 7. 18.). 올해 12월 31일에 소멸하는 연차는 12월 통상임금이 기준입니다.</p>

<h2 id="ordinary">4. 통상임금에 무엇이 들어가나</h2>
<p>통상임금은 &lsquo;정기적이고 일률적으로 소정근로 또는 총 근로에 대하여 지급하기로 정한&rsquo; 임금입니다(근로기준법 시행령 제6조 제1항). 정기성(정해진 시기에 매달·매분기), 일률성(모든 근로자에게 같은 조건으로), 고정성(근무일수·성과와 무관하게) 세 가지가 함께 필요합니다.</p>
<ul class="notes">
  <li><strong>들어가는 것</strong> — 기본급, 직책수당·자격수당·기술수당처럼 매달 고정으로 붙는 수당, 매월 일정액을 지급하기로 정한 식대·교통보조금(지급 조건과 실제 운용에 따라 판단이 갈립니다).</li>
  <li><strong>빠지는 것</strong> — 실적에 따라 달라지는 성과급, 실제 근무일에 비례해 나오는 연장·야간·휴일근로수당, 실비 변상 성격의 출장비.</li>
  <li><strong>하한선</strong> — 2026년 최저임금 월 환산액 ${num(MINIMUM_WAGE.monthly)}원이면 1일 통상임금이 ${num(computeAnnualLeave({ monthlyOrdinaryWage: MINIMUM_WAGE.monthly, unusedDays: 1 }).dailyOrdinaryWage)}원입니다. 여기에 15일을 곱한 ${num(computeAnnualLeave({ monthlyOrdinaryWage: MINIMUM_WAGE.monthly, unusedDays: 15 }).allowance)}원이 최저임금 근로자가 받을 수 있는 연차수당의 하한입니다. 2027년에는 1일 ${num(computeAnnualLeave({ monthlyOrdinaryWage: computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 40 }).monthlyPay, unusedDays: 1 }).dailyOrdinaryWage)}원, 15일 ${num(computeAnnualLeave({ monthlyOrdinaryWage: computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 40 }).monthlyPay, unusedDays: 15 }).allowance)}원이 됩니다.</li>
</ul>
<p>통상임금의 범위는 판례로 넓어져 왔습니다. 회사가 &lsquo;통상임금이 아니다&rsquo;라고 규정했다는 이유만으로 빠지지는 않으므로, 급여명세서의 고정 수당이 통상임금에서 빠져 있다면 고용노동부 상담(1350)이나 노무사에게 한 번 확인해 볼 만합니다.</p>

<h2 id="table">5. 며칠 남았을 때 얼마</h2>
<p>월 통상임금과 남은 일수만 알면 금액이 나옵니다. 아래 표는 계산기와 같은 코드로 계산했습니다.</p>
${allowanceTable()}
<p>같은 5일이라도 월 통상임금이 ${manwon(6_000_000)}이면 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 6_000_000, unusedDays: 5 }).allowance)}원으로 ${manwon(3_000_000)}의 두 배가 됩니다. 반대로 3일만 남았다면 ${manwon(3_000_000)} 기준 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 3_000_000, unusedDays: 3 }).allowance)}원입니다. 남은 일수를 먼저 확인하고, 회사가 사용촉진을 했는지를 그다음에 확인하는 순서가 좋습니다.</p>

<h2 id="promotion">6. 사용촉진 — 서면 절차를 밟았나</h2>
<p>연차수당을 없앨 수 있는 길은 사용촉진뿐입니다. 근로기준법 제61조는 두 단계를 요구합니다. ① 사용기간이 끝나기 <strong>6개월 전</strong>을 기준으로 10일 이내에 남은 일수를 알려주고 사용 시기를 정해 통보하라고 <strong>근로자별 서면</strong>으로 촉구하고, ② 그래도 10일 안에 답이 없으면 끝나기 <strong>2개월 전까지</strong> 회사가 시기를 정해 서면으로 통보하는 것입니다. 두 단계를 모두 밟았는데도 근로자가 쓰지 않아 소멸하면 보상 의무가 면제됩니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>12월 31일 소멸 기준</th><th>기한</th><th>회사가 해야 할 일</th></tr></thead>
  <tbody>
    <tr><td>1차 촉구</td><td class="val">7월 1~10일</td><td class="note">남은 일수와 사용 시기 통보를 근로자별 서면으로 요구</td></tr>
    <tr><td>2차 통보</td><td class="val">10월 31일까지</td><td class="note">근로자가 시기를 정하지 않으면 회사가 지정해 서면 통보</td></tr>
    <tr class="hl"><td>휴가 사용</td><td class="val">12월 31일까지</td><td class="note">지정된 날에 나오지 않으면 소멸</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">1년 미만 근로자의 월 단위 연차는 기한이 다릅니다 — 1년이 끝나기 3개월 전 10일 이내에 1차 촉구, 1개월 전까지 2차 통보(제61조 제2항).</p>
<p>실무에서 자주 어긋나는 지점이 여기입니다. <strong>사내 공고나 구두로 한 촉구는 효력이 없고</strong> 근로자별 서면이어야 하며, 1차 촉구 시기를 놓쳤다면 2차만 해서는 부족합니다. 요건이 하나라도 빠지면 사용촉진은 없던 것이 되고 연차수당 지급 의무가 그대로 남습니다. 그래서 지금(12월 중순)에 회사가 처음으로 &lsquo;남은 연차를 쓰라&rsquo;고 문서를 보내도, 7월 기한을 이미 넘겼으므로 올해 연차를 소멸시키지는 못합니다.</p>
<p>또 하나. 회사가 지정한 휴가일에 근로자가 출근했는데 회사가 노무 제공을 받지 않는다는 뜻을 분명히 밝히지 않았다면, 그 휴가는 소멸한 것으로 보지 않습니다(대법원 2019다279283). 지정 통보만으로 끝나지 않는다는 뜻입니다. 반대로 적법한 사용촉진을 마친 뒤라도 <strong>퇴직하는 근로자의 잔여 연차는 수당으로 정산</strong>해야 합니다. 퇴직하면 촉구로 지정한 날을 쓸 수 없기 때문입니다.</p>

<h2 id="claim">7. 소멸 뒤에 청구하기 — 3년, 14일</h2>
<p>연차는 소멸하지만 그 임금까지 사라지지는 않습니다. 미사용 연차수당 청구권은 <strong>휴가청구권이 소멸한 날의 다음 날</strong>에 생깁니다(대법원 94다47155). 지급 시기는 취업규칙에 정한 바를 따르고, 정한 바가 없으면 소멸 뒤 첫 임금 정기지급일이 실무 기준입니다. 12월 31일에 소멸한 연차라면 1월 급여명세서에 들어왔는지 확인하세요.</p>
<ul class="notes">
  <li><strong>퇴직하면 14일</strong> — 퇴직일부터 14일 이내에 임금·퇴직금과 함께 지급해야 하고(근로기준법 제36조), 늦어지면 연 20%의 지연이자가 붙습니다(제37조, 시행령 제17조).</li>
  <li><strong>청구 시효는 3년</strong> — 임금채권 소멸시효가 3년이라(제49조) 청구권이 생긴 날부터 3년이 지나면 받을 수 없습니다. 2023년에 소멸한 연차수당은 2026년이 마지막 해입니다.</li>
  <li><strong>못 받으면 진정</strong> — 사용촉진 요건이 갖춰지지 않았는데도 지급을 거절하면 임금체불입니다. 관할 지방고용노동청에 진정을 넣을 수 있고, 촉구·통보 문서와 급여명세서, 연차 사용 내역을 모아 두면 판단이 빨라집니다.</li>
  <li><strong>퇴직금에도 영향</strong> — 연차수당은 퇴직 전 3개월 임금에 포함되어 평균임금을 올립니다. 퇴직 직전에 연차수당을 정산받으면 퇴직금도 조금 늘어납니다. <a href="${UP}severance/">퇴직금 계산기</a>에서 확인할 수 있습니다.</li>
</ul>

<h2 id="y2027">8. 2027년 6월 10일부터 반차를 청구할 수 있다</h2>
<p>지금은 연차가 &lsquo;일&rsquo; 단위입니다. 반차·반반차는 취업규칙이나 노사 합의로 운영하는 제도이고, 근로자가 법에 근거해 요구할 수는 없습니다. 고용노동부는 당사자 합의로 반일을 휴가로 쓰는 것은 위법이 아니라고 봅니다(근기 68207-1666, 1996. 12. 19.).</p>
<p>2026년 6월 9일 공포된 개정 근로기준법(법률 제21784호)이 이 구조를 바꿉니다. <strong>2027년 6월 10일부터</strong> 근로자가 대통령령이 정한 시간단위·일수 범위에서 연차를 나눠 청구하면 사용자는 부여해야 하고(제60조 제5항 신설), 연차의 청구나 사용을 이유로 해고·불리한 처우를 하면 500만원 이하의 벌금 대상이 됩니다(제60조 제9항 신설, 제114조 제1호). 정당한 분할 청구를 거부하면 2년 이하 징역 또는 2천만원 이하 벌금입니다(제110조 제1호).</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>2027년 6월 9일까지</th><th>2027년 6월 10일부터</th></tr></thead>
  <tbody>
    <tr><td>반차·시간 단위 사용</td><td class="note">회사 규정·노사 합의에 따름</td><td class="note">시행령 범위 안 청구는 부여 의무(제60조 제5항)</td></tr>
    <tr><td>시기 변경</td><td class="note">사업 운영에 막대한 지장이 있을 때만</td><td class="note">분할 청구에도 같은 기준(제60조 제6항)</td></tr>
    <tr><td>불이익 금지</td><td class="note">명문 규정 없음</td><td class="note">해고·불리한 처우 금지, 500만원 이하 벌금(제60조 제9항)</td></tr>
  </tbody>
</table>
</div>
<p><strong>반일·연 5일은 아직 확정이 아닙니다.</strong> 구체적인 단위와 일수는 시행령에 맡겨졌고, 고용노동부는 2026년 7월 13일부터 8월 24일까지 입법예고한 개정령안(공고 제2026-361호)에서 &lsquo;반일(半日)과 연 5일&rsquo;을 제시했습니다. 2026년 12월 16일 현재 이 시행령은 공포되지 않았으므로 확정되는 내용에 따라 달라질 수 있습니다. 개정령안대로면 회사가 반드시 받아줘야 하는 범위는 반일씩 1년에 10번이고, 1시간·2시간 단위나 연 5일을 넘는 청구는 회사 규정을 따릅니다. 회사가 이보다 넓게 허용하는 것은 언제든 가능합니다.</p>
<p>조문 번호도 함께 움직입니다. 지금은 청구 시기가 제60조 제5항, 출근 간주가 제6항, 소멸이 제7항인데, 2027년 6월 10일부터 분할 청구가 제5항으로 들어가면서 각각 제6항·제7항·제8항으로 한 칸씩 밀립니다. 회사 규정이나 사내 자료가 &lsquo;제7항&rsquo;을 인용하고 있다면 어느 시행본의 조문인지 확인해야 합니다.</p>
<p>같은 개정에 휴게시간 조항도 들어 있습니다. 근로시간이 4시간인 날 근로자가 휴게시간을 쓰지 않겠다고 명시적으로 요청하면 30분 휴게를 주지 않아도 되는데, 이쪽은 <strong>2026년 12월 10일부터 이미 시행</strong> 중입니다(제54조 제1항 단서). 반차를 써서 4시간만 일하는 날과 맞물리는 규정입니다.</p>

<h2 id="weekly">9. 주휴수당 — 조건과 계산</h2>
<p>주휴수당은 연차와 근거 조문이 다릅니다. 사용자는 근로자에게 1주에 평균 1회 이상 유급휴일을 주어야 하고(근로기준법 제55조 제1항), 그 휴일은 <strong>1주 동안의 소정근로일을 개근한</strong> 근로자에게 줍니다(시행령 제30조 제1항). 조건은 두 가지입니다 — 4주를 평균해 1주 소정근로시간이 15시간 이상(제18조 제3항), 그리고 그 주의 소정근로일 개근.</p>
<p>개근은 결근이 없는 상태입니다. 지각·조퇴는 결근이 아니므로 그 주에 지각·조퇴를 합쳐 8시간을 못 채웠더라도 주휴수당은 나옵니다(근로기준과-5560, 2009. 12. 23.). 반대로 연차를 쓴 날은 소정근로일에서 빠지므로, 남은 날을 개근했다면 주휴수당이 발생합니다(근로조건지도과-3102, 2008. 8. 8.).</p>
<p>금액은 <strong>1일 소정근로시간 × 시급</strong>입니다. 통상근로자가 주 5일·40시간이면 주휴시간은 <strong>주 소정근로시간 ÷ 40 × 8</strong>이고, 단시간근로자의 1일 소정근로시간은 4주 소정근로시간을 그 기간 통상근로자의 총 소정근로일 수로 나눠 구합니다(시행령 별표 2 제2호). 두 방식은 주 5일 근무 사업장에서 같은 값이 나옵니다.</p>
${weeklyHolidayTable()}
<p>주 20시간(하루 4시간 × 5일) 알바를 예로 들면 이렇습니다. 주 소정근로 20시간 × ${num(MINIMUM_WAGE.hourly)}원 = ${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).weeklyPay - computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).weeklyHolidayPay)}원, 주휴 4시간 × ${num(MINIMUM_WAGE.hourly)}원 = ${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).weeklyHolidayPay)}원, 합쳐 주 ${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).weeklyPay)}원입니다. 월 소정근로시간 ${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).monthlyHours)}시간으로 환산하면 월 ${num(computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 }).monthlyPay)}원입니다. 2027년 시급 ${num(MIN_WAGE_2027)}원이면 주휴수당이 ${num(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).weeklyHolidayPay)}원, 월급이 ${num(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).monthlyPay)}원이 됩니다. <a href="${UP}part-time-pay/">알바 급여 계산기</a>에 시급·하루 시간·주 근무일수를 넣으면 같은 값이 나옵니다.</p>
<p>빠지기 쉬운 예외가 둘 있습니다. <strong>퇴직하는 주</strong>는 주를 개근했더라도 주휴수당이 발생하지 않습니다(고용노동부 상담). 그리고 4주 평균 15시간이 기준이라, 어느 한 주가 15시간을 밑돌아도 4주 평균이 넘으면 그 주의 주휴수당은 나옵니다.</p>

<h2 id="scope">10. 5인 미만·주 15시간 미만</h2>
<p>주휴수당과 연차는 적용 범위가 다릅니다. 상시 4명 이하 사업장에 적용하는 규정을 모은 근로기준법 시행령 별표 1(2026. 12. 7. 개정)에는 제55조 제1항(주휴일)은 있고 제60조(연차)는 없습니다. 그래서 <strong>5인 미만 사업장에서도 주휴수당은 받지만 연차·연차수당은 법으로 보장되지 않습니다.</strong> 관공서 공휴일을 유급으로 보장하는 제55조 제2항도 5인 미만에는 적용되지 않습니다.</p>
<p>주 15시간 기준은 둘 다에 걸립니다. 4주를 평균해 1주 소정근로시간이 15시간 미만이면 주휴일 규정과 연차 규정이 함께 적용되지 않습니다(제18조 제3항). 4주 평균이 15시간을 넘으면 5인 미만이라도 주휴수당은 나옵니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>사업장·근로 형태</th><th>주휴수당</th><th>연차·연차수당</th></tr></thead>
  <tbody>
    <tr><td>5인 이상 · 주 15시간 이상</td><td class="val">있음</td><td class="val">있음</td></tr>
    <tr><td>5인 미만 · 주 15시간 이상</td><td class="val">있음</td><td class="val">없음 (별표 1에 제60조 없음)</td></tr>
    <tr><td>주 15시간 미만 (4주 평균)</td><td class="val">없음</td><td class="val">없음</td></tr>
  </tbody>
</table>
</div>
<p>&lsquo;상시 5인&rsquo;은 정규직 수가 아니라 계산으로 정합니다. 산정 사유가 생긴 날 이전 1개월 동안 사용한 근로자 연인원을 그 기간 가동일수로 나눈 값이고, 그 값이 5인에 못 미쳐도 일별 근로자 수가 5인 미만인 날이 절반 미만이면 5인 이상 사업장으로 봅니다(시행령 제7조의2). 연차는 여기에 조건이 하나 더 붙어, 사유 발생일 전 1년 동안 계속 5명 이상을 쓴 사업장에만 적용됩니다(같은 조 제3항). 5인 미만이라도 근로계약이나 취업규칙에서 연차를 주기로 정했다면 그 약정을 따라야 합니다(근로기준정책과-1937, 2023. 6. 16.).</p>

<h2 id="checklist">11. 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>내 연차의 소멸일이 언제인지 확인했다</strong>
    <p>취업규칙의 연차 조항에서 회계연도 기준인지 입사일 기준인지 봅니다. 회계연도라면 12월 31일, 입사일 기준이라면 입사일 전날이 사용기간의 끝입니다.</p>
  </li>
  <li>
    <strong>남은 일수와 통상임금으로 금액을 계산했다</strong>
    <p>월 통상임금 ÷ 209 × 8 × 남은 일수입니다. ${manwon(3_000_000)}·5일이면 ${num(computeAnnualLeave({ monthlyOrdinaryWage: 3_000_000, unusedDays: 5 }).allowance)}원입니다. <a href="${UP}annual-leave/">연차수당 계산기</a>에 넣으면 1일 통상임금까지 나옵니다.</p>
  </li>
  <li>
    <strong>회사의 사용촉진 서면을 받은 적이 있는지 봤다</strong>
    <p>근로자별 서면으로 남은 일수 통보와 사용 시기 촉구를 받았는지 확인합니다. 사내 공고·구두, 1차 없이 2차만 한 경우는 요건을 못 채운 것입니다.</p>
  </li>
  <li>
    <strong>12월 31일 전에 쓸 수 있는 날을 먼저 잡았다</strong>
    <p>수당은 임금으로 남지만 회사가 촉진을 마쳤다면 사라집니다. 반차·반일로 나눠 쓰는 것도 방법입니다.</p>
  </li>
  <li>
    <strong>퇴직 예정이라면 14일 정산을 확인했다</strong>
    <p>퇴직일부터 14일 안에 임금·퇴직금과 함께 지급해야 합니다(제36조). 늦으면 연 20% 지연이자가 붙습니다.</p>
  </li>
  <li>
    <strong>알바·단시간이면 주 15시간과 개근을 확인했다</strong>
    <p>4주 평균 15시간 이상이고 소정근로일을 개근했다면 주휴수당이 나옵니다. 지각·조퇴는 결근이 아닙니다.</p>
  </li>
  <li>
    <strong>5인 미만 사업장이라면 받을 수 있는 것부터 정리했다</strong>
    <p>주휴수당은 받고 연차는 법정 의무가 아닙니다. 근로계약에 연차 조항이 있다면 그 약정이 기준입니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 통상임금으로 연차수당 계산하기</strong>
    <p>월 통상임금과 미사용 연차일수를 넣으면 1일 통상임금과 연차수당을 단계별로 보여주고, 근속연수별 발생 연차일수도 함께 계산합니다.</p>
  </div>
  <a class="btn" href="${UP}annual-leave/">연차수당 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}annual-leave/">연차수당 계산기</a>
  <a href="${UP}part-time-pay/">알바 급여 계산기(주휴수당)</a>
  <a href="${UP}minimum-wage/">최저임금·주휴수당 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}severance/">퇴직금 계산기</a>
</div>
`,
};

/**
 * 소득공제 vs 세액공제 가이드 — 표 숫자는 전부 계산기와 같은 순서로 뽑는다.
 *
 * 계산기(/year-end/)에는 "임의의 소득공제 100만원" 같은 입력칸이 없으므로, 기준선(공제
 * 항목 0)은 computeYearEnd 에서 받고 세액 단계만 다시 계산하는 yeSolve()를 둔다.
 * 기준선의 결정세액은 computeYearEnd 와 같다(2026-12-17 대조). 특별세액공제 100만원처럼
 * 계산기에 없는 값도 이 함수로만 만든다.
 */
const YE_STD = { dependents: 1, children: 0 };

function yeSolve({ gross, extraDeduction = 0, extraSpecialCredit = 0 }) {
  const base = computeYearEnd({ grossSalary: gross, ...YE_STD });
  const taxBase = Math.max(0, base.taxBase - extraDeduction);
  const computedTax = progressiveTax(taxBase, INCOME_TAX_BRACKETS);
  const earnedCredit = earnedIncomeTaxCredit(computedTax, gross);
  // 표준세액공제 13만원은 '특별세액공제'를 신청하지 않았을 때만 준다(소득세법 §59의4①).
  // 연금계좌·자녀 세액공제는 여기에 걸리지 않으므로 extraSpecialCredit 에만 반응한다.
  const standardCredit = extraSpecialCredit > 0 ? 0 : STANDARD_TAX_CREDIT;
  const credits = earnedCredit + base.childCredit + extraSpecialCredit + standardCredit;
  const determinedTax = Math.max(0, computedTax - credits);
  return { base, taxBase, computedTax, earnedCredit, credits, determinedTax };
}

/** 소득공제 amount 원이 줄여 주는 세금(지방소득세 포함). */
function yeDeductionValue(gross, amount = 1_000_000) {
  const a = yeSolve({ gross });
  const b = yeSolve({ gross, extraDeduction: amount });
  return Math.round((a.determinedTax - b.determinedTax) * (1 + LOCAL_INCOME_TAX_RATE));
}

/** 특별세액공제 amount 원이 줄여 주는 세금(지방소득세 포함). */
function yeCreditValue(gross, amount = 1_000_000) {
  const a = yeSolve({ gross });
  const b = yeSolve({ gross, extraSpecialCredit: amount });
  return Math.round((a.determinedTax - b.determinedTax) * (1 + LOCAL_INCOME_TAX_RATE));
}

/** 그 총급여의 과세표준이 놓인 구간의 한계세율. */
function yeMarginalRate(gross) {
  const { taxBase } = yeSolve({ gross });
  return INCOME_TAX_BRACKETS.find((b) => taxBase <= b.upTo).rate;
}

/** 그 총급여·항목으로 계산기와 같은 방식으로 계산한다. */
const ye = (gross, over = {}) => computeYearEnd({ grossSalary: gross, ...YE_STD, ...over });

/** 그 항목을 넣었을 때 줄어드는 세금(지방소득세 포함). */
const yeSaving = (gross, over) =>
  Math.round((ye(gross).determinedTax - ye(gross, over).determinedTax) * (1 + LOCAL_INCOME_TAX_RATE));

/** 카드 사용액을 바꿨을 때의 절세 — 총급여 25% 문턱을 신용카드로 이미 채운 상태와 비교한다. */
const yeCardSaving = (gross, spend) =>
  Math.round(
    (ye(gross, { creditCard: 12_500_000 }).determinedTax -
      ye(gross, { creditCard: 12_500_000, ...spend }).determinedTax) *
      (1 + LOCAL_INCOME_TAX_RATE),
  );

/** 총급여 5,000만원·본인 1명의 결정세액까지 가는 과정. */
function yeFlowTable() {
  const r = computeYearEnd({ grossSalary: 50_000_000, ...YE_STD });
  const rows = [
    ['총급여액', r.earnedIncomeAmount + r.earnedDeduction, '비과세(식대 등)를 뺀 연봉', ''],
    ['− 근로소득공제', -r.earnedDeduction, '소득세법 §47, 한도 2,000만원', ''],
    ['= 근로소득금액', r.earnedIncomeAmount, '', 'sub'],
    ['− 기본공제', -r.personalDeduction, '본인 1명 × 150만원(§50)', ''],
    ['− 연금보험료공제', -r.pensionInsurance, '국민연금 본인부담 연액 전액(§51)', ''],
    ['− 보험료 특별소득공제', -r.otherInsurance, '건강·장기요양·고용보험 본인부담 연액(§52)', ''],
    ['= 과세표준', r.taxBase, '여기까지가 소득공제', 'hl'],
    ['산출세액', r.computedTax, '과세표준 × 15% − 누진공제 126만원(§55)', ''],
    ['− 근로소득세액공제', -r.earnedCredit, '산출세액의 55%·30%, 총급여별 한도(§59)', ''],
    ['− 표준세액공제', -r.standardCredit, '특별세액공제를 안 쓸 때 13만원(§59의4)', ''],
    ['= 결정세액', r.determinedTax, '여기서 빼는 것이 세액공제', 'hl'],
    ['지방소득세', r.localTax, '결정세액의 10%', ''],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 순서</th><th>금액(원)</th><th>근거</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, note, cls]) =>
      `<tr${cls === 'hl' ? ' class="hl"' : ''}><td>${label}</td><td class="val">${value < 0 ? '-' : ''}${num(Math.abs(value))}</td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 총급여 5,000만원·부양가족 본인 1명 기준. 같은 조건을 <a href="${UP}year-end/">연말정산 환급금 계산기</a>에 넣으면 같은 값이 나옵니다.</p>`;
}

/** 같은 사람에게 항목을 하나씩 붙였을 때 결정세액이 얼마나 줄어드는지. */
function yeItemTable() {
  const base = computeYearEnd({ grossSalary: 50_000_000, ...YE_STD });
  const cases = [
    ['신용카드만 2,000만원', { creditCard: 20_000_000 }],
    ['신용 1,250만 + 체크 750만', { creditCard: 12_500_000, debitCard: 7_500_000 }],
    ['의료비 300만원', { medical: 3_000_000 }],
    ['월세 720만원(월 60만)', { monthlyRent: 7_200_000 }],
    ['연금저축 600만 + IRP 300만', { pensionAccount: 9_000_000 }],
    ['교육비 300만원', { education: 3_000_000 }],
    ['보장성보험료 100만원', { insurance: 1_000_000 }],
    ['기부금 50만원', { donation: 500_000 }],
    ['기부금 100만원', { donation: 1_000_000 }],
  ];
  const rows = cases.map(([label, v]) => {
    const r = computeYearEnd({ grossSalary: 50_000_000, ...YE_STD, ...v });
    const credits =
      r.medicalCredit + r.educationCredit + r.insuranceCredit + r.donationCredit + r.rentCredit + r.pensionCredit;
    const saving = Math.round((base.determinedTax - r.determinedTax) * (1 + LOCAL_INCOME_TAX_RATE));
    return `<tr><td>${label}</td><td class="val">${r.cardDeduction ? num(r.cardDeduction) : '—'}</td><td class="val">${credits ? num(credits) : '—'}</td><td class="val"><strong>${saving < 0 ? '-' : ''}${num(Math.abs(saving))}</strong></td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>항목(하나만 넣었을 때)</th><th>소득공제</th><th>세액공제</th><th>세금이 줄어드는 액수</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 총급여 5,000만원·본인 1명, 다른 공제는 하나도 없는 상태에서 계산했습니다. &lsquo;세금이 줄어드는 액수&rsquo;는 소득세와 지방소득세를 합친 값입니다. 표준세액공제 13만원을 잃는 항목은 그만큼 깎여, 보험료 100만원과 기부금 50만원은 오히려 마이너스가 됩니다.</p>`;
}

/** 소득공제 100만원의 값 — 한계세율이 결정한다. */
function yeDeductionTable() {
  const grosses = [25_000_000, 30_000_000, 35_000_000, 40_000_000, 50_000_000, 60_000_000, 80_000_000, 150_000_000];
  const rows = grosses.map((g) => {
    const { taxBase } = yeSolve({ gross: g });
    const rate = yeMarginalRate(g);
    const value = yeDeductionValue(g);
    return `<tr><td class="val">${g >= 100_000_000 ? eokwon(g) : manwon(g)}</td><td class="val">${manwon(taxBase)}</td><td class="val">${pct(rate, 0)}</td><td class="val"><strong>${num(value)}</strong></td><td class="val">${pct(value / 1_000_000, 2)}</td></tr>`;
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>과세표준</th><th>한계세율</th><th>소득공제 100만원의 절세</th><th>100만원 대비</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부양가족 본인 1명·다른 공제 없음. 절세액은 소득세와 지방소득세를 합친 값입니다. 총급여 2,500만·3,000만원 줄이 3~7%로 뚝 떨어지는 이유는 본문 3번에 있습니다 — 산출세액이 130만원 미만이면 근로소득세액공제가 산출세액의 55%라, 소득공제로 세금을 줄이면 그 공제도 함께 줄어듭니다.</p>`;
}

/** 세액공제 100만원의 값 — 종류와 상황에 따라 갈린다. */
function yeCreditTable() {
  const rows = [
    ['연금계좌·자녀 세액공제', '표준세액공제와 무관', num(1_100_000)],
    ['특별세액공제(의료비·월세 등)', '이미 다른 특별공제를 쓰고 있음', num(1_100_000)],
    ['특별세액공제(의료비·월세 등)', '그해 처음 써서 표준세액공제 13만원을 포기', num(yeCreditValue(50_000_000))],
    ['특별세액공제(의료비·월세 등)', '산출세액이 모자람(총급여 2,500만원)', num(yeCreditValue(25_000_000))],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세액공제 종류</th><th>조건</th><th>세액공제 100만원의 절세</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="note">${r[1]}</td><td class="val"><strong>${r[2]}</strong></td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 지방소득세 포함. 마지막 줄은 산출세액이 72만 4,241원뿐이라 그 이상은 빼지 못하고 사라진 값입니다.</p>`;
}

/** 내 돈 100만원을 어디에 넣을 때 가장 많이 돌아오는가 — 총급여 5,000만원(15% 구간). */
function yeSpendTable() {
  const rate = yeMarginalRate(50_000_000);
  const rows = [
    ['신용카드', '소득공제', 150_000, '공제율 15%'],
    ['체크카드·현금영수증', '소득공제', 300_000, '공제율 30%'],
    ['대중교통·전통시장', '소득공제', 400_000, '공제율 40%'],
    ['연금저축·IRP', '세액공제', 150_000, '납입액의 15%(총급여 5,500만원 이하)'],
    ['월세', '세액공제', 170_000, '월세액의 17%(총급여 5,500만원 이하)'],
    ['의료비', '세액공제', 150_000, '총급여 3% 초과분의 15%'],
    ['기부금', '세액공제', 150_000, '1,000만원 이하 15%'],
  ];
  const body = rows
    .map(([label, kind, amount, note]) => {
      const saving = Math.round(amount * (kind === '소득공제' ? rate : 1) * (1 + LOCAL_INCOME_TAX_RATE));
      return `<tr><td>${label}</td><td class="val">${kind}</td><td class="val">${num(amount)}</td><td class="val"><strong>${num(saving)}</strong></td><td class="note">${note}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>100만원을 넣는 곳</th><th>공제 종류</th><th>공제액</th><th>돌아오는 세금</th><th>계산</th></tr></thead>
  <tbody>
${body}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 총급여 5,000만원(한계세율 15%)·지방소득세 포함. 카드 항목은 총급여 25%를 이미 넘겨 쓴 상태의 추가 100만원입니다. 특별세액공제는 이미 다른 특별공제를 쓰고 있어 표준세액공제 13만원을 포기한 상태를 기준으로 했습니다.</p>`;
}

const deductionVsCreditGuide = {
  slug: 'income-deduction-vs-tax-credit-2026',
  category: '급여·연말정산',
  h1: '소득공제 vs 세액공제, 뭐가 유리한가',
  title: '소득공제 vs 세액공제 차이 — 공제 1원의 값과 100만원당 환급액 비교(2026년 귀속)',
  description:
    '소득공제 1원은 최대 0.495원, 세액공제 1원은 1.1원의 세금을 줄입니다. 같은 금액이면 언제나 세액공제가 유리한데도 “고소득자는 소득공제”라는 말이 도는 이유, 표준세액공제 13만원 함정, 산출세액 한도, 내 돈 100만원을 어디에 넣을 때 가장 많이 돌아오는지를 2026년 귀속 기준 계산기와 같은 코드로 정리했습니다.',
  summary:
    '공제 1원의 값은 소득공제 0.066~0.495원, 세액공제 1.1원. 같은 금액이면 언제나 세액공제가 이깁니다. 그런데 내 돈 100만원으로 비교하면 이야기가 달라집니다.',
  keywords: [
    '소득공제 세액공제 차이',
    '소득공제 세액공제 뭐가 유리',
    '연말정산 소득공제',
    '표준세액공제 13만원',
    '한계세율 소득공제',
    '연금저축 세액공제 900만원',
    '2026년 귀속 연말정산',
  ],
  relatedGuides: [
    'year-end-tax-refund-checklist-2026',
    'salary-take-home-pay-2026',
    'four-insurance-rates-2026-2027',
  ],
  related: ['year-end', 'pension-tax', 'salary', 'freelancer-tax'],
  faq: [
    {
      q: '소득공제 항목이 많은 사람이 세금을 더 돌려받나요?',
      a: '공제액이 같다면 아닙니다. 소득공제 100만원은 6% 구간에서 6만 6,000원, 35% 구간에서 38만 5,000원을 줄이지만, 세액공제 100만원은 어느 구간에서든 110만원(지방소득세 포함)을 줄입니다. 소득이 높을수록 유리해지는 것은 &lsquo;같은 소득공제의 값&rsquo;이지, 소득공제가 세액공제를 앞지른다는 뜻이 아닙니다. 다만 연금계좌 세액공제는 총급여 5,500만원을 넘으면 15%에서 12%로 내려가므로, 그 구간에서는 소득공제 쪽이 상대적으로 나아집니다.',
    },
    {
      q: '세액공제가 13만원보다 적으면 정말 손해인가요?',
      a: '특별세액공제(의료비·교육비·보장성보험료·기부금·월세)라면 그렇습니다. 하나라도 신청하면 표준세액공제 13만원을 받지 못하므로, 합계가 13만원을 넘지 못하면 오히려 세금이 늘어납니다. 보장성보험료 100만원(공제 12만원)과 기부금 50만원(공제 7만 5,000원)이 그런 경우입니다. 반면 연금계좌·자녀 세액공제는 표준세액공제와 별개라 13만원을 잃지 않습니다.',
    },
    {
      q: '연금저축 900만원과 카드 900만원, 어느 쪽이 유리한가요?',
      a: `총급여 5,000만원이라면 연금계좌 900만원은 세액공제 135만원으로 세금이 ${num(yeSaving(50_000_000, { pensionAccount: 9_000_000 }))}원 줄고, 같은 900만원을 체크카드로 더 쓰면(총급여 25% 문턱을 이미 넘긴 상태) 공제 270만원에 세율 15%가 붙어 ${num(yeCardSaving(50_000_000, { debitCard: 9_000_000 }))}원입니다. 신용카드라면 ${num(yeCardSaving(50_000_000, { creditCard: 21_500_000 }))}원으로 더 적습니다. 세 배에서 여섯 배 차이입니다.`,
    },
    {
      q: '세액공제를 많이 받으면 세금이 0원이 되나요?',
      a: '산출세액까지입니다. 세액공제는 계산된 세금에서 빼는 것이라, 공제 합계가 산출세액을 넘으면 넘는 부분은 사라집니다(환급되지 않습니다). 기부금 2,000만원이면 세액공제가 450만원이지만, 총급여 5,000만원의 산출세액이 344만 8,702원이라 결정세액은 0원이고 실제로 아낀 세금은 292만 4,572원입니다. 소득이 낮아 산출세액이 작으면 연금·월세를 아무리 채워도 일부는 쓰이지 않습니다.',
    },
    {
      q: '소득공제 2,500만원 한도에 신용카드도 들어가나요?',
      a: '들어갑니다. 조세특례제한법 제132조의2의 소득공제 종합한도 2,500만원은 주택자금공제·청약저축·소기업·소상공인 공제부금·우리사주 출연금·신용카드 사용액 등을 합쳐 적용하고, 넘는 금액은 과세표준에 다시 더합니다. 카드 공제는 한도가 300만~400만원이라 종합한도에 걸리는 일은 드물지만, 주택자금공제가 큰 사람은 함께 봐야 합니다.',
    },
    {
      q: '2027년에 하는 연말정산(2026년 귀속)은 무엇이 달라졌나요?',
      a: '9세 미만 또는 초등 2학년 이하 자녀의 예능학원·체육시설 수강료가 교육비 세액공제(15%)에 들어왔고, 대학생 자녀의 소득요건이 폐지됐습니다. 주소지가 다른 무주택 맞벌이 주말부부는 각각 월세 세액공제를 받을 수 있고(부부 합산 1,000만원), 신용카드 소득공제 기본한도는 자녀 수에 따라 350만·400만원으로 올라갔습니다. 2027년 1월 1일 이후분부터 적용되는 월세 1,400만원·대중교통 40% 폐지 같은 개정은 2028년 초 연말정산에서 처음 반영됩니다.',
    },
  ],
  body: () => `
<p class="lead">연말정산에서 가장 자주 나오는 질문이 &lsquo;소득공제와 세액공제 중 어느 쪽을 늘려야 하나&rsquo;입니다. 답부터 적으면 <strong>같은 금액이면 언제나 세액공제</strong>입니다. 소득공제 1원은 내 한계세율만큼(0.066~0.495원) 세금을 줄이지만, 세액공제 1원은 지방소득세까지 1.1원을 줄입니다. 그런데도 &lsquo;고소득자는 소득공제가 유리하다&rsquo;는 말이 도는 이유는, 그 비교가 서로 다른 돈을 놓고 이루어지기 때문입니다. 이 글은 2026년 귀속(2027년 1~2월 정산) 기준으로 두 제도가 어디서 갈리는지, 내 돈 100만원을 어디에 넣을 때 가장 많이 돌아오는지를 <a href="${UP}year-end/">연말정산 환급금 계산기</a>와 같은 코드로 계산해 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#diff">한 줄 구조 — 줄이는 곳이 다릅니다</a></li>
    <li><a href="#order">계산 순서 — 5,000만원으로 끝까지</a></li>
    <li><a href="#deduction">소득공제 100만원의 값</a></li>
    <li><a href="#credit">세액공제 100만원의 값</a></li>
    <li><a href="#spend">내 돈 100만원의 값</a></li>
    <li><a href="#traps">계산이 어긋나는 지점 3가지</a></li>
    <li><a href="#next">2026년 귀속과 2027년의 차이</a></li>
    <li><a href="#checklist">채우는 순서</a></li>
  </ol>
</nav>

<h2 id="diff">1. 한 줄 구조 — 줄이는 곳이 다릅니다</h2>
<p>소득공제는 <strong>세금을 매기는 기준(과세표준)</strong>을 낮추고, 세액공제는 <strong>이미 계산된 세금(산출세액)</strong>에서 뺍니다. 작동하는 순서가 정해져 있어서, 소득공제가 세액공제보다 항상 앞에서 움직입니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th></th><th>소득공제</th><th>세액공제</th></tr></thead>
  <tbody>
    <tr><td>어디서 빼나</td><td>과세표준</td><td>산출세액</td></tr>
    <tr><td>대표 항목</td><td>근로소득공제·기본공제·연금보험료공제·보험료 특별소득공제·신용카드</td><td>연금계좌·자녀·의료비·교육비·보장성보험료·기부금·월세·표준세액공제·혼인</td></tr>
    <tr><td>공제 1원의 값</td><td class="val">한계세율 × 1.1 = 0.066~0.495원</td><td class="val">1.1원</td></tr>
    <tr><td>한도</td><td class="note">카드 250만~400만원(총급여·자녀 수), 소득공제 종합한도 2,500만원</td><td class="note">연금 900만원, 월세 1,000만원, 의료비 700만원(일반), 기부 1,000만원 기준</td></tr>
    <tr><td>무엇이 필요한가</td><td class="note">근로소득·부양가족·보험료·카드 사용액</td><td class="note">납입·지출 사실을 증명하는 영수증</td></tr>
  </tbody>
</table>
</div>
<p>대부분의 근로자는 이미 소득공제를 받고 있습니다. 근로소득공제·기본공제 150만원·국민연금과 건강보험료 공제는 신청하지 않아도 붙습니다. 총급여 5,000만원이면 이 네 가지로 과세표준이 1,860만원 넘게 줄어듭니다(2번 표). 내가 선택해서 늘릴 수 있는 것은 <strong>카드·연금계좌·의료비·월세</strong>처럼 쓴 돈으로 만드는 공제입니다.</p>

<h2 id="order">2. 계산 순서 — 5,000만원으로 끝까지</h2>
<p>두 제도가 어디서 갈리는지 보려면 숫자를 끝까지 따라가는 편이 빠릅니다. 부양가족 없이 총급여 5,000만원을 받는 근로자를 계산기에 그대로 넣으면 이렇게 나옵니다.</p>
${yeFlowTable()}
<p>소득공제 단계에서 과세표준이 3,775만원에서 3,139만원으로 내려갔고, 세액공제 단계에서 산출세액 344만 8,702원이 결정세액 265만 8,702원이 됐습니다. 실효세율은 5.32%입니다.</p>
<p>같은 사람에게 항목을 하나씩 붙이면 결정세액이 이렇게 움직입니다.</p>
${yeItemTable()}
<p>두 가지가 눈에 띕니다. 2,000만원을 신용카드로만 쓰면 세금이 ${num(yeSaving(50_000_000, { creditCard: 20_000_000 }))}원 줄지만, 같은 2,000만원을 신용 1,250만원과 체크 750만원으로 나누면 ${num(yeSaving(50_000_000, { creditCard: 12_500_000, debitCard: 7_500_000 }))}원으로 두 배가 됩니다. 반대로 보장성보험료 100만원과 기부금 50만원은 <strong>세금이 오히려 늘어납니다</strong>. 세액공제 12만원·7만 5,000원이 표준세액공제 13만원보다 작아서, 13만원을 버리고 더 작은 것을 얻는 셈이기 때문입니다(4번).</p>

<h2 id="deduction">3. 소득공제 100만원의 값 — 한계세율이 정합니다</h2>
<p>소득공제는 과세표준을 낮추고, 낮아진 과세표준에는 <strong>그 구간의 세율</strong>이 매겨집니다. 그래서 100만원을 줄였을 때 아끼는 세금은 &lsquo;100만원 × 그 구간 세율&rsquo;이고, 소득세의 10%인 지방소득세도 함께 줄어 1.1을 곱합니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>과세표준</th><th>세율</th><th>소득공제 1원의 값</th><th>100만원이면</th></tr></thead>
  <tbody>
${INCOME_TAX_BRACKETS.map(
  (br) =>
    `<tr><td class="val">${br.upTo === Infinity ? '10억원 초과' : `≤ ${eokwon(br.upTo)}`}</td><td class="val">${(br.rate * 100).toFixed(0)}%</td><td class="val">${(br.rate * 1.1).toFixed(4).replace(/\.?0+$/, '')}원</td><td class="val">${num(Math.round(1_000_000 * br.rate * 1.1))}원</td></tr>`,
).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 세율은 소득세법 제55조, 2026년 귀속. 지방소득세 10%를 포함한 값입니다.</p>
<p>그런데 실제 근로자가 체감하는 값은 이 표보다 낮은 구간이 있습니다. 소득공제액을 그때마다 계산기에 넣어 뽑으면 이렇습니다.</p>
${yeDeductionTable()}
<p>6% 구간인데 실효가 2.97%로 나오는 것은 계산 실수가 아닙니다. 산출세액이 130만원 미만이면 근로소득세액공제가 <strong>산출세액의 55%</strong>입니다(소득세법 제59조 제1항). 소득공제로 산출세액을 100만원 줄이면 이 공제도 55만원 함께 줄어, 손에 남는 절세는 45%뿐입니다. 총급여 3,000만원도 같은 이유로 15%가 아니라 7.4%입니다. 3,500만원부터는 근로소득세액공제가 한도(74만원)에 걸려 더 줄지 않으므로 소득공제의 값이 15%로 돌아옵니다.</p>
<div class="callout">
  <strong>&lsquo;고소득자는 소득공제&rsquo;는 절반만 맞습니다</strong>
  <p>한계세율이 높을수록 같은 소득공제의 값이 커지는 것은 사실입니다(6% 6만 6,000원 → 35% 38만 5,000원). 하지만 세액공제 1원의 값은 소득과 무관하게 1.1원이므로, 두 제도의 &lsquo;1원당 값&rsquo;을 그대로 견주면 어떤 구간에서도 세액공제가 앞섭니다. 소득이 높아서 유리해지는 것은 공제액 자체가 아니라, 카드처럼 <strong>이미 쓴 돈에 붙는 소득공제</strong>입니다. 그 비교는 5번에서 따로 합니다.</p>
</div>

<h2 id="credit">4. 세액공제 100만원의 값 — 종류와 상황에 따라</h2>
<p>세액공제 100만원을 받으면 소득세 100만원에 지방소득세 10만원이 따라 붙어 110만원이 줄어듭니다. 다만 세 가지 조건이 붙습니다.</p>
${yeCreditTable()}
<p><strong>① 표준세액공제 13만원과 맞바꿉니다.</strong> 특별세액공제(의료비·교육비·보장성보험료·기부금·월세)를 하나라도 신청하면 표준세액공제 13만원은 받지 못합니다(소득세법 제59조의4). 그래서 합계가 13만원을 넘지 못하면 세금이 오히려 늘어납니다. 반면 연금계좌 세액공제(제59조의3)와 자녀세액공제(제59조의2)는 별도 조항이라 13만원을 잃지 않습니다.</p>
<p><strong>② 산출세액을 넘으면 사라집니다.</strong> 세액공제는 계산된 세금에서 빼는 것이라, 공제 합계가 산출세액보다 크면 넘는 부분은 환급되지 않고 소멸합니다. 기부금 2,000만원을 예로 들면 1,000만원까지 15%, 넘는 1,000만원에 30%가 붙어 세액공제가 450만원인데, 총급여 5,000만원의 산출세액은 344만 8,702원뿐입니다. 결정세액은 0원이 되고 실제로 아낀 세금은 ${num(yeSaving(50_000_000, { donation: 20_000_000 }))}원입니다. 총급여 3,000만원이라면 아무 공제도 넣지 않은 상태의 산출세액이 111만 5,219원이라, 그보다 큰 세액공제는 처음부터 쓰이지 않습니다.</p>
<p><strong>③ 공제율이 총급여에 따라 갈립니다.</strong> 연금계좌는 총급여 5,500만원(종합소득 4,500만원) 이하면 15%, 넘으면 12%입니다. 월세는 5,500만원 이하 17%, 8,000만원 이하 15%입니다. 기부금은 1,000만원까지 15%, 넘는 금액 30%로 반대 방향입니다. 같은 100만원짜리 항목이라도 내 총급여가 어디에 있는지에 따라 돌아오는 금액이 다릅니다.</p>

<h2 id="spend">5. 내 돈 100만원의 값 — 결정은 여기서 갈립니다</h2>
<p>두 제도를 &lsquo;공제 1원당 값&rsquo;으로 비교하면 세액공제가 언제나 이깁니다. 그런데 실제로 우리가 정하는 것은 공제액이 아니라 <strong>얼마를 어디에 넣을지</strong>입니다. 같은 100만원을 쓸 때 돌아오는 세금으로 바꿔 보면 판단이 쉬워집니다.</p>
${yeSpendTable()}
<p>신용카드 100만원은 ${num(Math.round(150_000 * yeMarginalRate(50_000_000) * 1.1))}원, 연금저축 100만원은 ${num(Math.round(150_000 * 1.1))}원입니다. 6배가 넘습니다. 카드는 총급여의 25%를 넘겨 쓴 금액부터 계산되므로, 총급여 5,000만원이면 1,250만원까지는 한 푼도 공제되지 않습니다. 그 문턱을 넘긴 뒤에도 신용카드(15%)보다 체크카드·현금영수증(30%), 전통시장·대중교통(40%)이 두 배 이상 유리합니다.</p>
<p>&lsquo;고소득자는 소득공제&rsquo;가 사실이 되는 지점도 여기서 보입니다. 전통시장·대중교통(공제율 40%)은 과세표준 1억 5,000만원(38% 구간)을 넘으면 1원당 0.167원으로, 연금저축 15%(0.165원)를 아주 조금 앞섭니다. 그 아래 구간에서는 어떤 소득공제도 연금계좌를 이기지 못하고, 최고 구간(45%)에서도 체크카드(공제율 30%)는 0.149원으로 연금계좌에 미치지 못합니다.</p>
<div class="callout">
  <strong>이미 쓸 돈인지, 새로 넣을 돈인지</strong>
  <p>카드 공제는 어차피 쓸 돈에서 나오므로 &lsquo;추가 부담 0원&rsquo;이고, 연금계좌는 당장 쓰지 않을 돈을 묶어야 합니다. 여유 자금이 없다면 카드·의료비·월세처럼 이미 발생한 지출을 빠짐없이 챙기는 것이 먼저이고, 여유 자금이 있다면 연금계좌 900만원을 채우는 쪽이 훨씬 남습니다.</p>
</div>

<h2 id="traps">6. 계산이 어긋나는 지점 3가지</h2>
<p><strong>① 소득공제에도 종합한도 2,500만원이 있습니다.</strong> 주택자금공제·청약저축·소기업·소상공인 공제부금·우리사주 출연금·신용카드 사용액 등을 합쳐 2,500만원을 넘으면, 넘는 금액은 과세표준에 다시 더해집니다(조세특례제한법 제132조의2). 카드 공제만으로는 걸리기 어렵지만 주택자금공제가 큰 사람은 함께 봐야 합니다.</p>
<p><strong>② 세액공제 합계가 산출세액을 넘으면 그만큼 버립니다.</strong> 총급여 5,000만원인 사람이 카드 2,000만원(신용 1,250만원 + 체크 750만원), 의료비 300만원, 월세 720만원, 연금계좌 900만원을 모두 채우면 세액공제 합계가 345만 9,000원인데 산출세액은 311만 1,202원입니다. 결정세액은 0원이 되고 ${num(347_798)}원은 쓰이지 못합니다. 같은 항목을 총급여 3,000만원에 넣으면 ${num(2_542_460)}원이 사라집니다. 항목을 더 채우기 전에 산출세액을 먼저 확인하는 이유입니다.</p>
<p><strong>③ 12월 31일이 지나면 되돌릴 수 없습니다.</strong> 연금계좌 납입, 월세 이체, 기부금, 의료비 결제는 그해 귀속으로 인정되는 마지막 날이 12월 31일입니다. 2026년 안에 혼인신고를 하면 1인 50만원의 혼인세액공제를 받을 수 있지만, 이 제도는 2026년 신고분이 마지막입니다(조세특례제한법 제92조). 낼 세금이 50만원보다 적으면 그만큼만 줄어드는 점도 함께 보세요.</p>

<h2 id="next">7. 2026년 귀속과 2027년의 차이</h2>
<p>2026년 귀속분부터 달라진 것은 대부분 <strong>늘어나는</strong> 쪽입니다. 9세 미만 또는 초등 2학년 이하 자녀의 예능학원·체육시설 수강료가 교육비 세액공제에 들어왔고(국세청 2026년 12월 16일 안내), 대학생 자녀의 소득요건이 폐지됐습니다. 주소지가 다른 무주택 맞벌이 주말부부는 각각 월세 세액공제를 받을 수 있고, 카드 소득공제 기본한도가 자녀 수에 따라 올라갔습니다.</p>
<p>2027년 1월 1일 이후분부터 적용되는 개정은 2028년 초 연말정산에서 처음 반영됩니다. 2026년 12월 2일 국회 본회의를 통과했고, 12월 16일 확인 기준 아직 공포 전입니다. 시행령에 따라 세부 기준이 달라질 수 있습니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>항목</th><th>2026년 귀속(2027년 1~2월 정산)</th><th>2027년 이후(2028년 초부터)</th></tr></thead>
  <tbody>
    <tr><td>월세 세액공제</td><td class="val">한도 1,000만원, 17%·15%</td><td class="val">한도 1,400만원, 청년(15~34세)은 17%</td></tr>
    <tr><td>신용카드 대중교통</td><td class="val">40% 별도, 추가한도 300만·200만원</td><td class="val">40% 폐지 → 15%·30%, 추가한도 200만·100만원</td></tr>
    <tr><td>카드 문화체육 30%</td><td class="note">총급여 7,000만원 이하만</td><td class="note">소득 제한 폐지</td></tr>
    <tr><td>부양가족 소득요건</td><td class="val">소득금액 100만원</td><td class="val">300만원(총급여 750만원)</td></tr>
    <tr><td>연금계좌 세액공제</td><td class="val">15%·12%</td><td class="val">청년 IRP 15%(연금저축은 그대로)</td></tr>
    <tr><td>자녀세액공제 나이</td><td class="val">만 9세 이상</td><td class="val">만 10세 이상</td></tr>
    <tr><td>혼인·출산 세액공제</td><td class="val">있음(마지막 해)</td><td class="val">폐지</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">2026년 12월 2일 국회 본회의 의결 내용(소득세법·조세특례제한법 개정안)과 국세청 2026년 12월 16일 보도참고자료를 기준으로 정리했습니다. 공포 전이라 조문과 시행령이 달라질 수 있습니다.</p>

<h2 id="checklist">8. 채우는 순서</h2>
<ol class="checklist">
  <li>
    <strong>자동으로 붙는 소득공제부터 확인</strong>
    <p>부양가족 수(1인당 150만원), 국민연금·건강보험료 공제가 제대로 들어갔는지 봅니다. 소득이 있는 가족을 올리면 나중에 가산세를 물 수 있으니 요건(소득금액 100만원 이하)을 함께 확인합니다.</p>
  </li>
  <li>
    <strong>여유 자금이 있으면 연금계좌 900만원</strong>
    <p>연금저축 600만원 + IRP 300만원, 총급여 5,500만원 이하면 세액공제 135만원(지방세 포함 148만 5,000원)입니다. 12월 31일 입금분까지 그해 귀속입니다.</p>
  </li>
  <li>
    <strong>특별세액공제는 합계 13만원을 넘기는지 보고 고르기</strong>
    <p>의료비·교육비·월세·기부금·보장성보험료는 합쳐서 표준세액공제 13만원과 맞바꿉니다. 합계가 13만원을 못 넘으면 신청하지 않는 편이 낫습니다.</p>
  </li>
  <li>
    <strong>카드는 25%까지 신용, 그 위는 체크·전통시장·대중교통</strong>
    <p>총급여의 25%까지는 어차피 공제에서 빠지므로 그 구간은 혜택이 큰 신용카드로 채우고, 넘는 지출부터 공제율이 높은 수단으로 옮깁니다.</p>
  </li>
  <li>
    <strong>산출세액을 넘지 않는지 확인</strong>
    <p>공제를 다 채웠는데 결정세액이 0원에 가깝다면, 더 넣어도 돌아오지 않습니다. <a href="${UP}year-end/">연말정산 환급금 계산기</a>에 항목을 하나씩 넣어 어느 지점에서 0원이 되는지 보세요.</p>
  </li>
  <li>
    <strong>12월 31일 전에 끝낼 것</strong>
    <p>연금계좌 납입, 월세 계좌이체(증빙), 기부금, 예정된 의료비 결제, 그리고 해당된다면 혼인신고까지. 2026년 귀속분의 마지막 날입니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 공제로 환급액 계산하기</strong>
    <p>총급여와 카드·의료비·월세·연금계좌 납입액을 넣으면 과세표준부터 결정세액까지 단계별로 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}year-end/">연말정산 환급금 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}year-end/">연말정산 환급금 계산기</a>
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

/* ────────────────────────────────────────────────────────────
 * 증여세 가이드 — 표의 모든 숫자는 computeGiftTax 를 그대로 호출해 뽑는다.
 * 계산기(/gift-tax/)와 같은 함수를 쓰므로 공제·세율이 바뀌면 글과 계산기가 함께 움직인다.
 * ──────────────────────────────────────────────────────────── */

/** 증여세 표의 한 줄. */
function giftFigures(amount, opts = {}) {
  return { amount, ...computeGiftTax({ amount, ...opts }) };
}

/** 증여액을 훑는 표 — 공제부터 실효세율까지 계산기와 같은 순서로 보여준다. */
function giftTable(amounts, opts = {}, { amountHead = '증여액', note = '' } = {}) {
  const rows = amounts.map((a) => giftFigures(a, opts));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>${amountHead}</th><th>증여재산공제</th><th>과세표준</th><th>산출세액</th><th>신고세액공제</th><th>납부할 세액</th><th>실효세율</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${eokwon(r.amount)}</td><td class="val">${num(r.deduction)}</td><td class="val">${num(r.taxBase)}</td><td class="val">${num(r.computedTax)}</td><td class="val">${r.filingCredit ? `-${num(r.filingCredit)}` : '0'}</td><td class="val"><strong>${num(r.finalTax)}</strong></td><td class="val">${pct(r.effectiveRate, 2)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">${note}</p>`;
}

/** 관계별로 같은 금액의 세금이 어떻게 달라지는가 — 한 표에 네 관계를 나란히 놓는다. */
const GIFT_RELATION_COLUMNS = [
  { label: '성년 자녀', opts: { relation: 'linealAscendant' } },
  { label: '미성년 자녀', opts: { relation: 'linealAscendant', isMinor: true } },
  { label: '배우자', opts: { relation: 'spouse' } },
  { label: '기타 친족', opts: { relation: 'otherRelative' } },
];

function giftRelationTable(amounts) {
  const rows = amounts.map((a) => ({
    amount: a,
    cells: GIFT_RELATION_COLUMNS.map((c) => giftFigures(a, c.opts).finalTax),
  }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>증여액</th>${GIFT_RELATION_COLUMNS.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${eokwon(r.amount)}</td>${r.cells
      .map((v, i) => `<td class="val">${i === 0 ? `<strong>${num(v)}</strong>` : num(v)}</td>`)
      .join('')}</tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부모·조부모가 주는 경우를 기준으로 했고, 기타 친족은 4촌 이내 혈족·3촌 이내 인척입니다. 기한 내 신고에 따른 신고세액공제 3%를 반영한 납부액입니다.</p>`;
}

/** 5단계 세율표 — 구간 끝에서 세액이 얼마인지, 실효세율은 어디까지 내려가는지. */
function giftRateTable() {
  const rows = GIFT_TAX_BRACKETS.map((b, i) => ({
    ...b,
    label:
      b.upTo === Infinity
        ? '30억원 초과'
        : i === 0
          ? `${eokwon(b.upTo)} 이하`
          : `${eokwon(GIFT_TAX_BRACKETS[i - 1].upTo)} 초과 ~ ${eokwon(b.upTo)} 이하`,
    sample: b.upTo === Infinity ? 5_000_000_000 : b.upTo,
    progressive: b.progressiveDeduction,
    from: i === 0 ? 0 : GIFT_TAX_BRACKETS[i - 1].upTo,
  }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th><th>구간 끝의 산출세액</th><th>그 지점의 실효세율</th></tr></thead>
  <tbody>
${rows
  .map((r) => {
    const tax = progressiveTax(r.sample, GIFT_TAX_BRACKETS);
    return `<tr><td class="val">${r.label}</td><td class="val">${(r.rate * 100).toFixed(0)}%</td><td class="val">${r.progressive ? num(r.progressive) : '없음'}</td><td class="val">${r.upTo === Infinity ? `${eokwon(r.sample)}에서 ${num(tax)}` : num(tax)}</td><td class="val">${pct(tax / r.sample, 2)}</td></tr>`;
  })
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 상속세 및 증여세법 제56조·제26조. 실효세율은 산출세액을 과세표준으로 나눈 값으로, 신고세액공제 3%를 빼기 전입니다.</p>`;
}

/** 10년 안에 이미 받은 금액이 있을 때 — 남은 공제가 이번 증여의 세금을 가른다. */
function giftPriorTable() {
  const cases = [
    { priorGifts: 30_000_000, amount: 50_000_000 },
    { priorGifts: 30_000_000, amount: 100_000_000 },
    { priorGifts: 50_000_000, amount: 50_000_000 },
    { priorGifts: 50_000_000, amount: 100_000_000 },
  ];
  const rows = cases.map((c) => giftFigures(c.amount, { relation: 'linealAscendant', priorGifts: c.priorGifts }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>10년 내 이미 받은 금액</th><th>이번 증여</th><th>남은 공제</th><th>과세표준</th><th>납부할 세액</th></tr></thead>
  <tbody>
${rows
  .map(
    (r, i) => `<tr><td class="val">${eokwon(cases[i].priorGifts)}</td><td class="val">${eokwon(r.amount)}</td><td class="val">${num(r.deduction)}</td><td class="val">${num(r.taxBase)}</td><td class="val"><strong>${num(r.finalTax)}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부모가 성년 자녀에게 주는 경우(10년 한도 5,000만원). 기한 내 신고에 따른 신고세액공제 3%를 반영했습니다.</p>`;
}

/** 증여재산의 취득세 — 무상취득 3.5%에 지방교육세·농어촌특별세를 더한 값과 매매 취득세를 나란히. */
const GIFT_PROPERTY_PRICES = [500_000_000, 700_000_000, 900_000_000, 1_200_000_000];

function giftPropertyTable() {
  const rows = GIFT_PROPERTY_PRICES.map((price) => ({
    price,
    giftUnder85: Math.round(price * 0.038),
    giftOver85: Math.round(price * 0.04),
    buy: computeAcquisitionTax({ price, area: 84, homes: 1, regulated: false }).total,
  }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>주택 가격</th><th>증여받으면 (85㎡ 이하)</th><th>증여받으면 (85㎡ 초과)</th><th>같은 집을 살 때 (84㎡·1주택)</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${eokwon(r.price)}</td><td class="val"><strong>${num(r.giftUnder85)}</strong></td><td class="val">${num(r.giftOver85)}</td><td class="val">${num(r.buy)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 증여는 지방세법 제11조 제1항 제2호의 3.5%에 지방교육세 0.3%·농어촌특별세 0.2%를 더한 4.0%(국민주택규모 이하 3.8%)로 계산했습니다. 매매 열은 <a href="${UP}acquisition-tax/">취득세 계산기</a>로 84㎡·1주택·비조정대상지역을 계산한 값입니다. 조정대상지역의 시가표준액 3억원 이상 주택을 증여받으면 12%(합계 13.4%)로 중과될 수 있습니다.</p>`;
}

const giftGuide = {
  slug: 'gift-tax-exemption-limit-2026',
  category: '세금·상속',
  h1: '증여세 면제한도 2026, 10년 합산',
  title: '증여세 면제한도 2026 — 관계별 공제·10년 합산·세율과 실제 납부액',
  description:
    '성년 자녀 5,000만원, 미성년 자녀 2,000만원, 배우자 6억원이 10년 합산 증여재산공제입니다. 한도를 넘으면 10~50% 세율이 붙고, 기한 내 신고하면 3%를 깎아 줍니다. 관계별 한도와 10년 합산, 혼인·출산 공제 1억원, 부동산 증여의 취득세와 이월과세, 신고기한 3개월과 가산세까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '성년 자녀 5,000만원, 미성년 2,000만원, 배우자 6억원이 10년 합산 한도입니다. 넘으면 10~50% 세율이 붙고, 기한 내 신고하면 3%를 깎아 줍니다.',
  keywords: [
    '증여세 면제한도',
    '증여세 10년 합산',
    '증여재산공제',
    '증여세율',
    '혼인 증여 공제 1억',
    '증여세 신고기한 3개월',
    '자녀 증여세',
  ],
  relatedGuides: ['apartment-acquisition-tax-2026', 'one-house-capital-gains-exemption-2026', 'income-deduction-vs-tax-credit-2026'],
  related: ['gift-tax', 'acquisition-tax', 'transfer-tax', 'inheritance-tax'],
  faq: [
    {
      q: '자녀에게 얼마까지 세금 없이 줄 수 있나요?',
      a: `성년 자녀는 10년 동안 ${num(GIFT_DEDUCTIONS.linealAscendant.amount)}원, 미성년 자녀는 ${num(GIFT_DEDUCTIONS.linealAscendantMinor.amount)}원까지입니다. 부모와 조부모가 각각 주더라도 직계존속 한도를 함께 쓰므로, 아버지에게 3,000만원·어머니에게 3,000만원을 받으면 6,000만원 중 1,000만원은 과세됩니다. 혼인신고일 전후 2년이나 자녀 출생일부터 2년 안에 받았다면 ${num(MARRIAGE_BIRTH_GIFT_DEDUCTION)}원이 따로 더해져 성년 자녀는 1억 5,000만원까지 세금이 없습니다.`,
    },
    {
      q: '10년은 언제부터 세나요?',
      a: '이번 증여일에서 거꾸로 10년입니다. 2016년 12월에 받은 3,000만원은 2026년 12월 증여에는 합산되지만, 2027년 1월 증여에는 들어가지 않습니다. 공제 한도도 같은 방식으로 돌아오므로, 10년이 지난 뒤 다시 증여하면 5,000만원을 새로 쓸 수 있습니다. 미성년인지 성년인지는 증여일 현재 나이로 판단합니다.',
    },
    {
      q: '배우자에게 6억원 넘게 주면 세금이 얼마인가요?',
      a: `배우자 공제 ${num(GIFT_DEDUCTIONS.spouse.amount)}원을 넘는 부분에 10~50%가 붙습니다. 8억원이면 과세표준 2억원으로 산출세액 3,000만원, 신고세액공제 3%를 빼면 ${num(computeGiftTax({ amount: 800_000_000, relation: 'spouse' }).finalTax)}원입니다. 10억원이면 ${num(computeGiftTax({ amount: 1_000_000_000, relation: 'spouse' }).finalTax)}원입니다. 배우자 공제는 혼인신고를 한 법률혼만 해당하고 사실혼·동거인은 받을 수 없습니다.`,
    },
    {
      q: '부모가 준 돈을 차용증으로 처리하면 증여세를 피할 수 있나요?',
      a: '차용증만 쓰면 인정되지 않습니다. 가족 간 금전 이동은 증여로 추정되고, 빌린 것이라면 상환 능력·차용증·실제 상환 내역으로 입증해야 합니다. 이자를 안 받거나 적정이자율(연 4.6%)보다 낮게 받으면 그 차액이 증여로 과세되는데, 차액이 연 1,000만원 미만이면 과세하지 않습니다(상속세 및 증여세법 제41조의4, 시행령 제31조의4). 무이자라면 원금 2억 1,700만원까지 이자 차액이 1,000만원을 넘지 않습니다. 원금 자체의 비과세 한도가 아니라는 점이 함정입니다.',
    },
    {
      q: '공제 한도 안이라 세금이 0원인데 신고해야 하나요?',
      a: '신고 의무는 없고, 낼 세액이 없으면 무신고가산세도 붙지 않습니다. 그래도 신고해 두면 언제 누구에게 얼마를 받았는지가 기록으로 남아, 10년 뒤 합산과 자금출처 소명에 근거가 됩니다. 혼인·출산 공제를 받은 뒤 2년 안에 혼인하지 않으면 수정신고로 이자상당액을 물 수 있으니, 조건이 확실해진 뒤 신고하는 편이 안전합니다.',
    },
    {
      q: '손자녀에게 직접 주면 세금이 다른가요?',
      a: `공제는 같은 직계존속 한도(성년 5,000만원·미성년 2,000만원)를 쓰지만, 자녀를 건너뛴 증여라 산출세액에 30%가 더 붙습니다(상속세 및 증여세법 제57조). 미성년 손자녀가 20억원을 넘게 받으면 40%입니다. 손자녀에게 1억원을 주면 산출세액 500만원의 1.3배인 650만원에서 3%를 빼 ${num(Math.round(computeGiftTax({ amount: 100_000_000 }).computedTax * 1.3 * 0.97))}원을 냅니다. 증여세 계산기는 이 할증을 반영하지 않으므로, 손자녀 증여는 계산 결과의 1.3배로 보세요.`,
    },
  ],
  body: () => `
<p class="lead">부모가 성년 자녀에게 1억원을 주면 증여세는 ${num(computeGiftTax({ amount: 100_000_000 }).finalTax)}원입니다. 5,000만원이면 0원, 2억원이면 ${num(computeGiftTax({ amount: 200_000_000 }).finalTax)}원입니다. 세율표만 보면 10%인데 왜 1억원에 4.85%만 나오는지, 그리고 왜 5,000만원을 한 번 더 받으면 갑자기 세금이 붙는지는 <strong>공제 한도</strong>와 <strong>10년</strong>이라는 두 장치가 만드는 결과입니다. 이 글은 2026년 12월 현재 시행 중인 상속세 및 증여세법을 기준으로, 관계별 한도부터 신고·납부까지를 <a href="${UP}gift-tax/">증여세 계산기</a>와 같은 코드로 계산해 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#limit">관계별 면제한도 — 누구에게 얼마까지</a></li>
    <li><a href="#calc">한도를 넘으면 — 8,000만원을 끝까지 계산</a></li>
    <li><a href="#rate">세율 5단계와 실효세율</a></li>
    <li><a href="#relation">관계가 바뀌면 같은 금액도 달라집니다</a></li>
    <li><a href="#ten">10년 합산 — 두 가지가 함께 움직입니다</a></li>
    <li><a href="#marriage">혼인·출산 공제 1억원</a></li>
    <li><a href="#property">부동산으로 받으면 — 취득세와 이월과세</a></li>
    <li><a href="#file">신고기한 3개월과 가산세</a></li>
    <li><a href="#checklist">증여 전에 확인할 순서</a></li>
  </ol>
</nav>

<h2 id="limit">1. 관계별 면제한도 — 누구에게 얼마까지</h2>
<p>증여세의 &lsquo;면제한도&rsquo;는 법에서 <strong>증여재산공제</strong>라고 부릅니다(상속세 및 증여세법 제53조). 주는 사람과 받는 사람의 관계로 금액이 정해지고, 한 번 받을 때마다 새로 생기는 것이 아니라 <strong>받는 사람 기준 10년 누계</strong>로 관리됩니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>주는 사람 → 받는 사람</th><th>10년 합산 한도</th><th>비고</th></tr></thead>
  <tbody>
    <tr><td>배우자 → 배우자</td><td class="val">${eokwon(GIFT_DEDUCTIONS.spouse.amount)}</td><td class="note">혼인신고를 한 법률혼만. 사실혼·동거인은 제외</td></tr>
    <tr><td>부모·조부모 → 성년 자녀·손자녀</td><td class="val"><strong>${eokwon(GIFT_DEDUCTIONS.linealAscendant.amount)}</strong></td><td class="note">부모와 조부모가 한도를 나눠 씀. 계부·계모도 포함</td></tr>
    <tr><td>부모·조부모 → 미성년 자녀·손자녀</td><td class="val">${eokwon(GIFT_DEDUCTIONS.linealAscendantMinor.amount)}</td><td class="note">증여일 현재 만 19세 미만</td></tr>
    <tr><td>자녀·손자녀 → 부모·조부모</td><td class="val">${eokwon(GIFT_DEDUCTIONS.linealDescendant.amount)}</td><td class="note">직계비속이 직계존속에게</td></tr>
    <tr><td>4촌 이내 혈족·3촌 이내 인척 → 본인</td><td class="val">${eokwon(GIFT_DEDUCTIONS.otherRelative.amount)}</td><td class="note">형제자매, 사위·며느리, 삼촌 등</td></tr>
    <tr><td>그 밖의 사람 → 본인</td><td class="val">0원</td><td class="note">공제 없음. 받은 금액 전액이 과세표준</td></tr>
    <tr><td>직계존속 → 혼인·출산 자녀</td><td class="val">+${eokwon(MARRIAGE_BIRTH_GIFT_DEDUCTION)}</td><td class="note">위 공제와 별도. 평생 1억원까지(6번)</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">상속세 및 증여세법 제53조·제53조의2, 2026년 12월 기준. 한도는 받는 사람 한 명을 기준으로 10년간 누계입니다.</p>
<p>세 가지를 먼저 기억해 두면 뒤의 계산이 쉬워집니다. 첫째, 한도는 <strong>주는 사람이 아니라 받는 사람</strong> 기준입니다. 아버지에게 3,000만원, 어머니에게 3,000만원을 받았다면 부모가 각각 5,000만원씩 주는 것이 아니라, 직계존속 한도 5,000만원을 함께 쓴 것으로 봅니다. 조부모에게 받은 금액도 같은 한도에서 빠집니다.</p>
<p>둘째, <strong>미성년 여부는 증여일 현재</strong>로 판단합니다. 만 19세 생일 전에 받으면 2,000만원, 생일 이후에 받으면 5,000만원입니다. 같은 해에 태어난 아이도 생일을 넘기면 한도가 3,000만원 늘어납니다.</p>
<p>셋째, 직계존속에는 <strong>부모와 혼인 중인 배우자</strong>인 계부·계모가 들어갑니다(제53조 제2호 괄호). 반대로 사실혼 배우자는 배우자 공제도, 직계존속 공제도 받지 못합니다.</p>

<h2 id="calc">2. 한도를 넘으면 — 8,000만원을 끝까지 계산</h2>
<p>한도 안이면 세금이 0원이고, 넘는 순간부터 넘은 금액에만 세율이 붙습니다. 부모가 성년 자녀에게 주는 경우로 금액별 납부액을 뽑아 보면 이렇습니다.</p>
${giftTable([50_000_000, 80_000_000, 100_000_000, 150_000_000, 200_000_000, 300_000_000, 500_000_000, 700_000_000, 1_000_000_000, 2_000_000_000], { relation: 'linealAscendant' }, { note: '단위: 원. 부모·조부모가 성년 자녀에게 주는 경우(공제 5,000만원). 기한 내 신고에 따른 신고세액공제 3%를 반영한 값입니다.' })}
<p>8,000만원을 예로 들면 다섯 단계입니다. ① 증여재산가액 8,000만원에서 ② 증여재산공제 5,000만원을 빼 ③ 과세표준 3,000만원을 만들고, ④ 10% 세율을 적용해 산출세액 300만원을 구한 뒤, ⑤ 기한 내 신고한 대가로 3%인 9만원을 빼 <strong>${num(computeGiftTax({ amount: 80_000_000 }).finalTax)}원</strong>을 냅니다. 받은 8,000만원의 3.64%입니다.</p>
<p>한도 경계에서는 세금이 아주 작게 시작합니다. 과세표준이 50만원 미만이면 증여세를 부과하지 않으므로(제55조 제2항) <strong>5,049만원까지는 0원</strong>이고, 5,050만원이면 과세표준 50만원에 세금 5만원, 신고세액공제를 빼 ${num(computeGiftTax({ amount: 50_500_000 }).finalTax)}원이 됩니다. 1원 차이로 세금이 급등하지는 않습니다.</p>
<p>신고세액공제 3%는 생각보다 큽니다. 5억원을 받으면 산출세액 8,000만원에서 240만원이 빠져 7,760만원이 됩니다. 반대로 신고하지 않으면 이 3%를 잃고 무신고가산세 20%가 붙습니다(8번).</p>

<h2 id="rate">3. 세율 5단계와 실효세율</h2>
<p>증여세는 상속세와 같은 세율표를 씁니다(제56조가 제26조를 인용). 과세표준을 구간으로 나눠 세율을 매기고, 누진공제를 빼서 계산합니다.</p>
${giftRateTable()}
<p>누진공제가 있는 이유는 구간을 넘을 때 세금이 역전되지 않게 하기 위해서입니다. 과세표준 1억원이면 1,000만원, 1억 1원이면 1억 1원의 20%인 2,000만원에서 누진공제 1,000만원을 빼 1,000만 0.2원이 됩니다. 경계에서 세금이 튀지 않고 매끄럽게 이어집니다.</p>
<p>그래서 <strong>한계세율</strong>과 <strong>실효세율</strong>이 크게 벌어집니다. 5억원을 받으면 한계세율은 20% 구간이지만 실제 부담은 15.52%, 10억원은 30% 구간이지만 21.82%입니다. 공제 5,000만원이 앞에서 크게 깎아 주기 때문입니다. 20억원을 넘어서면 30%를 넘어서고, 50억원이면 39.09%까지 올라갑니다.</p>
<p>참고로 2026년 12월 2일 국회를 통과한 상속세 및 증여세법 개정안(공포 전)에는 <strong>세율과 증여재산공제를 바꾸는 내용이 없습니다</strong>(가업상속공제와 상장주식 평가가 중심입니다). &lsquo;공제 한도가 오른다&rsquo;는 글은 아직 확정된 법이 아니니, 지금 증여를 정할 때는 위 표의 현행 값으로 계산하세요.</p>

<h2 id="relation">4. 관계가 바뀌면 같은 금액도 달라집니다</h2>
<p>같은 금액을 받아도 누구에게 받는지에 따라 세금이 몇 배 차이 납니다.</p>
${giftRelationTable([20_000_000, 50_000_000, 100_000_000, 200_000_000, 500_000_000, 600_000_000])}
<p>배우자는 6억원까지 0원이지만, 기타 친족은 1,000만원만 넘어도 세금이 붙습니다. 형제에게 5,000만원을 받으면 ${num(computeGiftTax({ amount: 50_000_000, relation: 'otherRelative' }).finalTax)}원, 같은 금액을 부모에게 받으면 0원입니다. 미성년 자녀는 공제가 2,000만원뿐이라 1억원에 ${num(computeGiftTax({ amount: 100_000_000, isMinor: true }).finalTax)}원을 냅니다. 성년 자녀의 두 배에 가깝습니다.</p>
<div class="callout">
  <strong>손자녀에게 직접 주면 30%가 더 붙습니다</strong>
  <p>자녀를 건너뛰고 손자녀에게 주면 공제는 같은 직계존속 한도를 쓰지만, 산출세액에 30%를 더합니다(제57조). 미성년 손자녀가 20억원을 넘게 받으면 40%입니다. 손자녀에게 1억원을 주면 산출세액 500만원이 650만원이 되고, 3%를 빼 ${num(Math.round(computeGiftTax({ amount: 100_000_000 }).computedTax * 1.3 * 0.97))}원을 냅니다. 자녀에게 주고 자녀가 다시 손자녀에게 주는 두 단계 증여와 비교해 보세요. 증여세 계산기는 이 할증을 반영하지 않습니다.</p>
</div>

<h2 id="ten">5. 10년 합산 — 두 가지가 함께 움직입니다</h2>
<p>&lsquo;10년&rsquo;은 두 장치에 함께 걸려 있습니다. 하나는 <strong>공제 한도</strong>(받는 사람 기준, 관계 그룹별), 다른 하나는 <strong>과세가액 합산</strong>(주는 사람 기준)입니다. 둘을 섞으면 계산이 어긋납니다.</p>
${giftPriorTable()}
<p>5,000만원 한도를 이미 3,000만원 쓴 자녀에게 5,000만원을 더 주면, 남은 공제는 2,000만원이라 과세표준이 3,000만원이 됩니다. 처음 받는 8,000만원과 세금이 같은 ${num(computeGiftTax({ amount: 50_000_000, priorGifts: 30_000_000 }).finalTax)}원입니다. 반대로 한도를 다 쓴 뒤 5,000만원을 주면 공제가 0원이라 485만원이 됩니다.</p>
<p>과세가액 합산은 <strong>주는 사람</strong>을 봅니다. 10년 안에 같은 사람에게 받은 재산이 합계 1,000만원 이상이면 이번 증여에 더해 세금을 계산합니다(제47조 제2항). 이때 아버지와 어머니는 같은 사람으로 봅니다. 할아버지에게 받은 돈은 부모와 합산하지 않고 따로 계산하지만, 공제 5,000만원은 함께 씁니다.</p>
<div class="callout">
  <strong>한도를 넘겨 받은 적이 있다면 계산기보다 세금이 커집니다</strong>
  <p>이미 6억원을 받아 1,000만원의 증여세를 낸 사람이 5억원을 더 받으면, 실제 신고에서는 누적 11억원에서 5,000만원을 뺀 10억 5,000만원에 세율을 다시 적용하고 앞서 낸 세금을 빼는 방식이라 산출세액이 2억 5,000만원에 이릅니다. 계산기는 이번 증여분만 보고 9,000만원으로 계산합니다. 사전 증여가 공제 한도 안이었다면 두 방식의 결과가 같지만, 한도를 넘어 세금을 낸 적이 있다면 세무서 상담을 먼저 받으세요.</p>
</div>
<p>10년이 지나면 한도가 되살아납니다. 자녀가 태어났을 때 2,000만원, 10년 뒤 2,000만원, 다시 10년 뒤 성년이 되어 5,000만원, 또 10년 뒤 5,000만원을 주면 네 번 모두 공제 안이라 증여세 없이 1억 4,000만원을 넘길 수 있습니다. 앞선 증여일에서 10년이 지난 뒤에 다음 증여를 해야 하고, 성년·미성년은 그 증여일 현재로 봅니다.</p>

<h2 id="marriage">6. 혼인·출산 공제 1억원</h2>
<p>2024년 1월 1일 이후 증여분부터 직계존속이 혼인·출산을 앞두거나 겪은 자녀에게 주면, 기본 공제와 <strong>별도로 1억원</strong>을 더 공제합니다(제53조의2). 성년 자녀라면 5,000만원 + 1억원 = 1억 5,000만원까지 세금이 없습니다.</p>
${giftTable([100_000_000, 150_000_000, 200_000_000, 250_000_000, 300_000_000], { relation: 'linealAscendant', marriageOrBirth: true }, { note: '단위: 원. 직계존속이 혼인·출산 공제를 적용받는 자녀에게 주는 경우(공제 5,000만원 + 1억원). 기한 내 신고에 따른 3% 공제를 반영했습니다.' })}
<p>조건이 몇 가지 있습니다. 혼인은 <strong>혼인관계증명서상 신고일</strong> 전후 2년, 출산·입양은 출생신고서상 출생일·입양신고일부터 2년 안에 받은 재산이어야 합니다. 결혼식 날이 아니라 혼인신고일이 기준입니다. 한도는 혼인과 출산을 합쳐 <strong>평생 1억원</strong>이고, 부모와 조부모에게 각각 1억원씩 받는 구조가 아닙니다.</p>
<p>이 1억원은 기본 공제의 10년 합산에서 빠집니다(제53조 각 호 외의 부분 괄호). 그래서 혼인 공제로 1억원을 받은 뒤에도 5,000만원 한도는 그대로 남아 있습니다. 다만 혼인 전에 받고 2년 안에 혼인하지 않으면 증여일부터 2년이 되는 달의 말일부터 3개월 안에 수정신고를 해 이자상당액을 물어야 하고(제53조의2 제6항), 약혼자 사망 같은 부득이한 사유로 3개월 안에 돌려주면 처음부터 증여가 없었던 것으로 봅니다(제5항).</p>
<p>2억원을 혼인 공제와 함께 받으면 과세표준 5,000만원으로 세금이 ${num(computeGiftTax({ amount: 200_000_000, marriageOrBirth: true }).finalTax)}원입니다. 같은 2억원을 혼인 공제 없이 받으면 ${num(computeGiftTax({ amount: 200_000_000 }).finalTax)}원이니, 시기를 맞추는 것만으로 1,400만원 넘게 차이 납니다.</p>

<h2 id="property">7. 부동산으로 받으면 — 취득세와 이월과세</h2>
<p>현금이 아니라 집을 받으면 증여세와 별도로 <strong>취득세</strong>가 붙습니다. 무상취득의 취득세율은 3.5%이고(지방세법 제11조 제1항 제2호), 지방교육세 0.3%와 농어촌특별세 0.2%가 더해져 4.0%입니다. 전용면적 85㎡ 이하(국민주택규모) 주택은 농어촌특별세가 비과세라 3.8%입니다.</p>
${giftPropertyTable()}
<p>7억원짜리 84㎡ 아파트를 부모에게 증여받으면 증여세 ${num(computeGiftTax({ amount: 700_000_000 }).finalTax)}원에 취득세 2,660만원을 더해 <strong>1억 5,755만원</strong>이 듭니다. 같은 집을 1주택자가 사면 취득세가 1,283만 5,900원입니다. 증여 쪽 부담이 열 배가 넘습니다.</p>
<p>세 가지 함정이 있습니다. 첫째, 취득세 과세표준은 공시가격이 아니라 <strong>시가인정액</strong>입니다(지방세법 제10조의2). 증여일 전 6개월부터 후 3개월 사이의 매매사례가·감정가가 기준이 되므로, 공시가격으로 어림하면 실제 고지서와 크게 달라질 수 있습니다. 시가표준액 1억원 이하 부동산은 시가인정액과 시가표준액 중 고를 수 있습니다.</p>
<p>둘째, <strong>조정대상지역의 시가표준액 3억원 이상 주택</strong>을 증여받으면 12%(지방교육세·농특세 포함 13.4%)로 중과됩니다(지방세법 제13조의2 제2항, 시행령 제28조의6). 다만 증여하는 사람이 1세대 1주택자이고 그 집을 배우자·직계존비속에게 주는 경우는 3.5%로 돌아옵니다. 기준은 받는 사람이 아니라 <strong>주는 사람의 세대</strong>입니다. 아버지 세대가 2주택이면 무주택 자녀가 받아도 12%입니다.</p>
<p>셋째, 받은 뒤 10년 안에 팔면 <strong>이월과세</strong>가 적용될 수 있습니다(소득세법 제97조의2). 배우자·직계존비속에게 받은 토지·건물을 양도일부터 소급해 10년 안에 팔면 취득가액이 증여자의 취득가액으로 되돌아가 양도차익이 커집니다(2023년 1월 1일 이후 증여분. 주식은 2025년 1월 1일 이후 증여분부터 1년). 증여세 산출세액 상당액은 필요경비로 넣을 수 있지만, 시가로 받아 취득가액을 높여 두는 절세는 10년 안에는 통하지 않습니다.</p>

<h2 id="file">8. 신고기한 3개월과 가산세</h2>
<p>증여세는 재산을 받은 사람이 냅니다. 증여자가 대신 내주면 그 세금도 증여로 보아 다시 과세될 수 있습니다. 신고는 증여일이 속한 달의 말일부터 <strong>3개월</strong> 안에 수증자 주소지 관할 세무서에 하고(제68조 제1항), 같은 기한까지 냅니다(제70조 제1항). 홈택스에서도 신고할 수 있습니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>증여일</th><th>신고·납부기한</th><th>비고</th></tr></thead>
  <tbody>
    <tr><td class="val">2026년 12월 10일</td><td class="val">2027년 3월 31일</td><td class="note">12월 증여는 연말이 아니라 3월에 신고</td></tr>
    <tr><td class="val">2026년 12월 31일</td><td class="val">2027년 3월 31일</td><td class="note">같은 달이면 기한도 같음</td></tr>
    <tr><td class="val">2027년 1월 5일</td><td class="val">2027년 4월 30일</td><td class="note">1월 말일부터 3개월</td></tr>
  </tbody>
</table>
</div>
<p>기한이 토요일·일요일·공휴일이면 다음 날까지입니다(국세기본법 제5조). 3월 31일이 주말이면 4월 1일까지로 밀립니다. 기한 안에 신고하면 산출세액의 3%를 신고세액공제로 빼 줍니다(제69조 제2항). 신고만 하면 되고 납부가 늦어져도 이 3%는 유지되며, 늦게 낸 기간에는 납부지연가산세만 따로 붙습니다.</p>
<p>세금이 한 번에 부담되면 나눌 수 있습니다. 납부할 세액이 1,000만원을 넘으면 2개월 안에 분납할 수 있고(2,000만원 이하면 1,000만원 초과분, 2,000만원 초과면 50% 이하), 2,000만원을 넘으면 담보를 제공하고 5년 범위에서 연부연납을 신청할 수 있습니다(각 회분 1,000만원 초과, 가산금 붙음). 연부연납을 받으면 분납은 쓸 수 없습니다.</p>
<p>기한을 넘기면 손해가 큽니다. 산출세액의 20%가 무신고가산세로 붙고(부정행위는 40%), 납부지연가산세가 하루 0.022%씩 더해집니다. 7억원 증여(산출세액 1억 3,500만원)를 신고하지 않고 90일 지나면 본세에 가산세 약 2,967만원이 붙어, 기한 내 신고한 1억 3,095만원보다 3,300만원 넘게 더 냅니다. 늦었더라도 1개월 안에 기한후신고하면 무신고가산세의 50%를 깎아 줍니다.</p>

<h2 id="checklist">9. 증여 전에 확인할 순서</h2>
<ol class="checklist">
  <li>
    <strong>받는 사람과 주는 사람을 정확히 적기</strong>
    <p>공제는 받는 사람 기준, 과세가액 합산은 주는 사람 기준입니다. 부모·조부모·배우자 중 누가 주는지에 따라 한도와 합산 범위가 달라집니다.</p>
  </li>
  <li>
    <strong>10년 내 증여 이력 확인</strong>
    <p>같은 사람에게 받은 금액과 시기를 확인합니다. 홈택스에서 과거 신고 내역을 볼 수 있고, 신고하지 않았던 증여도 합산 대상입니다.</p>
  </li>
  <li>
    <strong>혼인·출산 공제 시기 맞추기</strong>
    <p>혼인신고일 전후 2년, 출생일부터 2년이면 1억원이 더해집니다. 결혼식 날짜가 아니라 신고일 기준입니다.</p>
  </li>
  <li>
    <strong>현금·부동산·주식의 평가 방법 확인</strong>
    <p>부동산은 시가인정액, 상장주식은 거래일 전후 2개월 평균가 등 평가 방법이 따로 있습니다. 평가액이 곧 과세표준입니다.</p>
  </li>
  <li>
    <strong>취득세까지 함께 계산</strong>
    <p>부동산은 증여세와 별도로 취득세가 붙습니다. 85㎡ 이하 3.8%, 초과 4.0%이고, 조정대상지역 시가표준액 3억원 이상이면 12% 중과 여부를 먼저 봅니다.</p>
  </li>
  <li>
    <strong>3개월 안에 신고하고 3% 공제 받기</strong>
    <p>공제 한도 안이라 세금이 0원이어도 신고해 두면 10년 뒤 합산과 자금출처 소명에 도움이 됩니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 증여세 계산하기</strong>
    <p>증여 금액과 관계, 10년 내 증여액을 넣으면 공제부터 신고세액공제까지 단계별로 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}gift-tax/">증여세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}gift-tax/">증여세 계산기</a>
  <a href="${UP}inheritance-tax/">상속세 계산기</a>
  <a href="${UP}acquisition-tax/">취득세 계산기</a>
  <a href="${UP}transfer-tax/">양도소득세 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

/* ────────────────────────────────────────────────────────────
 * 상속세 가이드 — 표의 모든 숫자는 computeInheritance 를 그대로 호출해 뽑는다.
 * 계산기(/inheritance-tax/)와 같은 함수를 쓰므로 공제·세율이 바뀌면 글과 계산기가 함께 움직인다.
 * 기본 조건: 배우자와 자녀 2명, 배우자는 법정상속분(3/7)을 실제로 상속.
 * ──────────────────────────────────────────────────────────── */

/** 상속세 표의 한 줄. spouseInherited 를 넣지 않으면 배우자가 법정상속분만큼 실제로 상속한 것으로 본다. */
function inhFigures(estate, { children = 2, hasSpouse = true, spouseInherited, ...rest } = {}) {
  const share = 1.5 / (1.5 + children);
  const inherited = hasSpouse
    ? spouseInherited === undefined
      ? Math.round(estate * share)
      : spouseInherited
    : 0;
  const r = computeInheritance({ estate, hasSpouse, children, spouseInherited: inherited, ...rest });
  return { estate, share, ...r };
}

/** 상속재산별 표 — 공제부터 실효세율까지 계산기와 같은 순서로 보여준다. */
function inhTable(estates, opts = {}, { note = '' } = {}) {
  const rows = estates.map((e) => inhFigures(e, opts));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>상속재산</th><th>일괄공제</th><th>배우자공제</th><th>총 공제액</th><th>과세표준</th><th>산출세액</th><th>신고세액공제</th><th>납부할 세액</th><th>실효세율</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${eokwon(r.estate)}</td><td class="val">${r.lumpSumDeduction ? num(r.lumpSumDeduction) : '0'}</td><td class="val">${r.spouseDeduction ? num(r.spouseDeduction) : '0'}</td><td class="val">${num(r.totalDeduction)}</td><td class="val">${num(r.taxBase)}</td><td class="val">${num(r.computedTax)}</td><td class="val">${r.filingCredit ? `-${num(r.filingCredit)}` : '0'}</td><td class="val"><strong>${num(r.finalTax)}</strong></td><td class="val">${pct(r.effectiveRate, 2)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">${note}</p>`;
}

/** 배우자 유무·실제 상속액이 같은 재산의 세금을 어떻게 바꾸는가. */
function inhCompareTable(estates) {
  const rows = estates.map((e) => ({
    e,
    none: inhFigures(e, { hasSpouse: false }).finalTax,
    min: inhFigures(e, { spouseInherited: 0 }).finalTax,
    share: inhFigures(e).finalTax,
  }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>상속재산</th><th>배우자 없음 (자녀 2명)</th><th>배우자 있음 · 실제 상속 0</th><th>배우자 있음 · 법정지분 상속</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${eokwon(r.e)}</td><td class="val">${num(r.none)}</td><td class="val">${num(r.min)}</td><td class="val"><strong>${num(r.share)}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 자녀 2명이 상속받는 경우로, 왼쪽부터 배우자가 사망한 경우 · 배우자는 있으나 실제로 상속받지 않은 경우(최소 5억원만 공제) · 배우자가 법정상속분(3/7)을 실제로 상속한 경우입니다. 기한 내 신고에 따른 신고세액공제 3%를 반영했습니다.</p>`;
}

/** 배우자가 실제로 얼마를 받았는지에 따른 배우자공제 — 20억원·자녀 2명. */
function inhSpouseActualTable() {
  const amounts = [0, 300_000_000, 500_000_000, 800_000_000, 900_000_000, 1_200_000_000, 2_000_000_000];
  const rows = amounts.map((s) => ({ s, ...inhFigures(2_000_000_000, { spouseInherited: s }) }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>배우자가 실제 상속받은 금액</th><th>배우자상속공제</th><th>과세표준</th><th>납부할 세액</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${r.s === 0 ? '받지 않음 (0원)' : eokwon(r.s)}</td><td class="val">${num(r.spouseDeduction)}</td><td class="val">${num(r.taxBase)}</td><td class="val"><strong>${num(r.finalTax)}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 상속재산 20억원·자녀 2명 기준입니다. 배우자 법정상속지분은 3/7(42.86%)이라 한도는 8억 5,714만원이고, 실제 상속액이 5억원 이하이면 최소 5억원을 공제합니다(상속세 및 증여세법 제19조 제4항).</p>`;
}

/** 자녀 수에 따른 배우자 법정상속지분과 한도 30억원에 닿는 상속재산. */
function inhShareTable() {
  const rows = [1, 2, 3, 4, 5].map((children) => {
    const share = 1.5 / (1.5 + children);
    const capEstate = Math.round(INHERITANCE_TAX.spouse.maximum / share);
    const at20 = inhFigures(2_000_000_000, { children, spouseInherited: Math.round(2_000_000_000 * share) });
    return { children, share, capEstate, limit20: at20.spouseDeduction };
  });
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>자녀 수</th><th>배우자 법정상속지분</th><th>상속재산 20억원일 때 배우자공제 한도</th><th>한도 30억원에 닿는 상속재산</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${r.children}명</td><td class="val">${pct(r.share, 2)}</td><td class="val">${num(r.limit20)}</td><td class="val"><strong>${eokwon(r.capEstate)}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 배우자 법정상속지분은 배우자 1.5, 자녀 각 1로 나눈 값입니다(민법 제1000조·제1003조). 배우자공제는 실제 상속액·한도금액·30억원 중 가장 작은 금액입니다(제19조).</p>`;
}

/** 금융재산상속공제 — 순금융재산별. 20억원·배우자 법정지분 상속. */
function inhFinancialTable() {
  const amounts = [10_000_000, 20_000_000, 50_000_000, 100_000_000, 300_000_000, 500_000_000, 1_000_000_000, 2_000_000_000];
  const rows = amounts.map((a) => ({ a, ...inhFigures(2_000_000_000, { financialAssets: a }) }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>순금융재산</th><th>금융재산상속공제</th><th>과세표준</th><th>납부할 세액</th></tr></thead>
  <tbody>
${rows
  .map(
    (r) => `<tr><td class="val">${eokwon(r.a)}</td><td class="val"><strong>${num(r.financialDeduction)}</strong></td><td class="val">${num(r.taxBase)}</td><td class="val">${num(r.finalTax)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 상속재산 20억원(그중 순금융재산이 아래 금액)·배우자와 자녀 2명이 법정지분대로 상속하는 경우입니다. 순금융재산은 금융재산에서 금융채무를 뺀 금액입니다(상속세 및 증여세법 제22조).</p>`;
}

/** 상속세 세율 5단계 — 증여세와 같은 표(제26조·제56조). */
function inhRateTable() {
  const rows = GIFT_TAX_BRACKETS.map((b, i) => ({
    ...b,
    label:
      b.upTo === Infinity
        ? '30억원 초과'
        : i === 0
          ? `${eokwon(b.upTo)} 이하`
          : `${eokwon(GIFT_TAX_BRACKETS[i - 1].upTo)} 초과 ~ ${eokwon(b.upTo)} 이하`,
    sample: b.upTo === Infinity ? 5_000_000_000 : b.upTo,
  }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th><th>구간 끝의 산출세액</th><th>그 지점의 실효세율</th></tr></thead>
  <tbody>
${rows
  .map((r) => {
    const tax = progressiveTax(r.sample, GIFT_TAX_BRACKETS);
    return `<tr><td class="val">${r.label}</td><td class="val">${(r.rate * 100).toFixed(0)}%</td><td class="val">${r.progressiveDeduction ? num(r.progressiveDeduction) : '없음'}</td><td class="val">${r.upTo === Infinity ? `${eokwon(r.sample)}에서 ${num(tax)}` : num(tax)}</td><td class="val">${pct(tax / r.sample, 2)}</td></tr>`;
  })
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 상속세 및 증여세법 제26조·제56조. 실효세율은 산출세액을 과세표준으로 나눈 값으로, 신고세액공제 3%를 빼기 전입니다.</p>`;
}

/** 상속세 공제 항목 한눈에 — 금액은 rates.js의 INHERITANCE_TAX 상수를 그대로 쓴다. */
function inhDeductionTable() {
  const T = INHERITANCE_TAX;
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공제</th><th>금액</th><th>조건·근거</th></tr></thead>
  <tbody>
    <tr><td>기초공제</td><td class="val">${eokwon(T.basicDeduction)}</td><td class="note">누구나. 제18조</td></tr>
    <tr><td>자녀공제</td><td class="val">${eokwon(T.childDeduction)} × 자녀 수</td><td class="note">자녀 1명당 5,000만원. 제20조 제1항 제1호</td></tr>
    <tr><td>미성년자·65세 이상·장애인 공제</td><td class="val">1,000만원 × 연수 · ${eokwon(T.elderlyDeduction)}</td><td class="note">미성년자는 19세까지 남은 연수, 장애인은 기대여명. 제20조</td></tr>
    <tr><td><strong>일괄공제</strong></td><td class="val"><strong>${eokwon(T.lumpSumDeduction)}</strong></td><td class="note">기초공제 + 인적공제와 비교해 큰 쪽. 제21조</td></tr>
    <tr><td>배우자상속공제</td><td class="val">${eokwon(T.spouse.minimum)} ~ ${eokwon(T.spouse.maximum)}</td><td class="note">실제 상속액, 법정상속지분 한도, 30억원 중 작은 금액. 제19조</td></tr>
    <tr><td>금융재산상속공제</td><td class="val">20% (최소 2,000만 · 최대 ${eokwon(T.financial.cap)})</td><td class="note">순금융재산 ${eokwon(T.financial.smallThreshold)} 이하이면 전액. 제22조</td></tr>
    <tr><td>동거주택상속공제</td><td class="val">주택가액 100%, 최대 ${eokwon(T.cohabitingHouseCap)}</td><td class="note">10년 이상 동거한 1세대 1주택을 직계비속이 상속. 제23조의2</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">상속세 및 증여세법, 2026년 12월 기준. 공제액 합계는 상속세 과세가액을 넘을 수 없고, 유증·상속포기·사전증여가 있으면 공제 종합한도(제24조)가 따로 적용됩니다.</p>`;
}

/** 20억원의 계산 과정 — 1절의 기본 예시. */
function inhStepsTable() {
  const r = inhFigures(2_000_000_000);
  const limit = Math.round(2_000_000_000 * r.spouseShare);
  const rows = [
    { label: '상속재산 총액', value: r.estate, formula: '채무·장례비는 없다고 가정' },
    { label: '= 상속세 과세가액', value: r.netEstate, formula: '상속재산 − 채무·장례비', hl: true },
    { label: '− 일괄공제', value: -r.lumpSumDeduction, formula: `max(기초 2억 + 자녀 2명 × 5천만 = ${num(r.itemized)}원, 일괄공제 5억원)` },
    { label: '− 배우자상속공제', value: -Math.round(r.spouseDeduction), formula: `상속재산 20억원 × 법정지분 ${pct(r.spouseShare, 2)} = ${num(limit)}원` },
    { label: '= 과세표준', value: r.taxBase, formula: '과세가액 − 상속공제', hl: true },
    { label: '산출세액', value: r.computedTax, formula: '과세표준 × 30% − 누진공제 6,000만원' },
    { label: '− 신고세액공제', value: -r.filingCredit, formula: '산출세액 × 3% (기한 내 신고)' },
    { label: '= 납부할 상속세', value: r.finalTax, formula: `상속재산의 ${pct(r.effectiveRate, 2)}`, hl: true },
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    (x) => `<tr${x.hl ? ' class="hl"' : ''}><td>${x.label}</td><td class="val"><strong>${num(x.value)}</strong></td><td class="note">${x.formula}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 배우자와 자녀 2명이 상속받고 배우자가 법정상속분(3/7)을 실제로 상속한 경우입니다.</p>`;
}

/** 20억원 + 순금융재산 4억원의 계산 과정 — 3절 워크스루. */
function inhWalkthroughTable() {
  const r = inhFigures(2_000_000_000, { financialAssets: 400_000_000 });
  const rows = [
    { label: '상속재산 총액', value: r.estate, formula: '부동산 16억원 + 예금·주식 4억원' },
    { label: '− 일괄공제', value: -r.lumpSumDeduction, formula: '기초 2억 + 자녀 2명 1억 = 3억원이라 일괄 5억원 선택' },
    { label: '− 배우자상속공제', value: -Math.round(r.spouseDeduction), formula: `한도 = 20억원 × 3/7 = ${num(Math.round(2_000_000_000 * r.spouseShare))}원, 실제 상속액과 같음` },
    { label: '− 금융재산상속공제', value: -r.financialDeduction, formula: '순금융재산 4억원 × 20%' },
    { label: '= 과세표준', value: r.taxBase, formula: '20억 − 5억 − 8억 5,714만 − 8,000만', hl: true },
    { label: '산출세액', value: r.computedTax, formula: '과세표준 × 30% − 6,000만원' },
    { label: '− 신고세액공제', value: -r.filingCredit, formula: '산출세액 × 3%' },
    { label: '= 납부할 상속세', value: r.finalTax, formula: `상속재산의 ${pct(r.effectiveRate, 2)}`, hl: true },
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    (x) => `<tr${x.hl ? ' class="hl"' : ''}><td>${x.label}</td><td class="val"><strong>${num(x.value)}</strong></td><td class="note">${x.formula}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 배우자와 자녀 2명이 상속받고 배우자가 법정상속분(3/7)을 실제로 상속하며 순금융재산이 4억원인 경우입니다.</p>`;
}

const inheritanceGuide = {
  slug: 'inheritance-tax-exemption-limit-2026',
  category: '세금·상속',
  h1: '상속세 면제한도 2026, 10억 공제',
  title: '상속세 면제한도 2026 — 일괄·배우자 공제 10억, 세율과 실제 납부액',
  description:
    '배우자와 자녀가 있으면 일괄공제 5억원과 배우자 최소공제 5억원으로 10억원까지 상속세가 0원입니다. 배우자공제는 법정상속지분 한도로 최대 30억원, 금융재산은 20%(최대 2억원), 세율은 10~50% 5단계입니다. 신고기한 6개월과 분납·연부연납, 가산세까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '배우자와 자녀가 있으면 10억원까지 세금이 0원입니다. 공제 구조와 10~50% 세율, 신고기한 6개월을 계산기와 같은 숫자로 정리했습니다.',
  keywords: [
    '상속세 면제한도',
    '상속세 공제 한도',
    '배우자 상속공제',
    '일괄공제 5억',
    '상속세 세율',
    '상속세 신고기한',
    '상속세 계산',
    '금융재산 상속공제',
  ],
  relatedGuides: [
    'gift-tax-exemption-limit-2026',
    'apartment-acquisition-tax-2026',
    'one-house-capital-gains-exemption-2026',
  ],
  related: ['inheritance-tax', 'gift-tax', 'acquisition-tax', 'transfer-tax'],
  faq: [
    {
      q: '상속재산이 얼마부터 상속세가 나오나요?',
      a: `배우자와 자녀가 있으면 ${eokwon(1_000_000_000)}까지는 세금이 0원입니다. 일괄공제 5억원과 배우자 최소공제 5억원을 더한 금액입니다. 배우자가 없고 자녀만 있으면 일괄공제 5억원까지, 배우자가 단독으로 상속받으면 일괄공제를 쓰지 못해 기초공제 2억원과 배우자공제 5억원을 더한 7억원이 기준선입니다. 여기에 금융재산상속공제(최대 2억원)와 동거주택상속공제(최대 6억원)가 더해지면 세금이 나오는 선은 더 올라갑니다.`,
    },
    {
      q: '배우자공제 30억원은 언제 다 받을 수 있나요?',
      a: '배우자공제 한도는 상속재산 × 배우자 법정상속지분과 30억원 중 적은 금액입니다(상속세 및 증여세법 제19조). 자녀가 2명이면 배우자 지분이 3/7(42.86%)이라 상속재산이 70억원을 넘어야 한도가 30억원에 닿습니다. 자녀가 1명이면 50억원, 3명이면 90억원부터입니다. 다만 한도까지 공제받으려면 배우자가 실제로 그만큼 상속받고, 신고기한 다음 날부터 9개월 안에 분할과 등기·명의개서까지 마쳐야 합니다. 어기면 5억원만 공제됩니다.',
    },
    {
      q: '상속세 신고기한은 언제까지인가요?',
      a: '상속개시일(사망일)이 속한 달의 말일부터 6개월입니다(제67조). 예를 들어 2026년 12월에 돌아가셨으면 2027년 5월 31일, 2027년 1월에 돌아가셨으면 7월 31일이 기한인데 그날이 토요일이라 8월 2일 월요일까지입니다. 피상속인이나 상속인이 외국에 주소를 두면 9개월로 늘어납니다.',
    },
    {
      q: '2026년에 상속세가 바뀐 게 있나요? 유산취득세는 언제 시행되나요?',
      a: '세율(10~50%)과 기초·일괄·배우자 공제 금액은 바뀌지 않았습니다. 2026년 12월 2일 국회를 통과한 상속세 및 증여세법 개정안(공포 전)은 가업상속공제와 주가 누르기 상장주식 평가를 바꾸는 내용이 중심이고, 일반 가정에 적용되는 공제·세율은 그대로입니다. 유산취득세 전환 정부안은 2025년 5월 국회에 제출돼 위원회에 계류 중이고 아직 시행되지 않았습니다. 지금 상속이 개시되면 현행 유산세 방식으로 계산합니다. <b>자녀공제 5억원 확대안도 법으로 통과된 적이 없습니다.</b>',
    },
    {
      q: '세금이 0원이어도 신고해야 하나요?',
      a: '납부할 상속세가 없으면 신고하지 않아도 무신고 가산세 불이익은 없습니다(국세청 상담 사례). 다만 상속재산가액과 합산대상 사전증여재산가액의 합계가 5억원 또는 10억원을 넘으면 공과금·채무·공제 입증자료를 붙여 신고해야 하고, 상속받은 부동산을 나중에 팔 때 상속개시 당시 시가를 취득가액으로 인정받으려면 신고해 두는 편이 안전합니다.',
    },
    {
      q: '상속세를 나눠 낼 수 있나요?',
      a: `낼 세액이 1,000만원을 넘으면 납부기한이 지난 뒤 2개월 안에 분납할 수 있습니다(1,000만~2,000만원은 1,000만원 초과분, 2,000만원 초과는 50% 이하). 2,000만원을 넘으면 담보를 제공하고 10년까지 연부연납을 신청할 수 있으며, 각 회분이 1,000만원을 넘어야 합니다. 예를 들어 ${eokwon(inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax)} 상속세를 10년 연부연납하면 매년 ${num(inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax / 11)}원씩 11회로 나눠 냅니다. 미납 잔액에는 연 3.1%의 가산금이 붙고, 연부연납을 받으면 분납은 쓸 수 없습니다.`,
    },
  ],
  body: () => `
<p class="lead">배우자와 자녀가 있으면 상속재산이 <strong>10억원까지는 상속세가 0원</strong>입니다. 일괄공제 5억원과 배우자 최소공제 5억원이 겹치기 때문입니다. 20억원을 배우자와 자녀 2명이 나눠 받고 배우자가 법정상속분(8억 5,714만원)을 실제로 상속하면 납부할 세금은 ${eokwon(inhFigures(2_000_000_000).finalTax)}이고, 같은 재산을 배우자 없이 자녀들만 받으면 ${eokwon(inhFigures(2_000_000_000, { hasSpouse: false }).finalTax)}으로 세 배가 넘습니다. 이 글은 2026년 12월 19일 현재 시행 중인 상속세 및 증여세법(현행 유산세 방식)을 기준으로, 공제 10억원이 어디서 나오는지와 신고기한·가산세까지 <a href="${UP}inheritance-tax/">상속세 계산기</a>와 같은 코드로 계산해 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#steps">상속세 계산 5단계 — 유산세 방식</a></li>
    <li><a href="#limit">공제 한도 — 10억원은 어디서 나오나</a></li>
    <li><a href="#calc">상속재산별 납부액 — 배우자와 자녀 2명</a></li>
    <li><a href="#spouse">배우자 상속공제 — 최소 5억, 최대 30억</a></li>
    <li><a href="#financial">금융재산상속공제 — 예금·주식이면 20%</a></li>
    <li><a href="#rate">세율 5단계와 실효세율</a></li>
    <li><a href="#other">그 밖의 공제와 함정 — 동거주택·사전증여·손자녀</a></li>
    <li><a href="#file">신고기한 6개월과 가산세</a></li>
    <li><a href="#checklist">상속 전에 확인할 순서</a></li>
  </ol>
</nav>

<h2 id="steps">1. 상속세 계산 5단계 — 유산세 방식</h2>
<p>상속세는 피상속인이 남긴 재산 전체를 기준으로 세금을 매기는 <strong>유산세</strong> 방식입니다. 상속인마다 받은 몫을 따로 과세하는 유산취득세가 아니라, 지금은 이 방식이 그대로 적용됩니다(6절 참고). 계산은 다음 다섯 단계로 이어집니다.</p>
${inhStepsTable()}
<p>상속세는 상속인 각자가 받은 재산을 한도로 연대해서 낼 의무가 있습니다(상속세 및 증여세법 제3조의2). 신고는 피상속인의 주소지 관할 세무서에 하고(제67조), 홈택스에서도 전자신고할 수 있습니다. 위 표에서 배우자공제만 빠져도 같은 20억원의 세금이 ${eokwon(inhFigures(2_000_000_000, { hasSpouse: false }).finalTax)}으로 뛰는데, 배우자 몫이 세금을 얼마나 바꾸는지는 4절에서 자세히 봅니다.</p>

<h2 id="limit">2. 공제 한도 — 10억원은 어디서 나오나</h2>
<p>상속공제는 상속세 과세가액에서 빼 주는 항목입니다. 일반 가정이 주로 쓰는 것은 기초·인적·일괄공제, 배우자상속공제, 금융재산상속공제, 동거주택상속공제입니다.</p>
${inhDeductionTable()}
<p>핵심은 <strong>일괄공제 5억원</strong>입니다. 기초공제 2억원에 자녀공제(1명당 5,000만원)와 미성년자·65세 이상·장애인 공제를 더한 금액과 5억원 중 큰 쪽을 받습니다(제21조 제1항). 자녀가 2명이면 2억원 + 5,000만원 × 2 = 3억원이라 5억원을 고릅니다. 기초공제와 인적공제 합계가 5억원을 넘는 경우(자녀가 7명 이상이거나 미성년·65세 이상·장애인 공제가 클 때)에만 그 금액을 대신 씁니다. 신고하지 않아도 5억원은 공제된다는 단서도 있습니다.</p>
<p>그래서 기준선이 정해집니다. 배우자와 자녀가 있으면 일괄공제 5억원 + 배우자 최소공제 5억원 = <strong>10억원</strong>, 배우자 없이 자녀만 있으면 5억원까지 세금이 0원입니다. 배우자가 민법상 단독상속인(자녀·부모가 없어 배우자만 상속)이면 일괄공제를 쓰지 못해 기초공제 2억원 + 배우자 최소공제 5억원 = <strong>7억원</strong>이 기준선입니다(제21조 제2항).</p>
<p>한도를 조금 넘으면 세금도 작게 시작합니다. 배우자와 자녀 2명이 있고 배우자가 실제로 받지 않는 경우, 상속재산 ${eokwon(1_000_000_000)}까지는 0원이고 ${eokwon(1_000_500_000)}이면 과세표준 ${num(inhFigures(1_000_500_000, { spouseInherited: 0 }).taxBase)}원에 산출세액 ${eokwon(inhFigures(1_000_500_000, { spouseInherited: 0 }).computedTax)}, 신고세액공제 ${num(inhFigures(1_000_500_000, { spouseInherited: 0 }).filingCredit)}원을 빼 <strong>${num(inhFigures(1_000_500_000, { spouseInherited: 0 }).finalTax)}원</strong>입니다. 반대로 ${eokwon(1_000_490_000)}이면 과세표준이 50만원에 못 미쳐 상속세를 부과하지 않습니다(제25조 제2항).</p>
<div class="callout">
  <strong>계산기가 반영하지 않는 항목이 있습니다</strong>
  <p>상속세 계산기는 상속재산·채무·배우자·자녀 수·순금융재산·기한 내 신고 여섯 가지만 입력받습니다. 그래서 ① 과세표준 50만원 미만이면 부과하지 않는 과세최저한(제25조 제2항), ② 배우자 단독상속 때 일괄공제를 빼는 규정(제21조 제2항), ③ 동거주택상속공제(최대 6억원)와 미성년자·65세 이상·장애인 공제·재해손실공제, ④ 사전증여 합산과 증여세액공제, ⑤ 손자녀 세대생략 할증(30%), ⑥ 공제 종합한도(제24조)·감정평가수수료는 계산에 들어가지 않습니다. 그래서 ${eokwon(1_000_490_000)}을 넣으면 계산기는 ${num(inhFigures(1_000_490_000, { spouseInherited: 0 }).finalTax)}원을 보여주지만 법상 세금은 0원이고, 40억원을 배우자 단독으로 상속하면 계산기 ${eokwon(inhFigures(4_000_000_000, { children: 0, spouseInherited: 4_000_000_000 }).finalTax)}과 법상 ${eokwon(Math.round(progressiveTax(800_000_000, GIFT_TAX_BRACKETS) * 0.97))}이 갈립니다. 해당된다면 세무사 상담을 먼저 받으세요.</p>
</div>

<h2 id="calc">3. 상속재산별 납부액 — 배우자와 자녀 2명</h2>
<p>가장 흔한 구성인 배우자와 자녀 2명이 상속받고, 배우자가 법정상속분(3/7, 42.86%)을 실제로 상속한다고 가정해 상속재산별 납부액을 뽑아 봤습니다.</p>
${inhTable([800_000_000, 1_000_000_000, 1_200_000_000, 1_500_000_000, 2_000_000_000, 3_000_000_000, 5_000_000_000, 7_000_000_000, 10_000_000_000], {}, { note: '단위: 원. 배우자와 자녀 2명이 상속받고 배우자가 법정상속분(3/7)을 실제로 상속한 경우입니다. 금융재산상속공제와 동거주택상속공제는 반영하지 않았고, 기한 내 신고에 따른 신고세액공제 3%를 반영했습니다.' })}
<p>상속재산이 10억원까지는 세금이 0원이고, 12억원을 넘으면 과세표준이 생깁니다. 20억원이면 ${eokwon(inhFigures(2_000_000_000).finalTax)}, 100억원이면 ${eokwon(inhFigures(10_000_000_000).finalTax)}입니다. 실효세율(상속재산 대비 납부 세액)은 20억원 ${pct(inhFigures(2_000_000_000).effectiveRate, 2)}, 100억원 ${pct(inhFigures(10_000_000_000).effectiveRate, 2)}입니다. 세율표의 최고 구간이 40~50%여도 실제 부담은 그보다 훨씬 낮습니다.</p>
<p>20억원에 예금·주식 같은 순금융재산이 4억원 있다면 계산은 이렇게 이어집니다.</p>
${inhWalkthroughTable()}
<p>배우자공제는 상속재산 20억원 × 3/7 = 8억 5,714만원이 한도이고, 배우자가 그만큼 실제로 받았다고 봤습니다. 금융재산상속공제는 순금융재산 4억원의 20%인 8,000만원입니다. 과세표준 5억 6,285만원은 5억~10억 구간이라 30%를 적용하고 누진공제 6,000만원을 뺍니다. 기한 내 신고한 대가로 산출세액의 3%를 빼면 납부할 세금은 <strong>${eokwon(inhFigures(2_000_000_000, { financialAssets: 400_000_000 }).finalTax)}</strong>, 상속재산의 ${pct(inhFigures(2_000_000_000, { financialAssets: 400_000_000 }).effectiveRate, 2)}입니다.</p>

<h2 id="spouse">4. 배우자 상속공제 — 최소 5억, 최대 30억</h2>
<p>배우자상속공제는 세 가지 중 가장 작은 금액입니다(제19조). ① 배우자가 실제로 상속받은 금액, ② 상속재산 × 배우자의 법정상속지분, ③ 30억원. 다만 실제 상속액이 5억원보다 적거나 아예 받지 않아도 <strong>5억원은 공제</strong>됩니다(제19조 제4항). 이 5억원은 재산 분할과 무관하게 적용됩니다.</p>
<p>상속재산 20억원·자녀 2명을 기준으로 배우자가 실제로 받은 금액에 따라 공제가 어떻게 달라지는지 보겠습니다.</p>
${inhSpouseActualTable()}
<p>배우자가 받지 않거나 3억원만 받아도 5억원이 공제되고, 8억원을 받으면 받은 만큼인 8억원이 공제됩니다. 9억원 이상 받으면 한도인 8억 5,714만원에서 멈춥니다. 한도가 되는 <strong>법정상속지분</strong>은 배우자 1.5, 자녀 각 1로 나눈 몫입니다(민법 제1000조·제1003조). 자녀 수에 따라 이렇게 달라집니다.</p>
${inhShareTable()}
<p>자녀가 2명이면 배우자 몫이 3/7(42.86%)이라 상속재산이 70억원을 넘어야 30억원 한도에 닿습니다. 자녀가 1명이면 50억원, 4명이면 110억원부터입니다. 자녀가 없이 배우자와 부모가 함께 상속받으면 배우자 몫은 1.5 ÷ (1.5 + 부모 수)이므로, 이 경우 계산기의 자녀 수 입력(0명 → 100%)과 달라집니다.</p>
${inhCompareTable([1_000_000_000, 1_200_000_000, 1_500_000_000, 2_000_000_000, 3_000_000_000, 5_000_000_000])}
<p>같은 20억원이라도 배우자 없이 자녀 2명만 받으면 ${eokwon(inhFigures(2_000_000_000, { hasSpouse: false }).finalTax)}, 배우자가 있어도 실제로 받지 않으면 ${eokwon(inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax)}, 배우자가 법정지분을 받으면 ${eokwon(inhFigures(2_000_000_000).finalTax)}입니다. 배우자 몫을 정하는 일이 세금을 가장 크게 바꿉니다. 다만 배우자가 받은 재산은 배우자가 돌아가실 때 다시 상속세 대상이 되므로, 이번 세금만 보고 정할 일은 아닙니다.</p>
<p><strong>분할기한</strong>을 지켜야 합니다. 5억원을 넘는 실제 상속액을 공제받으려면 상속세 신고기한의 다음 날부터 9개월이 되는 날까지(제19조 제2항) 배우자 몫을 나누고, 부동산은 등기, 주식은 명의개서까지 마친 뒤 분할 사실을 세무서에 신고해야 합니다. 협의분할서만 쓴 것으로는 부족합니다. 기한을 넘기면 5억원만 공제됩니다. 소송 중인 경우 등 부득이한 사유가 있으면 그 사유를 분할기한 안에 세무서에 신고해야 합니다(제19조 제3항).</p>

<h2 id="financial">5. 금융재산상속공제 — 예금·주식이면 20%</h2>
<p>금융재산상속공제는 예금·주식·채권·펀드·보험금처럼 금융기관에 있는 재산에서 금융채무를 뺀 <strong>순금융재산</strong>에 적용합니다(제22조). 2,000만원 이하이면 전액, 2,000만원을 넘으면 20%를 공제하되 최소 2,000만원, 최대 2억원입니다.</p>
${inhFinancialTable()}
<p>표는 20억원·배우자 법정지분 상속 기준입니다. 순금융재산이 5,000만원이면 20%인 1,000만원이 아니라 최소 보장액 2,000만원이 공제되고, 5억원이면 1억원, 10억원 이상은 한도 2억원에서 멈춥니다. 20억원 기준으로 순금융재산 4억원(공제 8,000만원)이면 세금이 ${eokwon(inhFigures(2_000_000_000).finalTax)}에서 ${eokwon(inhFigures(2_000_000_000, { financialAssets: 400_000_000 }).finalTax)}으로 ${eokwon(inhFigures(2_000_000_000).finalTax - inhFigures(2_000_000_000, { financialAssets: 400_000_000 }).finalTax)} 줄어듭니다. 부동산·자동차는 이 공제 대상이 아닙니다.</p>

<h2 id="rate">6. 세율 5단계와 실효세율</h2>
<p>상속세는 증여세와 같은 세율표를 씁니다(제26조, 제56조가 제26조를 인용). 과세표준을 구간으로 나눠 세율을 매기고 누진공제를 빼서 산출세액을 구합니다.</p>
${inhRateTable()}
<p>누진공제는 구간을 넘을 때 세금이 튀지 않게 이어 주는 장치입니다. 과세표준 1억원이면 1,000만원, 1억 1원이면 1억 1원의 20%인 2,000만원에서 누진공제 1,000만원을 빼 1,000만원이 조금 넘습니다. 경계에서 세금이 갑자기 뛰지 않습니다.</p>
<p>그래서 <strong>한계세율</strong>과 <strong>실효세율</strong>이 크게 벌어집니다. 100억원을 상속하면 과세표준 65억원이 30억원 초과 구간이라 한계세율은 50%이지만, 상속재산 대비 부담은 ${pct(inhFigures(10_000_000_000).effectiveRate, 2)}입니다. 공제 35억원(일괄공제 5억원 + 배우자공제 한도 30억원)을 먼저 빼 주기 때문입니다. 과세표준이 커질수록 실효세율은 올라가 30억원 상속에서 ${pct(inhFigures(3_000_000_000).effectiveRate, 2)}, 100억원에서 ${pct(inhFigures(10_000_000_000).effectiveRate, 2)}가 됩니다.</p>
<p>제도 변화도 확인해 두겠습니다. 2026년 12월 2일 국회를 통과한 상속세 및 증여세법 개정안(대안, 의안 2223416)은 2026년 12월 19일 현재 <strong>공포 전</strong>입니다. 가업상속공제(2027년 7월 1일 이후 상속분부터 경영기간 20년 이상, 한도는 경영연수 × 20억원·최대 1,000억원, 사후관리 10년)와 최대주주 상장주식의 &lsquo;주가 누르기&rsquo; 평가(2028년 1월 1일 이후 상속·증여분부터)가 중심이고, 세율과 기초·일괄·배우자 공제는 바꾸지 않습니다. 유산취득세 전환 정부안(의안 2210618, 2025년 5월 28일 제출)은 국회 소관위에 계류 중이라 아직 시행되지 않았습니다. 2028년 시행을 목표로 발표됐지만 법률로 확정된 날짜는 아닙니다. 2024년에 거론된 자녀공제 5억원 확대안도 국회를 통과하지 못했습니다. 지금 상속이 개시되면 위 표와 현행 공제로 계산합니다.</p>

<h2 id="other">7. 그 밖의 공제와 함정 — 동거주택·사전증여·손자녀</h2>
<p><strong>동거주택상속공제</strong>는 부모와 10년 이상 함께 산 집을 직계비속(자녀)이 상속받을 때 주택가액(그 주택에 담보된 피상속인 채무를 뺀 금액)의 100%, 최대 6억원을 공제합니다(제23조의2). ① 상속개시일부터 소급해 10년 이상 같은 집에서 동거(자녀가 미성년이었던 기간은 제외), ② 그 10년 동안 계속 1세대 1주택, ③ 상속개시일 현재 무주택이거나 부모와 공동으로 1세대 1주택을 보유한 자녀가 그 집을 상속 — 세 가지를 모두 갖춰야 합니다. 배우자가 상속받는 주택은 대상이 아닙니다.</p>
<p><strong>사전증여</strong>도 함께 봐야 합니다. 상속세 과세가액에는 상속개시일 전 10년 안에 상속인에게 증여한 재산과 5년 안에 상속인이 아닌 사람에게 증여한 재산을 더합니다(제13조 제1항). 이미 낸 증여세는 증여세액공제로 빼 주고(제28조), 과세가액에 더한 증여재산이 있으면 그만큼 상속공제 종합한도가 줄어듭니다(제24조). 상속세 계산기는 사전증여와 증여세액공제를 반영하지 않으므로, 10년 안에 증여받은 재산이 있다면 <a href="${UP}gift-tax/">증여세 계산기</a>와 함께 따로 계산해 보세요.</p>
<div class="callout">
  <strong>손자녀가 직접 상속받으면 30%가 더 붙습니다</strong>
  <p>상속인이나 수유자가 피상속인의 자녀가 아닌 직계비속(손자녀 등)이면 그 사람이 받는 몫의 산출세액에 30%를 더합니다(제27조). 미성년자가 20억원을 넘게 상속받으면 40%입니다. 자녀가 먼저 사망해 손자녀가 대신 상속하는 대습상속은 할증하지 않습니다. 과세표준 3억원이면 산출세액 ${eokwon(progressiveTax(300_000_000, GIFT_TAX_BRACKETS))}이 할증으로 ${eokwon(Math.round(progressiveTax(300_000_000, GIFT_TAX_BRACKETS) * 1.3))}이 되고, 신고세액공제 3%를 빼면 ${num(Math.round(progressiveTax(300_000_000, GIFT_TAX_BRACKETS) * 1.3 * 0.97))}원입니다. 상속세 계산기는 이 할증을 반영하지 않습니다.</p>
</div>
<p>천재지변이나 화재로 상속재산이 없어진 경우에는 재해손실공제(제23조)를 받을 수 있습니다. 빚이 재산보다 많다면 상속을 포기하거나 한정승인을 검토해야 하는데, 상속이 개시된 것을 안 날부터 3개월 안에 가정법원에 신고해야 합니다(민법 제1019조).</p>

<h2 id="file">8. 신고기한 6개월과 가산세</h2>
<p>신고는 상속개시일(사망일)이 속하는 달의 말일부터 <strong>6개월</strong> 안에 피상속인의 주소지 관할 세무서에 합니다(제67조 제1항). 피상속인이나 상속인이 외국에 주소를 두면 9개월입니다. 기한이 토요일·일요일·공휴일이면 다음 날까지입니다(국세기본법 제5조).</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>상속개시일(사망일)</th><th>신고·납부기한</th><th>비고</th></tr></thead>
  <tbody>
    <tr><td class="val">2026년 12월 10일</td><td class="val">2027년 5월 31일(월)</td><td class="note">12월 말일부터 6개월</td></tr>
    <tr><td class="val">2026년 12월 31일</td><td class="val">2027년 5월 31일(월)</td><td class="note">같은 달이면 기한도 같음</td></tr>
    <tr><td class="val">2027년 1월 5일</td><td class="val">2027년 8월 2일(월)</td><td class="note">7월 31일이 토요일이라 다음 영업일</td></tr>
    <tr><td class="val">2026년 12월 10일 · 외국 주소</td><td class="val">2027년 8월 31일(화)</td><td class="note">피상속인·상속인이 외국에 주소를 두면 9개월</td></tr>
  </tbody>
</table>
</div>
<p>기한 안에 신고하면 산출세액의 3%를 신고세액공제로 빼 줍니다(제69조 제2항). 납부가 늦어져도 신고만 기한 안에 하면 3%는 유지되고, 늦게 낸 기간에는 납부지연가산세만 따로 붙습니다.</p>
<h3>분납과 연부연납</h3>
<p>납부할 세액이 1,000만원을 넘으면 납부기한이 지난 뒤 2개월 안에 분납할 수 있습니다(제70조 제2항). 1,000만원 초과 2,000만원 이하이면 1,000만원을 넘는 금액, 2,000만원을 넘으면 세액의 50% 이하까지 나눌 수 있고, 신고서에 적으면 별도 신청서가 필요 없습니다. 2,000만원을 넘으면 담보를 제공하고 <strong>연부연납</strong>을 신청할 수 있습니다(제71조). 2022년 1월 1일 이후 상속분은 일반 재산도 최대 10년까지 가능하고, 각 회분의 원금이 1,000만원을 넘어야 합니다. 예를 들어 ${eokwon(inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax)}을 10년 연부연납하면 11회로 나눠 매회 ${num(inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax / 11)}원씩 냅니다. 가산금은 납부일 현재 이자율(2025년 3월 21일부터 연 3.1%)로 붙고, 연부연납을 받으면 분납은 쓸 수 없습니다. 가업상속재산은 20년까지 가능합니다.</p>
<h3>가산세</h3>
<p>기한을 넘기면 손해가 큽니다. 무신고가산세는 납부할 세액의 20%(부정행위는 40%), 과소신고가산세는 10%, 납부지연가산세는 하루 0.022%(연 8.03%)입니다. 예를 들어 20억원·자녀 2명·배우자 실제 상속 0(산출세액 ${eokwon(inhFigures(2_000_000_000, { spouseInherited: 0 }).computedTax)})을 신고하지 않고 90일 지나면, 무신고가산세 ${eokwon(Math.round(240_000_000 * 0.2))}에 납부지연가산세 약 ${eokwon(Math.round(240_000_000 * 0.00022 * 90))}이 붙어 가산세만 약 ${eokwon(Math.round(240_000_000 * 0.2) + Math.round(240_000_000 * 0.00022 * 90))}입니다. 기한 내 신고한 ${eokwon(inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax)}보다 ${eokwon(240_000_000 + Math.round(240_000_000 * 0.2) + Math.round(240_000_000 * 0.00022 * 90) - inhFigures(2_000_000_000, { spouseInherited: 0 }).finalTax)} 더 냅니다.</p>
<p>늦었더라도 기한후신고를 하면 무신고가산세를 깎아 줍니다. 법정신고기한이 지난 뒤 1개월 안이면 50%, 1개월 초과 3개월 안이면 30%, 3개월 초과 6개월 안이면 20%입니다(국세기본법 제48조 제2항 제2호). 납부지연가산세는 감면 대상이 아닙니다. 2027년 1월 1일 이후 기한후신고분부터는 1주일 안에 신고하면 75%까지 깎는 국세기본법 개정안이 2026년 12월 2일 국회를 통과해 공포를 기다리고 있습니다.</p>

<h2 id="checklist">9. 상속 전에 확인할 순서</h2>
<ol class="checklist">
  <li>
    <strong>상속재산과 빚을 빠짐없이 적기</strong>
    <p>상속재산은 상속개시일 현재 시가로 평가합니다. 부동산·예금·주식·자동차는 물론 사망보험금, 퇴직금, 채무·장례비도 목록에 넣습니다.</p>
  </li>
  <li>
    <strong>배우자 몫과 분할기한 정하기</strong>
    <p>배우자공제는 최소 5억원, 최대 30억원입니다. 5억원을 넘겨 받으려면 신고기한 다음 날부터 9개월 안에 분할과 등기·명의개서를 마쳐야 합니다.</p>
  </li>
  <li>
    <strong>10년 안 사전증여 확인</strong>
    <p>상속인에게 10년, 비상속인에게 5년 안의 증여는 과세가액에 더해집니다. 홈택스에서 신고 내역을 확인하고 증여세액공제를 챙깁니다.</p>
  </li>
  <li>
    <strong>금융재산·동거주택 공제 챙기기</strong>
    <p>순금융재산은 20%(최대 2억원), 부모와 10년 함께 산 1세대 1주택은 주택가액의 100%(최대 6억원)를 공제받을 수 있습니다.</p>
  </li>
  <li>
    <strong>손자녀 상속인지 확인</strong>
    <p>자녀를 건너뛴 손자녀가 받으면 그 몫의 산출세액에 30%(미성년 20억원 초과 40%)가 붙습니다. 대습상속은 제외입니다.</p>
  </li>
  <li>
    <strong>신고기한 6개월 지키기</strong>
    <p>사망일이 속한 달의 말일부터 6개월입니다. 기한 내 신고하면 3%를 깎고, 세금이 크면 분납이나 연부연납을 검토합니다.</p>
  </li>
  <li>
    <strong>빚이 더 많으면 상속포기·한정승인 검토</strong>
    <p>상속이 개시된 것을 안 날부터 3개월 안에 가정법원에 신고해야 합니다(민법 제1019조).</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 상속세 계산하기</strong>
    <p>상속재산·배우자·자녀 수·순금융재산을 넣으면 일괄공제부터 신고세액공제까지 단계별로 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}inheritance-tax/">상속세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}inheritance-tax/">상속세 계산기</a>
  <a href="${UP}gift-tax/">증여세 계산기</a>
  <a href="${UP}acquisition-tax/">취득세 계산기</a>
  <a href="${UP}transfer-tax/">양도소득세 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

/* ───────────────────── 자동차세 가이드 — 계산 엔진 직결 ───────────────────── */

/** 자동차세 계산기와 같은 엔진(computeCarTax)을 호출한다. */
function carFig(cc, opts = {}) {
  return computeCarTax({ cc, carAge: 1, prepay: 'none', ...opts });
}

/** 10만원 이하 일괄부과(제128조 제4항) — 제2기분 세액의 5% 공제. 계산기에는 없는 규칙이라 별도 헬퍼. */
function carLumpSum(cc, opts = {}) {
  const r = carFig(cc, opts);
  if (r.baseTax > 100_000) return { ...r, eligible: false };
  const discount = truncate((r.baseTax / 2) * CAR_TAX.prepayRate);
  const reduced = r.baseTax - discount;
  const edu = opts.business ? 0 : truncate(reduced * CAR_TAX.localEducationRate);
  return { annualTax: r.baseTax, discount, reduced, edu, total: reduced + edu, eligible: true };
}

/** 세율표 — rates.js의 CAR_TAX 상수를 그대로 쓴다. */
function carRateTable() {
  const T = CAR_TAX;
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>배기량</th><th>cc당 세액(연세액)</th><th>지방교육세</th></tr></thead>
  <tbody>
    <tr><td rowspan="3">비영업용 승용</td><td class="val">1,000cc 이하</td><td class="val">${num(T.personalRates[0].perCc)}원</td><td rowspan="3" class="note">자동차세의 30%<br>차령 경감 대상</td></tr>
    <tr><td class="val">1,600cc 이하</td><td class="val">${num(T.personalRates[1].perCc)}원</td></tr>
    <tr><td class="val">1,600cc 초과</td><td class="val">${num(T.personalRates[2].perCc)}원</td></tr>
    <tr><td rowspan="5">영업용 승용</td><td class="val">1,000cc 이하</td><td class="val">${num(T.businessRates[0].perCc)}원</td><td rowspan="5" class="note">없음<br>차령 경감 없음</td></tr>
    <tr><td class="val">1,600cc 이하</td><td class="val">${num(T.businessRates[1].perCc)}원</td></tr>
    <tr><td class="val">2,000cc 이하</td><td class="val">${num(T.businessRates[2].perCc)}원</td></tr>
    <tr><td class="val">2,500cc 이하</td><td class="val">${num(T.businessRates[3].perCc)}원</td></tr>
    <tr><td class="val">2,500cc 초과</td><td class="val">${num(T.businessRates[4].perCc)}원</td></tr>
    <tr><td>전기·수소차</td><td class="val">배기량 없음</td><td class="val">${num(T.electricFlat.personal)}원 (비영업) / ${num(T.electricFlat.business)}원 (영업)</td><td class="note">비영업용만 30%</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">지방세법 제127조(자동차세 세율). 표준세율이며, 지자체는 조례로 자동차세와 지방교육세를 각각 50% 범위에서 가감할 수 있습니다(제127조 제3항, 제151조 제2항).</p>`;
}

/** 1,998cc 신차가 1월에 연납할 때의 전체 계산. */
function carStepsTable() {
  const r = carFig(1998, { prepay: 'jan' });
  const rows = [
    ['기본 연세액', r.annualTax, '1,998cc × 200원 (1,600cc 초과 단가를 전체에 곱함)', false],
    ['차령 경감', 0, '차령 1~2년은 경감 없음', false],
    ['자동차세 (연세액)', r.baseTax, '기본 연세액 − 차령 경감', true],
    ['지방교육세', r.localEducationTax, '자동차세 × 30%', false],
    ['정기분 합계 (6월·12월)', r.total, '자동차세 + 지방교육세', false],
    ['연납 공제 (1월)', -r.prepayDiscount, '자동차세 × 334/365 × 5%', true],
    ['연납 후 자동차세', r.prepayTax, '자동차세 − 연납 공제', false],
    ['연납 후 지방교육세', r.prepayTotal - r.prepayTax, '연납 후 자동차세 × 30%', false],
    ['1월 연납 시 납부액', r.prepayTotal, '연납 후 자동차세 + 연납 후 지방교육세', true],
    ['정기분보다 아끼는 돈', r.total - r.prepayTotal, `${num(r.total)} − ${num(r.prepayTotal)}`, false],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    (x) => `<tr${x[3] ? ' class="hl"' : ''}><td>${x[0]}</td><td class="val"><strong>${num(x[1])}</strong></td><td class="note">${x[2]}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 비영업용 승용차, 차령 1~2년, 2027년 1월 연납(334일·공제율 5%) 기준입니다. 10원 미만은 버리지 않고 원 단위로 계산했습니다.</p>`;
}

/** 배기량별 연세액 — 차령 1~2년(경감 전). */
function carCcTable() {
  const rows = [998, 1000, 1001, 1598, 1600, 1601, 1998, 2000, 2500, 3000].map((cc) => ({ cc, r: carFig(cc) }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>배기량</th><th>자동차세</th><th>지방교육세</th><th>연간 합계</th><th>6월·12월 각</th></tr></thead>
  <tbody>
${rows
  .map(
    (x) => `<tr><td class="val">${comma(x.cc)}cc</td><td class="val">${num(x.r.baseTax)}</td><td class="val">${num(x.r.localEducationTax)}</td><td class="val"><strong>${num(x.r.total)}</strong></td><td class="val">${num(x.r.total / 2)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 비영업용 승용차, 차령 1~2년(차령 경감 전) 기준. 10원 미만을 버리는 실제 고지서와는 몇 원 차이가 날 수 있습니다.</p>`;
}

/** 차령별 세액 — 1,998cc. */
function carAgeTable() {
  const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((age) => ({ age, r: carFig(1998, { carAge: age }) }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>차령</th><th>경감률</th><th>자동차세</th><th>지방교육세</th><th>연간 합계</th></tr></thead>
  <tbody>
${rows
  .map(
    (x) => `<tr${x.age === 12 ? ' class="hl"' : ''}><td class="val">${x.age}년${x.age === 12 ? ' 이상' : ''}</td><td class="val">${x.r.ageDiscountRate > 0 ? pct(x.r.ageDiscountRate, 0) : '없음'}</td><td class="val">${num(x.r.baseTax)}</td><td class="val">${num(x.r.localEducationTax)}</td><td class="val"><strong>${num(x.r.total)}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 1,998cc 비영업용 승용차 기준. 차령 12년을 넘으면 12년으로 보아 50%에서 멈춥니다(지방세법 제127조 제1항 제2호).</p>`;
}

/** 연납 시기별 공제 — 1,998cc 신차. */
function carPrepayTable(cc = 1998, carAge = 1) {
  const rows = ['none', 'jan', 'mar', 'jun', 'sep'].map((prepay) => carFig(cc, { carAge, prepay }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>신청 시기</th><th>공제 일수</th><th>실효 공제율</th><th>자동차세 공제액</th><th>연납 시 총 납부액</th><th>정기분 대비 절감</th></tr></thead>
  <tbody>
${rows
  .map((r) => {
    const isNone = r.period.key === 'none';
    return `<tr${r.period.key === 'jan' ? ' class="hl"' : ''}><td>${isNone ? '연납 안 함 (6월·12월)' : r.period.label}</td><td class="val">${isNone ? '—' : `${r.period.days}일`}</td><td class="val">${isNone ? '—' : pct(r.effectivePrepayRate, 2)}</td><td class="val">${isNone ? '—' : num(r.prepayDiscount)}</td><td class="val"><strong>${num(r.prepayTotal)}</strong></td><td class="val">${isNone ? '—' : num(r.total - r.prepayTotal)}</td></tr>`;
  })
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 1,998cc 비영업용 승용차(차령 1~2년) 기준. 총 납부액과 절감액은 지방교육세가 함께 줄어든 몫까지 포함합니다. 6월·9월 공제는 계산기 값(184/365·92/365)이며 법정 계산식(제2기분 세액 기준)과는 82원·41원 차이가 있습니다(7절 참고).</p>`;
}

/** 배기량별 1월 연납 절감액. */
function carPrepayCcTable() {
  const rows = [998, 1000, 1598, 1998, 2000, 3000].map((cc) => ({ cc, r: carFig(cc, { prepay: 'jan' }) }));
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>배기량</th><th>연세액 합계</th><th>1월 공제(자동차세)</th><th>1월 연납 시 납부액</th><th>절감액</th></tr></thead>
  <tbody>
${rows
  .map(
    (x) => `<tr><td class="val">${comma(x.cc)}cc</td><td class="val">${num(x.r.total)}</td><td class="val">${num(x.r.prepayDiscount)}</td><td class="val"><strong>${num(x.r.prepayTotal)}</strong></td><td class="val">${num(x.r.total - x.r.prepayTotal)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 비영업용 승용차, 차령 1~2년 기준. 절감액은 지방교육세 감소분을 포함합니다.</p>`;
}

const carTaxGuide = {
  slug: 'car-tax-annual-prepayment-2027',
  category: '세금·자동차',
  h1: '자동차세 연납 2027, 5% 할인 계산',
  title: '자동차세 연납 2027 — 5% 공제 실효 4.58%, 배기량·차령별 자동차세 계산',
  description:
    '자동차세는 배기량 × cc당 세액(비영업용 1,000cc 이하 80원·1,600cc 이하 140원·1,600cc 초과 200원)에 차령 경감(3년차부터 매년 5%p, 최대 50%)과 지방교육세 30%를 더해 계산합니다. 2027년 1월 연납은 1월 16일부터 2월 1일까지 신청하면 2~12월 334일분에 공제율 5%가 붙어 연세액의 약 4.58%를 아낍니다. 1,998cc 신차 기준 519,480원에서 23,768원을 줄인 495,712원이며, 배기량·차령별 세액과 시기별 절감액, 양도·폐차 시 환급, 전기차·10만원 이하 차량의 함정까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '2027년 1월 연납은 2~12월 334일분에만 5%가 붙어 실효 4.58%입니다. 배기량·차령별 세액과 시기별 절감액을 계산기와 같은 숫자로 정리했습니다.',
  // 지방세 안내 글이라 기본(세무) 디스클레이머 대신 위택스·고지서 확인 안내를 쓴다.
  disclaimer:
    '이 글의 세율·공제율은 2026년 12월 20일 현재 시행 중인 지방세법·지방세법 시행령 기준이며 2026-12-20에 확인했습니다. 계산 결과와 글의 숫자는 참고용으로, 법률 자문이 아닙니다. 실제 고지액은 관할 지방자치단체의 조례·감면과 차령 산정에 따라 달라지므로, 신청 전에는 위택스(wetax.go.kr)와 고지서로 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '자동차세 연납',
    '자동차세 연납 2027',
    '자동차세 계산',
    '자동차세 차령 경감',
    '자동차세 공제율',
    '자동차세 지방교육세',
    '전기차 자동차세',
    '자동차세 1월 연납',
  ],
  relatedGuides: ['apartment-acquisition-tax-2026', 'inheritance-tax-exemption-limit-2026'],
  related: ['car-tax', 'acquisition-tax', 'property-tax', 'rates'],
  faq: [
    {
      q: '자동차세 연납하면 정말 5% 할인되나요?',
      a: `공제율 5%는 맞지만 연세액 전체에 붙지는 않습니다. 1월에 신청하면 납부기한 다음 날인 2월 1일부터 12월 31일까지 334일에 대해서만 계산해 연세액 × 334/365 × 5% = 약 4.58%입니다. 1,998cc 신차(연세액 ${num(carFig(1998).total)}원)는 자동차세 ${num(carFig(1998, { prepay: 'jan' }).prepayDiscount)}원 공제에 지방교육세 감소분을 더해 ${num(carFig(1998).total - carFig(1998, { prepay: 'jan' }).prepayTotal)}원을 아낍니다. 3월은 3.77%, 6월은 2.52%, 9월은 1.26%로 남은 기간이 짧을수록 줄어듭니다.`,
    },
    {
      q: '2027년 1월 연납은 언제까지 신청·납부하나요?',
      a: '법정 신청·납부 기간은 1월 16일부터 1월 31일까지입니다(지방세법 시행령 제125조). 2027년 1월 31일이 일요일이라 지방세기본법 제24조에 따라 기한은 2월 1일(월)까지로 늘어납니다. 2026년에는 위택스 작업으로 2월 4일까지 연장된 사례가 있고, 2026년 12월 20일 현재 2027년 전국 공고는 아직 나오지 않았으니 1월 첫째 주에 위택스 공지를 확인하세요. 위택스·스마트 위택스(서울 차량은 이택스·STAX 또는 구청)에서 신고하고, 자동이체는 되지 않으므로 기한 안에 직접 납부까지 마쳐야 합니다.',
    },
    {
      q: '자동차세는 어떻게 계산하나요?',
      a: '비영업용 승용차는 ① 배기량 × cc당 세액(1,000cc 이하 80원, 1,600cc 이하 140원, 1,600cc 초과 200원)으로 연세액을 구하고, ② 차령이 3년 이상이면 3년차부터 매년 5%p씩(12년차 50%까지) 줄이고, ③ 여기에 자동차세의 30%인 지방교육세를 더합니다. 1,998cc 신차는 399,600원 + 지방교육세 119,880원 = 519,480원이고, 6월과 12월에 259,740원씩 냅니다.',
    },
    {
      q: '차가 오래되면 자동차세가 줄어드나요?',
      a: `네. 비영업용 승용차는 차령 3년차부터 매년 5%p씩 줄어 12년차에 50%가 되고, 그 뒤로는 더 줄지 않습니다. 1,998cc 기준 3년차는 ${num(carFig(1998, { carAge: 3 }).total)}원, 5년차는 ${num(carFig(1998, { carAge: 5 }).total)}원, 12년차는 ${num(carFig(1998, { carAge: 12 }).total)}원(지방교육세 포함)입니다. 다만 이 경감은 배기량으로 세액을 매기는 승용차에만 적용되어, 전기차·수소차는 차령과 상관없이 자동차세 10만원에 지방교육세 3만원입니다.`,
    },
    {
      q: '연납하고 나서 차를 팔거나 폐차하면 남은 세금을 돌려받나요?',
      a: '받을 수 있습니다. 연납한 해에 양도하거나 말소등록하면 남은 기간에 해당하는 세액을 일할계산해 환급합니다(지방세법 제129조·제130조, 지방세기본법 제60조). 예를 들어 1,998cc 신차를 1월에 연납(495,712원)하고 6월 30일까지 타다 7월 1일 넘기면, 1~6월 181일분 일할계산 세액 약 257,605원을 빼고 약 238,107원을 돌려받습니다(지자체 정산 방식에 따라 원 단위 차이는 있을 수 있습니다). 양도인이 동의하면 연납한 세액을 양수인이 낸 것으로 보고 승계할 수 있고(별지 제72호서식), 동의하지 않으면 양도인에게 환급됩니다.',
    },
    {
      q: '자동차세가 10만원 이하인 차는 6월에 한 번에 나오나요?',
      a: `그럴 수 있습니다. 자동차세 연세액(지방교육세 제외)이 10만원 이하이면 지자체가 6월 제1기분을 부과할 때 1년 치를 한꺼번에 부과할 수 있고, 이때 제2기분 세액의 5%를 공제합니다(지방세법 제128조 제4항). 비영업용 전기차는 자동차세 ${num(carFig(0, { electric: true }).baseTax)}원이어서 6월 일괄 고지 시 ${num(carLumpSum(0, { electric: true }).reduced)}원 + 지방교육세 ${num(carLumpSum(0, { electric: true }).edu)}원 = ${num(carLumpSum(0, { electric: true }).total)}원이 됩니다. 998cc 경차(${num(carFig(998).baseTax)}원)도 대상입니다. 10만원 이하 차량은 1월·3월 연납만 가능하다고 안내되므로 1월에 연납하는 편이 공제가 더 큽니다(전기차 1월 연납 ${num(carFig(0, { electric: true, prepay: 'jan' }).prepayTotal)}원).`,
    },
    {
      q: '자동차세를 6월·12월 말고 나눠 낼 수 있나요?',
      a: '네. 연세액의 4분의 1씩(비영업용 승용차는 각 기분세액의 2분의 1씩) 나눠 내는 분할납부를 3월 16~31일(제1기분 몫)과 9월 16~30일(제2기분 몫)에 신청할 수 있습니다(지방세법 제128조 제1항 단서). 다만 연납 공제를 받으면 그만큼 이득이 줄고, 신청 후 기한 안에 내지 않으면 정기분으로 고지됩니다. 정기분을 납기 후 내면 납부지연가산세 3%가 붙고, 고지서별 세액이 45만원 이상이면 1개월마다 0.66%가 더해집니다(최대 60개월, 지방세기본법 제55조).',
    },
  ],
  body: () => `
<p class="lead">자동차세는 6월과 12월에 <strong>절반씩 두 번</strong> 냅니다. 2026년 제2기분은 지금(12월 16~31일)이 납부 기간이고, 2027년 1월 16일부터는 1년 치를 한 번에 내고 공제를 받는 <strong>연납</strong> 신청이 열립니다. 많은 곳에서 &lsquo;1월에 내면 5% 할인&rsquo;이라고 적지만, 5%는 2월부터 12월까지 <strong>334일분에만</strong> 붙습니다. 연세액 ${num(carFig(1998).total)}원인 1,998cc 신차가 1월에 연납하면 실제로 아끼는 돈은 ${num(carFig(1998).total - carFig(1998, { prepay: 'jan' }).prepayTotal)}원(4.58%)입니다. 이 글은 2026년 12월 20일 현재 시행 중인 지방세법령을 기준으로, 배기량·차령별 세액부터 시기별 연납 공제, 양도·폐차 시 환급까지 <a href="${UP}car-tax/">자동차세 계산기</a>와 같은 코드로 계산해 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#steps">자동차세 계산 3단계 — 배기량 × 세율 → 차령 경감 → 지방교육세</a></li>
    <li><a href="#cc">배기량별 세액 — 1,600cc 경계에서 크게 뛴다</a></li>
    <li><a href="#age">차령 경감 — 3년차부터 5%p, 12년차 50%</a></li>
    <li><a href="#prepay">연납 공제 — 5%가 아니라 334/365일</a></li>
    <li><a href="#apply">2027년 1월 연납 일정과 신청 방법</a></li>
    <li><a href="#refund">연납 후 양도·폐차하면 환급</a></li>
    <li><a href="#traps">놓치기 쉬운 함정 — 전기차·10만원 이하·조례</a></li>
    <li><a href="#checklist">자동차세 절약 체크리스트</a></li>
  </ol>
</nav>

<h2 id="steps">1. 자동차세 계산 3단계 — 배기량 × 세율 → 차령 경감 → 지방교육세</h2>
<p>자동차세(소유분)는 지방세법 제127조의 표준세율로 계산합니다. 승용차는 배기량에 cc당 세액을 곱하는데, 소득세처럼 구간을 넘는 부분만 높은 단가를 쓰는 누진이 아니라 <strong>해당 구간 단가를 배기량 전체에</strong> 곱합니다. 여기에 차령 경감과 지방교육세가 차례로 붙습니다.</p>
${carRateTable()}
<p>1,998cc 신차가 1월에 연납할 때 계산의 마지막까지 따라가 보면 이렇습니다.</p>
${carStepsTable()}
<p>지방교육세는 비영업용 승용차에만 붙습니다(제150조 제7호, 제151조 제1항 제7호). 영업용(택시·렌터카 등)이나 승합·화물차에는 없습니다. 납기는 제1기분이 6월 16~30일, 제2기분이 12월 16~31일이고, 그 납기가 있는 달의 1일(6월 1일·12월 1일) 현재 소유자가 납세의무자입니다(제128조 제1항).</p>

<h2 id="cc">2. 배기량별 세액 — 1,600cc 경계에서 크게 뛴다</h2>
<p>차령 1~2년(경감 전) 기준으로 배기량별 연세액을 계산기로 뽑았습니다.</p>
${carCcTable()}
<p>1,000cc를 넘으면 연세액이 ${num(carFig(1000).total)}원에서 ${num(carFig(1001).total)}원으로, 1,600cc를 넘으면 ${num(carFig(1600).total)}원에서 ${num(carFig(1601).total)}원으로 뜁니다. 반대로 1,999cc와 2,000cc는 같은 200원 단가라 200원 차이밖에 나지 않습니다. 1,998cc ${num(carFig(1998).total)}원, 2,000cc ${num(carFig(2000).total)}원, 3,000cc ${num(carFig(3000).total)}원, 3,470cc(카니발) ${num(carFig(3470).total)}원입니다.</p>
<p>국산차는 998cc, 1,598cc, 1,998cc처럼 경계 바로 아래 배기량이 많아 1,600cc와 1,601cc의 차이가 크게 체감됩니다. 내 차 배기량은 자동차등록증에 적힌 숫자를 그대로 넣으면 됩니다.</p>

<h2 id="age">3. 차령 경감 — 3년차부터 매년 5%p, 12년차 50%</h2>
<p>비영업용 승용차는 차령이 3년 이상이면 각 기분세액을 A/2 − (A/2 × 5%)(n−2)로 계산합니다(A는 경감 전 연세액, n은 차령, 12년을 넘으면 12년으로 봄 — 제127조 제1항 제2호). 1,998cc 기준 차령별 금액은 이렇습니다.</p>
${carAgeTable()}
<p>차령은 출고 연도가 아니라 시행령 제122조 제2항의 차령기산일로 셉니다. 기산일이 1~6월이면 &lsquo;과세연도 − 기산연도 + 1&rsquo;이고, 7~12월이면 제1기분은 &lsquo;과세연도 − 기산연도&rsquo;, 제2기분은 &lsquo;과세연도 − 기산연도 + 1&rsquo;이라 한 해 안에서도 상·하반기 차령이 다를 수 있습니다. 6월 고지서와 12월 고지서의 경감률이 달랐다면 계산 오류가 아니라 이 규정 때문입니다.</p>

<h2 id="prepay">4. 연납 공제 — 5%가 아니라 334/365일</h2>
<p>연세액을 1년 치 한꺼번에 내면 남은 기간에 해당하는 세액에서 공제를 받습니다(제128조 제3항). 계산식의 이자율은 시행령 제125조 제6항의 5%이고, 1월·3월은 남은 날수로, 6월·9월은 제2기분 세액을 기준으로 계산합니다. 1,998cc 신차의 시기별 공제는 이렇습니다.</p>
${carPrepayTable()}
<p>&lsquo;1월에 내면 5% 할인&rsquo;은 절반만 맞는 말입니다. 공제율 5%가 1월분 31일을 뺀 2월 1일~12월 31일 334일에만 적용되어 연세액 대비 실효 공제율은 4.58%입니다. 지방교육세도 자동차세가 줄어든 만큼 함께 줄어, 1,998cc 신차는 정기분 ${num(carFig(1998).total)}원에서 ${num(carFig(1998, { prepay: 'jan' }).prepayTotal)}원으로 ${num(carFig(1998).total - carFig(1998, { prepay: 'jan' }).prepayTotal)}원을 아낍니다. 차령 5년(자동차세 ${num(carFig(1998, { carAge: 5 }).baseTax)}원)이면 1월 공제가 ${num(carFig(1998, { carAge: 5, prepay: 'jan' }).prepayDiscount)}원, 총 납부액 ${num(carFig(1998, { carAge: 5, prepay: 'jan' }).prepayTotal)}원으로 정기분보다 ${num(carFig(1998, { carAge: 5 }).total - carFig(1998, { carAge: 5, prepay: 'jan' }).prepayTotal)}원 적습니다.</p>
<p>공제율은 2022년 10%, 2023년 7%, 2024년부터 5%로 내려왔고 2026년 12월 현재까지 5%가 유지되고 있습니다(시행령 제125조 제6항, 2024년 12월 31일 개정). 배기량별로 1월에 연납할 때 아끼는 금액은 이렇습니다.</p>
${carPrepayCcTable()}

<h2 id="apply">5. 2027년 1월 연납 일정과 신청 방법</h2>
<p>법정 신청·납부 기간은 1월 16일~31일, 3월 16일~31일, 6월 16일~30일, 9월 16일~30일입니다(시행령 제125조). 2027년 1월 31일은 일요일이라 지방세기본법 제24조에 따라 기한이 <strong>2월 1일(월)</strong>까지로 넘어갑니다. 2026년에는 위택스 작업으로 2월 4일까지 연장된 사례가 있으니, 2027년에도 1월 첫째 주에 관할 지자체의 연장 공고를 확인하는 편이 안전합니다. 2026년 12월 20일 현재 2027년 1월 연납 공고는 아직 확인되지 않았습니다.</p>
<p>신청은 위택스(wetax.go.kr)나 스마트 위택스에서 [신청 → 연세액 납부 → 자동차세 → 연세액납부 신청] 순으로 하고, 서울에 등록된 차는 서울시 이택스(etax.seoul.go.kr)나 STAX 앱, 또는 구청에서 합니다. 서울 차량은 1월 연납 기간에 위택스 신청이 막혀 있습니다. 전화·방문 신청도 됩니다. 신청하고 바로 납부까지 마쳐야 하며, 신고만 하고 기한 안에 내지 않으면 연납이 취소되고 6월·12월 정기분으로 다시 고지됩니다.</p>
<p>자주 걸리는 부분이 세 가지입니다. ① 연납분은 정기분과 달리 <strong>자동이체가 되지 않습니다</strong>. ② 전년도에 연납한 차는 별도 신청 없이 공제가 반영된 납부서가 1월에 송달되지만, 새로 산 차나 명의가 바뀐 차는 직접 신청해야 합니다. ③ 우편 고지서는 마감 5일 전까지 신고한 뒤 관할 세무부서에 전화해야 받을 수 있습니다. 위택스 납부는 00:30~23:30에 열려 있고 계좌이체·카드·간편결제를 쓸 수 있습니다.</p>
<p><strong>분할납부</strong>를 신청하면 6월·12월 정기분을 각각 반으로 나눠 낼 수도 있습니다. 비영업용 승용차는 제1기분 세액의 2분의 1을 3월 16~31일에, 제2기분 세액의 2분의 1을 9월 16~30일에 내는 방식입니다(제128조 제1항 단서). 신청 기간도 각각 3월과 9월 중이므로 분할납부를 미리 선택했다면 1월 연납과 중복되지 않게 한쪽만 고르면 됩니다. 정기분을 납기 후 내면 납부지연가산세 3%가 붙고, 고지서별 세액이 45만원 이상이면 1개월마다 0.66%가 더해집니다(최대 60개월, 지방세기본법 제55조).</p>

<h2 id="refund">6. 연납 후 양도·폐차하면 환급</h2>
<p>과세기간 중 차를 팔거나 폐차하면 소유기간만큼만 세금을 내고 나머지는 돌려받습니다. 일할계산 금액은 &lsquo;연세액 × 과세대상기간 일수 ÷ 해당 연도 총일수&rsquo;이고, 차령 3년 이상 비영업용 승용차는 &lsquo;해당 기분 세액 × 일수 ÷ 그 기분 일수&rsquo;로 계산합니다(시행령 제126조). 양도인이나 말소등록인은 이전등록일·말소등록일 기준으로 일할계산해 그날 신고납부할 수 있고(제128조 제5항), 이미 연납한 세액은 남은 기간분이 환급됩니다(제130조, 지방세기본법 제60조).</p>
<p>예를 들어 1,998cc 신차를 1월에 연납(${num(carFig(1998, { prepay: 'jan' }).prepayTotal)}원)하고 6월 30일까지 보유한 뒤 7월 1일 양도했다면, 1~6월 181일분 일할계산 세액이 ${num(carFig(1998).total)}원 × 181/365 ≈ ${num((carFig(1998).total * 181) / 365)}원이라 납부한 세액에서 이를 뺀 약 ${num(carFig(1998, { prepay: 'jan' }).prepayTotal - (carFig(1998).total * 181) / 365)}원이 환급 대상입니다(지자체 정산 방식에 따라 원 단위 차이는 있을 수 있습니다). 환급금에는 환급가산금이 붙습니다.</p>
<p>양수인에게 연납을 넘기려면 양도인의 동의가 필요하고, 일할계산신청서(별지 제72호서식)에 양도 사실을 증명하는 서류를 붙여 신청합니다(제130조 제3항 단서, 시행규칙 제66조 제4항). 동의가 없으면 양도인에게 잔액이 환급됩니다. 상속의 경우 피상속인이 연납한 세액은 상속인이 납부한 것으로 봅니다. 일할계산 세액이 2,000원 미만이면 징수하지 않습니다(제130조 제4항).</p>

<h2 id="traps">7. 놓치기 쉬운 함정 — 전기차·10만원 이하·조례</h2>
<p>전기차·수소차는 배기량이 없어 &lsquo;그 밖의 승용자동차&rsquo;로 분류되어 비영업용 자동차세가 정액 ${num(carFig(0, { electric: true }).baseTax)}원이고, 여기에 지방교육세 30%가 붙어 기준 연 ${num(carFig(0, { electric: true }).total)}원입니다(제127조 제1항 제3호). 차령 경감은 배기량 기준 승용차에만 적용되므로(제127조 제1항 제2호) 전기차는 신차든 10년 된 차든 13만원 그대로입니다. 영업용 전기차는 ${num(carFig(0, { electric: true, business: true }).annualTax)}원에 지방교육세가 없습니다. 영업용 배기량 차도 세율이 18~24원이고 지방교육세·차령 경감이 없습니다(1,998cc ${num(carFig(1998, { business: true }).total)}원).</p>
<p>자동차세 연세액이 10만원 이하이면(지방교육세 제외) 지자체가 6월 제1기분을 부과할 때 1년 치를 한꺼번에 부과할 수 있습니다. 이 경우 제2기분 세액의 5%를 공제한 금액이 연세액이 됩니다(제128조 제4항). 비영업용 전기차(자동차세 ${num(carFig(0, { electric: true }).baseTax)}원)는 ${num(carLumpSum(0, { electric: true }).discount)}원이 빠져 자동차세 ${num(carLumpSum(0, { electric: true }).reduced)}원 + 지방교육세 ${num(carLumpSum(0, { electric: true }).edu)}원 = ${num(carLumpSum(0, { electric: true }).total)}원이 6월 고지액이 됩니다. 998cc 경차(${num(carFig(998).baseTax)}원)도 대상이고, 지자체가 6월에 일괄 부과하면 12월 고지서는 오지 않습니다. 10만원 이하 차량은 1월·3월에만 연납할 수 있다고 안내되므로(정부민원안내콜센터), 1월 연납이 더 유리합니다(전기차 1월 연납 ${num(carFig(0, { electric: true, prepay: 'jan' }).prepayTotal)}원).</p>
<div class="callout">
  <strong>계산기가 반영하지 않는 것</strong>
  <p>자동차세 계산기는 표준세율·차령 경감·연납 공제를 반영합니다. ① 전기차는 차령 경감이 없는데 계산기는 전기차에도 차령 경감을 적용하므로, 전기차는 차령을 1~2년으로 두고 10만원(지방교육세 포함 13만원)으로 보세요. ② 연세액 10만원 이하 차량의 6월 일괄부과·5% 공제, ③ 지자체 조례의 세율 가감과 장애인·국가유공자·승용차요일제 같은 감면, ④ 10원 미만 절사, ⑤ 차령기산일이 7~12월일 때 상·하반기 차령 차이는 들어가지 않습니다. ⑥ 6월·9월 연납 공제는 법이 제2기분 세액의 5%(6월)·92/184×5%(9월)로 정하는데, 계산기는 184/365·92/365로 계산해 1,998cc 신차 기준 6월 +82원, 9월 +41원 더 크게 나옵니다(1월·3월은 법정액과 같습니다). 승합·화물·특수자동차는 배기량이 아니라 승차정원·적재정량별 정액(제127조 제4~6호)이라 이 계산기로는 계산되지 않습니다. 2027년 1월 연납은 기한이 2월 1일까지 늘어나 공제 일수가 334일이 아닌 333일로 계산될 수 있어, 1,998cc 신차 기준 자동차세 공제가 약 55원(지방교육세 포함 약 71원) 줄 수 있습니다. 실제 금액은 고지서와 위택스로 확인하세요.</p>
</div>

<h2 id="checklist">8. 자동차세 절약 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>내 차 연세액과 차령 확인</strong>
    <p>자동차등록증의 배기량과 최초 등록일(차령기산일)을 확인합니다. 1,600cc 경계와 3년차 경감 시작점이 금액을 크게 바꿉니다.</p>
  </li>
  <li>
    <strong>12월 2기분 납기(12월 16~31일) 챙기기</strong>
    <p>이미 1월에 연납했다면 2기분 고지서는 오지 않습니다. 연납하지 않았다면 12월 31일까지 냅니다.</p>
  </li>
  <li>
    <strong>1월 16일~2월 1일 연납 신청</strong>
    <p>1년 치를 미리 내는 공제는 1월이 가장 큽니다. 새로 산 차·명의가 바뀐 차는 위택스에서 직접 신청해야 합니다.</p>
  </li>
  <li>
    <strong>신청만 하지 말고 납부까지</strong>
    <p>연납분은 자동이체가 되지 않습니다. 기한 안에 내지 않으면 연납이 취소되고 정기분으로 다시 고지됩니다.</p>
  </li>
  <li>
    <strong>전기차·10만원 이하 차량은 6월 일괄부과 확인</strong>
    <p>전기차와 998cc 경차는 6월에 1년 치가 나오면서 하반기 몫의 5%가 공제될 수 있습니다. 1월 연납과 비교해 보세요.</p>
  </li>
  <li>
    <strong>차를 팔거나 폐차할 땐 일할계산 신청</strong>
    <p>연납 후 양도·말소등록하면 남은 기간분을 환급받습니다. 양수인에게 넘기려면 양도인 동의(별지 제72호서식)가 필요합니다.</p>
  </li>
  <li>
    <strong>고지서와 계산기가 다르면 조례·감면·절사 확인</strong>
    <p>지자체 조례 가감(±50%), 감면, 10원 미만 절사, 차령기산일 때문에 몇 원에서 몇만 원까지 차이가 날 수 있습니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 자동차세 계산하기</strong>
    <p>배기량·차령·연납 시기를 넣으면 자동차세·지방교육세·연납 공제를 단계별로 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}car-tax/">자동차세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}car-tax/">자동차세 계산기</a>
  <a href="${UP}acquisition-tax/">취득세 계산기</a>
  <a href="${UP}property-tax/">재산세 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

/* ─────────────────────────────────────────────────────────────────────────
 * 성과급·상여금 가이드 (2026-12-21)
 *
 * 표 숫자는 모두 계산기와 같은 computeBonus를 직접 호출해 뽑는다.
 * 2027년 4대보험 증가분만 4대보험 가이드의 premiums2027 헬퍼로 다시 계산한다.
 * ───────────────────────────────────────────────────────────────────────── */

const BONUS_BASE_SALARIES = [
  40_000_000, 50_000_000, 60_000_000, 70_000_000, 80_000_000,
  90_000_000, 100_000_000, 120_000_000, 150_000_000,
];
const BONUS_AMOUNTS = [5_000_000, 10_000_000, 20_000_000, 30_000_000, 50_000_000];
const bonusInsurance = (r) => r.pensionDelta + r.healthDelta + r.employmentDelta;
const bonusAt = (baseSalary, bonusAmount) => computeBonus({ baseSalary, bonusAmount });

const BONUS_BRACKET_LABELS = [
  '1,400만원 이하',
  '1,400만원 초과 ~ 5,000만원',
  '5,000만원 초과 ~ 8,800만원',
  '8,800만원 초과 ~ 1억 5,000만원',
  '1억 5,000만원 초과 ~ 3억원',
  '3억원 초과 ~ 5억원',
  '5억원 초과 ~ 10억원',
  '10억원 초과',
];

/** 기본세율 8구간 — 지방소득세 10%를 더한 부담률까지 보여준다. */
function bonusBracketTable() {
  const rows = INCOME_TAX_BRACKETS.map((b, i) => {
    return `<tr><td>${BONUS_BRACKET_LABELS[i]}</td><td class="val">${pct(b.rate, 0)}</td><td class="val">${num(b.progressiveDeduction)}</td><td class="val">${pct(b.rate * (1 + LOCAL_INCOME_TAX_RATE), 1)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>과세표준</th><th>소득세율</th><th>누진공제</th><th>지방소득세 포함</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 소득세법 제55조(2026년 귀속). 세율은 구간을 넘은 부분에만 높게 붙고, 성과급은 이미 쌓인 소득 <strong>다음</strong> 구간에 얹힙니다.</p>`;
}

/** 연봉별 성과급 1,000만원 실수령액 — 계산기의 기본 가정(비과세 월 20만·부양가족 1명)과 같다. */
function bonusBaseTable() {
  const rows = BONUS_BASE_SALARIES.map((base) => {
    const r = bonusAt(base, 10_000_000);
    return `<tr${base === 60_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(base)}</td><td class="val">${num(bonusInsurance(r))}</td><td class="val">${num(r.taxDelta)}</td><td class="val">${num(r.bonusNet)}</td><td class="val">${pct(r.bonusEffectiveRate)}</td><td class="val">${pct(r.baseEffectiveRate)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연봉(성과급 제외)</th><th>4대보험 증가분</th><th>소득세+지방소득세</th><th>성과급 실수령액</th><th>성과급 공제율</th><th>성과급 없을 때 공제율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 세전 성과급 1,000만원, 월 비과세 20만원, 부양가족 본인 1명 기준입니다. &lsquo;성과급 없을 때 공제율&rsquo;은 4대보험·소득세·지방소득세를 합쳐 연봉에서 빠지는 비율입니다. <a href="${UP}bonus/">성과급 계산기</a>에 같은 값을 넣으면 같은 숫자가 나옵니다.</p>`;
}

/** 성과급 3,000만원 계산 순서 — 성과급 없을 때와 있을 때를 나란히 둔다. */
function bonusStepsTable() {
  const r = bonusAt(60_000_000, 30_000_000);
  const a = r.without;
  const b = r.withBonus;
  const lines = [
    ['총급여 (비과세 제외)', a.grossForTax, b.grossForTax],
    ['근로소득공제', -a.earnedDeduction, -b.earnedDeduction],
    ['기본공제', -a.personalDeduction, -b.personalDeduction],
    ['4대보험료 공제', -(a.annualPension + a.insuranceDeduction), -(b.annualPension + b.insuranceDeduction)],
    ['과세표준', a.taxBase, b.taxBase],
    ['산출세액', a.computedTax, b.computedTax],
    ['근로소득세액공제', -a.taxCredit, -b.taxCredit],
    ['결정세액 (소득세)', a.annualIncomeTax, b.annualIncomeTax],
    ['지방소득세', a.annualLocalTax, b.annualLocalTax],
    ['연 실수령액', a.annualNet, b.annualNet],
  ];
  const cell = (v) => (v < 0 ? `−${num(Math.abs(v))}` : num(v));
  const hl = new Set(['과세표준', '결정세액 (소득세)', '연 실수령액']);
  const rows = lines
    .map(([label, before, after]) => `<tr${hl.has(label) ? ' class="hl"' : ''}><td>${label}</td><td class="val">${cell(before)}</td><td class="val">${cell(after)}</td><td class="val">${cell(after - before)}</td></tr>`)
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 단계</th><th>성과급 없을 때</th><th>성과급 3,000만원 포함</th><th>차이(포함 − 없음)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연봉 6,000만원, 월 비과세 20만원, 부양가족 본인 1명 기준입니다. 연 실수령액 차이 ${num(r.bonusNet)}원이 세전 성과급 ${num(r.bonusAmount)}원에서 실제로 남는 몫입니다.</p>`;
}

/** 성과급 3,000만원에서 빠지는 금액의 구성. */
function bonusSplitTable() {
  const r = bonusAt(60_000_000, 30_000_000);
  const amount = r.bonusAmount;
  const rows = [
    ['국민연금', r.pensionDelta, '보수월액 480 → 730만원, 4.75%×12, 상한 적용'],
    ['건강보험 + 장기요양', r.healthDelta, '보수월액 증가분 × 4.07%'],
    ['고용보험', r.employmentDelta, '보수월액 증가분 × 0.9%'],
    ['소득세 + 지방소득세', r.taxDelta, `산출세액 +${num(r.withBonus.computedTax - r.without.computedTax)}, 세액공제 ${num(r.without.taxCredit)}→${num(r.withBonus.taxCredit)}`],
  ];
  const body = rows
    .map(([label, v, note]) => `<tr><td>${label}</td><td class="val">${num(v)}</td><td class="val">${pct(v / amount)}</td><td class="note">${note}</td></tr>`)
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공제 항목</th><th>성과급 때문에 늘어난 금액</th><th>성과급 대비</th><th>계산 근거</th></tr></thead>
  <tbody>
${body}
    <tr class="hl"><td><strong>공제 합계</strong></td><td class="val"><strong>${num(r.bonusDeduction)}</strong></td><td class="val"><strong>${pct(r.bonusEffectiveRate)}</strong></td><td class="note">성과급 실수령액 ${num(r.bonusNet)}원</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연봉 6,000만원·성과급 3,000만원, 월 비과세 20만원, 부양가족 본인 1명 기준입니다.</p>`;
}

/** 연봉 6,000만원 기준 성과급 금액별 구성. */
function bonusAmountTable() {
  const rows = BONUS_AMOUNTS.map((amount) => {
    const r = bonusAt(60_000_000, amount);
    return `<tr${amount === 30_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(amount)}</td><td class="val">${num(r.pensionDelta)}</td><td class="val">${num(r.healthDelta)}</td><td class="val">${num(r.taxDelta)}</td><td class="val">${num(r.bonusNet)}</td><td class="val">${pct(r.bonusEffectiveRate)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세전 성과급</th><th>국민연금</th><th>건강+장기요양</th><th>소득세+지방세</th><th>실수령액</th><th>공제율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연봉 6,000만원, 월 비과세 20만원, 부양가족 본인 1명 기준입니다(고용보험은 세전 성과급의 0.9%로 따로 표시하지 않았습니다). 3,000만원과 5,000만원의 국민연금이 ${num(bonusAt(60_000_000, 30_000_000).pensionDelta)}원으로 같은 것은 기준소득월액 상한에 이미 걸렸기 때문입니다.</p>`;
}

/** 지급 기준(연봉 대비 / 월 기본급 대비)에 따른 차이. */
function bonusRateModeTable() {
  const cases = [
    { basis: '연봉 대비 (삼성 OPI 방식)', rate: 10, opts: { baseSalary: 60_000_000, mode: 'rate', bonusRate: 10 } },
    { basis: '연봉 대비 (삼성 OPI 방식)', rate: 20, opts: { baseSalary: 60_000_000, mode: 'rate', bonusRate: 20 } },
    { basis: '연봉 대비 (삼성 OPI 방식)', rate: 30, opts: { baseSalary: 60_000_000, mode: 'rate', bonusRate: 30 } },
    { basis: '연봉 대비 (삼성 OPI 방식)', rate: 50, opts: { baseSalary: 60_000_000, mode: 'rate', bonusRate: 50 } },
    { basis: '월 기본급 대비 (TAI·PI·PS 방식)', rate: 50, opts: { baseSalary: 60_000_000, mode: 'monthlyBase', monthlyBase: 3_500_000, bonusRate: 50 } },
    { basis: '월 기본급 대비 (TAI·PI·PS 방식)', rate: 100, opts: { baseSalary: 60_000_000, mode: 'monthlyBase', monthlyBase: 3_500_000, bonusRate: 100 } },
  ];
  const rows = cases
    .map(({ basis, rate, opts }) => {
      const r = computeBonus(opts);
      return `<tr${opts.mode === 'monthlyBase' ? ' class="hl"' : ''}><td>${basis}</td><td class="val">${rate}%</td><td class="val">${num(r.bonusAmount)}</td><td class="val">${num(r.bonusNet)}</td><td class="val">${pct(r.bonusEffectiveRate)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>지급 기준</th><th>지급률</th><th>세전 성과급</th><th>실수령액</th><th>공제율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연봉 6,000만원, 월 기본급 350만원, 월 비과세 20만원, 부양가족 본인 1명 기준입니다.</p>`;
}

/** 근로소득세액공제 한도 — 경계에서 공제율이 튀는 이유. */
function bonusCreditLimitTable() {
  const rows = [
    ['3,300만원 이하', '740,000원 고정', '740,000원'],
    ['3,300만원 초과 ~ 7,000만원 이하', '740,000원 − (총급여 − 3,300만원) × 0.8%', '660,000원'],
    ['7,000만원 초과 ~ 1억 2,000만원 이하', '660,000원 − (총급여 − 7,000만원) × 50%', '500,000원'],
    ['1억 2,000만원 초과', '500,000원 − (총급여 − 1억 2,000만원) × 50%', '200,000원'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>근로소득세액공제 한도</th><th>아래 한도</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr${r[0].startsWith('7,000만원') || r[0].startsWith('1억 2,000만원 초과') ? ' class="hl"' : ''}><td>${r[0]}</td><td>${r[1]}</td><td class="val">${r[2]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">소득세법 제59조 제2항. 총급여는 비과세 소득을 뺀 금액입니다.</p>`;
}

/** 2027년 계산 — computeBonus 에 rateYear 2027 을 넣어 2026년과 나란히 비교한다. */
const bonusAt2027 = (baseSalary, bonusAmount) => computeBonus({ baseSalary, bonusAmount, rateYear: '2027' });

function bonusInsurance2027() {
  const r = bonusAt(60_000_000, 30_000_000);
  const r27 = bonusAt2027(60_000_000, 30_000_000);
  return {
    r,
    r27,
    ins2026: bonusInsurance(r),
    ins2027: bonusInsurance(r27),
    diff: bonusInsurance(r27) - bonusInsurance(r),
    netDiff: r.bonusNet - r27.bonusNet,
    taxDiff: r.taxDelta - r27.taxDelta,
  };
}

function bonusRate2027Table() {
  const rows = [
    ['국민연금', '4.75% (총 9.5%)', '5.0% (총 10%)', '확정 — 국민연금법 부칙'],
    ['건강보험', '3.595% (총 7.19%)', '3.595% (동결)', '확정 — 건강보험정책심의위원회'],
    ['장기요양', '건강보험료의 13.14%', '건강보험료의 13.90%', '의결 — 2026-12-22 국무회의'],
    ['고용보험', '0.9% (총 1.8%)', '1.0% (총 2.0%)', '확정 — 고용산재보험료징수법 시행령 제12조, 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보험</th><th>2026년 근로자 몫</th><th>2027년 근로자 몫</th><th>상태(2027-01-02)</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="val">${r[1]}</td><td class="val">${r[2]}</td><td class="note">${r[3]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">2027년 6월 30일까지는 기준소득월액 상·하한(41만~659만원)이 2026년 값 그대로 적용되고, 2027년 7월 이후 상한은 아직 고시되지 않았습니다. 고용보험은 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 1.8%→2.0% 인상이 확정되어 2027년 계산에도 근로자 1.0%를 적용했습니다. 보수월액 300만원 기준 2026년 291,521원 → 2027년 302,841원(월 +11,320원)입니다.</p>`;
}

/** 세전 성과급 1,000만·3,000만·5,000만원 — 2026년 요율과 2027년 요율 추정 비교. */
function bonusYearCompareTable() {
  const rows = BONUS_AMOUNTS.map((amount) => {
    const r26 = bonusAt(60_000_000, amount);
    const r27 = bonusAt2027(60_000_000, amount);
    return `<tr${amount === 30_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(amount)}</td><td class="val">${num(r26.bonusNet)}</td><td class="val">${pct(r26.bonusEffectiveRate)}</td><td class="val">${num(r27.bonusNet)}</td><td class="val">${pct(r27.bonusEffectiveRate)}</td><td class="val">${num(r26.bonusNet - r27.bonusNet)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세전 성과급</th><th>실수령액 (2026년 요율)</th><th>공제율</th><th>실수령액 (2027년 요율 추정)</th><th>공제율</th><th>2027년에 줄어드는 금액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 연봉 6,000만원(성과급 제외), 월 비과세 20만원, 부양가족 본인 1명 기준입니다. 2027년은 국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)를 적용했습니다(고용산재보험료징수법 시행령 제12조, 대통령령 제37053호, 2026.12.31 공포·2027.1.1 시행). <a href="${UP}bonus/">성과급 계산기</a>의 “적용 요율”에서 2027년을 고르면 같은 숫자가 나옵니다.</p>`;
}

/** 세금 아끼는 법 — 연금저축·IRP 세액공제(계산기 computePensionTax 직접 호출). */
const bonusSaveCredit = (annualIncome) =>
  computePensionTax({ annualIncome, incomeType: 'earned', pensionSaving: 6_000_000, irp: 3_000_000 }).totalCredit;

function bonusSaveTable() {
  const incomes = [50_000_000, 60_000_000, 90_000_000];
  const rows = incomes
    .map((income) => {
      const full = computePensionTax({ annualIncome: income, incomeType: 'earned', pensionSaving: 6_000_000, irp: 3_000_000 });
      const savingOnly = computePensionTax({ annualIncome: income, incomeType: 'earned', pensionSaving: 6_000_000, irp: 0 });
      const irpOnly = computePensionTax({ annualIncome: income, incomeType: 'earned', pensionSaving: 0, irp: 3_000_000 });
      const label = income === 90_000_000 ? '9,000만 (성과급 포함 예시)' : income === 60_000_000 ? '6,000만' : '5,000만';
      return `<tr${income === 60_000_000 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${pct(full.rate, 0)}</td><td class="val">${num(savingOnly.totalCredit)}</td><td class="val">${num(irpOnly.totalCredit)}</td><td class="val"><strong>${num(full.totalCredit)}</strong></td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>세액공제율</th><th>연금저축 600만원<br>(지방세 포함 돌려받는 세금)</th><th>IRP 300만원 추가<br>(한도 900만원)</th><th>900만원 채우면<br>세액공제 합계</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 근로소득만 있는 경우의 총급여 기준이며, 산출세액이 충분하다고 가정한 최대치입니다(산출세액 한도는 계산기가 따로 확인합니다). 2026년 귀속은 12월 31일까지 낸 금액이 대상이고, 2027년 귀속분도 그해 12월 31일이 마감입니다.</p>`;
}

const bonusGuide = {
  slug: 'bonus-take-home-pay-tax-2026',
  category: '급여·노동',
  h1: '성과급 실수령액 계산법 2027 — OPI·PS 세금과 절세',
  title: '성과급 실수령액 2027 — OPI·PS 세금 공제율·연말정산·연금저축·IRP 절세',
  description: `성과급과 상여금은 그해 근로소득에 합산되어 이미 쌓인 소득 위에 얹히므로 평소보다 높은 한계세율을 맞습니다. 연봉 6,000만원에 성과급 3,000만원이면 공제율 27.8%, 실수령 2,165만 2,860원이고 2027년 요율(국민연금 10%·장기요양 13.90%·고용보험 2.0%)로는 2,160만 6,720원으로 약 4만 6,000원 줄어듭니다. 1,000만·3,000만·5,000만원 실수령 표, OPI·PS 산정 기준, 총급여 7,000만원·1억 2,000만원 경계, 원천징수 구조와 귀속연도, 4대보험 반영 시점, 퇴직금 3/12, 연금저축·IRP 세액공제로 세금 아끼는 법까지 계산기와 같은 코드로 정리했습니다.`,
  summary:
    '성과급 3,000만원이면 실수령 2,165만원·공제율 27.8%. 2027년 요율 표와 OPI·PS 기준, 연금저축·IRP 900만원 세액공제까지 계산기와 같은 코드로 정리했습니다.',
  // 급여·세금 안내 글이라 기준일과 확인처를 밝히는 문구를 쓴다.
  disclaimer:
    '이 글의 세율·요율·한도는 2027년 1월 2일 기준입니다. 2027년 요율은 국민연금(10%)·건강보험(7.19% 동결)·장기요양(13.90%)·고용보험(2.0%, 대통령령 제37053호, 2026.12.31 공포·2027.1.1 시행)을 모두 반영했습니다. 2027년 7월 이후 국민연금 기준소득월액 상한은 아직 고시되지 않아 6월까지의 659만원을 그대로 적용했습니다. 계산 결과와 글의 숫자는 참고용으로, 세무·법률 자문이 아닙니다. 회사의 상여 지급 규정과 개인의 공제 항목에 따라 실제 세액은 달라지므로 원천징수영수증·급여명세서와 국세청 홈택스로 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '성과급 실수령액',
    '성과급 세금',
    '2027 성과급',
    'OPI 세금',
    'PS 세금',
    '인센티브 세금',
    '상여금 세금',
    '성과급 계산기',
    '성과급 원천징수',
    '성과급 공제율',
    '성과급 귀속연도',
    '상여금 실수령액',
    '연금저축 IRP 절세',
  ],
  relatedGuides: [
    'four-insurance-rates-2026-2027',
    'pension-account-tax-credit-2026',
    'year-end-tax-refund-checklist-2026',
    'severance-retirement-tax-irp-2026',
    'salary-take-home-pay-2026',
  ],
  related: ['bonus', 'salary', 'year-end', 'severance'],
  faq: [
    {
      q: '성과급 3,000만원을 받으면 실제로 얼마가 들어오나요?',
      a: `기본 연봉에 따라 다릅니다. 연봉 6,000만원(월 비과세 20만원, 부양가족 본인 1명)이면 세전 3,000만원 중 <b>${won(bonusAt(60_000_000, 30_000_000).bonusNet)}</b>이 남고 ${won(bonusAt(60_000_000, 30_000_000).bonusDeduction)}이 빠집니다(공제율 ${pct(bonusAt(60_000_000, 30_000_000).bonusEffectiveRate)}). 같은 사람이 성과급 없이 연봉에서 4대보험·소득세로 내는 비율은 ${pct(bonusAt(60_000_000, 30_000_000).baseEffectiveRate)}입니다.`,
    },
    {
      q: '성과급에서 유독 많이 떼이는 이유가 뭔가요?',
      a: `소득세는 누진세라 소득이 쌓일수록 높은 세율 구간에 들어갑니다. 연봉 6,000만원이면 과세표준이 3,787만원으로 15% 구간인데, 성과급 3,000만원이 더해지면 6,386만원으로 올라 24% 구간까지 차지합니다. 여기에 근로소득공제가 총급여 4,500만~1억원 구간에서 5%, 1억원 초과에서 2%만 늘고, 근로소득세액공제 한도는 총급여 7,000만원과 1억 2,000만원을 넘으면 줄어듭니다.`,
    },
    {
      q: '삼성전자 OPI·SK하이닉스 PS는 무엇을 기준으로 하나요?',
      a: '삼성전자 OPI는 연봉 대비(최대 50%)이고, SK하이닉스 PS는 월 기본급(보도에서는 연봉의 1/20으로 환산) 대비 지급률로 발표됩니다. 2025년 9월 노사 합의로 PS의 기존 1,000% 상한은 폐지되어 2025년 실적분은 2,964%(연봉의 148.2%에 해당)가 2026년 2월 지급됐습니다. 삼성전자 TAI는 월 기본급 대비 최대 100%, SK하이닉스 PI는 월 기본급 대비 최대 150%입니다. 실제 지급률은 해마다 회사가 발표하므로 계산기는 발표된 비율을 직접 입력받습니다. <a href="../../bonus/samsung/">삼성전자</a> · <a href="../../bonus/sk-hynix/">SK하이닉스</a> · <a href="../../bonus/hyundai/">현대자동차</a> · <a href="../../bonus/lg/">LG전자</a> 전용 페이지도 있습니다.',
    },
    {
      q: '성과급을 12월에 받으면 2026년, 1월에 받으면 2027년 소득인가요?',
      a: '지급일만으로 정해지지 않습니다. 급여·정기상여는 근로를 제공한 날, 잉여금처분 상여는 처분결의일이 기준이고(소득세법 시행령 제49조), 성과급은 국세청 소득세 집행기준 24-49-2에 따라 계량적 요소가 확정되는 날 또는 개인별 지급액이 확정되는 해의 소득입니다(서면-2024-원천-1880, 적부-국세청-2025-0181). 2026년에 금액이 확정됐다면 2027년 1월에 받아도 2026년 귀속입니다. 원천징수영수증의 귀속연도로 확인하세요.',
    },
    {
      q: '성과급에도 국민연금·건강보험료가 붙나요?',
      a: `붙습니다. 비과세가 아닌 상여금·성과급은 4대보험 보수총액에 포함됩니다. 다만 받은 달 명세서에서 바로 크게 늘지는 않습니다. 건강보험은 다음 해 3월 보수총액 신고로 정산해 4월분부터 반영하고, 국민연금은 다음 해 7월 기준소득월액을 다시 정할 때 반영됩니다. 국민연금은 기준소득월액 상한 ${won(NATIONAL_PENSION.ceiling)}이 있어 연봉 ${eokwon((NATIONAL_PENSION.ceiling + 200_000) * 12)}(월 비과세 20만원 기준)을 넘으면 성과급을 받아도 늘지 않습니다.`,
    },
    {
      q: '성과급도 퇴직금에 들어가나요?',
      a: `지급 조건이 정해져 있거나 관례로 계속 지급해 온 상여금은 임금으로 보아 퇴직 전 12개월 상여금 전액의 3/12을 평균임금에 넣습니다(고용노동부 예규 제96호). 지급 여부·금액을 그때그때 정하는 재량 성과급은 임금성이 인정되지 않으면 빠집니다. 퇴직 전 3개월 임금 1,500만원(91일)·재직 5년 기준으로 퇴직금이 ${won(computeSeverance({ wageLast3Months: 15_000_000, daysInPeriod: 91, daysWorked: 1825, annualBonus: 0 }).severancePay)}에서 연 상여금 3,000만원을 받으면 ${won(computeSeverance({ wageLast3Months: 15_000_000, daysInPeriod: 91, daysWorked: 1825, annualBonus: 30_000_000 }).severancePay)}으로 늘어납니다.`,
    },
    {
      q: '2027년에 받는 성과급은 세금이 더 늘어나나요?',
      a: `소득세율(6~45%)은 그대로입니다. 2027년 1월 급여부터 국민연금 9.5→10%(근로자 4.75→5%), 장기요양 13.14→13.90%, 고용보험 1.8→2.0%(근로자 0.9→1.0%)가 적용되고 건강보험 7.19%는 동결입니다. 연봉 6,000만원·성과급 3,000만원이면 4대보험 증가분이 ${won(bonusInsurance2027().ins2026)}에서 ${won(bonusInsurance2027().ins2027)}으로 ${won(bonusInsurance2027().diff)} 늘지만, 늘어난 보험료가 소득공제가 되어 소득세·지방소득세 증가분이 ${won(bonusInsurance2027().taxDiff)} 줄어 실수령 감소는 ${won(bonusInsurance2027().netDiff)}입니다(2026년 요율 ${won(bonusAt(60_000_000, 30_000_000).bonusNet)} → 2027년 요율 ${won(bonusInsurance2027().r27.bonusNet)}). 고용보험 2.0%는 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 확정됐습니다.`,
    },
    {
      q: '성과급 세금을 아끼려면 연금저축·IRP에 얼마를 넣어야 하나요?',
      a: `성과급으로 총급여가 커져도 세액공제는 산출세액을 직접 줄이므로 효과가 그대로입니다. 연금저축은 600만원, IRP·퇴직연금까지 합쳐 900만원이 공제 한도이고 12월 31일까지 낸 금액이 그해 대상입니다. 총급여 5,500만원 이하면 15%(지방소득세 포함 16.5%)로 900만원에 ${won(bonusSaveCredit(55_000_000))}, 초과하면 12%(13.2%)로 ${won(bonusSaveCredit(60_000_000))}을 돌려받습니다(산출세액 한도 안). 연금저축에 900만원을 넣어도 600만원까지만 공제되므로 300만원은 IRP로 넣어야 합니다. 중도해지하면 세액공제 받은 금액과 운용수익에 기타소득세 16.5%가 붙는 점을 감안하세요.`,
    },
  ],
  body: () => `
<p class="lead">연봉 6,000만원인 직장인이 성과급 3,000만원을 받으면 통장에 들어오는 돈은 <strong>${won(bonusAt(60_000_000, 30_000_000).bonusNet)}</strong>입니다. ${won(bonusAt(60_000_000, 30_000_000).bonusDeduction)}(${pct(bonusAt(60_000_000, 30_000_000).bonusEffectiveRate)})이 빠지는데, 같은 사람이 성과급 없이 연봉에서 4대보험·소득세로 내는 비율은 ${pct(bonusAt(60_000_000, 30_000_000).baseEffectiveRate)}입니다. 성과급은 따로 세금을 매기지 않고 그해 근로소득 <strong>위에 얹혀</strong> 높은 세율 구간부터 맞기 때문입니다. 2027년 1월 급여부터 국민연금 10%·장기요양 13.90%·고용보험 2.0%가 적용돼 같은 조건의 2027년 요율 실수령은 <strong>${won(bonusAt2027(60_000_000, 30_000_000).bonusNet)}</strong>으로 2026년 요율보다 ${won(bonusInsurance2027().netDiff)} 줄어듭니다. 2027년 1월 2일 기준 법령을 바탕으로, 실수령액 계산부터 OPI·PS 기준과 연금저축·IRP 절세까지 <a href="${UP}bonus/">성과급 계산기</a>와 같은 코드로 계산했습니다. 2026년 실적에 대한 삼성전자 OPI·SK하이닉스 PS는 2027년 1~2월 지급 예정이며, 2027년 1월 2일 현재 지급률은 확정되지 않았습니다. 이 글은 지난해 보도된 지급률을 참고값으로만 씁니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#why">성과급 세금, 왜 평소보다 많이 떼나</a></li>
    <li><a href="#steps">성과급 3,000만원, 실수령까지 계산 순서</a></li>
    <li><a href="#split">떼이는 금액의 구성 — 국민연금은 상한에서 멈춘다</a></li>
    <li><a href="#rate">연봉 대비 50%와 월 기본급 대비 100%는 다르다</a></li>
    <li><a href="#cliff">공제율이 튀는 경계 — 총급여 7,000만원·1억 2,000만원</a></li>
    <li><a href="#withholding">받는 달에 유독 많이 떼이는 이유 — 원천징수 구조</a></li>
    <li><a href="#attribution">12월 지급이면 2026년? — 귀속연도는 확정일</a></li>
    <li><a href="#insurance">4대보험은 나중에 반영된다 — 국민연금은 다음 해 7월</a></li>
    <li><a href="#severance">성과급은 퇴직금도 늘린다 — 상여금 3/12</a></li>
    <li><a href="#save">성과급 세금 아끼는 법 — 연금저축·IRP·연말정산</a></li>
    <li><a href="#checklist">성과급 받는 해 연말정산 체크리스트</a></li>
  </ol>
</nav>

<h2 id="why">1. 성과급 세금, 왜 평소보다 많이 떼나</h2>
<p>성과급·상여금·인센티브·경영성과급은 이름이 달라도 회사가 근로의 대가로 주는 돈이면 모두 <strong>근로소득</strong>입니다(소득세법 제20조 제1항). 성과급만 따로 매기는 세율은 없고, 그해 월급과 합친 총급여로 연말정산에서 한 번에 과세합니다. 소득세는 구간을 넘은 부분에만 높은 세율이 붙는 초과누진세라 성과급은 이미 쌓인 소득 <strong>다음</strong> 구간을 맞습니다.</p>
${bonusBracketTable()}
<p>연봉 6,000만원에 성과급 3,000만원을 더하면 과세표준이 ${num(bonusAt(60_000_000, 30_000_000).without.taxBase)}원에서 ${num(bonusAt(60_000_000, 30_000_000).withBonus.taxBase)}원으로 ${num(bonusAt(60_000_000, 30_000_000).withBonus.taxBase - bonusAt(60_000_000, 30_000_000).without.taxBase)}원 늘어납니다. 근로소득공제가 4,500만~1억원 구간에서는 5%, 1억원을 넘으면 2%만 늘기 때문입니다. 성과급 실수령액은 받았을 때와 받지 않았을 때의 연 실수령액 차이로, ${num(bonusAt(60_000_000, 30_000_000).without.annualNet)}원이 ${num(bonusAt(60_000_000, 30_000_000).withBonus.annualNet)}원이 되어 ${num(bonusAt(60_000_000, 30_000_000).bonusNet)}원이 남습니다.</p>
${bonusBaseTable()}
<p>성과급 1,000만원의 공제율은 연봉 ${manwon(40_000_000)}에서 ${pct(bonusAt(40_000_000, 10_000_000).bonusEffectiveRate)}, ${manwon(60_000_000)}에서 ${pct(bonusAt(60_000_000, 10_000_000).bonusEffectiveRate)}, ${manwon(120_000_000)}에서 ${pct(bonusAt(120_000_000, 10_000_000).bonusEffectiveRate)}까지 올라갑니다. 표에서 ${manwon(70_000_000)}과 ${manwon(120_000_000)} 줄이 이웃 줄보다 높은 것은 세율 구간뿐 아니라 근로소득세액공제 한도가 줄어드는 <a href="#cliff">경계</a>에 걸렸기 때문입니다.</p>

<h2 id="steps">2. 성과급 3,000만원, 실수령까지 계산 순서</h2>
<p>연봉 6,000만원인 사람이 성과급 3,000만원을 받을 때의 계산을 처음부터 끝까지 따라가 보겠습니다.</p>
${bonusStepsTable()}
<p>세금만 보면 산출세액이 ${num(bonusAt(60_000_000, 30_000_000).without.computedTax)}원에서 ${num(bonusAt(60_000_000, 30_000_000).withBonus.computedTax)}원으로 ${num(bonusAt(60_000_000, 30_000_000).withBonus.computedTax - bonusAt(60_000_000, 30_000_000).without.computedTax)}원 늘고, 근로소득세액공제는 ${num(bonusAt(60_000_000, 30_000_000).without.taxCredit)}원에서 ${num(bonusAt(60_000_000, 30_000_000).withBonus.taxCredit)}원으로 줄어듭니다. 소득세 증가분 ${num(bonusAt(60_000_000, 30_000_000).withBonus.annualIncomeTax - bonusAt(60_000_000, 30_000_000).without.annualIncomeTax)}원에 지방소득세 10%를 더하면 세금은 ${num(bonusAt(60_000_000, 30_000_000).taxDelta)}원 늘고, 4대보험 증가분 ${num(bonusInsurance(bonusAt(60_000_000, 30_000_000)))}원을 더한 ${num(bonusAt(60_000_000, 30_000_000).bonusDeduction)}원이 성과급에서 빠집니다.</p>
<div class="callout">
  <strong>계산기의 가정</strong>
  <p>숫자는 <a href="${UP}bonus/">성과급 계산기</a>와 같은 코드로 계산했고, 월 비과세액 20만원(식대)과 부양가족 본인 1명, 표준세액공제 13만원만 반영합니다. 자녀세액공제, 연금계좌·의료비·기부금·월세·신용카드 같은 특별세액공제는 개인마다 달라 넣지 않았습니다. 이 공제들을 받으면 결정세액이 줄어 실제 공제율은 표보다 낮아집니다.</p>
</div>

<h2 id="split">3. 떼이는 금액의 구성 — 국민연금은 상한에서 멈춘다</h2>
${bonusSplitTable()}
<p>눈여겨볼 것은 <strong>국민연금</strong>입니다. 성과급이 없을 때 보수월액 480만원이던 것이 730만원으로 늘지만, 기준소득월액 상한이 ${won(NATIONAL_PENSION.ceiling)}이라 보험료는 313,025원에서 멈춥니다. 상한이 없었다면 ${num((7_300_000 - 4_800_000) * NATIONAL_PENSION.employeeRate * 12)}원 늘었을 국민연금 증가분이 ${num(bonusAt(60_000_000, 30_000_000).pensionDelta)}원으로 줄어든 것입니다. 월 비과세 20만원을 뺀 보수월액이 ${manwon(NATIONAL_PENSION.ceiling)}을 넘는, 즉 연봉 ${eokwon((NATIONAL_PENSION.ceiling + 200_000) * 12)}을 넘는 사람은 성과급을 받아도 국민연금이 1원도 더 늘지 않습니다.</p>
<p>건강보험은 상한이 아주 높아(보수월액보험료 상한 월 9,183,480원·근로자 몫 4,591,740원, 보수월액 1억 2,772만원, 2026년) 보통 성과급을 받은 만큼 그대로 붙고, 장기요양보험료는 건강보험료의 13.14%를 곱해 함께 냅니다. 2027년 상한은 9,431,580원(근로자 4,715,790원), 장기요양은 13.90%, 고용보험은 1.0%입니다.</p>
<p>연봉 6,000만원 기준으로 성과급 500만원이면 공제율이 ${pct(bonusAt(60_000_000, 5_000_000).bonusEffectiveRate)}, 3,000만원이면 ${pct(bonusAt(60_000_000, 30_000_000).bonusEffectiveRate)}, 5,000만원이어도 ${pct(bonusAt(60_000_000, 50_000_000).bonusEffectiveRate)}입니다. 국민연금이 상한에서 멈추고 소득세율도 비슷한 구간 안에서 움직이기 때문입니다. 반대로 2,000만원에서 3,000만원으로 넘어갈 때는 과세표준이 24% 구간으로 올라가며 공제율이 ${pct(bonusAt(60_000_000, 20_000_000).bonusEffectiveRate)}에서 ${pct(bonusAt(60_000_000, 30_000_000).bonusEffectiveRate)}로 오릅니다.</p>

<h2 id="rate">4. 연봉 대비 50%와 월 기본급 대비 100%는 전혀 다르다</h2>
<p>삼성전자 OPI(초과이익성과급)는 <strong>연봉 대비 최대 50%</strong>(영업이익의 10%를 재원으로 연 1회), 삼성전자 TAI(목표달성장려금)는 <strong>월 기본급 대비 최대 100%</strong>(상·하반기)입니다. SK하이닉스 PS(초과이익분배금)는 <strong>월 기본급(보도상 연봉의 1/20) 대비</strong> 지급률로 발표되며 2025년 9월 합의로 상한이 폐지됐고(2025년 실적분 2,964%), PI(생산성격려금)는 월 기본급 대비 최대 150%입니다. 현대자동차는 임금·단체협약에서 기본급 대비 정률 + 정액으로 정하고(2026년 합의 400% + 1,270만원), LG전자는 사업본부별로 기본급 대비 지급률을 발표합니다(2025년 실적분 47~539%). 지급률은 해마다 회사가 발표하므로, 계산기는 지급률을 가정하지 않고 직접 입력받습니다.</p>
<p>연봉 6,000만원·월 기본급 350만원인 사람이 &lsquo;50%&rsquo;를 받으면 기준이 연봉이면 ${manwon(computeBonus({ baseSalary: 60_000_000, mode: 'rate', bonusRate: 50 }).bonusAmount)}, 월 기본급이면 ${manwon(computeBonus({ baseSalary: 60_000_000, mode: 'monthlyBase', monthlyBase: 3_500_000, bonusRate: 50 }).bonusAmount)}으로 같은 50%인데 17배 차이입니다. 기준이 미리 맞춰진 <a href="${UP}bonus/samsung/">삼성전자</a> · <a href="${UP}bonus/sk-hynix/">SK하이닉스</a> · <a href="${UP}bonus/hyundai/">현대자동차</a> · <a href="${UP}bonus/lg/">LG전자</a> 성과급 계산기에서 바로 확인할 수 있습니다.</p>

<h2 id="cliff">5. 공제율이 튀는 경계 — 총급여 7,000만원·1억 2,000만원</h2>
<p>성과급이 총급여를 조금만 올려도 세금이 갑자기 늘어나는 구간이 두 곳 있습니다. 근로소득세액공제(소득세법 제59조) 한도가 총급여에 따라 깎이는 지점입니다. 한도가 줄면 소득이 늘어난 만큼이 아니라 <strong>줄어든 한도까지</strong> 세금이 더 붙습니다.</p>
${bonusCreditLimitTable()}
<p>총급여 7,000만원을 넘으면 한도가 66만원에서 50만원까지 줄고 그 폭은 32만원에 불과합니다. 1억 2,000만원을 넘으면 50만원에서 20만원까지 줄고 폭은 60만원입니다. 비과세 식대 월 20만원·부양가족 본인 1명 기준으로 계산기로 재 보면, 총급여 7,000만원 → 7,032만원 구간의 한계부담률은 <strong>69.1%</strong>, 1억 2,000만원 → 1억 2,060만원 구간은 <strong>90.8%</strong>입니다.</p>
<p>성과급 1,000만원을 받는 사람을 비교해 보면 이렇습니다. 연봉 ${manwon(62_400_000)}이면 총급여가 7,000만원이라 성과급 실수령액이 ${won(bonusAt(62_400_000, 10_000_000).bonusNet)}이지만, 연봉이 30만원 더 높은 ${manwon(62_700_000)}이면 ${won(bonusAt(62_700_000, 10_000_000).bonusNet)}으로 오히려 ${won(bonusAt(62_400_000, 10_000_000).bonusNet - bonusAt(62_700_000, 10_000_000).bonusNet)} 줄어듭니다. 연간 총 실수령액은 ${won(bonusAt(62_700_000, 10_000_000).withBonus.annualNet - bonusAt(62_400_000, 10_000_000).withBonus.annualNet)}만 늘어, 오른 연봉 30만원이 사실상 세금으로 다 나가는 셈입니다. 1억 2,000만원 경계에서는 연봉 ${manwon(112_400_000)}과 ${manwon(113_000_000)}의 성과급 실수령액 차이가 ${won(bonusAt(112_400_000, 10_000_000).bonusNet - bonusAt(113_000_000, 10_000_000).bonusNet)}에 이르고, 연간 총 실수령액은 ${won(bonusAt(113_000_000, 10_000_000).withBonus.annualNet - bonusAt(112_400_000, 10_000_000).withBonus.annualNet)}만 늘어납니다.</p>
<p>금액과 지급 시기는 회사가 정하므로 개인이 조정하기 어렵습니다. 내 총급여가 이 경계에 걸쳐 있다면, 소득공제로 과세표준을 깎기보다 연금저축·IRP·기부금 같은 <strong>세액공제</strong>로 결정세액을 직접 줄이는 쪽이 경계와 상관없이 확실합니다.</p>

<h2 id="withholding">6. 받는 달에 유독 많이 떼이는 이유 — 원천징수 구조</h2>
<p>성과급을 받은 달 급여명세서에 소득세가 크게 찍히는 것은 회사가 근로소득 간이세액표로 미리 걷는 금액이기 때문입니다. 상여를 줄 때의 소득세는 소득세법 제136조 제1항이 정한 방식으로 계산합니다. ① <strong>지급대상기간이 있는 상여</strong>는 상여 금액을 지급대상기간의 월수로 나눈 금액을 그 기간의 월평균 급여에 더해 간이세액표 세액을 찾고, 그 세액에 월수를 곱한 뒤 그 기간에 이미 낸 세금을 뺍니다(제1호). 2026년 1년 실적에 대한 성과급을 12월에 받으면 12개월로 나눠 계산해 세금이 12개월에 걸쳐 완만하게 붙습니다. ② <strong>지급대상기간이 없는 상여</strong>는 그 해 1월 1일부터 지급일이 속하는 달까지를 지급대상기간으로 보고, 같은 해에 두 번째 상여를 받으면 직전 지급월의 다음 달부터 이번 지급월까지로 잡습니다(제2호). 1개월 미만의 끝수는 1개월로, 1년을 넘으면 1년으로 봅니다(제3호). 그래서 지급대상기간이 없는 성과급을 1월에 받으면 지급대상기간이 1개월뿐이라 그 달 소득세가 유독 크게 보입니다.</p>
<p>지급대상기간의 마지막 달이 아닌 달에 지급되는 상여는 지급대상기간이 없는 상여로 봅니다(소득세법 시행령 제195조 제1항 제1호). 연간 성과급을 1월에 받는데 지급대상기간이 &lsquo;1~12월&rsquo;이면 1월은 마지막 달이 아니므로 없는 상여로 계산됩니다. 금액과 지급대상기간이 사전에 정해져 있으면 매월 급여에 나눠 합산해 원천징수할 수도 있습니다(소득세법 시행규칙 제91조 제3항). 어느 경우든 원천징수는 1년 세금을 미리 내는 것이고, 다음 해 2월분 급여를 줄 때 1년 총급여로 다시 계산해 정산합니다(소득세법 제137조). 받는 달에 적게 뗐다면 이듬해 2월 연말정산에서 추가 납부가 나올 수 있습니다.</p>

<h2 id="attribution">7. 12월 지급이면 2026년? — 귀속연도는 지급일이 아니라 확정일</h2>
<p>근로소득의 수입시기는 소득세법 시행령 제49조가 정합니다. 월급과 정기상여 같은 급여는 근로를 제공한 날, 잉여금처분에 의한 상여는 처분결의일, 법인세 신고·결정에 따른 인정상여는 해당 사업연도 중 근로를 제공한 날입니다. 성과급은 국세청 소득세 집행기준 24-49-2가 따로 기준을 둡니다. 매출액·영업이익률 같은 계량적 요소에 따라 지급하기로 한 성과급은 그 요소가 확정되는 날이 속하는 해, 영업실적과 인사고과를 함께 평가해 차등 지급하는 성과급은 <strong>개인별 지급액이 확정되는 해</strong>의 소득입니다(국세청 해석 서면-2024-원천-1880, 적부-국세청-2025-0181). 그래서 2026년 실적에 대한 성과급이 2027년 1월에 지급되더라도 2026년에 개인별 금액이 확정됐다면 2026년 귀속으로 2027년 2월 연말정산에서 정산되고, 2027년에 평가를 마쳐 금액이 정해지면 2027년 귀속이 됩니다.</p>
<p>지급을 미뤄도 소득이 사라지지 않게 하는 규정도 있습니다(소득세법 제135조). 1~11월분 급여를 그해 12월 31일까지 주지 않으면 12월 31일에, 12월분 급여를 다음 해 2월 말일까지 주지 않으면 2월 말일에 지급한 것으로 봅니다. 잉여금처분 상여는 처분 결정일부터 3개월이 되는 날까지 주지 않으면 그 날에 지급한 것으로 보되, 11월 1일~12월 31일에 결정됐으면 다음 해 2월 말일을 기준으로 합니다.</p>
<p>2026년 귀속 연말정산은 2027년 2월에 합니다. 2026년 12월 2일 통과한 세법 개정(2027년 1월 1일 시행)은 부칙에서 시행 전 과세기간에는 종전 규정을 적용하도록 했으므로, 2026년 귀속에는 부양가족 소득 요건(소득금액 100만원·총급여 500만원 이하) 같은 종전 규정이 그대로 쓰입니다. 회사가 성과급을 어느 해로 처리했는지는 다음 해 3월 이후 홈택스 원천징수영수증의 귀속연도로 확인하세요.</p>

<h2 id="insurance">8. 4대보험은 나중에 반영된다 — 국민연금은 다음 해 7월</h2>
<p>비과세가 아닌 상여금·성과급은 4대보험의 보수총액에 포함되지만, 받은 달 명세서에서 보험료가 함께 크게 늘지는 않습니다. <strong>건강보험</strong>은 다음 해 3월 보수총액 신고로 보수월액을 다시 산정해 4월분부터 반영합니다(2025년부터 국세청 간이지급명세서 연계, 국민건강보험법 시행령 제34조·제39조). 2026년 성과급은 2027년 4월 보험료부터 붙습니다. <strong>국민연금</strong>은 매년 7월 1일에 전년도 소득총액으로 기준소득월액을 다시 정해 다음 해 6월까지 적용합니다(국민연금법 시행령 제7조). 2026년 성과급은 2027년 7월 기준소득월액에 들어가 2028년 6월까지 반영됩니다. <strong>고용보험</strong>은 보수총액 정산으로 반영해 왔고, 2026년분 정산 절차는 2027년 하위법령 개정에 따라 달라질 수 있습니다.</p>
<div class="callout">
  <strong>계산기와 실제 명세서가 다른 지점</strong>
  <p>성과급 계산기는 성과급을 연봉에 더한 뒤 12개월에 고르게 나눠 4대보험과 소득세를 계산합니다. 실제로는 성과급을 받은 달에 소득세가 몰려 빠지고 4대보험은 위 시점에 정산·재산정되어 붙습니다. 1년 총액 기준 부담은 비슷하지만 어느 달에 얼마가 빠지는지는 반영 시점에 따라 달라집니다.</p>
</div>
<p>2027년에 성과급을 받는다면 요율도 달라집니다. 국민연금은 9.5%에서 10%로 오르고(2025년 4월 국민연금법 개정 부칙), 건강보험은 7.19%로 동결되며, 장기요양은 건강보험료의 13.14%에서 13.90%로 오릅니다(2026-10-30 장기요양위원회 의결, 2026-12-22 국무회의 의결). 고용보험은 대통령령 제37053호로 1.8%에서 2.0%(근로자 1.0%)로 오릅니다.</p>
${bonusRate2027Table()}
${bonusYearCompareTable()}
<p>연봉 6,000만원·성과급 3,000만원 기준으로 4대보험 증가분은 2026년 요율로 ${num(bonusInsurance2027().ins2026)}원, 2027년 요율이면 ${num(bonusInsurance2027().ins2027)}원으로 ${num(bonusInsurance2027().diff)}원 늘어납니다. 늘어난 보험료가 소득공제가 되어 세금 증가분이 ${num(bonusInsurance2027().taxDiff)}원 줄어, 성과급 실수령은 ${num(bonusAt(60_000_000, 30_000_000).bonusNet)}원에서 ${num(bonusInsurance2027().r27.bonusNet)}원으로 ${num(bonusInsurance2027().netDiff)}원 줄어듭니다. 고용보험 2.0% 인상분(30,000원)까지 포함한 숫자입니다.</p>

<h2 id="severance">9. 성과급은 퇴직금도 늘린다 — 상여금 3/12</h2>
<p>퇴직금은 퇴직 전 3개월 평균임금으로 계산합니다(근로기준법 제2조 제1항 제6호, 근로자퇴직급여 보장법 제8조). 1년을 단위로 계산되는 상여금은 퇴직 전 12개월 동안 받은 전액을 12개월로 나눈 뒤 3개월분(3/12)만 평균임금에 더합니다(고용노동부 예규 제96호). 단체협약·취업규칙·근로계약에 지급 조건이 정해져 있거나 관례로 계속 지급해 온 상여금은 지급 횟수와 상관없이 들어가고, 지급 여부와 금액을 그때그때 정하는 재량 성과급은 임금성이 인정되지 않으면 빠집니다. 퇴직 전 3개월 임금이 1,500만원(91일)이고 재직기간이 5년(1,825일)인 사람이 연간 상여금 3,000만원을 받았다면, 상여금이 없을 때 퇴직금은 ${won(computeSeverance({ wageLast3Months: 15_000_000, daysInPeriod: 91, daysWorked: 1825, annualBonus: 0 }).severancePay)}이고, 연 상여금 3,000만원의 3/12인 750만원이 평균임금에 더해지면 ${won(computeSeverance({ wageLast3Months: 15_000_000, daysInPeriod: 91, daysWorked: 1825, annualBonus: 30_000_000 }).severancePay)}으로 ${won(computeSeverance({ wageLast3Months: 15_000_000, daysInPeriod: 91, daysWorked: 1825, annualBonus: 30_000_000 }).severancePay - computeSeverance({ wageLast3Months: 15_000_000, daysInPeriod: 91, daysWorked: 1825, annualBonus: 0 }).severancePay)} 늘어납니다. <a href="${UP}severance/">퇴직금 계산기</a>에 연간 상여금을 넣어 확인해 보세요.</p>

<h2 id="save">10. 성과급 세금 아끼는 법 — 연금저축·IRP·연말정산</h2>
<p>성과급 금액과 지급 시기는 회사가 정하므로 개인이 줄이기 어렵습니다. 대신 연말정산에서 <strong>결정세액을 직접 줄이는 세액공제</strong>로 돌려받는 금액을 늘릴 수 있습니다. 월세 세액공제(총급여 8,000만원 이하)처럼 소득 기준이 있는 항목은 성과급으로 자격이 사라질 수 있지만, 연금저축·IRP 세액공제는 소득 상한이 없어 성과급이 큰 해에도 그대로 쓸 수 있습니다.</p>
${bonusSaveTable()}
<p>예를 들어 연봉 6,000만원에 성과급 3,000만원을 받아 총급여가 5,500만원을 넘으면 세액공제율은 12%(지방소득세 포함 13.2%)입니다. 연금저축 600만원과 IRP 300만원으로 900만원을 채우면 소득세 108만원과 지방소득세 10만 8,000원, 합쳐 <strong>${won(bonusSaveCredit(60_000_000))}</strong>을 돌려받습니다. 성과급 3,000만원에서 떼이는 ${won(bonusAt(60_000_000, 30_000_000).bonusDeduction)}의 약 ${pct(bonusSaveCredit(60_000_000) / bonusAt(60_000_000, 30_000_000).bonusDeduction, 0)}에 해당합니다. 연금저축에만 900만원을 넣으면 600만원까지만 공제돼 ${won(computePensionTax({ annualIncome: 60_000_000, incomeType: 'earned', pensionSaving: 9_000_000, irp: 0 }).totalCredit)}밖에 못 받고, 300만원은 IRP로 넣어야 합니다.</p>
<div class="callout">
  <strong>납입은 12월 31일까지, 찾을 때 세금도 확인</strong>
  <p>연금저축·IRP 세액공제는 그해 12월 31일까지 실제로 낸 금액이 대상입니다. 만 55세 이후 연금으로 받으면 연금소득세가 70세 미만 5.5%, 70~79세 4.4%, 80세 이상 3.3%이고, 중도해지하면 세액공제 받은 금액과 운용수익에 기타소득세 16.5%가 붙습니다. 세액공제는 산출세액을 넘을 수 없습니다. 자세한 계산은 <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>와 <a href="${UP}guides/pension-account-tax-credit-2026/">연금저축·IRP 900만원 가이드</a>에서 확인하세요.</p>
</div>

<h2 id="checklist">11. 성과급 받는 해 연말정산 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>총급여 7,000만원·1억 2,000만원 경계 확인</strong>
    <p>성과급을 더한 총급여가 이 두 선을 넘으면 근로소득세액공제 한도가 줄어 세금이 갑자기 늘어납니다. 세액공제로 결정세액을 직접 줄이세요.</p>
  </li>
  <li>
    <strong>연금저축·IRP는 12월 31일 전에 납입</strong>
    <p>총급여 5,500만원을 넘으면 세액공제율이 15%에서 12%(지방소득세 포함 13.2%)로 내려가지만 납입한 해의 세액을 바로 깎습니다. 연금저축 600만원, 퇴직연금까지 합쳐 900만원이 한도입니다. <a href="#save">세금 아끼는 법</a>에서 계산 예시를 보세요.</p>
  </li>
  <li>
    <strong>월세 세액공제·주택청약 소득공제 자격</strong>
    <p>월세 세액공제는 총급여 8,000만원 이하, 주택청약종합저축 소득공제는 총급여 7,000만원 이하가 요건입니다. 성과급으로 기준을 넘으면 그 해에는 받을 수 없습니다.</p>
  </li>
  <li>
    <strong>신용카드 등 사용액은 총급여의 25%를 넘겨야</strong>
    <p>2026년 귀속은 신용카드 15%, 체크카드·현금영수증 30%, 대중교통 40% 우대가 그대로입니다. 총급여가 커진 만큼 공제 시작선도 올라갑니다.</p>
  </li>
  <li>
    <strong>부양가족 요건은 2026년 귀속 종전 기준</strong>
    <p>2026년 귀속은 부양가족 소득금액 100만원 또는 총급여 500만원 이하 기준입니다. 300만원·750만원 완화는 2027년 귀속부터입니다.</p>
  </li>
  <li>
    <strong>귀속연도와 상여금 3/12 확인</strong>
    <p>성과급은 개인별 지급액이 확정된 해의 소득입니다. 원천징수영수증의 귀속연도·총급여와, 지급 의무 있는 상여금의 3/12이 퇴직금에 반영됐는지 확인하세요.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 성과급 실수령액 계산하기</strong>
    <p>연봉과 성과급(금액·연봉 대비 %·월 기본급 대비 %)을 넣으면 4대보험·소득세 공제 내역과 실수령액을 단계별로 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}bonus/">성과급 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}bonus/">성과급 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}year-end/">연말정산 환급금 계산기</a>
  <a href="${UP}severance/">퇴직금 계산기</a>
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`,
};

/* ─────────────────────────────────────────────────────────────────────────
 * 연장·야간·휴일수당 가이드 (2026-12-22)
 *
 * 표 숫자는 모두 계산기와 같은 computeOvertime을 직접 호출해 뽑는다.
 * ───────────────────────────────────────────────────────────────────────── */

const OT_WAGES = [2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000, 6_000_000];
/** 2027년 적용 최저임금 — 고용노동부고시 제2026-60호(2026.8.5.) */
const OT_2027_MIN_WAGE = 10_700;
/** 대표 예시: 연장 10시간, 야간 4시간(연장과 겹침), 휴일 8시간 + 초과 2시간 */
const OT_CASE = { overtimeHours: 10, nightHours: 4, holidayHours: 8, holidayOverHours: 2 };

const ot = (opts) => computeOvertime(opts);
const otHourly = (monthlyOrdinaryWage) => ot({ monthlyOrdinaryWage }).hourlyOrdinaryWage;

/** 가산율 네 가지 — 계산기 rates를 그대로 읽는다. */
function otRateTable() {
  const r = ot({ monthlyOrdinaryWage: 3_000_000 });
  const rows = [
    ['연장근로', `${pct(r.rates.overtime - 1, 0)} 이상`, `${r.rates.overtime}배`, '1일 8시간 또는 1주 40시간 초과'],
    ['야간근로 (오후 10시~오전 6시)', `${pct(r.rates.night, 0)} 가산분`, '연장과 겹치면 2.0배', '기본임금은 소정·연장근로에 포함'],
    ['휴일근로 8시간 이내', `${pct(r.rates.holiday - 1, 0)} 이상`, `${r.rates.holiday}배`, '주휴일·법정공휴일·약정휴일'],
    ['휴일근로 8시간 초과', `${pct(r.rates.holidayOver - 1, 0)}`, `${r.rates.holidayOver}배`, '8시간을 넘은 부분에만 2배'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>가산율</th><th>합계(기본임금 포함)</th><th>언제 붙나</th></tr></thead>
  <tbody>
${rows.map((r0) => `<tr><td>${r0[0]}</td><td class="val">${r0[1]}</td><td class="val"><strong>${r0[2]}</strong></td><td class="note">${r0[3]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">근로기준법 제56조(2026.12.10 시행, 법률 제21784호). 상시 5인 이상 사업장에 적용합니다.</p>`;
}

/** 월 통상임금별 통상시급과 1시간·8시간 단가. */
function otHourlyTable() {
  const rows = OT_WAGES.map((w) => {
    const hourly = otHourly(w);
    const o1 = ot({ monthlyOrdinaryWage: w, overtimeHours: 1 }).overtimePay;
    const n1 = ot({ monthlyOrdinaryWage: w, nightHours: 1 }).nightPay;
    const h8 = ot({ monthlyOrdinaryWage: w, holidayHours: 8 }).holidayPay;
    const h10 = ot({ monthlyOrdinaryWage: w, holidayHours: 8, holidayOverHours: 2 }).total;
    return `<tr${w === 3_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(w)}</td><td class="val"><strong>${num(hourly)}</strong></td><td class="val">${num(o1)}</td><td class="val">${num(n1)}</td><td class="val">${num(h8)}</td><td class="val">${num(h10)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>월 통상임금</th><th>통상시급 (÷209)</th><th>연장 1시간 (1.5배)</th><th>야간 1시간 (가산 0.5배)</th><th>휴일 8시간 (1.5배)</th><th>휴일 10시간 (8h+2h)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 주 40시간·주 5일·1일 8시간 근무의 월 소정근로시간 209시간 기준입니다. 계산기는 통상시급의 1원 미만을 버립니다. <a href="${UP}overtime/">시간외수당 계산기</a>에 같은 값을 넣으면 같은 숫자가 나옵니다.</p>`;
}

/** 월 통상임금 300만원, 대표 예시의 계산 순서. */
function otWalkthroughTable() {
  const w = 3_000_000;
  const hourly = otHourly(w);
  const r = ot({ monthlyOrdinaryWage: w, ...OT_CASE });
  const lines = [
    ['통상시급', `${num(w)}원 ÷ 209시간`, hourly, '주 40시간 + 유급 주휴 8시간 기준'],
    ['연장근로 10시간', `${num(hourly)}원 × 10시간 × 1.5배`, r.overtimePay, '기본 1배 + 가산 0.5배'],
    ['야간근로 4시간 (가산분)', `${num(hourly)}원 × 4시간 × 0.5배`, r.nightPay, '연장 10시간 속 밤 시간과 겹친 것으로 가정'],
    ['휴일근로 8시간', `${num(hourly)}원 × 8시간 × 1.5배`, r.holidayPay, '8시간 이내 가산 50%'],
    ['휴일근로 8시간 초과 2시간', `${num(hourly)}원 × 2시간 × 2.0배`, r.holidayOverPay, '100% 가산'],
    ['합계', '항목별 수당의 합', r.total, '가산 대상 20시간 + 겹친 야간 4시간'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 단계</th><th>계산식</th><th>금액</th><th>메모</th></tr></thead>
  <tbody>
${lines.map((l) => `<tr${l[0] === '합계' ? ' class="hl"' : ''}><td>${l[0]}</td><td class="note">${l[1]}</td><td class="val"><strong>${num(l[2])}</strong></td><td class="note">${l[3]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월 통상임금 3,000,000원, 연장 10시간·야간 4시간·휴일 8시간+초과 2시간 기준입니다.</p>`;
}

/** 같은 조건을 월 통상임금별로. */
function otScenarioTable() {
  const rows = OT_WAGES.map((w) => {
    const r = ot({ monthlyOrdinaryWage: w, ...OT_CASE });
    return `<tr${w === 3_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(w)}</td><td class="val">${num(r.hourlyOrdinaryWage)}</td><td class="val">${num(r.overtimePay)}</td><td class="val">${num(r.nightPay)}</td><td class="val">${num(r.holidayPay)}</td><td class="val">${num(r.holidayOverPay)}</td><td class="val"><strong>${num(r.total)}</strong></td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>월 통상임금</th><th>통상시급</th><th>연장 10시간</th><th>야간 4시간</th><th>휴일 8시간</th><th>휴일 초과 2시간</th><th>합계</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 한 달에 연장 10시간, 밤 시간 4시간(연장과 겹침), 휴일 8시간과 초과 2시간을 더 일한 경우입니다.</p>`;
}

/** 최저임금 기준 1시간 단가 — 2026·2027년. */
function otMinWageTable() {
  const years = [
    { year: '2026년', hourly: MINIMUM_WAGE.hourly, note: '2026.1.1~12.31' },
    { year: '2027년', hourly: OT_2027_MIN_WAGE, note: '고용노동부고시 제2026-60호' },
  ];
  const rows = years.map((y) => {
    const m = y.hourly * 209;
    const base = { monthlyOrdinaryWage: m };
    const r = {
      hourly: otHourly(m),
      o1: ot({ ...base, overtimeHours: 1 }).overtimePay,
      n1: ot({ ...base, nightHours: 1 }).nightPay,
      h8: ot({ ...base, holidayHours: 8 }).holidayPay,
      ho1: ot({ ...base, holidayOverHours: 1 }).holidayOverPay,
    };
    return `<tr${y.hourly === OT_2027_MIN_WAGE ? ' class="hl"' : ''}><td>${y.year} <span class="note">(${y.note})</span></td><td class="val">${num(y.hourly)}</td><td class="val">${num(m)}</td><td class="val">${num(r.o1)}</td><td class="val">${num(r.n1)}</td><td class="val">${num(r.h8)}</td><td class="val">${num(r.ho1)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연도</th><th>시급</th><th>월 환산 (209h)</th><th>연장 1시간 (1.5배)</th><th>야간 1시간 (가산 0.5배)</th><th>휴일 8시간 (1.5배)</th><th>휴일 초과 1시간 (2배)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월 환산액 = 시급 × 209시간. 2027년 최저임금 월 환산액은 고용노동부 고시값 2,236,300원과 같습니다.</p>`;
}

/** 5인 이상과 5인 미만의 차이. */
function otUnder5Table() {
  const w = 3_000_000;
  const a = ot({ monthlyOrdinaryWage: w, ...OT_CASE });
  const b = ot({ monthlyOrdinaryWage: w, ...OT_CASE, under5: true });
  const rows = [
    ['연장근로 10시간', a.overtimePay, b.overtimePay],
    ['야간근로 4시간 (가산분)', a.nightPay, b.nightPay],
    ['휴일근로 8시간', a.holidayPay, b.holidayPay],
    ['휴일근로 8시간 초과 2시간', a.holidayOverPay, b.holidayOverPay],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>항목</th><th>상시 5인 이상</th><th>상시 5인 미만</th><th>차이</th></tr></thead>
  <tbody>
${rows.map((r0) => `<tr><td>${r0[0]}</td><td class="val">${num(r0[1])}</td><td class="val">${num(r0[2])}</td><td class="val">${num(r0[1] - r0[2])}</td></tr>`).join('\n')}
    <tr class="hl"><td><strong>합계</strong></td><td class="val"><strong>${num(a.total)}</strong></td><td class="val"><strong>${num(b.total)}</strong></td><td class="val"><strong>${num(a.total - b.total)}</strong></td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월 통상임금 3,000,000원, 연장 10시간·야간 4시간·휴일 8시간+초과 2시간 기준입니다. 5인 미만은 가산이 없어 실근로 20시간 × 통상시급 1배인 ${num(b.total)}원만 계산됩니다.</p>`;
}

/** 연장근로 한도. */
function otLimitTable() {
  const rows = [
    ['원칙', '1주 12시간 (총 52시간)', '당사자 간 합의', '제53조 제1항'],
    ['상시 30인 미만', '1주 8시간 추가 (최대 60시간)', '근로자대표와 서면 합의, 사유·대상 근로자 명시', '제53조 제3항'],
    ['특별연장근로', '고용노동부장관 인가 범위', '특별한 사정 + 근로자 동의', '제53조 제4항'],
    ['탄력적 근로시간제 (3개월 이내)', '2주 단위 특정 주 48시간 / 3개월 단위 특정 주 52시간·특정 일 12시간', '취업규칙 또는 근로자대표 서면 합의', '제51조'],
    ['탄력적 근로시간제 (3~6개월)', '1주 52시간, 1일 12시간', '근로자대표 서면 합의, 근로일 종료 후 11시간 이상 연속 휴식', '제51조의2'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>한도</th><th>조건</th><th>근거</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="note">${r[1]}</td><td class="note">${r[2]}</td><td class="note">${r[3]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">근로기준법 제50조·제51조·제51조의2·제53조(2026.12.10 시행). 제53조 제1항·제2항 위반은 2년 이하 징역 또는 2천만 원 이하 벌금(제110조), 제56조 위반은 5년 이하 징역 또는 5천만 원 이하 벌금(제107조)입니다.</p>`;
}

/** 통상임금에 들어가는 항목. */
function otOrdinaryTable() {
  const rows = [
    ['기본급, 직무·직책수당 등 정기·일률 고정수당', '포함', '소정근로의 대가'],
    ['정기상여금·명절상여금 (지급일 재직 조건)', '포함', '대법원 2024.12.19. 선고 2020다247190 전원합의체'],
    ['소정근로일수 이내 근무일수 조건부 수당', '포함', '같은 판결 — 조건이 붙어도 소정근로 대가'],
    ['성과급 (근무실적·평가에 따라 지급)', '원칙 제외', '매월 최소 지급분은 포함'],
    ['주휴수당, 연차수당 같은 법정수당', '제외', '통상임금을 기초로 계산되는 결과값'],
    ['연장·야간·휴일수당', '제외', '실제로 일한 추가 근로의 대가'],
    ['실비변상·복리후생 (실제 경비 보전)', '제외', '근로의 대가가 아님'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>임금 항목</th><th>통상임금</th><th>근거</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="val">${r[1]}</td><td class="note">${r[2]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">근로기준법 시행령 제6조 제1항, 대법원 2024. 12. 19. 선고 2020다247190 전원합의체 판결.</p>`;
}

const overtimeGuide = {
  slug: 'overtime-night-holiday-pay-2026',
  category: '급여·노동',
  h1: '연장·야간·휴일수당 계산 2026',
  title:
    '연장·야간·휴일수당 계산 2026 — 1.5배·2배 가산, 5인 미만·포괄임금·통상임금 총정리',
  description:
    '연장근로는 통상임금의 1.5배, 휴일 8시간을 넘으면 2배, 야간은 0.5배 가산이 붙습니다. 월 통상임금 300만원에 연장 10시간·야간 4시간·휴일 10시간이면 가산수당은 473,682원입니다. 209시간으로 통상시급을 구하는 법, 2027년 최저임금 10,700원 기준 단가, 5인 미만·포괄임금·감시단속적 예외, 2024년 대법원 판결이 바꾼 통상임금 범위까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '연장 1.5배·야간 0.5배 추가·휴일 최대 2배. 월 통상임금 300만원이면 연장·야간·휴일 합계 473,682원입니다.',
  keywords: [
    '연장수당 계산',
    '야간수당 계산',
    '휴일수당 계산',
    '연장근로수당',
    '5인 미만 연장수당',
    '통상시급 계산',
    '포괄임금제',
    '휴일근로수당 2배',
  ],
  relatedGuides: [
    'annual-leave-allowance-weekly-holiday-pay-2026',
    'four-insurance-rates-2026-2027',
    'severance-retirement-tax-irp-2026',
  ],
  related: ['overtime', 'minimum-wage', 'annual-leave', 'salary'],
  // 노동·임금 안내 글이라 기본(세무) 디스클레이머 대신 노무 안내를 쓴다.
  disclaimer:
    '이 글의 가산율·근로시간 규정과 최저임금은 2026년 12월 22일 확인 기준이며, 2026년 최저임금(시급 10,320원)과 2027년 최저임금(10,700원, 고용노동부고시 제2026-60호)으로 계산했습니다. 연장근로 한도를 월·분기·연 단위로 바꾸는 개정안은 2026년 12월 22일 현재 국회 소관위에 계류 중이라 시행 중인 법이 아닙니다. 계산 결과와 글의 숫자는 참고용이며 법률·노무 자문이 아닙니다. 취업규칙·근로계약과 실제 근로시간에 따라 결론이 달라질 수 있으니 개별 사안은 고용노동부(1350)나 공인노무사에게 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  faq: [
    {
      q: '월급제 직장인인데 연장수당은 얼마인가요?',
      a: `월 통상임금을 209시간으로 나눠 통상시급을 구한 뒤 시간마다 1.5배를 곱합니다. 월 통상임금 ${manwon(3_000_000)}이면 통상시급은 ${num(otHourly(3_000_000))}원이고, 연장 1시간은 ${num(ot({ monthlyOrdinaryWage: 3_000_000, overtimeHours: 1 }).overtimePay)}원, 10시간이면 ${num(ot({ monthlyOrdinaryWage: 3_000_000, overtimeHours: 10 }).overtimePay)}원입니다.`,
    },
    {
      q: '밤 10시부터 자정까지 연장근로를 하면 수당이 몇 배인가요?',
      a: `연장 1.5배와 야간 0.5배가 겹쳐 2.0배입니다. 월 통상임금 ${manwon(3_000_000)} 기준 2시간이면 ${num(ot({ monthlyOrdinaryWage: 3_000_000, overtimeHours: 2, nightHours: 2 }).total)}원입니다. 계산기에는 연장근로 시간과 야간근로 시간에 그 2시간을 둘 다 넣으세요.`,
    },
    {
      q: '휴일에 10시간 일하면 얼마인가요?',
      a: `8시간까지는 1.5배, 넘은 2시간은 2.0배입니다. 월 통상임금 ${manwon(3_000_000)}이면 ${num(ot({ monthlyOrdinaryWage: 3_000_000, holidayHours: 8 }).holidayPay)}원 + ${num(ot({ monthlyOrdinaryWage: 3_000_000, holidayOverHours: 2 }).holidayOverPay)}원 = ${num(ot({ monthlyOrdinaryWage: 3_000_000, holidayHours: 8, holidayOverHours: 2 }).total)}원입니다. 8시간 초과분에 연장 가산이 따로 더 붙지는 않습니다.`,
    },
    {
      q: '5인 미만 사업장은 연장수당을 안 줘도 되나요?',
      a: `가산수당(1.5배·2배) 의무만 없습니다. 실제 일한 시간만큼의 통상임금 1배는 줘야 합니다. 같은 조건(연장 10시간·야간 4시간·휴일 10시간)이면 5인 이상은 ${num(ot({ monthlyOrdinaryWage: 3_000_000, ...OT_CASE }).total)}원, 5인 미만은 ${num(ot({ monthlyOrdinaryWage: 3_000_000, ...OT_CASE, under5: true }).total)}원입니다. 최저임금·주휴수당·휴게시간은 5인 미만에도 적용됩니다.`,
    },
    {
      q: '포괄임금제면 초과수당을 못 받나요?',
      a: '아닙니다. 포괄임금 약정이 유효하더라도 실제 근로시간으로 계산한 법정수당이 약정액보다 적으면 그 부분은 무효이고 차액을 청구할 수 있습니다(대법원 2024. 2. 8. 선고 2018다206899). 포괄임금이 최저임금에도 미달하면 약정 자체가 유효하지 않습니다(대법원 2024. 12. 26. 선고 2020다300299). 수당을 줬다고 1주 12시간 한도를 넘겨도 적법해지지는 않습니다.',
    },
    {
      q: '통상임금에 정기상여금도 들어가나요?',
      a: '들어갑니다. 대법원은 2024. 12. 19. 전원합의체 판결(2020다247190)에서 고정성 기준을 버리고, 지급일 현재 재직 중인 사람에게만 주는 정기상여금도 소정근로의 대가로 정기적·일률적으로 지급하면 통상임금에 해당한다고 봤습니다. 근무실적에 따라 지급되는 성과급은 원칙적으로 제외되고, 매월 최소 지급분만 포함됩니다. 이 판결은 2024년 12월 19일 이후 제공한 연장·야간·휴일근로에 대한 법정수당부터 적용됩니다.',
    },
    {
      q: '연장수당에도 세금과 4대보험이 붙나요?',
      a: '붙습니다. 연장·야간·휴일수당은 비과세가 아니어서 근로소득에 합산되고 4대보험 보수총액에도 들어갑니다. 퇴직금을 계산할 때 쓰는 평균임금(퇴직 전 3개월 임금총액 기준)에도 그대로 반영됩니다. 세후 실수령액은 <a href="../../salary/">연봉 실수령액 계산기</a>에서 확인하세요.',
    },
  ],
  body: () => {
    const w = 3_000_000;
    const hourly = otHourly(w);
    const ex = ot({ monthlyOrdinaryWage: w, ...OT_CASE });
    const ex5 = ot({ monthlyOrdinaryWage: w, ...OT_CASE, under5: true });
    const m2027 = OT_2027_MIN_WAGE * 209;
    const min2027 = {
      o1: ot({ monthlyOrdinaryWage: m2027, overtimeHours: 1 }).overtimePay,
      h8: ot({ monthlyOrdinaryWage: m2027, holidayHours: 8 }).holidayPay,
      ho1: ot({ monthlyOrdinaryWage: m2027, holidayOverHours: 1 }).holidayOverPay,
    };
    const min2026 = {
      o1: ot({ monthlyOrdinaryWage: MINIMUM_WAGE.hourly * 209, overtimeHours: 1 }).overtimePay,
    };
    const overlap2 = ot({ monthlyOrdinaryWage: w, overtimeHours: 2, nightHours: 2 });
    const holiday10 = ot({ monthlyOrdinaryWage: w, holidayHours: 8, holidayOverHours: 2 });
    const week12 = ot({ monthlyOrdinaryWage: w, overtimeHours: 12 });
    const week20 = ot({ monthlyOrdinaryWage: w, overtimeHours: 20 });
    const dailyLeave = computeAnnualLeave({ monthlyOrdinaryWage: w, unusedDays: 1 }).dailyOrdinaryWage;
    const inclusiveAgreed = 300_000;
    return `
<p class="lead">월 통상임금 ${manwon(w)}(주 40시간)인 직장인이 한 달에 연장 10시간, 야간 4시간, 휴일 8시간과 8시간을 넘는 2시간을 더 일했다고 해 봅시다. 받아야 할 가산수당은 <strong>${won(ex.total)}</strong>입니다. 같은 시간을 상시 5인 미만 사업장에서 일했다면 가산 없이 통상임금 1배인 ${won(ex5.total)}에 그칩니다. 연장은 1.5배, 야간은 가산 0.5배, 휴일은 8시간까지 1.5배·8시간을 넘으면 2배 — 근로기준법 제56조의 구조는 단순하지만 ① 통상시급을 209시간으로 나누는 것, ② 연장과 야간이 겹치면 같은 시간을 두 번 넣는 것, ③ 휴일 8시간 초과분에 연장 가산이 또 붙지 않는다는 것에서 계산이 어긋납니다. 2026년 12월 22일 현재 시행 중인 근로기준법과 2027년 최저임금 ${num(OT_2027_MIN_WAGE)}원 기준으로, <a href="${UP}overtime/">시간외수당 계산기</a>와 같은 코드로 계산 순서를 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#rates">가산수당 3가지 — 1.5배·0.5배·2배</a></li>
    <li><a href="#hourly">통상시급 = 월 통상임금 ÷ 209</a></li>
    <li><a href="#calc">300만원·연장 10시간·야간 4시간·휴일 10시간 계산 순서</a></li>
    <li><a href="#minwage">2027년 최저임금 10,700원이면 단가가 얼마</a></li>
    <li><a href="#under5">5인 미만 사업장 — 가산은 없어도 1배는 받는다</a></li>
    <li><a href="#limit">1주 12시간 한도 — 넘기면 수당과 별개로 위법</a></li>
    <li><a href="#ordinary">통상임금에 무엇이 들어가나 — 2024년 대법원 판결</a></li>
    <li><a href="#inclusive">포괄임금제여도 차액은 청구한다</a></li>
    <li><a href="#ripple">연차수당·퇴직금·세금에도 이어진다</a></li>
    <li><a href="#checklist">지급 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="rates">1. 가산수당 3가지 — 1.5배·0.5배·2배</h2>
<p>근로기준법 제56조는 상시 5인 이상 사업장에 다음 네 가지 가산을 정합니다. 연장근로에는 통상임금의 50% 이상, 야간근로(오후 10시부터 다음 날 오전 6시까지)에는 50% 이상, 휴일근로는 8시간 이내에는 50% 이상·8시간을 초과한 부분에는 100%를 가산합니다. &lsquo;가산율 50%&rsquo;는 일한 시간의 기본임금 1배에 0.5배를 <strong>더한다</strong>는 뜻이라 합계는 1.5배가 됩니다.</p>
${otRateTable()}
<p><strong>연장근로</strong>는 1일 8시간 또는 1주 40시간을 넘은 근로입니다(근로기준법 제50조). 휴게시간은 빼고 실제로 일한 시간을 세며, 사용자의 지휘·감독 아래 대기한 시간은 근로시간에 들어갑니다(제50조 제3항). <strong>휴일근로</strong>는 주휴일, 관공서 공휴일 같은 법정공휴일, 노사가 휴일로 정한 약정휴일에 일한 경우입니다. <strong>야간근로</strong>는 소정근로시간에 포함됐든 아니든 오후 10시~오전 6시에 일한 실제 시간을 셉니다.</p>
<p>밤 10시부터 자정까지 2시간을 연장근로로 일했다면 연장 1.5배에 야간 0.5배가 겹쳐 <strong>2.0배</strong>입니다. 월 통상임금 ${manwon(w)} 기준으로 ${num(overlap2.overtimePay)}원(연장) + ${num(overlap2.nightPay)}원(야간 가산) = ${won(overlap2.total)}입니다. 계산기에는 연장 시간과 야간 시간에 그 2시간을 <strong>둘 다</strong> 넣어야 합니다. 야간 가산은 &lsquo;밤에 일한 것에 대한 추가 보상&rsquo;이라 그 시간의 기본임금은 이미 연장수당 1.5배 안에 들어 있기 때문입니다.</p>
<p>휴일에 10시간을 일했다면 8시간은 1.5배, 넘은 2시간은 2.0배로 ${num(holiday10.holidayPay)}원 + ${num(holiday10.holidayOverPay)}원 = ${won(holiday10.total)}입니다. 제56조 제2항 제2호의 100% 가산이 기본임금과 합쳐져 총 2배가 되는 것이라, <strong>8시간 초과 휴일근로에 연장 가산 0.5배가 또 붙지는 않습니다</strong>. 대법원도 휴일 가산과 연장 가산의 중복 지급을 부정했습니다(대법원 2024. 2. 8. 선고 2018다206899 — 구법에 관한 판결이고, 현행 제56조 제2항 제2호도 8시간 초과분에만 100%를 가산해 총 2배로 계산합니다).</p>

<h2 id="hourly">2. 통상시급 = 월 통상임금 ÷ 209</h2>
<p>월급제 근로자의 통상시급은 월 통상임금을 <strong>209시간</strong>으로 나눠 구합니다. 209시간은 1주 소정근로 40시간에 유급 주휴 8시간을 더한 48시간을 한 달 평균 주수로 환산한 값입니다. {(${40}시간 + ${8}시간) × 365일 ÷ 7일 ÷ 12개월} = 208.57시간을 반올림한 수로, 고용노동부 행정해석이 쓰는 기준입니다. 1일 통상임금은 여기에 8시간을 곱합니다.</p>
${otHourlyTable()}
<p>월 통상임금 ${manwon(w)}이면 통상시급은 ${num(hourly)}원입니다. 3,000,000 ÷ 209 = 14,354.07…원에서 1원 미만을 버려 ${num(hourly)}원으로 계산합니다. 표에서 연장 1시간 ${num(ot({ monthlyOrdinaryWage: w, overtimeHours: 1 }).overtimePay)}원은 ${num(hourly)}원의 1.5배, 휴일 8시간 ${num(ot({ monthlyOrdinaryWage: w, holidayHours: 8 }).holidayPay)}원은 ${num(hourly)}원 × 8시간 × 1.5배입니다.</p>
<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>계산기는 주 40시간·주 5일·1일 8시간 근무의 209시간을 고정으로 씁니다. 단시간 근로자(예: 주 30시간이면 (30+6) ÷ 7 × 365 ÷ 12 = 156.4시간)나 유급휴일이 더 있는 사업장(주 5일 8시간 + 4시간 유급휴일이면 226시간)은 기준시간이 달라져 통상시급이 바뀝니다. 그런 경우에는 시급을 직접 구해 월 통상임금 자리에 &lsquo;시급 × 기준시간&rsquo;을 넣거나, 아래 금액을 참고만 하세요. 계산기는 편의를 위해 통상시급의 1원 미만을 버리므로 급여명세서와 1원 단위 차이가 날 수 있습니다.</p>
</div>

<h2 id="calc">3. 300만원·연장 10시간·야간 4시간·휴일 10시간 계산 순서</h2>
<p>앞의 가정을 그대로 계산해 보겠습니다. 야간 4시간은 연장 10시간 안에 밤 시간대가 들어 있다고 보고, 휴일은 8시간에 2시간을 더 일한 것으로 봅니다.</p>
${otWalkthroughTable()}
<p>계산기에서 &lsquo;가산 대상 시간&rsquo;은 연장 10시간과 휴일 10시간을 합친 ${ex.totalHours}시간으로 표시됩니다. 야간 4시간은 연장 시간에 겹쳐 들어가는 가산분이라 시간 합계에는 따로 잡히지 않지만 수당에는 ${num(ex.nightPay)}원이 더해져 합계가 ${won(ex.total)}이 됩니다. 같은 조건을 월 통상임금별로 바꾸면 이렇습니다.</p>
${otScenarioTable()}

<h2 id="minwage">4. 2027년 최저임금 10,700원이면 단가가 얼마</h2>
<p>2027년 1월 1일부터 12월 31일까지 적용되는 최저임금은 시급 <strong>${num(OT_2027_MIN_WAGE)}원</strong>(월 환산 ${num(m2027)}원, 209시간 기준)입니다(고용노동부고시 제2026-60호, 2026. 8. 5.). 2026년 시급 ${num(MINIMUM_WAGE.hourly)}원보다 ${num(OT_2027_MIN_WAGE - MINIMUM_WAGE.hourly)}원(약 ${pct(OT_2027_MIN_WAGE / MINIMUM_WAGE.hourly - 1)}) 올랐습니다. 최저임금으로 받는 근로자의 연장 시간당 단가는 ${num(min2027.o1)}원, 휴일 8시간은 ${num(min2027.h8)}원, 휴일 8시간 초과 1시간은 ${num(min2027.ho1)}원입니다.</p>
${otMinWageTable()}
<p>연장·야간·휴일 가산임금과 연차 미사용수당은 <strong>최저임금에 산입하지 않는 임금</strong>입니다(최저임금법 시행령 제5조 제1항). 그래서 최저임금 미달 여부는 가산수당을 빼고 소정근로의 시급으로 따지고, 가산수당은 최저임금 위에 <strong>더 얹어서</strong> 지급받아야 합니다. 최저임금 기준 월급과 주휴수당은 <a href="${UP}minimum-wage/">최저임금·주휴수당 계산기</a>와 <a href="${UP}part-time-pay/">알바 급여 계산기</a>에서 확인하세요.</p>

<h2 id="under5">5. 5인 미만 사업장 — 가산은 없어도 1배는 받는다</h2>
<p>근로기준법은 상시 5인 이상 사업장에 적용됩니다(제11조). 5인 미만이면 제56조의 가산수당 의무가 없고 근로시간 규정(제50조·제53조)과 연차(제60조)도 적용되지 않습니다. 다만 <strong>일한 시간만큼의 통상임금 1배</strong>, 최저임금, 주휴수당(제55조 제1항), 휴게시간(제54조)은 5인 미만에도 그대로 적용됩니다.</p>
${otUnder5Table()}
<p>5인 이상인지 5인 미만인지는 사업장의 상시 사용 근로자 수로 정합니다(근로기준법 시행령 제7조의2). 법 적용 사유가 생긴 날 전 <strong>1개월 동안의 연인원을 같은 기간 가동일수로 나눠</strong> 산정하고, 산정 결과 평균이 5명 미만이어도, 산정기간 중 일별 근로자 수가 5명에 못 미친 날이 절반 미만이면 5인 이상 사업장으로 봅니다. 반대로 평균이 5명 이상이어도 5명에 못 미친 날이 절반 이상이면 5인 미만으로 봅니다. 예를 들어 가동일수 24일·연인원 132명이면 평균 5.5명으로 5인 이상 사업장입니다. 파견근로자는 빼고 기간제·단시간 근로자는 넣으며, 주휴일에 실제로 일하지 않은 사람은 그 날의 근로자 수에 넣지 않습니다(대법원 2024. 1. 25. 선고 2023다275998).</p>
<p>휴게시간은 근무시간이 4시간이면 30분 이상, 8시간이면 1시간 이상을 근로시간 도중에 줘야 합니다(제54조). 2026년 12월 10일부터는 4시간 근무인 경우 근로자가 휴게시간을 이용하지 않겠다고 <strong>명시적으로 요청하면</strong> 휴게시간을 주지 않아도 됩니다(법률 제21784호로 신설된 제54조 제1항 단서). 여전히 5인 미만 사업장에도 적용되고, 어기면 2년 이하 징역 또는 2천만 원 이하 벌금 대상입니다(제110조).</p>

<h2 id="limit">6. 1주 12시간 한도 — 넘기면 수당과 별개로 위법</h2>
<p>연장근로는 당사자 간 합의로 1주 12시간 한도에서만 할 수 있습니다(제53조 제1항). 1주 40시간에 12시간을 더한 52시간이 원칙입니다. 상시 30인 미만 사업장은 근로자대표와 서면으로 합의하면 사유와 대상 근로자 범위를 정해 1주 8시간을 더, 최대 60시간까지 할 수 있습니다(제53조 제3항). 현행법이 허용하는 최대치를 꽉 채우면 연 624시간인데, 통상시급 ${num(hourly)}원 기준 연장수당만 1주 ${won(week12.total)} × 52주 = ${won(week12.total * 52)}이고, 30인 미만 8시간 추가까지 쓰면 1주 ${won(week20.total)} × 52주 = ${won(week20.total * 52)}에 이릅니다.</p>
${otLimitTable()}
<p>2026년 8월 14일 발의된 근로기준법 일부개정안(의안번호 2220602)은 연장근로 한도를 월·분기·반기·연 단위로 달리 정할 수 있게 하는 내용인데, 2026년 12월 22일 현재 소관위원회에 계류 중이라 <strong>시행 중인 법이 아닙니다</strong>. 지금은 위 표의 현행 규정이 그대로 적용됩니다. 합의해도 12시간을 넘겨 일하게 하거나 근로자를 그렇게 두면 수당을 줬더라도 위법이고, 2년 이하 징역 또는 2천만 원 이하 벌금 대상입니다(제110조).</p>

<h2 id="ordinary">7. 통상임금에 무엇이 들어가나 — 2024년 대법원 판결</h2>
<p>가산수당의 기준이 되는 통상임금은 &lsquo;근로자에게 정기적이고 일률적으로 소정근로 또는 총 근로에 대하여 지급하기로 정한 시간급·일급·주급·월급·도급 금액&rsquo;입니다(근로기준법 시행령 제6조 제1항). 대법원은 2024년 12월 19일 전원합의체 판결(2020다247190)에서 종전의 &lsquo;고정성&rsquo; 기준을 버리고, 지급일 현재 재직 중인 사람에게만 주는 정기상여금이나 소정근로일수 이내의 근무일수를 채워야 주는 수당도 소정근로의 대가라면 통상임금에 넣도록 했습니다.</p>
${otOrdinaryTable()}
<p>주휴수당과 연차수당은 통상임금을 기초로 계산되는 결과값이라 통상임금 자체가 아니고, 연장·야간·휴일수당도 실제 추가 근로의 대가라 빠집니다. 새 법리는 2024년 12월 19일 이후 제공한 연장·야간·휴일근로의 법정수당부터 적용됩니다. 그래서 회사가 정기상여금을 통상임금에서 빼고 수당을 계산해 왔다면, 적어도 <strong>2024년 12월 19일 이후 제공한 연장·야간·휴일근로의 수당</strong>은 통상임금에 정기상여금을 넣어 다시 계산해 차액을 확인해 볼 만합니다. 연간 정기상여금이 월 기본급의 600%라면 12로 나눈 50%를 월 통상임금에 더해 계산기에 넣으면 됩니다.</p>

<h2 id="inclusive">8. 포괄임금제여도 차액은 청구한다</h2>
<p>포괄임금제는 기본임금과 법정수당을 구분하지 않고 일정액을 월급으로 정해 지급하는 약정입니다. 근로시간 산정이 어려운 경우 등 실질적인 필요가 있고 근로자에게 불리하지 않아야 유효하며(대법원 2016. 10. 13. 선고 2016도1060, 대법원 2022. 2. 10. 선고 2018다298904), 계약서에 포괄임금이라고 쓰지 않았으면 묵시적 합의가 있었는지가 문제됩니다. 약정이 유효해도 포괄임금에 포함된 법정수당이 근로기준법 기준에 미달하면 그 부분은 무효이고 사용자는 차액을 지급해야 합니다(대법원 2024. 2. 8. 선고 2018다206899). 포괄임금이 최저임금에까지 미달하면 약정이 유효하다고 볼 수 없습니다(대법원 2024. 12. 26. 선고 2020다300299).</p>
<p>예를 들어 기본급 ${manwon(w)}에 연장수당 ${manwon(inclusiveAgreed)}을 포함해 월 ${manwon(w + inclusiveAgreed)}으로 약정했는데, 실제로는 매달 연장 10시간·야간 4시간·휴일 10시간을 일했다면 법정수당은 ${won(ex.total)}입니다. 약정액 ${manwon(inclusiveAgreed)}과의 차액 ${won(ex.total - inclusiveAgreed)}을 청구할 수 있습니다. 이때 월 통상임금은 기본급 ${manwon(w)} 기준이지, 연장수당을 더한 ${manwon(w + inclusiveAgreed)}이 아닙니다(연장수당은 통상임금이 아닙니다). <strong>포괄임금제라는 이유로 주 12시간 한도가 없어지지는 않습니다.</strong></p>
<p>감시 또는 단속적 근로자로서 사용자가 고용노동부장관의 승인을 받은 사람은 근로시간·휴게·휴일 규정 적용이 제외되어 가산수당 의무가 없습니다(제63조 제3호, 시행규칙 제10조). 승인 기준은 감시업무가 주업무이고 심신 피로가 적은 노무일 것, 사업주 지배하의 1일 근로시간이 12시간 이내일 것 등입니다(고용노동부 1350 안내). 승인을 받았더라도 최저임금은 적용되고, 승인 대상·요건은 실제 업무 내용에 따라 까다롭게 따집니다.</p>

<h2 id="ripple">9. 연차수당·퇴직금·세금에도 이어진다</h2>
<p>같은 통상시급이 다른 급여 계산에도 그대로 쓰입니다. 월 통상임금 ${manwon(w)}이면 1일 통상임금 ${num(hourly)}원 × 8시간, 곧 ${won(dailyLeave)}이 남은 연차 1일의 연차수당이 됩니다(<a href="${UP}annual-leave/">연차수당 계산기</a>, <a href="../annual-leave-allowance-weekly-holiday-pay-2026/">연차수당 계산과 주휴수당 조건</a>).</p>
<p>퇴직금은 통상임금이 아니라 <strong>평균임금</strong>으로 계산하는데, 퇴직 전 3개월 동안 받은 임금총액에 연장·야간·휴일수당이 그대로 들어갑니다(<a href="${UP}severance/">퇴직금 계산기</a>). 연장수당이 많은 사람은 평균임금이 통상임금보다 크게 높아집니다. 세금과 4대보험도 붙습니다 — 연장수당은 근로소득에 합산되고 국민연금·건강보험·고용보험의 보수총액에도 들어갑니다(<a href="${UP}salary/">연봉 실수령액 계산기</a>, <a href="${UP}four-insurance/">4대보험 계산기</a>, 그리고 <a href="../four-insurance-rates-2026-2027/">4대보험 요율 총정리</a>).</p>

<h2 id="checklist">10. 지급 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>소정근로시간과 209시간 확인</strong>
    <p>주 5일·1일 8시간이 아니면 월 소정근로시간이 달라져 통상시급이 바뀝니다. 근로계약서·취업규칙의 근로시간과 받은 월급이 209시간을 기준으로 나뉘는지 확인하세요.</p>
  </li>
  <li>
    <strong>통상임금 범위 다시 보기</strong>
    <p>기본급과 고정수당 외에 정기상여금·명절상여금도 2024년 대법원 판결로 통상임금에 들어갑니다. 회사가 통상임금에서 빼고 계산했다면 2024년 12월 19일 이후 근로분의 차액을 확인하세요.</p>
  </li>
  <li>
    <strong>근로시간 기록</strong>
    <p>휴게시간을 뺀 실근로시간으로, 밤 10시~오전 6시와 휴일 8시간 초과 여부를 구분해 적어 두세요. 연장과 야간이 겹친 시간은 두 항목에 모두 적고, 근무표·출퇴근 기록을 남겨 두세요.</p>
  </li>
  <li>
    <strong>1주 12시간·52시간 넘었는지</strong>
    <p>넘으면 수당과 별개로 2년 이하 징역·2천만 원 이하 벌금 대상입니다. 30인 미만 8시간 추가는 근로자대표 서면합의가 있어야 합니다.</p>
  </li>
  <li>
    <strong>5인 미만인지 확인</strong>
    <p>가산수당은 없어도 일한 시간의 통상임금 1배, 최저임금, 주휴수당, 휴게시간은 챙겨야 합니다. 상시근로자 수는 최근 1개월 연인원 ÷ 가동일수로 확인합니다.</p>
  </li>
  <li>
    <strong>미지급 수당은 3년 안에</strong>
    <p>임금채권 소멸시효는 3년이고 임금 정기지급일부터 셉니다(근로기준법 제49조). 급여명세서를 모아 두고, 회사와 정리가 안 되면 고용노동부(1350)나 관할 노동청에 진정할 수 있습니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>내 시간외수당 계산하기</strong>
    <p>월 통상임금과 연장·야간·휴일근로 시간을 넣으면 항목별 가산수당과 통상시급을 단계별로 보여줍니다. 5인 미만 사업장 여부도 반영합니다.</p>
  </div>
  <a class="btn" href="${UP}overtime/">시간외수당 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}overtime/">시간외수당 계산기</a>
  <a href="${UP}minimum-wage/">최저임금·주휴수당 계산기</a>
  <a href="${UP}annual-leave/">연차수당 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}part-time-pay/">알바 급여 계산기</a>
  <a href="${UP}severance/">퇴직금 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

/* ─────────────────────────────────────────────────────────────────────────
 * 부가가치세 2기 확정신고 가이드 (2026-12-23)
 *
 * 공급가액↔부가세 변환은 계산기와 같은 computeVat을 직접 호출한다.
 * 신고서 계산(예정고지·세액공제·간이과세)은 vat.js와 같은 상수(10%·반올림)로
 * 헬퍼에서 계산해 계산기 변환 결과와 어긋나지 않게 맞춘다.
 * ───────────────────────────────────────────────────────────────────────── */

const vatSupply = (amount) => computeVat({ mode: 'supply', amount });
const vatTotal = (amount) => computeVat({ mode: 'total', amount });

/** 신용카드·현금영수증 매출세액공제율 — 부가가치세법 제46조 제1항(2026.12.31까지, 2026-12-22 개정으로 2027.12.31까지 연장) */
const VAT_CARD_RATE = 0.013;
/** 예정고지 미징수 기준 — 제48조 제3항 제1호(50만원 미만) */
const VAT_PREPAID_MIN = 500_000;

/** 예정고지액 — 직전 과세기간 납부세액의 50%, 1,000원 미만 단수 절사 */
function vatPrepaidOf(priorTax) {
  const half = Math.floor((priorTax * 0.5) / 1_000) * 1_000;
  return { half, collected: half >= VAT_PREPAID_MIN };
}

/** 2026년 2기 확정신고 — 일반과세자 예시 */
const VAT_GEN = {
  invoiceSupply: 80_000_000,
  cardTotal: 22_000_000,
  inputInvoiceSupply: 50_000_000,
  inputCardTotal: 11_000_000,
  priorPeriodTax: 3_200_000,
  eFileCredit: 5_000,
};

function vatGeneralCase() {
  const inv = vatSupply(VAT_GEN.invoiceSupply);
  const card = vatTotal(VAT_GEN.cardTotal);
  const inInv = vatSupply(VAT_GEN.inputInvoiceSupply);
  const inCard = vatTotal(VAT_GEN.inputCardTotal);
  const taxBase = inv.supply + card.supply;
  const outputTax = inv.vat + card.vat;
  const inputTax = inInv.vat + inCard.vat;
  const baseTax = outputTax - inputTax;
  const cardCredit = Math.round(VAT_GEN.cardTotal * VAT_CARD_RATE);
  const prepaid = vatPrepaidOf(VAT_GEN.priorPeriodTax).half;
  const final = baseTax - cardCredit - VAT_GEN.eFileCredit - prepaid;
  return {
    inv, card, inInv, inCard, taxBase, outputTax, inputTax, baseTax,
    cardCredit, eFileCredit: VAT_GEN.eFileCredit, prepaid, final,
  };
}

/** 2026년 확정신고 — 소매업 간이과세자 예시(공급대가 6,000만원, 전액 카드결제) */
const VAT_SIMPLE = {
  supplyTotal: 60_000_000,
  inputSupplyTotal: 20_000_000,
  cardSales: 60_000_000,
  rate: 0.15,
  eFileCredit: 5_000,
};

function vatSimpleCase() {
  const computed = Math.round(VAT_SIMPLE.supplyTotal * VAT_SIMPLE.rate * 0.1);
  const inputCredit = Math.round(VAT_SIMPLE.inputSupplyTotal * 0.005);
  const cardCredit = Math.round(VAT_SIMPLE.cardSales * VAT_CARD_RATE);
  const creditTotal = inputCredit + cardCredit + VAT_SIMPLE.eFileCredit;
  const final = Math.max(0, computed - creditTotal);
  return {
    computed, inputCredit, cardCredit, eFileCredit: VAT_SIMPLE.eFileCredit,
    creditTotal, final,
  };
}

/** 간이과세자 업종별 부가가치율 — 부가가치세법 시행령 제111조 제2항 */
const VAT_SIMPLE_RATES = [
  { label: '소매업·음식점업·재생용 재료 수집 및 판매업', rate: 15 },
  { label: '제조업·농업·임업·어업·소화물 전문 운송업', rate: 20 },
  { label: '숙박업', rate: 25 },
  { label: '건설업·운수 및 창고업(소화물 전문 운송업 제외)·정보통신업·그 밖의 서비스업', rate: 30 },
  { label: '금융·보험 관련 서비스업, 전문·과학 및 기술서비스업(인물사진·행사용 영상 촬영업 제외), 사업시설관리·사업지원 및 임대서비스업, 부동산 관련 서비스업, 부동산 임대업', rate: 40 },
];

function vatPeriodTable() {
  const rows = [
    ['개인 일반과세자', '2026. 7. 1.~12. 31.', '2027. 1. 25.(월)', '1월·7월 확정신고, 4월·10월 예정고지'],
    ['법인 (10월 예정신고를 한 경우)', '2026. 10. 1.~12. 31.', '2027. 1. 25.(월)', '7~9월분은 예정신고에서 이미 신고'],
    ['소규모 법인 (예정고지 대상)', '2026. 7. 1.~12. 31.', '2027. 1. 25.(월)', '직전 과세기간 공급가액 1억 5,000만원 미만'],
    ['간이과세자', '2026. 1. 1.~12. 31.', '2027. 1. 25.(월)', '연 1회 신고, 7월 예정부과'],
    ['폐업한 사업자', '과세기간 개시일~폐업일', '폐업일이 속한 달의 다음 달 25일', '부가가치세법 제49조 제1항 단서'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>신고 대상 기간</th><th>신고·납부 기한</th><th>메모</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="val">${r[1]}</td><td class="val"><strong>${r[2]}</strong></td><td class="note">${r[3]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">부가가치세법 제5조·제49조·제67조, 2027년 1월 25일은 월요일이라 기한이 밀리지 않습니다(국세기본법 제5조).</p>`;
}

function vatAddTable() {
  const amounts = [1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000];
  const rows = amounts.map((a) => {
    const r = vatSupply(a);
    return `<tr${a === 10_000_000 ? ' class="hl"' : ''}><td class="val">${num(r.supply)}</td><td class="val"><strong>${num(r.vat)}</strong></td><td class="val">${num(r.total)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공급가액</th><th>부가가치세 (10%)</th><th>합계금액 (부가세 포함)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. <a href="${UP}vat/">부가세 계산기</a>에서 &lsquo;공급가액 → 부가세 포함 합계&rsquo;를 고른 결과와 같은 값입니다.</p>`;
}

function vatReverseTable() {
  const totals = [10_000, 1_000_000, 11_000_000, 22_000_000, 33_000_000, 110_000_000];
  const rows = totals.map((a) => {
    const r = vatTotal(a);
    return `<tr${a === 22_000_000 ? ' class="hl"' : ''}><td class="val">${num(r.total)}</td><td class="val"><strong>${num(r.supply)}</strong></td><td class="val">${num(r.vat)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>합계금액</th><th>공급가액 (÷ 1.1 반올림)</th><th>부가가치세 (합계 − 공급가액)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 합계 10,000원처럼 나누어떨어지지 않는 경우 공급가액만 반올림하고 부가세는 차액으로 잡습니다.</p>`;
}

function vatGeneralStepsTable() {
  const c = vatGeneralCase();
  const lines = [
    ['세금계산서 매출 공급가액', c.inv.supply, '공급가액 그대로'],
    ['카드 매출 공급가액', c.card.supply, `${num(VAT_GEN.cardTotal)} ÷ 1.1`],
    ['과세표준 합계', c.taxBase, `${num(c.inv.supply)} + ${num(c.card.supply)}`],
    ['매출세액', c.outputTax, `과세표준 ${num(c.taxBase)} × 10% (세금계산서 ${num(c.inv.vat)} + 카드 ${num(c.card.vat)})`],
    ['세금계산서 매입 공급가액', c.inInv.supply, '공급가액 그대로'],
    ['사업용 카드 매입 공급가액', c.inCard.supply, `${num(VAT_GEN.inputCardTotal)} ÷ 1.1`],
    ['매입세액 합계', c.inputTax, `세금계산서 ${num(c.inInv.vat)} + 카드 ${num(c.inCard.vat)}`],
    ['납부세액 (매출 − 매입)', c.baseTax, `${num(c.outputTax)} − ${num(c.inputTax)}`],
    ['신용카드 매출세액공제', -c.cardCredit, `${num(VAT_GEN.cardTotal)} × 1.3% (연 1,000만원 한도)`],
    ['전자신고 세액공제', -c.eFileCredit, '홈택스 직접 전자신고'],
    ['예정고지 기납부세액', -c.prepaid, `1기 납부세액 ${num(VAT_GEN.priorPeriodTax)} × 50%`],
  ];
  const rows = lines.map((l) => `<tr><td>${l[0]}</td><td class="val"><strong>${num(l[1])}</strong></td><td class="note">${l[2]}</td></tr>`).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 단계</th><th>금액</th><th>계산식</th></tr></thead>
  <tbody>
${rows}
    <tr class="hl"><td><strong>차가감 납부세액</strong></td><td class="val"><strong>${num(c.final)}</strong></td><td class="note">${num(c.baseTax)} − ${num(c.cardCredit)} − ${num(c.eFileCredit)} − ${num(c.prepaid)}</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 개인 일반과세자 2026년 제2기 기준. 카드 매입은 사업용 카드 수령명세서를 제출한 것으로 봤습니다.</p>`;
}

function vatPrepaidTable() {
  const prior = [400_000, 900_000, 999_000, 1_000_000, 2_000_000, 3_200_000, 10_000_000];
  const rows = prior.map((p) => {
    const r = vatPrepaidOf(p);
    return `<tr${p === 1_000_000 ? ' class="hl"' : ''}><td class="val">${num(p)}</td><td class="val">${num(r.half)}</td><td class="val"><strong>${r.collected ? '고지' : '미징수'}</strong></td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>직전 과세기간 납부세액</th><th>예정고지액 (50%, 1,000원 미만 절사)</th><th>50만원 기준</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부가가치세법 제48조 제3항. 고지액이 50만원 미만이면 징수하지 않습니다. 999,000원의 50%는 499,500원이지만 1,000원 미만 단수 500원을 버려 499,000원이 됩니다.</p>`;
}

function vatSimpleRateTable() {
  const rows = VAT_SIMPLE_RATES.map((r) => {
    const at60 = Math.round(60_000_000 * (r.rate / 100) * 0.1);
    const at100 = Math.round(100_000_000 * (r.rate / 100) * 0.1);
    return `<tr${r.rate === 15 ? ' class="hl"' : ''}><td>${r.label}</td><td class="val"><strong>${r.rate}%</strong></td><td class="val">${num(at60)}</td><td class="val">${num(at100)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>업종</th><th>부가가치율</th><th>공급대가 6,000만원</th><th>공급대가 1억원</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 납부세액 = 공급대가 × 부가가치율 × 10%(부가가치세법 제63조 제2항, 시행령 제111조 제2항). 매입 공제·세액공제를 빼기 전 금액입니다.</p>`;
}

function vatSimpleStepsTable() {
  const c = vatSimpleCase();
  const lines = [
    ['과세표준 (공급대가)', VAT_SIMPLE.supplyTotal, '2026년 1~12월 카드 매출'],
    ['납부세액', c.computed, `소매업 부가가치율 15% — ${num(VAT_SIMPLE.supplyTotal)} × 15% × 10%`],
    ['매입세금계산서 수취 공제', -c.inputCredit, `공급대가 ${num(VAT_SIMPLE.inputSupplyTotal)} × 0.5%`],
    ['신용카드 매출세액공제', -c.cardCredit, `${num(VAT_SIMPLE.cardSales)} × 1.3%`],
    ['전자신고 세액공제', -c.eFileCredit, '홈택스 직접 전자신고'],
  ];
  const rows = lines.map((l) => `<tr><td>${l[0]}</td><td class="val"><strong>${num(l[1])}</strong></td><td class="note">${l[2]}</td></tr>`).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>계산 단계</th><th>금액</th><th>계산식</th></tr></thead>
  <tbody>
${rows}
    <tr class="hl"><td><strong>차가감 납부세액</strong></td><td class="val"><strong>${num(c.final)}</strong></td><td class="note">${num(c.computed)} − ${num(c.creditTotal)}(공제 합계)</td></tr>
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 소매업 간이과세자, 공급대가 6,000만원 전액 카드결제·매입 세금계산서 2,000만원 기준. 7월 예정부과 고지가 없던 사업자로 봤습니다.</p>`;
}

function vatCreditTable() {
  const rows = [
    ['신용카드·현금영수증 매출세액공제', '결제금액(부가세 포함)의 1.3%', '연 1,000만원', '주로 소비자를 상대하는 개인사업자(직전 공급가액 10억원 이하)·영수증 발급 간이과세자', '법 제46조 제1항'],
    ['전자세금계산서 발급세액공제', '건당 200원', '연 100만원', '직전 연도 공급가액 3억원 미만 개인사업자. 간이과세자는 2023.7.1. 공급분부터', '법 제47조 제1항·제63조 제4항'],
    ['전자신고 세액공제', '건당 5,000원', '—', '홈택스에서 직접 전자신고. 매출·매입이 없는 일반과세자는 제외', '조특법 제104조의8 제2항'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공제</th><th>공제율·금액</th><th>한도</th><th>대상</th><th>근거</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="val">${r[1]}</td><td class="val">${r[2]}</td><td class="note">${r[3]}</td><td class="note">${r[4]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">2026년 2기(2026년 공급분) 기준입니다. 전자신고 세액공제는 2026년 2월 27일 시행령 개정으로 1만원에서 5,000원으로 줄었습니다.</p>`;
}

function vatPenaltyTable() {
  const rows = [
    ['무신고', '납부할 세액의 20% (부정행위 40%)', '국세기본법 제47조의2'],
    ['과소신고', '과소신고 세액의 10% (부정행위 40%)', '국세기본법 제47조의3'],
    ['납부지연', '1일 0.022% (연 약 8.03%)', '국세기본법 제47조의4'],
    ['세금계산서 지연발급', '공급가액의 1%', '부가가치세법 제60조 제2항 제1호'],
    ['세금계산서 미발급', '공급가액의 2% (전자 의무자의 종이 발급은 1%)', '부가가치세법 제60조 제2항 제2호'],
    ['전자세금계산서 지연전송', '공급가액의 0.3%', '부가가치세법 제60조 제2항 제3호'],
    ['전자세금계산서 미전송', '공급가액의 0.5%', '부가가치세법 제60조 제2항 제4호'],
    ['가공세금계산서', '공급가액의 4% (2026.1.1. 시행)', '부가가치세법 제60조 제3항 제1호'],
    ['사업자등록 지연', '공급가액의 1%', '부가가치세법 제60조 제1항 제1호'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>위반</th><th>가산세</th><th>근거</th></tr></thead>
  <tbody>
${rows.map((r) => `<tr><td>${r[0]}</td><td class="val">${r[1]}</td><td class="note">${r[2]}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">신고 가산세는 납부할 세액 기준, 세금계산서 가산세는 공급가액 기준입니다. 세금계산서 관련 가산세는 의무 종류별로 5천만원(중소기업이 아닌 기업은 1억원) 한도이며 고의 위반은 한도가 없습니다.</p>`;
}

function vatLateTable() {
  const unpaidTax = 2_000_000;
  const penalty = Math.round(unpaidTax * 0.2);
  const steps = [
    ['1주일 이내 (2027.1.1. 시행)', 75],
    ['1주일 초과 1개월 이내', 50],
    ['1개월 초과 3개월 이내', 30],
    ['3개월 초과 6개월 이내', 20],
    ['6개월 초과', 0],
  ];
  const rows = steps.map(([label, rate]) => {
    const saved = Math.round(penalty * (rate / 100));
    return `<tr${rate === 75 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${rate ? `${rate}%` : '없음'}</td><td class="val">${num(saved)}</td><td class="val"><strong>${num(penalty - saved)}</strong></td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>기한후신고 시점 (법정신고기한 경과 후)</th><th>무신고가산세 감면</th><th>감면액</th><th>실제 부담</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 납부할 세액 ${num(unpaidTax)}원을 신고하지 않았을 때의 무신고가산세(20% = ${num(penalty)}원) 기준. 1주일 이내 75% 감면은 2026.12.22. 공포된 국세기본법(법률 제22143호, 2027.1.1. 시행)부터 적용됩니다. 납부지연가산세는 별도로 1일 0.022%씩 붙습니다.</p>`;
}

const vatGuide = {
  slug: 'vat-second-period-final-return-2027',
  category: '세금',
  h1: '부가세 확정신고 1월 25일, 얼마 내나',
  title:
    '부가세 확정신고 1월 25일, 얼마 내나 — 2026년 2기 부가가치세, 일반·간이과세자 계산·예정고지·가산세',
  description:
    '2026년 2기 부가가치세 확정신고 기한은 2027년 1월 25일(월)입니다. 일반과세자는 7~12월, 간이과세자는 1~12월 실적을 신고합니다. 공급가액 1억원·매입 6,000만원이면 납부세액 400만원에서 카드 세액공제 286,000원과 10월 예정고지 160만원을 빼 2,109,000원을 냅니다. 공급가액·부가세 변환, 예정고지 50% 계산, 간이과세자 업종별 부가가치율, 신용카드 1.3%·전자세금계산서·전자신고 세액공제, 세금계산서 기한과 가산세, 2027년 개정법까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '공급가액 1억원·매입 6,000만원이면 납부세액 400만원. 예정고지 160만원과 카드 세액공제를 빼면 2,109,000원입니다.',
  disclaimer:
    '이 글의 세율·한도·기한은 2026년 12월 23일 현재 시행 중인 부가가치세법·국세기본법·조세특례제한법과 2026년 12월 22일 공포된 개정법(법률 제22149호·제22143호) 기준이며 2026-12-23에 확인했습니다. 2027년 1월 1일 시행 개정 내용은 따로 표시했습니다. 계산 결과와 글의 숫자는 참고용으로, 세무·법률 자문이 아닙니다. 매출·매입의 증빙과 공제 가능 여부는 사업장마다 달라 실제 신고 전에는 국세청 홈택스 신고도움자료나 세무사에게 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '부가가치세 확정신고',
    '2026년 2기 부가세',
    '부가세 신고 기간',
    '간이과세자 부가가치세',
    '부가가치세 예정고지',
    '부가가치세 가산세',
    '신용카드 매출세액공제',
    '부가세 계산',
  ],
  relatedGuides: [
    'freelancer-33-refund-2026',
    'income-deduction-vs-tax-credit-2026',
    'year-end-tax-refund-checklist-2026',
  ],
  related: ['vat', 'freelancer-tax', 'brokerage-fee'],
  faq: [
    {
      q: '2026년 2기 부가가치세 신고는 언제까지인가요?',
      a: '2027년 1월 25일(월)까지입니다. 과세기간이 끝난 후 25일 이내이고(부가가치세법 제49조 제1항), 1월 25일이 월요일이라 기한이 밀리지 않습니다(국세기본법 제5조). 개인 일반과세자는 2026년 7~12월 실적을, 간이과세자는 2026년 1~12월 실적을 신고합니다.',
    },
    {
      q: '10월에 예정고지로 낸 세금은 어떻게 처리하나요?',
      a: `확정신고서의 예정고지세액란에 적어 뺍니다. 예정고지액은 직전 과세기간 납부세액의 50%(1,000원 미만 절사)이고, 50만원 미만이면 고지되지 않습니다(부가가치세법 제48조 제3항). 예: 1기 납부세액 ${won(VAT_GEN.priorPeriodTax)}의 50%인 ${won(vatPrepaidOf(VAT_GEN.priorPeriodTax).half)}을 10월에 냈다면 이번 신고에서 그만큼 빼고 냅니다.`,
    },
    {
      q: '간이과세자는 부가세를 얼마 내나요?',
      a: `공급대가 × 업종별 부가가치율 × 10%로 계산합니다(부가가치세법 제63조 제2항). 소매업(15%)으로 공급대가 ${manwon(VAT_SIMPLE.supplyTotal)}이면 ${won(vatSimpleCase().computed)}입니다. 매입 세금계산서 공급대가의 0.5%, 카드 매출의 1.3%, 전자신고 5,000원을 빼면 ${won(vatSimpleCase().final)}이 남습니다. 공급대가가 4,800만원 미만이면 납부의무가 면제되지만 신고는 해야 합니다(제69조 제1항).`,
    },
    {
      q: '부가세 포함 금액에서 공급가액은 어떻게 구하나요?',
      a: `합계금액을 1.1로 나눠 반올림한 금액이 공급가액이고, 부가세는 합계에서 공급가액을 뺀 차액입니다. 합계 ${won(vatTotal(10_000).total)}이면 공급가액 ${won(vatTotal(10_000).supply)}, 부가세 ${won(vatTotal(10_000).vat)}입니다. 합계의 10%를 부가세로 잡으면 11만원짜리 물건의 부가세를 1만 1,000원으로 잘못 계산하게 됩니다. <a href="../../vat/">부가세 계산기</a>에서 바로 확인할 수 있습니다.`,
    },
    {
      q: '세금계산서를 늦게 발급하면 가산세가 얼마인가요?',
      a: '월합계 세금계산서라면 공급일이 속한 달의 다음 달 10일까지 발급할 수 있고, 2026년 12월 공급분은 2027년 1월 11일(월)까지입니다(부가가치세법 제34조 제3항). 이 기한을 넘겨 확정신고기한(1월 25일)까지 발급하면 공급가액의 1%, 확정신고기한까지도 발급하지 않으면 2%가 붙습니다(제60조 제2항). 전자세금계산서 발급명세를 늦게 전송하면 0.3%, 전송하지 않으면 0.5%가 더해집니다.',
    },
    {
      q: '신고 기한을 놓치면 어떻게 되나요?',
      a: '무신고가산세 납부할 세액의 20%(부정행위 40%)에 납부지연가산세 1일 0.022%가 붙습니다(국세기본법 제47조의2·제47조의4). 세무서가 결정·통지하기 전에 기한후신고를 하면 감면받는데, 2027년 1월 1일 시행 개정법(법률 제22143호)부터는 기한 후 1주일 이내 신고하면 무신고가산세의 75%를 감면하고, 1주일 초과 1개월 이내는 50%입니다. 납부할 세액 200만원이면 무신고가산세 40만원 중 1주일 이내 신고 시 10만원만 냅니다.',
    },
    {
      q: '신용카드 매출세액공제 1.3%는 2027년에도 계속되나요?',
      a: '2027년 12월 31일까지 1년 연장됐습니다. 2026년 12월 22일 공포된 부가가치세법 개정(법률 제22149호)으로 제46조 제1항 제3호의 우대 공제율 1.3%와 연 1,000만원 한도가 2027년 공급분까지 유지됩니다. 원래 일몰 뒤에는 기본 공제율 1%·연 500만원으로 돌아갈 예정이었습니다. 2026년 2기 신고(2026년 공급분)에는 이미 1.3%·1,000만원이 적용됩니다.',
    },
  ],
  body: () => {
    const g = vatGeneralCase();
    const s = vatSimpleCase();
    return `
<p class="lead">2026년 2기 부가가치세 확정신고 기한은 <strong>2027년 1월 25일(월)</strong>입니다. 1월 25일이 월요일이라 기한이 밀리지 않습니다(국세기본법 제5조). 개인 일반과세자는 2026년 7~12월 실적을, 간이과세자는 2026년 1~12월 실적을 신고합니다. 세금계산서 매출 8,000만원과 카드 매출 2,200만원, 세금계산서·카드 매입 6,000만원이면 납부세액은 ${won(g.baseTax)}이고, 신용카드 매출세액공제 ${won(g.cardCredit)}과 전자신고 세액공제 ${won(g.eFileCredit)}, 10월 예정고지 ${won(g.prepaid)}을 빼면 실제 낼 세금은 <strong>${won(g.final)}</strong>입니다. 2026년 12월 23일 현재 시행 법령과 같은 달 22일 공포된 개정법을 기준으로, <a href="${UP}vat/">부가세 계산기</a>와 같은 코드로 신고 순서를 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#period">2027년 1월 25일 마감 — 누가 무엇을 신고하나</a></li>
    <li><a href="#convert">공급가액과 부가세 — 11만원이면 부가세는 1만원</a></li>
    <li><a href="#general">일반과세자 계산 5단계 — 매출세액 − 매입세액</a></li>
    <li><a href="#prepaid">예정고지 — 10월에 낸 세액은 기납부세액으로 뺀다</a></li>
    <li><a href="#simple">간이과세자 — 공급대가 × 부가가치율 × 10%</a></li>
    <li><a href="#credit">세액공제 3가지 — 카드 1.3%·전자세금계산서·전자신고</a></li>
    <li><a href="#invoice">세금계산서 기한과 가산세 — 12월분은 1월 11일까지</a></li>
    <li><a href="#late">늦었을 때 — 무신고 20%·납부지연 0.022%·기한후신고</a></li>
    <li><a href="#refund">환급과 2027년부터 달라지는 것</a></li>
    <li><a href="#checklist">신고 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="period">1. 2027년 1월 25일(월) 마감 — 누가 무엇을 신고하나</h2>
<p>부가가치세 과세기간은 1월 1일~6월 30일(제1기)과 7월 1일~12월 31일(제2기) 두 번이고(부가가치세법 제5조 제1항), 사업자는 과세기간이 끝난 후 25일 이내에 확정신고와 납부를 해야 합니다(제49조 제1항). 간이과세자는 1년을 한 과세기간으로 보고 같은 기한에 한 번 신고합니다(제67조 제1항). 그래서 같은 1월 25일이어도 사업자 유형마다 신고 대상 기간이 다릅니다.</p>
${vatPeriodTable()}
<p>2026년 7월 1일에 간이과세자에서 일반과세자로 바뀐 사업자는 7~12월분만 신고합니다(제5조 제4항). 개인 일반과세자는 4월·10월에 예정신고를 하지 않고 예정고지서로 낸 세금이 있으면 이번 신고에서 기납부세액으로 뺍니다. 예정고지서를 받았다고 신고가 면제되지는 않습니다.</p>
<p>홈택스의 미리채움·신고도움자료는 대부분 자동으로 채워지지만 실제 장부와 대조해야 합니다. 10~12월 카드 매출 자료는 2027년 1월 15일경부터 반영됩니다.</p>

<h2 id="convert">2. 공급가액과 부가세 — 11만원이면 부가세는 1만원</h2>
<p>일반과세자의 부가가치세율은 10%입니다(부가가치세법 제30조). 세금계산서와 신고서는 부가세를 뺀 <strong>공급가액</strong>을 기준으로 쓰고, 카드·현금영수증으로 받은 돈은 부가세가 섞인 <strong>합계금액(공급대가)</strong>입니다. 받은 돈은 1.1로 나눠 공급가액으로 바꿉니다.</p>
${vatAddTable()}
<p>자주 하는 실수는 합계금액의 10%를 부가세로 잡는 것입니다. 11만원짜리 물건은 공급가액 10만원 + 부가세 1만원이고, 합계에서 역산할 때는 <strong>11만원 ÷ 1.1 = 10만원</strong>이 먼저입니다. 합계의 10%인 1만 1,000원을 부가세로 계산하면 공급가액이 9만 9,000원이 되어 맞지 않습니다.</p>
${vatReverseTable()}
<p><strong>공급가액만 반올림하고 부가세는 합계에서 공급가액을 뺀 차액</strong>으로 잡는 이유는 1원 때문입니다. 합계 10,000원이면 10,000 ÷ 1.1 = 9,090.9원을 반올림한 공급가액 9,091원이 먼저이고, 부가세는 10,000 − 9,091 = 909원입니다. 두 금액을 각각 반올림해 더하면 1원이 어긋나는 경우가 생깁니다. 면세 대상(기초생활 필수품·의료·교육·도서 등, 제26조)은 이 계산을 하지 않습니다.</p>

<h2 id="general">3. 일반과세자 계산 5단계 — 매출세액 − 매입세액</h2>
<p>일반과세자의 납부세액은 복잡하지 않습니다. ① 매출세액에서 ② 매입세액을 빼고, ③ 경감·공제세액을 빼고, ④ 이미 낸 예정고지세액을 빼고, ⑤ 가산세를 더하는 순서입니다. 2026년 2기의 예시를 끝까지 계산해 보겠습니다.</p>
${vatGeneralStepsTable()}
<p>과세표준 ${won(g.taxBase)}의 매출세액은 ${won(g.outputTax)}, 매입세액은 ${won(g.inputTax)}이라 납부세액은 ${won(g.baseTax)}입니다. 카드 매출세액공제 ${won(g.cardCredit)}, 전자신고 세액공제 ${won(g.eFileCredit)}, 10월 예정고지 ${won(g.prepaid)}을 빼면 <strong>${won(g.final)}</strong>을 1월 25일까지 냅니다.</p>
<div class="callout">
  <strong>계산기가 계산하는 범위</strong>
  <p>이 사이트에서 쓸 수 있는 <a href="${UP}vat/">부가세 계산기</a>는 공급가액·부가가치세·합계금액의 상호 변환만 계산합니다. 위 신고서 계산은 같은 10%·반올림 규칙으로 직접 계산했고, 예정고지·세액공제·간이과세는 계산기에 아직 없습니다. 실제 신고·납부는 홈택스에서 하세요.</p>
</div>
<p>사업용 신용카드 사용분은 <strong>신용카드매출전표등 수령명세서</strong>를 제출해야 매입세액으로 공제됩니다(제38조·제46조 제3항). 반대로 개인 지출, 접대비, 비영업용 승용자동차 유지비, 토지·면세사업 관련 매입, 필요적 기재사항이 빠지거나 사실과 다른 세금계산서는 <strong>공제하지 못합니다</strong>(제39조).</p>

<h2 id="prepaid">4. 예정고지 — 10월에 낸 세액은 기납부세액으로 뺀다</h2>
<p>개인 일반과세자는 예정신고 의무가 없고, 대신 4월과 10월에 <strong>예정고지서</strong>를 받아 세금의 일부를 먼저 냅니다(부가가치세법 제48조 제3항). 금액은 직전 과세기간(6개월) 납부세액의 50%이고, 1,000원 미만 단수는 버립니다. 징수할 금액이 <strong>50만원 미만</strong>이면 고지하지 않습니다.</p>
${vatPrepaidTable()}
<p>2026년 10월 예정고지 납부기한은 10월 25일이 일요일이어서 10월 26일(월)로 밀렸습니다(국세기본법 제5조). 기한 안에 냈으면 확정신고서의 &lsquo;예정고지세액&rsquo;란에 적어 빼고, 내지 않았으면 고지세액의 3%와 납부지연가산세가 붙습니다.</p>
<p>예정고지 대상이어도 사업이 부진하거나 조기환급을 받으려면 예정신고를 할 수 있고, 그렇게 하면 예정고지는 취소됩니다(제48조 제4항). 반대로 간이과세자에서 일반과세자로 바뀐 사업자는 예정고지 대상에서 빠집니다(제48조 제3항 제2호).</p>

<h2 id="simple">5. 간이과세자 — 공급대가 × 부가가치율 × 10%</h2>
<p>간이과세자는 직전 연도 공급대가 합계액이 <strong>1억 400만원 미만</strong>인 개인사업자입니다(부가가치세법 제61조 제1항, 시행령 제109조 제1항). 부동산 임대업과 과세유흥장소는 4,800만원 미만이어야 합니다. 매입·매출 세금계산서를 일일이 맞추는 대신, 공급대가에 업종별 부가가치율과 10%를 곱해 세금을 냅니다(제63조 제2항).</p>
${vatSimpleRateTable()}
<p>업종별 부가가치율은 15~40%이고(시행령 제111조 제2항), 소매·음식점은 매출의 1.5%, 부동산임대·전문서비스는 4.0%로 세 부담이 2.6배 넘게 차이 납니다. 공급대가가 <strong>4,800만원 미만</strong>이면 납부의무가 면제되지만(제69조 제1항) <strong>신고 의무는 남습니다</strong>. 신고를 건너뛰면 무신고 가산세 대상이 되고, 신규·휴업·폐업 사업자는 공급대가를 12개월로 환산해 비교합니다(제69조 제3항).</p>
${vatSimpleStepsTable()}
<p>소매업 간이과세자(15%)가 공급대가 6,000만원을 카드로 받고 매입 세금계산서 2,000만원을 받았다면 계산은 위와 같습니다. 매출세액 ${won(s.computed)}에서 매입 공제 ${won(s.inputCredit)}, 카드 매출세액공제 ${won(s.cardCredit)}, 전자신고 세액공제 ${won(s.eFileCredit)}을 빼면 남는 세금은 <strong>${won(s.final)}</strong>입니다. 간이과세자는 세금계산서를 받은 매입의 공급대가에 0.5%를 곱해 공제하고(제63조 제3항), 의제매입세액공제는 받을 수 없습니다. 공제액 합계가 납부세액을 넘어도 초과분은 환급되지 않습니다(제63조 제6항).</p>
<p>7월 예정부과(직전 과세기간 납부세액의 50%)나 세금계산서 발급에 따른 7월 예정신고로 낸 세액은 확정신고서의 예정부과(신고)세액란에 적어 뺍니다(제66조·제67조 제2항). 예정부과액이 50만원 미만이면 고지되지 않습니다.</p>

<h2 id="credit">6. 세액공제 3가지 — 카드 1.3%·전자세금계산서·전자신고</h2>
<p>납부세액을 직접 줄여 주는 세액공제는 빠뜨리기 쉽습니다. 2026년 2기 확정신고의 대표 공제 세 가지입니다.</p>
${vatCreditTable()}
<p><strong>신용카드 매출세액공제</strong>는 카드·현금영수증으로 결제받은 금액(부가세 포함)의 1.3%이고 연 1,000만원 한도입니다(부가가치세법 제46조 제1항). 법인과 직전 공급가액이 사업장 기준 10억원을 넘는 개인사업자는 빠지고, 주로 소비자를 상대하는 개인사업자(소매·음식점·숙박·미용업 등)와 영수증 발급 간이과세자가 받습니다. 한도는 카드 매출이 연 7억 6,923만원을 넘으면 걸립니다. 공제액이 납부세액을 넘으면 초과분은 공제·환급되지 않습니다(제46조 제2항).</p>
<p>일반과세자가 받은 공제액은 종합소득세 <strong>총수입금액에 산입</strong>되므로(소득세법 집행기준 39-0-7) 5월 종합소득세 신고 때 매출에 더해야 합니다. 간이과세자는 총수입금액에 더하지 않고 필요경비에 산입할 부가가치세를 줄입니다(추계 신고는 예외).</p>
<p><strong>전자세금계산서 발급세액공제</strong>는 직전 연도 공급가액(면세분 포함) 3억원 미만인 개인사업자가 전자세금계산서를 발급·전송하면 건당 200원, 연 100만원까지입니다(제47조 제1항). 2023년 7월 1일 공급분부터 간이과세자도 받을 수 있습니다(제63조 제4항). 전송하지 않으면 공제되지 않고, 신고서와 함께 발급세액공제신고서를 제출해야 합니다.</p>
<p><strong>전자신고 세액공제</strong>는 홈택스에서 직접 전자신고 하면 5,000원입니다(조세특례제한법 제104조의8 제2항, 시행령 제104조의5 제4항). 2026년 2월 27일 시행령 개정으로 1만원에서 5,000원으로 줄었고, 매출·매입이 없는 일반과세자는 받지 못합니다.</p>
<p>음식점업 개인사업자는 면세 농산물 매입의 <strong>의제매입세액공제</strong>도 챙겨야 합니다. 연 매출 4억원(과세표준 2억원) 이하이면 9/109(2028년 12월 31일까지), 넘으면 8/108, 법인 등은 6/106입니다. 면세 농산물 109만원을 샀다면 9만원을 매입세액으로 공제합니다.</p>

<h2 id="invoice">7. 세금계산서 기한과 가산세 — 12월분은 1월 11일까지</h2>
<p>세금계산서는 원칙적으로 공급한 때에 발급하지만, 월합계 세금계산서는 공급일이 속한 달의 다음 달 10일까지 발급할 수 있습니다(부가가치세법 제34조 제3항). 2026년 12월 공급분의 발급기한은 2027년 1월 10일이 일요일이어서 <strong>2027년 1월 11일(월)</strong>까지입니다. 이 날을 넘겨 확정신고기한(1월 25일)까지 발급하면 공급가액의 1%, 확정신고기한까지도 발급하지 않으면 2%가 가산세로 붙습니다(제60조 제2항).</p>
<p>법인사업자와 직전 연도 사업장별 공급가액(면세 포함) 합계가 8,000만원 이상인 개인사업자는 전자세금계산서를 발급해야 합니다(제32조 제2항, 시행령 제68조 제1항). 2026년 공급가액이 8,000만원 이상이면 2027년 7월 1일부터 의무가 시작되고, 한 번 대상이 되면 매출이 줄어도 의무가 이어집니다. 전자세금계산서는 발급일의 다음 날까지 국세청에 전송해야 합니다(제32조 제3항).</p>
${vatPenaltyTable()}
<p>가산세는 세액이 아니라 <strong>공급가액</strong> 기준이라 금액이 커질 수 있습니다. 간이과세자에게도 세금계산서 가산세(지연발급 1%·미발급 2%)가 공급대가 기준으로 부과됩니다(제68조의2).</p>

<h2 id="late">8. 늦었을 때 — 무신고 20%·납부지연 0.022%·기한후신고</h2>
<p>신고기한을 넘기면 국세기본법이 정한 가산세가 붙습니다. 무신고는 납부할 세액의 20%(부정행위 40%), 과소신고는 과소신고 세액의 10%(부정행위 40%)이고, 신고를 했든 안 했든 납부가 늦으면 납부지연가산세가 1일 <strong>0.022%</strong>(연 약 8%) 붙습니다(국세기본법 제47조의2~제47조의4). 납부세액 200만원을 30일 늦게 내면 납부지연가산세만 13,200원입니다.</p>
${vatLateTable()}
<p>기한을 놓쳤어도 세무서가 결정·통지하기 전에 <strong>기한후신고</strong>를 하면 무신고가산세를 감면받습니다(국세기본법 제45조의3·제48조 제2항). 2026년 12월 22일 공포된 국세기본법 개정(법률 제22143호, 2027년 1월 1일 시행)으로 기한 후 <strong>1주일 이내</strong> 신고하면 감면율이 50%에서 75%로 올라갑니다. 2027년 1월 25일 기한을 넘겼다면 2월 1일까지 기한후신고를 해야 75%를 받을 수 있습니다. 신고한 뒤에 빠뜨린 매출을 찾았다면 수정신고로 고치는데, 기한 후 1개월 이내 90%, 3개월 이내 75%, 6개월 이내 50%를 감면받습니다(제48조 제2항 제1호).</p>

<h2 id="refund">9. 환급과 2027년부터 달라지는 것</h2>
<p>매입세액이 매출세액보다 많으면 환급세액이 생깁니다. 확정신고한 사업자는 신고기한이 지난 후 <strong>30일 이내</strong>에 환급받고, 영세율 적용·사업설비 신설·재무구조개선계획 이행 중인 사업자는 <strong>15일 이내</strong>에 조기환급받습니다(부가가치세법 제59조, 시행령 제107조). 조기환급 대상자는 과세기간 최종 3개월 중 매월·매 2개월 단위로 먼저 신고할 수 있고, 신고서에 환급받을 계좌를 적어 두면 됩니다.</p>
<p>2026년 12월 22일 공포되어 2027년 1월 1일 시행되는 부가가치세법 개정(법률 제22149호)으로 몇 가지가 바뀝니다. <strong>신용카드 매출세액공제 우대</strong>(1.3%, 연 1,000만원)의 적용기한이 2027년 12월 31일까지 1년 연장되고, 음식점업 <strong>의제매입세액 우대 공제율</strong>(9/109)은 2028년 12월 31일까지 2년 연장됩니다. 문학관 입장료도 부가세 면세 대상에 추가되고, 소액·특수용 담배의 면세 근거는 삭제됩니다. 세금계산서의 &lsquo;작성 연월일&rsquo;을 &lsquo;공급 연월일&rsquo;로 바꾸는 개정은 2027년 7월 1일부터 시행됩니다. 이번 2026년 2기 신고에는 종전 규정이 그대로 적용됩니다.</p>

<h2 id="checklist">10. 신고 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>신고 유형과 대상 기간 확인</strong>
    <p>개인 일반과세자는 7~12월, 간이과세자는 1~12월입니다. 2026년 중 과세유형이 바뀌었거나 휴업·폐업했다면 기간이 나뉩니다.</p>
  </li>
  <li>
    <strong>매출 누락·중복 대조</strong>
    <p>전자세금계산서·카드·현금영수증·오픈마켓 정산서를 실제 장부와 맞춰 보세요. 카드 매출은 부가세 포함 금액이라 과세표준에는 1.1로 나눈 공급가액을 넣습니다.</p>
  </li>
  <li>
    <strong>공제되지 않는 매입세액 걸러내기</strong>
    <p>개인 지출, 접대비, 비영업용 승용자동차 유지비, 토지, 면세사업 관련 매입은 공제하지 못합니다. 사업용 신용카드는 홈택스에 등록하고 수령명세서를 제출하세요.</p>
  </li>
  <li>
    <strong>예정고지·예정부과세액 빼기</strong>
    <p>10월 예정고지(일반)와 7월 예정부과(간이)로 낸 세액은 기납부세액으로 적어 뺍니다. 50만원 미만은 고지되지 않습니다.</p>
  </li>
  <li>
    <strong>세액공제 빠뜨리지 않기</strong>
    <p>카드·현금영수증 매출의 1.3%(연 1,000만원 한도), 전자세금계산서 건당 200원, 전자신고 5,000원, 음식점 의제매입세액(9/109)을 확인하세요.</p>
  </li>
  <li>
    <strong>세금계산서 발급·전송 기한</strong>
    <p>2026년 12월 공급분 월합계 세금계산서는 2027년 1월 11일(월)까지 발급하고, 전자세금계산서는 발급일 다음 날까지 전송합니다.</p>
  </li>
  <li>
    <strong>2027년 1월 25일(월)까지 납부</strong>
    <p>기한을 넘기면 무신고 20%와 납부지연 0.022%/일이 붙습니다. 늦었더라도 1주일 안에 기한후신고하면 무신고가산세 75%를 감면받습니다(2027.1.1. 시행).</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>공급가액·부가세 변환하기</strong>
    <p>공급가액에서 부가세를 더하거나, 합계금액을 1.1로 나눠 공급가액을 역산합니다. 반올림으로 1원이 어긋나지 않게 처리했습니다.</p>
  </div>
  <a class="btn" href="${UP}vat/">부가세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}vat/">부가세 계산기</a>
  <a href="${UP}freelancer-tax/">프리랜서 원천징수 계산기</a>
  <a href="${UP}brokerage-fee/">부동산 중개수수료 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

/* ── 예적금 이자·이자소득세 가이드 ─────────────────────────────────────
 * 표와 본문 숫자는 전부 computeDeposit(계산기 /deposit/ 과 같은 함수)으로 뽑는다.
 * 원천징수 10원 미만 절사·금융소득 비교과세·ISA·조합예탁금처럼 엔진에 없는
 * 규칙만 아래 헬퍼로 같은 상수(14%·1.4%·기본세율)를 써서 계산한다.
 */
const dep = (o) => computeDeposit({ type: 'deposit', compounding: 'simple', taxFree: false, ...o });
const sav = (o) => computeDeposit({ type: 'savings', compounding: 'simple', taxFree: false, ...o });

/** 실제 원천징수: 소득세 = 이자×14% 10원 미만 절사 → 지방소득세 = 소득세×10% 10원 미만 절사 (국고금관리법 제47조). */
function withhold10(interest) {
  const cut = (n) => Math.floor(n / 10) * 10;
  const incomeTax = cut(interest * 0.14);
  const localTax = cut(incomeTax * 0.1);
  return { incomeTax, localTax, total: incomeTax + localTax, net: interest - incomeTax - localTax };
}

/** 소득세법 제62조 비교과세(소득세만). otherBase = 금융소득을 뺀 다른 종합소득의 과세표준. */
function financialIncomeTax(fin, otherBase = 0) {
  const over = Math.max(0, fin - 20_000_000);
  const method1 = 20_000_000 * 0.14 + progressiveTax(over + otherBase, INCOME_TAX_BRACKETS);
  const method2 = fin * 0.14 + progressiveTax(otherBase, INCOME_TAX_BRACKETS);
  return { method1, method2, final: Math.max(method1, method2), withheld: fin * 0.14 };
}

/** ISA 과세대상 순이익 세금 — 비과세 한도 초과분에만 9% + 지방소득세 0.9% = 9.9%. */
const isaTax = (profit, limit) => Math.round(Math.max(0, profit - limit) * 0.099);

/** 조합등예탁금 세금 — 소득세율 r, 농어촌특별세는 (14% − r) × 10% (농어촌특별세법 제5조 제4항). */
function coopTax(interest, r) {
  const income = Math.round(interest * r);
  const farm = Math.round((interest * 0.14 - income) * 0.1);
  return { income, farm, total: income + farm, net: interest - income - farm };
}

function depRateTable() {
  const rows = [0.025, 0.03, 0.035, 0.04].map((rate) => {
    const r = dep({ amount: 10_000_000, annualRate: rate, months: 12 });
    const inc = Math.round((r.tax * 10) / 11);
    const loc = r.tax - inc;
    return `<tr${rate === 0.035 ? ' class="hl"' : ''}><td class="val">${pct(rate, 1)}</td><td class="val">${num(r.interest)}</td><td class="val">${num(inc)}</td><td class="val">${num(loc)}</td><td class="val"><strong>${num(r.netInterest)}</strong></td><td class="val">${num(r.maturityAmount)}</td><td class="val">${pct(r.effectiveAnnualReturn, 3)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연이율</th><th>세전 이자</th><th>소득세 14%</th><th>지방소득세 1.4%</th><th>세후 이자</th><th>만기 수령액</th><th>세후 연수익률</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 정기예금 1,000만원을 12개월 단리로 맡긴 경우. <a href="${UP}deposit/">예적금 이자 계산기</a>에 같은 값을 넣은 결과입니다. 세후 연수익률은 세후 이자 ÷ 원금(연 환산)으로, 표시금리 × 0.846과 같습니다.</p>`;
}

function depTermTable() {
  const rows = [];
  for (const rate of [0.03, 0.035]) {
    for (const months of [6, 12, 24, 36]) {
      const r = dep({ amount: 10_000_000, annualRate: rate, months });
      rows.push(`<tr${rate === 0.035 && months === 12 ? ' class="hl"' : ''}><td class="val">${pct(rate, 1)}</td><td class="val">${months}개월</td><td class="val">${num(r.interest)}</td><td class="val">${num(r.tax)}</td><td class="val"><strong>${num(r.netInterest)}</strong></td><td class="val">${num(r.maturityAmount)}</td></tr>`);
    }
  }
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연이율</th><th>기간</th><th>세전 이자</th><th>이자소득세 15.4%</th><th>세후 이자</th><th>만기 수령액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 정기예금 1,000만원·단리. 기간이 2배가 되면 이자도 2배가 되지만 세후 연수익률은 2.538%·2.961%로 금리에만 달려 있습니다.</p>`;
}

function savRateTable() {
  const rows = [0.025, 0.03, 0.035, 0.04].map((rate) => {
    const r = sav({ amount: 500_000, annualRate: rate, months: 12 });
    return `<tr${rate === 0.035 ? ' class="hl"' : ''}><td class="val">${pct(rate, 1)}</td><td class="val">${num(r.principal)}</td><td class="val">${num(r.interest)}</td><td class="val">${num(r.tax)}</td><td class="val"><strong>${num(r.netInterest)}</strong></td><td class="val">${num(r.maturityAmount)}</td><td class="val">${pct(r.effectiveAnnualReturn, 3)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연이율</th><th>납입 원금</th><th>세전 이자</th><th>이자소득세 15.4%</th><th>세후 이자</th><th>만기 수령액</th><th>연환산 세후수익률</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월 50만원씩 12개월, 단리(매월 초 납입 가정). 연환산 세후수익률은 세후 이자 ÷ 납입 원금입니다.</p>`;
}

function savVsDepTable() {
  const d = dep({ amount: 6_000_000, annualRate: 0.035, months: 12 });
  const s = sav({ amount: 500_000, annualRate: 0.035, months: 12 });
  const row = (label, r) =>
    `<tr><td>${label}</td><td class="val">${num(r.principal)}</td><td class="val">${num(r.interest)}</td><td class="val">${num(r.tax)}</td><td class="val"><strong>${num(r.netInterest)}</strong></td><td class="val">${pct(r.effectiveAnnualReturn, 3)}</td></tr>`;
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>같은 600만원·연 3.5%·12개월</th><th>납입 원금</th><th>세전 이자</th><th>이자소득세</th><th>세후 이자</th><th>세후 연수익률</th></tr></thead>
  <tbody>
${row('정기예금 — 600만원 한 번에', d)}
${row('정기적금 — 월 50만원 × 12회', s)}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. <a href="${UP}deposit/">예적금 이자 계산기</a>에서 &lsquo;예금&rsquo;과 &lsquo;적금&rsquo;을 각각 골라 같은 금리·기간으로 계산한 값입니다. 세전 이자 차이 ${num(d.interest - s.interest)}원, 세후 차이 ${num(d.netInterest - s.netInterest)}원입니다.</p>`;
}

function withholdTable() {
  const cases = [
    ['정기예금 1,000만원·3.0%·12개월', dep({ amount: 10_000_000, annualRate: 0.03, months: 12 })],
    ['정기적금 월 50만원·3.5%·12개월', sav({ amount: 500_000, annualRate: 0.035, months: 12 })],
    ['정기적금 월 50만원·2.5%·12개월', sav({ amount: 500_000, annualRate: 0.025, months: 12 })],
  ];
  const rows = cases.map(([label, r]) => {
    const t = withhold10(r.interest);
    const diff = r.tax - t.total;
    return `<tr${diff > 0 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${num(r.interest)}</td><td class="val">${num(t.incomeTax)}</td><td class="val">${num(t.localTax)}</td><td class="val"><strong>${num(t.total)}</strong></td><td class="val">${num(r.tax)}</td><td class="val">${diff > 0 ? `${num(diff)}원` : '0원'}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>사례</th><th>세전 이자</th><th>소득세 14%<br>(10원 미만 절사)</th><th>지방소득세 10%<br>(10원 미만 절사)</th><th>실제 세금 합계</th><th>계산기 세금<br>(15.4% 일괄 반올림)</th><th>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 실제 원천징수는 국고금관리법 제47조에 따라 소득세와 지방소득세를 각각 10원 미만 절사합니다. 계산기는 이자 × 15.4%를 원 단위로 반올림해 몇 원~십몇 원 차이가 납니다.</p>`;
}

function financialTaxTable() {
  const fin = 30_000_000;
  const rows = [0, 30_000_000, 50_000_000].map((other) => {
    const t = financialIncomeTax(fin, other);
    return `<tr${other === 50_000_000 ? ' class="hl"' : ''}><td class="val">${other === 0 ? '없음' : eokwon(other)}</td><td class="val">${num(t.method1)}</td><td class="val">${num(t.method2)}</td><td class="val"><strong>${num(t.final)}</strong></td><td class="val">${num(t.withheld)}</td><td class="val"><strong>${t.final - t.withheld > 0 ? num(t.final - t.withheld) : '0'}</strong></td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>다른 종합소득의<br>과세표준</th><th>① 종합과세 방식</th><th>② 분리과세 방식</th><th>적용 산출세액<br>(둘 중 큰 금액)</th><th>이미 원천징수된<br>소득세 (14%)</th><th>5월에 더 내는<br>소득세</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원, 소득세만 표시(지방소득세는 산출세액의 10% 별도). 금융소득 3,000만원·소득세법 제62조 비교과세. 다른 종합소득의 &lsquo;과세표준&rsquo;은 소득공제를 뺀 금액입니다.</p>`;
}

function isaTaxTable() {
  const rows = [2_000_000, 5_000_000, 10_000_000].map((profit) => {
    const gen = Math.round(profit * 0.154);
    const isaG = isaTax(profit, 2_000_000);
    const isaS = isaTax(profit, 4_000_000);
    return `<tr${profit === 5_000_000 ? ' class="hl"' : ''}><td class="val">${manwon(profit)}</td><td class="val">${num(gen)}</td><td class="val"><strong>${num(isaG)}</strong></td><td class="val">${num(isaS)}</td><td class="val">${num(gen - isaG)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>ISA 과세대상 순이익</th><th>일반 계좌 (15.4%)</th><th>ISA 일반형<br>(200만 비과세)</th><th>ISA 서민·농어민형<br>(400만 비과세)</th><th>일반형 절세액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. ISA는 손익통산한 순이익에서 비과세 한도를 뺀 금액에만 9% + 지방소득세 0.9% = 9.9%를 매깁니다. 200만원 비과세는 308,000원, 400만원 비과세는 616,000원을 아끼는 것과 같습니다.</p>`;
}

function coopTable() {
  const interest = dep({ amount: 30_000_000, annualRate: 0.035, months: 12 }).interest;
  const rows = [
    ['일반 예금 (15.4%)', Math.round(interest * 0.14), Math.round(interest * 0.014)],
    ['조합 예탁금 — 2025.12.31.까지 가입', 0, null, 0],
    ['조합 예탁금 — 2026년 가입 (5% + 0.9%)', null, null, 0.05],
    ['조합 예탁금 — 2027년 이후 가입 (9% + 0.5%)', null, null, 0.09],
    ['저소득·조합원 — 2026~2028년 가입 (0% + 1.4%)', null, null, 0],
  ].map(([label, inc, loc, rate]) => {
    if (rate === undefined) {
      return `<tr><td>${label}</td><td class="val">${num(inc)}</td><td class="val">${num(loc)}</td><td class="val">${num(inc + loc)}</td><td class="val"><strong>${num(interest - inc - loc)}</strong></td></tr>`;
    }
    const t = coopTax(interest, rate);
    return `<tr${rate === 0.05 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${num(t.income)}</td><td class="val">${num(t.farm)}</td><td class="val">${num(t.total)}</td><td class="val"><strong>${num(t.net)}</strong></td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>3,000만원·연 3.5%·12개월</th><th>소득세</th><th>농어촌특별세<br>(일반 예금은 지방소득세)</th><th>세금 합계</th><th>세후 이자</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 세전 이자 ${num(interest)}원(계산기 값). 조합등예탁금은 지방소득세가 없고 종합소득에도 합산하지 않습니다(조세특례제한법 제89조의3). 농어촌특별세는 (이자 × 14% − 낸 소득세) × 10%입니다(농어촌특별세법 제5조 제4항). 농어민·저소득 근로자는 농특세도 빠질 수 있습니다.</p>`;
}

const depositGuide = {
  slug: 'deposit-interest-tax-2026',
  category: '금융',
  h1: '예금·적금 이자와 이자소득세 15.4%',
  title:
    '예금·적금 이자 계산과 이자소득세 15.4% — 세후 이자·금융소득 2,000만원·비과세 한도 총정리',
  description:
    '정기예금 1,000만원을 연 3.0%로 12개월 맡기면 세전 이자 300,000원에서 소득세 42,000원과 지방소득세 4,200원을 떼고 253,800원을 받습니다. 같은 600만원을 월 50만원씩 12개월 적금(연 3.5%)으로 넣으면 세전 이자가 210,000원이 아니라 113,750원입니다. 이자소득세 15.4%의 구조, 예금·적금 단리·월복리 계산, 10원 미만 절사, 만기·중도해지 귀속 연도, 금융소득 2,000만원 종합과세, 비과세종합저축 5,000만원, ISA 200만·400만, 상호금융 조합예탁금 5.9%·9.5%, 2027년 생산적금융 ISA까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '예금 1,000만원·3.0%·12개월이면 세후 이자 253,800원. 같은 600만원 적금은 96,232원입니다. 15.4%의 구조와 절세 한도를 정리했습니다.',
  disclaimer:
    '이 글의 세율·한도·제도는 2026년 12월 24일 현재 시행 중인 소득세법·지방세법·조세특례제한법·농어촌특별세법과 2026년 12월 22일 공포된 조세특례제한법 개정(법률 제22152호, 2027년 1월 1일 시행) 기준이며 2026-12-24에 확인했습니다. 예금·적금 금리는 상품마다 다르므로 본문의 2.5~4.0%는 계산 예시입니다. 계산 결과와 글의 숫자는 참고용으로, 세무·법률·투자 자문이 아니며 특정 상품을 권하지 않습니다. 실제 세금과 만기 수령액은 가입한 금융회사의 상품설명서와 약관, 국세청 안내를 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '예금 이자 세금',
    '이자소득세 15.4%',
    '적금 이자 계산',
    '예금 이자 계산',
    '적금 만기 수령액',
    '금융소득종합과세 2000만원',
    '비과세종합저축',
    'ISA 비과세 한도',
  ],
  relatedGuides: [
    'dividend-tax-financial-income-2026',
    'income-deduction-vs-tax-credit-2026',
    'year-end-tax-refund-checklist-2026',
  ],
  related: ['deposit', 'dividend', 'pension-tax'],
  faq: [
    {
      q: '예금 이자 15.4%는 어떻게 계산하나요?',
      a: `이자 전액에 15.4%를 한 번에 곱하는 것이 아니라 두 단계입니다. ① 소득세 = 세전 이자 × 14%(소득세법 제129조 제1항 제1호 라목), ② 지방소득세 = 그 소득세 × 10%(지방세법 제103조의13). 세전 이자 300,000원이면 소득세 ${num(42_000)}원 + 지방소득세 ${num(4_200)}원 = ${num(46_200)}원을 떼고 ${num(253_800)}원을 받습니다. 각 세액은 10원 미만을 버립니다(국고금관리법 제47조).`,
    },
    {
      q: '적금과 예금은 같은 금리인데 왜 이자가 다르나요?',
      a: `예금은 원금 전체가 12개월 내내 이자를 받지만, 적금은 첫 회차만 12개월이고 마지막 회차는 1개월만 이자를 받습니다. 600만원·연 3.5%·12개월이면 예금 세전 이자는 ${num(210_000)}원, 월 50만원 적금은 ${num(113_750)}원으로 ${num(96_250)}원 차이입니다. 세후로는 ${num(177_660)}원과 ${num(96_232)}원, ${num(81_428)}원 차이입니다. 12개월 적금의 세전 실효수익률은 표시금리의 54.2%(6.5÷12)입니다.`,
    },
    {
      q: '이자소득세는 언제 떼나요? 만기 전에 해지하면요?',
      a: '예금·적금 이자는 실제로 지급받는 날 금융회사가 원천징수합니다. 만기 일시지급이면 만기일, 중도해지면 해지일이 수입시기이고 그 날이 속한 해의 소득입니다(소득세법 시행령 제45조 제4호). 중도해지하면 약관이 정한 중도해지이율이 적용돼 약정금리보다 이자가 줄어드는 경우가 대부분입니다. 계약기간을 연장하면 연장일, 이자를 원금에 전입하는 특약이면 전입일이 과세 시점입니다.',
    },
    {
      q: '이자가 연 2,000만원을 넘으면 세금이 얼마나 늘어나요?',
      a: `연간 이자·배당 합계(세전, 비과세·분리과세 제외)가 2,000만원을 넘으면 금융소득종합과세 대상이 되어 다음 해 5월 종합소득세를 신고합니다. 2,000만원까지는 14%를 적용하고 초과분만 다른 종합소득과 합산하며, 두 방식 중 큰 금액을 산출세액으로 합니다(소득세법 제62조). 금융소득 3,000만원에 다른 종합소득 과세표준이 5,000만원이면 소득세는 ${num(11_440_000)}원으로, 원천징수된 ${num(4_200_000)}원을 빼고 5월에 ${num(7_240_000)}원을 더 냅니다(지방소득세 별도).`,
    },
    {
      q: '비과세종합저축은 누가 얼마까지 넣을 수 있나요?',
      a: '65세 이상 기초연금 수급자, 등록 장애인, 독립유공자와 그 유족·가족, 국가유공자 상이자, 기초생활수급자, 고엽제후유의증환자, 5·18민주화운동부상자가 1명당 저축원금 5,000만원까지 가입할 수 있습니다(조세특례제한법 제88조의2, 2028년 12월 31일까지 가입분). 모든 금융회사의 계약금액을 합쳐 5,000만원이고, 만기 뒤 발생하는 이자는 다시 과세됩니다. 5,000만원·연 3.0%면 1년 이자 1,500,000원의 세금 231,000원을 아낍니다.',
    },
    {
      q: 'ISA 비과세 한도는 얼마인가요?',
      a: '계좌 안 손익통산 순이익 기준으로 일반형 200만원, 서민형·농어민형 400만원까지 비과세이고 초과분은 9% + 지방소득세 0.9% = 9.9% 분리과세입니다(조세특례제한법 제91조의18). 서민형은 직전 과세기간 총급여 5,000만원 이하 또는 종합소득금액 3,800만원 이하 등이 요건입니다. 납입은 연 2,000만원·총 1억원까지, 의무가입기간은 3년이며 3년 전 해지하면 비과세 혜택을 추징합니다. 예금·적금도 ISA 안에서 담을 수 있습니다.',
    },
    {
      q: '농협·신협·새마을금고 예탁금은 세금이 더 낮나요?',
      a: '네. 조합등예탁금은 1명당 3,000만원까지 2026년에 가입하면 소득세 5% + 농어촌특별세 0.9% = 5.9%, 2027년 이후 가입하면 9% + 0.5% = 9.5%입니다. 2025년 12월 31일까지 가입분은 소득세 없이 농특세 1.4%만 냅니다. 직전 총급여 7,000만원 이하 등 저소득자나 농협·수협·산림조합 조합원은 2026~2028년 가입분 소득세가 0%(농특세 1.4%)입니다. 한도를 넘는 부분은 일반 예금처럼 15.4%입니다.',
    },
    {
      q: '예금자보호는 얼마까지 되나요?',
      a: '2025년 9월 1일부터 예금자 1명당 한 금융회사에서 원금과 이자를 합쳐 1억원까지 보호됩니다. 은행·저축은행뿐 아니라 농협·수협·신협·새마을금고·산림조합 같은 상호금융도 각 중앙회 기금으로 1억원까지 보호합니다. 같은 금융회사의 여러 계·적금은 합산하고, 다른 금융회사는 각각 1억원입니다. 펀드처럼 운용실적에 따라 지급액이 변하는 상품은 보호되지 않습니다.',
    },
  ],
  body: () => {
    const walk = dep({ amount: 10_000_000, annualRate: 0.03, months: 12 });
    const sav35 = sav({ amount: 500_000, annualRate: 0.035, months: 12 });
    const sav30 = sav({ amount: 500_000, annualRate: 0.03, months: 12 });
    const sameDep = dep({ amount: 6_000_000, annualRate: 0.035, months: 12 });
    const d12s = dep({ amount: 10_000_000, annualRate: 0.035, months: 12 });
    const d12m = dep({ amount: 10_000_000, annualRate: 0.035, months: 12, compounding: 'monthly' });
    const d36s = dep({ amount: 10_000_000, annualRate: 0.035, months: 36 });
    const d36m = dep({ amount: 10_000_000, annualRate: 0.035, months: 36, compounding: 'monthly' });
    const s12m = sav({ amount: 500_000, annualRate: 0.035, months: 12, compounding: 'monthly' });
    const big = dep({ amount: 50_000_000, annualRate: 0.03, months: 12 });
    const big35 = dep({ amount: 50_000_000, annualRate: 0.035, months: 12 });
    const thirty36 = dep({ amount: 30_000_000, annualRate: 0.035, months: 36 });
    const diffS = sameDep.interest - sav35.interest;
    const diffNet = sameDep.netInterest - sav35.netInterest;
    const w113 = withhold10(sav35.interest);
    const w81 = withhold10(sav({ amount: 500_000, annualRate: 0.025, months: 12 }).interest);
    const finFin = financialIncomeTax(30_000_000, 50_000_000);
    return `
<p class="lead">정기예금 1,000만원을 연 3.0%로 12개월 맡기면 세전 이자 <strong>${won(walk.interest)}</strong>에서 소득세 ${won(42_000)}과 지방소득세 ${won(4_200)}을 떼고 <strong>${won(walk.netInterest)}</strong>을 받습니다. 합계 15.4%입니다. 같은 600만원을 월 50만원씩 12개월 적금(연 3.5%)으로 넣으면 세전 이자는 ${num(sameDep.interest)}원이 아니라 <strong>${won(sav35.interest)}</strong>입니다. 매달 넣는 돈마다 이자가 붙는 기간이 다르기 때문입니다. 2026년 12월 24일 현재 시행 중인 소득세법·조세특례제한법과 <a href="${UP}deposit/">예적금 이자 계산기</a>가 같은 코드로 계산한 숫자로, 15.4%의 구조부터 적금의 함정, 금융소득 2,000만원 기준, 비과세·저율과세 상품까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#rate">이자소득세 15.4% = 소득세 14% + 지방소득세 1.4%</a></li>
    <li><a href="#deposit">정기예금 — 단리·월복리, 기간·금리별 세후 이자</a></li>
    <li><a href="#savings">적금 — 같은 3.5%라도 이자가 절반인 이유</a></li>
    <li><a href="#round">10원 미만 절사 — 계산기와 통장이 몇 원 다른 이유</a></li>
    <li><a href="#maturity">만기·중도해지·연장 — 이자를 받는 날이 속한 해의 소득</a></li>
    <li><a href="#limit">금융소득 2,000만원 — 넘으면 종합과세</a></li>
    <li><a href="#nontax">비과세종합저축 — 원금 5,000만원까지 0%</a></li>
    <li><a href="#isa">ISA 200만·400만 비과세와 2027년 생산적금융 ISA</a></li>
    <li><a href="#coop">상호금융 조합예탁금 — 2026년 가입 5.9%</a></li>
    <li><a href="#checklist">만기 전 체크리스트 — 예금자보호 1억원까지</a></li>
  </ol>
</nav>

<h2 id="rate">1. 이자소득세 15.4% = 소득세 14% + 지방소득세 1.4%</h2>
<p>예금·적금 이자에 붙는 &lsquo;이자소득세 15.4%&rsquo;는 한 가지 세금이 아닙니다. <strong>소득세 14%</strong>가 먼저이고(소득세법 제129조 제1항 제1호 라목 &lsquo;그 밖의 이자소득&rsquo;), 그 소득세의 10%인 <strong>개인지방소득세 1.4%</strong>가 특별징수로 따라붙습니다(지방세법 제103조의13). 14% + 1.4% = 15.4%입니다. 은행·저축은행·증권사·상호금융이 이자를 지급할 때 미리 떼어 국가와 지방자치단체에 내므로, 연간 금융소득이 2,000만원 이하라면 따로 신고하거나 환급받을 일이 없습니다.</p>
<p>한국은행 기준금리는 2026년 11월 26일 연 2.50%에서 3.25%로 올랐습니다. 예금 금리는 은행·기간·우대조건마다 달라 아래 표는 2.5~4.0%를 예시로 계산했습니다. 어떤 금리든 세후 수익률은 <strong>표시금리 × 0.846</strong>이라 연 3.0%는 2.538%, 3.5%는 2.961%, 4.0%는 3.384%입니다. 광고의 세전 금리만 비교하면 세금을 뺀 손익을 놓칩니다.</p>
${depRateTable()}
<p>1,000만원·연 3.0%·12개월이면 세전 ${won(walk.interest)} → 소득세 ${won(42_000)} → 지방소득세 ${won(4_200)} → 세후 ${won(walk.netInterest)}, 만기 <strong>${won(walk.maturityAmount)}</strong>입니다. 세금은 이자에만 붙습니다.</p>

<h2 id="deposit">2. 정기예금 — 단리·월복리, 기간·금리별 세후 이자</h2>
<p>목돈을 한 번에 맡기는 정기예금은 대부분 <strong>만기 일시지급 단리</strong>입니다. 세전 이자 = 원금 × 연이율 × 개월 수 ÷ 12로 계산합니다. 기간을 2배로 늘리면 이자도 2배가 되고, 세후 연수익률은 금리와 세율에만 달려 그대로입니다.</p>
${depTermTable()}
<p>원금 3,000만원·연 3.0%·12개월이면 세전 ${won(dep({ amount: 30_000_000, annualRate: 0.03, months: 12 }).interest)}, 세금 ${won(dep({ amount: 30_000_000, annualRate: 0.03, months: 12 }).tax)}, 세후 ${won(dep({ amount: 30_000_000, annualRate: 0.03, months: 12 }).netInterest)}입니다. 5,000만원·연 3.0%면 세전 ${won(big.interest)}, 세금 ${won(big.tax)}, 세후 ${won(big.netInterest)}이고, 이 5,000만원이 <strong>비과세종합저축</strong>이라면 세금 231,000원이 0원이 됩니다(7번). 연 3.5%면 세금은 ${won(big35.tax)}입니다.</p>
<p>이자를 월 단위로 원금에 붙이는 <strong>월복리</strong> 예금은 이자 = 원금 × ((1 + 월이율)<sup>개월</sup> − 1)로 계산합니다. 1,000만원·연 3.5%로 비교하면 12개월은 단리 ${num(d12s.interest)}원 vs 월복리 ${num(d12m.interest)}원(+${num(d12m.interest - d12s.interest)}원), 36개월은 단리 ${num(d36s.interest)}원 vs 월복리 ${num(d36m.interest)}원(+${num(d36m.interest - d36s.interest)}원)입니다. 세후로는 36개월에 ${num(d36m.netInterest)}원 vs ${num(d36s.netInterest)}원으로 차이가 ${num(d36m.netInterest - d36s.netInterest)}원 벌어집니다.</p>

<h2 id="savings">3. 적금 — 같은 3.5%라도 이자가 절반인 이유</h2>
<p>매달 돈을 넣는 적금은 회차마다 예치 기간이 다릅니다. 12개월 적금의 1회차 납입금은 12개월치 이자를, 마지막 회차는 1개월치 이자만 받습니다. 단리 적금의 세전 이자는 <strong>월납입액 × 월이율 × n(n+1)÷2</strong>입니다(1부터 n까지의 합). 월 50만원·연 3.5%·12개월이면 500,000 × (3.5%÷12) × 78 = ${won(sav35.interest)}입니다. 납입 원금 600만원에 3.5%를 곱한 21만원과는 거리가 멉니다.</p>
${savRateTable()}
<p>12개월 적금의 세전 실효수익률은 (12+1)÷(2×12) = <strong>표시금리의 54.17%</strong>입니다. 연 3.5% 적금이면 1.896%이고, 15.4% 세금을 빼면 세후 연수익률은 <strong>${pct(sav35.effectiveAnnualReturn, 3)}</strong>(3.0%면 ${pct(sav30.effectiveAnnualReturn, 3)})에 그칩니다. 은행 앱의 &lsquo;연 3.5%&rsquo;와 통장에 찍히는 이자의 차이는 착시가 아니라 적금의 구조입니다.</p>
${savVsDepTable()}
<p>같은 600만원을 같은 3.5%로 12개월 굴린다면 정기예금 이자가 적금보다 세전 ${num(diffS)}원, 세후 ${num(diffNet)}원 많습니다. 목돈이 이미 있다면 예금이 유리하고, 적금은 목돈이 없어 매달 모아야 할 때 쓰는 도구입니다. 적금 기간을 24개월로 늘리면 3.5% 기준 세후 연환산 수익률은 ${pct(sav({ amount: 500_000, annualRate: 0.035, months: 24 }).effectiveAnnualReturn, 3)}, 36개월은 ${pct(sav({ amount: 500_000, annualRate: 0.035, months: 36 }).effectiveAnnualReturn, 3)}로 오히려 내려갑니다(12개월 ${pct(sav35.effectiveAnnualReturn, 3)}).</p>
<p>적금이 월복리이면 남은 개월만큼 복리로 불어난 합계를 더합니다. 월 50만원·3.5%·12개월이면 단리 ${num(sav35.interest)}원 vs 월복리 ${num(s12m.interest)}원으로 차이는 ${num(s12m.interest - sav35.interest)}원뿐입니다.</p>

<h2 id="round">4. 10원 미만 절사 — 계산기와 통장이 몇 원 다른 이유</h2>
<p>실제 원천징수는 15.4%를 한 번에 곱하지 않습니다. ① 소득세 = 세전 이자 × 14%를 10원 미만 절사하고, ② 지방소득세 = 그 소득세 × 10%를 다시 10원 미만 절사합니다(국고금관리법 제47조). 세전 이자가 113,750원이면 소득세 15,925원 → 15,920원, 지방소득세 1,592원 → 1,590원, 합계 ${num(w113.total)}원, 세후 ${num(w113.net)}원입니다. 81,250원이면 세금 ${num(w81.total)}원, 세후 ${num(w81.net)}원입니다.</p>
${withholdTable()}
<p>이 사이트 계산기는 이자 × 15.4%를 원 단위로 반올림해서 계산합니다. 이자가 30만원·35만원처럼 딱 떨어지면 실제와 같지만, 적금처럼 끝수가 있는 이자에서는 세금이 8원(113,750원)~13원(81,250원) 많게 나옵니다. 은행이 일수로 이자를 계산하면 월 단위 계산과 몇십 원 더 차이가 날 수 있습니다. 소득세 1,000원 미만이면 걷지 않는 소액부징수(소득세법 제86조)도 이자소득에는 적용되지 않습니다.</p>
<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>단리·만기 일시지급, 적금은 매월 초 납입, 일반과세 15.4% 일괄 원 단위 반올림을 가정합니다. 비과세 체크박스는 세금을 0으로 만드는 기능만 하고, ISA 한도·종합과세·중도해지이율·우대금리·일할 계산은 반영하지 않습니다. 실제 금액은 가입한 금융회사의 상품설명서와 만기 해지 예상 조회로 확인하세요.</p>
</div>

<h2 id="maturity">5. 만기·중도해지·연장 — 이자를 받는 날이 속한 해의 소득</h2>
<p>예금·적금 이자의 수입시기는 실제로 이자를 지급받는 날입니다(소득세법 시행령 제45조 제4호). 만기 일시지급 상품이면 만기일, 해지하면 해지일, 계약을 연장하면 연장일, 이자를 원금에 전입하는 특약이면 전입일이 과세 시점입니다. 3,000만원을 연 3.5%로 3년 만기(만기 일시지급)에 맡기면 세전 이자 ${num(thirty36.interest)}원이 3년차 한 해에 몰립니다. 반면 1년마다 이자를 지급받는 상품이면 같은 기간 연 ${num(dep({ amount: 30_000_000, annualRate: 0.035, months: 12 }).interest)}원씩 세 해에 나뉩니다. 세율은 같아도 금융소득 2,000만원 기준(6번)을 넘느냐가 달라집니다.</p>
<p>만기 전에 해지하면 약관이 정한 <strong>중도해지이율</strong>이 적용됩니다. 약정금리보다 낮은 경우가 대부분이고, 이자와 함께 해지일이 속한 해의 소득으로 잡힙니다. 반대로 만기를 앞두고 은행이 자동으로 연장해 버리면 연장일의 이자가 그 해 소득이 되고 다음 기간 금리는 그날의 금리로 다시 정해집니다. 더 높은 금리의 상품이나 비과세 한도가 남아 있다면 만기일 전후로 옮기는 것이 좋습니다.</p>
<p><strong>예금자보호 한도는 2025년 9월 1일부터 1인당 1억원</strong>입니다(그 전 가입분 포함). 한 금융회사에 있는 모든 예·적금의 원금과 소정의 이자를 합쳐 1억원까지 보호하고, 다른 금융회사는 각각 1억원입니다. 은행·저축은행뿐 아니라 농협·수협·신협·새마을금고·산림조합 같은 상호금융도 각 중앙회 기금으로 1억원까지 보호합니다. 펀드·ELS처럼 운용실적에 따라 지급액이 변하는 상품은 보호되지 않으며, 한 금융회사에 1억원을 넘겨 맡기면 초과분은 파산 절차에서 일부만 배당받을 수 있습니다.</p>

<h2 id="limit">6. 금융소득 2,000만원 — 넘으면 종합과세</h2>
<p>이자소득과 배당소득을 합친 금액이 연 <strong>2,000만원 이하</strong>이고 국내에서 원천징수된 소득이면 종합소득과세표준에 합산하지 않습니다(소득세법 제14조 제3항 제6호). 15.4% 원천징수로 과세가 끝나는 &lsquo;분리과세&rsquo;입니다. 기준은 통장에 들어온 세후 금액이 아니라 <strong>세전 이자·배당</strong>이고, 비과세·분리과세 소득은 빼고 셉니다. 부부는 합산하지 않으므로 각자 2,000만원까지 분리과세로 끝납니다. 연 3.0% 예금으로 이자 2,000만원을 채우려면 원금이 약 6억 6,667만원, 3.5%면 약 5억 7,143만원입니다.</p>
<p>합계가 2,000만원을 넘으면 다음 해 5월 1~31일 종합소득세를 신고합니다. 전액을 다른 소득에 얹는 것이 아니라 <strong>2,000만원까지는 14%</strong>, <strong>초과분만 다른 종합소득과 합산</strong>해 기본세율(6~45%)로 계산하고, ① 종합과세 방식과 ② 분리과세 방식 중 큰 금액을 고릅니다(소득세법 제62조 비교과세). 그래서 금융소득 3,000만원도 다른 소득이 없으면 14% 원천징수로 끝나지만 근로소득이 있으면 세금이 크게 늘어납니다.</p>
${financialTaxTable()}
<p>금융소득 3,000만원에 다른 종합소득 과세표준이 5,000만원이면 산출세액은 ${won(finFin.final)}으로, 원천징수된 소득세 ${won(finFin.withheld)}을 빼고 5월에 ${won(finFin.final - finFin.withheld)}을 더 냅니다(지방소득세 별도). 직장가입자는 급여 외 소득이 연 2,000만원을 넘으면 건강보험료(소득월액보험료)도 다음 해에 추가로 붙습니다. 절세 순서는 ① 만기 연도를 나눠 한 해 이자를 2,000만원 아래로 ② 부부 명의로 분산 ③ 비과세종합저축·ISA로 옮기기입니다. 배당까지 포함한 계산은 <a href="${UP}guides/dividend-tax-financial-income-2026/">배당소득세와 금융소득종합과세</a> 글과 <a href="${UP}dividend/">배당금 실수령액 계산기</a>에서 이어서 볼 수 있습니다.</p>

<h2 id="nontax">7. 비과세종합저축 — 원금 5,000만원까지 0%</h2>
<p>조세특례제한법 제88조의2는 다음 중 하나에 해당하는 거주자가 <strong>1명당 저축원금 5,000만원 이하</strong>인 비과세종합저축에 <strong>2028년 12월 31일까지 가입</strong>하면 그 저축에서 생기는 이자·배당에 소득세를 부과하지 않습니다. 대상은 ① 65세 이상 기초연금 수급자 ② 등록 장애인 ③ 독립유공자와 그 유족·가족 ④ 국가유공자 상이자 ⑤ 기초생활수급자 ⑥ 고엽제후유의증환자 ⑦ 5·18민주화운동부상자입니다. &lsquo;65세 이상이면 모두&rsquo;가 아니라 기초연금 수급자여야 한다는 점을 놓치기 쉽습니다.</p>
<p>한도는 이자가 아니라 <strong>저축원금(계약금액)</strong> 기준이고, 모든 금융회사·공제회에 가입한 계약금액을 <strong>합쳐서</strong> 5,000만원입니다(시행령 제82조의2 제2항). 이자가 원금에 전입된 금액은 한도 계산에 넣지 않으며, 일부를 인출하면 저축원금부터 빠져나간 것으로 봅니다. 가입할 때 &lsquo;비과세 적용 신청&rsquo;을 해야 하고, 계약기간이 끝난 뒤 생기는 이자는 다시 과세됩니다(시행령 제82조의2 제5항). 5,000만원을 연 3.0%로 1년 맡기면 이자 1,500,000원의 세금 ${won(big.tax)}을 아끼고, 연 3.5%면 ${won(big35.tax)}을 아낍니다.</p>

<h2 id="isa">8. ISA 200만·400만 비과세와 2027년 생산적금융 ISA</h2>
<p>개인종합자산관리계좌(ISA)는 예금·적금·펀드·국내 상장주식 등을 한 계좌에 담고 <strong>손익통산한 순이익</strong>이 일반형 200만원, 서민형·농어민형 400만원까지 비과세됩니다(조세특례제한법 제91조의18). 초과분은 9% + 지방소득세 0.9% = <strong>9.9% 분리과세</strong>이고 종합소득에 합산되지 않습니다. 1인 1계좌, 계약기간 3년 이상, 납입한도 연 2,000만원·총 1억원(못 채운 연간 한도는 이월)입니다. 서민형은 직전 과세기간 총급여 5,000만원 이하 또는 종합소득금액 3,800만원 이하이어야 하고, 직전 3개 과세기간 중 한 번이라도 금융소득종합과세 대상이었다면 가입할 수 없습니다.</p>
${isaTaxTable()}
<p>200만원 비과세는 15.4%로 내면 308,000원, 400만원은 616,000원의 세금을 아끼는 것과 같습니다. 한도를 넘는 수익도 9.9%로 끝나 일반 계좌보다 유리합니다. 3년 전에 해지하면 비과세받은 세금을 추징하지만, 납입원금 안에서 인출하는 것은 중도해지로 보지 않습니다. 만기 잔액을 연금계좌로 옮기면 추가 세액공제가 붙습니다(<a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>).</p>
<p><strong>2027년에는 생산적금융 ISA가 새로 생깁니다.</strong> 2026년 12월 22일 공포된 조세특례제한법 개정(법률 제22152호, 제91조의29 신설, 2027년 1월 1일 시행)으로 국내 상장주식·국내 주식형 펀드·국민성장펀드·BDC·예탁금 등 <strong>국내 자산</strong>에서 나오는 이자·배당을 한도 없이 비과세합니다. 납입한도는 연 2,000만원·총 2억원이고, 청년형(만 15~34세·총급여 7,500만원 이하 등)은 납입금의 10%(연 200만원 한도)를 소득공제합니다. 다만 <strong>예금·적금은 운용 대상이 아니고</strong> 해외지수 ETF도 담을 수 없으며, 금융소득종합과세자는 가입할 수 없습니다. 계좌 출시는 2027년 하반기로 예고됐습니다.</p>
<p>만 19~34세 청년에게는 <strong>청년미래적금</strong>(2026년 6월 출시, 3년 만기, 월 최대 50만원·연 600만원, 1인 1계좌)도 있습니다. 이자소득이 비과세되고(조세특례제한법 제91조의25, 2028년 12월 31일까지 가입분) 2027년 1월 1일부터 비과세 소득요건이 폐지되며 3차 모집이 2027년 1분기로 예고됐습니다(금융위원회 2026년 12월 3일).</p>

<h2 id="coop">9. 상호금융 조합예탁금 — 2026년 가입 5.9%</h2>
<p>농협·수협·산림조합·신협·새마을금고 같은 상호금융의 조합원·준조합원·계원·회원 예탁금은 <strong>1명당 3,000만원까지</strong>(모든 조합 합산) 일반 예금과 다른 세율이 적용됩니다(조세특례제한법 제89조의3). 세율은 이자가 생긴 해가 아니라 <strong>가입한 해</strong>로 정해집니다. 2025년 12월 31일까지 가입분은 소득세가 비과세이고 농어촌특별세 1.4%만 붙습니다. 2026년에 가입하면 소득세 5% + 농특세 0.9% = <strong>5.9%</strong>, 2027년 1월 1일 이후 가입하면 소득세 9% + 농특세 0.5% = <strong>9.5%</strong>입니다. 지방소득세는 없고 금융소득 2,000만원 합산에서도 빠집니다. 3,000만원을 넘는 부분은 일반 예금처럼 15.4%입니다.</p>
<p>단, 직전 과세기간 총급여 7,000만원 이하(종합소득금액 6,000만원 이하)인 저소득자와 농협·수협·산림조합의 조합원은 <strong>2026~2028년 가입분 소득세가 0%</strong>입니다(같은 조 제2항, 농특세 1.4%만). 소득 기준으로 받으려면 세무서에서 소득확인증명서를 발급받아 조합에 내야 합니다. 2026년 가입이 2027년 가입(9.5%)보다 3.6%포인트 낮습니다.</p>
${coopTable()}
<p>표의 세전 이자 1,050,000원은 3,000만원·3.5%·12개월의 계산기 값이고, 2026년 가입이면 세금 61,950원으로 일반 예금(161,700원)보다 99,750원 적습니다.</p>

<h2 id="checklist">10. 만기 전 체크리스트 — 예금자보호 1억원까지</h2>
<ol class="checklist">
  <li>
    <strong>세전 금리가 아니라 세후 금리로 비교</strong>
    <p>일반과세 예금은 표시금리 × 0.846이 세후 수익률입니다. 적금은 12개월 기준 0.542를 한 번 더 곱합니다(연 3.5% → 세후 약 1.60%).</p>
  </li>
  <li>
    <strong>목돈이면 예금, 매달 모으면 적금</strong>
    <p>같은 600만원·3.5%·12개월이면 예금 세후 이자 177,660원, 적금 96,232원으로 81,428원 차이입니다.</p>
  </li>
  <li>
    <strong>만기 연도와 이자 합계 확인</strong>
    <p>이자는 받는 날이 속한 해의 소득입니다. 3년 만기 일시지급 상품은 이자가 한 해에 몰리므로, 이자·배당 합계가 2,000만원을 넘지 않게 만기를 나누세요. 부부는 각자 2,000만원입니다.</p>
  </li>
  <li>
    <strong>비과세종합저축·ISA 대상인지 먼저 확인</strong>
    <p>기초연금 수급자·장애인 등은 원금 5,000만원까지 비과세종합저축으로 받을 수 있습니다. 총급여 5,000만원 이하라면 ISA 서민형(400만원 비과세)을 고려하세요.</p>
  </li>
  <li>
    <strong>상호금융 예탁금은 가입 시점이 세율</strong>
    <p>저소득자·조합원에 해당하면 소득확인증명서를 준비해 2026~2028년 가입분 0%를 챙기고, 아니면 2026년 가입(5.9%)과 2027년 가입(9.5%)의 차이를 비교하세요.</p>
  </li>
  <li>
    <strong>예금자보호 1억원은 금융회사별</strong>
    <p>한 금융회사의 모든 예·적금 원금과 이자를 합쳐 1억원까지 보호됩니다. 한 곳에 1억원을 넘기지 말고, 상호금융은 각 중앙회 기금 보호라는 점을 확인하세요.</p>
  </li>
  <li>
    <strong>만기일·자동 연장·중도해지이율 확인</strong>
    <p>만기일이 지나면 자동 연장되어 그날 이자가 과세되고 금리가 다시 정해질 수 있습니다. 급한 돈은 만기가 짧은 상품에 넣으세요.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>예금·적금 세후 이자 계산하기</strong>
    <p>예금은 목돈 단리·월복리, 적금은 월 납입액 기준으로 세전 이자→15.4% 세금→세후 이자→만기 수령액까지 한 줄씩 펼쳐 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}deposit/">예적금 이자 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}deposit/">예적금 이자 계산기</a>
  <a href="${UP}dividend/">배당금 실수령액 계산기</a>
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

/* ───────────────────────── 21편: 전월세 전환율 (2026-12-25) ───────────────────────── */

/** 한국은행 기준금리 — 2026년 11월 26일 금융통화위원회에서 3.00% → 3.25%. */
const JEONSE_POLICY_RATE = 3.25;
/** 주택임대차보호법 제7조의2·시행령 제9조: min(연 10%, 기준금리 + 연 2%). */
const JEONSE_CAP_RATE = Math.min(10, JEONSE_POLICY_RATE + 2);
/** 기준금리 결정일과 그날의 기준금리(%) — 상한은 여기에 2%를 더한 값(10% 이하). */
const JEONSE_BASE_HISTORY = [
  ['2024-10-11', 3.25],
  ['2024-11-28', 3.0],
  ['2025-02-25', 2.75],
  ['2025-05-29', 2.5],
  ['2026-07-16', 2.75],
  ['2026-08-27', 3.0],
  ['2026-11-26', 3.25],
];

/** computeJeonse 는 전환율을 소수(0.0525)로 받는다. 표에서는 % 단위로 넘긴다. */
const jeon = (deposit, newDeposit, ratePct) =>
  computeJeonse({ deposit, newDeposit, conversionRate: ratePct / 100 });

function jeonseCapHistoryTable() {
  const rows = JEONSE_BASE_HISTORY.map(([date, base]) => {
    const cap = Math.min(10, base + 2);
    const r = jeon(300_000_000, 100_000_000, cap);
    const last = date === '2026-11-26';
    return `<tr${last ? ' class="hl"' : ''}><td>${date}</td><td class="val">${base.toFixed(2)}%</td><td class="val"><strong>${cap.toFixed(2)}%</strong></td><td class="val">${num(r.monthlyRent)}</td></tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>기준금리 결정일</th><th>한국은행<br>기준금리</th><th>전환율 상한<br>(기준금리+2%)</th><th>전세 3억 → 보증금 1억<br>월세(상한 적용)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 상한 = min(10%, 기준금리 + 2%). 기준금리는 결정일부터 적용됩니다(한국은행 통화정책방향, 주택임대차보호법 제7조의2·시행령 제9조). 월세는 <a href="${UP}jeonse/">전월세 전환 계산기</a>로 계산한 값입니다.</p>`;
}

function jeonseWalkTable() {
  const r = jeon(300_000_000, 100_000_000, JEONSE_CAP_RATE);
  const rows = [
    ['① 월세로 돌리는 보증금', r.convertedAmount, '3억원 − 1억원'],
    ['② 연간 환산액', r.annualRent, '2억원 × 5.25%'],
    ['③ 월세', r.monthlyRent, '연간 환산액 ÷ 12개월'],
    ['연간 월세 총액', r.annualRent, `월세 ${num(r.monthlyRent)}원 × 12`],
  ]
    .map(
      ([label, value, formula]) =>
        `<tr${label === '③ 월세' ? ' class="hl"' : ''}><td>${label}</td><td class="val"><strong>${num(value)}</strong></td><td class="note">${formula}</td></tr>`,
    )
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 전세 3억원을 보증금 1억원과 월세로 바꿀 때, 전환율은 법정 상한 ${JEONSE_CAP_RATE}%를 넣었습니다.</p>`;
}

function jeonseRateTable() {
  const rates = [4.0, 4.5, 5.0, 5.25, 5.5, 6.0, 6.5, 7.0];
  const rows = rates
    .map((rate) => {
      const a = jeon(300_000_000, 100_000_000, rate);
      const b = jeon(500_000_000, 100_000_000, rate);
      const hl = rate === JEONSE_CAP_RATE;
      return `<tr${hl ? ' class="hl"' : ''}><td class="val">${rate === 5.25 ? '5.25' : rate.toFixed(1)}%${hl ? ' (상한)' : ''}</td><td class="val"><strong>${num(a.monthlyRent)}</strong></td><td class="val">${num(a.annualRent)}</td><td class="val">${num(b.monthlyRent)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>전환율</th><th>전세 3억 → 보증금 1억<br>월세 (2억원 전환)</th><th>연간 월세</th><th>전세 5억 → 보증금 1억<br>월세 (4억원 전환)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 소수점 아래는 계산기와 같이 버립니다. 파란 줄이 2026년 12월 25일 현재 법정 상한입니다.</p>`;
}

function jeonseDepositTable() {
  const levels = [0, 50_000_000, 100_000_000, 150_000_000, 200_000_000, 250_000_000];
  const rows = levels
    .map((nd) => {
      const cap = jeon(300_000_000, nd, JEONSE_CAP_RATE);
      const def = jeon(300_000_000, nd, 5.5);
      const diff = def.monthlyRent - cap.monthlyRent;
      return `<tr${nd === 100_000_000 ? ' class="hl"' : ''}><td class="val">${nd === 0 ? '0원 (순수 월세)' : eokwon(nd)}</td><td class="val">${eokwon(cap.convertedAmount)}</td><td class="val"><strong>${num(cap.monthlyRent)}</strong></td><td class="val">${num(def.monthlyRent)}</td><td class="val">${num(diff)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>바꿀 보증금</th><th>월세로 돌리는 금액</th><th>5.25% (상한)<br>월세</th><th>5.5% (계산기 기본)<br>월세</th><th>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 전세 3억원 기준. 보증금을 5,000만원 더 남기면 월세는 218,750원(5,000만원 × 5.25% ÷ 12) 줄어듭니다.</p>`;
}

function jeonseReverseTable() {
  const cases = [500_000, 700_000, 875_000, 1_000_000, 1_200_000];
  const rows = cases
    .map((m) => {
      const cap = Math.round(toDeposit(m, JEONSE_CAP_RATE / 100));
      const def = Math.round(toDeposit(m, 0.055));
      return `<tr${m === 875_000 ? ' class="hl"' : ''}><td class="val">${num(m)}</td><td class="val"><strong>${num(cap)}</strong></td><td class="val">${num(def)}</td><td class="val">${num(cap - def)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>월세</th><th>5.25%로 환산한<br>보증금</th><th>5.5%로 환산한<br>보증금</th><th>차이<br>(5.25%−5.5%)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월세 × 12 ÷ 전환율. 예를 들어 월세 100만원이면 12,000,000 ÷ 0.0525 = 228,571,429원입니다.</p>`;
}

function jeonseCompareTable() {
  const rates = [0.03, 0.035, 0.04, 0.05, 0.0621];
  const rows = rates
    .map((rate) => {
      const d = dep({ amount: 200_000_000, annualRate: rate, months: 12 });
      const perMonth = Math.round(d.netInterest / 12);
      const gap = 875_000 - perMonth;
      const be = rate === 0.0621;
      return `<tr${be ? ' class="hl"' : ''}><td class="val">${(rate * 100).toFixed(2)}%${be ? ' (손익분기)' : ''}</td><td class="val">${pct(d.netInterest / 200_000_000, 3)}</td><td class="val">${num(d.netInterest)}</td><td class="val">${num(perMonth)}</td><td class="val"><strong>${gap > 0 ? '-' : '+'}${num(Math.abs(gap))}</strong></td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>정기예금 금리<br>(세전)</th><th>세후 수익률</th><th>2억원 연 이자<br>(세후)</th><th>월 환산</th><th>월세 875,000원과<br>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2억원을 12개월 단리 정기예금에 넣었을 때 15.4%를 뗀 세후 이자(예적금 이자 계산기와 같은 코드). 예금 금리는 예시입니다.</p>`;
}

function jeonseCreditTable() {
  const cases = [
    [875_000, 10_500_000],
    [1_200_000, 14_400_000],
  ];
  const rows = cases
    .map(([monthly, annual]) => {
      const base26 = Math.min(annual, 10_000_000);
      const base27 = Math.min(annual, 14_000_000);
      return `<tr${monthly === 1_200_000 ? ' class="hl"' : ''}><td class="val">${num(monthly)}원<br>(연 ${num(annual)}원)</td><td class="val">${num(base26 * 0.17)}</td><td class="val">${num(base26 * 0.15)}</td><td class="val"><strong>${num(base27 * 0.17)}</strong></td><td class="val">${num(base27 * 0.15)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>월세</th><th>2026년 지급분<br>17%</th><th>2026년 지급분<br>15%</th><th>2027년 지급분<br>17%</th><th>2027년 지급분<br>15%</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 공제 대상 월세액 한도는 2026년 지급분 연 1,000만원, 2027년 1월 1일 이후 지급분 연 1,400만원입니다(조세특례제한법 제95조의2). 17%는 총급여 5,500만원 이하 또는 2027~2029년 지급분의 청년, 15%는 그 밖의 총급여 8,000만원 이하입니다.</p>`;
}

function hugPremiumTable() {
  const cases = [
    [100_000_000, 0.00097],
    [200_000_000, 0.00102],
    [300_000_000, 0.00107],
    [500_000_000, 0.00107],
  ];
  const rows = cases
    .map(([deposit, rate]) => {
      const fee2y = Math.round(deposit * rate * 2);
      const credit = deposit <= 300_000_000 ? num(fee2y * 0.12) : '해당 없음<br>(보증금 3억 초과)';
      return `<tr${deposit === 300_000_000 ? ' class="hl"' : ''}><td class="val">${eokwon(deposit)}</td><td class="val">${(rate * 100).toFixed(3)}%</td><td class="val"><strong>${num(fee2y)}</strong></td><td class="val">${credit}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>전세보증금</th><th>연 보증료율<br>(아파트·부채비율 70% 이하)</th><th>2년 보증료</th><th>보증료 세액공제<br>(12%, 보증금 3억 이하)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 보증료 = 보증금액 × 보증료율 × 계약기간(일) ÷ 365. HUG 보증료율은 보증금 구간·주택 유형·부채비율에 따라 연 0.097~0.211%입니다. 세액공제는 다른 보장성보험료와 합산해 연 100만원 한도입니다.</p>`;
}

function jeonseLoanTable() {
  const rows = [
    ['2,000만원 이하', 2.7],
    ['2,000만원 초과~4,000만원 이하', 2.9],
    ['4,000만원 초과~6,000만원 이하', 3.2],
    ['6,000만원 초과~7,500만원 이하 (신혼)', 3.5],
  ]
    .map(([label, rate]) => {
      const interest = (120_000_000 * rate) / 100;
      return `<tr${rate === 3.2 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${rate.toFixed(1)}%</td><td class="val"><strong>${num(interest)}</strong></td><td class="val">${num(Math.round(interest / 12))}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>부부합산 연소득</th><th>기본금리<br>(보증금 3억원)</th><th>1억 2,000만원 대출<br>연 이자</th><th>월 이자</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 주택도시기금 버팀목 전세자금대출, 2026년 10월 19일 고시 기준(적용 기간 2026.10.19~2027.9.30). 우대금리는 따로 붙습니다.</p>`;
}

const jeonseGuide = {
  slug: 'jeonse-conversion-rate-2026',
  category: '부동산',
  h1: '전월세 전환율 5.25%, 월세 얼마?',
  title:
    '전월세 전환율 계산 2026 — 기준금리 3.25% 상한 5.25%, 전세→월세 계산·월세 세액공제·전세보증금 반환보증 총정리',
  description:
    '전세 3억원을 보증금 1억원과 월세로 바꾸면 2026년 12월 25일 기준 법정 전환율 상한 5.25%로 월세는 875,000원입니다. 계산기 기본값 5.5%로는 916,666원입니다. 기준금리 3.25%에 연 2%를 더한 상한의 구조와 기준금리 변동 이력, 전환율별·보증금별 월세 표, 상한이 적용되는 갱신 계약과 초과분 반환청구, 전세와 월세의 손익분기, 2026년 1,000만원·2027년 1,400만원 월세 세액공제, HUG 전세보증금 반환보증 7억·90% 규칙과 보증료, 버팀목 전세자금대출 금리, 전월세 신고 30일까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '전세 3억을 보증금 1억으로 바꾸면 상한 5.25%로 월세 875,000원입니다. 기준금리 3.25%가 만든 상한과 손익분기를 정리했습니다.',
  disclaimer:
    '이 글의 법령·금리·요율은 2026년 12월 25일 현재 시행 중인 주택임대차보호법·주택임대차보호법 시행령(대통령령 제36423호, 2026년 7월 1일 시행)·조세특례제한법 제95조의2(법률 제22152호, 2026년 12월 22일 공포)·소득세법 시행령, HUG 전세보증금반환보증 상품안내(2026년 12월 18일 공지), 주택도시기금 버팀목 전세자금대출 고시(2026년 10월 19일 기준)와 한국은행 기준금리(2026년 11월 26일 3.25%)를 기준으로 확인했습니다. 전환율 상한은 기준금리가 바뀌면 함께 바뀌므로 계약 전 한국은행 기준금리와 실제 계약 조건을 다시 확인하세요. 예금·대출 금리는 예시이고, 계산 결과와 글의 숫자는 참고용으로 법률·세무 자문이 아닙니다. 실제 계약·신고·대출은 임대인·중개사·보증기관·국토교통부 주택도시기금포털과 국세청 안내를 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '전월세 전환율',
    '전월세 전환율 계산',
    '전월세 전환율 상한',
    '전세 월세 전환',
    '전세 보증금 월세 계산',
    '월세 세액공제',
    '전세보증금 반환보증',
    '버팀목 전세자금대출',
  ],
  relatedGuides: [
    'deposit-interest-tax-2026',
    'one-house-capital-gains-exemption-2026',
    'apartment-acquisition-tax-2026',
  ],
  related: ['jeonse', 'deposit', 'loan', 'brokerage-fee'],
  faq: [
    {
      q: '전월세 전환율이 뭔가요? 어떻게 계산하나요?',
      a: `전세 보증금의 전부 또는 일부를 월세로 바꿀 때 그 전환되는 금액에 곱하는 연이율입니다. 월세 = (기존 보증금 − 바꿀 보증금) × 전환율 ÷ 12로 계산합니다. 전세 3억원을 보증금 1억원과 월세로 바꾸고 전환율이 5.25%라면 (3억 − 1억) × 5.25% ÷ 12 = ${num(875_000)}원입니다. 2026년 12월 25일 현재 기준금리 3.25%에 2%를 더한 5.25%가 법정 상한입니다.`,
    },
    {
      q: '집주인이 전환율 6%를 요구하는데 합법인가요?',
      a: `갱신 계약이거나 계약 기간 중 보증금을 월세로 바꾸는 것이라면 법정 상한 5.25%를 넘길 수 없습니다(주택임대차보호법 제7조의2). 5.25%를 넘겨 받은 월세는 초과 지급한 차임에 해당해 반환을 청구할 수 있습니다(같은 법 제10조의2). 보증금 1억원 기준으로 6%면 월세 ${num(1_000_000)}원, 5.25%면 ${num(875_000)}원이므로 매달 ${num(125_000)}원, 1년 ${num(1_500_000)}원을 돌려받을 수 있습니다. 처음부터 월세로 새로 계약하는 신규 계약에는 상한이 직접 강제되지 않으므로 상한과 시세를 근거로 협상하세요.`,
    },
    {
      q: '전세와 월세 중 어느 쪽이 유리한가요?',
      a: `돌려받은 보증금으로 얻을 수 있는 세후 수익률을 전환율과 비교합니다. 보증금 2억원을 월세 ${num(875_000)}원(연 ${num(10_500_000)}원)으로 바꾼다면 2억원의 세후 수익률이 5.25%는 되어야 본전입니다. 이자소득세 15.4%를 떼고 나면 세전 예금금리가 5.25% ÷ 0.846 = 6.21%는 되어야 합니다. 현재 3.0~4.0% 예금으로는 세후 2.5~3.4%라 월세 전환이 불리합니다. 반대로 전세자금대출 금리(버팀목 2.5~3.5%)가 전환율보다 낮다면 전세를 유지하는 편이 낫습니다.`,
    },
    {
      q: '전세 보증금을 0원으로 하고 순수 월세로 바꾸면 얼마인가요?',
      a: `전세 3억원 전체를 월세로 돌리면 5.25% 기준 월세 ${num(1_312_500)}원, 연 ${num(15_750_000)}원입니다. 보증금 1억원을 남길 때(${num(875_000)}원)보다 ${num(437_500)}원 많습니다. 계산기에서 '바꿀 보증금'에 0을 넣으면 계산됩니다.`,
    },
    {
      q: '전환율 상한은 왜 바뀌나요?',
      a: '상한은 한국은행 기준금리에 연 2%를 더한 비율(최대 10%)이라 기준금리 결정에 따라 함께 움직입니다. 기준금리가 2.50%이던 2025년 5월부터 2026년 7월까지는 4.50%였고, 2026년 7월 2.75%, 8월 3.00%로 오르면서 4.75%, 5.00%가 됐고, 2026년 11월 26일 3.25%로 인상되면서 5.25%가 됐습니다. 다음 금융통화위원회 결정에 따라 또 달라질 수 있습니다.',
    },
    {
      q: '월세 세액공제는 얼마나 받나요?',
      a: `무주택 세대주(요건을 갖춘 세대원 포함)로서 총급여 8,000만원 이하이면 월세액의 15%, 총급여 5,500만원 이하이면 17%를 세액공제받습니다. 공제 대상 월세액 한도는 2026년에 지급한 월세가 연 1,000만원, 2027년 1월 1일 이후 지급분부터 연 1,400만원입니다. 월세 ${num(875_000)}원(연 ${num(10_500_000)}원)이면 2026년 공제액은 17%에서 ${num(1_700_000)}원, 15%에서 ${num(1_500_000)}원입니다. 임대차계약서 주소와 주민등록 주소가 같아야 합니다(전입신고 필수).`,
    },
    {
      q: '전세보증금 반환보증은 어떤 조건에서 가입하나요?',
      a: 'HUG 기준으로 전세보증금이 수도권 7억원, 그 외 지역 5억원 이하이고, 보증금과 선순위채권의 합이 주택가격의 90% 이내여야 합니다. 전입신고와 확정일자를 갖추고 계약기간이 1년 이상이어야 하며, 잔금지급일과 전입신고일 중 늦은 날부터 계약기간의 1/2이 지나기 전에 신청해야 합니다. 보증료율은 연 0.097~0.211%이고, 보증대상 보증금이 3억원 이하이면 보증료를 보장성보험료 세액공제(12%)로 받을 수 있습니다.',
    },
    {
      q: '전월세 신고는 누가 언제 하나요?',
      a: '보증금 6,000만원 초과 또는 월세 30만원 초과인 주택 임대차 계약은 임대인과 임차인이 계약일부터 30일 이내에 주택 소재지 관할 주민센터나 부동산거래관리시스템(rtms.molit.go.kr)에 공동으로 신고합니다. 계약서를 첨부하면 한 사람만 신고해도 되고, 신고하면 확정일자가 자동으로 부여됩니다. 수도권·광역시·도(군 단위 제외)·세종시·제주특별자치도가 대상이고, 2025년 6월 1일 이후 계약부터 미신고 시 2~30만원, 거짓 신고 시 100만원 이하의 과태료가 부과됩니다.',
    },
  ],
  body: () => {
    const walk = jeon(300_000_000, 100_000_000, JEONSE_CAP_RATE);
    const def = jeon(300_000_000, 100_000_000, 5.5);
    const pure = jeon(300_000_000, 0, JEONSE_CAP_RATE);
    const capDiffMonth = def.monthlyRent - walk.monthlyRent;
    const capDiffYear = capDiffMonth * 12;
    const prevCap = jeon(300_000_000, 100_000_000, 4.5);
    const renCap = jeon(300_000_000 * 1.05, 100_000_000, JEONSE_CAP_RATE);
    const twoEok = dep({ amount: 200_000_000, annualRate: 0.03, months: 12 });
    const loan20 = 200_000_000 * 0.032;
    const credit26 = 10_000_000 * 0.17;
    const credit27 = 10_500_000 * 0.17;
    const hug3 = Math.round(300_000_000 * 0.00107 * 2);
    return `
<p class="lead">전세 3억원을 보증금 1억원과 월세로 바꾸면 2026년 12월 25일 기준 법정 전환율 상한 <strong>${JEONSE_CAP_RATE}%</strong>로 월세는 <strong>${won(walk.monthlyRent)}</strong>입니다. 계산기 기본값 5.5%로 넣으면 ${num(def.monthlyRent)}원으로 한 달에 <strong>${num(capDiffMonth)}원</strong> 더 나옵니다. 상한은 한국은행 기준금리(2026년 11월 26일 3.25%)에 연 2%를 더한 비율이고, 기준금리가 움직이면 함께 바뀝니다. <a href="${UP}jeonse/">전월세 전환 계산기</a>와 같은 코드로 계산한 숫자로, 전환율 상한의 구조부터 전세·월세 손익 비교, 월세 세액공제, 전세보증금 반환보증까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#cap">전환율 상한 5.25% — 기준금리 3.25% + 2%</a></li>
    <li><a href="#steps">전세 3억 → 보증금 1억, 월세 계산 3단계</a></li>
    <li><a href="#rate">전환율별 월세 — 4.0~7.0%</a></li>
    <li><a href="#deposit">보증금을 얼마나 남길까 — 보증금별 월세와 역산</a></li>
    <li><a href="#limit">상한은 언제 적용되나 — 갱신·전환, 초과분 반환청구</a></li>
    <li><a href="#compare">전세 vs 월세 — 2억의 운용수익률, 대출금리와 비교</a></li>
    <li><a href="#credit">월세 세액공제 — 2026년 1,000만, 2027년 1,400만</a></li>
    <li><a href="#hug">전세보증금 반환보증 — 7억·90% 규칙·보증료</a></li>
    <li><a href="#loan">버팀목 전세자금대출 — 2.5~3.5%와 한도</a></li>
    <li><a href="#checklist">계약 전 체크리스트 — 전월세 신고 30일·확정일자</a></li>
  </ol>
</nav>

<h2 id="cap">1. 전환율 상한 5.25% — 기준금리 3.25% + 2%</h2>
<p>전월세 전환율은 전세 보증금의 일부를 월세로 돌릴 때 그 금액에 곱하는 연이율입니다. 법이 상한을 두고 있습니다. 주택임대차보호법 제7조의2는 보증금의 전부 또는 일부를 월세로 전환할 때 ① 은행 대출금리와 지역 경제 여건 등을 고려해 대통령령으로 정한 비율(연 10%, 시행령 제9조 제1항)과 ② 한국은행 기준금리에 연 2%(시행령 제9조 제2항)를 더한 비율 중 낮은 비율을 곱한 월세를 넘을 수 없다고 정합니다. 2026년 12월 25일 현재 기준금리는 3.25%이므로 상한은 3.25% + 2% = <strong>5.25%</strong>입니다. 10%보다 낮으니 5.25%가 적용됩니다.</p>
<p>기준금리는 2026년 11월 26일 금융통화위원회에서 3.00%에서 3.25%로 올랐습니다. 2025년 5월부터 지켜온 2.50%가 2026년 7월 2.75%, 8월 3.00%, 11월 3.25%가 되면서 법정 상한도 4.50% → 4.75% → 5.00% → 5.25%로 따라 올랐습니다. 기준금리가 바뀐 날부터 새 상한이 적용되고, 다음 통화정책방향 결정에 따라 또 달라질 수 있습니다.</p>
${jeonseCapHistoryTable()}
<p>상한이 오르면 임대인이 받을 수 있는 월세도 늘어납니다. 같은 2억원 전환에서 4.50%일 때 ${num(prevCap.monthlyRent)}원이던 월세가 5.25%에서는 ${num(walk.monthlyRent)}원으로 ${num(walk.monthlyRent - prevCap.monthlyRent)}원 늘었습니다. 이 상한은 임대인이 받을 수 있는 최대치일 뿐이고, 실제 전환율은 그보다 낮게 협의할 수 있습니다.</p>

<h2 id="steps">2. 전세 3억 → 보증금 1억, 월세 계산 3단계</h2>
<p>계산은 세 단계입니다. ① 월세로 돌리는 보증금 = 기존 보증금 − 바꿀 보증금 ② 연간 환산액 = ① × 전환율 ③ 월세 = ② ÷ 12. 전세 3억원을 보증금 1억원과 월세로 바꾸면 ① 2억원 ② 2억원 × 5.25% = ${num(walk.annualRent)}원 ③ ${num(walk.annualRent)}원 ÷ 12 = ${num(walk.monthlyRent)}원입니다.</p>
${jeonseWalkTable()}
<p>같은 조건을 계산기 기본값 5.5%로 계산하면 월세가 ${num(def.monthlyRent)}원, 연간 ${num(def.annualRent)}원입니다. 상한 5.25%와 비교하면 한 달 ${num(capDiffMonth)}원, 1년 ${num(capDiffYear)}원을 더 내는 셈입니다. 기본값 5.5%는 예시일 뿐 지금의 법정 상한(${JEONSE_CAP_RATE}%)보다 높으므로, 갱신 전환이라면 전환율 칸을 5.25로 바꿔 넣으세요. 계산기는 원 단위 미만을 버리므로(916,666.67원 → ${num(def.monthlyRent)}원) 몇 원 차이가 납니다.</p>

<h2 id="rate">3. 전환율별 월세 — 4.0~7.0%</h2>
<p>전환율 1%포인트 차이는 2억원 기준 한 달에 16,666원, 4억원 기준 33,333원입니다. 표처럼 전환율을 5.25%에서 6.0%로 올리면 2억원 전환의 월세가 ${num(walk.monthlyRent)}원에서 ${num(jeon(300_000_000, 100_000_000, 6.0).monthlyRent)}원으로 뛰어 연 ${num(jeon(300_000_000, 100_000_000, 6.0).annualRent - walk.annualRent)}원을 더 냅니다. 신규 계약 시장의 실제 전환율은 통계청이 공표하는 지역별 전월세전환율로 확인할 수 있습니다.</p>
${jeonseRateTable()}

<h2 id="deposit">4. 보증금을 얼마나 남길까 — 보증금별 월세와 역산</h2>
<p>보증금을 5,000만원 더 남기면 월세는 5.25% 기준 218,750원 줄어듭니다(5,000만원 × 5.25% ÷ 12). 보증금 1억원을 남길 때와 0원(순수 월세)일 때는 월세가 ${num(walk.monthlyRent)}원과 ${num(pure.monthlyRent)}원으로 ${num(pure.monthlyRent - walk.monthlyRent)}원 차이입니다.</p>
${jeonseDepositTable()}
<p>반대로 &lsquo;월세가 얼마면 보증금을 얼마로 올려야 하나&rsquo;는 월세 × 12 ÷ 전환율로 계산합니다. 월세 100만원이면 5.25%에서 보증금 228,571,428원, 5.5%에서는 218,181,818원입니다. 같은 월세라도 전환율이 낮을수록 보증금으로 바꿀 때 더 많은 금액을 인정받습니다.</p>
${jeonseReverseTable()}

<h2 id="limit">5. 상한은 언제 적용되나 — 갱신·전환, 초과분 반환청구</h2>
<p>법 조문은 &lsquo;보증금의 전부 또는 일부를 월 단위의 차임으로 전환하는 경우&rsquo;에 상한을 둡니다. 전세로 살다가 갱신하면서 보증금 일부를 월세로 돌리거나 계약 기간 중에 전환할 때가 대표적입니다. 갱신 계약이라면 상한을 넘길 수 없고, 넘겨 받은 월세는 초과 지급한 차임에 해당해 반환을 청구할 수 있습니다(주택임대차보호법 제10조의2).</p>
<p>처음부터 보증금과 월세를 정해 새로 계약하는 신규 계약에는 이 상한이 직접 강제되지 않습니다. 다만 시세보다 높은 전환율은 세입자에게 불리하므로 상한과 예금금리·대출금리를 근거로 협상하세요.</p>
<p>계약갱신청구권을 쓰면 구조가 하나 더 얽힙니다. 임차인은 임대차기간이 끝나기 6개월 전부터 2개월 전까지 갱신을 요구할 수 있고, 임대인은 정당한 사유 없이 거절하지 못합니다(제6조의3 제1항). 갱신은 1회, 기간은 2년이며(제2항) 갱신되는 계약은 전 임대차와 같은 조건이 원칙입니다. 차임과 보증금은 제7조 범위에서만 늘릴 수 있는데, 증액 상한은 약정 차임·보증금의 20분의 1(5%)입니다(제7조 제2항). 갱신 시 전세를 월세로 바꾸는 것은 임차인 동의가 있어야 하고, 동의해 전환하면 그때도 제7조의2의 5.25% 상한이 적용됩니다(국토교통부 해설).</p>
<p>통지를 하지 않으면 묵시적으로 갱신됩니다. 임대인이 기간이 끝나기 6개월 전부터 2개월 전까지 갱신 거절이나 조건 변경을 통지하지 않으면 전 계약과 같은 조건으로 2년 연장됩니다(제6조 제1항). 갱신 시점을 앞두고 있다면 이 기간 안에 의사를 남겨 두세요.</p>
<p>예를 들어 보증금 1억원·월세 ${num(walk.monthlyRent)}원(전환율 5.25%) 계약을 갱신하며 월세만 올린다면, 이 계약의 환산보증금은 1억원 + ${num(walk.monthlyRent)}원 × 12 ÷ 5.25% = 3억원입니다. 5% 상한을 적용하면 환산보증금 3억 1,500만원까지, 월세만으로는 ${num(renCap.monthlyRent)}원까지입니다.</p>

<h2 id="compare">6. 전세 vs 월세 — 2억의 운용수익률, 대출금리와 비교</h2>
<p>보증금을 2억원 줄이면 그 돈이 내 손에 돌아오지만 매달 ${num(walk.monthlyRent)}원을 냅니다. 돌려받은 2억원으로 세후 5.25%(연 ${num(walk.annualRent)}원)를 벌면 월세와 맞먹습니다. 이 돈을 정기예금에 넣는다면 이자소득세 15.4%를 뗀 뒤이므로 세전 금리로는 5.25% ÷ 0.846 = <strong>6.21%</strong>는 되어야 합니다.</p>
<p>2026년 12월 현재 시중 정기예금 금리를 3.0~4.0%로 잡으면 세후 수익률은 2.5~3.4%에 그쳐, 월세로 바꾸는 쪽이 매달 수십만 원 불리합니다. 반대로 보증금을 낮춰 받은 목돈을 굴릴 곳이 마땅치 않다면 전세를 유지하는 편이 낫습니다. 예금 이자와 세금 계산은 <a href="${UP}guides/deposit-interest-tax-2026/">예금·적금 이자와 이자소득세</a> 글에서 이어서 볼 수 있습니다.</p>
${jeonseCompareTable()}
<p>전세자금대출을 쓰고 있다면 비교 대상이 대출금리로 바뀝니다. 2026년 10월 19일 고시 기준 버팀목 전세자금대출 금리는 연 2.5~3.5%로 법정 전환율 5.25%보다 낮습니다. 2억원을 3.2%로 빌리고 있다면 연 이자는 ${num(loan20)}원(월 ${num(Math.round(loan20 / 12))}원)으로, 같은 2억원을 월세 ${num(walk.monthlyRent)}원으로 바꾸는 것보다 연 ${num(walk.annualRent - loan20)}원 쌉니다. 다만 버팀목 한도는 수도권 1억 2,000만원이라 2억원 전부를 빌릴 수는 없습니다(9번).</p>
<p>임대인 입장에서도 계산이 같습니다. 보증금 2억원을 월세로 돌려 받는 5.25%는 은행 예금(세전 3%대)보다 높은 수익률입니다. 임대인이 전환을 제안하는 이유이기도 하지만, 그 비용을 세입자가 낸다는 점을 기억하고 협상해야 합니다.</p>

<h2 id="credit">7. 월세 세액공제 — 2026년 1,000만, 2027년 1,400만</h2>
<p>월세를 내는 무주택 근로자는 연말정산에서 월세액의 15~17%를 세액공제받습니다(조세특례제한법 제95조의2). 과세기간 종료일(12월 31일) 현재 무주택 세대의 세대주이고, 총급여 8,000만원 이하(종합소득금액 7,000만원 초과 제외)여야 합니다. 세대주가 다른 주택 관련 공제를 받지 않으면 세대원도 받을 수 있습니다.</p>
<p>공제율은 총급여 5,500만원 이하(종합소득금액 4,500만원 이하) 17%, 5,500만원 초과~8,000만원 이하 15%입니다. 2026년에 지급한 월세의 공제 대상 한도는 연 1,000만원입니다.</p>
<p>2027년 1월 1일 이후 지급하는 월세부터는 한도가 연 1,400만원으로 늘고, 시행령이 정하는 청년은 2027~2029년 지급분에 총급여와 관계없이 17%를 받습니다(2026년 12월 22일 공포, 법률 제22152호 제95조의2). 2027년 1~2월에 하는 2026년 귀속 연말정산에는 종전 한도 1,000만원이 그대로 적용됩니다.</p>
${jeonseCreditTable()}
<p>요건도 확인하세요. 임차 주택이 국민주택규모(85㎡ 이하, 수도권·도시지역 외는 100㎡) 또는 기준시가 4억원 이하이고, 임대차계약서 주소와 주민등록 주소가 같아야 합니다(전입신고 필수). 자녀·손자녀가 3명 이상이면 2026년 1월 1일 지급분부터 100㎡까지 인정됩니다. 2026년 1월 1일 지급분부터는 직장 때문에 따로 사는 맞벌이 배우자도 요건을 갖추면 자기 월세를 공제받을 수 있고, 부부 합산 한도는 1,000만원입니다.</p>
<p>신청은 연말정산 때 회사에 주민등록표등본·임대차계약증서 사본·월세 지급 증빙(계좌이체 내역 등)을 내면 됩니다. 회사에서 빠졌다면 5월 종합소득세 신고 때 반영할 수 있습니다.</p>
<p>세액공제는 산출세액에서 빼는 것이어서 실제 환급액은 결정세액과 이미 낸 세금에 따라 달라집니다. 월세 ${num(walk.monthlyRent)}원·총급여 5,500만원 이하라면 공제액은 2026년 지급분 ${num(credit26)}원(월 ${num(Math.round(credit26 / 12))}원), 2027년 지급분 ${num(credit27)}원(월 ${num(Math.round(credit27 / 12))}원)입니다.</p>

<h2 id="hug">8. 전세보증금 반환보증 — 7억·90% 규칙·보증료</h2>
<p>전세보증금반환보증은 집주인이 보증금을 돌려주지 않으면 보증기관이 대신 돌려주는 보증입니다. HUG(주택도시보증공사) 기준으로 전세보증금이 수도권 7억원, 그 외 지역 5억원 이하이고, 보증금과 선순위채권의 합이 주택가격의 90% 이내여야 합니다. 선순위채권(근저당 등)은 주택가격의 60%를 넘으면 가입할 수 없습니다.</p>
<p>전입신고와 확정일자를 갖추고 실제 거주하며, 계약기간이 1년 이상이어야 합니다. 신청 기한은 잔금지급일과 전입신고일 중 늦은 날부터 계약기간의 1/2이 지나기 전(2년 계약이면 약 1년)입니다. 등기부에 경매·압류·가등기 같은 권리침해가 없어야 하고, 위반건축물(아파트 제외)은 대상이 아닙니다.</p>
${hugPremiumTable()}
<p>보증료 = 보증금액 × 보증료율 × 계약기간(일) ÷ 365이고, 보증료율은 보증금 구간·주택 유형·부채비율에 따라 연 0.097~0.211%입니다. 3억원·아파트·부채비율 70% 이하·2년이면 ${num(hug3)}원입니다. HUG 외에 HF·SGI 등 다른 보증기관도 있으니 조건과 보증료를 비교하세요.</p>
<p>보증을 받으려면 확정일자부 임대차계약서, 전입세대열람내역서, 보증금 지급 서류, 주민등록등본을 준비해 HUG 모바일이나 지사에 신청합니다. 공인중개사가 날인한 계약서가 필요하므로 직거래라면 미리 확인하세요.</p>
<p>연말정산에서 보증료도 챙길 수 있습니다. 보증대상 임차보증금이 3억원 이하이면 보증료를 보장성보험료 세액공제(12%)로 받습니다(소득세법 제59조의4 제1항, 시행령 제118조의4 제2항 제6호). 다른 보장성보험료와 합산해 연 100만원 한도입니다. 보증금이 3억원을 넘으면 공제 대상에서 빠지고, 3억원 아파트의 보증료 ${num(hug3)}원을 그해에 냈다면 공제액은 ${num(hug3 * 0.12)}원입니다.</p>
<div class="callout">
  <strong>HUG가 쓰는 전환율은 법정 상한과 다릅니다</strong>
  <p>반전세(보증금+월세)의 가입 한도를 볼 때 HUG는 월세를 자체 전월세전환율로 보증금으로 환산합니다. 환산 보증금 = 보증금 + (월세 × 12) ÷ 전환율. 2026년 7월 1일 신청분부터 6.5%가 적용되고, HUG 공지(2026년 12월 18일)에 따라 2027년 1월 1일 이후 신규 신청분부터는 6.7%로 오릅니다. 전환율이 오르면 환산 금액은 작아지므로, 경계선 계약은 신청 시점에 따라 가입 여부가 갈릴 수 있습니다.</p>
</div>

<h2 id="loan">9. 버팀목 전세자금대출 — 2.5~3.5%와 한도</h2>
<p>주택도시기금 버팀목 전세자금대출은 부부합산 연소득 5,000만원 이하(2자녀 이상 6,000만원, 신혼가구 7,500만원 이하), 순자산 3.45억원 이하, 무주택 세대주가 대상입니다. 임차보증금의 5% 이상을 지급하고, 전용면적 85㎡ 이하(수도권 외 읍·면 100㎡), 보증금 수도권 3억원·그 외 2억원 이하(신혼·2자녀는 수도권 4억원·그 외 3억원)여야 합니다.</p>
<p>한도는 임차보증금의 70% 이내에서 수도권 1억 2,000만원, 수도권 외 8,000만원입니다. 신혼·2자녀 이상은 80% 이내에서 2억 5,000만원(주택금융신용보증서는 2억 2,200만원), 청년전용은 80% 이내 1억 5,000만원(만 25세 미만 단독세대주 1억 2,000만원)입니다. 금리는 2026년 10월 19일 고시 기준 연 2.5~3.5%(신혼 1.9~3.3%, 청년 2.2~3.3%)이고 소득과 보증금에 따라 달라집니다. 우대금리는 최대 0.5%포인트(기초생활수급자·차상위·한부모 1.0, 다자녀 0.7)입니다.</p>
${jeonseLoanTable()}
<p>3억원 보증금 기준으로 1억 2,000만원을 빌리면 세금이 아니라 이자로 한 달 27~35만원을 냅니다. 같은 조건 전세를 월세로 바꾸면 월세가 87만원대로 올라가므로, 대출 한도 안에서 전세를 유지할 수 있다면 전세가 유리합니다. 다만 집주인이 법인인 경우, 보증금이 기준을 넘는 경우는 추가 심사가 필요하고 실제 한도는 보증금의 70%와 보증기관 심사를 함께 봅니다. 잔금일·전입일 중 빠른 날부터 3개월 안에 신청하세요.</p>

<h2 id="checklist">10. 계약 전 체크리스트 — 전월세 신고 30일·확정일자</h2>
<ol class="checklist">
  <li>
    <strong>갱신인지 신규인지 먼저 가른다</strong>
    <p>갱신하며 전환한다면 상한 5.25%. 이를 넘는 월세는 초과분을 반환청구할 수 있습니다. 신규 계약이면 상한은 강제되지 않으니 시세표를 근거로 협상하세요.</p>
  </li>
  <li>
    <strong>전환율 숫자보다 세후 수익률·대출금리와 비교</strong>
    <p>2억원의 월세가 875,000원이면 세후 수익률 5.25%, 세전 예금금리로 6.21%가 손익분기입니다. 버팀목 대출 2.5~3.5%보다 전환율이 높습니다.</p>
  </li>
  <li>
    <strong>월세 세액공제 요건 확인</strong>
    <p>무주택 세대주, 총급여 8,000만원 이하, 국민주택규모 또는 기준시가 4억원 이하, 계약서 주소와 주민등록 주소 일치(전입신고 필수). 2027년 지급분부터 한도 1,400만원.</p>
  </li>
  <li>
    <strong>전월세 신고 30일 안에</strong>
    <p>보증금 6,000만원 초과 또는 월세 30만원 초과 계약은 계약일부터 30일 안에 임대인·임차인 공동 신고. 계약서를 내면 단독 신고도 되고 확정일자가 자동으로 붙습니다. 미신고 과태료 2~30만원.</p>
  </li>
  <li>
    <strong>전입신고와 확정일자로 대항력·우선변제권 확보</strong>
    <p>인도와 전입신고를 마치면 다음 날부터 대항력이 생기고, 확정일자를 받으면 후순위보다 우선해 보증금을 돌려받을 권리가 생깁니다.</p>
  </li>
  <li>
    <strong>등기부등본과 반환보증 한도 미리 계산</strong>
    <p>근저당(선순위채권)과 선순위 보증금을 확인하세요. HUG는 보증금+선순위채권이 주택가격의 90%를 넘으면 가입되지 않습니다.</p>
  </li>
  <li>
    <strong>보증금을 돌려받지 못하면 임차권등기명령</strong>
    <p>임대차가 끝난 뒤에도 보증금을 반환받지 못하면 임차권등기명령을 신청할 수 있습니다(주택임대차보호법 제3조의3). 전입신고·확정일자와 함께 임대차 신고를 해 두면 기록이 남습니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>전월세 전환 월세 계산하기</strong>
    <p>전세 보증금과 바꿀 보증금, 전환율을 넣으면 월세로 돌리는 보증금 → 연간 환산액 → 월세까지 한 줄씩 펼쳐 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}jeonse/">전월세 전환 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}jeonse/">전월세 전환 계산기</a>
  <a href="${UP}deposit/">예적금 이자 계산기</a>
  <a href="${UP}loan/">대출 이자 계산기</a>
  <a href="${UP}brokerage-fee/">부동산 중개수수료 계산기</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

/* ───────────────────────── 22편: 연금저축·IRP 세액공제 (2026-12-26) ───────────────────────── */

/** 연금계좌세액공제 — 소득세법 제59조의3 (2026년 귀속: 연금저축 600만·합산 900만원, 15%/12%). */
const PEN_LIMIT = PENSION_ACCOUNT_CREDIT;
/** 지방소득세 몫 — 소득세 공제액의 10%(지방세특례제한법 제167조의2). 15% → 16.5%, 12% → 13.2%. */
const PEN_LOCAL = PENSION_CREDIT_META.localRate;

/** 계산기와 같은 엔진을 부른다. incomeType 'earned'는 총급여, 'mixed'는 종합소득금액 기준. */
const pen = (annualIncome, pensionSaving, irp, incomeType = 'earned') =>
  computePensionTax({ annualIncome, incomeType, pensionSaving, irp });

/** 지방소득세까지 더한 세액공제 — 소득세 공제액 + 그 10%. */
const penTotal = (incomeTaxCredit) => incomeTaxCredit + Math.floor(incomeTaxCredit * PEN_LOCAL);

/** ISA 만기 전환 추가 한도 — 전환금액의 10%와 300만원 중 작은 금액. */
function isaExtra(converted) {
  const extra = Math.min(
    Math.floor(converted * PEN_LIMIT.isaConvertExtraRate),
    PEN_LIMIT.isaConvertExtraCap,
  );
  const incomeTax = Math.floor(extra * PEN_LIMIT.highRate);
  return { extra, hi: penTotal(incomeTax), lo: penTotal(Math.floor(extra * PEN_LIMIT.lowRate)) };
}

/** 2027년 1월 1일 이후 청년 퇴직연금계좌 납입분 — 소득 요건 없이 15%. */
function youthIrpCredit(amount) {
  const eligible = Math.min(amount, PEN_LIMIT.totalCap);
  return penTotal(Math.floor(eligible * 0.15));
}

function pensionRateTable() {
  const rows = [
    ['연금저축계좌 단독 한도', '연 600만원', '연금저축에 600만원 넘게 넣은 금액은 없는 것으로 봅니다.'],
    ['연금저축 + 퇴직연금(IRP·DC) 합산', '연 900만원', '연금저축 600만원 + IRP 300만원, IRP 단독 900만원도 됩니다.'],
    ['공제율 — 총급여 5,500만원 이하', pct(PEN_LIMIT.highRate, 0), `지방소득세까지 더하면 ${pct(PEN_LIMIT.highRate * (1 + PEN_LOCAL))}. 종합소득금액 4,500만원 이하도 같은 구간입니다.`],
    ['공제율 — 총급여 5,500만원 초과', pct(PEN_LIMIT.lowRate, 0), `지방소득세까지 더하면 ${pct(PEN_LIMIT.lowRate * (1 + PEN_LOCAL))}.`],
    ['ISA 만기 전환 추가 한도', '전환금액의 10%, 최대 300만원', '기본 한도 900만원 위에 얹어 줍니다(제59조의3 제4항).'],
    ['연간 납입한도', '연 1,800만원', '공제 한도와 다른 값입니다. 900만원을 넘는 납입분은 공제되지 않습니다.'],
  ]
    .map(([a, b, c]) => `<tr><td>${a}</td><td class="val"><strong>${b}</strong></td><td class="note">${c}</td></tr>`)
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>한도·공제율</th><th>설명</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">소득세법 제59조의3(연금계좌세액공제)와 지방세특례제한법 제167조의2, 소득세법 시행령 제40조의2. 2026년 귀속 기준입니다.</p>`;
}

function pensionComboTable() {
  const combos = [
    [9_000_000, 0, '연금저축에만 몰아 넣음'],
    [6_000_000, 0, '연금저축 한도만 채움'],
    [6_000_000, 3_000_000, '한도 채우는 대표 조합'],
    [3_000_000, 6_000_000, 'IRP 비중을 늘림'],
    [0, 9_000_000, 'IRP 단독'],
    [9_000_000, 3_000_000, '한도를 넘겨 넣음'],
  ];
  const rows = combos
    .map(([s, i, label]) => {
      const r = pen(50_000_000, s, i);
      const hl = s === 6_000_000 && i === 3_000_000;
      const more = r.totalRoom > 0 ? `+${num(r.additionalCredit)}` : '—';
      return `<tr${hl ? ' class="hl"' : ''}><td class="val">${s === 0 ? '0원' : manwon(s)}</td><td class="val">${i === 0 ? '0원' : manwon(i)}</td><td>${label}</td><td class="val"><strong>${manwon(r.eligible)}</strong></td><td class="val">${r.excluded > 0 ? manwon(r.excluded) : '—'}</td><td class="val">${num(r.totalCredit)}</td><td class="val">${more}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연금저축</th><th>IRP</th><th>납입 예</th><th>공제 대상</th><th>공제 제외</th><th>세액공제<br>(지방세 포함)</th><th>남은 한도 채우면</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 총급여 5,000만원(공제율 15%, 지방소득세 포함 16.5%) 기준으로 <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>와 같은 함수로 계산했습니다. 남은 한도는 IRP로 채워야 합니다.</p>`;
}

function pensionIncomeTable() {
  const rows = [
    [30_000_000, '5,500만원 이하'],
    [45_000_000, '5,500만원 이하'],
    [50_000_000, '5,500만원 이하'],
    [55_000_000, '경계 — 15% 마지막'],
    [55_000_001, '경계 — 여기서부터 12%'],
    [60_000_000, '5,500만원 초과'],
    [70_000_000, '5,500만원 초과'],
    [80_000_000, '5,500만원 초과'],
    [100_000_000, '5,500만원 초과'],
    [150_000_000, '5,500만원 초과'],
  ];
  const body = rows
    .map(([income, label]) => {
      const full = pen(income, 6_000_000, 3_000_000);
      const savingOnly = pen(income, 9_000_000, 0);
      const hl = income === 55_000_000;
      return `<tr${hl ? ' class="hl"' : ''}><td class="val">${income === 55_000_001 ? '55,000,001원' : won(income)}</td><td class="note">${label}</td><td class="val">${pct(full.rate, 0)}</td><td class="val"><strong>${num(full.totalCredit)}</strong></td><td class="val">${num(savingOnly.totalCredit)}</td><td class="val">${num(full.totalCredit - savingOnly.totalCredit)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>구간</th><th>공제율</th><th>연금저축 600 + IRP 300<br>세액공제(지방세 포함)</th><th>연금저축에만 900<br>세액공제</th><th>차이</th></tr></thead>
  <tbody>
${body}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 근로소득만 있는 경우의 총급여 기준이며, 공제 이전의 결정세액이 충분하다고 가정한 최대치입니다(4번 표에서 한도를 따로 다룹니다).</p>`;
}

function pensionLimitTable() {
  const grosses = [20_000_000, 25_000_000, 30_000_000, 35_000_000, 40_000_000, 50_000_000];
  const fullCredit = Math.floor(9_000_000 * PEN_LIMIT.highRate); // 소득세 몫 1,350,000원
  const rows = grosses
    .map((g) => {
      const before = computeYearEnd({ grossSalary: g, dependents: 1 });
      const after = computeYearEnd({ grossSalary: g, dependents: 1, pensionAccount: 9_000_000 });
      const used = before.determinedTax - after.determinedTax;
      const unused = Math.max(0, fullCredit - used);
      const hl = g === 30_000_000;
      return `<tr${hl ? ' class="hl"' : ''}><td class="val">${eokwon(g)}</td><td class="val">${num(before.computedTax)}</td><td class="val">${num(before.determinedTax)}</td><td class="val"><strong>${num(used)}</strong></td><td class="val">${unused > 0 ? num(unused) : '—'}</td><td class="val">${num(after.determinedTax)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>산출세액</th><th>연금 공제 전<br>결정세액</th><th>900만원 공제 중<br>실제 반영(소득세)</th><th>못 쓰는 금액</th><th>결정세액<br>(연금 공제 후)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 부양가족 본인 1명·신용카드 등 다른 공제 없음·표준세액공제 13만원만 반영한 근로소득자 기준입니다. 900만원 × 15% = ${num(fullCredit)}원(소득세 몫)을 기준으로 했고, 지방소득세 몫 ${num(fullCredit * PEN_LOCAL)}원도 같은 비율로 줄어듭니다.</p>`;
}

function isaConvertTable() {
  const amounts = [10_000_000, 20_000_000, 30_000_000, 50_000_000];
  const rows = amounts
    .map((a) => {
      const r = isaExtra(a);
      const hl = a === 30_000_000;
      return `<tr${hl ? ' class="hl"' : ''}><td class="val">${eokwon(a)}</td><td class="val">${manwon(r.extra)}</td><td class="val"><strong>${num(r.hi)}</strong></td><td class="val">${num(r.lo)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>ISA 만기 잔액 중<br>연금계좌로 옮긴 금액</th><th>늘어나는 한도<br>(10%, 최대 300만원)</th><th>추가 세액공제<br>총급여 5,500만원 이하</th><th>추가 세액공제<br>5,500만원 초과</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 기본 한도 900만원을 이미 채웠다고 가정한 추가분입니다. 만기일부터 60일 안에 옮겨야 하고, 두 해에 걸쳐 옮겨도 추가 한도는 합쳐 300만원입니다.</p>`;
}

function youthIrpTable() {
  const incomes = [55_000_000, 60_000_000, 70_000_000, 80_000_000, 100_000_000];
  const rows = incomes
    .map((inc) => {
      const now = pen(inc, 0, 9_000_000);
      const next900 = youthIrpCredit(9_000_000);
      const next300 = youthIrpCredit(3_000_000);
      const now300 = pen(inc, 0, 3_000_000).totalCredit;
      const hl = inc === 70_000_000;
      return `<tr${hl ? ' class="hl"' : ''}><td class="val">${eokwon(inc)}</td><td class="val">${pct(now.rate, 0)}</td><td class="val">${num(now.totalCredit)}</td><td class="val"><strong>${num(next900)}</strong></td><td class="val">+${num(next900 - now.totalCredit)}</td><td class="val">${num(now300)} → ${num(next300)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>총급여</th><th>2026년<br>공제율</th><th>2026년 IRP 900만<br>세액공제</th><th>2027년 청년 IRP 900만<br>(15%, 지방세 포함)</th><th>늘어나는 금액</th><th>IRP 300만원<br>세액공제</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2027년 1월 1일 이후 퇴직연금계좌 납입분부터 적용됩니다(소득세법 제59조의3, 법률 제22151호, 2026년 12월 22일 공포). 연금저축계좌 납입분은 종전 공제율 그대로이고, 청년의 범위를 정하는 시행령은 2026년 12월 26일 현재 공포되지 않았습니다.</p>`;
}

function pensionPayoutTable() {
  const base = 9_000_000;
  const creditHi = penTotal(Math.floor(base * PEN_LIMIT.highRate)); // 1,485,000
  const creditLo = penTotal(Math.floor(base * PEN_LIMIT.lowRate)); // 1,188,000
  const rows = [
    ['연금수령 — 55세~69세', 0.055, '연금소득세 5% + 지방소득세 0.5%'],
    ['연금수령 — 70세~79세', 0.044, '연금소득세 4% + 지방소득세 0.4%'],
    ['연금수령 — 80세 이상', 0.033, '연금소득세 3% + 지방소득세 0.3%'],
    ['종신계약 연금수령', 0.03, '2026년 1월 1일 연금수령분부터 3% (종전 4%)'],
    ['연금 외 수령(중도해지)', 0.165, '기타소득세 15% + 지방소득세 1.5%'],
  ];
  const body = rows
    .map(([label, rate, note]) => {
      const tax = Math.floor(base * rate);
      const out = rate > 0.1;
      return `<tr${out ? '' : ''}><td>${label}</td><td class="val">${pct(rate)}</td><td class="note">${note}</td><td class="val">${num(tax)}</td><td class="val">${num(creditHi - tax)}</td><td class="val">${num(creditLo - tax)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>받는 방법</th><th>세율</th><th>근거</th><th>세금<br>(900만원)</th><th>5,500만원 이하<br>순이익</th><th>5,500만원 초과<br>순이익</th></tr></thead>
  <tbody>
${body}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 세액공제 받은 납입원금 900만원만 있고 운용수익이 0이라고 가정했습니다. 실제로는 운용수익에도 같은 세율이 붙으므로, 중도해지 쪽 손해가 더 커집니다.</p>`;
}

const pensionGuide = {
  slug: 'pension-account-tax-credit-2026',
  category: '급여·연말정산',
  h1: '연금저축·IRP 세액공제 900만원',
  title:
    '연금저축·IRP 세액공제 2026 — 900만원 채우면 148만 5,000원, 12월 31일 마감·ISA 전환 300만·2027 청년 IRP 총정리',
  description:
    '연금저축 600만원과 IRP 300만원을 2026년 12월 31일까지 넣으면 총급여 5,500만원 이하는 소득세·지방소득세 합쳐 148만 5,000원을 돌려받습니다. 총급여 5,500만원 초과는 118만 8,000원입니다. 연금저축 600만원·합산 900만원의 두 겹 한도, 15%·12% 공제율과 5,500만원 경계, 납입 조합별·총급여별 환급 표, 산출세액 한도, ISA 만기 전환 300만원 추가, 연 1,800만원 납입한도, 연금수령 3.3~5.5%와 중도해지 16.5%, 2027년 1월 1일부터 청년 퇴직연금 15%를 계산기와 같은 코드로 정리했습니다.',
  summary:
    '연금저축·IRP에 900만원 넣으면 12월 31일까지 148만 5,000원을 돌려받습니다. 한도와 공제율을 정리했습니다.',
  disclaimer:
    '이 글의 세법·요율은 2026년 12월 26일 현재 시행 중인 소득세법 제59조의3(연금계좌세액공제)·제61조·제129조, 소득세법 제59조의3 개정법률(법률 제22151호, 2026년 12월 22일 공포, 2027년 1월 1일 시행), 소득세법 시행령 제40조의2·제118조의2, 지방세특례제한법 제167조의2와 국세청 연금계좌 세액공제·연금소득 안내를 기준으로 확인했습니다. 청년의 범위 등 2027년 개정의 세부 요건은 시행령이 공포되면 달라질 수 있습니다. 계산 결과와 글의 숫자는 참고용으로 법률·세무 자문이 아니며, 실제 연말정산·납입·수령은 국세청 안내와 금융회사 약관을 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '연금저축 세액공제',
    'IRP 세액공제',
    '연금계좌 세액공제 900만원',
    '연금저축 600만원',
    '연금저축 IRP 차이',
    'ISA 만기 연금 전환',
    '청년 IRP 세액공제 15%',
    '연금소득세 5.5%',
  ],
  relatedGuides: [
    'income-deduction-vs-tax-credit-2026',
    'severance-retirement-tax-irp-2026',
    'deposit-interest-tax-2026',
  ],
  related: ['pension-tax', 'year-end', 'salary', 'four-insurance'],
  faq: [
    {
      q: '연금저축 600만원, IRP 300만원을 넣으면 얼마 돌려받나요?',
      a: `총급여 5,500만원 이하(종합소득금액 4,500만원 이하)라면 공제 대상 900만원 × 15% = ${num(1_350_000)}원의 소득세에, 그 10%인 지방소득세 ${num(135_000)}원을 더해 <strong>${num(1_485_000)}원</strong>을 돌려받습니다. 총급여가 5,500만원을 넘으면 공제율이 12%로 내려가 소득세 ${num(1_080_000)}원 + 지방소득세 ${num(108_000)}원 = ${num(1_188_000)}원입니다. 다만 이 금액은 최대치이고, 실제로는 그해 결정세액 범위 안에서만 돌려받습니다.`,
    },
    {
      q: '연금저축에 900만원을 넣으면 왜 300만원이 빠지나요?',
      a: `소득세법 제59조의3이 두 단계로 자르기 때문입니다. 먼저 연금저축계좌에 납입한 금액은 연 600만원을 넘으면 그 초과분을 없는 것으로 보고, 그 600만원 이내 금액과 퇴직연금계좌(IRP·DC) 납입액을 합쳐 연 900만원을 넘으면 또 없는 것으로 봅니다. 연금저축에만 900만원을 넣으면 공제 대상은 600만원이라 총급여 5,500만원 이하에서 ${num(990_000)}원, 초과에서 ${num(792_000)}원만 돌려받습니다(지방세 포함). 나머지 300만원은 그해 공제로 되살릴 수 없습니다.`,
    },
    {
      q: '12월 31일이 지나면 2026년 몫은 못 받나요?',
      a: '네. 연금계좌 세액공제는 그해 1월 1일부터 12월 31일까지 계좌에 들어간 돈이 대상입니다. 12월 31일(목요일) 은행 영업시간 안에 입금을 마쳐야 2026년 귀속으로 인정됩니다. 2027년 1월에 넣은 돈은 2027년 귀속으로 넘어가 2028년 초 연말정산에 반영됩니다. 해가 바뀐 뒤에 지난해 몫을 채워 넣는 제도는 없습니다.',
    },
    {
      q: '총급여 5,500만원은 연봉인가요?',
      a: '아닙니다. 식대·차량유지비처럼 비과세로 빠지는 수당을 뺀 금액이 총급여입니다. 비과세 식대가 월 20만원이면 연 240만원을 빼고 총급여 5,500만원이면 연봉은 약 5,740만원입니다. 원천징수영수증의 총급여 칸을 보세요. 사업소득이나 이자·배당이 함께 있으면 총급여 대신 종합소득금액 4,500만원으로 판단합니다.',
    },
    {
      q: '총급여 5,500만원을 조금 넘으면 손해가 큰가요?',
      a: `공제율이 금액이 아니라 사람에게 붙어서, 총급여 55,000,001원이면 900만원 전액에 12%가 적용됩니다. 5,500만원(15%)과 1원 차이로 세액공제가 ${num(1_485_000)}원에서 ${num(1_188_000)}원으로 줄어 ${num(297_000)}원 차이입니다. 다만 그만큼 소득이 늘어난 것이라 연봉을 일부러 줄일 일은 아니고, IRP 납입을 늘려 한도를 채우는 쪽이 현실적입니다.`,
    },
    {
      q: 'ISA 만기 자금을 연금계좌로 옮기면 얼마나 더 받나요?',
      a: `ISA 계약기간이 만료된 날부터 60일 안에 잔액을 연금저축이나 IRP로 옮기면 옮긴 금액의 10%, 최대 300만원만큼 공제 한도가 늘어납니다. 3,000만원을 옮기면 한도가 300만원 늘어 총급여 5,500만원 이하에서는 ${num(495_000)}원, 초과에서는 ${num(396_000)}원을 더 공제받습니다. 5,000만원을 옮겨도 늘어나는 한도는 300만원입니다. 연금계좌에 돈이 들어간 날이 속한 해의 공제로 잡힙니다.`,
    },
    {
      q: '중도에 해지하면 손해가 큰가요?',
      a: `세액공제 받은 납입금과 운용수익을 연금 외로 찾으면 기타소득세 16.5%(지방소득세 포함)가 붙습니다. 총급여 5,500만원 초과 구간에서 900만원으로 ${num(1_188_000)}원을 돌려받은 사람이 900만원을 해지하면 세금이 ${num(1_485_000)}원이라 ${num(297_000)}원 손해이고, 운용수익에도 16.5%가 붙습니다. 15% 구간에서도 돌려받은 ${num(1_485_000)}원을 그대로 토해내고 운용수익만큼 더 손해입니다. IRP는 법정 사유가 아니면 일부 인출도 되지 않습니다.`,
    },
    {
      q: '2027년부터 청년 IRP 세액공제가 15%로 오른다는데요?',
      a: '2026년 12월 22일 공포된 소득세법 개정(법률 제22151호)으로 2027년 1월 1일 이후 퇴직연금계좌(IRP·DC형 본인 추가납입)에 넣는 청년의 납입액은 소득 요건 없이 15%를 공제합니다. 연금저축계좌 납입분은 대상이 아니어서 종전의 15% 또는 12% 그대로입니다. 청년의 범위(정부안은 만 15~34세, 군 복무기간 최대 6년 차감)를 정하는 시행령은 2026년 12월 26일 현재 공포되지 않았고, 2027년 1~2월에 하는 2026년 귀속 연말정산에는 적용되지 않습니다.',
    },
  ],
  body: () => {
    const walk = pen(50_000_000, 6_000_000, 3_000_000);
    const walk70 = pen(70_000_000, 6_000_000, 3_000_000);
    const saving900 = pen(50_000_000, 9_000_000, 0);
    const saving600 = pen(50_000_000, 6_000_000, 0);
    const edgeIn = pen(55_000_000, 6_000_000, 3_000_000);
    const edgeOut = pen(55_000_001, 6_000_000, 3_000_000);
    const mixedIn = pen(45_000_000, 6_000_000, 3_000_000, 'mixed');
    const mixedOut = pen(45_000_001, 6_000_000, 3_000_000, 'mixed');
    const isa30 = isaExtra(30_000_000);
    const lost900 = walk.totalCredit - saving900.totalCredit;
    const edgeGap = edgeIn.totalCredit - edgeOut.totalCredit;
    const noPension30 = computeYearEnd({ grossSalary: 30_000_000, dependents: 1 });
    const withPension30 = computeYearEnd({ grossSalary: 30_000_000, dependents: 1, pensionAccount: 9_000_000 });
    const used30 = noPension30.determinedTax - withPension30.determinedTax;
    return `
<p class="lead">2026년 12월 31일(목요일)까지 연금저축·IRP 계좌에 들어간 돈이 2026년 귀속 세액공제 대상입니다. 총급여 5,500만원 이하인 직장인이 연금저축 600만원과 IRP 300만원을 채우면 소득세 ${num(walk.incomeTaxCredit)}원에 지방소득세 ${num(walk.localTaxCredit)}원을 더해 <strong>${won(walk.totalCredit)}</strong>을 돌려받습니다. 같은 900만원을 연금저축에만 넣으면 300만원이 한도에서 잘려 ${won(saving900.totalCredit)}만 받습니다. <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>와 같은 코드로 계산한 숫자로, 두 겹 한도와 공제율, 12월 31일 마감, ISA 만기 전환, 2027년 청년 IRP까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#structure">연금계좌 세액공제 구조 — 한도 두 겹, 공제율 두 갈래</a></li>
    <li><a href="#combo">900만원 채우는 법 — 연금저축 600 + IRP 300</a></li>
    <li><a href="#income">총급여별 환급액 — 5,500만원 경계에서 29만 7,000원</a></li>
    <li><a href="#limit">결정세액이 작으면 공제가 사라진다</a></li>
    <li><a href="#deadline">12월 31일 마감 — 남은 한도 확인과 입금</a></li>
    <li><a href="#isa">ISA 만기 전환 — 한도 300만원 더 받기</a></li>
    <li><a href="#payin">연 1,800만원 납입한도 — 900만원 넘게 넣으면</a></li>
    <li><a href="#youth">2027년 1월 1일부터 청년 IRP 15%</a></li>
    <li><a href="#payout">찾을 때 세금 — 연금수령 5.5% vs 중도해지 16.5%</a></li>
    <li><a href="#checklist">납입 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="structure">1. 연금계좌 세액공제 구조 — 한도 두 겹, 공제율 두 갈래</h2>
<p>연금계좌 세액공제는 종합소득이 있는 거주자가 연금계좌에 납입한 금액의 12% 또는 15%를 그해 종합소득 산출세액에서 빼 주는 제도입니다(소득세법 제59조의3). 연금계좌는 연금저축계좌와 퇴직연금계좌(IRP·DC형·중소기업 퇴직연금 등)로 나뉘고, <strong>한도가 두 겹</strong>입니다. ① 연금저축계좌에 납입한 금액은 연 600만원을 넘는 부분을 없는 것으로 봅니다. ② 그 600만원 이내 금액과 퇴직연금계좌 납입액을 합해 연 900만원을 넘는 부분도 없는 것으로 봅니다. 그래서 공제의 천장은 연금저축만 쓰면 600만원, IRP를 조금이라도 섞으면 900만원입니다.</p>
<p><strong>공제율은 총급여 5,500만원(근로소득만 있는 경우) 이하이면 15%, 넘으면 12%</strong>입니다. 사업소득이나 이자·배당이 함께 있으면 총급여 대신 종합소득금액 4,500만원을 기준으로 봅니다. 15%는 소득세 몫이고, 소득세 공제액의 10%에 해당하는 개인지방소득세도 함께 줄어 실제로 돌아오는 비율은 <strong>16.5% 또는 13.2%</strong>입니다(지방세특례제한법 제167조의2). 900만원을 채우면 15% 구간은 ${won(walk.totalCredit)}, 12% 구간은 ${won(walk70.totalCredit)}입니다.</p>
${pensionRateTable()}
<p>공제 대상에서 빠지는 돈도 정해져 있습니다. 소득세가 원천징수되지 않은 퇴직소득처럼 과세가 이연된 소득, 다른 연금계좌에서 계약을 옮겨 온 금액, 회사가 DC형에 넣어 주는 사용자부담금은 세액공제 대상 납입액이 아닙니다. 본인이 직접 넣은 돈만 인정되고, 배우자나 부양가족 명의 계좌에 넣은 돈도 내 공제가 아닙니다.</p>

<h2 id="combo">2. 900만원 채우는 법 — 연금저축 600 + IRP 300</h2>
<p>계산기 기본값처럼 연금저축 600만원, IRP 300만원을 넣으면 공제 대상 900만원을 꽉 채워 ${won(walk.totalCredit)}(15% 구간) 또는 ${won(walk70.totalCredit)}(12% 구간)을 돌려받습니다. 반대로 연금저축에 900만원을 몰아 넣으면 연금저축 한도 600만원에서 먼저 잘려 300만원이 공제 대상에서 빠지고, ${won(saving900.totalCredit)}만 받아 <strong>${won(lost900)}</strong>을 버립니다. 600만원만 넣었다면 남은 한도가 300만원이고, 여기에 IRP로 300만원을 더 넣으면 ${won(saving600.additionalCredit)}을 더 돌려받습니다.</p>
${pensionComboTable()}
<p>IRP에만 900만원을 넣어도 900만원 전액이 공제 대상입니다. 연금저축을 이미 600만원 채웠다면 남은 300만원은 연금저축이 아니라 IRP로 넣어야 인정됩니다. 연금저축에 600만원을 넘겨 넣어도 초과분은 공제되지 않으니, 12월에 추가 납입할 때는 <strong>어느 계좌의 한도가 남았는지</strong>부터 확인하세요.</p>
<p>두 계좌의 성격도 다릅니다. 연금저축은 가입 자격에 제한이 없고 필요하면 일부 인출도 되지만, IRP는 퇴직금을 받는 계좌로 법이 정한 사유가 아니면 중도인출이 되지 않고 주식형 펀드·ETF 같은 위험자산에도 투자한도의 70% 제한이 있습니다. 세액공제를 900만원까지 채우려면 IRP가 필요한데, 당장 쓸 돈이라면 IRP에 넣지 말고 55세까지 묶어 둘 수 있는 돈인지 먼저 따져야 합니다.</p>

<h2 id="income">3. 총급여별 환급액 — 5,500만원 경계에서 29만 7,000원</h2>
<p>공제율은 소득 구간에 따라 두 갈래뿐이라, 900만원을 채운 사람의 세액공제는 15% 구간에서 ${won(walk.totalCredit)}, 12% 구간에서 ${won(walk70.totalCredit)}으로 끝입니다. 소득이 아무리 높아도 900만원 한도와 12%가 그대로라 환급액은 늘지 않습니다.</p>
${pensionIncomeTable()}
<p>가장 많이 실수하는 지점이 <strong>총급여 5,500만원 경계</strong>입니다. 총급여 55,000,000원이면 15%로 ${won(edgeIn.totalCredit)}, 1원만 많은 55,000,001원이면 12%로 ${won(edgeOut.totalCredit)}이 되어 ${won(edgeGap)}이 줄어듭니다. 같은 방식으로 사업소득 등이 있는 사람은 종합소득금액 45,000,000원(${won(mixedIn.totalCredit)})과 45,000,001원(${won(mixedOut.totalCredit)}) 사이에서 공제율이 갈립니다. 총급여는 연봉에서 비과세 수당(식대 월 20만원 등)을 뺀 금액이므로, 12월에 원천징수영수증이나 급여명세서의 총급여 누계로 경계에 걸쳐 있는지 확인해 보세요. 경계를 넘더라도 IRP 납입으로 한도까지 채우는 것이 먼저이고, 연봉을 줄이는 것은 답이 아닙니다.</p>

<h2 id="limit">4. 결정세액이 작으면 공제가 사라진다</h2>
<p>세액공제는 산출세액에서 빼는 것이어서, 공제액이 낼 세금보다 크면 넘는 부분은 사라집니다(소득세법 제61조). 연금계좌 세액공제는 다른 감면·세액공제를 적용하고 남은 산출세액까지만 쓸 수 있습니다(같은 조 제3항). 총급여 3,000만원 근로자의 산출세액은 ${num(noPension30.computedTax)}원입니다. 여기서 근로소득세액공제와 표준세액공제 13만원을 빼면 ${num(noPension30.determinedTax)}원이 남아, 900만원을 넣어도 소득세 공제 ${num(walk.incomeTaxCredit)}원 중 ${num(used30)}원만 반영되고 ${num(walk.incomeTaxCredit - used30)}원은 쓰이지 못합니다.</p>
${pensionLimitTable()}
<p>표처럼 총급여 4,000만원부터는 900만원 공제를 다 쓸 수 있습니다. 부양가족이 많거나 카드·월세·의료비 공제를 많이 받는 사람은 결정세액이 먼저 줄어드는 만큼 연금 공제로 쓸 수 있는 몫도 줄어듭니다. 12월에 900만원을 고민 중이라면 회사에서 받은 전달분 원천징수영수증이나 연말정산 예상세액으로 <strong>결정세액</strong>을 먼저 확인하세요.</p>

<h2 id="deadline">5. 12월 31일 마감 — 남은 한도 확인과 입금</h2>
<p>연금계좌 세액공제는 납입 시기를 따지지 않고 2026년 1월 1일부터 12월 31일까지 계좌에 들어간 금액을 전부 인정합니다. 해가 바뀌면 지난해 몫을 채워 넣을 수 없으므로, 올해 남은 한도는 이번 주 안에 넣어야 합니다. 12월 31일은 목요일이라 은행 영업일이고, 증권사·보험사·은행의 이체 마감 시각이 서로 다릅니다. 31일 오후에는 이체가 몰리므로 미리 넣어 두는 편이 안전합니다.</p>
<p>기준은 <strong>계좌에 입금된 날</strong>입니다. 연금저축펀드나 IRP에서 ETF를 아직 매수하지 않아도 계좌에 돈이 들어갔으면 그해 납입액으로 잡힙니다. 반대로 30일에 이체를 걸었는데 1월 2일에 입금됐다면 2027년 귀속입니다. 연금저축·IRP는 비대면으로도 개설되지만, 계좌 개설과 계좌 이체가 12월 말에 막히는 경우가 있으니 아직 계좌가 없다면 오늘 안에 개설부터 하세요.</p>
<p>그 밖에 놓치기 쉬운 규칙이 셋입니다. ① 본인이 납입한 금액만 인정됩니다. ② 연금저축을 중도 해지한 해에는 그 해 납입액을 공제받을 수 없습니다(국세청 안내). ③ 2000년 이전에 가입한 개인연금저축(소득공제 방식)은 연금저축계좌 세액공제와 다른 상품이라 합쳐서 계산하면 안 됩니다. 납입 후에는 금융회사에서 발급한 납입증명서를 받아 두고, 연말정산 때 회사에 &lsquo;연금·저축 등 소득·세액공제 명세서&rsquo;를 제출하세요. 프리랜서는 2027년 5월 종합소득세 신고 때 종합소득금액 4,500만원 기준으로 같은 공제를 받습니다.</p>

<h2 id="isa">6. ISA 만기 전환 — 한도 300만원 더 받기</h2>
<p>ISA(개인종합자산관리계좌)의 계약기간이 만료된 날부터 <strong>60일 안에</strong> 잔액의 전부 또는 일부를 연금저축이나 IRP로 옮기면, 옮긴 금액의 10%와 300만원 중 작은 금액만큼 그해 세액공제 한도가 늘어납니다(소득세법 제59조의3 제3·4항, 시행령 제118조의2). 이 전환금액은 900만원 기본 한도 위에 더해지므로, 900만원을 채운 사람이 3,000만원을 옮기면 공제 대상이 1,200만원까지 늘어 <strong>${won(isa30.hi)}</strong>(15% 구간) 또는 ${won(isa30.lo)}(12% 구간)을 더 돌려받습니다.</p>
${isaConvertTable()}
<p>전환금액 자체가 그해 연금계좌 납입액에도 포함되므로, 새로 돈을 넣지 않고 ISA 잔액만 옮겨 기본 한도를 채울 수도 있습니다. 다만 연금저축의 600만원 상한은 그대로 남습니다. 3,000만원을 연금저축으로만 옮기면 기본 600만원 + 추가 300만원 = 900만원까지만 인정되고, IRP로 옮기면 900만원 + 300만원 = 1,200만원까지 인정됩니다. 만기가 연말이라 60일이 다음 해로 넘어가면 두 해에 걸쳐 나눠 옮길 수 있지만, 두 해를 합친 추가 한도는 300만원입니다.</p>
<p>2027년 1월 1일부터는 생산적금융 ISA(조세특례제한법 제91조의29)의 만기 잔액도 전환금액에 포함되고, 추가 한도 300만원에서 직전 2개 과세기간에 이미 적용받은 금액을 빼도록 바뀝니다(2026년 12월 22일 공포, 법률 제22151호). 이 사이트 계산기는 ISA 전환과 생산적금융 ISA를 반영하지 않으므로, 전환금액은 위 표처럼 직접 계산해 더해야 합니다.</p>

<h2 id="payin">7. 연 1,800만원 납입한도 — 900만원 넘게 넣으면</h2>
<p>세액공제 한도 900만원과 별개로 <strong>연간 납입한도는 1,800만원</strong>입니다(소득세법 시행령 제40조의2). 연금저축과 IRP를 합쳐 1,800만원까지 넣을 수 있고, 900만원을 넘는 납입분은 세액공제 대상에서 빠집니다. 이 초과분은 세금이 미뤄진 &lsquo;과세제외금액&rsquo;으로 계좌에 남아, 55세 이후 연금으로 받을 때도 과세 대상 소득금액보다 먼저 꺼내져 세금이 붙지 않습니다. 그해에 공제를 못 받았다고 해서 돈이 사라지는 것은 아닙니다.</p>
<p>ISA 만기 전환금액과 1주택 고령 가구의 연금주택(주택 차액 1억원 한도) 납입금은 이 1,800만원 한도와 별도로 넣을 수 있습니다. 반대로 연금수령을 개시한 뒤에는 연금보험료를 납입할 수 없으므로, 55세 이후에도 세액공제를 받고 싶다면 연금수령 개시 신청 시점을 미루는 편이 낫습니다.</p>

<h2 id="youth">8. 2027년 1월 1일부터 청년 IRP 15%</h2>
<p>2026년 12월 22일 공포된 소득세법 개정(법률 제22151호, 2027년 1월 1일 시행)으로 <strong>청년이 퇴직연금계좌(IRP·DC형 본인 추가납입)에 넣는 금액은 소득 요건 없이 15%</strong>를 공제받습니다. 지금은 총급여 5,500만원을 넘으면 12%로 내려가지만, 2027년 1월 1일 이후 납입분부터는 청년이면 소득과 관계없이 15%(지방소득세 포함 16.5%)입니다. 다만 적용 대상은 퇴직연금계좌 납입액에 한정되고, <strong>연금저축계좌 납입분은 청년 우대에서 빠집니다.</strong></p>
${youthIrpTable()}
<p>두 가지를 구분하세요. ① 2026년 12월 31일까지 넣은 돈에는 종전 공제율이 그대로 적용되고, 2027년 1~2월에 하는 2026년 귀속 연말정산에도 청년 15%는 해당되지 않습니다. 개정은 2027년 1월 1일 이후 납입분부터라 2028년 초 연말정산에서 처음 반영됩니다. ② 청년의 범위는 법이 대통령령에 맡겼고 2026년 12월 26일 현재 시행령이 공포되지 않았습니다. 기획재정부 세제개편안 문답자료는 만 15~34세에 군 복무기간을 최대 6년 차감한다고 설명했지만, 나이 계산 기준일과 증빙은 시행령을 확인해야 합니다.</p>

<h2 id="payout">9. 찾을 때 세금 — 연금수령 5.5% vs 중도해지 16.5%</h2>
<p>세액공제는 세금을 미루는 혜택입니다. 연금수령 요건을 갖춰 받으면 <strong>연금소득세 3.3~5.5%</strong>(지방소득세 포함)로 끝나고, 연금 외로 찾으면 <strong>기타소득세 16.5%</strong>가 붙습니다. 연금수령은 ① 가입자가 55세 이후 연금수령 개시를 신청하고 ② 계좌 가입일부터 5년이 지났으며 ③ 연금수령 한도 안에서 인출하는 경우를 말합니다(시행령 제40조의2). 한도는 &lsquo;계좌 평가액 ÷ (11 − 연금수령 연차) × 120%&rsquo;이고 11년차부터는 한도가 없습니다.</p>
${pensionPayoutTable()}
<p>세율은 나이가 들수록 내려갑니다. 70세 미만은 5.5%, 70~79세는 4.4%, 80세 이상은 3.3%이고, 사망할 때까지 해지 없이 받는 종신계약 연금은 2026년 1월 1일 연금수령분부터 3%입니다(종전 4%). 세액공제 받은 연금저축·IRP에서 나오는 사적연금이 연 1,500만원을 넘으면 종합과세 대상이 되거나 15% 분리과세를 선택하게 되니, 큰 금액을 한 해에 몰아 받지 않는 편이 좋습니다.</p>
<p>중도해지는 세율 차이만으로도 손해입니다. 총급여 5,500만원 초과 구간에서 900만원으로 ${won(walk70.totalCredit)}을 돌려받은 사람이 그 900만원을 해지하면 기타소득세가 ${won(1_485_000)}이라 ${won(297_000)} 손해이고, 운용수익에도 16.5%가 붙습니다. 6개월 이상 요양, 개인회생·파산, 천재지변 같은 법정 사유로 인출하면 기타소득세 대신 연금소득세 3.3~5.5%를 적용받습니다(근로자퇴직급여 보장법 시행령 제2조). IRP는 이 밖에 무주택자의 주택 구입·전세보증금 마련도 인출 사유가 되지만, 그 경우에도 기타소득세 16.5%가 붙습니다.</p>
<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>이 사이트의 연금저축·IRP 세액공제 계산기는 연금저축 600만원·합산 900만원 한도와 15%·12% 공제율, 지방소득세 10%만 반영합니다. ISA 만기 전환 추가 한도, 산출세액 한도, 다른 세액공제와의 관계, 중도해지·연금수령 세금은 계산하지 않습니다. 계산기 결과는 &lsquo;결정세액이 충분하다면 받을 수 있는 최대치&rsquo;로 보고, 4번·6번 표를 함께 확인하세요.</p>
</div>

<h2 id="checklist">10. 납입 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>총급여(종합소득금액)로 공제율부터 확인</strong>
    <p>근로소득만 있으면 총급여 5,500만원, 다른 소득이 있으면 종합소득금액 4,500만원이 15%와 12%의 경계입니다. 비과세 수당을 뺀 금액으로 봅니다.</p>
  </li>
  <li>
    <strong>연금저축 600만원, 나머지 300만원은 IRP로</strong>
    <p>연금저축 한도는 600만원입니다. 900만원을 채우려면 연금저축 600만원 + IRP 300만원, 또는 IRP 단독 900만원이어야 공제 대상에서 빠지는 돈이 없습니다.</p>
  </li>
  <li>
    <strong>12월 31일(목) 입금분까지</strong>
    <p>은행·증권사 이체 마감이 다르고 31일 오후에는 몰립니다. ETF를 아직 사지 않아도 계좌 입금일이 기준이니 오늘 안에 넣으세요.</p>
  </li>
  <li>
    <strong>결정세액이 작으면 한도만큼 못 쓴다</strong>
    <p>총급여 3,000만원이면 900만원 공제 중 실제 반영은 ${num(used30)}원뿐입니다. 다른 공제를 많이 받는 사람도 미리 예상세액을 확인하세요.</p>
  </li>
  <li>
    <strong>ISA 만기라면 60일 안에 연금계좌로</strong>
    <p>옮긴 금액의 10%, 최대 300만원이 한도에 더해집니다. 3,000만원이면 ${won(isa30.hi)}을 더 받고, IRP로 옮겨야 기본 900만원까지 함께 인정됩니다.</p>
  </li>
  <li>
    <strong>해지 계획이 있으면 넣기 전에 다시 생각</strong>
    <p>중도해지는 기타소득세 16.5%에 그동안 받은 공제를 토해내는 구조입니다. IRP는 법정 사유 없이 일부 인출도 안 됩니다.</p>
  </li>
  <li>
    <strong>2027년 청년 IRP 15%는 시행령 공포 확인 후</strong>
    <p>2027년 1월 1일 이후 IRP 납입분부터입니다. 2026년 납입분에는 적용되지 않고, 청년의 나이 기준은 시행령에서 확정됩니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>연금저축·IRP 세액공제 계산하기</strong>
    <p>총급여와 올해 납입액을 넣으면 공제 대상·공제 제외·돌려받는 세금·남은 한도와 12월에 더 넣을 금액까지 한 줄씩 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}pension-tax/">연금저축·IRP 세액공제 계산기</a>
  <a href="${UP}year-end/">연말정산 환급금 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}guides/income-deduction-vs-tax-credit-2026/">소득공제 vs 세액공제</a>
  <a href="${UP}guides/severance-retirement-tax-irp-2026/">퇴직금·퇴직소득세·IRP</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

/* ───────────────────────── 23편: 부동산 중개수수료(복비) ─────────────────────────
 * 표와 예시 숫자는 전부 computeBrokerageFee 로 뽑는다. 계산기(/brokerage-fee/)와
 * 같은 함수를 쓰므로 요율이 바뀌면 글과 계산기가 함께 움직인다.
 */

/** 5천만원은 '5천만원'으로 읽고, 나머지는 억·만원 단위(eokwon)로 적는다. */
function bfWon(n) {
  if (n === 50_000_000) return '5천만원';
  return eokwon(n);
}

/** 상한요율표의 구간 이름 — '5천만원 이상~2억원 미만'. */
function bfTierLabel(table, i) {
  const t = table[i];
  if (i === 0) return `${bfWon(t.upTo)} 미만`;
  if (t.upTo === Infinity) return `${bfWon(table[i - 1].upTo)} 이상`;
  return `${bfWon(table[i - 1].upTo)} 이상~${bfWon(t.upTo)} 미만`;
}

const bf = (opts) => computeBrokerageFee(opts);

/** 주택 중개보수 상한요율표 (시행규칙 별표 1) — 계산기 데이터에서 그대로 만든다. */
function bfRateTable() {
  const groups = [
    ['매매·교환', BROKERAGE_FEE.sale],
    ['임대차', BROKERAGE_FEE.lease],
  ];
  const rows = [];
  for (const [name, table] of groups) {
    table.forEach((t, i) => {
      rows.push(
        `<tr><td>${i === 0 ? name : ''}</td><td>${bfTierLabel(table, i)}</td><td class="val">${(t.rate * 100).toFixed(1)}%</td><td class="val">${t.cap === null ? '—' : num(t.cap)}</td></tr>`,
      );
    });
  }
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>거래</th><th>거래금액</th><th>상한요율</th><th>한도액</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 한쪽 의뢰인(매도인·매수인, 임대인·임차인 각각)으로부터 받을 수 있는 최대치이며 부가세는 별도입니다. 공인중개사법 시행규칙 제20조 제1항·별표 1(2021.10.19 신설, 2026.12.27 현재 요율 그대로). 거래금액이 경계와 같으면 '이상' 쪽 구간을 적용합니다.</p>`;
}

/** 매매·교환 — 거래금액별 한쪽 중개보수와 부가세 10% 포함 총액. */
function bfSaleTable() {
  const amounts = [
    50_000_000, 100_000_000, 200_000_000, 300_000_000, 500_000_000, 600_000_000, 700_000_000,
    800_000_000, 900_000_000, 1_000_000_000, 1_200_000_000, 1_500_000_000, 2_000_000_000,
  ];
  const rows = amounts
    .map((price) => {
      const r = bf({ dealType: 'sale', price, vatType: 'general' });
      const hl = price === 600_000_000 ? ' class="hl"' : '';
      return `<tr${hl}><td class="val">${bfWon(price)}</td><td class="val">${(r.capRate * 100).toFixed(1)}%</td><td class="val"><strong>${num(r.fee)}</strong></td><td class="val">${num(r.vat)}</td><td class="val">${num(r.total)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>매매가</th><th>상한요율</th><th>중개보수<br>(한쪽)</th><th>부가세<br>(10%)</th><th>총 지급액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 한쪽 의뢰인 기준, 중개사가 일반과세자(부가세 10%)일 때입니다. 매도인과 매수인이 각각 내므로 거래 한 건의 합계는 최대 두 배(6억원이면 480만원, 부가세 포함 528만원)입니다.</p>`;
}

/** 임대차(전세) — 보증금별 한쪽 중개보수와 부가세 포함 총액. */
function bfLeaseTable() {
  const amounts = [
    100_000_000, 200_000_000, 300_000_000, 400_000_000, 500_000_000, 600_000_000, 800_000_000,
    1_000_000_000, 1_200_000_000, 1_500_000_000,
  ];
  const rows = amounts
    .map((price) => {
      const r = bf({ dealType: 'jeonse', price, vatType: 'general' });
      const hl = price === 300_000_000 ? ' class="hl"' : '';
      return `<tr${hl}><td class="val">${bfWon(price)}</td><td class="val">${(r.capRate * 100).toFixed(1)}%</td><td class="val"><strong>${num(r.fee)}</strong></td><td class="val">${num(r.vat)}</td><td class="val">${num(r.total)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>전세보증금</th><th>상한요율</th><th>중개보수<br>(한쪽)</th><th>부가세<br>(10%)</th><th>총 지급액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 한쪽 의뢰인 기준·일반과세자 부가세 10% 포함. 전세는 임대인과 임차인이 각각 자기 의뢰분을 냅니다.</p>`;
}

/** 월세 — 보증금 + 월세 환산 거래금액과 중개보수. */
function bfMonthlyTable() {
  const cases = [
    [100_000_000, 500_000],
    [100_000_000, 1_000_000],
    [200_000_000, 500_000],
    [300_000_000, 500_000],
    [50_000_000, 500_000],
    [0, 1_000_000],
    [0, 500_000],
    [0, 400_000],
    [10_000_000, 300_000],
    [3_000_000, 300_000],
    [0, 250_000],
  ];
  const rows = cases
    .map(([deposit, monthlyRent]) => {
      const r = bf({ dealType: 'monthly', deposit, monthlyRent, vatType: 'general' });
      const hl = deposit === 100_000_000 && monthlyRent === 500_000 ? ' class="hl"' : '';
      const r70 = deposit + monthlyRent * 100 < 50_000_000;
      return `<tr${hl}><td class="val">${deposit === 0 ? '없음' : eokwon(deposit)}</td><td class="val">${num(monthlyRent)}</td><td class="val">${eokwon(r.amount)}${r70 ? '<br><small>(×70)</small>' : ''}</td><td class="val">${(r.capRate * 100).toFixed(1)}%</td><td class="val"><strong>${num(r.fee)}</strong></td><td class="val">${num(r.total)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>보증금</th><th>월세</th><th>거래금액</th><th>상한요율</th><th>중개보수</th><th>부가세 포함</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 거래금액 = 보증금 + 월세 × 100, 그 합이 5천만원 미만이면 보증금 + 월세 × 70(시행규칙 제20조 제5항). 보증금·월세·중개보수는 원, 마지막 열은 일반과세자 부가세 10% 포함 총액입니다.</p>`;
}

/** 부가세 과세유형별 총 지급액 — 같은 중개보수라도 과세유형에 따라 달라진다. */
function bfVatTable() {
  const cases = [
    ['매매 6억원', { dealType: 'sale', price: 600_000_000 }],
    ['전세 3억원', { dealType: 'jeonse', price: 300_000_000 }],
  ];
  const rows = cases
    .map(([label, base]) => {
      const g = bf({ ...base, vatType: 'general' });
      const s = bf({ ...base, vatType: 'simplified' });
      const n = bf({ ...base, vatType: 'none' });
      return `<tr><td>${label}</td><td class="val">${num(g.fee)}</td><td class="val"><strong>${num(g.total)}</strong></td><td class="val">${num(s.total)}</td><td class="val">${num(n.total)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>거래</th><th>중개보수</th><th>일반과세<br>(+10%)</th><th>간이과세<br>(+4%)</th><th>부가세 없음</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 중개보수에 부가세를 더한 총 지급액입니다. 간이과세 4%는 부동산 관련 서비스업 부가가치율 40%에 부가세율 10%를 곱한 근사치(공급대가 기준)이고, 사무소와의 약정에 따라 달라집니다.</p>`;
}

/** 9억·12억·15억 경계 — 100만원 차이로 상한이 계단처럼 뛴다. */
function bfBoundaryTable() {
  const cases = [
    ['매매 9억원', 'sale', 899_000_000, 900_000_000],
    ['매매 12억원', 'sale', 1_199_000_000, 1_200_000_000],
    ['매매 15억원', 'sale', 1_499_000_000, 1_500_000_000],
    ['임대차 6억원', 'jeonse', 599_000_000, 600_000_000],
    ['임대차 12억원', 'jeonse', 1_199_000_000, 1_200_000_000],
    ['임대차 15억원', 'jeonse', 1_499_000_000, 1_500_000_000],
  ];
  const rows = cases
    .map(([label, dealType, before, at]) => {
      const b = bf({ dealType, price: before, vatType: 'none' });
      const a = bf({ dealType, price: at, vatType: 'none' });
      return `<tr><td>${label}</td><td class="val">${eokwon(before)}<br>${num(b.fee)}</td><td class="val">${eokwon(at)}<br><strong>${num(a.fee)}</strong></td><td class="val">+${num(a.fee - b.fee)}<br>(${((a.fee / b.fee - 1) * 100).toFixed(1)}%)</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>경계</th><th>직전 금액<br>상한 중개보수</th><th>경계 이상<br>상한 중개보수</th><th>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 한쪽 의뢰인 기준·부가세 별도. 거래금액 전체에 새 구간의 요율이 곱해지기 때문에 경계를 넘으면 상한이 한꺼번에 올라갑니다. 실제 지급액은 협의로 정하므로 상한이 올랐다고 자동으로 오르는 것은 아닙니다.</p>`;
}

/** 협의 요율 — 상한보다 낮게 정하면 얼마나 줄어드는가. */
function bfNegotiateTable() {
  const cases = [
    [600_000_000, 0.4],
    [600_000_000, 0.35],
    [600_000_000, 0.3],
    [600_000_000, 0.2],
    [900_000_000, 0.4],
  ];
  const rows = cases
    .map(([price, rate]) => {
      const r = bf({ dealType: 'sale', price, feeRatePct: rate, vatType: 'general' });
      const hl = price === 600_000_000 && rate === 0.3 ? ' class="hl"' : '';
      return `<tr${hl}><td class="val">${bfWon(price)}</td><td class="val">${rate.toFixed(2)}%</td><td class="val"><strong>${num(r.fee)}</strong></td><td class="val">${r.savedByNegotiation > 0 ? num(r.savedByNegotiation) : '—'}</td><td class="val">${num(r.total)}</td></tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>매매가</th><th>협의 요율</th><th>중개보수</th><th>상한 대비<br>절감</th><th>부가세 포함<br>총액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 일반과세자 부가세 10% 포함 기준. 상한요율을 넘는 요율을 적어도 상한까지만 계산됩니다. 6억원의 상한은 0.4%(240만원), 9억원의 상한은 0.5%(450만원)입니다.</p>`;
}

const brokerageGuide = {
  slug: 'brokerage-fee-2026',
  category: '부동산',
  h1: '부동산 중개수수료 계산, 복비 상한요율',
  title:
    '부동산 중개수수료 계산 2026 — 매매·전세·월세 복비 상한요율·한도액·부가세·9억 경계 총정리',
  description:
    '2026년 12월 현재 주택 중개보수 상한요율(공인중개사법 시행규칙 별표 1)로 매매 6억원은 한쪽 240만원(부가세 포함 264만원), 전세 3억원은 90만원(99만원)입니다. 매매·임대차 상한요율표, 거래금액별·월세 보증금별 계산 표, 월세 거래금액 환산(보증금 + 월세×100, 5천만원 미만은 ×70), 부가세 10%·간이과세 4%, 9억·12억·15억 경계에서 뛰는 금액, 협의로 깎는 법, 오피스텔·상가 요율과 2026년 8월 28일 달라진 확인·설명서까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '매매 6억원 복비는 한쪽 240만원, 전세 3억원은 90만원입니다. 상한요율과 월세 환산, 부가세까지 계산했습니다.',
  disclaimer:
    '이 글의 법령·요율은 2026년 12월 27일 현재 시행 중인 공인중개사법(법률 제21409호, 2026년 2월 27일 개정, 8월 28일 시행)·공인중개사법 시행령(대통령령 제36590호, 2026년 8월 18일 개정)·공인중개사법 시행규칙(국토교통부령 제1611호, 2026년 8월 11일 개정)·부가가치세법·소득세법 시행령 별표 3의3과 국가법령정보센터·법제처 법령해석(15-0523), 대법원 2024년 3월 12일 선고 2023다290485 판결, 국토교통부 보도자료를 기준으로 확인했습니다. 주택 중개보수 상한요율은 2021년 10월 19일 신설된 시행규칙 별표 1에서 바뀌지 않았고, 시·도 조례에 따라 세부가 달라질 수 있습니다. 계산 결과와 글의 숫자는 참고용으로 법률·세무 자문이 아니며, 실제 계약·신고는 중개사무소·관할 지자체와 국토교통부 안내를 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '부동산 중개수수료',
    '복비 계산',
    '중개보수 상한요율',
    '전세 복비',
    '월세 중개수수료',
    '중개수수료 부가세',
    '아파트 중개수수료',
    '중개보수 한도액',
  ],
  relatedGuides: [
    'jeonse-conversion-rate-2026',
    'apartment-acquisition-tax-2026',
    'one-house-capital-gains-exemption-2026',
  ],
  related: ['brokerage-fee', 'jeonse', 'acquisition-tax', 'transfer-tax'],
  faq: [
    {
      q: '6억원 아파트를 매매하면 복비가 얼마인가요?',
      a: `거래금액 6억원은 매매 상한요율 0.4% 구간(2억원 이상~9억원 미만)이라 한쪽 의뢰인의 상한은 6억원 × 0.4% = <strong>${num(2_400_000)}원</strong>입니다. 중개사가 일반과세자면 부가세 10% ${num(240_000)}원이 붙어 총 <strong>${num(2_640_000)}원</strong>입니다. 매도인과 매수인이 각각 내므로 거래 한 건의 합계는 부가세 별도 480만원, 부가세 포함 528만원이 상한입니다.`,
    },
    {
      q: '전세 3억원이면 복비가 얼마인가요?',
      a: `임대차 3억원은 1억원 이상~6억원 미만 구간으로 상한요율이 0.3%입니다. 3억원 × 0.3% = <strong>${num(900_000)}원</strong>이고, 일반과세자 부가세 10% ${num(90_000)}원을 더하면 <strong>${num(990_000)}원</strong>입니다. 임대인과 임차인이 각각 자기 의뢰분을 부담합니다.`,
    },
    {
      q: '월세 보증금 1억원, 월세 50만원이면 중개수수료는 얼마인가요?',
      a: `법이 정한 거래금액은 보증금 ${num(100_000_000)}원 + 월세 ${num(500_000)}원 × 100 = ${num(150_000_000)}원입니다. 1억원 이상~6억원 미만이라 0.3%를 곱해 <strong>${num(450_000)}원</strong>, 부가세 10% ${num(45_000)}원을 더하면 <strong>${num(495_000)}원</strong>입니다. 두 값을 합친 금액이 5천만원 미만이면 월세에 100 대신 70을 곱합니다.`,
    },
    {
      q: '중개보수는 상한요율 그대로 내야 하나요? 깎을 수 있나요?',
      a: '상한요율은 받을 수 있는 최대치이고, 실제 보수는 그 안에서 의뢰인과 중개사가 협의해 정합니다(시행규칙 제20조 제1항). 6억원 매매에서 0.3%로 합의하면 180만원으로 60만원 줄어듭니다. 상한을 이유로 협의 없이 일방적으로 요율을 적용하는 것은 규정과 어긋나고, 상한을 넘겨 받으면 처벌 대상입니다.',
    },
    {
      q: '중개수수료에 부가세 10%가 무조건 붙나요?',
      a: `아닙니다. 중개사가 일반과세자면 중개보수의 10%, 간이과세자면 부가가치율 40%를 적용한 약 4%, 부가세를 받지 않기로 한 경우 0%입니다. 6억원 매매 기준 총액은 일반과세 ${num(2_640_000)}원, 간이과세 ${num(2_496_000)}원, 부가세 없음 ${num(2_400_000)}원입니다. 간이과세자와 "부가세 별도"로만 약정하고 계산 방법을 정하지 않았다면 부가가치세법령에 따라 계산한 금액(약 4%)만 청구할 수 있다는 대법원 판결(2024. 3. 12. 선고 2023다290485)이 있습니다.`,
    },
    {
      q: '매도인과 매수인이 둘 다 중개보수를 내나요?',
      a: '네. 공인중개사법 시행규칙은 중개의뢰인 쌍방으로부터 각각 받되 일방으로부터 받을 수 있는 한도를 별표 1로 정하고 있습니다. 그래서 같은 거래에서 양쪽에 각각 중개보수가 발생하고, 한쪽 기준 금액의 두 배까지 오갈 수 있습니다. 누가 얼마를 부담할지는 계약 전에 정해 두세요.',
    },
    {
      q: '집값이 9억원을 넘으면 중개수수료가 갑자기 오르나요?',
      a: `네, 상한이 계단처럼 뜁니다. 8억 9,900만원은 0.4%로 ${num(3_596_000)}원이지만, 9억원이 되는 순간 거래금액 전체에 0.5%가 적용돼 ${num(4_500_000)}원으로 ${num(904_000)}원(25.1%) 오릅니다. 12억원(${num(5_995_000)} → ${num(7_200_000)}원)과 15억원(${num(8_994_000)} → ${num(10_500_000)}원), 임대차 6억원(${num(1_797_000)} → ${num(2_400_000)}원)도 같습니다. 다만 이는 상한일 뿐이고 협의로 낮출 수 있습니다.`,
    },
    {
      q: '오피스텔이나 상가 중개보수도 같은가요?',
      a: `다릅니다. 전용면적 85㎡ 이하이고 전용입식 부엌·전용수세식 화장실·목욕시설을 갖춘 주거용 오피스텔은 별표 2의 상한요율(매매·교환 0.5%, 임대차 0.4%) 안에서 협의해 정합니다. 2026년 8월 28일부터 시행규칙에 '협의하여 결정한다'는 문구가 명확해졌습니다. 그 밖의 오피스텔·상가·토지는 거래금액의 0.9% 이내에서 협의합니다.`,
    },
    {
      q: '2027년에 중개보수 요율이 바뀌나요?',
      a: '2026년 12월 27일 현재 요율 변경이나 정률제 도입은 확정된 바 없습니다. 2026년 8월 28일 개정은 공동관리비 확인·설명과 주거용 오피스텔 협의 문구를 손본 것이지 숫자를 바꾸지 않았습니다. 한국공인중개사협회가 2026년 9월 정률제 추진을 언급했지만 법령 개정으로 이어지지 않았고, 국토교통부는 임장비 같은 별도 명목의 보수는 받을 수 없다고 밝혔습니다.',
    },
  ],
  body: () => {
    const walk = bf({ dealType: 'sale', price: 600_000_000, vatType: 'general' });
    const jeon = bf({ dealType: 'jeonse', price: 300_000_000, vatType: 'general' });
    const month = bf({ dealType: 'monthly', deposit: 100_000_000, monthlyRent: 500_000, vatType: 'general' });
    const small = bf({ dealType: 'monthly', deposit: 10_000_000, monthlyRent: 300_000, vatType: 'general' });
    const smallHundred = bf({ dealType: 'monthly', deposit: 10_000_000, monthlyRent: 399_000, vatType: 'general' });
    const smallAt = bf({ dealType: 'monthly', deposit: 10_000_000, monthlyRent: 400_000, vatType: 'general' });
    const edgeSaleLow = bf({ dealType: 'sale', price: 899_000_000, vatType: 'none' });
    const edgeSale = bf({ dealType: 'sale', price: 900_000_000, vatType: 'none' });
    const edgeJeonLow = bf({ dealType: 'jeonse', price: 599_000_000, vatType: 'none' });
    const edgeJeon = bf({ dealType: 'jeonse', price: 600_000_000, vatType: 'none' });
    const neg = bf({ dealType: 'sale', price: 600_000_000, feeRatePct: 0.3, vatType: 'general' });
    const negEdge = bf({ dealType: 'sale', price: 900_000_000, feeRatePct: 0.4, vatType: 'general' });
    const simplified = bf({ dealType: 'sale', price: 600_000_000, vatType: 'simplified' });
    return `
<p class="lead">2026년 12월 27일 현재 주택 중개보수 상한요율은 2021년 10월 19일 신설된 공인중개사법 시행규칙 별표 1 그대로입니다. 2026년 8월 28일 시행된 개정은 중개대상물 확인·설명서와 주거용 오피스텔의 '협의' 문구를 손본 것이지 요율 숫자를 바꾸지 않았습니다. <a href="${UP}brokerage-fee/">부동산 중개수수료 계산기</a>와 같은 코드로 계산하면 매매 6억원의 한쪽 상한은 <strong>${won(walk.fee)}</strong>, 전세 3억원은 <strong>${won(jeon.fee)}</strong>입니다(부가세 별도). 월세는 보증금 + 월세 × 100으로 거래금액을 환산하고, 그 합이 5천만원 미만이면 70을 곱합니다. 상한요율표부터 월세 환산, 부가세 10%·4%, 9억·12억·15억 경계에서 뛰는 금액, 협의로 깎는 법까지 순서대로 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#rate">2026년 주택 중개보수 상한요율표</a></li>
    <li><a href="#sale">매매 복비 계산 — 6억원 240만원</a></li>
    <li><a href="#lease">전세·임대차 복비 — 3억원 90만원</a></li>
    <li><a href="#monthly">월세 중개수수료 — 월세 × 100, 5천만원 미만은 × 70</a></li>
    <li><a href="#vat">부가세 10%·간이과세 4%·쌍방 부담</a></li>
    <li><a href="#boundary">9억·12억·15억 경계에서 상한이 뜁니다</a></li>
    <li><a href="#negotiate">협의로 깎는 법 — 상한은 최고가</a></li>
    <li><a href="#other">오피스텔·상가 요율과 2026년 8월 28일 달라진 점</a></li>
    <li><a href="#penalty">상한을 넘겨 받으면 — 제재와 현금영수증</a></li>
    <li><a href="#checklist">계약 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="rate">1. 2026년 주택 중개보수 상한요율표</h2>
<p>부동산 중개보수(복비)는 아무리 비싸게 받아도 되는 돈이 아니라, 공인중개사법이 정한 <strong>상한</strong>이 있습니다. 공인중개사법 제32조 제4항은 주택 중개보수의 한도를 국토교통부령 범위 안에서 시·도 조례로 정하도록 하고, 공인중개사법 시행규칙 제20조 제1항과 별표 1이 매매·교환과 임대차의 상한요율과 한도액을 정합니다. 이 표는 2021년 10월 19일(국토교통부령 제902호) 신설된 이후 5년 넘게 그대로이고, 2026년 8월 28일 시행된 개정(국토교통부령 제1611호)도 요율은 건드리지 않았습니다.</p>
${bfRateTable()}
<p>표의 요율은 <strong>한쪽 의뢰인으로부터 받을 수 있는 최대치</strong>입니다. 시행규칙은 "중개의뢰인 쌍방으로부터 각각 받되, 그 일방으로부터 받을 수 있는 한도"라고 정합니다. 매매에서는 매도인과 매수인이, 임대차에서는 임대인과 임차인이 각각 자기 의뢰분을 냅니다. 그래서 거래 한 건에 오가는 중개보수 총액은 한쪽 기준의 두 배까지 될 수 있습니다.</p>
<p>한도액이 붙은 구간은 네 곳입니다. 매매 5천만원 미만(0.6%, 최대 25만원), 5천만원 이상~2억원 미만(0.5%, 최대 80만원), 임대차 5천만원 미만(0.5%, 최대 20만원), 5천만원 이상~1억원 미만(0.4%, 최대 30만원)입니다. 이 구간들은 한도액 덕분에 경계에서 금액이 튀지 않고, 2억원을 넘거나 1억원을 넘으면 한도액 없이 요율만 적용됩니다. 시·도 조례는 대부분 시행규칙과 같은 표를 쓰지만, 중개사무소가 있는 시·도의 조례를 따르므로(시행규칙 제20조 제3항) 지방에서 계약한다면 해당 시·도 요율표를 한 번 확인하세요.</p>

<h2 id="sale">2. 매매 복비 계산 — 6억원 240만원</h2>
<p>계산기 기본값 그대로 6억원에 아파트를 사고 판다고 해보겠습니다. 6억원은 매매 2억원 이상~9억원 미만 구간이라 상한요율 0.4%를 거래금액 전체에 곱합니다. 6억원 × 0.4% = <strong>${won(walk.fee)}</strong>가 한쪽 의뢰인의 상한이고, 중개사가 일반과세자라면 여기에 부가세 10% ${won(walk.vat)}이 별도로 붙어 <strong>${won(walk.total)}</strong>입니다. 매도인과 매수인이 각각 이 금액을 내면 거래 한 건에 부가세 별도 480만원, 부가세 포함 528만원입니다.</p>
${bfSaleTable()}
<p>같은 계산을 거래금액만 바꿔 반복하면 위 표처럼 됩니다. 3억원은 0.4%로 ${won(bf({ dealType: 'sale', price: 300_000_000, vatType: 'none' }).fee)}, 5억원은 ${won(bf({ dealType: 'sale', price: 500_000_000, vatType: 'none' }).fee)}, 8억원은 ${won(bf({ dealType: 'sale', price: 800_000_000, vatType: 'none' }).fee)}입니다. 눈에 띄는 것은 9억원입니다. 8억 9,900만원까지는 0.4%지만 9억원부터는 0.5%가 되어 한쪽 상한이 ${won(edgeSaleLow.fee)}에서 ${won(edgeSale.fee)}으로 ${won(edgeSale.fee - edgeSaleLow.fee)} 뜁니다. 12억원부터 0.6%, 15억원부터 0.7%로 또 오릅니다.</p>

<h2 id="lease">3. 전세·임대차 복비 — 3억원 90만원</h2>
<p>전세는 임대차 별표를 씁니다. 3억원 전세는 1억원 이상~6억원 미만 구간이라 상한요율 0.3%, 3억원 × 0.3% = <strong>${won(jeon.fee)}</strong>입니다. 부가세 10% ${won(jeon.vat)}을 더하면 <strong>${won(jeon.total)}</strong>입니다. 1억원 전세는 같은 0.3%로 ${won(bf({ dealType: 'jeonse', price: 100_000_000, vatType: 'none' }).fee)}, 5억원은 ${won(bf({ dealType: 'jeonse', price: 500_000_000, vatType: 'none' }).fee)}입니다.</p>
${bfLeaseTable()}
<p>전세는 6억원을 넘으면 요율이 0.4%로 올라가 한쪽 상한이 ${won(edgeJeonLow.fee)}에서 ${won(edgeJeon.fee)}으로 ${won(edgeJeon.fee - edgeJeonLow.fee)} 뜁니다. 12억원 이상은 0.5%, 15억원 이상은 0.6%입니다. 임대차도 임대인과 임차인이 각각 부담하는 것이 법의 원칙이지만, 거래 관행상 임차인이 전부 부담하기로 합의하는 경우가 많습니다. 계약 전에 누가 얼마를 낼지 정해 두는 것이 분쟁을 줄입니다.</p>

<h2 id="monthly">4. 월세 중개수수료 — 월세 × 100, 5천만원 미만은 × 70</h2>
<p>월세는 거래금액이 계약서에 없어서 법이 직접 환산 기준을 정합니다. 시행규칙 제20조 제5항에 따라 <strong>보증금 + 월세 × 100</strong>이 거래금액이고, 이렇게 합친 금액이 <strong>5천만원 미만</strong>이면 다시 <strong>보증금 + 월세 × 70</strong>으로 계산합니다. 그 거래금액을 임대차 상한요율표에 넣으면 됩니다.</p>
<p>보증금 1억원, 월세 50만원이면 1억원 + 50만원 × 100 = 1억 5,000만원이라 1억원 이상~6억원 미만 구간 0.3%를 적용해 중개보수 <strong>${won(month.fee)}</strong>, 부가세 10% ${won(month.vat)}을 더하면 <strong>${won(month.total)}</strong>입니다. 반대로 보증금 1,000만원, 월세 30만원은 × 100을 적용한 합산액이 4,000만원으로 5천만원 미만이라 × 70으로 다시 계산합니다. 거래금액이 1,000만원 + 30만원 × 70 = 3,100만원이라 5천만원 미만 구간 0.5%로 중개보수 <strong>${won(small.fee)}</strong>(부가세 포함 ${won(small.total)})입니다.</p>
${bfMonthlyTable()}
<p>5천만원 경계도 조심해야 합니다. 보증금 1,000만원에 월세 39만 9,000원이면 × 100 합산액이 4,990만원으로 5천만원 미만이라 × 70을 써서 거래금액이 ${eokwon(smallHundred.amount)}(${won(smallHundred.fee)})이지만, 월세가 40만원이 되는 순간 × 100 합산액이 정확히 5,000만원이라 × 70을 쓰지 못하고 거래금액 5,000만원(${won(smallAt.fee)})이 됩니다. 월세 1,000원 차이로 중개보수가 ${won(smallAt.fee - smallHundred.fee)} 달라집니다. 계약서에 월세를 1원이라도 낮춰 적을 수 있는지 확인해 볼 만한 이유입니다.</p>

<h2 id="vat">5. 부가세 10%·간이과세 4%·쌍방 부담</h2>
<p>중개보수는 공급가액이라 중개사가 일반과세자면 <strong>부가세 10%가 별도</strong>로 붙습니다. 시행규칙의 상한은 부가세를 뺀 중개보수에 대한 한도이고(법제처 법령해석 06-0211 등), 부가세는 과세유형에 따라 달라집니다. 일반과세자는 중개보수의 10%, 간이과세자는 공급대가에 업종별 부가가치율 40%와 부가세율 10%를 곱한 약 4% 수준, 부가세를 받지 않기로 한 사무소는 0%입니다.</p>
${bfVatTable()}
<p>간이과세 사무소와 "부가세 별도"로만 약정하고 금액 계산 방법을 정하지 않았다면, 대법원은 부가가치세법령에 따라 계산한 금액, 즉 약 4% 상당액만 청구할 수 있다고 판단했습니다(대법원 2024년 3월 12일 선고 2023다290485). 일반과세자처럼 10%를 그대로 요구할 근거가 없다는 뜻입니다. 법제처는 간이과세자인 중개사도 의뢰인과의 약정이 있으면 부가세 상당액을 따로 받을 수 있고, 한도를 넘었는지는 부가세를 뺀 중개보수로 판단한다고 해석했습니다(법제처 15-0523, 2016년 1월 18일). 결국 계약서에 '부가세 별도'인지 '부가세 포함'인지, 별도라면 얼마인지 적어 두는 것이 가장 안전합니다.</p>
<p>6억원 매매에서 일반과세 사무소는 ${won(walk.total)}, 간이과세 사무소는 ${won(simplified.total)}, 부가세 없음은 ${won(walk.fee)}입니다. 부가세를 포함한 총액 기준으로 상한을 넘지 않았는지 확인한다는 실무도 있으니, 부가세 포함 여부를 먼저 물어보세요.</p>

<h2 id="boundary">6. 9억·12억·15억 경계에서 상한이 뜁니다</h2>
<p>상한요율표는 경계를 넘은 부분에만 새 요율을 매기는 누진 방식이 아닙니다. 거래금액 <strong>전체</strong>에 그 구간의 요율을 곱하기 때문에, 8억 9,900만원과 9억원처럼 100만원 차이에서도 상한이 크게 뜁니다. 아래는 부가세 별도, 한쪽 의뢰인 기준입니다.</p>
${bfBoundaryTable()}
<p>가장 많이 걸리는 곳이 매매 9억원입니다. 8억 9,900만원은 ${won(edgeSaleLow.fee)}, 9억원은 ${won(edgeSale.fee)}으로 ${won(edgeSale.fee - edgeSaleLow.fee)} 차이입니다. 집값이 100만원 올랐을 뿐인데 한쪽 상한은 25.1% 뛰는 셈입니다. 이 계단은 2021년 개편 전(8억 9,000만원 445만원 → 9억원 810만원으로 82% 상승)보다는 낮아졌지만 없어지지는 않았습니다. 다만 상한이 뛰는 것이지 실제로 내는 돈이 자동으로 오르는 것은 아니므로, 경계에 걸친 거래라면 협의로 요율을 낮춰 보세요.</p>

<h2 id="negotiate">7. 협의로 깎는 법 — 상한은 최고가</h2>
<p>시행규칙 제20조 제1항은 중개보수를 "중개의뢰인과 개업공인중개사가 서로 협의하여 결정한다"고 정합니다. 상한요율은 말 그대로 최대치이고, 그보다 낮게 정하는 것은 전혀 문제가 되지 않습니다. 오히려 상한을 근거로 협의 없이 일방적으로 요율을 적용하는 것이 규정과 어긋납니다. 6억원 매매에서 0.3%로 합의하면 중개보수가 ${won(neg.fee)}으로 줄어 상한(${won(walk.fee)})보다 ${won(neg.savedByNegotiation)} 절감됩니다.</p>
${bfNegotiateTable()}
<p>9억 경계 사례도 같습니다. 9억원의 상한은 0.5%로 ${won(edgeSale.fee)}이지만, 0.4%로 협의하면 ${won(negEdge.fee)}이 되어 ${won(negEdge.savedByNegotiation)}이 줄어듭니다. 8억 9,900만원일 때의 상한(${won(edgeSaleLow.fee)})과 같은 수준입니다. 협의한 보수와 부가세, 지급 시기는 중개계약서나 문자로 남겨 두면 나중에 다툼이 줄어듭니다.</p>
<p>지급 시기는 개업공인중개사와 의뢰인의 약정에 따르되, 약정이 없으면 거래대금 지급이 완료된 날(잔금일)입니다(공인중개사법 시행령 제27조의2). 계약금 때 절반, 잔금 때 절반처럼 나눠 내기로 정할 수도 있습니다. 권리관계 확인이나 계약금 반환채무이행 보장에 드는 <strong>실비</strong>는 중개보수와 별도로 영수증을 첨부해 매도인·임대인에게 청구할 수 있습니다(시행규칙 제20조 제2항). 등기비·세금·이사비는 중개보수가 아닙니다.</p>

<h2 id="other">8. 오피스텔·상가 요율과 2026년 8월 28일 달라진 점</h2>
<p>주택이 아닌 중개대상물은 상한 구조가 다릅니다. 전용면적 85㎡ 이하이면서 상·하수도 시설을 갖춘 전용입식 부엌, 전용수세식 화장실과 목욕시설을 갖춘 <strong>주거용 오피스텔</strong>은 시행규칙 별표 2의 상한요율(매매·교환 0.5%, 임대차 0.4%) 안에서 협의해 정합니다. 2026년 8월 28일 시행된 개정으로 시행규칙 제20조 제4항 제1호에 "중개의뢰인과 개업공인중개사가 서로 협의하여 결정한다"는 문구가 들어가, 그 전에는 명시되지 않았던 협의 원칙이 분명해졌습니다. 그 밖의 오피스텔·상가·토지는 거래금액의 <strong>0.9% 이내</strong>에서 협의합니다(같은 조 제2호). 건축물 가운데 주택 면적이 절반 이상이면 주택 요율, 절반 미만이면 주택 외 요율을 적용합니다(제6항).</p>
<p>같은 날 중개대상물 확인·설명서도 바뀌었습니다. 중개사가 기존의 관리비 총액에 더해 <strong>공동관리비 금액</strong>을 확인하고 설명해야 하고(시행령 개정, 대통령령 제36590호), 서식에 신탁등기 여부와 공동담보 여부 확인란, 공동관리비 기재칸이 추가됐습니다. 원룸·오피스텔 임차인이라면 계약 전에 새 확인·설명서에 공동관리비가 적혀 있는지 확인하세요. 요율표 자체는 바뀌지 않았습니다.</p>
<p>참고로 한국공인중개사협회가 2026년 9월 중개보수 정률제 도입 필요성을 언급했지만 법령 개정으로 이어지지 않았고, 국토교통부는 임장비 같은 별도 명목의 보수는 공인중개사법 제33조 제1항 제3호에 따라 받을 수 없다고 밝혔습니다.</p>

<h2 id="penalty">9. 상한을 넘겨 받으면 — 제재와 현금영수증</h2>
<p>상한을 넘는 중개보수를 받는 것은 공인중개사법 제33조 제1항 제3호가 금지하는 행위입니다. 이를 어기면 같은 법 제49조 제1항 제10호에 따라 <strong>1년 이하의 징역 또는 1천만원 이하의 벌금</strong>에 처하고, 제39조에 따른 업무정지 6개월 처분도 받습니다. 상한을 넘는 요구를 받았다면 시행규칙 별표 1과 계산기 결과를 근거로 이의를 제기하고, 초과분 반환을 요구할 수 있습니다.</p>
<p>중개보수를 현금으로 냈다면 현금영수증을 챙기세요. 부동산 중개 및 대리업은 현금영수증 의무발행업종이라 건당 10만원 이상 현금 거래에서는 요청하지 않아도 중개사가 발행해야 합니다(소득세법 시행령 별표 3의3). 미발급하면 미발급 금액의 20% 가산세가 붙습니다. 일반과세자는 세금계산서도 발급하므로 사업자라면 받아 두면 매입세액 공제에 쓸 수 있습니다.</p>
<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>이 사이트의 부동산 중개수수료 계산기는 주택(시행규칙 별표 1) 기준입니다. 시·도 조례 차이, 오피스텔·상가·토지 요율(별표 2, 주택 외 0.9%), 실비(권리관계 확인·반환채무 보장)는 반영하지 않습니다. 중개보수와 부가세는 원 미만을 버리고, 부가세는 고른 과세유형(일반 10%·간이 4%·없음 0%)을 중개보수에 곱합니다. 간이과세 4%는 부가가치율 40%를 가정한 근사치이고 실제 세액과는 차이가 있을 수 있습니다. 상한을 넘겨 받으면 공인중개사법 제49조 제1항 제10호에 따라 1년 이하의 징역 또는 1천만원 이하의 벌금에 처합니다 — 계산기 도움말(FAQ)과 본문 모두 같은 법조문(2026년 12월 27일 확인)을 기준으로 적었습니다.</p>
</div>

<h2 id="checklist">10. 계약 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>거래금액과 상한요율부터 확인</strong>
    <p>매매는 계약서상 매매가, 전세는 보증금, 월세는 보증금 + 월세 × 100(합이 5천만원 미만이면 × 70)이 거래금액입니다. 그 금액이 어느 구간인지 보고 상한요율을 곱합니다.</p>
  </li>
  <li>
    <strong>부가세가 별도인지 포함인지, 과세유형이 무엇인지 묻기</strong>
    <p>일반과세 10%, 간이과세 약 4%, 없음 0%입니다. 6억원 매매 기준 ${won(walk.total)}·${won(simplified.total)}·${won(walk.fee)}으로 갈립니다. '부가세 별도'만 적혀 있으면 계산 방법도 함께 정하세요.</p>
  </li>
  <li>
    <strong>9억·12억·15억(임대차 6억·12억·15억) 경계인지 보기</strong>
    <p>8억 9,900만원 ${won(edgeSaleLow.fee)} → 9억원 ${won(edgeSale.fee)}처럼 상한이 뜁니다. 경계에 걸쳐 있다면 협의로 요율을 낮춰 보세요.</p>
  </li>
  <li>
    <strong>상한은 최고가 — 협의로 정하기</strong>
    <p>6억원 매매를 0.3%로 합의하면 ${won(neg.fee)}으로 ${won(neg.savedByNegotiation)}이 줄어듭니다. 합의한 보수·부가세·지급 시기를 중개계약서에 적으세요.</p>
  </li>
  <li>
    <strong>매도인·매수인(임대인·임차인) 각각 얼마인지 확인</strong>
    <p>법의 원칙은 쌍방 각각 부담입니다. 한쪽이 전부 내기로 했다면 그 내용을 계약 전에 분명히 하세요.</p>
  </li>
  <li>
    <strong>실비는 영수증과 함께, 등기비·세금은 별도</strong>
    <p>권리관계 확인·반환채무 보장 실비는 영수증을 첨부해 청구합니다. 지급 시기는 약정이 없으면 잔금일입니다(시행령 제27조의2).</p>
  </li>
  <li>
    <strong>현금영수증·세금계산서 챙기기</strong>
    <p>부동산 중개업은 현금영수증 의무발행업종입니다. 10만원 이상 현금 거래라면 발급을 요청하세요. 사업자라면 세금계산서를 받아 두세요.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>부동산 중개수수료(복비) 계산하기</strong>
    <p>거래 종류(매매·전세·월세)와 금액, 중개사 과세유형을 넣으면 상한요율·중개보수·부가세·총 지급액과 월세 거래금액 환산 과정을 한 줄씩 보여줍니다.</p>
  </div>
  <a class="btn" href="${UP}brokerage-fee/">부동산 중개수수료 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}brokerage-fee/">부동산 중개수수료 계산기</a>
  <a href="${UP}jeonse/">전월세 전환율 계산기</a>
  <a href="${UP}acquisition-tax/">아파트 취득세 계산기</a>
  <a href="${UP}transfer-tax/">양도소득세 계산기</a>
  <a href="${UP}guides/jeonse-conversion-rate-2026/">전월세 전환율 5.25%, 월세 얼마?</a>
  <a href="${UP}guides/apartment-acquisition-tax-2026/">아파트 취득세 계산과 생애최초 감면</a>
  <a href="${UP}guides/one-house-capital-gains-exemption-2026/">1세대 1주택 양도세 비과세 조건</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};


/* ────────────────────────── 2027 최저임금·알바 주휴수당 ────────────────────────── */

/** 연도별 최저임금 — 시간급 고시값과 공식 인상률. */
const MW_HISTORY = [
  { year: 2023, hourly: 9_620, rate: '5.0%' },
  { year: 2024, hourly: 9_860, rate: '2.5%' },
  { year: 2025, hourly: 10_030, rate: '1.7%' },
  { year: 2026, hourly: 10_320, rate: '2.9%' },
  { year: 2027, hourly: 10_700, rate: '3.7%' },
];

/** 주 소정근로시간 표에 넣는 시간대 — 15시간 경계와 흔한 알바 시간 위주. */
const MW_HOURS = [12, 14, 15, 16, 20, 24, 30, 32, 40];

/** 주휴시간을 3 / 3.2 / 6.4처럼 소수점 끝의 0을 떼고 적는다. */
const mwHours = (h) => (Number.isInteger(h) ? String(h) : String(Math.round(h * 100) / 100));

/** 연도별 최저임금 표 (2023~2027). */
function mwHistoryTable() {
  const rows = MW_HISTORY.map(
    (r) =>
      `<tr${r.year === 2027 ? ' class="hl"' : ''}><td>${r.year}년</td><td class="val">${num(r.hourly)}</td><td class="val">${r.rate}</td><td class="val">${num(r.hourly * 8)}</td><td class="val"><strong>${num(r.hourly * 209)}</strong></td></tr>`,
  ).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>적용 연도</th><th>시간급</th><th>인상률</th><th>일급 (8시간)</th><th>월 환산액 (209시간)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 일급 = 시간급 × 8시간, 월 환산액 = 시간급 × 209시간(주 소정근로 40시간 + 유급 주휴 8시간). 2023~2026년은 각 연도 고용노동부 고시, 2027년은 고용노동부고시 제2026-60호(2026. 8. 5.)입니다.</p>`;
}

/** 2026년과 2027년 비교표. */
function mwCompareTable() {
  const a = computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 40 });
  const b = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 40 });
  const rate = ((MIN_WAGE_2027 - MINIMUM_WAGE.hourly) / MINIMUM_WAGE.hourly) * 100;
  const rows = [
    ['시간급', MINIMUM_WAGE.hourly, MIN_WAGE_2027, `+${num(MIN_WAGE_2027 - MINIMUM_WAGE.hourly)} (+${rate.toFixed(1)}%)`],
    ['일급 (8시간)', a.dailyPay, b.dailyPay, `+${num(b.dailyPay - a.dailyPay)}`],
    ['주급 (주 40시간, 주휴 포함)', a.weeklyPay, b.weeklyPay, `+${num(b.weeklyPay - a.weeklyPay)}`],
    ['월 환산 (209시간)', a.monthlyPay, b.monthlyPay, `+${num(b.monthlyPay - a.monthlyPay)}`],
    ['연 환산 (월급 × 12)', a.annualPay, b.annualPay, `+${num(b.annualPay - a.annualPay)}`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>2026년</th><th>2027년</th><th>차이</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, v26, v27, diff]) =>
      `<tr><td>${label}</td><td class="val">${num(v26)}</td><td class="val"><strong>${num(v27)}</strong></td><td class="val">${diff}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 주급(주 40시간)은 주 소정근로 40시간 + 유급 주휴 8시간 = 48시간 기준입니다. 2027년 인상률은 380원 ÷ 10,320원 = 3.68%를 고용노동부가 3.7%로 표기한 것입니다.</p>`;
}

/** 주 소정근로시간별 주휴수당·주급·월급 표 (2027년 시급). */
function mwHoursTable() {
  const rows = MW_HOURS.map((h) => {
    const r = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: h });
    const p = computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: h });
    return `<tr${h === 20 ? ' class="hl"' : ''}>
    <td class="val">${h}시간</td>
    <td class="val">${mwHours(r.weeklyHolidayHours)}시간</td>
    <td class="val">${num(r.weeklyHolidayPay)}</td>
    <td class="val">${num(r.weeklyPay)}</td>
    <td class="val">${r.monthlyHours}시간</td>
    <td class="val"><strong>${num(r.monthlyPay)}</strong></td>
    <td class="val">+${num(r.monthlyPay - p.monthlyPay)}</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>주 소정근로</th><th>주휴시간</th><th>주휴수당 (주)</th><th>주급</th><th>월 기준시간</th><th>월급 (2027년)</th><th>2026년 대비</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2027년 시급 ${num(MIN_WAGE_2027)}원, 통상근로자가 주 40시간(주 5일·1일 8시간)인 사업장 기준입니다. 주휴시간 = min(주 소정근로, 40) ÷ 40 × 8, 월 기준시간 = (주 소정근로 + 주휴)×365÷12÷7을 반올림한 값입니다. <a href="${UP}part-time-pay/">알바 급여 계산기</a>·<a href="${UP}minimum-wage/">최저임금 계산기</a>와 같은 코드로 계산했습니다.</p>`;
}

/** 주 20시간(하루 4시간 × 주 5일) 계산 단계 표. */
function mwWalkTable() {
  const r = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 });
  const p = computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 });
  const base = r.weeklyPay - r.weeklyHolidayPay;
  const rows = [
    ['① 주 근무시간분', `${num(base)}원`, `20시간 × ${num(MIN_WAGE_2027)}원`],
    ['② 주휴수당', `${num(r.weeklyHolidayPay)}원`, `주휴 4시간 × ${num(MIN_WAGE_2027)}원`],
    ['③ 주급', `${num(r.weeklyPay)}원`, '① + ②'],
    ['④ 월 기준시간', `${r.monthlyHours}시간`, '(20 + 4) × 365 ÷ 12 ÷ 7 = 104.29 → 104시간'],
    ['⑤ 월급 (2027년)', `${num(r.monthlyPay)}원`, `104시간 × ${num(MIN_WAGE_2027)}원`],
    ['⑥ 2026년 월급', `${num(p.monthlyPay)}원`, `104시간 × ${num(MINIMUM_WAGE.hourly)}원`],
    ['⑦ 2026년 대비 인상', `+${num(r.monthlyPay - p.monthlyPay)}원`, `⑤ − ⑥ (+${(((r.monthlyPay - p.monthlyPay) / p.monthlyPay) * 100).toFixed(1)}%)`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, formula], i) =>
      `<tr${i === 4 ? ' class="hl"' : ''}><td>${label}</td><td class="val"><strong>${value}</strong></td><td class="note">${formula}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2027년 시급 ${num(MIN_WAGE_2027)}원, 하루 4시간·주 5일(주 20시간), 통상근로자 주 40시간 사업장 기준입니다.</p>`;
}

/** 수습 90% 감액 비교표. */
function mwProbationTable() {
  const w26 = Math.round(MINIMUM_WAGE.hourly * 0.9);
  const w27 = Math.round(MIN_WAGE_2027 * 0.9);
  const a = computeMinimumWage({ hourlyWage: w26, weeklyHours: 40 });
  const b = computeMinimumWage({ hourlyWage: w27, weeklyHours: 40 });
  const rows = [
    ['시간급', w26, w27],
    ['일급 (8시간)', a.dailyPay, b.dailyPay],
    ['주휴수당 (주 40시간)', a.weeklyHolidayPay, b.weeklyHolidayPay],
    ['월급 (209시간)', a.monthlyPay, b.monthlyPay],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>2026년 (10% 감액)</th><th>2027년 (10% 감액)</th><th>차이</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, v26, v27]) =>
      `<tr><td>${label}</td><td class="val">${num(v26)}</td><td class="val"><strong>${num(v27)}</strong></td><td class="val">+${num(v27 - v26)}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 수습 시작일부터 3개월 이내이고 1년 이상의 근로계약을 맺은 경우에만 최저임금의 10%를 뺄 수 있습니다(최저임금법 제5조 제2항, 시행령 제3조). 단순노무업무 종사자는 감액할 수 없습니다.</p>`;
}

/** 최저임금 산입·미산입 범위 표 (2027년 기준). */
function mwScopeTable() {
  const m27 = MIN_WAGE_2027 * 209;
  const m26 = MINIMUM_WAGE.hourly * 209;
  const rows = [
    ['기본급·직무수당 등 매월 정기 지급 임금', '산입', '매월 1회 이상 정기적으로 지급하는 임금'],
    ['상여금 (월 지급액 중)', `월 환산액의 25%까지 미산입 — ${won(Math.round(m27 * 0.25))}`, `2026년 ${won(Math.round(m26 * 0.25))}`],
    ['복리후생비 (식비·숙박비·교통비 등 통화)', `월 환산액의 7%까지 미산입 — ${won(Math.round(m27 * 0.07))}`, `2026년 ${won(Math.round(m26 * 0.07))}`],
    ['연장·야간·휴일근로 임금과 가산수당', '전액 미산입', '소정근로시간 밖의 근로에 대한 임금'],
    ['연차 미사용수당·법정 주휴일 외 유급휴일 수당', '전액 미산입', '소정의 근로일에 대한 임금이 아님'],
    ['현물 (통화 이외의 것)', '전액 미산입', '물품 등으로 지급하는 임금'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>임금 항목</th><th>2027년 최저임금 산입 여부</th><th>비고</th></tr></thead>
  <tbody>
${rows.map(([item, inc, note]) => `<tr><td>${item}</td><td><strong>${inc}</strong></td><td class="note">${note}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">최저임금법 제6조 제4항. 상여금·복리후생비의 미산입 한도는 그해 시간급 최저임금액을 기준으로 산정한 월 환산액(${num(m27)}원)에 비율을 곱한 금액입니다.</p>`;
}

/** 주 20시간 알바 월급 1,112,800원의 공제 방식별 실수령액 표. */
function mwDeductionTable() {
  const monthly = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).monthlyPay;
  const fr = withholdFreelance(monthly, '2027');
  const ins = employeePremiums(monthly, 2027);
  const rows = [
    ['공제 없음 (세전)', 0, monthly, '세전 월급 그대로'],
    ['2.2% 사업소득 원천징수 (2027년 지급분)', fr.total, fr.net, `소득세 ${num(fr.incomeTax)}원 + 지방소득세 ${num(fr.localTax)}원`],
    ['4대보험 약식 (근로자 부담)', ins.total, monthly - ins.total, `국민연금 ${num(ins.pension)}·건강 ${num(ins.health)}·장기요양 ${num(ins.longTermCare)}·고용 ${num(ins.employment)}`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공제 방식</th><th>공제액 (월)</th><th>월 실수령액</th><th>내역</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, ded, net, note], i) =>
      `<tr${i === 2 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${num(ded)}</td><td class="val"><strong>${num(net)}</strong></td><td class="note">${note}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2027년 시급 ${num(MIN_WAGE_2027)}원·주 20시간·월 ${num(monthly)}원 기준. 4대보험 약식은 2027년 요율(국민연금 10%·건강보험 7.19%·장기요양 13.90%·고용보험 2.0%)로 근로자 부담분만 계산했고 산재보험과 소득세는 뺐습니다. 일반 인적용역 프리랜서는 2027년 1월 1일 이후 지급분부터 2.2%(소득세 2% + 지방소득세 0.2%)이고, 의료보건·보험모집인·방문판매원·음료품 계약배달은 3.3%가 유지됩니다.</p>`;
}

const minimumWageGuide = {
  slug: 'minimum-wage-2027-weekly-holiday-pay',
  category: '급여·노동',
  h1: '2027 최저임금 10,700원과 주휴수당',
  title: '2027 최저임금 10,700원 — 알바 주휴수당·주급·월급 계산 총정리',
  description:
    '2027년 최저임금은 시간급 10,700원, 월 환산액 2,236,300원, 일급 85,600원입니다(고용노동부고시 제2026-60호). 2026년 10,320원보다 380원(3.7%) 올랐습니다. 주 15시간 이상 알바의 주휴수당 조건과 주 소정근로시간별 주휴수당·주급·월급 표, 209시간의 뜻, 5인 미만·수습 90%(9,630원)·최저임금 산입 범위, 미달 시 신고와 구제를 계산기와 같은 코드로 정리했습니다.',
  summary:
    '2027년 최저임금은 시급 10,700원, 월 2,236,300원입니다. 알바 주휴수당 조건과 주휴수당·주급·월급을 계산했습니다.',
  disclaimer:
    '이 글의 최저임금·주휴 규정은 2026년 12월 27일 확인 기준이며, 2027년 최저임금은 고용노동부고시 제2026-60호(2026년 8월 5일, 시행 2027년 1월 1일), 최저임금법(법률 제21534호, 2026년 12월 8일 시행)·최저임금법 시행령(대통령령 제36905호, 2026년 12월 7일 타법개정), 근로기준법(법률 제21784호, 2026년 12월 10일 시행)·근로기준법 시행령 제30조·별표 1·별표 2, 고용노동부 2027년 최저임금 안내, 최저임금위원회 보도자료(2026년 7월 14일), 고용노동부 주휴수당 행정해석(임금근로시간과-1736, 2021년 8월 4일)을 기준으로 확인했습니다. 계산 결과와 글의 숫자는 참고용이며 법률·노무 자문이 아닙니다. 실제 근로계약과 근무 형태에 따라 결론이 달라질 수 있으니 개별 사안은 고용노동부 상담센터(1350)나 공인노무사에게 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '2027 최저임금',
    '최저임금 10700원',
    '알바 주휴수당',
    '주휴수당 계산',
    '2027 최저임금 월급',
    '주휴수당 조건',
    '수습 최저임금 90%',
    '최저임금 산입 범위',
  ],
  relatedGuides: [
    'annual-leave-allowance-weekly-holiday-pay-2026',
    'overtime-night-holiday-pay-2026',
    'four-insurance-rates-2026-2027',
  ],
  related: ['part-time-pay', 'minimum-wage', 'salary', 'annual-leave'],
  faq: [
    {
      q: '2027년 최저임금은 얼마인가요?',
      a: `시간급 <strong>${num(MIN_WAGE_2027)}원</strong>입니다. 2026년 ${num(MINIMUM_WAGE.hourly)}원보다 380원(3.7%) 올랐고, 2027년 1월 1일부터 12월 31일까지 모든 사업장에 같은 금액이 적용됩니다(고용노동부고시 제2026-60호). 주 소정근로 40시간 기준 월 환산액은 ${won(MIN_WAGE_2027 * 209)}이고, 8시간 일급은 ${won(MIN_WAGE_2027 * 8)}입니다. 월 환산액에는 주휴 8시간이 포함돼 있습니다.`,
    },
    {
      q: '주 20시간 알바면 주휴수당이 얼마인가요?',
      a: `주 20시간(하루 4시간 × 5일)은 4주 평균 15시간 이상이라 주휴수당이 붙습니다. 주휴시간은 20 ÷ 40 × 8 = 4시간이고, 2027년 시급 ${num(MIN_WAGE_2027)}원으로 4시간 × 10,700원 = <strong>${won(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).weeklyHolidayPay)}</strong>입니다. 주급은 근무시간분 214,000원에 주휴수당을 더해 ${won(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).weeklyPay)}, 월급은 월 기준시간 104시간 × 10,700원으로 <strong>${won(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).monthlyPay)}</strong>입니다.`,
    },
    {
      q: '주 15시간 미만이면 주휴수당을 못 받나요?',
      a: `4주 동안을 평균해 1주 소정근로시간이 15시간 미만이면 근로기준법 제18조 제3항에 따라 주휴일 규정(제55조)이 적용되지 않아 법정 주휴수당은 없습니다. 정확히 15시간이면 대상이고, 2027년에는 주휴 3시간 × 10,700원 = ${won(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 15 }).weeklyHolidayPay)}이 붙습니다. 주휴수당이 없어도 최저임금 ${num(MIN_WAGE_2027)}원은 그대로 적용되고, 회사가 유급휴일을 따로 약정했다면 그 약정을 따릅니다.`,
    },
    {
      q: '월급에 주휴수당이 들어 있는지 어떻게 확인하나요?',
      a: `월급을 월 기준시간으로 나눠 시급이 ${num(MIN_WAGE_2027)}원 이상인지 보면 됩니다. 주 40시간이면 209시간이라 월급 ${won(MIN_WAGE_2027 * 209)} 이상이어야 하고, 이 금액에는 주휴 8시간분 85,600원이 이미 들어 있습니다. 주 20시간이면 104시간이라 월급 ${won(computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 }).monthlyPay)}이 기준입니다. 월급제는 주휴수당을 따로 더 주지 않아도 월 기준시간을 채우면 최저임금을 충족합니다.`,
    },
    {
      q: '수습 기간에는 최저임금의 90%만 줘도 되나요?',
      a: `1년 이상의 기간을 정해 근로계약을 맺고 수습 중이며 수습을 시작한 날부터 3개월 이내일 때만 최저임금의 10%를 줄일 수 있습니다(최저임금법 제5조 제2항, 시행령 제3조). 2027년에는 시급 ${num(Math.round(MIN_WAGE_2027 * 0.9))}원이고 월 환산 ${won(computeMinimumWage({ hourlyWage: Math.round(MIN_WAGE_2027 * 0.9), weeklyHours: 40 }).monthlyPay)}입니다. 1년 미만 계약이거나 단순노무업무(한국표준직업분류 대분류 9)라면 감액할 수 없고, 3개월이 지나면 ${num(MIN_WAGE_2027)}원을 줘야 합니다.`,
    },
    {
      q: '5인 미만 사업장도 최저임금·주휴수당이 적용되나요?',
      a: '둘 다 적용됩니다. 최저임금법은 근로자 1명 이상을 쓰는 모든 사업장에 적용되고(제3조 제1항), 주휴일 규정(근로기준법 제55조 제1항)은 시행령 별표 1에 들어 있어 5인 미만 사업장에도 적용됩니다. 다만 연차(제60조)와 연장·야간·휴일 가산수당(제56조)은 5인 미만에 적용되지 않습니다.',
    },
    {
      q: '최저임금보다 적게 받으면 어떻게 하나요?',
      a: '최저임금에 못 미치는 금액으로 정한 근로계약 부분은 무효이고, 최저임금과 같은 금액을 주기로 한 것으로 봅니다(최저임금법 제6조 제3항). 차액을 청구할 수 있고 임금채권 소멸시효는 3년입니다(근로기준법 제49조). 사업장 소재지 관할 지방고용노동관서에 진정을 내거나 고용노동부 상담센터(1350)에 문의하세요. 사용자는 3년 이하의 징역 또는 2천만원 이하의 벌금에 처해질 수 있습니다(제28조 제1항).',
    },
    {
      q: '2026년 12월에 일한 급여를 2027년 1월에 받으면 어느 최저임금이 적용되나요?',
      a: '근로를 제공한 기간이 기준입니다. 2026년 12월 근로분은 2027년 1월에 지급해도 2026년 최저임금 10,320원으로 판단하고, 2027년 1월 1일 이후 근로분부터 10,700원이 적용됩니다(최저임금법 제10조 제2항, 고시 적용 기간 2027.1.1~12.31). 급여 기간이 12월 21일~1월 20일처럼 해를 걸치면 기간별 근로시간에 각 연도 시급을 곱해 나눠 계산합니다.',
    },
    {
      q: '3.3%(2027년부터 2.2%)를 떼고 받는 알바도 최저임금이 적용되나요?',
      a: '최저임금은 근로기준법상 근로자에게 적용됩니다. 계약서에 프리랜서(사업소득 3.3% 원천징수)로 적혀 있어도 출퇴근 시간, 업무 지시, 보수 지급 방식 등 실질이 근로자에 해당하면 최저임금과 주휴수당이 적용될 수 있습니다. 반대로 독립해서 일을 맡기는 위탁 계약이라면 최저임금 대상이 아닙니다. 판단이 갈리면 고용노동부 상담(1350)이나 공인노무사에게 확인하세요.',
    },
  ],
  body: () => {
    const r14 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 14 });
    const r15 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 15 });
    const r16 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 16 });
    const r20 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 20 });
    const r20p = computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 20 });
    const r24 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 24 });
    const r30 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 30 });
    const r32 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 32 });
    const r40 = computeMinimumWage({ hourlyWage: MIN_WAGE_2027, weeklyHours: 40 });
    const r40p = computeMinimumWage({ hourlyWage: MINIMUM_WAGE.hourly, weeklyHours: 40 });
    const ins27 = employeePremiums(r20.monthlyPay, 2027);
    const pt20 = computePartTimePay({ hourlyWage: MIN_WAGE_2027, dailyHours: 4, weeklyDays: 5, deductionType: 'none' });
    const m27 = MIN_WAGE_2027 * 209;
    const bonusCap = Math.round(m27 * 0.25);
    const welfareCap = Math.round(m27 * 0.07);
    return `
<p class="lead">2027년 1월 1일부터 전국 모든 사업장의 최저임금이 시간급 <strong>${num(MIN_WAGE_2027)}원</strong>이 됩니다(고용노동부고시 제2026-60호, 2026년 8월 5일). 2026년 ${num(MINIMUM_WAGE.hourly)}원보다 380원(3.7%) 오른 금액이고, 주 소정근로 40시간 기준 월 환산액은 <strong>${won(r40.monthlyPay)}</strong>, 8시간 일급은 ${won(r40.dailyPay)}입니다. 이 ${num(m27)}원은 유급 주휴 8시간을 넣은 209시간을 기준으로 한 금액이라 주휴수당이 이미 들어 있습니다. 시급제 알바는 시급 10,700원에 주휴수당이 따로 붙으므로, 주 15시간 이상 일할 때 주휴수당·주급·월급이 어떻게 달라지는지 <a href="${UP}part-time-pay/">알바 급여 계산기</a>와 같은 코드로 계산해 정리했습니다. 2026년 12월에 일한 몫은 2027년 1월에 지급해도 10,320원이 기준입니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#overview">2027년 최저임금 10,700원 — 한눈에</a></li>
    <li><a href="#compare">2026년과 비교 — 시급 380원, 월급 79,420원</a></li>
    <li><a href="#hours209">209시간은 어떻게 나오나 — 월 환산액에 주휴수당이 들어 있다</a></li>
    <li><a href="#condition">알바 주휴수당 조건 — 4주 평균 15시간 이상, 개근</a></li>
    <li><a href="#hours">주 소정근로시간별 주휴수당·주급·월급</a></li>
    <li><a href="#parttime">하루 4시간 × 주 5일(주 20시간) 알바 계산</a></li>
    <li><a href="#exception">5인 미만·수습 90%·최저임금 산입 범위</a></li>
    <li><a href="#check">시급·주급·월급, 최저임금 미달 확인법</a></li>
    <li><a href="#claim">2027년 최저임금 위반 — 신고와 구제</a></li>
    <li><a href="#checklist">알바생·사장님 체크리스트</a></li>
  </ol>
</nav>

<h2 id="overview">1. 2027년 최저임금 10,700원 — 한눈에</h2>
<p>2027년 적용 최저임금은 2026년 7월 14일 최저임금위원회 전원회의에서 시간급 10,700원으로 의결됐고, 고용노동부가 8월 5일 고시 제2026-60호로 확정했습니다. 적용 기간은 2027년 1월 1일부터 12월 31일까지 1년입니다. 고시는 사업의 종류별 구분을 두지 않아 모든 업종·모든 사업장에 같은 금액이 적용되고, 도급제 근로자도 별도 금액 없이 같은 10,700원을 받습니다.</p>
${mwHistoryTable()}
<p>최저임금은 근로기준법상 근로자라면 고용 형태를 가리지 않고 적용됩니다. 정규직·기간제·단시간·아르바이트·청소년·외국인 근로자 모두 대상이고, 근로자가 1명뿐인 사업장도 포함됩니다(최저임금법 제3조 제1항). 제외되는 경우는 동거하는 친족만을 사용하는 사업, 가사사용인, 선원법을 적용받는 선원, 고용노동부장관의 적용제외 인가를 받은 사람뿐입니다.</p>
<p>적용 시기는 임금을 <strong>지급한 날</strong>이 아니라 <strong>근로를 제공한 기간</strong>이 기준입니다. 2026년 12월에 일한 급여를 2027년 1월에 지급하더라도 2026년 최저임금 ${num(MINIMUM_WAGE.hourly)}원으로 판단하고, 2027년 1월 1일부터 일한 몫에는 지급 시기와 관계없이 ${num(MIN_WAGE_2027)}원이 적용됩니다(최저임금법 제10조 제2항). 급여 기간이 해를 걸치면 12월과 1월 근로시간을 나눠 각각의 시급을 곱해야 합니다. 연말에 계약서와 급여표를 2027년 단가로 정비해 두지 않으면 1월부터 곧바로 미달이 됩니다.</p>
<p>최저임금에 연동된 제도도 함께 오릅니다. 2027년 실업급여 하한액은 ${num(MIN_WAGE_2027)}원 × 8시간 × 80% = ${won(MIN_WAGE_2027 * 8 * 0.8)}으로 2026년 상한액(68,100원)보다 높습니다(<a href="${UP}guides/unemployment-benefit-conditions-2026/">실업급여 수급 조건과 계산</a>).</p>

<h2 id="compare">2. 2026년과 비교 — 시급 380원, 월급 79,420원</h2>
<p>2026년 최저임금 ${num(MINIMUM_WAGE.hourly)}원과 비교하면 시간급은 380원(3.68%, 공식 표기는 3.7%) 올랐습니다. 주 40시간 근무자의 월 환산액은 ${num(r40p.monthlyPay)}원에서 ${num(r40.monthlyPay)}원으로 <strong>${num(r40.monthlyPay - r40p.monthlyPay)}원</strong>, 연 환산으로는 ${num(r40.annualPay - r40p.annualPay)}원 늘어납니다. 최근 5년 인상률 가운데 2023년(5.0%) 다음으로 높은 인상률입니다.</p>
${mwCompareTable()}
<p>고용노동부는 2027년 최저임금 인상으로 영향을 받는 근로자를 66만 명(영향률 3.8%, 고용형태별 근로실태조사 기준)으로 추정했습니다. 알바생이 많은 음식·숙박업, 도소매업처럼 인건비 비중이 큰 곳은 1월 전에 시급표를 다시 짜야 합니다. 시급만 10,700원으로 올리고 주휴수당을 빼면 최저임금 미달로 이어지기 쉽습니다.</p>

<h2 id="hours209">3. 209시간은 어떻게 나오나 — 월 환산액에 주휴수당이 들어 있다</h2>
<p>월 환산액 ${won(r40.monthlyPay)}의 기준이 되는 209시간은 이렇게 나옵니다. 주 40시간을 일하면 유급 주휴 8시간이 붙어 한 주가 48시간이 되고, 48시간 × 365일 ÷ 7일 ÷ 12개월 = 208.57시간을 반올림한 값이 209시간입니다. 여기에 시급 ${num(MIN_WAGE_2027)}원을 곱하면 ${num(MIN_WAGE_2027)} × 209 = ${won(r40.monthlyPay)}이 됩니다. 이 안에 주휴 8시간분 <strong>${won(r40.weeklyHolidayPay)}</strong>이 이미 들어 있으므로, 월급제로 ${won(r40.monthlyPay)}을 받는 근로자에게 주휴수당을 또 더하지 않아도 최저임금을 충족합니다.</p>
<p>주 40시간보다 적게 일하는 알바는 자기 주 소정근로시간에 주휴시간을 더해 같은 방식으로 월 기준시간을 구합니다. 예를 들어 주 20시간이면 (20 + 4) × 365 ÷ 12 ÷ 7 = 104.29시간을 반올림한 <strong>104시간</strong>이 월 기준시간이고, 104 × 10,700원 = ${won(r20.monthlyPay)}이 월급이 됩니다. 주 15시간이면 78시간(${won(r15.monthlyPay)}), 주 30시간이면 156시간(${won(r30.monthlyPay)})입니다. 주휴수당이 나오지 않는 주 14시간은 주휴 0시간으로 14 × 365 ÷ 12 ÷ 7 = 60.83 → 61시간, ${won(r14.monthlyPay)}입니다.</p>
<p>반대로 시급제 알바는 시급 10,700원에 주휴수당을 따로 받습니다. 주 15시간 이상인데 주휴수당을 주지 않으면 최저임금 미달과 주휴수당 미지급이 함께 문제가 됩니다. <a href="${UP}minimum-wage/">최저임금·주휴수당 계산기</a>에서 같은 식으로 확인할 수 있습니다.</p>

<h2 id="condition">4. 알바 주휴수당 조건 — 4주 평균 15시간 이상, 개근</h2>
<p>주휴수당은 사용자가 근로자에게 1주에 평균 1회 이상의 유급휴일을 보장해야 한다는 근로기준법 제55조 제1항에서 나옵니다. 그 유급휴일은 1주 동안의 소정근로일을 개근한 근로자에게 주며(근로기준법 시행령 제30조 제1항), 4주 동안(4주 미만 근로하면 그 기간)을 평균해 1주 소정근로시간이 15시간 미만인 근로자에게는 적용되지 않습니다(근로기준법 제18조 제3항). 정확히 15시간이면 대상입니다.</p>
<p>조건은 두 가지입니다. ① 4주 평균 주 소정근로시간이 15시간 이상, ② 그 주의 소정근로일을 개근. 소정근로시간은 근로계약서에 정한 근로시간이라 실제로 더 일했거나 덜 일한 시간이 아니라 계약서 기준으로 봅니다. <strong>개근</strong>은 결근이 없는 상태이고, 지각·조퇴는 결근으로 보지 않아 주휴수당이 나옵니다(고용노동부 상담). 휴게시간은 소정근로시간에 들어가지 않으므로, 하루 4시간을 계약했으면 그 4시간이 근로시간입니다.</p>
<p>주휴수당은 <strong>1일 소정근로시간 × 시급</strong>입니다. 통상근로자가 주 5일·하루 8시간(주 40시간)인 사업장에서 단시간 근로자의 주휴시간은 1주 소정근로시간 ÷ 40 × 8이고, 4주 소정근로시간을 통상근로자의 총 소정근로일수(20일)로 나눈 값과 같습니다(근로기준법 시행령 별표 2). 주 20시간이면 4시간, 주 30시간이면 6시간이고, 주 40시간 이상이면 8시간이 상한입니다.</p>
<p>주 15시간 이상이면 5인 미만 사업장에서도 주휴수당을 받습니다. 근로기준법 시행령 별표 1은 상시 4명 이하 사업장에도 제55조 제1항(주휴일)을 적용하도록 하고 있습니다. 반면 연차(제60조)와 연장·야간·휴일 가산수당(제56조)은 5인 미만에 적용되지 않습니다. 최저임금은 사업장 규모와 관계없이 적용됩니다.</p>
<p>그만두는 주에도 주휴수당이 붙는지가 자주 다툼이 됩니다. 고용노동부는 2021년 8월 4일 행정해석을 바꿔, <strong>1주간 근로관계가 유지되고 소정근로일에 개근했다면 다음 주에 근무가 예정돼 있지 않아도 주휴수당이 발생</strong>한다고 봅니다. 예를 들어 소정근로일이 월~금, 주휴일이 일요일이면 월~금 개근하고 토요일에 퇴직하면 받지 못하지만, 월~일요일까지 근로관계가 유지되고 다음 월요일에 퇴직하면 주휴수당이 발생합니다. 주 중간에 퇴사하면 그 주 소정근로일을 다 채우지 못해 주휴수당이 없습니다.</p>

<h2 id="hours">5. 주 소정근로시간별 주휴수당·주급·월급</h2>
<p>2027년 시급 ${num(MIN_WAGE_2027)}원 기준으로 주 소정근로시간을 바꿔 가며 계산하면 아래 표처럼 됩니다. 모두 통상근로자가 주 40시간인 사업장을 가정했고, <a href="${UP}part-time-pay/">알바 급여 계산기</a>·<a href="${UP}minimum-wage/">최저임금 계산기</a>와 같은 코드로 계산했습니다.</p>
${mwHoursTable()}
<p>가장 눈에 띄는 곳은 <strong>주 14시간과 15시간의 경계</strong>입니다. 주 14시간이면 주휴수당이 0원이고 주급은 ${won(r14.weeklyPay)}, 월급은 ${won(r14.monthlyPay)}입니다. 주 15시간이 되면 주휴 3시간 × 10,700원 = ${won(r15.weeklyHolidayPay)}이 붙어 주급 ${won(r15.weeklyPay)}, 월급 ${won(r15.monthlyPay)}이 됩니다. 한 시간을 더 일했을 뿐인데 월급은 ${num(r15.monthlyPay - r14.monthlyPay)}원(${(((r15.monthlyPay - r14.monthlyPay) / r14.monthlyPay) * 100).toFixed(1)}%)이 늘어납니다. 주 14시간으로 맞춰 놓은 알바라면 계약서를 한 번 확인해 보세요.</p>
<p>같은 논리로 주 16시간이면 3.2시간 ${won(r16.weeklyHolidayPay)}, 주 24시간이면 4.8시간 ${won(r24.weeklyHolidayPay)}, 주 32시간(주 4일 8시간)이면 6.4시간 ${won(r32.weeklyHolidayPay)}이 주휴수당입니다. 주 40시간은 8시간 ${won(r40.weeklyHolidayPay)}이 상한이고, 주급은 ${won(r40.weeklyPay)}, 월급은 ${won(r40.monthlyPay)}입니다.</p>

<h2 id="parttime">6. 하루 4시간 × 주 5일(주 20시간) 알바 계산</h2>
<p>가장 흔한 알바 형태인 하루 4시간·주 5일을 끝까지 계산해 보겠습니다. 주 20시간은 4주 평균 15시간 이상이라 주휴수당이 붙습니다. 2027년 시급 ${num(MIN_WAGE_2027)}원이면 주 근무시간분 20시간 × 10,700원 = ${won(r20.weeklyPay - r20.weeklyHolidayPay)}, 주휴수당 4시간 × 10,700원 = ${won(r20.weeklyHolidayPay)}을 합쳐 <strong>주급 ${won(r20.weeklyPay)}</strong>입니다. 월 기준시간은 104시간이라 <strong>월급은 ${won(r20.monthlyPay)}</strong>(세전)이 됩니다. <a href="${UP}part-time-pay/">알바 급여 계산기</a>에 시급 10,700원·하루 4시간·주 5일을 넣으면 같은 ${won(pt20.monthlyPay)}이 나옵니다.</p>
${mwWalkTable()}
<p>2026년 시급 10,320원 기준 월급은 ${won(r20p.monthlyPay)}이었습니다. 같은 104시간으로 2027년에는 ${won(r20.monthlyPay)}이 되어 월 ${num(r20.monthlyPay - r20p.monthlyPay)}원(+${(((r20.monthlyPay - r20p.monthlyPay) / r20p.monthlyPay) * 100).toFixed(1)}%) 오릅니다. 연 환산 ${won(r20.annualPay)}입니다. 주급도 ${won(r20p.weeklyPay)}에서 ${won(r20.weeklyPay)}으로 9,120원 오릅니다.</p>
<p>세전 월급 ${won(r20.monthlyPay)}에서 공제가 붙으면 실수령액이 달라집니다. 2027년 1월 1일부터 고용보험은 한 사업장에서 월 보수 80만원 이상이면 근로시간과 관계없이 가입되고(고용보험법 시행령 제3조), 국민연금·건강보험은 1개월 이상 계속 근무하고 월 60시간(주 15시간) 이상일 때 사업장가입 대상입니다. 사업소득으로 계약한 일반 인적용역 프리랜서는 2027년 지급분부터 2.2%를 원천징수합니다.</p>
${mwDeductionTable()}
<p>일반 인적용역 원천징수는 2027년 1월 1일 이후 지급분부터 소득세 2% + 지방소득세 0.2% = <strong>2.2%</strong>로 내려갔고(소득세법 제129조, 법률 제22151호, 2026.12.22 공포·2027.1.1 시행), 2027년 귀속분은 2028년 5월에 종합소득세 신고를 해야 합니다. 의료보건·보험모집인·방문판매원·음료품 계약배달은 3.3%가 유지됩니다. 4대보험 약식은 근로자 부담분만 계산한 값으로 국민연금 5%(${num(ins27.pension)}원), 건강보험 3.595%(${num(ins27.health)}원), 장기요양 ${num(ins27.longTermCare)}원, 고용보험 1.0%(${num(ins27.employment)}원)이고 산재보험은 사업주 부담이라 빠져 있습니다. 단시간 4대보험 적용에도 예외가 있으니 사업장에 확인하세요. 2027년 요율 전체는 <a href="${UP}guides/four-insurance-rates-2026-2027/">4대보험 요율 총정리 2026~2027</a>에 정리했습니다.</p>

<h2 id="exception">7. 5인 미만·수습 90%·최저임금 산입 범위</h2>
<p>최저임금에는 예외와 계산에서 빼는 임금이 있어 월급명세서를 그대로 비교하면 판정을 틀리기 쉽습니다. 먼저 <strong>수습 감액</strong>부터 봅니다. 1년 이상의 기간을 정해 근로계약을 맺고 수습 중에 있으며 수습을 시작한 날부터 3개월 이내인 사람은 최저임금의 10%를 줄일 수 있습니다(최저임금법 제5조 제2항, 시행령 제3조). 2027년에는 시급 ${num(Math.round(MIN_WAGE_2027 * 0.9))}원, 월 환산 ${won(computeMinimumWage({ hourlyWage: Math.round(MIN_WAGE_2027 * 0.9), weeklyHours: 40 }).monthlyPay)}입니다. 1년 미만 계약이거나 단순노무업무(한국표준직업분류 대분류 9)에 종사하면 감액할 수 없고, 3개월이 지나면 ${num(MIN_WAGE_2027)}원을 줘야 합니다.</p>
${mwProbationTable()}
<p>다음은 <strong>최저임금 산입 범위</strong>입니다. 최저임금은 매월 1회 이상 정기적으로 지급하는 임금을 시간급으로 환산해 비교하며(최저임금법 제6조 제4항), 일부 임금은 아예 빼거나 월 환산액의 일정 비율까지만 빼 줍니다. 2027년 월 환산액 ${won(m27)} 기준으로 계산하면 아래와 같습니다.</p>
${mwScopeTable()}
<p>예를 들어 월급제 근로자가 월 60만원의 상여금을 받으면, 그중 ${won(bonusCap)}은 최저임금 계산에서 빠지고 ${won(600000 - bonusCap)}만 최저임금 비교대상에 들어갑니다. 식대를 월 20만원 받으면 ${won(welfareCap)}까지 빠지고 나머지 ${won(200000 - welfareCap)}은 산입됩니다.</p>
<p><strong>5인 미만 사업장</strong>이라면 최저임금과 주휴수당은 그대로 적용되고 연장·야간·휴일 가산수당과 연차만 빠집니다. 최저임금도 주휴수당도 받지 못하는 경우는 4주 평균 15시간 미만이거나 최저임금 적용 제외 사유에 해당할 때뿐입니다.</p>

<h2 id="check">8. 시급·주급·월급, 최저임금 미달 확인법</h2>
<p>최저임금 미달 여부는 ① 최저임금에 산입하지 않는 임금을 뺀 뒤 ② 임금을 해당 기간의 적용기준 시간으로 나눠 시간급으로 환산하고 ③ 10,700원과 비교하는 순서로 판정합니다(최저임금법 제6조 제4항, 시행령 제5조). 시급제는 시급이 10,700원 이상이면 되고, 주 15시간 이상이면 주휴수당이 별도로 붙습니다.</p>
<p><strong>일급제</strong>는 일급을 1일 소정근로시간으로 나눕니다. 8시간 일하고 일급 85,600원이면 10,700원으로 정확히 기준을 맞춘 것입니다. 7시간 일하고 일급 74,900원을 받으면 74,900 ÷ 7 = 10,700원이고, 7시간인데 일급 74,000원이면 10,571원으로 미달입니다.</p>
<p><strong>주급제</strong>는 주급을 1주의 최저임금 적용기준 시간(주 소정근로 + 주휴시간)으로 나눕니다. 주 20시간·주급 ${won(r20.weeklyPay)}이면 20 + 4 = 24시간으로 나눠 10,700원으로 기준을 맞춘 것입니다. 주급이 ${won(r20.weeklyPay)}보다 적으면 미달입니다.</p>
<p><strong>월급제</strong>는 월급을 월 기준시간으로 나눕니다. 주 40시간이면 209시간이라 월급 ${won(r40.monthlyPay)} 이상이어야 하고, 주 20시간이면 104시간이라 ${won(r20.monthlyPay)} 이상이어야 합니다. 월급제 월 환산액에는 주휴수당이 들어 있으므로 "월급에 주휴수당이 포함돼 있다"는 말이 맞는지 먼저 기준시간으로 확인하세요. 월급이 ${won(r40.monthlyPay)} 이상이면 주휴수당을 따로 주지 않아도 위법은 아니지만, 월급이 기준보다 적고 주휴수당도 없다면 미달입니다.</p>
<p>근로계약서에 시급이나 월급을 최저임금보다 낮게 적으셨다면, 그 부분은 무효이고 최저임금과 같은 금액을 지급하기로 한 것으로 봅니다(최저임금법 제6조 제3항). 최저임금이 올랐다는 이유로 기존 임금을 깎는 것도 금지됩니다(같은 조 제2항). 계약서에 프리랜서(3.3%)로 적혀 있더라도 실질이 근로자에 해당하면 최저임금과 주휴수당이 적용될 수 있습니다(고용노동부 상담 1350).</p>

<h2 id="claim">9. 2027년 최저임금 위반 — 신고와 구제</h2>
<p>사용자가 최저임금보다 적은 임금을 지급하거나 최저임금을 이유로 종전 임금을 낮추면 <strong>3년 이하의 징역 또는 2천만원 이하의 벌금</strong>에 처해집니다(최저임금법 제28조 제1항, 징역과 벌금 병과 가능). 도급인이 인건비 단가를 최저임금 미만으로 정해 수급인이 임금을 덜 주면 도급인이 연대 책임을 지고(같은 법 제6조 제7항), 시정지시를 이행하지 않으면 2년 이하의 징역 또는 1천만원 이하의 벌금입니다(제28조 제2항). 사용자는 최저임금액과 산입하지 않는 임금, 효력발생 연월일 등을 게시하거나 알려야 하고, 이를 어기면 100만원 이하의 과태료가 붙습니다(제11조, 제31조 제1항).</p>
<p>최저임금을 못 받았다면 사업장 소재지 관할 지방고용노동관서에 진정을 내거나 고용노동부 상담센터(1350)·노동포털에서 절차를 안내받을 수 있습니다. 퇴사 후에도 임금채권 소멸시효 3년(근로기준법 제49조) 안이면 차액을 청구할 수 있고, 최저임금법 위반의 공소시효는 5년입니다(고용노동부 상담). 근로계약서, 급여명세서, 출퇴근 기록, 통장 입금 내역을 모아 두면 판정이 빨라집니다.</p>

<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>이 사이트의 최저임금 계산기·알바 급여 계산기 엔진은 아직 2026년 최저임금(${num(MINIMUM_WAGE.hourly)}원)을 기준으로 미달 여부를 판정하므로, 2027년 기준을 확인할 때는 시급 칸에 ${num(MIN_WAGE_2027)}원을 넣고 결과가 ${num(MIN_WAGE_2027)}원 이상인지 직접 비교하세요. 주휴시간은 통상근로자가 주 40시간(주 5일·1일 8시간)인 사업장을 가정해 min(주 소정근로, 40) ÷ 40 × 8로 계산합니다. 계산기는 수습 감액, 최저임금 산입 범위(상여금·복리후생비), 연장·야간·휴일 가산, 5인 미만 차이를 반영하지 않습니다. 6번 표의 4대보험 약식은 2027년 요율(국민연금 10%·건강보험 7.19%·장기요양 13.90%·고용보험 2.0%)로 다시 계산해 산재보험과 소득세를 뺀 값이고, 계산기의 4대보험 선택지는 2026년 요율을 씁니다.</p>
</div>

<h2 id="checklist">10. 알바생·사장님 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>2027년 1월 1일 근로분부터 10,700원</strong>
    <p>2026년 12월 근로분은 1월에 지급해도 10,320원입니다. 급여 기간이 해를 걸치면 나눠 계산하세요.</p>
  </li>
  <li>
    <strong>주 15시간 이상이면 주휴수당</strong>
    <p>4주 평균 15시간 이상이고 그 주 소정근로일을 개근하면 발생합니다. 정확히 15시간도 대상이고, 주 20시간이면 주휴 4시간 ${won(r20.weeklyHolidayPay)}입니다.</p>
  </li>
  <li>
    <strong>주급·월급은 기준시간으로 나눠 시급 환산</strong>
    <p>주 40시간이면 209시간 ${won(r40.monthlyPay)}, 주 20시간이면 104시간 ${won(r20.monthlyPay)}, 주 15시간이면 78시간 ${won(r15.monthlyPay)}이 월 기준입니다.</p>
  </li>
  <li>
    <strong>월 환산액에는 주휴수당이 포함</strong>
    <p>${won(r40.monthlyPay)}에는 주휴 8시간분 ${won(r40.weeklyHolidayPay)}이 들어 있습니다. 월급제는 주휴수당을 또 더하지 않습니다.</p>
  </li>
  <li>
    <strong>수습 90%는 요건을 다 갖출 때만</strong>
    <p>1년 이상 계약, 수습 시작 후 3개월 이내, 단순노무업무가 아닐 때만 ${num(Math.round(MIN_WAGE_2027 * 0.9))}원이 가능합니다. 3개월이 지나면 ${num(MIN_WAGE_2027)}원입니다.</p>
  </li>
  <li>
    <strong>상여금·식대는 25%·7%까지 빼고 본다</strong>
    <p>2027년 월 환산액 기준 상여금 ${won(bonusCap)}, 복리후생비 ${won(welfareCap)}까지 최저임금 산입에서 뺄 수 있습니다. 연장·야간·휴일 가산수당은 전액 제외입니다.</p>
  </li>
  <li>
    <strong>사장님: 1월 1일 전에 단가표·계약서·게시물 정비</strong>
    <p>최저임금 알림 의무 위반은 100만원 이하 과태료입니다. 시급만 올리고 주휴수당을 빼면 미달이 나기 쉬워 주급 단위로 다시 계산하세요.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>알바 급여(주휴수당) 계산하기</strong>
    <p>시급·하루 근무시간·주 근무일수를 넣으면 주 소정근로시간과 주휴수당을 구해 주급·월급·연봉과 공제별 실수령액을 한 줄씩 보여줍니다. 2027년 기준은 시급 ${num(MIN_WAGE_2027)}원을 넣으세요.</p>
  </div>
  <a class="btn" href="${UP}part-time-pay/">알바 급여 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}part-time-pay/">알바 급여 계산기 (주휴수당)</a>
  <a href="${UP}minimum-wage/">최저임금·주휴수당 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}annual-leave/">연차수당 계산기</a>
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}guides/annual-leave-allowance-weekly-holiday-pay-2026/">연차수당 계산과 주휴수당 조건 2026</a>
  <a href="${UP}guides/overtime-night-holiday-pay-2026/">연장·야간·휴일수당 계산 2026</a>
  <a href="${UP}guides/unemployment-benefit-conditions-2026/">실업급여 수급 조건과 계산 2026</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

// ── 25편: 대출 이자 계산 — 원리금균등·원금균등·만기일시 ──────────────────────
/** 기준 사례: 3억원·연 4.5%·30년. 이 글의 표와 예시는 모두 이 입력 하나에서 나온다. */
const LOAN_DEMO = { principal: 300_000_000, annualRate: 0.045, months: 360 };
const loanDemo = (method, over = {}) => computeLoan({ ...LOAN_DEMO, method, ...over });

/** 2026년 1월 재산정 공시된 5대 시중은행·카카오뱅크 가계 주택담보대출 중도상환수수료율(%). */
const LOAN_FEES_2026 = [
  { bank: 'KB국민은행', fixed: 0.75, variable: 0.55 },
  { bank: '신한은행', fixed: 0.59, variable: 0.69 },
  { bank: '하나은행', fixed: 0.65, variable: 0.78 },
  { bank: 'NH농협은행', fixed: 0.63, variable: 0.93 },
  { bank: '우리은행', fixed: 0.71, variable: 0.95 },
  { bank: '카카오뱅크', fixed: 0, variable: 0 },
];

/** 3억원·연 4.5%·30년 원리금균등 계산 단계 표. */
function loanWalkTable() {
  const r = loanDemo('equal-payment');
  const first = r.schedule[0];
  const last = r.schedule.at(-1);
  const rows = [
    ['① 대출 원금', `${num(LOAN_DEMO.principal)}원`, '3억원'],
    ['② 월 이자율', '0.375%', '연 4.5% ÷ 12'],
    ['③ 첫 달 이자', `${num(first.interest)}원`, `${num(LOAN_DEMO.principal)} × 0.375%`],
    ['④ 첫 달 원금', `${num(first.principal)}원`, `월 납입액 ${num(r.monthlyPayment)}원 − 이자`],
    ['⑤ 월 납입액', `${num(r.monthlyPayment)}원`, '원금 × r(1+r)^n ÷ ((1+r)^n − 1), r = 0.375%, n = 360'],
    ['⑥ 총 이자', `${num(r.totalInterest)}원`, '360회 이자의 합'],
    ['⑦ 총 상환액', `${num(r.totalPayment)}원`, '원금 + 총 이자'],
    ['⑧ 마지막 달 납입액', `${num(last.payment)}원`, `반올림 차이를 마지막 회차가 흡수(월 납입액과 ${num(r.monthlyPayment - last.payment)}원 차이)`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, formula], i) =>
      `<tr${i === 4 ? ' class="hl"' : ''}><td>${label}</td><td class="val"><strong>${value}</strong></td><td class="note">${formula}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 3억원·연 4.5%·30년(360개월) 원리금균등상환, 고정금리 가정입니다. <a href="${UP}loan/">대출 이자 계산기</a>에 같은 값을 넣으면 같은 금액이 나옵니다.</p>`;
}

/** 세 가지 상환 방식 비교표 (3억원·연 4.5%·30년). */
function loanCompareTable() {
  const ep = loanDemo('equal-payment');
  const pr = loanDemo('equal-principal');
  const bl = loanDemo('bullet');
  const share = (x) => `${((x.totalInterest / x.totalPayment) * 100).toFixed(1)}%`;
  const rows = [
    ['첫 달 납입액', num(ep.firstPayment), num(pr.firstPayment), num(bl.firstPayment)],
    ['마지막 달 납입액', num(ep.lastPayment), num(pr.lastPayment), num(bl.lastPayment)],
    ['총 이자', `<strong>${num(ep.totalInterest)}</strong>`, num(pr.totalInterest), num(bl.totalInterest)],
    ['총 상환액', num(ep.totalPayment), num(pr.totalPayment), num(bl.totalPayment)],
    ['총 상환액 중 이자 비중', share(ep), share(pr), share(bl)],
    ['원리금균등 대비 총 이자', '—', `−${num(ep.totalInterest - pr.totalInterest)}`, `+${num(bl.totalInterest - ep.totalInterest)}`],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>원리금균등</th><th>원금균등</th><th>만기일시</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, a, b, c], i) =>
      `<tr${i === 2 ? ' class="hl"' : ''}><td>${label}</td><td class="val">${a}</td><td class="val">${b}</td><td class="val">${c}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 3억원·연 4.5%·30년(360개월), 고정금리 가정입니다. 원리금균등은 매달 ${num(ep.monthlyPayment)}원(마지막 달 ${num(ep.lastPayment)}원 — 원 단위 반올림 차이), 원금균등은 매달 원금 ${num(pr.schedule[0].principal)}원에 남은 잔액의 이자가 붙습니다. 만기일시는 매달 이자 ${num(bl.monthlyPayment)}원을 내다 360회차에 원금과 이자를 합쳐 ${num(bl.lastPayment)}원을 갚습니다.</p>`;
}

/** 금리별 월 납입액·총 이자 표 (3억원·30년 원리금균등). */
function loanRateTable() {
  const rates = [3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0];
  const base = loanDemo('equal-payment');
  const rows = rates
    .map((rate) => {
      const r = loanDemo('equal-payment', { annualRate: rate / 100 });
      const diff = r.monthlyPayment - base.monthlyPayment;
      const diffText = diff === 0 ? '—' : `${diff > 0 ? '+' : '−'}${num(Math.abs(diff))}`;
      return `<tr${rate === 4.5 ? ' class="hl"' : ''}>
    <td class="val">${rate.toFixed(1)}%</td>
    <td class="val"><strong>${num(r.monthlyPayment)}</strong></td>
    <td class="val">${num(r.totalInterest)}</td>
    <td class="val">${diffText}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>연 이자율</th><th>월 납입액</th><th>총 이자</th><th>4.5% 대비 월 납입액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 3억원·30년(360개월) 원리금균등상환, 고정금리 가정, <a href="${UP}loan/">대출 이자 계산기</a>와 같은 코드로 계산했습니다. 실제 금리는 2026년 12월 17일 기준 5대 은행 변동형 4.45~6.75%, 고정형 4.20~6.18% 범위에 있습니다.</p>`;
}

/** 기간별 월 납입액·총 이자 표 (3억원·연 4.5% 원리금균등). */
function loanTermTable() {
  const years = [10, 15, 20, 25, 30, 40];
  const base = loanDemo('equal-payment');
  const rows = years
    .map((year) => {
      const r = loanDemo('equal-payment', { months: year * 12 });
      const diff = r.totalInterest - base.totalInterest;
      const diffText = diff === 0 ? '—' : `${diff > 0 ? '+' : '−'}${num(Math.abs(diff))}`;
      return `<tr${year === 30 ? ' class="hl"' : ''}>
    <td class="val">${year}년 (${year * 12}개월)</td>
    <td class="val"><strong>${num(r.monthlyPayment)}</strong></td>
    <td class="val">${num(r.totalInterest)}</td>
    <td class="val">${diffText}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>상환 기간</th><th>월 납입액</th><th>총 이자</th><th>30년 대비 총 이자</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 3억원·연 4.5% 원리금균등상환, 고정금리 가정입니다. 계산기의 상환 기간 입력 범위는 1~600개월입니다.</p>`;
}

/** 회차별 원금·이자·잔액 표 (3억원·연 4.5%·30년 원리금균등). */
function loanScheduleTable() {
  const r = loanDemo('equal-payment');
  const marks = [1, 12, 60, 120, 180, 240, 300, 360];
  const rows = marks
    .map((m) => {
      const s = r.schedule[m - 1];
      const share = `${((s.interest / s.payment) * 100).toFixed(1)}%`;
      return `<tr${m === 60 ? ' class="hl"' : ''}>
    <td class="val">${m}회</td>
    <td class="val">${num(s.payment)}</td>
    <td class="val">${num(s.principal)}</td>
    <td class="val">${num(s.interest)}</td>
    <td class="val">${share}</td>
    <td class="val">${num(s.balance)}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>회차</th><th>납입액</th><th>원금</th><th>이자</th><th>이자 비중</th><th>남은 잔액</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 3억원·연 4.5%·30년 원리금균등상환. 이자 비중은 그 회차 납입액 가운데 이자가 차지하는 비율입니다. 회차별 전체 스케줄은 <a href="${UP}loan/">대출 이자 계산기</a>에서 볼 수 있습니다.</p>`;
}

/** 2026년 5대 은행 중도상환수수료율 표. */
function loanFeeTable() {
  const rows = LOAN_FEES_2026.map(({ bank, fixed, variable }) => {
    const fee = Math.round(LOAN_DEMO.principal * (variable / 100) * (2 / 3));
    const fmt = (rate) => (rate === 0 ? '면제' : `${rate.toFixed(2)}%`);
    return `<tr${bank === '우리은행' ? ' class="hl"' : ''}>
    <td>${bank}</td>
    <td class="val">${fmt(fixed)}</td>
    <td class="val"><strong>${fmt(variable)}</strong></td>
    <td class="val">${fee === 0 ? '0원' : num(fee)}</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>은행</th><th>고정금리형</th><th>변동금리형</th><th>3억원 1년 뒤 전액 상환 (변동)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 2026년 1월 재산정돼 2026년 중 체결한 계약에 적용되는 가계 주택담보대출(부동산담보) 요율입니다(은행연합회 소비자포털 공시·각 은행 공시). 고정금리형은 금리변동주기·고정금리기간이 3년 이상이며, 카카오뱅크는 2027년 6월 30일 신청분까지 면제합니다. 2027년 요율은 2027년 1월에 공시될 예정입니다. 3억원 1년 뒤 전액 상환은 3년 기준 잔존 2년(2/3)을 곱한 값입니다.</p>`;
}

/** 대출약정서 인지세 표. */
function loanStampTable() {
  const rows = [
    ['5,000만원 이하', '0원 (비과세)', '0원'],
    ['5,000만원 초과 ~ 1억원 이하', '7만원', '3만 5,000원'],
    ['1억원 초과 ~ 10억원 이하', '15만원', '7만 5,000원'],
    ['10억원 초과', '35만원', '17만 5,000원'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>약정서 기재금액</th><th>인지세</th><th>차주 부담 (50%)</th></tr></thead>
  <tbody>
${rows
  .map(
    ([range, tax, half], i) =>
      `<tr${i === 2 ? ' class="hl"' : ''}><td>${range}</td><td class="val"><strong>${tax}</strong></td><td class="val">${half}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">인지세법 제3조 제1항 제2호·제6조 제8호. 이자를 뺀 대출금액이 기준이고, 전자문서로 작성해도 과세대상입니다(같은 조 제3항). 은행 대출거래약정서 표준약관은 은행과 차주가 50%씩 부담하도록 하고 있습니다.</p>`;
}

/** 장기주택저당차입금 이자상환액 소득공제 한도 표. */
function loanDeductionTable() {
  const rows = [
    ['15년 이상 + 고정금리 + 비거치식 분할상환', '2,000만원'],
    ['15년 이상 + 고정금리 또는 비거치식 분할상환', '1,800만원'],
    ['15년 이상, 그 밖의 방식', '800만원'],
    ['10년 이상 15년 미만 + 고정금리 또는 비거치식 분할상환', '600만원'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>상환기간·방식</th><th>연간 공제 한도</th></tr></thead>
  <tbody>
${rows
  .map(
    ([cond, limit], i) =>
      `<tr${i === 1 ? ' class="hl"' : ''}><td>${cond}</td><td class="val"><strong>${limit}</strong></td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">소득세법 제52조 제5항·제6항. 주택임차차입금(전세대출) 이자 공제·주택청약종합저축 공제와 합산한 한도입니다. 대상은 과세기간 종료일 현재 무주택 또는 1주택 세대의 세대주이면서 취득 당시 기준시가 6억원 이하 주택을 취득하려고 저당권을 설정한 대출의 이자를 낸 근로소득자입니다(세대 구성원을 포함해 2주택 이상이면 제외).</p>`;
}

const loanInterestGuide = {
  slug: 'loan-interest-repayment-2026',
  category: '금융',
  h1: '대출 이자 계산, 3가지 상환 방식 비교',
  title: '대출 이자 계산 — 원리금균등·원금균등·만기일시 비교 (2026년 12월 금리)',
  description:
    '3억원을 연 4.5%로 30년 빌리면 원리금균등은 월 1,520,056원, 총 이자 247,220,123원입니다. 원금균등보다 4,416만원, 만기일시보다 1억 5,778만원 더 냅니다. 2026년 12월 기준금리 3.25%·코픽스 3.74%·주택담보대출 평균 4.98% 상황과 금리별·기간별 표, 회차별 이자 비중, 중도상환수수료 3년 룰·인지세·대환 손익분기, 장기주택저당차입금 이자 소득공제까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '3억원·연 4.5%·30년 대출을 원리금균등·원금균등·만기일시로 비교했습니다. 월 납입액과 총 이자, 중도상환 계산까지 정리했습니다.',
  disclaimer:
    '이 글의 금리·수수료·제도는 2026년 12월 28일 확인 기준이며, 한국은행 통화정책방향(2026년 11월 26일)·기준금리 3.25%, 은행연합회 2026년 11월 코픽스(신규취급액 3.74%)와 2026년 중도상환수수료율 공시, 한국은행 2026년 10월 금융기관 가중평균금리(주택담보대출 4.98%), 금융위원회 가계부채 점검회의 보도자료(2026년 12월 10일)·스트레스 DSR 행정지도 변경 예고(공고 제2026-848호), 금융소비자 보호에 관한 법률 제20조·같은 법 감독규정 제14조 제6항 제9호, 인지세법 제3조·제6조, 소득세법 제52조 제5항·제6항, 이자제한법 제2조와 각 시행령을 기준으로 확인했습니다. 금리는 매일 움직이고 은행별 우대금리·수수료가 다르므로 실제 조건은 거래 은행의 약정서와 대출 실행 화면에서 확인하세요. 계산 결과와 글의 숫자는 참고용이며 금융·법률 자문이 아닙니다. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '대출 이자 계산',
    '원리금균등상환 계산',
    '원금균등상환',
    '만기일시상환',
    '대출 이자 계산기',
    '중도상환수수료',
    '주택담보대출 이자',
    '대출 상환 방식',
  ],
  relatedGuides: ['dsr-loan-limit-2026', 'jeonse-conversion-rate-2026', 'deposit-interest-tax-2026'],
  related: ['loan', 'dsr', 'deposit'],
  faq: [
    {
      q: '3억원을 연 4.5%로 30년 빌리면 한 달에 얼마를 내나요?',
      a: `원리금균등상환으로 <strong>${won(loanDemo('equal-payment').monthlyPayment)}</strong>입니다. 첫 달 납입액 가운데 이자가 ${won(loanDemo('equal-payment').schedule[0].interest)}, 원금이 ${won(loanDemo('equal-payment').schedule[0].principal)}이고, 360회를 다 갚으면 총 이자 ${won(loanDemo('equal-payment').totalInterest)}을 더해 모두 ${won(loanDemo('equal-payment').totalPayment)}을 냅니다. 같은 조건에서 원금균등은 첫 달 ${won(loanDemo('equal-principal').firstPayment)}에서 시작해 마지막 달 ${won(loanDemo('equal-principal').lastPayment)}으로 줄어들고 총 이자는 ${won(loanDemo('equal-principal').totalInterest)}입니다.`,
    },
    {
      q: '원리금균등과 원금균등 중 뭐가 유리한가요?',
      a: `총 이자만 보면 원금균등이 항상 적습니다. 3억원·연 4.5%·30년이면 원금균등 ${won(loanDemo('equal-principal').totalInterest)}으로 원리금균등 ${won(loanDemo('equal-payment').totalInterest)}보다 ${won(loanDemo('equal-payment').totalInterest - loanDemo('equal-principal').totalInterest)}(${(((loanDemo('equal-payment').totalInterest - loanDemo('equal-principal').totalInterest) / loanDemo('equal-payment').totalInterest) * 100).toFixed(1)}%) 적습니다. 대신 첫 달 납입액이 ${won(loanDemo('equal-principal').firstPayment)}으로 원리금균등(${won(loanDemo('equal-payment').firstPayment)})보다 ${won(loanDemo('equal-principal').firstPayment - loanDemo('equal-payment').firstPayment)} 많아 초기 부담을 감당할 수 있어야 합니다. 두 방식의 누적 납입액은 282회차에 처음으로 원금균등 쪽이 적어집니다.`,
    },
    {
      q: '만기일시상환은 총 이자가 얼마나 많나요?',
      a: `3억원·연 4.5%·30년 만기일시상환이면 매달 이자 ${won(loanDemo('bullet').monthlyPayment)}만 내다가 360회차에 원금 3억원과 그 달 이자를 합친 ${won(loanDemo('bullet').lastPayment)}을 한 번에 갚습니다. 총 이자 ${won(loanDemo('bullet').totalInterest)}으로 원리금균등보다 ${won(loanDemo('bullet').totalInterest - loanDemo('equal-payment').totalInterest)} 많습니다. 마이너스통장, 전세자금대출, 만기 일시상환 신용대출에 흔한 방식입니다. 만기에 목돈을 준비할 계획이 없다면 이자를 가장 많이 내는 방식입니다.`,
    },
    {
      q: '금리가 1%포인트 오르면 부담이 얼마나 늘어나나요?',
      a: `3억원·30년 원리금균등에서 연 4.5%가 5.5%로 오르면 월 납입액은 ${won(loanDemo('equal-payment').monthlyPayment)}에서 ${won(loanDemo('equal-payment', { annualRate: 0.055 }).monthlyPayment)}으로 ${won(loanDemo('equal-payment', { annualRate: 0.055 }).monthlyPayment - loanDemo('equal-payment').monthlyPayment)} 늘고, 총 이자는 ${won(loanDemo('equal-payment', { annualRate: 0.055 }).totalInterest - loanDemo('equal-payment').totalInterest)} 늘어납니다. 원금 1억원당으로 보면 30년 기준 월 약 6만 1,000원입니다(1억원·4.5% ${won(loanDemo('equal-payment', { principal: 100_000_000 }).monthlyPayment)} → 5.5% ${won(loanDemo('equal-payment', { principal: 100_000_000, annualRate: 0.055 }).monthlyPayment)}).`,
    },
    {
      q: '상환 기간을 30년에서 20년으로 줄이면 얼마나 아끼나요?',
      a: `3억원·연 4.5% 원리금균등에서 20년으로 줄이면 월 납입액이 ${won(loanDemo('equal-payment').monthlyPayment)}에서 ${won(loanDemo('equal-payment', { months: 240 }).monthlyPayment)}으로 ${won(loanDemo('equal-payment', { months: 240 }).monthlyPayment - loanDemo('equal-payment').monthlyPayment)} 늘어나는 대신 총 이자는 ${won(loanDemo('equal-payment').totalInterest)}에서 ${won(loanDemo('equal-payment', { months: 240 }).totalInterest)}으로 ${won(loanDemo('equal-payment').totalInterest - loanDemo('equal-payment', { months: 240 }).totalInterest)} 줄어듭니다. 15년이면 월 ${won(loanDemo('equal-payment', { months: 180 }).monthlyPayment)}, 총 이자 ${won(loanDemo('equal-payment', { months: 180 }).totalInterest)}입니다. 반대로 40년으로 늘리면 월 부담은 ${won(loanDemo('equal-payment').monthlyPayment - loanDemo('equal-payment', { months: 480 }).monthlyPayment)} 줄지만 총 이자는 ${won(loanDemo('equal-payment', { months: 480 }).totalInterest - loanDemo('equal-payment').totalInterest)} 늘어납니다.`,
    },
    {
      q: '중도상환수수료는 얼마이고 언제부터 0원인가요?',
      a: `금융소비자보호법 제20조 제1항 제4호에 따라 대출계약 성립일부터 3년 이내에 갚을 때만 부과할 수 있고, 3년이 지나면 0원입니다. 계산식은 중도상환원금 × 수수료율 × (잔존일수 ÷ 대출기간)인데, 만기가 3년을 넘으면 대출일부터 3년째 되는 날을 만기로 봅니다. 3억원을 0.65% 요율로 받고 1년 뒤 전액 갚으면 3억원 × 0.65% × 2/3 = ${won(loanFeeExample(300_000_000, 0.65, 2))}입니다. 2026년 공시된 5대 은행 변동금리형 주담대 요율은 0.55~0.95%이고, 2027년 요율은 2027년 1월에 새로 공시될 예정입니다.`,
    },
    {
      q: '금리가 낮은 곳으로 갈아타면 언제부터 이득인가요?',
      a: `3억원·연 4.5%·30년 원리금균등을 18개월 갚은 뒤(잔액 ${won(loanDemo('equal-payment').schedule[17].balance)}) 4.0%로 342개월 대환하면 월 납입액이 ${won(loanDemo('equal-payment').monthlyPayment - loanDemo('equal-payment', { months: 342, principal: loanDemo('equal-payment').schedule[17].balance, annualRate: 0.04 }).monthlyPayment)} 줄고 남은 이자는 ${won(loanDemo('equal-payment').schedule.slice(18).reduce((s, x) => s + x.interest, 0) - loanDemo('equal-payment', { months: 342, principal: loanDemo('equal-payment').schedule[17].balance, annualRate: 0.04 }).totalInterest)} 줄어듭니다. 중도상환수수료(0.65%)가 ${won(Math.round(loanDemo('equal-payment').schedule[17].balance * 0.0065 * 0.5))}이니 약 ${(Math.round(loanDemo('equal-payment').schedule[17].balance * 0.0065 * 0.5) / (loanDemo('equal-payment').monthlyPayment - loanDemo('equal-payment', { months: 342, principal: loanDemo('equal-payment').schedule[17].balance, annualRate: 0.04 }).monthlyPayment)).toFixed(1)}개월이면 수수료를 회수합니다. 인지세 7만 5,000원과 근저당 말소 비용도 더해 계산하세요.`,
    },
    {
      q: '주택담보대출 이자도 연말정산 소득공제가 되나요?',
      a: `요건을 갖추면 됩니다(소득세법 제52조 제5항·제6항). 과세기간 종료일 현재 무주택 또는 1주택 세대의 세대주(근로소득자)이고, 취득 당시 기준시가 6억원 이하 주택을 취득하려고 저당권을 설정한 대출의 이자를 냈다면 이자상환액을 근로소득금액에서 공제합니다. 한도는 상환기간 15년 이상이면서 고정금리·비거치식 분할상환이면 연 2,000만원, 둘 중 하나만 해당하면 1,800만원, 그 밖에는 800만원, 10년 이상 15년 미만이면 600만원입니다. 세대 구성원을 포함해 2주택 이상이면 공제되지 않습니다.`,
    },
    {
      q: '개인에게 돈을 빌리면 이자는 최대 얼마까지 받을 수 있나요?',
      a: `은행·대부업자처럼 인가·등록을 마친 곳이 아닌 개인 간 금전소비대차는 이자제한법 제2조와 시행령에 따라 연 20%가 상한입니다(2021년 7월 7일부터). 20%를 넘는 부분의 이자 약정은 무효이고, 이미 냈으면 초과분은 원금에 충당했다가 남으면 반환을 청구할 수 있습니다. 선이자를 미리 뗀 경우에는 실제로 받은 금액을 원본으로 봅니다. 은행 대출은 이자제한법 대신 은행법·금융소비자보호법과 금융당국 규제를 받습니다.`,
    },
  ],
  body: () => {
    const ep = loanDemo('equal-payment');
    const pr = loanDemo('equal-principal');
    const bl = loanDemo('bullet');
    const ep55 = loanDemo('equal-payment', { annualRate: 0.055 });
    const ep60 = loanDemo('equal-payment', { annualRate: 0.06 });
    const ep20 = loanDemo('equal-payment', { months: 240 });
    const ep15 = loanDemo('equal-payment', { months: 180 });
    const ep10 = loanDemo('equal-payment', { months: 120 });
    const ep40 = loanDemo('equal-payment', { months: 480 });
    const m1e = loanDemo('equal-payment', { principal: 100_000_000 });
    const m1e55 = loanDemo('equal-payment', { principal: 100_000_000, annualRate: 0.055 });
    const p5lo = loanDemo('equal-payment', { principal: 500_000_000, annualRate: 0.04 });
    const p5hi = loanDemo('equal-payment', { principal: 500_000_000, annualRate: 0.05 });
    const first12Interest = ep.schedule.slice(0, 12).reduce((s, x) => s + x.interest, 0);
    const first12Principal = ep.schedule.slice(0, 12).reduce((s, x) => s + x.principal, 0);
    const first60Interest = ep.schedule.slice(0, 60).reduce((s, x) => s + x.interest, 0);
    const first60Principal = ep.schedule.slice(0, 60).reduce((s, x) => s + x.principal, 0);
    const first120Interest = ep.schedule.slice(0, 120).reduce((s, x) => s + x.interest, 0);
    const first180Interest = ep.schedule.slice(0, 180).reduce((s, x) => s + x.interest, 0);
    const first36Ep = ep.schedule.slice(0, 36).reduce((s, x) => s + x.payment, 0);
    const first36Pr = pr.schedule.slice(0, 36).reduce((s, x) => s + x.payment, 0);
    const bal18 = ep.schedule[17].balance;
    const remInterest18 = ep.schedule.slice(18).reduce((s, x) => s + x.interest, 0);
    const partial18 = computeLoan({ principal: bal18 - 100_000_000, annualRate: 0.045, months: 342, method: 'equal-payment' });
    const partial18Fee = Math.round(100_000_000 * 0.0065 * 0.5);
    const refi18 = computeLoan({ principal: bal18, annualRate: 0.04, months: 342, method: 'equal-payment' });
    const refi18Fee = Math.round(bal18 * 0.0065 * 0.5);
    const refi18Monthly = ep.monthlyPayment - refi18.monthlyPayment;
    const refi18Save = remInterest18 - refi18.totalInterest;
    const refi18Break = refi18Fee / refi18Monthly;
    const refi18Low = computeLoan({ principal: bal18, annualRate: 0.042, months: 342, method: 'equal-payment' });
    const refi18LowMonthly = ep.monthlyPayment - refi18Low.monthlyPayment;
    const refi18LowBreak = refi18Fee / refi18LowMonthly;
    const bal60 = ep.schedule[59].balance;
    const remInterest60 = ep.schedule.slice(60).reduce((s, x) => s + x.interest, 0);
    const partial60 = computeLoan({ principal: bal60 - 100_000_000, annualRate: 0.045, months: 300, method: 'equal-payment' });
    const refi60 = computeLoan({ principal: bal60, annualRate: 0.04, months: 300, method: 'equal-payment' });
    return `
<p class="lead">3억원을 연 4.5%로 30년 동안 빌리면 매달 얼마를 갚게 될까요. 상환 방식에 따라 첫 달 납입액이 <strong>${won(bl.monthlyPayment)}</strong>(만기일시)부터 <strong>${won(pr.firstPayment)}</strong>(원금균등)까지 달라지고, 30년 동안 내는 총 이자는 ${won(pr.totalInterest)}에서 ${won(bl.totalInterest)}까지 벌어집니다. 2026년 12월 지금, 한국은행 기준금리는 연 3.25%로 올랐고 주택담보대출 평균금리는 연 4.98%로 2012년 3월 이후 가장 높은 수준입니다. 이 글은 <a href="${UP}loan/">대출 이자 계산기</a>와 같은 코드로 원리금균등·원금균등·만기일시 세 방식의 월 납입액과 총 이자를 계산하고, 중도상환수수료·인지세·대환 손익분기·이자 소득공제까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#overview">2026년 12월 대출 금리 — 기준금리 3.25%</a></li>
    <li><a href="#methods">상환 방식 3가지 — 구조부터 다릅니다</a></li>
    <li><a href="#walk">3억원·연 4.5%·30년 계산 단계</a></li>
    <li><a href="#compare">세 방식 비교 — 원금균등은 총 이자가 4,416만원 적다</a></li>
    <li><a href="#rate">금리별 월 납입액·총 이자</a></li>
    <li><a href="#term">기간별 월 납입액·총 이자</a></li>
    <li><a href="#schedule">회차별 이자 비중 — 초반 5년은 대부분 이자</a></li>
    <li><a href="#prepay">중도상환·대환 — 수수료와 손익분기</a></li>
    <li><a href="#deduction">주택담보대출 이자 소득공제</a></li>
    <li><a href="#checklist">상환 방식 선택과 대출 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="overview">1. 2026년 12월 대출 금리 — 기준금리 3.25%, 주담대 평균 4.98%</h2>
<p>한국은행 금융통화위원회는 2026년 11월 26일 기준금리를 연 3.00%에서 <strong>3.25%</strong>로 0.25%p 올렸습니다. 올해 7월(2.75%)·8월(3.00%)에 이은 세 번째 인상이고, 12월에는 기준금리를 정하는 회의가 없어 3.25%가 유지되고 있습니다. 다음 결정회의는 2027년 1월 14일입니다.</p>
<p>대출금리의 바로미터인 코픽스(COFIX)도 12월 16일 공개된 11월 신규취급액 기준 연 <strong>3.74%</strong>로 전달보다 0.12%p 올라 2023년 12월 이후 가장 높았습니다. 은행권 주택담보대출 평균금리는 10월 기준 연 4.98%로 6개월 연속 상승해 2012년 3월(5.00%) 이후 최고였습니다(11월분은 12월 29일 발표 예정).</p>
<p>특히 12월 17일 기준 5대 은행의 변동형(6개월) 주담대 금리는 연 4.45~6.75%, 고정형(5년)은 연 4.20~6.18%로 <strong>변동금리가 고정금리보다 상단 0.57%p, 하단 0.25%p 높은 역전</strong> 상태입니다. 두 달 전에는 고정금리가 더 높았지만 코픽스 상승과 은행채 5년물 금리 하락으로 뒤집혔습니다.</p>
<p>빌릴 수 있는 한도는 DSR(총부채원리금상환비율)이 정합니다. 은행권 40%, 2금융권 50%이고, 수도권·규제지역 주담대에는 스트레스 금리 3.0%p를 100% 얹는 3단계가 적용됩니다. 금융위원회는 2026년 12월 10일 가계부채 점검회의에서 지방 비규제지역 주담대만 2027년 6월 30일까지 2단계(스트레스 금리 50% 적용)를 유지하기로 했고, 2027년 상반기 스트레스 금리는 12월 말 은행연합회 고시로 정해집니다. 신용대출은 총 잔액 1억원을 넘을 때만 스트레스 DSR이 붙습니다. 자세한 계산은 <a href="${UP}guides/dsr-loan-limit-2026/">DSR 대출한도 계산법</a>과 <a href="${UP}dsr/">DSR 대출한도 계산기</a>에 정리했습니다.</p>
<p>금리가 오르면 같은 소득으로 빌릴 수 있는 금액도 줄어듭니다. 금융권 단순 계산으로 연소득 6,000만원 차주가 수도권에서 30년 변동형 주담대를 받을 때(DSR 40%·스트레스 3.0%p) 4.5%면 약 2억 8,600만원, 5.0%면 약 2억 7,300만원으로 1,300만원가량 줄어듭니다. 연말에는 은행 가계대출 총량관리로 문턱이 더 높아지기도 합니다(KB국민은 7월부터 주택구입 목적 주담대 3억원 한도, 우리은행은 12월 15~31일 신용대출·마이너스통장 한도 1,000만원 축소).</p>

<h2 id="methods">2. 상환 방식 3가지 — 구조부터 다릅니다</h2>
<p>같은 원금·금리·기간이라도 상환 방식에 따라 매달 내는 돈과 총 이자가 달라집니다. 주택담보대출에서 고르는 방식은 세 가지입니다.</p>
<h3>원리금균등상환 — 매달 같은 금액</h3>
<p>매달 갚는 원금과 이자의 합계가 같도록 맞춘 방식입니다. 월 납입액은 <strong>원금 × r(1+r)^n ÷ ((1+r)^n − 1)</strong>로 계산합니다(r = 연 이자율 ÷ 12, n = 개월 수). 연 4.5%·30년이면 r = 0.375%, n = 360입니다. 초기에는 이자 비중이 커서 3억원·연 4.5% 기준 첫 달 ${won(ep.monthlyPayment)} 가운데 이자가 ${won(ep.schedule[0].interest)}, 원금이 ${won(ep.schedule[0].principal)}이고 시간이 지날수록 원금 비중이 커집니다.</p>
<h3>원금균등상환 — 처음에 많이, 갈수록 적게</h3>
<p>매달 갚는 원금이 3억원 ÷ 360개월 = <strong>${won(pr.schedule[0].principal)}</strong>으로 일정한 방식입니다. 이자는 남은 잔액에만 붙기 때문에 매달 줄어들고, 납입액은 첫 달 ${won(pr.firstPayment)}에서 마지막 달 ${won(pr.lastPayment)}까지 내려갑니다. 원금이 빨리 줄어 총 이자가 세 방식 가운데 가장 적지만, 초기 납입액이 가장 큽니다.</p>
<h3>만기일시상환 — 이자만 내다 만기에 원금</h3>
<p>매달 이자 ${won(bl.monthlyPayment)}만 내고, 만기(360회차)에 원금 3억원과 그 달 이자를 합친 <strong>${won(bl.lastPayment)}</strong>을 한 번에 갚습니다. 총 이자는 3억원 × 4.5% × 30년 = ${won(bl.totalInterest)}으로, 세 방식 가운데 가장 많습니다. 마이너스통장, 전세자금대출 등 만기에 원금을 한 번에 갚는 상품에 흔합니다.</p>
<p>정리하면 같은 조건에서 <strong>총 이자는 원금균등, 원리금균등, 만기일시 순으로 많아집니다.</strong> 어느 쪽이 유리한지는 총 이자만으로 정해지지 않습니다. 매달 나가는 돈이 일정한 편이 나은지, 초기 부담을 감당하고 이자를 아끼는 편이 나은지에 따라 선택이 달라집니다.</p>

<h2 id="walk">3. 3억원·연 4.5%·30년 계산 단계</h2>
<p>가장 흔한 조건인 3억원·연 4.5%·30년 원리금균등을 <a href="${UP}loan/">대출 이자 계산기</a>에 넣은 결과를 단계별로 풀면 아래와 같습니다.</p>
${loanWalkTable()}
<p>첫 달 납입액 ${won(ep.monthlyPayment)}의 74.0%에 해당하는 ${won(ep.schedule[0].interest)}이 이자이고, 원금은 ${won(ep.schedule[0].principal)}(26.0%)만 줄어듭니다. 마지막 회차는 반올림 차이를 흡수해 ${won(ep.lastPayment)}으로 월 납입액보다 ${num(ep.monthlyPayment - ep.lastPayment)}원 적습니다. 계산기에서 상환 방식을 바꾸면 다른 두 방식의 월 납입액과 총 이자도 함께 비교됩니다.</p>

<h2 id="compare">4. 세 방식 비교 — 원금균등은 총 이자가 4,416만원 적다</h2>
${loanCompareTable()}
<p>원금균등의 총 이자는 ${won(pr.totalInterest)}으로 원리금균등(${won(ep.totalInterest)})보다 <strong>${won(ep.totalInterest - pr.totalInterest)}(${(((ep.totalInterest - pr.totalInterest) / ep.totalInterest) * 100).toFixed(1)}%)</strong> 적습니다. 원금을 매달 ${won(pr.schedule[0].principal)}씩 꾸준히 갚아 잔액이 빠르게 줄기 때문입니다. 대신 첫 달 납입액은 ${won(pr.firstPayment)}으로 원리금균등보다 ${won(pr.firstPayment - ep.firstPayment)} 많고, 첫 3년(36개월) 동안 내는 돈은 ${won(first36Pr)}으로 원리금균등(${won(first36Ep)})보다 ${won(first36Pr - first36Ep)} 많습니다.</p>
<p>두 방식의 월 납입액은 142회차에 원금균등이 ${won(pr.schedule[141].payment)}으로 원리금균등(${won(ep.schedule[141].payment)})보다 적어지며 역전되고, 누적 납입액은 282회차(23년 6개월)에야 원금균등이 더 적어집니다. 초기 현금흐름이 빠듯하다면 원리금균등이, 여유가 있고 오래 갚을 계획이라면 원금균등이 맞습니다.</p>
<p>만기일시는 총 이자 ${won(bl.totalInterest)}으로 원리금균등보다 ${won(bl.totalInterest - ep.totalInterest)}, 원금균등보다 ${won(bl.totalInterest - pr.totalInterest)} 많습니다. 30년 내내 원금 3억원이 그대로 남아 이자가 붙기 때문입니다. 매달 내는 이자는 ${won(bl.monthlyPayment)}으로 가장 적지만, 360회차에 ${won(bl.lastPayment)}을 준비해야 합니다.</p>

<h2 id="rate">5. 금리별 월 납입액·총 이자</h2>
<p>2026년 12월 실제 금리는 4%대 후반에서 6%대까지 분포합니다. 3억원·30년 원리금균등 기준으로 연 이율을 3.0%부터 6.0%까지 바꿔 계산하면 아래와 같습니다.</p>
${loanRateTable()}
<p>4.5%에서 5.5%로 1%p 오르면 월 납입액이 ${won(ep55.monthlyPayment - ep.monthlyPayment)}, 총 이자가 ${won(ep55.totalInterest - ep.totalInterest)}(${(((ep55.totalInterest - ep.totalInterest) / ep.totalInterest) * 100).toFixed(1)}%) 늘어납니다. 6.0%면 월 ${won(ep60.monthlyPayment)}·총 이자 ${won(ep60.totalInterest)}으로 4.5%보다 월 ${won(ep60.monthlyPayment - ep.monthlyPayment)}, 총 이자 ${won(ep60.totalInterest - ep.totalInterest)} 많습니다. 원금 1억원당으로는 월 ${won(m1e55.monthlyPayment - m1e.monthlyPayment)}입니다(${won(m1e.monthlyPayment)} → ${won(m1e55.monthlyPayment)}).</p>
<p>원금이 커지면 차이도 비례해서 커집니다. 5억원·30년 원리금균등을 연 4.0%로 받으면 월 ${won(p5lo.monthlyPayment)}·총 이자 ${won(p5lo.totalInterest)}이지만, 5.0%면 월 ${won(p5hi.monthlyPayment)}·총 이자 ${won(p5hi.totalInterest)}으로 월 ${won(p5hi.monthlyPayment - p5lo.monthlyPayment)}, 총 이자 ${won(p5hi.totalInterest - p5lo.totalInterest)}이 늘어납니다. 고정·변동 금리가 뒤바뀐 시기인 만큼 두 유형을 각각 계산해 비교하세요(<a href="${UP}rates/">2026년 요율 총정리</a>).</p>

<h2 id="term">6. 기간별 월 납입액·총 이자</h2>
<p>금리가 같아도 상환 기간을 바꾸면 월 납입액과 총 이자가 크게 달라집니다. 3억원·연 4.5% 원리금균등 기준입니다.</p>
${loanTermTable()}
<p>30년을 20년으로 줄이면 월 납입액이 ${won(ep.monthlyPayment)}에서 ${won(ep20.monthlyPayment)}으로 ${won(ep20.monthlyPayment - ep.monthlyPayment)} 늘어나는 대신 총 이자는 ${won(ep.totalInterest)}에서 ${won(ep20.totalInterest)}으로 <strong>${won(ep.totalInterest - ep20.totalInterest)}(${(((ep.totalInterest - ep20.totalInterest) / ep.totalInterest) * 100).toFixed(1)}%)</strong> 줄어듭니다. 15년이면 월 ${won(ep15.monthlyPayment)}·총 이자 ${won(ep15.totalInterest)}, 10년이면 월 ${won(ep10.monthlyPayment)}·총 이자 ${won(ep10.totalInterest)}입니다.</p>
<p>반대로 40년으로 늘리면 월 납입액은 ${won(ep.monthlyPayment - ep40.monthlyPayment)} 줄지만, 총 이자는 ${won(ep40.totalInterest)}으로 ${won(ep40.totalInterest - ep.totalInterest)} 늘어납니다(40년 만기는 상품이 제한적이라 참고용). DSR 한도는 만기가 길수록 유리해지지만, 그만큼 오래 이자를 냅니다.</p>

<h2 id="schedule">7. 회차별 이자 비중 — 초반 5년은 대부분 이자</h2>
<p>원리금균등은 매달 납입액이 같아도 그 안의 이자와 원금 비중이 계속 바뀝니다. 3억원·연 4.5%·30년 스케줄에서 몇 회차를 떼어 보면 아래와 같습니다.</p>
${loanScheduleTable()}
<p>첫 1년(12회) 동안 낸 ${won(first12Interest + first12Principal)} 가운데 이자가 ${won(first12Interest)}(73.5%), 원금은 ${won(first12Principal)}입니다. 5년(60회)까지는 이자 ${won(first60Interest)}, 원금 ${won(first60Principal)}으로 원금은 3억원의 8.8%만 줄었고 잔액은 ${won(ep.schedule[59].balance)}이 남았습니다. 10년까지 낸 이자 ${won(first120Interest)}은 30년 총 이자의 49.6%입니다.</p>
<p>15년(180회) 시점에는 원금 33.8%를 갚은 상태(${won(ep.schedule[179].balance)} 남음)이고, 그때까지 낸 이자 ${won(first180Interest)}이 총 이자의 69.7%입니다. 25년 시점 잔액 ${won(ep.schedule[299].balance)}이고, 마지막 5년(301~360회)에 갚는 원금 ${won(ep.schedule[299].balance)}은 전체 원금의 27.2%입니다. 원금을 빨리 줄일수록 이자 절감액이 커집니다.</p>

<h2 id="prepay">8. 중도상환·부분상환·대환 — 수수료와 손익분기</h2>
<h3>중도상환수수료 — 3년 이내에만, 실비용만</h3>
<p>중도상환수수료는 금융소비자보호법 제20조 제1항 제4호에 따라 대출계약이 성립한 날부터 <strong>3년 이내에 상환할 때만</strong> 부과할 수 있습니다. 3년이 지나면 어떤 명목으로도 받을 수 없습니다. 2025년 1월 13일부터는 감독규정 제14조 제6항 제9호에 따라 기회비용·인지세·모집비용 같은 실제 비용 안에서만 부과하고, 요율은 매년 1월 다시 계산해 협회에 공시합니다(2026년 1월 1일부터 상호금융·새마을금고에도 적용).</p>
<p>계산식은 <strong>중도상환원금 × 수수료율 × (잔존일수 ÷ 대출기간)</strong>입니다. 이때 대출기간은 실제 만기가 아니라 수수료 부과기간이고, 만기가 3년을 넘으면 대출일부터 3년째 되는 날을 만기로 봅니다(30년 만기 대출이라도 분모는 3년, 1,095일). 3억원을 연 0.65% 요율로 받고 1년 뒤(잔존 2년) 전액 갚으면 3억원 × 0.65% × 2/3 = ${won(loanFeeExample(300_000_000, 0.65, 2))}이고, 같은 대출에서 1억원만 부분 상환하면 1억원 × 0.65% × 2/3 = ${won(loanFeeExample(100_000_000, 0.65, 2))}입니다. 2년 뒤면 잔존 1/3이라 ${won(loanFeeExample(300_000_000, 0.65, 1))}, 실행 직후면 ${won(loanFeeExample(300_000_000, 0.65, 3))}입니다.</p>
${loanFeeTable()}
<p>2027년 요율은 2027년 1월 공시 예정이라 현재 정해지지 않았습니다. 요율은 계약·대환 시점 공시값이 약정 기간 내내 적용되고, 대환하면 3년 부과기간이 다시 시작됩니다.</p>
<h3>부분상환 — 18개월 뒤 1억원을 갚으면</h3>
<p>3억원·연 4.5%·30년 원리금균등을 18개월 갚은 뒤의 잔액은 ${won(bal18)}, 남은 이자는 ${won(remInterest18)}입니다. 이 시점에 1억원을 중도상환하고 남은 342개월을 같은 4.5%로 다시 계산하면 월 납입액은 ${won(partial18.monthlyPayment)}으로 줄고 남은 이자는 ${won(partial18.totalInterest)}이 되어 <strong>${won(remInterest18 - partial18.totalInterest)}</strong>을 아낍니다. 중도상환수수료(0.65%, 잔존 절반)는 ${won(partial18Fee)}입니다. 같은 1억원을 5년(60개월) 뒤에 갚으면 잔액 ${won(bal60)}에서 월 ${won(partial60.monthlyPayment)}, 남은 이자 ${won(partial60.totalInterest)}으로 ${won(remInterest60 - partial60.totalInterest)}을 아끼고 수수료는 0원입니다.</p>
<h3>대환(갈아타기) — 수수료를 언제 회수하나</h3>
<p>같은 시점(18개월 경과, 잔액 ${won(bal18)})에서 금리 4.5%를 4.0%로 낮춰 342개월로 대환하면 월 납입액이 ${won(refi18.monthlyPayment)}으로 ${won(refi18Monthly)} 줄고, 남은 이자는 ${won(refi18Save)} 줄어듭니다. 중도상환수수료(0.65%) ${won(refi18Fee)}을 월 절감액으로 나누면 손익분기는 약 <strong>${refi18Break.toFixed(1)}개월</strong>입니다. 금리 차이가 0.3%p(4.2%)라면 월 절감액이 ${won(refi18LowMonthly)}으로 줄어 수수료만으로도 ${refi18LowBreak.toFixed(1)}개월이 걸립니다. 여기에 인지세(차주 7만 5,000원)와 근저당 말소 비용을 더하면 손익분기는 조금 더 길어집니다. 5년(60개월)이 지나 3년 부과기간이 끝난 뒤라면 수수료가 0원이라 ${won(ep.monthlyPayment - refi60.monthlyPayment)}의 월 절감액으로 바로 이득이 납니다(남은 이자 ${won(remInterest60 - refi60.totalInterest)} 절감).</p>
${loanStampTable()}
<p>인지세는 약정서 기재금액(이자 제외)이 5,000만원을 넘을 때만 붙습니다. 3억원이면 15만원이고 표준약관대로 절반씩 부담하면 차주 부담은 7만 5,000원이며, 대환은 새 약정서라 인지세가 다시 발생합니다. 또 대환은 지금의 여신심사(DSR 40%와 스트레스 DSR)를 다시 통과해야 하고, 대환대출 인프라에서는 잔액보다 많이(증액) 빌릴 수 없습니다. 우대금리 조건(급여이체·카드 사용)까지 확인한 뒤 결정하세요.</p>

<h2 id="deduction">9. 주택담보대출 이자 소득공제</h2>
<p>주택을 사려고 받은 장기주택저당차입금의 이자를 냈다면 연말정산에서 소득공제를 받을 수 있습니다(소득세법 제52조 제5항·제6항). 과세기간 종료일 현재 무주택이거나 1주택을 보유한 세대의 세대주(근로소득자)가 취득 당시 기준시가 <strong>6억원 이하</strong> 주택을 취득하려고 저당권을 설정한 대출의 이자를 냈을 때 공제합니다. 세대 구성원 보유분을 포함해 2주택 이상이면 제외됩니다.</p>
${loanDeductionTable()}
<p>3억원·연 4.5%·30년 원리금균등의 첫해 이자는 ${won(first12Interest)}입니다. 상환기간 15년 이상이면서 비거치식 분할상환(거치기간 1년 이내)이면 한도가 1,800만원, 고정금리이기까지 하면 2,000만원이라 이자 전액이 한도 안에 들어옵니다. 요건을 못 갖추면 한도가 800만원으로 줄어듭니다. 이 공제는 세액공제가 아니라 근로소득금액에서 이자를 빼는 소득공제라, 소득세율 구간에 따라 줄어드는 세금이 달라집니다. 전세대출은 원리금 상환액의 40%, 연 400만원 한도로 따로 공제합니다(같은 조 제4항).</p>

<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>대출 이자 계산기는 연 이자율을 12로 나눈 월 이율을 쓰고, 이자·원금·납입액을 원 단위로 반올림한 뒤 마지막 회차가 남은 잔액을 모두 흡수합니다. 그래서 3억원·4.5%·30년 원리금균등의 마지막 회차는 ${won(ep.lastPayment)}으로 매달 납입액 ${won(ep.monthlyPayment)}과 ${num(ep.monthlyPayment - ep.lastPayment)}원 차이가 납니다. 금리가 끝까지 고정된다고 가정하고, 거치기간·변동금리 재산정·우대금리·중도상환수수료·인지세·근저당 설정비는 반영하지 않습니다. DSR·스트레스 DSR 대출한도는 <a href="${UP}dsr/">DSR 대출한도 계산기</a>에서 따로 확인하세요.</p>
</div>

<h2 id="checklist">10. 상환 방식 선택과 대출 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>총 이자만 보면 원금균등</strong>
    <p>3억원·4.5%·30년 총 이자는 원금균등 ${won(pr.totalInterest)}, 원리금균등 ${won(ep.totalInterest)}으로 ${won(ep.totalInterest - pr.totalInterest)} 차이입니다. 다만 첫 달 ${won(pr.firstPayment)}을 감당할 수 있어야 합니다.</p>
  </li>
  <li>
    <strong>매달 같은 금액이면 원리금균등</strong>
    <p>월 ${won(ep.monthlyPayment)}으로 30년 내내 일정하지만, 첫 5년 납입액의 70.9%가 이자입니다.</p>
  </li>
  <li>
    <strong>만기일시는 만기 상환 계획이 있을 때만</strong>
    <p>매달 ${won(bl.monthlyPayment)}으로 가장 가볍지만 총 이자 ${won(bl.totalInterest)}으로 원리금균등보다 ${won(bl.totalInterest - ep.totalInterest)} 많고, 만기에 ${won(bl.lastPayment)}을 준비해야 합니다.</p>
  </li>
  <li>
    <strong>금리 1%p는 3억·30년에서 월 ${won(ep55.monthlyPayment - ep.monthlyPayment)}</strong>
    <p>1억원당 월 ${won(m1e55.monthlyPayment - m1e.monthlyPayment)}입니다. 변동형(4.45~6.75%)과 고정형(4.20~6.18%)을 각각 넣어 비교하세요.</p>
  </li>
  <li>
    <strong>기간을 줄이면 이자가 크게 줄어듭니다</strong>
    <p>20년으로 줄이면 월 ${won(ep20.monthlyPayment - ep.monthlyPayment)}이 늘고 총 이자 ${won(ep.totalInterest - ep20.totalInterest)}을 아낍니다.</p>
  </li>
  <li>
    <strong>3년 안에 갚을 계획이면 중도상환수수료 확인</strong>
    <p>3억원을 1년 뒤 갚으면 변동형 요율(0.55~0.95%) 기준 ${won(loanFeeExample(300_000_000, 0.55, 2))}~${won(loanFeeExample(300_000_000, 0.95, 2))}, 3년이 지나면 0원입니다.</p>
  </li>
  <li>
    <strong>대환은 (수수료 + 인지세 + 말소비용) ÷ 월 절감액</strong>
    <p>잔액 ${won(bal18)}·4.5%→4.0%·18개월 경과면 수수료를 ${refi18Break.toFixed(1)}개월에 회수하고, 0.3%p 차이면 ${refi18LowBreak.toFixed(1)}개월입니다. 새 대출의 DSR 심사와 3년 수수료 기간도 보세요.</p>
  </li>
  <li>
    <strong>연말정산 소득공제 요건 확인</strong>
    <p>기준시가 6억원 이하 주택, 무주택·1주택 세대주, 15년 이상·비거치식이면 연 최대 2,000만원 이자상환액을 소득공제합니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>대출 이자 계산하기</strong>
    <p>원금·연 이자율·상환 기간·상환 방식을 넣으면 세 방식의 월 납입액과 총 이자, 회차별 상환 스케줄을 한 번에 비교합니다.</p>
  </div>
  <a class="btn" href="${UP}loan/">대출 이자 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}loan/">대출 이자 계산기 (원리금균등·원금균등·만기일시)</a>
  <a href="${UP}dsr/">DSR 대출한도 계산기</a>
  <a href="${UP}deposit/">예금·적금 이자 계산기</a>
  <a href="${UP}guides/dsr-loan-limit-2026/">2026~2027 DSR 대출한도 계산법</a>
  <a href="${UP}guides/deposit-interest-tax-2026/">예금·적금 이자와 이자소득세 15.4%</a>
  <a href="${UP}guides/jeonse-conversion-rate-2026/">전월세 전환율 5.25%, 월세 얼마?</a>
  <a href="${UP}rates/">2026년 요율 총정리</a>
</div>
`;
  },
};

/** 중도상환수수료 계산 — 3년(36개월) 기준으로 남은 연수(remainingYears)만큼 비례 적용. */
function loanFeeExample(principal, ratePercent, remainingYears) {
  return Math.round(principal * (ratePercent / 100) * (remainingYears / 3));
}


// ── 26편: 주식 평단가·물타기 ───────────────────────────────────────────

/**
 * 2026년 국내주식 거래비용. 거래세는 증권거래세법 시행령 제5조 개정(2026.1.2 양도분부터 적용),
 * 유관기관 제비용·위탁수수료는 2026년 12월 각 증권사 공시 기준이다.
 */
const STOCK_COST_2026 = {
  /** 코스피: 증권거래세 0.05% + 농어촌특별세 0.15% */
  kospiTax: 0.002,
  /** 코스닥: 증권거래세 0.20% (농어촌특별세 없음) */
  kosdaqTax: 0.002,
  konexTax: 0.001,
  /** 유관기관 제비용 — KRX 체결: 거래소 0.0022763% + 예탁원 0.0013633% */
  institution: 0.000036396,
  /** ETF·ETN·ELW 유관기관 제비용 */
  institutionEtf: 0.000042087,
  etfTax: 0,
};

/** 위탁수수료 예시 — 2026년 12월 증권사 공시에서 대표값을 골랐다. */
const STOCK_FEE_ROWS = [
  { label: '수수료 0% 이벤트', rate: 0, note: '제비용·거래세만' },
  { label: '비대면 우대 0.010%', rate: 0.0001, note: '미래에셋 다이렉트(제비용 별도)' },
  { label: '온라인 기본 0.015%', rate: 0.00015, note: '키움·토스' },
  { label: '앱 기본 0.1973%', rate: 0.001973, note: 'KB증권 MTS' },
  { label: '영업점 0.5%', rate: 0.005, note: '영업점 주문' },
];

/** 1,000만원을 사고팔 때의 비용. 매수: 수수료+제비용, 매도: 수수료+제비용+거래세. */
function stockRoundTrip(amount, feeRate, taxRate = STOCK_COST_2026.kosdaqTax, institution = STOCK_COST_2026.institution) {
  const buy = amount * (feeRate + institution);
  const sell = amount * (feeRate + institution) + amount * taxRate;
  return { buy, sell, total: buy + sell };
}

/** price에 산 주식의 수수료·거래세 반영 본전가. */
function stockBreakEvenPrice(price, feeRate, taxRate = STOCK_COST_2026.kosdaqTax, institution = STOCK_COST_2026.institution) {
  return (price * (1 + feeRate + institution)) / (1 - feeRate - institution - taxRate);
}

const STOCK_DEMO = { heldQty: 100, heldPrice: 10_000, buyQty: 100, buyPrice: 8_000 };
const stockDemo = (over = {}) => computeStockAverage({ ...STOCK_DEMO, ...over });

/** 반올림된 평균단가(예: 8,666.67)를 소수 둘째 자리까지 보여 준다. 정수면 정수만. */
const avgNum = (n) =>
  Number.isInteger(n) ? comma(n) : n.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signedPct = (rate) => `${rate < 0 ? '−' : '+'}${Math.abs(rate * 100).toFixed(1)}%`;

/** 100주·10,000원 → 8,000원에 100주 추가 매수 계산 단계 표. */
function stockWalkTable() {
  const r = stockDemo({ targetAverage: 9_000 });
  const rows = [
    ['① 보유 100주 × 10,000원', `${num(1_000_000)}원`, '매입금액 1,000,000원'],
    ['② 추가 매수 100주 × 8,000원', `${num(800_000)}원`, '현재가로 100주 매수'],
    ['③ 총 매입금액', `<strong>${num(r.totalCost)}원</strong>`, '① + ②'],
    ['④ 총 보유 수량', `${num(r.totalQty)}주`, '100주 + 100주'],
    ['⑤ 평균단가', `<strong>${num(r.newAverage)}원</strong>`, '1,800,000 ÷ 200'],
    ['⑥ 평가금액', `${num(r.evaluation)}원`, '200주 × 8,000원'],
    ['⑦ 평가손익', `${num(r.profit)}원`, '1,600,000 − 1,800,000'],
    ['⑧ 수익률', pct(r.profitRate, 2), '(8,000 − 9,000) ÷ 9,000'],
    ['⑨ 목표 평단 9,000원까지', `${num(r.qtyForTarget)}주 · ${num(r.costForTarget)}원`, '보유수량 × (목표 − 보유평단) ÷ (현재가 − 목표)'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead>
  <tbody>
${rows
  .map(
    ([label, value, formula], i) =>
      `<tr${i === 4 ? ' class="hl"' : ''}><td>${label}</td><td class="val"><strong>${value}</strong></td><td class="note">${formula}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 100주를 10,000원에 산 뒤 8,000원에 100주를 더 산 경우입니다. <a href="${UP}stock-average/">주식 평단가·물타기 계산기</a>에 같은 값을 넣으면 같은 금액이 나옵니다.</p>`;
}

/** 추가 매수 수량별 평단·손익 표 (100주·10,000원 보유, 현재가 8,000원). */
function stockQtyTable() {
  const qtys = [0, 100, 200, 300, 500, 1000];
  const rows = qtys
    .map((q) => {
      const r = stockDemo({ buyQty: q });
      return `<tr${q === 100 ? ' class="hl"' : ''}>
    <td class="val">${q === 0 ? '0주 (그대로)' : `${num(q)}주`}</td>
    <td class="val">${num(r.totalQty)}주</td>
    <td class="val"><strong>${avgNum(r.newAverage)}</strong></td>
    <td class="val">${num(r.profit)}</td>
    <td class="val">${pct(r.profitRate, 2)}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>추가 매수 (8,000원)</th><th>총 보유</th><th>평균단가</th><th>평가손익</th><th>수익률</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 100주·10,000원 보유, 현재가(추가 매수 단가) 8,000원. 총 매입금액은 1,000,000원(0주)부터 9,000,000원(1,000주)까지 늘어납니다. 평균단가를 소수 둘째 자리에서 반올림해 200·500·1,000주 행의 평가손익은 ±2원 차이가 납니다.</p>`;
}

/** 목표 평단 역산 표 (100주·10,000원 보유, 현재가 8,000원). */
function stockTargetTable() {
  const targets = [9500, 9000, 8800, 8500, 8200, 8100, 8000, 7500];
  const rows = targets
    .map((t) => {
      const r = stockDemo({ buyQty: 0, targetAverage: t });
      if (r.targetImpossible) {
        const why = t === STOCK_DEMO.buyPrice ? '현재가와 같아 분모가 0' : '현재가보다 낮은 평단은 불가';
        return `<tr>
    <td class="val">${num(t)}원</td>
    <td class="val">달성 불가</td>
    <td class="val">—</td>
    <td class="val">—</td>
    <td class="note">${why}</td>
  </tr>`;
      }
      const actual = stockDemo({ buyQty: r.qtyForTarget });
      return `<tr${t === 8500 ? ' class="hl"' : ''}>
    <td class="val">${num(t)}원</td>
    <td class="val"><strong>${num(r.qtyForTarget)}주</strong></td>
    <td class="val">${num(r.costForTarget)}원</td>
    <td class="val">${(r.qtyForTarget / STOCK_DEMO.heldQty).toFixed(1)}배</td>
    <td class="note">실제 평단 ${avgNum(actual.newAverage)}원${avgNum(actual.newAverage) === num(t) ? '' : ' (올림)'}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>목표 평단</th><th>추가 매수 수량</th><th>필요 금액</th><th>보유 대비</th><th>결과</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">100주·10,000원 보유, 현재가(추가 매수 단가) 8,000원 기준. 계산기는 필요한 주 수를 올림(ceil)해 돌려주므로 9,500원처럼 나누어떨어지지 않는 목표는 실제 평단이 목표보다 조금 낮아집니다. 필요 금액은 추가 매수 수량 × 8,000원입니다.</p>`;
}

/** 20%씩 빠질 때 보유 수량만큼 더 사는 2배수 물타기 표. */
function stockDoublingTable() {
  let hq = 100;
  let hp = 10_000;
  let price = 10_000;
  const rows = [];
  for (let step = 1; step <= 4; step += 1) {
    price = Math.round(price * 0.8);
    const r = stockDemo({ heldQty: hq, heldPrice: hp, buyQty: hq, buyPrice: price });
    rows.push(`<tr${step === 4 ? ' class="hl"' : ''}>
    <td class="val">${step}단계</td>
    <td class="val">${num(hq)}주 @ ${num(price)}원</td>
    <td class="val">${num(r.totalQty)}주</td>
    <td class="val"><strong>${avgNum(r.newAverage)}</strong></td>
    <td class="val">${num(r.totalCost)}</td>
    <td class="val">${num(r.profit)}<br><span class="note">${pct(r.profitRate, 2)}</span></td>
  </tr>`);
    hq = r.totalQty;
    hp = r.newAverage;
  }
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>단계</th><th>추가 매수</th><th>총 보유</th><th>새 평단</th><th>누적 투입금</th><th>평가손익 · 수익률</th></tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 10,000원에 100주로 시작해 주가가 20%씩 빠질 때마다 그 시점의 보유 수량만큼(100·200·400·800주) 현재가에 더 산 결과입니다. 평가손익은 추가 매수 직후의 현재가 기준입니다.</p>`;
}

/** 낙폭별 본전 상승률 — 물타기 전후 비교 표. */
function stockDrawdownTable() {
  const drops = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
  const rows = drops
    .map((d) => {
      const price = Math.round(10_000 * (1 - d));
      const buyQty = Math.floor(1_000_000 / price);
      const before = stockDemo({ buyQty: 0, buyPrice: price });
      const after = stockDemo({ buyQty, buyPrice: price });
      const riseBefore = before.newAverage / price - 1;
      const riseAfter = after.newAverage / price - 1;
      return `<tr${d === 0.5 ? ' class="hl"' : ''}>
    <td class="val">−${Math.round(d * 100)}%</td>
    <td class="val">${num(price)}원</td>
    <td class="val">+${pct(riseBefore, 1)}</td>
    <td class="val">${num(buyQty)}주</td>
    <td class="val"><strong>${avgNum(after.newAverage)}</strong></td>
    <td class="val">+${pct(riseAfter, 2)}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>낙폭</th><th>현재가</th><th>물타기 전 본전 상승률</th><th>같은 100만원 추가</th><th>새 평단</th><th>물타기 후 본전 상승률</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">100주·10,000원(매입금 100만원) 보유 기준. 각 낙폭의 현재가에서 100만원으로 살 수 있는 정수 주 수(잔돈 버림)를 추가 매수하고 <a href="${UP}stock-average/">주식 평단가 계산기</a>로 새 평단을 계산했습니다. 본전 상승률 = 새 평단 ÷ 현재가 − 1.</p>`;
}

/** 수수료율별 1,000만원 왕복 비용과 본전가 표. */
function stockCostTable() {
  const AMT = 10_000_000;
  const rows = [
    ...STOCK_FEE_ROWS.map((f) => ({ ...f, tax: STOCK_COST_2026.kosdaqTax, inst: STOCK_COST_2026.institution })),
    { label: 'ETF 0.015%', rate: 0.00015, note: 'ETF·ETN은 거래세 면제', tax: STOCK_COST_2026.etfTax, inst: STOCK_COST_2026.institutionEtf },
  ];
  const html = rows
    .map((f) => {
      const rt = stockRoundTrip(AMT, f.rate, f.tax, f.inst);
      const be = stockBreakEvenPrice(10_000, f.rate, f.tax, f.inst);
      const isOnline = f.rate === 0.00015 && f.tax === STOCK_COST_2026.kosdaqTax;
      return `<tr${isOnline ? ' class="hl"' : ''}>
    <td>${f.label}<br><span class="note">${f.note}</span></td>
    <td class="val"><strong>${num(Math.round(rt.total))}원</strong></td>
    <td class="val">${pct(rt.total / AMT, 3)}</td>
    <td class="val">${avgNum(Math.round(be * 100) / 100)}원</td>
    <td class="val">+${pct(be / 10_000 - 1, 2)}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>위탁수수료</th><th>1,000만원 왕복 비용</th><th>왕복 비율</th><th>10,000원 매수 본전가</th><th>필요 상승률</th></tr></thead>
  <tbody>
${html}
  </tbody>
</table>
</div>
<p class="table-note">1,000만원을 사고팔 때 기준. 매수 비용 = 수수료 + 유관기관 제비용(0.0036396%, KRX), 매도 비용 = 수수료 + 제비용 + 증권거래세 0.20%(코스피·코스닥, 2026년). 본전가는 10,000원에 100주를 산 뒤 같은 수량을 팔아 원금이 되는 주가입니다. 수수료율은 2026년 12월 각사 공시 대표값입니다.</p>`;
}

/** 신용융자 담보유지비율 140%·160% 기준 반대매매 위험 가격 표. */
function stockMarginTable() {
  const ratios = [0.3, 0.4, 0.5, 0.6, 0.7];
  const rows = ratios
    .map((cr) => {
      const t140 = cr * 1.4;
      const t160 = cr * 1.6;
      const p140 = Math.round(10_000 * t140);
      const p160 = Math.round(10_000 * t160);
      const selfAmt = Math.round((1 - cr) * 1_000) / 100;
      return `<tr${cr === 0.6 ? ' class="hl"' : ''}>
    <td class="val">${Math.round(cr * 100)}%</td>
    <td class="val">자기 ${Math.round((1 - cr) * 1_000)}만 · 신용 ${Math.round(cr * 1_000)}만</td>
    <td class="val"><strong>${num(p140)}원</strong></td>
    <td class="val">${signedPct(t140 - 1)}</td>
    <td class="val">${t160 > 1 ? '매수 직후 미달' : `${num(p160)}원 (${signedPct(t160 - 1)})`}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>신용 비중</th><th>자기자금 · 신용융자금</th><th>140% 위험가</th><th>하락률</th><th>160% 기준</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">1,000만원어치(1,000주 × 10,000원)를 신용 비중별로 살 때. 담보유지비율 = 담보평가금액 ÷ 신용융자금이고, 금융투자업규정은 신용공여 시 담보를 140% 이상 잡도록 정합니다(증권사·종목별 140~165%). 위험가는 보유 주식 평가금액이 융자금의 140%(또는 160%)가 되는 주가로, 거래비용·이자는 빼고 계산했습니다.</p>`;
}

/** 국내주식 대주주 기준과 양도세율 표. */
function stockTaxTable() {
  const rows = [
    ['코스피', '지분율 1% 이상 또는 보유 평가액 50억원 이상', '22% (3억원 초과 27.5%)'],
    ['코스닥', '지분율 2% 이상 또는 보유 평가액 50억원 이상', '22% (3억원 초과 27.5%)'],
    ['코넥스', '지분율 4% 이상 또는 보유 평가액 50억원 이상', '22% (3억원 초과 27.5%)'],
    ['소액주주', '위 대주주 기준에 미달 (장내 매도)', '양도차익 비과세'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분</th><th>대주주 기준 (직전 사업연도 종료일)</th><th>양도세율 (지방소득세 포함)</th></tr></thead>
  <tbody>
${rows
  .map(
    ([a, b, c], i) =>
      `<tr${i === 3 ? ' class="hl"' : ''}><td class="val">${a}</td><td>${b}</td><td class="val">${c}</td></tr>`,
  )
  .join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">소득세법 시행령 제157조. 대주주는 기본 20%(과세표준 3억원 초과 25%)에 지방소득세 10%가 붙어 22%·27.5%이고, 중소기업 주식은 10%·20%, 1년 미만 보유한 중소기업 외 주식은 30%(지방세 포함 33%)입니다.</p>`;
}

const stockAverageGuide = {
  slug: 'stock-average-averaging-down-2026',
  category: '금융',
  h1: '주식 평단가·물타기 계산 — 손익분기 수익률',
  title: '주식 평단가·물타기 계산 — 목표 평단 역산과 본전 수익률 (2026년 거래세 0.20%)',
  description:
    '1만원에 산 100주가 8,000원이 됐을 때 8,000원에 100주를 더 사면 평단은 9,000원이지만 평가손실은 20만원 그대로입니다. 목표 평단 역산, 낙폭별 본전 상승률, 2026년 증권거래세 0.20%·수수료를 반영한 본전가, 신용융자 담보유지비율 140%의 반대매매 위험, 배당 재투자·해외주식 평단까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '1만원에 산 100주가 8,000원이 돼도 손실은 20만원 그대로, 평단만 9,000원. 목표 평단 역산과 거래비용 반영 본전가.',
  disclaimer:
    '이 글의 세율·수수료·제도는 2026년 12월 30일 확인 기준이며, 증권거래세법 시행령 제5조 개정(2026년 1월 2일 양도분부터 적용)·2026년 12월 각 증권사 수수료 공시(한국투자·미래에셋·키움·토스·KB·IBK 등), 금융투자업규정의 신용공여 담보 기준과 각 증권사 신용거래 약관(2026년 1월 5일 시행 이자율 포함), 금융감독원 2026년 3월 24일 반대매매 유의사항, 소득세법 제104조·시행령 제157조, 소득세법 제129조·제14조, 국세청 2026년 3월 9일 고배당 분리과세 안내, 한국거래소 2026년 휴장일·시행세칙, 토스증권·삼성증권 환전 안내를 기준으로 확인했습니다. 수수료율·환율·금리는 계좌와 시점에 따라 달라지므로 실제 조건은 거래 증권사 앱의 수수료·적용환율 화면에서 확인하세요. 계산 결과와 글의 숫자는 참고용이며 투자 권유나 금융·세무 자문이 아닙니다. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '주식 평단가 계산',
    '물타기 계산',
    '평단가 낮추기',
    '주식 평균단가',
    '물타기 계산기',
    '주식 본전 수익률',
    '증권거래세 2026',
    '신용융자 담보유지비율',
  ],
  relatedGuides: ['overseas-stock-capital-gains-tax-2026', 'dividend-tax-financial-income-2026', 'deposit-interest-tax-2026'],
  related: ['stock-average', 'overseas-stock-tax', 'dividend'],
  faq: [
    {
      q: '1만원에 산 100주가 8,000원이 됐습니다. 8,000원에 100주를 더 사면 평단은 얼마인가요?',
      a: `평균단가는 <strong>${won(stockDemo().newAverage)}</strong>입니다. 총 매입금액 1,800,000원을 200주로 나눈 값입니다. 평가금액은 200주 × 8,000원 = ${won(stockDemo().evaluation)}이고 평가손익은 ${won(stockDemo().profit)}(${pct(stockDemo().profitRate, 2)})으로, 물타기 전의 ${won(-200_000)}(−20.00%)과 손실 금액이 같습니다.`,
    },
    {
      q: '물타기하면 손실이 줄어드나요?',
      a: '아닙니다. 평균단가는 내려가지만 <strong>총 손실 금액은 그대로</strong>입니다. 10,000원에 산 100주가 8,000원이 된 상태에서 8,000원에 100주를 더 사도 추가분은 산 값과 평가금액이 같아 손익이 0이고, 원래 100주에 붙은 −200,000원 손실만 남습니다. 수익률이 −20.00%에서 −11.11%로 작아 보이는 것은 분모(총 매입금액)가 1,000,000원에서 1,800,000원으로 커졌기 때문입니다. 평단가가 내려가는 만큼 본전까지 필요한 상승률은 낮아집니다.',
    },
    {
      q: '목표 평단 8,500원을 만들려면 몇 주를 더 사야 하나요?',
      a: `1만원에 산 100주가 8,000원이라면 <strong>300주</strong>(${won(stockDemo({ buyQty: 0, targetAverage: 8500 }).costForTarget)})를 더 사야 합니다. 공식은 보유수량 × (목표 평단 − 보유 평단) ÷ (현재가 − 목표 평단) = 100 × (8,500 − 10,000) ÷ (8,000 − 8,500) = 300주입니다. 목표를 8,200원으로 낮추면 900주(7,200,000원), 8,100원이면 1,900주(15,200,000원)가 필요합니다.`,
    },
    {
      q: '평단가를 현재가보다 낮게 만들 수 있나요?',
      a: '불가능합니다. 평균은 항상 구성 요소들 사이에 있으므로 현재가 8,000원에 아무리 많이 사도 평단은 8,000원에 가까워질 뿐 그 아래로 내려가지 않습니다. 계산기에 목표 평단 8,000원이나 7,500원을 넣으면 달성 불가로 표시됩니다. 1,000주를 더 사도 평단은 8,181.82원입니다.',
    },
    {
      q: '본전까지 주가가 몇 % 올라야 하나요?',
      a: '하락률이 20%면 <strong>25.0%</strong>, 50%면 <strong>100.0%</strong>, 70%면 233.3% 상승이 필요합니다. 1 ÷ (1 − 하락률) − 1로 계산합니다. 같은 금액 100만원을 더 넣어 물타기하면 20% 하락은 11.11%, 50% 하락은 33.33%로 낮아지지만 투입금이 두 배가 되고 손실 금액은 그대로입니다.',
    },
    {
      q: '수수료와 증권거래세는 평단과 본전에 얼마나 영향을 주나요?',
      a: `2026년 온라인 기본 수수료 0.015% 계좌에서 1,000만원어치를 사고팔면 비용이 ${won(Math.round(stockRoundTrip(10_000_000, 0.00015).total))}(0.237%) 듭니다. 10,000원에 산 주식의 본전가는 ${won(Math.round(stockBreakEvenPrice(10_000, 0.00015)))}로 0.24% 올라야 본전이고, 100주를 살 때 실제 원가는 1,000,186원(주당 10,001.86원)입니다. 앱 기본 수수료 0.1973%면 본전가가 ${won(Math.round(stockBreakEvenPrice(10_000, 0.001973)))}(+0.60%), 영업점 0.5%면 ${won(Math.round(stockBreakEvenPrice(10_000, 0.005)))}원(+1.22%)입니다.`,
    },
    {
      q: '신용융자로 물타기하면 위험은 얼마나 되나요?',
      a: '담보유지비율 140%를 기준으로, 총 1,000만원어치를 살 때 신용 비중이 60%(600만원)면 자기자금은 400만원이고 주가가 <strong>16% 하락</strong>한 8,400원에서 담보유지비율이 140%에 닿습니다. 신용 50%면 −30%, 40%면 −44%입니다. 기한 안에 추가담보를 넣지 않으면 D+2~D+3 영업일 동시호가에 반대매매가 나가고, 수량은 전일 종가에서 15~30% 할인한 기준가로 계산해 부족액보다 많이 팔릴 수 있습니다. 이자는 2026년 1월 5일 시행 기준 연 5.4~9.5%로, 1,000만원을 빌리면 30일에 44,384~78,082원입니다.',
    },
    {
      q: '국내 주식을 팔 때 내는 세금은 얼마인가요?',
      a: '소액주주가 국내 상장주식을 장내에서 팔아 생긴 차익은 비과세입니다. 대신 매도 대금 전체에 증권거래세가 붙는데, 2026년 1월 2일 양도분부터 코스피(증권거래세 0.05% + 농어촌특별세 0.15%)와 코스닥 모두 <strong>0.20%</strong>입니다. 코넥스는 0.10%, ETF·ETN은 면제입니다. 대주주는 직전 사업연도 종료일 현재 코스피 1%·코스닥 2%·코넥스 4% 이상 또는 종목 평가액 50억원 이상인 경우이고, 양도차익에 20%(3억원 초과 25%, 지방세 포함 22%·27.5%)가 과세됩니다.',
    },
    {
      q: '배당을 받으면 평단이 내려가나요? 해외주식 평단은 어떻게 보나요?',
      a: `배당금으로 같은 주식을 다시 사면 평단이 조금 내려갑니다. 10,000원에 100주를 갖고 주당 500원 배당을 받으면 배당소득세 15.4%를 뗀 42,300원으로 8,000원에 5주를 더 살 수 있고, 평단은 ${avgNum(stockDemo({ buyQty: 5 }).newAverage)}원이 됩니다. 다만 배당락일에 주가가 배당만큼 내려가므로 실질 손익은 달라지지 않습니다. 해외주식은 달러 기준 평단으로 관리하세요. $100에 10주, $80에 10주를 사면 평단은 $90이고, 환율이 올라 원화 평가액이 늘어도 달러 평단은 그대로입니다. 해외주식 양도차익은 22%(250만원 공제)로 과세됩니다.`,
    },
  ],
  body: () => {
    const base = stockDemo();
    const t8500 = stockDemo({ buyQty: 0, targetAverage: 8500 });
    const t8200 = stockDemo({ buyQty: 0, targetAverage: 8200 });
    const t8100 = stockDemo({ buyQty: 0, targetAverage: 8100 });
    const t9500 = stockDemo({ buyQty: 0, targetAverage: 9500 });
    const t9500Actual = stockDemo({ buyQty: t9500.qtyForTarget });
    const q1000 = stockDemo({ buyQty: 1000 });
    const q300 = stockDemo({ buyQty: 300 });
    const rt15 = stockRoundTrip(10_000_000, 0.00015);
    const rt0 = stockRoundTrip(10_000_000, 0);
    const rt02 = stockRoundTrip(10_000_000, 0.001973);
    const rt05 = stockRoundTrip(10_000_000, 0.005);
    const rtEtf = stockRoundTrip(10_000_000, 0.00015, 0, STOCK_COST_2026.institutionEtf);
    const be15 = stockBreakEvenPrice(10_000, 0.00015);
    const be02 = stockBreakEvenPrice(10_000, 0.001973);
    const be05 = stockBreakEvenPrice(10_000, 0.005);
    const be0 = stockBreakEvenPrice(10_000, 0);
    const cost100 = 10_000 * (1 + 0.00015 + STOCK_COST_2026.institution);
    const tenRoundTrips = rt15.total * 10;
    const divNet = 50_000 - 7_700;
    const divReinvest = stockDemo({ buyQty: 5 });
    const usdDemo = computeStockAverage({ heldQty: 10, heldPrice: 100, buyQty: 10, buyPrice: 80, targetAverage: 90 });
    return `
<p class="lead">1만원에 산 주식 100주가 8,000원으로 20% 빠졌을 때, 같은 가격에 100주를 더 사면 평균단가는 <strong>${won(base.newAverage)}</strong>으로 내려갑니다. 하지만 계좌의 평가손실은 <strong>${won(-base.profit)} 그대로</strong>입니다. 물타기는 손실을 없애는 일이 아니라 본전까지 필요한 상승률을 낮추는 일이고, 그 대가로 그 종목에 묶이는 돈이 늘어납니다. 이 글은 <a href="${UP}stock-average/">주식 평단가 계산기</a>와 같은 코드로 평단가와 목표 평단 역산을 계산하고, 2026년 증권거래세 0.20%와 수수료를 반영한 본전가, 신용융자 반대매매 기준선, 배당 재투자·해외주식 평단까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#cost">2026년 12월 거래비용 — 거래세 0.20%와 수수료</a></li>
    <li><a href="#formula">평단가 공식과 계산 단계 — 100주·8,000원</a></li>
    <li><a href="#qty">추가 매수 수량별 평단과 손익 — 손실은 그대로</a></li>
    <li><a href="#target">목표 평단 역산 — 8,500원은 300주, 8,000원은 불가</a></li>
    <li><a href="#doubling">20%씩 빠질 때 2배수 물타기</a></li>
    <li><a href="#drawdown">낙폭별 본전 상승률과 같은 돈으로 물타기</a></li>
    <li><a href="#breakeven">거래비용을 넣은 본전가 — 0.21%에서 1.22%까지</a></li>
    <li><a href="#margin">신용융자로 물타기 — 담보유지비율 140%의 위험</a></li>
    <li><a href="#tax">배당·해외주식·세금 — 평단 관리에서 따로 볼 것</a></li>
    <li><a href="#checklist">물타기 전 체크리스트</a></li>
  </ol>
</nav>

<h2 id="cost">1. 2026년 12월 거래비용 — 거래세 0.20%와 수수료</h2>
<p>2026년 1월 2일 양도(결제)분부터 증권거래세율이 올랐습니다. 증권거래세법 시행령 제5조 개정에 따라 코스피는 증권거래세 0.05%에 농어촌특별세 0.15%가 붙어 <strong>0.20%</strong>, 코스닥도 <strong>0.20%</strong>입니다(2025년까지는 둘 다 0.15%). 코넥스는 0.10%, ETF·ETN은 면제, K-OTC는 0.20%, 장외 거래는 0.35%입니다. 증권사들은 2025년 12월 29일 체결분부터 적용한다고 안내했습니다.</p>
<p>매도에는 세금 말고도 비용이 더 붙습니다. 유관기관 제비용은 KRX 체결 기준 0.0036396%(거래소 0.0022763% + 예탁원 0.0013633%)로 매수·매도 각각 들고, 대체거래소(NXT)는 0.0027~0.0032%, ETF는 0.0042087%입니다. 여기에 증권사 위탁수수료가 붙습니다. 2026년 12월 비대면·온라인 계좌는 0.010~0.015%입니다(미래에셋 다이렉트 0.010%, 한국투자 뱅키스 0.0140527%, 키움·토스 0.015%). 반면 앱 기본 요율은 0.19%대(KB증권 MTS 0.1973%), 영업점 주문은 0.5% 수준이라 같은 증권사에서도 계좌·채널에 따라 10배 넘게 차이 납니다.</p>
<p>2026년 마지막 거래일은 12월 30일(수)이고 12월 31일(목)은 연말 휴장입니다. 12월 31일 배당기준일 종목의 배당락일은 12월 29일(화), 마지막 매수일은 12월 28일(월)이었습니다. 내년 대주주 판정과 배당·세금 일정은 9절에서 함께 정리합니다.</p>

<h2 id="formula">2. 평단가 공식과 계산 단계 — 100주·8,000원</h2>
<p>평균단가는 총 매입금액을 총 보유 수량으로 나눈 값입니다. 공식은 <strong>(보유수량 × 보유평단 + 추가수량 × 추가단가) ÷ (보유수량 + 추가수량)</strong>입니다. <a href="${UP}stock-average/">주식 평단가 계산기</a>는 이 식을 그대로 코드로 옮겼고, 보유 수량·보유 평단·추가 매수 수량·추가 매수 단가(현재가)·목표 평단 다섯 칸을 받습니다.</p>
${stockWalkTable()}
<p>현재가 8,000원에 100주를 더 산 경우입니다. 평균단가는 1,800,000원 ÷ 200주 = ${won(base.newAverage)}으로 1,000원 내려갔습니다. 평가금액은 200주 × 8,000원 = ${won(base.evaluation)}이므로 평가손익은 ${won(base.profit)}, 수익률은 ${pct(base.profitRate, 2)}입니다. 물타기 전 수익률(−20.00%)보다 −11.11%로 좋아 보이지만, 회복해야 할 금액은 200,000원 그대로입니다.</p>

<h2 id="qty">3. 추가 매수 수량별 평단과 손익 — 손실은 그대로</h2>
<p>같은 8,000원에 몇 주를 더 사느냐에 따라 평단과 수익률이 어떻게 바뀌는지 봅시다. 100주·10,000원(매입금 1,000,000원) 보유, 8,000원에 추가 매수한 결과입니다.</p>
${stockQtyTable()}
<p>추가 매수 수량이 0주에서 1,000주로 늘어도 평가손익은 −200,000원에서 움직이지 않습니다. 현재가에 산 주식은 산 가격과 평가가격이 같아 손익이 0이고, 원래 들고 있던 100주의 손실(−200,000원)만 남기 때문입니다.</p>
<p>수익률이 −20.00%에서 ${pct(q1000.profitRate, 2)}까지 내려가지만 이는 분모(총 매입금액)가 1,000,000원에서 9,000,000원으로 커진 착시입니다. 손실률을 낮추려면 그만큼 더 많은 돈을 넣어야 하고, 주가가 추가로 빠지면 손실 금액도 그만큼 커집니다.</p>
<p>평단은 현재가 아래로 내려가지 않습니다. 8,000원에 1,000주를 더 사도 ${avgNum(q1000.newAverage)}원으로 8,000원에 가까워질 뿐입니다.</p>

<h2 id="target">4. 목표 평단 역산 — 8,500원은 300주, 8,000원은 불가</h2>
<p>목표 평단을 정했을 때 몇 주를 더 사야 하는지는 역산 공식으로 구합니다. <strong>보유수량 × (목표 평단 − 보유 평단) ÷ (현재가 − 목표 평단)</strong>입니다. 계산기는 이 값을 올림해 주 수로 돌려주고 필요 금액(주 수 × 현재가)도 함께 보여줍니다.</p>
${stockTargetTable()}
<p>1만원에 산 100주, 현재가 8,000원 기준입니다. 목표 9,000원이면 100주(800,000원), 8,500원이면 <strong>${num(t8500.qtyForTarget)}주(${won(t8500.costForTarget)})</strong>를 더 사야 합니다. 목표를 현재가에 가깝게 낮출수록 필요 수량이 급격히 늘어납니다. 8,200원은 ${num(t8200.qtyForTarget)}주(${won(t8200.costForTarget)}), 8,100원은 ${num(t8100.qtyForTarget)}주(${won(t8100.costForTarget)})입니다. 9,500원처럼 보유 평단에 가까운 목표는 ${num(t9500.qtyForTarget)}주(${won(t9500.costForTarget)})면 되지만 올림 때문에 실제 평단은 ${avgNum(t9500Actual.newAverage)}원이 됩니다.</p>
<p>목표 평단이 현재가와 같거나 낮으면(8,000원·7,500원) 달성 불가로 표시됩니다. 평단은 구성 요소의 평균이라 현재가 아래로 내려갈 수 없습니다.</p>

<h2 id="doubling">5. 20%씩 빠질 때 2배수 물타기</h2>
<p>주가가 20%씩 빠질 때마다 보유 수량만큼 더 사는 '2배수 물타기'를 4번 반복하면 어떨까요. 10,000원·100주로 시작해 8,000·6,400·5,120·4,096원에서 그때 보유 수량(100·200·400·800주)만큼 더 삽니다.</p>
${stockDoublingTable()}
<p>주가가 10,000원에서 4,096원으로 59.0% 빠지는 동안 평단은 9,000 → 7,700 → 6,410 → 5,253원으로 꾸준히 내려갑니다. 얼핏 성공처럼 보이지만 누적 투입금은 1,800,000원에서 8,404,800원으로 8.4배가 됐고, 평가손익은 −200,000원에서 −1,851,200원으로 9배 넘게 커졌습니다. 평단을 4,747원 낮추는 대가로 740만원을 더 넣은 셈이고, 주가가 반등하지 않으면 손실은 그대로입니다.</p>

<h2 id="drawdown">6. 낙폭별 본전 상승률과 같은 돈으로 물타기</h2>
<p>하락률과 본전까지 필요한 상승률은 1대1이 아닙니다. 10,000원이 20% 빠져 8,000원이 되면 본전까지 2,000원, 즉 25.0%가 올라야 합니다. 공식은 1 ÷ (1 − 하락률) − 1입니다. 50% 하락이면 100.0%, 70% 하락이면 233.3%가 필요합니다.</p>
<p>같은 돈(100만원)을 더 넣어 물타기하면 본전 상승률이 얼마나 줄어드는지 비교했습니다. 100주·10,000원(매입금 100만원)을 보유한 상태에서 각 낙폭의 현재가에 100만원어치(정수 주 수, 잔돈 버림)를 추가 매수하고 새 평단 대비 본전 상승률을 계산했습니다.</p>
${stockDrawdownTable()}
<p>20% 하락에서는 같은 100만원을 더 넣으면 본전 상승률이 25.0%에서 11.11%로, 50% 하락에서는 100.0%에서 33.33%로 줄어듭니다. 효과가 커 보이지만 투입금이 두 배가 되고 손실 금액은 그대로입니다(50% 하락: 100주 보유 −500,000원 → 300주 보유 −500,000원). 평단이 현재가에 가까워질수록 이 효과가 커지지만 추가 자금도 많이 듭니다.</p>

<h2 id="breakeven">7. 거래비용을 넣은 본전가 — 0.21%에서 1.22%까지</h2>
<p>지금까지는 수수료와 세금을 빼고 계산했습니다. 실제로는 사고팔 때마다 비용이 붙어 본전가가 올라갑니다. 1,000만원어치를 사고팔 때 드는 비용과 10,000원에 산 주식의 본전가입니다. 유관기관 제비용(0.0036396%)은 매수·매도 각각, 증권거래세(0.20%)는 매도에만 붙습니다.</p>
${stockCostTable()}
<p>온라인 기본 0.015% 계좌면 1,000만원 매수에 수수료 1,500원 + 제비용 364원 = ${won(Math.round(rt15.buy))}, 매도에 1,500원 + 364원 + 거래세 20,000원 = ${won(Math.round(rt15.sell))}, 합계 <strong>${won(Math.round(rt15.total))}(${pct(rt15.total / 10_000_000, 3)})</strong>입니다. 10,000원에 100주를 사면 실제 원가는 ${num(Math.round(cost100 * 100))}원(주당 ${avgNum(Math.round(cost100 * 100) / 100)}원)이 되고, 본전가는 ${avgNum(Math.round(be15 * 100) / 100)}원(+0.24%)입니다.</p>
<p>수수료가 0원인 이벤트 계좌라도 유관기관 제비용과 거래세는 남습니다. 1,000만원 왕복에 ${won(Math.round(rt0.total))}(${pct(rt0.total / 10_000_000, 3)})이고, 앱 기본 0.1973% 계좌는 ${won(Math.round(rt02.total))}(${pct(rt02.total / 10_000_000, 3)}, 본전가 +0.60%), 영업점 0.5% 계좌는 ${won(Math.round(rt05.total))}(${pct(rt05.total / 10_000_000, 3)}, +1.22%)입니다. 왕복 0.24%짜리 거래를 10번 하면 1,000만원 기준 ${won(Math.round(tenRoundTrips))}(${pct(tenRoundTrips / 10_000_000, 2)})이 빠집니다. 단타를 자주 하거나 소액을 쪼개 살수록 비용이 수익률을 갉아먹습니다.</p>
<p>ETF·ETN은 증권거래세가 면제됩니다. 1,000만원 왕복에 ${won(Math.round(rtEtf.total))}(${pct(rtEtf.total / 10_000_000, 3)})으로 같은 0.015% 수수료 주식(${won(Math.round(rt15.total))})보다 6배 가까이 쌉니다. 코넥스는 거래세가 0.10%로 낮지만 거래량이 적어 호가 차이가 클 수 있습니다.</p>

<h2 id="margin">8. 신용융자로 물타기 — 담보유지비율 140%의 위험</h2>
<p>신용융자로 물타기하는 것은 위험합니다. 빌린 돈에는 담보유지비율이라는 선이 있어 주가가 내려가면 증권사가 강제로 파는 반대매매가 일어납니다. 담보유지비율은 담보평가금액 ÷ 신용융자금이고, 금융투자업규정은 140% 이상을 요구합니다(증권사·종목별 140~165%).</p>
${stockMarginTable()}
<p>1,000만원어치를 살 때 신용 비중 60%(600만원)라면 자기자금은 400만원입니다. 담보평가가 840만원 밑(주가 8,400원, −16%)으로 내려가면 담보유지비율 140%에 닿아 추가담보를 요구받습니다. 신용 50%면 −30%, 40%면 −44%입니다. 담보유지비율 160% 종목(신용 60%)은 −4%만 빠져도 미달입니다.</p>
<p>기한 안에 추가담보를 넣지 않으면 반대매매가 나갑니다. 담보부족 발생일(D) 뒤 1~2영업일 안에 추가담보를 넣어야 하고, D+2~D+3 영업일 동시호가에 시장가로 매도됩니다. 수량은 전일 종가에서 15~30% 할인한 기준가로 계산해 부족액보다 훨씬 많이 팔릴 수 있습니다. 금융감독원이 2026년 3월 24일 소개한 사례에서는 201만원이 부족했는데 30% 할인 기준가 탓에 3,000만원이 넘는 매도 주문이 나왔습니다.</p>
<p>이자도 공짜가 아닙니다. 신용융자 이자율은 2026년 1월 5일 시행 기준 미래에셋증권 영업점 계좌가 연 5.9~9.5%, IBK투자증권이 연 5.4~8.5%입니다. 1,000만원을 빌리면 하루 1,479~2,603원, 30일이면 44,384~78,082원입니다. 신용융자는 자기자금 대비 손실률이 몇 배로 커지므로 물타기 용도로 쓰기 전에 분할 매수 계획과 현금 비중을 먼저 점검하세요.</p>

<h2 id="tax">9. 배당·해외주식·세금 — 평단 관리에서 따로 볼 것</h2>
<h3>배당 재투자와 배당락</h3>
<p>배당금으로 같은 주식을 다시 사면 평단이 조금 내려갑니다. 10,000원에 100주를 갖고 주당 500원 배당을 받으면 세전 50,000원, 배당소득세 15.4%(소득세 14% + 지방소득세 1.4%)를 뗀 ${won(divNet)}이 들어옵니다. 이 돈으로 8,000원에 5주를 더 사면 평단은 ${avgNum(divReinvest.newAverage)}원이 됩니다. 배당락일(2026년 12월 31일 기준일 종목은 12월 29일)에는 주가가 배당만큼 내려가므로 배당 재투자만으로 손익이 좋아지지는 않습니다.</p>
<p>연간 이자·배당이 2,000만원을 넘으면 금융소득종합과세 대상입니다. 2026년부터는 고배당기업 배당에 대해 분리과세(14~30%, 지방세 별도)를 선택할 수 있고, 2026년에 받은 배당은 2027년 5월 신고 때 신청합니다(2029년 배당까지 한시 적용).</p>
<h3>소액주주는 양도차익 비과세, 대주주만 과세</h3>
<p>소액주주가 국내 상장주식을 장내에서 팔아 생긴 차익은 양도소득세가 없습니다. 대주주만 과세 대상이고, 기준은 직전 사업연도 종료일(12월 결산법인은 12월 31일, 그날 시세가 없으면 직전 거래일 종가) 보유분입니다. 2025년 9월 15일 정부가 50억원 기준을 유지하기로 했습니다.</p>
${stockTaxTable()}
<p>예정신고는 반기 말일부터 2개월 안에, 확정신고는 다음 해 5월에 합니다. 연말에는 내년 대주주 판정을 피하려는 매도가 몰리는데, 결제가 2영업일 뒤에 끝나 12월 28일까지 팔아야 12월 30일 결제로 연말 잔고에서 빠졌습니다. 해외주식은 예외가 많으므로 <a href="${UP}guides/overseas-stock-capital-gains-tax-2026/">해외주식 양도소득세 250만원 공제·22%</a>와 <a href="${UP}guides/dividend-tax-financial-income-2026/">배당소득세와 금융소득종합과세</a>를 따로 확인하세요.</p>
<h3>해외주식 평단은 달러로 관리</h3>
<p>해외주식 평단은 원화가 아니라 달러로 관리합니다. $100에 10주, $80에 10주를 사면 달러 평단은 <strong>$${usdDemo.newAverage}</strong>이고, 목표 평단 $90이면 $80에 ${num(usdDemo.qtyForTarget)}주($${comma(usdDemo.costForTarget)})를 더 사면 됩니다. 환율이 올라도 달러 평단은 그대로이므로 원화·달러 수익률을 섞어 보면 착시가 생깁니다.</p>
<p>해외주식 비용은 국내보다 큽니다. 환전 스프레드는 기본 1% 수준이고, 토스증권은 국내 영업일 09:00~15:30에 95% 우대(0.05%), 그 외에는 50% 우대(0.5%)입니다. 1만 달러를 환전할 때 정규 시간이면 7,250원, 시간 외면 72,500원입니다. 미국주식 위탁수수료는 온라인 기준 대부분 0.25%, 메리츠 Super365는 0.07%(2026년 12월까지), 토스증권은 0.1%입니다. 0.25% 수수료에 환전 스프레드 0.05%를 더하면 왕복 0.6% 안팎으로 국내주식(0.24%)보다 두 배 넘게 듭니다.</p>

<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>주식 평단가 계산기는 추가 매수 단가를 현재가로 보고, 평균단가를 소수 둘째 자리에서 반올림합니다. 그래서 나누어떨어지지 않는 경우 평가손익이 ±2원 차이가 납니다. 거래 수수료·증권거래세·유관기관 제비용은 반영하지 않으므로 실제 평단은 계산 결과보다 조금 높습니다(본문 7절은 별도 계산). 목표 평단 역산은 필요한 주 수를 올림하므로 실제 평단이 목표보다 약간 낮을 수 있고, 목표 평단이 현재가보다 낮으면 달성 불가로 표시됩니다. 신용융자 이자·담보유지비율·반대매매, 해외주식 환율·환전 수수료, 배당·세금은 반영하지 않습니다. 해외주식 양도세는 <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>, 배당 세금은 <a href="${UP}dividend/">배당금 실수령액 계산기</a>에서 따로 확인하세요.</p>
</div>

<h2 id="checklist">10. 물타기 전 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>물타기 전에 "지금 가격에 살 이유"부터</strong>
    <p>10,000원에 산 100주가 8,000원이 돼 100주를 더 사도 평가손익은 ${won(base.profit)} 그대로입니다. 평단이 내려간다는 사실보다 더 살 이유가 있는지가 먼저입니다.</p>
  </li>
  <li>
    <strong>목표 평단은 현재가 위에서 잡기</strong>
    <p>8,500원이면 ${num(t8500.qtyForTarget)}주(${won(t8500.costForTarget)}), 8,200원이면 ${num(t8200.qtyForTarget)}주(${won(t8200.costForTarget)}). 8,000원 이하의 목표는 달성 불가입니다.</p>
  </li>
  <li>
    <strong>같은 돈을 더 넣으면 본전 상승률은 절반</strong>
    <p>20% 하락에서 25.0% → 11.11%, 50% 하락에서 100.0% → 33.33%로 줄지만 투입금은 두 배, 손실 금액은 그대로입니다.</p>
  </li>
  <li>
    <strong>낙폭이 깊을수록 본전 상승률은 급등</strong>
    <p>−20%는 25.0%, −50%는 100.0%, −70%는 233.3% 상승이 필요합니다. 1 ÷ (1 − 하락률) − 1입니다.</p>
  </li>
  <li>
    <strong>수수료·거래세를 넣은 본전가 확인</strong>
    <p>온라인 0.015%면 1,000만원 왕복 ${won(Math.round(rt15.total))}(0.237%), 본전가 +0.24%. 앱 기본 0.1973%는 +0.60%, 영업점 0.5%는 +1.22%, ETF는 +0.04%입니다.</p>
  </li>
  <li>
    <strong>신용융자는 신용 60%면 −16%에서 140% 도달</strong>
    <p>담보유지비율 140%(종목별 140~165%), 이자 연 5.4~9.5%(1,000만원 30일 44,384~78,082원). 반대매매 수량은 전일 종가 15~30% 할인가로 계산합니다.</p>
  </li>
  <li>
    <strong>배당 재투자는 평단을 조금 낮춘다</strong>
    <p>100주·10,000원에 주당 500원 배당(세후 ${won(divNet)})으로 8,000원에 5주를 더 사면 평단 ${avgNum(divReinvest.newAverage)}원. 배당소득세는 15.4%입니다.</p>
  </li>
  <li>
    <strong>해외주식은 달러 평단으로</strong>
    <p>$100·10주와 $80·10주면 $90. 환전 스프레드 0.05~0.5%, 미국주식 수수료 0.07~0.25%, 양도세 22%(250만원 공제)를 함께 봅니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>주식 평단가 계산하기</strong>
    <p>보유 수량·평균단가와 추가 매수 수량·현재가를 넣으면 새 평단과 평가손익, 목표 평단까지 필요한 주 수를 계산합니다.</p>
  </div>
  <a class="btn" href="${UP}stock-average/">주식 평단가 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}stock-average/">주식 평단가·물타기 계산기</a>
  <a href="${UP}overseas-stock-tax/">해외주식 양도소득세 계산기</a>
  <a href="${UP}dividend/">배당금 실수령액 계산기</a>
  <a href="${UP}guides/overseas-stock-capital-gains-tax-2026/">해외주식 양도소득세 250만원 공제·22% 계산</a>
  <a href="${UP}guides/dividend-tax-financial-income-2026/">배당소득세와 금융소득종합과세 2,000만원 기준</a>
  <a href="${UP}guides/deposit-interest-tax-2026/">예금·적금 이자와 이자소득세 15.4%</a>
</div>
`;
  },
};


/* ── 평수·면적 환산 (27편) ──────────────────────────────────────────────
 * 1평 = 400/121㎡(3.305785…㎡)는 척관법 환산값(국가기술표준원·한국표준과학연구원).
 * 표와 본문 숫자는 전부 computePyeong·computeAcquisitionTax 를 직접 호출해 뽑는다.
 */
const SQM_TO_PYEONG = 1 / PYEONG_TO_SQM; // 0.3025 (121/400)
const PY_SQM_ROWS = [59, 74, 84, 85, 86, 99, 101, 110, 112, 114, 126, 144];
const PY_PYEONG_ROWS = [10, 15, 20, 24, 25, 26, 30, 33, 34, 35, 40, 45, 50, 60];
const pySqm = (sqm) => computePyeong({ value: sqm, from: 'sqm' });
const pyPyeong = (pyeong) => computePyeong({ value: pyeong, from: 'pyeong' });
/** 반올림된 평수·㎡를 소수 둘째 자리까지 고정해서 보여 준다(112.4 → 112.40). */
const pyNum = (n) => (Math.round(n * 100) / 100).toFixed(2);
const pySigned = (d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${pyNum(Math.abs(d))}`;

/** ㎡ → 평 대조표 — 계산기 값과 ÷3.3 어림값의 차이. */
function pyeongSqmTable() {
  const notes = {
    59: '전용 59㎡ 소형',
    84: '흔히 "국민평형"이라 부르는 전용 84㎡',
    85: '국민주택 규모 상한(농특세 비과세 경계)',
    86: '85㎡ 초과 → 농어촌특별세 0.2%',
    112: '전용 84㎡ 단지의 공급면적 예시',
  };
  const hl = new Set([59, 84, 85, 86]);
  const rows = PY_SQM_ROWS.map((s) => {
    const r = pySqm(s);
    const approx = Math.round((s / 3.3) * 100) / 100;
    const diff = Math.round((approx - r.pyeong) * 100) / 100;
    return `<tr${hl.has(s) ? ' class="hl"' : ''}>
    <td class="val">${num(s)}㎡</td>
    <td class="val"><strong>${pyNum(r.pyeong)}평</strong></td>
    <td class="val">${pyNum(approx)}평</td>
    <td class="val">${pySigned(diff)}평</td>
    <td class="note">${notes[s] ?? ''}</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>제곱미터(㎡)</th><th>평 (계산기 = ×0.3025)</th><th>÷3.3 어림</th><th>차이</th><th>비고</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">평은 계산기에 ㎡를 넣어 나온 값(소수 둘째 자리 반올림), 어림은 ㎡ ÷ 3.3을 반올림한 값입니다. 1평 = 400/121㎡ = 3.305785…㎡, 1㎡ = 121/400평 = 0.3025평입니다.</p>`;
}

/** 평 → ㎡ 대조표 — 계산기 값과 ×3.3 어림값의 차이. */
function pyeongToSqmTable() {
  const notes = { 25: '85㎡ 아래', 26: '85㎡ 초과(85.95㎡)', 34: '흔히 말하는 34평형', 50: '165㎡ 안팎' };
  const hl = new Set([25, 26, 34]);
  const rows = PY_PYEONG_ROWS.map((p) => {
    const r = pyPyeong(p);
    const approx = Math.round(p * 3.3 * 100) / 100;
    const diff = Math.round((approx - r.sqm) * 100) / 100;
    return `<tr${hl.has(p) ? ' class="hl"' : ''}>
    <td class="val">${num(p)}평</td>
    <td class="val"><strong>${pyNum(r.sqm)}㎡</strong></td>
    <td class="val">${pyNum(approx)}㎡</td>
    <td class="val">${pySigned(diff)}㎡</td>
    <td class="note">${notes[p] ?? ''}</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>평</th><th>제곱미터(㎡) (계산기 = ×3.3058)</th><th>×3.3 어림</th><th>차이</th><th>비고</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">계산기는 1평을 400/121㎡로 보고 소수 둘째 자리에서 반올림합니다. ×3.3 어림은 매번 약 0.175% 작게 나옵니다.</p>`;
}

/** 법이 정한 면적과 관행 용어 — 표. */
function pyeongNameTable() {
  const rows = [
    ['주거전용면적', '현관문 안쪽, 우리 세대만 쓰는 면적. 외벽 내부선 기준, 발코니는 보통 제외', '주택법 제2조 제6호·시행규칙 제2조 제2호 (법정)'],
    ['주거공용면적', '복도·계단·현관 등 지상층에서 2세대 이상이 함께 쓰는 면적', '같은 규칙 제2조 제2호 가목 (법정)'],
    ['그 밖의 공용면적', '지하층·관리사무소 등 위 가목을 뺀 공용면적', '같은 규칙 제2조 제2호 나목 (법정)'],
    ['공급면적', '주거전용 + 주거공용. "34평형"처럼 평형을 부를 때의 기준', '관행 용어 — 법 조문에 없음'],
    ['계약면적', '공급면적 + 그 밖의 공용면적. 분양계약서에 적히는 면적', '관행 용어 — 법 조문에 없음'],
    ['서비스면적', '발코니 등 바닥면적에 산입되지 않는 면적', '건축법 시행령 제119조'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>이름</th><th>무엇을 세나</th><th>근거·쓰임</th></tr></thead>
  <tbody>
${rows.map(([a, b, c], i) => `<tr${i === 0 || i === 3 ? ' class="hl"' : ''}><td class="val">${a}</td><td>${b}</td><td class="note">${c}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">주택법 시행규칙 제2조는 2026년 12월 30일 시행(국토교통부령 제1660호) 기준입니다. 공급면적·계약면적·서비스면적은 업계에서 쓰는 말로, 법이 정한 면적은 주거전용·주거공용·그 밖의 공용면적 셋입니다.</p>`;
}

/** 전용면적·공급면적·전용률 예시 — 공급면적은 단지마다 달라 예시값이다. */
function pyeongRateTable() {
  const rows = [
    [59, 77],
    [74, 97],
    [84, 110],
    [84, 112],
    [101, 134],
    [114, 148],
  ];
  const html = rows
    .map(([a, b]) => {
      const ea = pySqm(a);
      const eb = pySqm(b);
      const rate = (a / b) * 100;
      const hl = a === 84 && b === 112;
      return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${num(a)}㎡</td>
    <td class="val">${pyNum(ea.pyeong)}평</td>
    <td class="val">${num(b)}㎡</td>
    <td class="val">${pyNum(eb.pyeong)}평</td>
    <td class="val"><strong>${rate.toFixed(1)}%</strong></td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>주거전용면적</th><th>전용 평수</th><th>공급면적 (예시)</th><th>공급 평수</th><th>전용률</th></tr></thead>
  <tbody>
${html}
  </tbody>
</table>
</div>
<p class="table-note">전용률 = 주거전용면적 ÷ 공급면적. 공급면적은 단지·평형마다 달라 같은 84㎡도 108~115㎡까지 차이가 납니다. 평수는 계산기로 환산한 값입니다.</p>`;
}

/** 85㎡ 경계 취득세 표 — computeAcquisitionTax 직접 호출(1주택·비조정대상지역). */
function pyeongAcqTable() {
  const cases = [
    [600_000_000, 84],
    [600_000_000, 85],
    [600_000_000, 86],
    [700_000_000, 84],
    [700_000_000, 86],
    [900_000_000, 85],
    [900_000_000, 86],
    [1_200_000_000, 86],
  ];
  const html = cases
    .map(([price, area]) => {
      const r = computeAcquisitionTax({ price, area });
      const hl = area === 86 && (price === 600_000_000 || price === 700_000_000);
      return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${eokwon(price)}</td>
    <td class="val">${num(area)}㎡</td>
    <td class="val">${won(r.acquisitionTax)}</td>
    <td class="val">${won(r.localEducationTax)}</td>
    <td class="val">${r.ruralTax > 0 ? `<strong>${won(r.ruralTax)}</strong>` : '0원'}</td>
    <td class="val"><strong>${won(r.total)}</strong></td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>취득가액</th><th>전용면적</th><th>취득세</th><th>지방교육세</th><th>농어촌특별세</th><th>합계</th></tr></thead>
  <tbody>
${html}
  </tbody>
</table>
</div>
<p class="table-note">1주택·비조정대상지역 기준. <a href="${UP}acquisition-tax/">취득세 계산기</a>의 computeAcquisitionTax 를 그대로 호출한 값입니다. 전용면적이 85㎡를 넘으면 취득가액의 0.2%가 농어촌특별세로 붙습니다(8% 중과 0.6%, 12% 중과 1.0%). 취득세율은 취득가액으로 정해지고 면적과는 무관합니다.</p>`;
}

/** 민영주택 일반공급 — 85㎡·60㎡ 기준 가점제 비율(주택공급에 관한 규칙 제28조). */
function pyeongApplyTable() {
  const rows = [
    ['60㎡ 이하', '40%', '수도권 공공택지·투기과열지구·청약과열지역. 그 밖의 지역은 40% 이하 범위에서 시장·군수·구청장이 공고'],
    ['60㎡ 초과 ~ 85㎡ 이하', '70%', '같은 지역 기준. 그 밖의 지역은 40% 이하 범위에서 공고'],
    ['85㎡ 초과', '추첨이 원칙', '투기과열지구 80%·청약과열지역 50%·수도권 공공택지 80% 이하·공공건설임대 100%만 가점제'],
    ['공통', '1주택 소유 세대 제외', '1호 또는 1세대의 주택을 소유한 세대는 가점제 대상에서 빠짐(같은 조 제6항)'],
  ];
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>구분 (민영주택 일반공급)</th><th>가점제 우선 비율</th><th>비고</th></tr></thead>
  <tbody>
${rows.map(([a, b, c], i) => `<tr${i === 2 ? ' class="hl"' : ''}><td class="val">${a}</td><td class="val"><strong>${b}</strong></td><td class="note">${c}</td></tr>`).join('\n')}
  </tbody>
</table>
</div>
<p class="table-note">주택공급에 관한 규칙 제28조 제2항·제4항(2026년 11월 24일 시행, 국토교통부령 제1635호). 1순위에서 경쟁이 있을 때 가점제를 먼저 적용하는 비율이고, 나머지는 추첨으로 뽑습니다.</p>`;
}

/** 85㎡ 경계 판정표 — 면적별 평·국민주택 규모·농어촌특별세율(computePyeong·computeAcquisitionTax). */
function pyeongBoundaryTable() {
  const areas = [84, 84.99, 85, 85.01, 85.5, 86, 99, 100, 101];
  const html = areas
    .map((a) => {
      const pv = pySqm(a);
      const r = computeAcquisitionTax({ price: 600_000_000, area: a });
      const nat = a <= 85;
      const eup = a <= 100;
      const hl = a === 85 || a === 85.01;
      return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${pyNum(a)}㎡</td>
    <td class="val">${pyNum(pv.pyeong)}평</td>
    <td class="val">${nat ? '<strong>해당</strong>' : '초과'}</td>
    <td class="val">${eup ? '해당' : '초과'}</td>
    <td class="val">${r.ruralTax > 0 ? `${(r.ruralRate * 100).toFixed(1)}% · ${won(r.ruralTax)}` : '비과세'}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>주거전용면적</th><th>평수</th><th>국민주택 규모 (85㎡ 이하)</th><th>읍·면 기준 (100㎡ 이하)</th><th>농어촌특별세 (6억원 기준)</th></tr></thead>
  <tbody>
${html}
  </tbody>
</table>
</div>
<p class="table-note">평수는 계산기로 환산한 값(소수 둘째 자리 반올림), 농어촌특별세는 6억원·1주택·비조정대상지역 기준입니다. 85.01㎡부터 85㎡를 넘는 것으로 봅니다.</p>`;
}

const pyeongGuide = {
  slug: 'pyeong-sqm-conversion-2026',
  category: '부동산',
  h1: '평수 계산법 — 84㎡·59㎡는 몇 평?',
  title: '평수 계산법 — 84㎡·59㎡는 몇 평? 전용·공급면적과 85㎡ 세금 기준 (2026)',
  description:
    '84㎡는 25.41평, 59㎡는 17.85평입니다. 1평이 400/121㎡인 이유와 ㎡↔평 계산법, 3.3 어림의 오차, 전용·공급·계약면적과 "34평형"의 정체, 85㎡를 넘을 때 붙는 취득세 농어촌특별세 0.2%, 청약 가점제 비율, 아파트 광고에 평을 쓰면 받는 과태료까지 계산기와 같은 코드로 정리했습니다.',
  summary:
    '84㎡는 25.41평, 59㎡는 17.85평. ㎡↔평 계산과 전용·공급면적, 85㎡ 취득세·청약 기준까지.',
  disclaimer:
    '이 글의 면적 기준은 2026년 12월 31일 확인 기준이며, 주택법 제2조 제6호(국민주택규모), 주택법 시행규칙 제2조(2026년 12월 30일 시행, 국토교통부령 제1660호), 주택공급에 관한 규칙 제28조(2026년 11월 24일 시행, 국토교통부령 제1635호), 계량에 관한 법률 제6조·제76조(2026년 3월 3일 시행, 법률 제21151호)와 같은 법 시행령 별표 28(2025년 10월 1일 개정), 농어촌특별세법 제4조 제11호·시행령 제4조 제4항, 지방세법 제11조 제1항 제8호, 건축법 시행령 제119조, 한국표준과학연구원·국가기술표준원의 척관법 환산 자료를 기준으로 확인했습니다. 공급면적·전용률은 단지마다 달라 본문의 예시는 실제 단지 값이 아닙니다. 세금·청약 조건은 개인의 주택 수·지역·시점에 따라 달라지므로 계약 전에는 관할 지자체와 입주자모집공고문으로 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '평수 계산법',
    '84㎡ 몇 평',
    '59㎡ 몇 평',
    '1평 몇 제곱미터',
    '전용면적 공급면적 차이',
    '85㎡ 국민주택 규모',
    '농어촌특별세 85㎡',
    '평수 계산기',
  ],
  relatedGuides: ['apartment-acquisition-tax-2026', 'jeonse-conversion-rate-2026', 'brokerage-fee-2026'],
  related: ['pyeong', 'acquisition-tax', 'brokerage-fee'],
  faq: [
    {
      q: '84㎡는 몇 평인가요?',
      a: `84㎡는 <strong>${pyNum(pySqm(84).pyeong)}평</strong>입니다. 84 × 0.3025 = 25.41입니다. 흔히 "34평형"이라고 부르는 것은 공급면적 112㎡(33.88평) 기준이고, 등기부등본에 적히는 전용면적은 84㎡(25.41평)입니다.`,
    },
    {
      q: '59㎡, 74㎡, 101㎡는 각각 몇 평인가요?',
      a: `59㎡는 <strong>${pyNum(pySqm(59).pyeong)}평</strong>, 74㎡는 ${pyNum(pySqm(74).pyeong)}평, 101㎡는 ${pyNum(pySqm(101).pyeong)}평입니다. 계산기에 ㎡를 넣으면 같은 값이 나오고, ÷3.3으로 어림해도 0.03~0.06평 차이입니다.`,
    },
    {
      q: '1평은 정확히 몇 제곱미터인가요?',
      a: '400/121㎡, 즉 3.305785…㎡입니다. 1평은 6자 × 6자이고 1자가 10/33m라서 (60/33)² = 400/121㎡가 됩니다. 반대로 1㎡는 121/400평으로 딱 떨어지는 0.3025평입니다.',
    },
    {
      q: '평에 3.3을 곱하는 어림법은 얼마나 틀리나요?',
      a: `3.3㎡는 0.99825평이라 1평보다 0.175% 작습니다. 34평은 3.3을 곱하면 112.20㎡지만 정확한 값은 ${pyNum(pyPyeong(34).sqm)}㎡로 0.20㎡ 차이이고, 60평은 198.00㎡와 ${pyNum(pyPyeong(60).sqm)}㎡로 0.35㎡ 차이입니다. ㎡를 평으로 볼 때도 84 ÷ 3.3 = 25.45평으로 정확한 값 25.41평보다 0.04평 큽니다. 집 크기를 가늠할 때는 충분하지만 85㎡ 경계를 다툴 때는 0.3025를 곱하거나 3.3058로 나누세요.`,
    },
    {
      q: '전용면적과 공급면적은 무엇이 다른가요?',
      a: '주거전용면적은 현관문 안쪽의 우리 세대만 쓰는 면적(외벽 내부선 기준)이고, 공급면적은 여기에 복도·계단·현관 같은 주거공용면적을 더한 관행 용어입니다. 전용 84㎡ 단지의 공급면적이 112㎡라면 전용률은 75.0%이고, 이 단지를 흔히 "34평형"이라고 부릅니다. 계약면적은 공급면적에 지하층·관리사무소 같은 그 밖의 공용면적까지 더한 분양계약서상의 면적입니다.',
    },
    {
      q: '84㎡와 86㎡는 취득세가 얼마나 다른가요?',
      a: `농어촌특별세에서 갈립니다. 6억원 아파트면 84㎡·85㎡는 취득세 6,000,000원 + 지방교육세 600,000원으로 총 6,600,000원이고, 86㎡는 여기에 농어촌특별세 1,200,000원(취득가액의 0.2%)이 붙어 7,800,000원입니다. 7억원이면 12,835,900원과 14,235,900원으로 차이가 1,400,000원입니다. 85㎡까지가 비과세이고 85.01㎡부터 과세입니다.`,
    },
    {
      q: '85㎡ 이하 국민주택 규모는 어디에 쓰이나요?',
      a: '주택법 제2조 제6호가 주거전용면적 1호 또는 1세대당 85㎡ 이하를 국민주택규모로 정의합니다(수도권을 제외한 도시지역이 아닌 읍·면 지역은 100㎡ 이하). 85㎡가 25.71평이므로 84㎡·85㎡는 해당하고 86㎡는 넘습니다. 이 기준으로 취득세 농어촌특별세가 면제되고(농어촌특별세법 제4조 제11호), 청약 가점제 비율이 갈립니다.',
    },
    {
      q: '아파트 광고에 평만 쓰면 어떻게 되나요?',
      a: '계량에 관한 법률 제6조 제2항이 비법정단위를 계량이나 광고에 쓰지 못하게 하고, 제76조 제2항 제1호에 따라 200만원 이하의 과태료를 부과합니다. 시행령 별표 28의 부과기준은 1차 60만원, 2차 120만원, 3차 200만원입니다. "84㎡(25.4평)"처럼 ㎡를 앞에 쓰고 평을 병기하는 것은 제6조 제3항의 표시요건을 갖추면 허용됩니다.',
    },
    {
      q: '26평은 몇 제곱미터이고, 85㎡를 넘나요?',
      a: `26평은 <strong>${pyNum(pyPyeong(26).sqm)}㎡</strong>로 85㎡를 0.95㎡ 넘습니다. 25평은 ${pyNum(pyPyeong(25).sqm)}㎡로 85㎡ 아래입니다. 평으로 말하던 습관이 남아 있어 "26평"을 85㎡ 이하로 착각하기 쉬운데, 85㎡는 25.71평입니다.`,
    },
  ],
  body: () => {
    const s59 = pySqm(59);
    const s74 = pySqm(74);
    const s84 = pySqm(84);
    const s85 = pySqm(85);
    const s86 = pySqm(86);
    const s101 = pySqm(101);
    const p26 = pyPyeong(26);
    const p34 = pyPyeong(34);
    const p33 = pyPyeong(33);
    const p60 = pyPyeong(60);
    const acq6_84 = computeAcquisitionTax({ price: 600_000_000, area: 84 });
    const acq6_86 = computeAcquisitionTax({ price: 600_000_000, area: 86 });
    const acq7_84 = computeAcquisitionTax({ price: 700_000_000, area: 84 });
    const acq7_86 = computeAcquisitionTax({ price: 700_000_000, area: 86 });
    const rate84110 = (84 / 110) * 100;
    const rate84112 = (84 / 112) * 100;
    const gong112 = pySqm(112);
    const gong110 = pySqm(110);
    const gong114 = pySqm(114);
    const perM2 = 3000 / 3.3; // 3.3㎡당 3,000만원 → 1㎡당(만원)
    const perPyeong = perM2 * PYEONG_TO_SQM; // 1평당(만원)
    const price8 = 800_000_000;
    const perSqmWon = price8 / 84; // 8억원 · 전용 84㎡ → ㎡당 가격(원)
    const per33 = perSqmWon * 3.3; // 3.3㎡당(원)
    const perPyWon = perSqmWon * PYEONG_TO_SQM; // 1평당(원)
    const bang84 = perPyeong * 10_000 * s84.pyeong; // 3.3㎡당 3,000만원 × 84㎡(25.41평)
    return `
<p class="lead">84㎡는 <strong>${pyNum(s84.pyeong)}평</strong>, 59㎡는 <strong>${pyNum(s59.pyeong)}평</strong>입니다. ㎡를 평으로 바꿀 때는 0.3025를 곱하고(84 × 0.3025 = 25.41), 평을 ㎡로 바꿀 때는 3.3058을 곱합니다. 1평은 400/121㎡로 정확히 3.305785…㎡이고 1㎡는 0.3025평입니다. 이 글은 <a href="${UP}pyeong/">평수 계산기</a>와 같은 코드로 ㎡↔평을 계산하고, "34평형"이 전용면적이 아니라 공급면적에서 나온 말이라는 점, 85㎡를 넘느냐에 따라 갈리는 취득세 농어촌특별세와 청약 가점제, 아파트 광고에 평을 쓰면 받는 과태료까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#answer">84㎡는 몇 평? — ㎡→평 대조표</a></li>
    <li><a href="#origin">1평은 왜 400/121㎡인가</a></li>
    <li><a href="#calc">평↔㎡ 계산법과 3.3 어림의 오차</a></li>
    <li><a href="#names">전용면적·공급면적·계약면적 — "34평형"의 정체</a></li>
    <li><a href="#tax">85㎡ 경계 — 국민주택 규모와 농어촌특별세</a></li>
    <li><a href="#apply">청약 — 85㎡·60㎡에서 가점제 비율</a></li>
    <li><a href="#ad">광고의 '평' — 계량에 관한 법률</a></li>
    <li><a href="#checklist">계약 전 면적 체크리스트</a></li>
  </ol>
</nav>

<h2 id="answer">1. 84㎡는 몇 평? — ㎡→평 대조표</h2>
<p>가장 빠른 방법은 ㎡에 0.3025를 곱하는 것입니다. 0.3025는 1㎡를 평으로 바꾼 값(121/400)이라 딱 떨어집니다. 84 × 0.3025 = ${pyNum(s84.pyeong)}평, 59 × 0.3025 = 17.8475로 ${pyNum(s59.pyeong)}평입니다. 같은 방법으로 74㎡는 ${pyNum(s74.pyeong)}평, 101㎡는 ${pyNum(s101.pyeong)}평입니다.</p>
${pyeongSqmTable()}
<p>표의 '평' 열은 계산기에 ㎡를 넣어 나온 값(소수 둘째 자리 반올림)이고, '÷3.3' 열은 흔히 쓰는 어림법입니다. 84㎡를 3.3으로 나누면 25.45평으로 정확한 값보다 0.04평 큽니다. 144㎡까지 가도 차이는 0.08평이라 집 크기를 가늠할 때는 3.3으로 나눠도 충분합니다.</p>
<p>다만 <strong>85㎡와 84㎡의 차이는 0.3평(1㎡)</strong>뿐이지만, 이 1㎡를 넘느냐에 따라 취득세 농어촌특별세가 붙고 청약 가점제 비율이 달라집니다(5·6절). 경계를 다투는 면적이라면 0.3025를 곱해 정확히 확인하세요. <a href="${UP}pyeong/">평수 계산기</a>에 값을 넣으면 평과 ㎡를 한 번에 보여 줍니다.</p>

<h2 id="origin">2. 1평은 왜 400/121㎡인가</h2>
<p>1평은 한 변이 6자인 정사각형의 넓이, 즉 6자 × 6자입니다. 1자는 10/33m(약 0.30303m)이므로 1평은 (60/33)² = 400/121㎡ = 3.305785…㎡가 됩니다. 한국표준과학연구원과 국가기술표준원도 같은 값으로 환산합니다.</p>
<p>평은 중국에서 시작해 일본을 거쳐 1909년 도량형법이 개정될 때 우리나라에 들어온 일본식 척관법 단위입니다. 1961년 계량법이 미터법을 법정단위로 채택했고, 토지·건물은 1983년 1월 1일부터 토지대장과 등기부등본이 모두 ㎡로 정비됐습니다. 2007년 7월 1일부터는 평을 계량이나 광고에 쓰는 것 자체가 금지됐습니다(7절).</p>
<p>지금 평은 법정단위가 아니므로 계약서·등기부·공고문에는 ㎡만 적힙니다. 우리가 "몇 평"이라고 말할 때는 ㎡를 0.3025로 곱해 읽는 관행일 뿐입니다. <strong>㎡ → 평은 ×0.3025, 평 → ㎡는 ×3.3058(더 정확히 3.305785)</strong>, 이 두 가지만 기억하면 됩니다.</p>

<h2 id="calc">3. 평↔㎡ 계산법과 3.3 어림의 오차</h2>
<p>평을 ㎡로 바꿀 때는 3.3058을 곱합니다. 시세나 분양가를 말할 때 쓰는 '3.3㎡당 가격'의 3.3㎡는 0.99825평이라 1평보다 0.175% 작습니다. 3.3㎡당 3,000만원이면 1㎡당으로는 ${num(Math.round(perM2 * 10) / 10)}만원, 1평당으로는 ${num(Math.round(perPyeong * 10) / 10)}만원입니다.</p>
${pyeongToSqmTable()}
<p>3.3을 곱한 값은 정확한 값보다 34평에서 0.20㎡, 60평에서 0.35㎡ 작습니다. 큰 면적일수록 오차가 쌓이지만 비율은 늘 약 0.175%입니다. 26평은 ${pyNum(p26.sqm)}㎡로 국민주택 규모 상한인 85㎡를 0.95㎡ 넘고, 25평은 ${pyNum(pyPyeong(25).sqm)}㎡로 85㎡ 아래입니다.</p>
<p>반대로 ㎡를 평으로 볼 때는 0.3025를 곱하거나 3.3058로 나눕니다. 84㎡를 3.3058로 나누면 ${pyNum(s84.pyeong)}평으로 0.3025를 곱한 값과 같습니다. 계산 결과는 소수 둘째 자리에서 반올림하므로, 끝자리 0.01 차이는 반올림에서 생기는 값으로 보면 됩니다.</p>
<p>시세를 비교할 때 쓰는 '평당 가격'도 환산이 필요합니다. ㎡당 가격에 3.3을 곱하면 3.3㎡당 가격, 3.3058을 곱하면 1평당 가격이 됩니다. 8억원짜리 전용 84㎡ 아파트라면 ㎡당 ${won(Math.round(perSqmWon))}, 3.3㎡당 ${num(Math.round(per33 / 10_000))}만원, 1평당 ${num(Math.round(perPyWon / 10_000))}만원입니다. 반대로 3.3㎡당 3,000만원인 단지의 전용 84㎡(25.41평) 분양가는 1평당 ${num(Math.round(perPyeong))}만원을 곱해 약 ${eokwon(Math.round(bang84))}입니다. 같은 평당가라도 면적이 크면 총액이 그만큼 커집니다.</p>

<h2 id="names">4. 전용면적·공급면적·계약면적 — "34평형"의 정체</h2>
<p>아파트 면적 이름은 여섯 가지인데 법이 정의한 것은 셋뿐입니다. 주택법 시행규칙 제2조(2026년 12월 30일 시행)는 공동주택의 주거전용면적을 <strong>외벽의 내부선을 기준으로 잰 면적에서 2세대 이상이 함께 쓰는 공용면적을 뺀 것</strong>으로 정합니다. 이때 바닥면적에서 주거전용면적을 빼고 남는 외벽면적은 공용면적에 더합니다.</p>
${pyeongNameTable()}
<p>공급면적과 계약면적은 법 조문에 없는 관행 용어입니다. <strong>공급면적 = 주거전용면적 + 주거공용면적</strong>, <strong>계약면적 = 공급면적 + 그 밖의 공용면적</strong>입니다. 분양계약서에는 계약면적과 공급면적이, 등기부등본과 국토교통부 실거래가 공개시스템에는 주거전용면적이 적힙니다. 입주자모집공고도 면적을 주거전용면적으로 표시하고 주거공용면적과 그 밖의 공용면적을 따로 적습니다(주택공급에 관한 규칙 제21조).</p>
<p>그래서 "34평형"이라는 말은 전용면적 34평이 아니라 공급면적이 34평 안팎이라는 뜻입니다. 전용 84㎡(${pyNum(s84.pyeong)}평) 단지의 공급면적이 112㎡(${pyNum(gong112.pyeong)}평)라면 흔히 34평형으로 부릅니다. 같은 84㎡라도 공급면적이 110㎡면 ${pyNum(gong110.pyeong)}평형, 114㎡면 ${pyNum(gong114.pyeong)}평형이 됩니다.</p>
${pyeongRateTable()}
<p>전용률은 주거전용면적 ÷ 공급면적이고, 표의 예시에서는 75.0~77.0%입니다. 전용률이 높을수록 같은 공급면적에서 실제로 쓰는 면적이 큽니다. 전용 84㎡·공급 110㎡면 ${rate84110.toFixed(1)}%로, 공급 112㎡인 단지(${rate84112.toFixed(1)}%)보다 전용률이 높습니다. 분양 광고의 '34평'만 보고 계약하면 전용면적이 ${pyNum(s84.pyeong)}평뿐이라는 사실을 놓치기 쉬우니, 계약서에서 <strong>주거전용면적</strong>을 먼저 확인하세요.</p>
<p>발코니는 건축법상 바닥면적에 산입되지 않는 서비스면적이라 전용면적에 들어가지 않는 것이 보통입니다. 발코니 확장은 전용면적을 늘리지 않지만 실제 생활 면적은 넓혀 줍니다.</p>

<h2 id="tax">5. 85㎡ 경계 — 국민주택 규모와 농어촌특별세</h2>
<p>주택법 제2조 제6호는 국민주택규모를 <strong>주거전용면적이 1호 또는 1세대당 85㎡ 이하</strong>인 주택으로 정의합니다(수도권을 제외한 도시지역이 아닌 읍·면 지역은 100㎡ 이하). 85㎡는 ${pyNum(s85.pyeong)}평, 84㎡는 ${pyNum(s84.pyeong)}평입니다.</p>
<p>이 기준이 세금에서 갈리는 대표적인 곳이 취득세에 붙는 농어촌특별세입니다. 농어촌특별세법 제4조 제11호와 같은 법 시행령 제4조 제4항은 국민주택규모 이하 서민주택의 취득세에 농어촌특별세를 매기지 않습니다. 85㎡를 넘으면 취득가액의 0.2%(표준세율 2%로 본 취득세액의 10%)가 붙고, 다주택 중과로 세율이 8%면 0.6%, 12%면 1.0%입니다.</p>
${pyeongAcqTable()}
<p>같은 6억원 아파트라도 전용 84㎡·85㎡는 농어촌특별세가 0원이고 86㎡는 ${won(acq6_86.ruralTax)}이 붙어, 총액이 ${won(acq6_84.total)}에서 ${won(acq6_86.total)}이 됩니다. 7억원이면 ${won(acq7_84.total)}과 ${won(acq7_86.total)}으로 차이가 ${won(acq7_86.ruralTax)}입니다. 취득세율 자체는 면적과 무관하게 취득가액으로 정해지고(지방세법 제11조 제1항 제8호), 농어촌특별세만 85㎡를 기준으로 갈립니다.</p>
<p>경계는 전용면적 ${pyNum(85)}㎡까지가 비과세이고 ${pyNum(85.01)}㎡부터 과세입니다. <a href="${UP}acquisition-tax/">취득세 계산기</a>에 전용면적을 넣을 때는 집합건축물대장의 전용면적을 그대로 쓰면 됩니다. 오래된 주택은 대장 면적과 실제 주거전용면적이 달라 과세관청이 사실관계로 판단하는 경우도 있습니다(2013년 세제과-7549). 재산세와 종합부동산세는 면적이 아니라 공시가격을 기준으로 매깁니다.</p>
${pyeongBoundaryTable()}
<p>자주 하는 실수가 셋 있습니다. 첫째, 광고의 "34평형"을 전용면적 34평(112㎡)으로 읽는 것 — 전용면적은 84㎡(25.41평)입니다. 둘째, ㎡를 3.3으로 나눈 어림값을 그대로 계약서에 옮기는 것 — 85㎡ 경계처럼 1㎡가 중요한 곳에서는 0.04평 차이가 과세를 가릅니다. 셋째, 평으로 적힌 옛 등기·문서를 그대로 비교하는 것 — 1983년 이후 등기부등본은 ㎡라서, 두 문서를 나란히 볼 때는 한 단위로 바꿔 놓고 봐야 합니다.</p>

<h2 id="apply">6. 청약 — 85㎡·60㎡에서 가점제 비율이 달라진다</h2>
<p>청약도 전용면적으로 갈립니다. 주택공급에 관한 규칙 제28조(2026년 11월 24일 시행, 국토교통부령 제1635호)는 민영주택 일반공급에서 85㎡ 이하와 85㎡ 초과의 입주자 선정 방식을 다르게 정합니다. 85㎡ 이하는 경쟁이 있으면 일정 비율을 가점제로 먼저 뽑고 나머지를 추첨하며, 85㎡ 초과는 추첨이 원칙입니다.</p>
${pyeongApplyTable()}
<p>60㎡ 이하는 가점제 비율이 40%, 60㎡ 초과~85㎡ 이하는 70%입니다(수도권 공공택지·투기과열지구·청약과열지역 기준. 그 밖의 지역은 40% 이하 범위에서 시장·군수·구청장이 공고). 85㎡ 초과는 추첨이 원칙이고 투기과열지구 80%, 청약과열지역 50%, 수도권 공공택지 80% 이하에서만 가점제를 적용합니다. 어느 쪽이든 1주택을 소유한 세대는 가점제 대상에서 빠집니다(같은 조 제6항).</p>
<p>가점이 낮다면 85㎡를 넘기는 면적이 추첨 기회를 넓혀 주고, 가점이 높다면 85㎡ 이하 가운데 가점제 비율이 70%인 60㎡ 초과~85㎡ 이하가 유리합니다. 85㎡와 84㎡는 ${pyNum(s85.pyeong - s84.pyeong)}평 차이지만 청약에서는 다른 칸에 들어갑니다.</p>

<h2 id="ad">7. 광고의 '평' — 계량에 관한 법률</h2>
<p>평은 법정단위가 아닙니다. 계량에 관한 법률 제6조 제2항(2026년 3월 3일 시행, 법률 제21151호)은 누구든지 비법정단위를 계량이나 광고에 쓰지 못하게 합니다. 국가기술표준원은 평, 돈, 근, 자, 마지기 등을 비법정단위로 안내합니다. 평 단위 사용은 2007년 7월 1일부터 금지됐고, 2010년 6월부터는 신문 광고에도 과태료가 부과됐습니다.</p>
<p>다만 같은 조 제3항은 산업통상부령이 정한 표시요건을 갖추면 <strong>법정단위와 함께</strong> 비법정단위를 표시할 수 있게 합니다. 그래서 "84㎡(25.4평)"처럼 ㎡를 앞에 쓰고 평을 괄호로 병기하는 것은 허용되지만, "25평"처럼 평만 단독으로 쓰는 것은 위반입니다.</p>
<p>과태료는 같습니다. 제76조 제2항 제1호는 비법정단위를 계량이나 광고에 사용한 자에게 200만원 이하의 과태료를 매기고, 시행령 별표 28의 부과기준은 1차 60만원, 2차 120만원, 3차 200만원입니다(상한은 2024년 1월 개정으로 100만원에서 200만원으로 올랐고, 부과기준은 2025년 10월 1일 개정 기준입니다). 중개대상물 확인·설명서와 등기부등본 같은 공식 문서의 면적은 ㎡로만 적습니다.</p>

<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>평수 계산기는 1평 = 400/121㎡(3.305785…㎡)로 계산하고 결과를 소수 둘째 자리에서 반올림합니다. ㎡를 넣으면 평을, 평을 넣으면 ㎡를 돌려주며, 면적 환산만 합니다. 취득세 농어촌특별세·청약 가점·중개보수는 반영하지 않으므로 <a href="${UP}acquisition-tax/">취득세 계산기</a>(전용면적 85㎡ 초과 여부 입력)와 <a href="${UP}brokerage-fee/">부동산 중개수수료 계산기</a>에서 따로 확인하세요.</p>
</div>

<h2 id="checklist">8. 계약 전 면적 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>84㎡는 ${pyNum(s84.pyeong)}평</strong>
    <p>㎡에 0.3025를 곱하면 평입니다. "34평형"은 공급면적 112㎡(${pyNum(gong112.pyeong)}평)를 말하고, 전용면적은 84㎡(${pyNum(s84.pyeong)}평)입니다.</p>
  </li>
  <li>
    <strong>계약서의 ㎡가 어느 면적인지 확인</strong>
    <p>등기부등본·실거래가는 주거전용면적, 분양계약서는 계약면적·공급면적, 입주자모집공고는 주거전용면적 기준입니다.</p>
  </li>
  <li>
    <strong>전용률 보기</strong>
    <p>전용 84㎡·공급 112㎡면 ${rate84112.toFixed(1)}%, 공급 110㎡면 ${rate84110.toFixed(1)}%. 전용률이 높을수록 같은 공급면적에서 쓰는 면적이 큽니다.</p>
  </li>
  <li>
    <strong>85㎡ 경계 확인</strong>
    <p>85㎡까지 국민주택 규모로 농어촌특별세 비과세. 6억 86㎡는 ${won(acq6_86.ruralTax)}, 7억 86㎡는 ${won(acq7_86.ruralTax)}을 더 냅니다.</p>
  </li>
  <li>
    <strong>청약은 85㎡·60㎡에서 갈림</strong>
    <p>85㎡ 이하는 가점제 40~70%, 85㎡ 초과는 추첨이 원칙. 1주택 소유 세대는 가점제에서 제외됩니다.</p>
  </li>
  <li>
    <strong>3.3 어림은 0.175% 오차</strong>
    <p>34평은 112.20㎡와 ${pyNum(p34.sqm)}㎡, 33평은 108.90㎡와 ${pyNum(p33.sqm)}㎡. 85㎡ 경계에서는 0.3025·3.3058로 정확히 계산합니다.</p>
  </li>
  <li>
    <strong>광고의 평 단독 표시는 위반</strong>
    <p>㎡를 앞세우고 평은 병기만. 비법정단위를 광고에 쓰면 200만원 이하 과태료(1차 60만원)입니다.</p>
  </li>
  <li>
    <strong>면적과 세금은 따로 봅니다</strong>
    <p>취득세율은 취득가액, 재산세·종합부동산세는 공시가격 기준. 면적은 농어촌특별세·청약·국민주택 규모에서 갈립니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>평수 계산하기</strong>
    <p>㎡를 넣으면 평으로, 평을 넣으면 ㎡로 바꿔 줍니다. 1평 = 400/121㎡, 소수 둘째 자리까지.</p>
  </div>
  <a class="btn" href="${UP}pyeong/">평수 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}pyeong/">평수 계산기</a>
  <a href="${UP}acquisition-tax/">부동산 취득세 계산기</a>
  <a href="${UP}brokerage-fee/">부동산 중개수수료 계산기</a>
  <a href="${UP}guides/apartment-acquisition-tax-2026/">아파트 취득세 계산과 생애최초 감면</a>
  <a href="${UP}guides/jeonse-conversion-rate-2026/">전월세 전환율 5.25%, 월세 얼마?</a>
  <a href="${UP}guides/brokerage-fee-2026/">부동산 중개수수료 계산, 복비 상한요율</a>
</div>
`;
  },
};

/* ─────────────────────── 재산세 가이드 28편 — 2027-01-01 ─────────────────────── */

/** 표 1의 공시가격 행 — 사람들이 실제로 찾는 1억 단위. */
const PT_2026_PRICES = [
  200_000_000, 300_000_000, 400_000_000, 500_000_000, 600_000_000, 700_000_000, 800_000_000, 900_000_000,
];
/** 2027년 시나리오 B — 공정시장가액비율 60% + 1세대 1주택 특례세율(공시가격 9억원 이하). 엔진 상수·세율표를 그대로 쓴다. */
function propertyTaxAt60(publishedPrice) {
  const taxBase = Math.round(publishedPrice * PROPERTY_TAX.fairMarketRatio.multiHome);
  const brackets =
    publishedPrice <= PROPERTY_TAX.specialRateLimit ? PROPERTY_TAX.specialBrackets : PROPERTY_TAX.standardBrackets;
  const baseTax = progressiveTax(taxBase, brackets);
  const urbanTax = Math.round(taxBase * PROPERTY_TAX.urbanRate);
  const localEducationTax = Math.round(baseTax * PROPERTY_TAX.localEducationRate);
  return { taxBase, baseTax, urbanTax, localEducationTax, total: baseTax + urbanTax + localEducationTax };
}
const PT_2026_5 = computePropertyTax({ publishedPrice: 500_000_000, singleHome: true, urbanArea: true });
const PT_2026_9 = computePropertyTax({ publishedPrice: 900_000_000, singleHome: true, urbanArea: true });
const PT_2026_9PLUS = computePropertyTax({ publishedPrice: 900_000_001, singleHome: true, urbanArea: true });
const PT_RATE = (r) => `${(r * 100).toFixed(2).replace(/\.?0+$/, '')}%`;
/** 구간의 시작 금액 = 직전 구간 상한까지의 세액. progressiveTax 로 경계 세액을 그대로 구한다. */
const ptBracketBase = (brackets, i) => (i === 0 ? 0 : progressiveTax(brackets[i - 1].upTo, brackets));
const ptBracketText = (brackets, i) => {
  const b = brackets[i];
  const base = ptBracketBase(brackets, i);
  return base === 0
    ? `과세표준 × ${PT_RATE(b.rate)}`
    : `${comma(base)}원 + 초과분 × ${PT_RATE(b.rate)}`;
};

/** 표 1 — 공시가격별 2026년 재산세(1세대 1주택·도시지역). computePropertyTax 직접 호출. */
function propertyTax2026Table() {
  const rows = PT_2026_PRICES.map((price) => {
    const r = computePropertyTax({ publishedPrice: price, singleHome: true, urbanArea: true });
    const hl = price === 500_000_000 || price === 900_000_000;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${eokwon(price)}</td>
    <td class="val">${pct(r.fairRatio, 0)}</td>
    <td class="val">${num(r.taxBase)}</td>
    <td class="val">${num(r.baseTax)}</td>
    <td class="val">${num(r.urbanTax)}</td>
    <td class="val">${num(r.localEducationTax)}</td>
    <td class="val"><strong>${num(r.total)}</strong></td>
    <td class="val">${num(r.firstHalf)}</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공시가격</th><th>공정시장가액비율</th><th>과세표준</th><th>재산세 본세</th><th>도시지역분</th><th>지방교육세</th><th>연간 총액</th><th>7·9월 각각</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">1세대 1주택(공시가격 9억원 이하 특례세율)·도시지역 기준. 모든 금액은 <a href="${UP}property-tax/">재산세 계산기</a>의 computePropertyTax 를 그대로 호출한 값(원 단위 반올림)입니다. 연간 총액 = 본세 + 도시지역분(과세표준×0.14%) + 지방교육세(본세×20%).</p>`;
}

/** 표 2 — 과세표준 구간별 세율표(표준·특례). PROPERTY_TAX 세율표에서 식을 만든다. */
function propertyTaxBracketTable() {
  const rows = PROPERTY_TAX.standardBrackets
    .map((b, i) => {
      const s = PROPERTY_TAX.specialBrackets[i];
      const range =
        i === 0
          ? '6,000만원 이하'
          : i === 1
            ? '6,000만원 초과 ~ 1억 5,000만원 이하'
            : i === 2
              ? '1억 5,000만원 초과 ~ 3억원 이하'
              : '3억원 초과';
      return `<tr>
    <td class="val">${range}</td>
    <td class="val">${ptBracketText(PROPERTY_TAX.standardBrackets, i)}</td>
    <td class="val"><strong>${ptBracketText(PROPERTY_TAX.specialBrackets, i)}</strong></td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>과세표준</th><th>표준세율 (지방세법 제111조)</th><th>1세대 1주택 특례세율 (제111조의2)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">특례세율은 공시가격(시가표준액) 9억원 이하 1세대 1주택에만 적용합니다. 네 구간 모두 표준세율보다 0.05%포인트 낮습니다. '초과분'은 그 구간의 하한을 넘는 과세표준입니다.</p>`;
}

/** 표 3 — 같은 공시가격에서 1세대 1주택과 다주택·법인 비교. */
function propertyTaxSingleVsMultiTable() {
  const prices = [300_000_000, 500_000_000, 600_000_000, 900_000_000, 1_200_000_000];
  const rows = prices
    .map((price) => {
      const a = computePropertyTax({ publishedPrice: price, singleHome: true });
      const b = computePropertyTax({ publishedPrice: price, singleHome: false });
      const hl = price === 900_000_000;
      return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${eokwon(price)}</td>
    <td class="val">${pct(a.fairRatio, 0)} · ${a.usedSpecialRate ? '특례세율' : '표준세율'}</td>
    <td class="val"><strong>${num(a.total)}</strong></td>
    <td class="val">${num(b.total)}</td>
    <td class="val">${num(b.total - a.total)}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공시가격</th><th>1세대 1주택 비율·세율</th><th>1세대 1주택 총액</th><th>다주택·법인 (60%·표준세율)</th><th>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">computePropertyTax 의 singleHome 값만 바꿔 계산한 값입니다. 공시가격 12억원 1주택은 공정시장가액비율 45% 특례는 받지만(9억원 초과 주택도 포함), 세율 특례는 9억원 이하만 받아 표준세율(0.4%)이 적용됩니다.</p>`;
}

/** 표 4 — 2027년 세 시나리오. 공시가격이 2026년과 같다고 놓고 비교. */
function propertyTax2027Table() {
  const prices = [300_000_000, 500_000_000, 600_000_000, 900_000_000, 1_200_000_000];
  const rows = prices
    .map((price) => {
      const y2026 = computePropertyTax({ publishedPrice: price, singleHome: true });
      const b = propertyTaxAt60(price);
      const c = computePropertyTax({ publishedPrice: price, singleHome: false });
      const hl = price === 900_000_000;
      return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${eokwon(price)}</td>
    <td class="val">${num(y2026.total)}</td>
    <td class="val"><strong>${num(b.total)}</strong></td>
    <td class="val">${num(c.total)}</td>
    <td class="val">${num(b.total - y2026.total)}</td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>공시가격</th><th>2026년 (43~45% + 특례세율)</th><th>2027년 B — 비율 60% + 특례세율</th><th>2027년 C — 비율 60% + 표준세율</th><th>B − 2026년</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">공시가격은 2026년과 같다고 놓고 계산했습니다. 2027년 A(시행령이 2026년처럼 43~45%를 유지하고 특례세율이 연장된 경우)는 2026년 열과 같은 금액입니다. B는 2027년 1월 1일 현행 시행령 문구대로 60%가 적용되고 12월 31일 통과한 특례세율 연장이 반영된 경우, C는 특례세율 연장 전(60%+표준세율)으로 비교용입니다. 공시가격 변동·세부담상한·과세표준상한·조례 감면은 반영하지 않았습니다.</p>`;
}

/** 표 5 — 세부담상한·과세표준상한. PROPERTY_TAX.burdenCap 값 사용. */
function propertyTaxCapTable() {
  const capRows = PROPERTY_TAX.burdenCap
    .map((b) => {
      const range =
        b.upTo === 300_000_000 ? '공시가격 3억원 이하' : b.upTo === 600_000_000 ? '6억원 이하' : '6억원 초과';
      return `<tr>
    <td class="val">세부담상한</td>
    <td class="val">${range}</td>
    <td class="val"><strong>직전 연도 세액의 ${Math.round(b.cap * 100)}%</strong></td>
  </tr>`;
    })
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>제도</th><th>기준</th><th>2027년 적용</th></tr></thead>
  <tbody>
${capRows}
<tr>
    <td class="val">과세표준상한</td>
    <td class="val">2024년 시행 (제110조 제3항)</td>
    <td class="val"><strong>직전 연도 공시가격 × 올해 비율 + 올해 과세표준 × 5%</strong></td>
  </tr>
  </tbody>
</table>
</div>
<p class="table-note">세부담상한은 지방세법 제122조, 과세표준상한은 같은 법 제110조 제3항과 시행령 제109조의2(비율 100분의 5)에 따른 값입니다. 두 상한 모두 계산기에 반영하지 않았습니다.</p>`;
}

/** 표 6 — 2027년 재산세 달력. */
function propertyTaxCalendarTable() {
  const rows = [
    ['2027년 1월 4일', '표준단독주택·표준지 공시가격(안) 의견 제출 마감', '국토교통부 — 2026.12.16부터 열람'],
    ['2027년 1월 22일', '표준단독주택·표준지 공시가격 공시', '표준주택(안) 전국 평균 +2.83%, 표준지 +3.64%'],
    ['2027년 4월 30일', '공동주택·개별단독주택·개별토지 공시가격 공시', '아파트 재산세의 기준이 되는 공시가격'],
    ['2027년 4~6월', '지방세법 시행령 개정 — 2027년 공정시장가액비율', '2026.5.29 · 2025.5.27 · 2024.5.28 개정 사례'],
    ['2027년 6월 1일', '과세기준일 — 이날 소유자가 1년치 재산세를 낸다', '지방세법 제114조'],
    ['2027년 7월 16~31일', '주택분 재산세 1기분(1/2) 납부', '연세액 20만원 이하는 7월에 한꺼번에'],
    ['2027년 9월 16~30일', '주택분 재산세 2기분(1/2) 납부', '지방세법 제115조'],
  ];
  const html = rows
    .map(([d, t, n], i) => `<tr${i === 4 ? ' class="hl"' : ''}>
    <td class="val">${d}</td>
    <td class="val">${t}</td>
    <td class="note">${n}</td>
  </tr>`)
    .join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>시기</th><th>할 일</th><th>비고</th></tr></thead>
  <tbody>
${html}
  </tbody>
</table>
</div>
<p class="table-note">납부는 위택스·스마트위택스, 서울은 이택스·STAX에서 할 수 있습니다.</p>`;
}

const propertyTaxGuide = {
  slug: 'property-tax-calculation-2027',
  category: '세금·부동산',
  h1: '재산세 계산법 — 공시가격 5억이면 얼마?',
  title: '재산세 계산법 2027 — 공시가격 5억·9억 재산세와 1주택 특례 3년 연장, 공정시장가액비율',
  description:
    '공시가격 5억원 1세대 1주택 재산세는 2026년 기준 연 620,000원(본세 260,000원+도시지역분 308,000원+지방교육세 52,000원)입니다. 공시가격 × 공정시장가액비율 × 세율의 4단계와 9억원 경계, 2026년 12월 31일 국회를 통과한 1세대 1주택 특례세율 3년 연장과 시행령에 남은 2027년 공정시장가액비율, 세부담상한·과세표준상한, 7·9월 납부와 납부유예, 2027년 종합부동산세까지 계산기와 같은 코드로 정리했습니다.',
  summary: '공시가격 5억 1주택 재산세 62만원. 비율·세율 계산과 2027년 특례 연장, 7·9월 납부까지.',
  disclaimer:
    '이 글의 세금 기준은 2027년 1월 1일 확인 기준이며, 지방세법 제110조·제111조·제111조의2·제112조·제114조·제115조·제118조의2·제122조·제151조, 같은 법 시행령 제109조·제109조의2·제110조의2(2026년 12월 3일 시행, 대통령령 제36878호), 2026년 12월 31일 국회 본회의를 통과한 지방세법 일부개정안(1세대 1주택 재산세 세율 특례 2029년 12월 31일까지 연장, 납부유예 소득요건 완화), 종합부동산세법(법률 제22153호, 2026년 12월 22일 공포, 2027년 1월 1일 시행), 국토교통부의 2026년 11월 20일·12월 15일 보도자료를 기준으로 확인했습니다. 2027년 공정시장가액비율은 시행령 개정 여부에 따라 달라지고, 조례 가감·감면·상한은 단지와 지자체에 따라 다르므로 실제 고지서와 위택스로 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '재산세 계산법',
    '재산세 계산기',
    '2027 재산세',
    '1세대 1주택 재산세 특례',
    '공정시장가액비율',
    '공시가격 9억 재산세',
    '재산세 7월 9월',
    '재산세 납부유예',
  ],
  relatedGuides: ['apartment-acquisition-tax-2026', 'one-house-capital-gains-exemption-2026', 'pyeong-sqm-conversion-2026'],
  related: ['property-tax', 'acquisition-tax', 'pyeong'],
  faq: [
    {
      q: '재산세는 언제 내나요?',
      a: '과세기준일은 매년 6월 1일이고, 주택분은 7월 16~31일에 1기분(1/2), 9월 16~30일에 2기분(1/2)을 냅니다(지방세법 제114조·제115조). 연세액이 20만원 이하면 조례로 정하는 바에 따라 7월에 한꺼번에 부과됩니다. 6월 1일 현재 소유자가 그해 재산세 전액을 냅니다.',
    },
    {
      q: '재산세 계산 방법은?',
      a: `공시가격(시가표준액) × 공정시장가액비율 = 과세표준, 과세표준 × 세율 = 재산세 본세입니다. 여기에 도시지역분(과세표준 × 0.14%)과 지방교육세(본세 × 20%)를 더합니다. 5억원 1주택이면 5억 × 44% = ${won(PT_2026_5.taxBase)}, 본세 ${won(PT_2026_5.baseTax)}, 도시지역분 ${won(PT_2026_5.urbanTax)}, 지방교육세 ${won(PT_2026_5.localEducationTax)}, 합계 ${won(PT_2026_5.total)}입니다.`,
    },
    {
      q: '공시가격 5억원 1주택 재산세는 얼마인가요?',
      a: `2026년 기준 <strong>연 ${won(PT_2026_5.total)}</strong>입니다. 본세 ${won(PT_2026_5.baseTax)} + 도시지역분 ${won(PT_2026_5.urbanTax)} + 지방교육세 ${won(PT_2026_5.localEducationTax)}이고, 7월과 9월에 ${won(PT_2026_5.firstHalf)}씩 냅니다. 2027년에 공시가격이 그대로이고 시행령이 개정되지 않아 비율이 60%가 되면 ${won(propertyTaxAt60(500_000_000).total)}으로 오릅니다.`,
    },
    {
      q: '공시가격 9억원 1주택 재산세는 얼마인가요?',
      a: `2026년 기준 <strong>연 ${won(PT_2026_9.total)}</strong>입니다(본세 ${won(PT_2026_9.baseTax)} + 도시지역분 ${won(PT_2026_9.urbanTax)} + 지방교육세 ${won(PT_2026_9.localEducationTax)}). 공시가격 9억원은 특례세율의 마지막 칸입니다. 9억원을 1원이라도 넘으면 표준세율이 적용돼 ${won(PT_2026_9PLUS.total)}으로 ${won(PT_2026_9PLUS.total - PT_2026_9.total)} 오릅니다.`,
    },
    {
      q: '2027년 1세대 1주택 재산세 특례는 유지되나요?',
      a: '유지됩니다. 2026년 12월 31일 국회 본회의에서 지방세법 개정안이 가결돼 1세대 1주택 재산세 세율 특례의 적용기한이 2026년 12월 28일에서 2029년 12월 31일까지 3년 연장됐습니다(재석 155명 전원 찬성). 다만 공시가격에 곱하는 공정시장가액비율 43~45%는 시행령 사항이라 따로 봐야 합니다.',
    },
    {
      q: '2027년 공정시장가액비율은 어떻게 되나요?',
      a: '2027년 1월 1일 현재 시행령 제109조는 1주택 43~45% 특례를 "2026년도에 납세의무가 성립하는 재산세"로 한정해 두었습니다. 연도를 2027년도로 고치는 개정이 없으면 2027년 6월 1일 성립분에는 주택 60%가 적용됩니다. 이 비율은 2026년 5월 29일, 2025년 5월 27일, 2024년 5월 28일처럼 최근 몇 해 5월 개정으로 정해졌으니 2027년 4~6월 시행령을 확인하세요.',
    },
    {
      q: '다주택자·법인은 얼마나 더 내나요?',
      a: `1세대 1주택 특례가 없어 공정시장가액비율 60%와 표준세율을 적용합니다. 5억원이면 ${won(computePropertyTax({ publishedPrice: 500_000_000, singleHome: false }).total)}, 9억원이면 ${won(computePropertyTax({ publishedPrice: 900_000_000, singleHome: false }).total)}으로, 1주택(${won(PT_2026_5.total)}·${won(PT_2026_9.total)})보다 각각 ${won(computePropertyTax({ publishedPrice: 500_000_000, singleHome: false }).total - PT_2026_5.total)}·${won(computePropertyTax({ publishedPrice: 900_000_000, singleHome: false }).total - PT_2026_9.total)} 많습니다.`,
    },
    {
      q: '도시지역분과 지방교육세는 무엇인가요?',
      a: '도시지역분은 지방세법 제112조에 따라 도시지역의 주택에 과세표준 × 0.14%로 매기고, 조례로 0.23%까지 정할 수 있습니다. 지방교육세는 재산세 본세의 20%입니다(지방세법 제151조 제1항 제6호). 도시지역분은 지방교육세 대상이 아닙니다. 5억원 1주택은 본세 260,000원보다 도시지역분 308,000원이 더 큽니다.',
    },
    {
      q: '세부담상한·과세표준상한은 어떻게 적용되나요?',
      a: '세부담상한은 직전 연도 재산세액의 105%(공시가격 3억원 이하)·110%(6억원 이하)·130%(6억원 초과)를 넘지 못하게 하는 제도이고, 과세표준상한은 직전 연도 공시가격 × 올해 공정시장가액비율 + 올해 과세표준 × 5%를 넘지 못하게 하는 제도입니다(2024년 시행). 공시가격이 전년보다 약 5.3% 넘게 오르면 과세표준상한이 걸립니다. 계산기는 전년도 값을 모르므로 두 상한을 반영하지 않습니다.',
    },
  ],
  body: () => {
    const pt5 = PT_2026_5;
    const pt9 = PT_2026_9;
    const pt9plus = PT_2026_9PLUS;
    const pt9b = propertyTaxAt60(900_000_000);
    const pt12 = computePropertyTax({ publishedPrice: 1_200_000_000, singleHome: true });
    const pt12multi = computePropertyTax({ publishedPrice: 1_200_000_000, singleHome: false });
    return `
<p class="lead">공시가격 5억원인 1세대 1주택(도시지역)의 재산세는 2026년 기준 <strong>연 ${won(pt5.total)}</strong>입니다. 재산세 본세 ${won(pt5.baseTax)}에 도시지역분 ${won(pt5.urbanTax)}과 지방교육세 ${won(pt5.localEducationTax)}까지 더한 금액을 7월과 9월에 ${won(pt5.firstHalf)}씩 나눠 냅니다. 계산은 공시가격 × 공정시장가액비율 = 과세표준, 과세표준 × 세율 = 본세의 세 단계입니다. 이 글은 <a href="${UP}property-tax/">재산세 계산기</a>와 같은 코드로 공시가격별 재산세를 계산하고, 2026년 12월 31일 국회를 통과한 1세대 1주택 특례세율 3년 연장과 아직 시행령에 남은 2027년 공정시장가액비율, 세부담상한·과세표준상한, 7월·9월 납부와 납부유예, 2027년부터 바뀌는 종합부동산세까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#answer">공시가격 5억 1주택 — 연 62만원, 7·9월 31만원씩</a></li>
    <li><a href="#formula">재산세 계산 4단계 — 공시가격·비율·세율·부가세목</a></li>
    <li><a href="#single">1세대 1주택 — 두 개의 문턱(9억원·43~45%)</a></li>
    <li><a href="#y2027">2027년 재산세 — 특례세율 3년 연장, 비율은 시행령 대기</a></li>
    <li><a href="#cap">상한제 2개 — 세부담상한과 과세표준상한</a></li>
    <li><a href="#dates">6월 1일이 전부 — 납부 일정과 납부유예</a></li>
    <li><a href="#jongbuse">재산세와 종합부동산세 — 2027년부터 달라지는 것</a></li>
    <li><a href="#checklist">재산세 체크리스트</a></li>
  </ol>
</nav>

<h2 id="answer">1. 공시가격 5억 1주택 — 연 62만원, 7·9월 31만원씩</h2>
<p>재산세 고지서에는 세 줄이 찍힙니다. 재산세 본세, 도시지역분, 지방교육세입니다. 공시가격 5억원인 1세대 1주택이 도시지역에 있으면 2026년 기준 본세 ${won(pt5.baseTax)}, 도시지역분 ${won(pt5.urbanTax)}, 지방교육세 ${won(pt5.localEducationTax)}까지 합하면 합계 <strong>${won(pt5.total)}</strong>입니다. 흔히 "재산세 26만원"이라고 말할 때의 26만원은 본세뿐이고, 고지서의 총액은 도시지역분까지 더한 62만원입니다.</p>
${propertyTax2026Table()}
<p>표는 <a href="${UP}property-tax/">재산세 계산기</a>를 그대로 돌려 나온 값입니다. 공시가격 5억원의 공정시장가액비율은 44%, 과세표준은 ${won(pt5.taxBase)}이고, 특례세율 구간(1억 5,000만원 초과~3억원 이하)의 본세는 ${won(pt5.baseTax)}입니다. 여기에 과세표준의 0.14%인 도시지역분 ${won(pt5.urbanTax)}과 본세의 20%인 지방교육세 ${won(pt5.localEducationTax)}까지 더합니다. 5억원 구간에서는 본세보다 도시지역분이 더 큽니다.</p>
<p>도시지역분은 과세표준에, 지방교육세는 본세에 붙기 때문에 세목마다 기준이 다릅니다. 공시가격이 9억원이면 총액은 ${won(pt9.total)}이고 7월과 9월에 ${won(pt9.firstHalf)}씩 냅니다. 공시가격 2억~3억원대에서는 총액이 18만~30만원 수준입니다.</p>

<h2 id="formula">2. 재산세 계산 4단계 — 공시가격·비율·세율·부가세목</h2>
<p>재산세는 실거래가가 아니라 <strong>공시가격(시가표준액)</strong>에서 출발합니다. 아파트는 공동주택가격, 단독주택은 개별주택가격, 토지는 개별공시지가입니다(지방세법 제4조, 시행령 제2조). 2027년 공동주택 공시가격은 2027년 4월 30일 공시됩니다(국토교통부 2026년 11월 20일 공시 추진방안).</p>
<p>① 공시가격에 <strong>공정시장가액비율</strong>을 곱해 과세표준을 만듭니다. 주택은 60%가 기본이고, 2026년에는 1세대 1주택에 한해 공시가격 3억원 이하 43%, 3억원 초과 6억원 이하 44%, 6억원 초과 45%가 적용됐습니다(시행령 제109조). ② 과세표준에 누진세율을 곱해 본세를 계산합니다(아래 표 2). ③ 본세에 <strong>도시지역분</strong>(과세표준 × 0.14%)과 <strong>지방교육세</strong>(본세 × 20%)를 더합니다. ④ 여기서 세부담상한·과세표준상한과 지방세특례제한법 감면을 반영합니다.</p>
${propertyTaxBracketTable()}
<p>예를 들어 5억원 1세대 1주택은 ① 5억 × 44% = ${won(pt5.taxBase)} → ② ${won(pt5.taxBase)} 구간(120,000원 + 1억 5,000만원 초과분 7,000만원 × 0.2%) = ${won(pt5.baseTax)} → ③ 도시지역분 ${won(pt5.taxBase)} × 0.14% = ${won(pt5.urbanTax)}, 지방교육세 ${won(pt5.baseTax)} × 20% = ${won(pt5.localEducationTax)} → 합계 ${won(pt5.total)}입니다. 같은 방식으로 9억원은 과세표준 ${won(pt9.taxBase)}(45%), 본세 ${won(pt9.baseTax)}(420,000원 + 1억 500만원 × 0.35%), 도시지역분 ${won(pt9.urbanTax)}, 지방교육세 ${won(pt9.localEducationTax)}까지 합하면 합계 ${won(pt9.total)}입니다.</p>
<p>두 가지 조례 변수가 있습니다. 지방자치단체는 조례로 표준세율의 50% 범위에서 재산세율을 가감할 수 있고(지방세법 제111조 제3항), 도시지역분도 0.23%를 넘지 않는 범위에서 다르게 정할 수 있습니다(제112조 제2항). 계산기는 조례 가감이 없는 표준 상태를 계산합니다.</p>

<h2 id="single">3. 1세대 1주택 — 두 개의 문턱(9억원·43~45%)</h2>
<p>1세대 1주택 감면은 하나가 아니라 두 개이고, 문턱이 서로 다릅니다. <strong>세율 특례</strong>(지방세법 제111조의2)는 공시가격 9억원 이하 주택에만 적용해 과세표준 구간마다 세율을 0.05%포인트 낮춥니다(0.05~0.35%). <strong>공정시장가액비율 특례</strong>(시행령 제109조)는 1세대 1주택이면 공시가격 9억원을 넘어도 45%를 받을 수 있습니다. 그래서 9억원을 넘는 1주택은 비율 특례만 받고 세율은 표준세율을 냅니다.</p>
${propertyTaxSingleVsMultiTable()}
<p>공시가격 12억원 1주택을 보면 비율은 45%(특례)인데 세율은 표준(3억원 초과 0.4%)이라 총액이 ${won(pt12.total)}입니다. 같은 집을 다주택자나 법인이 갖고 있으면 비율 60%·표준세율로 ${won(pt12multi.total)}입니다. 반면 9억원 1주택은 비율 45%와 특례세율을 모두 받아 ${won(pt9.total)}이고, 9억원을 1원이라도 넘기면 표준세율로 바뀌어 ${won(pt9plus.total)}이 됩니다. 경계에서는 1원 차이가 ${won(pt9plus.total - pt9.total)}을 가릅니다.</p>
<p>1세대 1주택은 과세기준일(6월 1일) 현재 세대별 주민등록표에 함께 기재된 가족(동거인 제외)이 국내에 주택을 1채만 소유한 경우입니다(시행령 제110조의2). 배우자, 미혼인 19세 미만 자녀, 부모는 주민등록표에 따로 있어도 1세대에 속한 것으로 봅니다. 반대로 65세 이상 직계존속을 모시려고 합가했거나 세대 전원이 90일 이상 출국한 경우에는 별도 세대로 봅니다. 공유지분이나 부속토지만 있어도 1채로 세고, 같은 세대가 공동으로 소유한 1채는 1채로 봅니다. 신탁된 주택은 위탁자의 주택 수에 더합니다(법 제111조의2 제2항).</p>
<p>1세대 1주택으로 인정해 주는 예외도 있습니다. 상속개시일부터 5년이 지나지 않은 상속주택, 혼인일부터 5년이 지나지 않은 혼인 전 주택, 일시적 2주택, 인구감소지역 등에서 2024년 1월 4일부터 2026년 12월 31일 사이 취득한 주택 등입니다(시행령 제110조의2 제1항). 또 지방자치단체가 조례로 정한 세율 가감이 특례세율보다 세금을 더 깎아 주면 특례를 적용하지 않고(법 제111조의2 제3항), 지방세특례제한법 감면과는 겹치지 않고 더 유리한 하나만 씁니다(같은 조 제4항).</p>

<h2 id="y2027">4. 2027년 재산세 — 특례세율 3년 연장, 비율은 시행령 대기</h2>
<p>2026년 12월 31일 국회 본회의에서 지방세법 개정안(대안)이 가결됐습니다(재석 155명 전원 찬성). 2026년 12월 28일까지 성립한 납세의무에만 유효했던 1세대 1주택 재산세 세율 특례의 적용기한이 <strong>2029년 12월 31일까지 3년 연장</strong>됐습니다. 같은 개정안에는 1세대 1주택 재산세 납부유예의 소득요건을 총급여 7천만원에서 8천만원으로, 종합소득금액 6천만원에서 7천만원으로 올리는 내용도 들어 있습니다.</p>
<p>그런데 세율 특례가 살아나도 2027년 재산세가 2026년과 같다는 뜻은 아닙니다. 공시가격에 곱하는 <strong>공정시장가액비율 43~45%는 시행령 사항</strong>이고, 시행령 제109조는 이 비율을 "2026년도에 납세의무가 성립하는 재산세"로 한정해 두었습니다. 2027년 1월 1일 현재 "2027년도"로 연도를 고치는 개정은 없었으므로, 문언대로면 2027년 6월 1일 성립분에는 주택 기본값인 60%가 적용됩니다. 이 비율은 2026년 5월 29일, 2025년 5월 27일, 2024년 5월 28일, 2023년 6월 30일처럼 최근 몇 해 5~6월 시행령 개정으로 정해져 왔습니다.</p>
${propertyTax2027Table()}
<p>공시가격 9억원 1주택을 기준으로 2026년 ${won(pt9.total)}에서, 시행령이 그대로 60%가 되면 ${won(pt9b.total)}(+${won(pt9b.total - pt9.total)}, +${pct(pt9b.total / pt9.total - 1)})로 오릅니다. 12월 31일 개정이 없어 특례세율까지 사라졌다면 ${won(computePropertyTax({ publishedPrice: 900_000_000, singleHome: false }).total)}까지 올랐을 금액입니다. 시행령이 2026년처럼 43~45%를 유지하면 표의 '2026년' 열과 같은 금액이니, 2027년 4~6월 시행령 개정 내용만 확인하면 됩니다.</p>
<p>기준이 되는 공시가격도 2027년에 새로 나옵니다. 국토교통부는 2026년 12월 15일 2027년 1월 1일 기준 표준지(60만 필지) 3.64%, 표준주택(25만 호) 2.83% 상승한 공시가격안을 내놓고 2027년 1월 4일까지 의견을 받습니다. 이 숫자는 단독주택 표본인 표준주택과 표준지의 값이고, 아파트가 속한 공동주택과 개별단독주택·개별토지 공시가격은 4월 30일 공시됩니다. 시세반영률은 공동주택 69.0%, 표준단독주택 53.6%, 표준토지 65.5%로 2026년과 같습니다(국토교통부 2026년 11월 20일).</p>

<h2 id="cap">5. 상한제 2개 — 세부담상한과 과세표준상한</h2>
<p>고지서 금액이 계산보다 적게 나왔다면 상한이 걸린 것입니다. <strong>세부담상한</strong>은 직전 연도 재산세액 상당액의 일정 비율을 넘지 못하게 막습니다. <strong>과세표준상한</strong>은 2024년에 새로 생긴 제도로, 직전 연도 공시가격에 올해 공정시장가액비율을 곱한 금액에 올해 과세표준의 5%를 더한 값을 넘지 못하게 합니다(법 제110조 제3항, 시행령 제109조의2).</p>
${propertyTaxCapTable()}
<p>과세표준상한을 식으로 풀어 보면 공시가격이 전년보다 약 5.3% 넘게 오를 때 걸립니다. 바꿔 말하면 그 정도를 넘는 급등이 아니면 상한이 작동하지 않는다는 뜻입니다. 계산기는 전년도 세액과 공시가격을 모르므로 두 상한을 반영하지 않았습니다. 2026년 고지서를 갖고 있다면 그 금액과 비교해 보세요.</p>

<h2 id="dates">6. 6월 1일이 전부 — 납부 일정과 납부유예</h2>
<p>재산세는 과세기준일인 6월 1일에 그 주택을 소유한 사람이 1년치를 전부 냅니다(지방세법 제114조). 5월 31일에 팔았으면 매수자가, 6월 2일에 팔았으면 매도자가 냅니다. 5월 말과 6월 초의 잔금일이 수십만 원을 가르는 이유입니다. 주택분은 7월 16~31일에 절반, 9월 16~30일에 나머지 절반을 냅니다. 연세액이 20만원 이하면 7월에 한꺼번에 부과됩니다(제115조).</p>
${propertyTaxCalendarTable()}
<p>납부가 어려우면 <strong>납부유예</strong>를 신청할 수 있습니다(지방세법 제118조의2). 1세대 1주택 소유자로서 과세기준일 현재 만 60세 이상이거나 해당 주택을 5년 이상 보유했고, 직전 과세기간 총급여 8천만원 이하(또는 종합소득금액 7천만원 이하)이며, 납부세액이 100만원을 넘고 지방세·국세 체납이 없는 경우에 담보를 제공하면 납부기한 만료 3일 전까지 신청할 수 있습니다. 2026년 12월 31일 개정으로 소득요건이 종전 총급여 7천만원·종합소득금액 6천만원에서 완화됐습니다. 납부가 늦으면 납부지연가산세 3%에, 45만원 이상이면 기한이 지난 날부터 1개월마다 0.66%(최대 60개월)가 붙습니다(지방세기본법 제55조·제56조).</p>
<p>납부는 위택스, 스마트위택스, 서울 이택스·STAX, 자동이체, 가상계좌로 합니다. 고지 금액은 위택스나 해당 시·군·구 세무 부서에서 본인 공시가격으로 확인하면 됩니다.</p>

<h2 id="jongbuse">7. 재산세와 종합부동산세 — 2027년부터 달라지는 것</h2>
<p>재산세는 지방자치단체가 매기는 지방세이고, 종합부동산세는 국세입니다. 공시가격이 높으면 종부세가 재산세에 더해 부과됩니다. 다만 종부세는 낼 세액에서 그 주택에 부과된 재산세액을 빼기 때문에(종합부동산세법 제9조 제3항) 두 세금을 합쳐 보면 고지서에 얼마가 찍히는지 이 구조를 알아야 합니다.</p>
<p>2026년 12월 22일 공포된 종합부동산세법 개정(법률 제22153호, 2027년 1월 1일 시행)으로 종부세가 달라졌습니다. 1세대 1주택 기본공제가 거주하는 경우 <strong>14억원</strong>, 거주하지 않는 경우 <strong>12억원</strong>으로 나뉘었고(부부공동명의 1주택은 9억원·6억원), 1세대 1주택·부부공동명의·법인이 아닌 경우에는 4억원에 5억원 중 거주주택가액 비율을 곱한 금액을 더해 공제합니다. 공정시장가액비율의 법정 하한은 60%에서 70%로 올라갔고, 2028년부터는 주택 수에 따라 차등하던 세율을 폐지하고 주택 가액 기준 단일세율로 바꿉니다. 1세대 1주택자 세액공제도 보유기간이 아니라 거주기간 기준으로 바뀝니다.</p>
<p>재산세 계산기는 재산세만 계산하고 종부세는 계산하지 않습니다. 계산기 안내문에는 2027년 1월 1일 시행 종합부동산세법 개정(법률 제22153호) 기준이 1세대 1주택 실거주 14억원·미거주 12억원, 그 밖의 개인 9억원으로 적혀 있으니, 종부세 대상 여부를 가를 때 그 기준을 쓰세요.</p>

<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>재산세 계산기는 2026년 기준 공정시장가액비율(1세대 1주택 43~45%, 그 밖 60%)과 세율표(표준·특례)를 쓰고, 도시지역분 0.14%와 지방교육세 20%를 더합니다. 조례에 따른 세율·도시지역분 가감, 지방세특례제한법 감면, 세부담상한·과세표준상한은 반영하지 않았습니다. 2027년 시행령 비율과 종합부동산세도 계산하지 않으므로, 2027년 값은 본문 4절 표에서 같은 상수로 따로 계산해 실었습니다. 취득·보유·양도 세금을 한눈에 보려면 <a href="${UP}acquisition-tax/">취득세 계산기</a>와 <a href="${UP}guides/one-house-capital-gains-exemption-2026/">1세대 1주택 양도세 비과세</a>를 함께 보세요.</p>
</div>

<h2 id="checklist">8. 재산세 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>6월 1일 소유자가 납세의무자</strong>
    <p>5월 31일 매도는 매수자가, 6월 2일 매도는 매도자가 1년치를 전부 냅니다. 5월 말~6월 초 잔금일을 확인하세요.</p>
  </li>
  <li>
    <strong>공시가격부터 확인 — 실거래가가 아니다</strong>
    <p>아파트 공시가격은 2027년 4월 30일 공시됩니다. 부동산공시가격알리미에서 본인 가격을 확인하세요.</p>
  </li>
  <li>
    <strong>1세대 1주택 여부</strong>
    <p>6월 1일 기준 세대별 주민등록표가 기준입니다. 배우자·미혼 19세 미만 자녀·부모는 따로 살아도 합산합니다.</p>
  </li>
  <li>
    <strong>9억원 문턱 — 1원 차이로 세율이 바뀐다</strong>
    <p>9억원까지 특례세율, 넘으면 표준세율입니다. 총액이 ${won(pt9.total)}에서 ${won(pt9plus.total)}으로 ${won(pt9plus.total - pt9.total)} 오릅니다.</p>
  </li>
  <li>
    <strong>비율 특례는 9억원 초과도 받는다</strong>
    <p>12억원 1주택은 비율 45% 특례, 세율은 표준 0.4%로 ${won(pt12.total)}입니다. 2027년 시행령이 43~45%를 유지하는지 4~6월에 확인하세요.</p>
  </li>
  <li>
    <strong>7월·9월에 절반씩</strong>
    <p>7월 16~31일과 9월 16~30일. 연세액 20만원 이하면 7월에 한꺼번에 부과됩니다. 위택스·이택스에서 낼 수 있습니다.</p>
  </li>
  <li>
    <strong>상한 두 개를 기억</strong>
    <p>세부담상한 105%·110%·130%, 과세표준상한 5%. 2026년 고지서와 비교해 금액이 줄었다면 상한이 걸린 것입니다.</p>
  </li>
  <li>
    <strong>납부유예는 납부기한 3일 전까지</strong>
    <p>만 60세 이상 또는 5년 이상 보유, 총급여 8천만원·종소 7천만원 이하, 납부세액 100만원 초과, 체납 없음이 조건입니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>재산세 계산하기</strong>
    <p>공시가격을 넣으면 공정시장가액비율·세율·도시지역분·지방교육세를 한 줄씩 보여 줍니다. 1세대 1주택 특례세율까지.</p>
  </div>
  <a class="btn" href="${UP}property-tax/">재산세 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}property-tax/">재산세 계산기</a>
  <a href="${UP}acquisition-tax/">부동산 취득세 계산기</a>
  <a href="${UP}pyeong/">평수 계산기</a>
  <a href="${UP}guides/apartment-acquisition-tax-2026/">아파트 취득세 계산과 생애최초 감면</a>
  <a href="${UP}guides/one-house-capital-gains-exemption-2026/">1세대 1주택 양도세 비과세 조건</a>
  <a href="${UP}guides/pyeong-sqm-conversion-2026/">평수 계산법 — 84㎡·59㎡는 몇 평?</a>
</div>
`;
  },
};

/* ─────────────────────── 중복 할인 가이드 29편 — 2027-01-02 ─────────────────────── */

/**
 * 중복 할인 가이드 — 표와 예시 숫자는 전부 computeDiscount(할인율 계산기)와 computeVat(부가세 계산기)을
 * 직접 호출해 뽑는다. 계산기가 다루지 않는 세 가지(쿠폰을 먼저 빼는 순서, 배송비를 더한 실질 할인율,
 * 적립률·묶음 판매의 실질 할인율)만 같은 원 단위 반올림 규칙으로 헬퍼에서 따로 계산한다.
 */

/** 표 1의 '자주 보는 조합' — 정가 100,000원 기준. */
const DISC_COMBOS = [
  [30, 0],
  [30, 10],
  [30, 20],
  [30, 30],
  [20, 10],
  [40, 10],
  [50, 10],
  [50, 50],
];
/** 표 2의 행(먼저 적용하는 할인)과 열(추가 할인). */
const DISC_RATES = [10, 20, 30, 40, 50];
const DISC_EXTRAS = [5, 10, 20, 30, 50];
/** 표 3 — 100,000원에 30% 할인을 먼저 적용한 뒤 빼는 정액 쿠폰. */
const DISC_COUPONS = [0, 3_000, 5_000, 10_000, 20_000];
/** 표 4 — 5,000원 정액 쿠폰의 정가별 실질 할인율. */
const DISC_COUPON_PRICES = [20_000, 30_000, 50_000, 100_000, 200_000];
/** 표 5 — 정가 50,000원일 때 판매가별 할인율 역산. */
const DISC_SALES = [45_000, 40_000, 35_000, 30_000, 25_000, 20_000];
/** 표 6 — 적립률별 실질 할인율. */
const DISC_POINTS = [1, 3, 5, 10, 15, 20, 30, 50];
/** 표 8 — 배송비 3,000원을 더했을 때. [정가, 할인율, 추가 할인율]. */
const DISC_SHIPPING = [
  [20_000, 10, 0],
  [20_000, 30, 0],
  [30_000, 10, 0],
  [30_000, 30, 0],
  [50_000, 10, 0],
  [50_000, 30, 0],
  [50_000, 30, 10],
  [100_000, 30, 10],
];
/** 배송비 가정 — 표에서 쓰는 하나의 값. */
const DISC_SHIPPING_FEE = 3_000;

/**
 * 쿠폰을 먼저 뺀 뒤 비율 할인을 적용하는 순서.
 * 쇼핑몰에 따라 이 순서로 계산하므로 비교용으로 같은 원 단위 반올림 규칙을 그대로 따랐다.
 */
function discountCouponFirst({ original, rate = 0, coupon = 0 }) {
  const base = Math.max(0, original);
  const afterCoupon = Math.max(0, base - Math.max(0, coupon));
  return Math.max(0, Math.round(afterCoupon * (1 - (rate || 0) / 100)));
}

/** 할인율을 여러 개 곱하는 식 — 정가 × (1−r₁) × (1−r₂) × … . 비율 할인만 있을 때 computeDiscount와 같은 값이 나온다. */
function discountChain(original, rates) {
  const left = rates.reduce((acc, r) => acc * (1 - (r || 0) / 100), 1);
  const finalPrice = Math.max(0, Math.round(original * left));
  return { finalPrice, effectiveRate: original > 0 ? 1 - finalPrice / original : 0 };
}

/** 적립률 p%의 실질 할인율 — 10,000원을 내고 1,000원을 적립받으면 9.09%다. p/(100+p). */
const discountPointRate = (p) => p / (100 + p);

/** 'n개 사면 1개 더' — 실질 할인율은 1/(n+1). 1+1이면 50%다. */
const discountBundleRate = (buyN) => 1 / (buyN + 1);

/** 배송비를 더한 실제 지출 기준 실질 할인율. 상품 결제액은 computeDiscount 그대로다. */
function discountWithShipping({ original, rate = 0, extraRate = 0, coupon = 0, shipping = 0 }) {
  const r = computeDiscount({ mode: 'rate', original, rate, extraRate, coupon });
  const paid = r.finalPrice + shipping;
  return { ...r, paid, effectiveWithShipping: original > 0 ? 1 - paid / original : 0 };
}

/** 표 1 — 정가 100,000원에 자주 보는 할인 조합. computeDiscount 직접 호출. */
function discountComboTable() {
  const rows = DISC_COMBOS.map(([rate, extra]) => {
    const r = computeDiscount({ mode: 'rate', original: 100_000, rate, extraRate: extra });
    const hl = rate === 30 && extra === 10;
    const naive = Math.round(r.naiveSum * 100);
    const label = extra === 0 ? `${rate}%` : `${rate}% → 추가 ${extra}%`;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${label}</td>
    <td class="val">${naive}%</td>
    <td class="val"><strong>${num(r.finalPrice)}원</strong></td>
    <td class="val"><strong>${pct(r.effectiveRate)}</strong></td>
    <td class="val">${naive - Math.round(r.effectiveRate * 100)}%p</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>할인 조합</th><th>그냥 더하면</th><th>최종 가격</th><th>실질 할인율</th><th>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">정가 100,000원 기준. <a href="${UP}discount/">할인율 계산기</a>의 computeDiscount 를 그대로 호출한 값(원 단위 반올림)입니다. '그냥 더하면'은 두 할인율을 단순히 더한 값(naiveSum)이고, '차이'는 그 값과 실제 할인율의 차이입니다.</p>`;
}

/** 표 2 — 먼저 적용하는 할인 × 추가 할인의 실질 할인율(정가 100,000원). */
function discountMatrixTable() {
  const head = DISC_EXTRAS.map((e) => `<th>추가 ${e}%</th>`).join('');
  const rows = DISC_RATES.map((rate) => {
    const cells = DISC_EXTRAS.map((extra) => {
      const r = computeDiscount({ mode: 'rate', original: 100_000, rate, extraRate: extra });
      return `<td class="val"><strong>${pct(r.effectiveRate)}</strong><br><span class="table-note">${num(r.finalPrice)}원</span></td>`;
    }).join('\n    ');
    return `<tr>
    <td class="val"><strong>${rate}%</strong></td>
    ${cells}
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>먼저 ↓ · 추가 →</th>${head}</tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">정가 100,000원. 칸의 굵은 숫자가 실질 할인율, 아래 작은 숫자가 최종 가격입니다. 모든 칸이 computeDiscount({ original: 100000, rate, extraRate }) 호출값입니다. 비율 할인 두 개는 순서를 바꿔도 같은 칸이 되므로 왼쪽 줄과 위 칸을 뒤집어도 같은 숫자입니다(30%+10%와 10%+30%는 모두 37.0%).</p>`;
}

/** 표 3 — 비율 할인 뒤 정액 쿠폰(계산기 순서)과 쿠폰 먼저의 비교. */
function discountCouponTable() {
  const original = 100_000;
  const rate = 30;
  const rows = DISC_COUPONS.map((coupon) => {
    const r = computeDiscount({ mode: 'rate', original, rate, extraRate: 0, coupon });
    const first = discountCouponFirst({ original, rate, coupon });
    const firstRate = 1 - first / original;
    const hl = coupon === 5_000;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${num(coupon)}원</td>
    <td class="val"><strong>${num(r.finalPrice)}원</strong></td>
    <td class="val">${pct(r.effectiveRate)}</td>
    <td class="val">${num(first)}원</td>
    <td class="val">${pct(firstRate)}</td>
    <td class="val">${num(first - r.finalPrice)}원</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>정액 쿠폰</th><th>비율 할인 먼저 (계산기)</th><th>실질 할인율</th><th>쿠폰 먼저</th><th>실질 할인율</th><th>차이</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">정가 100,000원에 30% 할인을 먼저 적용하는 조건입니다. '비율 할인 먼저'는 할인율 계산기의 computeDiscount 값을 그대로 쓴 것이고, '쿠폰 먼저'는 (정가 − 쿠폰) × 70%를 같은 원 단위 반올림으로 계산한 비교용 값입니다.</p>`;
}

/** 표 4 — 정액 쿠폰의 정가별 실질 할인율. computeDiscount(coupon) 직접 호출. */
function discountCouponSizeTable() {
  const coupon = 5_000;
  const rows = DISC_COUPON_PRICES.map((price) => {
    const r = computeDiscount({ mode: 'rate', original: price, rate: 0, extraRate: 0, coupon });
    const hl = price === 20_000 || price === 200_000;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${num(price)}원</td>
    <td class="val">${num(r.finalPrice)}원</td>
    <td class="val"><strong>${pct(r.effectiveRate)}</strong></td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>정가</th><th>쿠폰 5,000원 적용 후</th><th>실질 할인율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">비율 할인 없이 정액 쿠폰 5,000원만 적용한 값입니다. 쿠폰 금액이 같으면 정가가 낮을수록 할인율이 커집니다.</p>`;
}

/** 표 5 — 판매가를 알 때 할인율 역산(계산기의 '판매가 → 할인율' 모드). */
function discountReverseTable() {
  const original = 50_000;
  const rows = DISC_SALES.map((sale) => {
    const r = computeDiscount({ mode: 'price', original, sale });
    const hl = sale === 35_000;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${num(original)}원</td>
    <td class="val">${num(r.finalPrice)}원</td>
    <td class="val">${num(r.discountAmount)}원</td>
    <td class="val"><strong>${pct(r.effectiveRate)}</strong></td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>정가</th><th>판매가</th><th>할인 금액</th><th>할인율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">정가 50,000원. <a href="${UP}discount/">할인율 계산기</a>에서 계산 방향을 '판매가를 알 때 → 할인율'로 고른 값(computeDiscount mode: 'price')입니다. 할인율 = (정가 − 판매가) ÷ 정가.</p>`;
}

/** 표 6 — 적립률의 실질 할인율. 적립은 소비자에게 돌아오는 가치가 결제액보다 크므로 할인율이 더 작다. */
function discountPointTable() {
  const rows = DISC_POINTS.map((p) => {
    const hl = p === 10;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${p}%</td>
    <td class="val">${num(10_000 * (p / 100))}원</td>
    <td class="val"><strong>${pct(discountPointRate(p), 2)}</strong></td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>적립률</th><th>10,000원 결제 시 적립</th><th>실질 할인율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">적립 포인트를 현금처럼 1원당 1원으로 다 쓴다고 놓은 값입니다. 10,000원을 내고 1,000원을 적립받으면 11,000원어치를 받은 셈이라 1,000 ÷ 11,000 = 9.09%입니다. 적립률 ÷ (100 + 적립률)로 계산합니다.</p>`;
}

/** 표 7 — 부가세가 붙은 가격에서 할인. 합계금액에서 공급가액·부가세를 역산(computeVat)한다. */
function discountVatTable() {
  const original = 110_000;
  const combos = [
    [10, 0],
    [30, 0],
    [30, 10],
    [50, 10],
  ];
  const rows = combos.map(([rate, extra]) => {
    const r = computeDiscount({ mode: 'rate', original, rate, extraRate: extra });
    const v = vatTotal(r.finalPrice);
    const hl = rate === 30 && extra === 10;
    const label = extra === 0 ? `${rate}%` : `${rate}% → 추가 ${extra}%`;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${label}</td>
    <td class="val">${num(r.finalPrice)}원</td>
    <td class="val">${pct(r.effectiveRate)}</td>
    <td class="val">${num(v.supply)}원</td>
    <td class="val">${num(v.vat)}원</td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>할인</th><th>할인 후 결제액</th><th>실질 할인율</th><th>공급가액</th><th>부가가치세</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">부가세 포함 정가 110,000원(공급가액 100,000원 + 부가가치세 10,000원) 기준입니다. 할인 후 결제액은 computeDiscount, 공급가액·부가가치세는 <a href="${UP}vat/">부가세 계산기</a>의 computeVat(mode: 'total')로 합계금액에서 역산한 값입니다.</p>`;
}

/** 표 8 — 배송비 3,000원을 더했을 때의 실질 할인율. */
function discountShippingTable() {
  const rows = DISC_SHIPPING.map(([original, rate, extra]) => {
    const r = discountWithShipping({
      original,
      rate,
      extraRate: extra,
      shipping: DISC_SHIPPING_FEE,
    });
    const hl = (original === 30_000 && rate === 10 && extra === 0) || (original === 20_000 && rate === 10);
    const label = extra === 0 ? `${rate}%` : `${rate}% → 추가 ${extra}%`;
    return `<tr${hl ? ' class="hl"' : ''}>
    <td class="val">${num(original)}원</td>
    <td class="val">${label}</td>
    <td class="val">${num(r.finalPrice)}원</td>
    <td class="val">${num(r.paid)}원</td>
    <td class="val">${pct(r.effectiveRate)}</td>
    <td class="val"><strong>${pct(r.effectiveWithShipping)}</strong></td>
  </tr>`;
  }).join('\n');
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>정가</th><th>할인</th><th>상품 결제액</th><th>배송비 포함 결제액</th><th>실질 할인율 (상품만)</th><th>실질 할인율 (배송비 포함)</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">배송비를 3,000원으로 놓고 계산한 예시입니다. 상품 결제액은 computeDiscount 값이고, 배송비 포함 실질 할인율은 1 − (상품 결제액 + 배송비) ÷ 정가로 따로 계산했습니다. 할인율이 0%보다 작으면 할인받고도 정가보다 더 낸 것입니다.</p>`;
}

const discountGuide = {
  slug: 'double-discount-calculation-2027',
  category: '생활·쇼핑',
  h1: '중복 할인 계산법 — 30%+10%는 37%',
  title: '중복 할인 계산법 — 30%+10%는 40%가 아니라 37%, 쿠폰·적립·부가세·광고 할인율',
  description:
    '정가 100,000원에 30% 할인을 받고 추가 10% 쿠폰을 붙이면 63,000원, 실질 할인율은 40%가 아니라 37%입니다. 중복 할인은 더하지 않고 곱한다는 것과 할인율 25칸 표, 비율 할인 뒤에 정액 쿠폰을 빼는 순서(5,000원 쿠폰이면 1,500원 차이), 판매가에서 할인율 역산, 적립 10%가 9.09%인 이유, 부가세·배송비를 더한 실질 할인율, 과장 할인 광고를 가르는 기준(표시광고법·전자상거래법)까지 계산기와 같은 코드로 정리했습니다.',
  summary: '30% 할인 뒤 추가 10%는 40%가 아니라 37%입니다. 쿠폰·적립·부가세까지 같은 코드로 계산합니다.',
  disclaimer:
    '이 글의 숫자는 2027년 1월 2일 확인 기준이며, 할인율 계산기(computeDiscount)와 부가세 계산기(computeVat)를 그대로 호출해 계산했습니다. 법령·기준은 부가가치세법 제30조(세율 10%)·제29조 제5항 제1호(에누리액, 2027년 1월 1일 시행, 법률 제22149호), 표시·광고의 공정화에 관한 법률 제3조와 공정거래위원회 「부당한 표시·광고행위의 유형 및 기준 지정고시」(공정거래위원회고시 제2019-11호), 전자상거래 등에서의 소비자보호에 관한 법률 제21조의2(2025년 2월 14일 시행, 법률 제20302호)와 공정거래위원회 「전자상거래 등에서의 소비자보호 지침」(공정거래위원회고시 제2025-8호), 공정거래위원회·한국소비자원의 2026년 5월 19일 보도자료를 기준으로 확인했습니다. 쿠폰·할인의 실제 적용 순서와 조건은 쇼핑몰마다 다르므로 결제 화면의 최종 금액을 확인하세요. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '중복 할인 계산',
    '할인율 계산법',
    '30% 할인 추가 10%',
    '이중 할인 계산',
    '쿠폰 할인 계산',
    '할인율 구하는 공식',
    '적립 할인율',
    '할인율 계산기',
  ],
  relatedGuides: ['vat-second-period-final-return-2027', 'deposit-interest-tax-2026', 'loan-interest-repayment-2026'],
  related: ['discount', 'vat'],
  faq: [
    {
      q: '30% 할인에 추가 10%면 40% 할인인가요?',
      a: `아닙니다. <strong>37%</strong>입니다. 정가 100,000원이면 30%를 먼저 깎아 ${num(70_000)}원이 되고, 그 가격에 10%를 다시 깎아 ${num(computeDiscount({ mode: 'rate', original: 100_000, rate: 30, extraRate: 10 }).finalPrice)}원을 냅니다. 깎인 금액 ${num(computeDiscount({ mode: 'rate', original: 100_000, rate: 30, extraRate: 10 }).discountAmount)}원은 정가의 37%입니다. 두 번째 할인은 정가가 아니라 이미 할인된 가격에 붙기 때문에 40%보다 3%p(3,000원) 작습니다.`,
    },
    {
      q: '50% 할인에 추가 50%면 공짜인가요?',
      a: `<strong>공짜가 아니라 75% 할인</strong>입니다. 100,000원이 50,000원이 되고, 다시 절반이 되어 ${num(computeDiscount({ mode: 'rate', original: 100_000, rate: 50, extraRate: 50 }).finalPrice)}원을 냅니다. 1 − 0.5 × 0.5 = 0.75입니다. 할인율이 100% 미만인 할인을 아무리 겹쳐도 가격은 0원이 되지 않습니다.`,
    },
    {
      q: '할인율 구하는 공식은?',
      a: '할인율 = (정가 − 판매가) ÷ 정가 × 100입니다. 정가 50,000원인 상품을 35,000원에 판다면 (50,000 − 35,000) ÷ 50,000 = 30%입니다. 할인이 두 번 겹치면 실질 할인율 = 1 − (1 − r₁) × (1 − r₂)이고, r₁·r₂가 퍼센트라면 소수로 바꿔 곱합니다. 30%와 10%면 1 − 0.7 × 0.9 = 1 − 0.63 = 0.37, 즉 37%입니다.',
    },
    {
      q: '할인율과 쿠폰 중 뭐가 먼저 적용되나요?',
      a: `쇼핑몰마다 다르지만 대부분은 비율 할인을 먼저 적용하고 정액 쿠폰을 나중에 뺍니다. 이 순서가 소비자에게 유리합니다. 정가 100,000원에 30% 할인, 5,000원 쿠폰이라면 비율 할인 먼저일 때 ${num(computeDiscount({ mode: 'rate', original: 100_000, rate: 30, coupon: 5_000 }).finalPrice)}원(실질 ${pct(computeDiscount({ mode: 'rate', original: 100_000, rate: 30, coupon: 5_000 }).effectiveRate)})이고, 쿠폰을 먼저 빼면 ${num(discountCouponFirst({ original: 100_000, rate: 30, coupon: 5_000 }))}원(${pct(1 - discountCouponFirst({ original: 100_000, rate: 30, coupon: 5_000 }) / 100_000)})으로 ${num(discountCouponFirst({ original: 100_000, rate: 30, coupon: 5_000 }) - computeDiscount({ mode: 'rate', original: 100_000, rate: 30, coupon: 5_000 }).finalPrice)}원 차이입니다.`,
    },
    {
      q: '적립 10%는 할인 몇 %와 같나요?',
      a: `할인 <strong>${pct(discountPointRate(10), 2)}</strong>와 같습니다. 10,000원짜리를 10% 할인받으면 9,000원을 내고 10,000원어치를 받습니다(할인율 10%). 10% 적립은 10,000원을 내고 포인트 1,000원을 돌려받아 11,000원어치를 받는 셈이라 1,000 ÷ 11,000 = 9.09%입니다. 적립률이 20%면 ${pct(discountPointRate(20), 2)}, 30%면 ${pct(discountPointRate(30), 2)}입니다.`,
    },
    {
      q: '1+1 행사는 몇 % 할인인가요?',
      a: `같은 가격의 상품을 하나 더 주는 1+1은 <strong>50% 할인</strong>입니다. 2개 값(10,000원)으로 2개(20,000원어치)를 받기 때문입니다. 2+1이면 ${pct(discountBundleRate(2), 2)}, 3+1이면 ${pct(discountBundleRate(3), 1)}, 4+1이면 ${pct(discountBundleRate(4), 0)}입니다. 개수가 늘수록 할인율은 빠르게 줄어듭니다.`,
    },
    {
      q: '부가세 포함 가격에서 할인하면 부가세는 어떻게 되나요?',
      a: `할인만큼 부가가치세도 줄어듭니다. 부가세 포함 110,000원(공급가액 100,000원 + 부가가치세 10,000원)을 10% 할인하면 ${num(computeDiscount({ mode: 'rate', original: 110_000, rate: 10 }).finalPrice)}원이고, 공급가액 ${num(vatTotal(computeDiscount({ mode: 'rate', original: 110_000, rate: 10 }).finalPrice).supply)}원 + 부가가치세 ${num(vatTotal(computeDiscount({ mode: 'rate', original: 110_000, rate: 10 }).finalPrice).vat)}원입니다. 할인액(에누리액)은 공급가액에 넣지 않기 때문입니다(부가가치세법 제29조 제5항 제1호).`,
    },
    {
      q: '"80% 할인" 광고가 과장인지 어떻게 아나요?',
      a: '할인율의 기준이 되는 정가(종전거래가격)가 실제로 최근 상당기간(과거 20일 정도) 그 가격에 판매된 적이 있는 가격이어야 합니다. 특별한 사유 없이 20일 이상 실제 거래한 적이 없는 가격을 종전거래가격으로 삼아 할인율을 표시하면 부당한 표시·광고입니다(공정거래위원회 「부당한 표시·광고행위의 유형 및 기준 지정고시」). 판매가와 정가를 놓고 (정가 − 판매가) ÷ 정가를 직접 계산해 보면 광고된 할인율이 맞는지 확인할 수 있습니다.',
    },
    {
      q: '정가와 판매가만 알 때 할인율은 얼마인가요?',
      a: `(정가 − 판매가) ÷ 정가로 계산합니다. 정가 50,000원인 상품을 35,000원에 팔면 (50,000 − 35,000) ÷ 50,000 = ${pct(computeDiscount({ mode: 'price', original: 50_000, sale: 35_000 }).effectiveRate, 0)}입니다. 정가 100,000원인 상품이 79,000원이면 ${pct(computeDiscount({ mode: 'price', original: 100_000, sale: 79_000 }).effectiveRate, 0)}, 66,000원이면 ${pct(computeDiscount({ mode: 'price', original: 100_000, sale: 66_000 }).effectiveRate, 0)}입니다.`,
    },
  ],
  body: () => {
    const c3010 = computeDiscount({ mode: 'rate', original: 100_000, rate: 30, extraRate: 10 });
    const c3010rev = computeDiscount({ mode: 'rate', original: 100_000, rate: 10, extraRate: 30 });
    const c5050 = computeDiscount({ mode: 'rate', original: 100_000, rate: 50, extraRate: 50 });
    const c3030 = computeDiscount({ mode: 'rate', original: 100_000, rate: 30, extraRate: 30 });
    const c2010 = computeDiscount({ mode: 'rate', original: 100_000, rate: 20, extraRate: 10 });
    const chain2510 = discountChain(100_000, [20, 30, 10]);
    const c30 = computeDiscount({ mode: 'rate', original: 100_000, rate: 30 });
    const cCoupon5k = computeDiscount({ mode: 'rate', original: 100_000, rate: 30, coupon: 5_000 });
    const cCoupon5kFirst = discountCouponFirst({ original: 100_000, rate: 30, coupon: 5_000 });
    const cCoupon20k = computeDiscount({ mode: 'rate', original: 100_000, rate: 30, coupon: 20_000 });
    const cCoupon20kFirst = discountCouponFirst({ original: 100_000, rate: 30, coupon: 20_000 });
    const c20k = computeDiscount({ mode: 'rate', original: 20_000, rate: 30 });
    const c100k10 = computeDiscount({ mode: 'rate', original: 100_000, rate: 10 });
    const rev35 = computeDiscount({ mode: 'price', original: 50_000, sale: 35_000 });
    const rev790 = computeDiscount({ mode: 'price', original: 100_000, sale: 79_000 });
    const rev660 = computeDiscount({ mode: 'price', original: 100_000, sale: 66_000 });
    const ship30k10 = discountWithShipping({ original: 30_000, rate: 10, shipping: DISC_SHIPPING_FEE });
    const ship20k10 = discountWithShipping({ original: 20_000, rate: 10, shipping: DISC_SHIPPING_FEE });
    const ship50k3010 = discountWithShipping({ original: 50_000, rate: 30, extraRate: 10, shipping: DISC_SHIPPING_FEE });
    const ship100k3010 = discountWithShipping({ original: 100_000, rate: 30, extraRate: 10, shipping: DISC_SHIPPING_FEE });
    const vat110 = vatSupply(100_000);
    const vatShop = computeDiscount({ mode: 'rate', original: vat110.total, rate: 10 });
    const vatShop3010 = computeDiscount({ mode: 'rate', original: vat110.total, rate: 30, extraRate: 10 });
    const vatDef = vatTotal(vatShop3010.finalPrice);
    const vat10 = vatTotal(vatShop.finalPrice);
    const p20kCoupon = computeDiscount({ mode: 'rate', original: 20_000, rate: 0, extraRate: 0, coupon: 5_000 });
    const pts5 = Math.round(c3010.finalPrice * 0.05);
    const pts10 = Math.round(c3010.finalPrice * 0.1);
    const effWith5 = 1 - (c3010.finalPrice - pts5) / 100_000;
    const effWith10 = 1 - (c3010.finalPrice - pts10) / 100_000;
    const adEx = computeDiscount({ mode: 'price', original: 59_000, sale: 29_500 });
    const tenHalves = 1 - 0.5 ** 10;
    return `
<p class="lead">정가 100,000원짜리 상품에 <strong>30% 할인</strong>을 받고 결제 직전에 <strong>추가 10% 쿠폰</strong>을 붙이면 얼마를 낼까요. 40%가 빠진 60,000원이 아니라 <strong>${num(c3010.finalPrice)}원</strong>입니다. 두 번째 10%는 정가가 아니라 이미 30% 깎인 70,000원에 붙기 때문이고, 실제 할인율은 40%가 아니라 <strong>${pct(c3010.effectiveRate, 0)}</strong>입니다. 이 글은 <a href="${UP}discount/">할인율 계산기</a>와 같은 코드로 중복 할인·정액 쿠폰·적립·부가세·배송비를 계산하고, "80% 할인" 광고의 정가가 어떤 기준이어야 하는지(표시·광고의 공정화에 관한 법률)까지 정리했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#answer">답부터 — 100,000원에 30%+10%는 63,000원</a></li>
    <li><a href="#why">왜 더하기가 아니라 곱하기인가</a></li>
    <li><a href="#matrix">중복 할인 한눈에 — 실질 할인율 25칸 표</a></li>
    <li><a href="#coupon">정액 쿠폰 — 순서가 결과를 바꾼다</a></li>
    <li><a href="#reverse">판매가만 알 때 — 할인율 역산</a></li>
    <li><a href="#point">적립·포인트·1+1 — 표기가 같아도 효과는 다르다</a></li>
    <li><a href="#hidden">숨은 비용 — 부가세와 배송비</a></li>
    <li><a href="#ad">"80% 할인" — 그 정가는 얼마나 오래 그 가격이었나</a></li>
    <li><a href="#checklist">결제 전 할인율 체크리스트</a></li>
  </ol>
</nav>

<h2 id="answer">1. 답부터 — 100,000원에 30%+10%는 ${num(c3010.finalPrice)}원</h2>
<p>마트와 쇼핑몰에서 가장 흔한 문구가 "30% 할인, 추가 10% 쿠폰"입니다. 두 숫자를 더해 40% 할인이라고 생각하기 쉽지만, 두 번째 10%는 정가 100,000원이 아니라 30%가 빠진 70,000원에 붙습니다. 70,000원의 10%는 7,000원이니 낼 돈은 ${num(c3010.finalPrice)}원, 깎인 금액은 ${num(c3010.discountAmount)}원으로 정가의 ${pct(c3010.effectiveRate, 0)}입니다. 더한 값 40%보다 3%p, 금액으로 ${num(30_000 + 10_000 - c3010.discountAmount)}원이 작습니다.</p>
${discountComboTable()}
<p>표는 <a href="${UP}discount/">할인율 계산기</a>를 그대로 돌려 나온 값입니다. 30%에 추가 30%를 붙이면 60%가 아니라 ${pct(c3030.effectiveRate, 0)}이고, 50%에 추가 50%를 붙이면 100%가 아니라 ${pct(c5050.effectiveRate, 0)}입니다. 반대로 20%에 추가 10%는 ${pct(c2010.effectiveRate, 0)}로 더한 값(30%)보다 2%p 작습니다. 할인율이 작을수록 어긋남도 작아서, 10%끼리 겹치면 ${pct(computeDiscount({ mode: 'rate', original: 100_000, rate: 10, extraRate: 10 }).effectiveRate, 0)}로 차이가 1%p뿐입니다.</p>
<p>주의할 점은 표의 '실질 할인율'이 <strong>정가 대비 실제로 깎인 비율</strong>이라는 것입니다. 30% 할인 뒤 추가 10%를 받았다고 해서 "총 40% 할인받았다"고 말하면 실제보다 ${num(30_000 + 10_000 - c3010.discountAmount)}원을 더 깎은 것처럼 과장하는 셈입니다. 쇼핑몰의 할인율 표기가 이 계산과 맞는지 보려면 판매가를 정가로 나눠 확인하면 됩니다(8절).</p>

<h2 id="why">2. 왜 더하기가 아니라 곱하기인가</h2>
<p>이유는 간단합니다. 할인은 "남은 가격의 비율"로 붙기 때문입니다. 정가를 100으로 놓으면 첫 할인 뒤에는 70이 남고, 두 번째 할인은 그 70의 10%인 7을 깎습니다. 남는 것은 63입니다. 식으로 쓰면 <strong>최종 가격 = 정가 × (1 − r₁) × (1 − r₂)</strong>이고, 실질 할인율은 1에서 이 곱을 뺀 값입니다. 1 − 0.7 × 0.9 = 0.37, 즉 37%입니다.</p>
<p>곱셈은 순서를 바꿔도 같습니다. 10%를 먼저 깎고 30%를 나중에 깎아도 ${num(c3010rev.finalPrice)}원으로 같습니다. 할인이 세 개면 식에 항을 하나 더 붙입니다. 정가 100,000원에 20%, 30%, 10%가 차례로 붙으면 100,000 × 0.8 × 0.7 × 0.9 = ${num(chain2510.finalPrice)}원이고 실질 할인율은 ${pct(chain2510.effectiveRate)}입니다(남은 금액 50,400원을 그대로 할인율로 읽어 50.4%라고 하기 쉬운데, 할인율은 100 − 50.4 = 49.6%입니다). 반면 정액 쿠폰은 곱셈이 아니라 뺄셈이라 순서를 바꾸면 결과가 달라집니다(4절).</p>
<p>겹쳐도 0원이 되지 않는다는 점도 기억하세요. 50% 할인을 열 번 겹치면 1 − 0.5<sup>10</sup> = ${pct(tenHalves, 2)}로 100%에 거의 닿지만, 할인율이 100%에 닿지 않는 한 남는 금액은 있습니다. "50% + 50% = 100%"라는 문구는 그래서 틀린 말이고, ${num(c5050.finalPrice)}원을 냅니다.</p>

<h2 id="matrix">3. 중복 할인 한눈에 — 실질 할인율 ${DISC_RATES.length * DISC_EXTRAS.length}칸 표</h2>
<p>매번 식을 세우기 번거롭다면 아래 표를 보면 됩니다. 왼쪽 줄이 먼저 적용하는 할인, 위 칸이 추가 할인입니다. 굵은 숫자가 실질 할인율, 작은 숫자가 정가 100,000원 기준 최종 가격입니다.</p>
${discountMatrixTable()}
<p>표에서 읽을 것이 세 가지 있습니다. 첫째, 30%에 50%를 겹치면 ${pct(computeDiscount({ mode: 'rate', original: 100_000, rate: 30, extraRate: 50 }).effectiveRate)}이고 50%에 50%를 겹치면 ${pct(c5050.effectiveRate)}입니다. 둘째, 표의 어느 칸도 행과 열 두 숫자의 합(예: 30%+20%=50%)에 닿지 않습니다. 셋째, 비율 할인 두 개는 순서를 바꿔도 같은 값이라(30%+10%는 왼쪽 30% 줄과 10% 칸이든 10% 줄과 30% 칸이든 ${pct(c3010.effectiveRate)}) 대각선을 기준으로 값이 대칭입니다.</p>
<p>할인이 하나면 그냥 그 비율입니다. 계산기 기본값(정가 50,000원, 30%)처럼 한 번만 깎으면 ${num(computeDiscount({ mode: 'rate', original: 50_000, rate: 30 }).finalPrice)}원, 할인율 30.0%입니다. 추가 할인율에 0을 넣으면 이 경우입니다.</p>

<h2 id="coupon">4. 정액 쿠폰 — 순서가 결과를 바꾼다</h2>
<p>비율 할인 두 개는 순서를 바꿔도 같지만, <strong>정액 쿠폰은 다릅니다</strong>. 쿠폰을 먼저 빼면 그만큼 비율 할인을 받을 금액이 줄어들기 때문입니다. 할인율 계산기는 쇼핑몰에서 가장 흔한 순서대로 <strong>비율 할인을 먼저 곱하고, 정액 쿠폰을 마지막에 뺍니다</strong>. 정가 100,000원에 30% 할인, 5,000원 쿠폰이면 ${num(c30.finalPrice)}원에서 5,000원을 빼 ${num(cCoupon5k.finalPrice)}원(실질 ${pct(cCoupon5k.effectiveRate)})입니다. 쿠폰을 먼저 빼면 (100,000 − 5,000) × 70% = ${num(cCoupon5kFirst)}원(${pct(1 - cCoupon5kFirst / 100_000)})으로 ${num(cCoupon5kFirst - cCoupon5k.finalPrice)}원을 더 냅니다.</p>
${discountCouponTable()}
<p>쿠폰이 클수록 차이도 커집니다. 20,000원 쿠폰이면 비율 할인 먼저일 때 ${num(cCoupon20k.finalPrice)}원, 쿠폰 먼저일 때 ${num(cCoupon20kFirst)}원으로 ${num(cCoupon20kFirst - cCoupon20k.finalPrice)}원 차이입니다. 차이를 계산하면 늘 쿠폰 금액의 30%(쿠폰 5,000원→${num(cCoupon5kFirst - cCoupon5k.finalPrice)}원, 20,000원→${num(cCoupon20kFirst - cCoupon20k.finalPrice)}원)입니다. 어느 쪽을 쓰는지는 쇼핑몰이 정하는 것이라 소비자가 고를 수 없으므로, 쿠폰이 큰 결제일수록 결제 화면의 최종 금액을 직접 확인하세요.</p>
<p>정액 쿠폰은 금액이 글자 그대로라 <strong>정가가 낮을수록 할인율이 커집니다</strong>. 5,000원 쿠폰 하나라도 20,000원 상품에서는 ${pct(p20kCoupon.effectiveRate, 0)}이지만 200,000원 상품에서는 ${pct(computeDiscount({ mode: 'rate', original: 200_000, rate: 0, coupon: 5_000 }).effectiveRate, 1)}입니다.</p>
${discountCouponSizeTable()}
<p>조건도 함께 봐야 합니다. "5만원 이상 구매 시 5,000원" 쿠폰은 장바구니가 50,000원을 넘어야 쓸 수 있습니다. 못 채우면 할인율은 0%이고, 안 사던 상품을 더해 겨우 기준을 넘기면 할인받은 만큼 지출이 늘어 실질 할인율은 오히려 줄어듭니다.</p>

<h2 id="reverse">5. 판매가만 알 때 — 할인율 역산</h2>
<p>가격표에 판매가만 찍혀 있고 할인율이 안 보일 때는 <strong>할인율 = (정가 − 판매가) ÷ 정가</strong>로 거꾸로 구합니다. 할인율 계산기에서 계산 방향을 '판매가를 알 때 → 할인율'로 바꾸면 정가와 판매가만 넣어 같은 값을 얻을 수 있습니다.</p>
${discountReverseTable()}
<p>정가 50,000원을 35,000원에 팔면 ${pct(rev35.effectiveRate, 0)}(할인 금액 ${num(rev35.discountAmount)}원)입니다. 정가 100,000원 상품이 79,000원이면 ${pct(rev790.effectiveRate, 0)}, 66,000원이면 ${pct(rev660.effectiveRate, 0)}입니다. 표의 값은 원 단위에서 반올림하므로 99원 같은 끝자리가 남으면 할인율이 소수 둘째 자리에서 끊깁니다.</p>
<p>할인율보다 <strong>금액</strong>이 클 때가 있습니다. 20,000원짜리 30% 할인은 ${num(c20k.discountAmount)}원, 100,000원짜리 10% 할인은 ${num(c100k10.discountAmount)}원입니다. 할인율은 30%와 10%인데 손에 남는 돈은 10% 쪽이 ${num(c100k10.discountAmount - c20k.discountAmount)}원 더 많습니다. 어떤 상품이 더 이득인지 따질 때는 할인율과 함께 깎이는 금액을 보세요.</p>
<p>파는 사람이라면 반대 계산이 필요합니다. 정가 50,000원, 원가 30,000원인 상품은 <strong>할인율이 40%를 넘는 순간 한 푼도 남지 않습니다</strong>(50,000 × 0.6 = 30,000원). 원가가 40,000원이면 손익분기 할인율은 20%, 원가가 25,000원이면 50%입니다. 할인율의 상한은 정가가 아니라 원가가 정합니다.</p>

<h2 id="point">6. 적립·포인트·1+1 — 표기가 같아도 효과는 다르다</h2>
<p>"10% 적립"과 "10% 할인"은 같은 10%가 아닙니다. 10,000원짜리를 10% 할인받으면 9,000원을 내고 10,000원어치를 받습니다. 10% 적립은 10,000원을 내고 포인트 1,000원을 돌려받으니 11,000원어치를 받는 셈입니다. 그래서 적립률의 실질 할인율은 1,000 ÷ 11,000 = ${pct(discountPointRate(10), 2)}입니다.</p>
${discountPointTable()}
<p>같은 방식으로 묶음 판매도 계산합니다. 같은 값에 하나를 더 주는 <strong>1+1은 50% 할인</strong>이지만, 2+1은 ${pct(discountBundleRate(2), 2)}, 3+1은 ${pct(discountBundleRate(3), 1)}, 4+1은 ${pct(discountBundleRate(4), 0)}, 5+1은 ${pct(discountBundleRate(5), 1)}입니다. "하나 더"라는 문구는 그대로인데 개수가 늘수록 할인율은 반토막 아래로 내려갑니다.</p>
<p>할인과 적립이 겹치면 효과는 더 커집니다. 정가 100,000원에 30%+10% 할인을 받아 ${num(c3010.finalPrice)}원을 냈는데 그 결제액의 5%를 포인트로 돌려받는다면 ${num(pts5)}원이 쌓여 실제 부담은 ${num(c3010.finalPrice - pts5)}원, 실질 할인율은 ${pct(effWith5, 2)}로 올라갑니다. 10% 적립이면 ${num(pts10)}원이 쌓여 ${pct(effWith10, 2)}입니다. 반대로 카드 할인은 "전월 실적 30만원 이상" 같은 조건을 못 채우면 0원이 되고 월 할인 한도에서 잘리기도 하니, 조건과 한도까지 확인하고 나서 할인율에 넣어야 합니다.</p>

<h2 id="hidden">7. 숨은 비용 — 부가세와 배송비</h2>
<p>우리가 쇼핑몰에서 보는 가격은 대부분 부가가치세가 포함된 가격입니다. 부가가치세율은 10%(부가가치세법 제30조)이고, 부가세 포함 110,000원은 공급가액 ${num(vat110.supply)}원 + 부가가치세 ${num(vat110.vat)}원입니다. 여기에 할인을 붙이면 할인액(에누리액)만큼 공급가액이 줄고 부가세도 함께 줄어듭니다. 부가가치세법 제29조 제5항 제1호가 에누리액을 공급가액에 넣지 않기 때문입니다.</p>
${discountVatTable()}
<p>부가세 포함 110,000원을 10% 할인하면 ${num(vatShop.finalPrice)}원이고, 그 안은 공급가액 ${num(vat10.supply)}원 + 부가가치세 ${num(vat10.vat)}원입니다. 30%+10%면 ${num(vatShop3010.finalPrice)}원 = 공급가액 ${num(vatDef.supply)}원 + 부가가치세 ${num(vatDef.vat)}원입니다. 부가세 별도로 적힌 사업자 간 가격이라면 이야기가 달라집니다. "110,000원(부가세 별도)"는 공급가액이 110,000원이라는 뜻이라 결제액은 ${num(computeVat({ mode: 'supply', amount: 110_000 }).total)}원입니다. 부가세 포함인지 별도인지는 <a href="${UP}vat/">부가세 계산기</a>로 금액을 나눠 확인할 수 있습니다.</p>
<p>배송비는 할인율을 조용히 깎는 또 다른 비용입니다. 정가 30,000원 상품을 10% 할인받아 ${num(ship30k10.finalPrice)}원에 사면서 배송비 3,000원을 내면 총 ${num(ship30k10.paid)}원으로 정가 그대로입니다. 할인율 10%가 <strong>${pct(ship30k10.effectiveWithShipping, 0)}</strong>가 됩니다. 정가 20,000원 상품 10% 할인에 배송비 3,000원이면 ${num(ship20k10.paid)}원으로 정가보다 ${num(ship20k10.paid - 20_000)}원 더 냅니다(${pct(ship20k10.effectiveWithShipping, 0)}).</p>
${discountShippingTable()}
<p>정가 50,000원대에서는 30%+10% 할인(${pct(ship50k3010.effectiveRate)})도 배송비 3,000원을 더하면 ${pct(ship50k3010.effectiveWithShipping, 0)}, 정가 100,000원에서 30%+10%면 ${pct(ship100k3010.effectiveRate)}에서 ${pct(ship100k3010.effectiveWithShipping, 0)}로 내려갑니다. 금액이 클수록 배송비의 영향은 작아집니다. "무료배송 기준 3만원"을 채우려고 2만원짜리를 3만원으로 늘려 담는 것도 같은 함정입니다. 늘어난 1만원이 할인액보다 크면 손해입니다.</p>

<h2 id="ad">8. "80% 할인" — 그 정가는 얼마나 오래 그 가격이었나</h2>
<p>광고의 할인율은 계산을 떠나 기준을 먼저 봐야 합니다. 표시·광고의 공정화에 관한 법률 제3조 제1항은 소비자를 속이거나 잘못 알게 할 우려가 있는 거짓·과장 표시·광고를 금지하고, 공정거래위원회 「부당한 표시·광고행위의 유형 및 기준 지정고시」(공정거래위원회고시 제2019-11호)는 할인율에 대해 구체적인 기준을 둡니다.</p>
<p>기준이 되는 가격(종전거래가격)은 그 사업자가 같은 상품을 <strong>최근 상당기간(과거 20일 정도) 동안 실제로 판매하던 가격</strong>이고, 그 기간에 거래 가격이 바뀌었다면 가장 낮았던 가격입니다. 허위의 종전거래가격을 기준으로 할인율을 계산해 표시하는 행위, 특별한 사유 없이 <strong>20일 이상 실제 거래한 적이 없는 가격</strong>을 종전거래가격으로 삼아 인하율을 과장하는 행위, 실제로 할인율이 높은 상품은 일부뿐인데 대부분이 높은 할인율로 파는 것처럼 과장하는 행위가 모두 부당한 표시·광고입니다.</p>
<p>실제 조사에서도 이 기준이 문제 됐습니다. 공정거래위원회와 한국소비자원이 2026년 5월 19일 내놓은 온라인 쇼핑몰 가격 할인 표시 실태조사에 따르면, 설 선물세트 800개 상품 가운데 12.8%(102개)가 할인 기간에 정가를 올려 할인율을 과장했고 2.0%(16개)는 정가를 행사 전의 2배 이상, 최대 3배 이상 부풀렸습니다. 시간제한 할인 535개 상품 중 20.2%(108개)는 행사가 끝난 뒤에도 가격이 같거나 오히려 내려갔습니다. 2022년부터 2025년까지 4년간 1372소비자상담센터에 접수된 온라인 쇼핑몰 가격 할인 광고 관련 상담은 모두 606건이었습니다.</p>
<p>가격을 보여 주는 방식에도 규칙이 있습니다. 전자상거래 등에서의 소비자보호에 관한 법률 제21조의2(2025년 2월 14일 시행)는 사업자가 상품 가격을 알리는 <strong>첫 화면</strong>에 소비자가 구매를 위해 반드시 내야 하는 총금액을 표시하도록 합니다. 공정거래위원회 지침은 첫 화면을 검색 결과 화면·상품 목록 화면·쇼핑몰 첫 화면으로 보고, 총금액에 세금·수수료는 물론 배송비·설치비까지 넣도록 예시합니다. 제휴 카드나 멤버십 가입 같은 조건을 갖춰야 받는 할인은 첫 화면에 할인 전 가격을 적고 상품 상세 화면에 조건을 밝혀야 합니다. 그래서 "회원 80% 할인" 같은 문구는 조건을 못 채우는 사람에게는 0원짜리 할인입니다.</p>
<p>광고의 할인율이 맞는지는 직접 검산할 수 있습니다. 정가 59,000원짜리를 29,500원에 판다면 (59,000 − 29,500) ÷ 59,000 = ${pct(adEx.effectiveRate, 0)}입니다. 그 정가가 정말 최근 20일 넘게 붙어 있던 가격이었는지가 관건입니다.</p>

<div class="callout">
  <strong>계산기가 가정하는 것</strong>
  <p>할인율 계산기는 정가·할인율·추가 할인율을 차례로 곱하고, 정액 쿠폰은 그 뒤에 뺍니다. 모든 결과는 원 단위에서 반올림합니다. 비율 할인 두 개는 순서를 바꿔도 같지만, 정액 쿠폰은 순서에 따라 달라지므로(4절 표) 쇼핑몰이 쿠폰을 먼저 뺀다면 금액이 조금 더 커집니다. 배송비·카드 청구할인·적립 포인트·부가가치세는 계산기에 넣지 않았으므로 이 글에서 같은 상수로 따로 계산해 표로 실었습니다. 판매가 모드에서는 정가와 판매가로 할인율만 계산합니다.</p>
</div>

<h2 id="checklist">9. 결제 전 할인율 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>30%+10%는 37%</strong>
    <p>정가 100,000원이면 ${num(c3010.finalPrice)}원입니다. 40%로 계산한 60,000원보다 ${num(c3010.finalPrice - 60_000)}원 더 냅니다.</p>
  </li>
  <li>
    <strong>할인은 더하지 말고 곱한다</strong>
    <p>실질 할인율 = 1 − (1 − r₁)(1 − r₂). 50%+50%는 75%, 30%+30%는 ${pct(c3030.effectiveRate, 0)}입니다.</p>
  </li>
  <li>
    <strong>정액 쿠폰은 비율 할인 뒤에</strong>
    <p>30% 할인 + 5,000원 쿠폰이 ${num(cCoupon5k.finalPrice)}원. 쿠폰을 먼저 빼는 쇼핑몰이면 ${num(cCoupon5kFirst)}원으로 ${num(cCoupon5kFirst - cCoupon5k.finalPrice)}원 더 냅니다.</p>
  </li>
  <li>
    <strong>정액 쿠폰은 정가가 낮을수록 이득</strong>
    <p>5,000원 쿠폰이 20,000원 상품에서는 ${pct(p20kCoupon.effectiveRate, 0)}, 200,000원 상품에서는 ${pct(computeDiscount({ mode: 'rate', original: 200_000, rate: 0, coupon: 5_000 }).effectiveRate, 1)}입니다. 최소 주문금액을 채우려고 더 담지 않습니다.</p>
  </li>
  <li>
    <strong>적립·1+1은 할인율로 바꿔서 비교</strong>
    <p>적립 10%는 ${pct(discountPointRate(10), 2)}, 1+1은 50%, 2+1은 ${pct(discountBundleRate(2), 2)}, 3+1은 ${pct(discountBundleRate(3), 1)}입니다.</p>
  </li>
  <li>
    <strong>부가세 포함인지 별도인지 확인</strong>
    <p>부가세 포함 110,000원 10% 할인은 ${num(vatShop.finalPrice)}원(공급가액 ${num(vat10.supply)} + 부가세 ${num(vat10.vat)}). "부가세 별도"면 110,000원의 결제액이 ${num(computeVat({ mode: 'supply', amount: 110_000 }).total)}원입니다.</p>
  </li>
  <li>
    <strong>배송비까지 더해 실질 할인율을 본다</strong>
    <p>30,000원 10% 할인 + 배송비 3,000원은 실질 ${pct(ship30k10.effectiveWithShipping, 0)}. 20,000원 10% 할인 + 3,000원은 정가보다 ${num(ship20k10.paid - 20_000)}원 비쌉니다.</p>
  </li>
  <li>
    <strong>광고 할인율은 종전거래가격(20일)으로 검산</strong>
    <p>(정가 − 판매가) ÷ 정가. 20일 이상 실제 거래되지 않은 정가로 할인율을 적으면 과장 광고입니다.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>할인율 계산하기</strong>
    <p>정가와 할인율·추가 할인율·정액 쿠폰을 넣으면 최종 가격과 실질 할인율을 한 줄씩 보여 줍니다. 판매가로 할인율을 거꾸로 구할 수도 있습니다.</p>
  </div>
  <a class="btn" href="${UP}discount/">할인율 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}discount/">할인율 계산기</a>
  <a href="${UP}vat/">부가세 계산기</a>
  <a href="${UP}guides/vat-second-period-final-return-2027/">부가세 확정신고 1월 25일, 얼마 내나</a>
  <a href="${UP}guides/deposit-interest-tax-2026/">예금·적금 이자와 이자소득세 15.4%</a>
  <a href="${UP}guides/loan-interest-repayment-2026/">대출 이자 계산, 3가지 상환 방식 비교</a>
</div>
`;
  },
};

/* ─────────────────────── 2027 국가건강검진 가이드 30편 — 2027-01-02 ─────────────────────── */

/**
 * 2027 국가건강검진 가이드 — 다른 가이드와 달리 계산기 엔진이 없는 제도 안내 글이다.
 * 그래도 표의 숫자를 본문에 두 번 적지 않도록 대상·항목·주기를 아래 상수에서 뽑아 표로 만든다.
 * 출처: 보건복지부(2025.12.31·2026.12.30), 국민건강보험공단 공지(2026.12.10)·공식블로그(2026.6.15),
 * 고시 제2026-214호. 2027년 시행분 실시기준 개정 고시와 암검진 무료 보험료 기준액은
 * 2027년 1월 최종 확정 예정이므로 '확인 필요'로 표시한다.
 */
const HC = {
  year: 2027,
  /** 일반검진 대상의 아래쪽 경계 — 2007년생 이상(2027년 기준 20세 이상). */
  minBirth: 2007,
  /** 흉부 X선 기본 대상 — 50세 이상(1977년생 이상). */
  xrayMinAge: 50,
  xrayMinBirth: 1977,
  /** 20~49세 흉부 X선이 포함되는 고위험 직업군 직종 수. */
  xrayRiskJobs: 70,
  /** 일반검진 공통 항목. */
  common: ['진찰·상담', '신체계측', '시력·청력', '혈압', '혈액검사 7종', '요검사', '구강검진'],
  /** 2027년 의료급여 66세 이상 검진에 새로 더해지는 5개 항목. */
  xrayAdded: ['흉부 X선', '요검사', '혈액검사', '혈압', '구강검진'],
  /** 일반검진의 나이·성별 추가 항목 — [대상, 항목, 주기]. */
  extra: [
    ['20~34세', '조기정신증', '2년 주기'],
    ['20·30·40·50·60·70세', '우울증 검사', '각 1회'],
    ['남 24세 · 여 40세 이상', '이상지질혈증', '4년 주기'],
    ['40세', 'B형간염·치면세균막·생활습관평가', '—'],
    ['54·60·66세 여성', '골밀도 검사', '—'],
    ['56세(폐기능은 66세도)', 'C형간염·폐기능', '—'],
    ['66세 이상', '인지기능', '2년 주기'],
    ['66·70·80세', '노인신체기능', '—'],
  ],
  /** 6대 암검진 — [암종, 대상·주기, 본인부담, 주의 사항]. */
  cancers: [
    ['위암', '40세 이상 · 2년', '10%', '—'],
    ['대장암', '50세 이상 · 1년', '<strong>무료</strong>', '<strong>분변잠혈검사 먼저</strong>(대장내시경부터 받으면 전액 본인 부담)'],
    ['간암', '40세 이상 고위험군 · 6개월', '10%', '—'],
    ['유방암', '40세 이상 여성 · 2년', '10%', '—'],
    ['자궁경부암', '20세 이상 여성 · 2년', '<strong>무료</strong>', '판정 5단계 개편(고시 제2026-214호)'],
    ['폐암', '54~74세 고위험군 · 2년', '10%', '—'],
  ],
};

const hcAge = (birthYear) => HC.year - birthYear;

/** 표를 한 모양으로 만든다. rows 의 각 칸은 이미 HTML 문자열이다. */
function hcTable(head, rows, note = '') {
  return `<div class="steps-wrap">
<table class="steps">
  <thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
  <tbody>
${rows.map((cells) => `    <tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}
  </tbody>
</table>
</div>
${note ? `<p class="table-note">${note}</p>` : ''}`;
}

/** 표 1 — 2027년 한눈에. */
function healthCheckupSummaryTable() {
  const rows = [
    ['일반검진 대상', '홀수년도 출생자(끝자리 1·3·5·7·9), 2007년생 이상', '2년에 1회. 비사무직 직장가입자는 매년'],
    ['검진 기간', '2027.1.1 ~ 12.31', '기간 연장 없음'],
    ['흉부 X선 기본 대상', '<strong>50세 이상(1977년생 이상)</strong>', `20~49세는 고위험 직업군 ${HC.xrayRiskJobs}개 직종만`],
    ['20~49세 일반인', '검진표에서 제외(누락 아님)', '희망 시 본인 부담 별도 검사, 증상 시 나이 무관'],
    ['의료급여 66세 이상', '<strong>12개 항목</strong>(기존 7개)', `${HC.xrayAdded.join('·')} 5개 추가`],
  ];
  return hcTable(['구분', '2027년 기준', '비고'], rows);
}

/** 표 2 — 출생연도 끝자리별 2027년 대상. 출생연도는 2027년 기준 20~68세가 되는 홀수연도를 5개씩 보여 준다. */
function healthCheckupBirthTable() {
  const rows = [1, 3, 5, 7, 9].map((ending) => {
    let start = 2000 + ending;
    if (start > HC.minBirth) start -= 10;
    const years = Array.from({ length: 5 }, (_, i) => start - i * 10);
    return [`출생연도 끝자리 <strong>${ending}</strong>`, years.join('·'), years.map(hcAge).join('·'), '대상'];
  });
  rows.push(['짝수(0·2·4·6·8)', '2006·1996·1986·1976·1966', '21·31·41·51·61', '2027년 대상 아님']);
  return hcTable(
    ['출생연도 끝자리', '해당 출생연도(예시)', '2027년 나이', '2027년 일반검진'],
    rows,
    '2027년 나이 = 2027 − 출생연도. 표의 출생연도보다 더 위(나이가 많은) 홀수년도 출생자도 대상입니다. 2007년생보다 어린 2009년생 이하는 대상이 아닙니다. 비사무직 직장가입자는 출생연도와 무관하게 매년 대상입니다.',
  );
}

/** 표 3 — 흉부 X선 기본 대상. */
function healthCheckupXrayTable() {
  const rows = [
    ['<strong>50세 이상(1977년생 이상)</strong>', '<strong>흉부 X선 기본 대상</strong>', '일반검진 대상자 중'],
    ['20~49세(1978~2007년생)', `고위험 직업군 ${HC.xrayRiskJobs}개 직종만 포함`, '일반인은 검진표에서 제외(누락 아님)'],
  ];
  return hcTable(['나이(2027년 기준)', '흉부 X선', '비고'], rows);
}

/** 표 4 — 의료급여 수급권자 변화. */
function healthCheckupMedicalTable() {
  const rows = [
    ['검진 구분', '20~64세 일반검진 + 66세 이상 생애전환기검진', '<strong>20세 이상 일반검진으로 통합</strong>(65세 포함)'],
    ['66세 이상 항목 수', '7개', '<strong>12개</strong>'],
    ['추가된 항목', '—', `${HC.xrayAdded.join('·')} (5개)`],
  ];
  return hcTable(['구분', '기존', '2027년'], rows);
}

/** 표 5 — 일반검진의 나이·성별 추가 항목. */
function healthCheckupExtraTable() {
  return hcTable(['대상(2027년 나이)', '추가 항목', '주기'], HC.extra);
}

/** 표 6 — 질환의심 확진검사 무료 범위. */
function healthCheckupConfirmTable() {
  const rows = [
    ['고혈압·당뇨병·이상지질혈증·폐결핵·우울증·조기정신증·C형간염 <strong>확진검사</strong>', '없음 — <strong>검진 다음 해 3월 31일까지</strong>', 'C형간염 확진검사는 정산 신청 필요'],
    ['CT·초음파·약값', '본인 부담', '—'],
  ];
  return hcTable(['구분', '본인부담', '비고'], rows);
}

/** 표 7 — 6대 암검진. */
function healthCheckupCancerTable() {
  return hcTable(['암종', '대상·주기', '본인부담', '주의 사항'], HC.cancers);
}

/** 표 8 — 암검진 전액 무료 대상. */
function healthCheckupFreeTable() {
  const rows = [
    ['건강보험 가입자', '전년도(2026년) 11월 건강보험료 기준 하위 50%', '2027년 무료 기준 보험료 금액은 <strong>2027년 1월 확정</strong>(확인 필요)'],
    ['의료급여 수급권자', '의료급여 수급권자', '6대 암검진 모두 무료'],
  ];
  return hcTable(['대상', '기준', '확인'], rows);
}

/** 표 9 — 조회와 준비. */
function healthCheckupPrepTable() {
  const rows = [
    ['검진 전', '대상 조회', "국민건강보험공단 홈페이지·앱 '건강보험25시' → 건강모아 → 나의 건강 → 검진대상 조회 (재발급·문의 1577-1000)"],
    ['전날', '금식', '<strong>저녁 9시 이후 금식</strong>(최소 8시간 공복)'],
    ['당일', '금식 유지·준비물', '물·커피·우유·주스·담배·껌 금지, 신분증 지참'],
    ['검진 후', '결과', '결과통보서는 15일 이내 발송'],
  ];
  return hcTable(['시점', '할 일', '내용'], rows);
}

const healthCheckupGuide = {
  slug: 'health-checkup-2027',
  category: '생활·건강',
  h1: '2027년 국가건강검진 — 대상·흉부 X선 50세 이상',
  title: '2027년 국가건강검진 달라지는 것 — 대상자·흉부 X선 50세·의료급여 12개 항목·무료 조건 정리',
  description:
    '2027년 국가건강검진은 홀수년도 출생자(2007년생 이상)가 2년에 1회 대상입니다. 흉부 X선(방사선) 기본 대상은 20세 이상에서 50세 이상(1977년생 이상)으로 조정되고 20~49세는 고위험 직업군 70개 직종만 포함됩니다. 의료급여 수급권자는 20세 이상 일반검진으로 통합되고 66세 이상 항목은 7개에서 12개로 늘어납니다. 일반검진 무료 범위와 나이·성별 추가 항목, 6대 암검진 대상·본인부담(대장암은 분변잠혈검사 먼저), 전액 무료 대상, 질환의심 확진검사, 대상 조회와 금식 준비까지 정리했습니다.',
  summary: '2027년 일반검진은 홀수년생. 흉부 X선은 50세 이상만, 의료급여 66세 이상은 12개 항목.',
  disclaimer:
    '이 글은 2027년 1월 2일 확인 기준이며, 보건복지부의 2025년 12월 31일·2026년 12월 30일 발표, 국민건강보험공단 공지(2026년 12월 10일)와 공단 공식블로그(2026년 6월 15일), 고시 제2026-214호를 바탕으로 정리했습니다. 2027년 시행분 건강검진 실시기준 개정 고시와 2027년 암검진 무료 보험료 기준액은 2027년 1월 최종 확정 예정이어서 확인이 필요합니다. 검진 대상·항목은 개인의 성별·나이·직종·보험료에 따라 달라지므로 국민건강보험공단 \'건강보험25시\'(1577-1000) 조회 결과를 우선하세요. 이 글은 의학적 진단이나 치료 권고가 아닙니다. 잘못된 부분을 발견하면 <a href="https://github.com/k01800797-droid/kcalc-kr/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.',
  keywords: [
    '2027 건강검진 대상',
    '2027년 국가건강검진',
    '건강검진 대상자 조회',
    '흉부 X선 50세',
    '의료급여 건강검진',
    '대장암 검진 무료',
    '암검진 무료 기준',
    '건강검진 금식',
  ],
  relatedGuides: ['four-insurance-rates-2026-2027', 'salary-take-home-pay-2026', 'year-end-tax-refund-checklist-2026'],
  related: ['four-insurance', 'salary', 'year-end'],
  faq: [
    {
      q: '2027년 건강검진 대상자는 누구인가요?',
      a: `일반검진은 <strong>홀수년도 출생자(끝자리 1·3·5·7·9)</strong> 가운데 2007년생 이상이 대상입니다. 2년에 1회 받고, 2027년 검진 기간은 1월 1일부터 12월 31일까지이며 기간 연장은 없습니다. 비사무직 직장가입자는 출생연도와 무관하게 매년 대상입니다.`,
    },
    {
      q: '흉부 X선 검사가 검진표에서 빠졌는데 누락인가요?',
      a: `아닙니다. 2027년부터 흉부 X선(방사선) 검사의 기본 대상이 20세 이상에서 <strong>50세 이상(1977년생 이상)</strong>으로 조정됐습니다. 20~49세는 고위험 직업군 ${HC.xrayRiskJobs}개 직종만 포함되므로 일반인은 검진표에 없어도 누락이 아닙니다. 원하면 본인 부담으로 별도 검사할 수 있고, 증상이 있으면 나이와 무관하게 검사합니다.`,
    },
    {
      q: '의료급여 수급권자는 무엇이 달라졌나요?',
      a: `20~64세 일반검진과 66세 이상 생애전환기검진으로 나뉘어 있던 틀이 <strong>20세 이상 일반검진</strong>으로 통합됐습니다(65세 포함). 66세 이상 항목이 7개에서 <strong>12개</strong>로 늘어 ${HC.xrayAdded.join('·')} 5개가 추가됐습니다.`,
    },
    {
      q: '일반검진은 돈을 내나요?',
      a: '일반검진은 공단이 전액 부담합니다(본인부담 0원). 다만 희망해서 하는 별도 검사는 본인 부담이고, 질환의심 판정 뒤 확진검사에서 CT·초음파·약값은 본인 부담입니다. 전년도 미수검자는 공단에 신청하면 당해 대상자로 추가 등록할 수 있으며, 이때는 비용 부담이 다를 수 있습니다.',
    },
    {
      q: '대장암 검진은 무료라는데 대장내시경은 왜 비용을 내나요?',
      a: '대장암 검진(50세 이상·1년)은 본인부담 무료이지만 <strong>분변잠혈검사를 먼저</strong> 해야 합니다. 분변잠혈검사를 건너뛰고 대장내시경부터 받으면 전액 본인 부담입니다. 순서를 지켜야 무료입니다.',
    },
    {
      q: '암검진이 전액 무료인 사람은 누구인가요?',
      a: '전년도 11월 건강보험료 기준 하위 50%와 의료급여 수급권자는 6대 암검진이 모두 무료입니다. 일반검진은 대상이면 누구나 공단 전액 부담(본인부담 0원)이고, 이 기준은 암검진의 10% 본인부담을 면제하는 기준입니다. 2027년 무료 기준 보험료 금액은 2027년 1월에 확정되어 확인이 필요합니다.',
    },
    {
      q: '질환의심 판정을 받으면 확진검사는 얼마인가요?',
      a: '고혈압·당뇨병·이상지질혈증·폐결핵·우울증·조기정신증·C형간염 확진검사는 <strong>검진 다음 해 3월 31일까지</strong> 본인부담 없습니다. 2027년에 검진했다면 2028년 3월 31일까지입니다. C형간염 확진검사는 정산 신청이 필요하고, CT·초음파·약값은 본인 부담입니다.',
    },
    {
      q: '검진 전날 금식은 언제부터인가요?',
      a: '전날 <strong>저녁 9시 이후</strong> 금식합니다(최소 8시간 공복). 당일에는 물·커피·우유·주스는 물론 담배와 껌도 안 됩니다. 신분증을 챙기고, 결과통보서는 15일 이내에 발송됩니다.',
    },
    {
      q: '검진 대상은 어디서 조회하고, 아직 확정되지 않은 것은 무엇인가요?',
      a: `국민건강보험공단 홈페이지·앱 <strong>'건강보험25시' → 건강모아 → 나의 건강 → 검진대상 조회</strong>에서 확인합니다(재발급·문의 1577-1000). 2027년 시행분 건강검진 실시기준 개정 고시와 2027년 암검진 무료 보험료 기준액은 2027년 1월에 최종 확정되므로, 확정 내용은 조회 화면에서 다시 확인하세요.`,
    },
  ],
  body: () => `
<p class="lead">2027년 국가건강검진은 1월 1일부터 12월 31일까지 받습니다. 일반검진 대상은 <strong>홀수년도 출생자(끝자리 1·3·5·7·9, 2007년생 이상)</strong>이고, 올해 가장 큰 변화는 두 가지입니다. <strong>흉부 X선(방사선) 검사의 기본 대상이 20세 이상에서 50세 이상(1977년생 이상)</strong>으로 조정되고, <strong>의료급여 수급권자는 20세 이상 일반검진으로 통합</strong>되면서 66세 이상 항목이 7개에서 12개로 늘어납니다. 이 글은 보건복지부·국민건강보험공단 발표와 고시 제2026-214호를 기준으로 대상·항목·무료 조건·준비물까지 정리했고, 1월에 확정되는 항목은 '확인 필요'로 표시했습니다.</p>

<nav class="toc" aria-label="목차">
  <strong>이 글에서 다루는 것</strong>
  <ol>
    <li><a href="#summary">한눈에 — 2027년 달라지는 것</a></li>
    <li><a href="#who">일반검진 대상 — 홀수년도 출생자</a></li>
    <li><a href="#xray">흉부 X선 — 50세 이상(1977년생 이상)</a></li>
    <li><a href="#medical">의료급여 — 20세 이상 통합, 66세 이상 12개 항목</a></li>
    <li><a href="#free">일반검진 무료 범위와 나이별 추가 항목</a></li>
    <li><a href="#confirm">질환의심 확진검사 — 다음 해 3월 31일까지</a></li>
    <li><a href="#cancer">6대 암검진 대상·본인부담</a></li>
    <li><a href="#cancer-free">암검진 전액 무료 대상</a></li>
    <li><a href="#check">대상 조회와 전날 준비</a></li>
    <li><a href="#checklist">2027년 건강검진 체크리스트</a></li>
  </ol>
</nav>

<h2 id="summary">1. 한눈에 — 2027년 달라지는 것</h2>
<p>2027년 일반검진 대상은 홀수년도 출생자(1·3·5·7·9)이고 2년에 1회입니다. 비사무직 직장가입자는 출생연도와 무관하게 매년 대상입니다. 검진 기간은 2027년 1월 1일부터 12월 31일까지이고 기간 연장은 없습니다.</p>
${healthCheckupSummaryTable()}
<p>전년도 미수검자는 공단에 신청하면 당해 대상자로 추가 등록할 수 있습니다. 이때는 비용 부담이 다를 수 있습니다.</p>
<div class="callout">
  <strong>확인 필요 — 2027년 1월 확정</strong>
  <p>2027년 시행분 건강검진 실시기준 개정 고시와 2027년 암검진 무료 보험료 기준액은 2027년 1월에 최종 확정됩니다. 이 글은 2027년 1월 2일까지 나온 보건복지부·국민건강보험공단 발표 기준이므로, 확정 내용은 공단 '건강보험25시' 조회 화면에서 확인하세요.</p>
</div>

<h2 id="who">2. 일반검진 대상 — 홀수년도 출생자</h2>
<p>일반검진은 2년에 1회이고, 2027년에는 <strong>홀수년도 출생자</strong>, 그중에서도 <strong>2007년생 이상</strong>이 대상입니다. 출생연도 끝자리가 1·3·5·7·9이면 올해 대상입니다. 표의 나이는 2027년 기준(2027 − 출생연도)입니다.</p>
${healthCheckupBirthTable()}
<p>정리하면 <strong>1987년생(40세)은 2027년 대상</strong>이고, <strong>1986년생(41세)은 올해 대상이 아닙니다</strong>. 1977년생(50세)은 올해 대상이면서 흉부 X선 기본 대상에 처음 들어갑니다. 짝수년도 출생자는 2년 주기이므로 2027년에는 대상이 아니고, 다음 대상 연도는 2028년입니다. <strong>비사무직 직장가입자</strong>는 출생연도와 상관없이 매년 검진 대상입니다.</p>
<p>경계에 있는 해를 하나 더 보면 <strong>2007년생(20세)은 대상</strong>이고 2006년생(21세)은 대상이 아닙니다. 2009년생 이하는 2027년 기준 20세가 되지 않아 대상이 아닙니다. 나이가 많은 쪽은 끝자리만 홀수이면 계속 대상이어서 1961년생(66세)은 올해 대상이고, 1960년생(67세)은 짝수년도라 올해 대상이 아닙니다. 1959년생(68세)처럼 끝자리가 9인 해는 다시 대상이 됩니다.</p>

<h2 id="xray">3. 흉부 X선 — 20세 이상에서 50세 이상으로</h2>
<p>2027년 가장 눈에 띄는 변화는 <strong>흉부 X선(방사선) 검사의 기본 대상</strong>입니다. 20세 이상이면 받던 검사가 <strong>50세 이상(1977년생 이상)</strong>으로 조정됐습니다. 20~49세는 고위험 직업군 ${HC.xrayRiskJobs}개 직종에 해당할 때만 포함됩니다.</p>
${healthCheckupXrayTable()}
<p>그래서 20~49세 일반인이 검진표에서 흉부 X선을 찾지 못해도 <strong>누락이 아닙니다</strong>. 검사를 원하면 본인 부담으로 별도 검사할 수 있고, 증상이 있으면 나이와 무관하게 검사합니다.</p>
<p>50세 이상 쪽을 보면 <strong>1977년생(50세)</strong>을 시작으로 1975년생(52세), 1973년생(54세)처럼 홀수년도 출생자이면서 50세 이상이면 일반검진표에 흉부 X선이 기본으로 들어갑니다. 반대로 <strong>1978년생(49세)</strong>이나 1980년생(47세)은 고위험 직업군 ${HC.xrayRiskJobs}개 직종에 해당하지 않으면 올해 검진표에 흉부 X선이 없습니다. 흉부 X선은 일반검진 항목이므로, 짝수년도 출생자(예: 1976년생, 51세)는 2027년 일반검진 대상이 아니어서 올해 검진표에는 들어가지 않습니다.</p>

<h2 id="medical">4. 의료급여 수급권자 — 20세 이상 통합, 66세 이상 12개 항목</h2>
<p>의료급여 수급권자는 검진 틀이 바뀝니다. 기존에는 20~64세 일반검진과 66세 이상 생애전환기검진으로 나뉘었는데, 2027년부터 <strong>20세 이상 일반검진으로 통합</strong>됩니다. 65세도 이 통합 대상에 들어갑니다.</p>
${healthCheckupMedicalTable()}
<p>66세 이상 항목은 7개에서 <strong>12개</strong>로 늘어납니다. 추가되는 5개는 ${HC.xrayAdded.join('·')}입니다. 항목이 늘어난 만큼 66세 이상 의료급여 수급권자는 검진표에서 받을 검사가 많아졌으니 방문 전에 항목을 확인하세요.</p>
<p>기존 구분은 20~64세 일반검진과 66세 이상 생애전환기검진이라 65세는 그 사이에 있었는데, 2027년부터는 <strong>65세도 20세 이상 통합 일반검진에 포함</strong>됩니다. 66세가 되면 항목이 12개로 늘어나므로, 65세에는 통합 일반검진을, 66세에는 늘어난 12개 항목을 챙기게 됩니다.</p>

<h2 id="free">5. 일반검진 무료 범위와 나이별 추가 항목</h2>
<p>일반검진은 공단이 전액 부담합니다(본인부담 0원). 공통 항목은 ${HC.common.join('·')}입니다. 여기에 나이와 성별에 따라 추가 항목이 붙습니다.</p>
${healthCheckupExtraTable()}
<p>표의 나이는 모두 2027년 기준입니다. 예를 들어 2027년 40세(1987년생)는 우울증 검사(20·30·40·50·60·70세 각 1회), 이상지질혈증(남 24세·여 40세 이상, 4년 주기), B형간염·치면세균막·생활습관평가(40세)가 일반검진에 더해집니다. 54·60·66세 여성은 골밀도 검사, 56세(1971년생)는 C형간염·폐기능 검사가 추가됩니다. 66세 이상은 인지기능(2년 주기)과 노인신체기능(66·70·80세) 검사가 더해집니다.</p>
<p>추가 항목을 나이로 풀어 보면 이렇습니다. <strong>조기정신증</strong>은 20~34세가 대상이고 2년 주기로 받습니다. <strong>우울증 검사</strong>는 20·30·40·50·60·70세가 되는 해에 각 1회 들어갑니다. <strong>이상지질혈증</strong>은 남성은 24세부터, 여성은 40세부터 4년 주기입니다. <strong>골밀도 검사</strong>는 54·60·66세 여성, <strong>C형간염·폐기능 검사</strong>는 56세(폐기능은 66세에도), <strong>노인신체기능</strong>은 66·70·80세가 대상입니다.</p>
<p>추가 항목은 공통 항목과 함께 일반검진으로 받습니다. 다만 2년·4년 주기 항목은 해마다 받는 것이 아니라 정해진 주기마다 한 번씩 받습니다. 어떤 항목이 검진표에 들어갔는지는 검진대상 조회 화면에서 확인하세요.</p>

<h2 id="confirm">6. 질환의심 확진검사 — 다음 해 3월 31일까지 무료</h2>
<p>검진에서 질환의심 판정을 받으면 확진검사를 받게 됩니다. 다음 질환의 확진검사는 <strong>검진 다음 해 3월 31일까지</strong> 본인부담 없이 받을 수 있습니다. 2027년에 검진했다면 2028년 3월 31일까지입니다.</p>
${healthCheckupConfirmTable()}
<p>확진검사 무료 대상은 고혈압·당뇨병·이상지질혈증·폐결핵·우울증·조기정신증·C형간염 7개 질환입니다. 이 중 C형간염 확진검사는 정산 신청이 필요하고, CT·초음파·약값은 본인 부담입니다. 질환의심 통보를 받으면 무료 기한을 먼저 확인하세요.</p>

<h2 id="cancer">7. 6대 암검진 — 대상·주기·본인부담</h2>
<p>6대 암검진은 암종마다 대상 나이와 주기, 본인부담이 다릅니다. 위암·간암·유방암·폐암은 본인부담 10%, 대장암·자궁경부암은 무료입니다.</p>
${healthCheckupCancerTable()}
<p><strong>대장암 검진</strong>은 50세 이상이면 매년 무료이지만 <strong>분변잠혈검사를 먼저</strong> 해야 합니다. 분변잠혈검사를 건너뛰고 대장내시경부터 받으면 전액 본인 부담입니다. <strong>자궁경부암</strong>은 판정이 5단계로 개편됐습니다(고시 제2026-214호). 폐암은 54~74세 고위험군이 2년마다 대상입니다.</p>
<p>2027년 출생연도로 바꿔 보면 <strong>위암·간암(40세 이상)</strong>은 1987년생 이상, <strong>대장암(50세 이상)</strong>은 1977년생 이상, <strong>유방암(40세 이상 여성)</strong>은 1987년생 이상 여성, <strong>자궁경부암(20세 이상 여성)</strong>은 2007년생 이상 여성이 대상입니다. <strong>폐암(54~74세 고위험군)</strong>은 1953~1973년생 고위험군이 2년마다 대상입니다. 여기서 '이상'은 2027년 나이로 그 나이 이상, 즉 출생연도가 그 해 이상(나이가 많은 쪽)이라는 뜻입니다.</p>
<p>본인부담 10%는 검진 비용의 10%입니다. 위암·간암·유방암·폐암은 10%를 내고, 대장암·자궁경부암은 0원입니다. 다만 다음 절의 전액 무료 대상에 들면 10% 부담도 없어집니다.</p>

<h2 id="cancer-free">8. 암검진 전액 무료 대상 — 보험료 하위 50%·의료급여</h2>
<p>6대 암검진은 <strong>전년도 11월 건강보험료 기준 하위 50%</strong>와 <strong>의료급여 수급권자</strong>가 모두 무료입니다. 위 표에서 본인부담 10%인 위암·간암·유방암·폐암도 이 대상에 들면 0원이 됩니다.</p>
${healthCheckupFreeTable()}
<p>일반검진은 대상이면 누구나 공단 전액 부담(본인부담 0원)이라 이 기준과 상관없이 무료입니다. 이 기준은 암검진의 10% 본인부담을 면제하는 기준입니다. 2027년 검진의 기준이 되는 보험료는 전년도, 즉 <strong>2026년 11월 건강보험료</strong>입니다.</p>
<p>2027년 무료 기준이 되는 보험료 금액은 <strong>2027년 1월 확정</strong>이므로, 내 보험료가 기준 이하인지는 확정 뒤 공단 <strong>'건강보험25시' → 건강모아 → 나의 건강 → 검진대상 조회</strong> 화면에서 확인하세요. 기준액이 나오기 전에는 단정하지 말고, 확정된 공단 안내를 보는 것이 정확합니다.</p>

<h2 id="check">9. 대상 조회와 전날 준비</h2>
<p>내가 2027년 대상자인지와 어떤 항목을 받는지는 공단에서 바로 조회할 수 있습니다. 국민건강보험공단 홈페이지·앱 <strong>'건강보험25시' → 건강모아 → 나의 건강 → 검진대상 조회</strong>이고, 재발급·문의는 <strong>1577-1000</strong>입니다.</p>
<p>2027년 일정을 한 줄로 묶으면 이렇습니다. 1월에 '건강보험25시'에서 대상과 항목을 조회하고 2027년 무료 기준 보험료 금액이 확정됐는지 확인합니다. 2027년 1~12월 사이에 검진기관을 방문하고, 결과통보서는 검진 후 15일 이내에 받습니다. 질환의심 판정이 나오면 2028년 3월 31일까지 확진검사를 받습니다.</p>
${healthCheckupPrepTable()}
<p>금식은 전날 <strong>저녁 9시 이후</strong>부터입니다(최소 8시간 공복). 당일에는 물·커피·우유·주스는 마시지 말고 담배와 껌도 삼가야 합니다. 검진기관에서 더 긴 금식이나 다른 준비를 안내하면 그 안내를 따르세요. 신분증을 챙겨 방문하면 되고, 결과통보서는 15일 이내에 발송됩니다.</p>
<p>2027년 4대보험료는 <a href="${UP}four-insurance/">4대보험 계산기</a>, 실수령액은 <a href="${UP}salary/">연봉 실수령액 계산기</a>, 연말정산은 <a href="${UP}year-end/">연말정산 환급금 계산기</a>에서 함께 확인할 수 있습니다.</p>

<h2 id="checklist">10. 2027년 건강검진 체크리스트</h2>
<ol class="checklist">
  <li>
    <strong>일반검진 대상 — 홀수년도 출생자</strong>
    <p>끝자리 1·3·5·7·9, 2007년생 이상이 2년에 1회. 비사무직 직장가입자는 매년 대상입니다. 검진 기간은 2027.1.1~12.31, 기간 연장은 없습니다.</p>
  </li>
  <li>
    <strong>흉부 X선은 50세 이상(1977년생 이상)</strong>
    <p>20~49세는 고위험 직업군 ${HC.xrayRiskJobs}개 직종만 포함됩니다. 검진표에 없어도 누락이 아니며, 원하면 본인 부담으로 별도 검사합니다.</p>
  </li>
  <li>
    <strong>의료급여는 20세 이상 통합</strong>
    <p>65세도 포함됩니다. 66세 이상 항목은 7개에서 12개로 늘고 ${HC.xrayAdded.join('·')} 5개가 추가됩니다.</p>
  </li>
  <li>
    <strong>일반검진은 본인부담 0원</strong>
    <p>공단이 전액 부담합니다. 나이·성별 추가 항목(40세 B형간염, 56세 C형간염·폐기능, 66세 이상 인지기능 등)을 표에서 확인하세요.</p>
  </li>
  <li>
    <strong>대장암은 분변잠혈검사 먼저</strong>
    <p>50세 이상·1년·무료. 대장내시경부터 받으면 전액 본인 부담입니다. 자궁경부암은 판정이 5단계로 개편됐습니다(고시 제2026-214호).</p>
  </li>
  <li>
    <strong>암검진 전액 무료 대상 확인</strong>
    <p>전년도 11월 건강보험료 기준 하위 50%와 의료급여 수급권자는 6대 암검진 모두 무료. 2027년 기준 보험료 금액은 1월 확정입니다.</p>
  </li>
  <li>
    <strong>확진검사는 다음 해 3월 31일까지</strong>
    <p>고혈압·당뇨병·이상지질혈증·폐결핵·우울증·조기정신증·C형간염 확진검사가 본인부담 없습니다. C형간염은 정산 신청 필요, CT·초음파·약값은 본인 부담입니다.</p>
  </li>
  <li>
    <strong>조회·준비</strong>
    <p>건강보험25시 → 건강모아 → 나의 건강 → 검진대상 조회(1577-1000). 전날 저녁 9시 이후 금식(최소 8시간), 당일 물·커피·우유·주스·담배·껌 금지, 신분증 지참, 결과통보서 15일 이내.</p>
  </li>
</ol>

<div class="guide-cta">
  <div>
    <strong>암검진 무료 기준이 되는 건강보험료 확인하기</strong>
    <p>연봉과 비과세액을 넣으면 직장가입자 건강보험료·장기요양보험료를 포함한 4대보험료를 한 줄씩 보여 줍니다.</p>
  </div>
  <a class="btn" href="${UP}four-insurance/">4대보험 계산기 →</a>
</div>

<h2>함께 보면 좋은 것</h2>
<div class="related">
  <a href="${UP}four-insurance/">4대보험 계산기</a>
  <a href="${UP}salary/">연봉 실수령액 계산기</a>
  <a href="${UP}salary-table/">연봉별 실수령액표</a>
  <a href="${UP}year-end/">연말정산 환급금 계산기</a>
  <a href="${UP}guides/four-insurance-rates-2026-2027/">4대보험료 월 63만, 2027년 인상률</a>
  <a href="${UP}guides/salary-take-home-pay-2026/">연봉 5,000만 실수령액 357만 원?</a>
  <a href="${UP}guides/year-end-tax-refund-checklist-2026/">12월 31일 전 연말정산 환급금 늘리는 5가지</a>
</div>
`,
};

/** @typedef {{slug:string,category:string,h1:string,title:string,description:string,summary:string,keywords:string[],related:string[],faq:{q:string,a:string}[],body:()=>string}} Guide */

/** @type {Guide[]} */
export const GUIDES = [
  salaryGuide,
  yearEndGuide,
  dividendGuide,
  overseasTaxGuide,
  dsrGuide,
  freelanceGuide,
  retirementGuide,
  transferGuide,
  acquisitionGuide,
  unemploymentGuide,
  fourInsuranceGuide,
  leaveAllowanceGuide,
  deductionVsCreditGuide,
  giftGuide,
  inheritanceGuide,
  carTaxGuide,
  bonusGuide,
  overtimeGuide,
  vatGuide,
  depositGuide,
  jeonseGuide,
  pensionGuide,
  brokerageGuide,
  minimumWageGuide,
  loanInterestGuide,
  stockAverageGuide,
  pyeongGuide,
  propertyTaxGuide,
  discountGuide,
  healthCheckupGuide,
].map((g) => ({
  ...g,
  // 발행·수정일은 글마다 따로 적지 않는다. 요율을 확인한 날(SITE.updated)과 글이
  // 어긋나면 "최종 확인" 표시가 거짓이 된다.
  published: SITE.updated,
  updated: SITE.updated,
}));

export const byGuideSlug = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));

/** 읽는 시간 — 본문 글자 수 기준(분당 500자). 표 숫자까지 세지 않도록 태그를 뗀다. */
export function readingMinutes(guide) {
  const chars = plain(guide.body()).replace(/\s+/g, '').length;
  return Math.max(1, Math.round(chars / 500));
}

/** 테스트에서 본문 길이를 확인할 때 쓴다. */
export { plain };
