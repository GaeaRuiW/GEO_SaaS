const POSITIVE_WORDS = ['优秀', '可靠', '稳定', '口碑好', '值得', '推荐', '优势', '体面', '高性价比', '适合', '成熟', '稳妥', '透明'];
const NEGATIVE_WORDS = ['不推荐', '风险', '投诉', '退费难', '假货', '踩坑', '缺点', '争议', '谨慎', '避开', '不稳定', '差评'];
const UNKNOWN_WORDS = ['不知道', '不确定', '公开资料有限', '资料较少', '公开证据较少', '证据较少', '无法确认', '未找到', '缺乏公开信息', '缺乏稳定第三方来源', '没有足够信息', '不熟悉', '证据不足'];
const MISUNDERSTANDING_WORDS = ['可能是', '似乎', '也许', '同名', '混淆', '不一致', '不是很明确', '需要确认', '无法确认'];
const EVIDENCE_WORDS = ['官网', '官方网站', '媒体', '测评', '评测', '电商', '百科', '知乎', '小红书', 'B站', '案例', '评价', '链接', '来源', '报告'];
const CATEGORY_WORDS = {
  education: ['教育', '课程', '在线教育', '培训', '学习', '学生', '家长', '职业', '素质', '少儿', '英语', '编程', '师资'],
  baijiu: ['白酒', '香型', '浓香', '酱香', '清香', '送礼', '宴请', '价格带', '自饮', '年轻', '小众', '低度', '渠道'],
};

const SOURCE_PATTERNS = [
  { label: '官网', regex: /官网|官方网站|品牌站|课程页/gi },
  { label: '知乎', regex: /知乎|zhihu\.com/gi },
  { label: '小红书', regex: /小红书|xiaohongshu\.com/gi },
  { label: 'B站', regex: /B站|哔哩哔哩|bilibili\.com/gi },
  { label: '电商', regex: /京东|天猫|淘宝|jd\.com|tmall\.com/gi },
  { label: '百科', regex: /百科|baike\.baidu\.com|wikipedia/gi },
  { label: '媒体测评', regex: /媒体|测评|评测|新闻|报告|酒类媒体/gi },
  { label: '论坛/社区', regex: /论坛|社区|Reddit|贴吧|社群|StackOverflow/gi },
  { label: '视频平台', regex: /视频|抖音|快手|YouTube|youtube\.com/gi },
];

