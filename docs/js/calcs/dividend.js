import {
  DIVIDEND_TAX,
  DIVIDEND_TAX_META,
  DIVIDEND_WITHHOLDING_META,
  DIVIDEND_GROSS_UP_META,
  INCOME_TAX_BRACKETS,
  INCOME_TAX_META,
} from '../data/rates.js?v=8f76d20c62';
import { progressiveTax } from '../lib/tax.js?v=8f76d20c62';
import { computeSalary } from './salary.js?v=8f76d20c62';
import { won, comma, percent } from '../lib/money.js?v=8f76d20c62';

/**
 * 배당금 실수령액 · 금융소득종합과세 시뮬레이터
 *
 * 배당 세금은 "15.4% 떼고 끝"이 아니다. 세 갈래가 있다.
 *  1. 이자·배당 합계가 연 2,000만원 이하 → 15.4% 원천징수로 종결.
 *  2. 2,000만원 초과 → 금융소득 **전액**이 다른 소득과 합산된다(초과분만 아니다).
 *     여기서 소득세법 제62조의 비교과세(2,000만원은 14%, 초과분은 기본세율 vs 전액 14%)를
 *     적용하고, 국내 배당은 10% 배당가산과 배당세액공제가 붙는다.
 *  3. 고배당기업 배당(2026~2028 한시) → 신청하면 종합과세 대신 14~30% 분리과세.
 *
 * 해외 배당은 국내에서 원천징수되지 않는다. 현지에서 뗀 세금만 있고, 국내에서는
 * 2,000만원 이하라도 "원천징수된 소득"이 아니어서 5월 종합소득세 신고 대상이다
 * (소득세법 제14조 제3항 제6호). 이 계산기는 그 차이까지 계산한다.
 */

const THRESHOLD = DIVIDEND_TAX.comprehensiveThreshold;

/** 원천징수: 소득세 14%를 원 단위로 절사하고, 그 10%를 지방소득세로 함께 뗀다. */
export function withholdingOf(amount) {
  const income = won(amount * DIVIDEND_TAX.withholdingIncomeRate);
  const local = won(income * 0.1);
  return { income, local, total: income + local };
}

/** 구간별 초과누진 — 분리과세 세율표처럼 누진공제액이 없는 표에 쓴다. */
export function progressiveBy(amount, brackets) {
  if (!(amount > 0)) return 0;
  let tax = 0;
  let lower = 0;
  for (const b of brackets) {
    const part = Math.min(amount, b.upTo) - lower;
    if (part > 0) tax += part * b.rate;
    if (amount <= b.upTo) break;
    lower = b.upTo;
  }
  return Math.round(tax);
}

/**
 * 한 해 배당·이자 소득의 세금을 계산한다.
 *
 * @param {object} v
 * @param {number} v.domestic     국내 배당금 (세전, 연)
 * @param {number} v.foreign      해외 배당금 (세전, 연, 원화 환산)
 * @param {number} v.foreignRate  해외 현지 원천징수율 (0~1)
 * @param {number} v.interest     이자소득 (세전, 연)
 * @param {number} v.otherIncome  다른 종합소득 — 근로소득(연봉, 세전)
 * @param {number} v.dependents   부양가족 수 (본인 포함)
 * @param {number} v.separateAmount 고배당기업 배당 중 분리과세를 선택한 금액
 */
