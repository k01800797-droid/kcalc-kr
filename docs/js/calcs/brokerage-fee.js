import { BROKERAGE_FEE as FEE } from '../data/rates.js?v=e0bbaf6405';
import { comma, percent } from '../lib/money.js?v=e0bbaf6405';

/** 5천만원 → "5천만원", 200,000,000 → "2억원" 처럼 구간 이름을 만든다. */
function wonLabel(n) {
  if (n === FEE.smallDealLimit) return '5천만원';
  if (n % 100_000_000 === 0) return `${n / 100_000_000}억원`;
  return `${comma(n)}원`;
}

function tierLabel(table, index) {
  const from = index === 0 ? 0 : table[index - 1].upTo;
  if (index === 0) return `${wonLabel(table[0].upTo)} 미만`;
  if (table[index].upTo === Infinity) return `${wonLabel(from)} 이상`;
  return `${wonLabel(from)} 이상 ~ ${wonLabel(table[index].upTo)} 미만`;
}

/**
 * 월세 거래금액 (공인중개사법 시행규칙 제20조 제5항)
 *   보증금 + 월세 × 100
 *   다만 그 합이 5천만원 미만이면 보증금 + 월세 × 70 으로 다시 계산한다.
 */
export function dealAmountOf({ dealType, price = 0, deposit = 0, monthlyRent = 0 }) {
  if (dealType !== 'monthly') return Math.max(0, price);

  const d = Math.max(0, deposit);
  const r = Math.max(0, monthlyRent);
  const hundred = d + r * FEE.monthlyRentMultiplier;
  return hundred < FEE.smallDealLimit ? d + r * FEE.monthlyRentSmallMultiplier : hundred;
}

/** 거래금액이 속하는 구간을 찾는다. */
export function findTier(dealType, amount) {
  const table = dealType === 'sale' ? FEE.sale : FEE.lease;
  const index = table.findIndex((t) => amount < t.upTo);
  const i = index === -1 ? table.length - 1 : index;
  return { tier: table[i], index: i, table, label: tierLabel(table, i) };
}

/**
 * 주택 중개보수.
 * 중개보수는 거래금액 × 상한요율을 넘을 수 없고, 앞 구간에는 한도액이 따로 있다.
 * 협의 요율을 넣으면 그 요율을 쓰되 상한을 넘지 못한다. 부가세는 중개보수에 별도로 붙는다.
 */
export function computeBrokerageFee({
  dealType = 'sale',
  price = 0,
  deposit = 0,
  monthlyRent = 0,
  vatType = 'general',
  feeRatePct = 0,
}) {
  const amount = dealAmountOf({ dealType, price, deposit, monthlyRent });
  const { tier, index, label } = findTier(dealType, amount);

  const capFee = Math.floor(
    tier.cap === null ? amount * tier.rate : Math.min(amount * tier.rate, tier.cap),
  );

  const requested = Math.max(0, feeRatePct) / 100;
  const negotiated = requested > 0 && requested < tier.rate;
  const appliedRate = negotiated ? requested : tier.rate;
  const fee = Math.floor(tier.cap === null ? amount * appliedRate : Math.min(amount * appliedRate, tier.cap));

  const vatRate = FEE.vat[vatType] ?? 0;
  const vat = Math.floor(fee * vatRate);

  return {
    amount,
    tier,
    tierIndex: index,
    tierLabel: label,
    capFee,
    capRate: tier.rate,
    capAmount: tier.cap,
    appliedRate,
    negotiated,
    requestedRatePct: Math.max(0, feeRatePct),
    fee,
    vatRate,
    vat,
    total: fee + vat,
    savedByNegotiation: Math.max(0, capFee - fee),
  };
}

