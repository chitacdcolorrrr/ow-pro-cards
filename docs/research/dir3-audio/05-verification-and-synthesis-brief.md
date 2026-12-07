# OW Cards 方向三声学心理学与程序化 Web Audio 研究总控简报：独立审校、止血清单、微参数裁定与拍板图谱

> **文档角色**：OW Cards 方向三（声学心理学与程序化 Web Audio 混音）蜂群 · 独立学术审稿、工程复核与拍板图谱综合官（`audio-verifier`）  
> **覆盖报告**：[`01-musical-expectation-reward-and-antildw.md`](./01-musical-expectation-reward-and-antildw.md)｜[`02-psychoacoustics-tactile-foley-and-av-sync.md`](./02-psychoacoustics-tactile-foley-and-av-sync.md)｜[`03-listening-fatigue-loudness-and-mixing.md`](./03-listening-fatigue-loudness-and-mixing.md)｜[`04-codebase-audio-audit-and-webaudio-dsp.md`](./04-codebase-audio-audit-and-webaudio-dsp.md)  
> **上游锁定硬标尺**：[`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（`LOCKED v1.0`，§1.2、§2 `F1–F10`、§3、§4.2）、[`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md)（`LOCKED v1.0`，§1.2、§3.2、§3.6 `M01–M16`、§4.1、§4.2）、[`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（§2.3、§3.1、§5.1–§5.2）、[`apps/web/public/_headers`](../../../apps/web/public/_headers)（`worker-src 'none'` / `script-src 'self'`）与现役源码 [`apps/web/src/lib/audio.ts`](../../../apps/web/src/lib/audio.ts) / [`store.svelte.ts`](../../../apps/web/src/lib/store.svelte.ts) / [`packages/core/src/pity.ts`](../../../packages/core/src/pity.ts)。  
> **独立核验手段**：① 独立 `search_web` 逐条抽检 4 份报告共 **38 篇/项**核心同行评审论文、声学国际标准、Web 平台规范与 GDC/开发者一手来源（含 PubMed `PMID: 23821220` 原文回核）；② 独立只读精读 `audio.ts`（470 行）、`store.svelte.ts`、`pity.ts`、`save.ts`、`PackStage.svelte`、`PackRevealAndLoops.svelte`、`worker/security.ts` 与 `_headers`，全量复核每一处 `file:line`；③ 独立 Node.js 脚本重算全部 **15 组 MIDI→Hz 音高**、**13 组 Zwicker-Terhardt 临界频带（CBW）粗糙度**、**5 类终端 `scheduleAt` 延迟补偿与 40% 虚报安全界**、**$p_{\text{vis}}(u)$ 分段声学映射连续性**、**双频段指数混响 IR（44.1 / 48 / 96 kHz）频率响应**、**$C^1$ 软限幅与幂律音量公式**，以及 `apps/web/dist/client/assets/` 全部分片 **Brotli-11** 实测字节。

---

## Executive Summary（核心审校结论与拍板导航）

1. **4 份方向三专项报告全部通过独立严苛复核（0 学术造假、0 CSP 违规、9 项 P0/P1 实质工程与数学硬伤经全闭环退修并逐行复验清零）**：
   - **拦截并根治 1 处现役致命 P0 漏检 Bug**：独立审计 `audio.ts:48-54` + `store.svelte.ts:348, 710, 1179, 1196` 揪出全队初稿未察觉的静默死锁——`leavePackStageIfNeeded()`、`skipReveal()`、`importSaveJson()`、`resetLocalSave()` 均只调 `effects.dispose()` 未 `reset()`，导致 `aborted === true` 挂死并**当场掐死全站 `/supply`、`/binder`、`UltDraft`、`ScoutingBlitz` 等 10 处二级页与微循环音频**；已补录进报告 `04`（`A-05`）与 `G6` 自动化回归门禁。
   - **拦截并修复 2 处真实 DSP 物理与拓扑硬伤**：① 揭示 `M07` 静默期若将 `WetDuck (-24 dB)` 放在 `ConvolverNode` **前端发送**完全无法切断此前 `0–1.5 s` 已在卷积器内振铃的 `1.15 s` 尾音，全队统一移至**卷积后级返回端（`LPF_W → ReverbReturnDuck → SUM`）**；② 独立频率响应仿真证伪了固定系数 1-pole 空气阻尼（48 kHz 下实际 `RT60_high ≈ 0.96 s` 而非 `0.55 s` 且依赖采样率），全队升级为**采样率无关的双频段互补分频指数 IR**（$f_c=2.8\text{ kHz}$、`RT60_low = 1.15 s` / `RT60_high = 0.55 s`，跨 44.1/48/96 kHz 误差 `0.0 dB`）。
   - **拦截并消弭 4 处跨报告 CI 碰撞与公式越界**：修复 `02` `M02` 抖动项外置致频率冲破 `4800 Hz` 达 `5088 Hz`、`02` `<3 ms` 起音撞穿 `03` 入耳保护与 `04` `G5` CI 门禁、`04` `Centroid(NEW SR+) > 1400 Hz` 与 `≥10 dB` 落差误杀 `01` `NEW SR (~920 Hz, 8 dB 差)`、`04` 偶数 `256` 点 `WaveShaper` 零点精度与 `0.70/0.75` 分歧。
2. **先清「12 项零争议声学共识止血（`A-F1`–`A-F12`）」，锁死「10 项跨报告微参数统一裁定」，再拍「6 大声学战略议题（`A1–A6`）」**：
   - `A-F1`–`A-F12` 覆盖全部现役 8 P0 / 9 P1 声学违约与生命周期隐患，**零分歧、工程首轮全清**（见 §3）。
   - 跨报告微参数正式一锤定音：**D 大调统一调性中心（`A4=440 Hz`）**、**4 子总线并行 Aux Send + 双频段 `RT60 1.15s/0.55s` + 卷积后级 `ReverbReturnDuck`**、**`30 Hz HPF → DynamicsCompressor(-12 dB / 3.5:1 / 8 ms / 180 ms) → 1025 点 C¹ WaveShaper(-1.00 dBFS)`**、**三类硬件延迟自适应 `scheduleAt`**、**`>12 包/30s` 滞回分层旁路防疲劳**、以及 **`Core (+1.58 ≤ +1.80 KB br) + 2 Lazy` 稳守 `≤ 65.00 KB br` 首屏 JS 红线**（见 §4）。
   - `A1–A6` 提炼 6 组正交黄金声学张力与 A/B/C 拍板图谱（见 §5–§6），对齐方向一 `D1–D6` 与方向二 `V1–V6` 风格，用户可直接拍板（或一键锁定全 A 路线）定稿 `DIRECTION3_DESIGN_SPEC.md`。

---

## 一、独立审校记分牌与退修复验闭环记录

| 报告与研究员 | 审校结论 | 独立核验统计（文献/标准 · 公式/代码 · 字节） | 拦截硬伤与闭环修订记录（附消息板 `#seq` 溯源） | 残留复现风险与工程使用警示 |
|---|---|---|---|---|
| **01 音乐预期、奖赏和声与反软 LDW**<br>`audio-reward-harmony`<br>[`01-musical-expectation-reward-and-antildw.md`](./01-musical-expectation-reward-and-antildw.md) | **✅ 修订后通过**<br>（`#8 → #13 → #16` 复验清零） | 抽检 15 篇核心文献 100% 属实（Huron 2006、Margulis 2007、Solberg 2014、Salimpoor 2011/2013、Ferreri 2019 $N=27$、Gold 2019 $N=43/27$、Cheung 2019 $N=39/40$ 745曲/8万和弦、Dixon 2010 $N=40$/2014 $N=96$/2015 $N=157$、Plomp & Levelt 1965、McDermott 2010/2016、Lahdelma & Eerola 2016 $N=410$/2020、Harrison & Pearce 2020、McAdams 1995）；15 组 MIDI→Hz 精确至 `0.01 Hz`，12 组 CBW 精确至 `0.01`。 | **1 处 P1 + 1 处算术微瑕已修（`#13 → #16`）**：<br>1. 修正 §0.1/§0.2/§1.3/§7 混响静默保护机制：放弃无效的前置发送截断，统一对齐 `ConvolverNode` 湿返回后端 `ReverbReturnDuck (15 ms -24 dB)`；<br>2. 修正 §6.1 `D5–E5` CBW 比值 `0.53 → 0.57`（`0.57–0.98 CBW`）；<br>3. *(审校反核确认)* `Dixon et al. (2014)` 经 PubMed `PMID: 23821220` 一手核实原文作者序确为 `Dixon, Harrigan, Santesso, Graydon, Fugelsang, & Collins`，原稿准确并已补注 `PMID/DOI`。 | **① 文化暴露边界**：McDermott et al. (2016) 证明和弦协和偏好受流行/西方和声暴露调节，但 Lahdelma & Eerola (2020) 证实**感知张力梯度**跨群体高度稳健；<br>**② `80/110/150 ms` 静默最优窗**上下限具强心理声学实证，具体档位差异须由 Phase 2 `Exp 1` 行为验证。 |
| **02 拟物材质声学、跨模态触觉与音画锁相**<br>`audio-tactile-sync`<br>[`02-psychoacoustics-tactile-foley-and-av-sync.md`](./02-psychoacoustics-tactile-foley-and-av-sync.md) | **✅ 修订后通过**<br>（`#11 → #15 → #17` 复验清零） | 抽检 12 篇核心论文与标准 100% 属实（ITU-R BT.1359-1、Kaaresoja et al. 2014 `5/19/32 ms`、Spence & Squire 2003、Vroomen & Keetels 2010、Stetson et al. 2006、Shams et al. 2000、Jousmäki & Hari 1998、Guest et al. 2002、Zampini & Spence 2004、Klatzky et al. 2000、Giordano & McAdams 2006、Safari 18.4 `outputLatency` 2025-03 落地及 WebKit 禁用 `vibrate`）；5 类终端延迟补偿表（含 40% 虚报最坏界）独立验算误差 **`0.0 ms`**。 | **2 处 P1 + 1 处数学严谨性已修（`#15 → #17`）**：<br>1. 修复 §3.2 `f_c` 抖动外置越界（`4800×1.06=5088 Hz`），改 `clamp((f_base + 500 v̂)(1+ε_f), 1400, 4800)` 严锁 `[1400, 4800] Hz`；<br>2. 统一 `M01/M04/M09/M13` 及微循环起音下限至 `≥3.0 ms`（对齐 `03` 入耳安全与 `04` `G5` CI），并将 `M06` 目标子总线由 `foilBus` 统一改至 `uiBus`；<br>3. 精确校准 §3.2 连续性表述：明确 $p_{\text{vis}}, f_c, Q$ 全程 $C^0$ 连续，而 $R(u)$ 与 $g_{\text{grain}}$ 在 `0–30%` 连续、于 $u=0.30$ 脆断瞬间主动阶跃泄压（`-4.0 dB`）交棒 `M04`。 | **① 撞击材质细类边界**：Giordano & McAdams (2006) 证实纯声音仅强分“硬弹性 vs 高阻尼”大类，钛箔/钢印/火漆的细腻质感必须依赖与方向二视觉肌理毫秒锁相；<br>**② 蓝牙 A2DP 固有限制**：即时手势（Class I）在蓝牙下固有滞后 `~222 ms`，严禁反推延迟视觉拖拽，须依赖 Fujisaki (2004) 感觉重校准。 |
| **03 听觉疲劳治理、响度预算与混响裁定**<br>`audio-fatigue-mixing`<br>[`03-listening-fatigue-loudness-and-mixing.md`](./03-listening-fatigue-loudness-and-mixing.md) | **✅ 修订后通过**<br>（`#7 → #10 → #12` 复验清零） | 抽检 11 项国际标准与文献 100% 属实（ISO 226:2023 `≤0.6 dB` 修正、Shaw 1974、ITU-R BS.1770-4/-5 [2023]、EBU R128 v5.0 [2023]、Sony ASWG-R001 `-24/-18 LKFS, -1 dBTP`、Fastl & Zwicker 2007 PA 与 `1.75 acum` / DIN 45692、Vickers 2010/2011、Kao 2020、Rankin et al. 2009、Wier et al. 1977、Schouten 1940、Terhardt 1974、WP29 Opinion 04/2012 §3.6）；全 `audio.ts`/`save.ts` 行号 100% 吻合。 | **2 处 P1 DSP 硬伤 + 2 处精度微瑕已修（`#10 → #12`）**：<br>1. 将 `ReverbReturnDuck` 由 `ConvolverNode` 前端移至**后端湿返回（`LPF_W → ReverbReturnDuck → SUM`）**，真正切断已振铃的 `1.15 s` 残响；<br>2. 淘汰固定系数 1-pole 空气阻尼（实测 48 kHz `RT60_high≈0.96 s` 且随采样率漂移），升级为**采样率无关双频段互补分频指数 IR**（$f_c=2.8\text{ kHz}$，`RT60_low=1.15s / RT60_high=0.55s`，`280ms` 高频实算精确 `-29.2 dB < -26 dB`）；<br>3. 校准手机微喇叭 `3f₀` 净声学辐射增益推导（`+16.1~+25.6 dB`）并拆分 Vickers (2010 AES) 与 Vickers (2011 *JAES*) 两篇文献。 | **① 手机扬声器个体差异**：各品牌微喇叭低频截止（`150–250 Hz`）与腔体峰（`2–4 kHz`）离散度大，Missing Fundamental 心跳与 `-3 dB @ 4 kHz` 需在 Phase 2 `Exp 4` 中重点监控 `arm × vp (mobile vs desktop)` 交互；<br>**② ePrivacy 零追踪底线**：连续浮点 `audioVolume` 绝不得进入遥测包头。 |
| **04 现役音频审计、标杆与零外链 DSP 架构**<br>`audio-audit-dsp`<br>[`04-codebase-audio-audit-and-webaudio-dsp.md`](./04-codebase-audio-audit-and-webaudio-dsp.md) | **✅ 修订后通过**<br>（`#9 → #14 → #18` 复验清零） | 逐行复核 `audio.ts`、`store.svelte.ts`（18 处调用点）、`pity.ts:440-442`、`PackStage.svelte`、`PackRevealAndLoops.svelte`、`worker/security.ts:11`、`_headers:16` 全部 100% 属实；全部 5 份 `dist/client/assets/*.js` Brotli-11 体积精确至**单字节**；跨界 GDC 来源 100% 核实（Lawlor & Neumann GDC 2016、Paul Lackey Tecate 啤酒罐、Derek Sakamoto GDC 2015、Chris Alan Grabar & Clean Cuts Interactive）。 | **1 处 P0 漏检 Bug + 2 处跨报告 CI/DSP 硬冲突 + 1 处计数笔误已修（`#14 → #18`）**：<br>1. 补录 P0 致命 Bug `A-05`（`dispose()` 未 `reset()` 致切页/跳过后 10 处二级页与微循环永久哑音），建立 `packEffects` 与常驻 UI/微循环解耦架构及 `G6` 回归断言（总数更新为 23 项：8 P0 / 9 P1 / 6 P2）；<br>2. 修正 `G4`/Layer 2 CI 阈值对齐 `01`/`03`（`Centroid(NEW SR+) ≥ 900 Hz` 且差值 `≥350 Hz`、电平差 `≥6.0 dB`、UR 10 声部）；<br>3. 同步 `03` 双频段 IR、分层防疲劳路由（`τ=0.65/1.35 s`）、奇数 `1025` 点 `WaveShaper (|x|≤0.75)` 与 `280 Hz` 心跳 LPF，对齐 `02` 三类 `scheduleAt`；<br>4. 修正 `store.svelte.ts` 计数为 18 处（15 `play*` + 3 `setMuted`）。 | **① 首屏入口 JS 剩余余量收紧**：三方向合流预计 `62.08–62.30 / 65.00 KB br`（余 `2.70–2.92 KB`），严禁把 `audio-reveal.ts` / `audio-meta.ts` 静态导入入口包（预留将 `M09` SSR/UR 和弦表迁入 `audio-reveal.ts` 再省 `0.35 KB` 的应急阀）；<br>**② Firefox 兼容**：全引擎参数中断严禁裸调 `cancelAndHoldAtTime`，必经 `cancelAndHoldSafe()`。 |

> **审校汇总指标**：独立核验 **38 项**文献/标准/GDC 一手来源（**0 编造**）、全量复核 **30+ 处**源码 `file:line` 与 **5 份**构建产物 Brotli-11 字节、独立脚本复算 **50+ 组**心理声学与 DSP 公式；共发起 **4 轮精准退修（`#10/#13/#14/#15`）** 并完成 **4 轮逐行复验通过（`#12/#16/#17/#18`）**，所有报告间实现零数值矛盾、零 CSP 违规、零契约违约。

---

## 二、方向三「声学心理学复现与工程避坑标尺」（全队共识底线）

在后续定稿 `DIRECTION3_DESIGN_SPEC.md`、编写程序化 DSP 合成器与撰写作品集研究陈述时，OW Cards **严禁踩踏**以下 7 条高发声学心理学与 Web Audio 工程陷阱：

1. **严禁翻前剧透和弦与虚假控制错觉（F2 / Langer 1975）**：`enterRevealing()` 必须 0 声响；`M02` 撕包摩擦参数向量仅是手势运动学 $(u, v)$ 的纯函数（$\partial/\partial\text{rarity}\equiv 0,\;\partial/\partial\text{pity}\equiv 0$）；`M11` 18% 诚实过载逆转在硬保底 $P=1$ 位强制禁播（Ely et al., 2015），且全站严禁“金变紫”反向近失音效（Clark et al., 2009）。
2. **严守反软 LDW 听觉隔离墙（Dixon et al., 2010/2014/2015）**：重复 N/R 自动折粉尘**严禁**播放任何上升大调、纯五度或硬币叮当声（否则诱发与真赢等同的皮肤电唤醒与胜率误判），也**不宜**彻底静音（仍残留误判且形同音频故障），必须锁定为无音高、下行/平直、`≤550 Hz`、`-22~-18 dBFS`、极干（`5%` 湿）的哑光暖纸归档声（`M06`），并与 `S5` 速判答错（温和木质下行 `E4→D4`）双隔离。
3. **摒弃“全程大响度/砖墙压缩/常驻 BGM 才够爽”的响度战争迷思**：ISO 226:2023 与 Shaw (1974) 揭示 `2–5 kHz` 耳道共振峰会施加 `+12~+18 dB` 生理放大；Fastl & Zwicker (2007) 证 $S > 1.75\text{ acum}$ 触发尖锐度烦躁惩罚；Vickers (2010/2011) 与 Kao (2020, $N=3,018$) 证实过度压缩与 Extreme Juiciness 显著拉高听疲与退出率。全站坚持 **0 BGM、日常稳态 `-24~-20 LUFS`、Tier 1→4 `18 dB` 波浪动态反差、硬顶 `≤ -1.00 dBFS`**。
4. **杜绝“无视硬件延迟的机械 `+8 ms`”与“声音抢跑 `>+15 ms`”**：ITU-R BT.1359-1（`+45/-125 ms`）属被动观看容限；主动触控须严守 Stetson et al. (2006) 因果倒置红线（绝不抢跑 `>+15 ms`）与 Kaaresoja et al. (2014) 触屏质感边界（`70–100 ms`），同时纳入 Blink/WebCore `DynamicsCompressorNode` 内置 **`6 ms` lookahead**，绝不延迟用户主动拖撕视觉去迁就蓝牙延迟（Vroomen & Keetels, 2010）。
5. **破除“全总线串入长混响”与“前置切断就能清空静默真空”的 DSP 误区**：`ConvolverNode` 拥有长达 `1.20 s` 的卷积记忆；仅在 `M07` 静默入口停送干声或切断前置发送无法消除已振铃残响，会彻底抹平 Huron (2006) 对比效价真空；唯有**并行干湿发送 + 卷积后级 `ReverbReturnDuck` + 采样率无关双频段 IR** 方能在 `80/110/150 ms` 静默窗内拉出 `≥35 dB` 实测真 RMS 深坑。
6. **绝不绕过硬 CSP `worker-src 'none'` 与移动端硬件限制**：`apps/web/public/_headers:16` 锁死 `script-src 'self'` 与 `worker-src 'none'`——**100% 禁止 `AudioWorklet`、`ScriptProcessorNode`、`blob:` 脚本与任何外部采样文件**；同时正视 iOS Safari 全系无 `navigator.vibrate` 及手机微喇叭 `<150 Hz` 物理滚降，以单节点 `PeriodicWave` 缺失基频谐波（Schouten, 1940; Terhardt, 1974）与极干近场瞬态代偿实现零指纹全端一致质感。
7. **守护 `Exp 2 A_opaque` 零泄露与 ePrivacy 零追踪红线**：`SafeAudioEngine v2` API 类型签名物理切断 `PityState`（$\partial\mathcal{A}/\partial\text{pity}\equiv 0$）；新增本地音量偏好遵循 WP29 Opinion 04/2012 §3.6 严禁关联遥测 ID，且**绝对禁止将连续浮点 `audioVolume` 上报至任何遥测包头**（防跨会话伪指纹化，遥测仅维持布尔 `ctx.audio`）。

---

## 三、方向三声学共识止血清单（`A-F1`–`A-F12`，首轮必清零）

无论用户在第六节 `A1–A6` 战略议题中如何拍板，以下 **12 项经四份报告交叉取证且实机代码坐实的声学违约、致命 Bug 与安全护栏** 均属零争议底线，工程首轮实施必须 100% 清零：

| 编号 | 级别 | 整合来源 | 实证源码精确位置 (`file:line`) | 缺陷实质与锁定工程止血规格 |
|---|---|---|---|---|
| **A-F1** | **P0** | `01/04` | `store.svelte.ts:638`、`store.svelte.ts:546-551` | **根除翻前剧透和弦（F2）**：彻底删除 `enterRevealing()` 内的 `playRevealChord(batch.maxRarity)` 调用；`M07` 蓄力期严禁播任何稀有度标识和弦或音高徽记，完整和弦严格延迟至单卡真实翻开瞬间（`M09 130 ms` / `M10` 慢推终拍）。 |
| **A-F2** | **P0** | `01/02/03/04` | `store.svelte.ts:675`、`audio.ts:430-431` | **建立反软 LDW 听觉隔离墙（F10/`M06`）**：`flipFocusCard` 区分 `rec.isNew` 且为全重复 N/R 包建立独立 `M06`（`120 ms`）分支——固定路由 `uiBus`（湿 `5%`）、0% 谐波音高比、下降滤波轮廓、频谱重心 `≤550 Hz`、峰值 `-22~-18 dBFS`（较 `NEW SR` 低 `≥6 dB`）、`65 ms` 合并门禁，绝无上升大调或硬币叮当。 |
| **A-F3** | **P0** | `01/04` | `packages/core/src/pity.ts:440-442`、`store.svelte.ts:542-551, 626-630` | **修复 18% 过载逆转音频剧透与硬保底禁播（F6/`M11`）**：硬保底位（`ssr_hard`/`ur_hard`, $P=1$）禁置 `overloadReversal`；合法 18% 命中时 `M07` 不提前泄真稀有度，`M11` 按 `0 ms` 截断 `Dmaj7` 紫框轻蓄 → `220–350 ms` 微颤升压 → `350 ms` `38 ms` 晶裂脆响 → 接真 SSR/UR 解决。 |
| **A-F4** | **P0** | `04` + 审校独查 | `audio.ts:48-54`、`store.svelte.ts:348, 710, 1179, 1196`（波及 `L421, 787..1002` 共 10 处） | **根治 `dispose()` 持久挂死掐死全站二级页音频 Bug**：将开包周期专用 `packEffects` 与全站常驻 UI/二级视图/微循环声部彻底解耦（`/supply`、`/binder`、`selectPack`、非开包微循环不再绑定易中止的 `packEffects`），且 `leavePackStageIfNeeded` / `skipReveal` / `importSaveJson` / `resetLocalSave` 统一改调 `packEffects.reset()`。 |
| **A-F5** | **P0** | `01/03/04` | `audio.ts:163-176, 222-237, 384-388` | **清除混响穿透 `M07` 静默真空与后级削波风险**：废除压缩器后置全串 `1.4s` 无滤波混响，重构为并行 Aux Send + `convolver.normalize = false` + 卷积后级 `ReverbReturnDuck`（`M07` 静默 `15 ms` 压降 `-24 dB`，揭示 `8 ms` 复原 `1.0`）；`M07` 干声 `12 ms` 压降至 `0.0003`（相对跌落 `≥55–60 dB`）；压缩器与 `-1.00 dBFS` $C^1$ `WaveShaper` 移至混响合流之后兜底防削波。 |
| **A-F6** | **P0** | `02/03/04` | `audio.ts:12, 48-70, 125-129, 250, 311, 325, 443-446` | **清零节点内存泄漏与咔嗒/中止爆音**：引入 `VoiceHandle` + `onended` 摘除与全链节点（含中间 `BiquadFilter`/`Gain`）`disconnect()`；硬顶 `MAX_VOICES = 16` 优先级抢占；`AbortSignal` 执行 `10 ms` 线性淡出再 `stop()`；全站起音 `attackSec ≥ 0.003 s`（零阶跃起音）；全站禁 `exponentialRampToValueAtTime(0)`；`cancelAndHoldSafe()` 兼容 Firefox。 |
| **A-F7** | **P0** | `04` | `audio.ts:203-205`、`store.svelte.ts:300-306, 312-322, 1195-1206`、`PackStage.svelte:85-98`、`PackRevealAndLoops.svelte:49` | **修复移动端音频死锁与状态脱节**：`ensureContext()` 双判 `suspended`/`interrupted` 并监听 `statechange`；`pointerdown`/`keydown` 首次手势预解锁（噪声池 `<0.5 ms` 同步构建，IR 延后一微任务/rAF 挂载避免首帧卡顿）；`visibilitychange: hidden` `15 ms` 淡出并 `suspend()`；`setMuted(true)` 淡出后 `suspend()` 节电；`resetLocalSave()` 补同步 `setMuted(false)`；`destroy()` 调 `ctx.close()`；`answerBlitz` 裸 `setTimeout` 入控制器托管。 |
| **A-F8** | **P0** | `01/02/04` | `store.svelte.ts:425-448, 486, 675, 757`、`PackStage.svelte:85-127` | **补齐 `M01–M05` 撕包闭环与 `M09/M10` 音画锁相慢推**：补齐 `M01` 触箔（`≤50 ms`）、`M02` $p_{\text{vis}}(u)$ 阻尼连续映射、`M03` `15–29.9%` 柔和回皱（`<15%` 严禁发声）、`M05` `180 ms` 快捷撕封（`0/42 ms` 2 粒 + `100 ms` 气爆）；补齐 `M09` 翻纸掠声+`130 ms` 过零落音与 `M10` `800 ms (0/280/560 ms)` 三阶 / 极速保护 `480 ms (0/240 ms)` 二阶慢推乐谱。 |
| **A-F9** | **P1** | `01/02/04` | `store.svelte.ts:528-551`、`audio.ts:398-416` | **修复减动效心跳溢出（`218.6 ms` 撞车）与全站减动效协同**：`prefers-reduced-motion` 下 `M07` 锁 `120 ms/0 ms` 彻底跳过长 Riser/心跳/静默真空；同步前移缩短动画后的声音触发锚点——`M05(100→60 ms)`、`M09(130→0 ms)`、`M11(350→140 ms 平滑转调)`、`M13(125→30 ms)`、`M14(280→40 ms)`，杜绝视觉先完而孤立音效滞后穿帮。 |
| **A-F10** | **P1** | `03/04` | `audio.ts`、`store.svelte.ts` | **落地 `Exp 2 A_opaque` 声学零泄露防火墙**：编译期切断 `SafeAudioEngine v2` 对 `PityState`/`ssrPity`/`urPity`/`effectiveRates` 的一切入参依赖，并在 Phase 1 `Exp 2` 全 3 臂统一不对 25 抽中继 / 100 抽软保底播放专属提示音，单测断言 `A_opaque` 下跨保底全周期调用与 PCM 输出 100% 位级一致（$\partial\mathcal{A}/\partial\text{pity} \equiv 0$）。 |
| **A-F11** | **P1** | `01/02/04` | `store.svelte.ts:787, 813, 835, 855, 891, 915, 967, 1002`、`BinderView.svelte`、`SupplyView.svelte` | **补全 `S4/S5/S7/S8` 从属微循环听觉家族并去 `S5` 错播**：修复速判 `0/3` 播 `R` 升调和弦，补齐 `S5` 3 层无稀有度翻纸、`800 ms` 门禁默认静音、答对清脆短音 vs 答错温和翻纸+`E4→D4` 柔降、加心愿轻标；补齐 100% 原创 Ult 100% 满格（`+320 ms` 错峰）与 `Q` 三卡展开；补齐 `M13` `125 ms` 钢印、`M14` `280 ms` 火漆、`M15` `95/110 ms (≤980 ms)` 五声级联、`M16` 隐钟 CDR/满券/留门锁铆钉/休整拆包；`S8` 章节卡“继续/收手”双按钮同音等权。 |
| **A-F12** | **P1** | `01/03/04` | `apps/web/public/_headers:16`、`worker/security.ts:11`、`apps/web/test/` | **锁定硬 CSP 零违规、确定性 PRNG 与三层零人耳 CI 门禁**：硬禁 `AudioWorklet`/`ScriptProcessorNode`/`blob:`/外链采样；噪声池与 IR 采用 `mulberry32` 确定性 PRNG；落地 Vitest `MockAudioContext`（`G1–G7`）+ Playwright `OfflineAudioContext` 真 PCM（0 `NaN`/0 削波 `≤0.92`、`M07 ≥35 dB` 深坑、`M06` vs `NEW SR+` 频谱重心、缺失基频带通比）+ 静态 CSP/Brotli-11（入口 JS `≤65.00 KB br`）三层自动化 CI。 |

---

## 四、跨报告微参数统一裁定表（`DIRECTION3_DESIGN_SPEC.md` 唯一工程口径）

经独立核查与跨报告一致性仲裁，以下 **10 项核心与次级声学微参数** 正式锁定全项目唯一口径，彻底消除 `01/02/03/04` 之间及与旧架构文档之间的所有微小参数差：

| # | 参数域 | 报告间原始差异 / 旧基线冲突 | **总控正式裁定唯一规范值** | 裁定依据与工程校验 |
|---|---|---|---|---|
| **1** | **主总线混响架构与 RT60** | 现役 `audio.ts:164` 全局后置多项式 `1.4 s` vs 旧架构 `ARCHITECTURE_PLAN.md:95` `1.6 s` vs `01/02` 个别事件湿发送微差 | **4 子总线前置并行 Aux Send**（`Foil 0.03 [-30.5 dB]`、`UI 0.05 [-26.0 dB]`、`Riser 0.18 [-14.9 dB]`、`Impact` 分层：`Tier 2 0.16 / Tier 3 0.26 / Tier 4 0.34`；仅 `M01` 触箔与 iOS 代偿允许 `0%` 直出）+ 湿声带通（`200 Hz HPF` + `5.5 kHz LPF`）+ **采样率无关双频段互补分频指数立体声 IR**（$f_c=2.8\text{ kHz}$、$\alpha_c=1-e^{-2\pi f_c/f_s}$、**`RT60_low = 1.15 s` / `RT60_high = 0.55 s`**、总长 `1.20 s`、`12 ms` Pre-Delay、`6 ms` 软起音、`convolver.normalize = false`、单声道能量 `E_c = 0.16`、`450 KiB`）+ **卷积后级 `ReverbReturnDuck`**（`M07` 静默入口 `15 ms` 压降 `-24 dB`，揭示 `8 ms` 复原 `1.0`） | 彻底终结 `1.4s vs 1.6s` 悬案；`280 ms` 处高频已衰至 `-29.2 dB` 零前向掩蔽，`M07` 静默真 RMS 跌落 `≥35 dB`，`M12` `1100 ms` 移动首扫收尾刚好落至 `-60 dB`。 |
| **2** | **全站统一调性中心** | 现役 `audio.ts:429-440` 四套调性分裂（`C / D / E / C`） | **D 大调（`A4 = 440.00 Hz`, 12-TET）**：`M07` `55.00 Hz` 心跳为属音 `A1`（MIDI 33），与缺失基频谐波（`A2 110 / E3 165 / A3 220 Hz`）100% 属五度协和；五档和声宽排列零粗糙（相邻 $\Delta f/\text{CBW} \ge 0.63$，`UR` 10 声部刻意省 `D5` 避开 `0.27 CBW` 粗糙峰）；全部 `S4/S5/S7` 耳标与 `M15` 五声级联（`D-E-F#-A`）共用 D 大调坐标 | 强化 Salimpoor (2013) STG–NAcc 内部预测模板学习，令翻卡与 `M15` 级联自然构成 **V → I** 正格解决。 |
| **3** | **主总线母带压限与软削波** | 现役压缩器 `-14 dB / 4:1 / 5ms / 140ms` 无软削波；`03` 提 `2049` 点 vs `04` 初稿提 `256` 点 `|x|≤0.70` | `30 Hz` 次声 HPF（$Q=0.707$）→ `DynamicsCompressorNode`（**`-12 dB` / `knee 10 dB` / `ratio 3.5` / `attack 8 ms` / `release 180 ms`**，含内置 `~6 ms` lookahead）→ **奇数 `1025` 点 $C^1$ `WaveShaperNode`**（`i=512` 精确 `x=0`、`|x|≤0.75 [-2.50 dBFS]` 100% 线性零染色、渐近硬顶 **`0.89125 = -1.00 dBFS`**、`oversample="2x"`）→ 幂律 `MasterGain`（$v^{1.8}$，默认 `v=0.80 → 0.669 [-3.49 dB]`） | 日常 Tier 1–2 零压缩抽吸（保 Vickers 动态呼吸），最坏 16 声部并发 `0 NaN`、`≤-1.00 dBTP` 零数字削波，且 `1025` 点在软拐区保留 `128` 采样精度、内存仅 `4 KiB`。 |
| **4** | **A/V 硬件延迟自适应补偿 (`scheduleAt`)** | 方向二固定 `+8 ms` 未计入硬件延迟与压缩器 `6 ms` lookahead | 锁定 `02` 三类自适应补偿：`L_pipe,comp = 0.006 + clamp(baseLatency‖0, 0, 0.060) + 0.70 * clamp(L_out_est, 0, 0.120)`（`Safari ≥18.4` 读真 `outputLatency`，低版本回退先验），$\delta_{\text{comp}} = \mathrm{clamp}(L_{\text{vis}} + 0.008 - L_{\text{pipe,comp}}, -0.080, +0.014)$：<br>· **Class I**（即时触控 `M01–M04/M08/M16`）：`clamp(δ_comp, 0.003, 0.014)`；<br>· **Class II**（等时 `M05/M15` + `M07` 配对截断）：锁死节拍间距与 `80/110/150 ms` 静默无畸变；<br>· **Class III**（编舞冲击 `M06/M09/M10/M11/M13/M14`）：`t0 + max(0.003, τ_k + δ_comp)`（移动端/蓝牙最多安全预发 `80 ms`） | 桌面稳锁 `[-16, +8] ms` 零抢跑，移动端去冗余且把 `M09/M10` 滞后拉回 `~16–26 ms`，闭合证明驱动虚报 `40%` 仍满足 $\Delta t_{\text{eff}} \le +4.0\text{ ms} \ll +15\text{ ms}$。 |
| **5** | **`>12 包/30s` 防耳疲斜率与分层隔离** | `04` 初稿 `2s/6s` 且全 `Impact` 旁路 vs `03` 滞回 `1.95s/4.04s` 且仅保护态 Tier 3–4 旁路 | **统一锁定 `03` 滞回分层旁路状态机**：进入 `(packsIn30s > 12 && openActionsIn30s >= 3) || rapidSkipsIn30s >= 5`，退出 `packsIn30s <= 8 || idle >= 12 s`；共享 `isFatigueSofteningActive` 同步驱动方向二 Tier 2 视觉腰斩；`fatigueFilter (highshelf 4 kHz -3.0 dB)` + `Foil/UI -1.5 dB`（进入 $\tau=0.65\text{ s} / t_{95}=1.95\text{ s}$，恢复 $\tau=1.35\text{ s} / t_{95}=4.04\text{ s}$），作用于 **`Foil / UI / Tier 1–2 Riser & Impact`**；**仅 `smartSuspenseProtect === true` 时 `Tier 3–4 (NEW SSR/UR/仪式)` 100% 旁路原音**；8s 连抽五声上限同步柔退至 `+4 st` | 兼顾隐蔽无感切入（无“突然捂耳”感）、日常长局降噪护耳、与 `NEW SSR/UR` 额外 `+3 dB` 高频去习惯化反差。 |
| **6** | **首屏 JS 体积分配（`≤65.00 KB br`）** | 现役 `57.30 KB br`（旧 `audio.ts` 占 `1.87 KB br`），方向二已锁定占用 `≤+3.20 KB br` | **方向三首屏净增量硬上限 `≤ +1.80 KB br`**（实算目标 `+1.58 KB br`）：`audio-core.ts (~3.45 KB br)` 仅留引擎骨架 + 3 原语 + 首屏 `UI/M01–M07/M09`；非首屏配方全入 0ms 预加载 `audio-reveal.ts (~0.85 KB br)` 与按需 `audio-meta.ts (~0.65 KB br)`。三方向合流入口 JS **`≤ 62.30 KB br`**（留 `≥ 2.70 KB br` 给方向一 core 与编译波动；若逼近 `63.5 KB` 启动应急阀将 `M09` SSR/UR 表迁入 `audio-reveal.ts` 再省 `0.35 KB`） | 全首屏阻塞总计稳控 `~110–118 / 150.00 KB br`，0 外链、0 `AudioWorklet`。 |
| **7** | **全站最小起音下限与 `M02` 拖撕最小节流** | `02` 初稿起音 `0.5–2 ms` vs `03` 入耳防 `<3 ms` / `04` `G5 ≥3 ms`；`M02` 下限 `02` `36 ms` vs `03` `40 ms` | **全站瞬态起音硬地板 `attackSec ≥ 0.003 s (3.0 ms)`**（`M01/M04/M09段2/M13` `3.0 ms`，常规与账本 `6–18 ms`）；**`M02` 颗粒间隔锁定 `clamp(50 - 14 v̂, 38, 50) ms`**（常规拖速精确落 `42.0 ms`，快划硬底 `38 ms` = `26.3 Hz` 远避 `70 Hz` 粗糙峰且保留速度弹性） | 100% 满足入耳式瞬态安全、零阶跃咔嗒与 `G5` CI 硬门禁。 |
| **8** | **`S5` 球探速判答错音色规格** | `01` 锁 `E4→D4` 柔和 `triangle (-16 dBFS)` vs `02` 锁暖棉纸翻页 `(-20 dBFS)` + `E4→D4` `sine (-20 dBFS)` | **融合锁定**：暖棉纸翻页底衬（粉噪 `BP 920→520 Hz`, `-20 dBFS`, `95 ms`）+ 极柔和木质 `triangle` 下行大二度 **`E4 (329.63) → D4 (293.66 Hz)`**（`LPF 950 Hz`, 步距 `60 ms`, **`-18 dBFS`**, `uiBus` 湿 `5%`） | 严格落入 `Audio Tier 1 (-22~-18 dBFS)` 非羞辱静谧区，既与 `M06` 无音高账本清晰分层，又杜绝红屏蜂鸣压迫感。 |
| **9** | **预构建确定性噪声缓冲池与缺失基频心跳** | `02` 提 `0.6 s` 白/粉噪 vs `04` 提 `1.0s/1.0s/0.6s` 三色噪；心跳 LPF `04` 初稿 `320 Hz` vs `03` `280 Hz` | 锁定 `mulberry32` 确定性 PRNG 一次性构建三色噪声池（`white 1.0 s + pink 1.0 s + brown 0.6 s`，共 `487.5 KiB` @ 48 kHz）；缺失基频心跳锁定单节点 `PeriodicWave`（`imag = [0, 1.0, 0.42, 0.24, 0.10]`, `disableNormalization: false`, `55→38 Hz`, `18 ms` 软起音, **`280 Hz` 2 阶 LPF**） | 兼顾抗机关枪宽偏移窗口、`M14` 火漆红噪厚实感、手机微喇叭 `+16~+25 dB` 净辐射增益与跨 CI 波形 100% 可复现。 |
| **10** | **`M06` 重复账本路由与反 LDW CI 硬断言** | `02` 初稿 `M06` 走 `foilBus` vs `03/04` 走 `uiBus`；`04` 初稿 `NEW SR+` 重心 `>1400 Hz` / 差值 `≥10 dB` 误伤 `01` `NEW SR` | `M06` 全重复账本与单卡重复折尘**统一路由 `uiBus`（湿 `5%`）**；反软 LDW 自动化 CI 硬断言统一锁定：**`Centroid(M06) ≤ 550 Hz`（容差 `< 650 Hz`）**、**`Centroid(NEW SR+) ≥ 900 Hz`**、**`Centroid(NEW SR+) - Centroid(M06) ≥ 350 Hz`**、**`peak_dB(M06) ≤ peak_dB(NEW SR+) - 6.0 dB`**、0 窄带谐波峰（`>-45 dBFS`）、时长 `≤ 135 ms` | 100% 兼容 `NEW SR (Dmaj7 ~920 Hz, -10 dBFS)` 与 `M06 (~420 Hz, -18 dBFS)`，CI 零误报且防回归铁壁。 |

---

## 五、跨视角黄金声学张力提炼（6 组核心权衡）

这 6 组张力揭示了 OW Cards 方向三的核心设计本质——绝非盲目堆砌“更响、更炫”的特效，而是在心理预期深度、跨模态拟真、防长局听觉疲劳、硬 CSP/首屏体积与实验洁净度之间寻找最优均衡点：

1. **张力 1：「悬停探索掌控感（跨模态对齐 `V3-A`）」vs「盲猜高不确定性张力（高 $H$ 伏隔核激活）」** — *`01` × `02` × Dir2 `V3-A`*  
   方向二 `V3-A` 已锁定 5 档悬停微光，声音若做 5 档无三/七音纯音色微光可实现 100% 视听咬合与无障碍探索；但若收敛为“常规冷雾 vs 高能热晕”2 档或干脆静音，则能把“SR 还是 UR？”的悬念方差保留到真正翻牌瞬间（对应 `A1`）。
2. **张力 2：「UR 殿堂建筑展厅宏伟尾韵」vs「`M07` `80–150 ms` 静默真空纯净度与连抽抗浑浊」** — *`03` × `01` × `04`*  
   现役全局串联混响把静默真空糊成回声澡堂；纯干声虽绝对干净却令 UR 殿堂卡和火漆失去空间神圣感。并行 Aux Send + 双频段阻尼 IR + 卷积后级 `ReverbReturnDuck` 以仅增数个 `GainNode` 的极小成本实现“近场钛箔极干 × 静默绝对真空 × UR 丝绒展厅”三得（对应 `A2`）。
3. **张力 3：「主动触控毫秒锁相与全息把玩魔法感」vs「多端硬件延迟漂移与长局高频耳疲」** — *`02` × `03` × `04`*  
   机械固定 `+8 ms` 在 Android/蓝牙下白白拖慢音画，而过度补偿又冒声音抢跑违背因果的风险；同样，`CLIMAX_HOLD` 3D 把玩叠金属折射丝音虽初见惊艳，却在桌面阅读考据时制造 `3–7 kHz` 持续耳疲并破坏生态真实与 `M13` 钢印信噪比（对应 `A3`）。
4. **张力 4：「20–120 包长局护耳减压（压低 `audio_mute_rate`）」vs「珍贵 `NEW SSR/UR` 出货时的极致通透爆发」** — *`03` × `01` × Dir2 §3.2*  
   在主总线一刀切施加 `>4 kHz -3 dB` 会让连抽后辛苦抽出的 UR 发闷泄气；而在 `smartSuspenseProtect === true` 下为 Tier 3–4 开放高频旁路并配滞回时间常数与 3 槽防连撞微变体，可把防疲劳转化为放大高潮对比效价的杠杆（对应 `A4`）。
5. **张力 5：「手机微喇叭/入耳耳机/桌面三端听感一致性与音量自由」vs「零设备指纹、顶栏 `≤320px` 零碰撞与公共场合礼貌」** — *`03` × `04`*  
   仅有“开/关静音”二元键会迫使边听音乐边开包的玩家点静音；但直接把滑块硬塞进顶栏会打破 `≤320px` 3 列 Grid 无碰撞红线，把浮点音量发给遥测又构成隐私指纹风险；iOS 17+ 实体静音键则需在“公共场合不社死”与“用户手动点开声音却听不到”之间取得礼貌平衡（对应 `A5`）。
6. **张力 6：「16 个完整拟物声学锚点与三层零人耳 CI」vs「硬 CSP `worker-src 'none'`、`≤65 KB br` 首屏 JS 与 `Exp 2/4` 实验零污染」** — *`04` × `03` × Dir1 `D6-A`*  
   入口 JS 叠加方向二后仅余 `4.50 KB br` 共享空间，必须在 `Core + 2 Lazy` 模块边界与极简原语设计上严丝合缝；同时还需在不触碰 `Exp 2 A_opaque` 零泄露（含 25 抽中继 / 100 抽软保底禁播专属音）的前提下，为 Phase 2 `Exp 4` 预留伦理合规的三臂对照参数（对应 `A6`）。

---

## 六、方向三关键决策拍板图谱（`A1–A6` 黄金张力 × 方案 A/B/C 对比）

以下 **6 项正交决策议题（`A1–A6`）** 风格全面对齐方向一 `D1–D6` 与方向二 `V1–V6`（**方案 A 始终代表“极致心理学纵深 × 严守工程红线与伦理边界”的推荐路线**，方案 B/C 代表具有真实权衡差异的务实或替代选项），可供用户逐项拍板或一键确认全 A 路线，直接冻结 `DIRECTION3_DESIGN_SPEC.md`：

### 议题 A1：全站调性中心、五档和声库与 `M08` 匿名卡背悬停微光信息粒度
> **核心张力**：统一 D 大调零粗糙五档和声已形成共识，但 `M08`（`≥120 ms` 悬停/长按/聚焦匿名卡背）的声音微光应与方向二 `V3-A` 5 档视觉精确 1:1 对齐，还是刻意收敛为 2 档模糊热感/静音以保留盲猜不确定性？

| 备选路线 | 核心声学设计规格 | 学术与跨方向依据 | 优势 | 代价 / 风险 |
|---|---|---|---|---|
| **A1-A（推荐）**<br>统一 D 大调五档宽排列和声 × **`M08` 5 档无三/七音纯音色微光** | ① 统一 **D 大调（`A4=440 Hz`）**，与 `M07` `55 Hz = A1` 心跳天然构成 V→I 解决；五档宽排列零粗糙（`N` 无音高哑光拍 → `R` `D5` → `SR` `Dmaj7` → `SSR` 铜管 `Dmaj9` → `UR` 10 声部瀑布 `Dmaj9` 省 `D5`）；<br>② **`M08` 5 档纯音色微光**（`≥120 ms`、`-28~-20 dBFS`、`600 ms` 冷却、并发限 1）：`N` 空气拂 / `R` 单音 `D4` / `SR` 柔动 `D4+A4` / `SSR` 暖金 `D4+A4+E5` / `UR` 棱镜 `D4+A4+E5+D6`，**刻意省略三音 `F#4` 与七音 `C#5`**，绝不剧透完整翻卡和弦。 | Salimpoor (2013) STG–NAcc 模板；Lahdelma & Eerola (2016 $N=410$, 2020)；Plomp & Levelt (1965)；McAdams (1995)；1:1 咬合已锁定 Dir2 `V3-A` | 视听信息密度 100% 同步；像《炉石》一样支持玩家先“摸牌”再自定压轴翻牌顺序；无障碍/低视力用户可无剧透感知每张卡热度，且真翻开时完整大七/大九和弦仍具爆发力。 | 频繁悬停熟练玩家在翻牌前已大致知晓稀有度档位（但选手身份/OVR/`NEW!`/18% 过载仍保高信息缺口）。 |
| **A1-B（盲猜张力备选）**<br>统一 D 大调和声 × **`M08` 2 档模糊热感微光** | 保留全部 D 大调五档和声与双档慢推；仅将 `M08` 悬停微光合并为 2 档：**常规冷感（`N/R`）** 哑光空气拂（`-27 dBFS`）vs **高能热感（`SR/SSR/UR`）** 统一温暖开放纯五度 `D4+A4`（`-22 dBFS`）。 | Cheung et al. (2019) 高 $H$ 伏隔核激活；Ely et al. (2015) 信念方差 | 把“这张热卡究竟是 SR、SSR 还是 UR？”的听觉不确定性保留至点击翻牌瞬间，连扫 3 卡声音最克制。 | 与已锁定的方向二 `V3-A` 5 档视觉微光（色温+几何+节拍）存在视听分辨率不对称（看得出 UR 棱镜边但听感与 SR 相同）。 |
| **A1-C（极简降噪备选）**<br>统一 D 大调和声 × **`M08` 0 悬停音** | 保留 D 大调五档和声与慢推，`M08` 悬停/长按/聚焦全程 **0 声响**，所有声学能量留待 `M09/M10` 翻开瞬间释放。 | 极端低打扰设计 | 绝对零悬停误触与听觉负担，省 `~150 B` 配方代码。 | 视觉有 5 档呼吸而听觉全静，割裂跨模态触感联结；键盘/低视力用户失去悬停听觉线索。 |

---

### 议题 A2：主总线混响拓扑、RT60 正式裁定与 `M07` 静默反差真空保护
> **核心张力**：现役 `audio.ts:164`（`1.4s` 全局后置）与旧架构文档（`1.6s`）口径冲突且均会破坏 `M07` `80/110/150 ms` 静默反差；空间质感、静默纯净度与复杂度应如何平衡？

| 备选路线 | 核心声学设计规格 | 学术与工程依据 | 优势 | 代价 / 风险 |
|---|---|---|---|---|
| **A2-A（推荐）**<br>**4 子总线并行 Aux Send + 双频段 `RT60 1.15s/0.55s` + 卷积后级 `ReverbReturnDuck`** | ① `Foil 3%` / `UI 5%` / `Riser 18%` / `Impact` 分层 `16%/26%/34%` 并行送入 `200 Hz HPF → ConvolverNode (normalize=false) → 5.5 kHz LPF → ReverbReturnDuck → MasterSum`；<br>② 采样率无关双频段互补分频指数 IR（$f_c=2.8\text{ kHz}$, **`RT60_low = 1.15 s` / `RT60_high = 0.55 s`**, `1.20 s` 缓冲, `12 ms` Pre-Delay, `450 KiB`, 延迟 1 微任务构建）；<br>③ **`M07` 静默入口后级 `ReverbReturnDuck` `15 ms` 压降 `-24 dB`**，揭示 `8 ms` 复原 `1.0`。 | Huron (2006) 对比效价；Fastl & Zwicker (2007) 前向掩蔽；`280 ms` 高频精确 `-29.2 dB`；`1100 ms` 收尾精确 `-60 dB` | 同时实现“指尖钛箔极干近场 × `M07` 静默实测 `≥35 dB` 深坑 × `SSR/UR` 建筑策展厅丝绒尾韵”；跨 44.1/48/96 kHz 完全一致；仅多 4 个轻量 `GainNode`（`<0.3 KB br` JS）。 | 需维护 `450 KiB` 立体声 IR 缓冲与 1 条后级门控调度（静音/切后台 `suspend()` 自动 0 CPU 消耗）。 |
| **A2-B（务实最小改动备选）**<br>简化单母线短指数混响（`RT60 = 0.85 s` · 低湿比 `0.08`） | 保留单一混响发送（移至压限之前），仅将 IR 换为指数 `RT60 = 0.85 s` + `200 Hz` 切泥，并将全站湿比统一压低至 `0.08`，不做分总线发送与后级 `ReverbReturnDuck`。 | 最小化节点图重构量 | 工程最简，比现役 `1.4 s` 显著减轻泥泞与静默渗透。 | 失去“日常极干 vs UR 宏伟空间”的稀缺感阶梯，且 `0.08` 湿尾仍会轻度软化 `M07` `80 ms` SR 静默崖壁。 |
| **A2-C（极致省电纯干声备选）**<br>彻底移除 `ConvolverNode`（100% 纯干声） | 删除卷积混响节点与 IR 缓冲，仅靠合成包络衰减表现空间感。 | 零卷积 CPU 与内存开销 | 省 `450 KiB` 内存与极低端机卷积开销，静默真空天然 100% 纯净。 | `UR` 殿堂瀑布、`M14` 火漆与耳机端明显偏干偏扁，显著削弱作品集级声学质感与入耳防头中压迫体验。 |

---

### 议题 A3：跨平台音画锁相调度（`scheduleAt`）与 `M12` `CLIMAX_HOLD` 把玩声场边界
> **核心张力**：如何在桌面不抢跑、移动端/蓝牙不拖影的前提下处理多端延迟？在 `CLIMAX_HOLD` 把玩 3D 全息卡时，是否应为全息折射叠加微弱金属丝音？

| 备选路线 | 核心声学设计规格 | 学术与工程依据 | 优势 | 代价 / 风险 |
|---|---|---|---|---|
| **A3-A（推荐）**<br>**三类硬件延迟自适应 `scheduleAt` × `M12` 纯混响自然静默 × iOS 近场代偿** | ① `scheduleAt` 纳入 `6 ms` 压缩器 lookahead + `baseLatency` + `0.70 × clamp(outputLatency, 0, 0.120)`：Class I 即时触控 `[3, 14] ms`（永不拖慢拖拽视觉）、Class II 锁死等时节拍与 `M07` 配对静默、Class III 编舞冲击（`M06/M09/M10/M11/M13/M14`）安全预发最多 `80 ms`；<br>② **`M12` `CLIMAX_HOLD` 全程 0 新增持续节点**，仅让终态混响自然衰减入静谧留白；<br>③ Android 极简克制震动词表（`M04 12 / M13 10 / M14 18 ms`，禁 `M06/S5`），iOS Safari 启用极干瞬态 `+1.5–2.0 dB` + 二次谐波跨模态代偿。 | ITU-R BT.1359-1；Kaaresoja (2014)；Stetson (2006) `≤+15 ms`；Vroomen & Keetels (2010)；Gaver (1993) 生态真实；Hoggan (2008)；40% 虚报闭合证明 $\Delta t_{\text{eff}} \le +4.0\text{ ms}$ | 桌面紧锁 `[-16, +8] ms`，iOS/Android `M09/M10` 滞后由 `55–84 ms` 压回 `16–26 ms`；`M12` 100% 生态真实、零 `3–7 kHz` 悬停耳疲并把极致信噪比留给 `M13` 钢印。 | `scheduleAt` 需 `~250 B br` 延迟估计逻辑；移动端单指滑倾全息时无附加摩擦声。 |
| **A3-B（UR 首扫微加料备选）**<br>三类自适应 `scheduleAt` × **`M12` 仅 `UR` 移动首扫单次轻拂** | 锁相与触觉代偿同 A3-A；唯独对全库 `0.35%` **`UR` 在移动端 `1100 ms` 自动对光首扫**（`300–900 ms` 窗）叠加 1 次极轻空气丝光（`BP 4200→5800 Hz`, `-30 dBFS`, `450 ms`），其余所有拖倾与非 UR 保持全静默。 | 稀缺仪式局部增强（0 悬停循环耳疲） | 赋予殿堂 UR 一次专属“棱镜开窗”轻呼吸，同时避开桌面悬停耳疲。 | 增加 `~120 B` 特例逻辑，且 `-30 dBFS` 在 UR 终态混响未退净时易被部分掩蔽。 |
| **A3-C（极简静态调度备选）**<br>固定 `currentTime + 0.008` × `M12` 全静默 | 沿用方向二固定 `+8 ms` 偏移（不读取 `baseLatency`/`outputLatency`），`M12` 纯静默，无 iOS 近场微增益代偿。 | 最小化代码复杂度 | 调度实现极简（`<50 B`）。 | Android Chrome 与蓝牙耳机下 `M09/M10/M13/M14` 承受 `80–230 ms` 音画脱节，损害拟物触感（Guest et al., 2002 延迟削弱错觉）。 |

---

### 议题 A4：长局防耳疲机制（`>12 包/30s` 分层衰减、微变体与 8s 连抽升调）
> **核心张力**：如何在连开 20–120 包的高频节奏下显著压低 `audio_mute_rate`，又不让长局好不容易抽出的 `NEW SSR/UR` 被“捂闷”失去爽感？

| 备选路线 | 核心声学设计规格 | 学术与工程依据 | 优势 | 代价 / 风险 |
|---|---|---|---|---|
| **A4-A（推荐）**<br>**滞回分层旁路防耳疲 × 3 槽零体积微变体 × 8s 连抽五声收敛（`+7 st` 封顶）** | ① 滞回触发（入 `>12 包/30s && ≥3 次拆包` 或 `≥5 连跳`；出 `≤8 包/30s` 或静息 `≥12 s`），同步联动方向二 Tier 2 视觉腰斩；`Foil/UI/Tier 1–2` 经 `4 kHz -3.0 dB` 高架 + `Foil/UI -1.5 dB`（进入 `t95=1.95 s` / 恢复 `4.04 s`），**`smartSuspenseProtect=true` 时 `Tier 3–4 (NEW SSR/UR)` 100% 旁路保留原音**；<br>② 3 槽防连撞微变体（无音高 `±6–8%` / `±25–35 cents`；乐音和声硬锁 **`±4 cents`** 防走音）；<br>③ Phase 2 8s 连抽五声升调（`+0/+2/+4/+7 st` 硬封顶，白名单仅含 `NEW R/SR` 与破封体，禁重复卡，出 `SSR/UR` 原调 V→I 归零，疲劳时柔退至 `+4 st`）。 | ISO 226:2023；Fastl & Zwicker (2007) `≤1.6 acum`；Rankin et al. (2009) 习惯化/去习惯化；Wier et al. (1977) 频率 JND；Kao (2020) 倒 U 边界 | 零外部采样根治机关枪呆板感；“日常减压 × 高潮全开”反而为 UR 创造额外 `+3 dB` 高频去习惯化反差；与方向二共享单一 `isFatigueSofteningActive` 状态。 | 比主总线单滤波器多 1 条 `climaxBypassBus` 支路（仅多 1 个 `GainNode`、`~0.25 KB br`）。 |
| **A4-B（务实单总线备选）**<br>主总线统一 `-3 dB @ 4 kHz` × 微变体 × 取消 8s 连抽升调 | 在主压限前统一插 1 个 `highshelf 4 kHz -3.0 dB` 对全站事件平等衰减（无高潮旁路），保留微变体，Phase 2 不做 8s 连抽五声升调。 | 简化总线路由与 Phase 2 范围 | 节点图更扁平，无旁路支路管理。 | 高频刷包后触发珍贵 `NEW SSR/UR` 时空气感同被压闷，违背方向二 §3.2「高光保护维持 Tier 3/4 100% 原始预算」的声画对称精神。 |
| **A4-C（激进深度护耳备选）**<br>双阶深度滚降（`>12` `-3 dB` / `>24` `-5 dB @ 3.2 kHz` + 全局 `-2 dB`） | 保留微变体，在 `>24 包/30s` 极端连刷时追加 `-5 dB @ 3.2 kHz` 且全局压低 `-2 dB`（高潮仅部分豁免）。 | 最大化极端刷卡护耳安全 | 对连续百包极速重度用户听觉压迫最低。 | 极速态易显得过度发闷、动态塌缩，削弱长局正向兴奋度（有拉低 `ur_excitement` 风险）。 |

---

### 议题 A5：多终端适配（缺失基频心跳）、音量滑块交互与 iOS 17+ 实体静音键策略
> **核心张力**：如何在 0 设备指纹、不破坏 `≤320px` 3 列顶栏、不违反公共场合礼貌的前提下，同时解决手机外放听不见低频、边听音乐无法调轻音量与 iOS 静音拨片困惑？

| 备选路线 | 核心声学设计规格 | 学术与合规依据 | 优势 | 代价 / 风险 |
|---|---|---|---|---|
| **A5-A（推荐）**<br>**单节点 `PeriodicWave` 缺失基频心跳 × 二级面板幂律音量滑块 × iOS 礼貌按需 `"playback"`** | ① 单节点 `PeriodicWave` 驱动 `55→38 Hz` 心跳 + 2–4 次暖谐波（`1.0 / 0.42 / 0.24 / 0.10`, `280 Hz` LPF），手机微喇叭实现 `+16~+25 dB` 净辐射增益；<br>② 顶栏保持单一「音效/静音 (`M`)」按钮（守死 `≤320px` 零碰撞），在设置/音效二级面板新增 **`0–100%` 幂律滑块（$v^{1.8}$，默认 `0.80`）**，仅存本地偏好、**绝不上报浮点音量至遥测**；<br>③ iOS 17+ `navigator.audioSession` 初载保持 `"ambient"` 尊重实体静音拨片，仅当用户**手动点击顶栏取消静音或调音量**时才按需升级 `"playback"` 并监听中断自动恢复。 | Schouten (1940)；Terhardt (1974)；Larsen & Aarts (2004)；WP29 Opinion 04/2012 §3.6；ePrivacy Art. 5(3)；Dir2 顶栏 3 列 Grid 零碰撞红线 | 一套心理声学配方通吃手机外放/入耳耳机/桌面三端；既避免公共场合社死，又消灭“点了开声却没声”的 iOS 困惑；让边听播客边开包的玩家可调至 35% 显著压低 `audio_mute_rate`。 | 调节具体音量需多点 1 次展开设置（常规一键静音仍留顶栏 + 快捷键 `M` 一步直达）。 |
| **A5-B（顶栏快调气泡备选）**<br>同 A5-A 母带与 iOS 策略 × 顶栏弹出迷你音量气泡 | 缺失基频心跳、母带链与 iOS 策略完全同 A5-A；音量滑块改做为顶栏「音效」旁的迷你弹出气泡滑块（支持键盘 `↑↓`）。 | 缩短高频音量微调路径 | 桌面端边听音乐边调音量一步直达。 | 移动端 `<390px` 与横屏 `844×390` 需额外维护浮层防裁切、点击外部关闭与焦点管理代码。 |
| **A5-C（零滑块极简备选）**<br>保留缺失基频心跳与母带护栏 × 维持二元静音键 + iOS 纯 `"ambient"` | 保留单节点缺失基频心跳与 `-1.00 dBFS` 母带护栏；不新增音量滑块（固定 `-3.5 dB` 增益），iOS 不触碰 `navigator.audioSession`。 | 0 新增 UI 与存档字段 | 实现最简，零额外 UI 控件。 | 桌面听歌玩家无法压低音效只能被迫点静音，人为拉高 `audio_mute_rate` 并损耗 `Exp 4` 有声样本；iOS 拨下静音键时手动点开声仍无声。 |

---

### 议题 A6：首屏 JS 分片架构（`≤65 KB br`）与 `Exp 2 / Exp 4` 声学实验洁净治理
> **核心张力**：三方向合流逼近 `65.00 KB br` 入口 JS 红线，且 `Exp 2 A_opaque` 存在 25 抽中继 / 100 抽软保底等隐性声学泄露盲区——工程模块化与实验排期应如何定锚？

| 备选路线 | 核心声学设计规格 | 学术与工程依据 | 优势 | 代价 / 风险 |
|---|---|---|---|---|
| **A6-A（推荐）**<br>**`Core + 2 Lazy` 纯原生分片（净增 `≤+1.80 KB br`）× `Exp 2` 全三臂里程碑静默 × `Exp 4` 全伦理三臂** | ① **`audio-core.ts`**（首屏净增 `~+1.58 ≤ +1.80 KB br`，合流后入口 JS **`≤62.30 / 65.00 KB br`**）仅含引擎内核 + 3 原语 + 首屏高频配方；**`audio-reveal.ts` (`~0.85 KB`)** 随 `PackRevealAndLoops` 0ms 预加载；**`audio-meta.ts` (`~0.65 KB`)** 随 `BinderView/SupplyView` 懒加载；<br>② **Phase 1 `Exp 2` 全 3 臂统一对 25 抽中继 / 100 抽软保底保持零专属提示音** + API 编译期切断 `PityState` + `G3` CI 零泄露断言；<br>③ **Phase 2 `Exp 4`**（`A_minimal` / `B_full_static` / `C_adaptive_juice`）全三臂锁死 `-1.00 dBFS` 护栏与反软 LDW 底线，以 `audio_mute_rate`（`≥6 包`）、Cox 疲劳拐点、`drag_tear_retention` 与 `ur_excitement` 护栏评估。 | `ARCHITECTURE_PLAN.md` §3.1/§5.2；Dir1 `D6-A` 基线冻结铁律；Dir2 §4.2 首屏预算实算（`57.30 + 3.20 + 1.80 = 62.30 KB br`） | 完整交付全部 `M01–M16` 与微循环拟物音色，同时仍为方向一 `packages/core` 留出 **`≥ 2.70 KB br`** 安全余量；彻底封死 `Exp 2` 隐性保底泄露与跨臂声学混杂；`Exp 4` 零伦理瑕疵。 | 需在 `vite` 打包与 CI 脚本中维护 1 条禁止将 `audio-reveal/audio-meta` 静态导入入口包的检查规则。 |
| **A6-B（单模块紧凑备选）**<br>全站配方合入单文件 `audio.ts` × 同 `Exp 2/4` 治理 | 不拆分 `audio-reveal.ts` / `audio-meta.ts`，全部配方以极简查表压入入口 `audio.ts`（净增约 `+3.0–3.2 KB br`）。 | 零动态导入异步边界 | 调用链最直白，无需处理懒加载模块加载前静默兜底。 | 入口 JS 冲至 **`~63.7 / 65.00 KB br`**，仅余 `~1.3 KB` 安全缓冲，极易在三方向合流时触发超标返工。 |
| **A6-C（分期裁剪备选）**<br>Phase 1 仅做 `A-F1`–`A-F10` 止血、将 `M13–M16` 推迟至 Phase 2 | Phase 1 仅落地核心开包音频修复与止血，微集合火漆、5v5 级联五声与补给留门锁音色延至 Phase 2。 | 压低 Phase 1 音频工时 | 首期音频开发与调试工作量减少 ~35%。 | 违背方向一 `D6-A`「先冻结完整升级体验基线再采 Phase 1 数据」原则，且在 Phase 1 造成画册火漆与 5v5 梦之队“有高光动效无声音”的跨模态断层。 |

---

## 七、拍板速览与下一棒 `DIRECTION3_DESIGN_SPEC.md` 定稿指引

- **一键全 A 推荐组合（与方向一全 A、方向二全 A 无缝合流）**：**`12 项共识止血（A-F1–A-F12）全清` + `10 项微参数统一裁定锁定` + `A1-A / A2-A / A3-A / A4-A / A5-A / A6-A`**。
  - **三方向合流首屏总预算闭环终验**：首屏入口 JS `57.30 + ≤3.20 (Dir2) + ≤1.80 (Dir3) = ≤62.30 / 65.00 KB br`（安全余量 `≥2.70 KB br`）；全首屏阻塞传输 `~110–118 / 150.00 KB br`（余量 `≥32 KB br`）；外域请求 `=== 0`、Cookie `=== 0`、`AudioWorklet === 0`、硬 CSP `worker-src 'none'` 零违规。
- **用户拍板后执行路径**：待用户确认 `A1–A6` 最终组合（全 A 或任意自定义组合），即可基于本文与 4 份审校通过的专项报告正式定稿 **`docs/research/dir3-audio/DIRECTION3_DESIGN_SPEC.md`（`LOCKED v1.0`）**，随后进入 **方向一 × 方向二 × 方向三 统一代码重构、10 万次蒙特卡洛 CI 与全套视觉/无障碍/声学零人耳自动化验收**。
