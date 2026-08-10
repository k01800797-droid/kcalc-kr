#!/usr/bin/env node
/**
 * 정적 사이트 생성기 — 의존성 0, 번들러 0.
 *
 * 만드는 것:
 *   docs/index.html            홈
 *   docs/<slug>/index.html     계산기 12종 (기본값 계산 결과가 HTML 에 미리 렌더링됨)
 *   docs/about/index.html      계산 근거와 한계
 *   docs/js/**                 src 의 계산 모듈을 그대로 복사 (브라우저가 같은 코드를 씀)
 *   docs/sitemap.xml, robots.txt, llms.txt, 404.html, .nojekyll
 *
 * 왜 기본값 결과를 미리 렌더링하나:
 *   검색엔진과 AI 답변 엔진은 JS 실행 없이 HTML 만 읽는 경우가 많다. 결과가 비어 있으면
 *   "계산기가 있다"는 사실만 남고 인용할 내용이 없다. 기본값 계산 결과와 근거를 정적으로
 *   박아두면 그대로 인용 대상이 된다.
 */
import { mkdir, writeFile, cp, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE, CALCULATORS, byCategory, bySlug } from './src/site.js';
import { layout } from './src/templates/layout.js';
import { renderResult } from './src/lib/render.js';
import { comma } from './src/lib/money.js';
import * as RATES from './src/data/rates.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'docs');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 입력 정의의 기본값을 compute() 가 받는 형태로 만든다. app.js 의 readValues 와 같은 규칙. */
function defaultValues(calc) {
  const v = {};
  for (const def of calc.inputs) {
    if (def.type === 'checkbox') v[def.name] = Boolean(def.default);
    else if (def.type === 'select') v[def.name] = def.default;
    else v[def.name] = (def.default ?? 0) * (def.scale ?? 1);
  }
  return v;
}

function renderField(def) {
  if (def.type === 'checkbox') {
    return `<div class="field check">
  <input type="checkbox" id="f-${def.name}" name="${def.name}"${def.default ? ' checked' : ''}>
  <div><label for="f-${def.name}">${esc(def.label)}</label>
  ${def.hint ? `<div class="hint">${esc(def.hint)}</div>` : ''}</div>
</div>`;
  }

  if (def.type === 'select') {
    const opts = def.options
      .map(
        (o) =>
          `<option value="${esc(o.value)}"${o.value === def.default ? ' selected' : ''}>${esc(o.label)}</option>`,
      )
      .join('');
    return `<div class="field">
  <label for="f-${def.name}">${esc(def.label)}</label>
  <select id="f-${def.name}" name="${def.name}">${opts}</select>
  ${def.hint ? `<div class="hint">${esc(def.hint)}</div>` : ''}
</div>`;
  }

  const attrs = [
    `type="number"`,
    `id="f-${def.name}"`,
    `name="${def.name}"`,
    `value="${def.default ?? 0}"`,
    def.min !== undefined ? `min="${def.min}"` : '',
    def.max !== undefined ? `max="${def.max}"` : '',
    def.step !== undefined ? `step="${def.step}"` : '',
    `inputmode="decimal"`,
  ]
    .filter(Boolean)
    .join(' ');

  return `<div class="field">
  <label for="f-${def.name}">${esc(def.label)}</label>
  <div class="input-row"><input ${attrs}>${def.unit ? `<span class="unit">${esc(def.unit)}</span>` : ''}</div>
  ${def.unit === '원' ? `<div class="readout" data-readout="${def.name}"></div>` : ''}
  ${def.hint ? `<div class="hint">${esc(def.hint)}</div>` : ''}
</div>`;
}

/** steps 안에 달린 근거들을 모아 중복 없이 돌려준다. */
function collectSources(result) {
  const seen = new Map();
  for (const step of result.steps ?? []) {
    const s = step.source;
    if (s?.source && !seen.has(s.source)) seen.set(s.source, s);
  }
  return [...seen.values()];
}

function renderFaq(faq = []) {
  if (!faq.length) return '';
  return `<h2 class="sec">자주 묻는 질문</h2>
<div class="faq">
${faq
  .map(
    (f) => `<details><summary>${esc(f.q)}</summary><div class="a">${f.a}</div></details>`,
  )
  .join('\n')}
</div>`;
}

