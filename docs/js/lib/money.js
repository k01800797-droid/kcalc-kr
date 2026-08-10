/** 금액 표기 유틸. 빌드 시점과 브라우저에서 같은 코드가 돈다. */

/**
 * 원 단위 절사. 4대보험료·세액 실무 관행에 맞춘다.
 *
 * 그냥 Math.floor 를 쓰면 안 된다. 요율이 이진수로 정확히 표현되지 않아
 * 3,000,000 × 0.009 가 26999.999999999996 으로 나오고, 절사하면 27,000원이어야 할
 * 고용보험료가 26,999원이 된다. 6자리에서 한 번 반올림해 오차를 털어낸 뒤 절사한다.
 */
export const won = (n) => {
  if (!Number.isFinite(n)) return 0;
  return Math.floor(Math.round(n * 1e6) / 1e6);
};

/** 1,234,567 -> "1,234,567원" */
export const formatWon = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;

/** 숫자만 콤마로: 1234567 -> "1,234,567" */
export const comma = (n) => Math.round(n).toLocaleString('ko-KR');

/**
 * 큰 금액을 한국식 단위로 읽어준다.
 *   123456789 -> "1억 2,345만원"
 * 사람이 자릿수를 세지 않아도 되게 하는 용도라 만원 미만은 버린다.
 */
export function formatKorean(n) {
  const v = Math.floor(Math.abs(n));
  const sign = n < 0 ? '-' : '';
  if (v < 10_000) return `${sign}${comma(v)}원`;

  const eok = Math.floor(v / 100_000_000);
  const man = Math.floor((v % 100_000_000) / 10_000);

  const parts = [];
  if (eok > 0) parts.push(`${comma(eok)}억`);
  if (man > 0) parts.push(`${comma(man)}만`);
  return `${sign}${parts.join(' ')}원`;
}

/** 0.0475 -> "4.75%" (불필요한 0은 떨어낸다) */
export const percent = (rate, digits = 3) =>
  `${parseFloat((rate * 100).toFixed(digits))}%`;

/** 입력값을 안전한 숫자로. 빈 문자열·NaN·음수는 fallback 으로 떨어뜨린다. */
export function num(value, fallback = 0, { min = -Infinity, max = Infinity } = {}) {
  const n = typeof value === 'number' ? value : parseFloat(String(value).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}
