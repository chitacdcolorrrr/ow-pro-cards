# 《守望先锋》全球职业选手球星卡模拟器 — 架构总纲（Master Plan v1.0）

## Executive Summary（核心结论与全局拓扑）

本项目面向个人作品集与在线交互研究，以原站 [apex-critique.md](./reference/apex-critique.md) 为基线，打造一款 **零氪、零广告、零外链媒体、高完成度** 的《守望先锋》全球职业选手抽卡收藏与行为心理学实验 Web 应用：

- **定位与基线全面超越**：保留原站「暖建筑稿纸 × 哑光暗箔实体卡包 + 程序化声画 + 渐进新手披露」稀缺基因，从 Day 1 架构层 **100% 根治原站全部 6 P0 + 17 P1 + 12 P2（35/35 项缺陷）**，首屏压缩传输由 ~460 KB 压至 **≤150 KB Brotli**。
- **零真空心理学闭环**：以 **统一 3 卡实体包 + 公开双轨保底（25/50/150）+ 终极技能充能（3 选 1）+ 空包 0 秒切入 15s「球探速判」+ 自动粉尘/UR 虹晶 2:1 重铸 + 6 选 2 补给站** 消灭冷却死等，同时守护 UR 稀缺价值与防机械连点疲劳。
- **合规《守望先锋》领域资产**：覆盖 `APEX / OWL / OWCS (2024–2026) / OWWC` 四时代与 5 大区，统一 **40–99 OVR + 6 维评分**、真可布阵 **5v5/6v6 梦之队**；**24 套预烘焙 SVG + 自创几何队徽**实现零外链侵权；代码 **MIT** / 数据 **CC BY-SA 3.0** 双许可分离。
- **可验证隐私与在线实验**：基于 **Cloudflare Workers Static Assets + Batch-Packed D1 + `ratelimits`**（免费层 \$0/月支撑 **~12,000–16,000 会话/日**），已锁定 **路线 B1 独立品牌子域名 `ow-cards.tnyh0330.com`**（详见 [`DOMAIN_INTEGRATION_PLAN.md`](./DOMAIN_INTEGRATION_PLAN.md)，Cloudflare Free Zone 统一权威 DNS、主站 `tnyh0330.com` 灰云直连 Netlify、OW 橙云原生接入且彻底关停 `*.workers.dev` 影子站），以 **纯内存 `session_id`（0 字节终端存储，规避 EU ePrivacy Art. 5(3)）+ 硬 CSP `'self'` + 内置 Live Telemetry Inspector（实时遥测透明面板）** 承载绝不暗改掉率的在线行为心理学实验与满 22 包「个人心理画像揭秘卡」。
- **2–3 周可落地路径**：Phase 1 MVP 精选 **300–360 卡（含 32–36 张精编 UR）**、聚焦 **2 层高统计效力实验（Exp 2 保底框架 × Exp 3 2-arm 零真空）**，快速上线跑通产品与首批干净实验数据，Phase 2 再扩充 2,000 卡与 Exp 1/4。

```mermaid
flowchart LR
    subgraph CLIENT["客户端 SPA (Svelte 5 + Tailwind v4 · 首屏 <= 150 KB br)"]
        CORE["packages/core (SSOT 规则 · 概率归一化 · Valibot 存档 · FNV-1a 分桶)"]
        FSM["5 态开包 FSM (同步落盘 CommittedState / 逐卡累加 PresentedState)"]
        SENS["感官与微循环 (Web Audio DSP · 24 套 SVG 卡底 · Ult 3 选 1 · 15s 球探速判)"]
        INS["透明与实验层 (纯内存 session_id · Live Telemetry Inspector · 22 包揭秘卡)"]
        CORE --> FSM
        FSM --> SENS
        FSM --> INS
    end

    subgraph EDGE["Cloudflare Global Edge (Single Worker · ow-cards.tnyh0330.com · Free Tier)"]
        ZONE["Free Zone Custom Domain (Always Use HTTPS + 基础 DDoS · workers_dev/preview_urls=false)"]
        ASSETS["Workers Static Assets (SPA 路由直出 · 0 配额 · _headers 硬 CSP 'self')"]
        WORKER["Edge Worker (/api/v1/* · 安全头中间件 · Valibot 白名单清洗)"]
        RL["ratelimits Binding (会话限流 + 单机房全局熔断)"]
        D1["Cloudflare D1 (Batch-Packed · 无 AUTOINCREMENT · WITHOUT ROWID)"]
        ZONE --> ASSETS
        ZONE --> WORKER
        WORKER --> RL
        RL --> D1
    end

    CLIENT -->|"静态资源与导航刷新 (0 Worker 消耗)"| ZONE
    INS -->|"每 15 条/15s 或 pagehide 批报 (<= 24 KB JSON)"| ZONE
    D1 -->|"wrangler d1 export -> 本地 DuckDB / Python 离线统计"| LAB["研究分析与 Phase 2 基线快照"]
```

---

## 一、产品定位与对原站 Apex Critique 的结构性升级

原站 [apex-critique.md](./reference/apex-critique.md) 暴露的四条系统性根因（先结算后演出 + 定时器失管、规则多源硬编码、静态架构缺工程护栏、印刷缩放压倒 Web 可用性），在本架构中从 **Day 1 以结构性不变量彻底关闭（全部 6 P0 + 17 P1 + 12 P2 = 35/35 项全覆盖）**：

