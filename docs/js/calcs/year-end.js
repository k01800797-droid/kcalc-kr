import {
  INCOME_TAX_BRACKETS,
  INCOME_TAX_META,
  PERSONAL_DEDUCTION_PER_PERSON,
  STANDARD_TAX_CREDIT,
  LOCAL_INCOME_TAX_RATE,
  CARD_DEDUCTION,
  MEDICAL_CREDIT,
  EDUCATION_CREDIT,
  INSURANCE_CREDIT,
  DONATION_CREDIT,
  MONTHLY_RENT_CREDIT,
  PENSION_ACCOUNT_CREDIT,
  CHILD_TAX_CREDIT,
} from '../data/rates.js?v=ca9fa0d62b';
import { progressiveTax, earnedIncomeDeduction, earnedIncomeTaxCredit } from '../lib/tax.js?v=ca9fa0d62b';
import { childTaxCreditAmount } from './salary.js?v=ca9fa0d62b';
import { employeePremiums } from './four-insurance.js?v=ca9fa0d62b';
import { won, comma } from '../lib/money.js?v=ca9fa0d62b';

/**
 * 신용카드등 사용금액 소득공제 (조특법 제126조의2).
 *
 * 최저사용금액(총급여 25%)은 **공제율이 낮은 결제수단부터** 차감한다.
 * 납세자에게 유리한 순서이며, 단순히 총액에서 25%를 빼는 것과 결과가 다르다.
 *
 * @param {number} grossSalary 총급여액
 * @param {{credit:number,debit:number,culture:number,market:number,transit:number}} spend
 * @param {number} children 자녀 수 (2026년 귀속부터 기본한도가 커진다)
 */
export function cardDeduction(grossSalary, spend, children = 0) {
  const r = CARD_DEDUCTION.rates;
  const credit = Math.max(0, spend.credit || 0);
  const debit = Math.max(0, spend.debit || 0);
  // 문화체육은 총급여 7,000만원 이하만 대상
  const culture = grossSalary <= CARD_DEDUCTION.cultureLimit ? Math.max(0, spend.culture || 0) : 0;
  const market = Math.max(0, spend.market || 0);
  const transit = Math.max(0, spend.transit || 0);

  const total = credit + debit + culture + market + transit;
  const minSpend = grossSalary * CARD_DEDUCTION.minSpendRate;
  if (total <= minSpend) return 0;

  const raw =
    credit * r.credit + debit * r.debit + culture * r.culture + market * r.market + transit * r.transit;

  // 공제율이 낮은 순서(신용 15% → 직불·문화 30% → 시장·교통 40%)로 최저사용금액을 차감
  let subtract;
  if (credit >= minSpend) {
    subtract = minSpend * r.credit;
  } else if (minSpend <= credit + debit + culture) {
    subtract = credit * r.credit + (minSpend - credit) * r.debit;
  } else {
    subtract =
      credit * r.credit + (debit + culture) * r.debit + (minSpend - credit - debit - culture) * r.market;
  }

  const base = Math.max(0, raw - subtract);

  // 기본한도 — 총급여 구간 × 자녀 수
  const over = grossSalary > CARD_DEDUCTION.baseLimit.threshold;
  const tier = Math.min(2, Math.max(0, children));
  const basicLimit = over ? CARD_DEDUCTION.baseLimit.over[tier] : CARD_DEDUCTION.baseLimit.under[tier];

  let deduction = Math.min(base, basicLimit);

  // 추가한도 — 기본한도 초과분 중 전통시장·대중교통(·문화체육)분만
  if (base > basicLimit) {
    const extraEligible = market * r.market + transit * r.transit + culture * r.culture;
    const extraLimit = over ? CARD_DEDUCTION.extraLimit.over : CARD_DEDUCTION.extraLimit.under;
    deduction += Math.min(base - basicLimit, extraEligible, extraLimit);
  }

  return won(deduction);
}

