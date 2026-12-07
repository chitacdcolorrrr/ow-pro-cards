# OW Cards 方向一研究报告（四）：现有实现心理学基线盘点与跨界交互范式解构

> **核心结论**：
> 1. **基线盘点（代码实证）**：OW Cards Phase 1 代码已建立干净的 5 态开包 FSM、SSOT 概率归一化与零终端存储遥测底座，但在「防剧透链路」「8 分钟补给刷新」「0 冷却球探速判」「终极选秀」与「实验指标口径」五个层面存在**实证级心理学断层与设计-代码漂移**——其中 **4 处真剧透/高潮吞噬**（含 UR 蓄力首帧弹出评分横幅、未翻卡背明文写稀有度、压轴卡翻开瞬间被 `SUMMARY` 吞帧）、**终极选秀无限免费重随漏洞**、**0 冷却速判滑向无脑刷包（Grinding）**，以及 **`skipped`/`inter_pull_ms`/欧气 Z-Score 的测量污染** 是方向一重设计必须优先根治的病灶。
> 2. **跨界范式（文献与产品核验）**：高口碑卡牌/策略产品（*Pokémon TCG Pocket*、*Balatro*、*Marvel Snap*、*Hearthstone*、实体 *Hobby Box Break*）真正让人「停不下来且不反感」的核心并非消除一切等待，而是**把等待转化为可蓄势/可储蓄的策略博弈、把信息揭露与玩家手势耦合、并用多段级联反馈放大胜任感**。
> 3. **伦理分水岭**：结合 Fogg (2009)、Eyal (2014) 与 Zagal et al. (2013)、Deterding (2014/2015)、Oliver et al. (2016)、Mekler & Hornbæk (2016)、Khaled (2018)、Sicart (2009/2013)，OW Cards 应以**「健康上头（Eudaimonic / Intrinsic Pull）」**取代机械刷量与定时打卡，把 8 分钟固定冷却重构为**分段衰减休整池 + 蓄势跳轮博弈 + 异步球探派遣**，并把当前「透明防疲劳研究」做成真正的反思性交互体验。

*(注：本文严格区分 **[代码实证]**、**[文献/产品实证]**、**[设计推演]** 与 **[伦理边界]**。)*

---

## 第一部分（线 A）：现有 OW Cards 交互与机制基线精准盘点

> 盘点范围：只读审计 `packages/core/src/{fsm,economy,pity,packs,experiments,save,telemetry,types,catalog}.ts`、`apps/web/src/{App.svelte,app.css}`、`apps/web/src/lib/{store.svelte.ts,format.ts,audio.ts,telemetry.ts,storage.ts}`、关键视图与组件（`PackStage.svelte`、`PackRevealAndLoops.svelte`、`SupplyView.svelte`、`BinderView.svelte`、`HonorsView.svelte`、`TopBar.svelte`、`TelemetryInspectorBody.svelte`、`CardFace.svelte`、`CardDetailModal.svelte`、`RatesModal.svelte`）、卡库实测数据 `apps/web/public/data/catalog-v1.json`，并与 `docs/drafts/01-psych-mechanics.md` 及 `docs/ARCHITECTURE_PLAN.md` 逐项核对。

### 1.1 硬编码时间参数、阈值与冷却全景表 `[代码实证]`

| 模块 | 参数 / 常量 | 代码精确值 | 源码位置 | 心理/节奏作用 |
|---|---|---|---|---|
| **物理撕包阈值** | `TEAR_TAP_THRESHOLD` | `< 0.06`（6%） | `packages/core/src/fsm.ts:24`、`PackStage.svelte:116` | 轻点或极短拖拽判定为 `tap` 直接开包 |
| **物理撕包锁定** | `TEAR_LOCK_THRESHOLD` | `>= 0.45`（45%） | `packages/core/src/fsm.ts:25`、`PackStage.svelte:114` | 拖过 45% 锁定提交；6%–44.9% 松手回弹取消 |
| **撕包拖拽换算** | 有效行程分母 | `max(120, trackWidth) * 0.8` | `apps/web/src/lib/components/PackStage.svelte:102-104` | 线性映射水平位移至 `[0, 1]` |
| **品味蓄力/静默** | `RARITY_META` | `N: 220/0ms`；`R: 340/0ms`；`SR: 680/80ms`；`SSR: 1150/110ms`；`UR: 1650/150ms` | `apps/web/src/lib/format.ts:30-65` | 按整批最高稀有度控制 `ANTICIPATING` 时长与揭晓前静音窗 |
| **极速模式蓄力** | `fastMode` 覆盖值 | 常规 `120ms / 0ms`；开保护且遇 `UR`→`950/110ms`、`NEW SSR`→`650/80ms` | `apps/web/src/lib/store.svelte.ts:520-539` | Lv.5 或满 5 包解锁（`economy.ts:197`），默认开启 `smartSuspenseProtect`（`save.ts:39`） |
| **减动效蓄力** | `isReducedMotion()` | 一律 `120ms / 0ms`（覆盖智能悬念保护） | `apps/web/src/lib/store.svelte.ts:528-530` | 响应系统 `prefers-reduced-motion` |
| **过载逆转裂纹** | `OVERLOAD_REVERSAL_RATE` / 裂纹时刻 | 概率 `0.18`（18%）；切裂纹 `min(350, floor(anticipationMs * 0.5))` ms | `packages/core/src/pity.ts:28`、`store.svelte.ts:626-630` | 仅对真实 SSR/UR 先紫光蓄力再转金/虹 |
| **自动翻卡间隔** | `scheduleAutoFlipIfApplicable` | 仅 `N/R`（极速下含 `SR`）自动翻：品味 `300ms` / 极速 `90ms` / 减动效 `60ms` | `apps/web/src/lib/store.svelte.ts:645-668` | 品味模式下 `SR/SSR/UR` 需手动点击或按 `Space` |
| **补给站冷却** | `SUPPLY_RECHARGE_MS` | `8 * 60 * 1000 = 480,000 ms`（**8 分钟/叠**） | `packages/core/src/economy.ts:85` | 支持离线累计；每 1000ms 轮询刷新 UI 倒计时（`PackStage.svelte:68-71`、`SupplyView.svelte:23-26`） |
| **补给站容量** | 基础 / Lv.10 上限 | `4 叠`（**32 分钟满槽**）→ Lv.10 扩至 `6 叠`（**48 分钟满槽**）；每轮 6 选 2，第 3 位 `180 粉尘` | `packages/core/src/economy.ts:86-90, 203-205` | 初始自带 `1 叠`（`save.ts:79`），但锁在 **Lv.2**（`economy.ts:195`） |
| **球探速判节奏** | 冷却 / 题间停顿 | 冷却 **`0 ms`**（无上限）；无答题倒计时；答题反馈延迟 `650ms`（减动效 `220ms`） | `packages/core/src/economy.ts:1056-1209`、`PackRevealAndLoops.svelte:48` | 3 题 OVR/六维二选一，答错全败仍保底 `+1 包 +15% 充能` |
| **终极选秀充能** | `ULT_CHARGE_*` | 每包 `+8%` + 新卡 `+6/8/12/18/25%`（N→UR）+ 速判 `+15/20/28/35%`，满 `100%` 触发 3 选 1 | `packages/core/src/economy.ts:74-82, 861-916` | 3 张必出 SR+（SSR/UR 权重 ×1.5），计入保底，不计标准欧气连胜 |
| **双轨保底阈值** | `SR/SSR/UR_PITY` | `SR 硬=25`；`SSR 软=35(+2.5%/张) / 硬=50`；`UR 软=100(+0.4%/张) / 硬=150`（按张数） | `packages/core/src/pity.ts:16-22` | 初始送 `6` 基础包（`save.ts:31`）；前 3 标准包保底 `#1 SR+ / #3 SSR+`（`economy.ts:345-365`） |
| **揭秘与冷静阀** | 解锁窗 / 冷静提醒 | 揭秘 `max(22 包, firstSsrResetPack + 4)`；冷静提醒阈值 `120 包` | `packages/core/src/experiments.ts:127-142`、`fsm.ts:28` | 揭秘保护 Exp 2 观察窗；120 包弹科普提示 |
| **音频/UI/遥测** | 节流与批报周期 | 撕纸摩擦节流 `42ms`（`audio.ts:266`）；混响 `1.4s`（`audio.ts:164`）；Toast `3200ms`（`store.svelte.ts:399`）；存储防抖 `500ms`（`storage.ts:106`）；图鉴搜索防抖 `150ms`（`BinderView.svelte:54`）；遥测 `15 条 / 15000ms`（`telemetry.ts:16-17`） | 同左 | 音频与批报基础节律 |

