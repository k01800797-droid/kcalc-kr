import { ACQUISITION_TAX } from '../data/rates.js?v=204412d2dc';
import { won, comma, percent } from '../lib/money.js?v=204412d2dc';

/**
 * 주택 유상취득 표준세율 (지방세법 제11조 제1항 제8호).
 *   6억 이하        : 1%
 *   6억 초과 9억 이하: (취득가액[억] × 2/3 − 3) %   ← 구간 경계에서 튀지 않게 만든 산식
 *   9억 초과        : 3%
 */
export function baseRate(price) {
  if (price <= ACQUISITION_TAX.tier1Limit) return ACQUISITION_TAX.tier1Rate;
  if (price > ACQUISITION_TAX.tier3Limit) return ACQUISITION_TAX.tier3Rate;
  const eok = price / 100_000_000;
  const ratePercent = (eok * 2) / 3 - 3;
  // 지방세법은 소수점 다섯째 자리에서 반올림하도록 정하고 있다.
  return Math.round((ratePercent / 100) * 1e5) / 1e5;
}

/** 다주택·조정대상지역 중과세율 */
export function effectiveRate(price, homes, regulated) {
  const h = ACQUISITION_TAX.heavyRates;
  if (homes >= 3) return regulated ? h.threeHomesRegulated : h.threeHomesNonRegulated;
  if (homes === 2) return regulated ? h.twoHomesRegulated : baseRate(price);
  return baseRate(price);
}

export function computeAcquisitionTax({ price, area, homes = 1, regulated = false }) {
  const rate = effectiveRate(price, homes, regulated);
  const isHeavy = rate >= 0.08;
  const acquisitionTax = won(price * rate);

  // 지방교육세: 표준세율 × 1/2 × 20% (= 취득세액의 10%). 중과세율 적용 시에는 0.4%.
  const localEducationTax = isHeavy ? won(price * 0.004) : won(acquisitionTax * ACQUISITION_TAX.localEducationFactor);

  // 농어촌특별세: 전용 85㎡ 초과에만 부과. 중과 시 세율이 올라간다.
  const ruralRate = !(area > ACQUISITION_TAX.exemptAreaSqm)
    ? 0
    : rate >= 0.12
      ? 0.01
      : rate >= 0.08
        ? 0.006
        : ACQUISITION_TAX.ruralTaxRate;
  const ruralTax = won(price * ruralRate);

  return {
    rate,
    isHeavy,
    acquisitionTax,
    localEducationTax,
    ruralTax,
    ruralRate,
    total: acquisitionTax + localEducationTax + ruralTax,
    effectiveTotalRate: price > 0 ? (acquisitionTax + localEducationTax + ruralTax) / price : 0,
  };
}