export function computeYearEnd(v) {
  const grossSalary = Math.max(0, v.grossSalary || 0);
  const dependents = Math.max(1, v.dependents ?? 1);
  const children = Math.max(0, v.children ?? 0);

  // --- 소득공제 ---
  const earnedDeduction = earnedIncomeDeduction(grossSalary);
  const earnedIncomeAmount = grossSalary - earnedDeduction;
  const personalDeduction = PERSONAL_DEDUCTION_PER_PERSON * dependents;

  // 4대보험 본인부담(연액) — 연금보험료공제 + 보험료 특별소득공제
  const ins = employeePremiums(won(grossSalary / 12));
  const pensionInsurance = ins.pension * 12;
  const otherInsurance = (ins.health + ins.longTermCare + ins.employment) * 12;

  const card = cardDeduction(
    grossSalary,
    {
      credit: v.creditCard,
      debit: v.debitCard,
      culture: v.culture,
      market: v.market,
      transit: v.transit,
    },
    children,
  );

  const taxBase = Math.max(
    0,
    earnedIncomeAmount - personalDeduction - pensionInsurance - otherInsurance - card,
  );

  // --- 산출세액 ---
  const computedTax = progressiveTax(taxBase, INCOME_TAX_BRACKETS);

  // --- 세액공제 ---
  const earnedCredit = earnedIncomeTaxCredit(computedTax, grossSalary);
  const childCredit = childTaxCreditAmount(children);

  const medicalThreshold = grossSalary * MEDICAL_CREDIT.thresholdRate;
  const medicalTarget = Math.max(0, (v.medical || 0) - medicalThreshold);
  const medicalCredit = won(Math.min(medicalTarget, MEDICAL_CREDIT.generalCap) * MEDICAL_CREDIT.generalRate);

  const educationCredit = won((v.education || 0) * EDUCATION_CREDIT.rate);
  const insuranceCredit = won(Math.min(v.insurance || 0, INSURANCE_CREDIT.cap) * INSURANCE_CREDIT.rate);

  const donation = Math.max(0, v.donation || 0);
  const donationCredit = won(
    donation <= DONATION_CREDIT.threshold
      ? donation * DONATION_CREDIT.lowRate
      : DONATION_CREDIT.threshold * DONATION_CREDIT.lowRate +
          (donation - DONATION_CREDIT.threshold) * DONATION_CREDIT.highRate,
  );

  const rentEligible = grossSalary <= MONTHLY_RENT_CREDIT.incomeLimit;
  const rentCredit = rentEligible
    ? won(
        Math.min(v.monthlyRent || 0, MONTHLY_RENT_CREDIT.cap) *
          (grossSalary <= MONTHLY_RENT_CREDIT.highRateLimit
            ? MONTHLY_RENT_CREDIT.highRate
            : MONTHLY_RENT_CREDIT.lowRate),
      )
    : 0;

  // 연금계좌 세액공제 — 연금저축 600만원 한도와 IRP·퇴직연금 합산 900만원 한도를 구분한다.
  //   pensionSaving / irp 로 나눠 받으면 연금저축 납입액은 600만원에서 먼저 자르고,
  //   그 금액과 IRP 납입액을 합쳐 900만원에서 다시 자른다.
  //   예전 입력(pensionAccount, 합산액 하나)만 들어오면 호환을 위해 900만원 한도만 적용한다.
  const hasSplit = v.pensionSaving !== undefined || v.irp !== undefined;
  const pensionSavingPaid = Math.max(0, v.pensionSaving || 0);
  const irpPaid = Math.max(0, v.irp || 0);
  const pensionPaid = hasSplit ? pensionSavingPaid + irpPaid : Math.max(0, v.pensionAccount || 0);
  const pensionEligible = hasSplit
    ? Math.min(
        Math.min(pensionSavingPaid, PENSION_ACCOUNT_CREDIT.pensionOnlyCap) + irpPaid,
        PENSION_ACCOUNT_CREDIT.totalCap,
      )
    : Math.min(pensionPaid, PENSION_ACCOUNT_CREDIT.totalCap);
  const pensionCredit = won(
    pensionEligible *
      (grossSalary <= PENSION_ACCOUNT_CREDIT.highRateLimit
        ? PENSION_ACCOUNT_CREDIT.highRate
        : PENSION_ACCOUNT_CREDIT.lowRate),
  );

  // 특별세액공제를 하나라도 쓰면 표준세액공제 13만원은 못 쓴다
  const specialCredits = medicalCredit + educationCredit + insuranceCredit + donationCredit + rentCredit;
  const standardCredit = specialCredits > 0 ? 0 : STANDARD_TAX_CREDIT;

  const totalCredits =
    earnedCredit + childCredit + specialCredits + pensionCredit + standardCredit;

  const determinedTax = Math.max(0, computedTax - totalCredits);
  const localTax = won(determinedTax * LOCAL_INCOME_TAX_RATE);
  const prepaidTax = Math.max(0, v.prepaidTax || 0);
  const refund = prepaidTax - determinedTax;

  return {
    earnedDeduction,
    earnedIncomeAmount,
    personalDeduction,
    pensionInsurance,
    otherInsurance,
    cardDeduction: card,
    taxBase,
    computedTax,
    earnedCredit,
    childCredit,
    medicalThreshold,
    medicalCredit,
    educationCredit,
    insuranceCredit,
    donationCredit,
    rentCredit,
    rentEligible,
    pensionSavingPaid,
    irpPaid,
    pensionPaid,
    pensionEligible,
    pensionSplit: hasSplit,
    pensionCredit,
    standardCredit,
    totalCredits,
    determinedTax,
    localTax,
    prepaidTax,
    refund,
    isRefund: refund >= 0,
    effectiveRate: grossSalary > 0 ? determinedTax / grossSalary : 0,
  };
}

