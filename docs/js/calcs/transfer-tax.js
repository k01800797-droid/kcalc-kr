import { CAPITAL_GAINS as CG, CAPITAL_GAINS_LAW as LAW, INCOME_TAX_BRACKETS } from '../data/rates.js?v=204412d2dc';
import { comma, percent } from '../lib/money.js?v=204412d2dc';
import { progressiveTax } from '../lib/tax.js?v=204412d2dc';

/**
 * 장기보유특별공제율.
 *   표1(일반·다주택): 3년 이상 보유, 연 2%, 최대 30%.
 *   표2(1세대 1주택): 3년 이상 보유 + 2년 이상 거주, 보유 연 4% + 거주 연 4%,
 *                     각각 최대 40%, 합계 최대 80%.
 * 3년 미만은 공제가 없다(표2의 거주 8%도 보유 3년 이상일 때만 붙는다).
 */
export function longTermDeductionRate({ householdType = 'one', holdingYears = 0, residenceYears = 0 }) {
  if (!(holdingYears >= CG.generalMinYears)) {
    return { holdingRate: 0, residenceRate: 0, totalRate: 0, table: 'none' };
  }

  if (householdType === 'one' && residenceYears >= CG.oneHouseResidenceMinYears) {
    const holdingRate = Math.min(
      Math.floor(holdingYears) * CG.oneHouseHoldingRatePerYear,
      CG.oneHouseHoldingMaxRate,
    );
    const residenceRate = Math.min(
      Math.floor(residenceYears) * CG.oneHouseResidenceRatePerYear,
      CG.oneHouseResidenceMaxRate,
    );
    return { holdingRate, residenceRate, totalRate: holdingRate + residenceRate, table: '표2' };
  }

  const holdingRate = Math.min(Math.floor(holdingYears) * CG.generalRatePerYear, CG.generalMaxRate);
  return { holdingRate, residenceRate: 0, totalRate: holdingRate, table: '표1' };
}

/** 보유기간에 해당하는 단기보유 세율. 2년 이상이면 null(기본세율). */
export function shortTermRate(holdingYears) {
  return CG.shortTermRates.find((s) => holdingYears < s.upToYears) ?? null;
}

/**
 * 부동산 양도소득세.
 *
 *   양도차익 = 양도가액 − 취득가액 − 필요경비
 *   1세대 1주택(12억 이하·2년 보유) → 비과세
 *   1세대 1주택 고가(12억 초과) → 양도차익 × (양도가액 − 12억) ÷ 양도가액 만 과세
 *   장기보유특별공제 → 양도소득금액 → 기본공제 250만원 → 기본세율 6~45%
 *   조정대상지역 다주택 중과(2026.5.10~): 2주택 +20%p, 3주택 +30%p, 장특공제 배제
 *   지방소득세 = 소득세의 10%
 */
