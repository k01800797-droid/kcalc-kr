/**
 * 2026-12-05 추가한 계산기 4종 검증.
 *
 *  1. 연금저축·IRP 세액공제 — 600만/900만원 두 겹 한도, 15%/12% + 지방소득세 10%
 *  2. 부동산 중개수수료 — 공인중개사법 시행규칙 상한요율·한도액, 월세 거래금액 환산
 *  3. 프리랜서 3.3% — 원천징수와 역산, 5월 종합소득세 참고 계산
 *  4. 주휴수당 포함 알바 급여 — 주 15시간 기준, 공제 방식 비교
 *
 * 검증 방식은 사이트의 다른 테스트와 같다.
 *  ① 손으로 검산할 수 있는 값   ② 법령 구조에서 나오는 불변식   ③ 단조성·극단값
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import pensionTax, { computePensionTax } from '../src/calcs/pension-tax.js';
import brokerageFee, {
  computeBrokerageFee,
  dealAmountOf,
  findTier,
} from '../src/calcs/brokerage-fee.js';
import freelancerTax, {
  withholdFreelance,
  grossFromNet,
  simulateAnnualTax,
  freelanceWithholding,
} from '../src/calcs/freelancer-tax.js';
import partTimePay, { computePartTimePay } from '../src/calcs/part-time-pay.js';
import { MINIMUM_WAGE, BROKERAGE_FEE } from '../src/data/rates.js';
import { SITE, bySlug } from '../src/site.js';

describe('연금저축·IRP 세액공제 (소득세법 제59조의3)', () => {
  test('900만원을 채우면 15% 구간에서 148만 5,000원 (지방세 포함)', () => {
    const r = computePensionTax({
      annualIncome: 50_000_000,
      incomeType: 'earned',
      pensionSaving: 6_000_000,
      irp: 3_000_000,
    });
    assert.equal(r.eligible, 9_000_000);
    assert.equal(r.incomeTaxCredit, 1_350_000);
    assert.equal(r.localTaxCredit, 135_000);
    assert.equal(r.totalCredit, 1_485_000);
  });

  test('총급여 5,500만원 초과는 12% → 118만 8,000원', () => {
    const r = computePensionTax({
      annualIncome: 60_000_000,
      pensionSaving: 6_000_000,
      irp: 3_000_000,
    });
    assert.equal(r.rate, 0.12);
    assert.equal(r.totalCredit, 1_188_000);
  });

  test('총급여 5,500만원은 15%, 5,500만 1원부터 12%', () => {
    const at = computePensionTax({ annualIncome: 55_000_000, pensionSaving: 6_000_000 });
    const over = computePensionTax({ annualIncome: 55_000_001, pensionSaving: 6_000_000 });
    assert.equal(at.rate, 0.15);
    assert.equal(over.rate, 0.12);
  });

  test('근로 외 소득이 있으면 종합소득금액 4,500만원이 기준이다', () => {
    const at = computePensionTax({ annualIncome: 45_000_000, incomeType: 'mixed', pensionSaving: 6_000_000 });
    const over = computePensionTax({ annualIncome: 45_000_001, incomeType: 'mixed', pensionSaving: 6_000_000 });
    assert.equal(at.threshold, 45_000_000);
    assert.equal(at.rate, 0.15);
    assert.equal(over.rate, 0.12);
  });

  test('연금저축에만 900만원을 넣으면 600만원까지만 공제된다', () => {
    const r = computePensionTax({ annualIncome: 50_000_000, pensionSaving: 9_000_000, irp: 0 });
    assert.equal(r.savingEligible, 6_000_000);
    assert.equal(r.eligible, 6_000_000);
    assert.equal(r.excluded, 3_000_000);
    assert.equal(r.totalCredit, 990_000); // 600만 × 16.5%
  });

  test('IRP 단독으로도 900만원을 채울 수 있다', () => {
    const r = computePensionTax({ annualIncome: 50_000_000, pensionSaving: 0, irp: 9_000_000 });
    assert.equal(r.eligible, 9_000_000);
    assert.equal(r.totalRoom, 0);
  });

  test('한도를 채우면 남은 한도와 추가 환급액이 0이다', () => {
    const r = computePensionTax({ annualIncome: 50_000_000, pensionSaving: 6_000_000, irp: 3_000_000 });
    assert.equal(r.totalRoom, 0);
    assert.equal(r.additionalCredit, 0);
  });

  test('남은 한도를 채우면 추가 환급액이 안내된다', () => {
    const r = computePensionTax({ annualIncome: 50_000_000, pensionSaving: 3_600_000, irp: 1_200_000 });
    assert.equal(r.totalRoom, 4_200_000);
    assert.equal(r.additionalCredit, 693_000); // 420만 × 16.5%
  });

  test('납입이 늘면 공제액이 줄지 않는다 (단조성)', () => {
    let prev = -1;
    for (let paid = 0; paid <= 12_000_000; paid += 500_000) {
      const r = computePensionTax({ annualIncome: 50_000_000, pensionSaving: paid * 0.6, irp: paid * 0.4 });
      assert.ok(r.totalCredit >= prev, `${paid}원에서 공제액이 줄었다`);
      prev = r.totalCredit;
    }
  });

  test('기본값에서 깨진 값이 없다', () => {
    const v = { annualIncome: 50_000_000, incomeType: 'earned', pensionSaving: 3_600_000, irp: 1_200_000 };
    const r = pensionTax.compute(v);
    for (const h of r.headline) assert.ok(Number.isFinite(h.value), `${h.label} 이 숫자가 아니다`);
    for (const s of r.steps) assert.ok(s.value !== undefined && s.value !== null, `${s.label} 값이 비었다`);
  });

  test('ISA 만기 전환금액의 10%(최대 300만원)가 900만원 한도 위에 더해진다', () => {
    // 3,000만원 전환 → 300만원 추가 → 공제 대상 900만 + 300만 = 1,200만원
    const r = computePensionTax({
      annualIncome: 50_000_000,
      pensionSaving: 6_000_000,
      irp: 3_000_000,
      isaConvert: 30_000_000,
    });
    assert.equal(r.isaExtra, 3_000_000);
    assert.equal(r.eligible, 12_000_000);
    assert.equal(r.incomeTaxCredit, 1_800_000);
    assert.equal(r.localTaxCredit, 180_000);
    assert.equal(r.totalCredit, 1_980_000);
  });

  test('ISA 전환금액이 3,000만원을 넘어도 추가 한도는 300만원에서 멈춘다', () => {
    const at = computePensionTax({ annualIncome: 50_000_000, isaConvert: 30_000_000 });
    const over = computePensionTax({ annualIncome: 50_000_000, isaConvert: 50_000_000 });
    assert.equal(at.isaExtra, 3_000_000);
    assert.equal(over.isaExtra, 3_000_000);
    assert.equal(over.eligible, 12_000_000);
  });

  test('ISA 전환금액이 3,000만원 미만이면 전환금액의 10%만큼만 한도가 늘어난다', () => {
    const r = computePensionTax({ annualIncome: 50_000_000, isaConvert: 20_000_000 });
    assert.equal(r.isaExtra, 2_000_000);
    assert.equal(r.eligible, 11_000_000);
    assert.equal(r.totalCredit, 1_815_000);
  });

  test('직전에 ISA 전환 공제를 받은 금액만큼 300만원 한도에서 차감된다', () => {
    const r = computePensionTax({
      annualIncome: 50_000_000,
      pensionSaving: 6_000_000,
      irp: 3_000_000,
      isaConvert: 30_000_000,
      isaPriorUsed: 1_000_000,
    });
    assert.equal(r.isaExtraCap, 2_000_000);
    assert.equal(r.isaExtra, 2_000_000);
    assert.equal(r.eligible, 11_000_000);

    const usedUp = computePensionTax({ annualIncome: 50_000_000, isaConvert: 30_000_000, isaPriorUsed: 3_000_000 });
    assert.equal(usedUp.isaExtra, 0);
    assert.equal(usedUp.eligible, 9_000_000);
  });

  test('적용 가능한 세액공제는 산출세액 한도를 넘을 수 없다', () => {
    const r = computePensionTax({
      annualIncome: 50_000_000,
      pensionSaving: 6_000_000,
      irp: 3_000_000,
      computedTax: 500_000,
    });
    assert.equal(r.incomeTaxCredit, 500_000);
    assert.equal(r.localTaxCredit, 50_000);
    assert.equal(r.totalCredit, 550_000);
    assert.equal(r.taxLimited, true);
    assert.equal(r.unusedCredit, 850_000);
    // 산출세액이 충분하면 한 달라지지 않는다
    const enough = computePensionTax({ annualIncome: 50_000_000, pensionSaving: 6_000_000, irp: 3_000_000, computedTax: 2_000_000 });
    assert.equal(enough.totalCredit, 1_485_000);
    assert.equal(enough.taxLimited, false);
  });

  test('찾을 때 세금 — 연금소득세 5.5%·4.4%·3.3%, 중도해지 기타소득세 16.5%', () => {
    const r = computePensionTax({ annualIncome: 50_000_000, pensionSaving: 6_000_000, irp: 3_000_000 });
    assert.equal(r.payout.under70, 495_000); // 900만 × 5.5%
    assert.equal(r.payout.age70to79, 396_000); // 900만 × 4.4%
    assert.equal(r.payout.age80plus, 297_000); // 900만 × 3.3%
    assert.equal(r.payout.earlyWithdrawal, 1_485_000); // 900만 × 16.5%
  });

  test('ISA 전환금액을 넣으면 계산 단계에 추가 한도가 표시된다', () => {
    const r = pensionTax.compute({
      annualIncome: 50_000_000,
      incomeType: 'earned',
      pensionSaving: 6_000_000,
      irp: 3_000_000,
      isaConvert: 30_000_000,
      isaPriorUsed: 0,
      computedTax: 0,
    });
    assert.ok(r.steps.some((s) => s.label === 'ISA 만기 전환 추가 한도' && s.value === 3_000_000));
    assert.ok(r.headline.some((h) => h.label === 'ISA 전환 추가 한도'));
  });
});

describe('부동산 중개수수료 (공인중개사법 시행규칙 제20조)', () => {
  test('매매 5억원은 0.4% → 200만원', () => {
    const r = computeBrokerageFee({ dealType: 'sale', price: 500_000_000 });
    assert.equal(r.amount, 500_000_000);
    assert.equal(r.capRate, 0.004);
    assert.equal(r.fee, 2_000_000);
  });

  test('매매 3,000만원은 0.6% → 18만원 (한도 25만원은 걸리지 않는다)', () => {
    const r = computeBrokerageFee({ dealType: 'sale', price: 30_000_000 });
    assert.equal(r.capRate, 0.006);
    assert.equal(r.fee, 180_000);
  });

  test('구간 경계: 2억원은 0.4%, 9억원은 0.5%, 15억원은 0.7%', () => {
    assert.equal(computeBrokerageFee({ dealType: 'sale', price: 200_000_000 }).capRate, 0.004);
    assert.equal(computeBrokerageFee({ dealType: 'sale', price: 900_000_000 }).capRate, 0.005);
    assert.equal(computeBrokerageFee({ dealType: 'sale', price: 1_500_000_000 }).capRate, 0.007);
  });

  test('전세 3억원은 0.3% → 90만원', () => {
    const r = computeBrokerageFee({ dealType: 'jeonse', price: 300_000_000 });
    assert.equal(r.capRate, 0.003);
    assert.equal(r.fee, 900_000);
  });

  test('전세 8,000만원은 0.4%(32만원)지만 한도 30만원에서 멈춘다', () => {
    const r = computeBrokerageFee({ dealType: 'jeonse', price: 80_000_000 });
    assert.equal(r.capRate, 0.004);
    assert.equal(r.capFee, 300_000);
    assert.equal(r.fee, 300_000);
  });

  test('매매 5천만원 미만은 0.6%와 한도 25만원 중 작은 값', () => {
    const r = computeBrokerageFee({ dealType: 'sale', price: 50_000_000 - 1 });
    // 0.6% 로는 30만원에 가깝지만 한도액 25만원이 먼저 걸린다
    assert.equal(r.capFee, 250_000);
    assert.equal(r.fee, 250_000);
  });

  test('월세 거래금액 = 보증금 + 월세 × 100', () => {
    const amount = dealAmountOf({ dealType: 'monthly', deposit: 100_000_000, monthlyRent: 500_000 });
    assert.equal(amount, 150_000_000);
    const r = computeBrokerageFee({ dealType: 'monthly', deposit: 100_000_000, monthlyRent: 500_000 });
    assert.equal(r.fee, 450_000); // 1.5억 × 0.3%
  });

  test('월세 합산액이 5천만원 미만이면 보증금 + 월세 × 70 으로 다시 계산한다', () => {
    const amount = dealAmountOf({ dealType: 'monthly', deposit: 10_000_000, monthlyRent: 300_000 });
    assert.equal(amount, 10_000_000 + 300_000 * 70); // 3,100만원
    const r = computeBrokerageFee({ dealType: 'monthly', deposit: 10_000_000, monthlyRent: 300_000 });
    assert.equal(r.capRate, 0.005);
    assert.equal(r.fee, 155_000);
  });

  test('5천만원 경계에서 ×100 과 ×70 이 갈린다', () => {
    // 보증금 0 + 월세 50만 → 5,000만원 (미만이 아니므로 ×100)
    assert.equal(dealAmountOf({ dealType: 'monthly', deposit: 0, monthlyRent: 500_000 }), 50_000_000);
    // 보증금 0 + 월세 49만 → 4,900만원 (미만이므로 ×70 → 3,430만원)
    assert.equal(dealAmountOf({ dealType: 'monthly', deposit: 0, monthlyRent: 490_000 }), 34_300_000);
  });

  test('부가세: 일반과세 10%, 간이과세 4%, 미적용 0%', () => {
    const base = { dealType: 'sale', price: 500_000_000 };
    assert.equal(computeBrokerageFee({ ...base, vatType: 'general' }).vat, 200_000);
    assert.equal(computeBrokerageFee({ ...base, vatType: 'simplified' }).vat, 80_000);
    assert.equal(computeBrokerageFee({ ...base, vatType: 'none' }).vat, 0);
    assert.equal(computeBrokerageFee({ ...base, vatType: 'none' }).total, 2_000_000);
  });

  test('협의 요율이 상한보다 낮으면 그 요율로 계산한다', () => {
    const r = computeBrokerageFee({ dealType: 'sale', price: 500_000_000, feeRatePct: 0.2 });
    assert.equal(r.negotiated, true);
    assert.equal(r.fee, 1_000_000);
    assert.equal(r.savedByNegotiation, 1_000_000);
  });

  test('협의 요율이 상한을 넘으면 상한까지만 계산한다 (초과 수취 금지)', () => {
    const r = computeBrokerageFee({ dealType: 'sale', price: 500_000_000, feeRatePct: 1.5 });
    assert.equal(r.negotiated, false);
    assert.equal(r.appliedRate, 0.004);
    assert.equal(r.fee, 2_000_000);
  });

  test('요율표는 상한요율이 오름차순으로 이어지고 마지막 구간이 무한대다', () => {
    for (const table of [BROKERAGE_FEE.sale, BROKERAGE_FEE.lease]) {
      assert.equal(table.at(-1).upTo, Infinity);
      for (let i = 1; i < table.length; i += 1) {
        assert.ok(table[i].upTo > table[i - 1].upTo, '구간이 겹치거나 비어 있다');
      }
      for (const t of table) assert.ok(t.rate > 0 && t.rate < 0.1, '상한요율이 상식 범위를 벗어났다');
    }
  });

  test('모든 구간에서 중개보수는 상한요율 계산과 한도액을 넘지 않는다', () => {
    for (const dealType of ['sale', 'jeonse']) {
      for (const amount of [5_000_000, 49_999_999, 50_000_000, 199_999_999, 200_000_000, 900_000_000, 1_500_000_000, 3_000_000_000]) {
        const { tier } = findTier(dealType, amount);
        const { fee } = computeBrokerageFee({ dealType, price: amount });
        assert.ok(fee <= Math.floor(amount * tier.rate), `${dealType} ${amount}: 요율 초과`);
        if (tier.cap !== null) assert.ok(fee <= tier.cap, `${dealType} ${amount}: 한도 초과`);
      }
    }
  });

  test('기본값에서 깨진 값이 없다', () => {
    const r = brokerageFee.compute({
      dealType: 'sale',
      price: 500_000_000,
      deposit: 100_000_000,
      monthlyRent: 500_000,
      vatType: 'general',
      feeRatePct: 0,
    });
    for (const h of r.headline) assert.ok(h.value !== undefined && h.value !== null, `${h.label} 값이 비었다`);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(r.steps)), '단계에 깨진 값이 있다');
  });
});

describe('프리랜서 3.3% 원천징수 (소득세법 제129조)', () => {
  test('세전 300만원 → 소득세 9만 + 지방세 9천, 실수령 290만 1,000원', () => {
    const w = withholdFreelance(3_000_000);
    assert.equal(w.incomeTax, 90_000);
    assert.equal(w.localTax, 9_000);
    assert.equal(w.total, 99_000);
    assert.equal(w.net, 2_901_000);
  });

  test('실수령액은 세전의 96.7% 수준이다', () => {
    const w = withholdFreelance(1_000_000);
    assert.equal(w.net, 967_000);
  });

  test('역산: 원하는 실수령액을 만족하는 가장 작은 세전 금액을 찾는다', () => {
    for (const target of [1_000_000, 2_901_000, 3_500_000, 10_000_000]) {
      const gross = grossFromNet(target);
      assert.ok(withholdFreelance(gross).net >= target, `${target}: 실수령이 목표보다 적다`);
      assert.ok(withholdFreelance(gross - 1).net < target, `${target}: 더 작은 금액으로도 된다`);
    }
  });

  test('5월 종합소득세: 연 수입 3,600만원이면 환급 51만 1,016원', () => {
    const r = simulateAnnualTax({ annualIncome: 36_000_000 });
    assert.equal(r.expense, 23_076_000);
    assert.equal(r.businessIncome, 12_924_000);
    assert.equal(r.taxBase, 11_424_000);
    assert.equal(r.computedTax, 685_440);
    assert.equal(r.decidedTax, 615_440);
    assert.equal(r.due, 676_984);
    assert.equal(r.prepaid, 1_188_000);
    assert.equal(r.refund, 511_016);
  });

  test('인적용역 4천만원 초과분에는 낮은 초과율이 적용된다', () => {
    const within = simulateAnnualTax({ annualIncome: 40_000_000 });
    const over = simulateAnnualTax({ annualIncome: 60_000_000 });
    // 초과분 2,000만원의 경비율은 49.7% (기본율 64.1% 보다 낮다)
    assert.equal(over.expense, Math.round(40_000_000 * 0.641 + 20_000_000 * 0.497));
    assert.ok(over.refund !== 0 && within.refund !== 0);
  });

  test('경비율이 높을수록 세금이 줄어 환급이 늘어난다 (단조성)', () => {
    let prevRefund = -Infinity;
    for (const rate of [0, 20, 40, 60, 80, 100]) {
      const r = simulateAnnualTax({ annualIncome: 36_000_000, baseRatePct: rate, excessRatePct: rate });
      assert.ok(r.refund >= prevRefund, `경비율 ${rate}%에서 환급이 줄었다`);
      prevRefund = r.refund;
    }
  });

  test('수입이 0이면 세금도 0', () => {
    const r = simulateAnnualTax({ annualIncome: 0 });
    assert.equal(r.due, 0);
    assert.equal(r.refund, 0);
  });

  test('추납이 되는 경우에도 부호가 맞는다', () => {
    // 경비율 0%로 두면 실제 세금이 원천징수보다 커진다
    const r = simulateAnnualTax({ annualIncome: 60_000_000, baseRatePct: 0, excessRatePct: 0 });
    assert.ok(r.refund < 0, '추납이어야 하는데 환급으로 나왔다');
    assert.equal(r.due - r.prepaid, -r.refund);
  });

  test('기본값에서 깨진 값이 없다', () => {
    const r = freelancerTax.compute({
      mode: 'net',
      grossAmount: 3_000_000,
      desiredNet: 2_934_000,
      annualIncome: 36_000_000,
      baseRatePct: 64.1,
      excessRatePct: 49.7,
      dependents: 1,
    });
    assert.ok(Number.isFinite(r.net));
    assert.ok(!/NaN|undefined/.test(JSON.stringify(r.steps)), '단계에 깨진 값이 있다');
  });

  test('2027년 1월 1일 이후 지급분 — 일반 인적용역 2.2% (소득세 2% + 지방소득세 0.2%)', () => {
    const w = withholdFreelance(3_000_000, '2027');
    assert.equal(w.incomeTax, 60_000); // 300만 × 2%
    assert.equal(w.localTax, 6_000); // 60,000 × 10%
    assert.equal(w.total, 66_000);
    assert.equal(w.net, 2_934_000);
    assert.equal(withholdFreelance(1_000_000, '2027').net, 978_000);
  });

  test('2027년 2.2% 역산 — 원하는 실수령액을 만족하는 가장 작은 세전 금액', () => {
    for (const target of [1_000_000, 2_934_000, 3_500_000]) {
      const gross = grossFromNet(target, '2027');
      assert.ok(withholdFreelance(gross, '2027').net >= target, `${target}: 실수령이 목표보다 적다`);
      assert.ok(withholdFreelance(gross - 1, '2027').net < target, `${target}: 더 작은 금액으로도 된다`);
      assert.ok(gross <= 3_100_000 + target, `${target}: 역산 금액이 너무 크다`);
    }
  });

  test('3.3% 유지 — 2026년 지급분과 2027년 예외 업종(의료보건·보험모집인·방문판매원·음료품 계약배달)', () => {
    assert.equal(withholdFreelance(3_000_000, '2026').total, 99_000);
    assert.equal(withholdFreelance(3_000_000, '2027-exempt').total, 99_000);
    assert.equal(freelanceWithholding('2027').incomeTaxRate, 0.02);
    assert.equal(freelanceWithholding('2027-exempt').incomeTaxRate, 0.03);
    assert.equal(freelanceWithholding('2026').incomeTaxRate, 0.03);
  });

  test('계산기 기본값은 2027년 2.2% — 세전 300만원이면 실수령 2,934,000원', () => {
    const r = freelancerTax.compute({
      mode: 'net',
      grossAmount: 3_000_000,
      annualIncome: 36_000_000,
      baseRatePct: 64.1,
      excessRatePct: 49.7,
      dependents: 1,
    });
    assert.equal(r.net, 2_934_000);
    assert.equal(r.total, 66_000);
    // 2027년 2.2% 기준 연 3,600만원은 기납부 792,000원
    assert.equal(r.annual.prepaid, 792_000);
    assert.ok(r.headline.some((h) => h.label.includes('2.2%')), '헤드라인에 2.2% 표시가 없다');
    assert.ok(!/NaN|undefined/.test(JSON.stringify(r.steps)), '단계에 깨진 값이 있다');
  });
});

describe('주휴수당 포함 알바 급여', () => {
  test('주 40시간 · 최저임금이면 209시간 2,156,880원 (최저임금 월환산액과 일치)', () => {
    const r = computePartTimePay({ hourlyWage: MINIMUM_WAGE.hourly, dailyHours: 8, weeklyDays: 5 });
    assert.equal(r.weeklyHours, 40);
    assert.equal(r.holidayHours, 8);
    assert.equal(r.weeklyPay, 495_360);
    assert.equal(r.monthlyHours, 209);
    assert.equal(r.monthlyPay, MINIMUM_WAGE.monthly);
  });

  test('주 20시간이면 주휴 4시간', () => {
    const r = computePartTimePay({ hourlyWage: 10_320, dailyHours: 4, weeklyDays: 5 });
    assert.equal(r.holidayHours, 4);
    assert.equal(r.weeklyHolidayPay, 41_280);
  });

  test('주 15시간 미만이면 주휴수당이 없다', () => {
    const r = computePartTimePay({ hourlyWage: 10_320, dailyHours: 4, weeklyDays: 3 }); // 12시간
    assert.equal(r.weeklyHours, 12);
    assert.equal(r.holidayHours, 0);
    assert.equal(r.weeklyHolidayPay, 0);
    assert.equal(r.holidayEligible, false);
  });

  test('주 15시간 경계: 15시간은 발생, 14시간은 미발생', () => {
    assert.ok(computePartTimePay({ hourlyWage: 10_320, dailyHours: 5, weeklyDays: 3 }).holidayHours > 0);
    assert.equal(computePartTimePay({ hourlyWage: 10_320, dailyHours: 7, weeklyDays: 2 }).holidayHours, 0);
  });

  test('주 40시간을 넘겨도 주휴시간은 8시간에서 멈춘다', () => {
    const r = computePartTimePay({ hourlyWage: 10_320, dailyHours: 8, weeklyDays: 6 });
    assert.equal(r.weeklyHours, 48);
    assert.equal(r.holidayHours, 8);
  });

  test('최저임금 미달이면 미달로 판정하고 부족액을 알려준다', () => {
    const r = computePartTimePay({ hourlyWage: 10_000, dailyHours: 8, weeklyDays: 5 });
    assert.equal(r.meetsMinimum, false);
    assert.equal(r.shortfallPerHour, MINIMUM_WAGE.hourly - 10_000);
  });

  test('공제 방식: 3.3%가 4대보험 약식보다 공제액이 적다', () => {
    const r = computePartTimePay({ hourlyWage: 10_320, dailyHours: 8, weeklyDays: 5 });
    assert.equal(r.options.none.amount, 0);
    assert.equal(r.options.none.net, r.monthlyPay);
    assert.equal(r.options.freelance.amount, Math.floor(r.monthlyPay * 0.03) + Math.floor(Math.floor(r.monthlyPay * 0.03) * 0.1));
    assert.ok(r.options.insurance.amount > r.options.freelance.amount);
    assert.ok(r.options.insurance.net < r.options.freelance.net);
  });

  test('선택한 공제 방식이 실수령액에 반영된다', () => {
    const r = computePartTimePay({ hourlyWage: 10_320, dailyHours: 4, weeklyDays: 5, deductionType: 'freelance' });
    assert.equal(r.deductionType, 'freelance');
    assert.equal(r.netPay, r.options.freelance.net);
  });

  test('시급이 0이면 모든 금액이 0 (깨진 값 없음)', () => {
    const r = computePartTimePay({ hourlyWage: 0, dailyHours: 8, weeklyDays: 5 });
    assert.equal(r.monthlyPay, 0);
    assert.equal(r.weeklyPay, 0);
    assert.equal(r.netPay, 0);
  });
});

describe('새 계산기 4종 페이지 빌드', () => {
  const DOCS = join(process.cwd(), 'docs');
  const built = existsSync(join(DOCS, 'index.html'));
  const slugs = ['pension-tax', 'brokerage-fee', 'freelancer-tax', 'part-time-pay'];

  test('site 목록에 4종이 등록돼 있다', () => {
    for (const slug of slugs) assert.ok(bySlug[slug], `${slug} 가 CALCULATORS 에 없다`);
  });

  test('페이지가 생성되고 대표 결과값과 근거를 담고 있다', { skip: built ? false : 'docs/ 가 없다' }, async () => {
    for (const slug of slugs) {
      const p = join(DOCS, slug, 'index.html');
      assert.ok(existsSync(p), `${slug} 페이지가 없다`);
      const html = await readFile(p, 'utf8');
      assert.ok(html.includes('stat primary'), `${slug} 에 대표 결과값이 없다`);
      assert.ok(html.includes(`rel="canonical" href="${SITE.baseUrl}/${slug}/"`), `${slug} canonical 이 틀렸다`);
      assert.ok(html.includes('이 계산에 쓴 근거'), `${slug} 에 근거 상자가 없다`);
      assert.ok(!/NaN|>undefined</.test(html), `${slug} 에 깨진 값이 있다`);
      assert.ok(!html.includes('[object Object]'), `${slug} 에 [object Object] 가 있다`);
    }
  });

  test('sitemap 과 llms.txt 에 4종이 들어 있다', { skip: built ? false : 'docs/ 가 없다' }, async () => {
    const xml = await readFile(join(DOCS, 'sitemap.xml'), 'utf8');
    const txt = await readFile(join(DOCS, 'llms.txt'), 'utf8');
    for (const slug of slugs) {
      assert.ok(xml.includes(`${SITE.baseUrl}/${slug}/`), `sitemap 에 ${slug} 가 없다`);
      assert.ok(txt.includes(`${SITE.baseUrl}/${slug}/`), `llms.txt 에 ${slug} 가 없다`);
    }
  });

  test('브라우저가 쓸 계산 모듈이 복사돼 있다', { skip: built ? false : 'docs/ 가 없다' }, () => {
    for (const slug of slugs) {
      assert.ok(existsSync(join(DOCS, 'js/calcs', `${slug}.js`)), `js/calcs/${slug}.js 가 없다`);
    }
    // part-time-pay 는 minimum-wage·four-insurance·freelancer-tax 를 가져다 쓴다
    assert.ok(existsSync(join(DOCS, 'js/calcs/freelancer-tax.js')), '의존 모듈이 복사되지 않았다');
  });

  test('페이지에 법령 근거 문구가 실제로 찍혀 있다', { skip: built ? false : 'docs/ 가 없다' }, async () => {
    const checks = {
      'pension-tax': '소득세법 제59조의3',
      'brokerage-fee': '공인중개사법 시행규칙',
      'freelancer-tax': '소득세법 제129조',
      'part-time-pay': '최저임금',
    };
    for (const [slug, needle] of Object.entries(checks)) {
      const html = await readFile(join(DOCS, slug, 'index.html'), 'utf8');
      assert.ok(html.includes(needle), `${slug} 에 "${needle}" 근거가 없다`);
    }
  });
});
