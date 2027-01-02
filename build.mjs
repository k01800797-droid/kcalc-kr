#!/usr/bin/env node
/**
 * 정적 사이트 생성기 — 의존성 0, 번들러 0.
 *
 * 만드는 것:
 *   docs/index.html            홈
 *   docs/<slug>/index.html     계산기 12종 (기본값 계산 결과가 HTML 에 미리 렌더링됨)
 *   docs/about/index.html      계산 근거와 한계
 *   docs/contact/index.html    문의하기 (이메일·GitHub 이슈)
 *   docs/js/**                 src 의 계산 모듈을 그대로 복사 (브라우저가 같은 코드를 씀)
 *   docs/sitemap.xml, robots.txt, llms.txt, 404.html, .nojekyll
 *
 * 왜 기본값 결과를 미리 렌더링하나:
 *   검색엔진과 AI 답변 엔진은 JS 실행 없이 HTML 만 읽는 경우가 많다. 결과가 비어 있으면
 *   "계산기가 있다"는 사실만 남고 인용할 내용이 없다. 기본값 계산 결과와 근거를 정적으로
 *   박아두면 그대로 인용 대상이 된다.
 */
import { mkdir, writeFile, cp, rm, readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

import { SITE, CALCULATORS, byCategory, bySlug, SEASONS, MOST_SEARCHED, CATEGORY_META, NAV_CATEGORIES } from './src/site.js';
import { layout } from './src/templates/layout.js';
import { GUIDES, byGuideSlug, readingMinutes } from './src/guides.js';
import { CALC_ARTICLES } from './src/content/calc-articles.js';
import { renderResult } from './src/lib/render.js';
import { comma } from './src/lib/money.js';
import { computeSalary } from './src/calcs/salary.js';
import { employeePremiums } from './src/calcs/four-insurance.js';
import * as RATES from './src/data/rates.js';
import { BONUS_COMPANIES } from './src/data/companies.js';
import bonusCalc, { computeBonus } from './src/calcs/bonus.js';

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

/**
 * 카드 배지. 시즌이 있으면 시즌을 우선한다 — "지금 낼 때"가 "많이 찾는"보다 유용하다.
 * 배지를 전부에 달면 아무것도 강조되지 않으므로 둘 다 소수로 제한한다.
 */
function cardTag(c) {
  const season = SEASONS[c.slug];
  if (season?.label) return `<span class="tag season">${esc(season.label)}</span>`;
  if (MOST_SEARCHED.includes(c.slug)) return '<span class="tag">많이 찾는</span>';
  return '';
}

/**
 * 입력 방식을 고르는 계산기에서, 지금 고른 방식과 무관한 필드는 숨긴다.
 * 안 그러면 "지급률 30%"와 "금액 3,000만원"이 동시에 보여 어느 쪽이 쓰이는지 헷갈린다.
 */
function showWhenAttr(def) {
  if (!def.showWhen) return '';
  const { field, values } = def.showWhen;
  return ` data-show-when="${esc(field)}" data-show-values="${esc(values.join(','))}"`;
}

function renderField(def) {
  if (def.type === 'checkbox') {
    return `<div class="field check"${showWhenAttr(def)}>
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
    return `<div class="field"${showWhenAttr(def)}>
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

  return `<div class="field"${showWhenAttr(def)}>
  <label for="f-${def.name}">${esc(def.label)}</label>
  <div class="input-row"><input ${attrs}>${def.unit ? `<span class="unit">${esc(def.unit)}</span>` : ''}</div>
  ${def.unit === '원' ? `<div class="readout" data-readout="${def.name}"></div>` : ''}
  ${def.hint ? `<div class="hint">${esc(def.hint)}</div>` : ''}
</div>`;
}

/**
 * 입력 묶음 렌더링.
 *
 * 입력이 많은 계산기(예: 배당 9개)는 모바일에서 입력만으로 첫 화면이 다 차서 결과가
 * 스크롤 밖으로 밀린다. 입력 정의에 `advanced: true` 를 단만 세부 옵션으로 묶어
 * 모바일에서 접을 수 있게 한다(접는 것은 app.js 가 한다 — JS 가 없으면 그냥 펼쳐진다).
 */
function renderForm(calc) {
  const core = calc.inputs.filter((d) => !d.advanced);
  const advanced = calc.inputs.filter((d) => d.advanced);
  const html = core.map(renderField).join('\n');
  if (!advanced.length) return html;

  return `${html}
<details class="adv" open>
  <summary>세부 옵션 <span class="adv-count">${advanced.length}개</span></summary>
  <div class="adv-body">
${advanced.map(renderField).join('\n')}
  </div>
</details>`;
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

/**
 * 계산기별 해설. 계산기 페이지 아래에 그 주제만의 활용법·주의점·예시를 붙인다.
 * 주제별로 글이 겹치지 않도록 문장은 src/content/calc-articles.js 에 직접 써 두었다.
 */
function renderCalcArticle(slug) {
  const a = CALC_ARTICLES[slug];
  if (!a?.sections?.length) return '';
  return `<div class="calc-article">
${a.sections.map((s) => `<h2 class="sec">${esc(s.h)}</h2>\n${s.html}`).join('\n')}
</div>`;
}

/** 계산기에서 관련 실속 가이드로 이어지는 내부 링크. */
function renderRelatedGuides(slug, base = '../') {
  const a = CALC_ARTICLES[slug];
  const links = (a?.guides ?? [])
    .map((g) => byGuideSlug[g])
    .filter(Boolean)
    .map((g) => `<a href="${base}guides/${g.slug}/">${esc(g.h1)}</a>`)
    .join('');
  if (!links) return '';
  return `<h2 class="sec">더 읽으면 좋은 실속 가이드</h2>\n<div class="related">${links}</div>`;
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

/* ─────────────────────────────────────────────────────────────────────────
 * 성과급 페이지 핵심 요약 박스·금액별 예시 표
 *
 * 모든 숫자는 화면의 계산기와 같은 computeBonus 엔진을 직접 호출한다.
 * 2027년은 국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)를
 * 적용한다(고용산재보험료징수법 시행령 제12조, 대통령령 제37053호, 2026.12.31 공포·2027.1.1 시행 — 사이트의 2027 요율 정의와 같다).
 * ───────────────────────────────────────────────────────────────────────── */
const bNum = (n) => comma(Math.round(n));
const bWon = (n) => `${bNum(n)}원`;
const bPct = (r) => `${(r * 100).toFixed(1)}%`;
const bonusAt = (baseSalary, bonusAmount, rateYear = '2026') => computeBonus({ baseSalary, bonusAmount, rateYear });
const bonusIns = (r) => r.pensionDelta + r.healthDelta + r.employmentDelta;
const BONUS_2027_NOTE =
  '2027년은 국민연금 10%(근로자 5%)·건강보험 7.19% 동결·장기요양 13.90%·고용보험 2.0%(근로자 1.0%)를 적용한 값입니다. 고용보험은 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 1.8%에서 2.0%로 올랐고, 2027년 7월 이후 국민연금 기준소득월액 상한은 아직 고시되지 않아 6월까지의 659만원을 그대로 적용했습니다.';

/** 연봉 6,000만원 기준 성과급 1,000만·3,000만·5,000만원 실수령 표. */
function bonusAmountTable() {
  const rows = [10_000_000, 30_000_000, 50_000_000]
    .map((amount) => {
      const r26 = bonusAt(60_000_000, amount, '2026');
      const r27 = bonusAt(60_000_000, amount, '2027');
      const hl = amount === 30_000_000 ? ' class="hl"' : '';
      return `<tr${hl}><td class="val">${bNum(amount)}원</td><td class="val">${bNum(bonusIns(r26))}</td><td class="val">${bNum(r26.taxDelta)}</td><td class="val"><strong>${bNum(r26.bonusNet)}</strong></td><td class="val">${bPct(r26.bonusEffectiveRate)}</td><td class="val">${bNum(r27.bonusNet)}</td><td class="val">${bPct(r27.bonusEffectiveRate)}</td></tr>`;
    })
    .join('\n');
  return `<h2 class="sec" id="bonus-examples">성과급 1,000만·3,000만·5,000만원 실수령 추정</h2>
<p class="sec-note">연봉 6,000만원(성과급 제외)·월 비과세 20만원(식대)·부양가족 본인 1명을 가정해 성과급 계산 엔진으로 계산한 값입니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>세전 성과급</th><th>4대보험 증가분</th><th>소득세+지방소득세</th><th>실수령액 (2026년 요율)</th><th>공제율</th><th>실수령액 (2027년 요율)</th><th>공제율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. ${BONUS_2027_NOTE} 지급 시 회사가 간이세액표(상여금 특례)로 임시 원천징수하는 금액은 이 표와 다를 수 있고, 최종 금액은 연말정산에서 이 표 기준으로 정해집니다.</p>`;
}

/** 일반 /bonus/ 페이지 상단의 핵심 요약 박스. */
function bonusKeyBox() {
  const r30 = bonusAt(60_000_000, 30_000_000, '2026');
  const r10 = bonusAt(60_000_000, 10_000_000, '2026');
  const r50 = bonusAt(60_000_000, 50_000_000, '2026');
  const r27 = bonusAt(60_000_000, 30_000_000, '2027');
  const diff = r30.bonusNet - r27.bonusNet;
  return `<div class="keybox">
  <strong class="keybox-title">핵심 요약</strong>
  <ul>
    <li><strong>연봉 6,000만원 + 성과급 3,000만원</strong> → 실수령 <b>${bWon(r30.bonusNet)}</b>·공제율 <b>${bPct(r30.bonusEffectiveRate)}</b> (같은 사람 평소 실효세율 ${bPct(r30.baseEffectiveRate)})</li>
    <li>성과급 <b>1,000만원</b> → ${bWon(r10.bonusNet)} (${bPct(r10.bonusEffectiveRate)}) · <b>5,000만원</b> → ${bWon(r50.bonusNet)} (${bPct(r50.bonusEffectiveRate)})</li>
    <li><strong>2027년 1월 지급분</strong>은 2027년 요율로 같은 3,000만원에 실수령 <b>${bWon(r27.bonusNet)}</b> — 2026년 요율보다 ${bWon(diff)} 적습니다(국민연금 10%·장기요양 13.90%·고용보험 2.0% 적용, 고용산재보험료징수법 시행령 제12조 대통령령 제37053호)</li>
    <li><strong>삼성전자 OPI는 연봉 대비</strong>, <strong>SK하이닉스 PS·삼성 TAI·현대차·LG전자는 월 기본급 대비</strong> — 같은 %라도 금액이 크게 다릅니다.</li>
  </ul>
  <p class="keybox-note">가정: 월 비과세 20만원(식대), 부양가족 본인 1명, 표준세액공제 13만원. 연말정산 최종 기준이며 지급 시 원천징수(간이세액표)와 다를 수 있습니다.</p>
</div>`;
}

/** 회사별 페이지 상단 핵심 요약 박스 — 최근 보도 지급률로 계산한 예시 포함. */
function companyKeyBox(company) {
  const ex = (company.examples ?? []).map((e) => ({ ...e, r: bonusCalc.compute(e) }));
  const r27 = bonusAt(60_000_000, 30_000_000, '2027');
  const examplesHtml = ex
    .slice(0, 2)
    .map(({ label, r }) => `<li>${esc(label)} → 세전 <b>${bWon(r.bonusAmount)}</b>, 실수령 <b>${bWon(r.bonusNet)}</b>·공제율 <b>${bPct(r.bonusEffectiveRate)}</b> (2026년 요율)</li>`)
    .join('\n    ');
  return `<div class="keybox">
  <strong class="keybox-title">핵심 요약</strong>
  <ul>
    ${examplesHtml}
    <li><strong>2027년 1월 지급분</strong>(2027년 요율)은 연봉 6,000만원·성과급 3,000만원 기준 실수령 <b>${bWon(r27.bonusNet)}</b> — 국민연금 10%·장기요양 13.90%·고용보험 2.0% 적용(고용산재보험료징수법 시행령 제12조 대통령령 제37053호)</li>
    <li>${esc(company.name)} ${company.schemes.map((sc) => (sc.short ?? sc.name.split(' ')[0])).join('·')} 산정 기준은 ${company.schemes.map((sc) => `${(sc.short ?? sc.name.split(' ')[0])} ${sc.basis === 'monthlyBase' ? '월 기본급 대비' : '연봉 대비'}`).join(', ')}이며, <strong>지급률은 회사 발표값을 직접 넣습니다.</strong></li>
  </ul>
  <p class="keybox-note">가정: 월 비과세 20만원(식대), 부양가족 본인 1명, 표준세액공제 13만원, 연말정산 최종 기준. 위 예시는 보도된 과거 지급률을 기준 연봉·기본급에 넣어 계산한 가정이며 다음 지급률을 예측한 값이 아닙니다.</p>
</div>`;
}

/** 회사별 최근 보도 지급률 예시 표. */
function companyExampleTable(company) {
  const rows = (company.examples ?? [])
    .map((e) => {
      const r26 = bonusCalc.compute({ ...e, rateYear: '2026' });
      const r27 = bonusCalc.compute({ ...e, rateYear: '2027' });
      return `<tr><td>${esc(e.label)}</td><td class="val">${bNum(r26.bonusAmount)}</td><td class="val"><strong>${bNum(r26.bonusNet)}</strong></td><td class="val">${bPct(r26.bonusEffectiveRate)}</td><td class="val">${bNum(r27.bonusNet)}</td><td class="val">${bPct(r27.bonusEffectiveRate)}</td></tr>`;
    })
    .join('\n');
  if (!rows) return '';
  return `<h2 class="sec" id="company-examples">최근 보도 지급률로 계산한 예시</h2>
<p class="sec-note">아래 지급률은 언론 보도·사내 공지 보도를 정리한 과거 값(기준일 ${esc(company.asOf ?? SITE.updated)})입니다. 기준 연봉·월 기본급에 대입해 계산한 가정이며 다음 지급률을 예측한 값이 아닙니다.</p>
<div class="steps-wrap">
<table class="steps">
  <thead><tr><th>예시 (보도 기준)</th><th>세전 성과급</th><th>실수령액 (2026년 요율)</th><th>공제율</th><th>실수령액 (2027년 요율)</th><th>공제율</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
</div>
<p class="table-note">단위: 원. 월 비과세 20만원(식대), 부양가족 본인 1명, 표준세액공제 13만원 기준입니다. ${BONUS_2027_NOTE}</p>`;
}

function calcPage(calc) {
  const values = defaultValues(calc);
  const result = calc.compute(values);
  const sources = collectSources(result);
  // 계산기 자체 FAQ 뒤에 해설 쪽에 따로 쓴 Q&A 를 붙인다(같은 질문은 중복하지 않는다).
  const baseFaq = calc.faq ?? [];
  const extraFaq = (CALC_ARTICLES[calc.slug]?.faq ?? []).filter((f) => !baseFaq.some((b) => b.q === f.q));
  const faq = [...baseFaq, ...extraFaq];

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

  if (faq.length) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({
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
    ${calc.slug === 'bonus' ? bonusKeyBox() : ''}
  </div>

  <div class="layout">
    <form class="panel sticky" id="calc-form" autocomplete="off">
      ${renderForm(calc)}
      <noscript><div class="hint" style="margin-top:12px">JavaScript 가 꺼져 있어 값을 바꿔도 다시 계산되지 않습니다. 아래는 기본값 기준 결과입니다.</div></noscript>
    </form>

    <div>
      <div id="result">${renderResult(result)}</div>

      ${calc.slug === 'bonus' ? bonusAmountTable() : ''}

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

      ${renderCalcArticle(calc.slug)}

      ${renderFaq(faq)}

      ${related ? `<h2 class="sec">함께 보면 좋은 계산기</h2><div class="related">${related}</div>` : ''}

      ${renderRelatedGuides(calc.slug)}

      <p class="disclaimer">이 계산기는 ${SITE.year}년 기준 법령·고시를 반영한 <strong>참고용</strong> 도구입니다. ${esc(SITE.name)}는 개인이 운영하는 독립 서비스이며, 계산 결과는 세무·법률 자문이 아닙니다. 개인의 공제 항목과 사업장 사정에 따라 실제 금액은 달라질 수 있으며, 계산 결과에 법적 효력은 없습니다. 계산 로직 전체는 <a href="${SITE.repo}" target="_blank" rel="noopener">GitHub 에 공개</a>돼 있어 직접 검증할 수 있습니다.</p>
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

/**
 * 회사별 성과급 페이지.
 *
 * 계산 엔진은 일반 성과급 계산기와 **완전히 같다**. 회사마다 다른 것은 산정 기준
 * (연봉 대비냐 월 기본급 대비냐)뿐이고, 그것만 입력 기본값으로 바꿔 끼운다.
 * 지급률은 매년 발표되는 값이라 절대 계산에 박지 않는다.
 */
function companyBonusPage(company) {
  const primary = company.schemes[0];
  const defaultRate = primary.defaultRate ?? Math.min(primary.cap, primary.basis === 'monthlyBase' ? 100 : 30);
  const overrides = {
    mode: primary.basis,
    bonusRate: defaultRate,
  };

  // 입력 정의를 복제해 기본값만 갈아끼운다 (원본은 건드리지 않는다)
  const inputs = bonusCalc.inputs.map((def) =>
    overrides[def.name] !== undefined ? { ...def, default: overrides[def.name] } : def,
  );
  const values = { ...defaultValues({ inputs }), ...overrides };
  const result = bonusCalc.compute(values);
  const sources = collectSources(result);

  const schemeCards = company.schemes
    .map(
      (sc) => `<div class="scheme">
  <h3>${esc(sc.name)}${sc.formerly ? ` <span class="former">${esc(sc.formerly)}</span>` : ''}</h3>
  <dl>
    <div><dt>산정 기준</dt><dd>${sc.basis === 'monthlyBase' ? '월 기본급 대비 %' : '연봉 대비 %'}</dd></div>
    <div><dt>한도·상한</dt><dd>${esc(sc.capNote ?? `${sc.cap}%`)}</dd></div>
    <div><dt>지급 주기</dt><dd>${esc(sc.when)}</dd></div>
  </dl>
  <p>${sc.desc}</p>
</div>`,
    )
    .join('\n');

  const factsRows = (company.facts ?? [])
    .map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td class="note">${esc(v)}</td></tr>`)
    .join('\n');
  const factsTable = factsRows
    ? `<div class="steps-wrap"><table class="steps"><thead><tr><th>항목</th><th>${esc(company.name)} 성과급 구조</th></tr></thead><tbody>${factsRows}</tbody></table></div>`
    : '';

  const recentRows = (company.recentRows ?? [])
    .map(
      (row) =>
        `<tr>${row.map((cell, i) => `<td${i === 1 ? ' class="val"' : i === 0 ? '' : ' class="note"'}>${esc(cell)}</td>`).join('')}</tr>`,
    )
    .join('\n');
  const recentTable = recentRows
    ? `<h2 class="sec">${esc(company.recentTitle ?? '최근 공개된 지급률 (보도 기준)')}</h2>
<p class="sec-note">${esc(company.recentNote ?? '')}</p>
<div class="steps-wrap"><table class="steps"><thead><tr>${(company.recentColumns ?? []).map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${recentRows}</tbody></table></div>
<p class="table-note" style="font-size:12.5px;color:var(--fg-faint)">기준일 ${esc(company.asOf ?? SITE.updated)}. 보도·공지 정리이며 회사 공식 자료가 아닙니다.</p>`
    : '';

  const stepsList = (company.steps ?? []).length
    ? `<h2 class="sec">이 회사 성과급을 계산기에 넣는 순서</h2>\n<ul class="notes">\n${company.steps.map((t) => `<li>${t}</li>`).join('\n')}\n</ul>`
    : '';

  const compareList = (company.compare ?? []).length
    ? `<h2 class="sec">다른 회사와 비교하면</h2>\n<ul class="notes">\n${company.compare.map((t) => `<li>${t}</li>`).join('\n')}\n</ul>`
    : '';

  const mistakesList = (company.mistakes ?? []).length
    ? `<h2 class="sec">흔한 실수</h2>\n<ul class="notes">\n${company.mistakes.map((t) => `<li>${t}</li>`).join('\n')}\n</ul>`
    : '';

  const others = BONUS_COMPANIES.filter((c) => c.slug !== company.slug)
    .map((c) => `<a href="../${c.slug}/">${esc(c.name)} 성과급</a>`)
    .join('');

  const baseFaq = [
    {
      q: `${company.name} 성과급은 얼마나 나오나요?`,
      a: `지급률은 매년 달라지고 회사가 공식 발표합니다. 이 사이트는 확인되지 않은 지급률을 추정하지 않습니다. 위 “최근 공개된 지급률”은 보도 기준 참고값이고, 발표된 지급률을 계산기에 넣으면 <b>세금을 뗀 실수령액</b>을 정확히 계산해 드립니다.`,
    },
    {
      q: '왜 성과급에서 이렇게 많이 떼나요?',
      a: '성과급은 따로 과세되는 게 아니라 그해 근로소득에 합산됩니다. 이미 쌓인 연봉 <b>위에</b> 얹히므로 평소 실효세율이 아니라 가장 높은 세율 구간(한계세율)부터 맞습니다. 그래서 체감보다 훨씬 많이 빠집니다.',
    },
    {
      q: '회사가 준 금액과 계산 결과가 다릅니다',
      a: '지급 시점에는 국세청 간이세액표(상여금 특례)로 임시 원천징수하고, 최종 세액은 연말정산에서 정해집니다. 이 계산기는 <b>연말정산까지 끝난 최종 기준</b>이라 지급 명세서와 다를 수 있고, 그 차이는 연말정산 때 정산됩니다.',
    },
  ];
  const companyFaq = (company.faq ?? []).filter((f) => !baseFaq.some((b) => b.q === f.q));
  const faq = [...companyFaq, ...baseFaq];

  const relatedGuides = (company.guides ?? [])
    .map((g) => byGuideSlug[g])
    .filter(Boolean)
    .map((g) => `<a href="/guides/${g.slug}/">${esc(g.h1)}</a>`)
    .join('');
  const guidesBlock = relatedGuides
    ? `<h2 class="sec">더 읽으면 좋은 실속 가이드</h2>\n<div class="related">${relatedGuides}</div>`
    : '';

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `${company.name} 성과급 계산기`,
      url: `${SITE.baseUrl}/bonus/${company.slug}/`,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'All',
      inLanguage: 'ko-KR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE.baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: '성과급 계산기', item: `${SITE.baseUrl}/bonus/` },
        { '@type': 'ListItem', position: 3, name: company.name, item: `${SITE.baseUrl}/bonus/${company.slug}/` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') },
      })),
    },
  ];

  const body = `
<div class="wrap">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../../">홈</a> › <a href="../">성과급 계산기</a> › ${esc(company.name)}</nav>
    <h1>${esc(company.name)} 성과급 계산기 — ${esc(company.schemes.map((sc) => (sc.short ?? sc.name.split(' ')[0])).join('·'))} 실수령액</h1>
    <p class="summary">${esc(company.name)} 성과급에서 소득세와 4대보험을 떼면 실제로 얼마가 들어오는지 2026·2027년 요율로 계산합니다. ${esc(company.name)}의 산정 기준(${company.schemes.map((sc) => (sc.short ?? sc.name.split(' ')[0])).join('·')})에 맞춰 입력 방식이 미리 설정돼 있고, 지급률은 직접 넣으시면 됩니다.</p>
    ${companyKeyBox(company)}
  </div>

  <div class="notice">
    <strong>지급률은 넣어드리지 않습니다.</strong> 실제 지급률은 매년 실적·사업부·협상에 따라 달라지고 회사가 공식 발표합니다.
    확정되지 않은 수치를 넣으면 계산 전체가 틀어지므로, 이 페이지는 <strong>산정 기준만</strong> 맞춰두고 지급률은 직접 받습니다. 발표된 지급률을 입력하면 세금·4대보험을 뺀 실수령액을 바로 시뮬레이션할 수 있습니다.
    아래 제도 설명과 “최근 공개된 지급률”은 언론 보도·사내 공지 보도를 정리한 것이며 ${esc(company.name)} 공식 자료가 아닙니다(기준일 ${esc(company.asOf ?? SITE.updated)}).
  </div>

  <h2 class="sec">${esc(company.name)}의 성과급 제도</h2>
  <p class="sec-note">${company.intro}</p>
  <div class="schemes">${schemeCards}</div>

  ${factsTable}

  ${recentTable}

  ${companyExampleTable(company)}

  <h2 class="sec">실수령액 계산</h2>
  <div class="layout">
    <form class="panel sticky" id="calc-form" autocomplete="off">
      ${inputs.map(renderField).join('\n')}
      <noscript><div class="hint" style="margin-top:12px">JavaScript 가 꺼져 있어 값을 바꿔도 다시 계산되지 않습니다.</div></noscript>
    </form>
    <div>
      <div id="result">${renderResult(result)}</div>

      ${bonusAmountTable()}

      ${
        sources.length
          ? `<div class="sources-box"><h2>이 계산에 쓴 근거</h2><ul>${sources
              .map(
                (sc) =>
                  `<li><a href="${esc(sc.source)}" target="_blank" rel="noopener nofollow">${esc(sc.sourceLabel)}</a></li>`,
              )
              .join('')}</ul></div>`
          : ''
      }

      ${stepsList}

      ${compareList}

      ${mistakesList}

      <h2 class="sec">자주 묻는 질문</h2>
      <div class="faq">
        ${faq
          .map((f) => `<details><summary>${esc(f.q)}</summary><div class="a">${f.a}</div></details>`)
          .join('\n        ')}
      </div>

      <h2 class="sec">다른 회사</h2>
      <div class="related">${others}<a href="../">일반 성과급 계산기</a></div>

      ${guidesBlock}

      <p class="disclaimer">이 페이지는 ${esc(company.name)}와 아무 관련이 없는 독립 계산기입니다. 제도·지급률 설명은 공개된 보도와 공지를 정리한 것이므로 정확한 내용은 회사 공식 발표를 확인하세요. 세금 계산 로직은 <a href="${SITE.repo}" target="_blank" rel="noopener">공개돼 있습니다</a>.</p>
    </div>
  </div>
</div>`;

  const schemeShort = company.schemes.map((sc) => (sc.short ?? sc.name.split(' ')[0])).join('·');
  const ex0 = company.examples?.[0] ? bonusCalc.compute(company.examples[0]) : null;
  const exLine = ex0
    ? `${company.examples[0].label}이면 세전 ${bNum(ex0.bonusAmount)}원 중 실수령 ${bNum(ex0.bonusNet)}원(공제율 ${bPct(ex0.bonusEffectiveRate)}).`
    : '';

  return layout({
    title: `${company.name} 성과급 계산기 2027 — ${schemeShort} 실수령액·세금 공제율`,
    description: `${company.name} 성과급(${schemeShort})에서 소득세와 4대보험을 떼면 실제로 얼마가 들어오는지 2026·2027년 요율로 계산합니다. ${exLine} 최근 보도 지급률·산정 기준·흔한 실수를 정리했습니다.`,
    path: `bonus/${company.slug}`,
    body,
    calcSlug: 'bonus',
    ogSlug: 'bonus',
    jsonLd,
  });
}

/** 카테고리별 간단한 선 아이콘. 장식용이라 aria-hidden 으로 둔다. */
const CATEGORY_ICONS = {
  '급여·노동':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><path d="M7 15h4"/></svg>',
  금융: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/></svg>',
  부동산:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/></svg>',
  세금: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  생활: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
};

/** 홈 계산기 카드 — 분류 아이콘 + 짧은 배지로 구분한다. */
function calcCard(c) {
  // 첫 문장만 자른다. 그냥 '.' 로 자르면 "이자소득세 15.4%" 의 소수점에 걸리므로
  // 한국어 종결어미 '다' 뒤의 마침표에서만 자른다.
  const first = c.summary.split(/(?<=다)\.\s/)[0].replace(/\.$/, '');
  const season = SEASONS[c.slug];
  return `<a class="card calc-card${MOST_SEARCHED.includes(c.slug) ? ' feat' : ''}" href="${c.slug}/" data-search="${esc([c.h1, c.slug, ...(c.keywords ?? [])].join(' '))}" data-category="${esc(c.category)}"${season?.months?.length ? ` data-season="${season.months.join(',')}"` : ''}>
  <span class="card-icon" aria-hidden="true">${CATEGORY_ICONS[c.category] ?? ''}</span>
  <span class="card-kicker"><span class="cat-badge">${esc(CATEGORY_META[c.category]?.short ?? c.category)}</span>${cardTag(c)}</span>
  <h3>${esc(c.h1)}</h3>
  <p>${esc(first)}.</p>
  <span class="card-more">계산하기 <span aria-hidden="true">→</span></span>
</a>`;
}

/** 가이드 카드 — 대표 OG 이미지를 썸네일로 얹는다. */
function guideCard(g, { linkBase = '', imgBase = '', badge = '' } = {}) {
  const minutes = readingMinutes(g);
  return `<a class="card guide-card" href="${linkBase}${g.slug}/">
  <span class="guide-thumb"><img src="${imgBase}og/${g.slug}.png" width="1200" height="630" loading="lazy" decoding="async" alt=""></span>
  <span class="guide-body">
    <span class="card-kicker"><span class="cat-badge">${esc(g.category)}</span>${badge ? `<span class="tag">${esc(badge)}</span>` : ''}</span>
    <h3>${esc(g.h1)}</h3>
    <p>${esc(g.summary)}</p>
    <span class="meta">${esc(g.updated)} · 읽는 시간 약 ${minutes}분</span>
  </span>
</a>`;
}

/** 홈에는 최신 3편과 인기 3편만 추린다. 전체 30편은 /guides/ 에서 본다. */
const HOME_GUIDE_PICKS = [
  { slug: 'health-checkup-2027', badge: '최신' },
  { slug: 'double-discount-calculation-2027', badge: '최신' },
  { slug: 'property-tax-calculation-2027', badge: '최신' },
  { slug: 'salary-take-home-pay-2026', badge: '인기' },
  { slug: 'year-end-tax-refund-checklist-2026', badge: '인기' },
  { slug: 'dividend-tax-financial-income-2026', badge: '인기' },
];

function homePage() {
  const groups = byCategory
    .map(
      (g) => `<section class="cat" data-cat="${esc(g.name)}" id="cat-${esc(CATEGORY_META[g.name]?.id ?? '')}">
  <div class="cat-head"><h2>${esc(g.name)}</h2><span class="cat-count">${g.items.length}종</span></div>
  <div class="grid">
    ${g.items.map(calcCard).join('\n    ')}
  </div>
</section>`,
    )
    .join('\n');

  const guidePicks = HOME_GUIDE_PICKS.map((p) => ({ ...byGuideSlug[p.slug], badge: p.badge })).filter((g) => g.slug);

  // 홈 히어로에 미리 박아둘 기본 계산 (연봉 5,000만 · 비과세 20만 · 본인 1명)
  const demo = computeSalary({ annualSalary: 50_000_000, nonTaxableMonthly: 200_000, dependents: 1 });

  // 사이트 전체가 인용하는 법령·고시 출처의 실제 개수 (하드코딩하면 늘 어긋난다)
  const sourceCount = new Set(
    CALCULATORS.flatMap((c) =>
      (c.compute(defaultValues(c)).steps ?? []).map((s) => s.source?.source).filter(Boolean),
    ),
  ).size;

  const tabs = [{ tab: 'all', label: '전체' }, ...NAV_CATEGORIES.map((m) => ({ tab: m.name, label: m.name }))];

  const body = `
<div class="home">
  <section class="home-hero">
    <div class="wrap">
      <p class="eyebrow">${SITE.year}년 기준 · ${SITE.updated.slice(5).replace('-', '월 ')}일 확인</p>
      <h1>답만 주는 계산기는<br>믿을 근거가 없습니다.</h1>
      <p class="hero-sub">연봉부터 상속세까지 ${CALCULATORS.length}종. 계산 과정과 법령 근거를 함께 보여줍니다.</p>

      <section class="try-card" aria-label="연봉 실수령액 미니 계산기">
        <h2 class="try-title">지금 바로 — 내 연봉의 실수령액은?</h2>
        <div class="row">
          <div class="in">
            <label for="try-salary">연봉 (세전)</label>
            <div class="input-row">
              <input type="number" id="try-salary" value="50000000" min="0" step="1000000" inputmode="numeric">
              <span class="unit">원</span>
            </div>
            <div class="readout" data-try-readout>5,000만원</div>
          </div>
          <div class="out">
            <div class="k">월 실수령액</div>
            <div class="v" data-try-net>${comma(demo.monthlyNet)}원</div>
            <div class="sub" data-try-sub>4대보험·소득세로 월 ${comma(demo.monthlyDeductionTotal)}원이 빠집니다</div>
          </div>
        </div>
        <div class="mini" data-try-mini role="img" aria-label="세전 월급의 구성: 실수령액, 4대보험, 세금">
          <span class="s1" style="flex:${demo.monthlyNet} 1 0"></span>
          <span class="s2" style="flex:${demo.insurance.total} 1 0"></span>
          <span class="s3" style="flex:${demo.monthlyIncomeTax + demo.monthlyLocalTax} 1 0"></span>
        </div>
        <div class="mini-legend">
          <span><i class="s1"></i>실수령액</span>
          <span><i class="s2"></i>4대보험</span>
          <span><i class="s3"></i>소득세·지방소득세</span>
        </div>
        <div class="more"><a class="btn-pill" href="salary/">공제 과정을 한 줄씩 펼쳐보기 →</a></div>
      </section>

      <p class="trust-line">
        <span>법령·고시 근거 <b>${sourceCount}</b>곳</span>
        <span>자동 테스트 <b>${SITE.testCount}</b>개</span>
        <a href="${SITE.repo}" target="_blank" rel="noopener">계산 로직 전체 공개</a>
        <a href="about/">무엇을 반영하지 않았는지</a>
        <a href="editorial/">운영·편집 원칙</a>
        <a href="updates/">업데이트 내역</a>
      </p>
    </div>
  </section>

  <section class="home-calcs" id="calcs">
    <div class="wrap">
      <div class="section-head">
        <p class="eyebrow">계산기 ${CALCULATORS.length}종</p>
        <h2>필요한 계산기를 찾아 바로 쓰세요</h2>
        <p class="section-sub">분류를 고르거나 이름으로 검색할 수 있습니다. 모든 계산기는 계산 과정과 법령 근거를 함께 보여줍니다.</p>
      </div>

      <div class="tabs" role="tablist" aria-label="계산기 분류">
        ${tabs.map((t, i) => `<button class="tab${i === 0 ? ' is-active' : ''}" type="button" role="tab" aria-selected="${i === 0 ? 'true' : 'false'}" data-tab="${esc(t.tab)}">${esc(t.label)}</button>`).join('\n        ')}
      </div>

      <div class="finder-row">
        <div class="finder">
          <input type="search" id="finder" placeholder="계산기 검색 — 예: 연봉, 취득세, 퇴직" autocomplete="off" aria-label="계산기 검색">
        </div>
        <div class="finder-count" data-finder-count aria-live="polite"></div>
      </div>

      ${groups}

      <section class="cat cat-extra" data-extra>
        <div class="cat-head"><h2>표로 바로 보기</h2><span class="cat-count">2종</span></div>
        <div class="grid">
          <a class="card calc-card" href="salary-table/">
            <span class="card-icon" aria-hidden="true">${CATEGORY_ICONS['급여·노동']}</span>
            <span class="card-kicker"><span class="cat-badge">표</span></span>
            <h3>연봉별 실수령액표</h3>
            <p>연봉 2,000만~1억원을 100만원 단위로, 2026년 요율을 적용한 월 실수령액을 정리했습니다.</p>
            <span class="card-more">표 보기 <span aria-hidden="true">→</span></span>
          </a>
          <a class="card calc-card" href="rates/">
            <span class="card-icon" aria-hidden="true">${CATEGORY_ICONS['세금']}</span>
            <span class="card-kicker"><span class="cat-badge">표</span></span>
            <h3>2026년 요율 총정리</h3>
            <p>4대보험·최저임금·소득세·실업급여 요율을 출처와 함께 모았습니다. 모든 계산기가 이 값을 씁니다.</p>
            <span class="card-more">표 보기 <span aria-hidden="true">→</span></span>
          </a>
        </div>
      </section>
    </div>
  </section>

  <section class="home-guides" id="guides">
    <div class="wrap">
      <div class="section-head">
        <p class="eyebrow">실속 가이드</p>
        <h2>계산 전에 읽으면 좋은 글</h2>
        <p class="section-sub">표와 예시 숫자는 모두 이 사이트의 계산기와 같은 코드로 뽑아, 글과 계산 결과가 어긋나지 않습니다.</p>
      </div>
      <div class="grid guide-grid">
        ${guidePicks.map((g) => guideCard(g, { linkBase: 'guides/', imgBase: '', badge: g.badge })).join('\n        ')}
      </div>
      <div class="section-cta">
        <a class="btn-pill" href="guides/">가이드 ${GUIDES.length}편 전체 보기 →</a>
      </div>
    </div>
  </section>

  <section class="home-changes">
    <div class="wrap">
      <div class="section-head">
        <p class="eyebrow">${SITE.year}년 제도</p>
        <h2>${SITE.year}년에 바뀐 것</h2>
      </div>
      <ul class="notes">
        <li><strong>국민연금 9% → 9.5%</strong> — 1998년 이후 처음 올랐습니다. 근로자 부담은 4.5%에서 4.75%로 늘었습니다.</li>
        <li><strong>국민연금 기준소득월액 상한 637만 → 659만원</strong> — 2026년 7월 1일부터 적용됐습니다. 637만원으로 계산하는 곳은 이미 옛날 값입니다.</li>
        <li><strong>건강보험 7.09% → 7.19%</strong>, <strong>장기요양 12.95% → 13.14%</strong>(건강보험료 대비) — 처음으로 13%를 넘었습니다.</li>
        <li><strong>최저임금 10,030원 → 10,320원</strong> — 월 209시간 기준 2,156,880원입니다.</li>
        <li><strong>실업급여 상한 68,100원 / 하한 66,048원</strong> — 7년 만에 동시 인상됐지만 둘의 차이는 2,052원뿐입니다.</li>
      </ul>
    </div>
  </section>
</div>`;

  return layout({
    title: `${SITE.name} — ${SITE.year} 연봉·세금·배당 실수령액 계산기`,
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
        publisher: { '@type': 'Organization', name: SITE.name, url: `${SITE.baseUrl}/` },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: SITE.name,
        url: `${SITE.baseUrl}/`,
        description: SITE.tagline,
        sameAs: [SITE.repo],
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

/**
 * 라이선스·출처 페이지.
 *
 * 이 사이트는 MIT 라이선스로 공개된 kcalc 를 바탕으로 만들었고, MIT 는 "모든 복제물이나
 * 상당 부분에 저작권 고지와 허가 고지를 포함"할 것을 요구한다. 고지를 소스에만 두면
 * 배포물(docs/)에는 남지 않으므로, 배포물 자체에 페이지와 LICENSE.txt 를 함께 넣는다.
 */
function licensePage(licenseText) {
  const body = `
<div class="wrap narrow">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 라이선스</nav>
    <h1>라이선스와 출처</h1>
    <p class="summary">이 사이트의 계산 엔진은 MIT 라이선스로 공개된 오픈소스를 바탕으로 만들었습니다.</p>
  </div>

  <h2 class="sec">원저작물</h2>
  <ul class="notes">
    <li><strong>kcalc</strong> — <a href="${SITE.upstream}" target="_blank" rel="noopener">github.com/sweetheart-dev/kcalc</a></li>
    <li>저작권자: Copyright (c) 2026 IISweetHeartII</li>
    <li>라이선스: MIT License (전문은 아래)</li>
  </ul>

  <h2 class="sec">이 사이트에서 바꾼 것</h2>
  <ul class="notes">
    <li>연금저축·IRP 세액공제 계산기 추가 (연금저축 600만원·합산 900만원 한도, 15%/12% + 지방소득세 10%, 남은 한도와 추가 환급액)</li>
    <li>DSR 대출한도 계산기 추가 (은행 40%·2금융 50%, 스트레스 DSR 3단계, 원리금균등·원금균등 역산)</li>
    <li>해외주식 양도소득세 계산기 추가 (기본공제 250만원, 20% 단일세율 + 지방소득세, 외국납부세액공제)</li>
    <li>부동산 양도소득세 계산기 추가 (1세대 1주택 비과세·12억원 초과 안분, 장기보유특별공제 표1·표2, 다주택 중과, 단기세율)</li>
    <li>부동산 중개수수료(복비) 계산기 추가 (공인중개사법 시행규칙 별표 1 상한요율·한도액, 월세 거래금액 환산, 중개사 과세유형별 부가세)</li>
    <li>프리랜서 3.3% 실수령·환급 계산기 추가 (사업소득 원천징수 3%+0.3%, 실수령액 역산, 5월 종합소득세 참고 계산)</li>
    <li>주휴수당 포함 알바 급여 계산기 추가 (주 15시간 기준, 2026년 최저임금 대조, 3.3%·4대보험 공제 비교)</li>
    <li>배당금 실수령액·금융소득종합과세 계산기 추가 (원천징수 15.4%, 2,000만원 기준 비교과세, 배당가산·배당세액공제, 고배당기업 분리과세, 월 목표 배당 역산)</li>
    <li>배당 관련 세율·한도를 <code>src/data/rates.js</code> 에 출처와 함께 추가</li>
    <li>배당 계산기 OG 카드 추가, 이 라이선스 페이지와 <a href="../LICENSE.txt">LICENSE.txt</a> 를 배포물에 포함</li>
    <li>사이트 이름·문구를 자체 브랜드(${esc(SITE.name)})로 바꾸고, 개인정보처리방침·면책 문구 추가</li>
  </ul>
  <p class="sec-note">MIT 라이선스는 소프트웨어의 사용·수정·재배포를 허용하며, 저작권 고지와 허가 고지를 함께 넣을 것을 조건으로 합니다. 원저작물의 <strong>이름·상표·도메인·문구</strong>는 라이선스가 허용하는 대상이 아니므로, 이 사이트를 별도 도메인으로 운영할 때는 이름과 문구를 자체적으로 마련해야 합니다.</p>

  <h2 class="sec">MIT License</h2>
  <pre class="license">${licenseText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
</div>`;

  return layout({
    title: `라이선스와 출처 — ${SITE.name}`,
    description: '이 사이트가 바탕으로 한 오픈소스(kcalc, MIT)와 저작권 고지, 바꾼 내용을 밝힙니다.',
    path: 'license',
    body,
    ogSlug: 'default',
  });
}

function aboutPage() {  const body = `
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
    <li>의료비·교육비·기부금·월세·신용카드 등 <strong>특별세액공제</strong>와 연금계좌 세액공제. 표준세액공제 13만원만 넣었습니다. 해당 공제가 있다면 실제 세금은 이보다 적습니다. (자녀세액공제는 2026년 8월에 반영했습니다.)</li>
    <li>취득세의 생애최초 감면, 일시적 2주택 특례.</li>
    <li>양도소득세의 중과 제외 주택(지방 저가주택·일시적 2주택 등), 각종 감면, 분양권·토지·상가, 미등기 양도. 2026년 세제개편안(2028년 양도분부터 적용)도 반영하지 않았습니다.</li>
    <li>대출의 중도상환수수료, 거치기간, 변동금리 시나리오. DSR의 LTV·총부채한도·주택가격별 한도와 신용대출 산정만기 세부도 마찬가지입니다.</li>
    <li>퇴직소득세(퇴직금 계산기는 세전 금액입니다).</li>
  </ul>

  <h2 class="sec">어떻게 검증했나</h2>
  <p>계산 로직에는 500개가 넘는 자동 테스트가 붙어 있습니다. 세 종류로 짰습니다. ① 손으로 검산할 수 있는 값(예: 근로소득공제 구간별 금액), ② 외부에 공개된 기준값(예: 대출 1억·연 5%·30년 = 월 536,822원, 취득세 7.5억·85㎡ 이하 = 1,650만원), ③ 구조적 불변식(예: "연봉이 1만원 오르면 실수령액도 반드시 오른다"를 1,880개 구간에서 전수 확인). 여기에 더해 실제 Chrome 을 띄워 모든 계산기 페이지가 오류 없이 계산되는지도 매번 확인합니다.</p>
  <p>실제로 이 테스트가 버그를 잡았습니다. 고용보험료를 계산할 때 <code>3,000,000 × 0.009</code>가 부동소수점 때문에 26999.999…로 나와 절사하면 <strong>26,999원</strong>이 됐습니다. 정답은 27,000원입니다.</p>

  <h2 class="sec">한계</h2>
  <p class="disclaimer"><strong>${esc(SITE.name)}는 개인이 운영하는 독립 서비스입니다.</strong> 어떤 기관·회사와도 제휴하거나 그를 대리하지 않으며, 모든 계산 결과는 <strong>참고용</strong>으로 제공되는 것으로 <strong>세무·법률 자문이 아닙니다.</strong> 이 사이트는 법적 효력이 없으며, 실제 신고·납부는 국세청 홈택스, 4대사회보험 정보연계센터, 또는 세무사·노무사를 통해 확인하세요. 계산 결과로 인한 손해에 대해 책임지지 않습니다.</p>
  <p>오류를 발견하면 <a href="${SITE.repo}/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요. 근거와 함께 알려주시면 빠르게 고칩니다. 계산기에 입력한 값이 어떻게 다뤄지는지는 <a href="../privacy/">개인정보처리방침</a>에, 콘텐츠를 만들고 고치는 순서는 <a href="../editorial/">운영·편집 원칙</a>에 적었습니다.</p>
</div>`;

  return layout({
    title: `계산 근거와 한계 — ${SITE.name}`,
    description: '이 사이트가 어떤 법령에 근거해 계산하는지, 무엇을 반영하지 않았는지, 어떻게 검증했는지 밝힙니다.',
    path: 'about',
    body,
    ogSlug: 'default', // about 전용 OG 카드는 만들지 않는다
  });
}

/**
 * 연봉별 실수령액표 — 계산 엔진에서 직접 뽑는다.
 * 손으로 만든 표와 달리 계산기와 절대 어긋날 수 없고, 요율이 바뀌면 빌드 한 번으로 전부 갱신된다.
 */
function salaryTablePage() {
  const rows = [];
  for (let annual = 20_000_000; annual <= 100_000_000; annual += 1_000_000) {
    const r = computeSalary({ annualSalary: annual, nonTaxableMonthly: 200_000, dependents: 1 });
    rows.push({ annual, ...r });
  }

  const body = `
<div class="wrap">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 자료</nav>
    <h1>2026년 연봉별 실수령액표</h1>
    <p class="summary">연봉 2,000만원부터 1억원까지 100만원 단위로, 2026년 요율을 적용한 월 실수령액을 정리했습니다. 부양가족 본인 1명, 월 비과세 20만원 기준입니다.</p>
  </div>

  <h2 class="sec">한눈에 보기</h2>
  <p class="sec-note">이 표는 <a href="../salary/">연봉 실수령액 계산기</a>와 같은 코드로 계산했습니다. 조건을 바꾸려면 계산기를 쓰세요.</p>

  <details class="sched" open>
    <summary>연봉별 월 실수령액 (2026년 기준 · ${rows.length}행)</summary>
    <div class="scroll">
      <table>
        <thead><tr>
          <th>연봉(세전)</th><th>월 세전</th><th>4대보험</th><th>소득세+지방세</th><th>월 실수령액</th><th>연 실수령액</th><th>실효세율</th>
        </tr></thead>
        <tbody>
        ${rows
          .map(
            (r) => `<tr>
          <td>${comma(r.annual)}</td>
          <td>${comma(r.monthlyGross)}</td>
          <td>${comma(r.insurance.total)}</td>
          <td>${comma(r.monthlyIncomeTax + r.monthlyLocalTax)}</td>
          <td><strong>${comma(r.monthlyNet)}</strong></td>
          <td>${comma(r.annualNet)}</td>
          <td>${(r.effectiveTaxRate * 100).toFixed(2)}%</td>
        </tr>`,
          )
          .join('\n        ')}
        </tbody>
      </table>
    </div>
  </details>

  <h2 class="sec">이 표를 읽는 법</h2>
  <ul class="notes">
    <li><strong>연말정산 기준입니다.</strong> 회사가 매달 떼는 금액은 국세청 간이세액표를 따르므로 이 표와 다를 수 있고, 그 차이가 연말정산 때 환급되거나 추가 납부됩니다. 자세한 이유는 <a href="../about/">계산 근거와 한계</a>에 적었습니다.</li>
    <li><strong>4대보험은 비과세 20만원을 뺀 금액 기준</strong>으로 계산했습니다. 비과세가 없으면 공제액이 늘어 실수령액이 줄어듭니다.</li>
    <li><strong>부양가족이 늘면 실수령액이 늘어납니다.</strong> 1인당 150만원이 추가로 공제되기 때문입니다. 이 표는 본인 1명 기준입니다.</li>
    <li>의료비·교육비·월세·신용카드 등 <strong>특별세액공제는 반영하지 않았습니다.</strong> 해당 공제가 있으면 실수령액은 이보다 늘어납니다.</li>
    <li>실효세율은 <strong>세금만</strong>(소득세+지방소득세)을 연봉으로 나눈 값입니다. 4대보험은 세금이 아니라 보험료이므로 뺐습니다.</li>
  </ul>

  <h2 class="sec">함께 보면 좋은 것</h2>
  <div class="related">
    <a href="../salary/">연봉 실수령액 계산기</a>
    <a href="../reverse-salary/">실수령액 역산 계산기</a>
    <a href="../four-insurance/">4대보험 계산기</a>
    <a href="../rates/">2026년 요율 총정리</a>
  </div>
</div>`;

  return layout({
    title: '2026년 연봉별 실수령액표 — 2,000만원부터 1억원까지 한눈에',
    description:
      '2026년 요율(국민연금 9.5%, 건강보험 7.19%)을 적용한 연봉별 월 실수령액표. 연봉 2,000만~1억원을 100만원 단위로 정리했습니다.',
    path: 'salary-table',
    body,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        name: '2026년 연봉별 실수령액표',
        // Google Dataset 가이드: description 은 50자 이상 5,000자 이하. 짧으면 검색결과에서 제외된다.
        description:
          '2026년 4대보험 요율(국민연금 9.5%, 건강보험 7.19%, 장기요양보험 13.14%)과 근로소득세를 적용해 연봉 2,000만원부터 1억원까지 100만원 단위로 계산한 월·연 실수령액 표입니다. 부양가족 본인 1명, 월 비과세 20만원 기준이며 월 세전급여, 4대보험료, 소득세와 지방소득세, 월 실수령액, 연 실수령액, 실효세율을 담았습니다.',
        url: `${SITE.baseUrl}/salary-table/`,
        inLanguage: 'ko-KR',
        isAccessibleForFree: true,
        // license 는 Google 이 권장하는 항목이다. 사이트가 이미 공개한 라이선스·출처 페이지를 가리킨다.
        license: {
          '@type': 'CreativeWork',
          name: `${SITE.name} 라이선스와 출처`,
          url: `${SITE.baseUrl}/license/`,
        },
        keywords: ['연봉 실수령액', '2026년 4대보험 요율', '근로소득세', '연봉별 월급 실수령액'],
        temporalCoverage: '2026',
        creator: { '@type': 'Organization', name: SITE.name },
      },
    ],
  });
}

/** 2026년 요율 총정리 — rates.js 에서 직접 뽑으므로 계산기와 절대 어긋나지 않는다. */
function ratesPage() {
  const insuranceRows = [];
  for (let m = 2_000_000; m <= 10_000_000; m += 500_000) {
    const p = employeePremiums(m);
    insuranceRows.push({ m, ...p });
  }

  const srcLink = (r) =>
    `<a href="${esc(r.source)}" target="_blank" rel="noopener nofollow">${esc(r.sourceLabel)}</a>`;

  const body = `
<div class="wrap">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 자료</nav>
    <h1>2026년 요율 총정리</h1>
    <p class="summary">4대보험·최저임금·소득세·실업급여 등 2026년에 적용되는 요율을 출처와 함께 모았습니다. 이 사이트의 모든 계산기가 여기 적힌 값을 그대로 씁니다.</p>
  </div>

  <h2 class="sec">2026년에 바뀐 것</h2>
  <ul class="notes">
    <li><strong>국민연금 9% → 9.5%</strong> — 1998년 이후 처음 인상됐습니다. 근로자 부담은 4.5%에서 4.75%로 늘었습니다.</li>
    <li><strong>국민연금 기준소득월액 상한 637만 → 659만원</strong>, 하한 40만 → 41만원. <strong>2026년 7월 1일부터</strong> 적용됩니다. 이 값은 매년 7월에 갱신되므로, 아직 637만원으로 계산하는 자료는 2026년 6월 30일까지의 기준입니다.</li>
    <li><strong>건강보험 7.09% → 7.19%</strong> — 근로자 부담 3.595%.</li>
    <li><strong>장기요양보험 12.95% → 13.14%</strong>(건강보험료 대비) — 처음으로 13%를 넘었습니다.</li>
    <li><strong>최저임금 10,030원 → 10,320원</strong> (2.9% 인상). 월 209시간 기준 2,156,880원.</li>
    <li><strong>실업급여 상한 68,100원 / 하한 66,048원</strong> — 7년 만에 동시 인상됐지만 차이는 2,052원뿐입니다.</li>
    <li><strong>다주택 양도세 중과 2026년 5월 10일 재개</strong> — 4년간의 한시 유예가 끝났습니다. 조정대상지역 2주택 +20%p, 3주택 이상 +30%p, 장기보유특별공제 배제.</li>
    <li><strong>스트레스 DSR 3단계</strong> — 2025년 7월 시행, 2026년 하반기 수도권·규제지역 주담대 3.0%p, 지방 주담대 0.75%p(연말까지), 신용대출 1.5%p(잔액 1억원 초과 시).</li>
  </ul>

  <h2 class="sec">4대보험 요율 (2026년)</h2>
  <table class="steps">
    <tbody>
      <tr><td><span class="lbl">국민연금</span><span class="note">총 9.5% · 기준소득월액 상한 ${comma(RATES.NATIONAL_PENSION.ceiling)}원 / 하한 ${comma(RATES.NATIONAL_PENSION.floor)}원 (${RATES.NATIONAL_PENSION.asOf})<br>${srcLink(RATES.NATIONAL_PENSION)}</span></td><td class="val">근로자 4.75%<br>사업주 4.75%</td></tr>
      <tr><td><span class="lbl">건강보험</span><span class="note">총 7.19% · 보수월액보험료 상한 월 ${comma(RATES.HEALTH_INSURANCE.monthlyCap)}원(근로자 ${comma(RATES.HEALTH_INSURANCE.employeeCap)}원)<br>${srcLink(RATES.HEALTH_INSURANCE)}</span></td><td class="val">근로자 3.595%<br>사업주 3.595%</td></tr>
      <tr><td><span class="lbl">장기요양보험</span><span class="note">건강보험료 × 13.14% (소득 대비 0.9448%)<br>${srcLink(RATES.LONG_TERM_CARE)}</span></td><td class="val">근로자 절반<br>사업주 절반</td></tr>
      <tr><td><span class="lbl">고용보험</span><span class="note">근로자는 실업급여 부담분만. 고용안정·직업능력개발 사업분은 사업주 전액.</span></td><td class="val">근로자 0.9%</td></tr>
      <tr><td><span class="lbl">산재보험</span><span class="note">업종별로 다르며 <strong>전액 사업주 부담</strong>입니다. 근로자 급여에서 공제되지 않습니다.</span></td><td class="val">근로자 0%</td></tr>
    </tbody>
  </table>

  <h2 class="sec">월급별 4대보험 공제액</h2>
  <p class="sec-note">보수월액(비과세 제외) 기준 근로자 부담분입니다. <a href="../four-insurance/">4대보험 계산기</a>로 직접 계산할 수도 있습니다.</p>
  <details class="sched" open>
    <summary>보수월액 200만~1,000만원 (${insuranceRows.length}행)</summary>
    <div class="scroll">
      <table>
        <thead><tr><th>보수월액</th><th>국민연금</th><th>건강보험</th><th>장기요양</th><th>고용보험</th><th>합계</th></tr></thead>
        <tbody>
        ${insuranceRows
          .map(
            (r) => `<tr><td>${comma(r.m)}</td><td>${comma(r.pension)}</td><td>${comma(r.health)}</td><td>${comma(r.longTermCare)}</td><td>${comma(r.employment)}</td><td><strong>${comma(r.total)}</strong></td></tr>`,
          )
          .join('\n        ')}
        </tbody>
      </table>
    </div>
  </details>
  <ul class="notes">
    <li>국민연금은 보수월액 <strong>${comma(RATES.NATIONAL_PENSION.ceiling)}원에서 멈춥니다.</strong> 그래서 근로자 부담 국민연금은 월 ${comma(Math.floor(RATES.NATIONAL_PENSION.ceiling * RATES.NATIONAL_PENSION.employeeRate))}원이 최대입니다. 표에서 그 위로는 금액이 같아집니다.</li>
    <li>건강보험도 상한이 있습니다. 직장가입자 보수월액보험료(가입자+사업주 합계) 상한은 월 ${comma(RATES.HEALTH_INSURANCE.monthlyCap)}원(근로자 몫 ${comma(RATES.HEALTH_INSURANCE.employeeCap)}원, 2026년)이고, 보수월액 약 ${comma(Math.ceil(RATES.HEALTH_INSURANCE.monthlyCap / RATES.HEALTH_INSURANCE.totalRate))}원에서 상한에 닿습니다. 표의 범위(1,000만원)에서는 아직 상한 전입니다.</li>
  </ul>

  <h2 class="sec">2027년 1월부터 바뀌는 요율</h2>
  <ul class="notes">
    <li><strong>국민연금 10%</strong>(근로자 5%) — 2026~2033년 매년 0.5%p 인상. 기준소득월액 상·하한은 2027년 6월 30일까지 659만·41만원.</li>
    <li><strong>건강보험 7.19% 동결</strong>(근로자 3.595%), 보수월액보험료 상한 월 ${comma(RATES.RATES_2027.healthInsurance.monthlyCap)}원(근로자 ${comma(RATES.RATES_2027.healthInsurance.employeeCap)}원) — 보건복지부고시 제2026-280호(2026.12.28·2027.1.1 시행).</li>
    <li><strong>장기요양 13.90%</strong>(건강보험료 대비, 소득 대비 0.9994%) — 장기요양위원회 의결(2026.10.30).</li>
    <li><strong>고용보험(실업급여) 2.0%</strong>(노사 각 1.0%) — 고용산재보험료징수법 시행령 제12조, 대통령령 제37053호(2026.12.31 공포·2027.1.1 시행)로 1.8%에서 인상.</li>
    <li><strong>실업급여 2027년 1월 1일 이후 이직자</strong> — 하한 ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyFloor)}원(최저임금 10,700원 × 8시간 × 80%), 상한 약 ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyCeiling)}원(기초일액 상한 117,614.4원 × 60%, 원 단위 절사). 고용보험법 시행령 제68조(대통령령 제37052호). 2026년 12월 31일 이전 이직자는 종전 ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyFloor)}~${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyCeiling)}원.</li>
    <li><strong>인적용역 원천징수 2.2%</strong>(소득세 2% + 지방소득세 0.2%) — 2027년 1월 1일 이후 지급분부터. 의료보건·보험모집인·방문판매원·음료품 계약배달 등은 3.3% 유지.</li>
  </ul>

  <h2 class="sec">최저임금 (2026년)</h2>
  <table class="steps">
    <tbody>
      <tr><td><span class="lbl">시간급</span></td><td class="val">${comma(RATES.MINIMUM_WAGE.hourly)}원</td></tr>
      <tr><td><span class="lbl">일급 (8시간)</span></td><td class="val">${comma(RATES.MINIMUM_WAGE.daily)}원</td></tr>
      <tr class="hl"><td><span class="lbl">월급 (209시간)</span><span class="note">주 40시간 + 유급주휴 8시간 기준<br>${srcLink(RATES.MINIMUM_WAGE)}</span></td><td class="val">${comma(RATES.MINIMUM_WAGE.monthly)}원</td></tr>
      <tr><td><span class="lbl">연봉 환산</span></td><td class="val">${comma(RATES.MINIMUM_WAGE.monthly * 12)}원</td></tr>
    </tbody>
  </table>

  <h2 class="sec">소득세 기본세율 (2026년 귀속)</h2>
  <p class="sec-note">세액 = 과세표준 × 세율 − 누진공제액. ${srcLink(RATES.INCOME_TAX_META)}</p>
  <div class="scroll">
    <table class="steps">
      <thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th></tr></thead>
      <tbody>
      ${RATES.INCOME_TAX_BRACKETS.map((b, i, arr) => {
        const from = i === 0 ? '0원' : `${comma(arr[i - 1].upTo)}원 초과`;
        const to = b.upTo === Infinity ? '' : ` ~ ${comma(b.upTo)}원 이하`;
        return `<tr><td>${from}${to}</td><td class="val">${(b.rate * 100).toFixed(0)}%</td><td class="val">${comma(b.progressiveDeduction)}원</td></tr>`;
      }).join('\n      ')}
      </tbody>
    </table>
  </div>

  <h2 class="sec">근로소득공제 (소득세법 제47조)</h2>
  <p class="sec-note">공제 한도 ${comma(RATES.EARNED_INCOME_DEDUCTION.cap)}원. ${srcLink(RATES.EARNED_INCOME_DEDUCTION)}</p>
  <table class="steps">
    <tbody>
      <tr><td>총급여 500만원 이하</td><td class="val">총급여 × 70%</td></tr>
      <tr><td>500만원 초과 ~ 1,500만원 이하</td><td class="val">350만원 + 초과분 × 40%</td></tr>
      <tr><td>1,500만원 초과 ~ 4,500만원 이하</td><td class="val">750만원 + 초과분 × 15%</td></tr>
      <tr><td>4,500만원 초과 ~ 1억원 이하</td><td class="val">1,200만원 + 초과분 × 5%</td></tr>
      <tr><td>1억원 초과</td><td class="val">1,475만원 + 초과분 × 2%</td></tr>
    </tbody>
  </table>

  <h2 class="sec">실업급여 (2026년·2027년 이직자)</h2>
  <table class="steps">
    <tbody>
      <tr><td><span class="lbl">1일 지급액</span><span class="note">평균임금의 60%. 상·하한 적용.<br>${srcLink(RATES.UNEMPLOYMENT_BENEFIT)}</span></td><td class="val">평균임금 × 60%</td></tr>
      <tr><td><span class="lbl">1일 상한액</span></td><td class="val">2026년 이직 ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyCeiling)}원<br>2027년 이직 약 ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyCeiling)}원</td></tr>
      <tr><td><span class="lbl">1일 하한액</span><span class="note">최저임금의 80% × 8시간</span></td><td class="val">2026년 이직 ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyFloor)}원<br>2027년 이직 ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyFloor)}원</td></tr>
    </tbody>
  </table>

  <h2 class="sec">상속·증여세율</h2>
  <div class="scroll">
    <table class="steps">
      <thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th></tr></thead>
      <tbody>
      ${RATES.GIFT_TAX_BRACKETS.map((b, i, arr) => {
        const from = i === 0 ? '0원' : `${comma(arr[i - 1].upTo)}원 초과`;
        const to = b.upTo === Infinity ? '' : ` ~ ${comma(b.upTo)}원 이하`;
        return `<tr><td>${from}${to}</td><td class="val">${(b.rate * 100).toFixed(0)}%</td><td class="val">${comma(b.progressiveDeduction)}원</td></tr>`;
      }).join('\n      ')}
      </tbody>
    </table>
  </div>
  <p class="sec-note">증여재산공제: 배우자 6억원 · 직계존속→성년자녀 5,000만원(미성년 2,000만원) · 기타친족 1,000만원. 10년 합산 기준입니다. <a href="../gift-tax/">증여세 계산기</a></p>

  <h2 class="sec">그 밖의 세율</h2>
  <table class="steps">
    <tbody>
      <tr><td><span class="lbl">지방소득세</span></td><td class="val">소득세액 × 10%</td></tr>
      <tr><td><span class="lbl">이자·배당 소득세</span><span class="note">소득세 14% + 지방소득세 1.4%. 합계 2,000만원을 넘으면 종합과세<br><a href="../dividend/">배당금 실수령액 계산기</a></span></td><td class="val">15.4%</td></tr>
      <tr><td><span class="lbl">주택 취득세 (매매)</span><span class="note">6억 이하 1% / 6~9억 (가액[억]×2/3−3)% / 9억 초과 3%<br><a href="../acquisition-tax/">취득세 계산기</a></span></td><td class="val">1~3%</td></tr>
      <tr><td><span class="lbl">연금계좌 세액공제</span><span class="note">연금저축 600만원 · IRP 합산 900만원 한도. 총급여 5,500만원 이하 15%(지방세 포함 16.5%) / 초과 12%(13.2%)<br><a href="../pension-tax/">연금저축·IRP 세액공제 계산기</a></span></td><td class="val">16.5% / 13.2%</td></tr>
      <tr><td><span class="lbl">인적용역 원천징수</span><span class="note">2027년 1월 1일 이후 지급분부터 일반 인적용역 소득세 2% + 지방소득세 0.2%. 의료보건·보험모집인·방문판매원·음료품 계약배달은 3.3% 유지(2026년 지급분 3.3%)<br><a href="../freelancer-tax/">프리랜서 원천징수 계산기</a></span></td><td class="val">2.2%<br>(3.3%)</td></tr>
      <tr><td><span class="lbl">주택 중개보수 상한</span><span class="note">매매 0.4~0.7% · 임대차 0.3~0.6% (구간별). 앞 구간은 한도액 적용<br><a href="../brokerage-fee/">중개수수료 계산기</a></span></td><td class="val">0.3~0.7%</td></tr>
      <tr><td><span class="lbl">주휴수당</span><span class="note">주 15시간 이상이면 min(주 소정근로, 40) ÷ 40 × 8시간분<br><a href="../part-time-pay/">알바 급여 계산기</a></span></td><td class="val">시급 × 8시간</td></tr>
      <tr><td><span class="lbl">연장근로 가산</span><span class="note">야간 0.5배 · 휴일 8h 이내 1.5배 / 초과 2배<br><a href="../overtime/">시간외수당 계산기</a></span></td><td class="val">통상임금 × 1.5</td></tr>
    </tbody>
  </table>

  <h2 class="sec">양도소득세·대출 규제 (2026년)</h2>
  <p class="sec-note">부동산·해외주식 양도소득세와 DSR 규제의 핵심 수치입니다. 각 계산기에서 내 조건으로 직접 계산할 수 있습니다.</p>
  <table class="steps">
    <tbody>
      <tr><td><span class="lbl">해외주식 양도소득세</span><span class="note">기본공제 250만원(국내·해외 합산 1회) · 소득세 20% + 지방소득세 2% = 22% (중소기업 주식 10%)<br><a href="../overseas-stock-tax/">해외주식 양도소득세 계산기</a></span></td><td class="val">22%</td></tr>
      <tr><td><span class="lbl">부동산 양도소득세</span><span class="note">기본세율 6~45% + 지방소득세 10% · 2년 미만 단기 70%(1년 미만)·60%(1~2년)<br><a href="../transfer-tax/">부동산 양도소득세 계산기</a></span></td><td class="val">6~45%</td></tr>
      <tr><td><span class="lbl">1세대 1주택 고가주택</span><span class="note">양도가액 12억원 초과분만 과세. (양도가액−12억)÷양도가액 비율<br><a href="../transfer-tax/">양도소득세 계산기</a></span></td><td class="val">12억원 초과분</td></tr>
      <tr><td><span class="lbl">장기보유특별공제</span><span class="note">표1(일반·다주택) 3년 6%~15년 30% · 표2(1세대 1주택, 2년 이상 거주) 보유 연 4% + 거주 연 4%, 합계 최대 80%<br><a href="../transfer-tax/">장특공제 계산</a></span></td><td class="val">최대 80%</td></tr>
      <tr><td><span class="lbl">조정대상지역 다주택 중과</span><span class="note">2026.5.10 재개 · 2주택 +20%p, 3주택 이상 +30%p, 장기보유특별공제 배제<br><a href="../transfer-tax/">다주택 양도세 계산</a></span></td><td class="val">+20%p / +30%p</td></tr>
      <tr><td><span class="lbl">DSR (총부채원리금상환비율)</span><span class="note">은행권 40% · 2금융권 50% · 총대출 1억원 초과 차주<br><a href="../dsr/">DSR 대출한도 계산기</a></span></td><td class="val">40% / 50%</td></tr>
      <tr><td><span class="lbl">스트레스 DSR 3단계</span><span class="note">수도권·규제지역 주담대 3.0%p · 지방 주담대 0.75%p(2026.12.31까지) · 신용대출 1.5%p(잔액 1억원 초과 시)<br><a href="../dsr/">스트레스 DSR 계산</a></span></td><td class="val">+0.75~3.0%p</td></tr>
    </tbody>
  </table>

  <p class="disclaimer">이 표의 값은 ${SITE.updated} 기준으로 확인했습니다. 요율과 세율은 법령 개정과 고시로 바뀌므로, 중요한 결정 전에는 원문 출처를 다시 확인하세요. 이 사이트의 모든 계산기는 <a href="${SITE.repo}/blob/main/src/data/rates.js" target="_blank" rel="noopener">단일 데이터 파일</a>에서 이 값들을 읽어 씁니다.</p>
