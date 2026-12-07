import { CAR_TAX } from '../data/rates.js?v=204412d2dc';
import { won, comma } from '../lib/money.js?v=204412d2dc';

/**
 * 자동차세 (지방세법 제127조).
 *
 * 승용차는 "배기량 × 해당 구간 cc당 세액"이다. 소득세처럼 누진이 아니라
 * 구간 단가를 배기량 전체에 곱한다. 1,999cc 비영업용 = 1,999 × 200원.
 */
export function computeCarTax({ cc, business = false, carAge = 1, prepay = 'none', electric = false }) {
  // 1. 연세액
  let annualTax;
  if (electric) {
    annualTax = business ? CAR_TAX.electricFlat.business : CAR_TAX.electricFlat.personal;
  } else {
    const table = business ? CAR_TAX.businessRates : CAR_TAX.personalRates;
    const perCc = table.find((b) => cc <= b.upTo).perCc;
    annualTax = won(cc * perCc);
  }

  // 2. 차령 경감 — 비영업용 승용차만. 3년차부터 5%p씩, 최대 50%.
  const age = Math.max(1, Math.floor(carAge));
  const discountYears = Math.max(0, Math.min(age, 12) - 2);
  const ageDiscountRate = business
    ? 0
    : Math.min(discountYears * CAR_TAX.ageDiscountPerYear, CAR_TAX.ageDiscountMax);
  const baseTax = won(annualTax * (1 - ageDiscountRate));

  // 3. 지방교육세 — 자동차세의 30%. 실무상 비영업용 승용차에만 부과된다.
  const localEducationTax = business ? 0 : won(baseTax * CAR_TAX.localEducationRate);
  const total = baseTax + localEducationTax;

  // 4. 연납 공제 — 5%를 잔여기간에 일할 적용
  const period = CAR_TAX.prepayPeriods.find((p) => p.key === prepay) ?? CAR_TAX.prepayPeriods[0];
  const prepayDiscount = won((baseTax * period.days * CAR_TAX.prepayRate) / 365);
  const prepayTax = baseTax - prepayDiscount;
  const prepayEducationTax = business ? 0 : won(prepayTax * CAR_TAX.localEducationRate);

  return {
    annualTax,
    ageDiscountRate,
    baseTax,
    localEducationTax,
    total,
    period,
    prepayDiscount,
    prepayTax,
    prepayTotal: prepayTax + prepayEducationTax,
    effectivePrepayRate: baseTax > 0 ? prepayDiscount / baseTax : 0,
  };
}