| 维度 | 原站缺陷 | Day 1 架构级根治方案 | 验证门禁 |
|---|---|---|---|
| **游戏机制** | `3 P0 · 6 P1 · 4 P2`（幽灵 UR、跨包垫保底、首帧 XP 剧透、隐藏机制锁死非酋奖杯、4 位小数假成长、10 分钟无选择打工、合成倒挂与 UR 报废、新卡 0 XP、假梦之队、双数值黑箱、空投箱 60% 垃圾落差） | `packages/core` SSOT 动态归一化概率 + 池深门禁（≥8 full / 3–7 透明 50-50 / <3 封顶禁涨保底）；双账本逐卡累加 XP + 跳过 + 高光聚焦多开；删除隐藏 `highlightLeft` 改公开 25/50/150 保底；升级改确定性奖励 + 真实系统解锁；自动粉尘/UR 虹晶 2:1；6 选 2 补给站；统一 40–99 OVR + 6 维；真 5v5/6v6 梦之队；Phase 2 补低稀有度单卡锻造 | CI 100,000 次蒙特卡洛检验（±3σ 掉率、0 幽灵稀有度、0 死锁成就、合成期望单调递增、0 断链羁绊） |
| **网页 UI/UX** | `3 P0 · 5 P1 · 3 P2`（844×390 横屏裁切、`user-scalable=no`、无焦点轮廓、全站弹窗缺焦点/Esc、`≤375px` 顶栏碰撞、Toast 压标题、手机图鉴 1.97px 字、热区 `<24px`、大面积对比度失格、误导文案、雷达空白吞点、无预览剪贴板、ARIA 嵌套、SR/UR 撞色、弹窗截断无提示、`ResizeObserver` 报错） | `@media (max-height: 500px)` 横屏双栏 + 移除 `overflow-y: hidden`；恢复缩放 + 全局 `:focus-visible`；统一 `<ModalShell>`（`aria-labelledby` + 焦点陷阱 + `window` Esc + 顶底溢出滚动渐变）；3 列 Grid 顶栏 + 顶栏下 Toast；手机独立 `<CardThumbCompact>`（`≥11px` + 抽屉筛选 + 搜索 `<label>`）；全色板实算 WCAG AA `≥4.5:1` + 热区 `≥32/44px`；诚实双 CTA + 雷达透明 `<polygon>` 热区 + `<SharePreviewModal>`；`slider`/`button` 兄弟解耦 + 棱镜虹彩 UR + `rAF` 包裹 `ResizeObserver` | Playwright 视口回归（320/360/390/844×390/1440）+ Axe-core 0 违规（0 contrast / 0 nested-interactive / 0 missing-label） |
| **开发架构** | `0 P0 · 6 P1 · 5 P2`（隐私声明与 RUM/Google Fonts 冲突、撕包切页劫持、明文 HTTP、剪贴板/存储假成功、存档导入崩溃、哈希资源 `max-age=0` + 任意路径 200 HTML、首屏 460 KB 阻塞、无安全头/OG、53 MB 无限 SVG 缓存、同步全量落盘与 `querySelector`/`offsetWidth` 重排、未捕获音频异常） | `wrangler.jsonc` SPA 原生导航直出 + `/assets/*` 1 年 `immutable` + 硬 CSP `'self'`（0 外部请求）+ Free Zone `Always Use HTTPS`；5 态 FSM 同步开包落盘 + `EffectController` (`AbortController`)；Valibot + 白名单 ID 存档消毒 + 剪贴板 `<textarea>` 降级 + `StorageAdapter` 警示条；24 套预烘焙 SVG（内存 `≤2 MB`）+ 虚拟滚动（`≤60 DOM`）+ 150ms 防抖 + 增量奖杯 + 禁用全局 `querySelector`/同步重排 + `SafeAudioEngine` `try/catch` | 首屏体积门禁 `≤150 KB br`；Playwright 断言外部域名请求 `=== 0`、Cookie `=== 0`、控制台报错 `=== 0` |

---

## 二、零真空核心玩法与感官心理学架构

### 2.1 双轨零真空永动循环（稀缺主池 × 零冷却微循环）

核心取舍：**绝不靠无限免费连点稀释稀有度**，而是将「受保底与策略资源约束的高价值主池」与「空包 0 秒切入的 15 秒轻认知微循环」解耦，既彻底消灭死等，又通过心智切换打断机械点击疲劳。

```mermaid
flowchart LR
    STAGE["主开包台 (统一 3 卡包 · 槽 3 压轴)"] -->|"NEW! 发现 XP 与充能火花"| ULT["终极技能充能 0%-100% (OW Ult)"]
    STAGE -->|"重复卡自动折算"| ECON["星探粉尘 + UR 虹晶 (单调递增)"]
    ULT -->|"满 100% 释放 Q"| DRAFT["终极选秀 (3 选 1 · 必 SR+ · 计保底)"]
    ECON -->|"定向兑换与 2:1 锻造"| STAGE
    DRAFT --> STAGE
    SUPPLY["策略补给站 (6 选 2 · 每 8 分 +1 轮 · 存 4 至 6 轮)"] -->|"自由择池"| STAGE
    STAGE -.->|"库存归零时 0 秒内联浮现"| BLITZ["球探速判 (15s 3 题轻挑战 · 0 冷却)"]
    BLITZ -->|"稳态供血基础包与充能 (不直掉 UR)"| STAGE
```

### 2.2 统一卡包规格、数值经济与 SSOT 不变量

1. **统一 3 卡制实体包与多开高光聚焦（解决原站单包薄 + 30 卡疲劳回归）**：
   - 常规包（基础 `ow-core`、5 赛区、4 时代、3 位置、精英 `ow-elite`）统一 **`cardsPerPack = 3`**（槽 1–2 常规权重，槽 3「压轴位」略提 SR+ 权重）；基础基准掉率全等级恒定：**N 56% / R 30% / SR 10.5% / SSR 3.15% / UR 0.35%**。
   - 任意卡包库存 `≥2` 开放 **`×1` / `×5`（15 张） / `全开`（单批上限 `×10` 包 = 30 张）**。
   - **多开聚焦硬规约**：单批 `cards_drawn >= 6` 时，仅对最高稀有度或 `NEW SSR/UR` 执行 1–2 次聚焦翻卡，其余自动并入 `SUMMARY` 总览网格（随时可按 `S` 全部跳过），彻底避免逐张点 30 下；底部提供诚实双 CTA：**「立即再开 (余 ×N)」** 与 **「收下并返回」**。
2. **公开双轨保底 + 三级防狙击策略（按 `cards_drawn` 严格计数）**：
   - `srPity`：**25 张硬保底 SR+**；`ssrPity`：**35 张软保底（每张 `+2.5%`）、50 张硬保底 SSR+**（约 17 包）；`urPity`：**100 张软保底（每张 `+0.4%`）、150 张硬保底 UR**（约 50 包）。
   - **三级池深策略（`urPoolPolicy`，CI 强制断言）**：过滤后实卡 UR `≥8` 张走 `"full"`（全池独立 UR）；UR 在 **`3–7` 张**走公开透明的 **`"fifty_fifty_standard"`**（出 UR 或触发 UR 保底时 50% 本主题 UR / 50% 常驻全库 UR，概率弹窗明示）；UR `<3` 张强制 **`"cap_ssr"`**（隐藏 UR 行、权重重分配至 SSR、严格禁涨 `urPity`）。
3. **重复卡自动转化、策略补给与确定性成长**：
   - **自动粉尘与 UR 虹晶**：开出重复卡立即自动折算（无手工拆卡摩擦）——`N=10 / R=25 / SR=80 / SSR=250 粉尘`；重复 UR 返 **`1 虹晶 + 500 粉尘`**。兑换：`100 粉尘 → 基础包(3 卡)`、`220 → 主题包(3 卡)`、`450 → 精英包(3 卡必 SR+)`、`1000 → 必出未拥有 SSR`；**`2 虹晶 → 定向锻造任意未拥有 UR`**，叠加 **UR 70% 未拥有偏置**（满图鉴期望 UR 抽数从 ~220 压至 ~60）。
   - **6 选 2 策略补给站**：每 8 分钟积累 1 轮刷新券（**初始存量上限 4 轮，Lv.10 升至 6 轮**，支持离线累计），每轮刷 6 个不同主题包，免费 **6 选 2**（可花 180 粉尘加购第 3 个）。
   - **取消 4 位小数虚假成长 & 随机垃圾空投箱**：每升 1 级发放确定性奖励（`+1 基础包 +50 粉尘`，每 5 级额外送 `+1 自选主题包`），并解锁真实系统权能（Lv.2 补给与兑换、Lv.3 梦之队、Lv.5 极速模式、Lv.8 心愿定轨、Lv.10 货架存量 4→6 与粉尘 `+15%`）。
   - **新卡发现 XP & 成就闭环**：`NEW!` 卡附发现加成 XP（基线 `2/4/10/25/60` + 发现 `+3/+6/+15/+35/+90`）与额外 Ult 充能；删除隐藏 `highlightLeft`，改透明「新人启程 3 包（第 1 包必 SR+、第 3 包必 SSR+）」；「非酋认证」判定连 12/18/24 张无 SR+（严格低于 25 张硬保底）；「欧气连连」仅计 `poolTier === 'standard'`；「十连双黄」兼容任意 `cards_drawn >= 10` 单批。
