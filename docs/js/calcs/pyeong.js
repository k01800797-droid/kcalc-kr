import { PYEONG_TO_SQM } from '../data/rates.js?v=ca9fa0d62b';

const round2 = (n) => Math.round(n * 100) / 100;

/** 평 ↔ ㎡ 변환. 1평 = 400/121 ㎡ ≈ 3.3058㎡ */
export function computePyeong({ value, from = 'sqm' }) {
  const v = Math.max(0, Number(value) || 0);
  return from === 'pyeong'
    ? { pyeong: round2(v), sqm: round2(v * PYEONG_TO_SQM) }
    : { pyeong: round2(v / PYEONG_TO_SQM), sqm: round2(v) };
}

/**
 * 자주 쓰는 평형 대조표.
 * 주의: 관행적으로 부르는 "32평형"은 공급면적 기준(32평 ≈ 105.79㎡)이고,
 *       전용 84㎡는 25.41평이다. 평 → ㎡ 환산값(32평 = 105.79㎡)과
 *       전용면적 84㎡(25.41평)를 같은 줄에 적지 않는다.
 */
export const COMMON_SIZES = [
  { pyeong: 18, label: '원룸·오피스텔' },
  { pyeong: 24, label: '소형 아파트 (공급 기준)' },
  { pyeong: 25.41, label: '전용 84㎡ — 국민평형 (전용면적 기준)' },
  { pyeong: 25.71, label: '전용 85㎡ — 국민주택 규모 상한 (전용면적 기준)' },
  { pyeong: 32, label: '공급 32평형 — 전용 84㎡ 아파트의 흔한 공급면적 (105.79㎡)' },
  { pyeong: 43, label: '중대형' },
  { pyeong: 59, label: '대형' },
];

export default {
  slug: 'pyeong',
  category: '부동산',
  title: '평수 계산기 — 평 ↔ 제곱미터(㎡) 변환',
  h1: '평수 계산기',
  summary:
    '평과 제곱미터를 서로 변환합니다. 1평은 400/121 = 약 3.3058㎡입니다. 분양면적과 전용면적이 왜 다른지도 정리했습니다.',
  keywords: ['평수 계산기', '제곱미터 평 변환', '84제곱미터 몇평', '전용면적 평수'],

  inputs: [
    {
      name: 'value',
      label: '면적',
      type: 'number',
      unit: '',
      default: 84,
      min: 0,
      step: 1,
    },
    {
      name: 'from',
      label: '입력 단위',
      type: 'select',
      default: 'sqm',
      options: [
        { value: 'sqm', label: '제곱미터(㎡) → 평' },
        { value: 'pyeong', label: '평 → 제곱미터(㎡)' },
      ],
    },
  ],

  compute(v) {
    const r = computePyeong(v);

    return {
      ...r,
      headline: [
        { label: '평', value: r.pyeong, unit: '평', kind: 'decimal', primary: true },
        { label: '제곱미터', value: r.sqm, unit: '㎡', kind: 'decimal' },
      ],
      steps: [
        {
          label: v.from === 'sqm' ? '평 환산' : '제곱미터 환산',
          value: v.from === 'sqm' ? `${r.pyeong}평` : `${r.sqm}㎡`,
          kind: 'text',
          formula:
            v.from === 'sqm'
              ? `${v.value}㎡ ÷ 3.3058 = ${r.pyeong}평`
              : `${v.value}평 × 3.3058 = ${r.sqm}㎡`,
          highlight: true,
        },
        {
          label: '1평의 정의',
          value: '400/121 ㎡ = 3.305785…㎡',
          kind: 'text',
          note: '6자(尺) × 6자를 미터법으로 환산한 값입니다. 3.3㎡로 어림해도 오차는 0.2% 미만입니다.',
        },
      ],
      notes: [
        '아파트 광고의 "34평"은 보통 <strong>공급면적</strong>(전용면적 + 주거공용면적)이고, 등기부에 적히는 것은 <strong>전용면적</strong>입니다. 전용 84㎡(25.41평)가 공급면적으로는 보통 33~35평(105~116㎡)으로 표시됩니다.',
        '<strong>32평은 105.79㎡입니다.</strong> 84㎡ 전용(25.41평)과는 다른 면적이므로, 32평을 84㎡로 바꿔 적지 않도록 주의하세요. 관행적으로 “32평형”이라 부르는 아파트의 공급면적이 32평(105.79㎡)이고, 그 안의 전용면적이 84㎡(25.41평)인 것입니다.',
        '전용면적 85㎡ 이하는 <strong>국민주택 규모</strong>로 분류되어 취득세 농어촌특별세가 면제됩니다.',
        '계량에 관한 법률상 부동산 거래에는 ㎡를 써야 합니다. 평은 관행적 표현입니다.',
      ],
      table: {
        title: '자주 쓰는 평형 대조표',
        columns: ['평', '제곱미터(㎡)', '설명'],
        rows: COMMON_SIZES.map((s) => [s.pyeong, round2(s.pyeong * PYEONG_TO_SQM), s.label]),
        raw: true,
      },
    };
  },

  faq: [
    {
      q: '84㎡는 몇 평인가요?',
      a: '25.41평입니다. 흔히 "34평 아파트"라고 부르는 것은 공급면적 기준이고, 전용면적은 84㎡(25.41평)입니다.',
    },
    {
      q: '1평이 정확히 몇 제곱미터인가요?',
      a: '400/121㎡, 즉 3.305785…㎡입니다. 3.3㎡로 어림해서 계산해도 오차는 0.2% 미만이라 실생활에서는 충분합니다.',
    },
    {
      q: '전용면적과 공급면적은 뭐가 다른가요?',
      a: '전용면적은 현관문 안쪽의 우리 집 면적입니다. 공급면적은 여기에 계단·복도·엘리베이터 같은 주거공용면적을 더한 것이고, 계약면적은 여기에 주차장·관리사무소 등 기타공용면적까지 더한 것입니다.',
    },
  ],

  related: ['acquisition-tax', 'jeonse'],
};