### 1.2 核心状态流转、点击路径与微循环触发条件 `[代码实证]`

1. **开包 5 态 FSM（`packages/core/src/fsm.ts:16-424`）**：
   - `IDLE` →（`pointerdown` 拖撕 / 点按钮 / `Space`）→ `TEARING`（`isNavLocked = true`）
   - `TEARING` →（拖 `<6%` 或 `>=45%` 触发 `commitTearAndOpen`）→ `ANTICIPATING`（**同步原子写 `localStorage` + `pendingRevealBatch`**，冻结 `PresentedState`，维持 `isNavLocked = true`）；若 6%–44.9% 松手则 `cancelTear` 回 `IDLE`。
   - `ANTICIPATING` →（计时满 `anticipationMs`）→ `REVEALING`（`isNavLocked = false`），或按 `S`/点跳过直达 `SUMMARY`。
   - `REVEALING` →（自动翻 N/R 或手动点/按 `Space` 翻 `highlightIndices`）→ **翻完最后一张高亮卡的同一同步 tick 立即转 `SUMMARY`**（`fsm.ts:286-303`）。
   - `SUMMARY` → 点「再拆 N 包」调用 `openAgainFromSummary()` → **`SUMMARY → TEARING → ANTICIPATING`**（直接以 `method = "tap"` 提交，完全绕过拖撕交互，`store.svelte.ts:739-758`）；点「收起返回卡包台」调用 `completeSummary()` → `IDLE`。
   - **多开聚焦（`pity.ts:460-496`）**：单包（3 张）逐张进 `highlightIndices`；批量（`>= 6` 张，即 ×2..×10）仅挑 **1–2 张最高价值卡**进 `highlightIndices`（按稀有度升序排），其余直接进 `SUMMARY`。
2. **微循环触发与可达性（`store.svelte.ts`、`PackStage.svelte`、`SupplyView.svelte`）**：
   - **终极选秀（Ult Draft）**：仅在 Exp 3 非 `A_timer_gate` 组开放（`experiments.ts:113-118`）；需 `ultCharge >= 100` 且 **`fsm.state === "IDLE"`**（`store.svelte.ts:781-785`），支持 `Q` 键（`App.svelte:77-83`）。
   - **球探速判（Scouting Blitz）**：Exp 3 非 `A_timer_gate` 组开放；**并非仅空包可见**，而是在 `PackStage.svelte:533-550` 始终常驻开包台下方，库存归零时在上方额外重复出现一个橙底空包引导块（`PackStage.svelte:341-366`）。
   - **补给站与锻造（`/supply`）**：需 **Lv.2** 解锁（约 40 XP，即开 2–3 包后），需切 Tab 进入 `/supply` 领取后再切回 `/` 开包（完整来回至少 4–5 次点击）。
   - **功能解锁阶梯（`economy.ts:189-201`）**：第 1 包解锁图鉴/荣誉（注意：底栏 Tab 并未对第 0 包禁点，仅内容页按等级提示）→ Lv.2 补给与锻造 → Lv.3 梦之队 → Lv.5 或 5 包解锁极速模式 → Lv.8 心愿定轨（**代码空壳**）→ Lv.10 补给上限 6 叠 + 粉尘 +15%。
3. **卡库实测池深与 UR 策略分布（`apps/web/public/data/catalog-v1.json` 实测）**：
   - 共 **336 张卡、24 组羁绊**：UR `35` / SSR `55` / SR `99` / R `98` / N `49`。
   - 赛区 UR 深度：`KR 22 (full)`、`EMEA 5 (fifty_fifty_standard)`、`NA 4 (fifty_fifty_standard)`、`CN 3 (fifty_fifty_standard)`、**`APAC 1 (cap_ssr，冻结 UR 保底)`**；位置 UR 深度：`TANK 11 / DAMAGE 17 / SUPPORT 9`（均为 `full`）。

### 1.3 设计文档 vs 实际代码的关键偏差清单 `[代码实证]`

