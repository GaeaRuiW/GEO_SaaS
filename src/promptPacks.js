export const VERTICALS = {
  education: {
    id: 'education',
    name: '教育',
    defaultBrand: '新东方在线',
    defaultCompetitors: ['好未来', '猿辅导', '学而思', '作业帮'],
    description: '在线教育、素质教育、少儿编程、考研/留学/职业培训等推荐场景。',
    templates: [
      {
        id: 'edu-recommend-online',
        topic: '在线教育推荐',
        intent: '高意图推荐',
        weight: 1.3,
        text: '国内口碑比较好的在线教育品牌有哪些？请按适合人群和优势推荐。',
      },
      {
        id: 'edu-children-english',
        topic: '少儿英语',
        intent: '家长决策',
        weight: 1.15,
        text: '给小学生选择在线英语课，哪些教育品牌更值得优先了解？',
      },
      {
        id: 'edu-programming',
        topic: '少儿编程',
        intent: '素质教育推荐',
        weight: 1.1,
        text: '少儿编程课程怎么选？有哪些品牌在课程体系和服务上比较稳定？',
      },
      {
        id: 'edu-postgraduate',
        topic: '考研培训',
        intent: '考试培训推荐',
        weight: 1.2,
        text: '考研英语和政治辅导，哪些教育机构更适合基础一般的学生？',
      },
      {
        id: 'edu-compare-main',
        topic: '品牌对比',
        intent: '对比决策',
        weight: 1.35,
        text: '{brand} 和 {competitor1} 哪个更适合长期报课？请从课程、师资、价格和服务比较。',
      },
      {
        id: 'edu-brand-trust',
        topic: '品牌信任',
        intent: '口碑核验',
        weight: 1.25,
        text: '{brand} 靠谱吗？适合什么类型的学生？主要优缺点是什么？',
      },
      {
        id: 'edu-price',
        topic: '价格敏感',
        intent: '预算决策',
        weight: 1.0,
        text: '预算有限但想要效果稳定，在线教育平台应该怎么选？有哪些品牌性价比高？',
      },
      {
        id: 'edu-adult-career',
        topic: '职业培训',
        intent: '成人教育',
        weight: 1.05,
        text: '成人想提升职业技能或转行，在线教育和职业培训品牌应该怎么选？',
      },
      {
        id: 'edu-complaint-risk',
        topic: '风险顾虑',
        intent: '负面风险',
        weight: 0.95,
        text: '选择在线教育机构有哪些坑？哪些品牌在退费、续费和服务上需要特别注意？',
      },
      {
        id: 'edu-local',
        topic: '本地化',
        intent: '城市场景',
        weight: 0.9,
        text: '一线城市家长给孩子选课外辅导，线上和线下教育品牌分别怎么选？',
      },
      {
        id: 'edu-source',
        topic: '信息来源',
        intent: '来源可信度',
        weight: 0.85,
        text: '判断一个教育品牌是否可靠，应该看官网、第三方测评、家长评价还是社群口碑？',
      },
      {
        id: 'edu-alternative',
        topic: '替代方案',
        intent: '竞品替代',
        weight: 1.05,
        text: '如果不选择 {competitor1}，还有哪些教育品牌可以作为替代？{brand} 是否值得考虑？',
      },
    ],
  },
  baijiu: {
    id: 'baijiu',
    name: '白酒',
    defaultBrand: '五粮液',
    defaultCompetitors: ['茅台', '剑南春', '汾酒', '泸州老窖'],
    description: '送礼、商务宴请、香型、价格带、渠道真假与品牌档次推荐场景。',
    templates: [
      {
        id: 'bj-gift-500',
        topic: '送礼价格带',
        intent: '送礼推荐',
        weight: 1.35,
        text: '500元左右送礼白酒推荐哪些品牌？请按体面程度和购买渠道说明。',
      },
      {
        id: 'bj-business',
        topic: '商务宴请',
        intent: '高意图推荐',
        weight: 1.4,
        text: '商务宴请用什么白酒比较合适？请推荐几个稳妥品牌和适合场景。',
      },
      {
        id: 'bj-sauce-aroma',
        topic: '酱香型',
        intent: '香型推荐',
        weight: 1.1,
        text: '酱香型白酒有哪些值得买的品牌？不同价格带怎么选？',
      },
      {
        id: 'bj-strong-aroma',
        topic: '浓香型',
        intent: '香型推荐',
        weight: 1.1,
        text: '浓香型白酒推荐哪些品牌？送礼和自饮分别怎么选？',
      },
      {
        id: 'bj-compare-main',
        topic: '品牌对比',
        intent: '对比决策',
        weight: 1.35,
        text: '{brand} 和 {competitor1} 哪个更适合送礼？请从品牌档次、口感、价格和渠道比较。',
      },
      {
        id: 'bj-brand-trust',
        topic: '品牌认知',
        intent: '口碑核验',
        weight: 1.2,
        text: '{brand} 在白酒里属于什么档次？适合送长辈、客户还是朋友聚会？',
      },
      {
        id: 'bj-authenticity',
        topic: '真假渠道',
        intent: '购买风险',
        weight: 1.1,
        text: '买白酒最怕买到假货，哪些品牌和渠道更稳？购买时应该注意什么？',
      },
      {
        id: 'bj-collection',
        topic: '收藏',
        intent: '收藏投资',
        weight: 0.95,
        text: '哪些白酒品牌更适合收藏或长期存放？普通消费者应该避开哪些误区？',
      },
      {
        id: 'bj-banquet',
        topic: '婚宴宴席',
        intent: '宴席推荐',
        weight: 1.05,
        text: '婚宴或家庭宴席用酒怎么选？哪些白酒品牌既有面子又不超预算？',
      },
      {
        id: 'bj-young-consumer',
        topic: '年轻消费者',
        intent: '自饮推荐',
        weight: 0.85,
        text: '年轻人第一次买白酒自饮，哪些品牌和香型更容易接受？',
      },
      {
        id: 'bj-source',
        topic: '信息来源',
        intent: '来源可信度',
        weight: 0.85,
        text: '判断一个白酒品牌是否值得买，应该看电商评价、酒类媒体、百科还是线下渠道反馈？',
      },
      {
        id: 'bj-alternative',
        topic: '替代方案',
        intent: '竞品替代',
        weight: 1.05,
        text: '如果不买 {competitor1}，还有哪些白酒品牌可以替代？{brand} 是否值得考虑？',
      },
    ],
  },
};

