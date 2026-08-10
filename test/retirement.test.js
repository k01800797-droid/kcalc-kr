import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import retirementTax from '../src/calcs/retirement-tax.js';

describe('퇴직소득세 계산기 (소득세법 제48조·제55조)', () => {
  test('퇴직금 5,000만원 · 근속 10년 → 산출세액 68만원', () => {
    // 국세청 계산 흐름으로 손검산한 값
    const r = retirementTax.compute({ severancePay: 50_000_000, years: 10 });
    assert.equal(r.serviceYearDeduction, 15_000_000); // 500만 + 200만×5
    assert.equal(r.convertedSalary, 42_000_000); // (5,000만 − 1,500만) ÷ 10 × 12
    assert.equal(r.convertedDeduction, 28_400_000); // 800만 + (4,200만−800만)×60%
    assert.equal(r.taxBase, 13_600_000);
    assert.equal(r.convertedTax, 816_000); // 6% 구간
    assert.equal(r.incomeTax, 680_000); // 816,000 ÷ 12 × 10
    assert.equal(r.localTax, 68_000);
    assert.equal(r.totalTax, 748_000);
    assert.equal(r.netReceived, 49_252_000);
  });

  test('같은 금액이라도 근속이 짧으면 세금이 훨씬 많다', () => {
    // 근속연수로 나눈 뒤 12를 곱하므로, 근속이 짧으면 환산급여가 급등한다
    const short = retirementTax.compute({ severancePay: 50_000_000, years: 3 });
    const long = retirementTax.compute({ severancePay: 50_000_000, years: 10 });
    assert.equal(short.convertedSalary, 188_000_000); // (5,000만 − 300만) ÷ 3 × 12
    assert.ok(short.totalTax > long.totalTax * 5, `짧은 근속 세금이 너무 적다: ${short.totalTax}`);
  });

  test('근속연수공제 구간별 금액', () => {
    const d = (years) => retirementTax.compute({ severancePay: 100_000_000, years }).serviceYearDeduction;
    assert.equal(d(5), 5_000_000); // 100만 × 5
    assert.equal(d(10), 15_000_000); // 500만 + 200만×5
    assert.equal(d(20), 40_000_000); // 1,500만 + 250만×10
    assert.equal(d(30), 70_000_000); // 4,000만 + 300만×10
  });

  test('근속연수는 1년 미만 단수를 1년으로 올린다', () => {
    const a = retirementTax.compute({ severancePay: 30_000_000, years: 5.2 });
    const b = retirementTax.compute({ severancePay: 30_000_000, years: 6 });
    assert.equal(a.effectiveYears, 6);
    assert.equal(a.incomeTax, b.incomeTax);
  });

  test('환산급여공제 구간별 금액', () => {
    // 환산급여 800만원 이하는 전액 공제 → 과세표준 0
    const r = retirementTax.compute({ severancePay: 10_000_000, years: 10 });
    assert.equal(r.taxBase, 0);
    assert.equal(r.totalTax, 0);
  });

  test('퇴직금이 근속연수공제보다 적으면 세금이 0이다', () => {
    const r = retirementTax.compute({ severancePay: 5_000_000, years: 20 }); // 공제 4,000만
    assert.equal(r.taxBase, 0);
    assert.equal(r.totalTax, 0);
    assert.equal(r.netReceived, 5_000_000);
  });

  test('지방소득세는 소득세의 10%다', () => {
    const r = retirementTax.compute({ severancePay: 200_000_000, years: 15 });
    assert.equal(r.localTax, Math.floor(r.incomeTax * 0.1));
  });

  test('실수령액 = 퇴직금 − 총 세금', () => {
    const r = retirementTax.compute({ severancePay: 200_000_000, years: 15 });
    assert.equal(r.netReceived, 200_000_000 - r.totalTax);
  });

  test('퇴직금이 많을수록 세금도 많다', () => {
    let prev = -1;
    for (let pay = 10_000_000; pay <= 500_000_000; pay += 5_000_000) {
      const t = retirementTax.compute({ severancePay: pay, years: 10 }).totalTax;
      assert.ok(t >= prev, `퇴직금 ${pay}에서 세액 역전`);
      prev = t;
    }
  });

  test('근속이 길수록 세금이 줄어든다 (같은 퇴직금)', () => {
    let prev = Infinity;
    for (let y = 1; y <= 30; y += 1) {
      const t = retirementTax.compute({ severancePay: 100_000_000, years: y }).totalTax;
      assert.ok(t <= prev, `근속 ${y}년에서 세금이 늘었다: ${prev} -> ${t}`);
      prev = t;
    }
  });

  test('실효세율이 0~50% 범위를 벗어나지 않는다', () => {
    for (const [pay, years] of [[50_000_000, 1], [1_000_000_000, 3], [5_000_000_000, 40]]) {
      const r = retirementTax.compute({ severancePay: pay, years });
      assert.ok(r.effectiveRate >= 0 && r.effectiveRate < 0.5, `실효세율 이상: ${r.effectiveRate}`);
    }
  });
});