export function computeTransferTax({
  salePrice = 0,
  purchasePrice = 0,
  expenses = 0,
  holdingYears = 0,
  residenceYears = 0,
  householdType = 'one',
  acquiredRegulated = 'no',
  regulated = 'no',
} = {}) {
  const sale = Math.max(0, salePrice);
  const purchase = Math.max(0, purchasePrice);
  const cost = Math.max(0, expenses);
  const gain = sale - purchase - cost;

  const isOneHouse = householdType === 'one';
  const isMulti = !isOneHouse;
  const meetsHolding = holdingYears >= 2;
  const meetsResidence = acquiredRegulated === 'yes' ? residenceYears >= 2 : true;
  const exemptionEligible = isOneHouse && meetsHolding && meetsResidence;
  const exempt = exemptionEligible && sale <= CG.highValuePrice;

  // 고가주택: 비과세 요건을 갖춘 1세대 1주택이 12억원을 넘을 때 초과 비율만 과세한다.
  const highValue = exemptionEligible && gain > 0 && sale > CG.highValuePrice;
  const highValueRatio = highValue ? (sale - CG.highValuePrice) / sale : 1;

  const isSurcharged = isMulti && regulated === 'yes';
  const deductionRate = exempt || isSurcharged
    ? { holdingRate: 0, residenceRate: 0, totalRate: 0, table: isSurcharged ? '배제' : 'none' }
    : longTermDeductionRate({ householdType, holdingYears, residenceYears });

  const taxableGain = exempt ? 0 : gain * highValueRatio;
  const lthdAmount = exempt ? 0 : gain * deductionRate.totalRate * highValueRatio;
  const taxableIncome = Math.max(0, taxableGain - lthdAmount - CG.basicDeduction);

  const short = shortTermRate(holdingYears);
  const bracket = INCOME_TAX_BRACKETS.find((b) => taxableIncome <= b.upTo);
  const surcharge = isSurcharged
    ? householdType === 'multi3'
      ? CG.surcharge.threeHomes
      : CG.surcharge.twoHomes
    : 0;

  const basicTax = progressiveTax(taxableIncome, INCOME_TAX_BRACKETS);
  let incomeTax = 0;

  if (!exempt && gain > 0 && taxableIncome > 0) {
    if (short) {
      const shortTax = Math.round(taxableIncome * short.rate);
      // 2년 미만 중과 대상은 중과세액과 단기세율 세액 중 큰 쪽을 낸다.
      const surchargeTax =
        surcharge > 0
          ? Math.round(taxableIncome * (bracket.rate + surcharge) - bracket.progressiveDeduction)
          : 0;
      incomeTax = Math.max(shortTax, surchargeTax);
    } else if (surcharge > 0) {
      incomeTax = Math.round(taxableIncome * (bracket.rate + surcharge) - bracket.progressiveDeduction);
    } else {
      incomeTax = basicTax;
    }
  }
  incomeTax = Math.max(0, incomeTax);

  const localTax = Math.round(incomeTax * CG.localIncomeTaxRate);
  const total = incomeTax + localTax;

  let appliedRateLabel;
  if (exempt) appliedRateLabel = '비과세';
  else if (short && surcharge > 0) appliedRateLabel = `${short.label} vs 중과 ${percent(surcharge, 0)}p 중 큰 쪽`;
  else if (short) appliedRateLabel = short.label;
  else if (surcharge > 0) appliedRateLabel = `기본세율 ${percent(bracket.rate, 0)} + 중과 ${percent(surcharge, 0)}p`;
  else appliedRateLabel = `기본세율 ${percent(bracket.rate, 0)} (누진공제 ${comma(bracket.progressiveDeduction)}원)`;

  return {
    sale,
    purchase,
    expenses: cost,
    gain,
    householdType,
    isOneHouse,
    isMulti,
    meetsHolding,
    meetsResidence,
    exemptionEligible,
    exempt,
    highValue,
    highValueRatio,
    isSurcharged,
    surcharge,
    deductionRate,
    taxableGain,
    lthdAmount,
    taxableIncome,
    bracket,
    shortTerm: short,
    basicTax,
    incomeTax,
    localTax,
    total,
    appliedRateLabel,
    effectiveRate: gain > 0 ? total / gain : 0,
    isLoss: gain < 0,
  };
}

const bracketLabel = (upTo) => {
  if (upTo === Infinity) return '10억원 초과';
  if (upTo >= 100_000_000) return `${upTo / 100_000_000}억원 이하`;
  return `${comma(upTo / 10_000)}만원 이하`;
};

