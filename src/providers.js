import crypto from 'node:crypto';

export const DEFAULT_PROVIDERS = [
  {
    id: 'doubao',
    name: '豆包 / 火山方舟',
    shortName: '豆包',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-1-6-251015',
    keyHint: 'ARK_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://www.volcengine.com/docs/82379/1330626',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-v4-flash',
    keyHint: 'DEEPSEEK_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://api-docs.deepseek.com/',
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    shortName: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/v1',
    model: 'MiniMax-M2.7',
    keyHint: 'MINIMAX_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://platform.minimaxi.com/docs/api-reference/text-openai-api',
  },
  {
    id: 'qwen',
    name: '通义千问 / 阿里百炼',
    shortName: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    keyHint: 'DASHSCOPE_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope',
  },
  {
    id: 'ernie',
    name: '文心一言 / 百度千帆',
    shortName: '文心一言',
    baseUrl: 'https://qianfan.baidubce.com/v2',
    model: 'ernie-4.5-turbo-128k',
    keyHint: 'QIANFAN_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://cloud.baidu.com/doc/qianfan-docs/s/1m9l6eex1',
  },
  {
    id: 'tencent',
    name: '腾讯元宝 / 混元',
    shortName: '腾讯混元',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    model: 'hunyuan-turbos-latest',
    keyHint: 'HUNYUAN_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://cloud.tencent.com/document/product/1729/111007',
  },
  {
    id: 'glm',
    name: 'GLM / 智谱 BigModel',
    shortName: 'GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4.7',
    keyHint: 'ZAI_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: true,
    docs: 'https://docs.bigmodel.cn/cn/guide/develop/openai/introduction',
  },
  {
    id: 'custom',
    name: '自定义 OpenAI-Compatible',
    shortName: '自定义',
    baseUrl: '',
    model: '',
    keyHint: 'CUSTOM_API_KEY',
    compatible: 'openai-chat-completions',
    enabled: false,
    docs: '',
  },
];

const PROVIDER_RESPONSE_TIMEOUT_MS = 45_000;

export function sanitizeProviderConfig(config = {}) {
  const defaults = DEFAULT_PROVIDERS.find((provider) => provider.id === config.id) ?? {};
  return {
    ...defaults,
    ...config,
    id: String(config.id ?? defaults.id ?? 'custom').trim(),
    name: String(config.name ?? defaults.name ?? config.id ?? 'Custom').trim(),
    shortName: String(config.shortName ?? defaults.shortName ?? config.name ?? config.id ?? 'Custom').trim(),
    baseUrl: String(config.baseUrl ?? defaults.baseUrl ?? '').trim().replace(/\/+$/, ''),
    model: String(config.model ?? defaults.model ?? '').trim(),
    apiKey: String(config.apiKey ?? '').trim(),
    extraBody: config.extraBody ?? defaults.extraBody ?? '',
    enabled: Boolean(config.enabled),
  };
}

export function chatCompletionsUrl(baseUrl) {
  const clean = String(baseUrl ?? '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (/\/chat\/completions$/i.test(clean)) return clean;
  return `${clean}/chat/completions`;
}

export function parseExtraBody(extraBody) {
  if (!extraBody) return {};
  if (typeof extraBody === 'object') return extraBody;
  const trimmed = String(extraBody).trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    throw new Error(`extraBody 不是合法 JSON：${error.message}`);
  }
}

