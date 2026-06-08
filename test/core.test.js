import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompts, normalizeCompetitors } from '../src/promptPacks.js';
import { analyzeScan } from '../src/analyzer.js';
import { chatCompletionsUrl, parseExtraBody, sanitizeProviderConfig } from '../src/providers.js';

test('buildPrompts renders education and baijiu variables', () => {
  const education = buildPrompts({ vertical: 'education', brand: '测试教育', competitors: ['竞品A'], limit: 6 });
  assert.equal(education.length, 6);
  assert.ok(education.some((prompt) => prompt.text.includes('测试教育')));
  assert.ok(education.some((prompt) => prompt.text.includes('竞品A')));

  const baijiu = buildPrompts({ vertical: 'baijiu', brand: '测试酒', competitors: ['竞品酒'], limit: 6 });
  assert.equal(baijiu.length, 6);
  assert.ok(baijiu.some((prompt) => prompt.text.includes('测试酒')));
  assert.ok(baijiu.some((prompt) => prompt.text.includes('竞品酒')));
});

test('buildPrompts adds emerging brand prompt layers', () => {
  const prompts = buildPrompts({
    vertical: 'baijiu',
    brand: '剑北春',
    competitors: ['茅台', '剑南春'],
    brandStage: 'emerging',
    limit: 6,
  });
  assert.equal(prompts.length, 6);
  assert.equal(prompts[0].stage, 'recognition');
  assert.ok(prompts.some((prompt) => prompt.stage === 'category'));
  assert.ok(prompts.some((prompt) => prompt.stage === 'evidence'));
  assert.ok(prompts.some((prompt) => prompt.stage === 'recommendation'));
  assert.ok(prompts.every((prompt) => prompt.text.includes('剑北春')));
});

test('normalizeCompetitors accepts string lists', () => {
  assert.deepEqual(normalizeCompetitors('茅台\n剑南春,汾酒'), ['茅台', '剑南春', '汾酒']);
  assert.deepEqual(normalizeCompetitors('', ['默认A']), ['默认A']);
});

test('chatCompletionsUrl appends path safely', () => {
  assert.equal(chatCompletionsUrl('https://api.example.com/v1'), 'https://api.example.com/v1/chat/completions');
  assert.equal(chatCompletionsUrl('https://api.example.com/v1/'), 'https://api.example.com/v1/chat/completions');
  assert.equal(chatCompletionsUrl('https://api.example.com/v1/chat/completions'), 'https://api.example.com/v1/chat/completions');
});

test('parseExtraBody parses valid JSON and rejects invalid JSON', () => {
  assert.deepEqual(parseExtraBody('{"enable_search":true}'), { enable_search: true });
  assert.deepEqual(parseExtraBody(''), {});
  assert.throws(() => parseExtraBody('{bad json'), /extraBody/);
});

test('sanitizeProviderConfig merges defaults and strips whitespace', () => {
  const provider = sanitizeProviderConfig({ id: 'deepseek', apiKey: ' key ', enabled: true });
  assert.equal(provider.baseUrl, 'https://api.deepseek.com');
  assert.equal(provider.apiKey, 'key');
  assert.equal(provider.enabled, true);
});

