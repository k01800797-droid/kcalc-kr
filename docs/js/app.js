/**
 * 브라우저 측 상호작용.
 * 계산과 렌더링은 빌드 때 쓴 것과 **같은 모듈**을 그대로 불러 쓴다.
 */
import { renderResult } from './lib/render.js';
import { formatKorean } from './lib/money.js';

document.documentElement.classList.add('has-js');

const root = document.querySelector('[data-calc]');
if (root) {
  const slug = root.dataset.calc;

  import(`./calcs/${slug}.js`)
    .then(({ default: calc }) => wire(calc))
    .catch((err) => console.error('[kcalc] 계산기 모듈을 불러오지 못했습니다:', err));

  function readValues(calc) {
    const values = {};
    for (const def of calc.inputs) {
      const el = document.querySelector(`[name="${def.name}"]`);
      if (!el) continue;

      if (def.type === 'checkbox') {
        values[def.name] = el.checked;
      } else if (def.type === 'select') {
        const numeric = def.options.every((o) => typeof o.value === 'number');
        values[def.name] = numeric ? Number(el.value) : el.value;
      } else {
        const raw = parseFloat(el.value);
        const n = Number.isFinite(raw) ? raw : (def.default ?? 0);
        values[def.name] = n * (def.scale ?? 1);
      }
    }
    return values;
  }

  function updateReadouts(calc) {
    for (const def of calc.inputs) {
      if (def.type !== 'number' || def.unit !== '원') continue;
      const el = document.querySelector(`[name="${def.name}"]`);
      const out = document.querySelector(`[data-readout="${def.name}"]`);
      if (!el || !out) continue;
      const n = parseFloat(el.value);
      out.textContent = Number.isFinite(n) && n >= 10_000 ? formatKorean(n) : '';
    }
  }

  function wire(calc) {
    const output = document.getElementById('result');
    if (!output) return;

    const run = () => {
      try {
        output.innerHTML = renderResult(calc.compute(readValues(calc)));
        updateReadouts(calc);
      } catch (err) {
        console.error('[kcalc] 계산 중 오류:', err);
      }
    };

    const form = document.getElementById('calc-form');
    form?.addEventListener('input', run);
    form?.addEventListener('change', run);
    form?.addEventListener('submit', (e) => e.preventDefault());

    updateReadouts(calc);
  }
}
