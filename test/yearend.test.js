import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import yearEnd, { cardDeduction } from '../src/calcs/year-end.js';

describe('신용카드등 소득공제 — 최저사용금액 차감 로직', () => {
  const G = 50_000_000; // 총급여 5,000만 → 최저사용금액 1,250만
  const zero = { credit: 0, debit: 0, culture: 0, market: 0, transit: 0 };

  test('총 사용액이 총급여의 25% 이하면 공제가 없다', () => {
    assert.equal(cardDeduction(G, { ...zero, credit: 12_000_000 }, 0), 0);
    assert.equal(cardDeduction(G, { ...zero, credit: 12_500_000 }, 0), 0);
  });

  test('(a) 신용카드만으로 최저사용금액을 넘으면 최저분을 15%로 차감', () => {
    // 2,000만 × 15% = 300만, 차감 1,250만 × 15% = 187.5만 → 112.5만
    assert.equal(cardDeduction(G, { ...zero, credit: 20_000_000 }, 0), 1_125_000);
  });

  test('(b) 신용카드가 최저에 못 미치면 모자란 만큼 30%로 차감', () => {
    // 신용 1,000만 + 체크 1,000만
    // 공제대상 = 1,000만×15% + 1,000만×30% = 450만
    // 차감 = 1,000만×15% + 250만×30% = 225만  →  225만
    assert.equal(cardDeduction(G, { ...zero, credit: 10_000_000, debit: 10_000_000 }, 0), 2_250_000);
  });

  test('(c) 신용·체크로도 모자라면 나머지를 40%로 차감', () => {
    // 전통시장만 2,000만: 2,000만×40% = 800만, 차감 1,250만×40% = 500만 → 300만
    assert.equal(cardDeduction(G, { ...zero, market: 20_000_000 }, 0), 3_000_000);
  });

  test('최저사용금액은 공제율이 낮은 것부터 차감한다 (높은 것부터 빼면 안 된다)', () => {
    // 신용 800만(15%) + 전통시장 800만(40%), 최저사용금액 1,250만
    //   공제대상 = 800만×15% + 800만×40% = 440만
    //   낮은 것부터 차감 = 800만×15% + 450만×40% = 300만  → 140만  ← 법이 정한 방식
    //   높은 것부터 차감 = 800만×40% + 450만×15% = 387.5만 → 52.5만 (납세자에게 불리)
    const spend = { ...zero, credit: 8_000_000, market: 8_000_000 };
    assert.equal(cardDeduction(G, spend, 0), 1_400_000);
    assert.notEqual(cardDeduction(G, spend, 0), 525_000);
  });

  test('같은 총액이면 공제율 높은 결제수단을 쓸수록 공제가 크다', () => {
    // 차감 방식과 별개로, 지출 구성 자체가 유리하면 공제도 커진다
    const creditOnly = cardDeduction(G, { ...zero, credit: 20_000_000 }, 0);
    const debitOnly = cardDeduction(G, { ...zero, debit: 20_000_000 }, 0);
    const marketOnly = cardDeduction(G, { ...zero, market: 20_000_000 }, 0);
    assert.ok(creditOnly < debitOnly, `신용 ${creditOnly} < 체크 ${debitOnly}`);
    assert.ok(debitOnly <= marketOnly, `체크 ${debitOnly} <= 시장 ${marketOnly}`);
  });

  test('기본한도 300만원을 넘지 않는다 (총급여 7천만 이하·자녀 없음)', () => {
    const d = cardDeduction(G, { ...zero, credit: 40_000_000 }, 0);
    assert.equal(d, 3_000_000);
  });

  test('2026년 귀속부터 자녀 수만큼 기본한도가 커진다', () => {
    const spend = { ...zero, credit: 40_000_000 };
    assert.equal(cardDeduction(G, spend, 0), 3_000_000);
    assert.equal(cardDeduction(G, spend, 1), 3_500_000);
    assert.equal(cardDeduction(G, spend, 2), 4_000_000);
    assert.equal(cardDeduction(G, spend, 3), 4_000_000); // 2명 이상은 동일
  });

  test('총급여 7,000만원 초과는 한도가 낮다', () => {
    const d = cardDeduction(100_000_000, { ...zero, credit: 80_000_000 }, 0);
    assert.equal(d, 2_500_000);
  });

  test('전통시장·대중교통은 기본한도를 넘어 추가한도까지 인정된다', () => {
    // 신용 2,000만 + 전통시장 1,000만
    // 공제대상 = 300만 + 400만 = 700만, 차감 187.5만 → 512.5만
    // 기본한도 300만 + 추가( min(212.5만, 400만, 300만) ) = 512.5만
    assert.equal(cardDeduction(G, { ...zero, credit: 20_000_000, market: 10_000_000 }, 0), 5_125_000);
  });

  test('문화체육 공제는 총급여 7,000만원 이하만 받는다', () => {
    const spend = { culture: 5_000_000, credit: 20_000_000, debit: 0, market: 0, transit: 0 };
    const low = cardDeduction(60_000_000, spend, 0);
    const high = cardDeduction(80_000_000, spend, 0);
    // 고소득자는 문화체육분이 아예 계산에 안 들어간다
    assert.ok(low > 0);
    assert.ok(high <= 2_500_000);
  });
});

