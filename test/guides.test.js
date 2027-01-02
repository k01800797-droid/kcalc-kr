/**
 * 실속 가이드(정보 글) 빌드 검증.
 * `node build.mjs` 를 먼저 돌린 상태여야 한다.
 *
 * 가이드는 계산기와 달리 본문이 손으로 쓴 글이라, 조용히 비거나 링크가 끊겨도
 * 계산 테스트는 모두 통과한다. 검색 유입과 애드센스 심사에 쓰이는 페이지이므로
 * 색인에 필요한 것(canonical·Article 구조화 데이터·사이트맵·내부 링크)을 고정한다.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { SITE, CALCULATORS } from '../src/site.js';
import { GUIDES, readingMinutes } from '../src/guides.js';

const DOCS = join(process.cwd(), 'docs');
const read = (p) => readFile(join(DOCS, p), 'utf8');
const built = existsSync(join(DOCS, 'index.html'));

/** 화면에 보이는 글자만 센다 — 태그·스크립트는 빼고 공백도 제외. */
const visibleText = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/g, ' ')
    .replace(/\s+/g, '');

const calcSlugs = new Set(CALCULATORS.map((c) => c.slug));

describe('실속 가이드', { skip: built ? false : 'docs/ 가 없다. node build.mjs 를 먼저 실행하라' }, () => {
  test('가이드 3편이 정의돼 있고 슬러그가 겹치지 않는다', () => {
    assert.ok(GUIDES.length >= 3, `가이드가 ${GUIDES.length}편뿐이다`);
    const slugs = GUIDES.map((g) => g.slug);
    assert.equal(new Set(slugs).size, slugs.length, '가이드 슬러그가 겹친다');
    for (const g of GUIDES) {
      assert.ok(!calcSlugs.has(g.slug), `${g.slug} 가 계산기 슬러그와 겹친다`);
    }
  });

  test('가이드 목록 페이지가 생기고 모든 글이 링크된다', async () => {
    const html = await read('guides/index.html');
    for (const g of GUIDES) {
      assert.ok(html.includes(`href="${g.slug}/"`), `guides/ 에서 ${g.slug} 로 가는 링크가 없다`);
      assert.ok(html.includes(g.h1), `guides/ 에 ${g.h1} 제목이 없다`);
    }
    assert.ok(html.includes(`rel="canonical" href="${SITE.baseUrl}/guides/"`), 'canonical 이 틀렸다');
  });

  for (const g of GUIDES) {
    describe(g.slug, () => {
      test('페이지가 생기고 색인에 필요한 태그가 있다', async () => {
        const html = await read(`guides/${g.slug}/index.html`);
        const url = `${SITE.baseUrl}/guides/${g.slug}/`;
        assert.ok(html.includes(`rel="canonical" href="${url}"`), 'canonical 이 틀렸다');
        assert.ok(html.includes(`<h1>${g.h1}</h1>`), 'h1 이 없다');
        assert.ok(html.includes(`<title>${g.title}</title>`), 'title 이 다르다');
        assert.ok(html.includes(SITE.name), '사이트 이름이 없다');
        assert.ok(!html.includes('근거있는 계산기'), '원본 브랜드가 남아 있다');
        // 애드센스·GA4 스니펫은 계산기 페이지와 같은 것이어야 한다
        assert.ok(html.includes(`client=${SITE.adsense}`), '애드센스 스니펫이 없다');
        if (SITE.ga4) assert.ok(html.includes(`gtag/js?id=${SITE.ga4}`), 'GA4 스니펫이 없다');
        // 공유 카드
        assert.ok(html.includes(`og:image" content="${SITE.baseUrl}/og/${g.slug}.png"`), 'OG 이미지 경로가 다르다');
        assert.ok(existsSync(join(DOCS, 'og', `${g.slug}.png`)), `og/${g.slug}.png 가 배포물에 없다`);
      });

      test('Article 구조화 데이터와 목차가 있다', async () => {
        const html = await read(`guides/${g.slug}/index.html`);
        const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
          (m) => JSON.parse(m[1]),
        );
        const flat = blocks.flat();
        const article = flat.find((b) => b['@type'] === 'Article');
        assert.ok(article, 'Article 구조화 데이터가 없다');
        assert.equal(article.headline, g.h1);
        assert.equal(article.dateModified, SITE.updated);
        assert.equal(article.url, `${SITE.baseUrl}/guides/${g.slug}/`);
        assert.ok(article.author?.name === SITE.name, 'author 가 사이트 이름이 아니다');
        assert.ok(flat.some((b) => b['@type'] === 'BreadcrumbList'), 'BreadcrumbList 가 없다');
        assert.ok(flat.some((b) => b['@type'] === 'FAQPage'), 'FAQPage 가 없다');
        assert.ok(html.includes('class="toc"'), '목차가 없다');
      });

      test('본문이 충분히 길고 계산기로 이어지는 내부 링크가 있다', async () => {
        const html = await read(`guides/${g.slug}/index.html`);
        const article = html.slice(html.indexOf('<article class="article">'), html.lastIndexOf('</article>'));
        const chars = visibleText(article).length;
        assert.ok(chars >= 1_500, `본문이 ${chars}자다 — 검색 유입용 글로는 너무 짧다`);

        const links = [...article.matchAll(/href="\.\.\/\.\.\/([a-z0-9-]+)\/"/g)].map((m) => m[1]);
        const toCalc = links.filter((s) => calcSlugs.has(s));
        assert.ok(
          new Set(toCalc).size >= 2,
          `본문에서 계산기로 가는 링크가 ${new Set(toCalc).size}개뿐이다`,
        );
        for (const slug of g.related) {
          assert.ok(links.includes(slug), `관련 링크에 ${slug} 가 없다`);
        }
      });

      test('본문에 광고 단위·제휴 링크를 넣지 않는다', async () => {
        const html = await read(`guides/${g.slug}/index.html`);
        const article = html.slice(html.indexOf('<article class="article">'), html.lastIndexOf('</article>'));
        assert.ok(!article.includes('class="adsbygoogle"'), '본문에 수동 광고 단위가 들어갔다');
        assert.ok(!article.includes('pagead2.googlesyndication.com'), '본문에 광고 스크립트가 들어갔다');
        assert.ok(!/href="[^"]*(coupang|linkprice|tenping|aliexpress)[^"]*"/i.test(article), '제휴 링크가 들어갔다');
      });

      test('이전·다음 글과 목록으로 가는 길이 있다', async () => {
        const html = await read(`guides/${g.slug}/index.html`);
        assert.ok(html.includes('class="guide-nav"'), '가이드 이동 내비게이션이 없다');
        assert.ok(html.includes('href="../"'), '가이드 목록으로 가는 링크가 없다');
      });

      test('읽는 시간이 본문 분량과 맞는다', () => {
        const minutes = readingMinutes(g);
        assert.ok(minutes >= 5 && minutes <= 20, `읽는 시간 ${minutes}분은 본문 분량과 맞지 않는다`);
      });
    });
  }

  test('성과급 가이드는 2027년 요율 구분과 연금저축·IRP 절세 표를 담고 있다', async () => {
    const html = await read('guides/bonus-take-home-pay-tax-2026/index.html');
    assert.ok(html.includes('id="save"'), '절세 섹션이 없다');
    assert.ok(html.includes('1,188,000'), '연금저축·IRP 900만원 세액공제 예시가 없다');
    assert.ok(html.includes('21,606,720'), '2027년 요율 실수령 예시가 없다');
    assert.ok(html.includes('대통령령 제37053호'), '고용보험 2.0% 확정 근거가 없다');
    assert.ok(html.includes('고용보험 2.0%'), '고용보험 2.0% 안내가 없다');
  });

  test('2027 요율·오표기 수정 — 4대보험 가이드·실업급여 가이드·재산세 가이드', async () => {
    const four = await read('guides/four-insurance-rates-2026-2027/index.html');
    assert.ok(four.includes('302,841'), '4대보험 2027년 보수월액 300만원 부담이 302,841원이 아니다');
    assert.ok(four.includes('2.0%') && four.includes('대통령령 제37053호'), '고용보험 2.0% 확정이 4대보험 가이드에 없다');
    assert.ok(four.includes('9,431,580'), '2027년 건강보험 상한 9,431,580원이 없다');
    assert.ok(!four.includes('공포 전이라 현행 유지'), '고용보험 공포 전 문구가 남아 있다');
    const unemp = await read('guides/unemployment-benefit-conditions-2026/index.html');
    assert.ok(unemp.includes('70,568'), '2027년 실업급여 상한 70,568원이 가이드에 없다');
    assert.ok(unemp.includes('68,480'), '2027년 실업급여 하한 68,480원이 가이드에 없다');
    assert.ok(unemp.includes('대통령령 제37052호'), '실업급여 시행령 근거가 없다');
    const msg = await read('guides/minimum-wage-2027-weekly-holiday-pay/index.html');
    assert.ok(msg.includes('2.2%'), '2027 최저임금 가이드의 프리랜서 원천징수 2.2% 안내가 없다');
  });

  test('sitemap 과 llms.txt 가 가이드를 가리킨다', async () => {
    const xml = await read('sitemap.xml');
    assert.ok(xml.includes(`${SITE.baseUrl}/guides/`), 'sitemap 에 guides 목록이 없다');
    for (const g of GUIDES) {
      assert.ok(xml.includes(`${SITE.baseUrl}/guides/${g.slug}/`), `sitemap 에 ${g.slug} 가 없다`);
    }
    const txt = await read('llms.txt');
    assert.ok(txt.includes(`${SITE.baseUrl}/guides/`), 'llms.txt 에 가이드 안내가 없다');
    for (const g of GUIDES) {
      assert.ok(txt.includes(`${SITE.baseUrl}/guides/${g.slug}/`), `llms.txt 에 ${g.slug} 가 없다`);
    }
  });

  test('홈에는 대표 가이드 6편만 두고 전체 목록은 guides/ 로 잇는다', async () => {
    const home = await read('index.html');
    assert.ok(home.includes('href="guides/"'), '홈에 가이드 목록 링크가 없다');

    // 홈은 최신·인기 6편만 썸네일 카드로 보여주고, 전체 25편은 /guides/ 목록에 맡긴다.
    const homeGuides = [...home.matchAll(/href="guides\/([a-z0-9-]+)\//g)].map((m) => m[1]);
    const unique = new Set(homeGuides);
    assert.equal(unique.size, 6, `홈 가이드 카드가 ${unique.size}편이다 — 6편이어야 한다`);
    for (const slug of unique) {
      assert.ok(GUIDES.some((g) => g.slug === slug), `홈 카드 ${slug} 가 가이드 목록에 없다`);
      assert.ok(home.includes(`src="og/${slug}.png"`), `홈 가이드 카드 ${slug} 에 대표 이미지 썸네일이 없다`);
    }
    assert.ok(home.includes(`가이드 ${GUIDES.length}편 전체 보기`), '홈에 가이드 전체 보기 버튼이 없다');

    // 전체 목록 페이지는 25편 전부를 링크한다
    const index = await read('guides/index.html');
    for (const g of GUIDES) {
      assert.ok(index.includes(`href="${g.slug}/"`), `guides/ 에서 ${g.slug} 로 가는 링크가 없다`);
    }

    assert.ok(/<a href="guides\/">실속 가이드<\/a>/.test(home), '상단 메뉴에 실속 가이드가 없다');
    // 모든 페이지가 같은 메뉴를 쓴다 — 한 페이지에서만 빠지면 그 글에서 되돌아갈 길이 없다
    const guide = await read(`guides/${GUIDES[0].slug}/index.html`);
    assert.ok(guide.includes('실속 가이드</a>'), '가이드 페이지 상단 메뉴에 실속 가이드가 없다');
  });

  test('가이드 상세는 대표 이미지(eager) + 핵심 요약 리드 + 목차 상자를 갖는다', async () => {
    for (const g of GUIDES) {
      const html = await read(`guides/${g.slug}/index.html`);
      assert.ok(html.includes(`<img src="../../og/${g.slug}.png"`), `${g.slug} 에 대표 이미지가 없다`);
      assert.ok(/<img src="\.\.\/\.\.\/og\/[^"]+"[^>]*loading="eager"/.test(html), `${g.slug} 대표 이미지가 eager 가 아니다`);
      const article = html.slice(html.indexOf('<article class="article">'), html.lastIndexOf('</article>'));
      assert.ok(/<p class="lead">/.test(article), `${g.slug} 에 핵심 요약 리드가 없다`);
      assert.ok(article.includes('class="toc"'), `${g.slug} 에 목차 상자가 없다`);
    }
  });

  test('CSS·JS 캐시 쿼리가 같은 빌드 값을 쓴다', async () => {
    const html = await read('index.html');
    const css = html.match(/style\.css\?v=([0-9a-f]+)/);
    const js = html.match(/js\/app\.js\?v=([0-9a-f]+)/);
    assert.ok(css, 'style.css 에 캐시 쿼리가 없다');
    assert.ok(js, 'app.js 에 캐시 쿼리가 없다');
    assert.equal(css[1], js[1], 'CSS 와 JS 캐시 값이 다르면 한쪽만 갱신된다');
    assert.ok(!css[1].includes('-'), '캐시 값이 날짜다 — 같은 날 재배포하면 옛 파일이 남는다');
    const module = await read('js/app.js');
    assert.ok(module.includes(`?v=${css[1]}`), '계산 모듈 import 에 같은 캐시 값이 붙지 않았다');
  });
});