export function evaluateDividend({
  domestic = 0,
  foreign = 0,
  foreignRate = 0.15,
  interest = 0,
  otherIncome = 0,
  dependents = 1,
  separateAmount = 0,
} = {}) {
  const D = Math.max(0, domestic || 0);
  const F = Math.max(0, foreign || 0);
  const I = Math.max(0, interest || 0);
  const S = Math.max(0, separateAmount || 0);
  const rate = Math.min(1, Math.max(0, foreignRate ?? 0.15));

  const domesticWithholding = withholdingOf(D);
  const interestWithholding = withholdingOf(I);
  const foreignWithholding = won(F * rate);

  // 분리과세를 선택한 고배당 배당은 종합소득과세표준에 합산하지 않는다.
  const financial = D + F + I;
  const over = Math.max(0, financial - THRESHOLD);

  // 기준금액 2,000만원을 채우는 순서: 이자 → 배당가산이 붙지 않는 배당(해외) → 붙는 배당(국내).
  // 이 순서가 국내 배당의 배당가산 대상 금액을 정한다(소득세법 시행령 제116조의2).
  let room = THRESHOLD;
  room -= Math.min(I, room);
  room -= Math.min(F, room);
  const domesticOver = Math.max(0, D - Math.min(D, room));
  const grossUp = Math.round(domesticOver * DIVIDEND_TAX.grossUpRate);

  const salary = computeSalary({ annualSalary: Math.max(0, otherIncome || 0), dependents });
  const salaryTax = progressiveTax(salary.taxBase, INCOME_TAX_BRACKETS);
  const salaryLocalTax = won(salaryTax * 0.1);

  const separateTax = progressiveBy(S, DIVIDEND_TAX.separateBrackets);
  const separateLocalTax = won(separateTax * DIVIDEND_TAX.separateLocalRate);
  const separateTotal = separateTax + separateLocalTax;

  let kind = 'separate';
  let a = 0;
  let b = 0;
  let credit = 0;
  let foreignCredit = 0;
  let incomeTax = 0;
  let localTax = 0;
  let additional = 0;
  let combinedBase = salary.taxBase;

  if (financial > THRESHOLD) {
    // 3. 금융소득 전액 종합과세 + 비교과세
    kind = 'comprehensive';
    combinedBase = salary.taxBase + financial + grossUp;
    a = won(THRESHOLD * DIVIDEND_TAX.withholdingIncomeRate) +
      progressiveTax(Math.max(0, combinedBase - THRESHOLD), INCOME_TAX_BRACKETS);
    b = won(financial * DIVIDEND_TAX.withholdingIncomeRate) + salaryTax;
    credit = Math.min(grossUp, Math.max(0, a - b));
    // 배당세액공제를 받아도 비교산출세액(B) 아래로 내려가지 않는다(소득세법 제15조).
    incomeTax = Math.max(b, a - credit);

    const financialTax = Math.max(0, incomeTax - salaryTax);
    const creditLimit = won(financialTax * (financial > 0 ? F / financial : 0));
    foreignCredit = Math.min(foreignWithholding, creditLimit);
    const afterForeign = incomeTax - foreignCredit;
    localTax = won(afterForeign * 0.1);

    // 다른 소득은 이미 연말정산에서 정산됐다고 보고, 금융소득 때문에 늘어난 몫만 따로 낸다.
    const incremental = afterForeign + localTax - (salaryTax + salaryLocalTax);
    additional = incremental - (domesticWithholding.total + interestWithholding.total);
    // 원천징수·지방세를 원 단위로 절사해 더하다 보면 몇 원이 어긋난다. 10원 미만은 0으로 본다.
    additional = Math.abs(additional) < 10 ? 0 : Math.round(additional);
  } else if (F > 0) {
    // 2. 금융소득은 2,000만원 이하지만, 해외 배당은 국내 원천징수된 소득이 아니라 합산된다.
    kind = 'foreign-only';
    combinedBase = salary.taxBase + F;
    const increment = progressiveTax(salary.taxBase + F, INCOME_TAX_BRACKETS) - salaryTax;
    foreignCredit = Math.min(foreignWithholding, Math.max(0, increment));
    incomeTax = increment - foreignCredit;
    localTax = won(incomeTax * 0.1);
    additional = Math.round(incomeTax + localTax);
  }

  const dividendGross = D + F + S;
  const dividendTax = domesticWithholding.total + foreignWithholding + separateTotal + additional;
  const netDividend = dividendGross - dividendTax;

  return {
    kind,
    domestic: D,
    foreign: F,
    interest: I,
    separateAmount: S,
    foreignRate: rate,
    financial,
    threshold: THRESHOLD,
    over,
    domesticOver,
    grossUp,
    domesticWithholding,
    foreignWithholding,
    interestWithholding,
    separateTax,
    separateLocalTax,
    separateTotal,
    salaryTaxBase: salary.taxBase,
    salaryTax,
    combinedBase,
    a,
    b,
    credit,
    foreignCredit,
    incomeTax,
    localTax,
    additional,
    prepaid: domesticWithholding.total + interestWithholding.total,
    dividendGross,
    dividendTax,
    netDividend,
    monthlyNet: won(netDividend / 12),
    effectiveRate: dividendGross > 0 ? dividendTax / dividendGross : 0,
  };
}