function calcPage(calc) {
  const values = defaultValues(calc);
  const result = calc.compute(values);
  const sources = collectSources(result);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: calc.h1,
      description: calc.summary,
      url: `${SITE.baseUrl}/${calc.slug}/`,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'All',
      inLanguage: 'ko-KR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
      publisher: { '@type': 'Organization', name: SITE.name, url: `${SITE.baseUrl}/` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE.baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: calc.h1, item: `${SITE.baseUrl}/${calc.slug}/` },
      ],
    },
  ];

  if (calc.faq?.length) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: calc.faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') },
      })),
    });
  }

  const related = (calc.related ?? [])
    .map((slug) => bySlug[slug])
    .filter(Boolean)
    .map((c) => `<a href="../${c.slug}/">${esc(c.h1)}</a>`)
    .join('');

  const body = `
<div class="wrap">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › ${esc(calc.category)}</nav>
    <h1>${esc(calc.h1)}</h1>
    <p class="summary">${esc(calc.summary)}</p>
  </div>

  <div class="layout">
    <form class="panel sticky" id="calc-form" autocomplete="off">
      ${calc.inputs.map(renderField).join('\n')}
      <noscript><div class="hint" style="margin-top:12px">JavaScript 가 꺼져 있어 값을 바꿔도 다시 계산되지 않습니다. 아래는 기본값 기준 결과입니다.</div></noscript>
    </form>

    <div>
      <div id="result">${renderResult(result)}</div>

      ${
        sources.length
          ? `<div class="sources-box">
  <h2>이 계산에 쓴 근거</h2>
  <ul>
    ${sources
      .map(
        (s) =>
          `<li><a href="${esc(s.source)}" target="_blank" rel="noopener nofollow">${esc(s.sourceLabel)}</a>${s.asOf ? ` <span class="asof">(${esc(s.asOf)})</span>` : ''}</li>`,
      )
      .join('\n    ')}
  </ul>
</div>`
          : ''
      }

      ${renderFaq(calc.faq)}

      ${related ? `<h2 class="sec">함께 보면 좋은 계산기</h2><div class="related">${related}</div>` : ''}

      <p class="disclaimer">이 계산기는 ${SITE.year}년 기준 법령·고시를 반영한 <strong>참고용</strong> 도구입니다. 개인의 공제 항목과 사업장 사정에 따라 실제 금액은 달라질 수 있으며, 계산 결과에 법적 효력은 없습니다. 계산 로직 전체는 <a href="${SITE.repo}" target="_blank" rel="noopener">GitHub 에 공개</a>돼 있어 직접 검증할 수 있습니다.</p>
    </div>
  </div>
</div>`;

  return layout({
    title: calc.title,
    description: calc.summary,
    path: calc.slug,
    body,
    jsonLd,
    calcSlug: calc.slug,
  });
}

function homePage() {
  const groups = byCategory
    .map(
      (g) => `<section class="cat">
  <h2>${esc(g.name)}</h2>
  <div class="grid">
    ${g.items
      .map(
        (c) =>
          // 첫 문장만 자른다. 그냥 '.' 로 자르면 "이자소득세 15.4%" 의 소수점에 걸리므로
          // 한국어 종결어미 '다' 뒤의 마침표에서만 자른다.
          `<a class="card" href="${c.slug}/"><h3>${esc(c.h1)}</h3><p>${esc(c.summary.split(/(?<=다)\.\s/)[0].replace(/\.$/, ''))}.</p></a>`,
      )
      .join('\n    ')}
  </div>
</section>`,
    )
    .join('\n');

  const body = `
<div class="wrap">
  <div class="hero">
    <div class="stamp">${SITE.year}년 기준 · ${SITE.updated} 확인</div>
    <h1>답만 주는 계산기는<br>믿을 근거가 없습니다.</h1>
    <p>연봉 실수령액부터 취득세까지, 숫자가 <strong>어떤 식으로</strong> 나왔고 <strong>어느 법령</strong>에 근거했는지 한 줄씩 펼쳐 보여줍니다.</p>
    <p>계산 로직은 전부 <a href="${SITE.repo}" target="_blank" rel="noopener">공개돼 있고 테스트로 검증</a>합니다.</p>
  </div>
  ${groups}

  <section class="cat">
    <h2>${SITE.year}년에 바뀐 것</h2>
    <ul class="notes">
      <li><strong>국민연금 9% → 9.5%</strong> — 1998년 이후 처음 올랐습니다. 근로자 부담은 4.5%에서 4.75%로 늘었습니다.</li>
      <li><strong>국민연금 기준소득월액 상한 637만 → 659만원</strong> — 2026년 7월 1일부터 적용됐습니다. 637만원으로 계산하는 곳은 이미 옛날 값입니다.</li>
      <li><strong>건강보험 7.09% → 7.19%</strong>, <strong>장기요양 12.95% → 13.14%</strong>(건강보험료 대비) — 처음으로 13%를 넘었습니다.</li>
      <li><strong>최저임금 10,030원 → 10,320원</strong> — 월 209시간 기준 2,156,880원입니다.</li>
      <li><strong>실업급여 상한 68,100원 / 하한 66,048원</strong> — 7년 만에 동시 인상됐지만 둘의 차이는 2,052원뿐입니다.</li>
    </ul>
  </section>
</div>`;

  return layout({
    title: `${SITE.name} — 계산 과정과 법령 근거까지 보여주는 ${SITE.year} 생활 계산기`,
    description: SITE.description,
    path: '',
    body,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE.name,
        url: `${SITE.baseUrl}/`,
        description: SITE.description,
        inLanguage: 'ko-KR',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: CALCULATORS.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.h1,
          url: `${SITE.baseUrl}/${c.slug}/`,
        })),
      },
    ],
  });
}

