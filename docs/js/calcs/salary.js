import {
  INCOME_TAX_BRACKETS,
  INCOME_TAX_META,
  EARNED_INCOME_DEDUCTION,
  EARNED_INCOME_TAX_CREDIT,
  PERSONAL_DEDUCTION_PER_PERSON,
  STANDARD_TAX_CREDIT,
  LOCAL_INCOME_TAX_RATE,
  CHILD_TAX_CREDIT,
} from '../data/rates.js?v=ca9fa0d62b';
import { progressiveTax, earnedIncomeDeduction, earnedIncomeTaxCredit } from '../lib/tax.js?v=ca9fa0d62b';
import { employeePremiums, insuranceRates } from './four-insurance.js?v=ca9fa0d62b';
import { won, comma, percent } from '../lib/money.js?v=ca9fa0d62b';

/**
 * 연봉에서 실수령액을 계산한다.
 *
 * 이 계산기의 입장:
 *   대부분의 실수령액 계산기는 "근로소득 간이세액표"를 쓴다. 간이세액표는 회사가
 *   매달 **임시로** 떼는 금액이고, 실제 세금은 연말정산으로 다시 정해진다.
 *   여기서는 연말정산과 같은 순서(근로소득공제 → 인적공제 → 보험료공제 →
 *   과세표준 → 산출세액 → 세액공제)로 **1년 치 실제 세부담**을 구한 뒤 12로 나눈다.
 *   그래서 간이세액표 기반 계산기와 숫자가 다를 수 있고, 그 차이가 곧 연말정산
 *   환급액/추가납부액이다.
 *
 * 반영하지 않은 것 (사람마다 달라 일반화할 수 없는 항목):
 *   의료비·교육비·기부금·월세·신용카드 등 특별세액공제, 자녀세액공제,
 *   연금계좌 세액공제. 대신 표준세액공제 13만원만 넣었다.
 */
/**
 * 자녀세액공제 (소득세법 제59조의2).
 * 금액은 2025년 귀속부터 25만/55만/+40만으로 인상됐다.
 */
export function childTaxCreditAmount(children) {
  const n = Math.max(0, Math.floor(children || 0));
  if (n === 0) return 0;
  if (n === 1) return CHILD_TAX_CREDIT.first;
  return CHILD_TAX_CREDIT.twoTotal + (n - 2) * CHILD_TAX_CREDIT.perAdditional;
}

export function computeSalary({
  annualSalary,
  nonTaxableMonthly = 200_000,
  dependents = 1,
  children = 0,
  rateYear = 2026,
}) {
  const rates = insuranceRates(rateYear);
  const monthlyGross = won(annualSalary / 12);
  const nonTaxable = Math.max(0, Math.min(nonTaxableMonthly, monthlyGross));

  // --- 1. 4대보험 (비과세를 뺀 보수월액 기준) ---
  const taxableMonthly = monthlyGross - nonTaxable;
  const ins = employeePremiums(taxableMonthly, rates.year);

  // --- 2. 총급여액 (연말정산의 출발점) ---
  const grossForTax = Math.max(0, annualSalary - nonTaxable * 12);

  const annualPension = ins.pension * 12;
  const annualHealth = (ins.health + ins.longTermCare) * 12;
  const annualEmployment = ins.employment * 12;

  // --- 3. 과세표준 ---
  const earnedDeduction = earnedIncomeDeduction(grossForTax);
  const earnedIncomeAmount = grossForTax - earnedDeduction;
  const personalDeduction = PERSONAL_DEDUCTION_PER_PERSON * Math.max(1, dependents);
  const insuranceDeduction = annualHealth + annualEmployment; // 특별소득공제(보험료)
  const taxBase = Math.max(
    0,
    earnedIncomeAmount - personalDeduction - annualPension - insuranceDeduction,
  );

  // --- 4. 세액 ---
  const computedTax = progressiveTax(taxBase, INCOME_TAX_BRACKETS);
  const taxCredit = earnedIncomeTaxCredit(computedTax, grossForTax);
  const childTaxCredit = childTaxCreditAmount(children);
  const annualIncomeTax = Math.max(
    0,
    computedTax - taxCredit - STANDARD_TAX_CREDIT - childTaxCredit,
  );
  const annualLocalTax = won(annualIncomeTax * LOCAL_INCOME_TAX_RATE);

  const monthlyIncomeTax = won(annualIncomeTax / 12);
  const monthlyLocalTax = won(annualLocalTax / 12);

  const monthlyDeductionTotal = ins.total + monthlyIncomeTax + monthlyLocalTax;
  const monthlyNet = monthlyGross - monthlyDeductionTotal;

  return {
    rateYear: rates.year,
    rates,
    monthlyGross,
    nonTaxable,
    taxableMonthly,
    insurance: ins,
    grossForTax,
    earnedDeduction,
    earnedIncomeAmount,
    personalDeduction,
    annualPension,
    insuranceDeduction,
    taxBase,
    computedTax,
    taxCredit,
    childTaxCredit,
    annualIncomeTax,
    annualLocalTax,
    monthlyIncomeTax,
    monthlyLocalTax,
    monthlyDeductionTotal,
    monthlyNet,
    annualNet: monthlyNet * 12,
    effectiveTaxRate: annualSalary > 0 ? (annualIncomeTax + annualLocalTax) / annualSalary : 0,
  };
}

