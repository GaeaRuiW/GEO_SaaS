const STORAGE_KEY = 'geo-saas-demo.provider-configs.v1';

const state = {
  defaultProviders: [],
  verticals: [],
  providerConfigs: [],
  lastResult: null,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

await boot();

async function boot() {
  const [providersPayload, verticalsPayload] = await Promise.all([
    fetchJson('/api/providers'),
    fetchJson('/api/verticals'),
  ]);
  state.defaultProviders = providersPayload.providers;
  state.verticals = verticalsPayload.verticals;
  state.providerConfigs = mergeProviderConfigs(loadStoredProviders(), state.defaultProviders);

  setupNavigation();
  renderVerticalSelect();
  loadVerticalDefaults();
  renderProviderChips();
  renderProviderCards();
  setupEvents();
  setView(location.hash?.replace('#', '') || 'dashboard');
}

function setupEvents() {
  $('#verticalSelect').addEventListener('change', loadVerticalDefaults);
  $('#loadPresetBtn').addEventListener('click', loadVerticalDefaults);
  $('#runScanBtn').addEventListener('click', runScan);
  $('#downloadJsonBtn').addEventListener('click', downloadLastJson);
  $('#saveProviderConfigBtn').addEventListener('click', saveProviderCards);
  $('#resetProvidersBtn').addEventListener('click', () => {
    state.providerConfigs = mergeProviderConfigs([], state.defaultProviders);
    saveStoredProviders();
    renderProviderCards();
    renderProviderChips();
  });
  $('#clearKeysBtn').addEventListener('click', () => {
    state.providerConfigs = state.providerConfigs.map((provider) => ({ ...provider, apiKey: '' }));
    saveStoredProviders();
    renderProviderCards();
    renderProviderChips();
  });
  $$('[data-link-view]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      setView(link.dataset.linkView);
    });
  });
}

function setupNavigation() {
  $$('.nav-link').forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.view));
  });
  window.addEventListener('hashchange', () => setView(location.hash.replace('#', '') || 'dashboard'));
}

function setView(view) {
  const normalized = ['dashboard', 'admin', 'architecture'].includes(view) ? view : 'dashboard';
  $$('.nav-link').forEach((button) => button.classList.toggle('active', button.dataset.view === normalized));
  $$('.view').forEach((section) => section.classList.remove('active-view'));
  $(`#${normalized}View`).classList.add('active-view');
  if (location.hash.replace('#', '') !== normalized) history.replaceState(null, '', `#${normalized}`);
}

function renderVerticalSelect() {
  $('#verticalSelect').innerHTML = state.verticals
    .map((vertical) => `<option value="${escapeHtml(vertical.id)}">${escapeHtml(vertical.name)} · ${escapeHtml(vertical.description)}</option>`)
    .join('');
}

function loadVerticalDefaults() {
  const vertical = state.verticals.find((item) => item.id === $('#verticalSelect').value) ?? state.verticals[0];
  if (!vertical) return;
  $('#brandInput').value = vertical.defaultBrand;
  $('#competitorsInput').value = vertical.defaultCompetitors.join('\n');
}

function renderProviderChips() {
  $('#providerChips').innerHTML = state.providerConfigs
    .map((provider) => `
      <label class="provider-chip" title="${escapeHtml(provider.baseUrl || '未配置 Base URL')}">
        <input type="checkbox" data-provider-toggle="${escapeHtml(provider.id)}" ${provider.enabled ? 'checked' : ''} />
        ${escapeHtml(provider.shortName || provider.name)}
        ${provider.apiKey ? '<span class="ok-text">●</span>' : '<span class="hint">no key</span>'}
      </label>
    `)
    .join('');

  $$('[data-provider-toggle]').forEach((input) => {
    input.addEventListener('change', () => {
      const provider = state.providerConfigs.find((item) => item.id === input.dataset.providerToggle);
      if (provider) provider.enabled = input.checked;
      saveStoredProviders();
      renderProviderCards();
    });
  });
}