| 偏差项 | 设计文档声称（`01-psych-mechanics.md` / `ARCHITECTURE_PLAN.md`） | 实际代码现状（精确行号） | 体验/研究后果 |
|---|---|---|---|
| **1. 滚动微目标（3 槽蔡格尼克错相）** | `01-psych-mechanics.md:26,39,88` 作为 4 层错相张力核心支柱之一；`types.ts:53` 预留 `bounty_claim` | **Phase 1 零实现**（`ARCHITECTURE_PLAN.md:361` 推至 Phase 2） | 实际仅剩 Ult 与保底 2 条进度轨，短周期目标缺失 |
| **2. Lv.8 心愿定轨（`wishlist`）** | `ARCHITECTURE_PLAN.md:86` 承诺 Lv.8 解锁心愿定轨槽 | `economy.ts:185,198` & `save.ts:76` 仅定义字段，**全站无任何 UI 或逻辑消费** | 玩家升至 Lv.8 零新功能，成长预期落空 |
| **3. 撕包触觉、弹簧回弹与 220ms 快捷动画** | `01-psych-mechanics.md:80` / `ARCHITECTURE_PLAN.md:99` 承诺 `navigator.vibrate([12,20,28])`、弹簧物理与回皱音、220ms 快捷撕包动画 | `PackStage.svelte:109-127` / `store.svelte.ts:451-486` **零震动、零回弹动画/音效、点按零撕包过渡直接切蓄力** | 点击拆包缺乏物理仪式过渡，拉大拖撕与点按的割裂 |
| **4. 智能悬念保护 UI 开关** | `ARCHITECTURE_PLAN.md:100` 称极速模式“默认启用智能悬念保护” | `store.svelte.ts:1072` 写了 `toggleSmartSuspense()`，**但全站无按钮调用** | 追求纯高速的玩家无法关闭 650/950ms 蓄力减速 |
| **5. 120 包冷静提示口径漂移** | `01-psych-mechanics.md:112` & `fsm.ts:28,212` 为**单局会话** `sessionPacksOpened >= 120` | `PackStage.svelte:138-140` 绑定了**终身累计** `committed.totalPacksOpened >= 120` | 老玩家累计满 120 包后每次回访开局就弹窗，沦为噪音 |
| **6. 15 秒球探速判无计时器** | `PackStage.svelte:346,354,536` 与文档均称“15 秒速判” | `PackRevealAndLoops.svelte:34-62` **无任何倒计时或限时压力** | 缺乏紧张节拍，体感更像普通静态选择题 |
| **7. 遥测批报阈值文案冲突** | `ARCHITECTURE_PLAN.md:281` & `packages/core/src/telemetry.ts:16-17` 为 `15 条 / 15s` | `TelemetryInspectorBody.svelte:235` 写着 `满 8 条、每 20 秒` | 玻璃盒透明面板自相矛盾，削弱评审信任 |
| **8. 音频防疲劳与混响参数** | `01-psych-mechanics.md:65,74` 写 `1.6s` 混响 + 五声音阶升调 + `>12包/30s` `-3dB` 衰减 | `audio.ts:164` 为 `1.4s`；连抽升调与高频衰减未在 Phase 1 落地 | 连续开包超过 10 包后听觉重复度高、易诱发手动静音 |

### 1.4 深度诊断：现有设计中的 8 大心理学盲区与自相矛盾 `[代码实证 + 心理分析]`

1. **盲区一：防剧透架构存在 4 处真实“心理泄密”与高潮吞帧（严重破坏 RPE 与悬念）**
   - **UR 首帧明文剧透（P0 级）**：`store.svelte.ts:612-617` 在 `commitTear()` 刚进入 `ANTICIPATING` 时就设 `pendingSurveyPrompt = "ur_excitement"`，`App.svelte:207-233` 立刻在屏幕顶部弹出虹彩条「恭喜抽出殿堂 UR！这一刻的惊喜感打几分？」——此时 1650ms 蓄力与 150ms 静默反差还没演完，**全站最珍贵的 UR 高光时刻被自己的微问卷一秒剧透**。
   - **卡背明文写稀有度 + 提前播最高和弦**：`PackStage.svelte:588-599` 蓄力框直接显 `maxRarity` 边框色，`store.svelte.ts:638` 刚进 `REVEALING`（尚未翻任何牌）就播了 `playRevealChord(batch.maxRarity)`；随后 `PackRevealAndLoops.svelte:265-272` 在未翻开的卡背上直接印着 **`UR 信号` / `SSR 信号`**。这把“不确定性消解”一次性前置在撕包瞬间，手动点翻只剩机械确认。
   - **压轴高潮帧被 `SUMMARY` 瞬杀**：`fsm.ts:286-303` 在玩家翻开最后一张高亮卡（单包第 3 张压轴槽，或十连唯一聚焦卡）的**同一同步帧**直接切入 `SUMMARY` 卸载翻卡台，高稀有度卡的独占聚焦与情绪停留时间（Savoring Window）被压缩为 0 ms。
   - **多开过载逆转逻辑缺陷**：`pity.ts:488-493` 按稀有度升序排列 `highlightIndices`（SSR 在 `[0]`、UR 在 `[1]`），但 `store.svelte.ts:542-543` 只读 `highlightIndices[0]` 的 `overloadReversal`，导致双高光批抽中 UR 的 18% 过载逆转被静默丢弃。

2. **盲区二：8 分钟补给站卡在“会话内嫌太长、跨天回访嫌太短”的死角**
   - `SUPPLY_RECHARGE_MS = 8 分钟` 且上限 `4 叠`（32 分钟封顶，`economy.ts:85-90`）：对正在玩的玩家，盯着 `7:59` 倒计时（`PackStage.svelte:367-372`）是典型的煎熬等待；对离开 2 小时或隔夜回访的玩家，32 分钟就已溢出停产，既无离线惊喜又诱发「不常回来看就亏了」的轻度定时打卡焦虑（*Playing by Appointment*）。
   - 更糟的是，`THEME_PACK_IDS` 仅 8 个包却一次摆 6 个货架位（75% 命中率），货架无稀有偶发槽、无蓄势跳过奖励，且 **APAC 包会冻结 UR 保底（`cap_ssr`）的信息未展示在货架卡片上**（`SupplyView.svelte:190-198`），信息架构与策略期待感偏弱。