</div>`;

  return layout({
    title: '2026년 요율 총정리 — 4대보험·최저임금·소득세·양도세',
    description:
      '2026년 4대보험 요율(국민연금 9.5%, 건강보험 7.19%, 장기요양 13.14%), 최저임금 10,320원, 소득세율표, 실업급여 상하한액과 양도소득세·DSR 규제를 출처와 함께 정리했습니다.',
    path: 'rates',
    body,
  });
}

/**
 * 실속 가이드 — 계산기 앞뒤에 오는 정보 글.
 *
 * 계산기 페이지와 같은 레이아웃·애드센스 스니펫·GA4·OG 카드를 쓴다. 다른 점은
 * 본문이 데이터(guides.js)에서 오고, 구조화 데이터가 WebApplication 이 아니라
 * Article 이라는 것뿐이다.
 */
const EXTRA_PAGE_LABELS = {
  'salary-table': '연봉별 실수령액표',
  rates: '2026년 요율 총정리',
  about: '계산 근거와 한계',
};

/** 가이드에서 계산기로 이어지는 링크 이름. bySlug 에 없는 자료 페이지는 따로 적는다. */
function relatedLabel(slug) {
  return bySlug[slug]?.h1 ?? EXTRA_PAGE_LABELS[slug] ?? slug;
}

function guidesIndexPage() {
  const cards = GUIDES.map((g) => guideCard(g, { imgBase: '../' })).join('\n    ');

  const body = `
