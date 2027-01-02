import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import loan from '../src/calcs/loan.js';
import deposit from '../src/calcs/deposit.js';
import jeonse from '../src/calcs/jeonse.js';
import acqTax from '../src/calcs/acquisition-tax.js';
import giftTax from '../src/calcs/gift-tax.js';
import pyeong from '../src/calcs/pyeong.js';
import { COMMON_SIZES } from '../src/calcs/pyeong.js';

describe('대출 상환 계산기', () => {
  test('무이자 원리금균등: 120만원 12개월 -> 월 10만원, 이자 0원', () => {
    const r = loan.compute({ principal: 1_200_000, annualRate: 0, months: 12, method: 'equal-payment' });
    assert.equal(r.monthlyPayment, 100_000);
    assert.equal(r.totalInterest, 0);
    assert.equal(r.totalPayment, 1_200_000);
  });

  test('원리금균등 1억원 / 연 5% / 30년 -> 월 536,822원 (널리 쓰이는 기준값)', () => {
    const r = loan.compute({ principal: 100_000_000, annualRate: 0.05, months: 360, method: 'equal-payment' });
    assert.equal(r.monthlyPayment, 536_822);
  });

  for (const method of ['equal-payment', 'equal-principal', 'bullet']) {
    test(`[${method}] 상환 스케줄의 원금 합계가 대출원금과 정확히 일치한다`, () => {
      const r = loan.compute({ principal: 123_456_789, annualRate: 0.047, months: 84, method });
      const principalSum = r.schedule.reduce((acc, row) => acc + row.principal, 0);
      assert.equal(principalSum, 123_456_789);
    });

    test(`[${method}] 마지막 회차 후 잔액이 0원이다`, () => {
      const r = loan.compute({ principal: 123_456_789, annualRate: 0.047, months: 84, method });
      assert.equal(r.schedule.at(-1).balance, 0);
    });

    test(`[${method}] 총 상환액 = 원금 + 총이자`, () => {
      const r = loan.compute({ principal: 123_456_789, annualRate: 0.047, months: 84, method });
      assert.equal(r.totalPayment, 123_456_789 + r.totalInterest);
    });
  }

  test('총이자 크기: 원금균등 < 원리금균등 < 만기일시', () => {
    const args = { principal: 100_000_000, annualRate: 0.05, months: 120 };
    const ep = loan.compute({ ...args, method: 'equal-principal' }).totalInterest;
    const eq = loan.compute({ ...args, method: 'equal-payment' }).totalInterest;
    const bl = loan.compute({ ...args, method: 'bullet' }).totalInterest;
    assert.ok(ep < eq, `원금균등(${ep}) < 원리금균등(${eq}) 이어야 한다`);
    assert.ok(eq < bl, `원리금균등(${eq}) < 만기일시(${bl}) 이어야 한다`);
  });

  test('만기일시 총이자 = 원금 x 연이율 x 기간 (반올림 오차 이내)', () => {
    const r = loan.compute({ principal: 100_000_000, annualRate: 0.05, months: 12, method: 'bullet' });
    assert.ok(Math.abs(r.totalInterest - 5_000_000) <= 12, `실제: ${r.totalInterest}`);
  });

  test('원금균등은 첫 회차 납입액이 가장 크고 점점 줄어든다', () => {
    const r = loan.compute({ principal: 100_000_000, annualRate: 0.05, months: 60, method: 'equal-principal' });
    assert.ok(r.schedule[0].payment > r.schedule.at(-1).payment);
  });

  test('원리금균등은 매 회차 납입액이 (마지막 보정분을 빼면) 같다', () => {
    const r = loan.compute({ principal: 100_000_000, annualRate: 0.05, months: 60, method: 'equal-payment' });
    const payments = r.schedule.slice(0, -1).map((row) => row.payment);
    assert.equal(new Set(payments).size, 1);
  });
});

