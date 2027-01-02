import salary from './calcs/salary.js';
import fourInsurance from './calcs/four-insurance.js';
import severance from './calcs/severance.js';
import unemployment from './calcs/unemployment.js';
import minimumWage from './calcs/minimum-wage.js';
import annualLeave from './calcs/annual-leave.js';
import overtime from './calcs/overtime.js';
import retirementTax from './calcs/retirement-tax.js';
import yearEnd from './calcs/year-end.js';
import bonus from './calcs/bonus.js';
import reverseSalary from './calcs/reverse-salary.js';
import loan from './calcs/loan.js';
import dsr from './calcs/dsr.js';
import deposit from './calcs/deposit.js';
import jeonse from './calcs/jeonse.js';
import acquisitionTax from './calcs/acquisition-tax.js';
import giftTax from './calcs/gift-tax.js';
import pyeong from './calcs/pyeong.js';
import carTax from './calcs/car-tax.js';
import vat from './calcs/vat.js';
import discount from './calcs/discount.js';
import stockAverage from './calcs/stock-average.js';
import overseasStockTax from './calcs/overseas-stock-tax.js';
import dividend from './calcs/dividend.js';
import inheritanceTax from './calcs/inheritance-tax.js';
import propertyTax from './calcs/property-tax.js';
import transferTax from './calcs/transfer-tax.js';
import pensionTax from './calcs/pension-tax.js';
import brokerageFee from './calcs/brokerage-fee.js';
import freelancerTax from './calcs/freelancer-tax.js';
import partTimePay from './calcs/part-time-pay.js';

export const SITE = {
  name: '실속계산기',
  tagline: '답만 주지 않습니다. 계산 과정과 법령 근거를 함께 보여줍니다.',
  description:
    '연봉 실수령액·연말정산·퇴직금·대출이자·DSR 대출한도·취득세·재산세·양도소득세(부동산·해외주식)·상속세, 배당금 실수령액·금융소득종합과세, 연금저축·IRP 세액공제, 부동산 중개수수료, 프리랜서 원천징수(2.2%·3.3%), 알바 주휴수당까지 계산기 31종. 모든 숫자에 계산 과정과 법령·고시 출처를 붙여 검증할 수 있게 만들었습니다. 2026년 기준.',
  /**
   * 주소. 2026-12-07 부터 Cloudflare Registrar 에서 산 silsoocalc.com 을 쓴다.
   * domain 이 비어 있으면 docs/CNAME 을 만들지 않는다(기본 주소에는 커스텀 도메인이 없으므로).
   */
  baseUrl: 'https://silsoocalc.com',
  domain: 'silsoocalc.com',
  repo: 'https://github.com/k01800797-droid/kcalc-kr',
  /** 이 사이트가 바탕으로 한 원저작물. MIT 고지와 출처 표기가 가리키는 곳이며, 바꾸지 않는다. */
  upstream: 'https://github.com/sweetheart-dev/kcalc',
  locale: 'ko_KR',
  year: 2026,
  updated: '2027-01-02',
  /** 자동 테스트 개수. 홈 배지와 README 가 같은 값을 쓰도록 여기 한 곳에 둔다. */
  testCount: 653,
  /**
   * IndexNow 키. Bing·Yandex·Seznam 등이 지원하는 즉시 색인 프로토콜.
   * docs/<key>.txt 로 호스팅되며, scripts/indexnow.mjs 가 URL 목록을 제출한다.
   * 키를 바꾸면 검증이 깨지므로 고정한다.
   */
  indexNowKey: '45607e0697b9ffdded5d5c15b14e0141',

  /**
   * 사이트 소유권 검증 메타태그. 각 서비스에서 발급받은 값을 여기에 넣으면
   * 모든 페이지 <head> 에 자동으로 들어간다. 빈 문자열이면 태그를 만들지 않는다.
   *
   *  google — Search Console > 속성 추가 > HTML 태그 방식의 content 값
   *  naver  — 네이버 서치어드바이저 > 사이트 등록 > HTML 태그 방식의 content 값
   *  bing   — Bing Webmaster Tools (IndexNow 를 쓰고 있어 선택 사항)
   */
  verification: {
    google: '',
    naver: '7f581fbb85ee2e4ec38d14ebd750bd2da44102f3',
    bing: '',
  },

  /**
   * Google AdSense 게시자 ID (ca-pub-...). 값이 있으면 모든 페이지 <head> 에 애드센스
   * 스크립트가 들어가고, build 가 docs/ads.txt 에 판매자 줄을 만든다.
   * 비워두면 스크립트도 ads.txt 도 나가지 않는다.
   */
  adsense: 'ca-pub-4938403972568444',

  /**
   * GA4 측정 ID (G-XXXXXXXXXX). 넣으면 gtag 스크립트가 삽입된다.
   * 비워두면 아무 추적 스크립트도 나가지 않는다 — 기본은 추적 없음이다.
   */
  ga4: 'G-CSTXCW6DB1',
};