<div class="page-hero-wrap">
  <div class="wrap">
    <header class="page-hero">
      <p class="eyebrow">실속 가이드</p>
      <h1>실속 가이드</h1>
      <p class="page-hero-sub">계산기를 쓰기 전에 알아두면 좋은 것들을 정리했습니다. 표와 예시 숫자는 모두 이 사이트의 계산기와 같은 코드로 뽑아, 글과 계산 결과가 어긋나지 않습니다.</p>
      <p class="guide-meta"><span>총 ${GUIDES.length}편</span><span>법령·요율 기준일 ${SITE.updated}</span></p>
    </header>
  </div>
</div>

<section class="band band-soft">
  <div class="wrap">
    <div class="grid guide-grid">
    ${cards}
    </div>
  </div>
</section>

<section class="band band-white">
  <div class="wrap">
    <h2 class="sec">가이드에서 자주 찾는 계산기</h2>
    <div class="related">
      <a href="../salary/">연봉 실수령액</a>
      <a href="../year-end/">연말정산 환급금</a>
      <a href="../pension-tax/">연금저축·IRP 세액공제</a>
      <a href="../dividend/">배당금·금융소득종합과세</a>
      <a href="../overseas-stock-tax/">해외주식 양도소득세</a>
      <a href="../salary-table/">연봉별 실수령액표</a>
    </div>
  </div>
