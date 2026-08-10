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

const DOCS = join(process.cwd(), 'docs');
const read = (p) => readFile(join(DOCS, p), 'utf8');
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

  test('CNAME 이 SITE.domain 과 일치한다', async () => {
    const cname = (await read('CNAME')).trim();
    assert.equal(cname, SITE.domain, 'CNAME 과 SITE.domain 이 어긋나면 커스텀 도메인이 깨진다');
  });

  test('canonical 이 커스텀 도메인을 가리킨다', async () => {
    const html = await read('salary/index.html');
    assert.ok(html.includes(`rel="canonical" href="${SITE.baseUrl}/salary/"`), 'canonical 이 틀렸다');
  });

  test('연봉별 실수령액표에 80행 이상이 들어 있다', async () => {
    const html = await read('salary-table/index.html');
    const rows = (html.match(/<tr>/g) ?? []).length;
    assert.ok(rows >= 80, `표가 ${rows}행뿐이다 — 자동 생성이 깨졌다`);
    assert.ok(!/NaN|undefined/.test(html), '표에 깨진 값이 있다');
  });

  test('요율표가 rates.js 의 실제 값을 담고 있다', async () => {
    const html = await read('rates/index.html');
    // 하드코딩이 아니라 데이터에서 나온 값인지 확인한다
    assert.ok(html.includes(RATES.NATIONAL_PENSION.ceiling.toLocaleString('ko-KR')), '국민연금 상한액이 없다');
    assert.ok(html.includes(RATES.MINIMUM_WAGE.monthly.toLocaleString('ko-KR')), '최저임금 월환산액이 없다');
    assert.ok(html.includes(RATES.UNEMPLOYMENT_BENEFIT.dailyCeiling.toLocaleString('ko-KR')), '실업급여 상한액이 없다');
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

  test('모든 페이지의 og:image 가 실제로 존재하는 파일을 가리킨다', async () => {
    const pages = [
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
});