export default {
  slug: 'brokerage-fee',
  category: '부동산',
  title: '부동산 중개수수료(복비) 계산기 2026 — 매매·전세·월세 상한요율',
  h1: '부동산 중개수수료(복비) 계산기',
  summary:
    '공인중개사법 시행규칙 상한요율로 주택 매매·전세·월세 중개보수를 계산합니다. 월세는 법이 정한 방식으로 거래금액을 환산하고, 중개사 과세유형에 따른 부가세까지 더해 실제 지급액을 보여줍니다.',
  keywords: [
    '부동산 중개수수료 계산기',
    '복비 계산기',
    '중개보수 상한요율',
    '전세 복비',
    '월세 중개수수료',
  ],

  inputs: [
    {
      name: 'dealType',
      label: '거래 종류',
      type: 'select',
      default: 'sale',
      options: [
        { value: 'sale', label: '매매·교환' },
        { value: 'jeonse', label: '전세(임대차)' },
        { value: 'monthly', label: '월세(보증금 + 월세)' },
      ],
    },
    {
      name: 'price',
      label: '거래금액 (매매가·전세보증금)',
      type: 'number',
      unit: '원',
      default: 500_000_000,
      min: 0,
      step: 10_000_000,
      showWhen: { field: 'dealType', values: ['sale', 'jeonse'] },
      hint: '교환은 둘 중 가격이 큰 중개대상물의 가격으로 계산합니다.',
    },
    {
      name: 'deposit',
      label: '월세 보증금',
      type: 'number',
      unit: '원',
      default: 100_000_000,
      min: 0,
      step: 10_000_000,
      showWhen: { field: 'dealType', values: ['monthly'] },
    },
    {
      name: 'monthlyRent',
      label: '월세',
      type: 'number',
      unit: '원',
      default: 500_000,
      min: 0,
      step: 10_000,
      showWhen: { field: 'dealType', values: ['monthly'] },
    },
    {
      name: 'vatType',
      label: '중개사 과세유형',
      type: 'select',
      default: 'general',
      options: [
        { value: 'general', label: '일반과세자 — 부가세 10%' },
        { value: 'simplified', label: '간이과세자 — 부가세 4%' },
        { value: 'none', label: '부가세 없음 — 면세·미적용 0%' },
      ],
      hint: '중개보수에 부가세는 별도입니다. 계산서·현금영수증에 부가세가 따로 찍힙니다.',
    },
    {
      name: 'feeRatePct',
      label: '협의한 중개보수 요율',
      type: 'number',
      unit: '%',
      default: 0,
      min: 0,
      max: 10,
      step: 0.1,
      advanced: true,
      hint: '0이면 상한요율 그대로. 상한보다 낮게 협의했다면 그 요율을 넣으세요. 상한을 넘겨도 상한까지만 계산됩니다.',
    },
  ],

  compute(v) {
    const r = computeBrokerageFee(v);
    const isMonthly = v.dealType === 'monthly';
    const dealLabel = v.dealType === 'sale' ? '매매·교환' : v.dealType === 'jeonse' ? '임대차' : '임대차(월세)';

    const headline = [
      { label: '중개보수 (상한, 부가세 별도)', value: r.fee, unit: '원', primary: true },
      { label: '부가세', value: r.vat, unit: '원' },
      { label: '총 지급액', value: r.total, unit: '원' },
      {
        label: '적용 상한요율',
        value: `${parseFloat((r.capRate * 100).toFixed(3))}%`,
        kind: 'text',
      },
    ];

    const steps = [];

    if (isMonthly) {
      const hundred = Math.max(0, v.deposit) + Math.max(0, v.monthlyRent) * FEE.monthlyRentMultiplier;
      steps.push({
        label: '월세 거래금액 환산',
        value: r.amount,
        section: '거래금액',
        formula: `${comma(v.deposit)}원 + ${comma(v.monthlyRent)}원 × ${FEE.monthlyRentMultiplier} = ${comma(hundred)}원`,
        note:
          hundred < FEE.smallDealLimit
            ? `합산액이 ${comma(FEE.smallDealLimit)}원 미만이라 보증금 + 월세 × ${FEE.monthlyRentSmallMultiplier} 로 다시 계산했습니다.`
            : `합산액이 ${comma(FEE.smallDealLimit)}원 이상이라 월세 × ${FEE.monthlyRentMultiplier} 를 적용했습니다.`,
        source: FEE,
        highlight: true,
      });
      if (hundred < FEE.smallDealLimit) {
        steps.push({
          label: '5천만원 미만 특례 적용',
          value: r.amount,
          section: '거래금액',
          formula: `${comma(v.deposit)}원 + ${comma(v.monthlyRent)}원 × ${FEE.monthlyRentSmallMultiplier}`,
          note: '거래금액이 5천만원 미만이면 월세에 70을 곱합니다(시행규칙 제20조 제5항).',
        });
      }
    } else {
      steps.push({
        label: '거래금액',
        value: r.amount,
        section: '거래금액',
        formula: v.dealType === 'sale' ? '매매가(교환은 둘 중 큰 가격)' : '전세보증금',
        source: FEE,
      });
    }

    steps.push(
      {
        label: `상한요율 구간 — ${r.tierLabel}`,
        value: `${percent(r.capRate)}`,
        kind: 'text',
        section: '상한요율',
        formula: `${dealLabel} ${comma(r.amount)}원 구간`,
        note:
          r.capAmount === null
            ? '이 구간에는 한도액이 따로 없어 상한요율까지만 적용됩니다.'
            : `이 구간은 한도액 ${comma(r.capAmount)}원이 있어, 요율로 계산한 금액이 한도를 넘으면 한도액까지만 받을 수 있습니다.`,
        source: FEE,
      },
      {
        label: '상한요율로 계산한 중개보수',
        value: r.capFee,
        section: '상한요율',
        formula:
          r.capAmount === null
            ? `${comma(r.amount)}원 × ${percent(r.capRate)}`
            : `min(${comma(r.amount)}원 × ${percent(r.capRate)}, 한도 ${comma(r.capAmount)}원)`,
        highlight: true,
      },
    );

    if (r.negotiated) {
      steps.push({
        label: '협의 요율 반영',
        value: r.fee,
        section: '상한요율',
        formula: `${comma(r.amount)}원 × ${percent(r.appliedRate)}`,
        note: `상한 ${percent(r.capRate)}보다 낮게 협의해 ${comma(r.savedByNegotiation)}원 줄었습니다.`,
      });
    } else if (r.requestedRatePct > 0) {
      steps.push({
        label: '협의 요율은 상한 초과',
        value: r.fee,
        section: '상한요율',
        formula: `${percent(r.requestedRatePct / 100)} 요청 → 상한 ${percent(r.capRate)} 적용`,
        note: '상한요율을 넘는 중개보수는 받을 수 없습니다. 상한으로 계산했습니다.',
      });
    }

    steps.push({
      label: `부가세 (${v.vatType === 'general' ? '일반과세 10%' : v.vatType === 'simplified' ? '간이과세 4%' : '없음'})`,
      value: r.vat,
      section: '부가세와 총액',
      formula:
        r.vatRate > 0 ? `${comma(r.fee)}원 × ${percent(r.vatRate)}` : '부가세 미적용',
      note:
        r.vatRate > 0
          ? '중개보수에 대한 부가가치세는 별도입니다. 중개사가 일반과세자면 10%, 간이과세자면 4%가 붙습니다.'
          : '부가세를 받지 않는 경우입니다.',
      source: FEE,
    });

    steps.push({
      label: '총 지급액',
      value: r.total,
      section: '부가세와 총액',
      formula: `중개보수 ${comma(r.fee)}원 + 부가세 ${comma(r.vat)}원`,
      highlight: true,
    });

    return {
      ...r,
      headline,
      breakdown: {
        title: '중개보수와 부가세',
        segments: [
          { label: '중개보수', value: r.fee },
          { label: '부가세', value: r.vat },
        ],
      },
      steps,
      notes: [
        '상한요율은 <strong>받을 수 있는 최대치</strong>입니다. 실제 중개보수는 이 안에서 의뢰인과 중개사가 협의해 정합니다. 요율을 낮춰 계약하는 것이 위법은 아닙니다.',
        '매매에서는 <strong>매도인과 매수인이 각각</strong> 자기 의뢰분의 중개보수를 냅니다. 양쪽을 합치면 이 계산 결과의 두 배가 될 수 있습니다.',
        '부가세는 중개보수에 <strong>별도로</strong> 붙습니다. 중개사가 일반과세자인지 간이과세자인지에 따라 10%·4%·0%로 갈립니다.',
        '오피스텔(전용 85㎡ 이하·설비 갖춤)은 매매 0.5%·임대 0.4%, 그 밖의 상가·토지는 0.9% 안에서 협의합니다. 이 계산기는 <strong>주택</strong> 기준입니다.',
        '건축물에서 주택 면적이 절반 이상이면 주택 요율, 절반 미만이면 주택 외 요율을 적용합니다(시행규칙 제20조 제6항).',
      ],
    };
  },

  faq: [
    {
      q: '복비 상한을 넘겨 달라고 하면 어떻게 되나요?',
      a: '초과분은 받을 수 없습니다. 공인중개사법 시행규칙 별표의 상한요율·한도액을 넘는 중개보수를 받는 것은 같은 법 제33조 제1항 제3호가 금지하는 행위이고, 이를 어기면 제49조 제1항 제10호에 따라 1년 이하의 징역 또는 1천만원 이하의 벌금에 처해집니다(2026년 12월 27일 현행). 상한을 넘겨 요구받았다면 그 금액을 근거로 이의를 제기할 수 있습니다.',
    },
    {
      q: '월세 중개수수료는 왜 보증금 + 월세 × 100으로 계산하나요?',
      a: '법이 월세를 전세로 환산해 거래금액을 정하도록 했기 때문입니다(시행규칙 제20조 제5항). 다만 이렇게 합친 금액이 5천만원 미만이면 월세에 70을 곱합니다. 보증금 1억, 월세 50만원이면 거래금액은 1억 5,000만원입니다.',
    },
    {
      q: '중개보수에 부가세가 원래 붙나요?',
      a: '중개 용역은 과세 대상이라 부가세가 별도로 붙습니다. 일반과세자는 10%, 간이과세자는 4%입니다. 다만 간이과세자 중 일정 요건을 갖춘 경우나 부가세를 받지 않기로 한 경우에는 붙지 않을 수 있어, 계약 전에 확인하는 편이 좋습니다.',
    },
    {
      q: '매도인과 매수인이 각각 내나요?',
      a: '원칙적으로 각자 자기 의뢰분의 중개보수를 부담합니다. 그래서 같은 거래에서 중개보수가 양쪽에 각각 발생하고, 총액은 한쪽 기준 계산의 두 배가 될 수 있습니다. 누가 얼마를 부담할지는 계약 전에 정해 두세요.',
    },
  ],

  related: ['jeonse', 'acquisition-tax', 'property-tax'],
};