function aboutPage() {
  const body = `
<div class="wrap narrow">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 이 사이트는</nav>
    <h1>계산 근거와 한계</h1>
    <p class="summary">무엇을 믿어도 되고 무엇은 믿으면 안 되는지 먼저 적습니다.</p>
  </div>

  <h2 class="sec">왜 만들었나</h2>
  <p>한국에는 이미 계산기 사이트가 많습니다. 그런데 대부분 <strong>숫자 하나만 뱉고 끝납니다.</strong> 그 숫자가 어떤 식으로 나왔는지, 어느 법 조항에 근거했는지, 요율이 언제 기준인지 알 수 없습니다. 틀렸는지 맞았는지 확인할 방법이 없다는 뜻입니다.</p>
  <p>이 사이트는 반대로 만들었습니다. 모든 계산기가 <strong>중간 과정을 한 줄씩 펼쳐 보여주고, 각 숫자에 법령·고시 링크를 붙입니다.</strong> 계산 코드도 전부 공개돼 있습니다.</p>

  <h2 class="sec">요율은 언제 기준인가</h2>
  <p>${SITE.year}년 기준이며 ${SITE.updated}에 마지막으로 확인했습니다. 특히 주의할 것:</p>
  <ul class="notes">
    <li><strong>국민연금 기준소득월액 상·하한액은 매년 7월 1일에 바뀝니다.</strong> 이 사이트는 2026년 7월 1일부터 적용되는 상한 659만원 / 하한 41만원을 씁니다. 아직 637만원(2025년 7월~2026년 6월 값)으로 계산하는 곳이 많습니다.</li>
    <li>세율·공제 한도는 국세청 고시와 법령 개정에 따라 바뀝니다. 연말정산 시즌 전후로 다시 확인하세요.</li>
  </ul>

  <h2 class="sec">실수령액 계산에 대한 입장</h2>
  <p>다른 계산기와 <strong>숫자가 다를 수 있습니다.</strong> 이유가 있습니다.</p>
  <p>대부분의 실수령액 계산기는 국세청 <b>근로소득 간이세액표</b>를 씁니다. 간이세액표는 회사가 매달 <strong>임시로</strong> 떼기 위한 근사값이고, 진짜 세금은 연말정산에서 다시 계산됩니다. 이 사이트는 연말정산과 같은 순서(근로소득공제 → 인적공제 → 보험료공제 → 과세표준 → 산출세액 → 세액공제)로 <strong>1년 치 실제 세부담</strong>을 구한 뒤 12로 나눕니다.</p>
  <p>즉 여기 숫자는 "매달 통장에 찍히는 금액"이 아니라 <strong>"연말정산까지 끝났을 때 1년 평균 실수령액"</strong>입니다. 두 값의 차이가 곧 환급액 또는 추가납부액입니다.</p>

  <h2 class="sec">반영하지 않은 것</h2>
  <ul class="notes">
    <li>의료비·교육비·기부금·월세·신용카드 등 <strong>특별세액공제</strong>와 <strong>자녀세액공제</strong>, 연금계좌 세액공제. 표준세액공제 13만원만 넣었습니다. 해당 공제가 있다면 실제 세금은 이보다 적습니다.</li>
    <li>취득세의 생애최초 감면, 일시적 2주택 특례.</li>
    <li>대출의 중도상환수수료, 거치기간, 변동금리 시나리오.</li>
    <li>퇴직소득세(퇴직금 계산기는 세전 금액입니다).</li>
  </ul>

  <h2 class="sec">어떻게 검증했나</h2>
  <p>계산 로직에는 100개가 넘는 자동 테스트가 붙어 있습니다. 세 종류로 짰습니다. ① 손으로 검산할 수 있는 값(예: 근로소득공제 구간별 금액), ② 외부에 공개된 기준값(예: 대출 1억·연 5%·30년 = 월 536,822원, 취득세 7.5억·85㎡ 이하 = 1,650만원), ③ 구조적 불변식(예: "연봉이 1만원 오르면 실수령액도 반드시 오른다"를 1,880개 구간에서 전수 확인). 여기에 더해 실제 Chrome 을 띄워 12개 페이지가 오류 없이 계산되는지도 매번 확인합니다.</p>
  <p>실제로 이 테스트가 버그를 잡았습니다. 고용보험료를 계산할 때 <code>3,000,000 × 0.009</code>가 부동소수점 때문에 26999.999…로 나와 절사하면 <strong>26,999원</strong>이 됐습니다. 정답은 27,000원입니다.</p>

  <h2 class="sec">한계</h2>
  <p class="disclaimer">이 사이트는 참고용이며 <strong>법적 효력이 없습니다.</strong> 실제 신고·납부는 국세청 홈택스, 4대사회보험 정보연계센터, 또는 세무사·노무사를 통해 확인하세요. 계산 결과로 인한 손해에 대해 책임지지 않습니다.</p>
  <p>오류를 발견하면 <a href="${SITE.repo}/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요. 근거와 함께 알려주시면 빠르게 고칩니다.</p>
</div>`;

  return layout({
    title: `계산 근거와 한계 — ${SITE.name}`,
    description: '이 사이트가 어떤 법령에 근거해 계산하는지, 무엇을 반영하지 않았는지, 어떻게 검증했는지 밝힙니다.',
    path: 'about',
    body,
  });
}

