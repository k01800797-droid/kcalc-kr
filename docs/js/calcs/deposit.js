import { INTEREST_TAX } from '../data/rates.js?v=2026-12-07';
import { comma } from '../lib/money.js?v=2026-12-07';

/**
 * 예금·적금 만기 이자를 계산한다.
 *
 * 예금(거치식): 목돈을 한 번에 넣는다.
 *   단리   이자 = 원금 × 연이율 × 기간(년)
 *   월복리 이자 = 원금 × ((1 + 월이율)^개월 − 1)
 *
 * 적금(적립식): 매달 넣는다. 먼저 넣은 돈이 더 오래 이자를 받는다.
 *   단리   이자 = 월납입액 × 월이율 × n(n+1)/2
 *   월복리 이자 = Σ 월납입액 × ((1 + 월이율)^(남은개월) − 1)
 */
export function computeDeposit({
  type = 'deposit',
  amount,
  annualRate,
  months,
  compounding = 'simple',
  taxFree = false,
}) {
  const monthlyRate = annualRate / 12;
  const n = Math.max(1, Math.round(months));

  let principal;
  let interest;

  if (type === 'deposit') {
    principal = amount;
    interest =
      compounding === 'simple'
        ? amount * annualRate * (n / 12)
        : amount * (Math.pow(1 + monthlyRate, n) - 1);
  } else {
    principal = amount * n;
    if (compounding === 'simple') {
      interest = amount * monthlyRate * ((n * (n + 1)) / 2);
    } else {
      interest = 0;
      for (let k = 1; k <= n; k += 1) {
        // k번째 납입금은 (n − k + 1)개월 동안 이자를 받는다
        interest += amount * (Math.pow(1 + monthlyRate, n - k + 1) - 1);
      }
    }
  }

  interest = Math.round(interest);
  const tax = taxFree ? 0 : Math.round(interest * INTEREST_TAX.totalRate);
  const netInterest = interest - tax;

  return {
    principal,
    interest,
    tax,
    netInterest,
    maturityAmount: principal + netInterest,
    effectiveAnnualReturn: principal > 0 ? (netInterest / principal) * (12 / n) : 0,
  };
}