export default {
  slug: 'year-end',
  category: '급여·노동',
  title: '연말정산 환급금 계산기 — 신용카드·의료비·월세 공제 반영 예상 환급액',
  h1: '연말정산 환급금 계산기',
  summary:
    '총급여와 각종 공제 항목을 넣으면 결정세액을 구하고, 이미 낸 세금과 비교해 환급받을지 더 낼지 계산합니다. 신용카드 공제의 최저사용금액 차감까지 정확히 반영합니다.',
  keywords: ['연말정산 계산기', '연말정산 환급금', '신용카드 소득공제', '의료비 세액공제', '월세 세액공제'],
  featured: true,

  inputs: [
    { name: 'grossSalary', label: '총급여액 (비과세 제외 연봉)', type: 'number', unit: '원', default: 50_000_000, min: 0, step: 1_000_000 },
    { name: 'prepaidTax', label: '기납부세액 (원천징수된 소득세)', type: 'number', unit: '원', default: 2_000_000, min: 0, step: 100_000, hint: '원천징수영수증의 기납부세액 소득세 금액입니다.' },
    { name: 'dependents', label: '부양가족 수 (본인 포함)', type: 'number', unit: '명', default: 1, min: 1, max: 10, step: 1 },
    { name: 'children', label: '자녀세액공제 대상 자녀 수', type: 'number', unit: '명', default: 0, min: 0, max: 8, step: 1, hint: '2026년 귀속 기준 만 9세 이상 20세 이하.' },
    { name: 'creditCard', label: '신용카드 사용액', type: 'number', unit: '원', default: 15_000_000, min: 0, step: 1_000_000, hint: '공제율 15%' },
    { name: 'debitCard', label: '체크카드·현금영수증', type: 'number', unit: '원', default: 5_000_000, min: 0, step: 1_000_000, hint: '공제율 30%' },
    { name: 'market', label: '전통시장 사용액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '공제율 40%' },
    { name: 'transit', label: '대중교통 사용액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '공제율 40%' },
    { name: 'culture', label: '도서·공연·영화·체육시설', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '공제율 30% (총급여 7,000만원 이하만)' },
    { name: 'medical', label: '의료비 지출액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '총급여의 3%를 넘는 분만 공제됩니다.' },
    { name: 'education', label: '교육비 지출액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000 },
    { name: 'insurance', label: '보장성보험료', type: 'number', unit: '원', default: 0, min: 0, step: 100_000, hint: '한도 100만원, 공제율 12%' },
    { name: 'donation', label: '기부금', type: 'number', unit: '원', default: 0, min: 0, step: 100_000 },
    { name: 'monthlyRent', label: '연간 월세 지급액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '총급여 8,000만원 이하 무주택 세대주만.' },
    { name: 'pensionSaving', label: '연금저축 납입액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '연금저축계좌에 넣은 금액. 연 600만원까지만 공제됩니다.' },
    { name: 'irp', label: 'IRP·퇴직연금 납입액', type: 'number', unit: '원', default: 0, min: 0, step: 500_000, hint: '내가 직접 넣은 IRP·퇴직연금 납입액. 연금저축과 합쳐 연 900만원까지 공제됩니다.' },
  ],

  compute(v) {
    const r = computeYearEnd(v);

    return {
      ...r,
      headline: [
        {
          label: r.isRefund ? '예상 환급액' : '추가 납부액',
          value: Math.abs(r.refund),
          unit: '원',
          primary: true,
        },
        { label: '결정세액', value: r.determinedTax, unit: '원' },
        { label: '기납부세액', value: r.prepaidTax, unit: '원' },
        { label: '실효세율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      steps: [
        { section: '① 과세표준 구하기', label: '총급여액', value: v.grossSalary },
        { section: '① 과세표준 구하기', label: '− 근로소득공제', value: -r.earnedDeduction },
        { section: '① 과세표준 구하기', label: '− 인적공제', value: -r.personalDeduction, formula: `${v.dependents}명 × 150만원` },
        { section: '① 과세표준 구하기', label: '− 연금보험료공제', value: -r.pensionInsurance, formula: '국민연금 본인부담 전액' },
        { section: '① 과세표준 구하기', label: '− 보험료 특별소득공제', value: -r.otherInsurance, formula: '건강·장기요양·고용보험 전액' },
        {
          section: '① 과세표준 구하기',
          label: '− 신용카드등 소득공제',
          value: -r.cardDeduction,
          formula: `총급여 25%(${comma(won(v.grossSalary * 0.25))}원) 초과분만`,
          note: '최저사용금액은 공제율이 낮은 결제수단부터 차감합니다. 그래서 같은 총액이라도 신용카드로 25%를 채우고 나머지를 체크카드·전통시장으로 쓰는 편이 유리합니다.',
          source: CARD_DEDUCTION,
        },
        { section: '① 과세표준 구하기', label: '= 과세표준', value: r.taxBase, highlight: true },

        { section: '② 세액 구하기', label: '산출세액', value: r.computedTax, formula: '과세표준 × 기본세율 − 누진공제', source: INCOME_TAX_META },
        { section: '② 세액 구하기', label: '− 근로소득세액공제', value: -r.earnedCredit },
        { section: '② 세액 구하기', label: '− 자녀세액공제', value: -r.childCredit, formula: r.childCredit > 0 ? `자녀 ${v.children}명` : '대상 없음', source: CHILD_TAX_CREDIT },
        {
          section: '② 세액 구하기',
          label: '− 의료비 세액공제',
          value: -r.medicalCredit,
          formula: `(지출액 − 총급여 3% = ${comma(won(r.medicalThreshold))}원) × 15%`,
          note: '총급여의 3%를 넘지 않으면 한 푼도 공제되지 않습니다.',
          source: MEDICAL_CREDIT,
        },
        { section: '② 세액 구하기', label: '− 교육비 세액공제', value: -r.educationCredit, formula: '지출액 × 15%', source: EDUCATION_CREDIT },
        { section: '② 세액 구하기', label: '− 보험료 세액공제', value: -r.insuranceCredit, formula: 'min(지출액, 100만원) × 12%' },
        { section: '② 세액 구하기', label: '− 기부금 세액공제', value: -r.donationCredit, formula: '1,000만원 이하 15% + 초과분 30%', source: DONATION_CREDIT },
        {
          section: '② 세액 구하기',
          label: '− 월세 세액공제',
          value: -r.rentCredit,
          formula: r.rentEligible
            ? `min(월세액, 1,000만원) × ${v.grossSalary <= 55_000_000 ? '17%' : '15%'}`
            : '총급여 8,000만원 초과라 대상 아님',
          source: MONTHLY_RENT_CREDIT,
        },
        {
          section: '② 세액 구하기',
          label: '− 연금계좌 세액공제',
          value: -r.pensionCredit,
          formula: r.pensionSplit
            ? `연금저축 ${comma(r.pensionSavingPaid)}원(600만원 한도) + IRP ${comma(r.irpPaid)}원 → 공제 대상 ${comma(r.pensionEligible)}원 × ${v.grossSalary <= 55_000_000 ? '15%' : '12%'}`
            : `min(납입액, 900만원) × ${v.grossSalary <= 55_000_000 ? '15%' : '12%'}`,
          note:
            r.pensionSplit && r.pensionEligible < r.pensionPaid
              ? `연금저축 단독 한도(600만원)나 합산 한도(900만원)를 넘은 ${comma(r.pensionPaid - r.pensionEligible)}원은 공제되지 않습니다. 연금저축에 600만원을 넘겨 넣은 돈은 IRP로 옮겨도 그해 공제로 되살아나지 않습니다.`
              : '흔히 보이는 16.5%·13.2%는 지방소득세까지 합친 체감치입니다. 소득세 계산에는 15%·12%를 씁니다.',
        },
        {
          section: '② 세액 구하기',
          label: '− 표준세액공제',
          value: -r.standardCredit,
          formula: r.standardCredit > 0 ? '특별세액공제를 쓰지 않아 13만원 적용' : '특별세액공제를 써서 적용 안 됨',
        },
        { section: '② 세액 구하기', label: '= 결정세액', value: r.determinedTax, highlight: true },

        { section: '③ 정산', label: '기납부세액', value: r.prepaidTax, formula: '이미 원천징수된 소득세' },
        { section: '③ 정산', label: '− 결정세액', value: -r.determinedTax },
        {
          section: '③ 정산',
          label: r.isRefund ? '= 환급액' : '= 추가 납부액',
          value: Math.abs(r.refund),
          formula: r.isRefund ? '더 낸 만큼 돌려받습니다' : '덜 냈으므로 더 내야 합니다',
          highlight: true,
          status: r.isRefund ? 'ok' : 'warn',
        },
      ],
      notes: [
        '지방소득세는 결정세액의 10%로 별도 정산됩니다. 위 환급액은 <strong>소득세 기준</strong>이며, 실제로는 지방소득세까지 합쳐 약 10% 더 움직입니다.',
        '반영하지 않은 것: 주택자금공제(주택청약·전세자금대출·장기주택저당차입금 이자), 소기업·소상공인 공제부금, 투자조합출자, 우리사주, 신용카드 소비증가분 추가공제.',
        '<strong>소득공제 종합한도 2,500만원</strong>(신용카드·주택자금·청약저축 등 합산)은 반영하지 않았습니다. 공제액이 매우 큰 경우 실제 환급은 이보다 적을 수 있습니다.',
        '특별세액공제(의료비·교육비·보험료·기부금·월세)를 하나라도 쓰면 표준세액공제 13만원은 받지 못합니다. 이 계산기는 자동으로 처리합니다.',
        '연금계좌 세액공제는 <strong>연금저축 600만원</strong>과 <strong>IRP·퇴직연금을 합한 900만원</strong> 두 한도를 따로 적용합니다. 연금저축에만 900만원을 넣었다면 600만원까지만 공제됩니다. ISA 만기 자금을 연금계좌로 옮긴 추가 한도(전환금액의 10%·최대 300만원)는 <a href="../pension-tax/">연금저축·IRP 세액공제 계산기</a>에서 확인하세요.',
      ],
    };
  },

  faq: [
    {
      q: '신용카드를 많이 쓰면 무조건 환급이 늘어나나요?',
      a: '아닙니다. <b>총급여의 25%를 넘는 분</b>만 공제 대상이고, 공제율도 신용카드는 15%로 가장 낮습니다. 게다가 최저사용금액(25%)은 공제율이 낮은 것부터 차감하므로, 전략은 <b>25%까지는 혜택 좋은 신용카드로 채우고 그 이상은 체크카드·현금영수증(30%)이나 전통시장·대중교통(40%)으로 쓰는 것</b>입니다.',
    },
    {
      q: '의료비를 썼는데 왜 공제가 0원인가요?',
      a: '의료비는 <b>총급여의 3%를 넘는 금액</b>만 공제됩니다. 총급여 5,000만원이면 150만원을 넘겨야 하고, 딱 150만원을 썼다면 공제액은 0원입니다. 부양가족 의료비를 한 사람에게 몰아서 신고하면 문턱을 넘기기 쉬워집니다.',
    },
    {
      q: '연말정산에서 가장 효과가 큰 항목은 뭔가요?',
      a: '연금저축·IRP입니다. 900만원까지 납입액의 15%(총급여 5,500만원 초과는 12%)를 <b>세액에서 직접</b> 빼주므로 최대 135만원입니다. 소득공제와 달리 세율과 무관하게 정액으로 돌아옵니다. 월세 세액공제도 조건만 맞으면 최대 170만원으로 큽니다.',
    },
    {
      q: '왜 다른 계산기보다 환급액이 적게 나오나요?',
      a: '주택자금공제, 소기업·소상공인 공제부금, 신용카드 소비증가분 추가공제 등 일부 항목을 반영하지 않았기 때문입니다. 근거를 확실히 확인한 항목만 넣는다는 원칙 때문이며, 미반영 항목은 위 안내에 모두 적어뒀습니다.',
    },
  ],

  related: ['salary', 'four-insurance', 'reverse-salary'],
};
