import { PENSION_ACCOUNT_CREDIT as LIMIT, PENSION_CREDIT_META, LOCAL_INCOME_TAX_RATE } from '../data/rates.js?v=2026-12-07';
import { comma, percent } from '../lib/money.js?v=2026-12-07';

/**
 * 연금계좌 세액공제 (소득세법 제59조의3)
 *
 * 한도가 두 겹이다. 연금저축계좌는 연 600만원까지만 공제 대상이고,
 * IRP·퇴직연금까지 합친 금액은 연 900만원을 넘을 수 없다.
 * 그래서 연금저축에 900만원을 넣어도 300만원은 공제되지 않는다 — IRP로 넣어야 한다.
 *
 * 공제율은 15% 또는 12%이고, 여기에 소득세의 10%인 지방소득세가 따라 줄어
 * 실제로 돌아오는 비율은 16.5% 또는 13.2%가 된다.
 */
export function computePensionTax({ annualIncome = 0, incomeType = 'earned', pensionSaving = 0, irp = 0 }) {
  const income = Math.max(0, annualIncome);
  const threshold = incomeType === 'earned' ? LIMIT.highRateLimit : LIMIT.comprehensiveLimit;
  const rate = income <= threshold ? LIMIT.highRate : LIMIT.lowRate;

  const savingPaid = Math.max(0, pensionSaving);
  const irpPaid = Math.max(0, irp);

  // ① 연금저축은 600만원에서 먼저 자른다
  const savingEligible = Math.min(savingPaid, LIMIT.pensionOnlyCap);
  // ② IRP를 더한 합계를 900만원에서 자른다
  const eligible = Math.min(savingEligible + irpPaid, LIMIT.totalCap);
  const excluded = savingPaid + irpPaid - eligible;

  const incomeTaxCredit = Math.floor(eligible * rate);
  const localTaxCredit = Math.floor(incomeTaxCredit * LOCAL_INCOME_TAX_RATE);
  const totalCredit = incomeTaxCredit + localTaxCredit;

  // 남은 한도와, 그 한도를 채웠을 때 더 돌아오는 금액
  const savingRoom = Math.max(0, LIMIT.pensionOnlyCap - savingEligible);
  const totalRoom = Math.max(0, LIMIT.totalCap - eligible);
  const additionalIncomeTax = Math.floor(totalRoom * rate);
  const additionalCredit = additionalIncomeTax + Math.floor(additionalIncomeTax * LOCAL_INCOME_TAX_RATE);

  return {
    threshold,
    rate,
    savingPaid,
    irpPaid,
    savingEligible,
    eligible,
    excluded,
    incomeTaxCredit,
    localTaxCredit,
    totalCredit,
    savingRoom,
    totalRoom,
    additionalCredit,
    effectiveRate: rate * (1 + LOCAL_INCOME_TAX_RATE),
  };
}