</section>`;

  return layout({
    title: `실속 가이드 — 연봉·연말정산·배당 세금 이야기 | ${SITE.name}`,
    description:
      '연봉 실수령액 표, 연말정산 환급금 체크리스트, 배당소득세와 금융소득종합과세까지. 계산기와 같은 코드로 검산한 표와 예시로 정리한 실속 가이드입니다.',
    path: 'guides',
    body,
    ogSlug: 'default',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: '실속 가이드',
        url: `${SITE.baseUrl}/guides/`,
        inLanguage: 'ko-KR',
        description: '연봉 실수령액·연말정산·배당소득세를 표와 예시로 정리한 정보 글 모음',
        isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.baseUrl}/` },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: GUIDES.map((g, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: g.h1,
          url: `${SITE.baseUrl}/guides/${g.slug}/`,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE.baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: '실속 가이드', item: `${SITE.baseUrl}/guides/` },
        ],
      },
    ],
  });
}

function guidePage(g) {
  const index = GUIDES.findIndex((x) => x.slug === g.slug);
  const prev = index > 0 ? GUIDES[index - 1] : null;
  const next = index < GUIDES.length - 1 ? GUIDES[index + 1] : null;
  const url = `${SITE.baseUrl}/guides/${g.slug}/`;
  const minutes = readingMinutes(g);

  // 계산기·자료로 가는 카드. 글 아래에서 한눈에 고를 수 있게 카드형으로 둔다.
  const relatedCards = g.related
    .map((slug) => {
      const isCalc = Boolean(bySlug[slug]);
      return `<a class="link-card" href="../../${slug}/"><span class="lc-kicker">${isCalc ? '계산기' : '자료'}</span><span class="lc-title">${esc(relatedLabel(slug))}</span><span class="lc-go">${isCalc ? '바로 계산' : '열어 보기'} →</span></a>`;
    })
    .join('\n        ');

  // 가이드끼리 잇는 링크. 계산기로만 나가면 글이 서로 고립되어 크롤러가
  // 새 글을 발견하지 못한다. 색인 보류가 잦은 글은 특히 여기서 받쳐준다.
  const relatedGuideCards = (g.relatedGuides ?? [])
    .map((slug) => byGuideSlug[slug])
    .filter(Boolean)
    .map(
      (other) =>
        `<a class="link-card" href="../${other.slug}/"><span class="lc-kicker">가이드 · ${esc(other.category)}</span><span class="lc-title">${esc(other.h1)}</span><span class="lc-go">읽어 보기 →</span></a>`,
    )
    .join('\n        ');

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.h1,
      description: g.description,
      url,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      datePublished: g.published ?? g.updated,
      dateModified: g.updated,
      inLanguage: 'ko-KR',
      articleSection: g.category,
      keywords: g.keywords.join(', '),
      image: `${SITE.baseUrl}/og/${g.slug}.png`,
      author: { '@type': 'Organization', name: SITE.name, url: `${SITE.baseUrl}/` },
      publisher: { '@type': 'Organization', name: SITE.name, url: `${SITE.baseUrl}/` },
      isAccessibleForFree: true,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE.baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: '실속 가이드', item: `${SITE.baseUrl}/guides/` },
        { '@type': 'ListItem', position: 3, name: g.h1, item: url },
      ],
    },
  ];

  if (g.faq?.length) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: g.faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') },
      })),
    });
  }

  const body = `
<div class="wrap article-wrap">
  <header class="guide-head">
    <nav class="breadcrumb"><a href="../../">홈</a> › <a href="../">실속 가이드</a> › ${esc(g.category)}</nav>
    <p class="guide-kicker">${esc(g.category)}</p>
    <h1>${esc(g.h1)}</h1>
    <p class="guide-meta"><span>${esc(g.updated)} 발행</span><span>읽는 시간 약 ${minutes}분</span><span>${SITE.year}년 기준</span></p>
    <figure class="guide-cover">
      <img src="../../og/${g.slug}.png" width="1200" height="630" loading="eager" fetchpriority="high" decoding="async" alt="${esc(g.h1)} 대표 이미지">
    </figure>
  </header>

  <article class="article">
${g.body()}

${renderFaq(g.faq)}

    <p class="disclaimer">${g.disclaimer || `이 글의 세율·한도는 ${SITE.year}년 제도 기준이며 ${esc(SITE.updated)}에 확인했습니다. 계산 결과와 글의 숫자는 참고용으로, 세무·법률 자문이 아닙니다. 개인의 공제·소득 구성에 따라 실제 금액은 달라질 수 있으니 신고 전에는 국세청 홈택스나 세무사에게 확인하세요. 잘못된 부분을 발견하면 <a href="${SITE.repo}/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주세요.`}</p>

    <section class="article-related">
      <h2 class="sec">이 글에서 쓰는 계산기</h2>
      <div class="link-cards">
        ${relatedCards}
        <a class="link-card" href="../"><span class="lc-kicker">가이드</span><span class="lc-title">실속 가이드 전체</span><span class="lc-go">목록 보기 →</span></a>
      </div>
    </section>

    ${
      relatedGuideCards
        ? `<section class="article-related">
      <h2 class="sec">함께 읽으면 좋은 가이드</h2>
      <div class="link-cards">
        ${relatedGuideCards}
      </div>
    </section>`
        : ''
    }

    <nav class="guide-nav" aria-label="가이드 이동">
      <a href="../">← 가이드 목록</a>
      ${next ? `<a href="../${next.slug}/">${esc(next.h1)} →</a>` : prev ? `<a href="../${prev.slug}/">← ${esc(prev.h1)}</a>` : ''}
    </nav>
  </article>
