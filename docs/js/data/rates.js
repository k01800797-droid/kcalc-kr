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
  /** 직장가입자 보수월액보험료 상한 (가입자+사업주 합계). 근로자 몫은 절반이다. */
  monthlyCap: 9_183_480,
  /** 근로자 몫 상한 (보건복지부고시 제2025-222호, 2026년 1월분부터) */
  employeeCap: 4_591_740,
  asOf: '2026-01-01 ~ 2026-12-31',
  source: 'https://www.nhis.or.kr/renewal_popup/poster/20260204_poster_longdesc_1.html',
  sourceLabel: '국민건강보험공단 2026년 제도 안내 — 보수월액보험료 상한 월 9,183,480원(근로자 4,591,740원)',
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
 * 2027년 4대보험 요율 — 2027-01-01 이후 급여분(1월 급여부터).
 *
 * 계산기에서 "2027년 요율"을 고르면 이 값을 쓴다. 2026-12-27 확인 기준:
 *  - 국민연금 10%(근로자 5%): 2025년 4월 국민연금법 개정(법률 제20903호) 부칙 — 2026~2033년 매년 0.5%p 인상.
 *    기준소득월액 상·하한은 2027-06-30까지 2026년 고시값(41만~659만원)이 이어진다.
 *  - 건강보험 7.19%(근로자 3.595%): 2026-09-08 건강보험정책심의위원회 동결 의결.
 *  - 장기요양보험: 건강보험료의 13.90%(소득 대비 0.9994%) — 2026-10-30 장기요양위원회 의결, 2026-12-22 국무회의 의결.
 *  - 고용보험(실업급여) 2.0%(근로자 1.0%): 대통령령 제37053호(2026-12-31 공포, 2027-01-01 시행) — 1.8%→2.0%.
 *  - 건강보험 보수월액보험료 상한 월 9,431,580원(근로자 4,715,790원): 보건복지부고시 제2026-280호(2026-12-28, 2027-01-01 시행).
 *
 * 2027-01-02 확인 기준. 국민연금 7월 이후 상한은 아직 고시 전이다.
 */
export const RATES_2027 = {
  year: 2027,
  nationalPension: {
    totalRate: 0.1,
    employeeRate: 0.05,
    ceiling: 6590000,
    floor: 410000,
    effectiveFrom: '2027-01-01',
    asOf: '2027-01-01 ~ (상·하한 2027-06-30까지 659만·41만원)',
    source: 'https://www.law.go.kr/법령/국민연금법',
    sourceLabel: '국민연금법 부칙(법률 제20903호) — 2027년 10%(근로자·사업주 각 5%)',
  },
  healthInsurance: {
    totalRate: 0.0719,
    employeeRate: 0.03595,
    /** 직장가입자 보수월액보험료 상한 (가입자+사업주 합계) */
    monthlyCap: 9_431_580,
    /** 근로자 몫 상한 */
    employeeCap: 4_715_790,
    asOf: '2027-01-01 ~ (요율 동결 · 상한은 2027-01-01 시행)',
    source: 'https://www.law.go.kr/LSW/admRulInfoR.do?admRulSeq=2100000290764',
    sourceLabel: '월별 건강보험료액의 상한과 하한에 관한 고시(보건복지부고시 제2026-280호, 2026.12.28) — 보수월액보험료 상한 월 9,431,580원(근로자 4,715,790원), 요율은 2026.9.8 건강보험정책심의위원회 의결로 7.19% 동결',
  },
  longTermCare: {
    rateOfHealthPremium: 0.139,
    rateOfIncome: 0.009994,
    asOf: '2027-01-01 ~',
    source: 'https://www.mohw.go.kr/board.es?mid=a10503010100&bid=0027',
    sourceLabel: '장기요양위원회 의결(2026.10.30) — 2027년 건강보험료의 13.90%',
  },
  employmentInsurance: {
    /** 실업급여 보험료율 2.0% (노사 각 1.0%) */
    totalRate: 0.02,
    employeeRate: 0.01,
    asOf: '2027-01-01 ~',
    source: 'https://www.law.go.kr/LSW/lsRvsDocInfoR.do?lsiSeq=293683',
    sourceLabel: '고용산재보험료징수법 시행령 제12조(대통령령 제37053호, 2026.12.31 공포·2027.1.1 시행) — 실업급여 2.0%(노사 각 1.0%)',
  },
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
  asOf: '2026-01-01 ~ 2026-12-31 이직자 (2026년 12월 31일 이전 이직)',
  source: 'https://www.law.go.kr/LS/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031431105',
  sourceLabel: '고용보험법 시행령 제68조 — 2026년 이직자 기초일액 상한 113,500원·구직급여 상한 68,100원, 하한 66,048원',
};

/**
 * 2027년 1월 1일 이후 이직자(마지막 근무일 기준) 구직급여 — 고용보험법 제45조·제46조, 시행령 제68조.
 *  - 하한: 최저임금 10,700원 × 8시간 × 80% = 68,480원
 *  - 상한: 기초일액 상한(최저임금 × 8시간 × 1.374 = 117,614.4원) × 60% = 70,568.64원
 *    → 시행령에 원 미만 처리 규정이 없어 원 단위로 절사한 70,568원(약 70,568원)으로 표기한다.
 *  - 2026년 12월 31일 이전 이직자는 부칙 제2조에 따라 종전 66,048~68,100원.
 */