function renderProviderCards() {
  $('#providerCards').innerHTML = state.providerConfigs
    .map((provider) => `
      <article class="provider-card" data-provider-card="${escapeHtml(provider.id)}">
        <h3>
          <span>${escapeHtml(provider.name)}</span>
          <label class="enable-row"><input type="checkbox" data-field="enabled" ${provider.enabled ? 'checked' : ''}/>启用</label>
        </h3>
        <label>Base URL
          <input data-field="baseUrl" value="${escapeAttr(provider.baseUrl || '')}" placeholder="https://..." />
        </label>
        <label>Model
          <input data-field="model" value="${escapeAttr(provider.model || '')}" placeholder="模型 ID" />
        </label>
        <label>API Key <span class="hint">${escapeHtml(provider.keyHint || '')}</span>
          <input data-field="apiKey" type="password" value="${escapeAttr(provider.apiKey || '')}" placeholder="sk- / bce-v3 / ..." autocomplete="off" />
        </label>
        <label>Extra Body JSON <span class="hint">可选，例如 {"enable_search":true}</span>
          <textarea data-field="extraBody" rows="3" placeholder='{"enable_search": true}'>${escapeHtml(provider.extraBody || '')}</textarea>
        </label>
        <div class="card-actions">
          <button class="ghost-btn" data-test-provider>测试连接</button>
          ${provider.docs ? `<a href="${escapeAttr(provider.docs)}" target="_blank" rel="noreferrer">官方文档</a>` : ''}
        </div>
        <p class="test-result"></p>
      </article>
    `)
    .join('');

  $$('[data-test-provider]').forEach((button) => {
    button.addEventListener('click', async () => {
      const card = button.closest('[data-provider-card]');
      const resultEl = $('.test-result', card);
      const provider = readProviderCard(card);
      button.disabled = true;
      resultEl.textContent = '测试中...';
      resultEl.className = 'test-result';
      try {
        const payload = await postJson('/api/test-provider', { provider });
        resultEl.textContent = payload.ok ? `连接正常：${payload.content || 'ok'} (${payload.latencyMs}ms)` : payload.message;
        resultEl.classList.toggle('ok-text', Boolean(payload.ok));
        resultEl.classList.toggle('error-text', !payload.ok);
      } catch (error) {
        resultEl.textContent = error.message;
        resultEl.classList.add('error-text');
      } finally {
        button.disabled = false;
      }
    });
  });
}

function saveProviderCards() {
  state.providerConfigs = $$('[data-provider-card]').map(readProviderCard);
  saveStoredProviders();
  renderProviderCards();
  renderProviderChips();
  setStatus('配置已保存到本地浏览器。', 'ok');
}

function readProviderCard(card) {
  const id = card.dataset.providerCard;
  const existing = state.providerConfigs.find((provider) => provider.id === id) ?? {};
  return {
    ...existing,
    id,
    enabled: $('[data-field="enabled"]', card).checked,
    baseUrl: $('[data-field="baseUrl"]', card).value.trim(),
    model: $('[data-field="model"]', card).value.trim(),
    apiKey: $('[data-field="apiKey"]', card).value.trim(),
    extraBody: $('[data-field="extraBody"]', card).value.trim(),
  };
}

async function runScan() {
  const runButton = $('#runScanBtn');
  const body = {
    vertical: $('#verticalSelect').value,
    brandStage: $('#brandStageSelect').value,
    brand: $('#brandInput').value.trim(),
    competitors: $('#competitorsInput').value,
    promptLimit: Number($('#promptLimitInput').value || 8),
    runMode: $('#runModeSelect').value,
    providers: state.providerConfigs.filter((provider) => provider.enabled),
  };
  if (!body.brand) {
    setStatus('请先输入目标品牌。', 'error');
    return;
  }
  runButton.disabled = true;
  $('#downloadJsonBtn').disabled = true;
  setStatus(body.runMode === 'live' ? 'Live API 扫描中，可能需要几十秒...' : 'Mock 扫描中...');
  try {
    const result = await postJson('/api/run-scan', body);
    state.lastResult = result;
    renderResults(result);
    setStatus(`扫描完成：${result.metrics.totalRuns} 条有效响应，${result.metrics.errors} 条错误。`, 'ok');
    $('#downloadJsonBtn').disabled = false;
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    runButton.disabled = false;
  }
}

