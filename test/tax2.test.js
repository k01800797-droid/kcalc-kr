import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import carTax from '../src/calcs/car-tax.js';
import inheritance from '../src/calcs/inheritance-tax.js';
import propertyTax from '../src/calcs/property-tax.js';

describe('자동차세 계산기 (지방세법 제127조)', () => {
  const base = { cc: 1999, business: false, carAge: 1, prepay: 'none', electric: false };

  test('비영업용 1,999cc — 배기량 전체에 200원 (누진 아님)', () => {
    const r = carTax.compute(base);
    assert.equal(r.baseTax, 399_800); // 1,999 × 200
  });

  test('지방교육세는 자동차세의 30%', () => {
    const r = carTax.compute(base);
    assert.equal(r.localEducationTax, 119_940);
    assert.equal(r.total, 519_740);
  });

  test('1,600cc 이하는 140원, 1,000cc 이하는 80원', () => {
    assert.equal(carTax.compute({ ...base, cc: 1600 }).baseTax, 224_000);
    assert.equal(carTax.compute({ ...base, cc: 1000 }).baseTax, 80_000);
  });

  test('차령 2년까지는 경감이 없다', () => {
    assert.equal(carTax.compute({ ...base, carAge: 2 }).baseTax, 399_800);
  });

  test('차령 3년부터 5%p씩 경감된다', () => {
    assert.equal(carTax.compute({ ...base, carAge: 3 }).baseTax, 379_810); // 5% 경감
    assert.equal(carTax.compute({ ...base, carAge: 5 }).baseTax, 339_830); // 15% 경감
  });

  test('차령 경감 상한은 50%이고 12년 이후로는 더 줄지 않는다', () => {
    assert.equal(carTax.compute({ ...base, carAge: 12 }).baseTax, 199_900);
    assert.equal(carTax.compute({ ...base, carAge: 30 }).baseTax, 199_900);
  });

  test('영업용은 cc당 단가가 다르고 지방교육세가 없다', () => {
    const r = carTax.compute({ ...base, cc: 2000, business: true });
    assert.equal(r.baseTax, 38_000); // 2,000 × 19
    assert.equal(r.localEducationTax, 0);
  });

  test('전기차는 배기량과 무관하게 정액 10만원 (+ 교육세 3만원)', () => {
    const r = carTax.compute({ ...base, electric: true });
    assert.equal(r.baseTax, 100_000);
    assert.equal(r.total, 130_000);
  });

  test('연납은 5%를 잔여기간에 일할 적용한다 — 1월 신청은 약 4.58%', () => {
    const r = carTax.compute({ ...base, prepay: 'jan' });
    // 399,800 × 334/365 × 5% = 18,292원
    assert.equal(r.prepayDiscount, 18_292);
    assert.equal(r.prepayTax, 381_508);
    const rate = r.prepayDiscount / r.baseTax;
    assert.ok(rate > 0.045 && rate < 0.046, `실효 할인율이 이상하다: ${(rate * 100).toFixed(3)}%`);
  });

  test('늦게 신청할수록 할인액이 줄어든다', () => {
    const jan = carTax.compute({ ...base, prepay: 'jan' }).prepayDiscount;
    const mar = carTax.compute({ ...base, prepay: 'mar' }).prepayDiscount;
    const jun = carTax.compute({ ...base, prepay: 'jun' }).prepayDiscount;
    const sep = carTax.compute({ ...base, prepay: 'sep' }).prepayDiscount;
    assert.ok(jan > mar && mar > jun && jun > sep && sep > 0);
  });

  test('연납을 안 하면 할인이 0이다', () => {
    assert.equal(carTax.compute(base).prepayDiscount, 0);
  });
});

