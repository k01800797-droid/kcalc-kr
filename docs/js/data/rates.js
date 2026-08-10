/**
 * 2026년 기준 요율·세율 단일 진실원(Single Source of Truth).
 *
 * 규칙:
 *  1. 모든 수치는 공식 출처(법령/고시/부처 보도자료)로 확인된 값만 넣는다.
 *  2. 모든 항목에 `source`(근거 URL)와 `asOf`(적용 시점)를 단다.
 *     -> 이 메타데이터가 그대로 사이트 화면에 "근거"로 출력된다.
 *  3. 적용 기간이 연 단위가 아닌 항목(예: 국민연금 기준소득월액)은
 *     `effectiveFrom` / `effectiveTo` 를 반드시 명시한다.
 *
 * @typedef {{ value: number, label: string, source: string, asOf: string }} Rate
 */

/** 사이트 전체가 기준으로 삼는 연도. */
export const YEAR = 2026;

/** 최저임금 (고용노동부 고시) */
export const MINIMUM_WAGE = {
  hourly: 10320,
  /** 주 40시간 + 유급주휴 8시간 기준 월 소정근로시간 */
  monthlyHours: 209,
  /** 10,320 x 209 = 2,156,880 */
  monthly: 2156880,
  /** 1일 8시간 기준 */
  daily: 82560,
  asOf: '2026-01-01 ~ 2026-12-31',
  source: 'https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18144',
  sourceLabel: '고용노동부 2026년 적용 최저임금 고시',
};

/**
 * 국민연금 (국민연금법)
 * 주의: 기준소득월액 상·하한액은 매년 7월 1일부터 1년간 적용된다.
 *       2026-07-01 부터 상한 659만원 / 하한 41만원 으로 인상됐다.
 */
export const NATIONAL_PENSION = {
  /** 총 요율 9.5% (2026년 인상). 근로자·사업주 절반씩. */
  totalRate: 0.095,
  employeeRate: 0.0475,
  /** 기준소득월액 상한액 */
  ceiling: 6590000,
  /** 기준소득월액 하한액 */
  floor: 410000,
  effectiveFrom: '2026-07-01',
  effectiveTo: '2027-06-30',
  asOf: '2026-07-01 ~ 2027-06-30',
  source: 'https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0038M0.do',
  sourceLabel: '국민연금공단 연금보험료 안내',
};

/** 건강보험 (국민건강보험법 시행령) */
export const HEALTH_INSURANCE = {
  /** 보수월액 대비 총 요율 7.19% (2025년 7.09% -> 2026년 7.19%) */
  totalRate: 0.0719,
  employeeRate: 0.03595,
  asOf: '2026-01-01 ~',
  source: 'https://www.nhis.or.kr/renewal_popup/poster/20260204_poster_longdesc_1.html',
  sourceLabel: '국민건강보험공단 2026년 제도 안내',
};

/**
 * 장기요양보험 (노인장기요양보험법)
 * 건강보험료에 요율을 곱해 계산한다. 소득 대비로 환산하면 0.9448%.
 */
export const LONG_TERM_CARE = {
  /** 건강보험료 대비 13.14% (2025년 12.95% -> 2026년 13.14%) */
  rateOfHealthPremium: 0.1314,
  /** 참고: 소득 대비 환산 요율 */
  rateOfIncome: 0.009448,
  asOf: '2026-01-01 ~',
  source: 'https://www.mohw.go.kr/board.es?mid=a10503010100&bid=0027&act=view&list_no=1487817',
  sourceLabel: '보건복지부 2026년도 장기요양보험료율 보도자료',
};

/**
 * 고용보험 (고용보험법)
 * 근로자는 실업급여 부담분만 낸다. 고용안정·직업능력개발 사업분은 사업주 전액 부담.
 */
export const EMPLOYMENT_INSURANCE = {
  employeeRate: 0.009,
  asOf: '2026-01-01 ~',
  source: 'https://www.moel.go.kr/',
  sourceLabel: '고용노동부 고용보험료율',
};

/**
 * 근로소득공제 (소득세법 제47조)
 * 구간별 누적 방식. 공제 한도 2,000만원.
 */
