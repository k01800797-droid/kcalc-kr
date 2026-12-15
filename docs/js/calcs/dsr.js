import { DSR, DSR_LAW } from '../data/rates.js?v=fa224ea875';
import { comma, percent } from '../lib/money.js?v=fa224ea875';
import { computeLoan } from './loan.js?v=fa224ea875';

/** 만원 단위 절사 — 은행이 한도를 만원 단위로 내려 잡는 관행에 맞춘다. */
const floorToManwon = (n) => Math.max(0, Math.floor(n / 10_000) * 10_000);

/**
 * 스트레스 금리 가산폭.
 *   주택담보대출: 수도권·규제지역 3.0%p, 지방 1.5%p × 50% = 0.75%p (2027.6.30까지 — 금융위 2026.12.10 연장)
 *   신용대출·기타대출: 1.5%p (신용대출은 잔액 1억원 초과 시에만)
 * 변동금리 100% 적용을 가정한다. 5년 이상 고정금리는 0%, 혼합·주기형은 적용비율이 낮다.
 */
export function stressAddon({ loanType = 'mortgage', region = 'metro', stress = true } = {}) {
  if (!stress) return 0;
  if (loanType === 'mortgage') {
    return region === 'local'
      ? DSR.localMortgageStressRate * DSR.localMortgageStressRatio
      : DSR.metroMortgageStressRate;
  }
  return DSR.stressRate;
}

/**
 * 연간 원리금 상환액에서 대출 원금을 역산한다.
 *   원리금균등: 월 상환액 × (1 − (1+i)^−n) ÷ i
 *   원금균등: 첫해 원리금 = P×12/n + P×i×(12 − 66/n)
 *             → P = 첫해 원리금 ÷ (12/n + i×(12 − 66/n))
 * DSR은 첫해(가장 많이 갚는 해) 원리금으로 잡으므로 원금균등도 첫해 기준이다.
 */
export function maxPrincipalFor({ annualPayment, annualRate, months, method = 'equal-payment' }) {
  if (!(annualPayment > 0)) return 0;
  const n = Math.max(1, Math.round(months));
  const r = annualRate / 12;

  if (method === 'equal-principal') {
    const denominator = 12 / n + r * (12 - 66 / n);
    return denominator > 0 ? annualPayment / denominator : 0;
  }

  if (r === 0) return (annualPayment * n) / 12;
  const monthly = annualPayment / 12;
  return (monthly * (1 - Math.pow(1 + r, -n))) / r;
}