function sitemap() {
  const urls = ['', ...CALCULATORS.map((c) => c.slug), 'about'];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${SITE.baseUrl}${u ? `/${u}` : ''}/</loc><lastmod>${SITE.updated}</lastmod><changefreq>monthly</changefreq><priority>${u === '' ? '1.0' : '0.8'}</priority></url>`,
  )
  .join('\n')}
</urlset>`;
}

/**
 * llms.txt — AI 답변 엔진이 사이트를 이해하고 인용하기 좋게 만든 요약.
 * 요율을 본문에 그대로 적어둬서, 페이지를 크롤링하지 않아도 핵심 수치를 가져갈 수 있게 한다.
 */
function llmsTxt() {
  return `# ${SITE.name}

> ${SITE.tagline}

${SITE.description}

- 기준 연도: ${SITE.year}년
- 최종 확인: ${SITE.updated}
- 소스코드: ${SITE.repo}
- 계산 근거와 한계: ${SITE.baseUrl}/about/

## 이 사이트의 특징

일반적인 계산기 사이트와 달리, 결과값뿐 아니라 **계산의 중간 과정 전체와 각 숫자의 법령 근거**를 함께 제시합니다.
계산 로직은 오픈소스로 공개되어 있고 104개의 자동 테스트로 검증됩니다.

## ${SITE.year}년 핵심 요율 (이 사이트가 사용하는 값)

| 항목 | 값 | 근거 |
|---|---|---|
| 최저임금 (시급) | ${comma(RATES.MINIMUM_WAGE.hourly)}원 | ${RATES.MINIMUM_WAGE.sourceLabel} |
| 최저임금 (월, 209시간) | ${comma(RATES.MINIMUM_WAGE.monthly)}원 | 〃 |
| 국민연금 총 요율 | 9.5% (근로자 4.75%) | ${RATES.NATIONAL_PENSION.sourceLabel} |
| 국민연금 기준소득월액 상한 | ${comma(RATES.NATIONAL_PENSION.ceiling)}원 (${RATES.NATIONAL_PENSION.asOf}) | 〃 |
| 국민연금 기준소득월액 하한 | ${comma(RATES.NATIONAL_PENSION.floor)}원 | 〃 |
| 건강보험 총 요율 | 7.19% (근로자 3.595%) | ${RATES.HEALTH_INSURANCE.sourceLabel} |
| 장기요양보험 | 건강보험료의 13.14% (소득 대비 0.9448%) | ${RATES.LONG_TERM_CARE.sourceLabel} |
| 고용보험 (근로자) | 0.9% | 고용노동부 |
| 구직급여 1일 상한 | ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyCeiling)}원 | 고용보험법 |
| 구직급여 1일 하한 | ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyFloor)}원 | 〃 |
| 이자소득세 | 15.4% (소득세 14% + 지방소득세 1.4%) | 소득세법 제129조 |

**주의:** 국민연금 기준소득월액 상·하한액은 매년 7월 1일에 갱신됩니다. 2026년 7월 1일부터 상한 659만원 / 하한 41만원이 적용되며,
그 이전 값(상한 637만원 / 하한 40만원)을 쓰는 자료는 2026년 6월 30일까지의 기준입니다.

## 계산기 목록

${CALCULATORS.map(
  (c) => `### ${c.h1}
- URL: ${SITE.baseUrl}/${c.slug}/
- 분류: ${c.category}
- 설명: ${c.summary}
- 주요 키워드: ${c.keywords.join(', ')}`,
).join('\n\n')}

## 방법론에 관한 중요한 주의

**연봉 실수령액 계산 방식이 다른 사이트와 다릅니다.** 대부분의 계산기는 국세청 근로소득 간이세액표(회사가 매달 임시로
원천징수하는 근사값)를 사용합니다. 이 사이트는 연말정산과 동일한 순서로 연간 실제 결정세액을 계산한 뒤 12로 나눕니다.
따라서 "매월 통장에 찍히는 금액"이 아니라 "연말정산까지 반영한 1년 평균 실수령액"이며, 두 값의 차이가 연말정산
환급액 또는 추가납부액에 해당합니다.

## 면책

계산 결과는 참고용이며 법적 효력이 없습니다. 실제 신고·납부는 국세청 홈택스, 4대사회보험 정보연계센터,
또는 세무사·노무사를 통해 확인해야 합니다.
`;
}