export default {
  slug: 'salary',
  category: '급여·노동',
  title: '연봉 실수령액 계산기 2026~2027 — 4대보험·소득세 공제 후 월 실수령액',
  h1: '연봉 실수령액 계산기',
  summary:
    '연봉을 넣으면 4대보험과 소득세를 떼고 남는 월 실수령액을 계산합니다. 2026년 요율(국민연금 9.5%)과 2027년 1월부터 적용되는 확정 요율(국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%)을 골라 계산할 수 있고, 매달 떼는 임시 금액(간이세액표)이 아니라 연말정산으로 확정되는 1년 치 실제 세부담 기준이며, 공제 과정을 한 줄씩 모두 보여줍니다.',
  keywords: ['연봉 실수령액', '실수령액 계산기', '월급 실수령액', '연봉 계산기 2026', '2027 연봉 실수령액', '세후 월급', '국민연금 10%'],
  featured: true,

  inputs: [
    {
      name: 'annualSalary',
      label: '연봉 (세전)',
      type: 'number',
      unit: '원',
      default: 50_000_000,
      min: 0,
      step: 1_000_000,
      hint: '계약 연봉 총액입니다. 퇴직금이 별도인 경우 그 금액은 빼고 넣으세요.',
    },
    {
      name: 'rateYear',
      label: '적용 요율',
      type: 'select',
      default: '2026',
      options: [
        { value: '2026', label: '2026년 요율 (국민연금 9.5%·건강보험 7.19%·장기요양 13.14%·고용보험 0.9%)' },
        { value: '2027', label: '2027년 1월부터 (국민연금 10%·건강보험 7.19%·장기요양 13.90%·고용보험 2.0%)' },
      ],
      hint: '2027년 1월 급여부터 국민연금 10%(근로자 5%)·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)가 적용됩니다. 2027년 요율은 2026년 12월 31일 공포된 시행령(대통령령 제37052호·제37053호)과 위원회 의결을 반영한 값입니다.',
    },
    {
      name: 'nonTaxableMonthly',
      label: '월 비과세액',
      type: 'number',
      unit: '원',
      default: 200_000,
      min: 0,
      step: 10_000,
      hint: '식대는 월 20만원까지 비과세입니다. 없으면 0을 넣으세요.',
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
      hint: '기본공제 대상자 수입니다. 1인당 150만원이 공제됩니다.',
    },
    {
      name: 'children',
      label: '자녀세액공제 대상 자녀 수',
      type: 'number',
      unit: '명',
      default: 0,
      min: 0,
      max: 8,
      step: 1,
      hint: '2026년 귀속 기준 만 9세 이상 20세 이하 자녀입니다. 위 부양가족 수에도 함께 넣으세요.',
    },
  ],

  compute(v) {
    const r = computeSalary(v);
    const ins = r.insurance;
    const npRate = percent(r.rates.nationalPension.employeeRate);
    const hiRate = percent(r.rates.healthInsurance.employeeRate);
    const ltcRate = percent(r.rates.longTermCare.rateOfHealthPremium, 2);
    const eiRate = percent(r.rates.employmentInsurance.employeeRate);
    const is2027 = r.rateYear === 2027;

    return {
      ...r,
      headline: [
        { label: `월 실수령액 (${r.rateYear}년 요율)`, value: r.monthlyNet, unit: '원', primary: true },
        { label: '연 실수령액', value: r.annualNet, unit: '원' },
        { label: '월 공제 합계', value: r.monthlyDeductionTotal, unit: '원' },
        { label: '실효세율', value: r.effectiveTaxRate, unit: '%', kind: 'percent' },
      ],

      breakdown: {
        title: `세전 월급 ${comma(r.monthlyGross)}원은 이렇게 나뉩니다`,
        segments: [
          { label: '실수령액', value: r.monthlyNet },
          { label: '4대보험', value: ins.total },
          { label: '소득세 + 지방소득세', value: r.monthlyIncomeTax + r.monthlyLocalTax },
        ],
      },

      steps: [
        {
          section: '월 단위',
          label: '세전 월급',
          value: r.monthlyGross,
          formula: `연봉 ${comma(v.annualSalary)}원 ÷ 12`,
        },
        {
          section: '월 단위',
          label: '비과세액',
          value: -r.nonTaxable,
          formula: '식대 등 (세금·보험료 대상에서 제외)',
        },
        {
          section: '월 단위',
          label: '국민연금',
          value: -ins.pension,
          formula: `${comma(ins.pensionBase)}원 × ${npRate}`,
          note: ins.pensionBase !== r.taxableMonthly
            ? '기준소득월액 상·하한 적용'
            : is2027
              ? '2027년 1월부터 총 10%(근로자 5%) — 2026년 4.75%에서 0.25%p 인상'
              : undefined,
        },
        { section: '월 단위', label: '건강보험', value: -ins.health, formula: `${comma(r.taxableMonthly)}원 × ${hiRate}` },
        {
          section: '월 단위',
          label: '장기요양보험',
          value: -ins.longTermCare,
          formula: `건강보험료 × ${ltcRate}`,
          note: is2027 ? '2027년부터 13.14%→13.90%' : undefined,
        },
        { section: '월 단위', label: '고용보험', value: -ins.employment, formula: `${comma(r.taxableMonthly)}원 × ${eiRate}` },
        {
          section: '월 단위',
          label: '소득세',
          value: -r.monthlyIncomeTax,
          formula: `연간 결정세액 ${comma(r.annualIncomeTax)}원 ÷ 12`,
        },
        {
          section: '월 단위',
          label: '지방소득세',
          value: -r.monthlyLocalTax,
          formula: '소득세의 10%',
        },
        {
          section: '월 단위',
          label: '월 실수령액',
          value: r.monthlyNet,
          formula: '세전 월급 − 공제 합계',
          highlight: true,
        },

        {
          section: '연간 소득세가 나온 과정',
          label: '총급여액',
          value: r.grossForTax,
          formula: `연봉 − 비과세 ${comma(r.nonTaxable * 12)}원`,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 근로소득공제',
          value: -r.earnedDeduction,
          formula: '소득세법 제47조 구간별 공제 (한도 2,000만원)',
          source: EARNED_INCOME_DEDUCTION,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 인적공제',
          value: -r.personalDeduction,
          formula: `${Math.max(1, v.dependents ?? 1)}명 × 150만원`,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 연금보험료공제',
          value: -r.annualPension,
          formula: '국민연금 본인부담 연액 전액',
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 보험료 특별소득공제',
          value: -r.insuranceDeduction,
          formula: '건강·장기요양·고용보험 본인부담 연액 전액',
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '= 과세표준',
          value: r.taxBase,
          highlight: true,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '산출세액',
          value: r.computedTax,
          formula: '과세표준 × 기본세율 − 누진공제',
          source: INCOME_TAX_META,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 근로소득세액공제',
          value: -r.taxCredit,
          formula: '130만원 이하분 55% + 초과분 30% (총급여 구간별 한도)',
          source: EARNED_INCOME_TAX_CREDIT,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 표준세액공제',
          value: -STANDARD_TAX_CREDIT,
          formula: '특별세액공제를 신청하지 않은 경우 13만원',
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '− 자녀세액공제',
          value: -r.childTaxCredit,
          formula:
            r.childTaxCredit > 0
              ? `자녀 ${v.children}명 (1명 25만 / 2명 55만 / 3명부터 1명당 +40만)`
              : '대상 자녀 없음',
          note:
            r.childTaxCredit > 0
              ? '2026년 귀속부터 대상 연령이 만 8세 이상에서 만 9세 이상으로 올랐습니다. 2030년까지 매년 1세씩 올라 13세로 고정됩니다.'
              : undefined,
          source: CHILD_TAX_CREDIT,
        },
        {
          section: '연간 소득세가 나온 과정',
          label: '= 연간 결정세액',
          value: r.annualIncomeTax,
          highlight: true,
        },
      ],

      notes: [
        is2027
          ? '<strong>2027년 요율</strong>로 계산했습니다. 국민연금 10%(근로자 5%)·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)이며, 국민연금 기준소득월액 상·하한은 2027년 6월 30일까지 41만~659만원이 유지됩니다(7월부터 새 상한은 2027년 3월 말 고시). 고용보험은 대통령령 제37053호(2026.12.31 공포, 2027.1.1 시행)로 1.8%에서 2.0%로 올랐습니다.'
          : '<strong>2026년 요율</strong>로 계산했습니다. 2027년 1월 급여부터 국민연금이 9.5%→10%, 장기요양보험료율이 13.14%→13.90%, 고용보험이 1.8%→2.0%로 오르므로, 위 "적용 요율"을 2027년으로 바꾸면 2027년 기준 실수령액을 볼 수 있습니다.',
        '이 계산기는 <strong>연말정산 기준</strong>입니다. 회사가 매달 떼는 금액은 국세청 간이세액표를 따르므로 여기 숫자와 다를 수 있고, 그 차이가 연말정산 때 환급되거나 추가 납부됩니다.',
        '의료비·교육비·기부금·월세·신용카드 사용액 등 <strong>특별세액공제와 연금계좌 세액공제는 반영하지 않았습니다.</strong> 해당 공제가 있다면 실제 세금은 이보다 줄어듭니다.',
        '퇴직금이 연봉에 포함된 계약(연봉÷13)이라면 실제 월급은 이보다 적습니다.',
      ],
    };
  },

  faq: [
    {
      q: '다른 실수령액 계산기와 금액이 다른데요?',
      a: '대부분의 계산기는 국세청 <b>간이세액표</b>를 씁니다. 간이세액표는 회사가 매달 임시로 떼기 위한 근사값이고, 실제 세금은 연말정산으로 다시 계산됩니다. 이 계산기는 연말정산과 같은 순서로 1년 치 실제 세부담을 구한 뒤 12로 나눕니다. 두 숫자의 차이가 곧 연말정산 환급액 또는 추가납부액입니다.',
    },
    {
      q: '비과세액은 무엇을 넣나요?',
      a: '식대는 월 20만원까지 비과세이고, 자가운전보조금은 월 20만원, 출산·보육수당은 월 20만원까지 비과세입니다. 비과세액은 4대보험료와 소득세 계산에서 모두 빠지기 때문에 실수령액이 늘어납니다.',
    },
    {
      q: '부양가족은 누구까지 넣나요?',
      a: '연간 소득금액 100만원 이하인 배우자, 만 20세 이하 또는 만 60세 이상인 직계존비속, 만 20세 이하 형제자매 등이 기본공제 대상입니다. 본인을 포함해서 세면 됩니다.',
    },
    {
      q: '2026년에 실수령액이 줄었나요?',
      a: '네, 같은 연봉이라면 2025년보다 약간 줄어듭니다. 국민연금 요율이 9%에서 9.5%로, 건강보험료율이 7.09%에서 7.19%로, 장기요양보험료율이 건강보험료 대비 12.95%에서 13.14%로 모두 올랐기 때문입니다.',
    },
    {
      q: '2027년 1월부터 실수령액은 얼마나 줄어드나요?',
      a: '국민연금 요율이 9.5%에서 10%(근로자 4.75%→5%)로, 장기요양보험료율이 건강보험료 대비 13.14%에서 13.90%로, 고용보험이 1.8%에서 2.0%(근로자 0.9%→1.0%)로 오릅니다. 건강보험료율(7.19%)은 동결입니다. 연봉 5,000만원·비과세 식대 월 20만원·부양가족 본인 1명 기준으로 월 실수령액은 2026년 3,565,643원에서 2027년에는 3,553,145원으로 12,498원 줄어듭니다(위 계산기에서 "적용 요율"을 2027년으로 바꿔 확인하세요).',
    },
  ],

  related: ['four-insurance', 'severance', 'annual-leave'],
};
