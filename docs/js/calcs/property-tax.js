import { PROPERTY_TAX } from '../data/rates.js?v=ca9fa0d62b';
import { progressiveTax } from '../lib/tax.js?v=ca9fa0d62b';
import { won, comma, percent } from '../lib/money.js?v=ca9fa0d62b';

/**
 * 재산세 — 주택 (지방세법 제110·111·111조의2·151조)
 *
 * 틀리기 쉬운 두 곳:
 *  1. 1세대 1주택 특례세율의 기준은 **공시가격 9억원 이하**다. 과세표준 9억이 아니다.
 *  2. 지방교육세는 **본세에만** 붙는다. 도시지역분을 포함하면 과다계산된다.
 */
export function computePropertyTax({ publishedPrice, singleHome = true, urbanArea = true, year = 2026 }) {
  const price = Math.max(0, publishedPrice || 0);
  const is2027 = Number(year) === 2027;

  // 1. 공정시장가액비율 — 1주택 특례(43~45%)는 지방세법 시행령 제109조에
  //    "2026년도에 납세의무가 성립하는 재산세"로만 정해져 있다. 2027년 1월 1일 시행
  //    시행령(대통령령 제37060호)도 이 조문을 고치지 않아, 시행령 개정 전까지 2027년
  //    성립분에는 기본 60%가 적용된다. (2027년 4~6월 시행령 개정 여부 확인 필요)
  const fairRatio =
    singleHome && !is2027
      ? PROPERTY_TAX.fairMarketRatio.singleHome.find((b) => price <= b.upTo).ratio
      : PROPERTY_TAX.fairMarketRatio.multiHome;

  const taxBase = won(price * fairRatio);

  // 2. 세율 — 1세대 1주택이면서 공시가격 9억 이하일 때만 특례세율.
  //    특례세율 적용기한은 2029년 12월 31일까지 3년 연장됐다(법률 제22177호, 2026.12.31 공포).
  const usedSpecialRate = singleHome && price <= PROPERTY_TAX.specialRateLimit;
  const brackets = usedSpecialRate ? PROPERTY_TAX.specialBrackets : PROPERTY_TAX.standardBrackets;
  const bracket = brackets.find((b) => taxBase <= b.upTo);
  const baseTax = progressiveTax(taxBase, brackets);

  // 3. 도시지역분 — 과세표준 × 0.14% (도시지역에 한함)
  const urbanTax = urbanArea ? won(taxBase * PROPERTY_TAX.urbanRate) : 0;

  // 4. 지방교육세 — 본세의 20%. 도시지역분은 대상이 아니다.
  const localEducationTax = won(baseTax * PROPERTY_TAX.localEducationRate);

  return {
    year: is2027 ? 2027 : 2026,
    fairRatio,
    taxBase,
    usedSpecialRate,
    rate: bracket.rate,
    baseTax,
    urbanTax,
    localEducationTax,
    total: baseTax + urbanTax + localEducationTax,
    firstHalf: won((baseTax + urbanTax + localEducationTax) / 2),
  };
}

