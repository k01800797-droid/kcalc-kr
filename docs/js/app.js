/**
 * 브라우저 측 상호작용.
 * 계산과 렌더링은 빌드 때 쓴 것과 **같은 모듈**을 그대로 불러 쓴다.
 */
import { renderResult } from './lib/render.js?v=ca9fa0d62b';
import { formatKorean, comma } from './lib/money.js?v=ca9fa0d62b';

document.documentElement.classList.add('has-js');

/* ---------- 홈: 인터랙티브 히어로 ---------- */
const trySalary = document.getElementById('try-salary');
if (trySalary) {
  // 히어로에서만 쓰는 모듈이라 필요할 때만 불러온다
  import('./calcs/salary.js?v=ca9fa0d62b')
    .then(({ computeSalary }) => {
      const net = document.querySelector('[data-try-net]');
      const sub = document.querySelector('[data-try-sub]');
      const readout = document.querySelector('[data-try-readout]');

      const mini = document.querySelector('[data-try-mini]');

      const run = () => {
        const annual = Math.max(0, parseFloat(trySalary.value) || 0);
        const r = computeSalary({ annualSalary: annual, nonTaxableMonthly: 200_000, dependents: 1 });
        net.textContent = `${comma(r.monthlyNet)}원`;
        sub.textContent = `4대보험·소득세로 월 ${comma(r.monthlyDeductionTotal)}원이 빠집니다`;
        readout.textContent = annual >= 10_000 ? formatKorean(annual) : '';

        if (mini && r.monthlyGross > 0) {
          const parts = [
            r.monthlyNet,
            r.insurance.total,
            r.monthlyIncomeTax + r.monthlyLocalTax,
          ];
          const total = parts.reduce((a, b) => a + b, 0) || 1;
          [...mini.children].forEach((el, i) => {
            el.style.flex = `${Math.max((parts[i] / total) * 100, 0.5)} 1 0`;
          });
        }
      };

      trySalary.addEventListener('input', run);
      run();
    })
    .catch((err) => console.error('[kcalc] 히어로 계산 모듈 로드 실패:', err));
}

/* ---------- 홈: 이번 달이 납부·신고 시기인 카드 강조 ----------
   정적 사이트라 빌드 시점에는 "지금"을 알 수 없다. 브라우저에서 현재 월을 보고 켠다. */
{
  const month = new Date().getMonth() + 1;
  for (const card of document.querySelectorAll('[data-season]')) {
    const months = card.dataset.season.split(',').map(Number);
    card.classList.toggle('is-now', months.includes(month));
  }
}

/* ---------- 홈: 카테고리 탭 + 계산기 검색 ---------- */
const finder = document.getElementById('finder');
if (finder) {
  const cards = [...document.querySelectorAll('.card[data-search]')];
  const cats = [...document.querySelectorAll('[data-cat]')];
  const extras = [...document.querySelectorAll('[data-extra]')];
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const count = document.querySelector('[data-finder-count]');
  let activeCat = 'all';

  const filter = () => {
    const q = finder.value.trim().toLowerCase();
    let shown = 0;

    for (const card of cards) {
      const inCat = activeCat === 'all' || card.dataset.category === activeCat;
      const hit = inCat && (!q || card.dataset.search.toLowerCase().includes(q));
      card.classList.toggle('is-hidden', !hit);
      if (hit) shown += 1;
    }
    // 남은 카드가 없는 분류는 제목까지 숨긴다
    for (const cat of cats) {
      cat.classList.toggle('is-empty', !cat.querySelector('.card:not(.is-hidden)'));
    }
    // 분류 탭을 고르거나 검색 중이면 「표로 바로 보기」는 잠시 접는다
    for (const extra of extras) extra.classList.toggle('is-empty', activeCat !== 'all' || Boolean(q));

    count.textContent = q
      ? shown
        ? `${shown}개 계산기`
        : '검색 결과가 없습니다'
      : activeCat === 'all'
        ? ''
        : `${activeCat} ${shown}개 계산기`;
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      activeCat = tab.dataset.tab ?? 'all';
      for (const t of tabs) {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      }
      filter();
    });
  }

  finder.addEventListener('input', filter);
  finder.addEventListener('search', filter);
}

const root = document.querySelector('[data-calc]');

/* 모바일에서는 세부 옵션을 접어 둔다 — 입력 9개가 첫 화면을 다 채우면
   정작 결과가 스크롤 밖으로 밀리기 때문이다. 데스크톱은 그대로 펼쳐 둔다.
   JS 가 없으면 details 의 open 속성 그대로 펼쳐지므로 정보가 사라지지 않는다. */
if (window.matchMedia('(max-width: 860px)').matches) {
  for (const d of document.querySelectorAll('details.adv')) d.open = false;
}

if (root) {
  const slug = root.dataset.calc;

  import(`./calcs/${slug}.js?v=ca9fa0d62b`)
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

    // 고른 입력 방식과 무관한 필드 숨기기
    const applyVisibility = () => {
      for (const field of document.querySelectorAll('[data-show-when]')) {
        const src = document.querySelector(`[name="${field.dataset.showWhen}"]`);
        if (!src) continue;
        const allowed = field.dataset.showValues.split(',');
        field.classList.toggle('is-hidden', !allowed.includes(String(src.value)));
      }
    };

    const form = document.getElementById('calc-form');
    form?.addEventListener('input', () => { applyVisibility(); run(); });
    form?.addEventListener('change', () => { applyVisibility(); run(); });
    form?.addEventListener('submit', (e) => e.preventDefault());

    applyVisibility();
    updateReadouts(calc);
  }
}