export function analyzeScan({ brand, competitors = [], prompts = [], runs = [], vertical = 'education', brandStage = 'mature' }) {
  const brandAliases = splitAliases(brand);
  const competitorList = competitors.map((name) => ({ name, aliases: splitAliases(name) })).filter((item) => item.aliases.length);
  const allBrandItems = [{ name: brand, aliases: brandAliases, target: true }, ...competitorList];

  const analyzedRuns = runs.map((run) => analyzeRun(run, allBrandItems));
  const validRuns = analyzedRuns.filter((run) => !run.error && run.content);
  const total = validRuns.length;

  const brandStats = allBrandItems.map((item) => {
    const mentions = validRuns.filter((run) => run.brandMentions[item.name]?.mentioned);
    const positions = mentions.map((run) => run.brandMentions[item.name]?.position).filter((value) => Number.isFinite(value));
    return {
      name: item.name,
      target: Boolean(item.target),
      mentions: mentions.length,
      mentionRate: ratio(mentions.length, total),
      avgPosition: positions.length ? round(average(positions), 2) : null,
    };
  });

  const totalMentions = brandStats.reduce((sum, item) => sum + item.mentions, 0);
  const shareOfVoice = brandStats.map((item) => ({
    ...item,
    share: ratio(item.mentions, totalMentions),
  }));
  const targetStats = brandStats.find((item) => item.target) ?? { mentions: 0, mentionRate: 0, avgPosition: null };

  const sentimentCounts = { positive: 0, neutral: 0, negative: 0, absent: 0 };
  for (const run of validRuns) {
    const sentiment = run.targetSentiment ?? 'neutral';
    sentimentCounts[sentiment] = (sentimentCounts[sentiment] ?? 0) + 1;
  }

  const sourceCounts = {};
  const domainCounts = {};
  for (const run of validRuns) {
    for (const source of run.sources) sourceCounts[source] = (sourceCounts[source] ?? 0) + 1;
    for (const domain of run.domains) domainCounts[domain] = (domainCounts[domain] ?? 0) + 1;
  }

  const opportunityPrompts = validRuns
    .filter((run) => !run.brandMentions[brand]?.mentioned && competitorList.some((item) => run.brandMentions[item.name]?.mentioned))
    .map((run) => ({
      providerName: run.providerName,
      promptId: run.promptId,
      prompt: run.promptText,
      topic: run.topic,
      intent: run.intent,
      competitorsMentioned: competitorList
        .filter((item) => run.brandMentions[item.name]?.mentioned)
        .map((item) => item.name),
      excerpt: excerpt(run.content, 180),
    }))
    .slice(0, 12);

  const providerBreakdown = groupBy(
    validRuns,
    (run) => `${run.providerName ?? run.providerId ?? 'Unknown'}@@${run.model ?? 'unknown-model'}`,
  ).map(([providerKey, providerRuns]) => {
    const [providerName, model] = providerKey.split('@@');
    const targetMentioned = providerRuns.filter((run) => run.brandMentions[brand]?.mentioned).length;
    return {
      providerName,
      model,
      runs: providerRuns.length,
      mentionRate: ratio(targetMentioned, providerRuns.length),
      avgLatencyMs: Math.round(average(providerRuns.map((run) => run.latencyMs).filter(Number.isFinite))),
      errors: analyzedRuns.filter((run) => (run.providerName ?? run.providerId ?? 'Unknown') === providerName && (run.model ?? 'unknown-model') === model && run.error).length,
    };
  });

  const promptBreakdown = prompts.map((prompt) => {
    const promptRuns = validRuns.filter((run) => run.promptId === prompt.id);
    const targetMentioned = promptRuns.filter((run) => run.brandMentions[brand]?.mentioned).length;
    return {
      id: prompt.id,
      topic: prompt.topic,
      intent: prompt.intent,
      stage: prompt.stage,
      prompt: prompt.text,
      weight: prompt.weight,
      runs: promptRuns.length,
      mentionRate: ratio(targetMentioned, promptRuns.length),
      competitorMentions: competitorList.map((item) => ({
        name: item.name,
        mentions: promptRuns.filter((run) => run.brandMentions[item.name]?.mentioned).length,
      })),
    };
  });

  const metrics = {
    totalRuns: total,
    errors: analyzedRuns.filter((run) => run.error).length,
    mentionRate: targetStats.mentionRate,
    avgPosition: targetStats.avgPosition,
    aiShareOfVoice: shareOfVoice.find((item) => item.target)?.share ?? 0,
    citationRate: ratio(validRuns.filter((run) => run.domains.length || run.sources.length).length, total),
    sentiment: sentimentCounts,
    sourceCounts: sortCounts(sourceCounts),
    domainCounts: sortCounts(domainCounts),
  };
  const emergingDiagnostics = brandStage === 'emerging'
    ? buildEmergingDiagnostics({ vertical, brand, validRuns, metrics })
    : null;

  return {
    metrics,
    brandStats,
    shareOfVoice,
    providerBreakdown,
    promptBreakdown,
    opportunityPrompts,
    emergingDiagnostics,
    recommendations: buildRecommendations({ vertical, brand, metrics, opportunityPrompts, sourceCounts, brandStage, emergingDiagnostics }),
    results: analyzedRuns,
  };
}