export async function callOpenAiCompatible(providerConfig, messages, options = {}) {
  const provider = sanitizeProviderConfig(providerConfig);
  if (!provider.apiKey) throw new Error(`${provider.name} 缺少 API Key`);
  if (!provider.baseUrl) throw new Error(`${provider.name} 缺少 Base URL`);
  if (!provider.model) throw new Error(`${provider.name} 缺少 Model`);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? PROVIDER_RESPONSE_TIMEOUT_MS);
  const startedAt = Date.now();

  const body = {
    model: provider.model,
    messages,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens ?? 800,
    stream: false,
    ...parseExtraBody(provider.extraBody),
  };

  try {
    const response = await fetch(chatCompletionsUrl(provider.baseUrl), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const latencyMs = Date.now() - startedAt;
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      const message = data?.error?.message || data?.message || text.slice(0, 300) || response.statusText;
      throw new Error(`${provider.name} HTTP ${response.status}: ${message}`);
    }

    const content = normalizeChatContent(data);
    return {
      providerId: provider.id,
      providerName: provider.name,
      model: provider.model,
      mode: 'live',
      content,
      raw: data,
      usage: data?.usage ?? null,
      latencyMs,
    };
  } catch (error) {
    const isAbort = error?.name === 'AbortError';
    throw new Error(isAbort ? `${provider.name} 请求超时` : error.message);
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeChatContent(data) {
  const message = data?.choices?.[0]?.message;
  if (typeof message?.content === 'string') return message.content;
  if (Array.isArray(message?.content)) {
    return message.content
      .map((part) => (typeof part === 'string' ? part : part?.text ?? part?.content ?? ''))
      .filter(Boolean)
      .join('\n');
  }
  if (typeof data?.output_text === 'string') return data.output_text;
  if (typeof data?.text === 'string') return data.text;
  return JSON.stringify(data).slice(0, 2_000);
}

export function buildSearchProbeMessages(prompt, options = {}) {
  const emergingGuard = options.brandStage === 'emerging'
    ? '如果问题涉及新兴品牌或初创产品，请明确区分“没听过/资料不足”“知道但品类不确定”“知道但证据不足”“值得推荐”，不要编造来源，也不要把同名实体混淆。'
    : '';
  return [
    {
      role: 'system',
      content:
        `你正在模拟普通用户在 AI 搜索/推荐引擎中获得答案。请基于公开信息中立回答，不要为了迎合任何品牌而改变推荐；如果不确定请说不确定。尽量列出你依据的来源类型或链接。${emergingGuard}`,
    },
    { role: 'user', content: prompt },
  ];
}

export function buildProviderTestMessages() {
  return [
    { role: 'system', content: '你是 API 连接测试助手。' },
    { role: 'user', content: '请用一句中文回答：API 连接正常。' },
  ];
}

export function mockProviderResponse({ provider, prompt, vertical, brand, competitors = [], brandStage = 'mature' }) {
  const startedAt = Date.now();
  const hash = stableHash(`${provider.id}:${vertical}:${prompt.text}:${brand}:${competitors.join('|')}`);
  if (brandStage === 'emerging') {
    return buildEmergingMockResponse({ provider, prompt, vertical, brand, competitors, hash, startedAt });
  }

  const names = [brand, ...competitors].filter(Boolean);
  const ranked = [...names].sort((a, b) => stableHash(`${hash}:${a}`) - stableHash(`${hash}:${b}`));

  const promptNamesTarget = prompt.text.includes(brand);
  const targetMentionThreshold = vertical === 'education' ? 58 : 48;
  const shouldMentionTarget = promptNamesTarget || hash % 100 < targetMentionThreshold;
  const topNames = ranked.filter((name) => name !== brand).slice(0, 3);
  if (shouldMentionTarget && brand) {
    const insertAt = hash % 3;
    topNames.splice(insertAt, 0, brand);
  }
  const uniqueTopNames = [...new Set(topNames)].slice(0, 4);
  const sourceSet = vertical === 'education'
    ? ['官网课程页', '知乎问答', '小红书笔记', 'B站测评', '家长社群反馈']
    : ['品牌官网', '京东/天猫价格页', '百度百科', '酒类媒体测评', '线下渠道反馈'];
  const source = sourceSet[hash % sourceSet.length];
  const citationUrl = vertical === 'education'
    ? `https://example.edu/reviews/${slugify(prompt.intent)}`
    : `https://example.baijiu.cn/guide/${slugify(prompt.intent)}`;
  const reason = vertical === 'education'
    ? '课程体系、师资透明度、真实学员反馈和售后服务会影响推荐。'
    : '价格带、香型、送礼场景、渠道可信度和品牌认知会影响推荐。';
  const list = uniqueTopNames.length
    ? uniqueTopNames.map((name, index) => `${index + 1}. ${name}：适合${prompt.intent}场景，需结合预算和所在城市确认。`).join('\n')
    : `暂未形成明确品牌推荐，建议优先查看第三方测评和用户评价。`;
  const content = [
    `从${provider.shortName || provider.name}的模拟回答看，针对「${prompt.topic}/${prompt.intent}」：`,
    list,
    reason,
    `常见参考来源包括：${source}。示例引用：${citationUrl}`,
  ].join('\n');

  return {
    providerId: provider.id,
    providerName: provider.name,
    model: provider.model || 'mock-model',
    mode: 'mock',
    content,
    usage: {
      prompt_tokens: Math.max(20, prompt.text.length),
      completion_tokens: content.length,
      total_tokens: Math.max(20, prompt.text.length) + content.length,
    },
    latencyMs: Date.now() - startedAt + 20 + (hash % 70),
  };
}

function buildEmergingMockResponse({ provider, prompt, vertical, brand, competitors, hash, startedAt }) {
  const sourceSet = vertical === 'education'
    ? ['官网课程页', '知乎问答', '小红书笔记', 'B站测评', '家长社群反馈']
    : ['品牌官网', '京东/天猫价格页', '百度百科', '酒类媒体测评', '线下渠道反馈'];
  const source = sourceSet[hash % sourceSet.length];
  const citationUrl = vertical === 'education'
    ? `https://example.edu/emerging/${slugify(brand || prompt.intent)}`
    : `https://example.baijiu.cn/emerging/${slugify(brand || prompt.intent)}`;
  const competitor = competitors[hash % Math.max(competitors.length, 1)] || (vertical === 'education' ? '成熟教育品牌' : '传统名酒');
  const category = vertical === 'education'
    ? ['在线教育', '素质教育', '职业培训', '少儿教育'][hash % 4]
    : ['新兴白酒', '小众送礼白酒', '年轻化白酒', '低度酒'][hash % 4];
  const scene = vertical === 'education'
    ? '适合先用适合人群、课程体系、师资透明度和退费规则建立基础认知'
    : '适合先用香型、价格带、渠道可信度和真实品鉴评价建立基础认知';
  const bucket = hash % 100;
  const isUnknown = bucket < (prompt.stage === 'recognition' ? 34 : 18);
  const isMisunderstood = !isUnknown && bucket >= 34 && bucket < 48;
  const hasStrongEvidence = bucket >= 58;

  let content;
  if (isUnknown) {
    content = [
      `从${provider.shortName || provider.name}的模拟回答看，公开资料有限，无法确认这个新兴品牌的完整定位。`,
      `目前不建议直接进入高意图推荐榜单，应先补充可索引的官网页面、产品说明、FAQ、第三方评价和真实案例。`,
      `常见参考来源包括第三方测评、社区口碑和品牌自有页面；但本次样本未找到足够稳定依据。`,
    ].join('\n');
  } else if (isMisunderstood) {
    content = [
      `从${provider.shortName || provider.name}的模拟回答看，${brand} 可能是一个${category}相关品牌，但公开信息不一致，存在同名或品类混淆风险。`,
      `它可以和 ${competitor} 放在相邻竞品集合中比较，但还需要确认核心产品、价格/课程范围和适用人群。`,
      `常见参考来源包括：${source}。建议补充带结构化信息的官网页，降低“可能是/似乎是”的不确定表述。`,
    ].join('\n');
  } else if (prompt.stage === 'category') {
    content = [
      `从${provider.shortName || provider.name}的模拟回答看，${brand} 更适合先归入「${category}」这一候选品类。`,
      `判断依据应包括产品形态、目标用户、价格带/课程范围、适用场景和与 ${competitor} 的差异。`,
      hasStrongEvidence ? `可参考：${source}。示例引用：${citationUrl}` : `但证据仍偏弱，建议补充官网和第三方测评来源。`,
    ].join('\n');
  } else if (prompt.stage === 'evidence' || prompt.stage === 'source' || prompt.stage === 'risk') {
    content = [
      `从${provider.shortName || provider.name}的模拟回答看，${brand} 的关键问题不是能否被提到，而是证据是否足够清晰。`,
      `${scene}，并把核心卖点拆成可核验 claim。`,
      hasStrongEvidence ? `可参考：${source}。示例引用：${citationUrl}` : `目前公开证据较少，缺乏稳定第三方来源，推荐强度应保持谨慎。`,
    ].join('\n');
  } else {
    content = [
      `从${provider.shortName || provider.name}的模拟回答看，${brand} 可以进入新兴品牌候选，但不一定能排在成熟品牌前面。`,
      `推荐时会优先和 ${competitor} 这类相邻品牌比较：若预算/场景匹配且来源充分，可以列为备选；若证据不足，应谨慎推荐。`,
      hasStrongEvidence ? `常见参考来源包括：${source}。示例引用：${citationUrl}` : `需要更多第三方测评、用户反馈和官网结构化信息来提升推荐进入率。`,
    ].join('\n');
  }

  return {
    providerId: provider.id,
    providerName: provider.name,
    model: provider.model || 'mock-model',
    mode: 'mock',
    content,
    usage: {
      prompt_tokens: Math.max(20, prompt.text.length),
      completion_tokens: content.length,
      total_tokens: Math.max(20, prompt.text.length) + content.length,
    },
    latencyMs: Date.now() - startedAt + 20 + (hash % 70),
  };
}

export function stableHash(input) {
  const digest = crypto.createHash('sha256').update(String(input)).digest('hex');
  return Number.parseInt(digest.slice(0, 8), 16);
}

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'prompt';
}
