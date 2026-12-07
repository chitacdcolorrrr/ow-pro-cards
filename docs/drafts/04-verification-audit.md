# 《守望先锋》全球职业选手抽卡模拟器 — 跨模块独立审计与事实复核报告（v1）

> **审计总评**：三份架构初稿（[`01-psych-mechanics.md`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md)、[`02-ow-domain-ui.md`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md)、[`03-cf-telemetry-privacy.md`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md)）整体方向高度契合且覆盖了原站 [`apex-critique.md`](file:///Users/qihaohong/.gemini/antigravity/brain/11aed005-e13c-42ff-86bc-36ddbd8852e2/apex-critique.md) 35 项缺陷中的 **30 项（含全部 6 P0 与 17 P1）**。但独立交叉对账与外部实证核验检出 **7 项 `BLOCKER`（硬契约断裂 / Cloudflare 配置失安全头陷阱 / 2026 电竞史实错误 / 实验窗口自毁冲突）**、**10 项 `ALIGN`（合并期需统一的小口径差异与 5 项 P2 轻度漏项）**、**6 项 `RISK`（ePrivacy 法律陷阱、未成年人/伦理观感、统计欠样本与 MVP 严重超重）**。建议协调者在合并总方案前先裁决 7 项 `BLOCKER` 与 MVP 裁剪边界。

---

## 一、审计发现总览（按严重度分级）

| 级别 | 计数 | 核心问题速览 |
|---|---:|---|
| **`BLOCKER`** | **7** | `B-01` 遥测事件/问卷/实验层 Schema 断裂；`B-02` 匿名分桶 ID 与会话主键生命周期冲突；`B-03` 3 卡包 vs 1/5/10 卡包规格冲突；`B-04` `PackDefinition` 缺防狙击/池层字段且 MVP 360 卡撞穿 ≥8 UR 门禁；`B-05` CF `not_found_handling:"none"` 致 `_headers`/CSP 失效并被 404 扫描烧配额；`B-06` 2026 Crazy Raccoon 含 Shu 史实自相矛盾；`B-07` 第 15 包揭秘弹窗直接撞毁 Exp 2 首轮保底观测窗 |
| **`ALIGN`** | **10** | `A-01` 卡片字段/列式 JSON/UI 枚举三方不一；`A-02` 首屏与资产预算口径不一且 `03` 漏算 SVG/初始数据；`A-03` 4 Tab vs 7 路由、自动拆解/极速门槛/货架上限统一；`A-04` D1 `AUTOINCREMENT`/`TEXT PK` 隐性 2× 写放大与随机 `sid` 防刷；`A-05` 开包落盘走 500ms 防抖致强杀丢卡；`A-06` LPDB 需审批 Key + `Accept-Encoding: gzip` + TM 赛区精度；`A-07` 5 项 Apex P2 回归漏项；`A-08` 批量阈值统一；`A-09` Exp 3 对照组防死锁；`A-10` T=0 全站均值冷启动 |
| **`RISK`** | **6** | `R-01` EU ePrivacy Art. 5(3) 禁止免同意在 `localStorage` 存分析 ID；`R-02` 未成年人保护、Dark Pattern 评审观感与传输层 IP 诚实措辞；`R-03` Liquipedia CC BY-SA 3.0 静态 JSON 传染边界；`R-04` 首月流量下 3 层 3-arm 严重欠样本；`R-05` Exp 1×Exp 3 跨层心理交互与 Exp 2 新手适应期混杂；`R-06` 全量范围达 6–10 周工期，必须强切 MVP |

---

## 二、逐项硬检查详表与精确修改方案

### 2.1 `BLOCKER` 级问题（合并前必须定案修改）

#### `B-01` 遥测事件名、实验因变量、微问卷与实验层契约全面断裂（`01` vs `03`）
- **定位**：[`01-psych-mechanics.md#L106-L109`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L106-L109)、[`#L138-L139`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L138-L139) vs [`03-cf-telemetry-privacy.md#L327-L426`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L327-L426)
- **冲突实证**：
  1. **事件名不匹配**：`01` 要求 10 类事件（`pack_open_complete` / `reveal_interaction` / `zero_pack_reached` / `micro_loop_action` / `pacing_control_toggle` / `modal_inspect` / `micro_survey_submit` / `session_end` / `debrief_card_action`），`03` 白名单只有 6 类异名事件（`pack_open` / `reveal_summary` / `dead_time_action` / `ux_toggle` / `session_checkpoint`）。
  2. **实验核心因变量缺失**：`03` 缺少 `reduced_motion`（导致 Exp 1/4 无法剔除系统强制降动效用户）、`pool_tier`、`packs_remaining_after`、`end_trigger ('zero_pack'|'post_pity'|'post_ur'|'normal')`、`days_since_first_visit`（`03` 仅传布尔 `returning_local`，无法算 D1/D7 留存）；且 `03` 的 `pity_ssr` 未声明是抽前还是抽后（若为抽后，出货当抽归零会直接破坏 Exp 2 目标梯度斜率回归）。
  3. **微问卷表不兼容**：`01` 需要单题即时微问卷 `satisfaction_p15` 与 `ur_excitement`（1–5 分）；`03` 的 `survey_responses` 将 `q_enjoyment / q_suspense_fit / q_fatigue / q_fairness` 全部设为 `NOT NULL` 且无 `ur_excitement`，单题提交会直接报 SQLite 约束错误。
  4. **实验层与 Arm 命名冲突**：`01` 规定 **3 正交层**（Exp 1 与 Exp 4 强交互互斥分阶段，`layer_sensory` / `layer_framing` / `layer_loop`）；`03` 代码写成 `exp_suspense_v1` / `suspense: "short_400ms"` 且注「最多 4 层并行 / 2×2×2」。
- **精确修改方案**：
  1. 以 **`01` 的实验指标集合为业务 SSOT**、以 **`03` 的紧凑信封结构为传输 SSOT**，在 `packages/core/src/telemetry.ts` 收敛为唯一 **8 类**事件白名单：
     - 保留 `session_start`、`pack_open_complete`（明确 `ssr_pity_before`/`ur_pity_before`、`pool_tier`、`batch_packs`、`cards_drawn`、`packs_remaining_after`）、`reveal_interaction`、`zero_pack_reached`、`micro_loop_action`、`pacing_control_toggle`、`modal_inspect`（合并 `debrief_card_action` 为子字段或保留独立）、`session_checkpoint`（补充 `end_trigger`、`final_ssr_pity`、`final_ur_pity`、`total_blitz_played`）；
     - 顶层 `ctx` 强制补齐 `reduced_motion: boolean`；
  2. 将 `03` 的 `survey_responses` 改为通用单题/多题兼容 Schema：`prompt_id TEXT NOT NULL`（枚举 `'satisfaction_p15' | 'ur_excitement' | 'exit_survey'`）、`score INTEGER CHECK(score BETWEEN 1 AND 5)`、`stop_reason_code TEXT NULL`，移除 4 题硬性 `NOT NULL`；
  3. 统一层 ID 为 `layer_sensory` / `layer_framing` / `layer_loop`，显式声明 `Exp 1` 与 `Exp 4` 共享 `layer_sensory` 永不同时开启，更新 `03` §3.4/§3.5 SQL 示例对齐实际键名。

#### `B-02` 匿名标识符生命周期分裂：跨天分桶 ID (`anon_seed`) 与单会话主键 (`sid`) 混为一谈（`01` vs `03`）
- **定位**：[`01-psych-mechanics.md#L108`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L108)、[`#L138`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L138) vs [`03-cf-telemetry-privacy.md#L332-L356`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L332-L356)、[`#L398-L411`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L398-L411)
- **冲突实证**：`03` 将同一个 `sid` 同时用于：① `assignArms(sid, layers)` 实验分桶；② `session_summaries (sid TEXT PRIMARY KEY)` 单会话聚合主键。若 `sid` 每次刷新重新生成，玩家次日回访会随机**重新入组（串组污染）**，Exp 3 的 D1/D7 留存彻底无法归因；若 `sid` 持久存入 `localStorage` 跨天复用，则 `session_summaries` 会把同一玩家多天会话揉成 1 条脏记录（单次会话包数、时长、退场触发全错），且直接触发欧盟 ePrivacy Art. 5(3) 终端存储同意红线（见 `R-01`）。
- **精确修改方案**：
  - **推荐路线（合规 + 干净数据双优）**：彻底解耦为两个概念——
    1. `session_id`：**纯内存随机 UUID v4**（不写入 `localStorage`/Cookie），专用于单次访问的 `telemetry_batches` / `session_summaries` 主键；
    2. 分桶与回访策略二选一明确写入架构决策：**方案 1（零 ePrivacy 隐患，推荐 MVP）**：仅在单会话内用内存 `session_id` 分桶并观测首局全指标（Exp 1/2/3 空包流失/Exp 4 全部为单会话指标），**仅在用户显式开启/同意后**才在本地存档中记录 `firstVisitDate` 供估算粗粒度回访天数；**方案 2（若坚持跨天同一实验组）**：拆出独立 `subject_seed` 存于游戏存档内用于分桶（仍用独立内存 `session_id` 做 `session_summaries` 主键），并在隐私框架中明确采取非阻塞 Opt-in（见 `R-01`）。

#### `B-03` 卡包单包张数与多开单位三方冲突（`01` vs `02` vs `03`）
- **定位**：[`01-psych-mechanics.md#L35`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L35)、[`#L47-L49`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L47-L49) vs [`02-ow-domain-ui.md#L48`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L48)、[`#L176`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L176)、[`#L269`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L269) vs [`03-cf-telemetry-privacy.md#L372`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L372)
- **冲突实证**：
  1. `01` 全文建立在 **「常规包统一 3 卡/包（槽 3 压轴）」** 之上（50 张保底 ≈ 17 包、150 张 ≈ 50 包、粉尘兑换全为 3 卡包）；
  2. `02` 却定义了 `ow-core`（1 卡）、`ow-elite-5`（5 卡）、`ow-vault-10`（10 连）及 `cardsPerPack: 1/3/5/10`；
  3. `03` 遥测字段 `pull_n: 1 | 5 | 10` 既未区分「包数」与「张数」，也无法表达 `×全开`（如一次开 3 包或 7 包）；
  4. **连带疲劳回归**：若统一 3 卡/包，连开 10 包 = **30 张卡**，若沿用原站逐张翻牌流会导致翻牌疲劳比原站十连更重 3 倍！
- **精确修改方案**：
  1. 统一采用 `01` 的 **3 卡制实体包**为核心标准（`ow-core` / 赛区 / 时代 / 位置 / 精英包均 `cardsPerPack = 3`，删去冗余的 1 卡基础包与硬编码 `ow-vault-10`，仅保留特殊活动/选秀包 `scout-draft-3`）；
  2. 统一快捷多开规则：所有卡包库存 `≥2` 开放 **`×1` / `×5`（15 卡） / `全开`（单批上限 `×10` 包 = 30 卡）**；
  3. **多开高光聚焦硬规约**：当单批 `cards_drawn >= 6`（即 `≥2` 包多开）时，仅对最高稀有度或 `NEW SSR/UR` 做 1–2 次聚焦揭晓，其余卡片随进度直接排入总览网格（允许随时点「全部翻开」），彻底杜绝连点 30 下；
  4. 遥测拆为显式字段 `batch_packs: number`（1..10）与 `cards_drawn: number`；「十连双黄」奖杯改为 `cards_drawn >= 10` 单批出 ≥2 张 SSR+。

#### `B-04` `PackDefinition` 契约缺口 + MVP 360 卡撞穿 `≥8 UR` 池深门禁（`01` vs `02`）
- **定位**：[`01-psych-mechanics.md#L50`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L50)、[`#L129`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L129) vs [`02-ow-domain-ui.md#L49`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L49)、[`#L98`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L98)、[`#L265-L281`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L265-L281)
- **冲突实证**：
  1. `02` 的 `PackDefinition` 缺少 `01` 强依赖的 4 个字段：`poolTier: "standard" | "elevated" | "guaranteed"`、`slotWeights`（槽 3 压轴位权重）、`pityEligible.sr`（仅写了 `ssr/ur`）、`urPityFallback: "cap_ssr" | "fifty_fifty"`。
  2. **数值硬碰撞**：`02` 推荐 MVP 首发 **360 卡**（120 精编 + 240 生涯）。即便 UR 占比拉高至 7%（~25 张 UR），按 5 赛区 + 4 时代切分后，**除 `KR` 与 `OWL` 外，`NA / EMEA / CN / APAC / APEX / OWWC` 几乎全部 `<8 UR`**！若按 `≥8 UR` 门禁统统降级成 `maxRarity: "SSR"`，绝大多数主题包将失去最高档出货期待；若放行无限制共享 `urPity`，则会重演原站跨包垫保底定向狙击漏洞。
- **精确修改方案**：
  1. 扩展 `PackDefinition` 补全 `poolTier`、`slotWeightMultipliers`、`pityEligible: { sr: boolean; ssr: boolean; ur: boolean }` 与 `urPoolPolicy: "full" | "fifty_fifty_standard" | "cap_ssr"`；
  2. 在 MVP 360 卡阶段确立明确池深规则：**全库精编 UR 定为 `32–36` 张**；任何过滤后 UR `≥8` 张的主题包走 `"full"`，UR 在 `3–7` 张的主题包走公开透明的 **`"fifty_fifty_standard"`（触发 UR 或 UR 保底时 50% 出本主题 UR / 50% 出常驻全库 UR，界面明示）**，UR `<3` 张的包硬性走 `"cap_ssr"` 并禁涨 `urPity`（CI 强制断言）。

#### `B-05` Cloudflare Workers Static Assets 路由配置缺陷：`not_found_handling: "none"` 导致 `_headers`/CSP 失效且易被 404 扫描烧穿配额（`03` · 经官方实证）
- **定位**：[`03-cf-telemetry-privacy.md#L73-L79`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L73-L79)、[`#L109-L114`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L109-L114)、[`#L129-L138`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L129-L138)
- **外部实证结果（Cloudflare 官方文档核验）**：
  1. 当存在 `main` Worker 脚本且 `not_found_handling: "none"`、`run_worker_first: ["/api/*"]` 时：未命中静态文件的请求（如深链 `/collection`）**确实会转发给 Worker 处理**（仅在无 Worker 脚本的纯静态站点下 `"none"` 才直接返 404）。
  2. **但该配置触发两个严重线上坑**：
     - **安全头/CSP 静默丢失**：Cloudflare 官方文档明确规定 **`public/_headers` 仅对静态资产层直接命中的请求生效；凡经 Worker 脚本返回或由 Worker 调用 `env.ASSETS.fetch()` 转出的响应，`_headers` 不会自动应用！** 因此 `03` 方案中「深链刷新 `/collection` 走 Worker `env.ASSETS.fetch('/index.html')`」以及「`workers.dev` 过渡态把 `run_worker_first` 改为 `["/", "/api/*"]`」都会导致页面**丢失全部安全头与硬红线 `CSP: connect-src 'self'`**！
     - **404 扫描烧爆 Free 100k/日 Worker 配额**：因 `not_found_handling: "none"` 会把所有未命中静态文件的路径（`/wp-login.php`、`/.env`、旧版 `/assets/old.js`）全部送进 Worker 执行，无谓消耗 100k/日免费请求额度。
  3. **官方机制更优解**：自 `compatibility_date >= 2025-04-01` 起，Cloudflare 的 **`not_found_handling: "single-page-application"` 本身就会依据 `Sec-Fetch-Mode: navigate` 区分路由与静态资源**——缺失的非导航资源（旧版 `/assets/*.js`、`fetch()`、`/favicon.ico`）**直接由边缘返 404 不回落 `index.html` 且不耗 Worker 配额**；浏览器导航刷新（`/collection` 等）由静态资产层在边缘**0 Worker 配额直出 `index.html` 且 100% 生效 `public/_headers`（含 CSP）**！
- **精确修改方案**：
  1. `wrangler.jsonc` 改为：`"not_found_handling": "single-page-application"` + `"run_worker_first": ["/api/*"]`（绝不将 `"/"` 放入 `run_worker_first`）；前端 Svelte 路由对未知路径展示清晰的客户端 404 视图；
  2. Worker 内所有 `/api/*` 响应通过统一中间件 `withSecurityHeaders()` 显式附加 `X-Content-Type-Options: nosniff`、`Cache-Control: no-store`、`Referrer-Policy: no-referrer` 与 `Strict-Transport-Security`（防止漏头）；
  3. 生产务必绑定自有域名至 Cloudflare Free Zone 开启边缘 `Always Use HTTPS`（0 Worker 消耗）；若短期仅用 `*.workers.dev`，需如实标注「主流浏览器通过 `.dev` TLD HSTS Preload 自动升级 HTTPS，非 HSTS HTTP 客户端不在静态层重定向」。

#### `B-06` 2026 OWCS 电竞史实自相矛盾：Crazy Raccoon 2026 阵容误含已转会的 Shu（`02` · 经外部实证）
- **定位**：[`02-ow-domain-ui.md#L17`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L17)、[`#L74`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/02-ow-domain-ui.md#L74)
- **外部实证结果（Liquipedia / Esports Insider / EWC 2026 核验）**：
  - `02` 第 17 行所述 2024–2026 全部冠军与 2026 EWC ZETA DIVISION（Proper 背靠背、shu MVP）、2026 OWWC 韩国 4 冠与中国 2018/2019/2023 三届亚军**均准确无误**。
  - **但第 74 行写错**：`Crazy Raccoon 2024–2026 三冠核（LIP / Shu / Junbin / Max / HeeSang / CH0R0NG）` 存在两处史实硬伤：① **Shu 已于 2025 年 12 月底离开 Crazy Raccoon 并转会 ZETA DIVISION**，2026 Tokyo Champions Clash 夺冠的 Crazy Raccoon 阵容为 **LIP / Stalk3r / HeeSang / JunBin / MAX / CH0R0NG / vigilante**（无 Shu）；② Crazy Raccoon 在 2024–2026 实际斩获 **4** 座国际赛冠军（2024 Dallas Major、2024 EWC、2025 Hangzhou Champions Clash、2026 Tokyo Champions Clash），含 Shu 的是 **2024–2025 三冠时期**。
- **精确修改方案**：将第 74 行修正为 **`Crazy Raccoon 2024–2025 三冠王朝（LIP / Shu / JunBin / MAX / HeeSang / CH0R0NG）`**；若新增 2026 东京冠军羁绊，改用 2026 真实 7 人阵容（含 `Vigilante` / `Stalk3r`）。

#### `B-07` 实验揭秘卡第 15 包解锁弹窗与 Exp 2 首轮 SSR 保底观测窗迎面相撞（`01` & `03`）
- **定位**：[`01-psych-mechanics.md#L48`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L48)、[`#L107`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L107)、[`#L113-L114`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/01-psych-mechanics.md#L113-L114)；[`03-cf-telemetry-privacy.md#L490`](file:///Users/qihaohong/.gemini/antigravity/brain/ae86876b-1bd4-41bd-894c-99c29b94a5f4/scratch/03-cf-telemetry-privacy.md#L490)
- **冲突实证**：按 3 卡/包计算，SSR 软保底（35 张）在第 **12 包**触发，硬保底（50 张）在第 **17 包**触发，保底重置后 3 包流失观测窗（`post_pity_churn_rate`）持续至第 **20 包**。若系统在第 **15 包**弹出「实验揭秘卡已解锁」徽章提示，正好在 Exp 2 最核心的 **35–50 抽加速冲刺段**把玩家引向揭秘页并诱发点击 `lab_override` 切换保底 UI，直接将 Exp 2 黄金有效样本腰斩！
- **精确修改方案**：将自动解锁提示阈值后移至 **满 22 包（66 张卡，或「首次 SSR 保底重置后 +4 包」两者取大）**，确保完整录完首轮目标梯度加速与 Post-Goal Dip；同时保留「荣誉与实验中心」内随时主动提前查看的手动入口（点击即置 `lab_override: true` 隔离）。

---

### 2.2 `ALIGN` 级问题（合并总方案时需直接统一的口径与漏项）

| 编号 | 涉及文档 | 差异 / 漏项描述 | 精确统一方案 |
|---|---|---|---|
| **`A-01`** | `01` / `02` / `03` | **领域字段、列式 JSON 与 UI 枚举三方不一**：`02` 列式 `cols`（16 列）遗漏了自身定义且 UI/速判必需的 9 字段（`signatureHeroes`、`seasonLabel`、`teamName`、`teamColors`、`subRole`、`ratingSource`、`honors`、`scoutNote`、`realName`）；`02` 用 `dicts/rows` vs `03` 用 `dict/cards`；`01` 用 `role`/`eraTag` vs `02` 用 `primaryRole`/`era`；`PityDisplaySlot`（`opaque` vs `hidden`）与 `micro_loop` 动作名三家各异。 | 合并成唯一 `packages/core/src/types.ts`：① 采用 `02` 的 `primaryRole`/`eligibleRoles`/`era` 并补齐列式 JSON 缺失的 `seasonLabel`/`teamColors`/`subRoleIdx`/`signatureHeroIdxList`/`ratingSource`/`honors`/`scoutNote`（后三者可独立拆到详情字段表减少首屏体积）；② 统一列式键名为 `{ schemaVersion, dicts, cols, rows }`；③ 统一枚举名：`PityDisplayMode = "opaque" \| "count_up" \| "countdown"`、`MicroLoopType = "ult_draft" \| "scouting_blitz" \| "market_pick" \| "dust_craft" \| "ur_recast" \| "bounty_claim" \| "roster_slot"`。 |
| **`A-02`** | `02` / `03` | **性能预算与 SVG/字体口径偏差**：`02` 首屏总预算 `≤150 KB br`（JS 55 / CSS 16 / 字体 32 [Barlow 700/800] / 24 套 SVG 18 / 初始数据 30）；`03` 写 `≤125–135 KB`（JS 75 / CSS 14 / 字体 35 [Barlow 600/700] / 24–32 套 SVG），但 `03` 汇总漏算了 18 KB SVG 与 12 KB 初始数据（实为 154 KB）；v2 全库数据 `02` 估 ~117 KB vs `03` 估 ≤65 KB。 | 锁定统一预算表：**首屏总阻塞传输 `≤150 KB br`**（JS `≤65 KB` + CSS `≤15 KB` + 自托管字体 `≤32 KB` [锁定 `Barlow Condensed 700/800` + `JetBrains Mono 500/700`] + **24 套**预烘焙 SVG `≤18 KB` + 首屏数据 `≤20 KB` [MVP 360 卡精简字段全量 / v2 仅 `curated` 分片]）；v2 全量 `career` 懒加载分片预算统一为 `≤75 KB br`。 |
| **`A-03`** | `01` / `02` / `03` | **导航路由、拆解模式、极速解锁与货架上限小口径冲突**：`02` 4 主 Tab vs `03` 7 条 SPA 路由；`01` 重复卡自动转粉尘 vs `02` 写「拆解/合成」；`01` 极速 Lv.5/第 5 包解锁 + N/R/SR 360ms 自动翻 vs `02` 常驻极速 + N/R 280ms 自动翻；`01` 货架上限「6 轮」vs「Lv.10 4→6」。 | 统一为：① 4 主 Tab 路由 `/`（开包台）、`/supply`（补给与合成）、`/binder`（图鉴，含 `/binder/roster` 梦之队）、`/honors`（荣誉，含 `/honors/lab` 实验与隐私透明中心）；② 重复卡**默认开包即自动折算粉尘/虹晶**（零多余手工拆卡摩擦）；③ 极速模式第 5 包解锁并常驻开关，品味基准 N 220ms / R 340ms / SR 680ms（自动翻面仅 N/R 300ms，SR 起保留短悬念节奏感）；④ 货架初始上限 4 轮，Lv.10 升至 6 轮。 |
| **`A-04`** | `03` | **D1 DDL 隐性 2× 写放大 & 随机 `sid` 防刷缺口（经实证）**：`telemetry_batches` 的 `INTEGER PRIMARY KEY AUTOINCREMENT` 会写内部 `sqlite_sequence` 表（1 批实耗 **2 rows written**）；`session_summaries` 的 `sid TEXT PRIMARY KEY` 未加 `WITHOUT ROWID` 会建隐式索引（首次插入实耗 **2 rows written**）；且仅按 `sess:${sid}` 限流无法防恶意脚本随机换 UUID 打爆 D1。 | ① `telemetry_batches` 去掉 `AUTOINCREMENT` 改为 `id INTEGER PRIMARY KEY`；② `session_summaries` 末尾加 `WITHOUT ROWID`；③ Worker 新增一个**单机房全局熔断桶**（如 `GLOBAL_EVENTS_RL`: 600 批/60s）或用**内存态每日随机盐对 IP 做不可逆短哈希仅传给 `ratelimits.limit()`（绝不打印、绝不落盘）**，防单脚本刷爆 100k/日额度。 |
| **`A-05`** | `01` / `03` | **FSM 开包落盘走 500ms 防抖存在强杀丢卡竞态 + `REVEALING` 锁定未明示**：`03` §1.4 将所有落盘统一 500ms trailing debounce，移动端强杀进程不触发 `pagehide` 会丢已撕开卡包；且 `REVEALING` 阶段 `isNavLocked` 行为未定义。 | 区分写入等级：**`TEARING → ANTICIPATING` 结算开包与写入 `pendingRevealBatch` 必须立即同步落盘**（<2ms）；收藏、切 Tab、筛选偏好才走 500ms 防抖。`REVEALING` 阶段允许点返回/切 Tab，但切离瞬间由 `EffectController.dispose()` 清空音画并同步对齐 `PresentedState = CommittedState`。 |
| **`A-06`** | `02` | **Liquipedia ETL 与赛事精度小修（经外部实证）**：LPDB API 需向 Liquipedia 申请审批 API Key（不可假设开箱免鉴权）；MediaWiki API 强要求 `Accept-Encoding: gzip`；Twisted Minds 2025 冠军阵隶属 `EMEA` 赛区（4 沙特 + FunnyAstro + Simple）。 | MVP ETL 默认采用公开 **MediaWiki API**（带规范 `User-Agent`、`Accept-Encoding: gzip`、严格 `≤1 req/2s` 与 `action=parse ≤1 req/30s` + 本地永久缓存），申请到 LPDB Key 后再用于 Phase 2 扩容；Twisted Minds 羁绊标注为「EMEA / 沙特核心班底」。 |
| **`A-07`** | `01` / `02` / `03` | **Apex Critique 5 项 P2 轻度回归漏项**：① **G-P2-3** 升级空投箱（原站 60% 只掉 1 普通包落差）未重新定义替代掉落；② **U-P2-2** 长弹窗底部滚动渐变提示未写入 `<ModalShell>`；③ **U-P2-1** 搜索框显式 `<label>`/`aria-label` 未写入验收表；④ **A-P2-3** 禁止 `document.querySelector` 与 `offsetWidth` 强制同步重排未写进动效护栏；⑤ **G-P2-1** v2 长尾 N/R/SR 无单卡定向合成。 | 总方案补齐 5 条一句式硬条款：① 取消随机 60% 垃圾空投箱，改为每级确定奖励（`+1 基础包 +50 粉尘`，每 5 级送 1 个自选主题包 + 系统权能解锁）；② `<ModalShell>` 滚动容器内置顶部/底部溢出渐变遮罩；③ Playwright/Axe 清单补搜索框 label 断言；④ 动效规范禁用全局 `querySelector`/同步读布局重排；⑤ Phase 2 开放粉尘定向锻造任意未拥有 N/R/SR 单卡。 |
| **`A-08`** | `01` / `03` | **客户端遥测聚合触发阈值不一**：`01` 写 10–15 条 vs `03` 写 20 条/15 秒、上限 30 条。 | 统一为：**内存队列满 15 条或距上次上报满 15 秒触发 `fetch(keepalive)`，页面隐藏走 `sendBeacon`，硬上限 30 条 / 24 KB**。 |
| **`A-09`** | `01` | **Exp 3 对照组 `A_timer_gate` 补给兜底不清**：关闭 Ult 充能与球探速判后，未写明初始包数与基础定时补给间隔，可能让对照组玩家过早陷入纯等待。 | 明确各组统一开局发放 `6` 包初始体验包（18 张卡，确保全员 100% 体验完整开包循环），`A_timer_gate` 保留可存 4→6 轮的 8 分钟 6 选 2 补给站与粉尘兑换作为真实「有冷却」基线。 |
| **`A-10`** | `03` | **T=0 上线冷启动无全站均值基线**：`03` §4.2 计划在「我的实验档案」中展示个人节奏与全站匿名均值对比，但上线初期无历史快照。 | Phase 1 仅展示个人绝对指标与欧非理论期望 Z 值；当 D1 有效样本 `≥500` 场后，经离线脚本导出静态 `benchmarks.json` 注入 Phase 2 对比条。 |

---

### 2.3 `RISK` 级问题（法律合规、伦理观感、统计学效度与范围失控风险）

#### `R-01` 隐私合规陷阱：欧盟 ePrivacy Directive 第 5(3) 条覆盖 `localStorage` 匿名分析 ID（高危）
- **实证依据**：经核查欧盟法院 *Planet49* 判例与 ePrivacy Directive Art. 5(3)，**写入或读取用户终端 `localStorage` 中非「提供服务严格必要」的任何标识符（即便零 PII、零 Cookie），在欧盟仍须事先同意（Opt-in）**；且 CNIL 豁免不涵盖跨天持久客户端 ID 的行为实验画像。`03` D3 认为「零 PII + 默认开启 + GPC」即可免 Opt-in 存在法律盲区。
- **缓解方案**：采纳 `B-02` 的**纯内存 `session_id` 方案**（遥测模块对 `localStorage`/Cookie **0 字节读写**），从根本上避开终端存储追踪；并在页面底部提供极轻、非阻塞的「匿名实验透明条（附一键关闭与查看实时 JSON）」，若目标面向欧美学术/企业严苛合规审查，可将配置开关切换为「首次进入一键轻选参与/仅本地游玩（不遮挡视觉预览）」。

#### `R-02` 作品集评审伦理压力测试：未成年人保护、反 Dark Pattern 叙事与 IP 诚实措辞
- **风险拆解**：
  1. **未成年人**：《守望先锋》玩家含 13–17 岁青少年（涉及美国 COPPA <13、欧盟 GDPR 13–16 数字同意门槛）。虽零氪零 PII，但面向公众运行行为心理学实验仍需明确年龄边界；
  2. **Dark Pattern 观感反噬**：北美高校教授或大厂 UX/产品评审看到「零真空让人停不下来」容易质疑是否在优化抽卡成瘾；
  3. **网络层 IP 措辞失准**：`03` §4.3 文案写「绝不接触你的 IP 地址」在架构师眼中不严谨——Cloudflare 边缘 TLS 握手物理上必经客户端 IP。
- **缓解方案**：
  1. 在说明弹窗加入一行清晰提示：「本项目为非商业教育与作品集交互研究（非正式高校 IRB 临床研究）；**若您未满 16 岁，请点击下方一键关闭匿名记录**，全部游戏功能不受影响」；
  2. 将项目核心叙事与揭秘卡定位为 **「Transparent & Anti-Fatigue Telemetry（透明化防疲劳研究与赌徒谬误祛魅）」**——突出绝不暗改概率、防疲劳衰减、120 包冷静科普提示与欧非 Z 值祛魅；
  3. 将隐私文案精确改为：**「在 Cloudflare 边缘完成网络连接后，我们的应用代码从不读取、不打印、不落盘任何 IP 地址，且已关闭平台全量请求日志」**。

#### `R-03` Liquipedia CC BY-SA 3.0 的「相同方式共享（ShareAlike）」范围边界
- **风险拆解**：`02` 仅说明「若开源仓库公开衍生纯文本统计表，对该目录标 CC BY-SA 3.0」。实际上**前端线上分发的 `/data/catalog-*.json` 若衍生自 Liquipedia 文本整理，本身即构成 CC BY-SA 3.0 衍生分发**；且评语若改写 Liquipedia 传记会受版权约束。
- **缓解方案**：采用**代码（MIT）与数据（CC BY-SA 3.0）双许可分离**；页面页脚、`about` 弹窗与 `catalog-*.json` 元数据头均附 Liquipedia 署名、CC BY-SA 3.0 协议链接及修改声明；`scoutNote` 考据评语 100% 独立原创撰写，仅提取客观赛事名次/转会年份事实。

#### `R-04` 统计样本量低估：首月作品集自然流量无法支撑 3 层 3-arm 齐开
- **定量复核**：
  - Exp 1（`μ=22, σ=14`, +15% = 3.3 包，3 组 Holm 校正 `α'=0.0167`, Power=0.80）双样本近似已需 **~375/组（1,125 有效会话）**，考虑开包数强右偏分布实际需 **~1,300–1,500 有效会话**（高于 `01` 估算的 900）；
  - Exp 3 空包流失（65%→53%，3 组校正）需 **~1,000 个触底会话**，按 40% 触底率倒推需 **~2,500 进站会话**；
  - Exp 4 叠加 40–60% 默认静音用户与 ~15–20% GPC/退出/`lab_override` 损耗，需 **~1,800–2,500 进站会话**。
  - 若首月自然流量仅 800–2,000 人，同时跑 3 个 3-arm 实验大概率全部不显著。
- **缓解方案**：**Phase 1 仅开 2 个高 ROI 精简实验**：① **Exp 2（保底框架）**：保留 2–3 组（组内重复测量统计效力最高）；② **Exp 3（零真空循环）**：精简为 **2-arm（`A_timer_gate` vs `C_full_zero_deadtime`，删中间态 `B`）**，样本需求直降 ~40%！Exp 1 与 Exp 4 延至 Phase 2 顺次运行。

#### `R-05` 跨层心理交互效应 & Exp 2 新手适应期混杂偏差
- **风险拆解**：
  1. **正交分桶 ≠ 无心理交互**：若 Exp 1（瞬开组）与 Exp 3 同跑，瞬开组以 3 倍速度抽空卡包进入 Exp 3 分母，导致 Exp 3 组内「进空包时的疲劳/耗时基线」受 Exp 1 系统扭曲；
  2. **新手学习曲线混杂**：Exp 2 比较 `ssr_pity_before` 1–20 与 35–49 区间的 `inter_pull_ms`，但前 1–20 张包含新手摸索操作阶段，天然较慢——直接算组内差会把「操作熟练」误当成「目标梯度加速」。
- **缓解方案**：Phase 1 关闭 Exp 1 天然消除 Exp 1×Exp 3 交互；Exp 2 统计模型必须① 剔除前 3 包新手适应期、② 控制 `fast_mode` 与 `batch_packs` 协变量、③ 以 `A_opaque` 隐藏保底组的自然熟练斜率为对照基线，检验 **LMM 交互项 `arm × pity_zone`（双重差分）**。

#### `R-06` 总设计范围严重膨胀（需强切 Phase 1 MVP）
- 三份初稿合集实际构成 **6–10 周团队级工程量**（3 种题型速判 + 3 槽微目标 + 5 家族卡包 + 5v5/6v6 梦之队 + 5 模块 DSP 音频 + 4 实验 + 2 类 PNG 海报导出 + 全量 Liquipedia 管线 + 检视器 + 揭秘画像）。若一口吃成胖子，将大幅推迟上线与首批实验数据采集。详见第五章分期路线图。

---

## 三、Apex Critique 全量 35 项缺陷回归覆盖矩阵

对照 [`apex-critique.md`](file:///Users/qihaohong/.gemini/antigravity/brain/11aed005-e13c-42ff-86bc-36ddbd8852e2/apex-critique.md) 全部 **6 P0 + 17 P1 + 12 P2**：

| 维度 | 总数 | 完全覆盖 | 存在契约冲突或配置坑（已列 `BLOCKER`/`ALIGN`） | 回归漏项（已列 `A-07`） |
|---|---:|---:|---|---|
| **游戏设计** | 13 (3/6/4) | 10 | G-P0-1 (`B-04` MVP UR 池深)、G-P0-2 (`B-03` 卡包张数与 30 卡多开疲劳) | **G-P2-3**（升级空投箱替代价值未定义）、G-P2-1（v2 低稀有度单卡定向） |
| **网页 UI/UX** | 11 (3/5/3) | 9 | —（全部 3 P0 + 5 P1 已结构性根治，色板对比度实算核验准确） | **U-P2-1**（搜索框 `<label>` 验收项）、**U-P2-2**（长弹窗底部滚动渐变提示） |
| **开发架构** | 11 (0/6/5) | 8 | A-P1-3/5 (`B-05` CF `_headers` 失效与 404 烧配额)、A-P2-3 (`A-05` 开包 500ms 防抖丢卡) | **A-P2-3**（禁用 `querySelector` + `offsetWidth` 同步重排规范） |
| **合计** | **35** | **27** | **3 组需修冲突/配置坑** | **5 项 P2 轻度漏项（可一句话补全）** |

> **新机制回归压测结论**：① **D1 写入安全**：即便玩家开启极速模式 + 15s 球探速判，每场 15 分钟重度会话约 100–150 事件 = 4–5 批 = 8–10 行写（修正 `A-04` 后），100k 行写/日仍稳扛 **10,000+ 重度会话/日**，不会因玩法被正常写爆；唯一风险在 `B-05`（404 烧 Worker）与 `A-04`（随机 `sid` 恶意刷写）。② **疲劳防回归**：通过 `B-03` 强制多开聚焦流 + 极速智能悬念，避免 3 卡包十连退化为点 30 次机械折磨。

---

## 四、外部技术与事实独立核验摘要（`search_web` 实证）

| 核验项 | 核验结论 | 对架构的直接裁决 |
|---|---|---|
| **CF Static Assets `not_found_handling:"none"` + `run_worker_first:["/api/*"]`** | 有 `main` Worker 时未命中资产确会落入 Worker，但 **`_headers` 对 Worker / `ASSETS.fetch()` 响应不生效**且 404 扫描全扣 Worker 配额；而 `"single-page-application"`（compat ≥ 2025-04-01）原生仅对 `Sec-Fetch-Mode: navigate` 返 `index.html` 且享 0 配额 + 生效 `_headers`。 | 采纳 `B-05`：切至 `"single-page-application"` + `run_worker_first: ["/api/*"]`，API 响应代码显式加安全头。 |
| **CF 2026 Free Tier D1 & `ratelimits` Binding** | D1 Free 100k 行写/日、5M 行读/日、500 MB 单库、5 GB 总量、50 查询/调用（`db.batch()` 计 1 次）；`ratelimits` Binding **免费含于 Workers Free**（需 Wrangler ≥4.36.0，`period` 仅 10/60s，边缘近似计数）；但 `AUTOINCREMENT` 写 `sqlite_sequence`、`TEXT PK` 建隐式索引各放大 1 行写。 | 保留 Batch-Packed D1 + `ratelimits`；采纳 `A-04` 去 `AUTOINCREMENT` + 加 `WITHOUT ROWID` + 全局/无落盘 IP 盐限流兜底。 |
| **`workers.dev` HTTP→HTTPS** | `.dev` 在浏览器 HSTS Preload 列表内，但对 `curl`/非 HSTS 客户端仍明文返 200；切 `"/"` 进 `run_worker_first` 会扣配额且绕过 `_headers`。 | 生产优先绑自有域名走 Free Zone `Always Use HTTPS`。 |
| **2024–2026 OWCS & OWWC 赛事史实** | APEX/OWL/OWWC 及 2024–2026 各大赛冠军（含 2026 Tokyo CR、EWC ZETA & Shu MVP & Proper 背靠背、OWWC 韩国 4 冠、中国 2018/19/23 三亚）全部准确；**唯独 `02` L74 将已于 2025.12 离队去 ZETA 的 Shu 错列为 CR 2024–2026 阵容**。 | 采纳 `B-06` 立即更正 CR 羁绊为 2024–2025 三冠核。 |
| **Liquipedia API & CC BY-SA 3.0** | MediaWiki API 限速 `1 req/2s`、`action=parse 1 req/30s`、需含联系方式 `User-Agent` + **`Accept-Encoding: gzip`**；**LPDB API 需申请审核 Key**；文本衍生数据（含线上 `catalog.json`）适用 CC BY-SA 3.0 ShareAlike。 | 采纳 `A-06` & `R-03`：MVP 用 MediaWiki API，数据与代码双许可分离，评语 100% 原创。 |
| **EU ePrivacy Art. 5(3) 与 `localStorage`** | *Planet49* 判例明确非严格必要的客户端存储（含 `localStorage` 匿名分析 ID）无论是否 PII 均触发事先同意。 | 采纳 `B-02` & `R-01`：遥测 `session_id` 纯内存零终端落盘。 |

---

## 五、范围控制与分期路线图建议（Phase 1 MVP vs Phase 2）

目标：**Phase 1 在 2–3 周内交付可上线、作品集视觉与工程完成度拉满、且立刻采集首批干净实验数据的闭环版本**，绝不因堆砌次要功能拖垮上线节奏。

| 模块维度 | **Phase 1 MVP（2–3 周 · 上线采数据）** | **Phase 2 深度演进（数据驱动迭代）** |
|---|---|---|
| **卡库与数据管线** | 精选 **300–360 卡**（覆盖 4 时代 + **32–36 张精编 UR** 保池深）+ 24 套预烘焙 SVG + 自创几何徽章 + 20–24 组经典羁绊；MediaWiki API 离线脚本 + 人工校对 + CI 不变量门禁。 | 扩至 **~2,000 卡**（`career` 懒加载分片）+ 100 组羁绊 + 2026 广州总决赛完赛更新；申请 LPDB Key 自动化增量同步；开放粉尘定向锻造单张低稀有度卡。 |
| **核心玩法与微循环** | **统一 3 卡实体包**（Core + 5 赛区 + 3 位置，支持 `×1/×5/全开` 高光聚焦）+ 公开双轨保底（25/50/150 + 50/50 防狙击）+ 自动粉尘/虹晶 2:1 重铸 + **6 选 2 补给站** + **Ult 3 选 1** + **球探速判（先做 1 种 0 门槛题型：双卡数值/OVR 竞猜）** + **5v5 梦之队**（含 4 条羁绊 + 预览导出）。 | 补齐时代包、球探速判另外 2 种题型（冠军阵容补全 / 5v5 预算挑人）、3 槽滚动微目标、6v6 经典赛制一键切换（若首期未上）。 |
| **感官与 UI/工程底线** | **Day 1 100% 根治原站全部 6 P0 + 17 P1 + A-07 漏项**：5 态 FSM 同步开包落盘、双账本防剧透、极速模式、横屏双栏、`<ModalShell>`、独立移动小卡、AA 色板、Valibot 存档、剪贴板/存储兜底；Web Audio 核心 4 模块（撕纸/蓄力/静默反差/5 档和弦）。 | 补全 Web Audio 五声音阶连抽升调与 30s>12 包 `-3dB` 高频防疲劳衰减；增加可选深色竞技场主题（如用户需要）。 |
| **心理学实验与透明中心** | 开启 **2 层高 ROI 实验**：**Exp 2（保底框架）× Exp 3（2-arm 零真空对照）**；揭秘卡延至 **第 22 包**解锁（先出轻量交互画像卡 + 欧非 Z 值 + 沙盒切换）；上线 **Live Telemetry Inspector** + 内存 `session_id` + Batch-Packed D1（无 `AUTOINCREMENT`/`WITHOUT ROWID`）+ `ratelimits` + CSP `'self'`。 | 切入 **Exp 1（悬念时长）** 与 **Exp 4（声画疲劳拐点）**；基于首批 ≥500 份真实 D1 数据导出静态 `benchmarks.json` 补齐「全站均值对比」与心理画像 PNG 海报导出；逼近 500 MB 时按月冷归档至 R2。 |