3. **盲区三：0 冷却「球探速判」违背初衷，存在无脑刷包（Grinding）与题面剧透双重问题**
   - `economy.ts:1162-1168` 设定 `0/3` 全错仍保底 `+1 基础包 +15% 充能` 且 **0 冷却、全天候常驻开包台**（`PackStage.svelte:533-550`）。理性效率玩家无需读题，连点 3 下选项 A 约 2.5 秒即可净赚 1 包 + 15% 充能——这不仅在经济上使 8 分钟补给站形同虚设，而且把原本用来“用认知切换打断机械连点”的微循环，反过来变成了**更枯燥的机械点击器（Grinding）**。
   - 同时，`PackRevealAndLoops.svelte:172-174` 直接在速判题面亮出双方卡的 `rarity` 标签（如 `UR` vs `R`），让 OVR 竞猜失去电竞知识判断的真实胜任感。

4. **盲区四：终极选秀（Ult Draft）存在“无限免费重随”机制漏洞且与 `SUMMARY` 割裂**
   - `PackRevealAndLoops.svelte:93` 点击「暂缓选择」仅执行 `appStore.ultDraft = null` 而不锁定当前候选池；再次触发 `startUltDraft()`（`store.svelte.ts:785`）会重新随机 3 张新卡且不消耗 `ultCharge`（直到 `claimUltDraftChoice` 才清零）——玩家可无限点击“释放→暂缓”白嫖定向刷 UR，彻底破坏稀缺经济与公平实验基线。
   - 此外 `startUltDraft()` 硬性要求 `fsm.state === "IDLE"`（`store.svelte.ts:784`），玩家在 `SUMMARY` 看到充能达 100% 时不能一键衔接释放大招，必须先点「收起返回卡包台」再点释放，多一层节奏断层。

5. **盲区五：批量开包与“再拆一次”系统性剥夺物理撕包仪式**
   - 撕口滑块只支持单包（`PackStage.svelte:97` 写死 `beginTearDrag(1)`），点「×5 连拆」「全开」以及 `SUMMARY` 的「再拆 N 包」（`store.svelte.ts:757`）全都绕过 `TEARING` 拖拽直接跳入 `ANTICIPATING`。习惯连开的玩家从第 2 轮起自动与物理撕包绝缘，且被遥测全部记成 `tear_method: "tap"`。

6. **盲区六：实验测量与产品体验互相打架（3 处统计有效性硬伤）**
   - **`skipped` 永远为 `false`**：`store.svelte.ts:558,581` 在 `commitTear` 瞬间（进 `REVEALING` 之前）就上报了 `pack_open_complete(skipped: false)` 并写入 `packObservations`，后续按 `S` 跳过（`skipReveal()`）从不回写该字段——直接导致 D1 主表 `skipped` 列全假、本地画像维度 1 `fastOrSkipRate` 失真。
   - **`inter_pull_ms` 混入演出耗时**：`store.svelte.ts:490-492` 用两次 `commitTear` 之差作 `interPullMs`，把前一次的蓄力（220–1650ms）与手动翻卡耗时混入决策间隔，造成高稀有度出货后的下一抽看似“变慢”，直接干扰 Exp 2 目标梯度斜率回归。
   - **欧气 Z-Score 忽略保底与新手赠礼**：`store.svelte.ts:508-515` 传给 `recordDrawSamples` 的是静态 `effectiveRates`，未采用单卡实际抽卡概率 `roll.usedProbabilities`（`pity.ts:450` 已算好但未带入 `DrawnCardRecord`），导致前 22 包因新手必 SR+/SSR+ 与软保底提权而系统性高估玩家“欧气”，损害认知祛魅的数学严谨性。

7. **盲区七：视觉/交互层对“品味 vs 极速”与“空包回流”的引导失焦**
   - 开包台同时并列「物理撕包」「×1/×5/全开」「双轨保底」「终极选秀」「球探速判」「10 卡包横滑托槽」6 大交互块（`PackStage.svelte:210-583`），信息密度高但缺乏按玩家当前状态（新上手 / 存量充裕 / 接近保底 / 充能满 / 空包）的动态重心收缩。
   - `/supply`、`/binder/roster`、`/honors` 与主开包台 `/` 之间缺乏“闭环回流按钮”（例如在补给站领完 2 包后，页内甚至没有一个「立即去拆刚领的包」直达 CTA，玩家必须自行点底栏回开包台再在 10 个包里翻找刚领的主题包）。

8. **盲区八：梦之队与收藏反馈偏静态，缺“回流主循环”的动机闭环**
   - `BinderView.svelte:421-465` 的 5v5/6v6 梦之队与 4 类化学反应目前仅渲染静态绿胶囊与均值 OVR，无动态级联计算、无对比挑战、也未与补给站定向目标（如“再差 1 名选手点亮王朝重聚 → 推荐对应赛区包”）打通，导致收集后的“投资（Investment）”阶段未能反向装填下一轮开包动机。

---

## 第二部分（线 B）：跨界高黏性交互与刷新机制的心理学解构

### 2.1 五大跨界标杆产品机制拆解 `[产品实证 + 机制映射]`