describe('예금·적금 이자 계산기 (이자소득세 15.4%)', () => {
  test('예금 1,000만원 / 연 3% / 12개월 단리 -> 이자 30만원, 세후 253,800원', () => {
    const r = deposit.compute({ type: 'deposit', amount: 10_000_000, annualRate: 0.03, months: 12, compounding: 'simple' });
    assert.equal(r.principal, 10_000_000);
    assert.equal(r.interest, 300_000);
    assert.equal(r.tax, 46_200); // 30만 x 15.4%
    assert.equal(r.netInterest, 253_800);
    assert.equal(r.maturityAmount, 10_253_800);
  });

  test('적금 월 100만원 / 연 3% / 12개월 단리 -> 이자 195,000원', () => {
    // 단리 적금 이자 = 월납입액 x 월이율 x n(n+1)/2 = 100만 x 0.0025 x 78
    const r = deposit.compute({ type: 'savings', amount: 1_000_000, annualRate: 0.03, months: 12, compounding: 'simple' });
    assert.equal(r.principal, 12_000_000);
    assert.equal(r.interest, 195_000);
    assert.equal(r.tax, 30_030);
    assert.equal(r.netInterest, 164_970);
  });

  test('복리 이자는 단리 이자보다 많다', () => {
    const args = { type: 'deposit', amount: 10_000_000, annualRate: 0.03, months: 36 };
    const simple = deposit.compute({ ...args, compounding: 'simple' }).interest;
    const compound = deposit.compute({ ...args, compounding: 'monthly' }).interest;
    assert.ok(compound > simple);
  });

  test('비과세 상품이면 세금이 0이고 이자가 그대로 남는다', () => {
    const r = deposit.compute({ type: 'deposit', amount: 10_000_000, annualRate: 0.03, months: 12, compounding: 'simple', taxFree: true });
    assert.equal(r.tax, 0);
    assert.equal(r.netInterest, r.interest);
  });

  test('만기금액 = 원금 + 세후이자', () => {
    const r = deposit.compute({ type: 'savings', amount: 500_000, annualRate: 0.04, months: 24, compounding: 'monthly' });
    assert.equal(r.maturityAmount, r.principal + r.netInterest);
  });
});

describe('전월세 전환 계산기 (주택임대차보호법 제7조의2)', () => {
  test('전세 3억 -> 보증금 1억으로 낮출 때, 전환율 5.5%면 월세 916,666원', () => {
    const r = jeonse.compute({ deposit: 300_000_000, newDeposit: 100_000_000, conversionRate: 0.055 });
    assert.equal(r.convertedAmount, 200_000_000);
    assert.equal(r.monthlyRent, 916_666);
  });

  test('보증금을 그대로 두면 월세는 0원', () => {
    const r = jeonse.compute({ deposit: 300_000_000, newDeposit: 300_000_000, conversionRate: 0.055 });
    assert.equal(r.monthlyRent, 0);
  });

  test('전환율이 높을수록 월세가 비싸진다', () => {
    const low = jeonse.compute({ deposit: 300_000_000, newDeposit: 100_000_000, conversionRate: 0.04 });
    const high = jeonse.compute({ deposit: 300_000_000, newDeposit: 100_000_000, conversionRate: 0.06 });
    assert.ok(high.monthlyRent > low.monthlyRent);
  });

  test('월세를 보증금으로 되돌리면 원래 전환액이 나온다 (역산 일관성)', () => {
    const r = jeonse.compute({ deposit: 300_000_000, newDeposit: 100_000_000, conversionRate: 0.055 });
    const back = jeonse.toDeposit(r.monthlyRent, 0.055);
    assert.ok(Math.abs(back - 200_000_000) < 1000, `역산 결과: ${back}`);
  });

  test('새 보증금이 기존 보증금보다 크면 전환액을 0으로 막는다', () => {
    const r = jeonse.compute({ deposit: 100_000_000, newDeposit: 300_000_000, conversionRate: 0.055 });
    assert.equal(r.monthlyRent, 0);
  });
});