4. **双永动微循环**：
   - **终极技能充能（Ult Charge）**：开包 `+8%`、发现 `NEW!` `+6%~25%`、完成微循环 `+15%~35%`；满 `100%` 释放 `Q` 进入 **终极选秀（3 选 1，必 SR+，SSR/UR 权重 ×1.5，计保底）**。
   - **15s 球探速判（Scouting Blitz）**：空包时于主卡槽位 0 秒内联浮现（0 冷却），3 题快判复用本地选手 JSON——**Phase 1 默认 0 门槛题型「双卡 OVR / 单维竞猜」**（纯路人与 OW 玩家皆可秒懂），Phase 2 扩展「夺冠阵容补全」「5v5 预算挑人」。保底（0/3）`+1 基础包 +15% 充能`，全对（3/3）`+2 基础包 +35% 充能 +40 粉尘`。

### 2.3 感官节律、程序化音效与防疲劳护栏

- **Web Audio 零外链合成（`SafeAudioEngine` 全包 `try/catch` + `EffectController` 托管）**：
  - 混音链：`4 子总线 (Foil/Riser/Impact/UI) → DynamicsCompressor (-14 dBFS, 4:1) → 1.6s 程序化混响 → MasterGain`。
  - **Phase 1 核心 4 模块**：① **撕纸摩擦颗粒**（带通白噪 `1.4→4.8kHz` 随拖拽速度上扬 + `≥45%` 18ms 气爆）；② **稀有度蓄力升调**（R+ 谐波扫频，SSR/UR 叠 `55Hz` 心跳脉冲）；③ **80–150ms 静默反差**（`SR 80ms / SSR 110ms / UR 150ms` 揭晓前 Riser 骤降至 `-60 dB` + 视觉微缩 `1.03→0.96`）；④ **5 档标识和弦**（N 哑光拍 / R 纯五度 / SR 大七度琶音 / SSR 铜管大九 / UR 全频瀑布和弦）。
  - **Phase 2 进阶模块**：8 秒内连抽沿五声音阶升调（封顶 +7 半音）；30 秒内连开 `>12` 包自动将 `>4kHz` 高频衰减 `-3 dB` 防耳疲劳。
- **品味 / 极速双节奏 & 诚实正向惊喜**：
  - **物理阈值**：`<6%` 点击/空格一键撕开（220ms）；`6%–44%` 松手弹簧回弹；`≥45%` 锁定撕裂 + 轻量震动。品味基准：`N 220ms / R 340ms / SR 680ms (+80ms) / SSR 1150ms (+110ms) / UR 1650ms (+150ms)`（N/R `300ms` 自动翻面，SR 起保悬念节奏）。
  - **极速模式（第 5 包解锁后常驻切换）**：撕包缩至 `120ms`、N/R/SR 瞬翻（`90ms`），默认启用 **「智能悬念保护」**——遇 `NEW SSR` 或 `UR` 仍保留浓缩高光（`650ms / 950ms`）。
  - **18% 正向「过载逆转」（严禁虚假近失）**：绝不做赌场式「差 1 像素擦过 UR」的欺骗动效；仅在 18% 真实 SSR/UR 出货中先以 SR 紫光蓄力 350ms 后裂纹升格为金/虹，100% 诚实概率。
  - **多层蔡格尼克错相 & 冷静科普**：错开 Ult（6–9 包）、SSR 保底（≤17 包）、UR/羁绊（≤50 包）相位；单局连开超 **120 包**弹出非强制「冷静观测提示」，直接向玩家科普当前触发的变比率强化机制。

---

## 三、内置心理学实验体系与伦理防线

### 3.1 严格正交分层与分阶段高统计效力排期

所有实验共享 **3 个正交层**（`layer_sensory` / `layer_framing` / `layer_loop`），严禁将强交互的 Exp 1 与 Exp 4 同时开启。考虑到个人作品集首月自然流量（通常 800–3,000 会话）及 Holm 校正/右偏分布/静音率损耗，**Phase 1 聚焦 2 个最高统计效力实验**，避免 3 层 3-arm 齐开导致全员欠样本：

| 阶段 | 实验 ID / 所属层 | 实验分组（底层真实掉率 100% 恒定） | 主因变量与统计模型护栏 | 目标有效样本量（α=0.05, Power=0.80） |
|---|---|---|---|---|
| **Phase 1（首发）** | **Exp 2**<br>`exp_pity_framing`<br>(`layer_framing`) | 3-arm (1:1:1)：<br>`A_opaque`（隐藏 HUD 保底，仅弹窗查）<br>`B_count_up`（正数 `38/50 SSR`）<br>`C_countdown`（倒数 `还差 12 张必 SSR`） | **目标梯度加速斜率**（比较 `ssr_pity_before` 1–20 vs 35–49 区间 `inter_pull_ms`）+ **复位后 3 包流失率** `post_pity_churn_rate`。<br>**防混杂硬规约**：剔除前 3 包新手适应期，控制 `fast_mode` / `batch_packs`，以 `A_opaque` 为自然熟练基线做 **LMM 双重差分（`arm × pity_zone` 交互项）**。 | 每组 **~200 活跃会话（总计 ~600）**（组内重复测量统计效力最高） |
| **Phase 1（首发）** | **Exp 3**<br>`exp_zero_deadtime_loop`<br>(`layer_loop`) | **精简 2-arm (1:1)**（统一 6 包 18 卡起手）：<br>`A_timer_gate`（8 分钟 6 选 2 补给 + 粉尘，关 Ult 与速判）<br>`C_full_zero_deadtime`（完整 Ult 3 选 1 + 15s 球探速判） | **空包 45 秒内放弃率**（`zero_pack_reached` → `end_trigger='zero_pack'`）、`active_duration_sec`、单题微问卷 `ur_excitement (1–5)`（检验永动是否稀释 UR 价值感）。 | 2-arm 将样本需求直降 ~40%：每组 **~260 触底会话（总计 ~520 触底 / ~1,300 进站）** |
| **Phase 2（顺次）** | **Exp 1**<br>`exp_anticipation_cadence`<br>(`layer_sensory`) | 3-arm：`A_instant`（0ms 静默瞬开）vs `B_sweetspot`（基准 + 80–150ms 静默）vs `C_dramatic`（长蓄力） | `total_packs_opened`、`inter_pull_ms` 中位数、`skip_rate`、单题 `satisfaction_p15`。（待 Phase 1 结束后独立运行，消除 Exp 1 瞬开扭曲 Exp 3 进入空包基线的跨层心理交互） | 计入右偏与 Holm 校正：每组 **~450 会话（总计 ~1,350）** |
| **Phase 2（顺次）** | **Exp 4**<br>`exp_juice_fatigue`<br>(`layer_sensory`) | 3-arm：`A_minimal` vs `B_full_static`（满配无衰减）vs `C_adaptive_juice`（含 `-3dB` 柔化与呼吸停顿） | **疲劳拐点包序**（连续 5 包 `inter_pull_ms` 上浮 >40% 或触发静音/极速/退出）、`audio_mute_rate`、`drag_tear_retention`。（严格按 `audio_enabled=true` & `reduced_motion=false` 分层） | 每组 **~250 有声会话（总计 ~750 有声 / ~1,800 进站）** |