| 标杆产品 | 真实核心交互与节奏机制 `[产品实证]` | 底层心理学模型 | 对 OW Cards 方向一的直接启发 `[设计推演]` |
|---|---|---|---|
| **Pokémon TCG Pocket** | ① **双轨 12h 体力 + 沙漏银行**：主包体力 12h/包（上限 2 包 = 24h），Wonder Pick 体力 12h/心（上限 5 心），1 个沙漏减 1 小时，由日常微任务稳定产出。<br>② **旋转选包轮盘（Carousel）**：划动转盘挑包并滑动切开封口；后端分析证实内容在发起时已由服务器预决定（Predetermined），转盘属纯仪式体验。<br>③ **Wonder Pick（得卡挑战）**：展示其他玩家刚拆出的 5 张真实牌面，按最高稀有度花 1–4 体力，盖牌洗匀后 5 选 1（底层亦预决定，但将盲抽转化为目标可见的 1/5 高确定性追逐）。 | 具身仪式与控制错觉（Illusion of Control / Motor Agency）；时间货币化（沙漏缓冲减少定时打卡焦虑）；局部信息透明带来的精准期望张力（Targeted Anticipation）。 | ① **绝不伪装随机独立性**（坚守透明伦理），但保留可由玩家自主掌控节奏的撕口手势；<br>② 借鉴 Wonder Pick，将 OW Cards 的「终极选秀」或「补给站」升级为**半明牌/目标可见的局部透明博弈**（如可见 5 张池内高光候选、明确告知 1/5 命中率）；<br>③ 用**可储蓄的“加速沙漏”**连接微活动与补给刷新。 |
| **Balatro** | ① **左→右三段式级联结算**：严格按 `Chips（线性筑底）→ Flat Mult（加法起势）→ XMult（指数引爆）` 逐张触发，叠加 **Retrigger（重触发）** 拉长高光窗口。<br>② **递增音高（Escalating Pitch）+ 物理重量感**：每次连续触发音高上扬，配合屏震、微阻尼拖拽与火焰粒子。<br>③ **Skip Blind 换 Tag + 利息经济 + 阶梯重随**：可主动跳过小/大盲注放弃本轮商店，换取下轮高价值 Tag（免费稀有、投资翻倍、D6 免费刷新）；每存 $5 得 +$1 利息（上限 $25→+$5）；商店刷新 $5 起每次 +$1。 | 序列预期爬坡与听觉条件反射；延迟满足的策略化（把“跳过/等待”变成主动高阶决策）；边际递增成本自然抑制机械刷刷新（Anti-Grinding）。 | ① **多段级联结算**：开包与梦之队校验改用“单卡 OVR → NEW! 发现火花 → 羁绊点亮 → 充能突破”的递进节拍，而非静态列表；<br>② **补给站“蓄势跳过换 Tag”**：允许放弃本轮普通 6 选 2，换取下一轮必刷精英包/双倍选位/赛区定向 Tag；<br>③ **阶梯成本节流**：给主动刷新或速判连刷引入清晰阶梯/递减曲线，阻止无脑点击。 |
| **Marvel Snap** | ① **3 分钟 6 回合 + 同步出牌**：彻底消灭回合制等待死区，单局极短、试错心理门槛极低（Ben Brode 所谓 *Little Victories*）。<br>② **Snap 加注（1→2→4→8 魔方）+ 战略撤退（Retreat）**：把高随机性（抽牌/地形）交给玩家用筹码管理兜底；撤退被重构为“止损 1 分的聪明操作”而非屈辱失败。<br>③ **Token Shop 8h 轮换 + Pin（锁定）**：每 8 小时刷新未拥有高阶卡；Pin 可冻结该卡直到攒够代币，但同时冻结该槽位刷新，在商业环境中放大“代币焦虑”与机会成本。 | 高方差输入（Input Randomness）× 强掌控出口（Agency Valve）平衡挫败感；通过重框（Reframing）降低损失厌恶；Pin 机制揭示“看似贴心实则锁死注意力”的双刃剑效应。 | ① **把球探速判改成带风险加注/止损的 20 秒微博弈**：如第 1–2 题答对后可选择“见好就收领 1 包”或“Snap 挑战第 3 题硬核加赛（赢拿主题包，输保底粉尘）”，立刻消灭盲点 A/A/A 漏洞并注入真实决策张力！<br>② **去暗黑化的单槽心愿 Pin**：允许在补给站 Pin 住 1 个想攒资源再领的卡包，但**不冻结其余 5 个货架槽位刷新**。 |
| **Hearthstone（炉石传说）** | ① **拖拽入槽仪式**：手动把卡包拖进发光凹槽，建立动作归属感。<br>② **悬停预兆光晕（Hover Glow Foreshadowing）**：5 张牌背扣置，只有当玩家将指针悬停其上时，边沿才显现蓝（Rare）/紫（Epic）/橙（Legendary）光晕，玩家自主决定翻牌顺序（可把橙卡留到最后压轴！），翻开瞬间叠加旅店老板语音爆发。 | 动作-反馈耦合（Motor-Feedback Coupling）放大主体感；信息揭露由玩家主动探查触发而非系统强塞，创造“自编自导压轴顺序”的微观叙事权。 | **直接修复 OW Cards 卡背剧透缺陷**：移除未翻卡背上的明文 `{rarity} 信号` 徽章；改为默认匿名暗箔卡背，仅在玩家**悬停/按住边缘刮擦**时透出微妙的稀有度色温脉冲，把“留着金/虹卡最后翻”的导演权还给玩家！ |
| **实体球星卡 Hobby Box Break** | ① **Filler-to-Killer Hit 节奏**：每盒内置明确保底 Hit 分布，拆盒师先快速过基础卡建立基准，再放慢节奏进入高光卡。<br>② **慢推（Slow Roll）多阶线索揭晓**：用遮挡卡逐毫米推开卡面，观众依次从**边框折光 → 队色/队标 → 位置/赛季 → 选手姓名**逐层猜人，将单点揭晓拉长成 3–8 秒的推理高潮；冷盒（Dud）靠叙事复盘缓冲落差。 | 信息缺口逐层收窄（Progressive Information Gap）维持预期兴奋；社区/叙事仪式为低概率结果提供情感缓冲。 | **为 OW SSR/UR 定制“3 阶慢推线索揭晓”**：高稀有度卡翻面时可选择 0.8s 渐进揭露（① 纪元+赛区+队色几何底纹 → ② 位置+招牌英雄 → ③ 选手 ID 与 OVR 爆裂揭晓），让 OW 粉丝在揭晓前 1 秒脑内抢答“这是不是 LIP / Proper / Leave？”，把抽卡变成电竞记忆共鸣！ |

### 2.2 行为设计与伦理反思框架：界定“好上头”与“暗黑模式” `[文献实证]`

要实现“零氪、透明研究且真正令人欲罢不能”，必须打通**行为发生学（为何会动）**与**游戏伦理学（是否值得动）**两套学术坐标：

1. **行为发生引擎（描述“行为如何被触发与循环”）**：
   - **Fogg Behavior Model**（Fogg, 2009, *Persuasive '09*, DOI: `10.1145/1541948.1541999`）：$B = M \times A \times P$（2009 年原版为 `B=MAT`，Trigger 于约 2017 年更名为 Prompt）。核心洞见：**提高 Ability（降低无意义交互摩擦，如少切页、一键衔接）往往比强行拉高外部刺激（Motivation）更健康且有效**；Prompt 必须在动机与能力同时在线时才出现（例如刚满 100% 充能的 `SUMMARY` 节点，而不是蓄力中剧透）。
   - **Hook Model**（Eyal, 2014, *Hooked*）：`Trigger → Action → Variable Reward (Tribe / Hunt / Self) → Investment`。OW Cards 当前 80% 的循环压在 **Hunt（随机出货）**，**Self（电竞识人、5v5 组队化学反应、自我行为洞察）** 占比太低，且 **Investment（图鉴收藏、梦之队、心愿单）** 没能转化为下一次开包的明确内在 Trigger。

