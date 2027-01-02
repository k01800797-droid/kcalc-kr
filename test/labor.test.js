import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import fourIns from '../src/calcs/four-insurance.js';
import salary from '../src/calcs/salary.js';
import severance from '../src/calcs/severance.js';
import unemployment from '../src/calcs/unemployment.js';
import minWage from '../src/calcs/minimum-wage.js';
import annualLeave from '../src/calcs/annual-leave.js';
import * as RATES from '../src/data/rates.js';
import { employeePremiums } from '../src/calcs/four-insurance.js';

/** steps 배열에서 라벨로 값 하나를 꺼낸다. */
const stepValue = (result, label) => {
  const step = result.steps.find((s) => s.label === label);
  assert.ok(step, `steps 에 "${label}" 이 없다. 있는 것: ${result.steps.map((s) => s.label).join(', ')}`);
  return step.value;
};

describe('4대보험 계산기 (근로자 부담분, 원 단위 절사)', () => {
  test('보수월액 300만원 — 항목별 금액', () => {
    const r = fourIns.compute({ monthlyIncome: 3_000_000 });
    assert.equal(stepValue(r, '국민연금'), 142_500); // 300만 x 4.75%
    assert.equal(stepValue(r, '건강보험'), 107_850); // 300만 x 3.595%
    assert.equal(stepValue(r, '장기요양보험'), 14_171); // 건보료 x 13.14%
    assert.equal(stepValue(r, '고용보험'), 27_000); // 300만 x 0.9%
    assert.equal(r.total, 291_521);
  });

  test('국민연금은 기준소득월액 상한 659만원에서 멈춘다', () => {
    const r = fourIns.compute({ monthlyIncome: 20_000_000 });
    assert.equal(stepValue(r, '국민연금'), 313_025); // 659만 x 4.75%
  });

  test('국민연금은 기준소득월액 하한 41만원 아래로 내려가지 않는다', () => {
    const r = fourIns.compute({ monthlyIncome: 300_000 });
    assert.equal(stepValue(r, '국민연금'), 19_475); // 41만 x 4.75%
  });

  test('건강보험은 상한이 없어 소득에 비례해 계속 늘어난다', () => {
    const a = fourIns.compute({ monthlyIncome: 10_000_000 });
    const b = fourIns.compute({ monthlyIncome: 20_000_000 });
    assert.ok(stepValue(b, '건강보험') > stepValue(a, '건강보험'));
  });

  test('소득 0이면 국민연금만 하한액 기준으로 부과된다', () => {
    const r = fourIns.compute({ monthlyIncome: 0 });
    assert.equal(stepValue(r, '건강보험'), 0);
    assert.equal(stepValue(r, '고용보험'), 0);
  });
});