### 3.2 个人心理画像揭秘卡与作品集伦理防线

1. **揭秘卡精准解锁窗口**：自动解锁徽章提示定在 **`max(第 22 包 [66 张卡], 首次 SSR 保底重置后 +4 包)`**——彻底避开 Exp 2 最关键的第 12–20 包（软硬保底冲刺 + 复位后 3 包流失）观测窗；荣誉与实验中心仍支持玩家随时手动「提前查看」。
2. **`lab_override` 污染隔离**：揭秘卡揭晓当前分组并开放 **「实验室沙盒切换器」** 自由体验其他组手感；任意提前揭秘或手动切组即永久置位 `lab_override: true`，后续事件自动剔除出主实验 ITT 统计集。
3. **4 维本地实时心理画像**：① 仪式感 vs 效率倾向（拖拽率/极速率/中位间隔）；② 目标梯度敏感度（保底 >70% 相对提速）；③ 空包应对人格（战术球探 / 精算拆解师 / 冲刺开包狂 / 佛系收藏家）；④ **实证欧非 Z 值**（对比严格数学期望祛魅赌徒谬误）。Phase 1 先做轻量交互画像卡（不强推无基线的全站对比条），Phase 2 累积 `≥500` 份真实样本后再导出 `benchmarks.json` 上线全站对比与 PNG 导出。
4. **作品集评审伦理定位**：绝不将项目包装为「提升成瘾的暗黑增长实验」，而是锚定 **「Transparent Anti-Fatigue Telemetry & Cognitive Debriefing（透明防疲劳研究与认知祛魅）」**——三大红线：① 绝不暗改真实概率；② 明确声明「非商业个人作品集交互演示（非正式高校 IRB 临床研究），**未满 16 岁请一键关闭匿名记录**」；③ 120 包主动弹出变比率强化科普提醒。

---

## 四、《守望先锋》全球选手卡领域模型、视觉与 UI/UX 基线

### 4.1 四时代史实纵深、五大赛区与单一度量衡

- **四互斥纪元（截至 2026-12 基线，经外部核验修正）**：
  - `APEX`（2016–2017）：EnVyUs (S1)、Lunatic-Hai (S2/S3 两连冠)、GC Busan (S4)、RunAway。
  - `OWL`（2018–2023）：6 季冠军（London / SF Shock ×2 / Shanghai Dragons / Dallas Fuel / Florida Mayhem）与 6 位常规赛 MVP（JJoNak / sinatraa / Fleta / Leave / Proper / Someone）。
  - `OWCS`（2024–2026）：2024 Dallas & EWC 冠军 Crazy Raccoon、Stockholm 冠军 Team Falcons；2025 Hangzhou 冠军 Crazy Raccoon、EWC 冠军 Team Falcons、Stockholm 冠军 Twisted Minds（**EMEA 赛区 / 沙特核心班底 KSAA·Quartz·Youbi·TVNT + FunnyAstro·Simple**）；2026 Tokyo 冠军 Crazy Raccoon（**LIP / Stalk3r / HeeSang / JunBin / MAX / CH0R0NG / vigilante**）、EWC/季中赛冠军 ZETA DIVISION（**Proper 背靠背、shu MVP**）、2026 Guangzhou 总决赛（12-02–06 完赛后补录）。*经典羁绊已修正为 `Crazy Raccoon 2024–2025 三冠王朝（含 Shu）`，杜绝把 2025.12 离队的 Shu 错绑至 2026 阵容。*
  - `OWWC`（2016–2026）：韩国 4 冠（2016/2017/2018/2026）、美国（2019）、沙特阿拉伯（2023）、中国三届亚军（2018/2019/2023）。
- **5 标准大区防死区**：`KR` / `NA`（兼容拉美） / `EMEA` / `CN` / `APAC`（合并 JP+PAC+OCE）；国籍由 ISO `country` 独立表达。
- **角色 SSOT & 单一 40–99 OVR 尺子**：
  - 每张卡含 `primaryRole` 与兼容数组 `eligibleRoles: ConcreteRole[]`，图鉴、卡池、奖杯与梦之队共用唯一纯函数 `matchesRole(card, role)`。
  - 废除原站 `scout`/`career` 双标尺，全库统一 **40–99 OVR + 统一六维**（`MEC` 枪法 / `IMP` 决胜 / `FLX` 英雄池 / `SYN` 协同 / `LON` 常青 / `ACH` 荣誉），并显式标注 `ratingSource: "curated" | "algorithmic"`（`CAREER` 算法封顶 `92 OVR`，精编 `UR` 位于 `94–99 OVR`）；点击雷达任意轴展示定义 + 原始分 + 全库百分位 + 评分来源。
- **5v5 / 6v6 真梦之队（Dream Roster）**：Phase 1 首发 **5v5（1T-2D-2S）**（可配 6v6 经典双坦切换），同一 `playerId` 禁同时上阵防分身；内置 4 类轻量化学反应（王朝重聚 / 国家队默契 / 时代共鸣或跨越十年 / 位置完整轴），经 `<SharePreviewModal>` 导出 `1200×675` 横版战术海报。

### 4.2 统一领域 Schema 与完整列式传输契约（`packages/core/src/types.ts`）