2. **伦理与反思刹车（界定“哪些留存手段不可碰、哪些值得追求”）**：
   - **Dark Patterns in the Design of Games**（Zagal, Björk & Lewis, 2013, *FDG '13*, pp. 39–46）：将暗黑模式定义为设计者有意使用、以违背玩家最佳利益与充分知情同意为代价制造负面体验的机制，尤其警示两类**时间暗黑模式（Temporal Dark Patterns）**：
     - ***Grinding（机械刷量）***：用重复无趣的机械操作取代技巧与探索（OW Cards 当前 0 冷却盲点速判正踩在此红线边缘）；
     - ***Playing by Appointment（定时打卡）***：用短封顶计时器、限时消失或连续签到惩罚强迫玩家按系统时钟安排现实生活（OW Cards 当前 32 分钟封顶的 8 分钟补给站带有此痕迹）。
   - **Eudaimonic Design & Intrinsic Skill Atoms**（Deterding, 2014, *Rethinking Gamification*; Deterding, 2015, *Human–Computer Interaction*）：反对把外在点数/徽章/强迫节律硬贴在界面上，主张设计**内在技能原子（Intrinsic Skill Atoms）**——让核心行动本身包含清晰的挑战、即时的能力反馈与不断精进的掌握感，服务于人类繁荣（Eudaimonia）而非指标驯化。
   - **Hedonic vs. Eudaimonic 体验二分**（Oliver, Bowman, Woolley, Rogers, Sherrick & Chung, 2016, *Psychology of Popular Media Culture*, 5(4), 390–405, DOI: `10.1037/ppm0000066`；Mekler & Hornbæk, 2016, *CHI '16* Best Paper）：**享乐快感（Hedonic）** 来自玩法节奏、自主感与胜任感（“好玩、爽快”）；**意义实现（Eudaimonic）** 来自欣赏、洞察、联结与自我反思（“值得回味、认识了自己或热爱过的电竞历史”）。顶级零氪作品集应当**以健康享乐为入口、以意义与自我洞察为落点**。
   - **Reflective Game Design & Ethical Gameplay**（Khaled, 2018, *Questions Over Answers*, Springer；Sicart, 2009, *The Ethics of Computer Games* & 2013, *Beyond Choices*, MIT Press）：玩家是有反思能力的道德主体而非被动实验鼠。Khaled 提出的 *"Questions over answers, reflection over immersion"* 为 OW Cards 提供了独一无二的产品定位：**前期给予流畅的具身开包与策略心流，在关键节点（如第 22 包揭秘卡、120 包科普）用克制的“反思性打断”邀请玩家审视自己的抽卡节奏、目标梯度敏感度与随机性认知**。

#### 《OW Cards “健康上头（Good Pull）” vs “剥削性暗黑模式（Dark Pattern）” 判定矩阵》 `[伦理边界]`

| 机制维度 | 健康愉悦的“好上头”（Eudaimonic / Intrinsic Pull） | 应坚决避开的暗黑模式（Dark Patterns） | OW Cards 现状核查与纠偏方向 |
|---|---|---|---|
| **开包悬念与惊喜** | 诚实概率下的悬停预兆、玩家控速的慢推线索揭晓、真实高货的 18% 正向过载逆转 | 虚假近失（转盘差 1 像素擦过 UR）、暗改新手/回归掉率、先剧透后演戏 | 已有诚实概率底座；需立刻清除 UR 问卷剧透与卡背明文剧透 |
| **等待与刷新机制** | 分段衰减离线银行（*HSR*）、休息奖励重框（*WoW Rested XP*）、把等待转化为跳过换 Tag 的主动策略（*Balatro*） | 32 分钟即溢出停摆迫使频繁回看（*Playing by Appointment*）、过期没收奖励、Pin 住 1 格冻结全商店制造焦虑 | 需重构 8 分钟/4 叠补给站，引入休整池与蓄势跳过策略 |
| **空包微循环** | 具真实技巧梯度与风险-回报选择的短挑战（*Marvel Snap* 加注/撤退 + Deterding 技能原子），有自然节拍收束 | 0 冷却、全错也能无限刷包的机械点击器（*Grinding*） | 需为速判增加真实技巧门槛（藏稀有度、加阶梯加注与收束阀） |
| **稀缺与收藏驱动** | 历史王朝叙事、5v5/6v6 战术化学反应、清晰可控的定向合成与 100% 透明池深（含显眼标注 `cap_ssr`） | 隐瞒卡池无 UR（幽灵概率）、无上限纯随机沉没成本、强迫社交拉新 | 池深逻辑优秀；需把 `cap_ssr` 警示前置到补给货架，打通梦之队缺口推荐 |
| **自我觉察与停手权** | 无压停手按钮、单局 120 包科普（Khaled 反思打断）、准确数学期望的心理画像揭秘卡 | 羞辱式取消文案、隐藏退出键、用有偏数据夸大“手气极佳”诱发继续抽 | 需修复 120 包按单局判定、修正 Z-Score 纳入真实保底概率 |

### 2.3 跨界刷新、再生与“等待策略化”的 5 类范式图谱 `[产品实证 + 设计推演]`

针对方向一最核心的**“刷新/等待时间怎么设计才能不烦人、不逼肝、又有回访期待”**，提炼五类经市场验证的跨界机制并给出 OW Cards 映射：