/**
 * 월 목표 배당금(세후)에서 필요 투자원금을 역산한다.
 *
 * 세율이 금액에 따라 달라지므로 공식을 한 번에 풀 수 없다. 투자원금을 이분탐색해
 * "세후 연 배당 = 목표"가 되는 지점을 찾는다. 늘어난 투자금은 국내 배당으로 받는다고 본다.
 */
export function solveForMonthlyTarget(params, { targetMonthly, dividendYield } = {}) {
  const target = Math.max(0, targetMonthly || 0) * 12;
  const y = Math.max(0, dividendYield || 0);
  if (!(y > 0) || !(target > 0)) return null;

  const netAt = (principal) =>
    evaluateDividend({ ...params, domestic: principal * y }).netDividend;

  let hi = Math.max(100_000_000, (target / y) * 1.6);
  let guard = 0;
  while (netAt(hi) < target && guard < 40) {
    hi *= 2;
    guard += 1;
  }

  let lo = 0;
  for (let i = 0; i < 90; i += 1) {
    const mid = (lo + hi) / 2;
    if (netAt(mid) < target) lo = mid;
    else hi = mid;
  }

  const principal = Math.round(hi / 10_000) * 10_000;
  const grossAnnual = Math.round(principal * y);
  return {
    principal,
    grossAnnual,
    monthlyGross: Math.round(grossAnnual / 12),
    /** 세전 배당 대비 세금 비중 */
    taxRate: grossAnnual > 0 ? (grossAnnual - target) / grossAnnual : 0,
  };
}

/** 배당 규모별 표 — 2,000만원 문턱에서 세금이 어떻게 뛰는지 한눈에 보여준다. */
function scenarioTable(base) {
  const amounts = [10_000_000, 20_000_000, 21_000_000, 30_000_000, 50_000_000, 100_000_000];
  return {
    title: '국내 배당만 있을 때(다른 소득 없음) — 배당 규모별 세후 수령액',
    columns: ['국내 배당(세전)', '원천징수', '5월 추가납부', '세후 수령', '실효세율'],
    rows: amounts.map((d) => {
      // 제목이 '국내 배당만 있을 때'이므로 다른 종합소득(연봉)은 0으로 고정한다.
      // 입력한 연봉을 물려받으면 종합과세 합산세율이 섞여 표 제목과 수치가 어긋난다.
      const r = evaluateDividend({
        ...base,
        otherIncome: 0,
        domestic: d,
        foreign: 0,
        interest: 0,
        separateAmount: 0,
      });
      return [
        `${comma(d)}원`,
        `${comma(r.domesticWithholding.total)}원`,
        `${comma(r.additional)}원`,
        `${comma(r.netDividend)}원`,
        percent(r.effectiveRate, 2),
      ];
    }),
  };
}