</div>`;

  return layout({
    title: g.title,
    description: g.description,
    path: `guides/${g.slug}`,
    body,
    jsonLd,
    ogSlug: g.slug,
  });
}

/**
 * 개인정보처리방침.
 *
 * 필요한 이유가 두 가지다. ① 계산기에 넣는 값이 서버로 가지 않는다는 사실을 이용자가 확인할 수 있어야 한다.
 * ② Google AdSense 는 승인 심사에서 제3자 광고 쿠키와 거부 방법을 적은 방침 페이지를 요구한다.
 * 광고를 아직 게재하지 않는 지금도 "게재하면 이렇게 한다"를 미리 적어 두어, 광고를 붙이는 순간
 * 방침이 실제 동작과 어긋난 채로 남지 않게 한다.
 */
function privacyPage() {
  const body = `
<div class="wrap narrow">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 개인정보처리방침</nav>
    <h1>개인정보처리방침</h1>
    <p class="summary">${SITE.name}가 어떤 정보를 받고, 받지 않고, 어떻게 다루는지 적었습니다. 계산기에 넣은 값은 서버로 가지 않습니다.</p>
  </div>

  <h2 class="sec">한눈에 요약</h2>
  <ul class="notes">
    <li><strong>계산기에 입력한 값(연봉·배당금·집값 등)은 서버로 전송되지 않습니다.</strong> 전부 이용자의 브라우저 안에서만 계산되고 저장되지 않습니다.</li>
    <li><strong>회원가입·로그인이 없습니다.</strong> 이름·전화번호·주민등록번호 같은 개인정보를 받지 않습니다.</li>
    <li>사이트 운영을 위해 호스팅 사업자(Cloudflare)가 접속 기록을 처리할 수 있습니다.</li>
    <li>방문자 수 같은 이용 통계를 보기 위해 Google Analytics 4 를 쓰며, 이때 접속 기록 일부와 쿠키가 Google 에 전송됩니다. 끄는 방법은 아래 <a href="#analytics">3. 쿠키·이용 통계와 제3자 광고</a>에 적었습니다.</li>
    <li>Google AdSense 등 제3자 광고를 게재하는 경우, Google 이 쿠키를 사용해 맞춤형 광고를 제공할 수 있습니다. 거부 방법은 아래 <a href="#ads">3. 쿠키와 제3자 광고</a>에 적었습니다.</li>
  </ul>

  <h2 class="sec">1. 계산기 입력값</h2>
  <p>연봉, 배당금, 주택 가격, 대출 금액처럼 계산기에 입력하는 값은 <strong>이용자의 브라우저에서 실행되는 JavaScript 로만 계산</strong>됩니다. 서버로 보내지 않고, 어디에도 저장하지 않으며, 운영자는 그 값을 볼 수 없습니다.</p>
  <ul class="notes">
    <li>입력값은 페이지 주소(URL)에도 담기지 않습니다. 계산 결과를 링크로 공유해도 입력한 금액은 드러나지 않습니다.</li>
    <li>페이지를 새로고침하거나 닫으면 입력값은 사라집니다. 운영자가 나중에 꺼내 볼 수 있는 곳에 남지 않습니다.</li>
    <li>JavaScript 가 꺼져 있으면 계산은 되지 않고, 기본값 기준 결과만 보입니다. 이때도 입력값이 전송되지는 않습니다.</li>
  </ul>

  <h2 class="sec">2. 자동으로 처리되는 정보 (호스팅·접속 기록)</h2>
  <p>이 사이트는 정적 파일로 만들어져 Cloudflare Pages 에서 제공됩니다. 페이지를 열 때 IP 주소·브라우저 종류·요청 시각 같은 접속 정보가 <strong>Cloudflare 의 보안·장애 대응 목적</strong>으로 처리될 수 있습니다. 운영자는 이 기록으로 개인을 식별하지 않으며, 별도로 내려받아 보관하지 않습니다.</p>
  <p>이 사이트는 어떤 계산기가 얼마나 쓰이는지 알아보려고 <strong>Google Analytics 4(GA4)</strong>를 씁니다. GA4 는 방문한 페이지 주소, 대략적인 지역, 브라우저·기기 종류, 유입 경로, 체류 시간 같은 이용 통계를 수집합니다. 계산기에 입력한 값은 GA4 로도 보내지 않습니다.</p>

  <h2 class="sec" id="analytics">3. 쿠키·이용 통계와 제3자 광고 (Google Analytics·AdSense)</h2>
  <p><strong>이용 통계(GA4)</strong>: Google Analytics 4 는 쿠키(<code>_ga</code> 등)를 써서 같은 방문자를 다시 알아보고, 방문 통계를 만듭니다. 수집된 통계는 Google 이 처리하며, 운영자는 개별 방문자를 식별할 수 있는 형태로 보지 않습니다. GA4 수집을 거부하려면 <a href="https://tools.google.com/dlpage/gaoptout?hl=ko" target="_blank" rel="noopener nofollow">Google 애널리틱스 차단 브라우저 부가기능</a>을 설치하거나 브라우저에서 쿠키를 차단하면 됩니다. 그래도 페이지는 그대로 이용할 수 있습니다.</p>
  <p>이 사이트는 무료로 운영되며, 운영 비용을 광고로 충당할 수 있습니다. Google AdSense 등 제3자 광고를 게재하는 경우 아래 내용이 적용됩니다.</p>
  <ul class="notes">
    <li><strong>제3자 판매자(Google 포함)는 쿠키를 사용해</strong> 이용자가 이 사이트 또는 다른 웹사이트를 방문한 기록을 바탕으로 광고를 게재할 수 있습니다.</li>
    <li><strong>Google 은 광고 쿠키를 사용해</strong> 이 사이트 및 인터넷의 다른 사이트 방문 기록을 바탕으로 맞춤형 광고를 제공할 수 있습니다. Google 이 파트너 사이트의 데이터를 어떻게 쓰는지는 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" target="_blank" rel="noopener nofollow">Google 의 설명</a>에서 확인할 수 있습니다.</li>
    <li><strong>맞춤형 광고를 거부하는 방법</strong>
      <ul>
        <li><a href="https://adssettings.google.com/" target="_blank" rel="noopener nofollow">Google 광고 설정</a>에서 맞춤형 광고를 끕니다.</li>
        <li><a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener nofollow">aboutads.info</a>에서 제3자 판매자의 맞춤형 광고 쿠키를 한번에 거부할 수 있습니다.</li>
        <li>브라우저 설정에서 쿠키를 차단하거나 삭제해도 됩니다.</li>
      </ul>
    </li>
    <li>맞춤형 광고를 거부해도 광고는 계속 표시됩니다. 다만 이용자의 관심사와 무관한 광고가 나옵니다.</li>
    <li>광고 게재를 시작할 때 이 사이트는 이용자의 동의를 받아야 하는 지역(예: 유럽 경제지역)에서는 동의 절차를 먼저 둡니다.</li>
  </ul>

  <h2 class="sec">4. 개인정보의 수집·이용·제공</h2>
  <p>운영자가 직접 수집·보관하는 개인정보는 없습니다. 따라서 제3자에게 판매하거나 제공할 개인정보도 없습니다. 위 3항의 광고 쿠키는 운영자가 아니라 광고 사업자(Google 등)가 자기 책임으로 처리하는 정보이며, 각 사업자의 개인정보처리방침이 적용됩니다.</p>

  <h2 class="sec">5. 문의처</h2>
  <p>개인정보 처리에 관해 묻거나, 계산 결과의 오류·광고 내용의 문제를 알리려면 <a href="mailto:k01800797@gmail.com">k01800797@gmail.com</a> 으로 보내 주시거나 <a href="../contact/">문의하기</a> 페이지에 적힌 창구를 이용해 주세요. 계산 오류나 기능 제안은 <a href="${SITE.repo}/issues" target="_blank" rel="noopener">GitHub 저장소의 이슈</a>에 남겨도 됩니다. 운영자가 직접 확인합니다. 문의 과정에서 이름·이메일을 밝힐 필요는 없으며, 밝힌 경우에도 문의 처리 목적으로만 쓰고 처리가 끝나면 지체 없이 지웁니다.</p>

  <h2 class="sec">6. 방침의 변경</h2>
  <p>내용이 바뀌면 이 페이지에 먼저 게시합니다. 광고 도입이나 추적 도구 추가처럼 이용자에게 영향이 있는 변경은 시행 전에 알립니다.</p>
  <p class="sec-note">시행일: 2026년 12월 7일 · 운영: ${esc(SITE.name)} (개인 운영 독립 서비스)</p>
