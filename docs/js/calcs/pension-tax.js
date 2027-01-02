import {
  PENSION_ACCOUNT_CREDIT as LIMIT,
  PENSION_CREDIT_META,
  PENSION_PAYOUT_TAX as PAYOUT,
  LOCAL_INCOME_TAX_RATE,
} from '../data/rates.js?v=ca9fa0d62b';
import { comma, percent, won } from '../lib/money.js?v=ca9fa0d62b';

/**
 * 연금계좌 세액공제 (소득세법 제59조의3)
 *
 * 한도가 두 겹이다. 연금저축계좌는 연 600만원까지만 공제 대상이고,
 * IRP·퇴직연금까지 합친 금액은 연 900만원을 넘을 수 없다.
 * 그래서 연금저축에 900만원을 넣어도 300만원은 공제되지 않는다 — IRP로 넣어야 한다.
 *
 * ISA 만기 전환 특례(같은 조 제3항·제4항):
 *   ISA 계약기간이 만료되고 만기 후 60일 안에 그 잔액을 연금계좌로 옮기면 전환금액을
 *   그해 연금계좌 납입액에 포함하고, 전환금액의 10%(최대 300만원)를 위 900만원 한도
 *   위에 더해 준다. 직전 과세기간(2027년 귀속부터는 직전 2개 과세기간)에 이 추가
 *   공제를 받은 금액이 있으면 300만원에서 차감한다.
 *
 * 공제율은 15% 또는 12%이고, 여기에 소득세의 10%인 지방소득세가 따라 줄어
 * 실제로 돌아오는 비율은 16.5% 또는 13.2%가 된다.
 * 세액공제는 산출세액 한도 안에서만 받을 수 있다 — computedTax 를 넣으면 그 한도를 적용한다.
 */
export function computePensionTax({
  annualIncome = 0,
  incomeType = 'earned',
  pensionSaving = 0,
  irp = 0,
  isaConvert = 0,
  isaPriorUsed = 0,
  computedTax = 0,
}) {
  const income = Math.max(0, annualIncome);
  const threshold = incomeType === 'earned' ? LIMIT.highRateLimit : LIMIT.comprehensiveLimit;
  const rate = income <= threshold ? LIMIT.highRate : LIMIT.lowRate;

  const savingPaid = Math.max(0, pensionSaving);
  const irpPaid = Math.max(0, irp);
  const isaPaid = Math.max(0, isaConvert);

  // ① 연금저축은 600만원에서 먼저 자른다
  const savingEligible = Math.min(savingPaid, LIMIT.pensionOnlyCap);
  // ② IRP + ISA 전환금액을 더한 합계를 900만원에서 자른다
  const baseEligible = Math.min(savingEligible + irpPaid + isaPaid, LIMIT.totalCap);

  // ③ ISA 만기 전환 추가 한도 = min(전환금액 × 10%, 300만원 − 직전에 이미 받은 금액)
  const isaRaw = won(isaPaid * LIMIT.isaConvertExtraRate);
  const isaPrior = Math.max(0, isaPriorUsed);
  const isaExtraCap = Math.max(0, LIMIT.isaConvertExtraCap - isaPrior);
  const isaExtra = Math.min(isaRaw, isaExtraCap);

  // ④ 전환금액이 있으면 900만원 한도 위에 추가 한도를 얹는다. 납입 총액을 넘을 수는 없다.
  const totalPaid = savingPaid + irpPaid + isaPaid;
  const eligible = Math.min(baseEligible + isaExtra, totalPaid);
  const excluded = totalPaid - eligible;

  // ⑤ 세액공제 — 산출세액 한도 안에서만 받는다 (computedTax 0 = 한도 미적용)
  const rawIncomeTaxCredit = won(eligible * rate);
  const taxCap = computedTax > 0 ? Math.max(0, computedTax) : Infinity;
  const incomeTaxCredit = Math.min(rawIncomeTaxCredit, taxCap);
  const taxLimited = rawIncomeTaxCredit > incomeTaxCredit;
  const unusedCredit = rawIncomeTaxCredit - incomeTaxCredit;
  const localTaxCredit = won(incomeTaxCredit * LOCAL_INCOME_TAX_RATE);
  const totalCredit = incomeTaxCredit + localTaxCredit;

  // 남은 한도와, 그 한도를 채웠을 때 더 돌아오는 금액
  const savingRoom = Math.max(0, LIMIT.pensionOnlyCap - savingEligible);
  const totalRoom = Math.max(0, LIMIT.totalCap - Math.min(eligible, LIMIT.totalCap));
  const remainingTaxCapacity = Number.isFinite(taxCap) ? Math.max(0, taxCap - incomeTaxCredit) : Infinity;
  const additionalIncomeTax = Math.min(won(totalRoom * rate), remainingTaxCapacity);
  const additionalCredit = additionalIncomeTax + won(additionalIncomeTax * LOCAL_INCOME_TAX_RATE);

  // 찾을 때 세금 (참고) — 이번에 세액공제 받은 납입액(eligible)을 기준으로 계산한 예시
  const payout = {
    under70: won(eligible * PAYOUT.under70),
    age70to79: won(eligible * PAYOUT.age70to79),
    age80plus: won(eligible * PAYOUT.age80plus),
    earlyWithdrawal: won(eligible * PAYOUT.earlyWithdrawal),
  };

  return {
    threshold,
    rate,
    savingPaid,
    irpPaid,
    isaPaid,
    isaRaw,
    isaPrior,
    isaExtraCap,
    isaExtra,
    savingEligible,
    eligible,
    excluded,
    rawIncomeTaxCredit,
    incomeTaxCredit,
    localTaxCredit,
    totalCredit,
    taxLimited,
    unusedCredit,
    taxCap: Number.isFinite(taxCap) ? taxCap : null,
    savingRoom,
    totalRoom,
    additionalCredit,
    payout,
    effectiveRate: rate * (1 + LOCAL_INCOME_TAX_RATE),
  };
}

