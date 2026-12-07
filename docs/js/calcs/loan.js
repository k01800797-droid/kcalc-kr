import { comma } from '../lib/money.js?v=204412d2dc';

export const METHODS = {
  'equal-payment': '원리금균등상환',
  'equal-principal': '원금균등상환',
  bullet: '만기일시상환',
};

/**
 * 대출 상환 스케줄을 만든다.
 *
 * 반올림 처리: 회차마다 원 단위로 반올림하면 합계가 원금과 어긋난다.
 * 마지막 회차가 잔액을 전부 흡수하게 만들어 원금 합계를 정확히 맞춘다.
 */
export function computeLoan({ principal, annualRate, months, method = 'equal-payment' }) {
  const r = annualRate / 12;
  const n = Math.max(1, Math.round(months));

  let basePayment = 0;
  if (method === 'equal-payment') {
    basePayment =
      r === 0
        ? principal / n
        : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }
  const monthlyPaymentRounded = Math.round(basePayment);
  const evenPrincipal = Math.round(principal / n);

  const schedule = [];
  let balance = principal;
  let totalInterest = 0;

  for (let i = 1; i <= n; i += 1) {
    const isLast = i === n;
    const interest = Math.round(balance * r);

    let principalPart;
    if (isLast) {
      principalPart = balance; // 잔액 전부 상환 -> 원금 합계가 정확히 맞는다
    } else if (method === 'equal-payment') {
      principalPart = monthlyPaymentRounded - interest;
    } else if (method === 'equal-principal') {
      principalPart = evenPrincipal;
    } else {
      principalPart = 0; // 만기일시: 이자만 낸다
    }

    balance -= principalPart;
    totalInterest += interest;
    schedule.push({
      no: i,
      payment: principalPart + interest,
      principal: principalPart,
      interest,
      balance,
    });
  }

  const firstPayment = schedule[0].payment;

  return {
    method,
    methodLabel: METHODS[method],
    monthlyPayment: method === 'equal-payment' ? monthlyPaymentRounded : firstPayment,
    firstPayment,
    lastPayment: schedule.at(-1).payment,
    totalInterest,
    totalPayment: principal + totalInterest,
    schedule,
  };
}

export default {
  slug: 'loan',
  category: '금융',
  title: '대출 이자 계산기 — 원리금균등·원금균등·만기일시 상환 비교',
  h1: '대출 이자 계산기',
  summary:
    '대출 원금·금리·기간을 넣으면 세 가지 상환 방식의 월 납입액과 총 이자를 비교하고, 회차별 상환 스케줄을 전부 보여줍니다.',
  keywords: ['대출 이자 계산기', '원리금균등상환 계산', '주택담보대출 계산기', '대출 상환 스케줄'],
  featured: true,

  inputs: [
    {
      name: 'principal',
      label: '대출 원금',
      type: 'number',
      unit: '원',
      default: 300_000_000,
      min: 0,
      step: 10_000_000,
    },
    {
      name: 'annualRate',
      label: '연 이자율',
      type: 'number',
      unit: '%',
      default: 4.5,
      min: 0,
      max: 30,
      step: 0.1,
      scale: 0.01,
    },
    {
      name: 'months',
      label: '상환 기간',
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
        { value: 'bullet', label: '만기일시 — 이자만 내다 만기에 원금' },
      ],
    },
  ],

  compute(v) {
    const r = computeLoan(v);
    const others = Object.keys(METHODS)
      .filter((m) => m !== v.method)
      .map((m) => ({ method: m, label: METHODS[m], ...computeLoan({ ...v, method: m }) }));

    return {
      ...r,
      comparison: others,
      headline: [
        { label: '첫 달 납입액', value: r.firstPayment, unit: '원', primary: true },
        { label: '총 이자', value: r.totalInterest, unit: '원' },
        { label: '총 상환액', value: r.totalPayment, unit: '원' },
        { label: '마지막 달 납입액', value: r.lastPayment, unit: '원' },
      ],
      breakdown: {
        title: `총 ${comma(r.totalPayment)}원을 갚습니다. 그중 이자가 이만큼입니다`,
        segments: [
          { label: '원금', value: v.principal },
          { label: '이자', value: r.totalInterest },
        ],
      },
      steps: [
        {
          label: '상환 방식',
          value: r.methodLabel,
          kind: 'text',
          formula:
            v.method === 'equal-payment'
              ? '매월 원금+이자 합계가 같도록 고정. 초기엔 이자 비중이 크다.'
              : v.method === 'equal-principal'
                ? '매월 갚는 원금이 같고, 이자는 잔액에 붙어 점점 줄어든다.'
                : '매월 이자만 내고 만기에 원금을 한 번에 갚는다.',
        },
        {
          label: '월 이자율',
          value: `${(v.annualRate * 100).toFixed(4)}% ÷ 12 = ${((v.annualRate / 12) * 100).toFixed(4)}%`,
          kind: 'text',
        },
        { label: '첫 달 이자', value: r.schedule[0].interest, formula: `대출잔액 × 월 이자율` },
        { label: '첫 달 원금', value: r.schedule[0].principal, formula: '납입액 − 이자' },
        { label: '총 이자', value: r.totalInterest, highlight: true },
        {
          label: '총 상환액',
          value: r.totalPayment,
          formula: `원금 ${comma(v.principal)}원 + 이자`,
          highlight: true,
        },
      ],
      notes: [
        '중도상환수수료, 인지세, 근저당 설정비 등 부대비용은 반영하지 않았습니다.',
        '변동금리 대출이라면 금리가 바뀔 때마다 남은 회차의 납입액이 다시 계산됩니다. 이 표는 금리가 끝까지 고정된다고 가정합니다.',
        '거치기간(원금 상환을 미루는 기간)은 반영하지 않았습니다.',
      ],
      table: {
        title: '회차별 상환 스케줄',
        columns: ['회차', '납입액', '원금', '이자', '잔액'],
        rows: r.schedule.map((row) => [row.no, row.payment, row.principal, row.interest, row.balance]),
        collapsible: true,
      },
    };
  },

  faq: [
    {
      q: '원리금균등과 원금균등 중 뭐가 유리한가요?',
      a: '총 이자만 보면 원금균등이 항상 적습니다. 원금을 초반에 더 많이 갚아 잔액이 빨리 줄기 때문입니다. 대신 초기 부담이 큽니다. 매달 나가는 돈을 예측하기 쉬운 쪽을 원하면 원리금균등, 이자를 아끼고 초기 부담을 감당할 수 있으면 원금균등이 낫습니다.',
    },
    {
      q: '월 이자율은 어떻게 계산되나요?',
      a: '연 이자율을 12로 나눕니다. 연 4.5%면 월 0.375%이고, 이 이율이 매달 남은 대출 잔액에 붙습니다.',
    },
    {
      q: '중도상환하면 이자를 얼마나 아끼나요?',
      a: '남은 기간의 이자가 통째로 사라지므로 절감액이 큽니다. 다만 보통 3년 이내 중도상환에는 수수료(잔액의 0.5~1.4%)가 붙으므로, 절감되는 이자와 수수료를 비교해야 합니다.',
    },
  ],

  related: ['deposit', 'acquisition-tax', 'jeonse'],
};