describe('연봉 실수령액 계산기 (연말정산 기준)', () => {
  test('실수령액 + 공제총액 = 세전 월급', () => {
    const r = salary.compute({ annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.equal(r.monthlyNet + r.monthlyDeductionTotal, r.monthlyGross);
  });

  test('연봉이 오르면 실수령액도 반드시 오른다 (구간 경계 포함 1만원 단위 전수)', () => {
    let prev = -1;
    for (let annual = 12_000_000; annual <= 200_000_000; annual += 10_000) {
      const net = salary.compute({ annualSalary: annual, nonTaxableMonthly: 200_000, dependents: 1 }).monthlyNet;
      assert.ok(net > prev, `연봉 ${annual.toLocaleString()}원에서 실수령액이 역전됐다: ${prev} -> ${net}`);
      prev = net;
    }
  });

  test('부양가족이 늘면 세금이 줄어든다', () => {
    const alone = salary.compute({ annualSalary: 60_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    const family = salary.compute({ annualSalary: 60_000_000, nonTaxableMonthly: 200_000, dependents: 4 });
    assert.ok(family.monthlyIncomeTax < alone.monthlyIncomeTax);
    assert.ok(family.monthlyNet > alone.monthlyNet);
  });

  test('비과세액은 4대보험·소득세 어느 쪽에도 잡히지 않는다', () => {
    const none = salary.compute({ annualSalary: 40_000_000, nonTaxableMonthly: 0, dependents: 1 });
    const meal = salary.compute({ annualSalary: 40_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.ok(meal.monthlyNet > none.monthlyNet, '비과세를 넣으면 실수령액이 늘어야 한다');
  });

  test('최저임금 수준(연 2,588만원)에서는 소득세가 거의 붙지 않는다', () => {
    const r = salary.compute({ annualSalary: 25_882_560, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.ok(r.monthlyIncomeTax < 30_000, `최저임금 수준 월 소득세가 과하다: ${r.monthlyIncomeTax}`);
  });

  test('지방소득세는 소득세의 10%다', () => {
    const r = salary.compute({ annualSalary: 70_000_000, nonTaxableMonthly: 200_000, dependents: 1 });
    assert.equal(r.annualLocalTax, Math.floor(r.annualIncomeTax * 0.1));
  });

  test('세금이 음수가 되지 않는다 (저소득 구간)', () => {
    const r = salary.compute({ annualSalary: 15_000_000, nonTaxableMonthly: 200_000, dependents: 5 });
    assert.ok(r.annualIncomeTax >= 0);
    assert.ok(r.monthlyNet > 0);
  });

  describe('자녀세액공제 (소득세법 제59조의2, 2026년 귀속)', () => {
    const at = (children) =>
      salary.compute({ annualSalary: 60_000_000, nonTaxableMonthly: 200_000, dependents: 2 + children, children });

    test('자녀가 없으면 공제도 없다', () => {
      assert.equal(at(0).childTaxCredit, 0);
    });

    test('1명 25만원, 2명 55만원 (2025년 귀속부터 인상된 금액)', () => {
      assert.equal(at(1).childTaxCredit, 250_000);
      assert.equal(at(2).childTaxCredit, 550_000);
    });

    test('3명부터는 55만원 + 초과 1명당 40만원', () => {
      assert.equal(at(3).childTaxCredit, 950_000);
      assert.equal(at(4).childTaxCredit, 1_350_000);
    });

    test('자녀가 늘면 세금이 줄어든다', () => {
      assert.ok(at(2).annualIncomeTax < at(1).annualIncomeTax);
      assert.ok(at(1).annualIncomeTax < at(0).annualIncomeTax);
    });

    test('세액공제가 산출세액보다 커도 세금이 음수가 되지 않는다', () => {
      const r = salary.compute({
        annualSalary: 26_000_000, nonTaxableMonthly: 200_000, dependents: 6, children: 4,
      });
      assert.ok(r.annualIncomeTax >= 0);
      assert.ok(r.annualLocalTax >= 0);
    });

    test('자녀를 넣어도 실수령액 단조성이 유지된다', () => {
      let prev = -1;
      for (let annual = 20_000_000; annual <= 120_000_000; annual += 100_000) {
        const net = salary.compute({
          annualSalary: annual, nonTaxableMonthly: 200_000, dependents: 4, children: 2,
        }).monthlyNet;
        assert.ok(net > prev, `연봉 ${annual}에서 역전: ${prev} -> ${net}`);
        prev = net;
      }
    });
  });
});

describe('2027년 요율 선택 (국민연금 10%·장기요양 13.90%·고용보험 2.0%)', () => {
  test('4대보험 2027년 — 보수월액 300만원이면 302,841원 (2026년 291,521원)', () => {
    const r26 = fourIns.compute({ monthlyIncome: 3_000_000, rateYear: '2026' });
    const r27 = fourIns.compute({ monthlyIncome: 3_000_000, rateYear: '2027' });
    assert.equal(r26.total, 291_521);
    assert.equal(r27.total, 302_841);
    assert.equal(stepValue(r27, '국민연금'), 150_000); // 300만 × 5%
    assert.equal(stepValue(r27, '건강보험'), 107_850); // 7.19% 동결
    assert.equal(stepValue(r27, '장기요양보험'), 14_991); // 107,850 × 13.90%
    assert.equal(stepValue(r27, '고용보험'), 30_000); // 300만 × 1.0% (대통령령 제37053호)
    assert.equal(r27.total - r26.total, 11_320);
  });

  test('2027년 1월 1일부터 고용보험은 1.0%(총 2.0%)다', () => {
    assert.equal(RATES.RATES_2027.employmentInsurance.employeeRate, 0.01);
    assert.equal(RATES.RATES_2027.employmentInsurance.totalRate, 0.02);
    assert.equal(RATES.EMPLOYMENT_INSURANCE.employeeRate, 0.009); // 2026년은 그대로
  });

  test('건강보험 보수월액보험료 상한 — 2027년 근로자 4,715,790원, 2026년 4,591,740원', () => {
    const r27 = employeePremiums(300_000_000, 2027);
    assert.equal(r27.health, 4_715_790);
    assert.equal(r27.healthCapped, true);
    assert.equal(r27.longTermCare, Math.floor(4_715_790 * 0.139)); // 상한이 걸린 건강보험료에 13.90%
    const r26 = employeePremiums(300_000_000, 2026);
    assert.equal(r26.health, 4_591_740);
    assert.equal(r26.healthCapped, true);
    // 상한 아래에서는 소득에 비례한다
    assert.equal(employeePremiums(10_000_000, 2027).health, 359_500);
    assert.equal(employeePremiums(10_000_000, 2027).healthCapped, false);
  });

  test('2027년 국민연금 상한(659만원)에서 근로자 부담은 월 329,500원', () => {
    const r = fourIns.compute({ monthlyIncome: 20_000_000, rateYear: '2027' });
    assert.equal(stepValue(r, '국민연금'), 329_500); // 659만 × 5%
  });

  test('연봉 실수령액 2027년 — 5,000만원·식대 20만원·본인 1명이면 월 3,553,145원', () => {
    const r26 = salary.compute({ annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1, rateYear: '2026' });
    const r27 = salary.compute({ annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1, rateYear: '2027' });
    assert.equal(r26.monthlyNet, 3_565_643);
    assert.equal(r27.monthlyNet, 3_553_145);
    assert.equal(r26.monthlyNet - r27.monthlyNet, 12_498);
    assert.equal(r27.rateYear, 2027);
    assert.equal(r27.insurance.pension, 198_333); // 보수월액 3,966,666 × 5%
    assert.equal(r27.insurance.health, 142_601);
    assert.equal(r27.insurance.longTermCare, 19_821); // 142,601 × 13.90%
    assert.equal(r27.insurance.employment, 39_666); // 3,966,666 × 1.0%
  });

  test('2027년 요율에서도 연봉이 오르면 실수령액이 오른다 (단조성)', () => {
    let prev = -1;
    for (let annual = 20_000_000; annual <= 150_000_000; annual += 1_000_000) {
      const net = salary.compute({ annualSalary: annual, nonTaxableMonthly: 200_000, dependents: 1, rateYear: '2027' }).monthlyNet;
      assert.ok(net > prev, `2027년 연봉 ${annual}에서 역전: ${prev} -> ${net}`);
      prev = net;
    }
  });

  test('연도를 지정하지 않으면 2026년 요율로 계산한다 (기존 호출부 호환)', () => {
    assert.equal(salary.compute({ annualSalary: 50_000_000 }).rateYear, 2026);
    assert.equal(fourIns.compute({ monthlyIncome: 3_000_000 }).total, 291_521);
  });
});

describe('퇴직금 계산기 (근로자퇴직급여 보장법 제8조)', () => {
  test('3개월 임금 900만원 / 92일, 재직 1095일(3년) -> 880만원대', () => {
    const r = severance.compute({
      wageLast3Months: 9_000_000,
      daysInPeriod: 92,
      daysWorked: 1095,
      annualBonus: 0,
      annualLeaveAllowance: 0,
    });
    // 평균임금 9,000,000/92 = 97,826.086원 -> x30일 x(1095/365) = 8,804,347원
    assert.equal(r.averageDailyWage, 97_826.08695652174);
    assert.equal(r.severancePay, 8_804_347);
  });

  test('재직 1년 미만이면 퇴직금 지급 대상이 아니다', () => {
    const r = severance.compute({
      wageLast3Months: 9_000_000,
      daysInPeriod: 92,
      daysWorked: 300,
    });
    assert.equal(r.eligible, false);
    assert.equal(r.severancePay, 0);
  });

  test('연간 상여금은 3/12만 평균임금에 더해진다', () => {
    const without = severance.compute({ wageLast3Months: 9_000_000, daysInPeriod: 92, daysWorked: 1095 });
    const withBonus = severance.compute({
      wageLast3Months: 9_000_000,
      daysInPeriod: 92,
      daysWorked: 1095,
      annualBonus: 4_000_000,
    });
    // 400만 x 3/12 = 100만원이 3개월 임금총액에 더해진다
    assert.ok(withBonus.severancePay > without.severancePay);
    assert.equal(withBonus.wageBase, 10_000_000);
  });

  test('재직일수가 길수록 퇴직금이 많다', () => {
    const a = severance.compute({ wageLast3Months: 9_000_000, daysInPeriod: 92, daysWorked: 730 });
    const b = severance.compute({ wageLast3Months: 9_000_000, daysInPeriod: 92, daysWorked: 1460 });
    assert.ok(b.severancePay > a.severancePay);
  });
});

describe('실업급여 계산기 (고용보험법)', () => {
  test('평균임금이 낮으면 하한액 66,048원이 보장된다', () => {
    const r = unemployment.compute({ dailyAverageWage: 100_000, age: 35, insuredYears: 4 });
    assert.equal(r.dailyBenefit, 66_048); // 10만 x 60% = 6만 -> 하한 적용
  });

  test('평균임금이 높아도 상한액 68,100원을 넘지 않는다', () => {
    const r = unemployment.compute({ dailyAverageWage: 300_000, age: 35, insuredYears: 4 });
    assert.equal(r.dailyBenefit, 68_100);
  });

  test('상·하한 사이에서는 평균임금의 60%가 그대로 적용된다', () => {
    const r = unemployment.compute({ dailyAverageWage: 112_000, age: 35, insuredYears: 4 });
    assert.equal(r.dailyBenefit, 67_200);
  });

  test('소정급여일수: 50세 미만 / 가입 4년 -> 180일', () => {
    const r = unemployment.compute({ dailyAverageWage: 112_000, age: 35, insuredYears: 4 });
    assert.equal(r.benefitDays, 180);
    assert.equal(r.totalBenefit, 67_200 * 180);
  });

  test('소정급여일수: 50세 이상 / 가입 10년 이상 -> 270일 (최대)', () => {
    const r = unemployment.compute({ dailyAverageWage: 112_000, age: 55, insuredYears: 12 });
    assert.equal(r.benefitDays, 270);
  });

  test('소정급여일수: 가입 1년 미만은 나이와 무관하게 120일', () => {
    assert.equal(unemployment.compute({ dailyAverageWage: 112_000, age: 30, insuredYears: 0.5 }).benefitDays, 120);
    assert.equal(unemployment.compute({ dailyAverageWage: 112_000, age: 60, insuredYears: 0.5 }).benefitDays, 120);
  });

  test('2027년 1월 1일 이후 이직자 — 하한 68,480원 · 상한 약 70,568원 (대통령령 제37052호)', () => {
    const low = unemployment.compute({ dailyAverageWage: 100_000, age: 35, insuredYears: 4, quitYear: '2027' });
    assert.equal(low.dailyBenefit, 68_480); // 10,700 × 8 × 80%
    assert.equal(low.hitFloor, true);
    const high = unemployment.compute({ dailyAverageWage: 300_000, age: 35, insuredYears: 4, quitYear: '2027' });
    assert.equal(high.dailyBenefit, 70_568); // 117,614.4 × 60% = 70,568.64 → 원 단위 절사
    assert.equal(high.hitCeiling, true);
    const mid = unemployment.compute({ dailyAverageWage: 115_000, age: 35, insuredYears: 4, quitYear: '2027' });
    assert.equal(mid.dailyBenefit, 69_000); // 상·하한 사이
    assert.equal(unemployment.compute({ dailyAverageWage: 100_000, age: 35, insuredYears: 4 }).dailyBenefit, 66_048); // 기본값은 2026년 기준
  });
});

describe('최저임금·주휴수당 계산기', () => {
  test('2026년 최저임금 시급 10,320원 / 주 40시간 -> 월 209시간 2,156,880원', () => {
    const r = minWage.compute({ hourlyWage: 10_320, weeklyHours: 40 });
    assert.equal(r.monthlyHours, 209);
    assert.equal(r.monthlyPay, 2_156_880);
  });

  test('주 40시간이면 주휴수당은 8시간분', () => {
    const r = minWage.compute({ hourlyWage: 10_320, weeklyHours: 40 });
    assert.equal(r.weeklyHolidayHours, 8);
    assert.equal(r.weeklyHolidayPay, 82_560);
    assert.equal(r.weeklyPay, 40 * 10_320 + 82_560);
  });

  test('주 15시간이면 주휴수당은 비례해서 3시간분', () => {
    const r = minWage.compute({ hourlyWage: 10_320, weeklyHours: 15 });
    assert.equal(r.weeklyHolidayHours, 3); // 15/40 x 8
    assert.equal(r.weeklyHolidayPay, 30_960);
  });

  test('주 15시간 미만이면 주휴수당이 없다', () => {
    const r = minWage.compute({ hourlyWage: 10_320, weeklyHours: 14 });
    assert.equal(r.weeklyHolidayHours, 0);
    assert.equal(r.weeklyHolidayPay, 0);
  });

  test('주 52시간을 넣어도 주휴수당은 40시간분(8시간)을 넘지 않는다', () => {
    const r = minWage.compute({ hourlyWage: 10_320, weeklyHours: 52 });
    assert.equal(r.weeklyHolidayHours, 8);
  });

  test('최저임금 미달이면 미달로 판정하고 부족액을 알려준다', () => {
    const r = minWage.compute({ hourlyWage: 9_000, weeklyHours: 40 });
    assert.equal(r.meetsMinimum, false);
    assert.equal(r.shortfallPerHour, 1_320);
  });

  test('최저임금 이상이면 충족으로 판정한다', () => {
    const r = minWage.compute({ hourlyWage: 12_000, weeklyHours: 40 });
    assert.equal(r.meetsMinimum, true);
    assert.equal(r.shortfallPerHour, 0);
  });
});

describe('연차수당 계산기 (근로기준법 제60조)', () => {
  test('1일 통상임금 = 월 통상임금 / 209 x 8', () => {
    const r = annualLeave.compute({ monthlyOrdinaryWage: 3_000_000, unusedDays: 5 });
    assert.equal(r.hourlyOrdinaryWage, 14_354); // 300만 / 209
    assert.equal(r.dailyOrdinaryWage, 114_832); // x 8
    assert.equal(r.allowance, 574_160); // x 5일
  });

  test('발생 연차: 1년 이상 3년 미만은 15일', () => {
    assert.equal(annualLeave.accruedDays(1), 15);
    assert.equal(annualLeave.accruedDays(2), 15);
  });

  test('발생 연차: 3년차부터 2년마다 1일씩 가산된다', () => {
    assert.equal(annualLeave.accruedDays(3), 16);
    assert.equal(annualLeave.accruedDays(5), 17);
    assert.equal(annualLeave.accruedDays(7), 18);
  });

  test('발생 연차 상한은 25일이다', () => {
    assert.equal(annualLeave.accruedDays(21), 25);
    assert.equal(annualLeave.accruedDays(40), 25);
  });

  test('1년 미만은 개근한 달마다 1일씩, 최대 11일', () => {
    assert.equal(annualLeave.accruedDays(0), 11);
  });

  test('미사용 일수가 0이면 수당도 0', () => {
    const r = annualLeave.compute({ monthlyOrdinaryWage: 3_000_000, unusedDays: 0 });
    assert.equal(r.allowance, 0);
  });
});