```ts
export type Era = "APEX" | "OWL" | "OWCS" | "OWWC";
export type Region = "KR" | "NA" | "EMEA" | "CN" | "APAC";
export type Role = "TANK" | "DAMAGE" | "SUPPORT" | "FLEX";
export type ConcreteRole = "TANK" | "DAMAGE" | "SUPPORT";
export type Rarity = "N" | "R" | "SR" | "SSR" | "UR";
export type CardEdition = "CAREER" | "ORIGIN" | "ROLE_STAR" | "ICON" | "MVP" | "CHAMPION";
export type PityDisplayMode = "opaque" | "count_up" | "countdown";
export type MicroLoopType =
  | "ult_draft" | "scouting_blitz" | "market_pick"
  | "dust_craft" | "ur_recast" | "bounty_claim" | "roster_slot";

export interface PlayerCard {
  id: string;                      // 如 "proper@2026-ewc-zeta"
  playerId: string;                // 如 "proper"（梦之队去重与按人汇总）
  handle: string;
  realName?: string;
  country: string;                 // ISO-3166 alpha-2
  region: Region;
  era: Era;
  seasonLabel: string;             // 如 "2026 EWC"
  teamCode: string;                // 2–4 位自创几何徽章缩写
  teamName: string;
  teamColors: [string, string];
  primaryRole: Role;
  eligibleRoles: ConcreteRole[];   // SSOT 过滤唯一依据
  subRole: string;
  signatureHeroes: string[];       // 1–3 个英雄 slug（纯文本渲染，禁暴雪图标）
  synergyTeamIds: string[];        // 驱动奖杯、梦之队化学反应与球探速判
  edition: CardEdition;
  rarity: Rarity;
  ovr: number;                     // 40–99（CAREER <= 92, UR 94–99）
  stats: [number, number, number, number, number, number]; // [mec, imp, flx, syn, lon, ach]
  ratingSource: "curated" | "algorithmic";
  patternSeed: number;             // 0..23 -> 24 套预烘焙 SVG 卡底
  honors?: string[];
  scoutNote?: string;              // 100% 原创中文考据评语
  liquipediaSlug: string;
}

export interface PackDefinition {
  id: string;
  family: "core" | "region" | "era" | "role" | "supply";
  poolTier: "standard" | "elevated" | "guaranteed"; // 驱动运气奖杯防逃课与遥测
  name: string;
  cardsPerPack: 3;                 // 全站常规包统一 3 卡制
  slotWeightMultipliers: [number, number, number];  // 槽 3 压轴位提权
  filter: { region?: Region; era?: Era; role?: ConcreteRole; minRarity?: Rarity; editions?: CardEdition[] };
  baseWeights: Record<Rarity, number>;
  urPoolPolicy: "full" | "fifty_fifty_standard" | "cap_ssr";
  pityEligible: { sr: boolean; ssr: boolean; ur: boolean };
}
```

- **统一列式线格式**：静态数据分片统一为 `{ schemaVersion: 1, dicts: { teams, teamColors, heroes, subRoles, synergyTeams }, cols: [...], rows: [...] }`；其中首屏核心行含渲染与速判必需全字段（`id, playerId, handle, country, region, era, seasonLabel, teamIdx, primaryRole, eligibleMask, subRoleIdx, heroIdxList, synergyIdxList, edition, rarity, ovr, stats6, ratingSource, patternSeed, liquipediaSlug`），长文本详情（`realName, honors, scoutNote`）独立挂于按需 `details-<hash>.json` 或在 MVP 360 卡体量内轻量化合并。

### 4.3 数据管线、版权合规与零侵权程序化视觉

- **Liquipedia 离线 ETL**：MVP 阶段使用公开 **MediaWiki API**（严禁运行时抓取或裸爬），携带项目标识与联系邮箱 `User-Agent`、强制 **`Accept-Encoding: gzip`**、节流 `≤1 req/2s`（`action=parse ≤1 req/30s`）+ 本地永久缓存；LPDB API 待申请审批 Key 后用于 Phase 2 2,000 卡增量同步。
- **代码/数据双许可分离**：项目源码以 **MIT** 开源；前端分发的静态衍生数据文件（`/data/catalog-*.json`）受 **CC BY-SA 3.0** 管辖——在页脚、「关于/数据来源」及 JSON 元数据头中署名 Liquipedia Overwatch Wiki、附 CC BY-SA 3.0 全文链接与修改声明；全部 `scoutNote` 考据文案 100% 原创。
- **零外链侵权程序化卡面**：0 外部肖像、0 官方队标、0 暴雪原画/图标；改用 **24 套构建期预烘焙战术几何 SVG 卡底**（`≤18 KB br`，经 CSS 变量动态着色）+ 自创几何单字队徽（`SFS`/`SHD`/`CR`/`FLC`）+ 4 个原创极简位置几何 `<path>` + 非官方粉丝作品集免责声明。

### 4.4 美学色板（全站实算 WCAG AA ≥4.5:1）与 UI/UX 硬基线

- **视觉 DNA**：暖建筑稿纸 `#F5F2EB`（`--bg-surface: #FFFFFF`、`--bg-elevated: #EAE5DA`）× 哑光冷钛箔包 `#181B20` × 守望工程橙（亮底主色/焦点环 `--accent-ow-ink: #B84400` **4.86:1** 纸底 / **5.44:1** 白字；暗箔高光 `--accent-ow-foil: #F06A00` **6.4:1** 暗底）× 文本三级（`#181B20` 15.4:1 / `#474D57` 7.6:1 / `#555C66` 6.0:1 纸底、5.39:1 托槽）× 警示角标 `#BE123C`（6.32:1 白字）× 稀有度（N `#4F5864` / R `#1A56DB` / SR `#7E22CE` / SSR `#9A4D00` / UR `#0F172A` 压 **棱镜虹彩底与虹彩圆点**，彻底终结 SR/UR 撞色）。
- **4 主 Tab 路由映射**：`/`（开包台）｜`/supply`（补给与合成，Lv.2 解锁）｜`/binder`（全库图鉴，子视图 `/binder/roster` 梦之队，第 1 包解锁）｜`/honors`（羁绊奖杯，子视图 `/honors/lab` 实验与隐私透明中心，第 1 包解锁）。
- **Day 1 无障碍与移动人体工学底线**：
  1. `@media (max-height: 500px)` 切横屏左右双栏，删 `body { overflow-y: hidden }` 与硬锁 `minScale: 0.55`；
  2. `<meta name="viewport" content="width=device-width, initial-scale=1.0">`，全局 `:focus-visible` `2px #B84400`；
  3. 唯一 `<ModalShell>`：强制 `aria-labelledby`、背景 `inert`、焦点陷阱、`window` 监听 `Escape`、归还焦点、**内置顶底溢出滚动渐变遮罩**；
  4. 3 列 CSS Grid 顶栏防 `≤375px` 碰撞；Toast 下移至 `top: calc(var(--header-h) + 8px)`、`pointer-events: none`、`role="status"`；
  5. `<640px` 图鉴使用独立 `<CardThumbCompact>`（最小计算字号 `≥11px`，零 `cqw` 硬缩）+ 抽屉筛选 + 搜索框显式 `<label>`；
  6. 全部交互热区桌面 `≥32×32px` / 移动 `≥44×44px`；撕口 `role="slider"` 与整包按钮拆为兄弟节点；雷达图 `<g>` 加透明 `<polygon>` 点击与键盘热区；分享统一前置 `<SharePreviewModal>`；`ResizeObserver` 全包 `rAF`；动效尊重 `prefers-reduced-motion` 且禁用全局 `querySelector` 与同步读 `offsetWidth` 重排；全键盘快捷键（`Space/Enter`/`S`/`R`/`F`/`M`/`←→`/`Esc`）；
  7. **作品集零割裂返航与只读评审契约（详见 [`DOMAIN_INTEGRATION_PLAN.md`](./DOMAIN_INTEGRATION_PLAN.md)）**：复用 3 列顶栏在左列等级胶囊前嵌入 `<600 B` 内联 `<svg>` `‹ hqh` 返航微标（0 外部字体请求、`≤480px`/横屏折叠为 `‹ hqh`、`≥44×44px` 热区），自托管同款 favicon 副本并生成带 `hqh · tnyh0330.com` 角标的绝对 `og:image`，页脚常驻同标签返链 `https://tnyh0330.com/projects/ow-cards/`；启动参数 `?from=` 仅接受严格白名单 `'work' | 'lab'` 映射固定 URL 入内存并立即 `replaceState` 剥离；`?preview=reviewer` 立即 `replaceState` 剥离、置 `lab_override: true` 且**默认进入本地只读演示模式**（暂停真实写 D1，Inspector 展示模拟流并附手动「发送 1 条自验」开关）。

