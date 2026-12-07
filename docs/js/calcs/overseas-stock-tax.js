import { OVERSEAS_STOCK_TAX as TAX, OVERSEAS_STOCK_TAX_LAW as LAW } from '../data/rates.js?v=2026-12-07';
import { comma, percent } from '../lib/money.js?v=2026-12-07';

/**
 * 해외주식 양도소득세.
 *
 * 계산 구조 (소득세법 제118조의2~6):
 *   양도가액 − 취득가액 − 필요경비 = 양도차익
 *   양도차익 − 기본공제 250만원 = 과세표준
 *   과세표준 × 20% = 소득세 (중소기업 주식은 10%)
 *   소득세 − 외국납부세액공제 + 지방소득세(소득세의 10%) = 납부할 세액
 *
 * 국내주식 대주주와 달리 과세표준 3억원 초과 25% 구간이 없다. 20% 단일세율이다.
 * 국내주식과 해외주식의 손익은 통산되지만, 기본공제 250만원은 합산해 한 번만 적용한다.
 */
export function computeOverseasStockTax({
  mode = 'trade',
  proceeds = 0,
  cost = 0,
  fees = 0,
  gain = 0,
  foreignTax = 0,
} = {}) {
  const tradeGain = Math.max(0, proceeds) - Math.max(0, cost) - Math.max(0, fees);
  const grossGain = mode === 'trade' ? tradeGain : gain;
  const positiveGain = Math.max(0, grossGain);

  const deduction = Math.min(positiveGain, TAX.basicDeduction);
  const taxBase = Math.max(0, positiveGain - TAX.basicDeduction);
  const incomeTax = Math.round(taxBase * TAX.incomeTaxRate);

  const foreignTaxPaid = Math.max(0, foreignTax);
  // 외국납부세액공제는 산출세액을 한도로 한다. 한도를 넘는 금액은 이월되지 않는다.
  const foreignCredit = Math.min(foreignTaxPaid, incomeTax);
  const incomeTaxAfterCredit = incomeTax - foreignCredit;

  // 개인지방소득세는 외국납부세액공제 후 소득세액의 10%다.
  const localTax = Math.round(incomeTaxAfterCredit * TAX.localIncomeTaxRate);
  const total = incomeTaxAfterCredit + localTax;

  return {
    mode,
    grossGain,
    deduction,
    taxBase,
    incomeTax,
    foreignTaxPaid,
    foreignCredit,
    incomeTaxAfterCredit,
    localTax,
    total,
    effectiveRate: positiveGain > 0 ? total / positiveGain : 0,
    isLoss: grossGain < 0,
    taxable: taxBase > 0,
  };
}

/** 연간 양도차익별 세액 예시 — 표와 테스트가 같은 함수를 쓴다. */
export function totalTaxForGain(gain) {
  return computeOverseasStockTax({ mode: 'profit', gain }).total;
}

