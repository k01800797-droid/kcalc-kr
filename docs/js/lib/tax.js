/**
 * 세금 계산 공통 산식.
 *
 * 이 파일의 함수는 빌드 시점(정적 HTML 생성)과 브라우저에서 **같은 코드**로 돌아간다.
 * 번들러를 쓰지 않고 네이티브 ES 모듈로 그대로 배포하기 때문이다.
 */

import {
  EARNED_INCOME_DEDUCTION,
  EARNED_INCOME_TAX_CREDIT,
} from '../data/rates.js?v=204412d2dc';

/**
 * 초과누진세율 적용.
 *   세액 = 과세표준 x 해당구간 세율 - 누진공제액
 *
 * @param {number} taxBase 과세표준(원)
 * @param {{upTo:number, rate:number, progressiveDeduction:number}[]} brackets
 * @returns {number} 산출세액(원, 1원 단위 반올림)
 */
export function progressiveTax(taxBase, brackets) {
  if (!(taxBase > 0)) return 0;
  const bracket = brackets.find((b) => taxBase <= b.upTo);
  return Math.round(taxBase * bracket.rate - bracket.progressiveDeduction);
}

/**
 * 근로소득공제 (소득세법 제47조).
 * 구간별 누적 방식이며 공제 한도는 2,000만원.
 *
 * @param {number} grossSalary 총급여액(비과세 제외한 연간 근로소득, 원)
 * @returns {number} 근로소득공제액(원)
 */
export function earnedIncomeDeduction(grossSalary) {
  if (!(grossSalary > 0)) return 0;

  let lowerBound = 0;
  let deduction = 0;
  for (const b of EARNED_INCOME_DEDUCTION.brackets) {
    if (grossSalary <= b.upTo) {
      deduction = b.base + (grossSalary - lowerBound) * b.rate;
      break;
    }
    lowerBound = b.upTo;
  }

  return Math.round(Math.min(deduction, EARNED_INCOME_DEDUCTION.cap, grossSalary));
}

/**
 * 근로소득세액공제 한도 (소득세법 제59조 제2항).
 * 총급여액 구간별로 한도가 다르고, 각 구간에 최저보장액이 있다.
 *
 * @param {number} grossSalary 총급여액(원)
 * @returns {number} 공제 한도(원)
 */
export function earnedIncomeTaxCreditLimit(grossSalary) {
  const band = EARNED_INCOME_TAX_CREDIT.limits.find((l) => grossSalary <= l.upTo);
  if (band.fixed !== undefined) return band.fixed;
  const tapered = band.from - (grossSalary - band.over) * band.rate;
  return Math.max(tapered, band.min);
}

/**
 * 근로소득세액공제 (소득세법 제59조).
 *   산출세액 130만원 이하분 55%, 초과분 30%. 총급여액 구간별 한도 적용.
 *
 * @param {number} computedTax 근로소득 산출세액(원)
 * @param {number} grossSalary 총급여액(원)
 * @returns {number} 세액공제액(원)
 */
export function earnedIncomeTaxCredit(computedTax, grossSalary) {
  if (!(computedTax > 0)) return 0;

  const { threshold, lowRate, highRate, highBase } = EARNED_INCOME_TAX_CREDIT;
  const raw =
    computedTax <= threshold
      ? computedTax * lowRate
      : highBase + (computedTax - threshold) * highRate;

  const limit = earnedIncomeTaxCreditLimit(grossSalary);
  return Math.round(Math.min(raw, limit, computedTax));
}
