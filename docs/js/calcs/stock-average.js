import { comma } from '../lib/money.js?v=204412d2dc';

/**
 * 주식 평단가·물타기 계산.
 *
 * 목표 평단가에 필요한 추가 매수 수량은 다음 식을 x에 대해 푼 것이다.
 *   (보유수량×보유평단 + x×현재가) ÷ (보유수량 + x) = 목표평단
 *   → x = 보유수량 × (목표평단 − 보유평단) ÷ (현재가 − 목표평단)
 *
 * 현재가보다 낮은 평단은 아무리 사도 만들 수 없다(분모가 0 이하가 된다).
 */
export function computeStockAverage({ heldQty, heldPrice, buyQty, buyPrice, targetAverage = 0 }) {
  const hq = Math.max(0, heldQty || 0);
  const hp = Math.max(0, heldPrice || 0);
  const bq = Math.max(0, buyQty || 0);
  const bp = Math.max(0, buyPrice || 0);

  const totalQty = hq + bq;
  const totalCost = hq * hp + bq * bp;
  const newAverage = totalQty > 0 ? Math.round((totalCost / totalQty) * 100) / 100 : 0;

  // 추가 매수 단가를 현재가로 본다
  const currentPrice = bp;
  const profit = Math.round(totalQty * (currentPrice - newAverage));
  const profitRate = newAverage > 0 ? (currentPrice - newAverage) / newAverage : 0;

  // 목표 평단가 달성에 필요한 수량
  let qtyForTarget = null;
  let targetImpossible = false;
  if (targetAverage > 0 && hq > 0) {
    const denom = currentPrice - targetAverage;
    const numer = hq * (targetAverage - hp);
    const x = denom !== 0 ? numer / denom : -1;
    if (x > 0 && Number.isFinite(x)) qtyForTarget = Math.ceil(x);
    else targetImpossible = true;
  }

  return {
    totalQty,
    totalCost,
    newAverage,
    currentPrice,
    evaluation: Math.round(totalQty * currentPrice),
    profit,
    profitRate,
    qtyForTarget,
    targetImpossible,
    costForTarget: qtyForTarget !== null ? Math.round(qtyForTarget * currentPrice) : 0,
  };
}

export default {
  slug: 'stock-average',
  category: '금융',
  title: '주식 평단가 계산기 — 물타기 후 평균단가와 목표 평단 역산',
  h1: '주식 평단가·물타기 계산기',
  summary:
    '보유 수량과 추가 매수 조건을 넣으면 평균단가와 평가손익을 계산합니다. 원하는 평단가를 맞추려면 몇 주를 더 사야 하는지도 역산해 줍니다.',
  keywords: ['평단가 계산기', '물타기 계산기', '주식 평균단가', '평단 낮추기', '주식 수익률 계산'],

  inputs: [
    { name: 'heldQty', label: '보유 수량', type: 'number', unit: '주', default: 100, min: 0, step: 1 },
    { name: 'heldPrice', label: '보유 평균단가', type: 'number', unit: '원', default: 10_000, min: 0, step: 100 },
    { name: 'buyQty', label: '추가 매수 수량', type: 'number', unit: '주', default: 100, min: 0, step: 1 },
    {
      name: 'buyPrice',
      label: '추가 매수 단가 (= 현재가)',
      type: 'number',
      unit: '원',
      default: 8_000,
      min: 0,
      step: 100,
    },
    {
      name: 'targetAverage',
      label: '목표 평단가 (역산용)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 100,
      hint: '0이면 계산하지 않습니다. 현재가보다 낮은 값은 달성할 수 없습니다.',
    },
  ],

  compute(v) {
    const r = computeStockAverage(v);

    return {
      ...r,
      headline: [
        { label: '매수 후 평균단가', value: r.newAverage, unit: '원', kind: 'decimal', primary: true },
        { label: '총 보유 수량', value: r.totalQty, unit: '주', kind: 'decimal' },
        { label: '평가손익', value: r.profit, unit: '원' },
        { label: '수익률', value: r.profitRate, unit: '%', kind: 'percent' },
      ],
      steps: [
        {
          label: '총 매입금액',
          value: r.totalCost,
          formula: `${comma(v.heldQty)}주 × ${comma(v.heldPrice)}원 + ${comma(v.buyQty)}주 × ${comma(v.buyPrice)}원`,
        },
        { label: '총 보유 수량', value: r.totalQty, kind: 'decimal', unit: '주' },
        {
          label: '평균단가',
          value: r.newAverage,
          kind: 'decimal',
          formula: '총 매입금액 ÷ 총 수량',
          highlight: true,
        },
        {
          label: '평가금액',
          value: r.evaluation,
          formula: `${comma(r.totalQty)}주 × 현재가 ${comma(r.currentPrice)}원`,
        },
        {
          label: '평가손익',
          value: r.profit,
          formula: '평가금액 − 총 매입금액',
          highlight: true,
        },
        ...(v.targetAverage > 0
          ? [
              {
                label: `목표 평단 ${comma(v.targetAverage)}원까지`,
                value: r.targetImpossible ? '달성 불가' : `${comma(r.qtyForTarget)}주 추가 매수`,
                kind: 'text',
                formula: r.targetImpossible
                  ? '현재가보다 낮은 평단은 아무리 사도 만들 수 없습니다'
                  : `보유수량 × (목표 − 보유평단) ÷ (현재가 − 목표)`,
                note: r.targetImpossible
                  ? undefined
                  : `필요 금액 약 ${comma(r.costForTarget)}원`,
                status: r.targetImpossible ? 'warn' : 'ok',
                highlight: true,
              },
            ]
          : []),
      ],
      notes: [
        '<strong>평단가는 현재가 아래로 절대 내려가지 않습니다.</strong> 아무리 많이 사도 현재가에 수렴할 뿐입니다. 목표 평단이 현재가보다 낮으면 달성 불가입니다.',
        '거래 수수료와 세금(증권거래세 등)은 반영하지 않았습니다. 실제 평단은 이보다 약간 높습니다.',
        '평단가를 낮추는 것 자체는 <strong>수익이 아닙니다.</strong> 손실 종목에 자금을 더 넣는 것이므로, 평단이 내려간다는 사실보다 그 종목을 더 살 이유가 있는지가 중요합니다.',
      ],
    };
  },

  faq: [
    {
      q: '물타기하면 손실이 줄어드나요?',
      a: '아닙니다. 평균단가는 내려가지만 <b>총 손실 금액은 그대로이거나 늘어납니다.</b> 100주를 만원에 사서 8천원이 됐다면 손실은 20만원인데, 100주를 더 사도 손실은 여전히 20만원입니다(추가분은 매수가와 현재가가 같으니 손익 0). 다만 주가가 회복될 때 원금 회복 지점이 낮아집니다.',
    },
    {
      q: '평단가를 현재가보다 낮게 만들 수 있나요?',
      a: '불가능합니다. 평균은 항상 구성 요소들 사이에 있으므로, 현재가로 아무리 많이 사도 평단은 현재가에 가까워질 뿐 그 아래로 내려가지 않습니다.',
    },
  ],

  related: ['deposit', 'discount'],
};