export default {
  slug: 'overseas-stock-tax',
  category: '금융',
  title: '해외주식 양도소득세 계산기 2026 — 250만원 공제·22% 세율',
  h1: '해외주식 양도소득세 계산기',
  summary:
    '미국·일본 등 해외주식을 팔아 생긴 연간 양도차익에서 기본공제 250만원을 빼고, 소득세 20%와 지방소득세 2%를 합친 22%로 납부할 세액을 계산합니다. 매수·매도 금액과 수수료, 외국납부세액공제까지 한 번에 정리합니다.',
  keywords: [
    '해외주식 양도소득세 계산기',
    '해외주식 양도세',
    '미국주식 양도소득세',
    '양도소득세 250만원 공제',
    '해외주식 22%',
  ],

  inputs: [
    {
      name: 'mode',
      label: '계산 방식',
      type: 'select',
      default: 'trade',
      options: [
        { value: 'trade', label: '매수·매도 금액으로 계산' },
        { value: 'profit', label: '연간 양도차익을 직접 입력' },
      ],
    },
    {
      name: 'proceeds',
      label: '연간 매도 금액 합계',
      type: 'number',
      unit: '원',
      default: 30_000_000,
      min: 0,
      step: 1_000_000,
      showWhen: { field: 'mode', values: ['trade'] },
      hint: '한 해 동안 판 해외주식의 매도 금액을 모두 더합니다.',
    },
    {
      name: 'cost',
      label: '연간 매수 금액 합계',
      type: 'number',
      unit: '원',
      default: 20_000_000,
      min: 0,
      step: 1_000_000,
      showWhen: { field: 'mode', values: ['trade'] },
      hint: '판 주식의 취득가액입니다. 보유 중인 다른 주식의 매수액은 넣지 않습니다.',
    },
    {
      name: 'fees',
      label: '수수료·제비용',
      type: 'number',
      unit: '원',
      default: 100_000,
      min: 0,
      step: 10_000,
      showWhen: { field: 'mode', values: ['trade'] },
      hint: '증권사 수수료, 환전 수수료, 해외 거래세 등 양도에 직접 든 비용입니다.',
    },
    {
      name: 'gain',
      label: '연간 양도차익',
      type: 'number',
      unit: '원',
      default: 10_000_000,
      step: 1_000_000,
      showWhen: { field: 'mode', values: ['profit'] },
      hint: '매도 금액 − 매수 금액 − 필요경비를 직접 계산해 넣으세요.',
    },
    {
      name: 'foreignTax',
      label: '외국납부세액',
      type: 'number',
      unit: '원',
      default: 0,
      min: 0,
      step: 10_000,
      advanced: true,
      hint: '현지에서 이미 낸 양도세가 있으면 세액공제 또는 필요경비 산입을 선택할 수 있습니다. 여기서는 세액공제로 계산합니다.',
    },
  ],

  compute(v) {
    const r = computeOverseasStockTax(v);

    const steps = [
      {
        label: '양도차익',
        value: r.grossGain,
        formula:
          v.mode === 'trade'
            ? `매도 ${comma(v.proceeds)}원 − 매수 ${comma(v.cost)}원 − 제비용 ${comma(v.fees)}원`
            : '연간 양도차익 직접 입력',
        source: LAW.scope,
        highlight: true,
      },
      {
        label: '양도소득 기본공제',
        value: r.deduction,
        formula: '국내주식·해외주식 합산 연 250만원 (1년에 한 번)',
        source: LAW.deduction,
      },
      {
        label: '과세표준',
        value: r.taxBase,
        formula: `양도차익 ${comma(r.grossGain)}원 − 기본공제 ${comma(r.deduction)}원`,
      },
      {
        label: '적용 세율',
        value: percent(TAX.incomeTaxRate),
        kind: 'text',
        formula: '해외주식 20% 단일세율 (중소기업 주식은 10%) — 3억원 초과 25% 구간 없음',
        source: LAW.rate,
      },
      {
        label: '소득세',
        value: r.incomeTax,
        formula: `과세표준 ${comma(r.taxBase)}원 × 20%`,
        highlight: true,
      },
    ];

    if (r.foreignTaxPaid > 0) {
      steps.push({
        label: '외국납부세액공제',
        value: r.foreignCredit,
        formula: `min(외국납부세액 ${comma(r.foreignTaxPaid)}원, 소득세 ${comma(r.incomeTax)}원)`,
        note:
          r.foreignTaxPaid > r.incomeTax
            ? '공제 한도(산출세액)를 넘는 금액은 공제되지 않고 이월되지도 않습니다.'
            : undefined,
        source: LAW.foreignCredit,
      });
    }

    steps.push(
      {
        label: '지방소득세',
        value: r.localTax,
        formula: `소득세 ${comma(r.incomeTaxAfterCredit)}원 × 10%`,
        source: LAW.local,
      },
      {
        label: '납부할 세액',
        value: r.total,
        formula: '소득세 − 외국납부세액공제 + 지방소득세',
        highlight: true,
      },
    );

    return {
      ...r,
      headline: [
        { label: '납부할 세액 (지방세 포함)', value: r.total, unit: '원', primary: true },
        { label: '과세표준', value: r.taxBase, unit: '원' },
        { label: '소득세', value: r.incomeTax, unit: '원' },
        { label: '양도차익 대비 실효세율', value: r.effectiveRate, unit: '%', kind: 'percent' },
      ],
      breakdown:
        r.total > 0
          ? {
              title: '납부할 세액의 구성',
              segments: [
                { label: r.foreignCredit > 0 ? '소득세 (외국납부세액공제 후)' : '소득세', value: r.incomeTaxAfterCredit },
                { label: '지방소득세', value: r.localTax },
              ],
            }
          : undefined,
      steps,
      notes: [
        r.isLoss
          ? '<strong>양도차손</strong>이라 납부할 세액이 없습니다. 해외주식 양도차손은 같은 해 국내주식(대주주·비상장주식) 양도차익과 통산할 수 있지만, 다음 해로 이월되지는 않습니다.'
          : '국내주식과 해외주식의 손익은 같은 해에 통산해 신고할 수 있습니다. 다만 기본공제 250만원은 국내·해외를 합쳐 1년에 한 번만 적용됩니다.',
        '신고·납부 기한은 양도일이 속한 해의 <strong>다음 해 5월 1일~31일</strong>입니다. 2025년 귀속분은 5월 31일이 일요일이라 <strong>2026년 6월 1일</strong>까지였습니다. 국내주식과 달리 예정신고는 없고 확정신고만 합니다.',
        '중소기업이 발행한 주식은 10% 세율이 적용됩니다. 이 계산기는 일반 해외주식 기준인 20%로 계산합니다.',
        '현지에서 낸 양도세는 <strong>세액공제</strong>와 <strong>필요경비 산입</strong> 중 하나를 선택할 수 있습니다. 둘 다 하면 이중공제가 됩니다.',
        '실제 신고에서는 취득일·양도일의 환율로 원화 환산합니다. 이 계산기는 입력한 원화 금액을 그대로 씁니다.',
        '해외주식형 ETF도 회사형(법인형)이면 양도소득세 대상이지만, 국내 상장 ETF는 배당소득으로 과세됩니다. 상품 구조를 확인하세요.',
      ],
      table: {
        title: '연간 양도차익별 납부 세액 (지방세 포함)',
        columns: ['연간 양도차익', '과세표준', '납부할 세액'],
        rows: [5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000, 300_000_000].map((g) => [
          g,
          Math.max(0, g - TAX.basicDeduction),
          totalTaxForGain(g),
        ]),
      },
    };
  },

  faq: [
    {
      q: '해외주식 양도소득세는 얼마인가요?',
      a: '한 해 동안 해외주식을 팔아 생긴 양도차익에서 기본공제 250만원을 뺀 금액에 <b>소득세 20%</b>를 매기고, 여기에 소득세의 10%인 <b>지방소득세</b>를 더합니다. 합치면 <b>22%</b>입니다. 양도차익이 1,000만원이면 과세표준 750만원, 소득세 150만원, 지방소득세 15만원으로 총 165만원입니다.',
    },
    {
      q: '3억원이 넘으면 세율이 25%로 오르나요?',
      a: '해외주식은 아닙니다. 20% 단일세율입니다. 과세표준 3억원까지 20%, 초과분 25%인 누진세율은 <b>국내주식 대주주(중소기업 외)</b>에게 적용되는 세율입니다. 해외주식은 중소기업 주식만 10%이고 나머지는 20%입니다.',
    },
    {
      q: '250만원 공제는 주식마다 받나요?',
      a: '아니요. 국내주식과 해외주식을 합쳐 <b>1년에 한 번, 250만원</b>입니다. 여러 증권사에 계좌가 있어도 모두 합산합니다. 배당소득의 2,000만원 공제와는 별개입니다.',
    },
    {
      q: '손실이 나면 세금을 돌려받을 수 있나요?',
      a: '손실만 있으면 납부할 세액이 없습니다. 같은 해 국내주식(대주주·비상장주식) 양도차익이 있으면 손익통산으로 차감할 수 있지만, <b>다음 해로 이월공제되지는 않습니다</b>. 그래서 같은 해에 이익과 손실을 함께 정리하는 것이 유리할 수 있습니다.',
    },
    {
      q: '신고를 안 하면 어떻게 되나요?',
      a: '무신고 가산세 20%(부정행위는 40%)와 납부지연 가산세가 붙습니다. 해외주식은 증권사가 대신 신고해 주지 않으므로 투자자가 직접 홈택스에서 확정신고해야 합니다.',
    },
  ],

  related: ['dividend', 'stock-average', 'transfer-tax'],
};