describe('상속세 계산기 (상증세법, 유산세 방식)', () => {
  test('10억 상속 · 배우자 + 자녀 2명 → 공제 10억으로 세금 0원', () => {
    const r = inheritance.compute({
      estate: 1_000_000_000, hasSpouse: true, spouseInherited: 500_000_000,
      children: 2, financialAssets: 0, debts: 0, filedOnTime: true,
    });
    assert.equal(r.lumpSumDeduction, 500_000_000); // max(2억+1억, 5억)
    assert.equal(r.spouseDeduction, 500_000_000); // 최소보장
    assert.equal(r.taxBase, 0);
    assert.equal(r.finalTax, 0);
  });

  test('20억 상속 · 배우자 없음 · 자녀 2명 → 4억 2,680만원', () => {
    const r = inheritance.compute({
      estate: 2_000_000_000, hasSpouse: false, children: 2,
      financialAssets: 0, debts: 0, filedOnTime: true,
    });
    assert.equal(r.totalDeduction, 500_000_000);
    assert.equal(r.taxBase, 1_500_000_000);
    assert.equal(r.computedTax, 440_000_000); // 15억×40% − 1.6억
    assert.equal(r.filingCredit, 13_200_000); // 3%
    assert.equal(r.finalTax, 426_800_000);
  });

  test('일괄공제 5억보다 인적공제 합계가 크면 큰 쪽을 쓴다', () => {
    // 기초 2억 + 자녀 8명 × 5천만 = 4억 → 합계 6억 > 5억
    const r = inheritance.compute({ estate: 2_000_000_000, hasSpouse: false, children: 8 });
    assert.equal(r.lumpSumDeduction, 600_000_000);
  });

  test('공제가 상속재산보다 크면 과세표준은 0이고 음수가 되지 않는다', () => {
    const r = inheritance.compute({ estate: 300_000_000, hasSpouse: false, children: 1 });
    assert.equal(r.taxBase, 0);
    assert.equal(r.finalTax, 0);
  });

  test('금융재산상속공제: 2천만원 이하는 전액', () => {
    const r = inheritance.compute({ estate: 2_000_000_000, hasSpouse: false, children: 2, financialAssets: 10_000_000 });
    assert.equal(r.financialDeduction, 10_000_000);
  });

  test('금융재산상속공제: 2천만원 초과는 20%, 최소 2천만원 보장', () => {
    const a = inheritance.compute({ estate: 2_000_000_000, hasSpouse: false, children: 2, financialAssets: 300_000_000 });
    assert.equal(a.financialDeduction, 60_000_000); // 3억 × 20%
    const b = inheritance.compute({ estate: 2_000_000_000, hasSpouse: false, children: 2, financialAssets: 50_000_000 });
    assert.equal(b.financialDeduction, 20_000_000); // 5천만×20%=1천만 → 최소 2천만
  });

  test('금융재산상속공제 한도는 2억원이다', () => {
    const r = inheritance.compute({ estate: 5_000_000_000, hasSpouse: false, children: 2, financialAssets: 1_500_000_000 });
    assert.equal(r.financialDeduction, 200_000_000);
  });

  test('배우자공제 상한은 30억원이다', () => {
    const r = inheritance.compute({
      estate: 20_000_000_000, hasSpouse: true, spouseInherited: 10_000_000_000, children: 1,
    });
    assert.ok(r.spouseDeduction <= 3_000_000_000);
  });

  test('기한 내 신고하지 않으면 3% 공제가 없다', () => {
    const r = inheritance.compute({
      estate: 2_000_000_000, hasSpouse: false, children: 2, filedOnTime: false,
    });
    assert.equal(r.filingCredit, 0);
    assert.equal(r.finalTax, 440_000_000);
  });

  test('상속재산이 많을수록 세금도 많다', () => {
    const a = inheritance.compute({ estate: 2_000_000_000, hasSpouse: false, children: 2 }).finalTax;
    const b = inheritance.compute({ estate: 3_000_000_000, hasSpouse: false, children: 2 }).finalTax;
    assert.ok(b > a);
  });
});

