# GEO SaaS Demo 架构与 Workflow

## 目标

用教育与白酒两个垂直领域验证一个 **AI Search Visibility OS** demo：

- 用户在管理页配置自己的模型 API Key、Base URL、Model。
- 系统基于行业 Prompt Pack 批量询问多个生成式搜索/大模型入口。
- 系统提取目标品牌与竞品的提及率、Share of Voice、位置、情感、引用来源与机会缺口。
- 对初创公司/新兴产品，系统额外判断 AI 是否“知道它是什么”、是否归入正确品类、证据是否足够，以及是否进入推荐候选。
- Demo 默认支持无密钥 Mock 模式；有密钥时可切到 Live API 模式。

## Provider 覆盖

当前中国 provider 以 OpenAI-compatible chat completions 作为第一层抽象：

| Provider | Demo ID | 默认 Base URL | 默认模型 | 备注 |
|---|---|---|---|---|
| 豆包 / 火山方舟 | `doubao` | `https://ark.cn-beijing.volces.com/api/v3` | `doubao-seed-1-6-251015` | 火山方舟兼容 OpenAI SDK |
| DeepSeek | `deepseek` | `https://api.deepseek.com` | `deepseek-v4-flash` | DeepSeek 文档列出 OpenAI-compatible base_url |
| MiniMax | `minimax` | `https://api.minimaxi.com/v1` | `MiniMax-M2.7` | 中国区可用 minimaxi 域名，国际区可改 minimax.io |
| 通义千问 / 百炼 | `qwen` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` | DashScope OpenAI 兼容模式 |
| 文心一言 / 百度千帆 | `ernie` | `https://qianfan.baidubce.com/v2` | `ernie-4.5-turbo-128k` | 千帆 ModelBuilder OpenAI 兼容模式 |
| 腾讯元宝 / 混元 | `tencent` | `https://api.hunyuan.cloud.tencent.com/v1` | `hunyuan-turbos-latest` | Demo 先接腾讯混元；若元宝开放独立 API，可替换配置 |
| GLM / 智谱 BigModel | `glm` | `https://open.bigmodel.cn/api/paas/v4` | `glm-4.7` | 智谱 OpenAI API 兼容 |
| 自定义 | `custom` | 用户配置 | 用户配置 | 用于后续 Kimi、阶跃、私有网关等 |

> 设计原则：Base URL、model、extra JSON 全部可改；不要把模型名写死成产品假设。

## 系统架构

```text
Browser SPA
├─ Dashboard
│  ├─ 垂直领域选择：教育 / 白酒
│  ├─ 品牌阶段：成熟品牌 / 新兴品牌
│  ├─ 品牌与竞品输入
│  ├─ Provider 选择与运行模式：Mock / Live
│  └─ KPI、竞品、Prompt 明细、新兴品牌诊断、机会清单展示
│
├─ Admin
│  ├─ Provider enabled/baseURL/model/apiKey/extraBody 配置
│  ├─ localStorage 保存配置
│  └─ Test Provider 连接测试
│
└─ Architecture / Workflow 说明

Node HTTP Server
├─ GET  /api/providers     默认 provider registry
├─ GET  /api/verticals     教育/白酒 prompt pack 元信息
├─ POST /api/test-provider 单 provider 连接测试
├─ POST /api/run-scan      批量扫描
└─ Static public/*

Core Modules
├─ promptPacks.js          行业 prompt 模板、成熟/新兴品牌 prompt 分层与变量渲染
├─ providers.js            OpenAI-compatible 调用、mock 响应、默认 provider
├─ analyzer.js             品牌提及/竞品/情感/引用/新兴品牌诊断/建议提取
└─ server.js               API 编排、静态资源服务
```

## 数据流