export const CALCULATORS = [
  salary,
  bonus,
  yearEnd,
  reverseSalary,
  minimumWage,
  partTimePay,
  overtime,
  fourInsurance,
  severance,
  retirementTax,
  unemployment,
  annualLeave,
  loan,
  dsr,
  deposit,
  stockAverage,
  overseasStockTax,
  dividend,
  acquisitionTax,
  propertyTax,
  transferTax,
  jeonse,
  brokerageFee,
  pyeong,
  giftTax,
  inheritanceTax,
  carTax,
  vat,
  discount,
  pensionTax,
  freelancerTax,
];

export const CATEGORIES = ['급여·노동', '금융', '부동산', '세금', '생활'];

/**
 * 상단 메뉴·카테고리 필터 탭이 함께 쓰는 짧은 이름과 홈 앵커 id.
 * 메뉴는 짧게(급여·금융·부동산·세금·생활) 두고, 전체 분류명은 카드 배지에 쓴다.
 */
export const CATEGORY_META = {
  '급여·노동': { short: '급여', id: 'pay' },
  금융: { short: '금융', id: 'finance' },
  부동산: { short: '부동산', id: 'realestate' },
  세금: { short: '세금', id: 'tax' },
  생활: { short: '생활', id: 'life' },
};

export const NAV_CATEGORIES = CATEGORIES.map((name) => ({ name, ...CATEGORY_META[name] }));

/**
 * 납부·신고 시기가 정해진 계산기. 해당 월이 되면 카드가 강조된다.
 * 근거는 법정 납부 일정이지, 측정된 검색 곡선이 아니다.
 */
export const SEASONS = {
  'property-tax': { months: [7, 9], label: '7·9월 납부' },
  'car-tax': { months: [1, 6, 12], label: '1월 연납 할인' },
  'year-end': { months: [1, 2], label: '1~2월 연말정산' },
  'pension-tax': { months: [11, 12], label: '12월 31일까지 납입' },
  vat: { months: [1, 4, 7, 10], label: '1·7월 신고' },
  'transfer-tax': { months: [5], label: '5월 신고' },
  'overseas-stock-tax': { months: [5], label: '5월 신고' },
  severance: { months: [], label: '' },
};

/**
 * 홈에서 "많이 찾는" 배지를 달 계산기.
 * 네이버 검색광고 API 실측 월간검색수(2026-08-10) 상위 6종에,
 * 이 사이트의 차별화 계산기(dividend)를 운영 판단으로 1종 더했다.
 * 전부에 배지를 달면 배지가 아무 의미도 갖지 못한다.
 */
export const MOST_SEARCHED = [
  'salary',
  'loan',
  'severance',
  'bonus',
  'four-insurance',
  'stock-average',
  'dividend',
];

/** 헤더 네비 — 짧게 유지한다. 전체 목록은 홈의 검색이 담당한다. */
export const NAV = ['salary', 'year-end', 'property-tax'];

export const bySlug = Object.fromEntries(CALCULATORS.map((c) => [c.slug, c]));

export const byCategory = CATEGORIES.map((name) => ({
  name,
  items: CALCULATORS.filter((c) => c.category === name),
})).filter((g) => g.items.length > 0);
