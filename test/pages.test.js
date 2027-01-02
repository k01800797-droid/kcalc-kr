/**
 * 빌드 산출물(docs/) 검증.
 * `node build.mjs` 를 먼저 돌린 상태여야 한다.
 *
 * 계산 로직 테스트가 통과해도 페이지 생성이 깨질 수 있다.
 * 특히 자동 생성 표(연봉별 실수령액표, 요율표)는 조용히 비어도 아무도 모른다.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { SITE, CALCULATORS } from '../src/site.js';
import * as RATES from '../src/data/rates.js';
import { BONUS_COMPANIES } from '../src/data/companies.js';

const DOCS = join(process.cwd(), 'docs');
const read = (p) => readFile(join(DOCS, p), 'utf8');

/** <main> 안의 보이는 글자만 센다 — 태그·스크립트를 빼고 공백을 하나로 줄인다. */
const mainTextLength = (html) => {
  const m = html.match(/<main[^>]*>([\s\S]*?)<\/main>/);
  const body = m ? m[1] : html;
  return body
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim().length;
};
const built = existsSync(join(DOCS, 'index.html'));

describe('빌드 산출물', { skip: built ? false : 'docs/ 가 없다. node build.mjs 를 먼저 실행하라' }, () => {
  test('계산기마다 페이지가 생성된다', () => {
    for (const c of CALCULATORS) {
      assert.ok(existsSync(join(DOCS, c.slug, 'index.html')), `${c.slug} 페이지가 없다`);
    }
  });

  test('sitemap 에 모든 페이지가 들어 있다', async () => {
    const xml = await read('sitemap.xml');
    for (const c of CALCULATORS) {
      assert.ok(xml.includes(`${SITE.baseUrl}/${c.slug}/`), `sitemap 에 ${c.slug} 가 없다`);
    }
    for (const p of ['salary-table', 'rates', 'about']) {
      assert.ok(xml.includes(`${SITE.baseUrl}/${p}/`), `sitemap 에 ${p} 가 없다`);
    }
  });

  test('CNAME 은 커스텀 도메인을 붙였을 때만 생긴다', async () => {
    if (SITE.domain) {
      const cname = (await read('CNAME')).trim();
      assert.equal(cname, SITE.domain, 'CNAME 과 SITE.domain 이 어긋나면 커스텀 도메인이 깨진다');
    } else {
      // 도메인 연결 전에 CNAME 이 남아 있으면 Pages 가 없는 도메인을 찾다가 사이트가 내려간다
      assert.ok(!existsSync(join(DOCS, 'CNAME')), 'domain 이 비었는데 CNAME 이 생성됐다');
    }
  });

  test('canonical 이 현재 서비스 주소를 가리킨다', async () => {
    const html = await read('salary/index.html');
    assert.ok(html.includes(`rel="canonical" href="${SITE.baseUrl}/salary/"`), 'canonical 이 틀렸다');
  });

  test('모든 페이지가 자체 브랜드를 쓰고 원본 브랜드·도메인을 남기지 않는다', async () => {
    const pages = [
      ...CALCULATORS.map((c) => `${c.slug}/index.html`),
      ...BONUS_COMPANIES.map((c) => `bonus/${c.slug}/index.html`),
      'index.html', 'bonus/index.html', 'rates/index.html', 'salary-table/index.html',
      'about/index.html', 'contact/index.html', 'privacy/index.html', 'license/index.html', '404.html',
    ];
    for (const p of pages) {
      const html = await read(p);
      assert.ok(html.includes(SITE.name), `${p} 에 사이트 이름(${SITE.name})이 없다`);
      assert.ok(!html.includes('근거있는 계산기'), `${p} 에 원본 브랜드가 남아 있다`);
      assert.ok(!html.includes('calc.log8.kr'), `${p} 에 원본 도메인이 남아 있다`);
    }
  });

  test('개인정보처리방침에 AdSense 심사에 필요한 항목이 있다', async () => {
    const html = await read('privacy/index.html');
    // ① 입력값이 서버로 가지 않는다는 사실
    assert.ok(html.includes('서버로 전송되지 않습니다'), '입력값 비전송 고지가 없다');
    // ② 제3자 광고 쿠키와 맞춤형 광고 거부 방법
    assert.ok(html.includes('AdSense'), 'AdSense 고지가 없다');
    assert.ok(html.includes('adssettings.google.com'), 'Google 광고 설정 링크가 없다');
    assert.ok(html.includes('aboutads.info'), '제3자 쿠키 거부 안내 링크가 없다');
    // ③ 문의 채널
    assert.ok(html.includes(`${SITE.repo}/issues`), '문의 채널이 없다');
  });

  test('sitemap 과 푸터가 개인정보처리방침을 가리킨다', async () => {
    const xml = await read('sitemap.xml');
    assert.ok(xml.includes(`${SITE.baseUrl}/privacy/`), 'sitemap 에 privacy 가 없다');
    const html = await read('index.html');
    assert.ok(html.includes('href="privacy/"'), '푸터에 개인정보처리방침 링크가 없다');
  });

  test('sitemap 과 푸터가 문의하기 페이지를 가리킨다', async () => {
    const xml = await read('sitemap.xml');
    assert.ok(xml.includes(`${SITE.baseUrl}/contact/`), 'sitemap 에 contact 가 없다');
    const html = await read('index.html');
    assert.ok(html.includes('href="contact/"'), '홈 푸터에 문의하기 링크가 없다');
    // 하위 페이지는 ../ 상대경로로 나가야 링크가 깨지지 않는다
    const calc = await read('salary/index.html');
    assert.ok(calc.includes('href="../contact/"'), '계산기 페이지 푸터의 문의하기 경로가 틀렸다');
  });

  test('문의하기 페이지에 이메일·GitHub 이슈·관련 링크가 있다', async () => {
    const html = await read('contact/index.html');
    assert.ok(html.includes('mailto:k01800797@gmail.com'), '이메일 문의 링크가 없다');
    assert.ok(html.includes(`${SITE.repo}/issues`), 'GitHub 이슈 링크가 없다');
    assert.ok(html.includes('href="../about/"'), '계산 근거 링크가 없다');
    assert.ok(html.includes('href="../privacy/"'), '개인정보처리방침 링크가 없다');
    assert.ok(html.includes(`rel="canonical" href="${SITE.baseUrl}/contact/"`), 'canonical 이 틀렸다');
    // 계산 오류 제보 시 무엇을 적어야 하는지 안내가 있어야 한다
    assert.ok(html.includes('입력한 값'), '오류 제보 안내가 없다');
    // 광고·제휴 문의 창구도 같은 곳이라는 사실을 밝힌다
    assert.ok(html.includes('제휴'), '광고·제휴 문의 안내가 없다');
    assert.ok(!/NaN|>undefined</.test(html), '문의하기 페이지에 깨진 값이 있다');
  });

  test('연봉별 실수령액표에 80행 이상이 들어 있다', async () => {
    const html = await read('salary-table/index.html');
    const rows = (html.match(/<tr>/g) ?? []).length;
    assert.ok(rows >= 80, `표가 ${rows}행뿐이다 — 자동 생성이 깨졌다`);
    assert.ok(!/NaN|undefined/.test(html), '표에 깨진 값이 있다');
  });

  test('연봉별 실수령액표의 Dataset 구조화 데이터가 Google 조건을 만족한다', async () => {
    // 2026-12-08 Search Console: description 길이 오류(심각)·license 누락(경고)로 이 페이지가
    // 데이터세트 리치 결과에서 빠졌다. Google Dataset 가이드는 description 50~5,000자, license 권장.
    const html = await read('salary-table/index.html');
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(m, 'salary-table 에 JSON-LD 가 없다');
    const ld = JSON.parse(m[1]);
    assert.equal(ld['@type'], 'Dataset');
    assert.ok(typeof ld.name === 'string' && ld.name.trim().length > 0, 'Dataset name 이 비었다');
    assert.ok(typeof ld.description === 'string', 'Dataset description 이 없다');
    const len = ld.description.trim().length;
    assert.ok(len >= 50, `Dataset description 이 ${len}자다 — Google 은 50자 이상을 요구한다`);
    assert.ok(len <= 5000, `Dataset description 이 ${len}자다 — Google 은 5,000자 이하를 요구한다`);
    const licenseUrl = typeof ld.license === 'string' ? ld.license : ld.license?.url;
    assert.ok(licenseUrl, 'Dataset license 가 없다 — Search Console 이 경고로 잡는다');
    assert.ok(licenseUrl.startsWith(SITE.baseUrl), `license 가 사이트 주소가 아니다: ${licenseUrl}`);
    const rel = licenseUrl.slice(SITE.baseUrl.length + 1);
    assert.ok(existsSync(join(DOCS, rel, 'index.html')), `license 가 없는 페이지를 가리킨다: ${rel}`);
    assert.equal(ld.url, `${SITE.baseUrl}/salary-table/`, 'Dataset url 이 canonical 과 다르다');
  });

  test('요율표가 rates.js 의 실제 값을 담고 있다', async () => {
    const html = await read('rates/index.html');
    // 하드코딩이 아니라 데이터에서 나온 값인지 확인한다
    assert.ok(html.includes(RATES.NATIONAL_PENSION.ceiling.toLocaleString('ko-KR')), '국민연금 상한액이 없다');
    assert.ok(html.includes(RATES.MINIMUM_WAGE.monthly.toLocaleString('ko-KR')), '최저임금 월환산액이 없다');
    assert.ok(html.includes(RATES.UNEMPLOYMENT_BENEFIT.dailyCeiling.toLocaleString('ko-KR')), '실업급여 상한액이 없다');
    assert.ok(html.includes(RATES.UNEMPLOYMENT_BENEFIT_2027.dailyCeiling.toLocaleString('ko-KR')), '2027년 실업급여 상한액이 없다');
    assert.ok(html.includes(RATES.HEALTH_INSURANCE.monthlyCap.toLocaleString('ko-KR')), '건강보험 상한액이 없다');
    assert.ok(html.includes(RATES.RATES_2027.healthInsurance.monthlyCap.toLocaleString('ko-KR')), '2027년 건강보험 상한액이 없다');
    assert.ok(!/NaN|undefined/.test(html), '요율표에 깨진 값이 있다');
  });

  test('llms.txt 에 현행 요율이 들어 있다', async () => {
    const txt = await read('llms.txt');
    assert.ok(txt.includes(RATES.NATIONAL_PENSION.ceiling.toLocaleString('ko-KR')), 'llms.txt 국민연금 상한액 누락');
    assert.ok(txt.includes(RATES.MINIMUM_WAGE.hourly.toLocaleString('ko-KR')), 'llms.txt 최저임금 누락');
    for (const c of CALCULATORS) {
      assert.ok(txt.includes(`${SITE.baseUrl}/${c.slug}/`), `llms.txt 에 ${c.slug} 가 없다`);
    }
  });

  test('모든 페이지에 깨진 값이나 빈 결과가 없다', async () => {
    const pages = [...CALCULATORS.map((c) => `${c.slug}/index.html`), 'index.html', 'rates/index.html', 'salary-table/index.html', 'about/index.html'];
    for (const p of pages) {
      const html = await read(p);
      assert.ok(!/NaN|>undefined</.test(html), `${p} 에 깨진 값이 있다`);
      assert.ok(!html.includes('[object Object]'), `${p} 에 [object Object] 가 있다`);
      assert.ok(html.includes('<title>'), `${p} 에 title 이 없다`);
      assert.ok(/rel="canonical"/.test(html), `${p} 에 canonical 이 없다`);
    }
  });

  test('JSON-LD 가 유효한 JSON 이다', async () => {
    for (const p of [...CALCULATORS.map((c) => `${c.slug}/index.html`), 'index.html', 'salary-table/index.html']) {
      const html = await read(p);
      const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      if (!m) continue;
      assert.doesNotThrow(() => JSON.parse(m[1]), `${p} 의 JSON-LD 가 깨졌다`);
    }
  });

  // 입력 방식을 고르는 계산기에서 showWhen 필드가 숨겨지지 않으면
  // 서로 모순되는 선택지가 동시에 보인다(2026-12-07 양도세 계산기에서 실제로 발생).
  test('showWhen 이 있는 입력은 select·checkbox 포함해 숨김 속성을 갖는다', async () => {
    for (const c of CALCULATORS) {
      const html = await read(`${c.slug}/index.html`);
      for (const def of c.inputs.filter((d) => d.showWhen)) {
        const at = html.indexOf(`name="${def.name}"`);
        assert.ok(at >= 0, `${c.slug} 의 ${def.name} 입력이 페이지에 없다`);
        const around = html.slice(Math.max(0, at - 400), at);
        assert.ok(
          around.includes(`data-show-when="${def.showWhen.field}"`) &&
            around.includes(`data-show-values="${def.showWhen.values.join(',')}"`),
          `${c.slug} 의 ${def.name} 에 showWhen 속성이 없다 — 다른 방식의 입력과 동시에 보인다`,
        );
      }
    }
  });

  test('모든 페이지의 og:image 가 실제로 존재하는 파일을 가리킨다', async () => {    const pages = [
      ...CALCULATORS.map((c) => `${c.slug}/index.html`),
      'index.html', 'rates/index.html', 'salary-table/index.html', 'about/index.html', '404.html',
    ];
    for (const p of pages) {
      const html = await read(p);
      const m = html.match(/property="og:image" content="([^"]+)"/);
      assert.ok(m, `${p} 에 og:image 가 없다`);
      // 절대 URL 이어야 SNS 크롤러가 읽는다
      assert.ok(m[1].startsWith(SITE.baseUrl), `${p} 의 og:image 가 절대 URL 이 아니다: ${m[1]}`);
      const rel = m[1].slice(SITE.baseUrl.length + 1);
      assert.ok(existsSync(join(DOCS, rel)), `${p} 가 없는 이미지를 가리킨다: ${rel}`);
    }
  });

  test('회사별 성과급 페이지가 전부 생성되고 계산 결과를 담고 있다', async () => {
    for (const c of BONUS_COMPANIES) {
      const rel = `bonus/${c.slug}/index.html`;
      assert.ok(existsSync(join(DOCS, rel)), `${c.slug} 페이지가 없다`);
      const html = await read(rel);
      assert.ok(html.includes(c.name), `${c.slug} 에 회사명이 없다`);
      assert.ok(html.includes('stat primary'), `${c.slug} 에 대표 결과값이 없다`);
      assert.ok(!/NaN|>undefined</.test(html), `${c.slug} 에 깨진 값이 있다`);
      assert.ok(html.includes(`${SITE.baseUrl}/bonus/${c.slug}/`), `${c.slug} canonical 이 틀렸다`);
    }
  });

  test('성과급 페이지 5곳에 핵심 요약 박스·금액별 예시 표·2027 구분이 있다', async () => {
    const pages = ['bonus/index.html', ...BONUS_COMPANIES.map((c) => `bonus/${c.slug}/index.html`)];
    for (const p of pages) {
      const html = await read(p);
      assert.ok(html.includes('class="keybox"'), `${p} 에 핵심 요약 박스가 없다`);
      assert.ok(html.includes('id="bonus-examples"'), `${p} 에 금액별 예시 표가 없다`);
      assert.ok(html.includes('21,652,860'), `${p} 에 3,000만원 실수령 예시가 없다`);
      assert.ok(html.includes('21,606,720'), `${p} 에 2027년 요율 예시가 없다`);
      assert.ok(html.includes('대통령령 제37053호'), `${p} 에 고용보험 2.0% 확정 근거가 없다`);
      assert.ok(html.includes('간이세액표'), `${p} 에 원천징수 가정 구분이 없다`);
      assert.ok(html.includes('name="rateYear"'), `${p} 에 적용 요율 선택이 없다`);
      assert.ok(!/href="[^"]*(coupang|linkprice|tenping|aliexpress)/i.test(html), `${p} 에 제휴 링크가 있다`);
    }
  });

  test('회사별 성과급 페이지 제목·H1 에 회사명·성과급 계산기·2027 이 들어간다', async () => {
    for (const c of BONUS_COMPANIES) {
      const html = await read(`bonus/${c.slug}/index.html`);
      const title = html.match(/<title>(.*?)<\/title>/)[1];
      const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/)[1];
      assert.ok(title.includes(c.name) && title.includes('성과급 계산기') && title.includes('2027'), `${c.slug} title: ${title}`);
      assert.ok(h1.includes(c.name) && h1.includes('성과급 계산기'), `${c.slug} h1: ${h1}`);
      assert.ok(html.includes('id="company-examples"'), `${c.slug} 에 보도 지급률 예시 표가 없다`);
    }
  });

  test('회사별 페이지는 지급률을 단정하지 않는다', async () => {
    // 이 사이트의 원칙. 확인되지 않은 지급률을 사실처럼 적으면 안 된다.
    for (const c of BONUS_COMPANIES) {
      const html = await read(`bonus/${c.slug}/index.html`);
      assert.ok(html.includes('지급률은'), `${c.slug} 에 지급률 관련 고지가 없다`);
      assert.ok(
        html.includes('공식 자료가 아닙니다') || html.includes('공식 발표'),
        `${c.slug} 에 출처 불확실성 고지가 없다`,
      );
    }
  });

  test('회사별 성과급 페이지에서 본문 링크가 전부 살아 있다', async () => {
    // 2026-12-15 Search Console 404: bonus.js 의 note 가 상대경로(../severance/)를 써서
    // /bonus/<회사>/ 하위 페이지에서 5개 링크 × 4페이지 = 20개가 404 가 됐다.
    // 회사별 페이지는 한 단계 더 들어가므로 계산기 본문 링크는 절대경로(/severance/)여야 한다.
    for (const c of BONUS_COMPANIES) {
      const html = await read(`bonus/${c.slug}/index.html`);
      for (const m of html.matchAll(/href="([^"]+)"/g)) {
        const href = m[1].split('#')[0].split('?')[0];
        if (!href || /^(https?:|data:|mailto:|tel:|\/\/)/.test(href)) continue;
        const base = href.startsWith('/') ? DOCS : join(DOCS, 'bonus', c.slug);
        const target = join(base, href, href.endsWith('/') ? 'index.html' : '');
        assert.ok(existsSync(target), `bonus/${c.slug}/ 의 링크 ${href} 가 없는 페이지를 가리킨다`);
      }
    }
  });

  test('sitemap 에 회사별 페이지가 들어 있다', async () => {
    const xml = await read('sitemap.xml');
    for (const c of BONUS_COMPANIES) {
      assert.ok(xml.includes(`${SITE.baseUrl}/bonus/${c.slug}/`), `sitemap 에 ${c.slug} 가 없다`);
    }
  });

  test('robots.txt 가 AI 답변 엔진 크롤러를 명시적으로 허용한다', async () => {
    const txt = await read('robots.txt');
    for (const ua of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'Yeti']) {
      assert.ok(txt.includes(`User-agent: ${ua}`), `robots.txt 에 ${ua} 가 없다`);
    }
    assert.ok(txt.includes(`Sitemap: ${SITE.baseUrl}/sitemap.xml`), 'sitemap 선언이 없다');
    assert.ok(!/Disallow: \//.test(txt), '전체 차단 규칙이 들어갔다');
  });

  test('검증 태그·GA4 는 값이 있을 때만 나간다', async () => {
    const html = await read('index.html');
    const v = SITE.verification ?? {};
    for (const [key, meta] of [['google', 'google-site-verification'], ['naver', 'naver-site-verification'], ['bing', 'msvalidate.01']]) {
      if (v[key]) assert.ok(html.includes(meta), `${key} 검증 태그가 빠졌다`);
      else assert.ok(!html.includes(meta), `${key} 값이 비었는데 빈 태그가 나갔다`);
    }
    if (SITE.ga4) assert.ok(html.includes('googletagmanager'), 'GA4 스크립트가 빠졌다');
    else assert.ok(!html.includes('googletagmanager'), 'GA4 ID 가 비었는데 스크립트가 나갔다');
    // 추적 스크립트를 넣었으면 개인정보처리방침이 그 사실을 밝혀야 한다.
    if (SITE.ga4) {
      const privacy = await read('privacy/index.html');
      assert.ok(privacy.includes('Google Analytics'), 'GA4 를 켰는데 방침에 GA4 고지가 없다');
      assert.ok(privacy.includes('gaoptout'), 'GA4 거부 방법 안내가 없다');
    }
  });

  // 애드센스는 <head> 스니펫과 루트 ads.txt 두 가지로 게시자를 확인한다.
  // 둘 중 하나만 어긋나도 사이트 소유권 확인·심사가 막히므로 형태를 고정한다.
  test('애드센스 스니펫과 ads.txt 가 게시자 ID 와 일치한다', async () => {
    const html = await read('index.html');
    if (!SITE.adsense) {
      assert.ok(!html.includes('pagead2.googlesyndication.com'), '게시자 ID 가 비었는데 스니펫이 나갔다');
      return;
    }
    assert.ok(
      html.includes(
        `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE.adsense}`,
      ),
      '애드센스 스니펫이 없다',
    );
    const pubId = SITE.adsense.replace(/^ca-/, '');
    assert.equal(
      (await read('ads.txt')).trim(),
      `google.com, ${pubId}, DIRECT, f08c47fec0942fa0`,
      'ads.txt 줄이 애드센스가 알려주는 형식과 다르다',
    );
  });

  test('IndexNow 키 파일 내용이 키와 정확히 같다', async () => {
    const body = (await read(`${SITE.indexNowKey}.txt`)).trim();
    assert.equal(body, SITE.indexNowKey, '키 파일 내용이 다르면 IndexNow 제출이 거부된다');
  });

  test('브라우저가 쓰는 계산 모듈이 전부 복사돼 있다', () => {
    for (const c of CALCULATORS) {
      assert.ok(existsSync(join(DOCS, 'js/calcs', `${c.slug}.js`)), `js/calcs/${c.slug}.js 가 없다`);
    }
    for (const f of ['js/app.js', 'js/lib/render.js', 'js/lib/money.js', 'js/lib/tax.js', 'js/data/rates.js', 'style.css']) {
      assert.ok(existsSync(join(DOCS, f)), `${f} 가 없다`);
    }
  });

  // 2026-12-27 애드센스 「가치가 별로 없는 콘텐츠」 대응: 계산기 페이지 본문을 4,000자 안팎으로 보강했다.
  // 다시 얇아지지 않게 최소 분량을 고정한다.
  test('모든 계산기 페이지 본문이 충분히 길다', async () => {
    const thin = ['discount', 'pyeong', 'jeonse', 'stock-average', 'deposit', 'vat', 'acquisition-tax', 'severance', 'unemployment', 'minimum-wage', 'reverse-salary', 'four-insurance'];
    for (const c of CALCULATORS) {
      const html = await read(`${c.slug}/index.html`);
      const len = mainTextLength(html);
      assert.ok(len >= 3_500, `${c.slug} 본문이 ${len}자다 — 3,500자 이상이어야 한다`);
      if (thin.includes(c.slug)) {
        assert.ok(len >= 3_900, `${c.slug} 본문이 ${len}자다 — 2026-12-27 보강 대상은 3,900자 이상이어야 한다`);
      }
    }
  });

  test('성과급 회사별 페이지가 회사마다 다른 내용과 최근 지급률 표를 담고 있다', async () => {
    const markers = {
      samsung: ['OPI', 'TAI', '2026년 하반기 TAI'],
      'sk-hynix': ['PS', 'PI', '2,964%'],
      hyundai: ['임금·단체협약', '1,270만원'],
      lg: ['경영성과급', '539%'],
    };
    for (const c of BONUS_COMPANIES) {
      const html = await read(`bonus/${c.slug}/index.html`);
      const len = mainTextLength(html);
      assert.ok(len >= 4_000, `bonus/${c.slug} 본문이 ${len}자다 — 회사별 해설은 4,000자 이상이어야 한다`);
      assert.ok(html.includes('<table'), `bonus/${c.slug} 에 최근 지급률 표가 없다`);
      for (const mk of markers[c.slug]) {
        assert.ok(html.includes(mk), `bonus/${c.slug} 에 “${mk}” 고유 내용이 없다`);
      }
      assert.ok(html.includes('계산기에 넣는 순서'), `bonus/${c.slug} 에 입력 순서 안내가 없다`);
      assert.ok(html.includes('흔한 실수'), `bonus/${c.slug} 에 흔한 실수 안내가 없다`);
    }
  });

  test('운영·편집 원칙과 업데이트 내역이 충분히 길다', async () => {
    const editorial = await read('editorial/index.html');
    const updates = await read('updates/index.html');
    assert.ok(mainTextLength(editorial) >= 2_800, 'editorial 본문이 너무 짧다');
    assert.ok(mainTextLength(updates) >= 2_800, 'updates 본문이 너무 짧다');
    assert.ok(editorial.includes('요율·법령을 확인하는 절차'), 'editorial 에 확인 절차 항목이 없다');
    assert.ok(editorial.includes('계산 엔진을 검증하는 방법'), 'editorial 에 검증 방식 항목이 없다');
    assert.ok(updates.includes('2026-12-27'), 'updates 에 2026-12-27 변경 이력이 없다');
    assert.ok(updates.includes('2026-12-07'), 'updates 에 개설일(2026-12-07) 이력이 없다');
  });

  test('2027 요율·구문구·오표기·관련 링크 수정이 페이지에 반영됐다', async () => {
    // 고용보험 2.0% · 건강보험 상한
    const four = await read('four-insurance/index.html');
    assert.ok(four.includes('고용보험 2.0%'), '4대보험 2027 선택지에 고용보험 2.0%가 없다');
    assert.ok(four.includes('9,431,580'), '4대보험 2027 건강보험 상한이 없다');
    assert.ok(!four.includes('상한이 없어'), '건강보험 상한 없음 문구가 남아 있다');
    assert.ok(!four.includes('공포 전이라'), '고용보험 공포 전 문구가 남아 있다');
    // 실업급여 2027
    const unemp = await read('unemployment/index.html');
    assert.ok(unemp.includes('68,480') && unemp.includes('70,568'), '실업급여 2027 상·하한이 없다');
    assert.ok(unemp.includes('66,048') && unemp.includes('68,100'), '2026년 이직자 종전 금액 안내가 없다');
    assert.ok(unemp.includes('80만원'), '고용보험 가입 기준 월 보수 80만원 안내가 없다');
    assert.ok(unemp.includes('value="2027"') && unemp.includes('value="2026"'), '이직일 기준 선택이 없다');
    // 프리랜서 2.2%
    const free = await read('freelancer-tax/index.html');
    assert.ok(free.includes('2.2%'), '프리랜서 2.2% 안내가 없다');
    assert.ok(free.includes('3.3% 유지'), '3.3% 유지 업종 안내가 없다');
    assert.ok(free.includes('2,934,000'), '기본값 실수령 2,934,000원이 없다');
    assert.ok(free.includes('2027-exempt'), '3.3% 유지 업종 선택지가 없다');
    // 재산세
    const prop = await read('property-tax/index.html');
    assert.ok(!prop.includes('2027년은 미정입니다'), '2027년은 미정 문구가 남아 있다');
    assert.ok(prop.includes('2029년 12월 31일'), '특례세율 2029년 연장 안내가 없다');
    assert.ok(prop.includes('14억원') && prop.includes('12억원'), '종부세 2027 기준(14억·12억)이 없다');
    assert.ok(prop.includes('과세기준일 연도'), '재산세 연도 선택이 없다');
    // 평수
    const py = await read('pyeong/index.html');
    assert.ok(!py.includes('국민평형 (84㎡ 전용)'), '32평=84㎡ 전용 오표기가 남아 있다');
    assert.ok(py.includes('105.79'), '32평=105.79㎡ 안내가 없다');
    // 관련 링크
    const disc = await read('discount/index.html');
    assert.ok(disc.includes('/guides/double-discount-calculation-2027/'), '할인 계산기에 중복 할인 가이드 링크가 없다');
    assert.ok(prop.includes('/guides/property-tax-calculation-2027/'), '재산세 계산기에 재산세 가이드 링크가 없다');
    assert.ok(py.includes('/guides/pyeong-sqm-conversion-2026/'), '평수 계산기에 평수 가이드 링크가 없다');
    // 요율표
    const rates = await read('rates/index.html');
    assert.ok(rates.includes('2027년 1월부터 바뀌는 요율'), '요율표에 2027년 요율 안내가 없다');
  });

  // 헤더 메뉴를 가로 스크롤로 밀면 마지막 글자가 잘리거나 흐려 보인다(2026-12-05 보고).
  // 모바일 구간이 다시 페이드나 가로 스크롤로 돌아가지 않게 고정한다.
  test('모바일 상단 메뉴는 페이드 없이 두 줄 안에 다 보인다', async () => {
    const css = await read('style.css');
    assert.ok(!/mask-image:\s*linear-gradient/.test(css), '.nav 에 오른쪽 페이드가 다시 들어갔다 — 마지막 글자가 흐려진다');

    const start = css.indexOf('@media (max-width: 640px)');
    assert.ok(start >= 0, '모바일(@media max-width: 640px) 구간이 없다');
    const mobile = css.slice(start);
    assert.ok(/flex-direction:\s*column/.test(mobile), '모바일 헤더가 로고/메뉴 2단으로 나뉘지 않는다');
    assert.ok(
      /flex-wrap:\s*wrap/.test(mobile) || /grid-template-columns/.test(mobile),
      '모바일 메뉴가 줄바꿈되지 않아 5개가 한 줄에 다 들어가지 않는다',
    );
    assert.ok(!/overflow-x:\s*(auto|scroll)/.test(mobile), '모바일 메뉴가 다시 가로 스크롤로 숨는다');
  });
});
