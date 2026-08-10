import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { displayValue, renderResult } from '../src/lib/render.js';
import { CALCULATORS } from '../src/site.js';

describe('displayValue — 값이 화면에 어떻게 찍히는가', () => {
  test('금액은 콤마와 원 단위로', () => {
    assert.equal(displayValue(1234567), '1,234,567원');
  });

  test('음수 금액은 마이너스 기호를 붙인다', () => {
    assert.equal(displayValue(-50000), '−50,000원');
  });

  test('소수점 값은 소수점을 잃지 않는다', () => {
    // 평수 25.41평이 "25"로 찍히던 버그
    assert.equal(displayValue(25.41, 'decimal'), '25.41');
    assert.equal(displayValue(109.09, 'decimal'), '109.09');
  });

  test('소수점 값도 천 단위 콤마를 붙인다', () => {
    assert.equal(displayValue(1234.5, 'decimal'), '1,234.5');
  });

  test('소수점이 없는 값에는 불필요한 .00 을 붙이지 않는다', () => {
    assert.equal(displayValue(84, 'decimal'), '84');
  });

  test('비율은 퍼센트로', () => {
    assert.equal(displayValue(0.0517, 'percent'), '5.17%');
  });

  test('시간·일·년 단위', () => {
    assert.equal(displayValue(209, 'hours'), '209시간');
    assert.equal(displayValue(180, 'days'), '180일');
    assert.equal(displayValue(3, 'years'), '3.00년');
  });

  test('문자열은 그대로 (HTML 은 이스케이프)', () => {
    assert.equal(displayValue('충족', 'text'), '충족');
    assert.equal(displayValue('<b>x</b>', 'text'), '&lt;b&gt;x&lt;/b&gt;');
  });

  test('숫자가 아닌 값이 새어들어와도 화면을 깨뜨리지 않는다', () => {
    assert.equal(displayValue(NaN), '—');
    assert.equal(displayValue(undefined), '—');
    assert.equal(displayValue(Infinity), '—');
  });
});

describe('renderResult — 12개 계산기 기본값 출력', () => {
  /** build.mjs 의 defaultValues 와 같은 규칙 */
  const defaults = (calc) => {
    const v = {};
    for (const def of calc.inputs) {
      if (def.type === 'checkbox') v[def.name] = Boolean(def.default);
      else if (def.type === 'select') v[def.name] = def.default;
      else v[def.name] = (def.default ?? 0) * (def.scale ?? 1);
    }
    return v;
  };

  for (const calc of CALCULATORS) {
    test(`[${calc.slug}] 기본값 결과에 깨진 값이 없다`, () => {
      const html = renderResult(calc.compute(defaults(calc)));
      assert.ok(!/NaN|undefined|Infinity|\[object/.test(html), `깨진 값 발견: ${calc.slug}`);
      assert.ok(html.includes('stat primary'), '대표 결과값이 없다');
      assert.ok(!/<div class="v"><\/div>/.test(html), '빈 결과값이 있다');
    });

    test(`[${calc.slug}] 대표 결과값이 비어 있지 않다`, () => {
      const html = renderResult(calc.compute(defaults(calc)));
      const m = html.match(/<div class="stat primary">.*?<div class="v">([^<]*)<\/div>/s);
      assert.ok(m && m[1].trim().length > 0, '대표 결과값이 비어 있다');
    });
  }

  test('평수 계산기는 소수점을 살려서 보여준다', () => {
    const pyeong = CALCULATORS.find((c) => c.slug === 'pyeong');
    const html = renderResult(pyeong.compute({ value: 84, from: 'sqm' }));
    assert.ok(html.includes('25.41'), `84㎡ 는 25.41평으로 찍혀야 한다. 실제:\n${html.slice(0, 500)}`);
  });
});