---

## 五、Cloudflare 全栈、Batch-Packed D1 遥测与隐私即架构

### 5.1 单仓架构、`wrangler.jsonc` 与安全头矩阵

采用 **Svelte 5 + Vite 6 + Tailwind v4 + TypeScript (strict) + `@cloudflare/vite-plugin`** 单仓部署（`packages/core` 零平台依赖 SSOT、`apps/web` 客户端与 Worker、`scripts/` ETL/蒙特卡洛/导出分析）。

```jsonc
// apps/web/wrangler.jsonc（经 Cloudflare 2026 官方文档核验 · 路线 B1 锁定配置，详见 ./DOMAIN_INTEGRATION_PLAN.md）
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "ow-pro-cards",
  "main": "./src/worker/index.ts",
  "compatibility_date": "2026-06-01",
  // 双开关显式写死在配置中，彻底关停 *.workers.dev 与版本预览影子站暴露
  "workers_dev": false,
  "preview_urls": false,
  "routes": [
    { "pattern": "ow-cards.tnyh0330.com", "custom_domain": true }
  ],
  "assets": {
    "binding": "ASSETS",
    // compat >= 2025-04-01 下，边缘资产层原生仅对 Sec-Fetch-Mode: navigate 返回 index.html（0 Worker 配额且 100% 生效 _headers/CSP）；
    // 缺失旧版 /assets/*.js 或非导航 404 扫描由边缘直接返真 404，绝不扣减 100k/日 Worker 免费配额！
    "not_found_handling": "single-page-application",
    // 仅 /api/* 先走 Worker；严禁放入 "/" 或设为 true
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    { "binding": "TELEMETRY_DB", "database_name": "ow-telemetry-prod", "database_id": "<d1-id>" }
  ],
  "ratelimits": [
    { "name": "EVENT_RL_SESSION", "namespace_id": "1001", "simple": { "limit": 15, "period": 60 } },
    { "name": "FEEDBACK_RL_SESSION", "namespace_id": "1002", "simple": { "limit": 3, "period": 60 } },
    // 单机房全局熔断桶：防止恶意脚本随机换 UUID 绕过单会话限流刷爆 D1 100k/日额度
    { "name": "GLOBAL_EVENTS_RL", "namespace_id": "1003", "simple": { "limit": 600, "period": 60 } }
  ],
  "observability": { "enabled": false }
}
```

- **HTTPS 与安全头双保险**：生产已锁定 **路线 B1（`ow-cards.tnyh0330.com`，Cloudflare Free Zone Custom Domain，详见 [`DOMAIN_INTEGRATION_PLAN.md`](./DOMAIN_INTEGRATION_PLAN.md)）**，在 Zone 开启边缘 `Always Use HTTPS`（0 Worker 消耗，且对灰云主站 `tnyh0330.com` 完全透明），保持 **Zone 级 HSTS 关闭**以防向主站/兄弟子域扩散 `includeSubDomains`；`public/_headers` 对 `/assets/*`、`/fonts/*`、`/data/*` 设 `Cache-Control: public, max-age=31536000, immutable`，对 `/*` 锁死 **`Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; worker-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`** 与 `Strict-Transport-Security: max-age=31536000` / `X-Frame-Options: DENY` / `X-Content-Type-Options: nosniff` / `Referrer-Policy: no-referrer` / `Permissions-Policy`。Worker 内所有 `/api/*` 响应经统一 `withSecurityHeaders()` 中间件显式附加安全头与 `Cache-Control: no-store`（补偿 `_headers` 不作用于 Worker 响应的特性）。

### 5.2 统一首屏性能预算与客户端工程护栏

| 预算项 | 统一红线（Brotli / WOFF2） | 核心实现 |
|---|---:|---|
| 首屏核心 JS | **≤ 65 KB br** | 首屏仅含规则引擎 + 开包台 + 音频；二级 Tab、梦之队、Canvas 分享、Inspector 全部动态 `import()` |
| 首屏 CSS | **≤ 15 KB br** | Tailwind v4 裁剪，零死类 |
| 自托管拉丁字体 | **≤ 32 KB WOFF2** | `Barlow Condensed (700/800)` + `JetBrains Mono (500/700)` 子集，中文走系统字体栈，0 外部 CDN |
| 预烘焙 SVG 卡底 | **≤ 18 KB br** | 固定 **24 套**矢量底纹（内存恒定 `≤ 2 MB`），淘汰实时 Marching Squares |
| 首屏卡库数据 | **≤ 20 KB br** | MVP 360 卡核心列式分片（v2 精编首屏 ≤20 KB + 生涯分片懒加载 ≤75 KB br） |
| **首屏阻塞总计** | **≤ 150 KB br（较原站 -67%+）** | 图鉴虚拟列表 `≤60 DOM` + 150ms 防抖 + 增量奖杯脏检查 |

- **5 态开包 FSM & 同步落盘护栏**：`IDLE → TEARING → ANTICIPATING → REVEALING → SUMMARY`。进入 `ANTICIPATING` 瞬间**立即同步写入** `CommittedState` 与 `pendingRevealBatch` 至 `localStorage`（防止移动端强杀丢卡；普通收藏/偏好才走 500ms 防抖）；刷新页面直接恢复至 `SUMMARY`。`TEARING`/`ANTICIPATING` 期间锁底栏 `isNavLocked = true`；`REVEALING` 阶段允许离场但组件卸载即触发 `EffectController.dispose()` 清空定时器/rAF/音频节点并静默同步 `PresentedState = CommittedState`。
- **Valibot 存档消毒 & 真实错误反馈**：导入前完成版本迁移、有限整数/非负范围钳制、白名单 `cardId`/`packId` 过滤与反未来时间戳钳制（`<= Date.now() + 60_000`）；剪贴板写入严格 `await` 失败降级全选 `<textarea readonly>` + `.json` 下载；`StorageAdapter` 捕获无痕/配额异常自动切内存态并挂顶部常驻警示条。

### 5.3 零终端存储遥测、统一 8 类事件白名单与无写放大 D1 DDL