export default {
  slug: 'acquisition-tax',
  category: '부동산',
  title: '부동산 취득세 계산기 2026 — 주택 취득세·지방교육세·농특세',
  h1: '부동산 취득세 계산기',
  summary:
    '집을 살 때 내는 취득세와 함께 붙는 지방교육세·농어촌특별세를 한 번에 계산합니다. 6억~9억 구간의 까다로운 산식과 다주택 중과까지 반영했습니다.',
  keywords: ['취득세 계산기', '주택 취득세율', '취득세 6억 9억', '다주택 취득세 중과', '농어촌특별세'],
  featured: true,

  inputs: [
    {
      name: 'price',
      label: '취득가액',
      type: 'number',
      unit: '원',
      default: 700_000_000,
      min: 0,
      step: 10_000_000,
    },
    {
      name: 'area',
      label: '전용면적',
      type: 'number',
      unit: '㎡',
      default: 84,
      min: 0,
      step: 1,
      hint: '85㎡를 넘으면 농어촌특별세가 붙습니다. 84㎡(국민평형)는 면제입니다.',
    },
    {
      name: 'homes',
      label: '취득 후 주택 수',
      type: 'select',
      default: 1,
      options: [
        { value: 1, label: '1주택' },
        { value: 2, label: '2주택' },
        { value: 3, label: '3주택 이상' },
      ],
    },
    {
      name: 'regulated',
      label: '조정대상지역',
      type: 'checkbox',
      default: false,
      hint: '조정대상지역이면 2주택부터 중과세율이 적용됩니다.',
    },
  ],

  compute(v) {
    const r = computeAcquisitionTax(v);
    const eok = v.price / 100_000_000;

    return {
      ...r,
      headline: [
        { label: '총 납부액', value: r.total, unit: '원', primary: true },
        { label: '취득세', value: r.acquisitionTax, unit: '원' },
        { label: '적용 세율', value: r.rate, unit: '%', kind: 'percent' },
        { label: '취득가 대비 총부담률', value: r.effectiveTotalRate, unit: '%', kind: 'percent' },
      ],
      breakdown: {
        title: '납부할 세금의 구성',
        segments: [
          { label: '취득세', value: r.acquisitionTax },
          { label: '지방교육세', value: r.localEducationTax },
          { label: '농어촌특별세', value: r.ruralTax },
        ],
      },
      steps: [
        {
          label: '적용 세율',
          value: percent(r.rate, 3),
          kind: 'text',
          formula: r.isHeavy
            ? `${v.homes >= 3 ? '3주택 이상' : '2주택'}${v.regulated ? ' · 조정대상지역' : ''} 중과세율`
            : v.price <= ACQUISITION_TAX.tier1Limit
              ? '6억원 이하 → 1%'
              : v.price > ACQUISITION_TAX.tier3Limit
                ? '9억원 초과 → 3%'
                : `(${eok.toFixed(2)} × 2/3 − 3)% = ${percent(r.rate, 3)}`,
          note:
            !r.isHeavy && v.price > ACQUISITION_TAX.tier1Limit && v.price <= ACQUISITION_TAX.tier3Limit
              ? '6억~9억 구간은 고정 세율이 아니라 취득가액에 따라 1%에서 3%까지 매끄럽게 올라갑니다.'
              : undefined,
          source: ACQUISITION_TAX,
          highlight: true,
        },
        {
          label: '취득세',
          value: r.acquisitionTax,
          formula: `${comma(v.price)}원 × ${percent(r.rate, 3)}`,
        },
        {
          label: '지방교육세',
          value: r.localEducationTax,
          formula: r.isHeavy ? `${comma(v.price)}원 × 0.4%` : '취득세액 × 10% (표준세율 × 1/2 × 20%)',
        },
        {
          label: '농어촌특별세',
          value: r.ruralTax,
          formula:
            r.ruralRate > 0
              ? `${comma(v.price)}원 × ${percent(r.ruralRate, 2)} (전용 ${v.area}㎡ > 85㎡)`
              : `전용 ${v.area}㎡ ≤ 85㎡ → 비과세`,
        },
        {
          label: '총 납부액',
          value: r.total,
          formula: '취득세 + 지방교육세 + 농어촌특별세',
          highlight: true,
        },
      ],
      notes: [
        '<strong>생애최초 주택 구입</strong>이면 취득가 12억원 이하일 때 최대 200만원까지 취득세가 감면됩니다. 이 계산기에는 반영되어 있지 않으니 해당된다면 그만큼 빼세요.',
        '취득세는 잔금 지급일(또는 등기일 중 빠른 날)로부터 <strong>60일 이내</strong>에 신고·납부해야 합니다. 늦으면 신고불성실 가산세 20%가 붙습니다.',
        '상속·증여로 취득하면 세율이 다릅니다(상속 2.8%, 증여 3.5%). 이 계산기는 매매(유상승계) 기준입니다.',
        '오피스텔은 주택이 아닌 건축물로 보아 4.6%(취득세 4% + 지방교육세 0.4% + 농특세 0.2%)가 적용됩니다.',
      ],
    };
  },

  faq: [
    {
      q: '6억원과 6억 100만원의 취득세가 크게 차이 나나요?',
      a: '아니요. 예전에는 6억을 넘는 순간 세율이 1%에서 2%로 뛰어 "1원 차이로 수백만원"이 발생했지만, 2020년부터 6억~9억 구간은 (취득가액[억] × 2/3 − 3)% 산식으로 바뀌어 매끄럽게 올라갑니다. 6억원은 1%, 6억 100만원은 약 1.001%입니다.',
    },
    {
      q: '농어촌특별세는 왜 붙나요?',
      a: '전용면적 85㎡를 넘는 주택에만 취득가액의 0.2%가 부과됩니다. 국민주택 규모(85㎡ 이하)는 면제이므로, 84㎡ 아파트를 사면 내지 않습니다.',
    },
    {
      q: '조정대상지역이면 무조건 중과인가요?',
      a: '1주택자는 조정대상지역이어도 일반세율(1~3%)입니다. 조정대상지역에서 2주택이 되면 8%, 3주택 이상이면 12%가 적용됩니다. 비조정지역은 3주택부터 8%입니다.',
    },
  ],

  related: ['loan', 'jeonse', 'gift-tax', 'pyeong'],
};