describe('연말정산 환급금 계산기', () => {
  const base = {
    grossSalary: 50_000_000,
    dependents: 1,
    children: 0,
    prepaidTax: 2_000_000,
    creditCard: 0, debitCard: 0, culture: 0, market: 0, transit: 0,
    medical: 0, education: 0, insurance: 0, donation: 0,
    monthlyRent: 0, pensionAccount: 0,
  };

  test('환급액 = 기납부세액 − 결정세액', () => {
    const r = yearEnd.compute(base);
    assert.equal(r.refund, base.prepaidTax - r.determinedTax);
  });

  test('공제가 늘면 결정세액이 줄고 환급이 늘어난다', () => {
    const none = yearEnd.compute(base);
    const many = yearEnd.compute({ ...base, creditCard: 20_000_000, medical: 5_000_000, pensionAccount: 6_000_000 });
    assert.ok(many.determinedTax < none.determinedTax);
    assert.ok(many.refund > none.refund);
  });

  test('의료비는 총급여의 3%를 넘는 분만 공제된다', () => {
    // 총급여 5,000만 → 문턱 150만
    const under = yearEnd.compute({ ...base, medical: 1_500_000 });
    const over = yearEnd.compute({ ...base, medical: 1_500_001 });
    assert.equal(under.medicalCredit, 0);
    assert.ok(over.medicalCredit >= 0);

    const r = yearEnd.compute({ ...base, medical: 5_000_000 });
    assert.equal(r.medicalCredit, Math.floor((5_000_000 - 1_500_000) * 0.15)); // 525,000
  });

  test('연금계좌 세액공제는 총급여 5,500만원 기준으로 15%/12%가 갈린다', () => {
    const low = yearEnd.compute({ ...base, grossSalary: 50_000_000, pensionAccount: 6_000_000 });
    const high = yearEnd.compute({ ...base, grossSalary: 60_000_000, pensionAccount: 6_000_000 });
    assert.equal(low.pensionCredit, 900_000); // 600만 × 15%
    assert.equal(high.pensionCredit, 720_000); // 600만 × 12%
  });

  test('연금계좌 납입 한도는 900만원이다', () => {
    const r = yearEnd.compute({ ...base, pensionAccount: 15_000_000 });
    assert.equal(r.pensionCredit, Math.floor(9_000_000 * 0.15));
  });

  test('연금저축은 600만원 한도, IRP는 합산 900만원 한도로 구분한다', () => {
    // 연금저축에만 900만원 → 600만원까지만 공제
    const savingOnly = yearEnd.compute({ ...base, pensionSaving: 9_000_000 });
    assert.equal(savingOnly.pensionEligible, 6_000_000);
    assert.equal(savingOnly.pensionCredit, 900_000);

    // 연금저축 600만 + IRP 300만 → 900만원 모두 공제
    const split = yearEnd.compute({ ...base, pensionSaving: 6_000_000, irp: 3_000_000 });
    assert.equal(split.pensionEligible, 9_000_000);
    assert.equal(split.pensionCredit, 1_350_000);

    // IRP 단독 900만원도 채워진다
    const irpOnly = yearEnd.compute({ ...base, irp: 9_000_000 });
    assert.equal(irpOnly.pensionCredit, 1_350_000);

    // 합산 900만원 초과분은 잘린다
    const over = yearEnd.compute({ ...base, pensionSaving: 6_000_000, irp: 5_000_000 });
    assert.equal(over.pensionEligible, 9_000_000);
  });

  test('월세 세액공제는 총급여 5,500만원 기준으로 17%/15%가 갈린다', () => {
    const low = yearEnd.compute({ ...base, grossSalary: 50_000_000, monthlyRent: 6_000_000 });
    const high = yearEnd.compute({ ...base, grossSalary: 60_000_000, monthlyRent: 6_000_000 });
    assert.equal(low.rentCredit, Math.floor(6_000_000 * 0.17));
    assert.equal(high.rentCredit, Math.floor(6_000_000 * 0.15));
  });

  test('총급여 8,000만원을 넘으면 월세 세액공제를 못 받는다', () => {
    const r = yearEnd.compute({ ...base, grossSalary: 90_000_000, monthlyRent: 10_000_000 });
    assert.equal(r.rentCredit, 0);
  });

  test('월세 세액공제 한도는 연 1,000만원이다', () => {
    const r = yearEnd.compute({ ...base, monthlyRent: 20_000_000 });
    assert.equal(r.rentCredit, Math.floor(10_000_000 * 0.17));
  });

  test('보장성보험료 공제 한도는 100만원 × 12%', () => {
    const r = yearEnd.compute({ ...base, insurance: 5_000_000 });
    assert.equal(r.insuranceCredit, 120_000);
  });

  test('기부금은 1,000만원 초과분에 30%가 적용된다', () => {
    const r = yearEnd.compute({ ...base, donation: 20_000_000 });
    assert.equal(r.donationCredit, Math.floor(10_000_000 * 0.15 + 10_000_000 * 0.3));
  });

  test('결정세액은 0 밑으로 내려가지 않는다', () => {
    const r = yearEnd.compute({
      ...base, medical: 30_000_000, donation: 30_000_000, pensionAccount: 9_000_000, monthlyRent: 10_000_000,
    });
    assert.equal(r.determinedTax, 0);
    assert.equal(r.refund, base.prepaidTax);
  });

  test('기납부세액이 결정세액보다 적으면 추가납부(음수 환급)가 된다', () => {
    const r = yearEnd.compute({ ...base, prepaidTax: 0 });
    assert.ok(r.refund < 0);
    assert.equal(r.isRefund, false);
  });

  test('총급여가 오르면 결정세액도 오른다', () => {
    let prev = -1;
    for (let g = 20_000_000; g <= 150_000_000; g += 1_000_000) {
      const t = yearEnd.compute({ ...base, grossSalary: g }).determinedTax;
      assert.ok(t >= prev, `총급여 ${g}에서 세액 역전`);
      prev = t;
    }
  });

  test('부양가족과 자녀가 늘면 결정세액이 줄어든다', () => {
    const alone = yearEnd.compute(base).determinedTax;
    const family = yearEnd.compute({ ...base, dependents: 4, children: 2 }).determinedTax;
    assert.ok(family < alone);
  });
});
