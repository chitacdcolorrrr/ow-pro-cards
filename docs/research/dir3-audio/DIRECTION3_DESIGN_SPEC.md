# OW Cards 方向三定稿规范（SSOT）：声学心理学、拟物材质合成、防疲劳混音与零外链 Web Audio DSP 架构

> **文档状态**：`LOCKED v1.0`（用户已正式拍板方向三全 A 极致心理学纵深路线：`12` 项声学共识止血 `A-F1`–`A-F12` 全清 + `10` 项跨报告微参数唯一裁定 + `A1-A` ~ `A6-A`）  
> **单一事实源（SSOT）**：本文综合已独立审校并零硬伤通过的 [`01-musical-expectation-reward-and-antildw.md`](./01-musical-expectation-reward-and-antildw.md)、[`02-psychoacoustics-tactile-foley-and-av-sync.md`](./02-psychoacoustics-tactile-foley-and-av-sync.md)、[`03-listening-fatigue-loudness-and-mixing.md`](./03-listening-fatigue-loudness-and-mixing.md)、[`04-codebase-audio-audit-and-webaudio-dsp.md`](./04-codebase-audio-audit-and-webaudio-dsp.md) 与 [`05-verification-and-synthesis-brief.md`](./05-verification-and-synthesis-brief.md)，作为**程序化音频重构与声画合流唯一工程基线**。  
> **红线承继**：严格承继 [`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（`LOCKED v1.0`，§1.2、§2 `F1–F10`、§3、§4.2）、[`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md)（`LOCKED v1.0`，§1.2、§3.2、§3.6 `M01–M16`、§4.1–§4.2）及 [`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md) 三大产品与工程底线——**100% 零氪零广告零外链零侵权采样（0 暴雪素材/0 外部音效文件）、绝不暗改真实单卡概率、纯内存 `session_id` 零终端存储遥测与透明防疲劳研究定位、硬 CSP `'self'`（`worker-src 'none'` 严禁 `AudioWorklet`/`ScriptProcessorNode`/`blob:`）、首屏核心 JS `≤65.00 KB br` 与总首屏阻塞 `≤150.00 KB br`**。本文不修改任何既有源码或旧文档。

---

## 一、定稿范围、全 A 决策日志、跨报告微参数裁定与声学心理学红线

### 1.1 方向三拍板决策日志（全 A 路线锁定）

| 决策域 | 锁定方案 | 核心声学与工程规格摘要 | 溯源文档 |
|---|---|---|---|
| **共识止血** | **`A-F1`–`A-F12` 全清** | 清零现役 8 P0 + 9 P1 声学违约与致命 Bug：删 `enterRevealing()` 剧透（F2）、建 `M06` 反软 LDW 隔离墙（F10）、封堵硬保底 18% 过载音（F6）、根治 `dispose()` 未 `reset()` 致 10 处二级页永久哑音、废后置 `1.4s` 串行混响、清节点泄漏与爆音、修 iOS `"interrupted"`/切后台/重置静音、补 `M01–M16` 慢推/微循环与减动效前移、`Exp 2` 防火墙与三层零人耳 CI。 | `01` §1/§4、`02` §6、`03` §1/§4、`04` §1.2、`05` §3 |
| **A1 调性与悬停微光** | **A1-A（统一 D 大调五档宽排列和声 × `M08` 5 档无三/七音纯音色微光）** | 全站统一 **D 大调（`A4=440.00 Hz`, 12-TET）** 与 `M07` `55.00 Hz = A1` 属音心跳构成 **V→I** 解决；五档宽排列零粗糙（相邻 $\Delta f/\text{CBW} \ge 0.63$，`UR` 10 声部省 `D5`）；`M08` `≥120 ms` 悬停触发 `-28~-20 dBFS` 5 档无三/七音纯音色微光（1:1 对齐 Dir2 `V3-A`）。 | `01` §0.2/§3/§5、`05` §6 A1 |
| **A2 混响与静默真空** | **A2-A（4 子总线并行 Aux Send × 双频段 `RT60 1.15s/0.55s` × 卷积后级 `ReverbReturnDuck`）** | 双双否决现役 `1.4s` 与旧稿 `1.6s` 全串混响；改并行发送（`Foil 3% / UI 5% / Riser 18% / Impact Tier2-4 16%/26%/34%`）+ 采样率无关双频段互补分频指数 IR（$f_c=2.8\text{ kHz}$, `1.20 s`, `12 ms` Pre-Delay, `normalize=false`）+ `200 Hz` 切泥 + **卷积后级 `ReverbReturnDuck`（`M07` `15 ms -24 dB` / 揭示 `8 ms` 归 `1.0`）**。 | `03` §4.2、`01` §1.3、`04` §3.2、`05` §6 A2 |
| **A3 锁相与把玩边界** | **A3-A（三类硬件延迟自适应 `scheduleAt` × `M12` 纯混响自然静默 × iOS 近场代偿）** | 计入压缩器 `6 ms` lookahead + `baseLatency` + `0.70×outputLatency`（40% 虚报闭合 $\Delta t_{\text{eff}} \le +4.0\text{ ms} \ll +15\text{ ms}$），按 Class I/II/III 分流锁相；`M12` `CLIMAX_HOLD` 保持 0 新增节点纯混响静默；Android 克制震动 / iOS 无马达近场瞬态 `+1.5–2.0 dB` 代偿。 | `02` §1/§5/§6、`04` §3.3、`05` §6 A3 |
| **A4 防耳疲与连抽收敛** | **A4-A（`>12包/30s` 滞回分层旁路 × 3 槽零体积微变体 × 8s 五声 `+7 st` 收敛）** | 滞回进入 `>12 包/30s && ≥3 次开包` 或 `≥5 连跳`（与 Dir2 共享 `isFatigueSofteningActive`），`Foil/UI/Tier 1–2` 经 `4 kHz -3.0 dB` 高架（进入 `t95=1.95 s` / 恢复 `4.04 s`），**`smartSuspenseProtect=true` 时 `Tier 3–4 NEW SSR/UR` 100% 旁路原音**；3 槽防连撞微变体（和声硬锁 `±4 cents`）；Phase 2 8s 连抽五声白名单封顶 `+7 st`（出 `SSR/UR` 原调 V→I 归零）。 | `03` §2–§3、`01` §6.2、`05` §6 A4 |
| **A5 多端与音量交互** | **A5-A（单节点 `PeriodicWave` 缺失基频心跳 × 二级面板幂律滑块 × iOS 礼貌按需 `"playback"`）** | 单节点 `PeriodicWave`（`1.0/0.42/0.24/0.10`, `280 Hz` LPF）使手机微喇叭实现 `+16~+25 dB` 净辐射增益；母带锁 `30 Hz HPF → Compressor(-12 dB/3.5:1) → 1025 点 C¹ WaveShaper(-1.00 dBFS)`；顶栏保单一静音键（守 `≤320px` 零碰撞），二级设置配幂律滑块 $v^{1.8}$（默认 `0.80`，**0 遥测上报**）；iOS 17+ 默认 `"ambient"`、用户手动点开声/调音时按需升级 `"playback"`。 | `03` §5、`04` §3.3/§6、`05` §6 A5 |
| **A6 体积分片与实验洁净** | **A6-A（`Core + 2 Lazy` 纯原生分片 × `Exp 2` 全三臂里程碑静默 × `Exp 4` 全伦理三臂）** | `audio-core.ts` 净增 `~+1.58 ≤ +1.80 KB br`（三方向合流入口 JS **`≤62.30 / 65.00 KB br`**），非首屏配方全入 0ms 预加载 `audio-reveal.ts (~0.85 KB)` 与按需 `audio-meta.ts (~0.65 KB)`；`Exp 2` 编译期切断 `PityState` 且全 3 臂对保底里程碑零专属音；Phase 2 `Exp 4` 三臂全守 `-1.00 dBFS` 与反软 LDW 底线。 | `04` §4–§5、`03` §6、`05` §6 A6 |

### 1.2 10 项跨报告微参数唯一裁定表（工程实现唯一口径）

| # | 微参数域 | 锁定唯一规范值 | 核心依据与验收校验 |
|---|---|---|---|
| **1** | **主总线混响拓扑与 RT60** | **4 子总线前置并行 Aux Send**（`Foil 0.03 [-30.5 dB]`、`UI 0.05 [-26.0 dB]`、`Riser 0.18 [-14.9 dB]`、`Impact`: `Tier2 0.16 / Tier3 0.26 / Tier4 0.34`；仅 `M01` 与 iOS 代偿允许 `0%`）→ `200 Hz HPF` → `ConvolverNode (normalize=false)` → `5.5 kHz LPF` → **卷积后级 `ReverbReturnDuck`（`M07` `15 ms -24 dB` / 揭示 `8 ms` 归 `1.0`）** → `MasterSum`；IR 采用采样率无关双频段互补分频指数公式（$f_c=2.8\text{ kHz}$, **`RT60_low = 1.15 s` / `RT60_high = 0.55 s`**, `1.20 s` 总长, `12 ms` Pre-Delay, `6 ms` 软起音, `E_c=0.16`, `mulberry32`, `450 KiB`） | 终结现役 `1.4s` vs 旧稿 `1.6s` 分歧；`280 ms` 高频实算精确 `-29.2 dB`，`M07` 静默真 RMS 深坑 `≥35 dB`，`1100 ms` 移动首扫收尾落 `-60 dB`。 |
| **2** | **全站统一调性中心** | **D 大调（`A4 = 440.00 Hz`, 12-TET）**；`M07` `55.00 Hz = A1`（MIDI 33）属音持续低音，全站五档和声、`M10/M11/M15` 及 `S4/S5/S7` 耳标共用唯一调性坐标系 | 彻底终结现役 `C/D/E/C` 调性漂移，强化 Salimpoor (2013) STG–NAcc 预期模板，实现 V→I 正格解决。 |
| **3** | **母带压限与软削波护栏** | `30 Hz HPF (Q=0.707)` → `DynamicsCompressor (-12 dB / knee 10 / 3.5:1 / atk 8 ms / rel 180 ms, ~6 ms lookahead)` → **奇数 `1025` 点 $C^1$ `WaveShaperNode`**（`i=512` 精确 `x=0`, `|x|≤0.75` 线性, 渐近硬顶 **`0.89125 = -1.00 dBFS`**, `oversample="2x"`）→ `MasterGain (v^1.8, 默认 0.80 → -3.49 dB)` | 日常 Tier 1–2 零压缩抽吸，16 声部最坏并发 `0 NaN`、`≤ -1.00 dBTP` 零数字削波，软拐区 128 点高精度且仅占 `4 KiB`。 |
| **4** | **A/V 延迟自适应 `scheduleAt`** | `L_pipe,comp = 0.006 + clamp(baseLatency‖0, 0, 0.060) + 0.70*clamp(L_out_est, 0, 0.120)`，$\delta_{\text{comp}} = \mathrm{clamp}(L_{\text{vis}} + 0.008 - L_{\text{pipe,comp}}, -0.080, +0.014)$，按 Class I (`[3,14] ms`) / Class II (等时+`M07` 配对截断) / Class III (编舞预发 `≤80 ms`) 分流 | 桌面紧锁 `[-16, +8] ms`，iOS/Android `M09/M10` 滞后拉回 `16–26 ms`，驱动虚报 `40%` 仍严守 $\Delta t_{\text{eff}} \le +4.0\text{ ms} \ll +15\text{ ms}$。 |
| **5** | **`>12包/30s` 防耳疲滞回与分层** | 入：`(packsIn30s > 12 && openActionsIn30s >= 3) || rapidSkipsIn30s >= 5`；出：`packsIn30s <= 8 || idle >= 12 s`；共享 `isFatigueSofteningActive` 联动 Dir2；`highshelf 4 kHz -3.0 dB` + `Foil/UI -1.5 dB`（入 $\tau=0.65\text{ s}/t_{95}=1.95\text{ s}$，复 $\tau=1.35\text{ s}/t_{95}=4.04\text{ s}$），覆及 `Foil/UI/Tier 1–2`；`smartSuspenseProtect=true` 时 **Tier 3–4 100% 旁路**；8s 连抽上限柔退 `+4 st` | 隐蔽无感护耳且为珍贵 `NEW SSR/UR` 放大 `+3 dB` 高频去习惯化反差。 |
| **6** | **首屏 JS 体积硬配额** | `audio-core.ts` 净增量硬上限 **`≤ +1.80 KB br`**（实算目标 `+1.58 KB br`，相对现役 `audio.ts` `1.87 KB br`），三方向合流入口 JS **`≤ 62.30 / 65.00 KB br`**（余 `≥ 2.70 KB br`）；`audio-reveal.ts (~0.85 KB)` 与 `audio-meta.ts (~0.65 KB)` 100% 懒加载 | 守死 `≤65.00 KB br` 入口 JS 与 `≤150.00 KB br` 总首屏硬红线（预留 `0.35 KB` `M09` 表迁出应急阀）。 |
| **7** | **最小起音地板与 `M02` 最小节流** | 全站所有声部起音硬底线 **`attackSec ≥ 0.003 s (3.0 ms)`**（脆响 `3.0 ms`，常规/账本 `6–18 ms`）；`M02` 拖撕颗粒间隔 **`clamp(50 - 14 v̂, 38, 50) ms`**（常规 `42.0 ms`，快划硬底 `38 ms` = `26.3 Hz`） | 兼顾入耳式防 `<3 ms` 扎耳瞬态、`G5` 零咔嗒 CI 与避开 Zwicker `70 Hz` 粗糙度峰。 |
| **8** | **`S5` 球探速判答错音色** | 暖棉纸翻页底衬（粉噪 `BP 920→520 Hz`, `-20 dBFS`, `95 ms`）+ 极柔和木质 `triangle` 下行大二度 **`E4 (329.63) → D4 (293.66 Hz)`**（`LPF 950 Hz`, 步距 `60 ms`, **`-18 dBFS`**, `uiBus` 湿 `5%`） | 严落 `Audio Tier 1 (-22~-18 dBFS)` 非羞辱区，与 `M06` 无音高账本和红屏蜂鸣双双隔离。 |
| **9** | **确定性噪声池与缺失基频心跳** | `mulberry32` 确定性 PRNG 一次性构建三色噪声池（`white 1.0 s + pink 1.0 s + brown 0.6 s`, `487.5 KiB`）；单节点 `PeriodicWave` 心跳（`imag=[0, 1.0, 0.42, 0.24, 0.10]`, `55→38 Hz`, `18 ms` 起音, **`280 Hz` 2 阶 LPF**） | 保障宽防重复偏移窗口、`M14` 红噪厚实感、手机微喇叭 `+16~+25 dB` 净辐射增益与跨 CI 波形 100% 可复现。 |
| **10** | **`M06` 路由与反 LDW CI 硬断言** | `M06` 全重复账本与单卡折尘统一走 **`uiBus`（湿 `5%`）**；自动化 CI 锁定：`Centroid(M06) ≤ 550 Hz`（容差 `< 650 Hz`）、`Centroid(NEW SR+) ≥ 900 Hz`、差值 `≥ 350 Hz`、`peak_dB(M06) ≤ peak_dB(NEW SR+) - 6.0 dB`、0 窄带谐波峰（`>-45 dBFS`）、时长 `≤ 135 ms` | 100% 兼容 `NEW SR (Dmaj7 ~920 Hz, -10 dBFS)` 与 `M06 (~420 Hz, -18 dBFS)`，CI 零误报。 |

### 1.3 全程不可逾越的 7 条声学心理学复现与工程红线（含学术溯源）

1. **严禁翻前剧透和弦与虚假控制错觉（F2 / F6 / Langer 1975）**：`enterRevealing()` 强制 0 声响；`M02` 撕包参数向量仅是手势 $(u, v)$ 的纯函数（$\partial/\partial\text{rarity}\equiv 0,\;\partial/\partial\text{pity}\equiv 0$）；`M11` 18% 过载逆转在硬保底 $P=1$ 位强制禁播（Ely et al., 2015），绝不做反向“金变紫”虚假近失（Clark et al., 2009）。
2. **反软 LDW 听觉隔离墙铁律（Dixon et al., 2010/2014/2015）**：重复 N/R 自动折粉尘**严禁**上升大调、纯五度或硬币叮当声（否则诱发与真赢无异的 SCR 生理唤醒与胜率高估），亦**不宜**彻底无声（仍留误判且像音频故障），必须锁死为无音高、下行滤噪、`≤550 Hz`、`-22~-18 dBFS` 的暖纸归档声。
3. **摒弃响度战争与常驻 BGM，严守波浪式动态与耳道生理安全**：依据 **ISO 226:2023** & **Shaw (1974)** `2–5 kHz` 耳道共振放大（`+12~+18 dB`）、**Fastl & Zwicker (2007)** 烦躁度阈值（$S \le 1.75\text{ acum}$ / **DIN 45692**）、**Vickers (2010/2011)** 压缩耳疲及 **Kao (2020, $N=3,018$)** 倒 U 型 Juice 边界，全站 **0 BGM**、日常稳态 **`-24~-20 LUFS`**（对标 **ITU-R BS.1770-4/-5** & **Sony ASWG-R001**）、拉出 **`18 dB`** Tier 1→4 动态反差与 **`≤-1.00 dBTP`** 硬天花板。
4. **主动交互零抢跑与硬件延迟自适应底线**：依据 **ITU-R BT.1359-1 (1998)**、**Kaaresoja et al. (2014)**（触控音频 PSS `~19 ms`，质量悬崖 `70–100 ms`）、**Vroomen & Keetels (2010)** 与 **Stetson et al. (2006)** 因果倒置红线，主动交互严防声音抢跑 `>+15 ms`（闭合证 `≤+4.0 ms`），且绝不延迟手势视觉去迁就蓝牙固定滞后。
5. **诚实区分强实证与文化/多模态边界**：和弦协和偏好具流行/西方暴露依赖（McDermott et al., 2016），但**感知张力梯度**跨文化与专业度高度稳健（Lahdelma & Eerola, 2020）；同样，撞击音仅强分“硬弹性 vs 高阻尼”大类（Giordano & McAdams, 2006），细微钛箔/钢印/火漆质感必须与方向二视觉肌理毫秒锁相；`M07` `80/110/150 ms` 静默最优区上下限具强心理声学实证（Fastl & Zwicker, 2007; Oxenham, 2001; Pöppel, 1997; Haggard et al., 2002），具体档位留待 Phase 2 `Exp 1` 行为校验。
6. **硬 CSP `'self'`（`worker-src 'none'`）与零爆音零泄漏工程底线**：100% 纯主线程调度原生 Web Audio 节点图，**绝对禁止 `AudioWorklet`、`ScriptProcessorNode`、`blob:` 脚本与任何外部采样**；全站强制 `attackSec ≥ 0.003 s`、禁 `exponentialRampToValueAtTime(0)`、`onended` 全链断连、`MAX_VOICES = 16`、`cancelAndHoldSafe()` 兼容 Firefox。
7. **`Exp 2 A_opaque` 声学零泄露与 ePrivacy 零追踪红线**：`SafeAudioEngine v2` 编译期物理隔离 `PityState`（$\partial\mathcal{A}/\partial\text{pity}\equiv 0$）；本地音量偏好遵循 **WP29 Opinion 04/2012 §3.6** 仅随游戏存档本地保存，**严禁将连续浮点 `audioVolume` 上报至任何遥测包头**（防跨会话指纹化，遥测保持布尔 `ctx.audio`）。

---

## 二、共识声学止血清单（工程首轮必清，`A-F1`–`A-F12` 全量规格）

| 编号 | 级别 | 现役源码精确位置 (`file:line`) | 锁定工程止血规格 |
|---|---|---|---|
| **A-F1** | **P0** | `store.svelte.ts:638`、`store.svelte.ts:546-551` | **根除翻前剧透（F2）**：删除 `enterRevealing()` 内 `playRevealChord(batch.maxRarity)`；`M07` 蓄力期严禁播稀有度标识和弦，完整和弦仅在单卡真实翻开瞬间触发（`M09 130 ms` / `M10` 终拍）。 |
| **A-F2** | **P0** | `store.svelte.ts:675`、`audio.ts:430-431` | **反软 LDW 听觉隔离墙（F10/`M06`）**：`flipFocusCard` 校验 `rec.isNew`，全重复 N/R 走独立 `M06`（`120 ms`）`uiBus`（湿 `5%`）无音高哑光暖纸归档声（`≤550 Hz`, `-22~-18 dBFS`, `65 ms` 合并门禁），严禁上升五度/大调/硬币声。 |
| **A-F3** | **P0** | `packages/core/src/pity.ts:440-442`、`store.svelte.ts:542-551, 626-630` | **修复 18% 过载音频剧透与硬保底禁播（F6/`M11`）**：硬保底（`ssr_hard`/`ur_hard`, $P=1$）禁置 `overloadReversal`；合法 18% 命中时 `M07` 禁泄真稀有度，`M11` 按 `0 ms` 截断 `Dmaj7` 紫蓄 → `220–350 ms` 微颤 → `350 ms` `38 ms` 晶裂脆响 → 接真 SSR/UR 和弦。 |
| **A-F4** | **P0** | `audio.ts:48-54`、`store.svelte.ts:348, 710, 1179, 1196`（波及 `L421, 787..1002` 共 10 处） | **根治 `dispose()` 未 `reset()` 掐死全站二级页音频 Bug**：将开包专用 `packEffects` 与全站常驻 UI/二级页/微循环音频解耦（`/supply`、`/binder`、`selectPack`、非开包 `UltDraft`/`ScoutingBlitz` 不再绑定 `packEffects.signal`），且上述 4 处统一改调 `packEffects.reset()`。 |
| **A-F5** | **P0** | `audio.ts:163-176, 222-237, 384-388` | **清除混响穿透 `M07` 静默真空与后级削波隐患**：重构为 4 子总线前置并行 Aux Send + `convolver.normalize = false` + 双频段指数 IR（`RT60 1.15s/0.55s`）+ **卷积后级 `ReverbReturnDuck`（`M07` `15 ms -24 dB` / 揭示 `8 ms` 归 `1.0`）**；`M07` 干声 `12 ms` 压至 `0.0003`（相对跌落 `≥55–60 dB`）；压缩器与 `-1.00 dBFS` 软限幅置混响合流之后。 |
| **A-F6** | **P0** | `audio.ts:12, 48-70, 125-129, 250, 311, 325, 443-446` | **清零节点泄漏与咔嗒/中止爆音**：引入 `VoiceHandle` + `onended` 全链断连（含中间滤/增节点）+ `MAX_VOICES = 16` 优先级抢占 + `AbortSignal` `10 ms` 线性淡出再 `stop()` + 全站起音 `attackSec ≥ 0.003 s` + 禁 `exponentialRampToValueAtTime(0)` + `cancelAndHoldSafe()` 兼容 Firefox。 |
| **A-F7** | **P0** | `audio.ts:203-205`、`store.svelte.ts:300-306, 312-322, 1195-1206`、`PackStage.svelte:85-98`、`PackRevealAndLoops.svelte:49` | **修复移动端生命周期死锁与状态脱节**：双判 `suspended`/`interrupted` + `statechange` 监听；首次手势预解锁（噪声池 `<0.5 ms` 同步，IR 延后一微任务/rAF 挂载）；`visibilitychange: hidden` `15 ms` 淡出并 `suspend()`；静音淡出后 `suspend()` 节电；`resetLocalSave()` 补 `setMuted(false)`；`destroy()` 调 `ctx.close()`；`answerBlitz` 定时器入控制器托管。 |
| **A-F8** | **P0** | `store.svelte.ts:425-448, 486, 675, 757`、`PackStage.svelte:85-127` | **补齐 `M01–M05` 撕包与 `M09/M10` 音画锁相慢推**：补 `M01` 触箔、`M02` $p_{\text{vis}}(u)$ 阻尼连续映射、`M03` `15–29.9%` 柔和回皱（`<15%` 静音）、`M05` `180 ms` 快捷撕封；补 `M09` 翻纸掠声+`130 ms` 过零落音与 `M10` `800 ms (0/280/560 ms)` 三阶 / 保护 `480 ms (0/240 ms)` 二阶慢推。 |
| **A-F9** | **P1** | `store.svelte.ts:528-551`、`audio.ts:398-416` | **修复减动效心跳溢出（`218.6 ms` 撞车）与全站减动效协同**：`reducedMotion` 下 `M07` 锁 `120 ms/0 ms` 跳过长 Riser/心跳/静默真空；同步前移缩短动画后的声音触发锚点（`M05→60 ms`, `M09→0 ms`, `M11→140 ms`, `M13→30 ms`, `M14→40 ms`）。 |
| **A-F10** | **P1** | `audio.ts`、`store.svelte.ts` | **落地 `Exp 2 A_opaque` 零泄露防火墙**：编译期禁音频 API 接收 `PityState`/`ssrPity`/`urPity`/`effectiveRates`，Phase 1 `Exp 2` 全 3 臂对 25 抽中继 / 100 抽软保底零专属音，单测断言跨保底 PCM 输出 100% 位级一致（$\partial\mathcal{A}/\partial\text{pity} \equiv 0$）。 |
| **A-F11** | **P1** | `store.svelte.ts:787, 813, 835, 855, 891, 915, 967, 1002`、`BinderView.svelte`、`SupplyView.svelte` | **补全 `S4/S5/S7/S8` 微循环音色家族并去 `S5` 错播**：修速判 `0/3` 播 `R` 升调，补 3 层无稀有度翻纸、`800 ms` 门禁默认静音、答对/答错/加心愿；补原创 Ult 100%（`+320 ms` 错峰）与 `Q` 展开；补 `M13` 钢印、`M14` 火漆、`M15` 5v5 五声级联、`M16` 补给/留门锁/休整包裹；`S8` 继续/收手同音等权。 |
| **A-F12** | **P1** | `apps/web/public/_headers:16`、`worker/security.ts:11`、`apps/web/test/` | **硬 CSP 零违规与三层零人耳 CI**：硬禁 `AudioWorklet`/`ScriptProcessorNode`/`blob:`/外部采样；`mulberry32` 确定性 PRNG；落地 Vitest `G1–G7` + Playwright `OfflineAudioContext` 真 PCM（0 `NaN`/0 削波、`M07` 深坑、`M06` 重心、缺失基频比）+ 静态 CSP/Brotli-11（入口 JS `≤65.00 KB br`）三层 CI。 |

---

## 三、方向三完整声学设计系统、拟物配方与程序化 DSP 参数规范（SSOT）

### 3.1 统一 D 大调五档宽排列和声库、`M08` 微光、双档慢推、`M11` 过载与 `M15` 级联（`A1-A`）

> **乐理基准**：全站统一 **D 大调（`A4 = 440.00 Hz`, 12-TET）**，频率按 $f = 440 \times 2^{(\text{MIDI}-69)/12}$ 精确到 `0.01 Hz`；所有相邻基频均经 Zwicker-Terhardt 临界频带实算满足 **$\Delta f/\text{CBW} \ge 0.63$**（远离 Plomp & Levelt `0.25 CBW` 最大粗糙峰）；单事件并发 `≤ 10` 声部（远低于 `MAX_VOICES = 16`）。

#### （1）五档标识和声、双档慢推、`M11` 过载与 `M08` 微光精确乐谱总表

| 声学事件 | 锚点锁相 | 音名 · MIDI · 精确频率 (Hz) | 波形 / 泛音与滤波（LPF / BPF） | 近似重心 | 起音 / 交错 / 衰减 (ms) | 目标总线与湿发 | 子总线峰值 (`dBFS` / 线性) | 并发 |
|---|---|---|---|---:|---|---|---:|---:|
| **`NEW N` 常规** | `M09 130 ms` | **无音高哑光拍**（钝体 `165→95 Hz` `32 ms`） | 卡纸噪 BPF `1100 Hz (Q=1.8)` + 钝体；LPF `1800 Hz` | `~950 Hz` | `A 3` / `0` / `D 85` | `impactTier12`（湿 `16%`） | `-16 dBFS` (`0.1585`) | `2` |
| **`NEW R` 精良** | `M09 130 ms` | **纯五度 `D5`**：`D4 (62, 293.66)`, `A4 (69, 440.00)` | `triangle`（柔和奇次泛音）；LPF `2200 Hz` | `~580 Hz` | `A 8` / `28` / `D 240` | `impactTier12`（湿 `16%`） | `-13 dBFS` (`0.2239`) | `2` |
| **`NEW SR` 史诗** | `M09 130 ms` | **大七度琶音 `Dmaj7`**：`D4 (62, 293.66)`, `F#4 (66, 369.99)`, `A4 (69, 440.00)`, `C#5 (73, 554.37)` | `triangle` 主体 + 顶音 `C#5` 叠 `15%` 高八度 `C#6 (1108.73)` 正弦微光；LPF `3000 Hz` | **`~920 Hz`** | `A 10` / `42` / `D 440` | `impactTier12`（湿 `16%`） | **`-10 dBFS`** (`0.3162`) | `5` |
| **`NEW SSR` 传奇** | `M10` 终拍（`560 / 240 / 130 ms`） | **宽排列铜管 `Dmaj9`**：`D3 (50, 146.83)`, `A3 (57, 220.00)`, `D4 (62, 293.66)`, `F#4 (66, 369.99)`, `C#5 (73, 554.37)`, `E5 (76, 659.26)` | 低中 4 音 `sawtooth` 经动态铜管 LPF（`500→2800 Hz @45ms → 1400 Hz`）；高 2 音 `triangle` | **`~1380 Hz`** | `A 14` / `32`（保护 `20`）/ `D 720`（保护 `540`） | `impactClimax`（湿 `26%`） | **`-6 dBFS`** (`0.5012`) | `6` |
| **`NEW UR` 殿堂** | `M10` 终拍（`560 / 240 / 130 ms`） | **全频瀑布 `Dmaj9`（省 `D5` 防 `0.27 CBW` 粗糙）**：`D2 (38, 73.42)`, `D3 (50, 146.83)`, `A3 (57, 220.00)`, `D4 (62, 293.66)`, `F#4 (66, 369.99)`, `A4 (69, 440.00)`, `C#5 (73, 554.37)`, `E5 (76, 659.26)`, `A5 (81, 880.00)`, `D6 (86, 1174.66)` | `D2` 纯 `sine`；`D3–A4` 铜管 `sawtooth` LPF（`450→3600 Hz @55ms → 1600 Hz`）；`C#5–E5` `triangle`；`A5–D6` 晶莹 `sine` LPF `4800 Hz` | **`~1850 Hz`** | `A 16` / `34`（保护 `24`）/ `D 1250`（保护 `1050`） | `impactClimax`（湿 `34%`） | **`-3 dBFS`** (`0.7079`) | `10` |
| **`M07` 蓄力 + 静默** | `ANTICIPATING`；末段 `SR 80 / SSR 110 / UR 150 ms`（保护 `80/110 ms`） | 中性谐波扫频（禁泄稀有度和弦）+ SSR/UR 属音心跳 **`A1 55.00→38.00 Hz`**（单节点 `PeriodicWave` 叠 `A2/E3/A3` 缺失基频谐波） | `triangle`（N/R/SR）/`sawtooth`（SSR/UR）LPF `800→2600/3800 Hz`；进静默 **`12 ms` 压至 `0.0003`（`-70.5 dBFS`，相对跌 `≥55–60 dB`）** + 后级 `ReverbReturnDuck` `15 ms -24 dB` | `600→2200 Hz` → `0` | 依品味/极速窗；静默入口 `12 ms` 柔切 | `riserBus`（湿 `18%` + 后级 Duck） | `-12 ~ -8` → `≤-70 dBFS` | `2–3` |
| **`M10` 品味 `800 ms` 三阶** | `0 / 280 / 560 ms`（随时秒跳） | **L1 (`0 ms`)**：`Dsus4`（`D3 146.83, A3 220.00, G4 392.00`）<br>**L2 (`280 ms`)**：`A/D`（`A3 220.00, E4 329.63, A4 440.00, C#5 554.37` [+UR `E5 659.26`]）<br>**微收 (`520–560 ms`)**：`-12 dB` 吸气<br>**L3 (`560 ms`)**：完整 `SSR`/`UR` 终态和弦 | L1 暖 `triangle` LPF `1100 Hz`；L2 渐开 LPF `1100→2400 Hz`；L3 切全频铜管/殿堂 | `520 → 1150 → 1380/1850 Hz` | `L1 A18/D260`; `L2 A14/D240`; `L3` 见上表 | `riser` → `impactClimax` | `-14 → -10 → -6/-3 dBFS` | `4–10` |
| **`M10` 极速保护 `480 ms` 二阶** | `0 / 240 ms`（仅 `NEW SSR/UR`） | **S1 (`0 ms`)**：`D5add9`（`D3, A3, E4, A4`），`200–240 ms` `-10 dB` 微收<br>**S2 (`240 ms`)**：紧凑版 `SSR`/`UR` 终态和弦 | S1 暖 `triangle` LPF `1800 Hz`；S2 见上表（交错 `20/24 ms`） | `880 → 1380/1850 Hz` | `S1 A12/D200`; `S2` 见上表 | `riser` → `impactClimax` | `-11 → -6/-3 dBFS` | `4–10` |
| **`M11` 18% 过载逆转** | `0 → 350 → 440 ms`（**硬保底 $P=1$ 禁播**） | `0–220 ms` 截断 `Dmaj7`（`D4, F#4, A4` 扣留 `C#5`）<br>`220–350 ms` `A#4→B4→C#5` 微颤升压（`±18c @16Hz`）<br>`350 ms` `38 ms` 晶裂（HPF `3200Hz` + `1480/2340Hz` 模态 + `110→55Hz` 暗击）→ `50 ms` 微空 → `440 ms` 接 `L2/L3`（关慢推 `390 ms` 直出） | 紫蓄 LPF `2200 Hz`；微颤叠 BPF 噪 `2.2→5.0 kHz`；`350 ms` 瞬断紫音 | `760 → 2600 Hz` | `0 ms` 轻蓄；`350 ms` `38 ms` 裂变 | `riser` → `impactClimax` | `-13 → -6`（裂点）→ `-6/-3 dBFS` | `4–10` |
| **`M08` 悬停微光（5 档 `A1-A`）** | 悬停/长按/聚焦 **`≥120 ms`**（单卡冷却 `600 ms`、并发限 `1`） | · `N`: 无音高空气拂（BPF `800 Hz, Q=1.5`）<br>· `R`: 单音 `D4 (293.66)` + `1.2 kHz` 轻气<br>· `SR`: 开放五度 `D4+A4`（`4 Hz 12%` AM）<br>· `SSR`: 暖金叠五 `D4+A4+E5`（`5.5 Hz` AM）<br>· `UR`: 棱镜高泛 `D4+A4+E5+D6` + `-30 dBFS` `3.6 kHz` 晶丝（`7 Hz` AM）<br>*(**严禁含 `F#4` 三音或 `C#5` 七音**)* | 纯 `sine`/`triangle`，LPF `1000→3800 Hz`；移动至他卡时前一张 `30 ms` 指数淡出 | `780 / 480 / 620 / 980 / 1550 Hz` | 慢起音 `45–70 ms`，短衰 `140–340 ms` | `uiBus`（湿 `5%`） | **`-28 / -26 / -24 / -22 / -20 dBFS`** | `1–4` |

> **重复高稀有度听觉差异化**：重复 `SR (+80 尘)` 播下行纯五度 `A4→D4`（`-14 dBFS`, LPF `1200 Hz`, `≤220 ms`, 禁上升琶音）；重复 `SSR (+250 尘)` 播紧凑铜管 `Dmaj9`（省顶音 `E5`、衰减缩至 `480 ms`）；重复 `UR (1 虹晶+500 尘)` 保留 `Dmaj9` 殿堂体但将最高冠 `D6` 缩至 `850 ms` 并于 `+18 ms` 叠加温润晶振泛音 `A5 (880.00 Hz)` 纯正弦 `-12 dB` 传递“重铸虹晶”语义。

#### （2）`M15` 5v5 梦之队五声级联（`≤980 ms`）与 Phase 2 8 秒连抽收敛规则

- **`M15` 5v5 级联三段乐谱（零半音 D 大调五声音阶 `D–E–F#–A`，相邻 `0.57–0.98 CBW` 零粗糙）**：
  1. **5 卡入列（`95 ms` IOI：`0 / 95 / 190 / 285 / 380 ms`）**：`D4 (293.66)` → `E4 (329.63)` → `F#4 (369.99)` → `A4 (440.00, +7 st 封顶)` → `A4 + 低八度 D3 (146.83, -12 dB)`（暖木琴 `triangle` + 25% 二次泛音，LPF `1600 Hz`, `A 4 / D 95 ms`, `-14 dBFS`, 声像 `-0.24→+0.24`）。
  2. **羁绊连线（`110 ms` IOI：`520 / 630 / 740 / 850 ms`）**：`D5 (587.33)` → `E5 (659.26)` → `F#5 (739.99)` → **`A5 (880.00, +7 st 硬封顶)`**（晶莹 `triangle+sine`, LPF `2800 Hz`, `A 6 / D 220 ms`, `-12 dBFS`；若 $k \ge 4$ 且需含 `180 ms` OVR 动效同落 `≤980 ms`，步距自适应压缩为 `min(110, floor(280/(k-1)))`）。
  3. **主和弦终止（$t_{\text{cad}} = \min(t_{\text{last}} + 90,\; 940)\text{ ms}$，$k=0$ 为 `470 ms`）**：`D4 + F#4 + A4 + D5`（**V→I 正格解决**，LPF `2600 Hz`, 交错 `18 ms`, `A 10 / D 420 ms`, `-10 dBFS`；点击即经控制器中止并播 `120 ms` 简短主音收束）。
- **Phase 2 8 秒连抽五声音阶收敛铁律**：离散查表 `streak 0/1/2/≥3 → +0/+2/+4/+7 st`（`×1.0000 / 1.1225 / 1.2599 / 1.4983`，硬封顶滞留）；**白名单仅限破封低频体、`NEW R`、`NEW SR` 与微集合轻提示**；**严禁**作用于 `M06` / 重复 N·R 折尘；**严禁**移调 `SSR / UR`（出货即以原生 D 大调 `+0 st` 构成 V→I 落地并归零 `streak`）；静息 `>8.0 s` 归零；进入 `>12 包/30s` 防疲劳态时上限同步柔退至 `+4 st`。

---

### 3.2 四大核心实体材质合成、`M02` 阻尼连续映射、反软 LDW 隔离墙与微循环音色家族

#### （1）四大核心实体材质零外链纯合成配方总表（全起音锁 `attackSec ≥ 0.003 s`）

| 实体材质 | 绑定动作与锚点 | 重心 / 总线湿发 | 原生 Web Audio 节点图精确参数（`mulberry32` 三色噪声池 + `BiquadFilter` + `Oscillator`） |
|---|---|---|---|
| **① 冷哑光阳极钛箔** | **`M01` 触箔微触**（`0 ms`, `32 ms ≤ 50 ms`） | `~2.9 kHz`<br>`foilBus`（直出 `0%`） | 层 A 指腹压箔：`sine 160→95 Hz (18 ms)`, `A 3.0 / D 18 ms`, `-24 dBFS`；<br>层 B 哑箔微折：白噪 `BP(3100 Hz, Q=4.2)`, `A 3.0 / D 24 ms`, `-22 dBFS`。 |
| | **`M02` 拖撕摩擦**（连续颗粒） | `1.4→4.8 kHz`<br>`foilBus`（湿 `3%`） | 见下 `(2)` 精确公式；叠 `1.45×fc` 金属光泽副峰（`Q=6.0, -14 dB`）+ Seg-2 持续张力底噪。 |
| | **`M03` 柔和回皱**（`15–29.9%` `0 ms`, `150 ms`；**`<15%` 严禁发声**） | `1.6→0.95 kHz`<br>`foilBus`（湿 `3%`） | 白噪 `HP(400 Hz) → BP` 下行扫频 `2400→950 Hz (120 ms, Q=1.8)`；双波柔落：`0 ms`（`-22 dBFS`, `A 6/D 55`）+ `58 ms`（`-27 dBFS`, `A 8/D 85`）。 |
| | **`M04` 破封气爆**（`0 ms`, `18 ms` 爆 / 总 `110 ms ≤ 220 ms`） | `3.2–4.8 kHz`<br>`foilBus`（湿 `3%`） | 层 A `18 ms` 气爆：白噪 `HP(2400 Hz) → peaking(+4 dB @ 4800 Hz, Q=1.6)`, `A 3.0/D 15 ms`, `-8 dBFS`；<br>层 B 真空弹爆：`sine 190→58 Hz (55 ms)` + 手机二次谐波 `380→116 Hz (-20 dBFS)`, `A 3.0/D 70 ms`, `-13 dBFS`；<br>层 C 封条气尾（`18–110 ms`）：白噪 `BP(3600→1600 Hz, Q=2.0)`, `A 8/D 90 ms`, `-18 dBFS`。 |
| | **`M05` 快捷/连拆**（`0/42/100 ms`, 总 `175 ms ≤ 180 ms`） | `2.1→4.2 kHz`<br>`foilBus`（湿 `3%`） | 粒 1 (`0 ms`) 白噪 `BP(2100 Hz, Q=3.0)`, `A 6/D 36 ms`, `-16 dBFS`；粒 2 (`42 ms`) `BP(3900 Hz, Q=3.8)`, `A 6/D 42 ms`, `-13 dBFS`；`100 ms` 压缩气爆（`M04` 层 A `-9 dBFS` + 层 B `55 ms -14 dBFS`，去长气尾）。 |
| **② 暖建筑重磅稿纸** | **`M06` 全重复 N/R 哑光归档**（`120 ms`, 总 `135 ms`） | **`≤550 Hz`**<br>**`uiBus`**（湿 `5%`） | 层 A 重纸滑入：粉噪 `LP(900 Hz) → BP(620→380 Hz, Q=1.1)`, `A 14/D 95 ms`, `-18.5 dBFS`；<br>层 B 纸面落沉 (`+28 ms`)：`triangle → LP(320 Hz)`, `135→82 Hz (42 ms)`, `A 5/D 55 ms`, `-20 dBFS`；<br>层 C 3 行微拂 (`+20/+40 ms`)：粉噪 `BP(500 Hz, Q=1.0)`, `A 5/D 20 ms`, `-28 dBFS`。*(单张重复 N/R 折尘：`uiBus`, 粉噪 `BP 750→420 Hz`, `LP 1000 Hz`, `≤75 ms`, `-20 dBFS`)* |
| | **`M09` 翻卡气动掠声 + 落音**（`0–130 → 130 ms`） | `520→1450 Hz`<br>`foilBus`/`impactTier12` | 段 1 (`0–130 ms`) 翻掠：粉/白噪 `BP(520→1350 Hz, Q=1.2)`, `A 35 ms` 至 `105 ms` 峰 `-21 dBFS`；<br>段 2 (`130 ms`) 翻正落纸：白噪 `BP(1450 Hz, Q=1.6)`（`A 3.0/D 38 ms, -15 dBFS`）+ 纸体 `sine 165→105 Hz`（`A 3.0/D 35 ms, -20 dBFS`），同帧移交单卡和弦。 |
| **③ 机械藏书票钢印** | **`M13` 1 秒神圣化个人钢印**（`125 ms`, 总 `110 ms`） | `~2.6 kHz`<br>`impactClimax`（湿 `10–16%`） | 层 A 钢模脆击：白噪 `BP(3400 Hz, Q=2.4)`, `A 3.0/D 12 ms`, `-10 dBFS`；<br>层 B 3 模态非谐钢振：`sine` 经 `HP(1200 Hz)`——**`1860 Hz (D 75 ms)` / `2940 Hz (D 52 ms)` / `4420 Hz (D 34 ms)`**, `A 3.0 ms`, 总峰 `-12 dBFS`；<br>层 C 卡面 `1px` 顿挫：`sine 210→78 Hz`, `A 3.0/D 48 ms`, `-13 dBFS`；层 D 弹簧回扣 (`+65 ms`)：白噪 `BP(2800 Hz, Q=5.0)`, `A 3.0/D 10 ms`, `-24 dBFS`。 |
| **④ 沉实火漆腊印** | **`M14` 微集合火漆封印**（前导 `0–150 ms`；主印 **`280 ms`**） | `260–620 Hz`<br>`impactClimax`（湿 `26%`） | 前导 (`0–150 ms`)：粉噪 `LP(380→220 Hz)`, `A 40/D 110 ms`, `-26 dBFS`；<br>层 A (`280 ms`) 黏弹性压实：`sine 128→48 Hz (95 ms)`, **缓冲起音 `7 ms`/D `145 ms`**, `-9 dBFS` + 手机二次谐波 `256→96 Hz (-18 dBFS)`；<br>层 B 热蜡外挤：红/粉噪 `BP(520→260 Hz, Q=1.4)`, `A 8/D 90 ms`, `-17 dBFS`（禁 `>2 kHz` 脆噪）；<br>层 C 黄铜五度尾韵：`sine D5 (587.33) + A5 (880.00)` 经 `LP(1600 Hz)`, `A 6/D 240 ms`, `-22 dBFS`。 |

#### （2）`M02` 撕包三段伪触觉 $p_{\text{vis}}(u)$ 无奇点声学映射方程（$\partial/\partial\text{rarity}\equiv 0,\;\partial/\partial\text{pity}\equiv 0$）

承继方向二 §3.6 (1) 的 $u = \mathrm{clamp}(\frac{x-x_0}{0.8W},0,1)$、$\hat{v} = \mathrm{clamp}(v / 0.80, 0, 1)$ 与 $p_{\text{vis}}(u)$，由阻尼段导数 `0.80 → 0.50` 定义张力指标 $R(u) = \frac{u - 0.15}{0.15}$（$0.15 \le u < 0.30$，其余区段为 `0`），建立 5 维声学映射（**$p_{\text{vis}}, f_c, Q$ 全程 $C^0$ 连续；$R(u)$ 与 $g_{\text{grain}}/g_{\text{tension}}$ 在 `0–30%` 蓄张段 $C^0$ 连续，于 $u=0.30$ 锁破瞬间主动阶跃泄压 `-4.0 dB` 并交棒 `M04` 气爆**）：

$$f_{\text{base}}(u) = \begin{cases} 1400 + 4000\,u & 0 \le u < 0.15 \\ 2000 + 1600\,R(u)^{1.35} & 0.15 \le u < 0.30 \\ \min\!\big(4300,\, 3600 + 1000(u - 0.30)\big) & u \ge 0.30 \end{cases}, \qquad f_c(u,\hat{v}) = \mathrm{clamp}\!\Big(\big(f_{\text{base}}(u) + 500\,\hat{v}\big)(1+\varepsilon_f),\; 1400,\; 4800\Big)$$

$$Q(u) = \begin{cases} 2.20 + 4.00\,u & 0 \le u < 0.15 \\ 2.80 + 2.00\,R(u) & 0.15 \le u < 0.30 \\ \max\!\big(2.60,\, 4.80 - \frac{2.20}{0.70}(u-0.30)\big) & u \ge 0.30 \end{cases}, \qquad \Delta t_{\text{grain}}(\hat{v}) = \mathrm{clamp}(50 - 14\,\hat{v},\; 38,\; 50)\text{ ms}\ \text{（静止死区 }v<0.03\text{ 禁发）}$$

- 颗粒增益 $g_{\text{grain}} = (0.14 + 0.14\,p_{\text{vis}}(u) + 0.10\,R(u))(0.55 + 0.45\,\hat{v}) \in [0.077, 0.280]$；Seg-2 持续张力底噪（仅 `isDragging && 0.15 ≤ u < 0.30` 激活）白噪 `BP(2600+1400 R(u), Q=5.5)`，$g_{\text{tension}} = 0.0001 + 0.045\,R(u)^{1.5}$（峰 `-27 dBFS`，松手/锁破 `15 ms` 归 `0.0001`）；声像 `pan = -0.18 + 0.36 * p_vis(u)`（减动效锁 `0`）；抗机关枪抖动 $\varepsilon_f \in [-0.06, +0.06]$ 严格置于 `clamp` 内。

#### （3）`S4 / S5 / S7 / S8` 非开包微循环从属音色家族（D 大调、`-26 ~ -13 dBFS`、100% 原创零侵权）

| 表面 | 事件 | 时长 / 峰值 | 锁定合成参数（`uiBus` 为主，起音均 `≥3.0 ms`） | 红线约束 |
|---|---|---|---|---|
| **`S4` 补给** | `M16a` Active CDR 前冲 | `180 ms` / `-19 dBFS` | 木琴 `triangle (LP 2200 Hz)` **`A4 (440) → D5 (587.33)`**（V→I 微解，间隔 `65 ms`）+ 粉噪 `BP(1200→2000 Hz, 70 ms, -26 dBFS)`。 | 禁机械读秒滴答。 |
| | `M16b` 补给满券就绪 | `280 ms` / `-16 dBFS` | 清铃 `sine + 2× (-10 dB)`（`LP 3200 Hz`）：**`D5 → A5 (880)`**，错峰 `55 ms`，单次触发。 | 绝不循环催促。 |
| | `M16c` 留门锁金属铆钉 | `40/32 ms` / `-16 dBFS` | 上锁：`2150+3420 Hz` 高 Q 模态（`26 ms`）+ `240→140 Hz` 顿挫；解锁：`1680 Hz` + `180→240 Hz`；刷新保位微压：`1900 Hz (15 ms, -24 dBFS)`。 | 自证不冻其余 5 格。 |
| | `M16d` 休整丰收拆包裹 | `260 ms` / `-17 dBFS` | 牛皮纸粉噪 `BP(900→1550→700 Hz, 180 ms)` + 暖木三度 **`F#4 (369.99) + A4 (440.00)`**（`LP 1800 Hz`, `-18 dBFS`）。 | 满载零警报声。 |
| **`S5` 速判** | 3 层线索揭晓 (`0/+2.5/+5s`) | `50–60 ms` / `-20 dBFS` | L1 纸翻 `BP(950→1400 Hz)`；L2 纸滑 `BP(1150→1700)` + `1100 Hz` 轻点；L3 雷达微扫 `BP(1350→1950)` + 柔 `sine D5 (-26 dBFS)`。 | **严禁编码卡片稀有度（F7）**。 |
| | `800 ms` 审题解锁 | **`0 ms`（静音）** | 默认彻底静音（避免节拍解锁“嘀”声诱发速点焦虑）。 | 守防盲点节拍。 |
| | 答对 / 答错 / 加心愿 | `180 / 120 / 95 ms` | · **答对**：`-15 dBFS`，`sine+triangle (LP 2800 Hz)` **`D5 → F#5 (739.99)`**（线索 1 秒答/全对加 **`A5`**）；<br>· **答错**：**融合规格**——暖棉纸翻页 `BP(920→520 Hz, -20 dBFS)` + 极柔木质 `triangle` 下行大二度 **`E4 (329.63) → D4 (293.66)`**（`LP 950 Hz`, 步距 `60 ms`, **`-18 dBFS`**）；<br>· **加心愿**：铅笔轻点 `BP(2200 Hz, 18 ms)` + 清透 `sine A5 (95 ms, -21 dBFS)`。 | 禁红屏/锯齿/低频“嘟嘟”羞辱音；禁 `0/3` 播升调和弦。 |
| **`S7` 终极技能** | Ult 满 `100%`（`CLIMAX_HOLD` 延 `+320 ms` 防掩蔽） | `340 ms` / `-13 dBFS` | **100% 原创零暴雪素材**：`0–110 ms` `triangle (LP 1200→3200)` 上滑 `D4→D5 (-18 dBFS)` → `105–340 ms` 开放五度+八度 **`D5 + A5 + D6`**（微失谐 `±3c`, `A 4/D 220 ms`）。 | 昂扬高辨识且零版权风险。 |
| | 释放 `Q` 进明牌 3 选 1 | `420 ms` / `-14 dBFS` | `0–85 ms` 气推 `BP(600→2800)` + `145→68 Hz` 脉冲 → `90/155/220 ms` 三卡纸弹 + 上行大三 **`A4→D5→F#5`**（`LP 2600 Hz`, `-17 dBFS`）；暂缓关闭：`65 ms` 轻折纸（`-24 dBFS`）。 | 禁盲选落空惩罚音。 |
| **`S8` 收官/章节** | 黄金收官 / 22·60·120 章节卡 | `0–90 ms` / `≤-23 dBFS` | 黄金收官默认 **0 新音效**（自然承接 `SUMMARY` 尾韵）；章节卡单一画册翻页 `BP(750→1100 Hz, 75 ms, -23 dBFS)`；**「继续下一章」与「带着高光满意收手」100% 同音等权**。 | 回归 Tier 0 静谧，禁哀乐/催促音。 |

---

### 3.3 全站 `M01–M16` 音画锁相、三类硬件延迟补偿与减动效协同终极总表（`A3-A`）

#### （1）三类硬件延迟自适应锁相公式（`scheduleAt`）

初始化 `AudioContext({ latencyHint: "interactive" })`，纳入主总线压缩器内置 **`L_dsp = 0.006 s`** 与保守输出延迟阻尼系数 **`0.70`**：

$$L_{\text{out,est}} = \begin{cases} \texttt{ctx.outputLatency} & \texttt{outputLatency} > 0\text{ and finite (Chrome/Firefox/Safari }\ge 18.4\text{)} \\ 0.015\text{ (Desktop)} \;/\; 0.025\text{ (iOS<18.4)} \;/\; 0.050\text{ (Android)} & \text{otherwise} \end{cases}$$

$$L_{\text{pipe,comp}} = 0.006 + \mathrm{clamp}(\texttt{ctx.baseLatency} \lor 0,\; 0,\; 0.060) + 0.70 \cdot \mathrm{clamp}(L_{\text{out,est}},\; 0,\; 0.120)$$

$$\delta_{\text{comp}} = \mathrm{clamp}\!\big(L_{\text{vis}} + 0.008 - L_{\text{pipe,comp}},\; -0.080,\; +0.014\big), \qquad L_{\text{vis}} = \mathrm{clamp}(T_{\text{frame}},\; 0.008,\; 0.020)\text{ s}$$

- **闭合防抢跑证明**：即便驱动虚报令真实输出延迟低至 $0.60\,L_{\text{out,est}}$，对任意 $L_{\text{out,est}} \le 120\text{ ms}$ 均有 $\Delta t_{\text{eff,worst}} \le -8.0 + 0.10 \times 120 = +4.0\text{ ms} \ll +15\text{ ms}$ 红线！
- **三类分流**：
  - **Class I（即时触控 $\tau=0$）**：$t_{\text{sched}} = \texttt{ctx.currentTime} + \mathrm{clamp}(\delta_{\text{comp}}, 0.003, 0.014)$（低延迟桌面 `+5~+14 ms` 防抢跑，移动端落 `3 ms` 量子下限去冗余，**永不延迟拖拽视觉**）；
  - **Class II（等时序列 `M05/M15` + `M07` 配对截断）**：锁定统一基准 $t_{\text{base}}$ 保持 `42/95/110 ms` 零畸变；`M07` 切断点与揭晓点成对偏移 $t_{\text{cut}} = t_0 + \max(0.060, \tau_{\text{cut}} + \delta_{\text{comp}})$、$t_{\text{end}} = t_{\text{cut}} + \text{silenceMs}/1000$，确保物理静默微秒级精确等于 `80/110/150 ms`；
  - **Class III（编舞冲击 $\tau_k \ge 100\text{ ms}$）**：$t_{\text{sched}}(\tau_k) = t_0 + \max(0.003, \tau_k + \delta_{\text{comp}})$（移动端/蓝牙安全预发最多 `80 ms`，把 iOS/Android `M09/M10` 滞后压回 `16–26 ms`）。

#### （2）`M01–M16` 全站音画锁相、`prefers-reduced-motion` 前移与双端触觉代偿总表

| # | 动作 | 调度类 | 标准视觉总长与关键帧 | 标准音频触发锚点 | `prefers-reduced-motion + 有声` 精确协同偏移 | Android 震动 / iOS 近场声学代偿 |
|---|---|---|---|---|---|---|
| **M01** | 触箔微触 | I | `≤50 ms`（压陷） | `0 ms` 钛箔微触（`32 ms`） | `0 ms` 相同微触（`32 ms`） | And: `0` / iOS: 瞬态 `+1.5 dB` 极干 |
| **M02** | 分段阻尼拖撕 | I | 实时 $p_{\text{vis}}(u)$ | 颗粒 `1.4→4.8 kHz, Q 2.2→4.8, Δt 38–50 ms` + 张力底噪 | 保留 $u,v$ 摩擦；`pan` 锁 `0`，`Q` 封顶 `3.6` | And: 跨 `15%` `6 ms` / iOS: 极干 |
| **M03** | 取消/回皱 | I | `<15% 110` / `15–29.9% 210 ms` | `<15%` **静音**；`15–29.9%` `0 ms` 双波回皱（`150 ms`） | `<15%` 静音；`15–29.9%` `0 ms` 单波压缩（`90 ms ≤ 100 ms`） | 禁震动 |
| **M04** | 锁定破封 | I | `220 ms`（`0–18 ms` 裂口） | `0 ms` `18 ms` 气爆 + 弹爆 + 气尾（`110 ms`） | `0 ms` `18 ms` 气爆 + `60 ms` 弹爆（去气尾，`≤90 ms < 140 ms`） | And: **`12 ms`** / iOS: 气爆与二次谐波 `+2.0 dB` |
| **M05** | 快捷/连拆 | II | `180 ms`（`0–100` 划穿） | `0/42 ms` 2 粒 → `100 ms` 压缩气爆（`175 ms`） | **`0 ms` 1 粒 → `60 ms` 气爆（`118 ms ≤ 120 ms`）** | And: `100 ms` `8 ms`（首包） / iOS: `+1.5 dB` |
| **M06** | 全重复坍缩 | III | `120+180 ms` 哑光账本 | **`120 ms`** `uiBus` 暖纸归档（`≤550 Hz`, `-22~-18 dBFS`） | `120 ms` 相同归档声（`255 ms ≤ 280 ms`） | **严禁震动**（反软 LDW） |
| **M07** | 蓄力与静默 | II* | 品味 `220–1650`；静默 `80/110/150`；极速 `120`（保护 `650/80, 950/110`） | `0 ms` Riser + 缺失基频心跳 → 配对截断 `12 ms` 压至 `0.0003` + 后级 `ReverbReturnDuck` `-24 dB` | 锁 **`120 ms / 0 ms`**：**跳过长 Riser、心跳与静默**，仅播 `100 ms` 中性微升（`-24 dBFS`） | 禁震动 |
| **M08** | 匿名卡背微光 | I | 延迟 `120` + 淡入 `320 ms` | **`120 ms`** 5 档无三/七音微光（`-28~-20 dBFS`） | `120 ms` 静态无颤音微光提示 | 禁震动 |
| **M09** | 常规翻面 | III | `260 ms`（`130 ms` 过零） | `0–130 ms` 翻纸掠声 → **`130 ms`** 落纸 + 单卡和弦 | **前移至 `0 ms`**：去翻掠，淡入首帧直播落纸 + 单卡和弦 | 禁震动 |
| **M10** | SSR/UR 慢推 | III | 品味 `800 ms` (`0/280/560`)；保护 `480 ms` (`0/240`) | 品味 `0/280/560 ms`；保护 `0/240 ms`（见 §3.1） | 分步淡入留节拍去箔刃扫频；`240 ms` 全淡入直坍缩为 **`0 ms` 终态和弦** | And: `UR` 可选 `15 ms` / iOS: 全开混响 |
| **M11** | 18% 过载逆转 | III | `350+240 ms`（硬保底禁播） | `0 ms` 截断紫蓄 → **`350 ms`** `38 ms` 晶裂 → 接真和弦 | **前移至 `140 ms`**：平滑和声转调替代突兀裂纹（硬保底仍禁播） | And: `350 ms` `[10,35,18]`（RM 关） |
| **M12** | `CLIMAX_HOLD` | — | 桌面 `±8°` / 移动 `1100 ms` + `±6°` | **纯混响自然静默（0 新增节点，`A3-A`）** | 强制纯静默衰减 | 禁震动 |
| **M13** | 个人钢印 | III | `240 ms`（`0–130` 压实） | **`125 ms`** 钢模脆击 + 三模态 + 纸台顿挫 | **前移至 `30 ms`**（`-3 dB` 去硬砸感，咬合油墨显影） | And: **`10 ms`** / iOS: 瞬态 `+1.5 dB` 极干 |
| **M14** | 火漆封印 | III | `520 ms`（`160–290` 落印） | `0–150 ms` 蜡晕 → **`280 ms`** 黏弹性压实 + 黄铜五度 | **前移至 `40 ms`**（省去滴蜡前导，防视觉结束才响） | And: **`18 ms`** / iOS: `256 Hz` `+2.0 dB` |
| **M15** | 5v5 级联 | II | 5 卡 `95` + 羁绊 `110 ms`（`≤980`） | 等时 `k×95 ms` + `520+m×110 ms` 五声（`+7 st` 封顶）→ 终音 | 保留相同 `95/110 ms` 序列，`pan` 锁 `0` | 禁震动 |
| **M16** | 隐钟 & 货架 | I | CDR `480` / 货架 `445 ms` | CDR `0 ms` `A4→D5`；满券 `D5→A5`；铆钉 `40/32 ms`；休整拆包 `260 ms` | 同微标音锁相 `0 ms` 切换（本即无循环斜纹音） | And: 留门锁 `6 ms` / iOS: 铆钉 `+1.5 dB` |

---

### 3.4 `Audio Tier 0–4` 波浪式响度预算、混音拓扑、双频段 IR 与母带链（`A2-A` / `A5-A`）

#### （1）`Audio Tier 0–Tier 4` 波浪式动态预算表（与方向二视觉 §3.2 严格 1:1 咬合）

| Audio Tier | 绑定场景 | 峰值目标 (`dBFS`) | 400ms 瞬时响度 (`LUFS`) | 频谱重心上限 (`Hz`) | 尖锐度 (`acum`) 与瞬态约束 | 并发上限 | 立体声宽 (`Pan`) |
|---|---|---:|---:|---:|---|---:|---|
| **Tier 0 · 静谧基座** | `IDLE`、静态图鉴、`S8` 章节/揭秘、`Exp 2 A_opaque`、`M03 <15%` | `-∞`（被动 UI `≤-24`） | `≤-36` | `≤1,200` | `≤0.7 acum`；0 BGM / 0 待机底噪 | `0–1` | `0.00` |
| **Tier 1 · 静音账本** | **`M06` 哑光账本**、重复 N/R 折尘、`S5` 答错、`M03 15–29.9%` | **`-22 ~ -18`** | `-30 ~ -26` | **`≤550`**（`M06`；Tier 1 宽容 `≤1,000`） | **`≤0.8 acum`**；`≥6–8 ms` 柔起音；0 上升大调/硬币声 | `≤2`（`65 ms` 合并） | `±0.05` |
| **Tier 2 · 清晰正向** | `M01/M02/M04/M05`、`M08` 微光（`-28~-20`）、`M09` `NEW N/R/SR`、`M16`、`S5` 答对 | **`-16 ~ -10`** | `-24 ~ -19` | `1,000–2,400`（`18 ms` 气爆短探 `3,200`） | **`≤1.6 acum`**（`<1.75` 零惩罚，$w_S=0$） | `≤4` | `±0.18` |
| **Tier 3 · 高阶仪式** | **`NEW SSR`**、`M10` 慢推、`M11` 升格 SSR、`M13` 钢印、`M14` 火漆、`M15` 5v5 级联 | **`-8 ~ -4`** | `-18 ~ -15` | `1,400–3,200`（短泛音 `<300 ms` 探 `3,800`） | `≤2.0 acum`；`8 ms` 压限起音放行脆度 | `≤8` | `±0.35` |
| **Tier 4 · 殿堂峰值** | **`UR` 殿堂出货**（含 150 抽主题锁 UR、18% 升格 UR） | **`-3.5 ~ -1.5`**（硬顶 `≤-1.00 dBTP`） | `-15 ~ -12` | `1,800–4,000`（`400 ms` 后收敛 `≤2,400`） | 峰 `≤2.4 acum`、尾 `≤1.4 acum`；禁 `>6 kHz` 刺噪 | `≤12`（全局硬顶 `16`） | `±0.55` |

> **稳态定标**：默认音量滑块 `v = 0.80 (-3.49 dB)` 下，常规连续开包 3 秒短期响度锚定 **`-24 ~ -20 LUFS`**，高潮瞬时升至 `-16 ~ -13 LUFS`，Tier 1→4 拉开 **`18 dB`** 完整波浪反差。

#### （2）`SafeAudioEngine v2` 全节点图混音拓扑（100% 纯原生，0 `AudioWorklet`）

```mermaid
flowchart LR
    subgraph BUSES["4 子总线 + Priority Ducking + 分层防疲劳"]
        B_FOIL["foilBus (0.55)\n[Tier3-4 触发 Duck -6dB]"]
        B_UI["uiBus (0.45)\n[Tier3-4 触发 Duck -6dB]"]
        B_RISER["riserBus (0.50)\n[M07 12ms 压至 0.0003]"]
        B_IMP_LOW["impactTier12Bus (0.85)\n[Tier 1-2: N/R/SR/重复]"]
        FATIGUE["fatigueFilter\nhighshelf 4kHz: 0 ↔ -3.0dB\n(τ_in=0.65s / τ_out=1.35s)\n+ Foil/UI trim -1.5dB"]
        B_IMP_HI["impactClimaxBus (0.85)\n[Tier 3-4: NEW SSR/UR/仪式\nsmartSuspenseProtect=true 旁路]"]
    end

    subgraph REVERB["并行双频段高频阻尼混响 Aux 母线"]
        REV_IN["ReverbSendBus\nFoil 0.03 / UI 0.05 / Riser 0.18\nImpact: T2 0.16 / T3 0.26 / T4 0.34"]
        W_HP["Wet HPF 200Hz\n(切低频泥泞)"]
        CONV["ConvolverNode (normalize=false)\n1.20s 双频段指数 IR (fc=2.8kHz)\nRT60_low=1.15s / RT60_high=0.55s\nPreDelay 12ms · E_c=0.16"]
        W_LP["Wet LPF 5.5kHz"]
        W_DUCK["ReverbReturnDuck (1.0)\n[位于 Convolver 后端!\nM07 15ms -24dB / 揭示 8ms 归 1.0]"]
    end

    subgraph MASTER["后级母带安全护栏 (0 削波 · 0 爆音)"]
        SUM["MasterSum (1.0)"]
        M_HP["Subsonic HPF 30Hz (Q=0.707)"]
        COMP["DynamicsCompressor\n-12dB · knee 10 · 3.5:1\natk 8ms · rel 180ms (~6ms lookahead)"]
        CLIP["WaveShaperNode (1025 奇数点)\nC1 软限幅: |x|≤0.75 线性\n硬顶 0.89125 (-1.00 dBFS) · 2x"]
        MGAIN["MasterGain\nv^1.8 (默认 0.80 → 0.669)\n(mute → 0.0001 → suspend)"]
        DEST["ctx.destination"]
    end

    B_FOIL --> FATIGUE --> SUM
    B_UI --> FATIGUE
    B_RISER --> FATIGUE
    B_IMP_LOW --> FATIGUE
    B_IMP_HI -->|"protect=true"| SUM
    B_IMP_HI -.->|"protect=false"| FATIGUE

    B_FOIL --> REV_IN
    B_UI --> REV_IN
    B_RISER --> REV_IN
    B_IMP_LOW --> REV_IN
    B_IMP_HI --> REV_IN

    REV_IN --> W_HP --> CONV --> W_LP --> W_DUCK --> SUM
    SUM --> M_HP --> COMP --> CLIP --> MGAIN --> DEST
```

#### （3）双频段立体声 IR、$C^1$ 软限幅、缺失基频心跳与音量持久化精确数学规范

1. **采样率无关双频段互补分频立体声 IR（`mulberry32` 确定性构建，`450 KiB` @ 48 kHz）**：
   - 总长 $N = \lfloor 1.20 f_s \rfloor$，预延迟 $t_{\text{pre}} = 0.012\text{ s}$，分频点 $f_c = 2800\text{ Hz}$，$\alpha_c = 1 - e^{-2\pi f_c / f_s}$（44.1k: `0.3290` / 48k: `0.3069` / 96k: `0.1674`），衰减常数 $k_{\text{low}} = \ln(1000)/1.15 \approx 6.00674\text{ s}^{-1}$、$k_{\text{high}} = \ln(1000)/0.55 \approx 12.5596\text{ s}^{-1}$；
   - 对左右独立通道 $c \in \{L, R\}$（$t < t_{\text{pre}}$ 时 $h_c[i] = 0$；$t' = t - t_{\text{pre}} \ge 0$）：
     $$y_{\text{low},c}[i] = \alpha_c n_c[i] + (1-\alpha_c)y_{\text{low},c}[i-1], \quad y_{\text{high},c}[i] = n_c[i] - y_{\text{low},c}[i]$$
     $$\tilde{h}_c[i] = \left(y_{\text{low},c}[i]\,e^{-6.00674\,t'} + y_{\text{high},c}[i]\,e^{-12.5596\,t'}\right)\left(1 - e^{-t'/0.006}\right), \quad h_c[i] = \tilde{h}_c[i]\sqrt{\frac{0.16}{\max(\sum \tilde{h}_c^2, 10^{-9})}}$$
   - 显式设 `convolver.normalize = false`；跨全采样率验算：`280 ms` 处低中频 `-14.0 dB` / 高频 **`-29.2 dB`**，`0.55 s` 高频精确 `-60.0 dB`，`1.15 s` 低中频精确 `-60.0 dB`，`1.20 s` 缓冲末端 `-62.0 dB` 零截断咔嗒。
2. **奇数 `1025` 点 $C^1$ 平滑软限幅（`i=512` 精确 `x=0` 零直流偏移，`oversample = "2x"`）**：
   $$f(x) = \begin{cases} x, & |x| \le 0.75 \quad (\le -2.50\text{ dBFS，零染色}) \\ \mathrm{sgn}(x)\left[0.75 + 0.14125\,\tanh\!\left(\dfrac{|x|-0.75}{0.14125}\right)\right], & |x| > 0.75 \quad (\text{渐近硬顶 } 0.89125 = -1.00\text{ dBFS}) \end{cases}$$
3. **单节点 `PeriodicWave` 缺失基频心跳（升级 `audio.ts:398-416`）**：`createPeriodicWave(new Float32Array(5), new Float32Array([0, 1.0, 0.42, 0.24, 0.10]), { disableNormalization: false })` 驱动单路振荡器 `55→38 Hz (120 ms)`，起音 `18 ms` / 衰 `140 ms`，过 `280 Hz` 2 阶 LPF；在 `-18~-24 dB/oct` 滚降的手机微喇叭上，`3f₀ (165 Hz)` 较 `55 Hz` 基频实现 **`+16.1 ~ +25.6 dB` 净声学辐射增益** 而不破音。
4. **二级面板幂律音量滑块与 iOS 17+ `audioSession` 礼貌策略**：
   - $G_{\text{master}}(v,\text{muted}) = 0.0001\ (\text{muted} \lor v \le 0)\;|\; v^{1.8}\ (v \in (0, 1])$，步进 `0.05`，默认 `v = 0.80`（`-3.49 dB`），经 `setTargetAtTime(target, now, 0.02)` 零咔嗒平滑；顶栏保持单一「音效/静音 (`M`)」键，滑块收纳于二级设置面板，扩展 `packages/core/src/save.ts` `SavePreferences.audioVolume`（Valibot 钳制 `[0, 1]`），**严禁上报连续 `audioVolume` 至遥测**（遥测仅报布尔 `ctx.audio = !audioMuted && audioVolume > 0`）；
   - iOS 17+ 特性检测 `navigator.audioSession`：初载保持 `"ambient"` 尊重实体静音拨片；仅当用户**手动点击顶栏取消静音或调节音量**时升级 `"playback"` 并监听 `audioSession` `statechange` 自动恢复 `"interrupted"`。

---

### 3.5 长局防耳疲状态机、3 槽微变体、`Exp 2` 防火墙与 Phase 2 `Exp 4` 操作化（`A4-A` / `A6-A`）

1. **声画联动滞回防耳疲状态机（与 Dir2 §3.2 共享唯一 `isFatigueSofteningActive`）**：
   - **进入**：`(packsIn30s > 12 && openActionsIn30s >= 3) || rapidSkipsIn30s >= 5` → `fatigueFilter.gain` 以 `setTargetAtTime(-3.0, now, 0.65)`（`t95 = 1.95 s`）滑至 `-3.0 dB`、`Foil/UI` 同步柔降 `-1.5 dB`（`0.841`）、Dir2 同步腰斩 Tier 2 动效像素；
   - **退出**：`packsIn30s <= 8 || idle >= 12 s` → 以 `setTargetAtTime(0.0, now, 1.35)`（`t95 = 4.04 s`）缓坡恢复；
   - **高潮旁路隔离**：`smartSuspenseProtect === true` 时，`Tier 3–4 (NEW SSR/UR/仪式)` 100% 走 `impactClimaxBus` 直通 `MasterSum` 保留原始空气感；
   - **高压合并节流**：批量 `×5/×10` 仅对 `1–2` 张高光卡播完整和弦，其余低稀有卡合并为 1 声「整叠归档声」（`160 ms, LPF 1.1 kHz, -16 dBFS`）；`skipAll` `25 ms` 淡出未完 Riser/慢推且 `180 ms` 内最多播 1 次最高未揭示卡精简和弦。
2. **3 槽防连撞 0 KB 微变体（Anti-Machine-Gun）**：每个高频通道持 `lastBin ∈ {0, 1, 2}` 从非 `lastBin` 的两槽（`[-1,-0.35] / [-0.25,+0.25] / [+0.35,+1]`）抽样：
   - 撕箔白噪滤波 `±6%`（`clamp` 在 `[1400, 4800] Hz`，缓冲前跳 `0.13–0.31 s` 模 `0.85 s`）、翻纸 `±8%`（冷却 `35 ms`）、哑光账本 `±35 cents / ±7%`（硬上限 `≤1.0 kHz`, `65 ms` 合并）、UI 轻点 `±25 cents`（`45 ms` 冷却，并发 `≤2`）；
   - **有调性稀有度和声硬锁 `±4 cents`（`±0.23%`）+ 滤波 `±5%`**，严守 Wier et al. (1977) 频率 JND 不跑调。
3. **`Exp 2 A_opaque` 声学零泄露防火墙**：`SafeAudioEngine v2` 所有公开方法入参**编译期严禁出现 `PityState`/`ssrPity`/`urPity`/`effectiveRates`/`pityDisplayMode`**；Phase 1 `Exp 2` 采数期**全 3 臂统一不对 25 抽中继 / 100 抽软保底播放专属提示音**，双保 `A_opaque` 零泄露与跨臂声学 100% 对称。
4. **Phase 2 `Exp 4 (exp_juice_fatigue)` 全伦理三臂操作化表（`layer_sensory`, 严禁与 `Exp 1` 并行，目标 ~750 有声会话）**：

| 实验维度 | **`A_minimal`（极简基线）** | **`B_full_static`（满配静态 · 无防疲劳）** | **`C_adaptive_juice`（方向三锁定全 A 版）** |
|---|---|---|---|
| **波浪动态预算** | 扁平 `-22~-14 dBFS`（跨 `8 dB`），全站 `LPF ≤2.2 kHz` | 高载压缩：Tier 1–2 `-12~-6`、Tier 3–4 `-3~-1.5`（`≤5.6 kHz`） | 完整 Tier 0–4 波浪梯度（跨 `18 dB`） |
| **混响拓扑** | 关闭（100% 纯干） | 旧版全局 `1.4 s` 无阻尼 `16%` 湿、无 `ReverbReturnDuck` | 4 子总线并行 + 双频段 `1.15s/0.55s` + 后级 `ReverbReturnDuck` |
| **微变体与防耳疲** | 均关闭 | 均关闭（暴露机关枪与高频饱和） | 3 槽微变体 + `>12包/30s` 滞回分层旁路 + 批量合并 + 正向微呼吸 |
| **伦理底线（全臂一致）** | **强制开启** `30 Hz HPF + -1.00 dBFS` 软削波与 `M06` 反软 LDW | **同样强制开启** `-1.00 dBFS` 护栏与 `M06` 反软 LDW（绝不故意劣化伤耳） | 完整母带安全链 + 反软 LDW 隔离墙 |
| **观测指标与成功预期** | 主因变量：`audio_mute_rate (≥6 包)`（`C < B` 降 `≥25–35%`）、Cox `fatigue_inflection_pack`（`C > B, C > A`）、`drag_tear_retention (≥15 包)`（`C > B`）；护栏：`ur_excitement`（`C ≥ B > A` 防变闷伪胜利）；亚组交互：`arm × vp (mobile vs desktop)`。 | | |

---

## 四、给【三方向合流工程重构】的 DSP 接口契约、体积预算闭环与三层零人耳 CI 门禁

### 4.1 `SafeAudioEngine v2` 工程架构与 `Core + 2 Lazy` 模块边界

- **纯原生零外链与 3 大合成原语**：引擎内核暴露 `playTone`、`playNoise`、`playChord` 与 `duckBus` 轻量原语，所有具体事件收口为声明式参数表，按加载时机硬切为 3 个物理模块：
  1. **`apps/web/src/lib/audio-core.ts`（首屏入口，目标 `~3.45 KB br` / 净增 `~+1.58 ≤ +1.80 KB br`）**：`EffectController` + `SafeAudioEngine v2` 混音总线/双频段 IR/`WaveShaper`/16 声部池/三类 `scheduleAt`/滞回防疲劳状态机/生命周期状态机 + 3 大原语 + 首屏高频配方（`UI tick`、`M01–M07`、`M09` 常规翻卡）。
  2. **`apps/web/src/lib/audio-reveal.ts`（`~0.85 KB br`，随 `PackRevealAndLoops.svelte` 在撕包瞬间 0ms 预加载）**：`M08` 5 档微光、`M10` 双档慢推、`M11` 18% 过载裂变、`M13` `125 ms` 钢印、`S5` 速判 3 层线索/对错/心愿、`S7` 原创 Ult 100% 与 `Q` 展开。
  3. **`apps/web/src/lib/audio-meta.ts`（`~0.65 KB br`，切入 `/binder` 或 `/supply` 按需加载）**：`M14` `280 ms` 火漆落章、`M15` 5v5 五声级联、`M16` 补给 CDR/满券/留门锁铆钉/休整拆包。
- **零爆音零泄漏硬生命周期**：
  - `VoiceHandle` 封装 `{ priority: 1|2|3|4, startedAt, gain, sources, nodes, cleanup, abort }`；`activeVoices.size >= 16` 抢占最低优先级最旧声部（`8 ms` 淡出）；主源 `onended` 摘除集合并对 `nodes` 全量 `disconnect()`；
  - 开包周期 `packEffects` 与全站常驻 UI/二级页/微循环解耦；`packEffects.signal` 触发 `voice.abort(0.010)`（`running` 态经 `cancelAndHoldSafe()` `10 ms` 淡出再 `stop()`，非 `running` 态同步清零）；`leavePackStageIfNeeded` / `skipReveal` / `importSaveJson` / `resetLocalSave` 统一调 `packEffects.reset()`；
  - 首次手势 `unlock()` 同步构建噪声池（`<0.5 ms`）、异步一微任务/rAF 挂 IR（`<2 ms`）；`visibilitychange: hidden` `15 ms` 淡出并 `suspend()`；`setMuted(true)` `25 ms` 淡出后 `suspend()`；`destroy()` 调 `disposeEngine()` 执行 `ctx.close()`。

### 4.2 三方向合流首屏性能预算实算闭环表（基于实测 `84.55 KB br` 基线）

| 首屏资产分片 | 架构硬红线 | 现役实测 | 方向二锁定增量 | **方向三锁定增量 (`A6-A`)** | **三方向合流预计** | 安全余量与硬隔离门禁 |
|---|---:|---:|---:|---:|---:|---|
| `index.html` + `favicon.svg` | 计入总计 | `0.79 KB br` | `+0.08 KB` | `+0.00 KB` | `~0.87 KB br` | — |
| **首屏核心 JS (`index-*.js`)** | **≤ 65.00 KB br** | `57.30 KB br` *(含旧 `audio.ts` `1.87 KB`)* | `≤ +3.20 KB br` | **`+1.58 KB br`** *(硬帽 `≤ +1.80 KB`)* | **`≤ 62.30 KB br`** | **余 `≥ 2.70 KB br`** 留给方向一 core 与编译波动；应急阀迁 `M09` 高阶表至 `audio-reveal.ts` 可再省 `0.35 KB` |
| 首屏 CSS (`index-*.css`) | ≤ 15.00 KB br | `6.98 KB br` | `+3.50–4.20 KB` | `+0.00 KB` | `≤ 11.20 KB br` | 余 `≥ 3.80 KB br` |
| 自托管 WOFF2 (`V6-A` 3 档) | ≤ 32.00 KB | `0.00 KB` | `+19.00–24.00 KB` | `+0.00 KB` | `≤ 24.00 KB` | 余 `≥ 8.00 KB` |
| 首屏卡库 (`catalog-v1.json`) | ≤ 20.00 KB br | `19.48 KB br` | `+0.00 KB` (冻结) | `+0.00 KB` | `19.48 KB br` | 微集合拆至 `/data/folios-v1.json` |
| **首屏阻塞总计** | **≤ 150.00 KB br** | **`84.55 KB br`** | `+25.78–31.48 KB` | **`+1.58–1.80 KB`** | **`~110–118 KB br`** | **余量 `≥ 32.15 KB br`，稳过红线！** |
| *非阻塞懒加载音频分片* | 不计首屏 | `0.00 KB` | — | `audio-reveal (~0.85) + audio-meta (~0.65)` | `~1.50 KB br` | 0 外部采样，0 首屏阻塞 |

### 4.3 三层零人耳依赖自动化 CI 验收门禁

1. **Layer 1：Vitest 确定性 `MockAudioContext` 合约单测（`apps/web/test/audio.test.ts`, `<300 ms`）**：
   - **`G1` 零异常容错**：`AudioContext=undefined` / `NotAllowedError` / `"interrupted"` / `NaN` / `0` 增益 / `muted=true` 全部 `not.toThrow()`，所有 `exponentialRampToValueAtTime` 参数严格 `> 0`；
   - **`G2` `enterRevealing()` 0 剧透（F2）**：`enterRevealing()` 期间 `impactBus` 新建节点 `=== 0`；
   - **`G3` `Exp 2 A_opaque` 零泄露**：遍历 `ssrPity ∈ {0,24,25,35,49} × urPity ∈ {0,50,99,100,149}`，断言事件调用序列与参数 `deepStrictEqual` 100% 一致；
   - **`G4` 硬保底禁过载（F6）+ 反软 LDW（F10/`M06`）**：硬保底 500 批过载裂变触发 `=== 0`；重复 N/R 仅走 `uiBus`、0 上升音高、截止 `≤900 Hz`、峰值低于 `NEW SR+` **`≥6.0 dB`**、时长 `≤135 ms`；
   - **`G5` 零咔嗒包络与 `≤16` 声部上限**：50 ms 并发 40 音下每个新建 `GainNode` 初值 `≤0.001` 且 `attackSec ≥ 0.003`、`activeVoices ≤ 16`、UR 不被 UI 抢占；
   - **`G6` `dispose()/reset()` 归 0 + 二级页不哑音回归（`A-F4`）+ 减动效无溢出**：中止后 `activePackVoiceCount === 0` 且全节点 `disconnect`；`skipReveal`/`leavePackStageIfNeeded`/`resetLocalSave` 后立即调 `pickSupply`/`setRosterSlot`/`selectPack`/`startScoutingBlitz` 均正常发声；`reducedMotion` 下 `ANTICIPATING` 无任何音频超过 `120 ms`；
   - **`G7` 分层防疲劳与静音重置同步**：25 s 内连开 13 包（`smartSuspenseProtect=true`）断言 `fatigueFilter` 达 `-3.0 dB` 而 `impactClimaxBus` 保持 `0 dB`；`resetLocalSave()` 后 `audio.isMuted() === committed.preferences.audioMuted === false`。
2. **Layer 2：Playwright Chromium `OfflineAudioContext` 真 PCM 信号门禁（`<2 s`）**：
   - **0 `NaN`/0 削波**：渲染 16 声部最坏并发（**UR 10 声部** + 破封 + 缺失基频心跳 + 满湿混响）全 `240,000` 样本 `Number.isFinite === true` 且 `max(|sample|) <= 0.92`；
   - **`M07` 静默深坑**：UR Riser (`1500 ms`) + `150 ms` 静默窗对比蓄力峰 RMS 与静默窗 RMS，断言实测跌落 **`≥ 35 dB`**；
   - **反软 LDW 频谱重心**：DFT 实测 `Centroid(M06) ≤ 550 Hz`（容差 `<650 Hz`）、`Centroid(NEW SR+) ≥ 900 Hz` 且 **`Centroid(NEW SR+) - Centroid(M06) ≥ 350 Hz`**；
   - **缺失基频带通能量比**：单独渲染 `55 Hz` 心跳，断言 `100–200 Hz` 相对 `40–70 Hz` RMS 比落于 `[-12 dB, -3 dB]`；
   - **运行期零违规**：全交互流断言控制台报错 `=== 0`、CSP 违规 `=== 0`、外域请求 `=== 0`。
3. **Layer 3：静态 CSP 与 Brotli-11 体积门禁**：静态扫描断言 **0 处 `audioWorklet` / `createScriptProcessor` / 音频 `URL.createObjectURL` / `<audio` / `.mp3|.wav|.ogg`**；校验 `_headers` 持续锁死 `worker-src 'none'` + `script-src 'self'`；Brotli-11 断言 `index-*.js ≤ 65.00 KB br`、首屏阻塞总计 `≤ 150.00 KB br`，且 `audio-reveal`/`audio-meta` 未静态混入入口 chunk。

---

## 五、三方向（Dir 1 × Dir 2 × Dir 3）全锁定后的统一代码重构启动检查表

1. **三方向规范现已全部正式 `LOCKED v1.0`**：
   - 方向一：[`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（10 项止血 `F1–F10` + `D1-A ~ D6-A`）
   - 方向二：[`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md)（12 项视觉止血 `V-F1–V-F12` + `V1-A ~ V6-A` + `M01–M16`）
   - 方向三：本文 `DIRECTION3_DESIGN_SPEC.md`（12 项声学止血 `A-F1–A-F12` + 10 项微参数裁定 + `A1-A ~ A6-A`）
2. **统一代码重构执行序与合并门禁**：
   - **Step 1（`packages/core` SSOT 升级 + 10 万次蒙特卡洛 CI）**：落地 6 态 FSM（独立 `CLIMAX_HOLD`）、持久化 `pendingUltDraft`、硬保底禁用 `overloadReversal`、150 抽硬保底主题锁、双层补给与 Active CDR、Soft PR 3 层线索速判、Micro-Folios 索引、`SavePreferences.audioVolume`（Valibot `[0, 1]` 钳制）、精准 `usedProbabilities` Z-Score 与纯净 `decision_inter_pull_ms`，通过 100,000 次蒙特卡洛 CI 断言。
   - **Step 2（`apps/web` 视觉 × 声学同步重构）**：落地 `V-F1`–`V-F12`、`5:7` 瑞士雕塑实卡 + UR 深靛暗箔 + `V3-A` CVD 三通道色板 + `58:42` 工作台 + `V6-A` `≤24 KB` ASCII WOFF2 + `/data/folios-v1.json` 懒加载；同步以 `audio-core.ts` + `audio-reveal.ts` + `audio-meta.ts` 替换现役 `audio.ts` 并全量清零 `A-F1`–`A-F12`，共享单一 `isFatigueSofteningActive` 联动状态。
   - **Step 3（全栈自动化验收与 `exp_v = "2.0"` 冻结）**：全绿通过 Vitest `G1–G7` + Playwright 5 视口/Axe-core 0 违规/`OfflineAudioContext` 真 PCM 5 项物理断言 + 0 外链/0 Cookie/硬 CSP/Brotli-11 体积红线（入口 JS `≤65.00 KB br`、总首屏 `≤150.00 KB br`），冻结干净基线 `exp_v = "2.0"` 上线启动 Phase 1 `Exp 2 × Exp 3` 采数。
