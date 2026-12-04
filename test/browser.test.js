/**
 * 실제 브라우저에서 상호작용을 검증한다.
 *
 * 왜 필요한가: 계산 로직 테스트는 Node 에서 돌지만, 사용자가 만나는 건 브라우저다.
 * 동적 import, ES 모듈 경로, 이벤트 배선은 Node 테스트가 절대 못 잡는다.
 * 설치 없이 시스템에 있는 Chrome 을 헤드리스로 띄우고 CDP 로 조작한다.
 * Chrome 이 없으면 조용히 건너뛴다.
 */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { CALCULATORS } from '../src/site.js';
import { BONUS_COMPANIES } from '../src/data/companies.js';

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
const CHROME = CHROME_CANDIDATES.find((p) => existsSync(p));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.xml': 'application/xml' };

describe('브라우저 상호작용', { skip: CHROME ? false : 'Chrome 이 없어 건너뜁니다' }, () => {
  let server;
  let chrome;
  let port;
  let cdpPort;

  before(async () => {
    // 정적 서버
    server = createServer(async (req, res) => {
      let path = decodeURIComponent(req.url.split('?')[0]);
      if (path.endsWith('/')) path += 'index.html';
      const file = join(process.cwd(), 'docs', path);
      try {
        const body = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'text/plain' });
        res.end(body);
      } catch {
        res.writeHead(404).end('not found');
      }
    });
    await new Promise((r) => server.listen(0, r));
    port = server.address().port;

    cdpPort = 9333;
    chrome = spawn(
      CHROME,
      [
        '--headless',
        '--disable-gpu',
        '--no-sandbox',
        '--no-first-run',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${mkdtempSync(join(tmpdir(), 'kcalc-'))}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );

    // CDP 가 뜰 때까지 기다린다
    for (let i = 0; i < 60; i += 1) {
      try {
        const r = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
        if (r.ok) break;
      } catch {
        /* 아직 안 떴다 */
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  });

  after(async () => {
    chrome?.kill();
    await new Promise((r) => server.close(r));
  });

  /**
   * about:blank 로 탭을 연 뒤 Runtime/Log 를 먼저 켜고 나서 이동한다.
   * 순서가 중요하다 — 바로 URL 로 열면 로드 중에 난 오류를 놓친다.
   */
  async function open(path) {
    const target = await (
      await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' })
    ).json();

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });

    const errors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params?.exceptionDetails;
        errors.push(d?.exception?.description ?? d?.text ?? 'unknown exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
        errors.push(`${msg.params.entry.source}: ${msg.params.entry.text}`);
      }
    });

    let id = 0;
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const myId = ++id;
        const onMessage = (ev) => {
          const msg = JSON.parse(ev.data);
          if (msg.id !== myId) return;
          ws.removeEventListener('message', onMessage);
          if (msg.error) reject(new Error(JSON.stringify(msg.error)));
          else resolve(msg.result);
        };
        ws.addEventListener('message', onMessage);
        ws.send(JSON.stringify({ id: myId, method, params }));
      });

    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r?.exceptionDetails) throw new Error(r.exceptionDetails.text);
      return r?.result?.value;
    };

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${port}${path}` });

    // 모듈 로드 + wire() 완료를 기다린다 (readout 이 채워지면 준비된 것)
    await evaluate(`new Promise(res => {
      const t0 = Date.now();
      const check = () => {
        const el = document.querySelector('[data-readout]');
        if ((el && el.textContent) || Date.now() - t0 > 8000) res(true);
        else setTimeout(check, 50);
      };
      check();
    })`);

    return { evaluate, send, errors, close: () => ws.close() };
  }

  test('연봉을 바꾸면 실수령액이 다시 계산된다', async () => {
    const page = await open('/salary/');

    const before = await page.evaluate(`document.querySelector('.stat.primary .v').textContent`);

    await page.evaluate(`(() => {
      const el = document.querySelector('[name="annualSalary"]');
      el.value = '100000000';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);

    const after = await page.evaluate(`document.querySelector('.stat.primary .v').textContent`);

    assert.notEqual(before, after, '입력을 바꿨는데 결과가 그대로다');
    const toNum = (s) => Number(s.replace(/[^0-9]/g, ''));
    assert.ok(toNum(after) > toNum(before), `연봉을 올렸는데 실수령액이 줄었다: ${before} -> ${after}`);
    page.close();
  });

  test('결과 어디에도 NaN·undefined 가 새어나오지 않는다', async () => {
    const page = await open('/salary/');
    await page.evaluate(`(() => {
      for (const [name, v] of [['annualSalary','0'],['nonTaxableMonthly','0'],['dependents','1']]) {
        const el = document.querySelector('[name="'+name+'"]');
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return true;
    })()`);
    const text = await page.evaluate(`document.getElementById('result').textContent`);
    assert.ok(!/NaN|undefined|Infinity/.test(text), `깨진 값이 보인다: ${text.slice(0, 300)}`);
    page.close();
  });

  test('입력을 비워도 화면이 깨지지 않는다', async () => {
    const page = await open('/loan/');
    await page.evaluate(`(() => {
      const el = document.querySelector('[name="principal"]');
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    const text = await page.evaluate(`document.getElementById('result').textContent`);
    assert.ok(!/NaN|undefined/.test(text), `깨진 값이 보인다: ${text.slice(0, 300)}`);
    page.close();
  });

  test('select 를 바꾸면 상환 방식이 반영된다', async () => {
    const page = await open('/loan/');
    const before = await page.evaluate(`document.querySelector('.stat.primary .v').textContent`);
    await page.evaluate(`(() => {
      const el = document.querySelector('[name="method"]');
      el.value = 'bullet';
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    const after = await page.evaluate(`document.querySelector('.stat.primary .v').textContent`);
    assert.notEqual(before, after, '상환 방식을 바꿨는데 첫 달 납입액이 그대로다');
    page.close();
  });

  test('체크박스를 켜면 반영된다 (증여세 혼인공제)', async () => {
    const page = await open('/gift-tax/');
    const before = await page.evaluate(`document.querySelector('.stat.primary .v').textContent`);
    await page.evaluate(`(() => {
      const el = document.querySelector('[name="marriageOrBirth"]');
      el.checked = true;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    const after = await page.evaluate(`document.querySelector('.stat.primary .v').textContent`);
    const toNum = (s) => Number(s.replace(/[^0-9]/g, ''));
    assert.ok(toNum(after) < toNum(before), `혼인공제 1억을 켰는데 세금이 안 줄었다: ${before} -> ${after}`);
    page.close();
  });

  test('입력 방식을 바꾸면 무관한 필드가 숨는다', async () => {
    const page = await open('/bonus/');

    // 기본은 '금액으로 입력' → 지급률 필드는 숨어 있어야 한다
    const initial = await page.evaluate(`(() => {
      const amt = document.querySelector('[data-show-when][data-show-values="amount"]');
      const rate = document.querySelector('[data-show-when][data-show-values="rate,monthlyBase"]');
      return JSON.stringify({ amt: !amt.classList.contains('is-hidden'), rate: !rate.classList.contains('is-hidden') });
    })()`);
    assert.deepEqual(JSON.parse(initial), { amt: true, rate: false }, '기본(금액 입력)에서 표시가 틀렸다');

    // 연봉 대비 %로 바꾸면 반대가 된다
    await page.evaluate(`(() => {
      const el = document.querySelector('[name="mode"]');
      el.value = 'rate';
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    const after = await page.evaluate(`(() => {
      const amt = document.querySelector('[data-show-when][data-show-values="amount"]');
      const rate = document.querySelector('[data-show-when][data-show-values="rate,monthlyBase"]');
      return JSON.stringify({ amt: !amt.classList.contains('is-hidden'), rate: !rate.classList.contains('is-hidden') });
    })()`);
    assert.deepEqual(JSON.parse(after), { amt: false, rate: true }, '방식을 바꿨는데 필드가 안 바뀐다');
    page.close();
  });

  test('회사별 페이지는 산정 기준이 프리셋으로 맞춰져 있다', async () => {
    // 삼성 OPI 는 연봉 대비, 현대차는 월 기본급 대비가 기본값이어야 한다
    const samsung = await open('/bonus/samsung/');
    assert.equal(await samsung.evaluate(`document.querySelector('[name="mode"]').value`), 'rate');
    samsung.close();

    const hyundai = await open('/bonus/hyundai/');
    assert.equal(await hyundai.evaluate(`document.querySelector('[name="mode"]').value`), 'monthlyBase');
    hyundai.close();
  });

  test('모바일 390px 에서 가로 스크롤이 생기지 않는다', async () => {
    // CSS 로 폭만 줄이면 데스크톱 배치를 좁은 자로 재는 셈이라 거짓 실패가 난다.
    // 반드시 실제 뷰포트를 에뮬레이션해야 미디어쿼리가 적용된 배치를 잰다.
    for (const path of ['/', '/salary/', '/loan/', '/rates/', '/salary-table/', '/dividend/']) {
      const page = await open(path);
      await page.send('Emulation.setDeviceMetricsOverride', {
        width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
      });
      // 리플로우가 끝난 뒤에 잰다
      await new Promise((r) => setTimeout(r, 300));

      const report = await page.evaluate(`(() => {
        const doc = document.documentElement;
        const over = [...document.querySelectorAll('body *')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            // 자체적으로 가로 스크롤을 갖는 요소(표·스케줄)는 넘쳐도 정상이다
            const scrolls = getComputedStyle(el).overflowX;
            return r.right > doc.clientWidth + 1 && scrolls !== 'auto' && scrolls !== 'scroll';
          })
          .slice(0, 4)
          .map((el) => el.tagName + '.' + (el.className || '-'));
        return JSON.stringify({ scroll: doc.scrollWidth, client: doc.clientWidth, over });
      })()`);

      const { scroll, client, over } = JSON.parse(report);
      assert.ok(
        scroll <= client + 1,
        `[${path}] 가로 스크롤 ${scroll}px > 뷰포트 ${client}px. 넘치는 요소: ${over.join(' | ')}`,
      );

      // 입력이 많은 페이지는 결과가 첫 화면 근처에 와야 한다(배당 계산기는 입력 9개였다).
      if (path === '/dividend/') {
        const pos = JSON.parse(
          await page.evaluate(`(() => {
            const r = document.querySelector('.stat.primary').getBoundingClientRect();
            const adv = document.querySelector('details.adv');
            return JSON.stringify({ top: Math.round(r.top + scrollY), open: adv ? adv.open : null });
          })()`),
        );
        assert.equal(pos.open, false, '모바일에서 세부 옵션이 접혀 있지 않다');
        assert.ok(pos.top < 900, `대표 결과가 ${pos.top}px 아래에 있다 — 첫 화면에서 거의 보이지 않는다`);
      }
      page.close();
    }
  });

  test('[메타] 오류 감지기가 실제로 오류를 잡는다', async () => {
    // 이 테스트가 없으면 "오류 없음" 주장이 공허해진다.
    // 감지기가 망가져도 통과하는 테스트를 한 번 만든 적이 있어서 넣었다.
    const page = await open('/salary/');
    await page.evaluate(`setTimeout(() => { throw new Error('canary'); }, 0); true`);
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(
      page.errors.some((e) => e.includes('canary')),
      `일부러 낸 오류를 못 잡았다. 감지기가 동작하지 않는다. 수집된 것: ${JSON.stringify(page.errors)}`,
    );
    page.close();
  });

  test('모든 계산기 페이지가 오류 없이 로드되고 결과를 그린다', async () => {
    // 목록을 하드코딩하면 계산기를 추가했을 때 조용히 빠진다. 레지스트리에서 가져온다.
    const slugs = [...CALCULATORS.map((c) => c.slug), ...BONUS_COMPANIES.map((c) => `bonus/${c.slug}`)];
    assert.ok(slugs.length >= 12, `계산기가 ${slugs.length}개뿐이다 — 레지스트리를 못 읽었다`);

    for (const slug of slugs) {
      const page = await open(`/${slug}/`);
      const primary = await page.evaluate(`document.querySelector('.stat.primary .v')?.textContent ?? ''`);
      const text = await page.evaluate(`document.getElementById('result').textContent`);

      assert.equal(page.errors.join(' | '), '', `[${slug}] 브라우저 오류: ${page.errors.join(' | ')}`);
      assert.notEqual(primary.trim(), '', `[${slug}] 대표 결과값이 비어 있다`);
      assert.ok(!/NaN|undefined/.test(text), `[${slug}] 결과에 깨진 값이 있다`);
      page.close();
    }
  });
});
