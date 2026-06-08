import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROVIDERS,
  buildProviderTestMessages,
  buildSearchProbeMessages,
  callOpenAiCompatible,
  mockProviderResponse,
  sanitizeProviderConfig,
} from './providers.js';
import { buildPrompts, getVerticalList, normalizeCompetitors, VERTICALS } from './promptPacks.js';
import { analyzeScan } from './analyzer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

export function createServer() {
  return http.createServer(async (request, response) => {
    try {
      await route(request, response);
    } catch (error) {
      sendJson(response, 500, {
        error: 'internal_server_error',
        message: error.message,
      });
    }
  });
}

async function route(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

  if (request.method === 'GET' && url.pathname === '/health') {
    return sendJson(response, 200, { ok: true, service: 'geo-saas-demo' });
  }

  if (request.method === 'GET' && url.pathname === '/api/providers') {
    return sendJson(response, 200, { providers: DEFAULT_PROVIDERS.map(stripSensitiveProviderFields) });
  }

  if (request.method === 'GET' && url.pathname === '/api/verticals') {
    return sendJson(response, 200, { verticals: getVerticalList() });
  }

  if (request.method === 'POST' && url.pathname === '/api/test-provider') {
    const body = await readJsonBody(request);
    return handleTestProvider(response, body);
  }

  if (request.method === 'POST' && url.pathname === '/api/run-scan') {
    const body = await readJsonBody(request);
    return handleRunScan(response, body);
  }

  if (request.method === 'HEAD' && !url.pathname.startsWith('/api/')) {
    return serveStatic(url.pathname, response, true);
  }

  if (request.method !== 'GET') {
    return sendJson(response, 405, { error: 'method_not_allowed' });
  }

  return serveStatic(url.pathname, response);
}

async function handleTestProvider(response, body) {
  const provider = sanitizeProviderConfig({ ...body?.provider, enabled: true });
  if (!provider.apiKey) {
    return sendJson(response, 400, { ok: false, message: `${provider.name} 缺少 API Key` });
  }
  try {
    const result = await callOpenAiCompatible(provider, buildProviderTestMessages(), {
      maxTokens: 80,
      timeoutMs: 20_000,
    });
    return sendJson(response, 200, {
      ok: true,
      provider: stripSensitiveProviderFields(provider),
      content: result.content,
      latencyMs: result.latencyMs,
      usage: result.usage,
    });
  } catch (error) {
    return sendJson(response, 502, {
      ok: false,
      provider: stripSensitiveProviderFields(provider),
      message: error.message,
    });
  }
}

async function handleRunScan(response, body) {
  const vertical = VERTICALS[body?.vertical]?.id ?? 'education';
  const pack = VERTICALS[vertical];
  const brand = String(body?.brand || pack.defaultBrand).trim();
  const competitors = normalizeCompetitors(body?.competitors, pack.defaultCompetitors).filter((name) => name !== brand);
  const promptLimit = Number(body?.promptLimit || 8);
  const runMode = body?.runMode === 'live' ? 'live' : 'mock';
  const brandStage = body?.brandStage === 'emerging' ? 'emerging' : 'mature';
  const prompts = buildPrompts({ vertical, brand, competitors, limit: promptLimit, brandStage });
  const providers = normalizeSelectedProviders(body?.providers);

  const runs = [];
  await Promise.all(
    providers.map(async (provider) => {
      if (!provider.enabled) return;
      if (runMode === 'live' && !provider.apiKey) {
        runs.push({
          providerId: provider.id,
          providerName: provider.name,
          model: provider.model,
          mode: 'live',
          error: `${provider.name} 缺少 API Key，已跳过`,
          latencyMs: 0,
        });
        return;
      }

      for (const prompt of prompts) {
        if (runMode === 'mock') {
          runs.push(toPromptRun(mockProviderResponse({ provider, prompt, vertical, brand, competitors, brandStage }), prompt));
          continue;
        }

        try {
          const result = await callOpenAiCompatible(provider, buildSearchProbeMessages(prompt.text, { brandStage }), {
            maxTokens: 900,
            timeoutMs: 45_000,
          });
          runs.push(toPromptRun(result, prompt));
        } catch (error) {
          runs.push({
            providerId: provider.id,
            providerName: provider.name,
            model: provider.model,
            mode: 'live',
            promptId: prompt.id,
            promptText: prompt.text,
            topic: prompt.topic,
            intent: prompt.intent,
            stage: prompt.stage,
            weight: prompt.weight,
            error: error.message,
            latencyMs: 0,
          });
        }
      }
    }),
  );

  const analysis = analyzeScan({ brand, competitors, prompts, runs, vertical, brandStage });
  return sendJson(response, 200, {
    ok: true,
    meta: {
      vertical,
      verticalName: pack.name,
      brandStage,
      brand,
      competitors,
      runMode,
      promptCount: prompts.length,
      providerCount: providers.filter((provider) => provider.enabled).length,
      generatedAt: new Date().toISOString(),
    },
    prompts,
    ...analysis,
  });
}

function toPromptRun(result, prompt) {
  return {
    ...result,
    promptId: prompt.id,
    promptText: prompt.text,
    topic: prompt.topic,
    intent: prompt.intent,
    stage: prompt.stage,
    weight: prompt.weight,
  };
}

function normalizeSelectedProviders(input) {
  const raw = Array.isArray(input) && input.length ? input : DEFAULT_PROVIDERS.filter((provider) => provider.enabled).slice(0, 3);
  return raw.map((provider) => sanitizeProviderConfig(provider)).filter((provider) => provider.id && provider.name);
}

function stripSensitiveProviderFields(provider) {
  const { apiKey: _apiKey, ...safe } = provider;
  return safe;
}

async function serveStatic(requestPath, response, headOnly = false) {
  const safePath = requestPath === '/' || requestPath === '/dashboard' || requestPath === '/admin' || requestPath === '/architecture'
    ? '/index.html'
    : decodeURIComponent(requestPath);
  const normalized = path.normalize(safePath).replace(/^\.{2,}/, '');
  const filePath = path.join(PUBLIC_DIR, normalized);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    return sendJson(response, 403, { error: 'forbidden' });
  }

  try {
    const data = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    response.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
    response.end(headOnly ? undefined : data);
  } catch {
    const index = await readFile(path.join(PUBLIC_DIR, 'index.html'));
    response.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
    response.end(headOnly ? undefined : index);
  }
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error('request_body_too_large');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (error) {
    const wrapped = new Error(`invalid_json: ${error.message}`);
    wrapped.status = 400;
    throw wrapped;
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, () => {
    console.log(`GEO SaaS demo running at http://localhost:${PORT}`);
  });
}
