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
import deposit from './calcs/deposit.js';
import jeonse from './calcs/jeonse.js';
import acquisitionTax from './calcs/acquisition-tax.js';
import giftTax from './calcs/gift-tax.js';
import pyeong from './calcs/pyeong.js';
import carTax from './calcs/car-tax.js';
import vat from './calcs/vat.js';
import discount from './calcs/discount.js';
import stockAverage from './calcs/stock-average.js';
import inheritanceTax from './calcs/inheritance-tax.js';
import propertyTax from './calcs/property-tax.js';

export const SITE = {
  name: '근거있는 계산기',
  tagline: '답만 주지 않습니다. 계산 과정과 법령 근거를 함께 보여줍니다.',
  description:
    '연봉 실수령액·연말정산·퇴직금·대출이자·취득세·재산세·상속세 등 계산기 23종. 모든 숫자에 계산 과정과 법령·고시 출처를 붙여 검증할 수 있게 만들었습니다. 2026년 기준.',
  // 커스텀 도메인. docs/CNAME 파일과 반드시 같아야 한다(build.mjs 가 이 값으로 생성한다).
  baseUrl: 'https://calc.log8.kr',
  domain: 'calc.log8.kr',
  repo: 'https://github.com/IISweetHeartII/kcalc',
  locale: 'ko_KR',
  year: 2026,
  updated: '2026-08-10',
  /** 자동 테스트 개수. 홈 배지와 README 가 같은 값을 쓰도록 여기 한 곳에 둔다. */
  testCount: 303,
  /**
   * IndexNow 키. Bing·Yandex·Seznam 등이 지원하는 즉시 색인 프로토콜.
   * docs/<key>.txt 로 호스팅되며, scripts/indexnow.mjs 가 URL 목록을 제출한다.
   * 키를 바꾸면 검증이 깨지므로 고정한다.
   */
  indexNowKey: '45607e0697b9ffdded5d5c15b14e0141',
};

export const CALCULATORS = [
  salary,
  bonus,
  yearEnd,
  reverseSalary,
  minimumWage,
  overtime,
  fourInsurance,
  severance,
  retirementTax,
  unemployment,
  annualLeave,
  loan,
  deposit,
  stockAverage,
  acquisitionTax,
  propertyTax,
  jeonse,
  pyeong,
  giftTax,
  inheritanceTax,
  carTax,
  vat,
  discount,
];

export const CATEGORIES = ['급여·노동', '금융', '부동산', '세금', '생활'];

/**
 * 납부·신고 시기가 정해진 계산기. 해당 월이 되면 카드가 강조된다.
 * 근거는 법정 납부 일정이지, 측정된 검색 곡선이 아니다.
 */
export const SEASONS = {
  'property-tax': { months: [7, 9], label: '7·9월 납부' },
  'car-tax': { months: [1, 6, 12], label: '1월 연납 할인' },
  'year-end': { months: [1, 2], label: '1~2월 연말정산' },
  vat: { months: [1, 4, 7, 10], label: '1·7월 신고' },
  severance: { months: [], label: '' },
};

/**
 * 홈에서 "많이 찾는" 배지를 달 계산기.
 * 네이버 검색광고 API 실측 월간검색수(2026-08-10) 상위 6종.
 * 전부에 배지를 달면 배지가 아무 의미도 갖지 못한다.
 */
export const MOST_SEARCHED = ['salary', 'loan', 'severance', 'bonus', 'four-insurance', 'stock-average'];

/** 헤더 네비 — 짧게 유지한다. 전체 목록은 홈의 검색이 담당한다. */
export const NAV = ['salary', 'year-end', 'property-tax'];

export const bySlug = Object.fromEntries(CALCULATORS.map((c) => [c.slug, c]));

export const byCategory = CATEGORIES.map((name) => ({
  name,
  items: CALCULATORS.filter((c) => c.category === name),
})).filter((g) => g.items.length > 0);