</div>`;

  return layout({
    title: `개인정보처리방침 — ${SITE.name}`,
    description: `${SITE.name}의 개인정보처리방침. 계산기 입력값은 서버로 전송되지 않고 브라우저에서만 계산되며, Google AdSense 등 제3자 광고 쿠키와 맞춤형 광고 거부 방법을 안내합니다.`,
    path: 'privacy',
    body,
    ogSlug: 'default',
  });
}

/**
 * 문의하기 페이지.
 *
 * 창구는 둘만 둔다 — 이메일과 GitHub 이슈. 문의 폼을 만들면 스팸을 막는 장치와 서버 처리가
 * 따라붙는데, 받는 사람이 한 명뿐인 사이트에서는 메일함 하나면 충분하다.
 * 계산 오류 제보에 무엇을 적어 보내야 빨리 고칠 수 있는지도 여기서 안내한다.
 */
function contactPage() {
  const email = 'k01800797@gmail.com';
  const issues = `${SITE.repo}/issues`;

  const body = `
<div class="wrap narrow">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 문의하기</nav>
    <h1>문의하기</h1>
    <p class="summary">계산 결과가 이상할 때, 기준이 궁금할 때, 광고·제휴·개인정보 이야기를 할 때 쓰는 창구입니다. 운영자에게 바로 닿는 두 곳을 적었습니다.</p>
  </div>

  <h2 class="sec">이메일 — 가장 확실한 방법</h2>
  <p><a href="mailto:${email}"><strong>${email}</strong></a></p>
  <ul class="notes">
    <li><strong>영업일 기준으로 순서대로 답장합니다.</strong> 혼자 운영하는 사이트라 하루에서 며칠 걸릴 수 있습니다. 급한 계산 오류라면 제목에 <code>[오류]</code>를 붙여 주세요.</li>
    <li><strong>계산 오류를 알릴 때는 네 가지만 적어 주시면 바로 확인할 수 있습니다.</strong> ① 어느 계산기인지(주소나 이름) ② 입력한 값 ③ 화면에 나온 결과 ④ 근거라고 보는 법령·고시나 계산식. 스크린샷이 있으면 더 빠릅니다.</li>
    <li><strong>광고·제휴·개인정보 문의도 이 주소로 받습니다.</strong> 제휴 제안은 제목에 <code>[제휴]</code>를 붙여 주시면 다른 문의와 섞이지 않습니다.</li>
    <li>계산 결과에 대한 <strong>개별 세무·법률 상담은 하지 않습니다.</strong> 이 사이트는 참고용 계산기이고 운영자는 세무사·변호사가 아닙니다.</li>
  </ul>

  <h2 class="sec">GitHub 이슈 — 계산 오류·기능 제안</h2>
  <p><a href="${issues}" target="_blank" rel="noopener"><strong>${issues.replace('https://', '')}</strong></a></p>
  <ul class="notes">
    <li><strong>계산이 틀렸거나 기능을 더했으면 좋겠을 때</strong> 쓰는 공개 게시판입니다. 같은 문제를 겪은 다른 사람도 찾아볼 수 있고, 고친 내역이 기록으로 남습니다.</li>
    <li>계산 로직과 요율 데이터가 모두 공개돼 있어서, 어느 파일의 어느 값이 문제인지 짚어 주시면 더 좋습니다. 소스는 <a href="${SITE.repo}" target="_blank" rel="noopener">GitHub 저장소</a>에 있습니다.</li>
    <li>GitHub 계정이 없어도 이슈는 읽을 수 있지만, 글을 쓰려면 계정이 필요합니다. 계정을 만들기 번거롭다면 위 이메일로 보내 주세요.</li>
  </ul>

  <h2 class="sec">어디로 보내야 하나</h2>
  <div class="steps-wrap">
    <table class="steps">
      <thead><tr><th>문의 종류</th><th>보낼 곳</th></tr></thead>
      <tbody>
        <tr><td><span class="lbl">계산 결과가 틀린 것 같다</span><span class="note">입력값·나온 결과·근거를 함께 적어 주세요.</span></td><td class="val">GitHub 이슈<br>또는 이메일</td></tr>
        <tr><td><span class="lbl">요율·법령 기준이 궁금하다</span><span class="note">어느 계산기의 어느 숫자인지 알려 주세요. 근거 링크를 찾아 답합니다.</span></td><td class="val">이메일</td></tr>
        <tr><td><span class="lbl">기능·계산기 추가 제안</span><span class="note">어떤 상황에서 쓸 계산기인지 적어 주시면 판단에 도움이 됩니다.</span></td><td class="val">GitHub 이슈</td></tr>
        <tr><td><span class="lbl">광고·제휴·협업</span><span class="note">제목에 [제휴]를 붙여 주세요.</span></td><td class="val">이메일</td></tr>
        <tr><td><span class="lbl">개인정보·광고 내용 문제</span><span class="note">처리 방침은 개인정보처리방침에 적었습니다.</span></td><td class="val">이메일</td></tr>
      </tbody>
    </table>
  </div>

  <h2 class="sec">답변에 대해</h2>
  <p>모든 문의에 답장을 드리지만, <strong>계산 결과의 최종 확인은 관계 기관에서 해 주세요.</strong> 이 사이트의 숫자는 참고용이고 법적 효력이 없으므로, 실제 신고·납부는 국세청 홈택스나 4대사회보험 정보연계센터, 또는 세무사·노무사를 통해 확인하시는 것이 안전합니다.</p>
  <p>문의하면서 이름이나 이메일을 밝히지 않아도 됩니다. 밝히신 경우에도 <strong>문의를 처리하는 목적으로만</strong> 쓰고, 처리가 끝나면 지체 없이 지웁니다. 자세한 내용은 <a href="../privacy/">개인정보처리방침</a>에 적었습니다.</p>

  <h2 class="sec">운영 안내</h2>
  <p class="disclaimer"><strong>${esc(SITE.name)}는 개인이 운영하는 독립 서비스입니다.</strong> 어떤 기관·회사와도 제휴하거나 그를 대리하지 않으며, 정부·공공기관의 공식 사이트도 아닙니다. 사이트를 만든 이유와 반영하지 못한 항목은 <a href="../about/">계산 근거와 한계</a>에, 계산 엔진의 출처와 라이선스는 <a href="../license/">라이선스와 출처</a>에 적었습니다.</p>

  <div class="related">
    <a href="../about/">계산 근거와 한계</a>
    <a href="../privacy/">개인정보처리방침</a>
    <a href="../license/">라이선스와 출처</a>
    <a href="../guides/">실속 가이드</a>
  </div>
</div>`;

  return layout({
    title: `문의하기 — ${SITE.name}`,
    description: `${SITE.name} 문의 창구. 계산 오류 제보와 요율·법령 기준 문의는 ${email}, 기능 제안은 GitHub 이슈로 받습니다. 광고·제휴·개인정보 문의도 같은 주소로 보내 주세요.`,
    path: 'contact',
    body,
    ogSlug: 'default',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: `문의하기 — ${SITE.name}`,
        url: `${SITE.baseUrl}/contact/`,
        inLanguage: 'ko-KR',
        mainEntity: {
          '@type': 'Organization',
          name: SITE.name,
          url: `${SITE.baseUrl}/`,
          email,
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email,
            availableLanguage: 'ko',
          },
        },
      },
    ],
  });
}

/** 운영·편집 원칙 — 누가 어떤 순서로 콘텐츠를 만들고 고치는지 공개한다. */
function editorialPage() {
  const body = `
<div class="wrap narrow">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 운영·편집 원칙</nav>
    <h1>운영·편집 원칙</h1>
    <p class="summary">누가, 어떤 순서로, 무엇을 기준으로 콘텐츠를 만들고 검증하고 고치는지 공개합니다.</p>
  </div>

  <h2 class="sec">운영 주체</h2>
  <p>${esc(SITE.name)}는 <strong>개인이 혼자 운영하는 독립 서비스</strong>입니다. 정부·공공기관이나 어떤 회사와도 관련이 없고, 그들을 대리하지 않습니다. 운영자는 세무사·변호사·노무사 같은 전문 자격자가 아니므로 이 사이트의 계산 결과와 글은 <strong>참고용 정보</strong>이며 세무·법률 자문이 아닙니다.</p>
  <p>문의는 <a href="../contact/">문의하기</a> 페이지의 이메일이나 <a href="${SITE.repo}/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 받습니다. 계산 오류 제보에는 어떤 계산기인지, 어떤 값을 넣었는지, 기대한 금액과 실제로 나온 금액, 근거가 되는 공식 자료를 함께 적어 주시면 빠르게 확인할 수 있습니다.</p>

  <h2 class="sec">이 사이트가 하지 않는 것</h2>
  <ul class="notes">
    <li><strong>입력값을 서버로 보내지 않습니다.</strong> 모든 계산은 브라우저 안에서 끝나고, 계산 과정 일부를 운영자가 볼 수도 없습니다.</li>
    <li><strong>세무·법률 자문을 하지 않습니다.</strong> 신고·납부 전에는 국세청 홈택스, 고용노동부, 금융기관 등 공식 창구와 세무사·노무사에게 확인하세요.</li>
    <li><strong>확인되지 않은 수치를 넣지 않습니다.</strong> 지급률·요율·한도처럼 해마다 바뀌는 값은 1차 출처가 확인된 것만 쓰고, 확정되지 않은 제도는 “확정 전”이라고 표시합니다.</li>
    <li><strong>광고주나 제휴사가 계산 결과·글의 내용에 관여하지 않습니다.</strong></li>
  </ul>

  <h2 class="sec">콘텐츠를 만드는 순서</h2>
  <ul class="notes">
    <li><strong>1. 원문 확인</strong> — 법령은 국가법령정보센터, 조세·연말정산은 국세청, 최저임금·실업급여·산재는 고용노동부, 건강보험·장기요양은 보건복지부와 국민건강보험공단, 금융 규제는 금융위원회·한국은행 등 <strong>1차 출처</strong>에서 확인합니다. 언론 보도는 1차 출처가 없을 때 보조로만 쓰고 “보도 기준”이라고 표시합니다.</li>
    <li><strong>2. 요율 등록</strong> — 확인한 값은 <code>src/data/rates.js</code>에 출처 주소(source)와 적용 시점(asOf)을 함께 기록합니다. 출처를 대지 못한 수치는 넣지 않습니다.</li>
    <li><strong>3. 계산 엔진과 테스트</strong> — 계산 로직을 만들고 손 검산·외부 기준값·구조적 불변식으로 자동 테스트(${SITE.testCount}개)를 붙입니다. 테스트를 통과하지 못하면 배포하지 않습니다.</li>
    <li><strong>4. 글과 계산기에 같은 코드 사용</strong> — 실속 가이드의 표와 예시 숫자도 계산기 엔진을 직접 호출해 만듭니다. 글과 계산 결과가 어긋나지 않게 하기 위해서입니다.</li>
    <li><strong>5. 배포 후 확인</strong> — GitHub에 커밋·푸시하면 Cloudflare Pages로 자동 배포됩니다. 라이브 페이지의 HTTP 상태와 바뀐 문구가 실제로 반영됐는지 확인하고, 변경 사항은 <a href="../updates/">업데이트 내역</a>에 기록합니다.</li>
  </ul>

  <h2 class="sec">요율·법령을 확인하는 절차</h2>
  <ul class="notes">
    <li><strong>시행일과 귀속연도를 구분합니다.</strong> 2027년 1월 1일 시행 요율(국민연금 10%, 장기요양 13.90%)과 2026년 귀속 연말정산 기준(2026년 중 시행 법령)을 따로 적고, 계산기에서는 “적용 요율” 같은 선택지로 나눕니다.</li>
    <li><strong>확정·미확정을 구분합니다.</strong> 법률 개정(국민연금 10%)은 확정, 위원회 의결·시행령 전인 제도는 “의결·공포 전”, 정부안은 “개정안”으로 표시하고 확정되지 않은 값으로 기본 계산을 바꾸지 않습니다.</li>
    <li><strong>적용 기간이 다른 값을 따로 둡니다.</strong> 국민연금 기준소득월액 상·하한처럼 매년 7월 1일에 바뀌는 값은 effectiveFrom·effectiveTo를 명시합니다(2026년 7월 1일~2027년 6월 30일: 41만~659만원).</li>
    <li><strong>바뀐 값은 전 페이지를 함께 고칩니다.</strong> 요율 하나가 바뀌면 계산기·요율표·가이드·구조화 데이터·llms.txt를 함께 갱신하고, 구버전 문구가 남지 않았는지 테스트와 검색으로 확인합니다.</li>
  </ul>

  <h2 class="sec">계산 엔진을 검증하는 방법</h2>
  <p>테스트는 <code>node --test</code>로 실행하며, 계산기·가이드·페이지 빌드 산출물을 합쳐 ${SITE.testCount}개입니다. 검증 방식은 크게 네 가지입니다.</p>
  <ul class="notes">
    <li><strong>손으로 검산할 수 있는 값</strong> — 보수월액 300만원의 4대보험료처럼 공식에 넣어 바로 계산되는 금액을 테스트에 고정합니다.</li>
    <li><strong>법령 구조에서 나오는 불변식</strong> — “공제액은 산출세액을 넘지 않는다”, “연금저축 600만원 한도와 합산 900만원 한도를 구분한다”, “결정세액은 0 밑으로 내려가지 않는다”처럼 제도에서 필연적으로 성립해야 하는 관계를 확인합니다.</li>
    <li><strong>단조성·극단값</strong> — 연봉이 오르면 실수령액이 줄지 않는지, 0원·음수·상한 초과 입력에서 깨진 값(NaN)이 없는지 확인합니다.</li>
    <li><strong>글과 계산기의 일치</strong> — 가이드 본문의 숫자도 같은 엔진을 호출해 만들고, 페이지 빌드 결과에 canonical·구조화 데이터·링크가 모두 살아 있는지 검사합니다.</li>
  </ul>
  <p>계산 로직 전체는 <a href="${SITE.repo}" target="_blank" rel="noopener">GitHub에 공개</a>돼 있어 누구든 코드와 테스트를 직접 확인할 수 있습니다.</p>

  <h2 class="sec">수정·정정·업데이트 정책</h2>
  <p>계산 오류나 근거가 바뀐 내용을 발견하면 이메일·GitHub 이슈로 알려 주세요. 공식 자료로 확인한 뒤 계산 로직·요율·본문을 고치고, 고친 날짜와 내용을 <a href="../updates/">업데이트 내역</a>에 남깁니다.</p>
  <ul class="notes">
    <li><strong>오류 제보 접수</strong> — 제보 내용과 공식 근거를 대조해 오류 여부를 판정합니다. 오류가 아니면 왜 그런 결과가 나오는지 계산 과정으로 설명합니다.</li>
    <li><strong>수정과 회귀 테스트</strong> — 고친 뒤에는 같은 실수가 다시 생기지 않도록 테스트를 추가하고, 전체 테스트를 통과한 빌드만 배포합니다.</li>
    <li><strong>기준일 표시</strong> — 모든 페이지 하단에 “${SITE.year}년 기준 · 최종 확인 ${SITE.updated}”을 표시합니다. 요율이 바뀌면 전 페이지의 기준일과 계산 기준을 함께 갱신합니다.</li>
    <li><strong>정정 기록</strong> — 단순 오탈자보다 계산 결과·법령 근거에 영향이 있는 정정을 우선해 업데이트 내역에 구체적으로 적습니다(예: 2026-12-15 DSR 지방 주담대 2단계 기한 수정).</li>
  </ul>

  <h2 class="sec">AI 도구의 사용</h2>
  <p>계산기 코드와 원고 작성에는 생성형 AI의 도움을 받습니다. 다만 <strong>게시하는 모든 수치와 법령 근거는 공식 자료와 계산 엔진 테스트로 확인한 것만</strong> 씁니다. 확인하지 못한 내용은 추정해서 채우지 않고, 한계와 반영하지 않은 항목은 <a href="../about/">계산 근거와 한계</a>와 각 계산기 본문에 적습니다.</p>

  <h2 class="sec">광고와 제휴</h2>
  <p>이 사이트는 무료로 운영되며 운영 비용을 광고 수익으로 충당할 수 있습니다. 광고의 유무나 광고주의 요청이 계산 결과나 순위에 영향을 주지 않습니다. 제휴·후원 링크가 있는 글에는 그 사실을 본문에 표시하고, 광고와 본문 콘텐츠를 구분해 배치합니다.</p>

  <h2 class="sec">콘텐츠 범위</h2>
  <p>급여·노동, 금융, 부동산, 세금, 생활 계산기와 그에 딸린 해설·가이드를 다룹니다. 모든 글은 ${SITE.year}년 제도 기준이며, 2027년에 시행되는 제도는 확정 여부를 밝혀 함께 안내합니다. 개인의 소득·공제·계약 조건에 따라 실제 금액은 달라질 수 있습니다. 신고·납부 전에는 국세청 홈택스나 세무사·노무사 등 전문가에게 확인하세요.</p>
