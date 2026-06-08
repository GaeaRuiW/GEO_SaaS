# GEO SaaS Demo

教育与白酒两个垂直领域的 AI Search Visibility / GEO demo。

## 运行

本地 Node：

```bash
npm start
# open http://localhost:3000
```

Docker Compose：

```bash
docker compose up --build
# open http://localhost:3000
```

后台运行：

```bash
docker compose up -d --build
docker compose logs -f
docker compose down
```

开发模式：

```bash
npm run dev
```

测试：

```bash
npm test
```

## 功能

- Dashboard：选择教育/白酒、输入目标品牌和竞品、运行 AI Visibility Scan。
- 品牌阶段：支持“成熟/已有认知品牌”和“新兴品牌/初创产品”两种扫描模式。
- Admin：配置 provider 的 API Key、Base URL、Model、Extra Body JSON。
- Mock 模式：无需 API Key，使用 deterministic mock 数据完整演示。
- Live 模式：使用管理页配置的 key 调 OpenAI-compatible `/chat/completions`。
- 指标：目标提及率、AI Share of Voice、平均出现位置、引用/来源率、情感、Prompt 缺口、行动建议。

## Dashboard 数据维度

- **品牌总览**：目标提及率、AI Share of Voice、平均出现位置、引用/来源率、有效响应数、错误/跳过数。
- **新兴品牌诊断**：在“新兴品牌/初创产品”模式下额外输出实体识别、品类匹配、证据可用、来源真空、推荐进入、误解风险和 Emerging Readiness。
- **竞品对比**：目标品牌和所有竞品的 mentions、mention rate、share of voice、average position。
- **Provider / Model Breakdown**：按 Provider + Model 分开统计 runs、目标提及率、平均延迟、错误数；同一供应商下不同模型会拆开显示。
- **Prompt Matrix**：每个 prompt 的 topic、intent、stage、目标提及率、各竞品提及次数。
- **来源与情感**：来源类型分布、URL domain 分布、正面/中性/负面/未提及。
- **Opportunity Prompts**：目标品牌缺席但竞品出现的问题，用于解释“为什么 AI 推荐别人不推荐我”。
- **Raw AI Responses**：保留每条模型回答摘要、提及品牌、来源类型和延迟，便于人工复核。

## 新兴品牌 / 初创产品模式

适合客户是初创公司、产品刚发布、AI 可能“没听过”或“听过但说错”的场景。扫描不会只看总提及率，而是先判断：

1. AI 是否识别这个实体；
2. 是否归入正确品类；
3. 是否有官网/第三方/社区来源支撑；
4. 是否进入高意图推荐或候选清单；
5. 是否存在同名、品类混淆、来源真空或“可能是/似乎是”的误解风险。

对应输出为新兴品牌诊断区和 P0 行动建议，优先推动“实体资料页、品类关联页、第三方证据、FAQ/对比页”，再追求推荐排名。

## 默认 Provider

- 豆包 / 火山方舟
- DeepSeek
- MiniMax
- 通义千问 / 阿里百炼
- 文心一言 / 百度千帆
- 腾讯元宝 / 混元（demo 先接混元兼容接口）
- GLM / 智谱 BigModel
- 自定义 OpenAI-Compatible

## API Key 安全边界

当前是本地 demo：

- API Key 存在浏览器 `localStorage`。
- 服务端不落库、不写密钥文件。
- Live scan 时 key 会随请求发给本地 Node server 转发调用 provider。

生产化必须增加：登录、多租户、KMS 加密、审计日志脱敏、预算/速率限制。

## 文档

- 架构与 workflow：`docs/architecture.md`
- 实施计划：`.omx/plans/geo-saas-demo-plan.md`
