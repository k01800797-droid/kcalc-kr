#!/usr/bin/env node
/**
 * IndexNow 로 색인 요청을 보낸다.
 *
 * IndexNow 는 Bing·Yandex·Seznam·Naver 등이 참여하는 프로토콜로,
 * 사이트에 키 파일을 올려 소유권을 증명하고 변경된 URL 을 즉시 알린다.
 * 구글은 참여하지 않는다 (구글은 sitemap 과 크롤링에 의존).
 *
 * 사용: node scripts/indexnow.mjs [--dry]
 */
import { SITE, CALCULATORS } from '../src/site.js';
import { GUIDES } from '../src/guides.js';
import { BONUS_COMPANIES } from '../src/data/companies.js';

const dry = process.argv.includes('--dry');

const urlList = [
  `${SITE.baseUrl}/`,
  ...CALCULATORS.map((c) => `${SITE.baseUrl}/${c.slug}/`),
  ...BONUS_COMPANIES.map((c) => `${SITE.baseUrl}/bonus/${c.slug}/`),
  `${SITE.baseUrl}/salary-table/`,
  `${SITE.baseUrl}/rates/`,
  `${SITE.baseUrl}/guides/`,
  ...GUIDES.map((g) => `${SITE.baseUrl}/guides/${g.slug}/`),
  `${SITE.baseUrl}/about/`,
  `${SITE.baseUrl}/contact/`,
  `${SITE.baseUrl}/privacy/`,
];

const host = new URL(SITE.baseUrl).host;
const payload = {
  host,
  key: SITE.indexNowKey,
  keyLocation: `${SITE.baseUrl}/${SITE.indexNowKey}.txt`,
  urlList,
};

console.log(`IndexNow: ${urlList.length}개 URL, host=${host}`);
if (dry) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

// 키 파일이 실제로 접근 가능한지 먼저 확인한다. 없으면 제출이 거부된다.
const keyRes = await fetch(payload.keyLocation);
if (!keyRes.ok) {
  console.error(`✖ 키 파일에 접근할 수 없다: ${payload.keyLocation} (${keyRes.status})`);
  console.error('  배포가 끝난 뒤에 실행하라.');
  process.exit(1);
}
const keyBody = (await keyRes.text()).trim();
if (keyBody !== SITE.indexNowKey) {
  console.error(`✖ 키 파일 내용이 다르다. 기대: ${SITE.indexNowKey}, 실제: ${keyBody.slice(0, 40)}`);
  process.exit(1);
}
console.log('✓ 키 파일 검증 통과');

const res = await fetch('https://api.indexnow.org/IndexNow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

// 200 = 접수, 202 = 접수됐으나 키 검증 대기
if (res.status === 200 || res.status === 202) {
  console.log(`✓ 제출 완료 (HTTP ${res.status})`);
} else {
  console.error(`✖ 제출 실패 (HTTP ${res.status}): ${await res.text()}`);
  process.exit(1);
}