| 范式类别 | 跨界标杆与真实参数 `[产品实证]` | 心理机制 | OW Cards 可落地变体 `[设计推演]` |
|---|---|---|---|
| **1. 分段衰减溢出银行** *(Tiered Overflow Bank)* | **Honkai: Star Rail**：主槽 6 min/点（上限 300 = 30h）；满槽后以 **1/3 速率（18 min/点）** 自动存入最高 2,400 点后备体力银行（可存约 30 天）。<br>**World of Warcraft**：将「连续游玩疲劳惩罚（-50% XP）」重框为数值等价的「旅馆离线积累 **Rested XP（200% XP）**」，玩家评价从愤怒反转为称赞。 | 消除满槽溢出的损失厌恶与定时打卡负罪感，将“离开休息”重构为“在银行里赚取休整红利（Relief & Positive Framing）”。 | **双层补给蓄水池**：活跃槽（如每 5–8 分钟蓄 1 叠，上限 4 叠）满后**不停止计时**，按 1/3 速率自动溢出至「休整丰收库」（最高存 12 叠 ≈ 离线 48 小时）。离开几小时或隔夜回来有温和的“休整迎宾丰收包”，绝不逼用户每半小时盯一次网页。 |
| **2. 时间压缩与可储蓄沙漏** *(Bankable Time Compression)* | **Pokémon TCG Pocket**：12h 体力 + 沙漏（1 沙漏 = 减 1h），微任务稳定产沙漏按需使用。<br>**Genshin Impact**：浓缩树脂把 2 次副本压缩为 1 次双倍结算。 | 给玩家**时间预算自主权（Autonomy）**：忙时浓缩省时间，闲时慢慢品味；将抽象倒计时转化为可积攒、可主动触发的实体资产。 | **充能沙漏 + 浓缩补给**：球探速判高分/完成羁绊里程碑产出「补给沙漏」（立减 4 分钟或存起来凑整）；允许在补给站把 **2 叠普通 6 选 2 浓缩为 1 次「高阶精选 6 选 2」**（货架必含精英包或自选时代包），兼顾短平快与深度玩家。 |
| **3. 蓄势跳过与复利等待** *(Strategic Waiting: Skip-for-Tag & Interest)* | **Balatro**：主动跳过盲注放弃当前收益，换取高价值 Tag；留钱吃利息（$25 得 +$5/轮）。<br>**Teamfight Tactics**：每 10 金吃 +1 利息（上限 50 金），在“忍住不刷吃复利”与“立刻搜牌止血”之间博弈。 | **将等待本身变成核心玩法**：不立刻消费不再是“被系统卡脖子”，而是“我为了更高回报主动选择忍一轮”的高胜任感决策。 | **补给站“蓄势升阶（Hold & Boost）”**：拥有 1 叠补给时，除了直接 6 选 2，还可点 **「蓄势跳轮」**——消耗本轮等待时间但不领包，为下一轮货架叠加 **1 枚战术 Tag**（如「精英空投：货架必现精英包」「广角视野：免费 6 选 3」「赛区定轨：锁定你梦之队缺口赛区」）。 |
| **4. 异步庭院与无惩罚期待** *(Asynchronous Delight)* | **Neko Atsume**：放置道具→关闭页面→后台异步来访→回访收获惊喜与纪念品；无饿死/腐烂惩罚，空碗也留有“发生过故事”的痕迹。 | “薛定谔的庭院”式的低压力悬念（Low-Stakes Curiosity），不要求前台在线挂机，创造愉悦的自发回访理由。 | **球探异步派遣（Scouting Dispatch）**：玩家选派 1–3 名已拥有选手（如派 KR 选手去寻访 APEX/OWL 档案），选择 15 分钟 / 1 小时 / 4 小时档位，离线或继续抽卡期间自动推进，回来打开是一份带选手彩蛋简报的补给包裹（绝不因超时未领而过期作废）。 |
| **5. 主动刷新与阶梯节流阀** *(Escalating Active Refresh)* | **Balatro** 商店刷新 `$5→$6→$7` 阶梯递增（可被 D6 Tag 重置）；**Marvel Snap** 3 分钟高频对局配合自由撤退。 | 既满足“当下还想再试一次”的主动控制感，又通过透明的边际成本曲线自然诱导玩家在合适节点收手换节奏，防 Grinding 疲惫。 | **补给货架主动重随 + 速判动态节拍**：每轮补给提供 1 次低尘（如 40 粉尘）主动换货架，之后阶梯涨价（40→80→140）；球探速判改为**「基础挑战 + 可选 Snap 加注」**，前 N 局享全额包奖励，连打后转为高难高誉榜或提示切换回开包/编队，保护主循环稀缺感与心流呼吸。 |

---

## 第三部分：面向方向一重设计的 5 项高杠杆提案（基线病灶 × 跨界解方映射）

> 以下提案均严格限定在 **方向一（交互逻辑、游戏机制、节奏与刷新时间）**，保持 100% 零氪、不暗改单卡概率与透明实验红线，供小队综合简报与用户共同拍板：

1. **修复「悬念与高潮链路」：去剧透 × 悬停探查 × 3 阶慢推 × 独立高潮停留** `[代码病灶 #1 + Hearthstone + Hobby Box Break]`
   - **立改项**：将 `ur_excitement` 微问卷推迟至 `SUMMARY` 阶段或关闭高光聚焦后触发；移除未翻卡背上的明文 `{rarity} 信号` 文本，改为默认匿名暗箔、**悬停/按住时浮现微光预兆**；在 `REVEALING` 翻开最后一张高亮卡后**不再同步跳转 `SUMMARY`**，而是停留于单卡高光展示态，由玩家点击「进入结算 / 下一包」自主收束；修正 `overloadReversal` 扫描全部 `highlightIndices` 中的最高稀有度卡。
   - **升级选项**：为 `SSR / UR` 提供可选的 **0.8s 三阶慢推揭晓**（队色时代底纹 → 位置与招牌英雄 → 选手 ID 揭晓），把开包体验从“看字母等级”升级为“电竞识人猜谜”。

2. **重构「8 分钟补给刷新」：双层休整银行 × 蓄势跳轮换 Tag × 闭环一键拆包** `[代码病灶 #2,#7 + HSR + WoW + Balatro]`
   - **机制重构**：用「活跃补给槽 + 1/3 速率休整丰收池（可存 24–48 小时）」替代当前 32 分钟即封顶的死槽，将“短倒计时打卡”重框为“休息也有丰收”；保留 6 选 2（前置标注 `cap_ssr` 等池深信息），新增 **「蓄势跳轮」**（跳过本轮换下轮精英/6 选 3/梦之队缺口 Tag）与单槽非阻塞 Pin；领完 2 包后就地提供 **「直接拆开刚领卡包」** CTA，打通 `/supply → /` 断层。
   - **可选扩展**：加入轻量 **「球探异步派遣」**（*Neko Atsume* 范式），让已收藏卡在离线/间隙中产出叙事型补给，增强 Investment → Trigger 回流。