export default {
  slug: 'property-tax',
  category: '부동산',
  title: '재산세 계산기 2026~2027 — 주택 재산세·도시지역분·지방교육세',
  h1: '재산세 계산기',
  summary:
    '공시가격을 넣으면 공정시장가액비율을 적용해 주택 재산세와 함께 붙는 도시지역분·지방교육세를 계산합니다. 1세대 1주택 특례세율(2029년까지 연장)과 2026년 비율(1주택 43~45%)·2027년 기본 비율(60%, 시행령 개정 전)을 골라 확인할 수 있습니다.',
  keywords: ['재산세 계산기', '주택 재산세', '공정시장가액비율 2026', '공정시장가액비율 2027', '1세대 1주택 재산세 특례', '재산세 납부'],
  featured: true,

  inputs: [
    {
      name: 'publishedPrice',
      label: '주택 공시가격',
      type: 'number',
      unit: '원',
      default: 500_000_000,
      min: 0,
      step: 10_000_000,
      hint: '실거래가가 아니라 공시가격입니다. 부동산공시가격알리미에서 확인할 수 있습니다.',
    },
    {
      name: 'singleHome',
      label: '1세대 1주택',
      type: 'checkbox',
      default: true,
      hint: '공시가격 9억원 이하이면 특례세율이 적용됩니다.',
    },
    {
      name: 'urbanArea',
      label: '도시지역',
      type: 'checkbox',
      default: true,
      hint: '도시지역이면 도시지역분(과세표준의 0.14%)이 추가됩니다.',
    },
    {
      name: 'year',
      label: '과세기준일 연도',
      type: 'select',
      default: '2026',
      options: [
        { value: '2026', label: '2026년 6월 1일 성립분 — 1세대 1주택 공정시장가액비율 43~45%' },
        { value: '2027', label: '2027년 6월 1일 성립분 — 시행령 개정 전 기본 60% (특례세율은 2029년까지 연장)' },
      ],
      hint: '2027년 1주택 공정시장가액비율(43~45%)은 2027년 1월 1일 현재 시행령에 없습니다. 시행령이 개정되기 전까지는 기본 비율 60%가 적용되므로, 2027년을 선택하면 60%로 계산합니다(2027년 4~6월 시행령 확인 필요).',
    },
  ],

  compute(v) {
    const r = computePropertyTax(v);

    return {
      ...r,
      headline: [
        { label: `연간 재산세 총액 (${r.year}년 성립분)`, value: r.total, unit: '원', primary: true },
        { label: '재산세 본세', value: r.baseTax, unit: '원' },
        { label: '과세표준', value: r.taxBase, unit: '원' },
        { label: '7월·9월 각 납부액', value: r.firstHalf, unit: '원' },
      ],
      breakdown: {
        title: '고지서에 찍히는 금액의 구성',
        segments: [
          { label: '재산세 본세', value: r.baseTax },
          { label: '도시지역분', value: r.urbanTax },
          { label: '지방교육세', value: r.localEducationTax },
        ],
      },
      steps: [
        {
          label: '공정시장가액비율',
          value: percent(r.fairRatio, 1),
          kind: 'text',
          formula: v.singleHome
            ? `1주택 · 공시가격 ${comma(v.publishedPrice)}원 구간`
            : '다주택·법인 60%',
          note: Number(v.year) === 2027
            ? v.singleHome
              ? '2027년 6월 1일 성립분은 1주택 공정시장가액비율 특례(43~45%)가 시행령에 없어 기본 60%로 계산했습니다. 시행령이 43~45%를 유지하면 이보다 적어집니다. 1세대 1주택 특례세율은 2029년 12월 31일까지 연장됐습니다.'
              : '다주택·법인은 연도와 관계없이 60%입니다.'
            : v.singleHome
              ? '2026년 성립분의 1주택 특례는 공시가격 3억 이하 43%, 6억 이하 44%, 초과 45%입니다. 이 비율은 시행령에 2026년도 성립분으로만 정해져 있어 2027년분은 아직 미정입니다.'
              : undefined,
          source: PROPERTY_TAX,
        },
        {
          label: '과세표준',
          value: r.taxBase,
          formula: `${comma(v.publishedPrice)}원 × ${percent(r.fairRatio, 1)}`,
          highlight: true,
        },
        {
          label: '적용 세율',
          value: percent(r.rate, 3),
          kind: 'text',
          formula: r.usedSpecialRate ? '1세대 1주택 특례세율' : '표준세율',
          note: r.usedSpecialRate
            ? '공시가격 9억원 이하 1세대 1주택에만 적용됩니다.'
            : v.singleHome
              ? '1주택이지만 공시가격이 9억원을 넘어 특례세율을 쓸 수 없습니다.'
              : '다주택자는 표준세율이 적용됩니다.',
          status: r.usedSpecialRate ? 'ok' : undefined,
        },
        {
          label: '재산세 본세',
          value: r.baseTax,
          formula: '과세표준 × 세율 − 누진공제',
        },
        {
          label: '도시지역분',
          value: r.urbanTax,
          formula: v.urbanArea ? `과세표준 × 0.14%` : '도시지역이 아니라 부과되지 않음',
        },
        {
          label: '지방교육세',
          value: r.localEducationTax,
          formula: '재산세 본세 × 20%',
          note: '도시지역분은 지방교육세 대상이 아닙니다. 본세에만 붙습니다.',
        },
        {
          label: '연간 총 납부액',
          value: r.total,
          formula: '본세 + 도시지역분 + 지방교육세',
          highlight: true,
        },
        {
          label: '7월 / 9월 각 납부액',
          value: r.firstHalf,
          formula: '주택분은 절반씩 두 번 나눠 냅니다',
          note: '연세액이 20만원 이하면 7월에 한 번에 부과됩니다.',
        },
      ],
      notes: [
        '<strong>과세기준일은 6월 1일</strong>입니다. 6월 1일에 소유하고 있던 사람이 그해 재산세를 전부 냅니다. 5월 31일에 팔면 안 내고, 6월 2일에 팔면 다 냅니다.',
        '<strong>세부담상한</strong>이 있습니다. 전년도 세액 대비 공시가격 3억 이하 105%, 6억 이하 110%, 초과 130%를 넘을 수 없습니다. 이 계산기는 전년도 세액을 모르므로 상한을 적용하지 않았습니다. 공시가격이 급등한 경우 실제 고지액은 이보다 적을 수 있습니다.',
        '2024년부터 <strong>과세표준상한제</strong>도 시행 중입니다(직전연도 과세표준의 105% 이내). 마찬가지로 반영하지 않았습니다.',
        '1세대 1주택 특례세율은 <strong>2026년 말 법 개정으로 2029년 12월 31일까지 3년 연장</strong>됐습니다(지방세법 제111조의2, 법률 제22177호, 2026.12.31 공포·2027.1.1 시행). 다만 공시가격에 곱하는 공정시장가액비율 특례(43~45%)는 시행령 제109조에 “2026년도에 납세의무가 성립하는 재산세”로만 정해져 있어 <strong>2027년 1월 1일 현재 미정</strong>입니다. 개정 전까지는 2027년 6월 1일 성립분에 기본 비율 60%가 적용되므로, 이 계산기의 2027년 선택은 60%로 계산합니다.',
        '종합부동산세는 별도입니다. 2027년 1월 1일 시행 종합부동산세법 개정(법률 제22153호, 2026.12.22 공포)으로 1세대 1주택자는 <strong>거주 시 공시가격 14억원, 비거주 시 12억원</strong>(부부공동명의 9억원·6억원)을 넘으면 부과되고, 그 밖의 개인은 9억원이 기준입니다.',
      ],
    };
  },

  faq: [
    {
      q: '재산세는 누가 내나요?',
      a: '<b>6월 1일 기준 소유자</b>가 냅니다. 6월 1일에 등기부상 소유자인 사람이 그해 재산세 전액을 부담합니다. 그래서 5월 말~6월 초 거래에서는 잔금일을 언제로 잡느냐가 수십만 원을 좌우합니다. 매도자는 5월 31일까지, 매수자는 6월 2일 이후를 선호합니다.',
    },
    {
      q: '공정시장가액비율이 뭔가요?',
      a: '공시가격 전체에 세금을 매기지 않고 일정 비율만 과세표준으로 삼는 제도입니다. 2026년 1주택자는 공시가격에 따라 43~45%, 다주택자·법인은 60%가 적용됩니다. 공시가격 5억원인 1주택이면 과세표준은 2억 2,000만원입니다.',
    },
    {
      q: '재산세는 언제 내나요?',
      a: '주택분은 7월(16~31일)과 9월(16~30일)에 절반씩 나눠 냅니다. 다만 연세액이 20만원 이하면 7월에 한 번에 부과됩니다.',
    },
    {
      q: '왜 계산한 금액보다 고지서가 적게 나오나요?',
      a: '세부담상한 때문일 수 있습니다. 전년도 세액 대비 일정 비율(공시가격에 따라 105~130%)을 넘지 못하도록 막고 있어서, 공시가격이 크게 오른 해에는 계산상 세액보다 적게 고지됩니다. 이 계산기는 전년도 세액을 모르므로 상한을 적용하지 않습니다.',
    },
  ],

  related: ['acquisition-tax', 'car-tax', 'pyeong'],
};
