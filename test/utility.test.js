import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import discount from '../src/calcs/discount.js';
import stockAverage from '../src/calcs/stock-average.js';
import vat from '../src/calcs/vat.js';

describe('할인율 계산기', () => {
  test('정가 5만원 · 30% 할인 → 할인액 15,000원, 판매가 35,000원', () => {
    const r = discount.compute({ mode: 'rate', original: 50_000, rate: 30, sale: 0, coupon: 0, extraRate: 0 });
    assert.equal(r.discountAmount, 15_000);
    assert.equal(r.finalPrice, 35_000);
  });

  test('정가와 판매가로 할인율을 역산한다', () => {
    const r = discount.compute({ mode: 'price', original: 50_000, sale: 35_000, rate: 0, coupon: 0, extraRate: 0 });
    assert.equal(r.effectiveRate, 0.3);
    assert.equal(r.discountAmount, 15_000);
  });

  test('중복 할인은 더하는 게 아니라 곱한다 (30% + 10% ≠ 40%)', () => {
    // 0.7 × 0.9 = 0.63 → 실질 할인 37%
    const r = discount.compute({ mode: 'rate', original: 100_000, rate: 30, extraRate: 10, sale: 0, coupon: 0 });
    assert.equal(r.finalPrice, 63_000);
    assert.equal(r.effectiveRate, 0.37);
  });

  test('정액 쿠폰은 비율 할인 뒤에 뺀다', () => {
    const r = discount.compute({ mode: 'rate', original: 50_000, rate: 20, coupon: 5_000, sale: 0, extraRate: 0 });
    assert.equal(r.finalPrice, 35_000); // 5만 × 0.8 = 4만 − 5천
  });

  test('할인이 정가를 넘어도 판매가가 음수가 되지 않는다', () => {
    const r = discount.compute({ mode: 'rate', original: 10_000, rate: 50, coupon: 90_000, sale: 0, extraRate: 0 });
    assert.equal(r.finalPrice, 0);
  });

  test('정가가 0이면 0으로 나누지 않는다', () => {
    const r = discount.compute({ mode: 'price', original: 0, sale: 0, rate: 0, coupon: 0, extraRate: 0 });
    assert.equal(r.effectiveRate, 0);
    assert.ok(Number.isFinite(r.finalPrice));
  });

  test('할인율 100%면 공짜다', () => {
    const r = discount.compute({ mode: 'rate', original: 50_000, rate: 100, sale: 0, coupon: 0, extraRate: 0 });
    assert.equal(r.finalPrice, 0);
    assert.equal(r.effectiveRate, 1);
  });
});

describe('주식 평단가·물타기 계산기', () => {
  test('100주 @10,000 + 100주 @8,000 → 평단 9,000원 / 200주', () => {
    const r = stockAverage.compute({
      heldQty: 100, heldPrice: 10_000, buyQty: 100, buyPrice: 8_000, targetAverage: 0,
    });
    assert.equal(r.totalQty, 200);
    assert.equal(r.newAverage, 9_000);
    assert.equal(r.totalCost, 1_800_000);
  });

  test('목표 평단가에 필요한 추가 매수 수량을 역산한다', () => {
    // 100주@10,000 보유, 현재가 8,000, 목표 평단 9,000 → 100주 더 사면 된다
    const r = stockAverage.compute({
      heldQty: 100, heldPrice: 10_000, buyQty: 0, buyPrice: 8_000, targetAverage: 9_000,
    });
    assert.equal(r.qtyForTarget, 100);
  });

  test('현재가보다 낮은 평단은 아무리 사도 못 만든다', () => {
    // 현재가 8,000인데 목표 평단 7,000 → 불가능
    const r = stockAverage.compute({
      heldQty: 100, heldPrice: 10_000, buyQty: 0, buyPrice: 8_000, targetAverage: 7_000,
    });
    assert.equal(r.qtyForTarget, null);
    assert.equal(r.targetImpossible, true);
  });

  test('평가손익과 수익률을 계산한다', () => {
    const r = stockAverage.compute({
      heldQty: 100, heldPrice: 10_000, buyQty: 100, buyPrice: 8_000, targetAverage: 0,
    });
    // 평단 9,000 · 현재가 8,000 → 200주 × −1,000 = −20만원
    assert.equal(r.profit, -200_000);
    assert.ok(Math.abs(r.profitRate - -1 / 9) < 1e-9);
  });

  test('추가 매수를 안 하면 평단이 그대로다', () => {
    const r = stockAverage.compute({
      heldQty: 100, heldPrice: 10_000, buyQty: 0, buyPrice: 8_000, targetAverage: 0,
    });
    assert.equal(r.newAverage, 10_000);
    assert.equal(r.totalQty, 100);
  });

  test('보유 수량이 0이면 추가 매수 가격이 곧 평단이다', () => {
    const r = stockAverage.compute({
      heldQty: 0, heldPrice: 0, buyQty: 50, buyPrice: 8_000, targetAverage: 0,
    });
    assert.equal(r.newAverage, 8_000);
  });

  test('아무것도 없으면 0으로 나누지 않는다', () => {
    const r = stockAverage.compute({ heldQty: 0, heldPrice: 0, buyQty: 0, buyPrice: 0, targetAverage: 0 });
    assert.equal(r.newAverage, 0);
    assert.ok(Number.isFinite(r.profit));
  });

  test('많이 살수록 평단이 현재가에 가까워진다', () => {
    let prev = Infinity;
    for (const qty of [10, 50, 100, 500, 1000, 10000]) {
      const avg = stockAverage.compute({
        heldQty: 100, heldPrice: 10_000, buyQty: qty, buyPrice: 8_000, targetAverage: 0,
      }).newAverage;
      assert.ok(avg < prev, `${qty}주에서 평단이 안 내려갔다`);
      assert.ok(avg > 8_000, '현재가 아래로는 내려갈 수 없다');
      prev = avg;
    }
  });
});

describe('부가가치세 계산기', () => {
  test('공급가액 100만원 → 부가세 10만원, 합계 110만원', () => {
    const r = vat.compute({ mode: 'supply', amount: 1_000_000 });
    assert.equal(r.supply, 1_000_000);
    assert.equal(r.vat, 100_000);
    assert.equal(r.total, 1_100_000);
  });

  test('합계 110만원에서 공급가액을 역산한다', () => {
    const r = vat.compute({ mode: 'total', amount: 1_100_000 });
    assert.equal(r.supply, 1_000_000);
    assert.equal(r.vat, 100_000);
    assert.equal(r.total, 1_100_000);
  });

  test('나누어떨어지지 않아도 공급가액 + 부가세 = 합계가 유지된다', () => {
    for (const amount of [10_000, 33_333, 1, 999_999, 12_345_678]) {
      const r = vat.compute({ mode: 'total', amount });
      assert.equal(r.supply + r.vat, amount, `합계 ${amount}에서 어긋남`);
    }
  });

  test('합계 1만원 → 공급가액 9,091원 / 부가세 909원', () => {
    const r = vat.compute({ mode: 'total', amount: 10_000 });
    assert.equal(r.supply, 9_091);
    assert.equal(r.vat, 909);
  });

  test('0원이면 전부 0원', () => {
    const r = vat.compute({ mode: 'supply', amount: 0 });
    assert.equal(r.vat, 0);
    assert.equal(r.total, 0);
  });

  test('음수는 0으로 막는다', () => {
    const r = vat.compute({ mode: 'supply', amount: -5000 });
    assert.equal(r.supply, 0);
    assert.equal(r.total, 0);
  });
});