function renderResults(result) {
  $('#emptyState').classList.add('hidden');
  $('#kpiGrid').classList.remove('hidden');
  $('#resultsView').classList.remove('hidden');
  const metrics = result.metrics;
  const kpis = [
    kpi('目标提及率', formatPercent(metrics.mentionRate), `${result.meta.brand} 在有效回答中出现比例`),
    kpi('AI Share of Voice', formatPercent(metrics.aiShareOfVoice), '相对所有监控品牌的提及份额'),
    kpi('平均出现位置', metrics.avgPosition ? `#${metrics.avgPosition}` : '—', '品牌在回答中出现的相对顺序'),
    kpi('引用/来源率', formatPercent(metrics.citationRate), '回答中出现 URL 或来源类型的比例'),
    kpi('有效响应', metrics.totalRuns, `${result.meta.providerCount} providers × ${result.meta.promptCount} prompts`),
    kpi('错误/跳过', metrics.errors, 'Live key 缺失、超时或 provider 错误'),
  ];
  if (result.emergingDiagnostics) {
    kpis.splice(2, 0, kpi('Emerging Readiness', `${result.emergingDiagnostics.readinessScore}/100`, result.emergingDiagnostics.diagnosisType));
  }
  $('#kpiGrid').innerHTML = kpis.join('');

  const stageLabel = result.meta.brandStage === 'emerging' ? '新兴品牌' : '成熟品牌';
  $('#scanMeta').textContent = `${result.meta.verticalName} · ${stageLabel} · ${result.meta.runMode.toUpperCase()} · ${new Date(result.meta.generatedAt).toLocaleString()}`;
  renderSov(result.shareOfVoice);
  renderSourceSentiment(result.metrics);
  renderEmergingDiagnostics(result.emergingDiagnostics);
  renderRecommendations(result.recommendations);
  renderOpportunities(result.opportunityPrompts);
  renderProviderBreakdown(result.providerBreakdown);
  renderPromptBreakdown(result.promptBreakdown);
  renderRawResults(result.results, result.meta.brand);
}

function kpi(label, value, description) {
  return `<div class="kpi"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><span>${escapeHtml(description)}</span></div>`;
}

function renderSov(items) {
  const max = Math.max(...items.map((item) => item.share), 0.01);
  $('#sovChart').innerHTML = items
    .sort((a, b) => b.share - a.share)
    .map((item) => `
      <div class="bar-row">
        <strong>${escapeHtml(item.name)}</strong>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, (item.share / max) * 100)}%"></div></div>
        <span>${formatPercent(item.share)}</span>
      </div>
    `)
    .join('');
}

function renderSourceSentiment(metrics) {
  const sentiment = metrics.sentiment;
  const sources = metrics.sourceCounts.slice(0, 6);
  $('#sourceSentiment').innerHTML = `
    <div class="mini-card">
      <strong>情感分布</strong>
      <ul>
        <li>正面：${sentiment.positive || 0}</li>
        <li>中性：${sentiment.neutral || 0}</li>
        <li>负面：${sentiment.negative || 0}</li>
        <li>未提及：${sentiment.absent || 0}</li>
      </ul>
    </div>
    <div class="mini-card">
      <strong>Top 来源类型</strong>
      <ul>${sources.length ? sources.map((item) => `<li>${escapeHtml(item.name)}：${item.count}</li>`).join('') : '<li>暂无来源</li>'}</ul>
    </div>
  `;
}