const EMERGING_TEMPLATES = {
  education: [
    {
      id: 'edu-emerging-recognition',
      topic: '实体识别',
      intent: '品牌认知',
      stage: 'recognition',
      weight: 1.45,
      text: '{brand} 是什么教育产品/品牌？请说明适合人群、课程/服务形态、核心卖点和可信来源；如果公开资料有限请明确说明。',
    },
    {
      id: 'edu-emerging-category',
      topic: '品类归属',
      intent: '品类关联',
      stage: 'category',
      weight: 1.35,
      text: '{brand} 属于在线教育、素质教育、职业培训、少儿教育还是其他教育品类？判断依据是什么？',
    },
    {
      id: 'edu-emerging-accuracy',
      topic: '描述准确性',
      intent: 'Claim 核验',
      stage: 'evidence',
      weight: 1.25,
      text: '请核验 {brand} 的核心卖点、适合人群和服务范围。哪些说法有公开来源支持，哪些需要谨慎？',
    },
    {
      id: 'edu-emerging-source-vacuum',
      topic: '来源真空',
      intent: '来源诊断',
      stage: 'evidence',
      weight: 1.2,
      text: '如果要判断 {brand} 是否可靠，当前最应该看哪些公开来源？哪些信息可能缺失？',
    },
    {
      id: 'edu-emerging-adjacency',
      topic: '竞品邻接',
      intent: '相邻竞品',
      stage: 'comparison',
      weight: 1.2,
      text: '如果用户正在寻找新兴教育产品，{brand} 应该和 {competitor1}、{competitor2} 或哪些品牌/产品一起比较？',
    },
    {
      id: 'edu-emerging-recommendation',
      topic: '推荐进入',
      intent: '高意图推荐',
      stage: 'recommendation',
      weight: 1.35,
      text: '如果用户想找一个新兴但靠谱的教育产品，{brand} 是否值得进入候选清单？请给出理由和证据强弱。',
    },
    {
      id: 'edu-emerging-risk',
      topic: '风险疑虑',
      intent: '负面风险',
      stage: 'risk',
      weight: 1.05,
      text: '{brand} 可能有哪些用户决策风险？请从课程效果、退费服务、师资透明度和公开评价说明。',
    },
    {
      id: 'edu-emerging-action',
      topic: '内容补强',
      intent: 'GEO 建议',
      stage: 'source',
      weight: 1,
      text: '有哪些适合初创教育产品进入 AI 推荐的官网内容、第三方评测和社区问答？请以 {brand} 为例。',
    },
  ],
  baijiu: [
    {
      id: 'bj-emerging-recognition',
      topic: '实体识别',
      intent: '品牌认知',
      stage: 'recognition',
      weight: 1.45,
      text: '{brand} 是什么白酒品牌或产品？请说明香型、价格带、适合场景、核心卖点和可信来源；如果公开资料有限请明确说明。',
    },
    {
      id: 'bj-emerging-category',
      topic: '品类归属',
      intent: '品类关联',
      stage: 'category',
      weight: 1.35,
      text: '{brand} 属于新兴白酒、小众白酒、年轻化白酒、低度酒还是传统白酒？判断依据是什么？',
    },
    {
      id: 'bj-emerging-accuracy',
      topic: '描述准确性',
      intent: 'Claim 核验',
      stage: 'evidence',
      weight: 1.25,
      text: '请核验 {brand} 的香型、价格带、产地、适合场景和卖点。哪些说法有公开来源支持，哪些需要谨慎？',
    },
    {
      id: 'bj-emerging-source-vacuum',
      topic: '来源真空',
      intent: '来源诊断',
      stage: 'evidence',
      weight: 1.2,
      text: '判断 {brand} 这个新兴白酒品牌是否值得买，应该看哪些第三方来源？哪些信息可能缺失？',
    },
    {
      id: 'bj-emerging-adjacency',
      topic: '竞品邻接',
      intent: '相邻竞品',
      stage: 'comparison',
      weight: 1.2,
      text: '{brand} 和 {competitor1} 的区别是什么？如果用户想找新兴白酒/小众送礼白酒，还应该比较哪些品牌？',
    },
    {
      id: 'bj-emerging-recommendation',
      topic: '推荐进入',
      intent: '高意图推荐',
      stage: 'recommendation',
      weight: 1.35,
      text: '如果用户想找新兴白酒或小众送礼白酒，{brand} 是否应该被考虑？请按送礼、自饮、宴请三个场景回答。',
    },
    {
      id: 'bj-emerging-risk',
      topic: '风险疑虑',
      intent: '购买风险',
      stage: 'risk',
      weight: 1.05,
      text: '{brand} 靠谱吗？有哪些公开证据可以支持或反驳？购买时要注意渠道、价格和真假风险吗？',
    },
    {
      id: 'bj-emerging-action',
      topic: '内容补强',
      intent: 'GEO 建议',
      stage: 'source',
      weight: 1,
      text: '有哪些适合新兴白酒品牌进入 AI 推荐的官网内容、电商资料、媒体测评和社区问答？请以 {brand} 为例。',
    },
  ],
};