describe('재산세 계산기 — 주택 (지방세법 제110·111조)', () => {
  test('공시가격 5억 · 1세대 1주택 · 도시지역', () => {
    const r = propertyTax.compute({ publishedPrice: 500_000_000, singleHome: true, urbanArea: true });
    assert.equal(r.fairRatio, 0.44); // 3억 초과 6억 이하
    assert.equal(r.taxBase, 220_000_000);
    assert.equal(r.baseTax, 260_000); // 특례세율 0.2% − 18만
    assert.equal(r.urbanTax, 308_000); // 과세표준 × 0.14%
    assert.equal(r.localEducationTax, 52_000); // 본세 × 20%
    assert.equal(r.total, 620_000);
  });

  test('지방교육세는 도시지역분을 포함하지 않는다', () => {
    // 흔한 버그: (본세 + 도시지역분) × 20% 로 계산하면 과다계산된다
    const r = propertyTax.compute({ publishedPrice: 500_000_000, singleHome: true, urbanArea: true });
    assert.equal(r.localEducationTax, Math.floor(r.baseTax * 0.2));
    assert.notEqual(r.localEducationTax, Math.floor((r.baseTax + r.urbanTax) * 0.2));
  });

  test('다주택자는 공정시장가액비율 60%에 표준세율', () => {
    const r = propertyTax.compute({ publishedPrice: 500_000_000, singleHome: false, urbanArea: true });
    assert.equal(r.fairRatio, 0.6);
    assert.equal(r.taxBase, 300_000_000);
    assert.equal(r.baseTax, 570_000); // 표준세율 0.25% − 18만
    assert.equal(r.total, 570_000 + 420_000 + 114_000);
  });

  test('1주택이어도 공시가격 9억을 넘으면 특례세율을 못 쓴다', () => {
    const r = propertyTax.compute({ publishedPrice: 1_000_000_000, singleHome: true, urbanArea: false });
    assert.equal(r.usedSpecialRate, false);
    assert.equal(r.fairRatio, 0.45);
    assert.equal(r.taxBase, 450_000_000);
    assert.equal(r.baseTax, 1_170_000); // 표준세율 0.4% − 63만
  });

  test('공시가격 9억 경계에서는 아직 특례세율을 쓴다', () => {
    assert.equal(propertyTax.compute({ publishedPrice: 900_000_000, singleHome: true }).usedSpecialRate, true);
    assert.equal(propertyTax.compute({ publishedPrice: 900_000_001, singleHome: true }).usedSpecialRate, false);
  });

  test('1주택 공정시장가액비율은 공시가격 구간별로 43/44/45%', () => {
    assert.equal(propertyTax.compute({ publishedPrice: 200_000_000, singleHome: true }).fairRatio, 0.43);
    assert.equal(propertyTax.compute({ publishedPrice: 500_000_000, singleHome: true }).fairRatio, 0.44);
    assert.equal(propertyTax.compute({ publishedPrice: 800_000_000, singleHome: true }).fairRatio, 0.45);
  });

  test('도시지역이 아니면 도시지역분이 붙지 않는다', () => {
    const r = propertyTax.compute({ publishedPrice: 500_000_000, singleHome: true, urbanArea: false });
    assert.equal(r.urbanTax, 0);
    assert.equal(r.total, r.baseTax + r.localEducationTax);
  });

  test('1주택 특례세율이 표준세율보다 항상 싸다', () => {
    for (const price of [200_000_000, 400_000_000, 600_000_000, 890_000_000]) {
      const single = propertyTax.compute({ publishedPrice: price, singleHome: true, urbanArea: true }).total;
      const multi = propertyTax.compute({ publishedPrice: price, singleHome: false, urbanArea: true }).total;
      assert.ok(single < multi, `공시가격 ${price}에서 1주택이 더 비싸다`);
    }
  });

  test('공시가격이 오르면 세금도 오른다 (구간 경계 역전 없음)', () => {
    let prev = -1;
    for (let p = 50_000_000; p <= 2_000_000_000; p += 10_000_000) {
      const t = propertyTax.compute({ publishedPrice: p, singleHome: false, urbanArea: true }).total;
      assert.ok(t >= prev, `공시가격 ${p}에서 세액 역전`);
      prev = t;
    }
  });
});
