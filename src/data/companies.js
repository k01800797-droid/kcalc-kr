/**
 * 회사별 성과급 페이지 데이터.
 *
 * ⚠️ 원칙: **지급률을 계산에 강제하지 않는다.**
 * 실제 지급률은 매년 실적·사업부·임단협에 따라 달라지고, 회사가 공식 발표한다.
 * 여기 적힌 상한(cap)은 입력 필드의 안내·최댓값으로만 쓰고 계산에 넣지 않는다.
 *
 * 계산에 실제로 영향을 주는 것은 **산정 기준**이다.
 *   basis: 'rate'        — 연봉 대비 % (삼성 OPI, 하이닉스 PS)
 *   basis: 'monthlyBase' — 월 기본급 대비 % (삼성 TAI, 하이닉스 PI)
 * 기준이 다르면 같은 "100%"라도 금액이 10배 넘게 차이 난다. 그래서 프리셋으로 제공한다.
 *
 * 제도 설명은 언론·채용 자료에 널리 알려진 구조를 정리한 것이며,
 * 회사 공식 자료가 아니다. 각 페이지에 그 사실을 명시한다.
 */
export const BONUS_COMPANIES = [
  {
    slug: 'samsung',
    name: '삼성전자',
    aliases: ['삼성', '삼성전자', 'samsung', '갤럭시', 'DS', 'DX'],
    intro:
      '삼성전자는 연초에 지급하는 OPI 와 상·하반기로 나눠 지급하는 TAI, 두 가지 성과급 제도를 운영하는 것으로 알려져 있습니다. 두 제도는 산정 기준이 달라 같은 지급률이라도 금액 차이가 큽니다.',
    schemes: [
      {
        key: 'opi',
        name: 'OPI (초과이익성과급)',
        formerly: '구 PS(Profit Sharing)',
        basis: 'rate',
        cap: 50,
        when: '연 1회 (연초)',
        desc: '사업부별 초과이익을 나누는 성과급입니다. <strong>연봉(개인 연봉) 대비 최대 50%</strong>가 상한으로 알려져 있으며, 실제 지급률은 사업부 실적에 따라 매년 달라집니다.',
      },
      {
        key: 'tai',
        name: 'TAI (목표달성장려금)',
        formerly: '구 PI(Productive Incentive)',
        basis: 'monthlyBase',
        cap: 100,
        when: '연 2회 (상·하반기)',
        desc: '반기 목표 달성도에 따라 지급합니다. <strong>월 기본급 대비 최대 100%</strong>가 상한으로 알려져 있습니다. 연봉이 아니라 기본급 기준이라 OPI 보다 금액이 훨씬 작습니다.',
      },
    ],
  },
  {
    slug: 'sk-hynix',
    name: 'SK하이닉스',
    aliases: ['하이닉스', 'SK하이닉스', 'hynix', 'sk'],
    intro:
      'SK하이닉스는 초과이익을 나누는 PS 와 생산성 목표에 연동된 PI 를 운영하는 것으로 알려져 있습니다. 삼성전자의 OPI·TAI 와 대응되는 구조입니다.',
    schemes: [
      {
        key: 'ps',
        name: 'PS (초과이익분배금)',
        basis: 'rate',
        cap: 50,
        when: '연 1회',
        desc: '회사 초과이익을 나누는 성과급입니다. <strong>연봉 대비 최대 50%</strong>가 상한으로 알려져 있으며, 반도체 업황에 따라 지급률 변동이 특히 큽니다.',
      },
      {
        key: 'pi',
        name: 'PI (생산성격려금)',
        basis: 'monthlyBase',
        cap: 100,
        when: '연 2회 (상·하반기)',
        desc: '생산성 목표 달성도에 따라 지급합니다. <strong>월 기본급 대비 최대 100%</strong>가 상한으로 알려져 있습니다.',
      },
    ],
  },
  {
    slug: 'hyundai',
    name: '현대자동차',
    aliases: ['현대차', '현대자동차', 'hyundai', '기아'],
    intro:
      '현대자동차의 성과급은 매년 임금·단체협약(임단협)에서 노사 합의로 정해집니다. 통상 <strong>기본급 대비 일정 비율 + 정액</strong> 형태로 발표되며, 별도의 특별성과급이 추가될 때도 있습니다.',
    schemes: [
      {
        key: 'base',
        name: '성과급 (임단협 합의분)',
        basis: 'monthlyBase',
        cap: 400,
        when: '연 1회 (합의 시점에 따라)',
        desc: '기본급 대비 비율로 발표되는 경우가 많습니다. 정액분이 함께 지급되면 그 금액은 "금액으로 입력" 방식으로 더해서 계산하세요.',
      },
    ],
  },
  {
    slug: 'lg',
    name: 'LG전자',
    aliases: ['엘지', 'LG', 'LG전자', 'lg'],
    intro:
      'LG전자의 성과급은 사업본부별 실적에 따라 달라집니다. 연봉 기준으로 발표되는 경우와 기본급 기준으로 발표되는 경우가 모두 있으므로, 발표된 기준에 맞는 입력 방식을 고르세요.',
    schemes: [
      {
        key: 'base',
        name: '경영성과급',
        basis: 'rate',
        cap: 100,
        when: '연 1회',
        desc: '사업본부 실적에 연동됩니다. 발표 기준(연봉 대비인지 기본급 대비인지)을 확인하고 그에 맞춰 계산하세요.',
      },
    ],
  },
];

export const bonusCompanyBySlug = Object.fromEntries(BONUS_COMPANIES.map((c) => [c.slug, c]));
