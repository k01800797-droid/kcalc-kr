#!/usr/bin/env node
/**
 * OG 이미지(공유 썸네일) 생성기.
 *
 * 이미지 라이브러리를 설치하지 않는다. 시스템에 있는 Chrome 을 헤드리스로 띄워
 * 1200x630 HTML 카드를 그대로 PNG 로 굽는다.
 *
 * 빌드마다 돌리지 않는다. Chrome 이 필요하고 느리기 때문에 별도 스크립트로 두고,
 * 결과 PNG 를 저장소에 커밋한다. 제목이 바뀌었을 때만 다시 돌리면 된다.
 *
 * 사용: node scripts/og.mjs
 *
 * Chrome 이 없는 환경에서는 scripts/og.py 가 같은 디자인의 카드를 Pillow 로 굽는다.
 * 결과물 경로(src/assets/og/*.png)가 같으므로 둘 중 아무거나 돌려도 된다.
 */
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE, CALCULATORS } from '../src/site.js';

const run = promisify(execFile);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// docs/ 가 아니라 src/ 에 쓴다. build.mjs 가 docs/ 를 통째로 지우기 때문이다.
// 빌드가 여기서 docs/og/ 로 복사한다.
const OUT = join(ROOT, 'src/assets/og');
const TMP = join(ROOT, '.og-tmp');

const CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
].find((p) => existsSync(p));

if (!CHROME) {
  console.error('✖ Chrome 을 찾을 수 없어 OG 이미지를 만들 수 없다.');
  process.exit(1);
}

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 1200x630 OG 카드 한 장. 사이트와 같은 시각 언어를 쓴다. */
function card({ title, subtitle, badge }) {
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1200px; height: 630px; }
  body {
    background: #0f1319;
    color: #e8ecf2;
    font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Pretendard', sans-serif;
    padding: 72px 76px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden;
    word-break: keep-all;
  }
  .glow {
    position: absolute; top: -260px; right: -180px;
    width: 720px; height: 720px; border-radius: 50%;
    background: radial-gradient(circle, rgba(111,155,255,0.22) 0%, rgba(111,155,255,0) 68%);
  }
  .top { display: flex; align-items: center; gap: 14px; position: relative; }
  .brand { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
  .brand .dot { color: #6f9bff; }
  .badge {
    margin-left: auto; padding: 8px 18px; border-radius: 999px;
    background: rgba(111,155,255,0.14); border: 1px solid rgba(111,155,255,0.42);
    color: #9bbaff; font-size: 20px; font-weight: 600;
  }
  h1 {
    position: relative;
    font-size: 76px; line-height: 1.16; letter-spacing: -0.035em; font-weight: 800;
    max-width: 15ch;
  }
  .sub { position: relative; font-size: 27px; line-height: 1.5; color: #9aa5b4; max-width: 46ch; margin-top: 22px; }
  .foot { display: flex; align-items: center; gap: 12px; position: relative; font-size: 23px; color: #6d7787; }
  .foot .url { color: #6f9bff; font-weight: 600; }
  .rule { height: 5px; width: 96px; background: #6f9bff; border-radius: 3px; margin-bottom: 26px; position: relative; }
</style></head>
<body>
  <div class="glow"></div>
  <div class="top">
    <div class="brand">실속<span class="dot">.</span>계산기</div>
    <div class="badge">${esc(badge)}</div>
  </div>
  <div>
    <div class="rule"></div>
    <h1>${esc(title)}</h1>
    <div class="sub">${esc(subtitle)}</div>
  </div>
  <div class="foot"><span class="url">${esc(SITE.domain || new URL(SITE.baseUrl).host)}</span><span>·</span><span>계산 과정과 법령 근거를 함께 보여줍니다</span></div>
</body></html>`;
}

/** summary 의 첫 문장만. '.' 로 자르면 "15.4%" 에 걸리므로 '다' 뒤에서만 자른다. */
const firstSentence = (s) => s.split(/(?<=다)\.\s/)[0].replace(/\.$/, '') + '.';

const targets = [
  {
    slug: 'default',
    title: '답만 주는 계산기는 믿을 근거가 없습니다',
    subtitle: '연봉 실수령액부터 취득세까지, 숫자가 어떤 식으로 나왔고 어느 법령에 근거했는지 한 줄씩 보여줍니다.',
    badge: `${SITE.year}년 기준`,
  },
  ...CALCULATORS.map((c) => ({
    slug: c.slug,
    title: c.h1,
    subtitle: firstSentence(c.summary),
    badge: `${SITE.year}년 기준`,
  })),
  {
    slug: 'salary-table',
    title: '2026년 연봉별 실수령액표',
    subtitle: '연봉 2,000만원부터 1억원까지 100만원 단위로, 2026년 요율을 적용해 정리했습니다.',
    badge: '자료',
  },
  {
    slug: 'rates',
    title: '2026년 요율 총정리',
    subtitle: '4대보험·최저임금·소득세·실업급여 요율을 출처와 함께 모았습니다.',
    badge: '자료',
  },
];

await rm(TMP, { recursive: true, force: true });
await mkdir(TMP, { recursive: true });
await mkdir(OUT, { recursive: true });

for (const t of targets) {
  const htmlPath = join(TMP, `${t.slug}.html`);
  await writeFile(htmlPath, card(t), 'utf8');
  await run(CHROME, [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    '--virtual-time-budget=2000',
    `--screenshot=${join(OUT, `${t.slug}.png`)}`,
    `file://${htmlPath}`,
  ]);
  console.log(`  og/${t.slug}.png`);
}

await rm(TMP, { recursive: true, force: true });
console.log(`✓ OG 이미지 ${targets.length}장 생성 → docs/og/`);
