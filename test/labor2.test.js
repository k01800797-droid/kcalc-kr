import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import overtime from '../src/calcs/overtime.js';
import reverseSalary from '../src/calcs/reverse-salary.js';
import { computeSalary } from '../src/calcs/salary.js';

describe('시간외수당 계산기 (근로기준법 제56조)', () => {
  // 월 통상임금 2,090,000원 ÷ 209시간 = 통상시급 정확히 10,000원
  const base = { monthlyOrdinaryWage: 2_090_000 };

  test('통상시급 = 월 통상임금 ÷ 209', () => {
    const r = overtime.compute({ ...base, overtimeHours: 0, nightHours: 0, holidayHours: 0, holidayOverHours: 0 });
    assert.equal(r.hourlyOrdinaryWage, 10_000);
  });

  test('연장근로는 통상임금의 1.5배', () => {
    const r = overtime.compute({ ...base, overtimeHours: 10, nightHours: 0, holidayHours: 0, holidayOverHours: 0 });
    assert.equal(r.overtimePay, 150_000);
  });

  test('야간근로는 가산분 0.5배만 더한다', () => {
    // 야간시간의 기본 임금은 이미 소정근로 또는 연장근로에 포함돼 있다
    const r = overtime.compute({ ...base, overtimeHours: 0, nightHours: 5, holidayHours: 0, holidayOverHours: 0 });
    assert.equal(r.nightPay, 25_000);
  });

  test('휴일근로 8시간 이내는 1.5배', () => {
    const r = overtime.compute({ ...base, overtimeHours: 0, nightHours: 0, holidayHours: 8, holidayOverHours: 0 });
    assert.equal(r.holidayPay, 120_000);
  });

  test('휴일근로 8시간 초과분은 2배', () => {
    const r = overtime.compute({ ...base, overtimeHours: 0, nightHours: 0, holidayHours: 0, holidayOverHours: 2 });
    assert.equal(r.holidayOverPay, 40_000);
  });

  test('모두 합산된다', () => {
    const r = overtime.compute({ ...base, overtimeHours: 10, nightHours: 5, holidayHours: 8, holidayOverHours: 2 });
    assert.equal(r.total, 150_000 + 25_000 + 120_000 + 40_000);
  });

  test('5인 미만 사업장은 가산수당 의무가 없다 (통상임금만)', () => {
    const r = overtime.compute({
      ...base, overtimeHours: 10, nightHours: 5, holidayHours: 8, holidayOverHours: 2, under5: true,
    });
    assert.equal(r.overtimePay, 100_000); // 1.0배
    assert.equal(r.nightPay, 0); // 가산분만 있는 항목이라 0
    assert.equal(r.holidayPay, 80_000); // 1.0배
    assert.equal(r.holidayOverPay, 20_000); // 1.0배
    assert.equal(r.total, 200_000);
  });

  test('5인 미만이면 총액이 반드시 5인 이상보다 적다', () => {
    const args = { ...base, overtimeHours: 10, nightHours: 5, holidayHours: 8, holidayOverHours: 2 };
    assert.ok(overtime.compute({ ...args, under5: true }).total < overtime.compute(args).total);
  });

  test('시간이 모두 0이면 수당도 0', () => {
    const r = overtime.compute({ ...base, overtimeHours: 0, nightHours: 0, holidayHours: 0, holidayOverHours: 0 });
    assert.equal(r.total, 0);
  });

  test('음수 시간은 0으로 막는다', () => {
    const r = overtime.compute({ ...base, overtimeHours: -5, nightHours: 0, holidayHours: 0, holidayOverHours: 0 });
    assert.equal(r.overtimePay, 0);
  });
});

describe('실수령액 역산 계산기 (목표 실수령액 → 필요 연봉)', () => {
  const opts = { nonTaxableMonthly: 200_000, dependents: 1 };

  test('역산한 연봉을 실수령액 계산기에 넣으면 목표를 채운다', () => {
    const target = 3_000_000;
    const r = reverseSalary.compute({ targetMonthlyNet: target, ...opts });
    const actual = computeSalary({ annualSalary: r.requiredAnnualSalary, ...opts }).monthlyNet;
    assert.ok(actual >= target, `목표 ${target} 인데 실제 ${actual}`);
  });

  test('찾은 연봉이 최소값이다 (1만원 낮추면 목표 미달)', () => {
    const target = 3_000_000;
    const r = reverseSalary.compute({ targetMonthlyNet: target, ...opts });
    const lower = computeSalary({ annualSalary: r.requiredAnnualSalary - 10_000, ...opts }).monthlyNet;
    assert.ok(lower < target, `1만원 낮춰도 목표를 채운다 — 최소값이 아니다 (${lower})`);
  });

  test('여러 목표값에서 왕복이 성립한다', () => {
    for (const target of [2_000_000, 2_500_000, 3_500_000, 5_000_000, 8_000_000, 15_000_000]) {
      const r = reverseSalary.compute({ targetMonthlyNet: target, ...opts });
      const actual = computeSalary({ annualSalary: r.requiredAnnualSalary, ...opts }).monthlyNet;
      assert.ok(actual >= target, `목표 ${target} 미달: ${actual}`);
      assert.ok(actual - target < 20_000, `목표 ${target} 대비 과다: ${actual}`);
    }
  });

  test('목표가 크면 필요 연봉도 크다', () => {
    const a = reverseSalary.compute({ targetMonthlyNet: 3_000_000, ...opts }).requiredAnnualSalary;
    const b = reverseSalary.compute({ targetMonthlyNet: 4_000_000, ...opts }).requiredAnnualSalary;
    assert.ok(b > a);
  });

  test('부양가족이 많으면 같은 실수령액에 필요한 연봉이 줄어든다', () => {
    const alone = reverseSalary.compute({ targetMonthlyNet: 4_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    const family = reverseSalary.compute({ targetMonthlyNet: 4_000_000, nonTaxableMonthly: 200_000, dependents: 4 });
    assert.ok(family.requiredAnnualSalary < alone.requiredAnnualSalary);
  });

  test('목표 0원이면 필요 연봉도 0원', () => {
    const r = reverseSalary.compute({ targetMonthlyNet: 0, ...opts });
    assert.equal(r.requiredAnnualSalary, 0);
  });

  test('세전 연봉과 실수령액의 차이(연간 총 공제액)를 알려준다', () => {
    const r = reverseSalary.compute({ targetMonthlyNet: 3_000_000, ...opts });
    assert.equal(r.annualDeduction, r.requiredAnnualSalary - r.detail.monthlyNet * 12);
    assert.ok(r.annualDeduction > 0);
  });
});
