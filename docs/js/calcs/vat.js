import { comma } from '../lib/money.js?v=2026-12-07';

/** 부가가치세율 10% (부가가치세법 제30조) */
const VAT_RATE = 0.1;

const VAT_LAW = {
  source: 'https://www.law.go.kr/법령/부가가치세법/제30조',
  sourceLabel: '부가가치세법 제30조(세율)',
  asOf: '현행',
};

/**
 * 부가가치세 계산.
 *
 * 합계금액에서 역산할 때 supply = round(total / 1.1) 로 구하고
 * vat = total − supply 로 잡는다. 각각 반올림하면 합이 합계와 어긋난다.
 */
export function computeVat({ mode = 'supply', amount }) {
  const n = Math.max(0, Math.round(amount || 0));

  if (mode === 'total') {
    const supply = Math.round(n / (1 + VAT_RATE));
    return { supply, vat: n - supply, total: n, rate: VAT_RATE };
  }

  const vat = Math.round(n * VAT_RATE);
  return { supply: n, vat, total: n + vat, rate: VAT_RATE };
}

export default {
  slug: 'vat',
  category: '세금',
  title: '부가세 계산기 — 공급가액·부가가치세·합계금액 상호 변환',
  h1: '부가세 계산기',
  summary:
    '공급가액에서 부가세를 더하거나, 합계금액에서 공급가액을 역산합니다. 반올림 때문에 합이 어긋나지 않도록 처리했습니다.',
  keywords: ['부가세 계산기', '부가가치세 계산', '공급가액 역산', '부가세 포함 금액', 'VAT 계산'],
  featured: true,

  inputs: [
    {
      name: 'mode',
      label: '계산 방향',
      type: 'select',
      default: 'supply',
      options: [
        { value: 'supply', label: '공급가액 → 부가세 포함 합계' },
        { value: 'total', label: '합계금액 → 공급가액 역산' },
      ],
    },
    {
      name: 'amount',
      label: '금액',
      type: 'number',
      unit: '원',
      default: 1_000_000,
      min: 0,
      step: 10_000,
      hint: '위에서 고른 방향에 맞는 금액을 넣으세요.',
    },
  ],

  compute(v) {
    const r = computeVat(v);

    return {
      ...r,
      headline: [
        {
          label: v.mode === 'total' ? '공급가액' : '부가세 포함 합계',
          value: v.mode === 'total' ? r.supply : r.total,
          unit: '원',
          primary: true,
        },
        { label: '공급가액', value: r.supply, unit: '원' },
        { label: '부가가치세', value: r.vat, unit: '원' },
        { label: '합계금액', value: r.total, unit: '원' },
      ],
      steps: [
        {
          label: '공급가액',
          value: r.supply,
          formula: v.mode === 'total' ? `${comma(r.total)}원 ÷ 1.1` : '입력값',
        },
        {
          label: '부가가치세',
          value: r.vat,
          formula: v.mode === 'total' ? '합계금액 − 공급가액' : '공급가액 × 10%',
          source: VAT_LAW,
        },
        { label: '합계금액', value: r.total, formula: '공급가액 + 부가세', highlight: true },
      ],
      notes: [
        '역산할 때 <strong>합계 ÷ 1.1</strong>로 공급가액을 구하고, 부가세는 <strong>합계 − 공급가액</strong>으로 잡습니다. 각각 따로 반올림하면 두 금액의 합이 합계와 1원씩 어긋납니다.',
        '<strong>간이과세자</strong>는 업종별 부가가치율(15~40%)을 곱한 뒤 10%를 적용하므로 이 계산과 다릅니다. 일반과세자 기준입니다.',
        '면세 대상(기초식료품·의료·교육·도서 등)에는 부가세가 붙지 않습니다.',
        '신고 일정 — 법인은 1·4·7·10월(연 4회), 개인 일반과세자는 <strong>1월·7월 확정신고</strong>와 <strong>4월·10월 예정고지</strong>입니다.',
      ],
    };
  },

  faq: [
    {
      q: '11만원짜리 물건의 부가세는 얼마인가요?',
      a: '1만원입니다. 부가세는 공급가액의 10%이므로, 합계 11만원 = 공급가액 10만원 + 부가세 1만원입니다. 흔한 실수가 11만원의 10%인 1만 1천원으로 계산하는 것인데, 그러면 공급가액이 9만 9천원이 되어 맞지 않습니다. 합계에서 역산할 때는 <b>1.1로 나눠야</b> 합니다.',
    },
    {
      q: '공급가액과 합계금액을 각각 반올림하면 왜 안 되나요?',
      a: '합계 1만원을 예로 들면 공급가액은 9,090.9원, 부가세는 909.09원입니다. 각각 반올림하면 9,091 + 909 = 10,000으로 맞지만, 금액에 따라 9,091 + 910 = 10,001처럼 1원이 어긋날 수 있습니다. 그래서 공급가액만 반올림하고 부가세는 차액으로 잡는 것이 안전합니다.',
    },
    {
      q: '부가세는 언제 신고하나요?',
      a: '개인 일반과세자는 1월(2기 확정)과 7월(1기 확정)에 신고하고, 4월과 10월에는 직전 과세기간 납부세액의 절반을 예정고지로 냅니다. 법인은 연 4회 모두 신고합니다.',
    },
  ],

  related: ['discount', 'salary'],
};