</div>`;

  return layout({
    title: `운영·편집 원칙 — ${SITE.name}`,
    description: `${SITE.name}가 누가 어떤 순서로 콘텐츠를 만들고 검증·정정하는지, 요율·법령 확인 절차와 계산 엔진 테스트 방식, AI 도구와 광고·제휴를 어떻게 다루는지 밝힙니다.`,
    path: 'editorial',
    body,
    ogSlug: 'default',
  });
}

const SITE_UPDATES = [
  {
    date: '2027-01-02',
    items: [
      '2027년 1월 1일 시행 시행령·고시를 반영했습니다. 고용보험(실업급여) 1.8%→2.0%(근로자 0.9%→1.0%, 고용산재보험료징수법 시행령 제12조, 대통령령 제37053호)과 실업급여 2027년 이직자 하한 68,480원·상한 약 70,568원(고용보험법 시행령 제68조, 대통령령 제37052호), 고용보험 가입 기준 월 보수 80만원을 반영해 4대보험·연봉·성과급·실업급여 계산기와 관련 가이드를 고쳤습니다.',
      '건강보험 보수월액보험료 상한(2027년 월 9,431,580원·근로자 4,715,790원, 보건복지부고시 제2026-280호)을 계산 로직에 넣고 “상한 없음” 문구를 바로잡았습니다.',
      '프리랜서 인적용역 원천징수를 2027년 1월 1일 이후 지급분부터 2.2%(소득세 2%+지방소득세 0.2%, 소득세법 제129조, 법률 제22151호)로 바꾸고, 3.3% 유지 업종(의료보건·보험모집인·방문판매원·음료품 계약배달) 안내를 추가했습니다.',
      '재산세 계산기의 2027년 문구를 고쳤습니다. 1세대 1주택 특례세율은 2029년까지 연장(법률 제22177호), 2027년 공정시장가액비율은 시행령 개정 전까지 기본 60%(특례 미정), 종합부동산세는 2027년부터 1세대 1주택 실거주 14억·비거주 12억 기준입니다.',
      '평수 계산기의 “32평 = 84㎡ 전용” 오표기를 고쳐 32평(105.79㎡, 공급면적 기준)과 전용 84㎡(25.41평)를 구분했습니다. 할인율 계산기에 중복 할인 가이드(/guides/double-discount-calculation-2027/) 등 관련 가이드 링크를 보강했습니다.',
      '실속 가이드 29편 「중복 할인 계산법 — 30%+10%는 37%」를 발행했습니다. 중복 할인은 더하지 않고 곱한다는 것(정가 100,000원 30%+10% → 63,000원, 실질 37%)과 실질 할인율 25칸 표, 비율 할인 뒤에 정액 쿠폰을 빼는 순서(5,000원 쿠폰이면 1,500원 차이), 판매가에서 할인율 역산과 손익분기 할인율, 적립 10%가 9.09%인 이유와 1+1·2+1, 부가세·배송비를 더한 실질 할인율, 과장 할인 광고를 가르는 기준(표시·광고의 공정화에 관한 법률·전자상거래법 제21조의2, 공정거래위원회 2026년 5월 조사)을 계산기와 같은 코드로 정리했습니다.',
      '실속 가이드 30편 「2027년 국가건강검진 — 대상·흉부 X선 50세 이상」을 발행했습니다. 2027년 일반검진 대상(홀수년도 출생자 2007년생 이상, 비사무직은 매년), 흉부 X선 기본 대상 20세→50세 이상(1977년생 이상) 조정과 고위험 70개 직종, 의료급여 수급권자 20세 이상 통합과 66세 이상 7개→12개 항목, 일반검진 공통·나이별 추가 항목, 질환의심 확진검사 무료 기한(다음 해 3월 31일), 6대 암검진 대상·본인부담(대장암은 분변잠혈검사 먼저), 암검진 전액 무료 대상(전년도 11월 보험료 하위 50%·의료급여), 대상 조회·금식 준비를 보건복지부·국민건강보험공단 발표와 고시 제2026-214호 기준으로 정리했습니다.',
    ],
  },
  {
    date: '2027-01-01',
    items: [
      '실속 가이드 28편 「재산세 계산법 — 공시가격 5억이면 얼마?」를 발행했습니다. 공시가격 × 공정시장가액비율 × 세율로 계산하는 4단계와 공시가격 2억~9억원별 재산세 표(본세·도시지역분 0.14%·지방교육세 20%), 9억원 경계(1원 차이 243,000원), 2026년 12월 31일 국회를 통과한 1세대 1주택 특례세율 3년 연장과 시행령에 남은 2027년 공정시장가액비율(60%) 시나리오, 세부담상한·과세표준상한, 7월·9월 납부와 납부유예, 2027년 종합부동산세 개정을 계산기와 같은 코드로 정리했습니다.',
    ],
  },
  {
    date: '2026-12-31',
    items: [
      '실속 가이드 27편 「평수 계산법 — 84㎡·59㎡는 몇 평?」을 발행했습니다. 1평 = 400/121㎡(3.305785…㎡)의 유래와 ㎡↔평 계산법·3.3 어림의 오차, 전용면적·공급면적·계약면적과 "34평형"의 정체, 85㎡ 경계에서 갈리는 국민주택 규모·취득세 농어촌특별세 0.2%·청약 가점제 비율, 계량에 관한 법률의 평 단위 광고 과태료(200만원 이하)를 계산기와 같은 코드로 정리했습니다.',
    ],
  },
  {
    date: '2026-12-30',
    items: [
      '실속 가이드 26편 「주식 평단가·물타기 계산 — 손익분기 수익률」을 발행했습니다. 1만원·100주 → 8,000원·100주 추가 매수 기준 평단가·목표 평단 역산, 20%씩 빠질 때 2배수 물타기, 낙폭별 본전 상승률, 2026년 증권거래세 0.20%·수수료를 반영한 본전가, 신용융자 담보유지비율 140%의 반대매매 위험, 배당 재투자·해외주식 평단을 계산기와 같은 코드로 정리했습니다.',
      '성과급 시즌(2027년 1월 OPI·PS) 대비 — 성과급·인센티브 실수령액 계산기와 회사별 페이지 4곳(삼성전자·SK하이닉스·현대자동차·LG전자)의 제목·메타 설명·H1을 보강하고, 상단 핵심 요약 박스·1,000만~5,000만원 실수령 추정 표(2026년 vs 2027년 요율)·회사별 보도 지급률 예시 표를 계산 엔진으로 생성해 넣었습니다. 성과급 계산기에 2027년 요율 선택을 추가하고, 가이드 「성과급 실수령액 계산법 2027 — OPI·PS 세금·공제율과 절세」를 최신 보강(연금저축·IRP 900만원 세액공제 절세 표 추가)했습니다.',
    ],
  },
  {
    date: '2026-12-29',
    items: [
      '실속 가이드 25편 「대출 이자 계산, 3가지 상환 방식 비교」를 발행했습니다. 2026년 12월 기준금리 3.25%·코픽스 3.74%·주택담보대출 평균 4.98% 상황과 3억원·연 4.5%·30년 기준 원리금균등·원금균등·만기일시 비교, 금리별·기간별·회차별 표, 중도상환수수료 3년 룰·인지세·대환 손익분기, 장기주택저당차입금 이자 소득공제를 계산기와 같은 코드로 정리했습니다.',
    ],
  },
  {
    date: '2026-12-28',
    items: [
      '실속 가이드 24편 「2027 최저임금 10,700원과 주휴수당」을 발행했습니다. 2027년 1월 1일 시행 최저임금(고용노동부고시 제2026-60호)으로 주 소정근로시간별 주휴수당·주급·월급, 수습 90%(9,630원), 최저임금 산입 범위, 미달 시 신고를 정리했습니다.',
    ],
  },
  {
    date: '2026-12-27',
    items: [
      '얇은 계산기 12종(할인율·평수·전월세 전환·평단가·예금·부가세·취득세·퇴직금·실업급여·최저임금·실수령 역산·4대보험)에 활용 가이드·계산 예시 표·흔한 실수·FAQ를 보강해 본문을 4,000자 안팎으로 늘렸습니다.',
      '성과급 회사별 페이지 4곳(삼성전자·SK하이닉스·현대자동차·LG전자)에 공개된 제도 구조·지급 시기·최근 공개 지급률(보도 기준)·계산기 입력 순서·다른 회사 비교·흔한 실수를 추가해 페이지마다 내용을 차별화했습니다.',
      '연금저축·IRP 세액공제 계산기에 ISA 만기 전환 추가 한도(전환금액의 10%·최대 300만원), 산출세액 한도, 찾을 때 세금(연금소득세 5.5%·4.4%·3.3%, 중도해지 기타소득세 16.5%)을 반영했습니다.',
      '연말정산 환급금 계산기의 연금계좌 입력을 연금저축(600만원 한도)과 IRP·퇴직연금(합산 900만원 한도)으로 나눠 두 한도를 구분했습니다.',
      '연봉 실수령액·4대보험 계산기에 2027년 1월부터 적용되는 확정 요율(국민연금 10%·건강보험 7.19% 동결·장기요양 13.90%)을 고를 수 있는 “적용 요율” 선택을 추가했습니다.',
      '부동산 중개수수료 FAQ의 벌칙 조항을 현행 공인중개사법 제49조 제1항 제10호(1년 이하 징역 또는 1천만원 이하 벌금)로 바로잡았습니다.',
      '시간외수당·증여세·퇴직소득세·재산세·자동차세 계산기에도 예시 표와 FAQ를 보강했습니다.',
      '운영·편집 원칙과 이 업데이트 내역 페이지를 보강하고, 개설 이후의 변경 이력을 정리했습니다.',
      '실속 가이드 23편 「부동산 중개수수료 계산, 복비 상한요율」을 발행하고, 티스토리 보조 게시물을 “요약 + 원문 링크” 방식으로 전환했습니다.',
    ],
  },
  {
    date: '2026-12-26',
    items: ['실속 가이드 22편 「연금저축·IRP 세액공제 900만원」을 발행했습니다. 제작 중 ISA 만기 전환·산출세액 한도 등 계산기 미반영 항목을 점검했습니다.'],
  },
  {
    date: '2026-12-25',
    items: ['실속 가이드 21편 「전월세 전환율 5.25%, 월세 얼마?」를 발행하고, 월세 세액공제 2026년 공제액 표기를 수정했습니다.'],
  },
  {
    date: '2026-12-24',
    items: [
      '실속 가이드 20편 「예금·적금 이자와 이자소득세 15.4%」를 발행했습니다.',
      '기존 가이드 5편의 제목·메타 설명을 개선하고 공유 이미지(OG)를 다시 만들었습니다.',
    ],
  },
  {
    date: '2026-12-23',
    items: ['실속 가이드 19편 「2026년 2기 부가가치세 확정신고」를 발행하고, 부가세 가이드의 집행기준 번호를 교정했습니다.'],
  },
  {
    date: '2026-12-22',
    items: ['실속 가이드 18편 「연장·야간·휴일수당 계산 2026」을 발행하고, 상시근로자 산정 기준·휴게 벌칙·탄력근로 한도 문구를 사실관계에 맞게 교정했습니다.'],
  },
  {
    date: '2026-12-21',
    items: [
      '연차수당 계산기의 제목·설명·도입 문구를 다듬고, 반차 청구·사용촉진제도·퇴직 정산 예시를 보강했습니다.',
      '실속 가이드 17편 「성과급·상여금 세금과 실수령액 2026」을 발행했습니다.',
      'Search Console 중복 페이지 문제(연차수당 계산기)의 해결을 확인했습니다.',
    ],
  },
  {
    date: '2026-12-20',
    items: ['실속 가이드 16편 「자동차세 연납 2027, 5% 할인 계산」을 발행했습니다.'],
  },
  {
    date: '2026-12-19',
    items: ['실속 가이드 15편 「상속세 면제한도 2026, 10억 공제」를 발행했습니다.'],
  },
  {
    date: '2026-12-18',
    items: ['실속 가이드 14편 「증여세 면제한도 2026, 10년 합산」을 발행했습니다.'],
  },
  {
    date: '2026-12-17',
    items: [
      '계산기 31종에 주제별 해설과 계산 예시를 보강하고, 계산기에서 관련 실속 가이드로 이어지는 링크를 추가했습니다.',
      '운영·편집 원칙과 업데이트 내역 페이지를 공개했습니다.',
      '404 페이지에서 광고·분석 스크립트를 떼고 검색 색인에서 제외했습니다.',
      '실속 가이드 13편 「소득공제 vs 세액공제, 뭐가 유리한가」를 발행했습니다.',
    ],
  },
  {
    date: '2026-12-16',
    items: ['실속 가이드 12편 「연차수당 계산과 주휴수당 조건 2026」을 발행하고, 2026년 요율 기준일을 갱신했습니다.'],
  },
  {
    date: '2026-12-15',
    items: [
      '실속 가이드 11편 「4대보험 요율 2026~2027」을 발행했습니다(국민연금 10%·건강보험 동결·장기요양 13.90%).',
      'DSR 지방 주담대 2단계 기한을 2027년 6월 30일로 바로잡고, 배당 실수령액 계산기의 연봉 혼입 오류를 고쳤습니다.',
      'Search Console 404 알림의 원인(상대경로 링크 20건)을 수정하고 Cloudflare 이메일 난독화를 껐습니다.',
    ],
  },
  {
    date: '2026-12-14',
    items: ['실속 가이드 10편 「실업급여 수급 조건과 계산」을 발행하고, 가이드별 면책 문구를 분리했습니다.'],
  },
  {
    date: '2026-12-13',
    items: ['실속 가이드 9편 「아파트 취득세 계산과 생애최초 감면」을 발행했습니다.'],
  },
  {
    date: '2026-12-12',
    items: ['실속 가이드 8편 「1세대 1주택 양도세 비과세 조건」을 발행했습니다.'],
  },
  {
    date: '2026-12-11',
    items: ['실속 가이드 7편 「퇴직금 계산과 퇴직소득세 — IRP 절세」를 발행했습니다.'],
  },
  {
    date: '2026-12-10',
    items: ['문의하기 페이지를 추가하고, 실속 가이드 6편 「프리랜서 3.3% 원천징수와 5월 종합소득세 환급」을 발행했습니다.'],
  },
  {
    date: '2026-12-09',
    items: [
      '실속 가이드 5편 「2026~2027 DSR 대출한도 계산법」을 발행했습니다.',
      '연봉별 실수령액표의 데이터세트 구조화 데이터 오류(설명 길이·라이선스)를 수정했습니다.',
    ],
  },
  {
    date: '2026-12-08',
    items: ['실속 가이드 4편 「해외주식 양도소득세 250만원 공제·22% 계산」을 발행했습니다.'],
  },
  {
    date: '2026-12-07',
    items: [
      'silsoocalc.com 도메인을 연결하고 계산기 31종·요율표·실속 가이드 3편을 공개했습니다. GA4와 Search Console·네이버 서치어드바이저를 연결했습니다.',
      '고단가 계산기 3종(해외주식 양도소득세·DSR 대출한도·부동산 양도소득세)을 추가하고, 선택 입력처럼 쓰이는 필드의 표시 오류를 고쳤습니다.',
    ],
  },
  {
    date: '2026-12-05',
    items: [
      '사이트 이름을 「실속계산기」로 바꾸고 개인정보처리방침을 추가했습니다.',
      '인기 계산기 4종(연금저축·IRP 세액공제, 부동산 중개수수료, 프리랜서 3.3%, 알바 주휴수당)을 추가했습니다.',
    ],
  },
  {
    date: '2026-12-04',
    items: ['배당 실수령액·금융소득종합과세 계산기를 추가하고, GitHub 저장소 공개와 Cloudflare Pages 배포를 시작했습니다.'],
  },
];

function updatesPage() {
  const list = SITE_UPDATES.map(
    (u) => `<h2 class="sec">${esc(u.date)}</h2>\n<ul class="notes">${u.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
  ).join('\n');

  const body = `
<div class="wrap narrow">
  <div class="calc-head">
    <nav class="breadcrumb"><a href="../">홈</a> › 업데이트 내역</nav>
    <h1>업데이트 내역</h1>
    <p class="summary">요율·법령 변경 반영, 오류 수정, 새 콘텐츠 추가 기록입니다. 기준일은 모든 페이지에 함께 표시합니다.</p>
  </div>

  <p>이 사이트는 2026년 12월 7일 <strong>silsoocalc.com</strong>으로 공개한 뒤 매일 실속 가이드 한 편과 계산기 보강을 이어 왔습니다. 아래는 날짜별 변경 기록이며, 계산 결과에 영향을 주는 정정은 원인과 함께 적습니다. 변경 기준일은 2026년 12월 27일입니다.</p>

  ${list}

  <p class="disclaimer">가장 최근 확인일은 <strong>${esc(SITE.updated)}</strong>이며, 현재 기준 연도는 ${SITE.year}년입니다. 오류를 발견하면 <a href="../contact/">문의하기</a>로 알려 주세요. 운영 방식은 <a href="../editorial/">운영·편집 원칙</a>에 정리했습니다.</p>
</div>`;

  return layout({
    title: `업데이트 내역 — ${SITE.name}`,
    description: `${SITE.name}의 요율·법령 반영, 오류 수정, 새 콘텐츠 추가 기록입니다.`,
    path: 'updates',
    body,
    ogSlug: 'default',
  });
}