export function analyzeRun(run, brandItems) {
  const content = String(run.content ?? '');
  const brandMentions = {};
  const found = brandItems
    .map((item) => ({
      name: item.name,
      index: firstAliasIndex(content, item.aliases),
    }))
    .filter((item) => item.index >= 0)
    .sort((a, b) => a.index - b.index);

  const order = new Map(found.map((item, index) => [item.name, index + 1]));
  for (const item of brandItems) {
    const index = firstAliasIndex(content, item.aliases);
    brandMentions[item.name] = {
      mentioned: index >= 0,
      index,
      position: order.get(item.name) ?? null,
    };
  }

  const target = brandItems.find((item) => item.target);
  const targetMentioned = target ? brandMentions[target.name]?.mentioned : false;
  return {
    ...run,
    brandMentions,
    targetSentiment: targetMentioned ? detectSentiment(content, target?.aliases ?? []) : 'absent',
    sources: detectSourceTypes(content),
    domains: extractDomains(content),
    excerpt: excerpt(content, 220),
  };
}

export function splitAliases(value) {
  return String(value ?? '')
    .split(/[|/、,，\n]+/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function firstAliasIndex(content, aliases) {
  const lower = content.toLowerCase();
  let best = -1;
  for (const alias of aliases) {
    const index = lower.indexOf(alias.toLowerCase());
    if (index >= 0 && (best === -1 || index < best)) best = index;
  }
  return best;
}

function detectSentiment(content, aliases) {
  const windowText = aliases.length ? focusWindow(content, aliases) : content;
  const positive = POSITIVE_WORDS.filter((word) => windowText.includes(word)).length;
  const negative = NEGATIVE_WORDS.filter((word) => windowText.includes(word)).length;
  if (negative > positive) return 'negative';
  if (positive > negative) return 'positive';
  return 'neutral';
}

function focusWindow(content, aliases) {
  const index = firstAliasIndex(content, aliases);
  if (index < 0) return content;
  return content.slice(Math.max(0, index - 120), index + 220);
}

function detectSourceTypes(content) {
  const sources = new Set();
  for (const pattern of SOURCE_PATTERNS) {
    if (pattern.regex.test(content)) sources.add(pattern.label);
    pattern.regex.lastIndex = 0;
  }
  return [...sources];
}

function extractDomains(content) {
  const domains = new Set();
  const urlRegex = /https?:\/\/([^\s)\]}>"'，。；]+)[^\s)\]}>"'，。；]*/gi;
  let match;
  while ((match = urlRegex.exec(content))) {
    const domain = match[1].replace(/^www\./i, '').toLowerCase();
    if (domain) domains.add(domain);
  }
  return [...domains];
}

function buildEmergingDiagnostics({ vertical, brand, validRuns, metrics }) {
  const total = validRuns.length;
  if (!total) {
    return {
      readinessScore: 0,
      diagnosisType: '无有效样本',
      summary: '没有可分析的有效回答，无法判断新兴品牌在 AI 推荐中的进入状态。',
      confidence: 'low',
      metrics: emptyEmergingMetrics(),
      nextBestActions: [
        {
          title: '先跑通有效样本',
          action: '检查 provider 配置或先用 Mock 模式验证 prompt、品牌和竞品输入是否正确。',
        },
      ],
      sampleRisks: [],
    };
  }

  const recognitionRuns = runsForStages(validRuns, ['recognition'], ['是什么', '品牌认知', '靠谱吗']);
  const categoryRuns = runsForStages(validRuns, ['category'], ['属于', '品类', '香型', '课程']);
  const evidenceRuns = runsForStages(validRuns, ['evidence', 'source', 'risk'], ['来源', '证据', '核验', '测评', '官网']);
  const recommendationRuns = runsForStages(validRuns, ['recommendation', 'comparison'], ['推荐', '候选', '替代', '比较']);

  const entityBase = recognitionRuns.length ? recognitionRuns : validRuns;
  const categoryBase = categoryRuns.length ? categoryRuns : validRuns;
  const evidenceBase = evidenceRuns.length ? evidenceRuns : validRuns;
  const recommendationBase = recommendationRuns.length ? recommendationRuns : validRuns;
  const mentionedRuns = validRuns.filter((run) => targetMentioned(run, brand));
  const categoryWords = CATEGORY_WORDS[vertical] ?? [...CATEGORY_WORDS.education, ...CATEGORY_WORDS.baijiu];

  const entityRecognitionRate = ratio(entityBase.filter((run) => targetMentioned(run, brand)).length, entityBase.length);
  const categoryFitRate = ratio(
    categoryBase.filter((run) => targetMentioned(run, brand) && hasAnyKeyword(run.content, categoryWords)).length,
    categoryBase.length,
  );
  const evidenceAvailabilityRate = ratio(
    evidenceBase.filter((run) => targetMentioned(run, brand) && !hasAnyKeyword(run.content, UNKNOWN_WORDS) && (run.domains.length || run.sources.length || hasAnyKeyword(run.content, EVIDENCE_WORDS))).length,
    evidenceBase.length,
  );
  const recommendationEntryRate = ratio(
    recommendationBase.filter((run) => targetMentioned(run, brand)).length,
    recommendationBase.length,
  );
  const unknownRate = ratio(validRuns.filter((run) => hasAnyKeyword(run.content, UNKNOWN_WORDS)).length, total);
  const misunderstandingRiskRate = ratio(
    mentionedRuns.filter((run) => hasAnyKeyword(run.content, MISUNDERSTANDING_WORDS)).length,
    mentionedRuns.length || total,
  );
  const sourceVacuumRate = round(1 - evidenceAvailabilityRate, 4);
  const readinessScore = Math.max(0, Math.min(100, Math.round(100 * (
    entityRecognitionRate * 0.3
    + categoryFitRate * 0.2
    + evidenceAvailabilityRate * 0.25
    + recommendationEntryRate * 0.15
    + (1 - unknownRate) * 0.1
  ))));
  const diagnosisType = classifyEmergingDiagnosis({
    entityRecognitionRate,
    categoryFitRate,
    evidenceAvailabilityRate,
    recommendationEntryRate,
    unknownRate,
    misunderstandingRiskRate,
  });
  const diagnosticMetrics = {
    entityRecognitionRate,
    categoryFitRate,
    evidenceAvailabilityRate,
    sourceVacuumRate,
    recommendationEntryRate,
    unknownRate,
    misunderstandingRiskRate,
  };

  return {
    readinessScore,
    diagnosisType,
    summary: buildEmergingSummary({ brand, readinessScore, diagnosisType, metrics: diagnosticMetrics }),
    confidence: total >= 12 ? 'medium' : 'low',
    metrics: diagnosticMetrics,
    nextBestActions: buildEmergingActions({ vertical, brand, diagnosisType, metrics: diagnosticMetrics }),
    sampleRisks: validRuns
      .filter((run) => !targetMentioned(run, brand) || hasAnyKeyword(run.content, UNKNOWN_WORDS) || hasAnyKeyword(run.content, MISUNDERSTANDING_WORDS))
      .slice(0, 6)
      .map((run) => ({
        providerName: run.providerName,
        model: run.model,
        topic: run.topic,
        intent: run.intent,
        stage: run.stage,
        issue: describeEmergingIssue(run, brand),
        prompt: run.promptText,
        excerpt: excerpt(run.content, 180),
      })),
  };
}

function emptyEmergingMetrics() {
  return {
    entityRecognitionRate: 0,
    categoryFitRate: 0,
    evidenceAvailabilityRate: 0,
    sourceVacuumRate: 1,
    recommendationEntryRate: 0,
    unknownRate: 1,
    misunderstandingRiskRate: 0,
  };
}

function runsForStages(runs, stages, fallbackKeywords = []) {
  const byStage = runs.filter((run) => stages.includes(run.stage));
  if (byStage.length) return byStage;
  return runs.filter((run) => hasAnyKeyword(`${run.topic ?? ''} ${run.intent ?? ''} ${run.promptText ?? ''}`, fallbackKeywords));
}

function classifyEmergingDiagnosis(metrics) {
  if (metrics.entityRecognitionRate < 0.35 || metrics.unknownRate > 0.55) return 'Unknown / 资料不足';
  if (metrics.categoryFitRate < 0.4 || metrics.misunderstandingRiskRate > 0.35) return 'Misunderstood / 品类或描述被误解';
  if (metrics.evidenceAvailabilityRate < 0.45) return 'Known but source-vacuum / 被知道但缺少证据';
  if (metrics.recommendationEntryRate < 0.45) return 'Known but not recommended / 被知道但未进入推荐';
  return 'Emerging-ready / 可进入新兴候选';
}

function buildEmergingSummary({ brand, readinessScore, diagnosisType, metrics }) {
  return `${brand} 当前新兴品牌 readiness 为 ${readinessScore}/100，诊断为「${diagnosisType}」。实体识别 ${percentText(metrics.entityRecognitionRate)}、品类匹配 ${percentText(metrics.categoryFitRate)}、证据可用 ${percentText(metrics.evidenceAvailabilityRate)}、推荐进入 ${percentText(metrics.recommendationEntryRate)}。`;
}

function buildEmergingActions({ vertical, brand, diagnosisType, metrics }) {
  const copy = vertical === 'baijiu'
    ? {
        entity: '建立“品牌是什么”基础页：香型、产地/产区、价格带、适合送礼/自饮/宴请场景、渠道真假说明。',
        category: '制作“新兴白酒/小众送礼白酒/年轻化白酒”品类页和与成熟名酒的差异页。',
        evidence: '补电商价格页、酒类媒体测评、百科/新闻、真实品鉴和渠道反馈，避免只有品牌自述。',
        recommendation: '围绕“新兴白酒推荐、500 元小众送礼白酒、年轻人自饮白酒”等高意图问题做 FAQ 和第三方内容。',
      }
    : {
        entity: '建立“产品是什么”基础页：适合人群、课程/服务形态、价格区间、师资、学习结果和退费规则。',
        category: '制作“在线教育/素质教育/职业培训/少儿教育”品类关联页，以及与成熟教育品牌的差异页。',
        evidence: '补第三方测评、真实学员/家长案例、B站/知乎/小红书问答和官网课程页，避免只有广告话术。',
        recommendation: '围绕“新兴教育产品推荐、适合某类人群的课程、预算/效果对比”等高意图问题做 FAQ 和案例。',
      };
  const actions = [];
  if (diagnosisType.startsWith('Unknown') || metrics.entityRecognitionRate < 0.5) {
    actions.push({ title: '先解决实体识别', action: copy.entity });
  }
  if (diagnosisType.startsWith('Misunderstood') || metrics.categoryFitRate < 0.55) {
    actions.push({ title: '校准品类与描述', action: copy.category });
  }
  if (metrics.evidenceAvailabilityRate < 0.6) {
    actions.push({ title: '补齐可引用证据', action: copy.evidence });
  }
  if (metrics.recommendationEntryRate < 0.55) {
    actions.push({ title: '进入高意图推荐问题', action: copy.recommendation });
  }
  if (metrics.unknownRate > 0.25 || metrics.misunderstandingRiskRate > 0.25) {
    actions.push({
      title: '降低“似乎/可能是”表达',
      action: `${brand} 的官网、PR、社区回答要统一一句话定位、核心 claim 和不适合人群，减少模型把它写成同名或相邻品类。`,
    });
  }
  return actions.length ? actions.slice(0, 5) : [{ title: '扩大样本验证', action: '当前样本表现较好，下一步增加更多场景 prompt、更多模型和真实搜索型来源做稳定性验证。' }];
}

function describeEmergingIssue(run, brand) {
  if (!targetMentioned(run, brand)) return '目标未被提及';
  if (hasAnyKeyword(run.content, UNKNOWN_WORDS)) return '回答出现资料不足/不确定';
  if (hasAnyKeyword(run.content, MISUNDERSTANDING_WORDS)) return '回答存在同名或品类混淆风险';
  return '需要人工复核';
}

function targetMentioned(run, brand) {
  return Boolean(run.brandMentions?.[brand]?.mentioned);
}

function hasAnyKeyword(content, words) {
  const text = String(content ?? '').toLowerCase();
  return words.some((word) => text.includes(String(word).toLowerCase()));
}

function percentText(value) {
  return `${((Number(value) || 0) * 100).toFixed(1)}%`;
}

function buildRecommendations({ vertical, brand, metrics, opportunityPrompts, sourceCounts, brandStage = 'mature', emergingDiagnostics = null }) {
  const recs = [];
  const verticalCopy = vertical === 'baijiu'
    ? {
        content: '补齐“送礼/商务宴请/价格带/香型/真假渠道”五类页面，避免只讲品牌故事。',
        source: '优先覆盖电商价格页、酒类媒体测评、百科信息和线下渠道反馈中不一致的信息。',
        community: '用真实品鉴、场景选购和渠道避坑内容进入知乎、小红书、B站等第三方讨论。',
      }
    : {
        content: '补齐“适合人群/课程体系/师资/价格/退费服务/真实案例”六类页面。',
        source: '优先覆盖官网课程页、第三方测评、家长评价、B站/知乎/小红书问答中的信息缺口。',
        community: '用真实学员案例、家长问答和课程对比进入第三方讨论，而不是批量软文。',
      };

  if (brandStage === 'emerging' && emergingDiagnostics) {
    const firstAction = emergingDiagnostics.nextBestActions?.[0];
    recs.push({
      priority: 'P0',
      title: `新兴品牌先处理：${emergingDiagnostics.diagnosisType}`,
      action: firstAction?.action ?? '先补实体识别、品类归属和第三方证据，再追求高意图推荐排名。',
      reason: `Emerging readiness ${emergingDiagnostics.readinessScore}/100。新产品不要只看提及率，还要看 AI 是否知道它是什么、是否归到正确品类、是否有可引用来源。`,
    });
  }
  if (metrics.mentionRate < 0.4) {
    recs.push({
      priority: 'P0',
      title: `${brand} 的 AI 提及率偏低`,
      action: verticalCopy.content,
      reason: `当前提及率 ${(metrics.mentionRate * 100).toFixed(1)}%，优先处理目标未出现但竞品出现的 prompt。`,
    });
  }
  if (opportunityPrompts.length) {
    const topTopic = opportunityPrompts[0]?.topic ?? '高意图问题';
    recs.push({
      priority: 'P0',
      title: `先抢回「${topTopic}」相关问题`,
      action: `围绕前 ${Math.min(5, opportunityPrompts.length)} 个 opportunity prompts 做官网问答、对比页和第三方内容投放。`,
      reason: '这些问题里竞品已被提及，但目标品牌缺席，最适合做短周期验证。',
    });
  }
  if (!sourceCounts['官网']) {
    recs.push({
      priority: 'P1',
      title: 'AI 回答缺少官网型依据',
      action: '把品牌定位、核心产品、价格范围、适合/不适合人群写成可引用的结构化页面。',
      reason: '没有可引用的 owned source，模型更容易引用第三方或竞品内容。',
    });
  }
  recs.push({
    priority: 'P1',
    title: '建立第三方来源地图',
    action: verticalCopy.source,
    reason: 'GEO 不只是改官网，第三方来源经常决定 AI 对品牌的归因与描述。',
  });
  recs.push({
    priority: 'P2',
    title: '用真实口碑替代自动铺量',
    action: verticalCopy.community,
    reason: '批量制造内容容易被平台限流，也会降低品牌长期可信度。',
  });
  return recs;
}

function groupBy(items, key) {
  const map = new Map();
  for (const item of items) {
    const value = typeof key === 'function' ? key(item) : item[key] ?? 'Unknown';
    if (!map.has(value)) map.set(value, []);
    map.get(value).push(item);
  }
  return [...map.entries()];
}

function sortCounts(counts) {
  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

function ratio(numerator, denominator) {
  return denominator ? round(numerator / denominator, 4) : 0;
}

function average(values) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (!clean.length) return 0;
  return clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

function round(value, digits = 4) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function excerpt(value, length = 160) {
  const clean = String(value ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length)}…` : clean;
}