function renderEmergingDiagnostics(diagnostics) {
  const panel = $('#emergingDiagnosticsPanel');
  if (!diagnostics) {
    panel.classList.add('hidden');
    $('#emergingDiagnostics').innerHTML = '';
    return;
  }

  panel.classList.remove('hidden');
  const metrics = diagnostics.metrics || {};
  const metricCards = [
    ['实体识别', metrics.entityRecognitionRate, 'AI 是否知道品牌/产品是什么'],
    ['品类匹配', metrics.categoryFitRate, '是否归到正确行业/场景'],
    ['证据可用', metrics.evidenceAvailabilityRate, '是否有可引用来源支撑'],
    ['来源真空', metrics.sourceVacuumRate, '证据不足或来源缺口'],
    ['推荐进入', metrics.recommendationEntryRate, '是否进入候选/推荐回答'],
    ['误解风险', metrics.misunderstandingRiskRate, '同名、品类混淆或不确定表达'],
  ];
  $('#emergingDiagnostics').innerHTML = `
    <div class="diagnostic-head">
      <div class="readiness-score">
        <span>Readiness</span>
        <strong>${escapeHtml(diagnostics.readinessScore)}/100</strong>
      </div>
      <div>
        <span class="badge ${diagnosticBadgeClass(diagnostics.diagnosisType)}">${escapeHtml(diagnostics.diagnosisType)}</span>
        <p>${escapeHtml(diagnostics.summary || '')}</p>
        <p class="hint">置信度：${diagnostics.confidence === 'medium' ? '中等（样本仍需扩大）' : '低（demo 样本，适合方向判断）'}</p>
      </div>
    </div>
    <div class="diagnostic-grid">
      ${metricCards.map(([label, value, description]) => `
        <div class="mini-card">
          <strong>${escapeHtml(label)}</strong>
          <b>${formatPercent(value)}</b>
          <span class="hint">${escapeHtml(description)}</span>
        </div>
      `).join('')}
    </div>
    <div class="diagnostic-actions">
      <div>
        <strong>下一步动作</strong>
        <ul>${(diagnostics.nextBestActions || []).map((item) => `<li><b>${escapeHtml(item.title)}：</b>${escapeHtml(item.action)}</li>`).join('')}</ul>
      </div>
      <div>
        <strong>风险样本</strong>
        ${(diagnostics.sampleRisks || []).length
          ? diagnostics.sampleRisks.map((item) => `
            <article class="risk-sample">
              <span class="badge">${escapeHtml(item.providerName || 'Provider')}</span>
              <span class="badge p1">${escapeHtml(item.issue)}</span>
              <p>${escapeHtml(item.topic || '')} · ${escapeHtml(item.intent || '')}</p>
              <p class="hint">${escapeHtml(item.excerpt || '')}</p>
            </article>
          `).join('')
          : '<p class="hint">暂无明显风险样本。</p>'}
      </div>
    </div>
  `;
}

function renderRecommendations(recommendations) {
  $('#recommendations').innerHTML = recommendations
    .map((rec) => `
      <article class="rec-card">
        <span class="badge ${rec.priority.toLowerCase()}">${escapeHtml(rec.priority)}</span>
        <h3>${escapeHtml(rec.title)}</h3>
        <p><strong>动作：</strong>${escapeHtml(rec.action)}</p>
        <p><strong>原因：</strong>${escapeHtml(rec.reason)}</p>
      </article>
    `)
    .join('');
}

function renderOpportunities(opportunities) {
  $('#opportunities').innerHTML = opportunities.length
    ? opportunities
        .map((item) => `
          <article class="opportunity">
            <span class="badge">${escapeHtml(item.providerName)}</span>
            <strong>${escapeHtml(item.topic)} · ${escapeHtml(item.intent)}</strong>
            <p>${escapeHtml(item.prompt)}</p>
            <p>竞品出现：${item.competitorsMentioned.map(escapeHtml).join('、')}</p>
          </article>
        `)
        .join('')
    : '<div class="empty-state"><strong>暂无明显缺口</strong><p>目标品牌在当前样本中没有明显输给竞品的 prompt。</p></div>';
}