export const EARNED_INCOME_DEDUCTION = {
  brackets: [
    { upTo: 5_000_000, base: 0, rate: 0.7 },
    { upTo: 15_000_000, base: 3_500_000, rate: 0.4 },
    { upTo: 45_000_000, base: 7_500_000, rate: 0.15 },
    { upTo: 100_000_000, base: 12_000_000, rate: 0.05 },
    { upTo: Infinity, base: 14_750_000, rate: 0.02 },
  ],
  cap: 20_000_000,
  source: 'https://www.law.go.kr/LSW/lsLawLinkInfo.do?lsJoLnkSeq=1001060719&lsId=001565',
  sourceLabel: '소득세법 제47조(근로소득공제)',
};

/**
 * 종합소득세 기본세율 (소득세법 제55조) — 8구간 초과누진.
 * 세액 = 과세표준 x rate - progressiveDeduction
 */
export const INCOME_TAX_BRACKETS = [
  { upTo: 14_000_000, rate: 0.06, progressiveDeduction: 0 },
  { upTo: 50_000_000, rate: 0.15, progressiveDeduction: 1_260_000 },
  { upTo: 88_000_000, rate: 0.24, progressiveDeduction: 5_760_000 },
  { upTo: 150_000_000, rate: 0.35, progressiveDeduction: 15_440_000 },
  { upTo: 300_000_000, rate: 0.38, progressiveDeduction: 19_940_000 },
  { upTo: 500_000_000, rate: 0.4, progressiveDeduction: 25_940_000 },
  { upTo: 1_000_000_000, rate: 0.42, progressiveDeduction: 35_940_000 },
  { upTo: Infinity, rate: 0.45, progressiveDeduction: 65_940_000 },
];

export const INCOME_TAX_META = {
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=2227&cntntsId=7667',
  sourceLabel: '국세청 종합소득세 세율',
  asOf: '2026년 귀속',
};

/**
 * 근로소득세액공제 (소득세법 제59조)
 * 산출세액 130만원 이하분 55%, 초과분 30%. 총급여액 구간별 한도 있음.
 */
export const EARNED_INCOME_TAX_CREDIT = {
  threshold: 1_300_000,
  lowRate: 0.55,
  highRate: 0.3,
  /** 130만원 x 55% */
  highBase: 715_000,
  limits: [
    { upTo: 33_000_000, fixed: 740_000 },
    { upTo: 70_000_000, from: 740_000, over: 33_000_000, rate: 0.008, min: 660_000 },
    { upTo: 120_000_000, from: 660_000, over: 70_000_000, rate: 0.5, min: 500_000 },
    { upTo: Infinity, from: 500_000, over: 120_000_000, rate: 0.5, min: 200_000 },
  ],
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875&mi=6596',
  sourceLabel: '국세청 근로소득세액공제',
};

/** 인적공제 — 기본공제 1인당 150만원 (소득세법 제50조) */
export const PERSONAL_DEDUCTION_PER_PERSON = 1_500_000;

/** 표준세액공제 — 특별세액공제를 신청하지 않은 근로자 13만원 (소득세법 제59조의4) */
export const STANDARD_TAX_CREDIT = 130_000;

/** 지방소득세 — 소득세액의 10% (지방세법 제92조) */
export const LOCAL_INCOME_TAX_RATE = 0.1;

/**
 * 실업급여(구직급여) — 고용보험법
 * 1일 지급액 = 평균임금의 60%, 상·하한 적용.
 */
export const UNEMPLOYMENT_BENEFIT = {
  rateOfAverageWage: 0.6,
  dailyCeiling: 68_100,
  dailyFloor: 66_048,
  asOf: '2026-01-01 이후 이직자',
  source: 'https://www.shoplworks.com/blog-insight/unemployment-benefit-2026-guide-eligibility-amount',
  sourceLabel: '2026년 구직급여 상·하한액',
};

/**
 * 상속세 및 증여세 세율 (상속세 및 증여세법 제26조) — 5구간 초과누진.
 * 세액 = 과세표준 x rate - progressiveDeduction
 */
