import { comma } from '../lib/money.js?v=204412d2dc';

/**
 * 할인율 계산. 법령이 아니라 산술이라 근거 링크가 없다.
 *
 * 중복 할인은 더하는 게 아니라 곱한다. "30% 할인 + 추가 10%"는 40%가 아니라 37%다.
 * 이 착각이 이 계산기의 존재 이유다.
 */
export function computeDiscount({ mode = 'rate', original, rate = 0, extraRate = 0, sale = 0, coupon = 0 }) {
  const base = Math.max(0, original || 0);

  let finalPrice;
  if (mode === 'price') {
    finalPrice = Math.min(Math.max(0, sale || 0), base);
  } else {
    const afterRate = base * (1 - (rate || 0) / 100) * (1 - (extraRate || 0) / 100);
    finalPrice = Math.max(0, Math.round(afterRate) - Math.max(0, coupon || 0));
  }
  finalPrice = Math.max(0, Math.round(finalPrice));

  const discountAmount = base - finalPrice;
  const effectiveRate = base > 0 ? discountAmount / base : 0;

  return {
    original: base,
    finalPrice,
    discountAmount,
    effectiveRate,
    // "40%인 줄 알았는데 실제로는 37%" 를 보여주기 위한 값
    naiveSum: ((rate || 0) + (extraRate || 0)) / 100,
  };
}

export default {
  slug: 'discount',
  category: '생활',
  title: '할인율 계산기 — 중복 할인·쿠폰 적용 최종 가격',
  h1: '할인율 계산기',
  summary:
    '정가와 할인율을 넣으면 최종 가격을 계산합니다. 중복 할인은 더하는 게 아니라 곱해진다는 점까지 눈으로 보여줍니다.',
  keywords: ['할인율 계산기', '중복할인 계산', '퍼센트 할인 계산', '쿠폰 적용 가격'],

  inputs: [
    {
      name: 'mode',
      label: '계산 방향',
      type: 'select',
      default: 'rate',
      options: [
        { value: 'rate', label: '할인율을 알 때 → 최종 가격' },
        { value: 'price', label: '판매가를 알 때 → 할인율' },
      ],
    },
    { name: 'original', label: '정가', type: 'number', unit: '원', default: 50_000, min: 0, step: 1_000 },
    { name: 'rate', label: '할인율', type: 'number', unit: '%', default: 30, min: 0, max: 100, step: 1, showWhen: { field: 'mode', values: ['rate'] } },
    {
      name: 'extraRate',
      label: '추가 할인율 (중복)',
      type: 'number',
      unit: '%',
      default: 0,
      min: 0,
      max: 100,
      step: 1,
      hint: '이미 할인된 가격에 다시 적용됩니다.',
      showWhen: { field: 'mode', values: ['rate'] },
    },
    {
      name: 'coupon',
      label: '정액 쿠폰',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 1_000,
      hint: '비율 할인을 적용한 뒤에 뺍니다.',
      showWhen: { field: 'mode', values: ['rate'] },
    },
    {
      name: 'sale',
      label: '판매가',
      showWhen: { field: 'mode', values: ['price'] },
      type: 'number',
      unit: '원',
      default: 35_000,
      min: 0,
      step: 1_000,
    },
  ],

  compute(v) {
    const r = computeDiscount(v);
    const hasDouble = (v.extraRate || 0) > 0 && v.mode === 'rate';

    return {
      ...r,
      headline: [
        { label: '최종 가격', value: r.finalPrice, unit: '원', primary: true },
        { label: '할인 금액', value: r.discountAmount, unit: '원' },
        { label: '실질 할인율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      steps: [
        { label: '정가', value: r.original },
        ...(v.mode === 'rate'
          ? [
              {
                label: `${v.rate}% 할인 적용`,
                value: Math.round(r.original * (1 - (v.rate || 0) / 100)),
                formula: `${comma(r.original)}원 × ${100 - (v.rate || 0)}%`,
              },
              ...(hasDouble
                ? [
                    {
                      label: `추가 ${v.extraRate}% 할인 적용`,
                      value: Math.round(r.original * (1 - (v.rate || 0) / 100) * (1 - v.extraRate / 100)),
                      formula: `이미 할인된 가격 × ${100 - v.extraRate}%`,
                      note: `단순히 더하면 ${Math.round(r.naiveSum * 100)}% 같지만, 실제로는 ${(r.effectiveRate * 100).toFixed(1)}%입니다. 두 번째 할인은 이미 깎인 가격에 붙기 때문입니다.`,
                    },
                  ]
                : []),
              ...((v.coupon || 0) > 0
                ? [{ label: '정액 쿠폰', value: -v.coupon, formula: '비율 할인 뒤에 차감' }]
                : []),
            ]
          : [{ label: '판매가', value: r.finalPrice }]),
        { label: '최종 가격', value: r.finalPrice, highlight: true },
        {
          label: '실질 할인율',
          value: r.effectiveRate,
          kind: 'percent',
          formula: `${comma(r.discountAmount)}원 ÷ ${comma(r.original)}원`,
          highlight: true,
        },
      ],
      notes: [
        '<strong>중복 할인은 곱셈입니다.</strong> 30% 할인 후 추가 10%는 40%가 아니라 37%입니다. 순서를 바꿔도 결과는 같습니다.',
        '정액 쿠폰은 보통 비율 할인을 적용한 뒤에 차감됩니다. 다만 쇼핑몰마다 순서가 다를 수 있으니 결제 화면에서 확인하세요.',
        '정액 쿠폰이 먼저 적용되면 최종 가격이 더 비싸집니다. 같은 조건이면 <strong>비율 할인을 먼저</strong> 받는 쪽이 유리합니다.',
      ],
    };
  },

  faq: [
    {
      q: '30% 할인에 추가 10% 쿠폰이면 40% 할인인가요?',
      a: '아닙니다. 37%입니다. 정가 10만원이면 먼저 30%를 깎아 7만원이 되고, 거기에 10%를 깎아 6만 3천원이 됩니다. 정가 대비 3만 7천원 할인이므로 37%입니다. 중복 할인은 더하는 게 아니라 곱합니다.',
    },
    {
      q: '쿠폰과 할인율 중 뭐가 먼저 적용되나요?',
      a: '대부분의 쇼핑몰은 비율 할인을 먼저 적용하고 정액 쿠폰을 나중에 뺍니다. 이 순서가 소비자에게 유리합니다. 반대로 쿠폰을 먼저 빼고 비율 할인을 적용하면 할인액이 줄어듭니다.',
    },
  ],

  related: ['vat', 'stock-average'],
};