export const UNEMPLOYMENT_BENEFIT_2027 = {
  rateOfAverageWage: 0.6,
  dailyCeiling: 70_568,
  dailyFloor: 68_480,
  /** 급여기초 임금일액 상한 = 최저임금 10,700원 × 8시간 × 1.374 */
  baseWageCeiling: 117_614.4,
  /** 고용보험 가입 기준 — 2027-01-01부터 월 보수 80만원 미만 근로자는 적용 제외 (시행령 제3조) */
  minimumMonthlyWageToJoin: 800_000,
  asOf: '2027-01-01 이후 이직자',
  source: 'https://www.law.go.kr/LSW/lsLinkProc.do?efYd=20270101&joNo=006800&lsNm=%EA%B3%A0%EC%9A%A9%EB%B3%B4%ED%97%98%EB%B2%95%EC%8B%9C%ED%96%89%EB%A0%B9&mode=11',
  sourceLabel: '고용보험법 시행령 제68조(대통령령 제37052호, 2026.12.31 공포·2027.1.1 시행) — 기초일액 상한 최저임금×8시간×1.374, 구직급여 상한 그 60%(70,568원), 하한 68,480원',
};

/**
 * 배당소득 과세 — 원천징수·금융소득종합과세·배당가산·분리과세
 *
 * 네 가지 장치가 겹쳐 있어서 한 숫자만 보면 틀린다.
 *  1. 원천징수: 그 밖의 배당소득 14% + 개인지방소득세 1.4% = 15.4% (소득세법 제129조)
 *  2. 종합과세: 이자·배당 합계가 연 2,000만원을 넘으면 **전액**이 다른 소득과 합산된다
 *     (제14조 제3항 제6호). 넘는 부분만 합산하는 게 아니다.
 *  3. 배당가산(Gross-up): 국내 상장주식 배당은 10%를 더해 소득에 넣고, 그 가산액을
 *     세액에서 공제한다(제17조 제3항, 제56조). 해외 배당·ETF 분배금·리츠는 대상이 아니다.
 *  4. 비교과세: 기준금액 2,000만원은 14%로 두고 초과분에 기본세율을 매긴 금액과,
 *     금융소득 전액에 14%를 매긴 금액 중 큰 쪽이 산출세액이 된다(제62조).
 *
 * 가산율은 2027년 1월 1일 이후 받는 배당부터 11%로 오른다(2025.12.23 개정, 부칙 제14조는
 * 2026.12.31 이전 받은 배당에 종전 10%를 적용하도록 정했다). 이 사이트는 2026년 지급분 기준이다.
 */
export const DIVIDEND_TAX = {
  /** 그 밖의 배당소득 원천징수세율 (소득세법 제129조 제1항 제2호 나목) */
  withholdingIncomeRate: 0.14,
  /** 개인지방소득세 — 원천징수 소득세의 10% (지방세법 제103조의13) */
  withholdingLocalRate: 0.014,
  /** 이자소득등의 종합과세기준금액 (소득세법 제14조 제3항 제6호) */
  comprehensiveThreshold: 20_000_000,
  /** 배당가산율 — 2026년 12월 31일 이전 지급분 */
  grossUpRate: 0.1,
  /** 배당가산율 — 2027년 1월 1일 이후 지급분 */
  grossUpRateFrom2027: 0.11,
  /**
   * 고배당기업 배당소득 분리과세 (조세특례제한법 제104조의27)
   * 2025.12.2 국회 통과, 2026.1.1 이후 지급분부터 2028년까지 3년 한시.
   * 대상: 배당성향 40% 이상, 또는 배당성향 25% 이상이면서 이익배당금액이 전년 대비 10% 이상 증가한 법인.
   * 종합소득과세표준에 합산하지 않고 아래 세율로 분리과세한다(신청한 경우).
   */
  separateBrackets: [
    { upTo: 20_000_000, rate: 0.14 },
    { upTo: 300_000_000, rate: 0.2 },
    { upTo: 5_000_000_000, rate: 0.25 },
    { upTo: Infinity, rate: 0.3 },
  ],
  /** 분리과세에도 개인지방소득세 10%가 붙는다 */
  separateLocalRate: 0.1,
  asOf: '2026년 지급분 (분리과세 2026~2028 한시)',
  source: 'https://www.law.go.kr/법령/조세특례제한법/제104조의27',
  sourceLabel: '조세특례제한법 제104조의27(고배당기업 배당소득의 분리과세)',
};

/** 소득세법 제129조 — 배당소득 원천징수세율 14% (+ 지방소득세 1.4%) */
export const DIVIDEND_WITHHOLDING_META = {
  source: 'https://www.law.go.kr/법령/소득세법/제129조',
  sourceLabel: '소득세법 제129조(원천징수세율) — 그 밖의 배당소득 14%',
  asOf: '2026년',
};

/** 소득세법 제62조 비교과세 — 배당소득이 섞인 종합소득 산출세액 계산의 근거 */
export const DIVIDEND_TAX_META = {
  source: 'https://www.law.go.kr/법령/소득세법/제62조',
  sourceLabel: '소득세법 제62조(이자소득등의 종합과세 시 산출세액)',
  asOf: '2026년 귀속',
};

