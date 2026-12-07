/**
 * 결과 렌더링. 빌드 시점(정적 HTML)과 브라우저(입력 변경 시 갱신)가 이 코드를 함께 쓴다.
 * 그래서 "검색엔진이 보는 화면"과 "사람이 조작한 화면"이 구조적으로 어긋날 수 없다.
 */
import { comma, percent } from './money.js?v=204412d2dc';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 값 하나를 표시 문자열로. kind 에 따라 단위가 붙는다. */
export function displayValue(value, kind) {
  if (typeof value === 'string') return esc(value);
  if (!Number.isFinite(value)) return '—';

  switch (kind) {
    case 'percent':
      return percent(value, 2);
    case 'hours':
      return `${value}시간`;
    case 'days':
      return `${value}일`;
    case 'years':
      return `${value.toFixed(2)}년`;
    case 'decimal':
      // comma() 는 정수로 반올림하므로 여기서 쓰면 안 된다.
      // 25.41평이 "25"로 찍히던 버그가 그것이었다.
      return value.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
    default: {
      const abs = Math.abs(value);
      return `${value < 0 ? '−' : ''}${comma(abs)}원`;
    }
  }
}

function sourceChip(source) {
  if (!source || !source.source) return '';
  const label = source.sourceLabel || '근거';
  const asOf = source.asOf ? ` · ${esc(source.asOf)}` : '';
  return `<a class="src" href="${esc(source.source)}" target="_blank" rel="noopener nofollow">📄 ${esc(label)}${asOf}</a>`;
}

export function renderHeadline(headline = []) {
  return headline
    .map((h) => {
      const cls = h.primary ? 'stat primary' : 'stat';
      return `<div class="${cls}"><div class="k">${esc(h.label)}</div><div class="v">${displayValue(h.value, h.kind)}</div></div>`;
    })
    .join('');
}

export function renderSteps(steps = []) {
  if (!steps.length) return '';

  // section 이 있으면 표를 나눈다.
  const groups = [];
  for (const step of steps) {
    const key = step.section || '';
    const last = groups.at(-1);
    if (last && last.key === key) last.items.push(step);
    else groups.push({ key, items: [step] });
  }

  return groups
    .map((group) => {
      const rows = group.items
        .map((s) => {
          const isNumber = typeof s.value === 'number' && !['text'].includes(s.kind);
          const neg = isNumber && s.value < 0 ? ' neg' : '';
          const badge =
            s.status === 'ok'
              ? `<span class="badge ok">${esc(String(s.value))}</span>`
              : s.status === 'warn'
                ? `<span class="badge warn">${esc(String(s.value))}</span>`
                : displayValue(s.value, s.kind);

          return `<tr class="${s.highlight ? 'hl' : ''}">
  <td>
    <span class="lbl">${esc(s.label)}</span>
    ${s.formula ? `<span class="formula">${esc(s.formula)}</span>` : ''}
    ${s.note ? `<span class="note">${s.note}</span>` : ''}
    ${sourceChip(s.source)}
  </td>
  <td class="val${neg}">${badge}</td>
</tr>`;
        })
        .join('\n');

      const caption = group.key ? `<caption>${esc(group.key)}</caption>` : '';
      // 표를 감싸는 이유: 좁은 화면에서 표가 페이지를 밀어내지 않고
      // 표 안에서만 가로로 밀리게 한다(계산 과정이 가장 넓다).
      return `<div class="steps-wrap"><table class="steps">${caption}<tbody>\n${rows}\n</tbody></table></div>`;
    })
    .join('\n');
}

/**
 * 구성 분해 바 — "내 돈이 어디로 가는가"를 한 줄로 보여준다.
 *
 * 색은 dataviz 검증기를 통과한 3계열만 쓴다(라이트/다크 각각 검증).
 * 라이트 모드에서 3번 계열이 표면 대비 3:1 미만이라 **직접 라벨이 필수**다.
 * 그래서 막대 아래에 항상 라벨+금액+비율을 함께 낸다 — 색만으로 의미를 나르지 않는다.
 *
 * @param {{title?:string, total:number, segments:{label:string,value:number}[]}} breakdown
 */
export function renderBreakdown(breakdown) {
  if (!breakdown) return '';
  const segments = breakdown.segments.filter((s) => s.value > 0);
  const total = segments.reduce((a, s) => a + s.value, 0);
  if (!(total > 0) || segments.length < 2) return '';

  const bars = segments
    .map((s, i) => {
      const pct = (s.value / total) * 100;
      // 아주 작은 조각도 보이도록 최소 폭을 준다
      return `<span class="seg s${i + 1}" style="flex:${Math.max(pct, 0.8)} 1 0" title="${esc(s.label)} ${displayValue(s.value)}"></span>`;
    })
    .join('');

  const legend = segments
    .map(
      (s, i) => `<li>
  <span class="dot s${i + 1}" aria-hidden="true"></span>
  <span class="lg-label">${esc(s.label)}</span>
  <span class="lg-val">${displayValue(s.value)}</span>
  <span class="lg-pct">${((s.value / total) * 100).toFixed(1)}%</span>
</li>`,
    )
    .join('');

  return `<figure class="breakdown">
  ${breakdown.title ? `<figcaption>${esc(breakdown.title)}</figcaption>` : ''}
  <div class="bar" role="img" aria-label="${esc(segments.map((s) => `${s.label} ${displayValue(s.value)}`).join(', '))}">${bars}</div>
  <ul class="legend">${legend}</ul>
</figure>`;
}

export function renderNotes(notes = []) {
  if (!notes.length) return '';
  return `<ul class="notes">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>`;
}

export function renderTable(table) {
  if (!table) return '';
  const head = table.columns.map((c) => `<th>${esc(c)}</th>`).join('');
  const body = table.rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td>${typeof cell === 'number' && !table.raw ? comma(cell) : esc(cell)}</td>`)
          .join('')}</tr>`,
    )
    .join('');

  const inner = `<div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;

  return table.collapsible
    ? `<details class="sched"><summary>${esc(table.title)} (${table.rows.length}행) 펼쳐보기</summary>${inner}</details>`
    : `<details class="sched" open><summary>${esc(table.title)}</summary>${inner}</details>`;
}

/** 결과 영역 전체. app.js 가 이 문자열을 그대로 innerHTML 에 넣는다. */
export function renderResult(result) {
  return `
<div class="headline">${renderHeadline(result.headline)}</div>
${renderBreakdown(result.breakdown)}
<h2 class="sec">계산 과정</h2>
<p class="sec-note">각 줄이 어떤 식으로 나왔는지, 무엇에 근거했는지 그대로 적었습니다.</p>
${renderSteps(result.steps)}
${renderTable(result.table)}
${renderNotes(result.notes)}
`.trim();
}