function sitemap() {
  const urls = [
    '',
    ...CALCULATORS.map((c) => c.slug),
    ...BONUS_COMPANIES.map((c) => `bonus/${c.slug}`),
    'salary-table',
    'rates',
    'guides',
    ...GUIDES.map((g) => `guides/${g.slug}`),
    'about',
    'editorial',
    'updates',
    'contact',
    'privacy',
    'license',
  ];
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
- 운영·편집 원칙: ${SITE.baseUrl}/editorial/
- 업데이트 내역: ${SITE.baseUrl}/updates/
- 문의하기: ${SITE.baseUrl}/contact/
- 개인정보처리방침: ${SITE.baseUrl}/privacy/
- 실속 가이드(정보 글): ${SITE.baseUrl}/guides/

## 이 사이트의 특징

일반적인 계산기 사이트와 달리, 결과값뿐 아니라 **계산의 중간 과정 전체와 각 숫자의 법령 근거**를 함께 제시합니다.
계산 로직은 오픈소스로 공개되어 있고 ${SITE.testCount}개의 자동 테스트로 검증됩니다.

## ${SITE.year}년 핵심 요율 (이 사이트가 사용하는 값)

| 항목 | 값 | 근거 |
|---|---|---|
| 최저임금 (시급) | ${comma(RATES.MINIMUM_WAGE.hourly)}원 | ${RATES.MINIMUM_WAGE.sourceLabel} |
| 최저임금 (월, 209시간) | ${comma(RATES.MINIMUM_WAGE.monthly)}원 | 〃 |
| 국민연금 총 요율 | 9.5% (근로자 4.75%) | ${RATES.NATIONAL_PENSION.sourceLabel} |
| 국민연금 기준소득월액 상한 | ${comma(RATES.NATIONAL_PENSION.ceiling)}원 (${RATES.NATIONAL_PENSION.asOf}) | 〃 |
| 국민연금 기준소득월액 하한 | ${comma(RATES.NATIONAL_PENSION.floor)}원 | 〃 |
| 건강보험 총 요율 | 7.19% (근로자 3.595%) | ${RATES.HEALTH_INSURANCE.sourceLabel} |
| 건강보험 보수월액보험료 상한 (2026) | 월 ${comma(RATES.HEALTH_INSURANCE.monthlyCap)}원 (근로자 ${comma(RATES.HEALTH_INSURANCE.employeeCap)}원) | 보건복지부고시 제2025-222호 |
| 장기요양보험 | 건강보험료의 13.14% (소득 대비 0.9448%) | ${RATES.LONG_TERM_CARE.sourceLabel} |
| 고용보험 (근로자, 2026) | 0.9% | 고용노동부 |
| 구직급여 1일 상한 (2026년 이직) | ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyCeiling)}원 | 고용보험법 |
| 구직급여 1일 하한 (2026년 이직) | ${comma(RATES.UNEMPLOYMENT_BENEFIT.dailyFloor)}원 | 〃 |

## 2027년 요율 (2027년 1월 1일 시행)

| 항목 | 값 | 근거 |
|---|---|---|
| 국민연금 | 10% (근로자 5%) | ${RATES.RATES_2027.nationalPension.sourceLabel} |
| 건강보험 | 7.19% 동결 (근로자 3.595%) | ${RATES.RATES_2027.healthInsurance.sourceLabel} |
| 건강보험 보수월액보험료 상한 (2027) | 월 ${comma(RATES.RATES_2027.healthInsurance.monthlyCap)}원 (근로자 ${comma(RATES.RATES_2027.healthInsurance.employeeCap)}원) | 보건복지부고시 제2026-280호 |
| 장기요양보험 | 건강보험료의 13.90% (소득 대비 0.9994%) | ${RATES.RATES_2027.longTermCare.sourceLabel} |
| 고용보험 (실업급여) | 2.0% (노사 각 1.0%) | ${RATES.RATES_2027.employmentInsurance.sourceLabel} |
| 구직급여 1일 상한 (2027년 이직) | 약 ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyCeiling)}원 | 고용보험법 시행령 제68조(대통령령 제37052호) |
| 구직급여 1일 하한 (2027년 이직) | ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyFloor)}원 | 〃 |
| 고용보험 가입 기준 | 월 보수 ${comma(RATES.UNEMPLOYMENT_BENEFIT_2027.minimumMonthlyWageToJoin)}원 이상 | 고용보험법 시행령 제3조(대통령령 제37052호) |
| 인적용역 원천징수 (일반) | 2.2% (소득세 2% + 지방소득세 0.2%) | 소득세법 제129조(법률 제22151호) |
| 이자소득세 | 15.4% (소득세 14% + 지방소득세 1.4%) | 소득세법 제129조 |
| 배당소득 원천징수 | 15.4% (소득세 14% + 지방소득세 1.4%) | 소득세법 제129조 |
| 금융소득종합과세 기준 | 이자·배당 합계 연 ${comma(RATES.DIVIDEND_TAX.comprehensiveThreshold)}원 (넘으면 전액 합산) | 소득세법 제14조 |
| 배당가산(Gross-up) | 국내 상장주식 배당의 10% (2027년 지급분부터 11%) | 소득세법 제17조 제3항 |
| 고배당기업 배당 분리과세 | 2,000만원 이하 14% · 3억원 이하 20% · 50억원 이하 25% · 초과 30% (2026~2028 한시) | 조세특례제한법 제104조의27 |

**주의:** 국민연금 기준소득월액 상·하한액은 매년 7월 1일에 갱신됩니다. 2026년 7월 1일부터 상한 659만원 / 하한 41만원이 적용되며,
그 이전 값(상한 637만원 / 하한 40만원)을 쓰는 자료는 2026년 6월 30일까지의 기준입니다.

## 실속 가이드 (정보 글)

${GUIDES.map((g) => `- ${g.h1}: ${SITE.baseUrl}/guides/${g.slug}/\n  ${g.description}`).join('\n')}

## 계산기 목록

${CALCULATORS.map(
  (c) => `### ${c.h1}
- URL: ${SITE.baseUrl}/${c.slug}/
- 분류: ${c.category}
- 설명: ${c.summary}
- 주요 키워드: ${c.keywords.join(', ')}`,
).join('\n\n')}

## 회사별 성과급 페이지

성과급은 그해 근로소득에 합산되어 한계세율을 맞으므로, 평소 실효세율보다 훨씬 많이 공제됩니다.
아래 페이지들은 회사별 성과급 **산정 기준**(연봉 대비 % 인지 월 기본급 대비 % 인지)만 프리셋으로
제공하며, **지급률은 제공하지 않습니다** — 매년 실적·사업부·협상에 따라 달라지고 회사가 공식
발표하는 값이라 추정하지 않습니다.

${BONUS_COMPANIES.map((c) => `- ${c.name}: ${SITE.baseUrl}/bonus/${c.slug}/ (${c.schemes.map((s) => s.name).join(', ')})`).join('\n')}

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
  // 404 는 게시자 콘텐츠가 없는 막다른 화면이다. 게시자 정책상 이런 화면에는 광고 코드를
  // 넣지 않고, 검색 색인에서도 빼기 위해 noindex 로 둔다(AdSense·GA 스크립트도 제외).
  return layout({
    title: `페이지를 찾을 수 없습니다 — ${SITE.name}`,
    description: '요청한 페이지가 없습니다.',
    path: '',
    noindex: true,
    adFree: true,
    body: `<div class="wrap narrow"><div class="hero"><h1>페이지를 찾을 수 없습니다</h1><p>주소를 다시 확인하시거나 <a href="/">홈으로</a> 돌아가세요. 찾으시는 계산기가 있으면 <a href="/#calcs">계산기 전체 목록</a>이나 <a href="/guides/">실속 가이드</a>에서 확인할 수 있습니다.</p></div></div>`,
  });
}

async function write(relPath, content) {
  const full = join(OUT, relPath);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, content, 'utf8');
}

/**
 * 배포물의 캐시 무력화 키. 날짜가 아니라 내용 해시를 쓴다.
 *
 * Cloudflare Pages 는 .js/.css 를 4시간 캐시한다. 같은 날 여러 번 배포하면
 * ?v=2026-12-07 이 그대로라 브라우저와 CDN 이 옛 파일을 계속 준다(2026-12-07 DSR 배포 때 실제로
 * "does not provide an export named" 오류가 났다). 소스 내용이 바뀔 때만 값이 바뀌므로,
 * 바뀌지 않은 배포에서는 캐시를 그대로 쓰고 바뀐 배포에서는 반드시 새 URL 로 받는다.
 */
async function hashAssets() {
  const files = ['src/assets/app.js', 'src/assets/style.css'];
  for (const dir of ['calcs', 'lib', 'data']) {
    for (const name of (await readdir(join(ROOT, 'src', dir))).sort()) {
      if (name.endsWith('.js')) files.push(`src/${dir}/${name}`);
    }
  }
  const h = createHash('sha256');
  for (const f of files) h.update(f).update(await readFile(join(ROOT, f)));
  return h.digest('hex').slice(0, 10);
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  // 페이지를 그리기 전에 정해야 layout 이 링크에 붙인다.
  SITE.assetVersion = await hashAssets();

  // 페이지
  await write('index.html', homePage());
  for (const calc of CALCULATORS) {
    await write(`${calc.slug}/index.html`, calcPage(calc));
  }
  for (const company of BONUS_COMPANIES) {
    await write(`bonus/${company.slug}/index.html`, companyBonusPage(company));
  }
  await write('guides/index.html', guidesIndexPage());
  for (const guide of GUIDES) {
    await write(`guides/${guide.slug}/index.html`, guidePage(guide));
  }
  await write('salary-table/index.html', salaryTablePage());
  await write('rates/index.html', ratesPage());
  await write('about/index.html', aboutPage());
  await write('editorial/index.html', editorialPage());
  await write('updates/index.html', updatesPage());
  await write('contact/index.html', contactPage());
  await write('privacy/index.html', privacyPage());
  await write('license/index.html', licensePage(await readFile(join(ROOT, 'LICENSE'), 'utf8')));
  await write('404.html', notFoundPage());

  // 계산 모듈을 그대로 브라우저에 노출 (빌드와 같은 코드가 돈다)
  for (const dir of ['calcs', 'lib', 'data']) {
    await cp(join(ROOT, 'src', dir), join(OUT, 'js', dir), { recursive: true });
  }
  await cp(join(ROOT, 'src/assets/app.js'), join(OUT, 'js/app.js'));

  // ES 모듈 캐시 무력화.
  //
  // Cloudflare Pages 는 .js 를 4시간 캐시한다. 계산기 모듈만 새로 배포하면 HTML 은 새것,
  // rates.js 는 옛것이 와서 "does not provide an export named ..." 로 계산이 멈춘다
  // (2026-12-07 DSR 배포 때 실제로 재현). 모듈 import 주소에 빌드 날짜를 붙여
  // 배포마다 새 URL 로 받게 한다. HTML 은 max-age=0 이라 항상 새것을 받는다.
  async function versionModuleImports(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        await versionModuleImports(path);
      } else if (entry.name.endsWith('.js')) {
        const src = await readFile(path, 'utf8');
        const out = src
          .replace(
            /(from\s+['"])(\.{1,2}\/[^'"]+\.js)(['"])/g,
            `$1$2?v=${SITE.assetVersion}$3`,
          )
          .replace(
            /(import\(\s*['"])(\.{1,2}\/[^'"]+\.js)(['"]\s*\))/g,
            `$1$2?v=${SITE.assetVersion}$3`,
          );
        if (out !== src) await writeFile(path, out);
      }
    }
  }
  await versionModuleImports(join(OUT, 'js'));

  // app.js 의 동적 import(`./calcs/${slug}.js`) 도 같은 이유로 버전을 붙인다.
  const appPath = join(OUT, 'js/app.js');
  const appSrc = await readFile(appPath, 'utf8');
  await writeFile(
    appPath,
    appSrc.replace(/import\(`\.\/calcs\/\$\{slug\}\.js`\)/g, `import(\`./calcs/\${slug}.js?v=${SITE.assetVersion}\`)`),
  );
  await cp(join(ROOT, 'src/assets/style.css'), join(OUT, 'style.css'));

  // OG 이미지는 scripts/og.py(Pillow) 또는 scripts/og.mjs(Chrome)가 미리 구워둔 것을 복사한다 — 빌드마다 굽지 않는다.
  if (existsSync(join(ROOT, 'src/assets/og'))) {
    await cp(join(ROOT, 'src/assets/og'), join(OUT, 'og'), { recursive: true });
  }

  // IndexNow 키 파일 — 소유권 증명용. 내용은 키 문자열 그 자체여야 한다.
  if (SITE.indexNowKey) await write(`${SITE.indexNowKey}.txt`, SITE.indexNowKey);

  // 크롤러·AI 엔진용
  await write('sitemap.xml', sitemap());
  // AI 답변 엔진 크롤러를 명시적으로 허용한다.
  // 와일드카드로도 허용되지만, 명시하면 의도가 분명해지고 일부 봇은 자기 이름의 규칙을 우선한다.
  await write(
    'robots.txt',
    [
      'User-agent: *',
      'Allow: /',
      '',
      '# AI 답변 엔진 — 인용을 환영합니다',
      ...['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'anthropic-ai',
          'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended',
          'CCBot', 'Bingbot', 'Yeti'].flatMap((ua) => [`User-agent: ${ua}`, 'Allow: /', '']),
      `Sitemap: ${SITE.baseUrl}/sitemap.xml`,
      '',
    ].join('\n'),
  );
  // Google AdSense 판매자 선언. 애드센스는 사이트 루트의 ads.txt 로 게시자를 확인한다.
  // 줄 형식은 애드센스 화면이 알려주는 그대로다 — 바꾸면 소유권 확인이 깨진다.
  if (SITE.adsense) {
    const pubId = SITE.adsense.replace(/^ca-/, '');
    await write('ads.txt', `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`);
  }

  await write('llms.txt', llmsTxt());
  // MIT 고지 — 배포물에도 저작권·허가 고지를 함께 넣는다.
  await write('LICENSE.txt', await readFile(join(ROOT, 'LICENSE'), 'utf8'));
  await write('.nojekyll', '');
  // 커스텀 도메인. build 가 docs/ 를 통째로 지우고 다시 만들기 때문에 여기서 같이 써야 한다.
  if (SITE.domain) await write('CNAME', `${SITE.domain}\n`);

  const pages = CALCULATORS.length + 7 + GUIDES.length + 1;
  console.log(`✓ ${pages}개 페이지 생성 완료 → docs/`);
  console.log(`  계산기 ${CALCULATORS.length}종 · 가이드 ${GUIDES.length}편 · sitemap.xml · llms.txt · robots.txt`);
  console.log(`  assetVersion=${SITE.assetVersion}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