export default {
  slug: 'pension-tax',
  category: '세금',
  title: '연금저축·IRP 세액공제 계산기 2026 — 900만원 채우면 얼마 돌려받나',
  h1: '연금저축·IRP 세액공제 계산기',
  summary:
    '연금저축 600만원·IRP 합산 900만원 한도 안에서 올해 낸 금액이 얼마를 돌려주는지 계산합니다. 총급여 5,500만원 기준 16.5%와 13.2%, 남은 한도와 추가 납입 시 더 받을 금액까지 보여줍니다.',
  keywords: [
    '연금저축 세액공제',
    'IRP 세액공제 계산기',
    '연금계좌 세액공제 900만원',
    '연말정산 연금저축',
    'ISA 만기 연금 전환',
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
  ],

  compute(v) {
    const r = computePensionTax(v);
    const thresholdText =
      v.incomeType === 'earned'
        ? `총급여 ${comma(r.threshold)}원 이하`
        : `종합소득금액 ${comma(r.threshold)}원 이하`;

    const rateLabel = v.incomeType === 'earned' ? '총급여' : '종합소득금액';

    return {
      ...r,
      headline: [
        { label: '돌려받는 세금 (지방세 포함)', value: r.totalCredit, unit: '원', primary: true },
        { label: '소득세 공제', value: r.incomeTaxCredit, unit: '원' },
        { label: '지방소득세 감면', value: r.localTaxCredit, unit: '원' },
        { label: '남은 공제 한도', value: r.totalRoom, unit: '원' },
      ],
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
              ? `기준 이하라 ${percent(LIMIT.highRate)}가 적용됩니다. 지방소득세까지 더하면 ${percent(r.effectiveRate)}입니다.`
              : `기준을 넘어 ${percent(LIMIT.lowRate)}가 적용됩니다. 지방소득세까지 더하면 ${percent(r.effectiveRate)}입니다.`,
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
          formula: `min(연금저축 ${comma(r.savingEligible)}원 + IRP ${comma(r.irpPaid)}원, ${comma(LIMIT.totalCap)}원)`,
          note: '연금저축과 IRP를 합쳐 900만원이 올해 공제의 천장입니다.',
          highlight: true,
          kind: 'money',
        },
        {
          label: '소득세 공제액',
          value: r.incomeTaxCredit,
          section: '공제액',
          formula: `${comma(r.eligible)}원 × ${percent(r.rate)}`,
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
          formula: `${comma(LIMIT.totalCap)}원 − ${comma(r.eligible)}원`,
          note:
            r.totalRoom > 0
              ? `12월 31일까지 ${comma(r.totalRoom)}원을 더 넣으면 ${comma(r.additionalCredit)}원을 더 돌려받을 수 있습니다. 연금저축에 남은 한도는 ${comma(r.savingRoom)}원이라, 그보다 더 넣으려면 IRP로 넣어야 합니다.`
              : '올해 공제 한도를 모두 채웠습니다.',
        },
      ],
      notes: [
        '이 금액은 <strong>세액공제 한도의 최대치</strong>입니다. 실제 환급액은 이미 낸 결정세액을 넘을 수 없습니다. 결정세액이 공제액보다 적으면 그만큼만 줄어듭니다.',
        '납입은 <strong>12월 31일까지</strong> 계좌에 들어간 돈만 그해 것으로 봅니다. 해가 바뀌면 지난해 몫을 채워 넣을 수 없습니다.',
        '연금저축에 600만원을 넘겨 넣은 돈은 IRP와 합쳐도 공제되지 않습니다. 900만원을 채우려면 연금저축 600만원 + IRP 300만원, 또는 IRP 단독 900만원이어야 합니다.',
        'ISA 만기 자금을 60일 안에 연금계좌로 옮기면 전환금액의 10%(최대 300만원)가 <strong>한도 위에 더해집니다.</strong> 이 계산기에는 반영하지 않았습니다.',
        '찾을 때 세금이 있습니다. 55세 이후 연금으로 받으면 연금소득세 3.3~5.5%, 중도해지하면 그동안 받은 공제액을 되돌리고 기타소득세 16.5%가 붙습니다.',
      ],
    };
  },

  faq: [
    {
      q: '연금저축 600만원, IRP 300만원이면 얼마 돌려받나요?',
      a: '총급여 5,500만원 이하라면 900만원 × 16.5% = 148만 5,000원, 초과라면 900만원 × 13.2% = 118만 8,000원입니다. 다만 이는 한도 기준 최대치이고, 실제로는 그해 결정세액 범위 안에서만 돌려받습니다.',
    },
    {
      q: '연금저축에 900만원을 넣으면 왜 300만원이 공제 안 되나요?',
      a: '법이 연금저축계좌는 600만원에서 먼저 자르고, 그 금액과 퇴직연금계좌 납입액을 합쳐 900만원까지만 인정하기 때문입니다(소득세법 제59조의3). 600만원을 넘긴 연금저축 납입액은 IRP로 옮겨도 그해 공제로 되살아나지 않습니다.',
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