export default {
  slug: 'deposit',
  category: '금융',
  title: '예금·적금 이자 계산기 — 세후 실수령 이자와 만기금액',
  h1: '예금·적금 이자 계산기',
  summary:
    '예금과 적금의 만기 이자를 단리·월복리로 계산하고, 이자소득세 15.4%를 뗀 실제 손에 쥐는 금액을 보여줍니다.',
  keywords: ['예금 이자 계산기', '적금 계산기', '이자소득세 15.4%', '적금 만기 금액', '복리 계산기'],
  featured: true,

  inputs: [
    {
      name: 'type',
      label: '상품 종류',
      type: 'select',
      default: 'savings',
      options: [
        { value: 'savings', label: '적금 — 매달 넣는다' },
        { value: 'deposit', label: '예금 — 목돈을 한 번에 넣는다' },
      ],
    },
    {
      name: 'amount',
      label: '금액',
      type: 'number',
      unit: '원',
      default: 500_000,
      min: 0,
      step: 100_000,
      hint: '적금이면 월 납입액, 예금이면 예치 원금입니다.',
    },
    {
      name: 'annualRate',
      label: '연 이자율',
      type: 'number',
      unit: '%',
      default: 3.5,
      min: 0,
      max: 30,
      step: 0.1,
      scale: 0.01,
    },
    {
      name: 'months',
      label: '기간',
      type: 'number',
      unit: '개월',
      default: 12,
      min: 1,
      max: 120,
      step: 1,
    },
    {
      name: 'compounding',
      label: '이자 방식',
      type: 'select',
      default: 'simple',
      options: [
        { value: 'simple', label: '단리 (대부분의 은행 적금)' },
        { value: 'monthly', label: '월복리' },
      ],
    },
    {
      name: 'taxFree',
      label: '비과세 상품',
      type: 'checkbox',
      default: false,
      hint: 'ISA 비과세 한도, 청년우대형 등에 해당하면 체크하세요.',
    },
  ],

  compute(v) {
    const r = computeDeposit(v);

    return {
      ...r,
      headline: [
        { label: '만기 수령액', value: r.maturityAmount, unit: '원', primary: true },
        { label: '세후 이자', value: r.netInterest, unit: '원' },
        { label: '납입 원금', value: r.principal, unit: '원' },
        { label: '이자소득세', value: r.tax, unit: '원' },
      ],
      breakdown: {
        title: '만기에 받는 돈의 구성',
        segments: [
          { label: '납입 원금', value: r.principal },
          { label: '세후 이자', value: r.netInterest },
          { label: '이자소득세', value: r.tax },
        ],
      },
      steps: [
        {
          label: '납입 원금',
          value: r.principal,
          formula:
            v.type === 'savings'
              ? `월 ${comma(v.amount)}원 × ${v.months}개월`
              : `예치금 ${comma(v.amount)}원`,
        },
        {
          label: '세전 이자',
          value: r.interest,
          formula:
            v.type === 'savings'
              ? v.compounding === 'simple'
                ? `${comma(v.amount)}원 × 월이율 × ${v.months}×${v.months + 1}÷2`
                : '매 회차 납입금이 남은 개월만큼 복리로 불어난 합계'
              : v.compounding === 'simple'
                ? `${comma(v.amount)}원 × ${(v.annualRate * 100).toFixed(2)}% × ${v.months}÷12`
                : `${comma(v.amount)}원 × ((1+월이율)^${v.months} − 1)`,
          note:
            v.type === 'savings'
              ? '적금은 먼저 넣은 돈만 오래 이자를 받습니다. 그래서 "연 3.5% 적금"의 실제 수익률은 연 3.5%가 아니라 그 절반 정도입니다.'
              : undefined,
        },
        {
          label: '− 이자소득세',
          value: -r.tax,
          formula: v.taxFree ? '비과세 상품' : `이자 × 15.4% (소득세 14% + 지방소득세 1.4%)`,
          source: INTEREST_TAX,
        },
        { label: '세후 이자', value: r.netInterest, highlight: true },
        {
          label: '만기 수령액',
          value: r.maturityAmount,
          formula: '납입 원금 + 세후 이자',
          highlight: true,
        },
        {
          label: '원금 대비 실질 연수익률',
          value: r.effectiveAnnualReturn,
          kind: 'percent',
          formula: '세후 이자 ÷ 납입 원금을 연 단위로 환산',
          note:
            v.type === 'savings'
              ? '표시금리보다 낮은 게 정상입니다. 착시가 아니라 적금의 구조입니다.'
              : undefined,
        },
      ],
      notes: [
        '이자소득세 15.4%는 <strong>이자에만</strong> 붙습니다. 원금에는 세금이 없습니다.',
        '연간 금융소득(이자+배당)이 2,000만원을 넘으면 금융소득종합과세 대상이 되어 세율이 달라집니다.',
        '단리/월복리는 상품마다 다릅니다. 국내 은행 적금은 대부분 단리입니다.',
      ],
    };
  },

  faq: [
    {
      q: '연 3.5% 적금에 매달 50만원씩 1년 넣으면 이자가 21만원쯤 나와야 하는 것 아닌가요?',
      a: '아닙니다. 원금 600만원에 3.5%를 곱하면 21만원이지만, 실제로는 약 11만원입니다. 첫 달에 넣은 50만원만 12개월 이자를 받고, 마지막 달에 넣은 50만원은 1개월치만 받기 때문입니다. 적금의 표시금리는 "각 납입금에 적용되는 연이율"이지 "총 납입액에 대한 수익률"이 아닙니다.',
    },
    {
      q: '이자소득세 15.4%는 어떻게 구성되나요?',
      a: '소득세 14%와 그 소득세의 10%인 지방소득세 1.4%를 합한 것입니다. 은행이 이자를 줄 때 원천징수하므로 따로 신고할 필요가 없습니다.',
    },
    {
      q: '비과세 상품에는 뭐가 있나요?',
      a: 'ISA 계좌의 비과세 한도(서민형 400만원, 일반형 200만원), 청년우대형 주택청약종합저축, 비과세종합저축(만 65세 이상 등) 등이 있습니다.',
    },
  ],

  related: ['loan', 'salary'],
};