- **核心隐私合规设计**：遥测与实验分桶使用的 `session_id` **严格仅存于浏览器 JS 内存，0 字节写入 `localStorage` / `sessionStorage` / Cookie**（仅用户明确请求的游戏进度存档落 `localStorage`），从架构层规避欧盟 ePrivacy Art. 5(3) *Planet49* 终端分析存储同意陷阱。自动检测 `navigator.globalPrivacyControl === true` 默认关闭遥测；支持一键关闭与一键重置内存 `session_id`。
- **统一 8 类白名单事件**：每 **15 条或 15 秒**经同源 `fetch(keepalive)` 上报，页面隐藏走 `sendBeacon`（硬上限 `30 条 / 24 KB`）。
  - 顶层包头：`{ schema_v: 1, app_v, exp_v, sid, is_reset_sid, lab_override, exp_arms: Record<"layer_sensory"|"layer_framing"|"layer_loop", string>, ctx: { vp, input, lang, audio, fast, reduced_motion, returning_local }, events[] }`。
  - 8 类事件（全带相对偏移 `t_rel_ms`，零精确墙钟）：
    1. `session_start`: `{ save_packs_bucket, level_bucket }`
    2. `pack_open_complete`: `{ pack_id, pool_tier, batch_packs, cards_drawn, mode, tear_method, tear_ms, anticipation_ms, inter_pull_ms, max_rarity, new_n, dup_n, ssr_pity_before, ur_pity_before, skipped, packs_remaining_after }`
    3. `reveal_interaction`: `{ action ("flip_manual"|"skip_all"|"summary_continue"|"summary_exit"), cards_seen_before_skip, batch_duration_ms }`
    4. `zero_pack_reached`: `{ session_packs_so_far, dust_balance, ult_charge, market_stacks, blitz_available }`
    5. `micro_loop_action`: `{ loop_type (MicroLoopType), duration_ms, outcome_score, packs_earned }`
    6. `pacing_control_toggle`: `{ control ("audio_mute"|"turbo_mode"), new_state, session_packs_so_far }`
    7. `modal_inspect`: `{ modal ("rates"|"privacy_inspector"|"psych_debrief"|"lab_override"|"debrief_export"), session_packs_so_far }`
    8. `session_checkpoint`: `{ active_duration_sec, total_packs_opened, total_blitz_played, end_trigger ("zero_pack"|"post_pity"|"post_ur"|"normal"), final_ssr_pity, final_ur_pity, reason ("periodic"|"hidden"|"unload") }`

```sql
-- 消除 AUTOINCREMENT 与 TEXT PK 的隐性 2x 写放大，兼容单题与退出微问卷
CREATE TABLE telemetry_batches (
  id INTEGER PRIMARY KEY,               -- 去掉 AUTOINCREMENT，直接用 ROWID -> 严格 1 row written
  utc_date TEXT NOT NULL,               -- 粗粒度日期 'YYYY-MM-DD'
  utc_hour INTEGER NOT NULL,            -- 粗粒度时段 0..23
  sid TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  ctx_json TEXT NOT NULL,
  event_count INTEGER NOT NULL,
  events_json TEXT NOT NULL             -- 已清洗白名单 JSON (<= 24 KB)
);

CREATE TABLE session_summaries (
  sid TEXT PRIMARY KEY,
  first_utc_date TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  vp TEXT NOT NULL,
  is_reset_sid INTEGER NOT NULL DEFAULT 0,
  lab_override INTEGER NOT NULL DEFAULT 0,
  batches_n INTEGER NOT NULL DEFAULT 1,
  events_n INTEGER NOT NULL DEFAULT 0,
  packs_opened INTEGER NOT NULL DEFAULT 0,
  max_active_ms INTEGER NOT NULL DEFAULT 0,
  anomalous_flag INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;                        -- 消除隐式 sqlite_autoindex，首次插入同样仅 1 row written

CREATE TABLE survey_responses (
  id INTEGER PRIMARY KEY,
  utc_date TEXT NOT NULL,
  sid TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  packs_at_submit INTEGER NOT NULL,
  prompt_id TEXT NOT NULL,              -- 'satisfaction_p15' | 'ur_excitement' | 'exit_survey'
  score INTEGER CHECK(score BETWEEN 1 AND 5),
  stop_reason_code TEXT                 -- 可选枚举: 'time_up'|'bored'|'no_packs'|'got_target'|'curious_done'
);
```

- **容量与零成本分析出口**：每次批量上报稳定消耗 **~2 rows written**，单场 15 分钟深度会话（3–4 批）约 **6–8 行写**；Cloudflare D1 免费层 100k 行写/日可承载 **~12,000–16,000 完整会话/日**、500 MB 永久留存 ~15–25 万会话（逼近上限时按月冷导出至 R2 免费 10 GB）。研究端执行 `wrangler d1 export --remote` → 本地 SQLite/DuckDB + Python 零成本出图与回归分析。

### 5.4 Live Telemetry Inspector 与精确中文隐私承诺文案

- **Live Telemetry Inspector（玻璃盒透明面板）**：底栏常驻轻量状态胶囊 `匿名研究运行中 (N条) [查看数据]`；点开呈现三页：① **实时数据流**（逐字展示刚发出的原始 JSON + 逐字段白话注解 + 实时校验徽章 `第三方请求: 0 | Cookie: 0 | 遥测本地写入: 0 B`）；② **我的实验档案**（第 22 包自动解锁或随时手动提前查看并置 `lab_override`）；③ **隐私控制**（一键关/开、重置内存 ID、导出本次 JSON）。
- **可直接落地的隐私与实验说明文案**：

> **关于本项目与匿名交互研究**
>
> 本站是 100% 免费、无广告、无内购的《守望先锋》职业选手球星卡模拟器，同时作为个人作品集与透明化交互心理学演示项目运行（非正式高校 IRB 临床研究）。我们在**绝不改动任何真实抽卡概率**的前提下，研究保底呈现方式、无冷却微循环与声画节律如何影响游玩心流与操作疲劳。
>
> **我们仅记录以下匿名交互统计：** 当前页面内存中临时生成的随机编号（不写入浏览器 Cookie 或本地存储，关闭即失效）、开包节奏与交互结果（耗时、间隔、稀有度、保底进度、微循环选择）、粗粒度设备类别（手机/平板/桌面、是否开声/极速/减动效）及你主动点击的可选 1–5 分体验评分。
>
> **我们的技术隐私红线：** 在 Cloudflare 边缘节点完成常规网络连接后，我们的**应用代码从不读取、不打印、不存储你的 IP 地址**，且已关闭平台请求日志持久化；不采集精确浏览器型号、设备指纹或任何个人身份信息；全站通过浏览器 CSP 硬策略封禁一切第三方脚本与外域请求。
>
> **你的控制权与年龄提示：** 若你未满 16 岁，或不希望参与统计，请点击下方一键关闭（全部游戏功能完全不受影响）；浏览器开启 Global Privacy Control (GPC) 时已自动为你关闭。你随时可点击「查看实时数据流」核验发出的每一条原始 JSON。

---

## 六、分期路线图（Phase 1 MVP 2–3 周 vs Phase 2）与待拍板决策

### 6.1 Phase 1 MVP（2–3 周上线采数据）vs Phase 2 演进切分