/** 특정 원금의 첫해 연간 원리금 상환액 (실제 금리 기준). */
export function annualRepaymentAt({ principal, annualRate, months, method = 'equal-payment' }) {
  const n = Math.max(1, Math.round(months));
  const r = annualRate / 12;
  if (method === 'equal-principal') {
    return principal * (12 / n + r * (12 - 66 / n));
  }
  if (r === 0) return (principal * 12) / n;
  const monthly = (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  return monthly * 12;
}

/** 실제 금리 기준 첫 달 납입액 — 대출 계산기와 같은 함수를 쓴다. */
export function monthlyPaymentAt({ principal, annualRate, months, method = 'equal-payment' }) {
  if (!(principal > 0)) return 0;
  return computeLoan({ principal, annualRate, months, method }).monthlyPayment;
}

export function computeDsr({
  annualIncome = 0,
  existingAnnualRepayment = 0,
  annualRate = 0.045,
  months = 360,
  method = 'equal-payment',
  sector = 'bank',
  loanType = 'mortgage',
  region = 'metro',
  stress = true,
} = {}) {
  const income = Math.max(0, annualIncome);
  const existing = Math.max(0, existingAnnualRepayment);
  const limitRate = sector === 'nonbank' ? DSR.nonBankLimit : DSR.bankLimit;
  const annualCapacity = income * limitRate;
  const room = Math.max(0, annualCapacity - existing);
  const alreadyOver = existing > annualCapacity;

  // 신용대출은 잔액이 1억원을 넘을 때만 스트레스 금리가 붙는다.
  // 스트레스 없이 계산한 한도가 1억원을 넘는지로 적용 여부를 정한다(보수적 판정).
  const noStressPrincipal = maxPrincipalFor({
    annualPayment: room,
    annualRate,
    months,
    method,
  });
  let addon = stressAddon({ loanType, region, stress });
  if (loanType === 'credit' && noStressPrincipal <= DSR.creditStressThreshold) addon = 0;

  const stressedRate = annualRate + addon;
  const rawPrincipal = maxPrincipalFor({
    annualPayment: room,
    annualRate: stressedRate,
    months,
    method,
  });
  const maxLoan = floorToManwon(rawPrincipal);

  const monthlyPayment = monthlyPaymentAt({
    principal: maxLoan,
    annualRate,
    months,
    method,
  });
  const newAnnualRepayment = annualRepaymentAt({
    principal: maxLoan,
    annualRate,
    months,
    method,
  });
  const dsrActual = income > 0 ? (existing + newAnnualRepayment) / income : 0;
  const dsrAtLimit = income > 0 ? (existing + room) / income : 0;

  return {
    annualIncome: income,
    existingAnnualRepayment: existing,
    limitRate,
    annualCapacity,
    room,
    alreadyOver,
    addon,
    stressedRate,
    maxLoan,
    monthlyPayment,
    newAnnualRepayment,
    dsrActual,
    dsrAtLimit,
    sector,
    loanType,
    method,
    region,
    stress,
  };
}

export default {
  slug: 'dsr',
  category: '금융',
  title: 'DSR 대출한도 계산기 2026 — 은행 40%·2금융 50%, 스트레스 DSR',
  h1: 'DSR 대출한도 계산기',
  summary:
    '연소득과 기존 대출 상환액, 신규 대출 금리·만기·상환방식을 넣으면 DSR 40%(은행권)·50%(2금융권) 안에서 최대 얼마까지 빌릴 수 있는지 역산합니다. 2027년 상반기 스트레스 DSR 금리까지 반영합니다.',
  keywords: [
    'DSR 계산기',
    'DSR 대출한도',
    '스트레스 DSR 계산',
    '주택담보대출 한도',
    '총부채원리금상환비율',
  ],
  featured: true,

  inputs: [
    {
      name: 'annualIncome',
      label: '연소득',
      type: 'number',
      unit: '원',
      default: 60_000_000,
      min: 0,
      step: 1_000_000,
      hint: '증빙소득 기준입니다. 배우자 소득을 합치면 배우자 명의 대출도 함께 넣어야 합니다.',
    },
    {
      name: 'existingAnnualRepayment',
      label: '기존 대출 연간 원리금 상환액',
      type: 'number',
      unit: '원',
      default: 12_000_000,
      min: 0,
      step: 1_000_000,
      hint: '주담대·신용대출·카드론 등 모든 가계대출의 1년 원리금 합계입니다. 이자만 내는 대출도 DSR은 원금을 나눠 잡습니다.',
    },
    {
      name: 'annualRate',
      label: '신규 대출 금리',
      type: 'number',
      unit: '%',
      default: 4.5,
      min: 0,
      max: 30,
      step: 0.1,
      scale: 0.01,
      hint: '실제 적용 금리입니다. 스트레스 금리는 심사할 때만 더하고 실제 금리에는 붙지 않습니다.',
    },
    {
      name: 'months',
      label: '대출 기간',
      type: 'number',
      unit: '개월',
      default: 360,
      min: 1,
      max: 600,
      step: 12,
      hint: '30년이면 360개월입니다.',
    },
    {
      name: 'method',
      label: '상환 방식',
      type: 'select',
      default: 'equal-payment',
      options: [
        { value: 'equal-payment', label: '원리금균등 — 매달 같은 금액' },
        { value: 'equal-principal', label: '원금균등 — 처음에 많이, 갈수록 적게' },
      ],
    },
    {
      name: 'sector',
      label: '금융권',
      type: 'select',
      default: 'bank',
      options: [
        { value: 'bank', label: '은행권 — DSR 40%' },
        { value: 'nonbank', label: '2금융권 — DSR 50%' },
      ],
    },
    {
      name: 'loanType',
      label: '신규 대출 종류',
      type: 'select',
      default: 'mortgage',
      options: [
        { value: 'mortgage', label: '주택담보대출' },
        { value: 'credit', label: '신용대출' },
        { value: 'other', label: '기타 대출' },
      ],
    },
    {
      name: 'region',
      label: '주택 소재지',
      type: 'select',
      default: 'metro',
      showWhen: { field: 'loanType', values: ['mortgage'] },
      options: [
        { value: 'metro', label: '수도권·규제지역 — 스트레스 3.0%p' },
        { value: 'local', label: '지방 — 스트레스 0.75%p' },
      ],
      hint: '지방 주담대는 2027년 6월 30일까지 2단계(1.5%p의 50%)가 적용됩니다. 금융위원회가 2026년 12월 10일 2027년 상반기 운영 방안에서 한 차례 더 연장했습니다.',
    },
    {
      name: 'stress',
      label: '스트레스 DSR 적용',
      type: 'checkbox',
      default: true,
      hint: '끄면 스트레스 금리 없이 계산합니다. 2025년 7월부터 전 업권 가계대출에 적용됩니다.',
    },
  ],

  compute(v) {
    const r = computeDsr(v);
    const methodLabel = v.method === 'equal-principal' ? '원금균등' : '원리금균등';
    const loanLabel = v.loanType === 'mortgage' ? '주택담보대출' : v.loanType === 'credit' ? '신용대출' : '기타 대출';

    const rateRows = [3.5, 4.0, 4.5, 5.0, 5.5].map((pct) => {
      const rate = pct / 100;
      let addon = stressAddon({ loanType: v.loanType, region: v.region, stress: v.stress });
      const noStress = maxPrincipalFor({ annualPayment: r.room, annualRate: rate, months: v.months, method: v.method });
      if (v.loanType === 'credit' && noStress <= DSR.creditStressThreshold) addon = 0;
      const principal = floorToManwon(
        maxPrincipalFor({ annualPayment: r.room, annualRate: rate + addon, months: v.months, method: v.method }),
      );
      const monthly = monthlyPaymentAt({ principal, annualRate: rate, months: v.months, method: v.method });
      return [`${pct.toFixed(1)}%`, principal, monthly];
    });

    return {
      ...r,
      headline: [
        { label: '최대 대출 가능액', value: r.maxLoan, unit: '원', primary: true },
        { label: '월 상환액 (실제 금리)', value: r.monthlyPayment, unit: '원' },
        { label: 'DSR (실제 금리 기준)', value: r.dsrActual, unit: '%', kind: 'percent' },
        { label: '적용 DSR 한도', value: r.limitRate, unit: '%', kind: 'percent' },
      ],
      breakdown:
        r.room > 0
          ? {
              title: `연소득의 ${percent(r.limitRate, 0)} 안에서 갚을 수 있는 돈`,
              segments: [
                { label: '기존 대출 연 원리금', value: r.existingAnnualRepayment },
                { label: '신규 대출 연 원리금', value: r.room },
              ],
            }
          : undefined,
      steps: [
        {
          label: 'DSR 한도',
          value: percent(r.limitRate, 0),
          kind: 'text',
          formula: `${v.sector === 'bank' ? '은행권' : '2금융권'} 차주단위 DSR ${percent(r.limitRate, 0)}`,
          source: DSR_LAW.ratio,
        },
        {
          label: '연간 상환 여력',
          value: r.annualCapacity,
          formula: `연소득 ${comma(r.annualIncome)}원 × ${percent(r.limitRate, 0)}`,
          highlight: true,
        },
        {
          label: '기존 대출 연 원리금',
          value: r.existingAnnualRepayment,
          formula: '보유한 모든 가계대출의 1년 원리금 합계',
        },
        {
          label: '신규 대출에 쓸 수 있는 연 원리금',
          value: r.room,
          formula: `연간 상환 여력 ${comma(r.annualCapacity)}원 − 기존 대출 ${comma(r.existingAnnualRepayment)}원`,
          note: r.alreadyOver
            ? '기존 대출만으로 이미 DSR 한도를 넘었습니다. 신규 대출은 사실상 어렵습니다.'
            : undefined,
          highlight: true,
        },
        {
          label: '스트레스 금리',
          value: percent(r.addon, 2),
          kind: 'text',
          formula:
            r.addon === 0
              ? '적용하지 않음'
              : v.loanType === 'mortgage'
                ? v.region === 'local'
                  ? '지방 주담대 1.5%p × 50% = 0.75%p (2027.6.30까지)'
                  : '수도권·규제지역 주담대 3.0%p'
                : `3단계 스트레스 금리 1.5%p${v.loanType === 'credit' ? ' (잔액 1억원 초과 시)' : ''}`,
          source: DSR_LAW.stress,
        },
        {
          label: '한도 산정 금리',
          value: percent(r.stressedRate, 2),
          kind: 'text',
          formula: `실제 금리 ${percent(v.annualRate, 2)} + 스트레스 ${percent(r.addon, 2)}`,
        },
        {
          label: `최대 대출 가능액 (${methodLabel})`,
          value: r.maxLoan,
          formula:
            v.method === 'equal-principal'
              ? `첫해 원리금 ${comma(r.room)}원 ÷ (12/개월수 + 월이율 × (12 − 66/개월수))`
              : `월 ${comma(r.room / 12)}원을 ${v.months}개월 원리금균등으로 갚는 원금`,
          note: '만원 단위로 내려 잡았습니다.',
          highlight: true,
        },
        {
          label: '월 상환액 (실제 금리)',
          value: r.monthlyPayment,
          formula: `${loanLabel} ${comma(r.maxLoan)}원 · ${percent(v.annualRate, 2)} · ${v.months}개월 · ${methodLabel}`,
        },
        {
          label: 'DSR (실제 금리 기준)',
          value: r.dsrActual,
          kind: 'percent',
          formula: `(기존 ${comma(r.existingAnnualRepayment)}원 + 신규 ${comma(r.newAnnualRepayment)}원) ÷ 연소득 ${comma(r.annualIncome)}원`,
          highlight: true,
        },
      ],
      notes: [
        'DSR 규제는 <strong>총대출액이 1억원을 초과</strong>하는 차주에게 적용됩니다(신청 금액 포함, 마이너스통장은 한도 기준). 계산 결과가 1억원 이하라면 DSR이 아니라 LTV·총부채한도·주택가격별 한도가 먼저 걸릴 수 있습니다.',
        '주택담보대출은 LTV(담보가치 대비)와 주택가격별 한도(예: 15억원 이하 주택 6억원)가 별도로 적용됩니다. DSR은 그중 하나의 기준일 뿐입니다.',
        '스트레스 금리는 <strong>한도 심사에만</strong> 쓰고 실제 대출금리에는 더하지 않습니다.',
        '변동금리 100% 적용을 가정했습니다. 5년 이상 고정금리는 스트레스 적용비율이 0%, 혼합형·주기형은 고정 비중에 따라 20~80%로 낮아집니다.',
        '신용대출은 총 잔액이 1억원을 초과할 때만 스트레스 금리가 붙고, DSR 원금은 일시상환이면 5년, 분할상환이면 약정만기(최장 10년)로 나눠 잡습니다. 이 계산기는 신규 대출을 분할상환으로 봅니다.',
        '전세자금대출은 원금이 DSR에서 빠지고 이자만 반영됩니다. 카드론·마이너스통장 등 기존 부채의 산정 방식은 금융회사 심사와 다를 수 있습니다.',
      ],
      table: {
        title: '금리별 최대 대출 한도 (같은 조건)',
        columns: ['금리', '최대 대출', '월 상환액 (실제 금리)'],
        rows: rateRows,
      },
    };
  },

  faq: [
    {
      q: 'DSR 40%면 연봉의 40%까지 빌릴 수 있다는 뜻인가요?',
      a: '아니요. <b>1년에 갚는 원리금</b>이 연소득의 40%를 넘지 않는다는 뜻입니다. 연봉 6,000만원이면 연 원리금 2,400만원이 한도이고, 이를 30년 원리금균등으로 나누면 대출 원금은 금리에 따라 달라집니다. 금리가 높을수록 같은 원리금으로 빌릴 수 있는 원금은 줄어듭니다.',
    },
    {
      q: '은행 40%, 2금융권 50%가 맞나요?',
      a: '네. 2026년 하반기 기준 은행권 차주단위 DSR은 40%, 저축은행·보험·여전·상호금융 등 2금융권은 50%입니다. 총대출액 1억원 초과 차주에게 적용됩니다.',
    },
    {
      q: '스트레스 DSR은 왜 붙나요?',
      a: '금리가 오르면 상환 부담이 커지는데, 대출 심사 때 현재 금리만 보면 한도가 지나치게 커집니다. 그래서 심사에서만 금리를 더 얹어(스트레스 금리) 미래 금리 상승을 반영합니다. 실제로 내는 금리에는 붙지 않습니다.',
    },
    {
      q: '계산한 한도보다 은행에서 적게 나옵니다.',
      a: 'DSR 외에 LTV, 주택가격별 대출 한도, 신용대출 산정만기, 기존 대출의 실제 약정 조건, 금융회사 내부 기준이 함께 적용되기 때문입니다. 특히 수도권 주담대는 스트레스 금리 3.0%p와 LTV가 동시에 걸립니다.',
    },
    {
      q: '기존 대출 연 원리금은 어떻게 넣나요?',
      a: '각 대출의 1년치 원금과 이자를 더한 금액입니다. 원리금균등이면 월 납입액 × 12, 원금균등이면 첫해 납입액, 만기일시라면 이자에 원금을 산정기간(최대 10년)으로 나눈 금액을 더합니다. 정확한 값은 금융회사의 DSR 산정 내역을 확인하는 것이 가장 좋습니다.',
    },
  ],

  related: ['loan', 'jeonse', 'transfer-tax'],
};
