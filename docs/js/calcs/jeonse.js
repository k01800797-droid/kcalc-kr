import { won, comma } from '../lib/money.js?v=204412d2dc';

/** 월세 → 보증금 역산: 월세 × 12 ÷ 전환율 */
export function toDeposit(monthlyRent, conversionRate) {
  if (!(conversionRate > 0)) return 0;
  return (monthlyRent * 12) / conversionRate;
}

/**
 * 전월세 전환 (주택임대차보호법 제7조의2).
 * 월세 = (줄이는 보증금) × 전환율 ÷ 12
 */
export function computeJeonse({ deposit, newDeposit, conversionRate }) {
  const convertedAmount = Math.max(0, deposit - newDeposit);
  const monthlyRent = won((convertedAmount * conversionRate) / 12);
  return {
    convertedAmount,
    monthlyRent,
    annualRent: monthlyRent * 12,
    newDeposit: Math.min(newDeposit, deposit),
  };
}

export default {
  slug: 'jeonse',
  category: '부동산',
  title: '전월세 전환 계산기 — 전세를 월세로 바꾸면 월세가 얼마?',
  h1: '전월세 전환 계산기',
  summary:
    '전세 보증금을 낮추고 월세로 돌릴 때 월세가 얼마가 되는지 계산합니다. 법이 정한 전환율 상한을 넘는지도 함께 판정합니다.',
  keywords: ['전월세 전환율 계산기', '전세 월세 전환', '반전세 계산', '전환율 상한'],

  toDeposit,

  inputs: [
    {
      name: 'deposit',
      label: '기존 전세 보증금',
      type: 'number',
      unit: '원',
      default: 300_000_000,
      min: 0,
      step: 10_000_000,
    },
    {
      name: 'newDeposit',
      label: '바꿀 보증금',
      type: 'number',
      unit: '원',
      default: 100_000_000,
      min: 0,
      step: 10_000_000,
      hint: '0을 넣으면 순수 월세로 전환됩니다.',
    },
    {
      name: 'conversionRate',
      label: '전월세 전환율',
      type: 'number',
      unit: '%',
      default: 5.5,
      min: 0,
      max: 20,
      step: 0.1,
      scale: 0.01,
      hint: '계약 시 협의한 전환율입니다.',
    },
  ],

  compute(v) {
    const r = computeJeonse(v);

    return {
      ...r,
      headline: [
        { label: '월세', value: r.monthlyRent, unit: '원', primary: true },
        { label: '보증금', value: r.newDeposit, unit: '원' },
        { label: '연간 월세 총액', value: r.annualRent, unit: '원' },
      ],
      steps: [
        {
          label: '월세로 돌리는 보증금',
          value: r.convertedAmount,
          formula: `${comma(v.deposit)}원 − ${comma(v.newDeposit)}원`,
        },
        {
          label: '연간 환산액',
          value: won(r.convertedAmount * v.conversionRate),
          formula: `${comma(r.convertedAmount)}원 × ${(v.conversionRate * 100).toFixed(2)}%`,
        },
        {
          label: '월세',
          value: r.monthlyRent,
          formula: '연간 환산액 ÷ 12개월',
          highlight: true,
        },
      ],
      notes: [
        '주택임대차보호법상 <strong>전환율 상한</strong>은 "기준금리 + 2%"와 "연 10%" 중 낮은 쪽입니다. 이 상한은 <strong>기존 계약을 갱신하며 전세를 월세로 바꿀 때</strong> 적용되고, 신규 계약에는 강제되지 않습니다.',
        '보증금을 줄이면 목돈이 생기지만 매달 나가는 돈이 늘어납니다. 그 목돈을 굴려 얻는 수익률이 전환율보다 낮다면 전세를 유지하는 쪽이 유리합니다.',
        '월세는 세액공제 대상입니다. 총급여 8,000만원 이하 무주택 근로자는 월세액의 15~17%를 세액공제받을 수 있습니다.',
      ],
    };
  },

  faq: [
    {
      q: '전월세 전환율이 뭔가요?',
      a: '보증금을 월세로 바꿀 때 적용하는 연이율입니다. 전환율 5.5%로 보증금 1억원을 월세로 돌리면 연 550만원, 월 458,333원이 됩니다.',
    },
    {
      q: '집주인이 전환율 8%를 요구하는데 합법인가요?',
      a: '갱신 계약이라면 법정 상한(기준금리+2%와 10% 중 낮은 값)을 넘을 수 없습니다. 신규 계약이라면 법적 강제력은 없지만, 시세보다 높은 전환율은 세입자에게 불리하니 협상 근거로 삼으세요.',
    },
    {
      q: '전세와 월세 중 뭐가 유리한가요?',
      a: '전환율과 내가 그 목돈으로 얻을 수 있는 수익률을 비교하면 됩니다. 전환율 5.5%인데 목돈을 연 3.5% 예금에 넣는다면, 매년 보증금의 2%만큼 손해입니다. 반대로 전환율보다 높은 수익을 낼 수 있다면 월세가 낫습니다.',
    },
  ],

  related: ['loan', 'acquisition-tax', 'pyeong'],
};