export default {
  slug: 'transfer-tax',
  category: '세금',
  title: '부동산 양도소득세 계산기 2026 — 1세대1주택·장기보유특별공제',
  h1: '부동산 양도소득세 계산기',
  summary:
    '집을 팔 때 내는 양도소득세를 취득가액·필요경비·보유기간·거주기간까지 넣어 계산합니다. 1세대 1주택 비과세와 12억원 초과 고가주택 안분, 장기보유특별공제 표1·표2, 2026년 기본세율 6~45%, 조정대상지역 다주택 중과를 반영합니다.',
  keywords: [
    '부동산 양도소득세 계산기',
    '양도세 계산기',
    '1세대 1주택 양도세',
    '장기보유특별공제',
    '다주택 양도세 중과',
  ],
  featured: true,

  inputs: [
    {
      name: 'salePrice',
      label: '양도가액',
      type: 'number',
      unit: '원',
      default: 1_500_000_000,
      min: 0,
      step: 10_000_000,
      hint: '실제 매매가입니다. 1세대 1주택은 12억원을 넘으면 초과분만 과세됩니다.',
    },
    {
      name: 'purchasePrice',
      label: '취득가액',
      type: 'number',
      unit: '원',
      default: 800_000_000,
      min: 0,
      step: 10_000_000,
      hint: '취득 당시 실지거래가액입니다. 상속·증여는 평가액 기준이 다를 수 있습니다.',
    },
    {
      name: 'expenses',
      label: '필요경비',
      type: 'number',
      unit: '원',
      default: 30_000_000,
      min: 0,
      step: 1_000_000,
      advanced: true,
      hint: '취득세, 중개수수료, 자본적지출(새 대들보·확장 공사 등), 양도비를 합칩니다.',
    },
    {
      name: 'householdType',
      label: '세대의 주택 수',
      type: 'select',
      default: 'one',
      options: [
        { value: 'one', label: '1세대 1주택' },
        { value: 'multi2', label: '2주택' },
        { value: 'multi3', label: '3주택 이상' },
      ],
      hint: '양도일 현재 세대 전체(본인·배우자·생계를 같이하는 가족) 기준입니다.',
    },
    {
      name: 'holdingYears',
      label: '보유기간',
      type: 'number',
      unit: '년',
      default: 15,
      min: 0,
      max: 60,
      step: 0.5,
      hint: '취득일부터 양도일까지입니다. 3년 이상이어야 장기보유특별공제가 붙습니다.',
    },
    {
      name: 'residenceYears',
      label: '거주기간',
      type: 'number',
      unit: '년',
      default: 10,
      min: 0,
      max: 60,
      step: 0.5,
      showWhen: { field: 'householdType', values: ['one'] },
      hint: '주민등록 전입일부터 전출일까지입니다. 2년 이상이어야 표2(최대 80%)가 적용됩니다.',
    },
    {
      name: 'acquiredRegulated',
      label: '취득 당시 조정대상지역이었나요?',
      type: 'select',
      default: 'no',
      showWhen: { field: 'householdType', values: ['one'] },
      options: [
        { value: 'no', label: '아니요' },
        { value: 'yes', label: '예 — 2년 이상 거주해야 비과세' },
      ],
      hint: '취득 당시 조정대상지역 주택은 보유기간 중 2년 이상 거주해야 1세대 1주택 비과세가 됩니다.',
    },
    {
      name: 'regulated',
      label: '양도하는 주택이 조정대상지역에 있나요?',
      type: 'select',
      default: 'no',
      showWhen: { field: 'householdType', values: ['multi2', 'multi3'] },
      options: [
        { value: 'no', label: '아니요' },
        { value: 'yes', label: '예 — 다주택 중과 대상' },
      ],
      hint: '2026년 7월 1일 기준 서울 25개 구 전체와 경기 15곳(수원 영통구·장안구·팔달구, 성남 분당구·수정구·중원구, 화성 동탄구 등)입니다.',
    },
  ],

  compute(v) {
    const r = computeTransferTax(v);

    const steps = [
      {
        section: '1. 양도차익',
        label: '양도가액',
        value: r.sale,
        formula: '양도 당시 실지거래가액',
      },
      {
        label: '취득가액',
        value: r.purchase,
        formula: '취득 당시 실지거래가액',
      },
      {
        label: '필요경비',
        value: r.expenses,
        formula: '취득세·중개수수료·자본적지출·양도비',
      },
      {
        label: '양도차익',
        value: r.gain,
        formula: `양도가액 ${comma(r.sale)}원 − 취득가액 ${comma(r.purchase)}원 − 필요경비 ${comma(r.expenses)}원`,
        source: CG,
        highlight: true,
      },
      {
        section: '2. 비과세와 장기보유특별공제',
        label: '1세대 1주택 비과세 판정',
        value: r.isLoss
          ? '양도차손'
          : r.exempt
            ? '비과세'
            : r.exemptionEligible
              ? '과세 (12억원 초과분)'
              : '비과세 요건 미충족',
        status: r.exempt && !r.isLoss ? 'ok' : 'warn',
        formula: r.isOneHouse
          ? `2년 이상 보유 ${r.meetsHolding ? '충족' : '미충족'} · ${v.acquiredRegulated === 'yes' ? `2년 이상 거주 ${r.meetsResidence ? '충족' : '미충족'}` : '취득 당시 비조정대상지역'} · 양도가 ${comma(r.sale)}원`
          : '다주택은 1세대 1주택 비과세 대상이 아닙니다',
        note: r.exempt
          ? '양도가액 12억원 이하이고 비과세 요건을 갖춰 납부할 세액이 없습니다.'
          : r.highValue
            ? '12억원을 넘는 부분의 양도차익만 과세합니다. 전액이 과세되는 것은 아닙니다.'
            : undefined,
        source: LAW.exemption,
      },
    ];

    if (r.highValue) {
      steps.push({
        label: '고가주택 과세 비율',
        value: percent(r.highValueRatio, 2),
        kind: 'text',
        formula: `(양도가액 ${comma(r.sale)}원 − 12억원) ÷ 양도가액 ${comma(r.sale)}원`,
        source: LAW.highValue,
      });
    }

    if (!r.exempt) {
      steps.push(
        {
          label: '장기보유특별공제율',
          value: r.isSurcharged ? '배제 (다주택 중과)' : percent(r.deductionRate.totalRate, 0),
          kind: 'text',
          formula: r.isSurcharged
            ? '조정대상지역 다주택 중과 대상은 장기보유특별공제가 없습니다'
            : r.deductionRate.table === '표2'
              ? `표2 — 보유 ${percent(r.deductionRate.holdingRate, 0)} + 거주 ${percent(r.deductionRate.residenceRate, 0)}`
              : r.deductionRate.table === '표1'
                ? '표1 — 3년 이상 보유, 연 2% (최대 30%)'
                : '3년 미만 보유 — 공제 없음',
          source: LAW.deduction,
        },
        {
          label: '장기보유특별공제액',
          value: r.lthdAmount,
          formula: r.highValue
            ? `양도차익 ${comma(r.gain)}원 × ${percent(r.deductionRate.totalRate, 0)} × 고가 비율 ${percent(r.highValueRatio, 2)}`
            : `양도차익 ${comma(r.gain)}원 × ${percent(r.deductionRate.totalRate, 0)}`,
        },
        {
          label: '양도소득금액',
          value: Math.max(0, r.gain * r.highValueRatio - r.lthdAmount),
          formula: `과세대상 양도차익 ${comma(r.gain * r.highValueRatio)}원 − 장기보유특별공제 ${comma(r.lthdAmount)}원`,
        },
      );
    }

    if (r.exempt) {
      steps.push({
        section: '3. 세액',
        label: '납부할 세액',
        value: 0,
        formula: r.isLoss
          ? '양도차손 — 납부할 세액 없음'
          : '1세대 1주택 비과세 — 양도가액 12억원 이하, 2년 이상 보유',
        highlight: true,
      });
    } else {
      steps.push(
        {
          section: '3. 세액',
          label: '양도소득 기본공제',
          value: Math.min(Math.max(0, r.gain * r.highValueRatio - r.lthdAmount), CG.basicDeduction),
          formula: '연 250만원 (다른 양도소득과 합산해 1년에 한 번)',
          source: LAW.basicDeduction,
        },
        {
          label: '과세표준',
          value: r.taxableIncome,
          formula: `양도소득금액 − 기본공제 ${comma(CG.basicDeduction)}원`,
          highlight: true,
        },
        {
          label: '적용 세율',
          value: r.appliedRateLabel,
          kind: 'text',
          formula:
            r.isSurcharged
              ? `기본세율 6~45%에 ${r.householdType === 'multi3' ? '3주택 이상 +30%p' : '2주택 +20%p'} (장특공제 배제)`
              : r.shortTerm
                ? '보유 2년 미만 단기보유 세율'
                : '기본세율 6~45% 초과누진',
          source: r.isSurcharged ? LAW.surcharge : LAW.rate,
        },
        {
          label: '산출세액',
          value: r.incomeTax,
          formula: r.shortTerm
            ? `과세표준 ${comma(r.taxableIncome)}원 × ${percent(r.shortTerm.rate, 0)}${r.isSurcharged ? ' (중과세액과 비교해 큰 쪽)' : ''}`
            : `과세표준 ${comma(r.taxableIncome)}원 × ${percent(r.bracket.rate + r.surcharge, 0)} − 누진공제 ${comma(r.bracket.progressiveDeduction)}원`,
          highlight: true,
        },
        {
          label: '지방소득세',
          value: r.localTax,
          formula: `산출세액 ${comma(r.incomeTax)}원 × 10%`,
          source: LAW.local,
        },
        {
          label: '총 납부세액',
          value: r.total,
          formula: '양도소득세 + 지방소득세',
          highlight: true,
        },
      );
    }

    return {
      ...r,
      headline: [
        {
          label: r.exempt && !r.isLoss ? '납부할 세액 (비과세)' : '납부할 세액 (지방세 포함)',
          value: r.total,
          unit: '원',
          primary: true,
        },
        { label: '양도차익', value: r.gain, unit: '원' },
        { label: '과세표준', value: r.taxableIncome, unit: '원' },
        { label: '양도차익 대비 실효세율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      breakdown:
        r.total > 0
          ? {
              title: '납부할 세액의 구성',
              segments: [
                { label: '양도소득세', value: r.incomeTax },
                { label: '지방소득세', value: r.localTax },
              ],
            }
          : undefined,
      steps,
      notes: [
        r.isLoss
          ? '<strong>양도차손</strong>이라 납부할 세액이 없습니다. 부동산 양도차손은 다른 부동산 양도차익과 통산할 수 있지만, 다음 해로 이월되지는 않습니다.'
          : '1세대 1주택 비과세는 <strong>2년 이상 보유</strong>가 기본이고, 취득 당시 조정대상지역 주택은 <strong>2년 이상 거주</strong>도 필요합니다. 양도가액 12억원을 넘으면 초과 비율만큼만 과세합니다.',
        '일시적 2주택, 상속주택, 혼인·동거봉양 합가 등 1세대 1주택으로 보는 특례는 반영하지 않았습니다. 해당되면 실제 세액이 달라질 수 있습니다.',
        '장기보유특별공제 표2(보유 연 4% + 거주 연 4%, 합계 최대 80%)는 <strong>3년 이상 보유 + 2년 이상 거주</strong>가 모두 필요합니다. 거주 2년을 못 채우면 표1(연 2%, 최대 30%)로 내려갑니다.',
        '조정대상지역 다주택 중과는 <strong>2026년 5월 10일부터 재개</strong>됐습니다. 2주택은 기본세율 +20%p, 3주택 이상은 +30%p이고 장기보유특별공제가 배제됩니다. 지방 저가주택·일시적 2주택 등 중과 제외 주택은 반영하지 않았습니다.',
        '2026년 7월 1일 기준 조정대상지역은 서울 25개 구 전체와 경기 15곳(과천·광명·하남·의왕·구리, 성남 분당·수정·중원, 수원 장안·팔달·영통, 안양 동안, 용인 수지·기흥, 화성 동탄)입니다.',
        '2026년 12월 2일 국회 본회의를 통과한 장기거주소득공제 개편안은 <strong>2028년 1월 1일 이후 양도분</strong>부터 적용됩니다(공포 전). 이 계산기는 2026년 현행법 기준입니다.',
        '미등기 양도(70%), 감면(생애최초·신축주택 등), 같은 해 다른 양도소득과의 합산, 분양권·토지·상가, 상속·증여 취득의 취득가액 평가는 반영하지 않았습니다. 실제 신고 전 홈택스 모의계산이나 세무사 확인을 권합니다.',
      ],
      table: {
        title: '2026년 양도소득세 기본세율 (2년 이상 보유)',
        columns: ['과세표준', '세율', '누진공제'],
        rows: INCOME_TAX_BRACKETS.map((b) => [bracketLabel(b.upTo), percent(b.rate, 0), b.progressiveDeduction]),
      },
    };
  },

  faq: [
    {
      q: '1세대 1주택인데 12억원이 넘으면 전부 과세되나요?',
      a: '아니요. <b>12억원을 넘는 비율만큼의 양도차익</b>만 과세합니다. 예를 들어 15억원에 팔았다면 (15억−12억)÷15억 = 20%에 해당하는 양도차익과 장기보유특별공제액만 계산에 들어갑니다. 12억원 이하 부분은 비과세입니다.',
    },
    {
      q: '장기보유특별공제 80%는 어떻게 받나요?',
      a: '1세대 1주택이 <b>3년 이상 보유</b>하고 <b>2년 이상 거주</b>해야 표2가 적용됩니다. 보유기간 연 4%(최대 40%)와 거주기간 연 4%(최대 40%)를 더해, 보유·거주가 각각 10년 이상이면 최대 80%입니다. 거주 2년을 못 채우면 표1(연 2%, 최대 30%)입니다.',
    },
    {
      q: '2026년 다주택 양도세 중과는 다시 적용되나요?',
      a: '네. 2022년 5월부터 이어진 중과 유예가 <b>2026년 5월 9일</b>로 끝나 5월 10일부터 다시 적용됩니다. 조정대상지역 주택을 파는 2주택자는 기본세율 +20%p, 3주택 이상은 +30%p이고 장기보유특별공제가 배제됩니다. 지방소득세까지 포함하면 3주택 이상 최고 실효세율은 82.5%입니다.',
    },
    {
      q: '2년을 못 채우고 팔면 세율이 얼마인가요?',
      a: '주택은 보유 1년 미만 70%, 1년 이상 2년 미만 60%의 단기보유 세율이 적용됩니다. 장기보유특별공제도 없습니다. 다주택 중과 대상이면 중과세율로 계산한 세액과 단기세율 세액 중 큰 쪽을 냅니다.',
    },
    {
      q: '필요경비에는 무엇을 넣나요?',
      a: '취득세·등록세, 중개수수료, 법무사 비용, 자본적지출(새 대들보·확장·발코니 개조 등 가치를 높인 공사), 양도 중개수수료와 광고비 등입니다. 단순 수리·도배·청소비는 자본적지출이 아니면 필요경비로 인정되지 않습니다.',
    },
    {
      q: '계산 결과가 홈택스와 다릅니다.',
      a: '이 계산기는 일반적인 주택 매매를 가정한 참고용입니다. 실제로는 취득가액 평가(환산취득가·감정가), 감면, 다른 양도소득과의 합산, 중과 제외 주택, 보유기간의 정확한 일수, 필요경비 인정 범위에 따라 달라집니다. 신고 전 홈택스 모의계산이나 세무사 확인을 권합니다.',
    },
  ],

  related: ['acquisition-tax', 'property-tax', 'brokerage-fee', 'overseas-stock-tax'],
};
