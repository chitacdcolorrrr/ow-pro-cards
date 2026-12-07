# OW Cards 方向二研究报告 04：现役代码视觉取证审计、跨界视觉标杆解构与性能/无障碍工程核查

> **研究定位**：OW Cards「方向二：视觉心理学深度研究」蜂群之**代码取证、标杆拆解与工程兜底报告**  
> **审计基线**：上游锁定的 [`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（`LOCKED v1.0`，重点 §2 与 §4.1 `S1–S8`）、[`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（重点 §1、§4.3–§4.4、§5.2）、[`apex-critique.md`](../../reference/apex-critique.md) 与现役 `apps/web/` 源码及 `apps/web/dist/client/` 实机产物。  
> **证据标注体系**：全文严格区分 `[代码实证]`、`[标杆与技术实证]`、`[设计推演]`、`[性能与合规红线]` 四类标签；所有代码缺陷均带精确 `file:line` 索引，所有色板对比度与构建体积均为只读脚本实测值。

---

## 核心审计结论（Executive Summary）

1. **现役代码已稳住工程骨架，但在“收藏质感”与“方向一 `S1–S8` 心理学契约”上存在 `8 项 P0 + 13 项 P1 + 8 项 P2`（共 29 项）明确视觉/无障碍缺口** `[代码实证]`：
   - **直接违背方向一 `FORBIDDEN` 红线（6 处 P0）**：未翻卡背明文印 `{rarity} 信号` 且读屏剧透（`PackRevealAndLoops.svelte:261-272`）；蓄力框直接泄露整批最高稀有度色且 UR 误用纯黑阴影 `#0F172A`（`PackStage.svelte:588-599`、`format.ts:61`）；`ur_excitement` 评分横幅在 `ANTICIPATING` 阶段就置位弹顶抢焦（`store.svelte.ts:612-617`、`App.svelte:207-233`）；主开包台空包态直接暴露 `MM:SS` 读秒倒计时（`PackStage.svelte:66-77, 369-371`）；球探速判题面直亮 `{item.card.rarity}` 剧透答案且答错整卡变红（`PackRevealAndLoops.svelte:162-163, 172-174`）；全重复 N/R 卡沿用与 `NEW! SR+` 同构卡片模板未做静音哑光账本化（`PackRevealAndLoops.svelte:234-249, 333-349`）。
   - **三处极易被肉眼漏查的微观视觉/无障碍硬伤**：① **24 套 SVG 比例塌缩**——全部图案生成为 `viewBox="0 0 300 420"`（5:7 竖卡）且缺 `preserveAspectRatio="xMidYMid slice"`，却塞进无竖比约束的扁矩形 `CardFace.svelte:46-64`，导致图案被压在卡片中央 ~35% 窄带、四角定位线悬空；② **透明度量化碾平**——`scripts/generate-svg-patterns.mjs:21` 的 `toFixed(1)` 把多套图案的透明度梯度全部碾平成单一 `0.1 / 0.2`；③ **非文本对比度与键盘焦点隐形失格**——UR 进度条 `.ur-prism-bg` 在 `#EAE5DA` 槽底仅 **`1.08–1.13:1`**、SSR 进度条仅 **`2.54:1`**（均低于 WCAG 2.2 SC 1.4.11 `3.0:1`），`HonorsView.svelte:146-148` 两枚羁绊徽标（`LDN` `4.10:1`、`CDH` `3.19:1`）低于 AA `4.5:1`，`CardDetailModal.svelte:199` 的 `outline-none` 干掉了 6 个雷达交互扇区的键盘焦点环，全站 81 个 `<button>` 中仅 14 处挂载 `.hit-target`（覆盖率 **17.3%**），`ModalShell.svelte` 缺失背景 `inert`。
2. **首屏性能预算实测极其健康，但内部子预算呈“两紧两宽”结构** `[性能与合规红线]`：
   - 实测当前首屏阻塞总计仅 **`84.55 KB br`**（距 `≤150 KB br` 尚余 **`65.45 KB br`**）。
   - **两宽（升级金矿）**：24 套 SVG 仅用 **`4.63 KB br`** / `18 KB br`（**74.3% 闲置**，且随 `CardFace` 懒加载不占首屏！）；首屏 CSS 仅 **`6.98 KB br`** / `15 KB br`（余 `8.02 KB br`）。
   - **两紧（严防爆仓）**：首屏入口 JS 已达 **`57.30 KB br`** / `65 KB br`（仅余 **`7.70 KB br`**）；`catalog-v1.json` 已达 **`19.48 KB br`** / `20 KB br`（仅余 **`0.52 KB br`**）；另 `public/fonts/` 尚未部署自托管 WOFF2（若未做 ASCII 子集裁剪直接引入 4 个完整拉丁字重约需 ~84 KB，会爆 `≤32 KB` 预算 **2.6×**）。
3. **3 个最高性价比跨界可迁移标杆与工程红线** `[标杆与技术实证]` `[设计推演]`：
   - **标杆 1（Swiss/Braun × Topps Chrome/Prizm 压纹与开窗折光）**：以 5:7 建筑网格骨架 + 局部开窗可控折射 + 工业冲压编号（`ED. 014/336`）彻底消灭无肖像空洞感与“SaaS 列表卡片感”；
   - **标杆 2（Marvel Snap 无立绘纯 SVG 4 层几何破框景深）**：无需人物插画，仅靠 24 套升级 SVG 分层（`Z0` 纸底网格 / `Z1` 队色战术纹样 / `Z2` 局部破框超大几何队徽与位置标 / `Z3` 前景 OVR·选手 ID·六维微缩条）即可在零侵权下实现高辨识立体层次；
   - **标杆 3（Pokémon TCG Pocket 划撕触感 + Hearthstone 悬停微光 + Balatro 级联聚光）**：单卡聚焦用 `transform: translate3d/rotateX/Y` 驱动预渲染箔光层（严格单卡限域 + `isolation: isolate`），**严禁**对 `box-shadow`/`background-position`/`width` 做逐帧动画、**严禁**在 48 卡图鉴网格上常驻 `mix-blend-mode` 或 `will-change`、**严禁**使用实时 SVG `feTurbulence` 或让高频动效穿过 `backdrop-blur` 容器。

---

## 第一章：现役前端代码视觉取证与 `S1–S8` 差距审计

### 1.1 主屏视觉拥挤度、实体箔包与卡面质感深层取证 `[代码实证]`

#### （1）主开包台焦点分散（`PackStage.svelte`）
- **同屏 6–7 块信息平铺竞争**：在 `IDLE` 态下，左侧/顶部为箔包（`PackStage.svelte:213-299`），右侧/底部同时平铺 **4 个等权白底圆角卡片容器**：① 主拆包按钮 + 空包引导卡（`304-395`）、② 双轨保底卡片（`398-497`）、③ 终极充能 + 15 秒球探速判双栏卡片（`500-552`）、④ 10 卡包横滚仓库（`555-582`）。若叠加顶部 `debriefUnlockBanner`（`154-184`）、`showCalmReminder`（`187-200`）与 `App.svelte:207-233` 的 `ur_excitement` 横幅，主屏同时出现 **7 个同级容器**。
- **状态无收束**：库存充裕（`>0`）时，15 秒球探速判卡片依然占据右栏一半宽度（`PackStage.svelte:533-550`），10 个含 `库存 0` 的灰色卡包全部展开在底部（`560-581`），完全未按方向一 `S1` 要求实现“充裕态 / 接近保底态 / Ult 满格态 / 空包态”的视觉重心收束。

#### （2）实体卡包视觉单薄与物理反馈缺失（`PackStage.svelte:214-298`、`app.css:96-114`）
- **10 种卡包零视觉区分**：`ow-core`、5 赛区包、3 位置包与 `ow-elite` 全部共用同一套 `.foil-pack-surface` 深灰渐变（`app.css:96-104`），无赛区/位置色带、无专属几何封绘、无热封锯齿/褶皱高光，`ow-elite` 与基础包在 2 米外视觉完全雷同。
- **无形变假撕口 & 横屏越界 Bug**：拖拽过程（`PackStage.svelte:220-260`）无箔袋拉伸/撕口剥离形变，仅靠 `div` 宽度过渡（`transition-[width]`, L242）和硬编码滑块位移 `translateX(${Math.round(fsm.tearProgress * 155)}px)`（L248）。在横屏 `@media (max-height: 500px)` 下，`.pack-foil-card` 被锁为 `max-width: 210px !important`（`app.css:196-199`），扣除 `p-4`（32px）与滑轨内距后实际轨道净宽约 `160px`，滑块本身宽 `28px`（`w-7`）再加 `155px` 位移 = `183px`，**拖拽超过 ~85% 时滑块箭头直接冲出滑轨右缘被 `overflow-hidden` 裁切**。
- **池深徽标截断失义**：`PackStage.svelte:284-289` 用 `UR_POLICY_DESC[resolvedOdds.urPoolPolicy].tag.split(" ")[0]` 渲染卡包右下角标签，对照 `format.ts:114-125`，三个策略分别被截成无语义碎片——`完整独立` / **`公开`**（`fifty_fifty_standard` 只剩“公开”二字！）/ `SSR`（完全看不出是封顶冻结 UR 保底！）。

#### （3）卡面视觉质感现状：三项隐蔽代码级结构缺陷（`CardFace.svelte`、`card-patterns.ts`、`scripts/generate-svg-patterns.mjs`）
1. **缺陷 A — 24 套 SVG 比例塌缩导致图案居中缩水 65%**：
   - `scripts/generate-svg-patterns.mjs:24` 将 24 套图案全部封装在 `viewBox="0 0 300 420"`（标准 5:7 竖卡比例 `0.714`）中，且未声明 `preserveAspectRatio="xMidYMid slice"`（默认 `xMidYMid meet`）。
   - 然而 `CardFace.svelte:46-50` 没有给卡面设 `aspect-[5/7]` 或竖向卡片骨架，而是一个由 3 行文本撑开的**横向扁矩形按钮**（实测约 `280–320px × 126–142px`，宽高比约 `2.2:1`）。
   - 在 `app.css:281-285`（`.static-svg-host > svg { width: 100%; height: 100%; }`）与 `CardFace.svelte:60-64`（`absolute inset-0`）作用下，300×420 SVG 按高度缩放至 `~135px`，**渲染宽度仅 `96px`（占卡片宽度的 ~32%），左右留下 ~68% 纯白空边**；连每套图案共用 `CORNERS` 建筑定位角标（`generate-svg-patterns.mjs:28-29`，坐标 `x=12` 与 `x=288`）都被挤在卡片中间三分之一处悬空漂浮，彻底破坏建筑制图秩序。
2. **缺陷 B — `toFixed(1)` 透明度量化碾平图案层次**：
   - `scripts/generate-svg-patterns.mjs:21` 定义 `const r = (n) => Number(n.toFixed(1));`。在 `topo-arc`（L42：`0.06 + (i % 3) * 0.04`）、`citadel-shield`（L331：`0.18 - i * 0.02`）与 `vortex-arcs`（L443：`0.18 - i * 0.015`）中，本意设计的精细透明度节奏全部被 `toFixed(1)` 粗暴四舍五入。实证可见 `card-patterns.ts:19` 中 9 个同心圆的 `stroke-opacity` **全部变成死板的 `"0.1"`**；`card-patterns.ts:103, 139` 仅剩两档 `0.2 / 0.1`。
3. **缺陷 C — 无肖像下的视觉空洞感与 UR/SR 辨识度反转**：
   - 24 套 SVG 中 22 套仅有 `0.08–0.22` 超浅细描边（仅 `prism-facets` `card-patterns.ts:61` 与 `monolith-grid` `157` 带 `0.05–0.07` 微填充），叠加 `CardFace.svelte:66-158` 仅展示 OVR 数字、`36×36px` 细线队徽（L111-124）、选手名与单行页脚（缺招牌英雄、缺六维微缩条、缺收藏编号、缺稀有度材质分层），导致高稀有度卡与 N 卡几乎仅有“2px 边框颜色不同”，缺乏实体球星卡的视觉主锚（Hero Anchor）。
   - **UR 视觉冲击力反低于 SR/SSR**：`format.ts:57-65` 虽通过深墨 `#0F172A` + `.ur-prism-bg`（`#CFFAFE → #FEF3C7 → #FAE8FF`，`app.css:86-89`）成功消除了原站 SR/UR 紫撞色，但淡彩马卡龙梯度在白底卡面顶条（`CardFace.svelte:54`）与暖灰底槽（`PackStage.svelte:449, 489`）上缺乏明度锚定，实测对比度仅 **`1.08–1.18:1`**；更致命的是 `format.ts:61` 将 `UR.borderColor` 设为 `#0F172A`，致使 `PackStage.svelte:599` 蓄力光晕 `box-shadow: 0 0 36px #0F172A44` 在抽出殿堂 UR 时反而散发出一圈**暗沉黑灰阴影**，震撼感远不如 SR 紫光（`#9333EA`）与 SSR 琥珀金光（`#D97706`）。

---

### 1.2 方向一 `S1–S8` 视觉硬约束逐项对照审计表 `[代码实证]`

| 视觉表面 | 现役代码精确位置 | 方向一 `MUST` 达成度 | 直接违背 `FORBIDDEN` 红线的证据 |
|---|---|---|---|
| **S1. 主开包台与实体箔包** | `PackStage.svelte:114-120, 214-298, 304-582, 588-599`<br>`store.svelte.ts:1072-1079` | **低（~25%）**：仅具备基础拖拽滑轨与双栏骨架；缺形变褶皱、缺状态驱动重心收缩、缺 `smartSuspenseProtect` UI 开关（仅 `store.svelte.ts:1072` 有孤立方法）、`fifty_fifty_standard` 被截断为“公开”。 | 🔴 **违背红线**：`PackStage.svelte:588-599` 在 `ANTICIPATING` 蓄力框直接以 `RARITY_META[batch.maxRarity].borderColor` 渲染边框与发光阴影，提前剧透整批最高稀有度（且 `114-120` 仍为 `45%` 旧锁破阈值与宽回弹区）。 |
| **S2. 匿名卡背、悬停微光与效价分层翻卡** | `PackRevealAndLoops.svelte:197-284, 333-349`<br>`store.svelte.ts:638` | **极低（~10%）**：缺统一匿名卡背、缺悬停/长按 `≥120ms` 边缘微光、缺全重复 N/R `120ms` 静默账本坍缩与细粒度标签、缺 SSR/UR `800ms` 3 阶慢推。 | 🔴 **双重违背红线**：① `PackRevealAndLoops.svelte:261-272` 在未翻卡背直接印明文 **`{rec.card.rarity} 信号`**、透出稀有度色边框并在 `aria-label` 向读屏剧透稀有度（叠加 `store.svelte.ts:638` `enterRevealing()` 抢播最高和弦）；② 重复 N/R 与 `NEW! SR+` 共用同构 `CardFace` 模板（`234-249, 335-347`），未做反软 LDW 视觉区隔。 |
| **S3. 独立高潮停留帧 & 1 秒神圣化条** | `packages/core/src/fsm.ts:286-303`<br>`App.svelte:207-233`<br>`store.svelte.ts:612-617`<br>`PackRevealAndLoops.svelte:285-350` | **0%**：翻开末张高光卡同 tick 跳 `SUMMARY` 吞帧；无 `CLIMAX_HOLD` 独占舞台；无 `NEW SSR/UR` 1 秒神圣化条；`SUMMARY` 底部无「本局多元光谱」行。 | 🔴 **违背红线**：`store.svelte.ts:612-617` 在 `ANTICIPATING` 瞬间就设置 `pendingSurveyPrompt = "ur_excitement"`，`App.svelte:207-233` 立即在顶部弹出棱镜虹彩评分条，翻卡前就剧透 UR 并强夺焦点。 |
| **S4. 补给站隐钟液位、货架与休整丰收池** | `PackStage.svelte:66-77, 367-373`<br>`SupplyView.svelte:84-86, 136-143, 178-232` | **极低（~15%）**：仍写旧的 `每 8 分钟` 周期；无主屏隐钟 4/6 格能源液位与 Active CDR 前冲动效；6 格货架缺单行集合语义微标、缺 `cap_ssr` 前置警示胶囊、缺 1 格留门锁钉扣、缺休整丰收池视觉层、领包后仅显示静态 `本轮已领取 ✓`（`SupplyView.svelte:201-203`）缺原地拆包 CTA。 | 🔴 **违背红线**：`PackStage.svelte:66-77, 369-371` 在主开包台用 1 秒定时器暴露 `formatCountdownMs(msUntilNextSupply)`（`MM:SS` 精确读秒）。 |
| **S5. 球探速判 3 层渐进线索卡** | `PackRevealAndLoops.svelte:122-194` | **极低（~10%）**：现役仍是 2 选 1 OVR/单维明牌竞猜；缺 `0s/+2.5s/+5s` 3 层渐进解密档案、缺 4 选 1 国籍/位置锚、缺 `800ms` 审题节拍门禁、缺 1s 战史条与一键心愿按钮、缺 Soft PR 三段徽标。 | 🔴 **双重违背红线**：① `PackRevealAndLoops.svelte:172-174` 直接在题面印出 **`{item.card.rarity}`** 剧透答案；② `162-163` 答错时整卡刷成刺眼警示红框粉底 `border-[#BE123C] bg-[#FFF1F2]`。 |
| **S6. 保底轨、中继点与复位跨轨接力** | `PackStage.svelte:398-497`<br>`RatesModal.svelte:114-123` | **中（~45%）**：`Exp 2` 三臂等高骨架与 `A_opaque` 防泄露已就位；但缺 25 抽中继刻度、缺 35/100 软保底启动线、缺实算实时概率跃迁微标（L432 仅写静态 `+2.5%/张`）、缺 150 抽硬保底主题锁图标、缺复位 `0–3` 包跨轨接力与 `D_dynamic_small_area`。 | ✅ 现役 `A_opaque` 未泄露数值；⚠️ 但 `PackStage.svelte:426, 449, 489` SSR/UR 进度条非文本对比度分别为 `2.54:1` 与 `1.08–1.13:1`，违反 WCAG 1.4.11（`≥3:1`）。 |
| **S7. 微集合画册、5v5 梦之队与明牌选秀** | `BinderView.svelte:201-553`<br>`HonorsView.svelte:127-170`<br>`PackRevealAndLoops.svelte:77-119` | **低（~30%）**：图鉴 48 卡分页、`<CardThumbCompact>`、150ms 防抖与 Ult 明牌 3 选 1 已达标；但微集合 3–5 格镂空画册与火漆封印 **0%**；5v5 仍锁 `Lv.3`（`BinderView.svelte:389`）且缺级联羁绊连线、缺怀旧战报、缺 `<SharePreviewModal>` 与 `1200×675` 海报导出；Ult 三卡顶缺 Set-Fit 标签且点暂缓会销毁候选池（`PackRevealAndLoops.svelte:93`）。 | ⚠️ 虽未触犯“盲选后悔”红线，但缺 Set-Fit 标签使选秀退化为纯比 OVR；`HonorsView.svelte:145-150` 两枚羁绊底色白字对比度不达标。 |
| **S8. 黄金收官、单点 Ovsiankina 钩子与章节揭秘卡** | `PackStage.svelte:138-140, 154-200, 258, 341-394`<br>`App.svelte:372-382`<br>`TelemetryInspectorBody.svelte:235, 293-345` | **低（~20%）**：22 包 4 维画像骨架与沙盒切换已存在；但空包态为死灰 `opacity-60` 缺黄金收官高光卡；缺单点 Ovsiankina 轻钩子与 `📌` 离场计划书签；缺三域随机性科普与 60/120 包无压双按钮章节卡；`PackStage.svelte:139` 错绑终身 120 包；`TelemetryInspectorBody.svelte:235` 仍错写 `8 条 / 20 秒`。 | 🔴 **违背红线**：`App.svelte:372-382` 底栏同时亮起 3 处数字角标/橙色提醒点（`totalPacks` / `supplyStacks` / `debriefReady`），叠加顶部多条通知条形成多点催促；`PackStage.svelte:187-200` 120 包提示只有单按钮「知道了」而非等权「继续 / 满意收手」。 |

---

### 1.3 色板、字号/字体、热区、横屏、焦点环与减动效全量工程核查 `[代码实证]`

1. **色板与 WCAG 2.2 实测对比度（发现 3 类实测失格 + 1 处架构文档数值勘误）**：
   - **静态主文本色板全线通过 AA**（实测脚本核算）：`#181B20 / #F5F2EB = 15.44:1`、`#474D57 / #F5F2EB = 7.61:1`、`#555C66 / #F5F2EB = 6.04:1`、`#555C66 / #EAE5DA = 5.38:1`、`#B84400 / #F5F2EB = 4.86:1`、`#FFFFFF / #B84400 = 5.43:1`、稀有度胶囊文本均在 `5.07:1–16.03:1`。
   - **文档数值勘误**：`ARCHITECTURE_PLAN.md:209` 写 `--accent-ow-foil: #F06A00` 在暗底 `#181B20` 为 `6.4:1`，实际精确计算为 **`5.56:1`**（在 `#111318` 上为 **`5.99:1`**），仍安全通过 WCAG AA `4.5:1`，但方向二若将橙字用于更浅灰底须留足余量。
   - **实测失格项 #1（文本 AA `<4.5:1`）**：`HonorsView.svelte:145-150` 直接将 `#FFFFFF` 文字压在动态 `bond.colors[0]` 上，经扫描 `apps/web/public/data/synergies-v1.json`，**`owl-ldn-2018`（`LDN`, `#0284C7`）仅 `4.10:1`**、**`owl-cdh-hunters`（`CDH`, `#D97706`）仅 `3.19:1`**，双双低于 WCAG 2.2 AA `4.5:1`。
   - **实测失格项 #2（UI 图形非文本对比度 `<3.0:1`，WCAG 2.2 SC 1.4.11）**：`PackStage.svelte:426` SSR 进度条 `#D97706` 压在 `#EAE5DA` 槽底仅 **`2.54:1`**；`PackStage.svelte:449, 489` UR 进度条 `.ur-prism-bg`（`#CFFAFE / #FEF3C7 / #FAE8FF`）压在 `#EAE5DA` 槽底仅 **`1.12 / 1.13 / 1.08:1`**（几乎与槽底融为一体）。
   - **实测失格项 #3（动态队色 `<3.0:1`）**：扫描 `apps/web/public/data/catalog-v1.json` 全部战队主色 `teamColors[0]`，在 `#FFFFFF` 卡面（`CardFace.svelte:115-118` 队徽描边、`CardDetailModal.svelte:170-175` 雷达多边形）中，`Rogue`（`#0EA5E9`）仅 **`2.77:1`**、`Spacestation Gaming`（`#CA8A04`）仅 **`2.94:1`**，需在渲染层做亮度钳制或改深色描边。
2. **字号与自托管字体缺位**：
   - `<CardThumbCompact>`（`CardThumbCompact.svelte:40-75`）成功达成全文本 `≥11px` 且无 `cqw` 微缩；但全站仍有 **10 处 `text-[10px]`**（`App.svelte:373, 377`、`TopBar.svelte:60`、`CardFace.svelte:121, 132`、`PackStage.svelte:285`、`CardDetailModal.svelte:163, 219`、`HonorsView.svelte:101, 146`）。
   - **自托管字体尚未落地**：`ARCHITECTURE_PLAN.md:270` 规划的自托管 `Barlow Condensed (700/800)` + `JetBrains Mono (500/700)` 在 `apps/web/public/fonts/` 下完全不存在，`app.css:41-43` 全程回退至系统字体栈（`"DIN Condensed", "Bahnschrift", "Arial Narrow"`），导致 macOS / Windows / Android / Linux 展示级数字与选手 ID 字形完全失控。
3. **热区规范（桌面 `≥32px` / 移动 `≥44px`）大面积漏挂**：
   - `app.css:117-134` 定义了优雅的 `.hit-target`（含 `::before { inset: -6px }` 扩展），但只读扫描全部 `.svelte` 文件证实：**全站 81 个 `<button>` 中仅 14 处挂载 `.hit-target`（覆盖率仅 17.3%）**（分布为：`TopBar.svelte` 5 处[另含 `<a>` 返航微标 1 处]、`PackStage.svelte` 4 处、`PackRevealAndLoops.svelte` 3 处、`ModalShell.svelte` 1 处、`TelemetryInspectorBody.svelte` 1 处，合计 `5+4+3+1+1=14`）。
   - **直接跌破 WCAG 2.2 SC 2.5.8（最低 `24×24px`）的高危热区**：`PackStage.svelte:403-409`「概率与池深公示」纯文字按钮（高 ~16px）；`BinderView.svelte:476-482` 梦之队「移出」按钮（高 ~16px）；`App.svelte:222-229` 评分横幅「跳过」按钮（`py-1 text-[11px]`，高 ~22px）；`App.svelte:212-221` 1–5 评分按钮仅 `h-7 w-7`（`28×28px`，低于桌面 32px 与移动 44px）；`SupplyView.svelte` / `BinderView.svelte` / `HonorsView.svelte` / `SaveModal.svelte` / `CardDetailModal.svelte` 中数十个 `py-1` / `py-1.5` 按钮（高 `24–28px`）均未达移动端 `44px` 基线。
4. **横屏 `844×390`、焦点环、弹窗滚动提示与 `prefers-reduced-motion`**：
   - **横屏 `844×390`**：`app.css:60, 179-200` 成功根治了原站 `overflow-y: hidden` 裁切，但除前述 `PackStage.svelte:248` `155px` 滑块越界外，`PackStage.svelte:594`（`ANTICIPATING` `min-h-[360px]`）在 `390px` 高视口（扣除 `48px` 顶栏 + `52px` 底栏仅余 `290px`）必然垂直溢出。
   - **焦点环漏洞**：`app.css:71-74` 虽全局配置了 `:focus-visible { outline: 2px solid var(--accent-ow-ink); }`，但 **`CardDetailModal.svelte:199` 在 6 个可交互雷达 `<polygon role="button" tabindex="0">` 上写了 `class="cursor-pointer outline-none"`**，直接抹除键盘焦点环，违反 WCAG 2.2 SC 2.4.7。
   - **弹窗无障碍与滚动提示**：`ModalShell.svelte:29-165` 的 `aria-labelledby`、`Escape` 监听、Tab 焦点陷阱、归还焦点与 `rAF` 节流 `ResizeObserver` 顶底渐变遮罩均已高标准实现；唯独**遗漏对背景 `<header>/<main>/<nav>` 动态挂 `inert`**（未兑现 `ARCHITECTURE_PLAN.md:214`），读屏器浏览模式仍可穿出遮罩读到主舞台。
   - **`prefers-reduced-motion` 双重缺陷**：`app.css:267-278` 一方面漏禁 `App.svelte:239` 的 `animate-spin`（未限制旋转/位移类 `@keyframes`），另一方面在 L276 用全局 `transition-duration: 0.01ms !important` 一刀切抹平了所有非前庭刺激的柔和显影过渡；应改为**废除 `0.01ms` 暴力清零，显式禁用位移/缩放/旋转/视差动画（含 `animate-spin`），同时保留无位移纯 `opacity` 交叉淡入与色温显影**（与方向二 `02` §6.2 等情绪降级对齐）。

---

### 1.4 交付物 ①：现役代码视觉缺陷与 `S1–S8` 差距分级清单（P0 / P1 / P2） `[代码实证]`

| 编号 | 级别 | 所属表面 | 精确源码位置 | 缺陷实质与红线冲突 |
|---|---|---|---|---|
| **G-01** | **P0** | `S2` | `PackRevealAndLoops.svelte:261-272`、`store.svelte.ts:638` | 未翻卡背明文印 `{rarity} 信号` + 稀有度边框色 + `aria-label` 读屏剧透 + 进揭晓抢播最高和弦（直接违背 S2 `FORBIDDEN` 与 F2）。 |
| **G-02** | **P0** | `S1` | `PackStage.svelte:588-599`、`format.ts:61` | 蓄力框直接泄露 `batch.maxRarity` 边框与发光色，且 UR `borderColor` 为 `#0F172A` 导致殿堂 UR 蓄力发黑灰阴影（违背 S1 `FORBIDDEN` 与 F2）。 |
| **G-03** | **P0** | `S3` | `store.svelte.ts:612-617`、`App.svelte:207-233`、`fsm.ts:286-303` | `ur_excitement` 在 `ANTICIPATING` 阶段就弹顶抢焦剧透 UR，且翻开末张高光同 tick 切 `SUMMARY` 吞掉 `CLIMAX_HOLD` 帧（违背 S3 `FORBIDDEN` 与 F1/F3）。 |
| **G-04** | **P0** | `S5` | `PackRevealAndLoops.svelte:162-163, 172-174` | 球探速判题面明文印 `{item.card.rarity}` 剧透答案；答错整卡变红框粉底羞辱反馈（违背 S5 `FORBIDDEN` 与 F7）。 |
| **G-05** | **P0** | `S4` | `PackStage.svelte:66-77, 369-371` | 主开包台空包态常驻 1 秒读秒 `MM:SS` 倒计时（违背 S4 `FORBIDDEN` 隐钟红线）。 |
| **G-06** | **P0** | `S2` | `PackRevealAndLoops.svelte:234-249, 333-349` | 重复 N/R 卡沿用与 `NEW! SR+` 同构白卡模板，无静音哑光账本坍缩与细粒度标签（违背 S2 反软 LDW 红线与 F10）。 |
| **G-07** | **P0** | `全局/A11y` | `CardDetailModal.svelte:199`、`HonorsView.svelte:145-150`、`PackStage.svelte:426, 449, 489` | 三类实测 WCAG 2.2 AA 失格：雷达扇区 `outline-none` 吞焦点环（SC 2.4.7）；羁绊 `LDN 4.10:1` / `CDH 3.19:1`（SC 1.4.3）；SSR `2.54:1` / UR `1.08–1.13:1` 进度条（SC 1.4.11）。 |
| **G-08** | **P0** | `S2/卡面` | `CardFace.svelte:46-64`、`scripts/generate-svg-patterns.mjs:21, 24`、`app.css:281-285` | 24 套 `300×420` 竖卡 SVG 无 `slice` 塞入扁矩形 `CardFace` 导致图案缩成中央 32% 窄带、四角标记悬空；`toFixed(1)` 碾平图案透明度层次。 |
| **G-09** | **P1** | `S1` | `PackStage.svelte:154-200, 304-582` | 主屏 6–7 个等权白框平铺，缺状态驱动动态重心收缩；满包态仍常驻速判卡与全部 10 包仓库；缺失 `smartSuspenseProtect` UI 开关（`store.svelte.ts:1072`）。 |
| **G-10** | **P1** | `S1` | `PackStage.svelte:114-120, 214-298`、`app.css:96-114, 197` | 箔包无 10 包视觉区分、无拖拽褶皱形变、旧 `45%` 阈值；滑块硬编码 `155px` 在 `844×390` 横屏 `210px` 宽下右界越界裁剪；池深标签 `.split(" ")[0]` 截成“公开”。 |
| **G-11** | **P1** | `S2/S3` | `PackRevealAndLoops.svelte:197-350` | 缺悬停/长按 `≥120ms` 边缘微光、缺 SSR/UR `800ms` 三阶慢推、缺 1 秒神圣化条、缺 `SUMMARY` 底栏「本局多元光谱」。 |
| **G-12** | **P1** | `S4` | `SupplyView.svelte:85, 136-143, 178-232` | 仍为旧 `8 分钟` 口径；货架缺单行集合微标、缺 `cap_ssr` 前置警示胶囊、缺 1 格留门锁、缺休整丰收池、领包后缺原地拆包 CTA。 |
| **G-13** | **P1** | `S5` | `PackRevealAndLoops.svelte:122-194` | 未升级为 3 层渐进线索 4 选 1 认人档案、缺 `800ms` 防盲点门禁、缺 1s 战史条+一键心愿、缺 Soft PR 三段标识。 |
| **G-14** | **P1** | `S6` | `PackStage.svelte:398-497`、`RatesModal.svelte:114-123` | 缺 25 抽中继刻度、35/100 软保底启动线、实算生效概率跃迁微标、150 抽主题锁图标、复位跨轨接力与动态小区域框定。 |
| **G-15** | **P1** | `S7` | `BinderView.svelte:201-553`、`HonorsView.svelte:127-170` | 缺 30–40 套 3–5 格微集合镂空画册与火漆封印；5v5 仍锁 `Lv.3` 且缺级联羁绊连线、怀旧战报与 `<SharePreviewModal>` `1200×675` 海报导出。 |
| **G-16** | **P1** | `S7` | `PackRevealAndLoops.svelte:77-119`、`App.svelte:77` | Ult 3 选 1 三卡顶缺 Set-Fit 策略微标；暂缓选择会销毁候选池（L93）；`SUMMARY` 态禁按 `Q` 键（`App.svelte:77` 仅限 `IDLE`）。 |
| **G-17** | **P1** | `S8` | `PackStage.svelte:138-140, 187-200, 258, 341-394`、`App.svelte:372-382` | 空包态无黄金收官高光卡；底栏同时 3 处角标/红点违背单点 Ovsiankina 约束；无离场 `📌` 书签；120 包提醒错绑终身且缺等权「继续/收手」章节卡。 |
| **G-18** | **P1** | `全局/热区` | `App.svelte:217, 226`、`PackStage.svelte:403-409`、`BinderView.svelte:479`、全站 67 处按钮 | 全站 `.hit-target` 覆盖率仅 17.3%（14/81）；3 处热区跌破 WCAG 2.5.8 `24px` 最低线，大量移动端按钮 `<44px`。 |
| **G-19** | **P1** | `全局/字体` | `app.css:41-43`、`apps/web/public/` | `public/fonts/` 为空，未部署自托管子集 WOFF2 字体，跨平台展示数字与标题排版不可控。 |
| **G-20** | **P1** | `全局/A11y` | `ModalShell.svelte:1-167`、`App.svelte:162-408` | 弹窗开启时未对背景主容器应用 `inert`，屏幕阅读器浏览光标可穿透弹窗。 |
| **G-21** | **P1** | `S2/卡面` | `CardFace.svelte:53-57, 110-158`、`CardThumbCompact.svelte:30` | UR 顶条在白底对比度仅 `1.08–1.18:1` 弱于 SR/SSR；卡面缺 5:7 收藏骨架、招牌英雄、六维微缩剪影与冲压编号，无肖像空洞感显著。 |
| **G-22** | **P2** | `全局/性能` | `TopBar.svelte:22`、`App.svelte:351`、`ModalShell.svelte:116` | 固定顶栏/底栏/遮罩使用 `backdrop-blur`，移动端动效穿透其下方时易诱发重采样掉帧。 |
| **G-23** | **P2** | `全局/性能` | `TopBar.svelte:47`、`PackStage.svelte:242, 426, 449, 466, 489, 512`、`TelemetryInspectorBody.svelte:280` | 8 处进度条使用 `transition-all` / `transition-[width]` + `style:width` 触发 Layout 重排，应统一改用 `transform: scaleX()` 合成器动画。 |
| **G-24** | **P2** | `全局/A11y` | `app.css:267-278`、`App.svelte:239` | `prefers-reduced-motion` 漏禁 `animate-spin` 位移/旋转动画，同时 L276 `transition-duration: 0.01ms` 一刀切抹平情绪显影；应改为禁位移/旋转而保留无位移纯 `opacity` 等情绪显影。 |
| **G-25** | **P2** | `全局/横屏` | `PackStage.svelte:594` | `ANTICIPATING` 面板 `min-h-[360px]` 在 `844×390` 横屏可用高 `290px` 内溢出，需补横屏紧凑态。 |
| **G-26** | **P2** | `全局/数据` | `CardFace.svelte:115-118`、`CardDetailModal.svelte:170-176` | 动态 `teamColors[0]` 在白底中 `Rogue (#0EA5E9, 2.77:1)`、`SSG (#CA8A04, 2.94:1)` 低于 `3.0:1`，需亮度钳制。 |
| **G-27** | **P2** | `全局/字号` | `App.svelte:373, 377`、`CardFace.svelte:121, 132` 等 10 处 | 全站 10 处 `text-[10px]` 在高 DPI 移动端略偏小，建议上调至 `11px` 或加粗字距补偿。 |
| **G-28** | **P2** | `S8/文案` | `TelemetryInspectorBody.svelte:235, 293-345` | 透明面板仍写旧文案 `满 8 条、每 20 秒`（应 `15 条 / 15 秒`）；22 包揭秘卡缺三域随机性科普视觉卡片。 |
| **G-29** | **P2** | `全局/OG` | `apps/web/index.html:13-19` | 缺少 `ARCHITECTURE_PLAN.md:218` 要求的绝对 `og:image`（带 `hqh · tnyh0330.com` 角标）。 |

---

## 第二章：跨界顶级视觉标杆深度解构

> 本章避免“抄皮式”表层借鉴，聚焦拆解 5 类顶级视觉标的**底层视觉心理学机制**，并严格筛选能**零外链、零侵权、低体积、60fps** 合法迁移至 OW Cards 暖稿纸 × 冷钛箔体系的精华，同时标明须拒绝的暗黑模式与超预算陷阱。

### 2.1 Pokémon TCG Pocket：触觉阻力工程、箔包形变与倾角折光 `[标杆与技术实证]` `[设计推演]`

- **标杆机制实证**：*Pokémon TCG Pocket* 将开包做成“好摩擦（Good Friction）”的典范——在撕包前允许审视箔包物理细节，撕开时动态追踪手指速度与位移实时形变封口条，翻卡后以各向异性折光贴图（Anisotropic Sheen，模拟宇宙点阵/斜纹蚀刻金属）配合陀螺仪/拖拽倾角视差，使稀有卡获得“可把玩的实体价值感”（UX 设计拆解见 *uxdesign.cc* / *note.com*）。
- **Web 工程警示（`@simeydotme/pokemon-cards-css` 实证）**：Simon Goellner 的开源 CSS 全息项目证明纯 CSS 也能用伪元素 + `mix-blend-mode: color-dodge / hard-light` + CSS 变量驱动 `background-position` 复刻宝可梦折射；但作者明确警示：**每帧修改 `background-position` + 多层像素级 `mix-blend-mode` 会持续触发主线程 Paint 与混合重算，在移动端或批量卡网格中会严重掉帧发热**。
- **OW Cards 合法迁移精华**：
  1. **箔包撕口物理微形变（S1）**：不需 WebGL/3D 模型，仅用 **2 个独立 SVG/DOM 切片（上半封口条 + 下半箔体）**，随 `fsm.tearProgress` 用纯 `transform: translate3d() rotate() scaleX()` 制造“封口剥离卷起 + 撕裂缝隙内透出中性暖白内部纸光（绝不泄稀有度色！）”，`≥30%` 锁破瞬间触发 `180ms` 上盖飞离。
  2. **单卡限域 Compositor 箔光折光（S3 `CLIMAX_HOLD` & `CardDetailModal`）**：摒弃 `background-position` 重绘，改为将一张 **200% 尺寸的预渲染斜向虹彩/金属高光伪元素** 放进 `overflow: hidden; isolation: isolate;` 容器中，指针或陀螺仪仅更新 `--gx / --gy` 驱动 `transform: translate3d(var(--gx), var(--gy), 0)` 与容器 `rotateX/Y(±6deg)`——100% 留在 GPU Compositor 线程，仅对当前独占聚焦的 1 张卡激活，图鉴 48 卡网格彻底关闭。
  3. **微集合画册翻页与槽位压痕（S7）**：借鉴其实体卡册槽位隐喻，在微集合页用内凹阴影（静态 `inset` 压痕）+ 半透明剪影编号制造真实插卡袋的格式塔完形张力。
- **必须拒绝项**：❌ 转盘挑包“看折角玄学”（暗示手势/选包影响概率，违背 Langer 控制错觉红线）；❌ 在 48 卡图鉴列表常驻实时全息 `mix-blend-mode`；❌ 强制长动画阻塞跳过。

### 2.2 Balatro（LocalThunk）：高对比舞台聚光、几何清晰度与自左向右级联 `[标杆与技术实证]` `[设计推演]`

- **标杆机制实证**：*Balatro* 本质是纯数学计分，却靠三套视觉心理学杠杆打造出顶级爽感：① **舞台聚光层级（Spotlight UI）**——高潮结算时背景主动降明收束，视觉焦点锁死在当前触发的单一卡牌；② **无歧义牌面几何**——极简高对比数字、图标与边框确保 100ms 内完成扫读；③ **自左向右级联节奏（Cascading Pageantry）**——刻意不把最终结果一帧拍在脸上，而是让单卡、倍率与 Joker 依空间顺序逐个微弹（`scale` + 微倾 `rotate(±3deg)`）叠加爆分，制造真实的实时演进悬念。
- **OW Cards 合法迁移精华**：
  1. **5v5 梦之队自左向右级联羁绊点亮（S7）**：布阵满员或换人时，不静态刷新一行绿胶囊（告别 `BinderView.svelte:452-461`），而是用 **`120ms` 步进错峰**：槽位 `T1 → D1 → D2 → S1 → S2` 依次微弹 `scale(1.03)` → 触发同王朝/同国家队/双辅轴的卡牌之间以 SVG 细线 `stroke-dashoffset` 依次连亮 → 顶部 `OVR` 数字弹性跃迁 + 下方展开 1 段战术眉批战报。
  2. **弹性微倾反馈（S1/S2）**：悬停未翻卡背、选中 Ult 选秀卡或点击球探选项时，施以克制的 `translateY(-3px) rotate(±1.2deg)` 弹簧过渡（`cubic-bezier(0.22, 1, 0.36, 1)`），赋予冷硬数据以实体纸牌弹性。
  3. **舞台聚光收缩（S3 `CLIMAX_HOLD`）**：末张 `SSR/UR` 或微集合末卡翻开进入 `CLIMAX_HOLD` 时，主开包台非核心控件降透明度至 `0.35`（纯 `opacity` 过渡），把 100% 视觉对比度让渡给中央实体卡与底部单行 1 秒神圣化条。
- **必须拒绝项**：❌ 全程 CRT 扫描线/色差畸变（破坏暖建筑稿纸的清晰可读性与无障碍对比度）；❌ 对 N/R 重复卡也施以爆分火花与屏幕剧震（违背 Kao 2020 倒 U 型 Juice 边界与 Dixon 2015 反软 LDW 红线）。

### 2.3 Hearthstone：匿名卡背动作-信息耦合与克制稀有度梯度 `[标杆与技术实证]` `[设计推演]`

- **标杆机制实证**：*Hearthstone* 开包悬念的核心不在“直接标明稀有度”，而在 **“扣置匿名卡背 → 玩家主动悬停/长按 → 边缘透出色温光晕”** 的动作-信息耦合（Action-Information Coupling）：普通/蓝卡仅给极克制微光以防感官疲劳，紫卡升温脉动，橙卡才释放高能量呼吸光环；玩家借此先扫读 5 张卡背再自主决定“留压轴最后翻”，在不伪造任何概率控制感的前提下最大化合法参与感与预期品味（Ely et al., 2015）。
- **OW Cards 合法迁移精华**：
  1. **严格匿名的统一暗钛箔卡背 + `≥120ms` 悬停/长按/聚焦边缘色温微光（S2）**：彻底删除现役 `PackRevealAndLoops.svelte:261-272` 的明文 `{rarity} 信号` 与固定彩色边框！默认状态下所有未翻卡背为**100% 视觉等价的匿名暗钛箔 + 几何背纹**；仅当指针悬停、移动端长按 `≥120ms` 或键盘 `:focus-visible` 聚焦时，通过预渲染在卡背后的伪元素 `opacity: 0 → 1` 渗出克制的色温边缘晕光（N 极淡暖灰 / R 清冷钢蓝 / SR 沉静紫晕 / SSR 琥珀金环 / UR 动态双频棱镜边光），且 `aria-label` 严守“未翻开球星卡 #N”防读屏提前剧透。
  2. **振幅梯度严格非线性（波浪防饱和）**：86% 概率出现的 N/R 卡在悬停和翻开时保持近乎零噪的温和纸张翻动，把高对比度光影振幅 100% 留给 10.5% SR、3.15% SSR 与 0.35% UR。
- **必须拒绝项**：❌ 借“手拖包进魔法阵”暗示手势影响掉率（Langer 控制错觉红线）；❌ 桌面以外把移动端长按门槛设得过长导致误触直翻（须做好 `pointerdown` `120ms` 区分微光探查 vs `tap` 直接翻卡，或提供“轻触预览微光 / 再触翻开”友好交互）。

### 2.4 Marvel Snap：Cards as the Hero 与“无立绘纯 SVG 四层几何破框景深” `[标杆与技术实证]` `[设计推演]`

- **标杆机制实证**：*Marvel Snap*（Second Dinner）Senior UI/UX Designer II Tiffany Smart 提出的核心铁律是 **“Cards as the Hero”**——外围界面必须退居次席（收束为低调暗玻璃投影），绝不与卡面争宠；同时通过 **分层视差（Multi-plane Parallax）** 与 **破框（Frame Break）** 让局部视觉主体越过内边框，在二维平面内构造极强的实体景深与收藏阶级感（Common 平面 → Uncommon 破框 → Rare 3D 视差 → Foil/Prism 分层材质）。
- **OW Cards 核心创新迁移——零肖像纯 SVG 四层几何破框架构（彻底解决无肖像空洞感）**：
  OW Cards 严守 0 人物立绘、0 暴雪图标的版权红线，无法像 *Marvel Snap* 那样让角色拳头出框——但我们可以用 **纯矢量几何分层** 在 5:7 卡面内完整复刻其空间景深心理机制：
  - **Layer 0（纸底/箔底基板，`Z = 0`）**：按稀有度分材质——N/R 为暖建筑稿纸 `#FDFBF7`；SR 为微纹理银灰铜版纸；SSR 为深炭金丝哑光板；UR 为深靛钛箔基板 `#0F172A` 叠加**局部开窗棱镜折射带**（彻底修复现役 UR 淡彩条在白底对比度仅 `1.08:1` 的硬伤，且使 UR 成为全库唯一深底棱镜卡，5 米外一眼与 SR/SSR 绝对区隔！）。
  - **Layer 1（升级版 24 套战术几何 SVG，`Z = +6px`）**：修复 `preserveAspectRatio="xMidYMid slice"` 与透明度精度，利用现有 **`13.37 KB br` 闲置 SVG 预算** 将 24 套图升级为“低频大轮廓 + 高频细标尺”双层矢量，并在单卡聚焦倾角时随 `--tx * 0.4` 缓动。
  - **Layer 2（破框几何主锚 Hero Crest，`Z = +14px`）**：把现役 `CardFace.svelte:111` 缩在角落的 `36×36px` 小队徽升级为卡面中上部 **视觉主舞台**——超大几何队徽轮廓（盾/六边形/倒角八边）+ 内部叠加该选手位置几何标与 6 维能力极简雷达微缩剪影，**让队徽顶角或位置几何锋芒在 `SR+` 卡上轻微越出内嵌细线框（Geometry Frame Break）**！
  - **Layer 3（瑞士印刷前景铭牌，`Z = +22px`）**：超大 `Barlow Condensed` OVR、选手 ID、1–2 个纯文本招牌英雄标签（如 `TRACER · GENJI`）、时代/赛区/赛季铭文与底部工业压纹卡号（如 `OWCS · #042/336`）。
- **必须拒绝项**：❌ 模仿 *Marvel Snap* 的付费升阶/卡背拆卡随机洗背景循环；❌ 模仿其 Pin 锁单卡冻结整个刷新槽（方向一 D2-A 已明确采用不冻其余 5 格的“1 格留门锁”）。

### 2.5 实体球星卡（Topps Chrome / Panini Prizm）× 现代瑞士/工业印刷设计（Dieter Rams / Josef Müller-Brockmann） `[标杆与技术实证]` `[设计推演]`

- **标杆机制实证**：
  - **实体球星卡材质学**：1996 年 *Topps Chrome* 确立了铬金属基板（Chromium Cardstock）与微光栅彩虹折射（Refractor）；2012 年起的 *Panini Prizm* 以 Opti-Chrome 几何折射与物理钢印限量编号（如 `/25`、`/10`）确立了现代球星卡的收藏稀缺语法（注：经典基础 Silver Prizm 与 1996 原版 Refractor 本身并无流水编号，稀有感来自折射材质层级，而高阶平行卡以钢印编号强化唯一性）。
  - **现代工业与瑞士网格美学**：Dieter Rams 在 1970 年代末为 Braun 确立的《好设计十原则》（核心 *“Weniger, aber besser”* 少即更好）以哑光金属/中性灰白触觉网格为底、仅以**单一高辨识信号橙**标记关键操作点；Josef Müller-Brockmann 的经典著作 *Grid Systems in Graphic Design*（*Rastersysteme für die visuelle Gestaltung*，Verlag Arthur Niggli，**1981**）则以严格数学分栏、齐左排印与留白秩序建立建筑出版物般的恒久质感。
- **OW Cards 合法迁移精华**：
  1. **暖稿纸 × 冷钛箔 × 单一工程橙的材质对撞**：完美契合 Braun 工业逻辑——外围工作台是温润、安静、高留白的建筑草图稿纸（`#F5F2EB`），只有真正可拆封的实体箔包（`#181B20`）和核心 CTA（`#B84400` / `#F06A00`）拥有高重量材质，告别游戏网站常见的廉价满屏发光渐变。
  2. **可控开窗折射（Caged Refractor）**：学习 Topps Chrome/Prizm 但以 Rams 式克制约束——不把整张卡糊成看不清字的七彩油膜，而是让棱镜折射仅穿过卡面预设的**精准几何窗框、斜向切割带或边缘边框**，保证文字区 100% 满足 WCAG AA `≥4.5:1`。
  3. **档案压纹编号与战术简报排版**：给每张卡赋予规范的工业编号栏（如 `APEX·018` / `UR·07/35`）、给微集合集齐赋予**暖蜡火漆封印印章 + 策展人印刷长评（Curator Essay）**、给 22 包三域随机性揭秘卡与 5v5 怀旧战报赋予**瑞士建筑出版物 / 战术日报卡片排版**，让零氪作品集拥有博物馆级收藏尊严。
- **必须拒绝项**：❌ 过度堆叠实体球星卡的“伪 1/1 限量焦虑”或虚假稀缺倒计时（违背透明概率原则）；❌ 原站 `apex-critique.md` 踩过的“为保印刷感强行 `cqw` 微缩文字至 `1.97px`”误区——小尺寸视图（`<640px` 图鉴与批量结算缩略）必须坚持独立精简版式 `<CardThumbCompact>`（全字号 `≥11px`）。

---

### 2.6 交付物 ②：跨界标杆“可迁移机制 vs 应拒绝暗黑/超预算项”对照表 `[标杆与技术实证]` `[设计推演]`

| 标杆对象 | 可合法零外链迁移的高价值机制 | 对应 OW Cards 表面 | 必须拒绝的暗黑模式 / 超预算陷阱 |
|---|---|---|---|
| **Pokémon TCG Pocket**<br>（+ `pokemon-cards-css`） | ① 双片 SVG 箔袋随拖撕进度分离卷边；<br>② 单卡聚焦态 `transform: translate3d` 驱动预渲染折光层（`isolation: isolate`）；<br>③ 微集合内凹卡袋压痕。 | `S1` 箔包<br>`S3` 高潮帧<br>`S7` 微集合页 | ❌ 选包“看折角”控制错觉（Langer 红线）；<br>❌ 48 卡网格常驻 `mix-blend-mode` + `background-position` 逐帧重绘；<br>❌ WebGL/大体积贴图（爆 150 KB 预算）。 |
| **Balatro** | ① 5v5 梦之队自左向右 `120ms` 级联点亮 + SVG 羁绊连线；<br>② 高潮帧外围降明舞台聚光；<br>③ 牌面克制弹性微倾（`±1.2deg`）。 | `S7` 梦之队<br>`S3` 高潮帧<br>`S2` 翻卡态 | ❌ 全屏 CRT 扫描线/RGB 色差扭曲（毁对比度与阅读）；<br>❌ 重复 N/R 卡配爆分火花与屏幕剧震（软 LDW + 倒 U 疲劳）。 |
| **Hearthstone** | ① 匿名统一暗钛箔卡背；<br>② 悬停/长按 `≥120ms`/聚焦触发边缘色温微光（仅动画 `opacity`）；<br>③ N/R 极低噪、SR/SSR/UR 非线性振幅递增。 | `S2` 匿名卡背与效价分层翻卡 | ❌ 拖包入阵暗示操控掉率；<br>❌ 读屏 `aria-label` 或静态边框提前泄露稀有度；<br>❌ 批量十连强制逐张手点无跳过。 |
| **Marvel Snap** | ① “Cards as the Hero”低噪外围原则；<br>② **零肖像纯 SVG 4 层几何景深**（纸/箔底 → 升级底纹 → `SR+` 几何队徽破框 → 前景铭牌）；<br>③ UR 深靛钛箔底与浅底 N/R/SR 阶跃区分。 | `S2/S3` 卡面设计<br>`S1` 主屏层级收缩 | ❌ 角色立绘/版权资产（违反 0 外链零侵权红线）；<br>❌ Pin 单卡冻结整个商店刷新；<br>❌ 重度粒子与高频动画常驻卡册列表。 |
| **Topps Chrome / Panini Prizm × Dieter Rams / Müller-Brockmann** | ① 暖稿纸 × 冷钛箔 × 单一工程橙材质对撞；<br>② 几何开窗可控折射（文字区零干扰保 AA）；<br>③ 压纹档案编号、火漆封印盖章、瑞士战术简报排版（战报/揭秘卡）。 | 全局设计系统<br>`S7` 画册与战报<br>`S8` 22 包揭秘卡 | ❌ 伪稀缺/倒计时恐吓文案；<br>❌ 盲目照搬印刷比例导致手机端 `cqw` 微缩文字（原站 P1 教训）；<br>❌ 为复古纸纹引入高开销实时 SVG `feTurbulence` 滤镜。 |

---

## 第三章：工程性能、GPU 合成与安全硬预算核查矩阵

### 3.1 现役构建体积实测 vs `ARCHITECTURE_PLAN.md` §5.2 硬预算审计 `[代码实证]` `[性能与合规红线]`

> 以下全部数据通过只读 Node 脚本（`zlib.brotliCompressSync`, quality 11）于 `apps/web/dist/client/` 与源码目录实测取得。

| 预算项 | 架构硬红线 | 现役实测（Raw / Brotli） | 剩余余量 | 方向二视觉升级硬约束结论 |
|---|---:|---:|---:|---|
| **首屏入口 HTML** | 计入总计 | `1.24 KB` / **`0.54 KB br`** | — | 仅加 `og:image` meta，增量 `<0.1 KB` |
| **首屏核心 JS**（`index-*.js`） | **≤ 65.00 KB br** | `199.25 KB` / **`57.30 KB br`** | **+7.70 KB br（偏紧！）** | 🔴 **严禁把 3D 视差控制器、3 阶慢推编排、微集合/战报/海报导出塞入入口 chunk**；必须继续留在 `PackRevealAndLoops` / `BinderView` / `CardDetailModal` 动态 `import()` 内！ |
| **首屏 CSS**（`index-*.css`） | **≤ 15.00 KB br** | `38.11 KB` / **`6.98 KB br`** | **+8.02 KB br（充裕）** | 🟢 足够承接 5:7 卡面体系、匿名卡背微光、3 阶慢推关键帧、隐钟液位与火漆印章样式（预计增 `+2.5~4.0 KB br`，仍稳守 `≤11 KB br`）。 |
| **自托管拉丁 WOFF2 字体** | **≤ 32.00 KB WOFF2** | **`0.00 KB`**（`public/fonts/` 缺失） | **+32.00 KB（待落地）** | 🟡 **关键陷阱实证**：完整拉丁子集单字重 `Barlow Condensed` 约 `21–23 KB`、`JetBrains Mono` 约 `20.7 KB`；若直接引入 4 个完整字重（`~84 KB`）将超预算 **2.6×**！必须使用 `pyftsubset` 裁剪为**极简 ASCII+符号子集（`U+0020–007E, U+00B7, U+00D7, U+2013–2014`）且精选 2 档字重**（`Barlow Condensed 800` `~8–10 KB` + `JetBrains Mono 600/700` `~10–12 KB`，共 **`≤22 KB WOFF2`**），并用 `font-display: swap` + `unicode-range`。 |
| **24 套预烘焙 SVG 卡底**（`card-patterns.ts`） | **≤ 18.00 KB br** | `30.61 KB` / **`4.63 KB br`**<br>（整个懒加载 `CardFace-*.js` 仅 `6.03 KB br`） | **+13.37 KB br（极大金矿！）** | 🟢 **最高 ROI 视觉升级区**：可放心将 24 套 SVG 升级为双层/三层建筑几何纹样 + 精准两位数透明度 + 破框装饰构图，同时增补 3–4 套火漆印章/卡包封绘矢量，总计控制在 **`≤12–14 KB br`**，既远低于 `18 KB` 门禁又不阻塞首屏！ |
| **首屏卡库数据**（`catalog-v1.json`） | **≤ 20.00 KB br** | `67.08 KB` / **`19.48 KB br`** | **+0.52 KB br（触顶！）** | 🔴 **硬隔离红线**：方向一新增的 30–40 套微集合画册定义、战报模板与球探脱敏线索**绝对不能同步塞入 `catalog-v1.json`**！必须拆分为独立静态分片（如 `/data/folios-v1.json`），在进入 `/binder` 或首次翻卡结算后异步预取。 |
| **首屏阻塞总计** | **≤ 150.00 KB br** | **`84.55 KB br`**（含 `favicon.svg` `0.25 KB`） | **+65.45 KB br**<br>（加 22 KB 字体后仍余 **+43.45 KB br**） | 🟢 全局预算充裕，只要严守“入口 JS 不膨胀 + 卡库分片不塞爆 + WOFF2 裁剪子集”三条纪律，方向二视觉全面跃升可稳守 **`≤115 KB br`**。 |

> **懒加载二级模块现役体积备查（只读实测）**：`CardFace` `6.03 KB br`、`PackRevealAndLoops` `3.63 KB br`、`BinderView` `5.56 KB br`、`SupplyView` `3.48 KB br`、`HonorsView` `2.21 KB br`、`TelemetryInspectorBody` `7.01 KB br`、`CardDetailModal` `3.07 KB br`、`ModalShell` `1.37 KB br`——动态切分极其干净，方向二应继续保持该颗粒度，新增 `<SharePreviewModal>` 与 Canvas 海报绘制器须独立动态 `import()`。

---

### 3.2 硬 CSP `'self'` 与零外链安全边界核查 `[代码实证]` `[性能与合规红线]`

对照 `apps/web/public/_headers:16` 现行生产策略：
```http
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; worker-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```
1. **允许且安全（无需放宽 CSP）**：
   - 经 `static-svg.ts` `DOMParser` 解析克隆的内联 `<svg>`（0 `{@html}` XSS 面，上限 32 条模板缓存内存 `<2 MB`）；
   - 自托管 `/fonts/*.woff2`（`font-src 'self'` 且 `_headers:7-8` 已预配 `max-age=31536000, immutable`）；
   - CSS `background-image: url("data:image/svg+xml,...")`（由 `img-src 'self' data: blob:` 放行，用于极轻量静态纸纹/斜纹，但 SVG 内**绝不可包含 `<style>`、`@import` 或 `<script>`**）；
   - 节点级内联 CSS 变量 `style="--rx:...;--ry:..."`（当前受 `style-src 'self' 'unsafe-inline'` 放行；通过 JS `el.style.setProperty("--rx", ...)` 更新 CSSOM 在严格 CSP 下更安全，且可配合未来收紧策略）；
   - 纯前端同源 Canvas 生成 `1200×675` 战报/卡片 PNG 并经 `URL.createObjectURL(blob)` 预览下载（`img-src 'self' data: blob:` 放行）。
2. **绝对禁止（直接触发 CSP 拦截或合规破防）**：
   - ❌ 任何外部字体/图片/CDN（`fonts.googleapis.com`、外链头像/队标）；
   - ❌ 基于 Web Worker / OffscreenCanvas 的后台粒子引擎（**`worker-src 'none'` 直接报错拦截！**）；
   - ❌ `eval` / `new Function` 动画曲线解析器（`script-src 'self'` 拦截）；
   - ❌ SVG 内外链 `<image href="https://...">`（既违规又污染 Canvas 导致 `toBlob()` 抛出 `SecurityError`）。

---

### 3.3 移动端 60fps 渲染管线纪律与现役隐患 `[标杆与技术实证]` `[代码实证]`

根据 MDN / web.dev 渲染管线规范（`Style → Layout → Paint → Composite`）：
- **唯一能稳驻 GPU Compositor 线程、在移动端保持 60fps/120fps 且不受主线程阻塞的动效属性仅有 `transform` 与 `opacity`**（以及仅驱动 `transform`/`opacity` 的 CSS 自定义属性）。
- **现役代码中已埋伏的 3 处低效渲染写法（方向二升级须一并清理）**：
  1. **8 处 `width` 布局动画**（`TopBar.svelte:47`、`PackStage.svelte:242, 426, 449, 466, 489, 512`、`TelemetryInspectorBody.svelte:280`）：每次进度变更都触发布局重排，应全部改为 `transform: scaleX(var(--p)); transform-origin: left center;`。
  2. **3 处 `backdrop-blur`（`backdrop-filter`）**（`TopBar.svelte:22`、`App.svelte:351`、`ModalShell.svelte:116`）：移动端 Safari/Chrome 上，只要高频动效或滚动内容经过 `backdrop-filter` 后方，GPU 每帧都必须重新采样并模糊底层像素。**建议顶栏与底栏直接改用高不透明暖建筑稿纸 `bg-[#F5F2EB]/98`（去 `backdrop-blur-sm`）**，仅弹窗静态遮罩可选极低半径或纯半透明深墨 `bg-[#181B20]/60`（0 模糊重采样，省电且帧率稳健）。
  3. **高频 `will-change` 与 `mix-blend-mode` 陷阱**：`will-change: transform` 每提升一个图层都会占用独立 GPU 纹理显存（VRAM），**绝不可批量挂在 48 张图鉴卡片上**；`mix-blend-mode` 必须配合 `isolation: isolate` 锁在单张卡容器内部，避免与整页暖纸背景逐像素混合。

---

### 3.4 交付物 ③：方向二视觉动效 GPU / 体积可行性红绿灯矩阵 `[性能与合规红线]`

| 视觉特性 / 动效方案 | 所属表面 | 推荐实现路径（绿/黄灯）vs 致命陷阱（红灯） | 渲染阶段 | 预计体积增量（br） | 移动端 60fps 评级 | 边界硬约束 |
|---|---|---|---|---:|---|---|
| **1. 箔袋划撕形变与封口分离** | `S1` | 🟢 双片 SVG/DOM（上封口 + 下箔体）随手势以 `transform: translate3d/rotate/skewX` + `opacity` 实时形变；<br>🔴 禁 `width` 重排或 Canvas 每帧重绘撕纸。 | Composite | JS `+0.6 KB`<br>CSS `+0.4 KB` | 🟢 **绿灯** | `pointermove` 合并入单 `rAF` 节流；触碰首馈 `≤50ms`；横屏用容器百分比位移取代硬编码 `155px`。 |
| **2. 匿名卡背悬停/长按边缘微光** | `S2` | 🟢 预渲染静态伪元素光环（含静态阴影或软径向渐变），悬停/聚焦仅动画 `opacity` + `transform: scale()`；<br>🔴 禁动画 `box-shadow` 扩散半径。 | Composite | CSS `+0.5 KB` | 🟢 **绿灯** | 移动端支持 `pointerdown ≥120ms` 触发；`prefers-reduced-motion` 下改为静态 `1px→2px` 边框色温显露。 |
| **3. 全重复 N/R 哑光账本坍缩** | `S2` | 🟢 `120ms` 极速淡入紧凑单行账本条（`opacity + translateY`），零发光/零粒子；<br>🔴 禁加金币飞溅或祝贺闪光。 | Composite | JS `+0.4 KB`<br>CSS `+0.2 KB` | 🟢 **绿灯** | 严守 0 庆祝视觉（反软 LDW）。 |
| **4. SSR/UR 三阶电竞慢推（800ms）** | `S2` | 🟢 3 层叠加元素按 `0 / 280 / 560ms` 错峰以 `opacity` + `transform: translateY/scale` 解封（L1 队色底纹 → L2 几何标+英雄 → L3 ID/OVR/六维）；<br>🔴 禁动态 `filter: blur(12px → 0)` 逐帧去模糊。 | Composite | JS `+0.8 KB`<br>CSS `+0.5 KB` | 🟢 **绿灯** | 任意点击或按 `S` 立即跳终态；减动效模式采用无位移纯 `opacity` 显影（或直显终态），并废除 `app.css:276` 暴力 `0.01ms` 一刀切（对齐 `02` §6.2 等情绪降级）。 |
| **5. 18% 诚实过载逆转（紫裂变金/虹）** | `S1/S2` | 🟢 预置 SVG 裂纹路径 `stroke-dashoffset` + `opacity` 闪切 + 容器 `scale(1.03→0.96→1.02)`；<br>🔴 禁全屏高亮白闪或大半径 `box-shadow` 脉冲。 | Composite + 极轻矢量 Paint | SVG `+0.3 KB`<br>CSS `+0.4 KB` | 🟢 **绿灯** | 扫描全部 `highlightIndices` 中的最高稀有度卡（硬保底 $P=1$ 位强制禁用，严格对齐方向一 `F6`）。 |
| **6. 实体卡面 3D 倾角视差 + 开窗箔光** | `S3` `CLIMAX_HOLD`<br>`CardDetailModal` | 🟡 容器 `transform: perspective(900px) rotateX/Y(±6deg)` + 内部 200% 预渲染斜向虹彩/金属高光伪元素随 `transform: translate3d(var(--gx), var(--gy), 0)` 平移 + `isolation: isolate`；<br>🔴 禁动画 `background-position`；禁用于 48 卡图鉴网格。 | Composite（单卡 1–2 层） | JS `+0.9 KB`<br>CSS `+0.8 KB` | 🟡 **黄灯（单卡限域则绿）** | **硬上限：同屏最多仅 1 张聚焦卡激活**；离开聚焦立即销毁 `will-change`；移动端可选禁用陀螺仪权限弹窗改跟手指轻滑；减动效态退化为静态斜向金属光泽。 |
| **7. 升级 24 套 4 层几何 SVG 卡底** | `S2/S3/S7` | 🟢 修复 `preserveAspectRatio="xMidYMid slice"` 与两位精度透明度，扩展 24 套建筑几何图案并保持 32 条 `DOMParser` 模板缓存；<br>🔴 禁运行期实时生成 SVG（原站 53 MB 教训）或引入 `<feTurbulence>` / `<feGaussianBlur>` SVG 滤镜。 | 首次挂载矢量光栅化，静态零重绘 | SVG `+6~8 KB br`（总计 `~11–13 KB br ≤ 18 KB`） | 🟢 **绿灯** | 单套 SVG 路径节点控制在 `≤60` 段；48 卡分页网格禁用逐卡动画。 |
| **8. 隐钟 4/6 格液位 + Active CDR + `<5s` 反向斜纹** | `S4` | 🟢 液位用 `transform: scaleX()`；`<5s` 终段冲刺用内部双倍宽静态斜纹伪元素 `transform: translateX()` 循环；<br>🔴 禁对分钟级冷却做非线性加速；禁动画 `width` 或 `background-position`。 | Composite | CSS `+0.4 KB` | 🟢 **绿灯** | 反向斜纹严格锁定 `≤5s` 终段与货架入场（Harrison 生态边界）。 |
| **9. 5v5 梦之队级联点亮与 SVG 羁绊连线** | `S7` | 🟢 5 槽位 `120ms` 错峰 `transform: scale()` + 叠加极简 SVG `<line>` `stroke-dashoffset` / `opacity` 点亮；<br>🔴 禁连续播放霓虹流光循环动画。 | Composite + 一次性线绘 | JS `+0.7 KB`<br>CSS `+0.4 KB` | 🟢 **绿灯** | 仅在阵容变更/达标瞬间触发 1 次（总长 `≤900ms`），落稳后静止。 |
| **10. 微集合画册火漆封印盖章** | `S7` | 🟢 纯矢量几何火漆印章 SVG（`<0.6 KB`）+ `transform: scale(1.4→1) rotate(-8deg)` 弹性落印 + 静态纸压痕环；<br>🔴 禁实时 `<feTurbulence>` 蜡面质感滤镜或 50+ DOM 撒花粒子。 | Composite | SVG `+0.5 KB`<br>CSS `+0.3 KB` | 🟢 **绿灯** | 仅在集齐微集合最后 1 张时播放 1 次。 |
| **11. 自托管拉丁展示/等宽 WOFF2 字体** | 全局 | 🟡 ASCII 精简子集 2 档字重（`Barlow Condensed 800` + `JetBrains Mono 600/700`）放 `/fonts/*` 配 `font-display: swap`；<br>🔴 禁直接塞入 4 个完整拉丁字重（~84 KB 爆预算）或外链 Google Fonts。 | 零帧率开销 | WOFF2 **`~18–22 KB`**（`≤32 KB`） | 🟢 **绿灯** | 构建脚本增设 `≤32 KB` WOFF2 自动体量断言。 |
| **12. 暖稿纸微肌理背景** | 全局 | 🟡 极简 24px CSS 建筑网格 + 可选 `<400 B` 极低频静态 `data:image/svg+xml` 细点纹（无滤镜）；<br>🔴 **严禁**整页挂 `<feTurbulence>` SVG 噪点滤镜或大尺寸 PNG 贴图。 | 静态图层缓存 | CSS `+0.3 KB` | 🟡 **黄灯（无滤镜则绿）** | 实测滚动时 Paint flashing 为零；不叠加 `background-attachment: fixed`（移动端触发全屏重绘）。 |
| **13. 固定顶底栏 `backdrop-filter: blur`** | 全局 | 🔴 **红灯建议移除**：改用 `bg-[#F5F2EB]/98` 实体半透暖稿纸 + `1px` 细墨分割线，彻底消除移动端动效穿过栏下时的全屏模糊重采样卡顿。 | Paint / GPU 采样瓶颈 | CSS `-0.1 KB` | 🔴 **红灯（移除转绿）** | 仅弹窗静态遮罩允许纯色 `bg-[#181B20]/60`（0 blur）。 |

---

## 第四章：面向方向二视觉定稿的最高 ROI 落地路线建议 `[设计推演]`

结合本报告的代码铁证、跨界标杆与工程预算，建议方向二总控方案按以下 **3 级性价比顺序** 锁定视觉升级：

1. **第一顺位（零预算压力、立即根治 P0 红线与第一眼廉价感）**：
   - 彻底清理 `G-01` ~ `G-08` 全部 **8 项 P0**（匿名暗钛箔卡背 + 悬停微光、蓄力去泄色与 UR 虹彩光晕修正、`ur_excitement` 迁出蓄力期并建立 `CLIMAX_HOLD` 聚光舞台、球探去稀有度与红屏、主屏去 `MM:SS`、重复 N/R 静音哑光账本化、3 类 WCAG 失格清零与雷达焦点环修复）。
   - 修复 `CardFace` 5:7 收藏比例骨架 + `preserveAspectRatio="xMidYMid slice"` + `generate-svg-patterns.mjs` 两位透明度精度，并把 **UR 升级为全库唯一深靛钛箔底 `#0F172A` + 几何开窗可控棱镜折光**，第一时间建立不可混淆的收藏阶级。
2. **第二顺位（用足 `13.37 KB br` SVG 与 `8.02 KB br` CSS 闲置金矿，做出作品集级差异化）**：
   - 将 24 套 SVG 升级为 **Marvel Snap 无立绘 4 层几何破框体系** + 10 套差异化箔包视觉封绘 + 双片拖拽剥离形变；
   - 落地 **ASCII 裁剪 2 档自托管 WOFF2 字体（`≤22 KB`）** 锁死跨平台瑞士工业排印气质；
   - 落地 **微集合 3–5 格镂空画册页 + 矢量火漆印章**、**5v5 梦之队自左向右级联连线 + 瑞士战术日报战报**、**独立懒加载 `<SharePreviewModal>` `1200×675` 海报导出**。
3. **第三顺位（严守工程护栏防回退）**：
   - 将全站 81 处 `<button>` 交互控件的 `.hit-target` 覆盖率拉满至 **100%**，补齐 `ModalShell` 背景 `inert` 与前庭安全 `prefers-reduced-motion` 策略（禁用位移/缩放/旋转含 `animate-spin`，废除 `app.css:276` `0.01ms` 一刀切并保留无位移纯 `opacity` 显影）；
   - 把微集合/战报/线索数据拆入独立懒加载 JSON（护住 `catalog-v1.json` `19.48/20 KB` 红线），所有新增视觉交互代码锁在动态 `import()` 分片内（护住入口 JS `57.30/65 KB` 红线），并移除顶底栏 `backdrop-blur` 与 8 处 `width` 布局动画以确保中端手机全程稳跑 60fps。