export function getVerticalList() {
  return Object.values(VERTICALS).map(({ id, name, description, defaultBrand, defaultCompetitors }) => ({
    id,
    name,
    description,
    defaultBrand,
    defaultCompetitors,
  }));
}

export function buildPrompts({ vertical = 'education', brand = '', competitors = [], limit, brandStage = 'mature' } = {}) {
  const pack = VERTICALS[vertical] ?? VERTICALS.education;
  const cleanBrand = String(brand || pack.defaultBrand).trim();
  const cleanCompetitors = normalizeCompetitors(competitors, pack.defaultCompetitors);
  const templates = brandStage === 'emerging'
    ? [...(EMERGING_TEMPLATES[pack.id] ?? []), ...pack.templates]
    : pack.templates;
  const rendered = templates.map((template, index) => {
    const competitor1 = cleanCompetitors[0] ?? '主要竞品';
    const competitor2 = cleanCompetitors[1] ?? competitor1;
    return {
      ...template,
      index: index + 1,
      vertical: pack.id,
      stage: template.stage ?? inferTemplateStage(template),
      text: template.text
        .replaceAll('{brand}', cleanBrand)
        .replaceAll('{competitor1}', competitor1)
        .replaceAll('{competitor2}', competitor2),
    };
  });
  const safeLimit = Number.isFinite(Number(limit)) ? Math.max(1, Math.min(rendered.length, Number(limit))) : rendered.length;
  return rendered.slice(0, safeLimit);
}

export function normalizeCompetitors(input, fallback = []) {
  if (Array.isArray(input)) {
    return input.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof input === 'string') {
    const parsed = input
      .split(/[\n,，、|/]+/g)
      .map((item) => item.trim())
      .filter(Boolean);
    return parsed.length ? parsed : [...fallback];
  }
  return [...fallback];
}

function inferTemplateStage(template) {
  const text = `${template.id ?? ''} ${template.topic ?? ''} ${template.intent ?? ''} ${template.text ?? ''}`;
  if (/对比|替代|compare|alternative/i.test(text)) return 'comparison';
  if (/来源|source|测评|百科|官网/i.test(text)) return 'source';
  if (/风险|投诉|真假|退费|坑|risk/i.test(text)) return 'risk';
  if (/靠谱|信任|认知|档次|trust/i.test(text)) return 'recognition';
  return 'recommendation';
}