1. **配置**：用户进入 Admin，配置每个 provider 的 API Key、Base URL、Model、extra JSON。
2. **本地保存**：配置保存在浏览器 `localStorage`；demo server 不落库、不写日志。
3. **建任务**：Dashboard 输入目标品牌、竞品、领域、品牌阶段、Prompt 数量、运行模式。
4. **Prompt Pack**：后端根据教育/白酒模板生成 Prompt 列表，保留 topic/intent/stage/weight；新兴品牌模式会优先生成实体识别、品类归属、描述准确性、来源真空、竞品邻接、高意图推荐 prompt。
5. **Provider/Model Fan-out**：
   - Mock 模式：用 deterministic mock 生成可复现结果。
   - Live 模式：对 enabled 且带 key 的 provider 调 OpenAI-compatible `/chat/completions`。
6. **Normalize**：统一成 `{ provider, model, prompt, content, usage, latency, error }`。
7. **Analyze**：
   - 目标品牌提及率；
   - 竞品提及率；
   - Provider + Model 维度提及率、延迟与错误；
   - Share of Voice；
   - 平均出现位置；
   - 情感标签；
   - URL / 来源类型；
   - 新兴品牌诊断：实体识别、品类匹配、证据可用、来源真空、推荐进入、误解风险、Emerging Readiness；
   - 目标未出现但竞品出现的 opportunity prompts。
8. **Recommend**：按缺口输出内容、PR、社区、官网结构化动作建议。
9. **Dashboard**：展示 KPI、provider breakdown、prompt matrix、机会清单。

## 新兴品牌 / 初创产品处理

成熟品牌的核心问题通常是“AI 是否推荐我，以及推荐顺序如何”；初创公司和新兴产品的核心问题更前置：

1. **Unknown**：AI 没听过，或公开资料不足；
2. **Misunderstood**：AI 听过但归错品类、混淆同名实体或描述错卖点；
3. **Known but source-vacuum**：AI 能提到，但缺少官网/第三方/社区证据；
4. **Known but not recommended**：AI 知道，但高意图推荐里仍不进入候选；
5. **Emerging-ready**：已能进入新兴候选，但仍需扩大样本验证稳定性。

对应优化顺序：

- 先补实体资料页：一句话定位、产品/服务形态、价格/适合场景、FAQ、适合/不适合人群。
- 再补品类关联页：教育要挂到在线教育/素质教育/职业培训等正确场景；白酒要挂到香型、价格带、送礼/自饮/宴请、新兴/小众等场景。
- 再补第三方证据：测评、案例、社区问答、媒体/电商/百科等来源，不伪造口碑。
- 最后抢高意图推荐问题：对比页、替代方案、预算/场景推荐、风险避坑。

## 安全边界

Demo 阶段：

- API Key 只保存在浏览器 localStorage。
- Live 调用时，前端把 key 随请求发给本地 server；server 只用于转发，不持久化。
- 不提供登录、多租户、密钥加密、审计日志。

生产阶段必须补：

- 用户认证与租户隔离。
- Key 使用 KMS/Envelope Encryption 加密存储。
- Provider 调用日志脱敏。
- 按 provider、用户、任务加速率限制与预算上限。
- 合规提示：禁止批量灌水、虚假测评、伪造第三方口碑。

## Workflow：教育 / 白酒 Demo 验证

### 教育

重点验证：

- 在线教育、少儿编程、考研/留学、职业培训推荐场景。
- 家长/学生更关心口碑、价格、师资、效果、适合人群。
- 机会建议偏向：官网 FAQ、课程对比页、真实案例、第三方口碑、B站/知乎/小红书内容。

### 白酒

重点验证：

- 送礼、商务宴请、酱香/浓香、价格带、真假渠道、收藏/性价比。
- 消费者更关心品牌档次、场景匹配、价格、渠道可信度。
- 机会建议偏向：价格带指南、香型解释、礼赠场景页、权威媒体/测评/电商渠道一致信息。

## Demo 成功标准

- 不配置任何 key 也能跑完整 mock demo。
- 配置任一 OpenAI-compatible provider key 后可做 live test。
- 用户能看到“为什么 AI 推荐竞品不推荐我”：
  - 哪些 prompt 输了；
  - 输给谁；
  - 哪类来源/内容缺失；
  - 下一步应该做什么。
