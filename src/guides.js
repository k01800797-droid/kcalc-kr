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
import { comma } from './lib/money.js';
import { SITE } from './site.js';
import { computeSalary } from './calcs/salary.js';
import { computePensionTax } from './calcs/pension-tax.js';
import { cardDeduction } from './calcs/year-end.js';
import { evaluateDividend } from './calcs/dividend.js';
import { computeOverseasStockTax } from './calcs/overseas-stock-tax.js';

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
  h1: '2026~2027 연봉 실수령액 총정리',
  title: '2026~2027 연봉 실수령액 표 총정리 — 3,000만·5,000만·1억, 세금은 어떻게 빠질까',
  description:
    '2026년 요율(국민연금 9.5%, 건강보험 7.19%)로 계산한 연봉 3,000만~1억원 실수령액 표와 4대보험·소득세 공제 구조를 연봉 5,000만원 사례로 끝까지 풀었습니다.',
  summary:
    '연봉 3,000만~1억원의 월 실수령액 표와, 5,000만원 한 건이 4대보험·소득세로 빠지는 순서를 계산 과정까지 풀어 정리했습니다.',
  keywords: ['연봉 실수령액', '2026 실수령액 표', '월급 실수령액', '4대보험 공제', '연봉 5000 실수령액'],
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
    <tr><td>건강보험</td><td class="val">3.595%</td><td class="note">총 7.19%. 상한 없음</td></tr>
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
<p>이 상한은 <strong>매년 7월 1일</strong>에 바뀝니다. 2026년 6월 30일까지는 637만원이었고, 2026년 7월 1일부터 659만원이 적용됐습니다. 검색으로 만나는 자료 중 637만원으로 계산하는 곳은 상반기 기준입니다. 상한이 없는 건강보험은 소득에 그대로 비례하므로, 연봉이 높을수록 4대보험에서 국민연금이 차지하는 몫은 작아집니다.</p>
<p>4대보험을 항목별로 직접 확인하려면 <a href="${UP}four-insurance/">4대보험 계산기</a>를 쓰세요. 보수월액을 넣으면 국민연금·건강보험·장기요양·고용보험이 각각 얼마인지 나옵니다.</p>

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
<p>그래서 &ldquo;내 통장에 찍히는 금액&rdquo;을 알고 싶으면 급여명세서를, &ldquo;1년 동안 실제로 손에 쥐는 금액&rdquo;을 알고 싶으면 이 표를 보면 됩니다. 반대로 실수령액에서 연봉을 역산하려면 <a href="${UP}reverse-salary/">실수령액 역산 계산기</a>를 쓰세요.</p>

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
      a: '성과급이 많았거나, 이직·퇴사로 소득이 두 곳에서 발생했거나, 부업 소득(3.3% 원천징수)이 있었던 경우입니다. 회사는 급여별로 간이세액표를 적용하므로 소득이 합산되면 실제 세율이 높아집니다. 부업 소득은 5월 종합소득세에서 따로 정산되니 <a href="../../freelancer-tax/">프리랜서 3.3% 계산기</a>로 미리 확인해 보세요.',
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
  <li><strong>부업 소득(3.3%)</strong> — 원천징수된 3.3%는 최종 세금이 아닙니다. 본업 소득과 합산되면 더 높은 세율이 적용됩니다. <a href="${UP}freelancer-tax/">프리랜서 3.3% 계산기</a>로 예상 세금을 확인하세요.</li>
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
  <a href="${UP}freelancer-tax/">프리랜서 3.3% 계산기</a>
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

/** @typedef {{slug:string,category:string,h1:string,title:string,description:string,summary:string,keywords:string[],related:string[],faq:{q:string,a:string}[],body:()=>string}} Guide */

/** @type {Guide[]} */
export const GUIDES = [salaryGuide, yearEndGuide, dividendGuide, overseasTaxGuide].map((g) => ({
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