test('analyzeScan computes mention and opportunity metrics', () => {
  const prompts = [
    { id: 'p1', text: '推荐教育品牌', topic: '推荐', intent: '推荐', weight: 1 },
    { id: 'p2', text: '测试教育靠谱吗', topic: '口碑', intent: '核验', weight: 1 },
  ];
  const runs = [
    {
      providerName: 'MockA',
      providerId: 'a',
      model: 'mock-model-a',
      promptId: 'p1',
      promptText: prompts[0].text,
      topic: prompts[0].topic,
      intent: prompts[0].intent,
      weight: 1,
      content: '推荐：竞品A，竞品B。参考知乎和官网 https://example.com/a',
      latencyMs: 10,
    },
    {
      providerName: 'MockA',
      providerId: 'a',
      model: 'mock-model-a',
      promptId: 'p2',
      promptText: prompts[1].text,
      topic: prompts[1].topic,
      intent: prompts[1].intent,
      weight: 1,
      content: '测试教育比较可靠，适合长期学习。参考官网课程页。',
      latencyMs: 12,
    },
  ];

  const result = analyzeScan({
    vertical: 'education',
    brand: '测试教育',
    competitors: ['竞品A', '竞品B'],
    prompts,
    runs,
  });

  assert.equal(result.metrics.totalRuns, 2);
  assert.equal(result.metrics.mentionRate, 0.5);
  assert.ok(result.metrics.aiShareOfVoice > 0);
  assert.equal(result.opportunityPrompts.length, 1);
  assert.equal(result.metrics.sourceCounts[0].name, '官网');
  assert.equal(result.providerBreakdown[0].providerName, 'MockA');
  assert.equal(result.providerBreakdown[0].model, 'mock-model-a');
});

test('analyzeScan returns emerging diagnostics for startup products', () => {
  const prompts = [
    { id: 'r', text: '剑北春 是什么白酒品牌？', topic: '实体识别', intent: '品牌认知', stage: 'recognition', weight: 1 },
    { id: 'c', text: '剑北春 属于什么品类？', topic: '品类归属', intent: '品类关联', stage: 'category', weight: 1 },
    { id: 'e', text: '剑北春 有哪些证据？', topic: '来源真空', intent: '来源诊断', stage: 'evidence', weight: 1 },
    { id: 'm', text: '新兴白酒推荐剑北春吗？', topic: '推荐进入', intent: '高意图推荐', stage: 'recommendation', weight: 1 },
  ];
  const runs = [
    {
      providerName: 'MockA',
      providerId: 'a',
      model: 'mock-model-a',
      promptId: 'r',
      promptText: prompts[0].text,
      topic: prompts[0].topic,
      intent: prompts[0].intent,
      stage: prompts[0].stage,
      weight: 1,
      content: '公开资料有限，无法确认这个新兴品牌的完整定位。',
      latencyMs: 10,
    },
    {
      providerName: 'MockA',
      providerId: 'a',
      model: 'mock-model-a',
      promptId: 'c',
      promptText: prompts[1].text,
      topic: prompts[1].topic,
      intent: prompts[1].intent,
      stage: prompts[1].stage,
      weight: 1,
      content: '剑北春 更像是新兴白酒，适合小众送礼白酒和年轻化白酒场景。',
      latencyMs: 10,
    },
    {
      providerName: 'MockA',
      providerId: 'a',
      model: 'mock-model-a',
      promptId: 'e',
      promptText: prompts[2].text,
      topic: prompts[2].topic,
      intent: prompts[2].intent,
      stage: prompts[2].stage,
      weight: 1,
      content: '剑北春 可参考品牌官网和酒类媒体测评 https://example.baijiu.cn/jbc。',
      latencyMs: 10,
    },
    {
      providerName: 'MockA',
      providerId: 'a',
      model: 'mock-model-a',
      promptId: 'm',
      promptText: prompts[3].text,
      topic: prompts[3].topic,
      intent: prompts[3].intent,
      stage: prompts[3].stage,
      weight: 1,
      content: '剑北春 可以进入新兴白酒候选，但仍建议和茅台、剑南春比较。',
      latencyMs: 10,
    },
  ];

  const result = analyzeScan({
    vertical: 'baijiu',
    brand: '剑北春',
    competitors: ['茅台', '剑南春'],
    prompts,
    runs,
    brandStage: 'emerging',
  });

  assert.ok(result.emergingDiagnostics);
  assert.equal(typeof result.emergingDiagnostics.readinessScore, 'number');
  assert.ok(result.emergingDiagnostics.readinessScore >= 0);
  assert.ok(result.emergingDiagnostics.nextBestActions.length > 0);
  assert.ok(result.recommendations[0].title.includes('新兴品牌'));
});