export default {
  slug: 'pension-tax',
  category: '세금',
  title: '연금저축·IRP 세액공제 계산기 2026 — 900만원·ISA 전환 1,200만원까지',
  h1: '연금저축·IRP 세액공제 계산기',
  summary:
    '연금저축 600만원·IRP 합산 900만원 한도 안에서 올해 낸 금액이 얼마를 돌려주는지 계산합니다. 총급여 5,500만원 기준 16.5%와 13.2%, ISA 만기 전환 추가 한도(전환금액의 10%·최대 300만원), 산출세액 한도, 남은 한도와 추가 납입 시 더 받을 금액, 찾을 때의 연금소득세·기타소득세까지 보여줍니다.',
  keywords: [
    '연금저축 세액공제',
    'IRP 세액공제 계산기',
    '연금계좌 세액공제 900만원',
    '연말정산 연금저축',
    'ISA 만기 연금 전환',
    '연금소득세 5.5%',
  ],
  featured: true,

  inputs: [
    {
      name: 'annualIncome',
      label: '총급여 (연)',
      type: 'number',
      unit: '원',
      default: 50_000_000,
      min: 0,
      step: 1_000_000,
      hint: '근로소득만 있으면 총급여, 사업소득 등이 있으면 종합소득금액을 넣으세요. 비과세 수당은 뺀 금액입니다.',
    },
    {
      name: 'incomeType',
      label: '소득 구성',
      type: 'select',
      default: 'earned',
      options: [
        { value: 'earned', label: '근로소득만 (총급여 5,500만원 기준)' },
        { value: 'mixed', label: '근로 외 소득 있음 (종합소득금액 4,500만원 기준)' },
      ],
    },
    {
      name: 'pensionSaving',
      label: '연금저축 납입액 (연)',
      type: 'number',
      unit: '원',
      default: 3_600_000,
      min: 0,
      step: 100_000,
      hint: '연금저축계좌에 넣은 금액. 600만원까지만 공제됩니다.',
    },
    {
      name: 'irp',
      label: 'IRP·퇴직연금 납입액 (연)',
      type: 'number',
      unit: '원',
      default: 1_200_000,
      min: 0,
      step: 100_000,
      hint: '내가 직접 넣은 돈만. 회사가 넣어준 퇴직금과 다른 계좌에서 옮긴 돈은 빠집니다.',
    },
    {
      name: 'isaConvert',
      label: 'ISA 만기 연금 전환금액 (선택)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 1_000_000,
      hint: 'ISA 계약기간이 만료된 뒤 60일 안에 연금계좌로 옮긴 금액. 전환금액의 10%(최대 300만원)가 900만원 한도 위에 더해집니다.',
    },
    {
      name: 'isaPriorUsed',
      label: '직전 ISA 전환 공제 사용액 (선택)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 500_000,
      hint: '직전 과세기간(2027년 귀속부터는 직전 2개 과세기간)에 ISA 전환 추가 공제를 받은 금액. 300만원 한도에서 차감됩니다. 모르면 0.',
    },
    {
      name: 'computedTax',
      label: '산출세액 (선택 — 한도 확인)',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 100_000,
      hint: '0이면 한도를 적용하지 않은 이론상 최대 공제액을 보여줍니다. 종합소득산출세액(결정세액 아님)을 알면 넣어 실제 받을 수 있는 한도를 확인하세요.',
    },
  ],

  compute(v) {
    const r = computePensionTax(v);
    const thresholdText =
      v.incomeType === 'earned'
        ? `총급여 ${comma(r.threshold)}원 이하`
        : `종합소득금액 ${comma(r.threshold)}원 이하`;

    const rateLabel = v.incomeType === 'earned' ? '총급여' : '종합소득금액';
    const hasIsa = r.isaPaid > 0;

    const headline = [
      {
        label: r.taxLimited ? '돌려받는 세금 (산출세액 한도 적용)' : '돌려받는 세금 (지방세 포함)',
        value: r.totalCredit,
        unit: '원',
        primary: true,
      },
      { label: '소득세 공제', value: r.incomeTaxCredit, unit: '원' },
      { label: '지방소득세 감면', value: r.localTaxCredit, unit: '원' },
      { label: '남은 공제 한도', value: r.totalRoom, unit: '원' },
    ];
    if (hasIsa) {
      headline.push({ label: 'ISA 전환 추가 한도', value: r.isaExtra, unit: '원' });
    }

    return {
      ...r,
      headline,
      breakdown: {
        title: '낸 돈 중 실제로 공제되는 몫',
        segments: [
          { label: '공제 대상', value: r.eligible },
          { label: '공제 제외', value: r.excluded },
        ],
      },
      steps: [
        {
          label: '공제율 판정',
          value: r.rate,
          kind: 'percent',
          section: '한도와 공제율',
          formula: `${rateLabel} ${comma(v.annualIncome)}원 vs 기준 ${comma(r.threshold)}원`,
          note:
            r.rate === LIMIT.highRate
              ? `${thresholdText}이라 ${percent(LIMIT.highRate)}가 적용됩니다. 지방소득세까지 더하면 ${percent(r.effectiveRate)}입니다.`
              : `${thresholdText}을 넘어 ${percent(LIMIT.lowRate)}가 적용됩니다. 지방소득세까지 더하면 ${percent(r.effectiveRate)}입니다.`,
          source: LIMIT,
          highlight: true,
        },
        {
          label: '연금저축 공제 대상액',
          value: r.savingEligible,
          section: '한도와 공제율',
          formula: `min(${comma(r.savingPaid)}원, ${comma(LIMIT.pensionOnlyCap)}원)`,
          note:
            r.savingPaid > LIMIT.pensionOnlyCap
              ? `연금저축에 넣은 ${comma(r.savingPaid - LIMIT.pensionOnlyCap)}원은 연금저축 한도를 넘어 공제되지 않습니다. IRP로 넣었다면 인정됐을 금액입니다.`
              : '연금저축 단독 한도 안에 있습니다.',
          kind: 'money',
        },
        {
          label: '합산 공제 대상액',
          value: r.eligible,
          section: '한도와 공제율',
          formula: hasIsa
            ? `min(연금저축 ${comma(r.savingEligible)}원 + IRP ${comma(r.irpPaid)}원 + ISA 전환 ${comma(r.isaPaid)}원, ${comma(LIMIT.totalCap)}원) + ISA 추가 ${comma(r.isaExtra)}원`
            : `min(연금저축 ${comma(r.savingEligible)}원 + IRP ${comma(r.irpPaid)}원, ${comma(LIMIT.totalCap)}원)`,
          note: hasIsa
            ? '연금저축과 IRP를 합쳐 900만원, 여기에 ISA 만기 전환 추가 한도를 얹은 금액이 올해 공제의 천장입니다.'
            : '연금저축과 IRP를 합쳐 900만원이 올해 공제의 천장입니다.',
          highlight: true,
          kind: 'money',
        },
        ...(hasIsa
          ? [
              {
                label: 'ISA 만기 전환 추가 한도',
                value: r.isaExtra,
                section: '한도와 공제율',
                formula: `min(전환금액 ${comma(r.isaPaid)}원 × 10% = ${comma(r.isaRaw)}원, 300만원 − 직전 사용 ${comma(r.isaPrior)}원 = ${comma(r.isaExtraCap)}원)`,
                note:
                  r.isaRaw > r.isaExtraCap
                    ? `전환금액이 커서 ${comma(r.isaExtraCap)}원에서 잘렸습니다. 300만원 한도는 전환금액 3,000만원이면 다 채웁니다.`
                    : `ISA 만기 후 60일 안에 연금계좌로 옮긴 금액의 10%가 900만원 한도 위에 더해집니다. 이만큼에 ${percent(r.rate)}를 더 곱하면 소득세 ${comma(won(r.isaExtra * r.rate))}원이 추가로 줄어듭니다.`,
                kind: 'money',
                source: LIMIT,
              },
            ]
          : []),
        {
          label: '소득세 공제액',
          value: r.incomeTaxCredit,
          section: '공제액',
          formula: `${comma(r.eligible)}원 × ${percent(r.rate)}`,
          note: r.taxLimited
            ? `산출세액 ${comma(r.taxCap)}원이 한도라 계산상 공제액 ${comma(r.rawIncomeTaxCredit)}원 중 ${comma(r.unusedCredit)}원은 공제되지 않습니다.`
            : undefined,
          source: LIMIT,
        },
        {
          label: '지방소득세 감면',
          value: r.localTaxCredit,
          section: '공제액',
          formula: `소득세 공제액 ${comma(r.incomeTaxCredit)}원 × 10%`,
          note: '소득세가 줄면 그 10%인 지방소득세도 함께 줄어듭니다.',
          source: PENSION_CREDIT_META,
        },
        {
          label: '합계 (지방세 포함)',
          value: r.totalCredit,
          section: '공제액',
          formula: `${comma(r.incomeTaxCredit)}원 + ${comma(r.localTaxCredit)}원`,
          highlight: true,
        },
        {
          label: '남은 한도',
          value: r.totalRoom,
          section: '남은 한도',
          formula: `${comma(LIMIT.totalCap)}원 − ${comma(Math.min(r.eligible, LIMIT.totalCap))}원`,
          note:
            r.totalRoom > 0
              ? `12월 31일까지 ${comma(r.totalRoom)}원을 더 넣으면 ${comma(r.additionalCredit)}원을 더 돌려받을 수 있습니다. 연금저축에 남은 한도는 ${comma(r.savingRoom)}원이라, 그보다 더 넣으려면 IRP로 넣어야 합니다.`
              : '올해 공제 한도를 모두 채웠습니다.',
        },
        {
          label: '찾을 때 — 연금 수령, 70세 미만 (5.5%)',
          value: r.payout.under70,
          section: '찾을 때 세금 (참고)',
          formula: `공제 대상 납입액 ${comma(r.eligible)}원 × 5.5%`,
          note: '만 55세 이후 연금수령 한도 안에서 나눠 받으면 연금소득세가 붙습니다(지방소득세 포함). 나이가 들수록 세율이 낮아집니다.',
          source: PAYOUT,
        },
        {
          label: '찾을 때 — 연금 수령, 70~80세 미만 (4.4%)',
          value: r.payout.age70to79,
          section: '찾을 때 세금 (참고)',
          formula: `공제 대상 납입액 ${comma(r.eligible)}원 × 4.4%`,
        },
        {
          label: '찾을 때 — 연금 수령, 80세 이상 (3.3%)',
          value: r.payout.age80plus,
          section: '찾을 때 세금 (참고)',
          formula: `공제 대상 납입액 ${comma(r.eligible)}원 × 3.3%`,
        },
        {
          label: '찾을 때 — 중도해지·연금 외 수령 (16.5%)',
          value: r.payout.earlyWithdrawal,
          section: '찾을 때 세금 (참고)',
          formula: `공제 대상 납입액 ${comma(r.eligible)}원 × 16.5%`,
          note: '세액공제 받은 납입액과 운용수익에 기타소득세가 붙습니다. 그동안 돌려받은 세금(위 합계)보다 더 큰 경우가 많으니 55세까지는 묶어 두는 것이 유리합니다.',
          highlight: true,
        },
      ],
      notes: [
        '이 금액은 <strong>세액공제 한도의 최대치</strong>입니다. 실제 환급액은 이미 낸 산출세액·결정세액을 넘을 수 없습니다. 산출세액이 작으면 그만큼만 줄어들므로 위의 "산출세액" 칸에 넣어 확인하세요.',
        '납입은 <strong>12월 31일까지</strong> 계좌에 들어간 돈만 그해 것으로 봅니다. 해가 바뀌면 지난해 몫을 채워 넣을 수 없습니다.',
        '연금저축에 600만원을 넘겨 넣은 돈은 IRP와 합쳐도 공제되지 않습니다. 900만원을 채우려면 연금저축 600만원 + IRP 300만원, 또는 IRP 단독 900만원이어야 합니다.',
        '<strong>ISA 만기 전환 추가 한도</strong>: ISA 계약기간이 만료되고 60일 안에 그 잔액을 연금계좌로 옮기면 전환금액의 10%(최대 300만원)가 900만원 한도 위에 더해집니다. 2026년 12월 22일 개정(2027년 1월 1일 시행)으로 2027년 귀속부터는 직전 2개 과세기간에 받은 금액을 300만원에서 차감하고, 2027년에 새로 생기는 생산적금융 ISA의 만기 전환도 대상에 들어갑니다.',
        '찾을 때 세금이 있습니다. 만 55세 이후 연금으로 받으면 연금소득세 5.5%(70세 미만)·4.4%(70~80세)·3.3%(80세 이상)가 세액공제 받은 납입액과 운용수익에 붙습니다(지방소득세 포함). 연간 연금소득 합계가 1,500만원을 넘으면 전액 종합과세되거나 16.5% 분리과세를 고를 수 있고, 중도해지 등 연금 외 수령에는 기타소득세 16.5%가 붙습니다.',
      ],
    };
  },

  faq: [
    {
      q: '연금저축 600만원, IRP 300만원이면 얼마 돌려받나요?',
      a: '총급여 5,500만원 이하라면 900만원 × 16.5% = 148만 5,000원, 초과라면 900만원 × 13.2% = 118만 8,000원입니다. 다만 이는 한도 기준 최대치이고, 실제로는 그해 산출세액 범위 안에서만 돌려받습니다.',
    },
    {
      q: '연금저축에 900만원을 넣으면 왜 300만원이 공제 안 되나요?',
      a: '법이 연금저축계좌는 600만원에서 먼저 자르고, 그 금액과 퇴직연금계좌 납입액을 합쳐 900만원까지만 인정하기 때문입니다(소득세법 제59조의3). 600만원을 넘긴 연금저축 납입액은 IRP로 옮겨도 그해 공제로 되살아나지 않습니다.',
    },
    {
      q: 'ISA 만기 자금을 연금으로 옮기면 세액공제가 얼마나 늘어나요?',
      a: 'ISA 만기 후 60일 안에 연금계좌로 옮긴 금액의 10%(최대 300만원)가 900만원 한도 위에 더해집니다. 예를 들어 3,000만원을 옮기면 300만원이 추가되어 공제 대상이 최대 1,200만원이 됩니다. 총급여 5,500만원 이하면 1,200만원 × 16.5% = 198만원(지방소득세 포함), 초과하면 1,200만원 × 13.2% = 158만 4,000원입니다. 직전에 ISA 전환 공제를 받은 금액이 있으면 300만원에서 차감됩니다.',
    },
    {
      q: '소득이 적어 낼 세금이 없으면 세액공제는 어떻게 되나요?',
      a: '세액공제는 산출세액에서 빼는 제도라, 산출세액이 공제액보다 적으면 산출세액까지만 줄고 나머지는 사라집니다. 예를 들어 산출세액이 50만원이면 소득세 공제는 50만원, 지방소득세 5만원을 합쳐 55만원까지만 돌아옵니다. 위 계산기의 "산출세액" 칸에 종합소득산출세액을 넣으면 이 한도가 반영됩니다.',
    },
    {
      q: '55세 전에 중도해지하면 세금을 얼마나 물어요?',
      a: '세액공제 받은 납입액과 운용수익에 기타소득세 16.5%(지방소득세 포함)가 붙습니다. 900만원 공제 대상이면 148만 5,000원을 내는 셈으로, 그동안 받은 세액공제(148만 5,000원 또는 118만 8,000원)를 그대로 토해내는 구조입니다. 다만 세액공제를 받지 않은 납입액과 그 운용수익에는 기타소득세가 붙지 않습니다.',
    },
    {
      q: '총급여 5,500만원은 연봉인가요?',
      a: '아닙니다. 식대·차량유지비처럼 비과세로 빠지는 수당을 뺀 금액입니다. 원천징수영수증의 총급여를 보세요. 사업소득이나 이자·배당이 함께 있으면 총급여 대신 종합소득금액 4,500만원을 기준으로 봅니다.',
    },
    {
      q: '12월에 몰아서 넣어도 되나요?',
      a: '됩니다. 납입 시기는 따지지 않고 그해 안에 계좌에 들어간 금액을 전부 인정합니다. 다만 연말에는 금융사 이체가 몰리므로 미리 넣는 편이 안전합니다.',
    },
  ],

  related: ['year-end', 'salary', 'four-insurance'],
};