function renderProviderBreakdown(rows) {
  $('#providerBreakdownBody').innerHTML = rows
    .map((row) => `
      <tr>
        <td>${escapeHtml(row.providerName)}</td>
        <td><code>${escapeHtml(row.model || 'unknown-model')}</code></td>
        <td>${row.runs}</td>
        <td>${formatPercent(row.mentionRate)}</td>
        <td>${Number.isFinite(row.avgLatencyMs) ? `${row.avgLatencyMs}ms` : '—'}</td>
        <td>${row.errors}</td>
      </tr>
    `)
    .join('');
}

function renderPromptBreakdown(rows) {
  $('#promptBreakdownBody').innerHTML = rows
    .map((row) => `
      <tr>
        <td>${escapeHtml(row.topic)}</td>
        <td>${escapeHtml(row.intent)}</td>
        <td><span class="badge">${escapeHtml(row.stage || '—')}</span></td>
        <td>${escapeHtml(row.prompt)}</td>
        <td>${formatPercent(row.mentionRate)}</td>
        <td>${row.competitorMentions.map((item) => `${escapeHtml(item.name)}: ${item.mentions}`).join('<br>')}</td>
      </tr>
    `)
    .join('');
}

function renderRawResults(rows, brand) {
  $('#rawResults').innerHTML = rows
    .map((run) => {
      const mentioned = run.brandMentions
        ? Object.entries(run.brandMentions).filter(([, value]) => value.mentioned).map(([name]) => name)
        : [];
      const targetMentioned = run.brandMentions?.[brand]?.mentioned;
      return `
        <article class="raw-card">
          <span class="badge">${escapeHtml(run.providerName || run.providerId)}</span>
          <span class="badge ${targetMentioned ? '' : 'p1'}">${targetMentioned ? '目标出现' : '目标缺席'}</span>
          <strong>${escapeHtml(run.topic || '')} · ${escapeHtml(run.intent || '')}</strong>
          <p>${escapeHtml(run.promptText || '')}</p>
          ${run.error ? `<p class="error-text">${escapeHtml(run.error)}</p>` : `<p>${escapeHtml(run.excerpt || run.content || '')}</p>`}
          <p class="hint">提及：${mentioned.length ? mentioned.map(escapeHtml).join('、') : '无'} · 来源：${run.sources?.join('、') || '无'} · ${run.latencyMs || 0}ms</p>
        </article>
      `;
    })
    .join('');
}

function downloadLastJson() {
  if (!state.lastResult) return;
  const blob = new Blob([JSON.stringify(state.lastResult, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `geo-scan-${state.lastResult.meta.vertical}-${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function mergeProviderConfigs(stored, defaults) {
  const byId = new Map(stored.map((provider) => [provider.id, provider]));
  const merged = defaults.map((provider) => ({ ...provider, ...(byId.get(provider.id) || {}) }));
  const extra = stored.filter((provider) => !defaults.some((item) => item.id === provider.id));
  return [...merged, ...extra];
}

function loadStoredProviders() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredProviders() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.providerConfigs));
}

function setStatus(message, type = '') {
  const status = $('#runStatus');
  status.textContent = message || '';
  status.className = `run-status ${type === 'error' ? 'error-text' : type === 'ok' ? 'ok-text' : ''}`;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} HTTP ${response.status}`);
  return response.json();
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || payload.error || `${url} HTTP ${response.status}`);
  return payload;
}

function formatPercent(value) {
  return `${((Number(value) || 0) * 100).toFixed(1)}%`;
}

function diagnosticBadgeClass(type) {
  if (String(type).startsWith('Unknown') || String(type).startsWith('Misunderstood')) return 'p0';
  if (String(type).includes('source-vacuum') || String(type).includes('not recommended')) return 'p1';
  return '';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll('`', '&#096;');
}