/** 소득세법 제17조 제3항 — 국내 배당의 배당가산(10%) */
export const DIVIDEND_GROSS_UP_META = {
  source: 'https://www.law.go.kr/법령/소득세법/제17조',
  sourceLabel: '소득세법 제17조 제3항(배당소득금액의 배당가산)',
  asOf: '2026년 지급분 (10%)',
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

/**
 * 자동차세 (지방세법 제127조)
 *
 * 승용차는 배기량 × cc당 세액. 누진이 아니라 해당 구간 단가를 배기량 전체에 곱한다.
 * (1,999cc 비영업용 = 1,999 × 200원 = 399,800원)
 */
export const CAR_TAX = {
  /** 비영업용 승용차 cc당 세액 */
  personalRates: [
    { upTo: 1000, perCc: 80 },
    { upTo: 1600, perCc: 140 },
    { upTo: Infinity, perCc: 200 },
  ],
  /** 영업용 승용차 cc당 세액 */
  businessRates: [
    { upTo: 1000, perCc: 18 },
    { upTo: 1600, perCc: 18 },
    { upTo: 2000, perCc: 19 },
    { upTo: 2500, perCc: 19 },
    { upTo: Infinity, perCc: 24 },
  ],
  /** 배기량이 없는 승용차(전기·수소차) 정액 */
  electricFlat: { personal: 100_000, business: 20_000 },

  /**
   * 차령 경감 (비영업용 승용차).
   * 기분세액 = A/2 − (A/2 × 5%) × (n−2), 2 ≤ n ≤ 12
   * 연세액 기준으로 정리하면 연세액 × (1 − 0.05 × (n−2)), 최대 50% 경감.
   */
  ageDiscountStartYear: 3,
  ageDiscountPerYear: 0.05,
  ageDiscountMax: 0.5,

  /**
   * 지방교육세 — 자동차세액의 30%.
   * 조문(제151조 제1항 제7호)에는 차종 제한이 명시돼 있지 않으나,
   * 실무상 비영업용 승용자동차에만 부과된다. 이 계산기는 실무를 따른다.
   */
  localEducationRate: 0.3,

  /**
   * 연납 공제. 공제율 5%를 잔여기간에 일할 적용한다.
   * "1월에 내면 5% 할인"은 틀렸다 — 연세액 대비 실효 할인율은 약 4.58%다.
   * 2022년까지 10% → 2023년 7% → 2024년부터 5%. 2026년에도 5% 유지.
   */
  prepayRate: 0.05,
  prepayPeriods: [
    { key: 'none', label: '연납 안 함 (6월·12월 분납)', days: 0 },
    { key: 'jan', label: '1월 신청 (2~12월분 선납)', days: 334 },
    { key: 'mar', label: '3월 신청 (4~12월분 선납)', days: 275 },
    { key: 'jun', label: '6월 신청 (7~12월분 선납)', days: 184 },
    { key: 'sep', label: '9월 신청 (10~12월분 선납)', days: 92 },
  ],

  source: 'https://casenote.kr/법령/지방세법/제127조',
  sourceLabel: '지방세법 제127조(자동차세 세율)',
  asOf: '2026년 기준',
};

/**
 * 상속세 (상속세 및 증여세법)
 * 세율은 증여세와 동일(GIFT_TAX_BRACKETS).
 *
 * 2026년 8월 현재 유산취득세 전환은 국회 미통과이며, 현행 유산세 방식이 유효하다.
 * 2024년 개편안(자녀공제 5억 등)은 국회에서 부결되어 시행되지 않았다 —
 * 검색하면 그 값이 많이 잡히므로 주의할 것.
 */
export const INHERITANCE_TAX = {
  /** 기초공제 (제18조) */
  basicDeduction: 200_000_000,
  /** 일괄공제 (제21조): max(기초공제 + 그 밖의 인적공제, 5억원) */
  lumpSumDeduction: 500_000_000,
  /** 자녀공제 1명당 (제20조) */
  childDeduction: 50_000_000,
  /** 연로자공제 1명당 (65세 이상) */
  elderlyDeduction: 50_000_000,
  /** 미성년자공제: 1,000만원 × 19세까지 잔여연수 */
  minorPerYear: 10_000_000,
  /** 장애인공제: 1,000만원 × 기대여명 */
  disabledPerYear: 10_000_000,

  /** 배우자상속공제 (제19조) */
  spouse: {
    /** 실제 상속액이 없거나 5억 미만이어도 최소 보장 */
    minimum: 500_000_000,
    /** 공제 상한 */
    maximum: 3_000_000_000,
  },

  /** 금융재산상속공제 (제22조) */
  financial: {
    smallThreshold: 20_000_000,
    rate: 0.2,
    cap: 200_000_000,
  },

  /** 동거주택상속공제 (제23조의2): 주택가액 100%, 한도 6억 */
  cohabitingHouseCap: 600_000_000,

  /** 신고세액공제 3% (기한: 상속개시일이 속한 달의 말일부터 6개월) */
  filingCreditRate: 0.03,

  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=6529&cntntsId=7957',
  sourceLabel: '국세청 상속세 세액계산 흐름도',
  asOf: '2026년 기준 (유산세 방식)',
};

/**
 * 재산세 — 주택 (지방세법 제110조·제111조·제111조의2·제151조)
 *
 * 주의할 점 두 가지:
 *  1. 1세대 1주택 특례세율의 기준은 **공시가격 9억원 이하**이지 과세표준 9억원이 아니다.
 *  2. 지방교육세는 **본세에만** 붙는다. 도시지역분을 포함해 계산하면 과다계산된다.
 */
export const PROPERTY_TAX = {
  /**
   * 공정시장가액비율 (2026년). 1주택 특례(43~45%)는 지방세법 시행령 제109조에
   * "2026년도에 납세의무가 성립하는 재산세"로만 정해져 있다. 2027년 1월 1일 시행
   * 시행령(대통령령 제37060호)도 이 조문을 고치지 않아, 시행령 개정 전까지 2027년
   * 성립분에는 기본 비율 60%가 적용된다. 1세대 1주택 특례세율(제111조의2)은
   * 2026년 말 법 개정(법률 제22177호)으로 2029년 12월 31일까지 3년 연장됐다.
   */
  fairMarketRatio: {
    singleHome: [
      { upTo: 300_000_000, ratio: 0.43 },
      { upTo: 600_000_000, ratio: 0.44 },
      { upTo: Infinity, ratio: 0.45 },
    ],
    multiHome: 0.6,
  },

  /** 표준세율 (제111조 제1항 제3호) */
  standardBrackets: [
    { upTo: 60_000_000, rate: 0.001, progressiveDeduction: 0 },
    { upTo: 150_000_000, rate: 0.0015, progressiveDeduction: 30_000 },
    { upTo: 300_000_000, rate: 0.0025, progressiveDeduction: 180_000 },
    { upTo: Infinity, rate: 0.004, progressiveDeduction: 630_000 },
  ],

  /** 1세대 1주택 특례세율 (제111조의2) — 공시가격 9억원 이하 주택만 */
  specialBrackets: [
    { upTo: 60_000_000, rate: 0.0005, progressiveDeduction: 0 },
    { upTo: 150_000_000, rate: 0.001, progressiveDeduction: 30_000 },
    { upTo: 300_000_000, rate: 0.002, progressiveDeduction: 180_000 },
    { upTo: Infinity, rate: 0.0035, progressiveDeduction: 630_000 },
  ],
  /** 특례세율 적용 기준 — 공시가격(시가표준액) */
  specialRateLimit: 900_000_000,

  /** 도시지역분 — 과세표준 × 0.14% (도시지역 한정) */
  urbanRate: 0.0014,
  /** 지방교육세 — 재산세 본세의 20% (도시지역분 제외) */
  localEducationRate: 0.2,

  /** 세부담상한 (전년도 세액 대비) — 공시가격 구간별 */
  burdenCap: [
    { upTo: 300_000_000, cap: 1.05 },
    { upTo: 600_000_000, cap: 1.1 },
    { upTo: Infinity, cap: 1.3 },
  ],

  source: 'https://casenote.kr/법령/지방세법/제111조',
  sourceLabel: '지방세법 제111조(재산세 세율)',
  asOf: '2026년 기준',
};

/**
 * 자녀세액공제 (소득세법 제59조의2)
 *
 * 금액과 연령 요건의 시행 시점이 다르다.
 *  - 금액: 2025년 귀속부터 25만/55만/+40만 (종전 15만/35만/+30만)
 *  - 연령: 2026년 귀속부터 매년 1세씩 올라 2030년에 13세로 고정
 *    (아동수당 지급대상 확대에 맞춰 중복수혜를 막는 개정)
 * 그래서 연령 임계값은 상수가 아니라 귀속연도의 함수다.
 */
export const CHILD_TAX_CREDIT = {
  first: 250_000,
  twoTotal: 550_000,
  perAdditional: 400_000,
  /** 귀속연도별 최소 연령 */
  minAgeByYear: { 2025: 8, 2026: 9, 2027: 10, 2028: 11, 2029: 12 },
  minAgeFrom2030: 13,
  /** 최대 연령은 20세 */
  maxAge: 20,
  /** 출산·입양 세액공제 (별도 가산) */
  birth: { first: 300_000, second: 500_000, thirdOrMore: 700_000 },
  source: 'https://www.law.go.kr/LSW/lsLawLinkInfo.do?lsJoLnkSeq=1000819889&chrClsCd=010202',
  sourceLabel: '소득세법 제59조의2(자녀세액공제)',
  asOf: '2026년 귀속 (9세 이상 20세 이하)',
};

/**
 * 퇴직소득세 (소득세법 제48조·제55조)
 *
 * 핵심은 "연분연승" 구조다. 근속연수로 나눠 1년치로 환산해 세율을 적용한 뒤
 * 다시 근속연수를 곱한다. 그래서 같은 퇴직금이라도 근속이 짧으면 세금이 급등한다.
 */
export const RETIREMENT_TAX = {
  /** 근속연수공제 — 근속연수는 1년 미만 단수를 1년으로 절상한다 */
  serviceYearBrackets: [
    { upTo: 5, base: 0, perYear: 1_000_000, from: 0 },
    { upTo: 10, base: 5_000_000, perYear: 2_000_000, from: 5 },
    { upTo: 20, base: 15_000_000, perYear: 2_500_000, from: 10 },
    { upTo: Infinity, base: 40_000_000, perYear: 3_000_000, from: 20 },
  ],

  /** 환산급여공제 */
  convertedBrackets: [
    { upTo: 8_000_000, base: 0, rate: 1.0, from: 0 },
    { upTo: 70_000_000, base: 8_000_000, rate: 0.6, from: 8_000_000 },
    { upTo: 100_000_000, base: 45_200_000, rate: 0.55, from: 70_000_000 },
    { upTo: 300_000_000, base: 61_700_000, rate: 0.45, from: 100_000_000 },
    { upTo: Infinity, base: 151_700_000, rate: 0.35, from: 300_000_000 },
  ],

  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=6444&cntntsId=7880',
  sourceLabel: '국세청 퇴직소득세 계산 흐름',
  asOf: '2026년 기준',
};

/**
 * 신용카드등 사용금액 소득공제 (조세특례제한법 제126조의2)
 *
 * 최저사용금액(총급여 25%)을 넘는 분만 대상이며, 차감은 **공제율이 낮은 것부터**
 * 한다(납세자에게 유리). 단순히 총액에서 25%를 빼는 게 아니다.
 */
export const CARD_DEDUCTION = {
  minSpendRate: 0.25,
  rates: {
    credit: 0.15,
    debit: 0.3, // 직불·선불카드·현금영수증
    culture: 0.3, // 도서·공연·영화·박물관 + 수영장·체력단련장 (총급여 7천만 이하만)
    market: 0.4, // 전통시장
    transit: 0.4, // 대중교통
  },
  /** 문화체육 공제는 총급여 7,000만원 이하만 */
  cultureLimit: 70_000_000,

  /**
   * 기본한도 — 2026년 귀속부터 자녀 수 가산이 신설됐다.
   * (2025년 귀속까지는 자녀 수와 무관하게 300만/250만이었다)
   */
  baseLimit: {
    threshold: 70_000_000,
    under: [3_000_000, 3_500_000, 4_000_000], // 자녀 0명 / 1명 / 2명 이상
    over: [2_500_000, 2_750_000, 3_000_000],
  },
  /** 추가한도 — 기본한도 초과분에 대해 전통시장·대중교통(·문화체육)분만 */
  extraLimit: { under: 3_000_000, over: 2_000_000 },

  source: 'https://easylaw.go.kr/CSP/CnpClsMain.laf?popMenu=ov&csmSeq=585&ccfNo=3&cciNo=5&cnpClsNo=1',
  sourceLabel: '조세특례제한법 제126조의2 (신용카드등 소득공제)',
  asOf: '2026년 귀속',
};

/** 의료비 세액공제 (소득세법 제59조의4 제2항) */
export const MEDICAL_CREDIT = {
  /** 총급여의 3%를 넘는 분만 대상 */
  thresholdRate: 0.03,
  generalRate: 0.15,
  generalCap: 7_000_000,
  /** 본인·65세 이상·장애인·6세 이하·중증질환자 등은 한도 없음 */
  specialRate: 0.15,
  source: 'https://www.law.go.kr/LSW/lsLawLinkInfo.do?chrClsCd=010202&lsId=001565&lsJoLnkSeq=1000819707',
  sourceLabel: '소득세법 제59조의4(특별세액공제) — 의료비',
};

/** 교육비 세액공제 — 공제율 15% */
export const EDUCATION_CREDIT = {
  rate: 0.15,
  selfCap: Infinity, // 본인은 한도 없음(대학원 포함)
  schoolCap: 3_000_000, // 취학전·초중고 1명당
  universityCap: 9_000_000, // 대학생 1명당 (대학원생 제외)
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=239024&mi=40612',
  sourceLabel: '국세청 교육비 세액공제',
};

/** 보장성보험료 세액공제 */
export const INSURANCE_CREDIT = {
  rate: 0.12,
  cap: 1_000_000,
  disabledRate: 0.15,
  disabledCap: 1_000_000,
};

/** 기부금 세액공제 (일반·특례) */
export const DONATION_CREDIT = {
  lowRate: 0.15,
  highRate: 0.3,
  threshold: 10_000_000,
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=239040&mi=40978',
  sourceLabel: '국세청 기부금 세액공제',
};

/**
 * 월세 세액공제 (조세특례제한법 제95조의2)
 * 2025년 귀속부터 한도 750만 → 1,000만원, 소득기준 7,000만 → 8,000만원으로 완화됐다.
 */
export const MONTHLY_RENT_CREDIT = {
  incomeLimit: 80_000_000,
  highRateLimit: 55_000_000,
  highRate: 0.17,
  lowRate: 0.15,
  cap: 10_000_000,
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=40613&cntntsId=239025',
  sourceLabel: '국세청 월세액 세액공제',
};

/**
 * 연금계좌 세액공제 (소득세법 제59조의3)
 * 코드에 넣을 값은 15%/12%다. 흔히 보이는 16.5%/13.2%는 지방소득세까지 합친
 * 체감치이므로, 소득세 산출세액에서 차감할 때 쓰면 이중 계상된다.
 */
export const PENSION_ACCOUNT_CREDIT = {
  /** 연금저축계좌 단독 공제 대상 한도 */
  pensionOnlyCap: 6_000_000,
  /** 연금저축 + IRP·퇴직연금 합산 공제 대상 한도 */
  totalCap: 9_000_000,
  /** 공제율 갈림 기준 — 근로소득만 있으면 총급여 */
  highRateLimit: 55_000_000,
  /** 공제율 갈림 기준 — 근로 외 소득이 있으면 종합소득금액 */
  comprehensiveLimit: 45_000_000,
  highRate: 0.15,
  lowRate: 0.12,
  /** ISA 만기 자금을 60일 안에 옮길 때 추가되는 한도 — 전환금액의 10%, 최대 300만원 */
  isaConvertExtraRate: 0.1,
  isaConvertExtraCap: 3_000_000,
  /** ISA 만기 전환 추가 공제를 받으려면 만기 후 60일 안에 연금계좌로 납입해야 한다 (소득세법 제59조의3 제3항) */
  isaConvertDays: 60,
  /** 연금계좌 연간 납입한도(공제 한도와 다르다) */
  annualPayInCap: 18_000_000,
  source: 'https://www.law.go.kr/법령/소득세법/제59조의3',
  sourceLabel: '소득세법 제59조의3(연금계좌세액공제)',
  asOf: '2026년 귀속 (연금저축 600만·합산 900만원, 15%/12%, ISA 전환 추가 한도 10%·최대 300만원)',
};

/**
 * 연금계좌 세액공제의 지방소득세 몫 — 소득세 공제액의 10%.
 * 15%·12% 에 이 10% 를 얹은 16.5%·13.2% 가 광고에 흔히 보이는 "체감 공제율"이다.
 */
export const PENSION_CREDIT_META = {
  localRate: 0.1,
  source: 'https://www.law.go.kr/법령/지방세법/제103조의13',
  sourceLabel: '지방세법 제103조의13(개인지방소득세 원천징수)',
  asOf: '2026년',
};

/**
 * 연금계좌를 찾을 때의 과세 (소득세법 제64조의4·제20조의3).
 *
 *  - 연금수령(만 55세 이후, 연금수령 한도 내): 나이별 연금소득세 5.5%(70세 미만)·4.4%(70~80세)·3.3%(80세 이상).
 *    지방소득세 10%를 더한 체감 세율이다. 연간 연금소득 합계 1,500만원 초과 시 종합과세(또는 16.5% 분리과세 선택).
 *  - 연금 외 수령(중도해지·연금수령 한도 초과): 세액공제 받은 납입액과 운용수익에 기타소득세 16.5%,
 *    퇴직연금의 이연퇴직소득은 퇴직소득세.
 */
export const PENSION_PAYOUT_TAX = {
  /** 나이별 연금소득세 (지방소득세 포함) */
  under70: 0.055,
  age70to79: 0.044,
  age80plus: 0.033,
  /** 종신형 연금보험(사망까지 연금수령) — 2026.1.1 이후 연금수령분부터 3.3% */
  lifetimeAnnuity: 0.033,
  /** 연금 외 수령 — 기타소득세 (지방소득세 포함) */
  earlyWithdrawal: 0.165,
  /** 연금소득 분리과세 한도 (연간) — 넘으면 종합과세 또는 16.5% 분리과세 선택 */
  separateLimit: 15_000_000,
  /** 연금수령 요건 — 만 나이 */
  minAge: 55,
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7888&mi=2312',
  sourceLabel: '국세청 연금소득·연금계좌 원천징수세율',
  asOf: '2026년 (소득세법 제64조의4·제20조의3)',
};


/**
 * 주택 중개보수 상한요율 (공인중개사법 시행규칙 제20조·별표 1, 2021.10.19 신설)
 *
 * 중개보수는 "거래금액 × 상한요율"을 넘을 수 없고, 앞 두 구간에는 한도액이 따로 있다.
 * 상한요율은 최대치일 뿐이라 실제로는 이보다 낮게 협의해 정한다.
 */
export const BROKERAGE_FEE = {
  /** 매매·교환 */
  sale: [
    { upTo: 50_000_000, rate: 0.006, cap: 250_000 },
    { upTo: 200_000_000, rate: 0.005, cap: 800_000 },
    { upTo: 900_000_000, rate: 0.004, cap: null },
    { upTo: 1_200_000_000, rate: 0.005, cap: null },
    { upTo: 1_500_000_000, rate: 0.006, cap: null },
    { upTo: Infinity, rate: 0.007, cap: null },
  ],
  /** 임대차(전세·월세) */
  lease: [
    { upTo: 50_000_000, rate: 0.005, cap: 200_000 },
    { upTo: 100_000_000, rate: 0.004, cap: 300_000 },
    { upTo: 600_000_000, rate: 0.003, cap: null },
    { upTo: 1_200_000_000, rate: 0.004, cap: null },
    { upTo: 1_500_000_000, rate: 0.005, cap: null },
    { upTo: Infinity, rate: 0.006, cap: null },
  ],
  /** 월세 거래금액 = 보증금 + 월세 × 100 (제20조 제5항) */
  monthlyRentMultiplier: 100,
  /** 위 합산액이 5천만원 미만이면 보증금 + 월세 × 70 으로 다시 계산한다 */
  monthlyRentSmallMultiplier: 70,
  smallDealLimit: 50_000_000,
  /** 중개보수에 붙는 부가가치세 — 일반과세자 10%, 간이과세자 4%, 미적용 0% */
  vat: {
    general: 0.1,
    simplified: 0.04,
    none: 0,
  },
  source: 'https://www.law.go.kr/법령/공인중개사법시행규칙/제20조',
  sourceLabel: '공인중개사법 시행규칙 제20조·별표 1(주택 중개보수 상한요율)',
  asOf: '2021.10.19 이후 현행',
};

/**
 * 사업소득 원천징수 3.3% — 소득세 3% + 개인지방소득세(소득세의 10% = 0.3%).
 * 2026년 12월 31일까지 지급분과, 2027년 이후에도 3%가 유지되는 업종의 요율이다.
 */
export const FREELANCE_WITHHOLDING = {
  incomeTaxRate: 0.03,
  /** 개인지방소득세는 소득세액의 10% */
  localRateOfIncomeTax: 0.1,
  /** 광고에 쓰는 합산 요율 */
  totalRate: 0.033,
  source: 'https://www.law.go.kr/lsLinkProc.do?efYd=20270101&joNo=012900000&lsNm=%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95&mode=10',
  sourceLabel: '소득세법 제129조 제1항 제3호 — 3.3%(2026년 지급분, 2027년부터 의료보건·보험모집인·방문판매원·음료품 계약배달은 3% 유지)',
  asOf: '2026년 지급분 · 2027년 지급분 중 3% 유지 업종',
};

/**
 * 2027년 1월 1일 이후 지급분 인적용역 원천징수 2.2% — 소득세 2% + 개인지방소득세 0.2%.
 * 소득세법 제129조 제1항 제3호(법률 제22151호, 2026-12-22 공포·2027-01-01 시행), 부칙 제16조
 * "이 법 시행 이후 원천징수의무자가 소득을 지급하는 경우부터 적용한다" — 기준은 일한 날이 아니라 지급일.
 */
export const FREELANCE_WITHHOLDING_2027 = {
  incomeTaxRate: 0.02,
  localRateOfIncomeTax: 0.1,
  totalRate: 0.022,
  source: 'https://www.law.go.kr/lsLinkProc.do?efYd=20270101&joNo=012900000&lsNm=%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95&mode=10',
  sourceLabel: '소득세법 제129조 제1항 제3호(법률 제22151호, 2026.12.22 공포·2027.1.1 시행) — 인적용역 원천징수 2%(지방소득세 포함 2.2%)',
  asOf: '2027-01-01 이후 지급분',
};

/**
 * 인적용역 단순경비율 — 5월 종합소득세 참고 계산용.
 * 국세청은 해마다 업종별 경비율을 고시한다. 2026년 귀속 고시는 2027년 3월에 나오므로,
 * 여기에는 가장 최근 고시(2025년 귀속)의 인적용역 예시값을 둔다.
 * 인적용역(업종코드 940xxx)은 수입 4천만원까지 기본율, 넘는 부분은 초과율을 쓴다.
 */
export const SIMPLE_EXPENSE_RATE = {
  /** 인적용역 초과율 적용 기준 수입금액 */
  excessThreshold: 40_000_000,
  example: {
    code: '940909',
    label: '컴퓨터프로그래머 등 인적용역',
    baseRate: 0.641,
    excessRate: 0.497,
  },
  source: 'https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=135770&nttSn=1350751',
  sourceLabel: '국세청 2025년 귀속 기준경비율·단순경비율 고시',
  asOf: '2025년 귀속 (2026년 5월 신고분)',
};

/**
 * 사업소득자의 표준세액공제 7만원 (소득세법 제59조의4 제1항 제3호).
 * 성실신고확인서를 내지 않은 사업소득자는 7만원, 내면 12만원이다.
 */
export const BUSINESS_STANDARD_TAX_CREDIT = {
  amount: 70_000,
  source: 'https://www.law.go.kr/법령/소득세법/제59조의4',
  sourceLabel: '소득세법 제59조의4(표준세액공제)',
  asOf: '2026년 귀속',
};

/** 기본공제 대상 요건 — 소득세법 제50조 */
export const BASIC_DEDUCTION_RULE = {
  perPerson: 1_500_000,
  incomeLimit: 1_000_000,
  source: 'https://casenote.kr/법령/소득세법/제50조',
  sourceLabel: '소득세법 제50조(기본공제)',
};


/**
 * 해외주식 양도소득세 (소득세법 제94조 제1항 제3호, 제103조, 제104조).
 *
 * 해외주식은 국내주식 대주주와 달리 과세표준 3억원 초과 25% 구간이 없다.
 * 20% 단일세율(중소기업 주식 10%)이고, 여기에 개인지방소득세 10%가 붙어 22%가 된다.
 * 기본공제 250만원은 국내주식과 합산해 1년에 한 번만 적용한다.
 */
export const OVERSEAS_STOCK_TAX = {
  basicDeduction: 2_500_000,
  incomeTaxRate: 0.2,
  smallBusinessRate: 0.1,
  localIncomeTaxRate: 0.1,
  source: 'https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?mi=13452&nttSn=1350977',
  sourceLabel: '국세청 2026년 해외주식과 세금(개인투자자용)',
  asOf: '2026년 귀속',
};

export const OVERSEAS_STOCK_TAX_LAW = {
  scope: {
    source: 'https://www.law.go.kr/법령/소득세법/제94조',
    sourceLabel: '소득세법 제94조(양도소득의 범위)',
    asOf: '2026.1.1 시행',
  },
  deduction: {
    source: 'https://www.law.go.kr/법령/소득세법/제103조',
    sourceLabel: '소득세법 제103조(양도소득 기본공제 250만원)',
    asOf: '2026.1.1 시행',
  },
  rate: {
    source: 'https://www.law.go.kr/법령/소득세법/제104조',
    sourceLabel: '소득세법 제104조(양도소득세 세율)',
    asOf: '2026.1.1 시행',
  },
  foreignCredit: {
    source: 'https://www.law.go.kr/법령/소득세법/제118조의6',
    sourceLabel: '소득세법 제118조의6(외국납부세액공제)',
    asOf: '2026.1.1 시행',
  },
  local: {
    source: 'https://www.law.go.kr/법령/지방세법/제103조의3',
    sourceLabel: '지방세법 제103조의3(개인지방소득세)',
    asOf: '2026.1.1 시행',
  },
};

/**
 * DSR(총부채원리금상환비율) — 은행업감독업무시행세칙 별표 18.
 *
 * DSR = 모든 대출의 연간 원리금 상환액 ÷ 연소득. 은행 40%, 2금융권 50%.
 * 스트레스 DSR 3단계(2025.7.1~): 기본 1.5%p. 2026년 하반기에는
 * 수도권·규제지역 주담대 3.0%p(100%), 지방 주담대 1.5%p의 50%(=0.75%p),
 * 신용대출·기타대출 1.5%p(신용대출은 잔액 1억원 초과 시에만)를 적용한다.
 * 스트레스 금리는 한도 심사에만 쓰고 실제 대출금리에는 붙지 않는다.
 * 2026.12.10 금융위원회 가계부채 점검회의에서 지방 주담대의 2단계 적용을
 * 2027.6.30까지 연장했다. 2027년 상반기 스트레스 금리 값은 12월 말 은행연합회 고시 예정.
 */
export const DSR = {
  bankLimit: 0.4,
  nonBankLimit: 0.5,
  creditStressThreshold: 100_000_000,
  /** 3단계 기본 스트레스 금리 (신용대출·기타대출) */
  stressRate: 0.015,
  /** 수도권·규제지역 주택담보대출 스트레스 금리 */
  metroMortgageStressRate: 0.03,
  /** 지방 주택담보대출은 2단계 유지(2027.6.30까지): 1.5%p의 50% */
  localMortgageStressRate: 0.015,
  localMortgageStressRatio: 0.5,
  source: 'https://fsc.go.kr/no010101/84617',
  sourceLabel: '금융위원회 3단계 스트레스 DSR 시행방안(2025.5.20)',
  asOf: '2026.7.1~12.31 · 2027.1.1~6.30(지방 2단계 유지)',
};

export const DSR_LAW = {
  ratio: {
    source: 'https://www.law.go.kr/법령/은행업감독규정',
    sourceLabel: '은행업감독규정 별표 6(DSR 40%)',
    asOf: '2026년 하반기',
  },
  stress: {
    source: 'https://better.fsc.go.kr/fsc_new/file/displayFile.do?filePath=%2F2026%2F06%2F30&orgFileName=260701_3%EB%8B%A8%EA%B3%84+%EC%8A%A4%ED%8A%B8%EB%A0%88%EC%8A%A4DSR+%ED%96%89%EC%A0%95%EC%A7%80%EB%8F%84+%EB%B3%80%EA%B2%BD%EC%8B%9C%ED%96%89.pdf&sysFileName=b80d2de1d3c34b3ea4ad057ec48aa7fc.pdf',
    sourceLabel: '금융위원회 2026년 하반기 3단계 스트레스 DSR 행정지도',
    asOf: '2026.7.1~12.31 · 2027.1.1~6.30(지방 2단계 유지)',
  },
};

/**
 * 부동산 양도소득세 — 장기보유특별공제와 세율 (소득세법 제95조·제104조).
 *
 * 표1(일반·다주택): 3년 이상 보유, 연 2%, 최대 30%.
 * 표2(1세대 1주택): 3년 이상 보유 + 2년 이상 거주, 보유 연 4%·거주 연 4%,
 *                   각각 최대 40%, 합계 최대 80%.
 * 1세대 1주택이라도 양도가액 12억원을 넘으면 (양도가액-12억)/양도가액 비율만큼만 과세한다.
 * 조정대상지역 다주택 중과는 2026.5.10부터 재개되어 2주택 +20%p, 3주택 이상 +30%p,
 * 장기보유특별공제는 배제된다.
 */
export const CAPITAL_GAINS = {
  basicDeduction: 2_500_000,
  localIncomeTaxRate: 0.1,
  highValuePrice: 1_200_000_000,
  generalMinYears: 3,
  generalRatePerYear: 0.02,
  generalMaxRate: 0.3,
  oneHouseMinYears: 3,
  oneHouseHoldingRatePerYear: 0.04,
  oneHouseHoldingMaxRate: 0.4,
  oneHouseResidenceMinYears: 2,
  oneHouseResidenceRatePerYear: 0.04,
  oneHouseResidenceMaxRate: 0.4,
  shortTermRates: [
    { upToYears: 1, rate: 0.7, label: '1년 미만 70%' },
    { upToYears: 2, rate: 0.6, label: '1년 이상 2년 미만 60%' },
  ],
  surcharge: { twoHomes: 0.2, threeHomes: 0.3 },
  source: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7709&mi=2354',
  sourceLabel: '국세청 양도소득세 세액계산 흐름도',
  asOf: '2026년 귀속',
};

export const CAPITAL_GAINS_LAW = {
  exemption: {
    source: 'https://www.law.go.kr/법령/소득세법/제89조',
    sourceLabel: '소득세법 제89조(1세대 1주택 비과세)',
    asOf: '2026.1.1 시행',
  },
  deduction: {
    source: 'https://www.law.go.kr/법령/소득세법/제95조',
    sourceLabel: '소득세법 제95조(장기보유특별공제)',
    asOf: '2026.1.1 시행',
  },
  basicDeduction: {
    source: 'https://www.law.go.kr/법령/소득세법/제103조',
    sourceLabel: '소득세법 제103조(양도소득 기본공제 250만원)',
    asOf: '2026.1.1 시행',
  },
  highValue: {
    source: 'https://nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=8799',
    sourceLabel: '국세청 1세대 1주택 고가주택 양도소득금액 계산',
    asOf: '2026년',
  },
  rate: {
    source: 'https://www.law.go.kr/법령/소득세법/제104조',
    sourceLabel: '소득세법 제104조(양도소득세 세율·다주택 중과)',
    asOf: '2026.5.10 중과 재개',
  },
  surcharge: {
    source: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156744462',
    sourceLabel: '재정경제부 다주택자 양도소득세 중과 유예 종료 보도자료(2026.2.12)',
    asOf: '2026.5.10~',
  },
  local: {
    source: 'https://www.law.go.kr/법령/지방세법/제103조의3',
    sourceLabel: '지방세법 제103조의3(개인지방소득세)',
    asOf: '2026.1.1 시행',
  },
};
