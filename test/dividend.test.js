/**
 * 배당금 실수령액 · 금융소득종합과세 계산기 검증.
 *
 * 검증 방식은 사이트의 다른 테스트와 같다.
 *  ① 손으로 검산할 수 있는 값 (원천징수 15.4%, 분리과세 구간)
 *  ② 법령 구조에서 나오는 불변식 (2,000만원 초과 시 전액 합산, 세액 ≥ 비교산출세액,
 *     배당세액공제 ≤ 배당가산)
 *  ③ 단조성 (배당이 늘면 세후도 는다, 목표 배당이 늘면 필요원금도 는다)
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import calc, { evaluateDividend, solveForMonthlyTarget, withholdingOf } from '../src/calcs/dividend.js';
import { DIVIDEND_TAX } from '../src/data/rates.js';

const base = { interest: 0, otherIncome: 60_000_000, dependents: 1 };

describe('배당 원천징수', () => {
  test('1,000만원 배당의 원천징수는 154만원 (소득세 140만 + 지방 14만)', () => {
    const w = withholdingOf(10_000_000);
    assert.equal(w.income, 1_400_000);
    assert.equal(w.local, 140_000);
    assert.equal(w.total, 1_540_000);
  });

  test('2,000만원 이하 국내 배당만 있으면 원천징수로 종결된다', () => {
    const r = evaluateDividend({ ...base, domestic: 10_000_000 });
    assert.equal(r.kind, 'separate');
    assert.equal(r.additional, 0);
    assert.equal(r.netDividend, 8_460_000);
    assert.equal(r.effectiveRate.toFixed(4), '0.1540');
  });
});

describe('금융소득 종합과세 판정', () => {
  test('이자·배당 합계 2,000만원은 종합과세 대상이 아니다', () => {
    const r = evaluateDividend({ ...base, domestic: 20_000_000 });
    assert.equal(r.kind, 'separate');
    assert.equal(r.financial, 20_000_000);
  });

  test('1원이라도 넘으면 금융소득 전액이 합산된다 (초과분만 아니다)', () => {
    const r = evaluateDividend({ ...base, domestic: 20_000_001 });
    assert.equal(r.kind, 'comprehensive');
    assert.equal(r.financial, 20_000_001);
    // 합산 과세표준에 금융소득 전액이 들어간다
    assert.ok(r.combinedBase >= r.salaryTaxBase + 20_000_001);
  });

  test('이자가 먼저 2,000만원을 채우고 남은 국내 배당만 배당가산 대상이다', () => {
    const r = evaluateDividend({ ...base, domestic: 15_000_000, interest: 10_000_000 });
    assert.equal(r.financial, 25_000_000);
    assert.equal(r.over, 5_000_000);
    assert.equal(r.domesticOver, 5_000_000);
    assert.equal(r.grossUp, 500_000);
  });

  test('해외 배당은 국내 원천징수가 없어 2,000만원 이하라도 합산된다', () => {
    const r = evaluateDividend({ ...base, domestic: 0, foreign: 5_000_000, foreignRate: 0.15 });
    assert.equal(r.kind, 'foreign-only');
    assert.equal(r.domesticWithholding.total, 0);
    assert.equal(r.foreignWithholding, 750_000);
    assert.ok(r.combinedBase > r.salaryTaxBase, '합산 과세표준에 해외 배당이 들어가야 한다');
  });

  test('해외 배당이 없고 2,000만원 이하면 신고할 것이 없다', () => {
    const r = evaluateDividend({ ...base, domestic: 5_000_000, foreign: 0 });
    assert.equal(r.kind, 'separate');
    assert.equal(r.additional, 0);
  });
});

describe('비교과세와 배당세액공제', () => {
  test('산출세액은 계산 A와 B 중 큰 값이다', () => {
    for (const domestic of [21_000_000, 30_000_000, 60_000_000, 200_000_000]) {
      for (const otherIncome of [0, 60_000_000, 120_000_000]) {
        const r = evaluateDividend({ ...base, otherIncome, domestic });
        assert.ok(r.incomeTax >= Math.min(r.a, r.b) - 1e-6, 'A·B 중 큰 값보다 작을 수 없다');
        assert.ok(r.credit <= r.grossUp, '배당세액공제는 배당가산을 넘을 수 없다');
        assert.ok(r.credit <= Math.max(0, r.a - r.b), '공제 한도는 A−B');
      }
    }
  });

  test('배당가산이 붙어도 세액은 비교산출세액 아래로 내려가지 않는다', () => {
    for (const domestic of [21_000_000, 50_000_000, 300_000_000]) {
      const r = evaluateDividend({ ...base, domestic });
      assert.ok(r.incomeTax >= r.b, '소득세법 제15조 — 배당세액공제 후에도 B 이상');
    }
  });

  test('배당가산 대상이 없으면 배당세액공제도 0이다', () => {
    const r = evaluateDividend({ ...base, domestic: 0, foreign: 30_000_000, foreignRate: 0.15 });
    assert.equal(r.grossUp, 0);
    assert.equal(r.credit, 0);
  });
});

describe('고배당기업 분리과세', () => {
  test('3,000만원 분리과세는 14% 2,000만 + 20% 1,000만 = 480만원', () => {
    const r = evaluateDividend({ ...base, domestic: 0, separateAmount: 30_000_000 });
    assert.equal(r.separateTax, 4_800_000);
    assert.equal(r.separateLocalTax, 480_000);
    assert.equal(r.separateTotal, 5_280_000);
  });

  test('분리과세분은 금융소득 합계에서 빠진다', () => {
    const r = evaluateDividend({ ...base, domestic: 15_000_000, separateAmount: 30_000_000 });
    assert.equal(r.financial, 15_000_000);
    assert.equal(r.kind, 'separate');
  });

  test('분리과세와 종합과세 중 유리한 쪽을 고른다 — 다른 소득이 없으면 종합과세가 낫다', () => {
    const r = calc.compute({
      domestic: 0,
      foreign: 0,
      foreignRate: 0.15,
      interest: 0,
      otherIncome: 0,
      dependents: 1,
      separateAmount: 30_000_000,
      targetMonthly: 1_000_000,
      dividendYield: 0.035,
    });
    assert.ok(r.separateCompare, '비교 결과가 있어야 한다');
    assert.equal(r.separateCompare.better, 'comprehensive');
    // 분리과세 528만 vs 종합과세 462만 (15.4%) — diff 는 종합과세로 냈을 때와의 차액
    assert.equal(r.separateCompare.diff, -660_000);
  });

  test('세율 구간 경계 — 3억원은 20%, 그 위는 25%', () => {    const a = evaluateDividend({ separateAmount: 300_000_000, otherIncome: 0 });
    const b = evaluateDividend({ separateAmount: 301_000_000, otherIncome: 0 });
    // 2,000만×14% + 2.8억×20% = 280만 + 5,600만
    assert.equal(a.separateTax, 58_800_000);
    // 넘는 100만원에만 25%가 붙는다
    assert.equal(b.separateTax, 59_050_000);
  });
});

describe('세후 수령액과 실효세율', () => {
  test('세후 = 세전 − 모든 세금 (원천징수 + 현지 + 추가납부)', () => {
    for (const v of [
      { domestic: 10_000_000 },
      { domestic: 30_000_000 },
      { domestic: 20_000_000, foreign: 10_000_000, foreignRate: 0.15 },
      { domestic: 30_000_000, separateAmount: 5_000_000 },
    ]) {
      const r = evaluateDividend({ ...base, ...v });
      assert.equal(r.netDividend, r.dividendGross - r.dividendTax);
      assert.ok(r.effectiveRate >= 0 && r.effectiveRate < 0.5, '실효세율이 50%를 넘을 수 없다');
    }
  });

  test('국내 배당이 늘면 세후 수령액도 는다', () => {
    let prev = -1;
    for (let d = 0; d <= 100_000_000; d += 1_000_000) {
      const r = evaluateDividend({ ...base, domestic: d });
      assert.ok(r.netDividend >= prev, `${d}원에서 세후가 줄었다`);
      prev = r.netDividend;
    }
  });

  test('다른 소득이 클수록 배당 실효세율이 높다', () => {
    const low = evaluateDividend({ ...base, otherIncome: 0, domestic: 50_000_000 });
    const high = evaluateDividend({ ...base, otherIncome: 200_000_000, domestic: 50_000_000 });
    assert.ok(high.effectiveRate > low.effectiveRate);
  });
});

describe('월 목표 배당 역산', () => {
  test('역산한 원금으로 계산하면 세후 연 배당이 목표와 맞는다', () => {
    const params = { interest: 0, otherIncome: 60_000_000, dependents: 1, foreign: 0, foreignRate: 0.15, separateAmount: 0 };
    for (const target of [500_000, 1_000_000, 2_500_000]) {
      const solved = solveForMonthlyTarget(params, { targetMonthly: target, dividendYield: 0.035 });
      assert.ok(solved, '해가 있어야 한다');
      const r = evaluateDividend({ ...params, domestic: solved.principal * 0.035 });
      assert.ok(
        Math.abs(r.netDividend - target * 12) < 30_000,
        `${target}원 목표: ${r.netDividend} vs ${target * 12}`,
      );
    }
  });

  test('목표가 커지면 필요 원금도 커진다', () => {
    const params = { interest: 0, otherIncome: 60_000_000, dependents: 1, foreign: 0, foreignRate: 0.15, separateAmount: 0 };
    const a = solveForMonthlyTarget(params, { targetMonthly: 500_000, dividendYield: 0.04 });
    const b = solveForMonthlyTarget(params, { targetMonthly: 2_000_000, dividendYield: 0.04 });
    assert.ok(b.principal > a.principal);
  });

  test('수익률이 0이면 역산하지 않는다', () => {
    assert.equal(solveForMonthlyTarget({}, { targetMonthly: 1_000_000, dividendYield: 0 }), null);
  });

  test('배당이 크면 세금 때문에 원금이 단순 나눗셈보다 커진다', () => {
    const params = { interest: 0, otherIncome: 200_000_000, dependents: 1, foreign: 0, foreignRate: 0.15, separateAmount: 0 };
    const solved = solveForMonthlyTarget(params, { targetMonthly: 5_000_000, dividendYield: 0.035 });
    const naive = (5_000_000 * 12) / 0.035; // 세금을 무시한 원금
    assert.ok(solved.principal > naive);
  });
});

describe('페이지 구성', () => {
  test('기본값으로 계산해도 깨진 값이 없다', () => {
    const values = {};
    for (const def of calc.inputs) {
      values[def.name] = def.type === 'checkbox' ? Boolean(def.default) : (def.default ?? 0) * (def.scale ?? 1);
    }
    const r = calc.compute(values);

    assert.ok(r.headline.length >= 3);
    for (const h of r.headline) assert.ok(Number.isFinite(h.value), `${h.label} 값이 숫자가 아니다`);
    assert.ok(r.steps.length > 10);
    assert.ok(r.table.rows.length >= 6);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(r.headline)));
    assert.equal(r.kind, 'comprehensive', '기본값은 2,000만원을 넘는 시나리오여야 한다');
  });

  test('배당 규모별 표는 연봉을 물려받지 않는다(제목이 국내 배당만 있을 때)', () => {
    // 2026-12-15 오류: scenarioTable 이 base 를 그대로 펼쳐 연봉이 있으면
    // 표 제목('국내 배당만 있을 때')과 달리 종합과세 합산세율로 계산됐다.
    const low = calc.compute({ ...base, otherIncome: 0, domestic: 10_000_000, foreign: 0, interest: 0 });
    const high = calc.compute({ ...base, otherIncome: 200_000_000, domestic: 10_000_000, foreign: 0, interest: 0 });
    assert.deepEqual(low.table.rows, high.table.rows, '연봉이 바뀌면 표 값도 바뀐다');

    // 2,000만원 이하 국내 배당만 — 표에서도 원천징수로 끝나야 한다
    const row = high.table.rows.find((r) => r[0] === '20,000,000원');
    assert.ok(row, '2,000만원 행이 없다');
    assert.equal(row[2], '0원', `5월 추가납부가 ${row[2]} 이다`);
  });

  test('모든 입력 조합에서 계산이 터지지 않는다', () => {
    const grid = [
      { domestic: 0, foreign: 0, interest: 0 },
      { domestic: 0, foreign: 100_000_000, otherIncome: 0 },
      { domestic: 100_000_000, foreign: 50_000_000, foreignRate: 0.25 },
      { domestic: 5_000_000, separateAmount: 400_000_000 },
      { domestic: 1_000, interest: 30_000_000, dependents: 10 },
    ];
    for (const g of grid) {
      const r = evaluateDividend({ ...base, ...g });
      for (const key of ['netDividend', 'dividendTax', 'additional', 'grossUp', 'credit']) {
        assert.ok(Number.isFinite(r[key]), `${key} 가 숫자가 아니다: ${JSON.stringify(g)}`);
      }
    }
  });
});

describe('배당 세율 데이터', () => {
  test('원천징수율과 기준금액이 소득세법 값과 같다', () => {
    assert.ok(Math.abs(DIVIDEND_TAX.withholdingIncomeRate + DIVIDEND_TAX.withholdingLocalRate - 0.154) < 1e-12);
    assert.equal(DIVIDEND_TAX.comprehensiveThreshold, 20_000_000);
    assert.equal(DIVIDEND_TAX.grossUpRate, 0.1);
  });
});