describe('부동산 취득세 계산기 (지방세법 제11조)', () => {
  test('5억원 / 85㎡ 이하 / 1주택 -> 취득세 500만, 지방교육세 50만, 합계 550만', () => {
    const r = acqTax.compute({ price: 500_000_000, area: 84, homes: 1, regulated: false });
    assert.equal(r.rate, 0.01);
    assert.equal(r.acquisitionTax, 5_000_000);
    assert.equal(r.localEducationTax, 500_000);
    assert.equal(r.ruralTax, 0);
    assert.equal(r.total, 5_500_000);
  });

  test('7.5억원 / 85㎡ 이하 -> 세율 2%, 합계 1,650만원', () => {
    // 지방세법 산식: 7.5 x 2/3 - 3 = 2%
    const r = acqTax.compute({ price: 750_000_000, area: 84, homes: 1, regulated: false });
    assert.equal(r.rate, 0.02);
    assert.equal(r.acquisitionTax, 15_000_000);
    assert.equal(r.localEducationTax, 1_500_000);
    assert.equal(r.total, 16_500_000);
  });

  test('7.5억원 / 85㎡ 초과 -> 농어촌특별세 150만원이 붙어 1,800만원', () => {
    const r = acqTax.compute({ price: 750_000_000, area: 100, homes: 1, regulated: false });
    assert.equal(r.ruralTax, 1_500_000); // 7.5억 x 0.2%
    assert.equal(r.total, 18_000_000);
  });

  test('10억원 / 85㎡ 이하 -> 세율 3%, 합계 3,300만원', () => {
    const r = acqTax.compute({ price: 1_000_000_000, area: 84, homes: 1, regulated: false });
    assert.equal(r.rate, 0.03);
    assert.equal(r.total, 33_000_000);
  });

  test('6억원 경계는 1%, 9억원 경계는 3%', () => {
    assert.equal(acqTax.compute({ price: 600_000_000, area: 84, homes: 1 }).rate, 0.01);
    assert.equal(acqTax.compute({ price: 900_000_000, area: 84, homes: 1 }).rate, 0.03);
  });

  test('6억~9억 구간에서 세율이 매끄럽게 이어진다 (경계 급등 없음)', () => {
    const at = (p) => acqTax.compute({ price: p, area: 84, homes: 1 }).rate;
    assert.ok(Math.abs(at(600_000_000) - at(600_100_000)) < 0.0002);
    assert.ok(Math.abs(at(899_900_000) - at(900_000_000)) < 0.0002);
  });

  test('조정대상지역 2주택은 8% 중과', () => {
    const r = acqTax.compute({ price: 500_000_000, area: 84, homes: 2, regulated: true });
    assert.equal(r.rate, 0.08);
    assert.equal(r.acquisitionTax, 40_000_000);
  });

  test('3주택 이상은 조정대상지역이면 12%, 아니면 8%', () => {
    assert.equal(acqTax.compute({ price: 500_000_000, area: 84, homes: 3, regulated: true }).rate, 0.12);
    assert.equal(acqTax.compute({ price: 500_000_000, area: 84, homes: 3, regulated: false }).rate, 0.08);
  });
});