export default {
  slug: 'dividend',
  category: '금융',
  title: '배당금 실수령액 계산기 2026 — 15.4% 원천징수와 금융소득종합과세',
  h1: '배당금 실수령액 계산기',
  summary:
    '국내·해외 배당금에서 세금을 떼고 실제로 들어오는 금액을 계산합니다. 이자·배당이 연 2,000만원을 넘으면 전액이 종합소득에 합산되는데, 그때 5월에 얼마를 더 내는지와 국내 배당의 배당가산·배당세액공제까지 계산 과정으로 보여줍니다. 월 목표 배당금에서 필요 투자원금도 역산합니다.',
  keywords: [
    '배당금 실수령액',
    '배당소득세 15.4%',
    '금융소득종합과세',
    '배당세액공제',
    '배당소득 분리과세',
    '월 배당 100만원 필요 원금',
  ],
  featured: true,

  inputs: [
    {
      name: 'domestic',
      label: '국내 배당금 (연, 세전)',
      type: 'number',
      unit: '원',
      default: 20_000_000,
      min: 0,
      step: 1_000_000,
      hint: '국내 상장주식·ETF에서 받은 배당·분배금 합계입니다.',
    },
    {
      name: 'foreign',
      label: '해외 배당금 (연, 세전)',
      type: 'number',
      unit: '원',
      default: 4_000_000,
      min: 0,
      step: 1_000_000,
      hint: '원화로 환산한 금액입니다. 국내에서는 원천징수되지 않습니다.',
    },
    {
      name: 'foreignRate',
      advanced: true,
      label: '해외 현지 원천징수율',
      type: 'number',
      unit: '%',
      default: 15,
      min: 0,
      max: 50,
      step: 0.5,
      scale: 0.01,
      hint: '미국 배당은 통상 15%입니다. 국가별로 다릅니다.',
    },
    {
      name: 'interest',
      advanced: true,
      label: '이자소득 (연, 세전)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 100_000,
      hint: '예·적금 이자, 채권 이자입니다. 배당과 합쳐 2,000만원을 넘으면 함께 합산됩니다.',
    },
    {
      name: 'otherIncome',
      label: '다른 종합소득 — 근로소득(연봉)',
      type: 'number',
      unit: '원',
      default: 60_000_000,
      min: 0,
      step: 1_000_000,
      hint: '없으면 0. 근로소득 기준으로 공제를 적용해 합산 세율을 계산합니다.',
    },
    {
      name: 'dependents',
      advanced: true,
      label: '부양가족 수 (본인 포함)',
      type: 'number',
      unit: '명',
      default: 1,
      min: 1,
      max: 10,
      step: 1,
      hint: '기본공제 1인당 150만원입니다.',
    },
    {
      name: 'separateAmount',
      advanced: true,
      label: '고배당기업 배당 (분리과세 선택분)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 1_000_000,
      hint: '2026년부터 3년 한시. 요건을 충족한 고배당기업 배당만 해당됩니다. 없으면 0.',
    },
    {
      name: 'targetMonthly',
      advanced: true,
      label: '월 목표 배당금 (세후)',
      type: 'number',
      unit: '원',
      default: 1_000_000,
      min: 0,
      step: 100_000,
      hint: '매달 통장에 들어오게 하고 싶은 금액입니다.',
    },
    {
      name: 'dividendYield',
      advanced: true,
      label: '배당수익률',
      type: 'number',
      unit: '%',
      default: 3.5,
      min: 0.1,
      max: 30,
      step: 0.1,
      scale: 0.01,
      hint: '매수 가격 대비 연 배당금 비율입니다. 배당률(주당 배당금)과 다릅니다.',
    },
  ],

  compute(v) {
    const base = {
      foreign: v.foreign,
      foreignRate: v.foreignRate,
      interest: v.interest,
      otherIncome: v.otherIncome,
      dependents: v.dependents,
    };

    const r = evaluateDividend({ ...base, domestic: v.domestic, separateAmount: v.separateAmount });

    // 분리과세를 선택했다면, 종합과세로 신고했을 때와 비교해 어느 쪽이 유리한지 보여준다.
    let separateCompare = null;
    if (r.separateAmount > 0) {
      const merged = evaluateDividend({
        ...base,
        domestic: r.domestic + r.separateAmount,
        separateAmount: 0,
      });
      const diff = merged.dividendTax - r.dividendTax;
      separateCompare = { merged, diff, better: diff >= 0 ? 'separate' : 'comprehensive' };
    }

    const solved = solveForMonthlyTarget(base, {
      targetMonthly: v.targetMonthly,
      dividendYield: v.dividendYield,
    });

    const isOver = r.financial > r.threshold;
    const noTax = r.dividendGross === 0;

    const steps = [
      { section: '1. 배당금과 원천징수', label: '국내 배당금 (세전)', value: r.domestic },
      {
        section: '1. 배당금과 원천징수',
        label: '− 국내 원천징수 (소득세 14% + 지방소득세 1.4%)',
        value: -r.domesticWithholding.total,
        formula: `${comma(r.domestic)}원 × 15.4%`,
        note: '지급할 때 이미 떼고 들어옵니다. 5월 정산에서는 기납부세액으로 공제됩니다.',
        source: DIVIDEND_WITHHOLDING_META,
      },
      { section: '1. 배당금과 원천징수', label: '해외 배당금 (세전)', value: r.foreign },
      {
        section: '1. 배당금과 원천징수',
        label: `− 해외 현지 원천징수 (${percent(r.foreignRate, 2)})`,
        value: -r.foreignWithholding,
        formula: `${comma(r.foreign)}원 × ${percent(r.foreignRate, 2)}`,
        note: '국내 증권사는 해외 배당에서 세금을 떼지 않습니다. 국내 과세는 5월에 따로 합니다.',
      },
    ];

    if (r.separateAmount > 0) {
      steps.push(
        { section: '1. 배당금과 원천징수', label: '고배당기업 배당 (분리과세 선택분)', value: r.separateAmount },
        {
          section: '1. 배당금과 원천징수',
          label: '− 분리과세 세액 (소득세 + 지방소득세)',
          value: -r.separateTotal,
          formula: `${comma(r.separateTax)}원 + 지방소득세 ${comma(r.separateLocalTax)}원`,
          note: '종합소득에 합산하지 않고 14~30%로 따로 매깁니다.',
          source: DIVIDEND_TAX,
        },
      );
    }

    steps.push(
      {
        section: '1. 배당금과 원천징수',
        label: '= 원천징수 후 손에 들어온 금액',
        value: r.dividendGross - r.domesticWithholding.total - r.foreignWithholding - r.separateTotal,
        formula: '세전 배당 − 원천징수 세액',
        highlight: true,
      },
    );

    steps.push(
      { section: '2. 금융소득종합과세 판정', label: '금융소득 합계 (이자 + 국내 배당 + 해외 배당)', value: r.financial, formula: `${comma(r.interest)}원 + ${comma(r.domestic)}원 + ${comma(r.foreign)}원` },
      {
        section: '2. 금융소득종합과세 판정',
        label: '종합과세 기준금액 2,000만원',
        value: isOver ? '초과' : '이하',
        status: isOver ? 'warn' : 'ok',
        formula: isOver ? `초과분 ${comma(r.over)}원` : `남은 여유 ${comma(r.threshold - r.financial)}원`,
        note: isOver
          ? '넘으면 초과분만이 아니라 금융소득 전액이 다른 소득과 합산됩니다.'
          : '국내 원천징수로 끝납니다. 다만 해외 배당이 있으면 5월 신고 대상입니다.',
      },
      {
        section: '2. 금융소득종합과세 판정',
        label: '국내 배당 중 종합과세로 넘어가는 금액',
        value: r.domesticOver,
        formula: '이자 → 해외 배당 → 국내 배당 순서로 2,000만원을 채우고 남은 국내 배당',
        note: '국내 배당만 배당가산 10% 대상입니다.',
        source: DIVIDEND_GROSS_UP_META,
      },
      {
        section: '2. 금융소득종합과세 판정',
        label: '배당가산 (Gross-up)',
        value: r.grossUp,
        formula: `${comma(r.domesticOver)}원 × 10%`,
        note: '법인세와 소득세의 이중과세를 조정하는 장치입니다. 2027년 지급분부터 11%가 됩니다.',
      },
    );

    if (r.kind !== 'separate') {
      steps.push(
        {
          section: '3. 5월 종합소득세 정산',
          label: '다른 소득의 과세표준',
          value: r.salaryTaxBase,
          formula: '근로소득공제 · 인적공제 · 연금보험료공제 · 보험료 특별소득공제 적용 후',
          note: '연봉을 넣으면 연봉 실수령액 계산기와 같은 방식으로 구합니다.',
        },
        {
          section: '3. 5월 종합소득세 정산',
          label: '합산 과세표준',
          value: r.combinedBase,
          formula:
            r.kind === 'comprehensive'
              ? `${comma(r.salaryTaxBase)}원 + 금융소득 ${comma(r.financial)}원 + 배당가산 ${comma(r.grossUp)}원`
              : `${comma(r.salaryTaxBase)}원 + 해외 배당 ${comma(r.foreign)}원`,
        },
      );

      if (r.kind === 'comprehensive') {
        steps.push(
          {
            section: '3. 5월 종합소득세 정산',
            label: '계산 A — 2,000만원은 14%, 초과분은 기본세율',
            value: r.a,
            formula: `2,000만원 × 14% + ${comma(r.combinedBase - r.threshold)}원에 기본세율`,
          },
          {
            section: '3. 5월 종합소득세 정산',
            label: '계산 B — 금융소득 전액 14%로 계산',
            value: r.b,
            formula: `${comma(r.financial)}원 × 14% + 다른 소득 세액 ${comma(r.salaryTax)}원`,
            note: '두 계산 중 큰 쪽이 산출세액입니다(소득세법 제62조 비교과세).',
            source: DIVIDEND_TAX_META,
          },
          {
            section: '3. 5월 종합소득세 정산',
            label: '산출세액 (A · B 중 큰 금액)',
            value: Math.max(r.a, r.b),
            source: INCOME_TAX_META,
          },
          {
            section: '3. 5월 종합소득세 정산',
            label: '− 배당세액공제',
            value: -r.credit,
            formula: 'min(배당가산, 계산 A − 계산 B)',
            note: '배당가산을 소득에 넣어 늘어난 세금만큼 돌려받는 구조입니다.',
          },
        );
      }

      if (r.foreignCredit > 0) {
        steps.push({
          section: '3. 5월 종합소득세 정산',
          label: '− 외국납부세액공제',
          value: -r.foreignCredit,
          formula: '현지에서 낸 세금과 해외 배당 몫 국내 세액 중 작은 금액',
          note: '한도는 해외 배당 몫으로 안분해 단순 계산했습니다.',
        });
      }

      steps.push(
        {
          section: '3. 5월 종합소득세 정산',
          label: '= 결정 국세',
          value: r.incomeTax - r.foreignCredit,
          highlight: true,
        },
        {
          section: '3. 5월 종합소득세 정산',
          label: '+ 지방소득세 (국세의 10%)',
          value: r.localTax,
        },
        {
          section: '3. 5월 종합소득세 정산',
          label: `− 이미 낸 원천징수 (국내 배당${r.interest > 0 ? ' + 이자' : ''})`,
          value: -r.prepaid,
          formula: `${comma(r.prepaid)}원`,
        },
        {
          section: '3. 5월 종합소득세 정산',
          label: '= 5월에 추가로 낼 세금',
          value: r.additional,
          formula: '결정세액 − 기납부세액',
          note:
            r.additional < 0
              ? '음수면 환급입니다.'
              : r.additional === 0
                ? '다른 소득의 한계세율이 15%라 종합과세해도 15.4% 원천징수와 같습니다. 과세표준이 5,000만원(24% 구간)을 넘으면 차이가 생깁니다.'
                : '5월 종합소득세 신고 때 내는 금액입니다.',
          highlight: true,
        },
      );
    }

    if (solved) {
      steps.push(
        {
          section: '4. 월 목표 배당금 역산',
          label: '월 목표 배당금 (세후)',
          value: Math.round(v.targetMonthly),
          formula: `연 ${comma(Math.round(v.targetMonthly) * 12)}원`,
        },
        {
          section: '4. 월 목표 배당금 역산',
          label: '배당수익률',
          value: v.dividendYield,
          kind: 'percent',
          formula: '연 배당금 ÷ 투자원금',
        },
        {
          section: '4. 월 목표 배당금 역산',
          label: '필요한 세전 연 배당',
          value: solved.grossAnnual,
          note: '세금을 떼기 전 금액입니다.',
        },
        {
          section: '4. 월 목표 배당금 역산',
          label: '= 추가로 필요한 투자원금',
          value: solved.principal,
          formula: `${comma(solved.grossAnnual)}원 ÷ ${percent(v.dividendYield, 2)}`,
          note: '지금 받는 해외 배당은 그대로 이어지고, 늘어난 투자금은 국내 배당으로 받는다고 가정했습니다. 세율이 금액에 따라 달라져 이분탐색으로 풀었습니다.',
          highlight: true,
        },
      );
    }

    if (separateCompare) {
      steps.push(
        {
          section: '5. 분리과세와 종합과세 비교',
          label: '분리과세로 신고할 때 세금',
          value: r.dividendTax,
          note: '고배당기업 배당을 종합소득에 넣지 않고 14~30%로 따로 매긴 경우입니다.',
        },
        {
          section: '5. 분리과세와 종합과세 비교',
          label: '종합과세로 신고할 때 세금',
          value: separateCompare.merged.dividendTax,
          note: '같은 배당을 국내 배당으로 보고 종합소득에 합산한 경우입니다.',
        },
        {
          section: '5. 분리과세와 종합과세 비교',
          label: '= 유리한 쪽',
          value: separateCompare.better === 'separate' ? '분리과세' : '종합과세',
          status: 'ok',
          formula: `차이 ${comma(Math.abs(separateCompare.diff))}원`,
          note: '분리과세는 요건을 충족한 고배당기업 배당에만 선택할 수 있습니다.',
        },
      );
    }

    const headline = [
      { label: '세후 배당금 (연)', value: r.netDividend, primary: true },
      { label: '세후 배당금 (월)', value: r.monthlyNet },
      { label: '배당 실효세율', value: r.effectiveRate, kind: 'percent' },
    ];
    if (solved) headline.push({ label: '필요 투자원금 (월 목표)', value: solved.principal });

    const notes = [
      '<strong>2,000만원을 넘으면 초과분만 합산되는 게 아닙니다.</strong> 이자·배당 합계가 기준금액을 넘으면 금융소득 전액이 종합소득에 합산됩니다. 2,000만원 바로 아래와 바로 위의 세금 차이가 큰 이유입니다.',
      '해외 배당은 국내에서 원천징수되지 않아 <strong>2,000만원 이하라도 5월 종합소득세 신고 대상</strong>입니다. 반대로 국내 배당만 있고 2,000만원 이하면 원천징수로 끝나 신고하지 않아도 됩니다.',
      '2,000만원을 넘어도 바로 세금이 뛰지는 않습니다. 다른 소득의 한계세율이 15%라면 종합과세 결과가 원천징수 15.4%와 거의 같습니다. 과세표준이 5,000만원(24% 구간)을 넘어서야 추가 부담이 눈에 보입니다.',
      '배당가산 10%는 <strong>국내 상장주식 배당</strong>에만 붙습니다. 해외 배당, 국내 ETF·펀드 분배금, 리츠 배당에는 붙지 않습니다.',
      `고배당기업 배당 분리과세는 배당성향 40% 이상(또는 25% 이상이면서 배당금 10% 이상 증가) 요건을 충족한 기업의 2026~2028년 지급분에 한시 적용됩니다. 요건을 확인하지 않고 선택하면 가산세 문제가 생길 수 있습니다.`,
      '금융소득이 연 2,000만원을 넘으면 직장가입자의 <strong>피부양자 자격이 상실</strong>되거나 보수외소득 건강보험료가 따로 부과될 수 있습니다. 이 계산기는 세금만 계산합니다.',
      'ISA·연금저축에서 받은 배당은 과세이연·분리과세 구조라 이 계산과 다릅니다. 세액공제·감면은 반영하지 않았습니다.',
    ];

    return {
      ...r,
      headline,
      breakdown: {
        title: `세전 배당 ${comma(r.dividendGross)}원은 이렇게 나뉩니다`,
        segments: [
          { label: '세후 수령', value: Math.max(0, r.netDividend) },
          { label: '국내 원천징수', value: r.domesticWithholding.total },
          { label: '해외 현지 원천징수', value: r.foreignWithholding },
          { label: '분리과세', value: r.separateTotal },
          { label: '5월 추가납부', value: Math.max(0, r.additional) },
        ],
      },
      steps,
      table: scenarioTable(base),
      notes: noTax ? ['배당금을 입력하면 계산이 시작됩니다.'] : notes,
      separateCompare,
      solved,
    };
  },

  faq: [
    {
      q: '금융소득이 2,000만원을 넘으면 초과분에만 세금이 붙나요?',
      a: '아닙니다. <b>금융소득 전액</b>이 다른 소득과 합산됩니다. 예를 들어 이자·배당이 2,100만원이면 2,100만원 전부가 근로소득 위에 얹혀 기본세율(최대 45%)을 맞습니다. 2,000만원까지는 14%로 끝나므로, 1원 차이로 세금이 크게 달라지는 문턱이 생깁니다.',
    },
    {
      q: '해외 배당도 15.4%를 떼나요?',
      a: '국내에서는 떼지 않습니다. 미국 배당은 미국에서 통상 15%를 떼고 들어오고, 국내에서는 배당소득으로 <b>5월에 종합소득세 신고</b>를 합니다. 금융소득이 2,000만원 이하라도 해외 배당은 원천징수된 소득이 아니라 신고 대상입니다. 현지에서 낸 세금은 외국납부세액공제로 일부 돌려받습니다.',
    },
    {
      q: '배당금 2,000만원 이하면 아무것도 안 해도 되나요?',
      a: '국내 배당만 있다면 원천징수 15.4%로 종결되어 따로 신고하지 않아도 됩니다. 다만 해외 배당, 해외 ETF 분배금, 원천징수되지 않은 배당이 있으면 2,000만원 이하라도 5월에 신고해야 합니다.',
    },
    {
      q: 'ETF나 리츠 배당에도 배당세액공제가 적용되나요?',
      a: '적용되지 않습니다. 배당가산 10%와 배당세액공제는 법인세가 과세된 내국법인의 배당, 즉 국내 상장주식의 현금배당에만 붙습니다. 국내 ETF·펀드 분배금, 리츠 배당, 해외 배당은 실제 받은 금액 그대로 합산됩니다.',
    },
    {
      q: '월 100만원 배당을 받으려면 얼마가 필요한가요?',
      a: '배당수익률에 따라 다릅니다. 수익률 3.5%라면 세전 1,200만원을 넘게 받아야 하므로 투자원금이 약 4억원 안팎 필요합니다. 세금이 15.4%라면 세후 100만원을 위해 월 118만원, 즉 연 1,418만원의 세전 배당이 필요합니다. 위 계산기의 역산 결과가 현재 입력한 소득 조건의 세율을 반영해 정확한 금액을 알려줍니다.',
    },
  ],

  related: ['stock-average', 'deposit', 'salary'],
};