export default {
  slug: 'car-tax',
  category: '세금',
  title: '자동차세 계산기 2026 — 배기량·차령별 세액과 연납 할인',
  h1: '자동차세 계산기',
  summary:
    '배기량과 차령을 넣으면 자동차세와 지방교육세를 계산하고, 연납 신청 시기별 할인액까지 비교해 보여줍니다.',
  keywords: ['자동차세 계산기', '자동차세 연납 할인', '자동차세 차령 경감', '전기차 자동차세', '2026 자동차세'],
  featured: true,

  inputs: [
    {
      name: 'cc',
      label: '배기량',
      type: 'number',
      unit: 'cc',
      default: 1999,
      min: 0,
      max: 8000,
      step: 1,
      hint: '자동차등록증에 적힌 배기량입니다. 전기차는 아래를 체크하세요.',
    },
    {
      name: 'carAge',
      label: '차령',
      type: 'number',
      unit: '년',
      default: 3,
      min: 1,
      max: 30,
      step: 1,
      hint: '최초 등록일 기준입니다. 3년차부터 매년 5%씩 경감됩니다.',
    },
    {
      name: 'prepay',
      label: '연납 신청 시기',
      type: 'select',
      default: 'jan',
      options: CAR_TAX.prepayPeriods.map((p) => ({ value: p.key, label: p.label })),
    },
    {
      name: 'business',
      label: '영업용 자동차',
      type: 'checkbox',
      default: false,
      hint: '택시·렌터카 등 영업용은 세율이 훨씬 낮고 지방교육세가 없습니다.',
    },
    {
      name: 'electric',
      label: '전기차·수소차 (배기량 없음)',
      type: 'checkbox',
      default: false,
      hint: '배기량과 무관하게 정액으로 부과됩니다.',
    },
  ],

  compute(v) {
    const r = computeCarTax(v);
    const isPrepay = r.period.key !== 'none';

    return {
      ...r,
      headline: [
        {
          label: isPrepay ? '연납 시 납부액' : '연간 납부액',
          value: isPrepay ? r.prepayTotal : r.total,
          unit: '원',
          primary: true,
        },
        { label: '자동차세 (연세액)', value: r.baseTax, unit: '원' },
        { label: '지방교육세', value: isPrepay ? r.prepayTotal - r.prepayTax : r.localEducationTax, unit: '원' },
        ...(isPrepay ? [{ label: '연납 할인액', value: r.prepayDiscount, unit: '원' }] : []),
      ],
      steps: [
        {
          label: '기본 연세액',
          value: r.annualTax,
          formula: v.electric
            ? `전기차 정액 (${v.business ? '영업용' : '비영업용'})`
            : `${comma(v.cc)}cc × ${comma(won(r.annualTax / v.cc))}원`,
          note: v.electric
            ? undefined
            : '누진이 아닙니다. 해당 구간의 cc당 단가를 배기량 전체에 곱합니다.',
          source: CAR_TAX,
        },
        {
          label: '차령 경감',
          value: -(r.annualTax - r.baseTax),
          formula:
            r.ageDiscountRate > 0
              ? `차령 ${v.carAge}년 → ${(r.ageDiscountRate * 100).toFixed(0)}% 경감`
              : v.business
                ? '영업용은 차령 경감이 없습니다'
                : '차령 2년 이하는 경감이 없습니다',
          note: v.business ? undefined : '3년차부터 매년 5%p씩, 12년차 50%에서 멈춥니다.',
        },
        {
          label: '자동차세 (연세액)',
          value: r.baseTax,
          highlight: true,
        },
        {
          label: '지방교육세',
          value: r.localEducationTax,
          formula: v.business ? '영업용은 부과되지 않습니다' : '자동차세 × 30%',
          note: v.business
            ? undefined
            : '조문에는 차종 제한이 명시돼 있지 않으나, 실무상 비영업용 승용차에만 부과됩니다.',
        },
        {
          label: '연납 할인',
          value: -r.prepayDiscount,
          formula: isPrepay
            ? `${comma(r.baseTax)}원 × ${r.period.days}일/365 × 5%`
            : '연납을 신청하지 않았습니다',
          note: isPrepay
            ? `연세액 대비 실효 할인율 ${(r.effectivePrepayRate * 100).toFixed(2)}%. "1월에 내면 5% 할인"이라는 설명은 틀렸습니다 — 공제율 5%를 남은 기간에 일할 적용하기 때문입니다.`
            : undefined,
          highlight: isPrepay,
        },
        ...(isPrepay
          ? [
              {
                label: '연납 시 총 납부액',
                value: r.prepayTotal,
                formula: '할인된 자동차세 + 지방교육세',
                highlight: true,
              },
              {
                label: '연납 안 할 때와 비교',
                value: -(r.total - r.prepayTotal),
                formula: `${comma(r.total)}원 → ${comma(r.prepayTotal)}원`,
              },
            ]
          : []),
      ],
      notes: [
        '연납 공제율은 <strong>2022년까지 10% → 2023년 7% → 2024년부터 5%</strong>로 계속 낮아졌습니다. 3%로 추가 인하가 예정됐으나 시행되지 않아 2026년에도 5%입니다.',
        '연납을 신청한 뒤 차를 팔면 <strong>남은 기간분을 환급</strong>받습니다. 손해 보지 않습니다.',
        '연납하지 않으면 6월(1~6월분)과 12월(7~12월분)에 나눠 냅니다. 과세기준일은 각각 6월 1일, 12월 1일입니다.',
        '승합·화물·특수자동차는 배기량이 아니라 <strong>적재량·승차정원 기준 정액</strong>이라 이 계산기로는 계산되지 않습니다.',
      ],
    };
  },

  faq: [
    {
      q: '자동차세 연납하면 정말 5% 할인인가요?',
      a: '아닙니다. 공제율이 5%인 것은 맞지만 <b>남은 기간에 일할로 적용</b>합니다. 1월에 신청하면 2~12월분(334일)에 대해서만 공제되므로 연세액 대비 실효 할인율은 약 4.58%입니다. 3월 신청은 약 3.76%, 6월은 약 2.52%, 9월은 약 1.25%입니다.',
    },
    {
      q: '차가 오래되면 자동차세가 줄어드나요?',
      a: '네. 비영업용 승용차는 차령 3년차부터 매년 5%p씩 줄어 12년차에 50%가 됩니다. 그 이후로는 더 줄지 않습니다. 2,000cc 차량이라면 신차 39만 9,800원에서 12년 후 19만 9,900원이 됩니다.',
    },
    {
      q: '전기차 자동차세는 왜 배기량과 상관없나요?',
      a: '전기차·수소차는 배기량이 없어 "그 밖의 승용자동차"로 분류되어 정액 10만원(비영업용)이 부과됩니다. 지방교육세 3만원을 더하면 13만원입니다. 배기량이 큰 내연기관차보다 훨씬 적습니다.',
    },
    {
      q: '1,999cc와 2,000cc는 세금이 많이 다른가요?',
      a: '아닙니다. 1,600cc를 넘으면 모두 cc당 200원으로 같은 단가라, 1,999cc는 39만 9,800원, 2,000cc는 40만원으로 200원 차이입니다. 단가가 크게 뛰는 지점은 1,000cc와 1,600cc 경계입니다.',
    },
  ],

  related: ['acquisition-tax', 'property-tax'],
};