| 模块 | **Phase 1 MVP（2–3 周 · 上线即惊艳 + 立刻采干净数据）** | **Phase 2 深度演进（基于首批 ≥500 样本迭代）** |
|---|---|---|
| **数据与资产** | 精选 **300–360 卡（含 32–36 精编 UR）** 覆盖 4 时代 + 24 套预烘焙 SVG + 自创队徽 + 20–24 组羁绊；MediaWiki API (`gzip`) 离线构建 + CI 不变量门禁。 | 扩至 **~2,000 卡**（`career` 懒加载分片）+ 100 组羁绊 + 2026 广州总决赛完赛更新；申请 LPDB Key 自动同步；粉尘定向锻造单张 N/R/SR。 |
| **玩法与循环** | 统一 **3 卡包**（Core + 5 赛区 + 3 位置）+ 多开高光聚焦 + 公开双轨保底（含 3–7 UR 透明 50/50）+ 自动粉尘/UR 虹晶 2:1 + 6 选 2 补给站 + 确定性升级奖励 + **Ult 3 选 1** + **球探速判（先做 0 门槛「数值竞猜」1 题型）** + **5v5 梦之队**。 | 时代包扩展、球探速判另 2 题型（阵容补全 / 5v5 预算）、3 槽滚动微目标、6v6 经典双坦切换（若首期未上）。 |
| **感官与工程底线** | **Day 1 100% 关闭原站全部 6 P0 + 17 P1 + 5 项 P2 漏项**；Web Audio 核心 4 模块；5 态 FSM 同步落盘 + 双账本 + Valibot + 横屏双栏 + `<ModalShell>` + `<CardThumbCompact>` + AA 色板 + Playwright/Axe 门禁。 | Web Audio 五声音阶连抽升调 + `>12包/30s` `-3dB` 高频防疲劳衰减；可选深色竞技场皮肤（按需）。 |
| **实验与透明层** | **2 层高 ROI 实验（Exp 2 保底框架 × Exp 3 2-arm 零真空）**；第 22 包解锁交互心理画像卡 + 沙盒切换；纯内存 `session_id` + Batch-Packed D1（无写放大）+ `ratelimits` + Live Telemetry Inspector + CSP `'self'`。 | 顺次开启 **Exp 1（悬念时长）** 与 **Exp 4（声画疲劳）**；导出首批 D1 快照生成 `benchmarks.json` 上线全站均值对比与心理画像 PNG 海报导出；R2 冷归档。 |

- **Phase 1 三周落地节奏骨架**：
  - **Week 1（核心引擎与合规基建）**：`packages/core`（规则/概率/保底/经济/FSM/Valibot/分桶/8 事件 Schema）+ 10 万次蒙特卡洛 CI + MediaWiki ETL 360 卡数据 + Cloudflare Workers/D1/`_headers` 骨架打通。
  - **Week 2（核心手感与零真空闭环）**：暖稿纸 UI + 24 套 SVG 卡面 + 物理撕包/高光多开/双账本 + Web Audio 4 模块 + 补给站/粉尘/Ult 3 选 1/速判（数值竞猜）+ 图鉴虚拟滚动/移动小卡 + 5v5 梦之队。
  - **Week 3（透明实验、无障碍验收与上线）**：Live Telemetry Inspector + 第 22 包揭秘卡 + Exp 2/Exp 3 端到端链路校验 + Playwright 全视口/Axe-core/0 外链验证 + 严格按 [`DOMAIN_INTEGRATION_PLAN.md`](./DOMAIN_INTEGRATION_PLAN.md) 三阶段防死链顺序完成 DNS 迁移、`ow-cards.tnyh0330.com` 生产验收与主站活链合流发布。

### 6.2 待用户拍板的 5 项关键决策（决定下一轮细化与开工范围）

| 编号 | 决策项 | 推荐方案（Master Plan 默认） | 备选方案 | 核心影响面 |
|---|---|---|---|---|
| **U-1** | **Phase 1 卡库规模** | **A. 精选 300–360 卡（含 32–36 精编 UR）** | B. 首期直接灌入 ~2,000 卡全史诗库 | 影响 1–2 周数据清洗/考据校对工期与首屏打包策略；架构 Day 1 已支持无缝扩至 2,000 卡。 |
| **U-2** | **梦之队赛制深度** | **A. Phase 1 先上 5v5 + 轻量化学反应 + 战报导出**（6v6 视工期顺带或放 Phase 2） | B. 首期双开 5v5 + 6v6 切换；或 C. 增加离线模拟推演对战 | 影响 UI 布阵交互与老玩家双坦情怀覆盖（C 会显著拉长规则开发周期）。 |
| **U-3** | **视觉主基调** | **A. 暖建筑稿纸亮底（`#F5F2EB`）× 哑光暗箔包 + 守望工程橙** | B. 深色竞技场 HUD 暗底（`#11151C`） | 决定作品集第一眼差异化辨识度（亮纸实体收藏感强、阅读零疲劳；暗底贴近游戏客户端但同质化高）。 |
| **U-4** | **域名部署（已拍板）与遥测同意交互** | **域名已锁定路线 B1：`ow-cards.tnyh0330.com`**（Cloudflare Free Zone 权威 DNS + 主站灰云留 Netlify + `workers_dev`/`preview_urls` 双关闭，详见 [`DOMAIN_INTEGRATION_PLAN.md`](./DOMAIN_INTEGRATION_PLAN.md)）；遥测默认推荐纯内存 `session_id` + 底部非阻塞透明条默认开启（GPC 自动关） | 遥测同意备选：首次进入显式 Opt-in 轻确认（最高合规姿态，有轻微自选择偏差）；未来主站如需统一云平台可无换 NS 平滑升级至路线 B3 | 域名架构、安全头与作品集零割裂契约已定案；仅遥测同意交互可在欧美评审姿态与无偏采样间按需切换。 |
| **U-5** | **球探速判首期题型与实验规模** | **A. Phase 1 先做 1 题型（0 门槛 OVR/数值竞猜）+ 仅开 2 层实验（Exp 2 × Exp 3 2-arm）** | B. 首期做全 3 题型速判，或 3 层实验齐开（Exp 1 × Exp 2 × Exp 3） | 决定能否在 2–3 周内上线并在首月自然流量下拿到统计显著的干净实验结论。 |

---

## 附录：域名接入执行手册、分模块深度设计底稿与独立审计索引

如需查阅域名接入与上线操作细则，或针对单一方向继续深挖，可直接调阅：
- 域名接入、零停机 DNS 迁移与作品集集成执行手册（ADR-001 · 路线 B1 · 已拍板）：[DOMAIN_INTEGRATION_PLAN.md](./DOMAIN_INTEGRATION_PLAN.md)
- 机制与行为心理学细化：[01-psych-mechanics.md](./drafts/01-psych-mechanics.md)
- 《守望先锋》领域与 UI/UX 细化：[02-ow-domain-ui.md](./drafts/02-ow-domain-ui.md)
- Cloudflare 全栈、遥测与隐私细化：[03-cf-telemetry-privacy.md](./drafts/03-cf-telemetry-privacy.md)
- 跨模块独立审计与外部事实核验：[04-verification-audit.md](./drafts/04-verification-audit.md)