describe('증여세 계산기 (상속세 및 증여세법)', () => {
  test('성년 자녀가 부모에게 5억 증여받으면 7,760만원', () => {
    // 5억 - 공제 5천만 = 과세표준 4.5억 -> 20% - 1천만 = 8천만 -> 신고세액공제 3% = 240만
    const r = giftTax.compute({ amount: 500_000_000, relation: 'linealAscendant', isMinor: false });
    assert.equal(r.deduction, 50_000_000);
    assert.equal(r.taxBase, 450_000_000);
    assert.equal(r.computedTax, 80_000_000);
    assert.equal(r.filingCredit, 2_400_000);
    assert.equal(r.finalTax, 77_600_000);
  });

  test('배우자에게 6억 증여는 세금 0원 (공제 6억)', () => {
    const r = giftTax.compute({ amount: 600_000_000, relation: 'spouse' });
    assert.equal(r.taxBase, 0);
    assert.equal(r.finalTax, 0);
  });

  test('미성년 자녀 공제는 2천만원이다', () => {
    const r = giftTax.compute({ amount: 100_000_000, relation: 'linealAscendant', isMinor: true });
    assert.equal(r.deduction, 20_000_000);
    assert.equal(r.taxBase, 80_000_000);
    assert.equal(r.computedTax, 8_000_000); // 10%
    assert.equal(r.finalTax, 7_760_000);
  });

  test('10년 내 사전증여가 있으면 공제 한도가 그만큼 줄어든다', () => {
    const r = giftTax.compute({ amount: 100_000_000, relation: 'linealAscendant', isMinor: false, priorGifts: 30_000_000 });
    assert.equal(r.deduction, 20_000_000); // 5천만 - 이미 쓴 3천만
  });

  test('기한 내 신고하지 않으면 3% 신고세액공제가 없다', () => {
    const r = giftTax.compute({ amount: 500_000_000, relation: 'linealAscendant', filedOnTime: false });
    assert.equal(r.filingCredit, 0);
    assert.equal(r.finalTax, 80_000_000);
  });

  test('공제액 이하 증여는 세금이 0원이고 음수가 되지 않는다', () => {
    const r = giftTax.compute({ amount: 30_000_000, relation: 'linealAscendant' });
    assert.equal(r.taxBase, 0);
    assert.equal(r.finalTax, 0);
  });

  test('혼인·출산 공제 1억원이 일반 공제와 별도로 더해진다', () => {
    const r = giftTax.compute({ amount: 200_000_000, relation: 'linealAscendant', marriageOrBirth: true });
    assert.equal(r.deduction, 150_000_000); // 5천만 + 1억
    assert.equal(r.taxBase, 50_000_000);
  });
});

describe('평수 변환 계산기', () => {
  test('1평 = 400/121 = 약 3.3058㎡', () => {
    assert.equal(pyeong.compute({ value: 1, from: 'pyeong' }).sqm, 3.31);
  });

  test('84㎡ = 25.41평 (국민평형)', () => {
    assert.equal(pyeong.compute({ value: 84, from: 'sqm' }).pyeong, 25.41);
  });

  test('33평 = 109.09㎡', () => {
    assert.equal(pyeong.compute({ value: 33, from: 'pyeong' }).sqm, 109.09);
  });

  test('32평은 105.79㎡ — 84㎡ 전용(25.41평)과 같은 줄에 적지 않는다', () => {
    assert.equal(pyeong.compute({ value: 32, from: 'pyeong' }).sqm, 105.79);
    const row32 = COMMON_SIZES.find((s) => s.pyeong === 32);
    assert.ok(row32, '32평 행이 없다');
    assert.ok(!row32.label.includes('84㎡ 전용'), `32평 행에 오표기가 남아 있다: ${row32.label}`);
    assert.ok(row32.label.includes('105.79'), `32평 행에 105.79㎡ 안내가 없다: ${row32.label}`);
    assert.ok(
      COMMON_SIZES.some((s) => s.pyeong === 25.41 && s.label.includes('84㎡')),
      '전용 84㎡(25.41평) 행이 없다',
    );
  });

  test('변환을 왕복하면 원래 값으로 돌아온다', () => {
    const toSqm = pyeong.compute({ value: 25, from: 'pyeong' }).sqm;
    const back = pyeong.compute({ value: toSqm, from: 'sqm' }).pyeong;
    assert.ok(Math.abs(back - 25) < 0.01, `왕복 결과: ${back}`);
  });

  test('0이나 음수를 넣어도 깨지지 않는다', () => {
    assert.equal(pyeong.compute({ value: 0, from: 'sqm' }).pyeong, 0);
    assert.equal(pyeong.compute({ value: -5, from: 'sqm' }).pyeong, 0);
  });
});