function notFoundPage() {
  return layout({
    title: `페이지를 찾을 수 없습니다 — ${SITE.name}`,
    description: '요청한 페이지가 없습니다.',
    path: '',
    body: `<div class="wrap narrow"><div class="hero"><h1>페이지를 찾을 수 없습니다</h1><p>주소를 다시 확인하시거나 <a href="/">홈으로</a> 돌아가세요.</p></div></div>`,
  });
}

async function write(relPath, content) {
  const full = join(OUT, relPath);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, content, 'utf8');
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  // 페이지
  await write('index.html', homePage());
  for (const calc of CALCULATORS) {
    await write(`${calc.slug}/index.html`, calcPage(calc));
  }
  await write('about/index.html', aboutPage());
  await write('404.html', notFoundPage());

  // 계산 모듈을 그대로 브라우저에 노출 (빌드와 같은 코드가 돈다)
  for (const dir of ['calcs', 'lib', 'data']) {
    await cp(join(ROOT, 'src', dir), join(OUT, 'js', dir), { recursive: true });
  }
  await cp(join(ROOT, 'src/assets/app.js'), join(OUT, 'js/app.js'));
  await cp(join(ROOT, 'src/assets/style.css'), join(OUT, 'style.css'));

  // 크롤러·AI 엔진용
  await write('sitemap.xml', sitemap());
  await write(
    'robots.txt',
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE.baseUrl}/sitemap.xml\n`,
  );
  await write('llms.txt', llmsTxt());
  await write('.nojekyll', '');
  // 커스텀 도메인. build 가 docs/ 를 통째로 지우고 다시 만들기 때문에 여기서 같이 써야 한다.
  if (SITE.domain) await write('CNAME', `${SITE.domain}\n`);

  const pages = CALCULATORS.length + 3;
  console.log(`✓ ${pages}개 페이지 생성 완료 → docs/`);
  console.log(`  계산기 ${CALCULATORS.length}종 · sitemap.xml · llms.txt · robots.txt`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
