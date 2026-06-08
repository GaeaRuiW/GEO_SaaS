# GEO SaaS Demo 实施计划

## Requirements Summary

构建一个教育与白酒两个垂直行业的 GEO / AI Search Visibility demo。用户可以在管理页配置自己的大模型 API Key，Dashboard 可基于行业 prompt pack 运行 mock 或 live 扫描，并输出品牌提及率、竞品 Share of Voice、引用来源、情感、机会缺口与行动建议。

补充场景：支持客户是初创公司、产品是新兴产品时的扫描模式。该模式不只统计“是否提到”，还判断 AI 是否识别实体、是否归入正确品类、公开证据是否足够、是否进入推荐候选，以及是否存在来源真空或误解风险。

## Acceptance Criteria

1. `npm start` 后可打开本地 Web demo。
2. Admin 页面可配置并保存 provider 的 enabled、baseURL、model、apiKey、extraBody。
3. 默认覆盖豆包、DeepSeek、MiniMax、通义千问、文心一言/千帆、腾讯混元、GLM、自定义 provider。
4. Dashboard 可选择教育或白酒，输入品牌和竞品，运行 mock scan。
5. 无 API key 时 mock scan 仍输出完整 KPI、竞品对比、prompt 明细、机会建议。
6. 有 API key 时，可使用 provider test 接口验证连接；live scan 能调用 OpenAI-compatible chat completions。
7. 结果中至少包含：Mention Rate、AI Share of Voice、Average Position、Sentiment、Citation/Source、Opportunity Prompts。
8. Dashboard 可选择品牌阶段；新兴品牌模式输出 Emerging Readiness、实体识别、品类匹配、证据可用、来源真空、推荐进入、误解风险和对应 P0 建议。
9. API key 不写入服务端文件；demo server 不持久化密钥。
10. `npm test` 通过核心 prompt/analyzer/provider URL 测试。

## Implementation Steps

1. 创建零依赖 Node demo 基线：`package.json`、`src/server.js`、`public/*`。
2. 实现 provider registry 与 OpenAI-compatible 调用：`src/providers.js`。
3. 实现教育/白酒 prompt pack：`src/promptPacks.js`。
4. 实现成熟品牌与新兴品牌 prompt 分层：实体识别、品类归属、证据核验、来源真空、竞品邻接、推荐进入。
5. 实现分析器：品牌 alias、竞品提及、SoV、情感、来源、新兴品牌诊断、机会和建议：`src/analyzer.js`。
6. 实现 API：`/api/providers`、`/api/verticals`、`/api/test-provider`、`/api/run-scan`。
7. 实现 Dashboard/Admin SPA：配置 localStorage、运行 scan、展示 KPI、新兴品牌诊断与明细。
8. 添加 node:test 测试：prompt 渲染、新兴品牌 prompt、分析指标、URL 拼接。
9. 运行验证：`npm test`，启动 server 并 smoke test API。

## Risks and Mitigations

- **Provider API 差异**：先只承诺 OpenAI-compatible chat completions；baseURL/model/extraBody 可配置。
- **腾讯元宝 API 不确定**：demo 映射到腾讯混元兼容接口；保留自定义 provider。
- **AI 输出不稳定**：mock 使用 deterministic 数据；live 输出标记 latency/error，后续补重复采样和置信区间。
- **API key 安全**：demo 只用 localStorage，不落库；生产需 KMS 加密与租户隔离。
- **指标 vanity risk**：在 UI 上展示样本量、运行模式和 opportunity prompt，避免只看一个总分。
- **新兴品牌误判**：单纯提及率会被品牌名 prompt 放大；新兴模式加入 Unknown/Misunderstood/source-vacuum/recommendation-entry 分层，并保留风险样本供人工复核。

## Verification Steps

1. `npm test`
2. `npm start` 后请求 `/health` 返回 ok。
3. 请求 `/api/providers` 返回 8 个默认 provider。
4. 用 mock 请求 `/api/run-scan` 返回 metrics/results/recommendations。
5. 用 `brandStage=emerging` 请求 `/api/run-scan` 返回 `emergingDiagnostics`。
6. 浏览器打开 Dashboard，能跑教育和白酒 mock demo，并能切换新兴品牌模式。

## Stop Condition

Demo 可本地运行，核心测试通过，文档、plan、架构与 workflow 均落盘。