3. **重塑「球探速判」与「终极选秀」：封堵刷包漏洞 × Snap 风险博弈 × 真实胜任感** `[代码病灶 #3,#4 + Marvel Snap + Deterding 技能原子]`
   - **速判重做**：① 隐藏题面卡片的 `rarity` 标签，恢复真实的电竞数据判断；② 将 3 题静默答题改为 **2 题热身 + 第 3 题可选「Snap 加注」**（保底收益仅奖励认真作答或完成第 1–2 题基本判断，答对 2 题后可选择“稳收 1 基础包”或“加注挑战高难 6 维/夺冠阵容题，胜得自选主题包/沙漏，负得粉尘”），并加轻量软节拍（如每题温和进度条、短连刷后转为练习/沙漏充能，杜绝盲点 A/A/A 的 *Grinding*）；③ 空包时再高亮浮现，满包时收纳为次级入口，避免干扰开包台焦点。
   - **选秀修复**：将 `ultDraft` 持久化进 `CommittedState`（“暂缓选择”只隐藏弹层、**再次打开仍是同一组 3 张卡**，彻底封堵无限重随 UR 漏洞），并允许在 `SUMMARY` 充能满 100% 时一键衔接释放 `Q`。

4. **修复「实验指标与反思揭秘」：让数据洁净、画像可信、仪式不流失** `[代码病灶 #5,#6 + Khaled Reflective Design]`
   - **测量纠偏**：① `pack_open_complete` 改为在进入 `SUMMARY`（或 `exitOnRouteLeave`）时落盘上报，真实记录 `skipped` 与纯翻卡决策耗时；② 新增 `decision_inter_pull_ms`（从上一次进 `SUMMARY` 或 `IDLE` 到下一次起手撕包的纯间隔），剥离蓄力演出时长污染；③ `DrawnCardRecord` 携带真实 `usedProbabilities`，让本地欧气 Z-Score 真正扣除新手赠礼与软硬保底后的期望值；④ 120 包冷静提示改回绑定 `fsm.showCalmReminder`（单局会话阈值）；⑤ 统一遥测文案与代码常量（15 条 / 15s）、补齐 `toggleSmartSuspense` UI 入口。
   - **物理仪式保全**：在 `SUMMARY` 的「再拆」与多开场景保留轻量滑撕/一键撕过渡，不强迫连开用户沦为纯按钮点击。

5. **打通「收集投资 → 下一轮开包」的内在动机闭环** `[代码病灶 #8 + Eyal Investment + Balatro 级联反馈]`
   - 将 **Lv.8 心愿定轨** 从空壳做成真实可玩的“心愿目标卡”（非暗改掉率，而是动态高亮该卡所在最优主题包、补给站出现时标星提醒、梦之队缺口联动推荐），并把 **梦之队化学反应点亮** 升级为 *Balatro* 式的分步级联反馈，让玩家的每一次抽卡、补给挑选与阵容编排围绕清晰的内在目标彼此咬合。

---

## 参考文献与核验来源 `[文献实证]`

1. **Fogg, B. J. (2009).** A behavior model for persuasive design. In *Proceedings of the 4th International Conference on Persuasive Technology (Persuasive '09)*, Article 40, 1–7. ACM. `https://doi.org/10.1145/1541948.1541999` *(2009 原版 B=MAT，后术语演化为 B=MAP)*
2. **Eyal, N. (2014).** *Hooked: How to Build Habit-Forming Products*. Portfolio/Penguin.
3. **Zagal, J. P., Björk, S., & Lewis, C. (2013).** Dark patterns in the design of games. In *Proceedings of the 8th International Conference on the Foundations of Digital Games (FDG '13)*, 39–46.
4. **Deterding, S. (2014).** Eudaimonic design, or: Six invitations to rethink gamification. In M. Fuchs, S. Fizek, P. Ruffino, & N. Schrape (Eds.), *Rethinking Gamification* (pp. 305–331). meson press.
5. **Deterding, S. (2015).** The lens of intrinsic skill atoms: A method for gameful design. *Human–Computer Interaction*, 30(3–4), 294–335.
6. **Oliver, M. B., Bowman, N. D., Woolley, J. K., Rogers, R., Sherrick, B. I., & Chung, M.-Y. (2016).** Video games as meaningful entertainment experiences. *Psychology of Popular Media Culture*, 5(4), 390–405. `https://doi.org/10.1037/ppm0000066`
7. **Mekler, E. D., & Hornbæk, K. (2016).** Momentary pleasure or lasting meaning? Distinguishing eudaimonic and hedonic user experiences. In *Proceedings of the 2016 CHI Conference on Human Factors in Computing Systems (CHI '16)*, 4509–4520. ACM. *(CHI '16 Best Paper)*
8. **Khaled, R. (2018).** Questions over answers: Reflective game design. In D. Cermak-Sassenrath (Ed.), *Playful Disruption of Digital Media* (pp. 3–27). Springer.
9. **Sicart, M. (2009).** *The Ethics of Computer Games*. MIT Press. / **Sicart, M. (2013).** *Beyond Choices: The Design of Ethical Gameplay*. MIT Press.
10. **产品机制核验**：*Pokémon TCG Pocket*（12h Pack/Wonder Stamina、2-Pack Cap、Hourglasses、服务器预决定轮盘与 Wonder Pick 1–4 体力梯度）；*Balatro*（Chips×Mult×XMult 级联结算、递增音高与 Retrigger、Skip Blind Tags、$25 利息封顶与 $5+$1 阶梯刷新）；*Marvel Snap*（6 回合 ~3 分钟同步出牌、1–8 魔方加注与战略撤退、8h Token Shop 与 Pin 机制）；*Hearthstone*（拖拽入槽、悬停稀有度光晕与旅店老板语音）；实体 *Hobby Box Break*（Hit 节奏与 Slow Roll）；*Honkai: Star Rail*（Reserved Trailblaze Power 1/3 速率溢出银行）；*Genshin Impact*（Condensed Resin 时间压缩）；*World of Warcraft*（Fatigue → Rested XP 心理重框）；*Teamfight Tactics*（利息与搜牌节奏博弈）；*Neko Atsume*（无惩罚异步等待）。
