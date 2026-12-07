/**
 * 2026-12-07 추가한 고단가 계산기 3종 검증.
 *
 *  1. 해외주식 양도소득세 — 기본공제 250만원, 20% 단일세율 + 지방소득세 10%, 외국납부세액공제
 *  2. DSR 대출한도 — 은행 40%·2금융 50%, 스트레스 DSR 3단계 금리, 원리금균등·원금균등 역산
 *  3. 부동산 양도소득세 — 1세대 1주택 비과세·12억 초과 안분, 장특공제 표1·표2,
 *     기본세율 6~45%, 2026.5.10 재개된 다주택 중과
 *
 * 검증 방식은 사이트의 다른 테스트와 같다.
 *  ① 손으로 검산할 수 있는 값   ② 법령 구조에서 나오는 불변식   ③ 단조성·극단값
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import overseasStockTax, {
  computeOverseasStockTax,
  totalTaxForGain,
} from '../src/calcs/overseas-stock-tax.js';
import dsr, {
  computeDsr,
  maxPrincipalFor,
  annualRepaymentAt,
  stressAddon,
} from '../src/calcs/dsr.js';
import transferTax, {
  computeTransferTax,
  longTermDeductionRate,
  shortTermRate,
} from '../src/calcs/transfer-tax.js';

const near = (actual, expected, tolerance = 1) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected} (±${tolerance})`);

describe('해외주식 양도소득세 (소득세법 제103조·제104조)', () => {
  test('매도 3,000만·매수 2,000만·제비용 10만이면 162만 8,000원', () => {
    const r = computeOverseasStockTax({
      mode: 'trade',
      proceeds: 30_000_000,
      cost: 20_000_000,
      fees: 100_000,
    });
    assert.equal(r.grossGain, 9_900_000);
    assert.equal(r.taxBase, 7_400_000);
    assert.equal(r.incomeTax, 1_480_000);
    assert.equal(r.localTax, 148_000);
    assert.equal(r.total, 1_628_000);
  });

  test('기본공제 250만원까지는 세금이 0이다', () => {
    const at = computeOverseasStockTax({ mode: 'profit', gain: 2_500_000 });
    assert.equal(at.taxBase, 0);
    assert.equal(at.total, 0);
  });

  test('250만원을 1원 넘기면 초과분에 22%가 붙는다', () => {
    const r = computeOverseasStockTax({ mode: 'profit', gain: 2_500_001 });
    assert.equal(r.taxBase, 1);
    assert.equal(r.incomeTax, 0); // 0.2원 → 반올림 0
    const r2 = computeOverseasStockTax({ mode: 'profit', gain: 3_000_000 });
    assert.equal(r2.taxBase, 500_000);
    assert.equal(r2.incomeTax, 100_000);
    assert.equal(r2.localTax, 10_000);
    assert.equal(r2.total, 110_000);
  });

  test('양도차손이면 납부할 세액이 0이다', () => {
    const r = computeOverseasStockTax({
      mode: 'trade',
      proceeds: 10_000_000,
      cost: 12_000_000,
      fees: 0,
    });
    assert.equal(r.grossGain, -2_000_000);
    assert.equal(r.isLoss, true);
    assert.equal(r.total, 0);
  });

  test('외국납부세액은 산출세액 한도로 공제된다', () => {
    const r = computeOverseasStockTax({ mode: 'profit', gain: 10_000_000, foreignTax: 500_000 });
    assert.equal(r.incomeTax, 1_500_000);
    assert.equal(r.foreignCredit, 500_000);
    assert.equal(r.incomeTaxAfterCredit, 1_000_000);
    assert.equal(r.localTax, 100_000);
    assert.equal(r.total, 1_100_000);
  });

  test('외국납부세액이 산출세액보다 크면 한도까지만 공제되고 이월되지 않는다', () => {
    const r = computeOverseasStockTax({ mode: 'profit', gain: 10_000_000, foreignTax: 9_000_000 });
    assert.equal(r.foreignCredit, 1_500_000);
    assert.equal(r.incomeTaxAfterCredit, 0);
    assert.equal(r.localTax, 0);
    assert.equal(r.total, 0);
  });

  test('해외주식은 3억원을 넘어도 20% 단일세율이다 (국내주식 대주주 25% 구간 없음)', () => {
    // 과세표준 4억 9,750만원 × 20% = 9,950만원, 지방세 995만원
    assert.equal(totalTaxForGain(500_000_000), 109_450_000);
  });

  test('양도차익이 늘면 세액이 줄지 않는다 (단조성)', () => {
    let prev = -1;
    for (let gain = 0; gain <= 200_000_000; gain += 5_000_000) {
      const r = computeOverseasStockTax({ mode: 'profit', gain });
      assert.ok(r.total >= prev, `${gain}원에서 세액이 줄었다`);
      prev = r.total;
    }
  });

  test('기본값에서 깨진 값이 없다', () => {
    const r = overseasStockTax.compute({ mode: 'trade', proceeds: 30_000_000, cost: 20_000_000, fees: 100_000, foreignTax: 0 });
    for (const h of r.headline) assert.ok(Number.isFinite(h.value), `${h.label} 이 숫자가 아니다`);
    for (const s of r.steps) assert.ok(s.value !== undefined && s.value !== null, `${s.label} 값이 비었다`);
  });
});

describe('DSR 대출한도 (은행업감독규정 별표 6·스트레스 DSR)', () => {
  test('연소득 6,000만·기존 1,200만·은행 40%·금리 4.5%·30년·수도권 주담대', () => {
    const r = computeDsr({
      annualIncome: 60_000_000,
      existingAnnualRepayment: 12_000_000,
      annualRate: 0.045,
      months: 360,
      method: 'equal-payment',
      sector: 'bank',
      loanType: 'mortgage',
      region: 'metro',
      stress: true,
    });
    assert.equal(r.annualCapacity, 24_000_000);
    assert.equal(r.room, 12_000_000);
    assert.equal(r.addon, 0.03);
    assert.equal(r.stressedRate, 0.075);
    assert.equal(r.maxLoan, 143_010_000);
    near(r.monthlyPayment, 724_611, 1);
    near(r.dsrAtLimit, 0.4, 1e-9);
    assert.ok(r.dsrActual <= 0.4, '실제 금리 기준 DSR이 한도를 넘었다');
    assert.ok(r.dsrActual > 0.34 && r.dsrActual < 0.35, `DSR ${r.dsrActual}`);
  });

  test('스트레스 DSR을 끄면 한도가 늘어난다', () => {
    const on = computeDsr({
      annualIncome: 60_000_000,
      existingAnnualRepayment: 12_000_000,
      annualRate: 0.045,
      months: 360,
      stress: true,
    });
    const off = computeDsr({
      annualIncome: 60_000_000,
      existingAnnualRepayment: 12_000_000,
      annualRate: 0.045,
      months: 360,
      stress: false,
    });
    assert.equal(off.addon, 0);
    assert.equal(off.maxLoan, 197_360_000);
    assert.ok(off.maxLoan > on.maxLoan);
    near(off.dsrActual, 0.4, 0.00001);
  });

  test('원금균등은 첫해 상환액이 커서 원리금균등보다 한도가 작다', () => {
    const r = computeDsr({
      annualIncome: 60_000_000,
      existingAnnualRepayment: 12_000_000,
      annualRate: 0.045,
      months: 360,
      method: 'equal-principal',
      stress: true,
    });
    assert.equal(r.maxLoan, 111_950_000);
    near(r.monthlyPayment, 730_785, 2);
    assert.ok(r.dsrActual <= 0.4);
  });

  test('지방 주담대는 스트레스 금리가 0.75%p다', () => {
    assert.equal(stressAddon({ loanType: 'mortgage', region: 'local' }), 0.0075);
    assert.equal(stressAddon({ loanType: 'mortgage', region: 'metro' }), 0.03);
    assert.equal(stressAddon({ loanType: 'credit', region: 'metro' }), 0.015);
    assert.equal(stressAddon({ loanType: 'mortgage', region: 'local', stress: false }), 0);
  });

  test('같은 조건이면 지방 주담대 한도가 수도권보다 크다', () => {
    const metro = computeDsr({ annualIncome: 60_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.045, months: 360, region: 'metro' });
    const local = computeDsr({ annualIncome: 60_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.045, months: 360, region: 'local' });
    assert.equal(local.maxLoan, 181_090_000);
    assert.ok(local.maxLoan > metro.maxLoan);
  });

  test('2금융권 50%는 은행 40%보다 한도가 크다', () => {
    const bank = computeDsr({ annualIncome: 60_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.045, months: 360, sector: 'bank' });
    const nonbank = computeDsr({ annualIncome: 60_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.045, months: 360, sector: 'nonbank' });
    assert.equal(nonbank.limitRate, 0.5);
    assert.equal(nonbank.room, 18_000_000);
    assert.equal(nonbank.maxLoan, 214_520_000);
    assert.ok(nonbank.maxLoan > bank.maxLoan);
  });

  test('기존 대출만으로 DSR 한도를 넘으면 신규 한도가 0이다', () => {
    const r = computeDsr({ annualIncome: 30_000_000, existingAnnualRepayment: 15_000_000, annualRate: 0.045, months: 360 });
    assert.equal(r.annualCapacity, 12_000_000);
    assert.equal(r.room, 0);
    assert.equal(r.alreadyOver, true);
    assert.equal(r.maxLoan, 0);
    assert.equal(r.monthlyPayment, 0);
  });

  test('신용대출은 잔액 1억원 이하이면 스트레스 금리를 붙이지 않는다', () => {
    const small = computeDsr({ annualIncome: 20_000_000, existingAnnualRepayment: 0, annualRate: 0.09, months: 60, loanType: 'credit' });
    assert.equal(small.addon, 0);
    assert.equal(small.maxLoan, 32_110_000);
    assert.ok(small.maxLoan <= 100_000_000);

    const big = computeDsr({ annualIncome: 100_000_000, existingAnnualRepayment: 0, annualRate: 0.045, months: 360, loanType: 'credit' });
    assert.equal(big.addon, 0.015);
    assert.equal(big.maxLoan, 555_970_000);
  });

  test('한도는 만원 단위로 절사된다', () => {
    for (const income of [45_000_000, 60_000_000, 87_000_000]) {
      const r = computeDsr({ annualIncome: income, existingAnnualRepayment: 5_000_000, annualRate: 0.052, months: 420 });
      assert.equal(r.maxLoan % 10_000, 0);
    }
  });

  test('금리가 오르면 한도가 줄고, 소득이 오르면 늘어난다', () => {
    const low = computeDsr({ annualIncome: 60_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.035, months: 360 });
    const high = computeDsr({ annualIncome: 60_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.055, months: 360 });
    assert.ok(high.maxLoan < low.maxLoan);

    const richer = computeDsr({ annualIncome: 80_000_000, existingAnnualRepayment: 12_000_000, annualRate: 0.045, months: 360 });
    assert.ok(richer.maxLoan > low.maxLoan);
  });

  test('연간 원리금에서 원금을 역산하면 원래 값으로 돌아온다 (원리금균등·원금균등)', () => {
    for (const method of ['equal-payment', 'equal-principal']) {
      const principal = 300_000_000;
      const annual = annualRepaymentAt({ principal, annualRate: 0.05, months: 360, method });
      near(maxPrincipalFor({ annualPayment: annual, annualRate: 0.05, months: 360, method }), principal, 2);
    }
  });

  test('금리 0%면 원금 = 연간 상환액 × 개월 ÷ 12', () => {
    assert.equal(maxPrincipalFor({ annualPayment: 12_000_000, annualRate: 0, months: 360 }), 360_000_000);
  });

  test('기본값에서 깨진 값이 없다', () => {
    const r = dsr.compute({
      annualIncome: 60_000_000,
      existingAnnualRepayment: 12_000_000,
      annualRate: 0.045,
      months: 360,
      method: 'equal-payment',
      sector: 'bank',
      loanType: 'mortgage',
      region: 'metro',
      stress: true,
    });
    for (const h of r.headline) assert.ok(Number.isFinite(h.value), `${h.label} 이 숫자가 아니다`);
    for (const s of r.steps) assert.ok(s.value !== undefined && s.value !== null, `${s.label} 값이 비었다`);
  });
});

describe('부동산 양도소득세 (소득세법 제95조·제104조)', () => {
  test('국세청 고가주택 예시와 같은 값이 나온다 — 15억/8억/3천만, 15년 보유·10년 거주', () => {
    // 전체 양도차익 6.7억 × 20%(12억 초과 비율) = 1.34억
    // 장특공제 6.7억 × 80% × 20% = 1.072억 → 양도소득금액 2,680만원
    // 기본공제 250만원 → 과세표준 2,430만원 → 15%−126만원 = 238만 5,000원
    const r = computeTransferTax({
      salePrice: 1_500_000_000,
      purchasePrice: 800_000_000,
      expenses: 30_000_000,
      holdingYears: 15,
      residenceYears: 10,
      householdType: 'one',
    });
    assert.equal(r.gain, 670_000_000);
    assert.equal(r.highValueRatio, 0.2);
    assert.equal(r.deductionRate.totalRate, 0.8);
    assert.equal(r.taxableGain, 134_000_000);
    assert.equal(r.lthdAmount, 107_200_000);
    assert.equal(r.taxableIncome, 24_300_000);
    assert.equal(r.incomeTax, 2_385_000);
    assert.equal(r.localTax, 238_500);
    assert.equal(r.total, 2_623_500);
  });

  test('1세대 1주택 12억원 이하는 비과세다', () => {
    const r = computeTransferTax({
      salePrice: 1_200_000_000,
      purchasePrice: 700_000_000,
      expenses: 0,
      holdingYears: 10,
      residenceYears: 3,
      householdType: 'one',
    });
    assert.equal(r.exempt, true);
    assert.equal(r.total, 0);
  });

  test('12억원을 1원 넘기면 초과 비율만 과세한다', () => {
    const r = computeTransferTax({
      salePrice: 1_200_000_001,
      purchasePrice: 700_000_000,
      expenses: 0,
      holdingYears: 10,
      residenceYears: 10,
      householdType: 'one',
    });
    assert.equal(r.exempt, false);
    assert.equal(r.highValue, true);
    assert.ok(r.highValueRatio > 0 && r.highValueRatio < 1e-7);
    assert.equal(r.total, 0);
  });

  test('1세대 1주택이라도 취득 당시 조정대상지역에서 2년을 못 살면 비과세가 아니다', () => {
    const r = computeTransferTax({
      salePrice: 1_000_000_000,
      purchasePrice: 700_000_000,
      expenses: 0,
      holdingYears: 10,
      residenceYears: 1,
      householdType: 'one',
      acquiredRegulated: 'yes',
    });
    assert.equal(r.exempt, false);
    assert.equal(r.deductionRate.table, '표1');
    assert.equal(r.deductionRate.totalRate, 0.2);
    assert.equal(r.total, 77_341_000);
  });

  test('1세대 1주택 5년 보유·1년 거주면 표2가 아니라 표1(10%)다', () => {
    const r = computeTransferTax({
      salePrice: 1_500_000_000,
      purchasePrice: 1_000_000_000,
      expenses: 0,
      holdingYears: 5,
      residenceYears: 1,
      householdType: 'one',
    });
    assert.equal(r.deductionRate.table, '표1');
    assert.equal(r.deductionRate.totalRate, 0.1);
    assert.equal(r.total, 16_764_000);
  });

  test('일반 다주택(비조정대상지역)은 표1 20% — 1억 1,116만 6,000원', () => {
    const r = computeTransferTax({
      salePrice: 1_000_000_000,
      purchasePrice: 600_000_000,
      expenses: 0,
      holdingYears: 10,
      householdType: 'multi2',
      regulated: 'no',
    });
    assert.equal(r.deductionRate.totalRate, 0.2);
    assert.equal(r.taxableIncome, 317_500_000);
    assert.equal(r.total, 111_166_000);
  });

  test('조정대상지역 2주택 중과는 장특공제를 배제하고 +20%p — 3억 6,796만 1,000원', () => {
    const r = computeTransferTax({
      salePrice: 1_500_000_000,
      purchasePrice: 900_000_000,
      expenses: 0,
      holdingYears: 6,
      householdType: 'multi2',
      regulated: 'yes',
    });
    assert.equal(r.isSurcharged, true);
    assert.equal(r.deductionRate.totalRate, 0);
    assert.equal(r.taxableIncome, 597_500_000);
    assert.equal(r.bracket.rate, 0.42);
    assert.equal(r.incomeTax, 334_510_000);
    assert.equal(r.total, 367_961_000);
  });

  test('조정대상지역 3주택 중과는 +30%p — 과세표준 5억 9,750만원은 42%+30%=72%', () => {
    const r = computeTransferTax({
      salePrice: 1_500_000_000,
      purchasePrice: 900_000_000,
      expenses: 0,
      holdingYears: 6,
      householdType: 'multi3',
      regulated: 'yes',
    });
    assert.equal(r.surcharge, 0.3);
    assert.equal(r.incomeTax, 394_260_000);
    assert.equal(r.total, 433_686_000);
  });

  test('2년 미만은 단기세율 60% — 장특공제 없음', () => {
    const r = computeTransferTax({
      salePrice: 300_000_000,
      purchasePrice: 100_000_000,
      expenses: 0,
      holdingYears: 1.5,
      householdType: 'multi2',
    });
    assert.equal(r.shortTerm.rate, 0.6);
    assert.equal(r.deductionRate.totalRate, 0);
    assert.equal(r.taxableIncome, 197_500_000);
    assert.equal(r.total, 130_350_000);
  });

  test('1년 미만은 70%다', () => {
    const r = computeTransferTax({
      salePrice: 300_000_000,
      purchasePrice: 100_000_000,
      expenses: 0,
      holdingYears: 0.5,
      householdType: 'multi2',
    });
    assert.equal(r.incomeTax, 138_250_000);
    assert.equal(r.total, 152_075_000);
  });

  test('2년 미만 중과 대상은 중과세액과 단기세율 중 큰 쪽을 낸다', () => {
    const r = computeTransferTax({
      salePrice: 200_000_000,
      purchasePrice: 100_000_000,
      expenses: 0,
      holdingYears: 1.5,
      householdType: 'multi2',
      regulated: 'yes',
    });
    // 중과 44%: 9,750만 × 44% − 576만 = 3,714만 / 단기 60%: 5,850만 → 큰 쪽
    assert.equal(r.taxableIncome, 97_500_000);
    assert.equal(r.incomeTax, 58_500_000);
    assert.equal(r.total, 64_350_000);
  });

  test('장기보유특별공제율 — 표1과 표2의 경계', () => {
    assert.equal(longTermDeductionRate({ householdType: 'one', holdingYears: 2.9, residenceYears: 5 }).totalRate, 0);
    assert.equal(longTermDeductionRate({ householdType: 'one', holdingYears: 3, residenceYears: 2 }).totalRate, 0.2); // 12% + 8%
    assert.equal(longTermDeductionRate({ householdType: 'one', holdingYears: 9.9, residenceYears: 3 }).totalRate, 0.48); // 36% + 12%
    assert.equal(longTermDeductionRate({ householdType: 'one', holdingYears: 10, residenceYears: 10 }).totalRate, 0.8);
    assert.equal(longTermDeductionRate({ householdType: 'one', holdingYears: 15, residenceYears: 1 }).totalRate, 0.3);
    assert.equal(longTermDeductionRate({ householdType: 'multi2', holdingYears: 15, residenceYears: 10 }).totalRate, 0.3);
  });

  test('단기세율 경계 — 1년 미만 70%, 1~2년 60%, 2년 이상 없음', () => {
    assert.equal(shortTermRate(0.99).rate, 0.7);
    assert.equal(shortTermRate(1).rate, 0.6);
    assert.equal(shortTermRate(1.99).rate, 0.6);
    assert.equal(shortTermRate(2), null);
  });

  test('양도차손이면 0원이다', () => {
    const r = computeTransferTax({
      salePrice: 500_000_000,
      purchasePrice: 600_000_000,
      expenses: 10_000_000,
      holdingYears: 10,
      householdType: 'multi2',
    });
    assert.equal(r.gain, -110_000_000);
    assert.equal(r.isLoss, true);
    assert.equal(r.total, 0);
  });

  test('양도가액이 오르면 세액이 줄지 않는다 (고가주택 구간 포함)', () => {
    let prev = -1;
    for (let sale = 900_000_000; sale <= 2_000_000_000; sale += 50_000_000) {
      const r = computeTransferTax({
        salePrice: sale,
        purchasePrice: 600_000_000,
        expenses: 0,
        holdingYears: 10,
        residenceYears: 10,
        householdType: 'one',
      });
      assert.ok(r.total >= prev, `${sale}원에서 세액이 줄었다`);
      prev = r.total;
    }
  });

  test('기본값에서 깨진 값이 없다', () => {
    const r = transferTax.compute({
      salePrice: 1_500_000_000,
      purchasePrice: 800_000_000,
      expenses: 30_000_000,
      holdingYears: 15,
      residenceYears: 10,
      householdType: 'one',
      acquiredRegulated: 'no',
      regulated: 'no',
    });
    for (const h of r.headline) assert.ok(Number.isFinite(h.value), `${h.label} 이 숫자가 아니다`);
    for (const s of r.steps) assert.ok(s.value !== undefined && s.value !== null, `${s.label} 값이 비었다`);
  });
});
