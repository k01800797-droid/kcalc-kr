import { SITE, byCategory, NAV_CATEGORIES } from '../site.js';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 사이트 소유권 검증 태그. 값이 없으면 빈 태그를 만들지 않는다. */
function verificationTags() {
  const v = SITE.verification ?? {};
  return [
    v.google && `<meta name="google-site-verification" content="${esc(v.google)}">`,
    v.naver && `<meta name="naver-site-verification" content="${esc(v.naver)}">`,
    v.bing && `<meta name="msvalidate.01" content="${esc(v.bing)}">`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Google AdSense. 게시자 ID 가 비어 있으면 스니펫을 만들지 않는다.
 * 애드센스가 주는 코드와 같은 형태여야 사이트 소유권 확인이 통과한다.
 */
function adsenseTag() {
  if (!SITE.adsense) return '';
  const client = esc(SITE.adsense);
  return `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>`;
}

/** GA4. 측정 ID 를 비워두면 추적 스크립트가 아예 나가지 않는다. */
function analyticsTag() {
  if (!SITE.ga4) return '';
  const id = esc(SITE.ga4);
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');</script>`;
}

/** 계산기 이름에서 ' 계산기' 를 떼어 메뉴·푸터에 짧게 쓴다. */
const shortName = (h1) => h1.replace(/ 계산기$/, '').replace(/·/g, ' · ');

/**
 * 상단 고정 메뉴 — 얇은 반투명 바 안에 짧은 분류(급여·금융·부동산·세금·생활)와 가이드만 둔다.
 * 분류 위에 마우스를 올리거나 포커스를 주면 그 분류의 계산기 목록이 드롭다운으로 펼쳐진다.
 */
function headerNav(rel) {
  const groups = NAV_CATEGORIES.map((meta) => {
    const items = byCategory.find((g) => g.name === meta.name)?.items ?? [];
    return `<div class="nav-item">
      <a class="nav-top" href="${rel}#cat-${meta.id}">${esc(meta.short)}</a>
      <div class="nav-menu" role="group" aria-label="${esc(meta.name)} 계산기">
        <div class="nav-menu-title">${esc(meta.name)} · ${items.length}종</div>
        ${items.map((c) => `<a href="${rel}${c.slug}/">${esc(shortName(c.h1))}</a>`).join('\n        ')}
      </div>
    </div>`;
  }).join('\n      ');

  return `<nav class="nav" aria-label="주요 메뉴">
      ${groups}
      <a href="${rel}guides/">실속 가이드</a>
    </nav>`;
}

/**
 * 푸터 — 애플 푸터처럼 연회색 바닥에 분류별 링크를 열로 정리한다.
 * 메뉴에서 덜어낸 요율표·근거와 한계·운영 원칙 같은 페이지가 여기 모인다.
 */
function footerDirectory(rel) {
  const cols = byCategory
    .map(
      (g) => `<div class="footer-col">
        <h3>${esc(g.name)}</h3>
        <ul>
          ${g.items.map((c) => `<li><a href="${rel}${c.slug}/">${esc(shortName(c.h1))}</a></li>`).join('\n          ')}
        </ul>
      </div>`,
    )
    .join('\n      ');

  return `<div class="footer-grid">
      ${cols}
      <div class="footer-col">
        <h3>서비스</h3>
        <ul>
          <li><a href="${rel}guides/">실속 가이드</a></li>
          <li><a href="${rel}salary-table/">연봉별 실수령액표</a></li>
          <li><a href="${rel}rates/">2026년 요율 총정리</a></li>
          <li><a href="${rel}about/">계산 근거와 한계</a></li>
          <li><a href="${rel}editorial/">운영·편집 원칙</a></li>
          <li><a href="${rel}updates/">업데이트 내역</a></li>
          <li><a href="${rel}contact/">문의하기</a></li>
          <li><a href="${rel}privacy/">개인정보처리방침</a></li>
          <li><a href="${rel}license/">라이선스와 출처</a></li>
          <li><a href="${SITE.repo}" target="_blank" rel="noopener">소스코드 (GitHub)</a></li>
          <li><a href="${rel}llms.txt">llms.txt</a></li>
        </ul>
      </div>
    </div>`;
}

/**
 * @param {object} o
 * @param {string} o.title      <title> 및 og:title
 * @param {string} o.description
 * @param {string} o.path       사이트 루트 기준 경로 ('' = 홈, 'salary' 등)
 * @param {string} o.body       본문 HTML
 * @param {object[]} [o.jsonLd] 구조화 데이터
 * @param {string} [o.calcSlug] 계산기 페이지면 슬러그
 */
export function layout({ title, description, path = '', body, jsonLd = [], calcSlug, ogSlug, noindex = false, adFree = false }) {
  const depth = path ? path.split('/').length : 0;
  const rel = depth === 0 ? '' : '../'.repeat(depth);
  const canonical = `${SITE.baseUrl}${path ? `/${path}` : ''}/`;
  // OG 이미지는 절대 URL 이어야 한다 (SNS 크롤러는 상대경로를 해석하지 않는다).
  const ogImage = `${SITE.baseUrl}/og/${ogSlug ?? calcSlug ?? (path || 'default')}.png`;

  // 캐시 쿼리는 날짜가 아니라 파일 내용 해시를 쓴다. 같은 날 여러 번 배포해도
  // (2026-12-07 실제로 3번 배포) 브라우저·CDN 이 옛 CSS/JS 를 붙들지 않는다.
  const assetV = SITE.assetVersion ?? SITE.updated;

  const ld = jsonLd.length
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd.length === 1 ? jsonLd[0] : jsonLd)}</script>`
    : '';

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '' : `<link rel="canonical" href="${canonical}">`}
<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-snippet:-1, max-image-preview:large'}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="${SITE.locale}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${ogImage}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="%230071e3"/><text y="72" x="50" text-anchor="middle" font-size="58" font-family="system-ui" fill="white">₩</text></svg>',
  )}">
<link rel="stylesheet" href="${rel}style.css?v=${assetV}">
${verificationTags()}
${ld}
${adFree ? '' : adsenseTag()}
${adFree ? '' : analyticsTag()}
</head>
<body${calcSlug ? ` data-calc="${esc(calcSlug)}"` : ''}>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${rel || './'}">실속<span class="dot">.</span>계산기</a>
    ${headerNav(rel)}
  </div>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    ${footerDirectory(rel)}
    <div class="footer-legal">
      <p class="footer-brand"><strong>${esc(SITE.name)}</strong> — ${esc(SITE.tagline)}</p>
      <p>${SITE.year}년 기준 · 최종 확인 ${SITE.updated}</p>
      <p>${esc(SITE.name)}는 개인이 운영하는 독립 서비스입니다. 모든 계산 결과는 참고용으로, 세무·법률 자문이 아닙니다. 실제 신고·납부는 관계 기관이나 전문가를 통해 확인하세요.</p>
      <p>계산 엔진: <a href="${SITE.upstream}" target="_blank" rel="noopener">kcalc</a> (MIT License, © 2026 IISweetHeartII)를 바탕으로 수정·추가 — <a href="${rel}license/">라이선스와 출처</a></p>
    </div>
  </div>
</footer>
<script type="module" src="${rel}js/app.js?v=${assetV}"></script>
</body>
</html>`;
}