export const GIFT_TAX_BRACKETS = [
  { upTo: 100_000_000, rate: 0.1, progressiveDeduction: 0 },
  { upTo: 500_000_000, rate: 0.2, progressiveDeduction: 10_000_000 },
  { upTo: 1_000_000_000, rate: 0.3, progressiveDeduction: 60_000_000 },
  { upTo: 3_000_000_000, rate: 0.4, progressiveDeduction: 160_000_000 },
  { upTo: Infinity, rate: 0.5, progressiveDeduction: 460_000_000 },
];

/**
 * 증여재산공제 (상속세 및 증여세법 제53조)
 * 수증자 기준, 증여일 전 10년간 합산한 한도.
 */
export const GIFT_DEDUCTIONS = {
  spouse: { amount: 600_000_000, label: '배우자' },
  linealAscendant: { amount: 50_000_000, label: '직계존속 → 성년 자녀' },
  linealAscendantMinor: { amount: 20_000_000, label: '직계존속 → 미성년 자녀' },
  linealDescendant: { amount: 50_000_000, label: '직계비속 → 부모' },
  otherRelative: { amount: 10_000_000, label: '기타 친족(6촌 이내 혈족·4촌 이내 인척)' },
  other: { amount: 0, label: '타인(공제 없음)' },
};

/** 혼인·출산 증여재산 공제 — 일반 공제와 별도로 최대 1억원 (상증세법 제53조의2) */
export const MARRIAGE_BIRTH_GIFT_DEDUCTION = 100_000_000;

/** 신고세액공제 — 기한 내 신고 시 산출세액의 3% (상증세법 제69조) */
export const GIFT_FILING_CREDIT_RATE = 0.03;

export const GIFT_TAX_META = {
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=2340&cntntsId=7728',
  sourceLabel: '국세청 증여세 세액계산 흐름도',
  asOf: '2026년 기준',
};

/**
 * 주택 취득세 (지방세법 제11조)
 *
 * 유상승계취득(매매) 기준:
 *  - 6억원 이하                 : 1%
 *  - 6억원 초과 ~ 9억원 이하    : (취득가액[억] x 2/3 - 3) %  … 소수점 5째자리 반올림
 *  - 9억원 초과                 : 3%
 *
 * 부가되는 세금:
 *  - 지방교육세 : 표준세율의 1/2 x 20% (= 취득세율의 10%)
 *  - 농어촌특별세 : 전용면적 85㎡ 초과 시 0.2%
 */
export const ACQUISITION_TAX = {
  tier1Limit: 600_000_000,
  tier3Limit: 900_000_000,
  tier1Rate: 0.01,
  tier3Rate: 0.03,
  /** 지방교육세 = 취득세율 x 1/2 x 20% */
  localEducationFactor: 0.1,
  /** 농어촌특별세 (85㎡ 초과 시에만) */
  ruralTaxRate: 0.002,
  exemptAreaSqm: 85,
  /** 다주택·법인 중과세율 */
  heavyRates: {
    twoHomesRegulated: 0.08,
    threeHomesNonRegulated: 0.08,
    threeHomesRegulated: 0.12,
    corporate: 0.12,
  },
  source: 'https://easylaw.go.kr/CSP/CnpClsMain.laf?popMenu=ov&csmSeq=666&ccfNo=2&cciNo=2&cnpClsNo=4',
  sourceLabel: '찾기쉬운 생활법령정보 — 부동산 취득세',
  asOf: '2026년 기준',
};

/** 이자소득세 — 소득세 14% + 지방소득세 1.4% = 15.4% (소득세법 제129조) */
export const INTEREST_TAX = {
  incomeTaxRate: 0.14,
  localTaxRate: 0.014,
  totalRate: 0.154,
  sourceLabel: '소득세법 제129조(원천징수세율)',
  source: 'https://www.law.go.kr/법령/소득세법/제129조',
};

/** 평 ↔ 제곱미터 (계량에 관한 법률: 1평 = 400/121 ㎡) */
export const PYEONG_TO_SQM = 400 / 121;

