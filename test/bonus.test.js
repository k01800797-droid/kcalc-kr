import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import bonus from '../src/calcs/bonus.js';
import { computeSalary } from '../src/calcs/salary.js';

const base = { baseSalary: 50_000_000, bonusAmount: 30_000_000, nonTaxableMonthly: 200_000, dependents: 1 };

describe('성과급·상여금 실수령액 계산기', () => {
  test('성과급이 0이면 실수령 증가도 0이다', () => {
    const r = bonus.compute({ ...base, bonusAmount: 0 });
    assert.equal(r.bonusNet, 0);
    assert.equal(r.bonusDeduction, 0);
  });

  test('성과급 실수령액 = (성과급 포함 연 실수령) − (성과급 없을 때 연 실수령)', () => {
    const r = bonus.compute(base);
    const without = computeSalary({ annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    const withB = computeSalary({ annualSalary: 80_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.equal(r.bonusNet, withB.annualNet - without.annualNet);
  });

  test('성과급 실수령액은 항상 세전 성과급보다 적다', () => {
    for (const amount of [1_000_000, 10_000_000, 50_000_000, 200_000_000]) {
      const r = bonus.compute({ ...base, bonusAmount: amount });
      assert.ok(r.bonusNet < amount, `성과급 ${amount}에서 실수령이 세전보다 크다`);
      assert.ok(r.bonusNet > 0, `성과급 ${amount}에서 실수령이 0 이하다`);
    }
  });

  test('세전 성과급 = 실수령 + 공제', () => {
    const r = bonus.compute(base);
    assert.equal(r.bonusNet + r.bonusDeduction, base.bonusAmount);
  });

  test('성과급이 클수록 실수령도 크다 (역전 없음)', () => {
    let prev = -1;
    for (let amount = 0; amount <= 200_000_000; amount += 1_000_000) {
      const net = bonus.compute({ ...base, bonusAmount: amount }).bonusNet;
      assert.ok(net >= prev, `성과급 ${amount}에서 실수령 역전: ${prev} -> ${net}`);
      prev = net;
    }
  });

  test('성과급의 실효공제율은 평소 실효세율보다 높다 (한계세율 효과)', () => {
    const r = bonus.compute(base);
    // 이 계산기의 존재 이유. 성과급은 이미 쌓인 소득 위에 얹히므로 더 높은 세율 구간을 맞는다.
    assert.ok(
      r.bonusEffectiveRate > r.baseEffectiveRate,
      `성과급 공제율 ${r.bonusEffectiveRate} 가 평소 ${r.baseEffectiveRate} 보다 낮다`,
    );
  });

  test('기본 연봉이 높을수록 같은 성과급의 실수령이 적다', () => {
    const low = bonus.compute({ ...base, baseSalary: 30_000_000, bonusAmount: 20_000_000 }).bonusNet;
    const high = bonus.compute({ ...base, baseSalary: 150_000_000, bonusAmount: 20_000_000 }).bonusNet;
    assert.ok(high < low, `고연봉(${high}) 이 저연봉(${low}) 보다 많이 남는다`);
  });

  test('공제율이 0~70% 범위를 벗어나지 않는다', () => {
    for (const [salary, amount] of [[20_000_000, 5_000_000], [100_000_000, 100_000_000], [500_000_000, 300_000_000]]) {
      const r = bonus.compute({ ...base, baseSalary: salary, bonusAmount: amount });
      assert.ok(
        r.bonusEffectiveRate >= 0 && r.bonusEffectiveRate < 0.7,
        `연봉 ${salary} 성과급 ${amount} 공제율 이상: ${r.bonusEffectiveRate}`,
      );
    }
  });

  test('연봉 대비 비율로도 성과급을 넣을 수 있다', () => {
    const byAmount = bonus.compute({ ...base, mode: 'amount', bonusAmount: 25_000_000 });
    const byRate = bonus.compute({ ...base, mode: 'rate', bonusRate: 50 }); // 5,000만 × 50%
    assert.equal(byRate.bonusAmount, 25_000_000);
    assert.equal(byRate.bonusNet, byAmount.bonusNet);
  });

  test('국민연금 상한 위에서는 성과급에 국민연금이 더 붙지 않는다', () => {
    // 기준소득월액 상한 659만원 = 연 7,908만원. 그 위 성과급엔 국민연금 증가분이 없다.
    const r = bonus.compute({ ...base, baseSalary: 150_000_000, bonusAmount: 50_000_000 });
    assert.equal(r.pensionDelta, 0);
  });

  test('저연봉 구간에서는 성과급에 국민연금도 함께 늘어난다', () => {
    const r = bonus.compute({ ...base, baseSalary: 30_000_000, bonusAmount: 10_000_000 });
    assert.ok(r.pensionDelta > 0);
  });

  test('[문구 고정] 요약·FAQ 에 적은 숫자가 실제 계산과 일치한다', () => {
    // 설명문에 숫자를 박아두면 요율이 바뀔 때 조용히 낡는다.
    // 여기서 깨지면 bonus.js 의 summary/faq 문구도 함께 고쳐야 한다는 신호다.
    const r = bonus.compute({ baseSalary: 60_000_000, bonusAmount: 30_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.equal(Math.round(r.bonusNet / 10_000), 2165, '"2,165만원" 문구');
    assert.equal(Math.round(r.bonusDeduction / 10_000), 835, '"835만원" 문구');
    assert.equal((r.bonusEffectiveRate * 100).toFixed(1), '27.8', '"27.8%" 문구');
    assert.equal((r.baseEffectiveRate * 100).toFixed(1), '16.0', '"16.0%" 문구');

    const high = bonus.compute({ baseSalary: 100_000_000, bonusAmount: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.equal((high.bonusEffectiveRate * 100).toFixed(1), '37.7', '"37.7%" 문구');
  });

  test('음수 입력은 0으로 막는다', () => {
    const r = bonus.compute({ ...base, bonusAmount: -5_000_000 });
    assert.equal(r.bonusAmount, 0);
    assert.equal(r.bonusNet, 0);
  });

  test('적용 요율 2027 — 국민연금 10%·장기요양 13.90%·고용보험 2.0%로 실수령이 46,140원 줄어든다', () => {
    const r26 = bonus.compute({ baseSalary: 60_000_000, bonusAmount: 30_000_000, rateYear: '2026' });
    const r27 = bonus.compute({ baseSalary: 60_000_000, bonusAmount: 30_000_000, rateYear: '2027' });
    assert.equal(r26.rateYear, 2026);
    assert.equal(r27.rateYear, 2027);
    assert.equal(r26.bonusNet, 21_652_860);
    assert.equal(r27.bonusNet, 21_606_720);
    assert.equal(r26.bonusNet - r27.bonusNet, 46_140);
    // 고용보험은 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 1.8%→2.0%(근로자 1.0%)
    assert.equal(r27.employmentDelta, 30_000_000 * 0.01);
  });
});
