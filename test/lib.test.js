import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  progressiveTax,
  earnedIncomeDeduction,
  earnedIncomeTaxCredit,
} from '../src/lib/tax.js';
import { INCOME_TAX_BRACKETS, GIFT_TAX_BRACKETS } from '../src/data/rates.js';

describe('progressiveTax — 초과누진세율 (세액 = 과세표준 x 세율 - 누진공제)', () => {
  test('과세표준 0원이면 세액도 0원', () => {
    assert.equal(progressiveTax(0, INCOME_TAX_BRACKETS), 0);
  });

  test('음수 과세표준은 0원으로 막는다', () => {
    assert.equal(progressiveTax(-5_000_000, INCOME_TAX_BRACKETS), 0);
  });

  test('1구간: 1,000만원 -> 6% -> 60만원', () => {
    assert.equal(progressiveTax(10_000_000, INCOME_TAX_BRACKETS), 600_000);
  });

  test('1구간 상단 경계 1,400만원은 아직 6%', () => {
    assert.equal(progressiveTax(14_000_000, INCOME_TAX_BRACKETS), 840_000);
  });

  test('2구간: 3,000만원 -> 15% - 126만원 -> 324만원', () => {
    assert.equal(progressiveTax(30_000_000, INCOME_TAX_BRACKETS), 3_240_000);
  });

  test('3구간: 6,000만원 -> 24% - 576만원 -> 864만원', () => {
    assert.equal(progressiveTax(60_000_000, INCOME_TAX_BRACKETS), 8_640_000);
  });

  test('최고구간: 20억원 -> 45% - 6,594만원 -> 8억3,406만원', () => {
    assert.equal(progressiveTax(2_000_000_000, INCOME_TAX_BRACKETS), 834_060_000);
  });

  test('증여세 세율표에도 그대로 쓸 수 있다: 4.5억 -> 20% - 1천만 -> 8천만', () => {
    assert.equal(progressiveTax(450_000_000, GIFT_TAX_BRACKETS), 80_000_000);
  });

  test('구간 경계에서 세액이 역전되지 않는다 (누진공제가 맞게 들어갔는지)', () => {
    for (const b of INCOME_TAX_BRACKETS) {
      if (b.upTo === Infinity) continue;
      const below = progressiveTax(b.upTo, INCOME_TAX_BRACKETS);
      const above = progressiveTax(b.upTo + 1, INCOME_TAX_BRACKETS);
      assert.ok(above >= below, `경계 ${b.upTo}에서 세액 역전: ${below} -> ${above}`);
      // 1원 더 벌었다고 세금이 1원 넘게 뛰면 누진공제가 틀린 것이다.
      assert.ok(above - below < 1, `경계 ${b.upTo}에서 세액 점프: +${above - below}원`);
    }
  });
});

describe('earnedIncomeDeduction — 근로소득공제 (소득세법 제47조)', () => {
  test('500만원 이하는 전액의 70%', () => {
    assert.equal(earnedIncomeDeduction(4_000_000), 2_800_000);
  });

  test('1,000만원 -> 350만 + (1000만-500만)x40% = 550만', () => {
    assert.equal(earnedIncomeDeduction(10_000_000), 5_500_000);
  });

  test('4,000만원 -> 750만 + (4000만-1500만)x15% = 1,125만', () => {
    assert.equal(earnedIncomeDeduction(40_000_000), 11_250_000);
  });

  test('6,000만원 -> 1,200만 + (6000만-4500만)x5% = 1,275만', () => {
    assert.equal(earnedIncomeDeduction(60_000_000), 12_750_000);
  });

  test('2억원 -> 1,475만 + (2억-1억)x2% = 1,675만', () => {
    assert.equal(earnedIncomeDeduction(200_000_000), 16_750_000);
  });

  test('공제 한도 2,000만원을 넘지 않는다 (총급여 5억)', () => {
    assert.equal(earnedIncomeDeduction(500_000_000), 20_000_000);
  });

  test('공제액이 총급여를 넘지 않는다', () => {
    assert.ok(earnedIncomeDeduction(1_000_000) <= 1_000_000);
  });
});

describe('earnedIncomeTaxCredit — 근로소득세액공제 (소득세법 제59조)', () => {
  test('산출세액 130만원 이하는 55% 공제', () => {
    assert.equal(earnedIncomeTaxCredit(1_000_000, 30_000_000), 550_000);
  });

  test('총급여 3,300만원 이하 한도는 74만원', () => {
    // 산출세액 300만 -> 71.5만 + 170만x30% = 122.5만 -> 한도 74만
    assert.equal(earnedIncomeTaxCredit(3_000_000, 30_000_000), 740_000);
  });

  test('총급여 4,000만원 한도 = 74만 - (4000만-3300만)x0.008 = 68.4만', () => {
    assert.equal(earnedIncomeTaxCredit(5_000_000, 40_000_000), 684_000);
  });

  test('총급여 5,000만원은 계산상 60.4만이지만 최저보장 66만원이 적용된다', () => {
    assert.equal(earnedIncomeTaxCredit(5_000_000, 50_000_000), 660_000);
  });

  test('총급여 8,000만원은 최저보장 50만원', () => {
    assert.equal(earnedIncomeTaxCredit(10_000_000, 80_000_000), 500_000);
  });

  test('총급여 1억3천만원은 최저보장 20만원', () => {
    assert.equal(earnedIncomeTaxCredit(30_000_000, 130_000_000), 200_000);
  });

  test('산출세액이 0이면 공제도 0 (환급해주지 않는다)', () => {
    assert.equal(earnedIncomeTaxCredit(0, 30_000_000), 0);
  });

  test('공제액이 산출세액을 넘지 않는다', () => {
    assert.ok(earnedIncomeTaxCredit(100_000, 30_000_000) <= 100_000);
  });
});
