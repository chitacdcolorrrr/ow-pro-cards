# OW Cards 方向三专项报告 03：听觉疲劳治理、波浪式响度预算、混响裁定与实验声学分层

> **文档角色**：OW Cards 方向三（声学心理学与程序化 Web Audio 混音）第 3 份专项纵深报告  
> **核心使命**：解决连续游玩 **20–120 包** 既保持情绪高潮峰值、又绝不因高频刺耳、机关枪式重复或动态崩坏触发玩家怒点静音（压低 `audio_mute_rate`）的长期声学工程心理学问题；正式裁定主总线混响衰减（`1.4s` vs `1.6s`）与拓扑；完成 `Exp 2 A_opaque` 声学零泄露证明与 Phase 2 `Exp 4` 操作化设计。  
> **上游锁定基线**：严格对齐 [`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（`LOCKED v1.0` §1.2/§3.6/§4.2）、[`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md)（`LOCKED v1.0` §3.2/§3.5/§3.6 `M01–M16`/§4.1）、[`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（§2.3/§3.1/§5.1 硬 CSP `worker-src 'none'`）与现役代码 [`audio.ts`](../../../apps/web/src/lib/audio.ts) / [`save.ts`](../../../packages/core/src/save.ts) / [`experiments.ts`](../../../packages/core/src/experiments.ts)。**100% 纯原生主线程 Web Audio 节点实现，严禁 `AudioWorklet`（被 `worker-src 'none'` 封禁）与一切外链采样。**

---

## Executive Summary（核心裁定与拍板速览）

1. **波浪式五层声学预算（`Audio Tier 0–4`）**：依据 **ISO 226:2023** 与 **Shaw (1974)** `2–5 kHz` 耳道共振放大特性、**Fastl & Zwicker (2007)** 心理声学烦躁度（$S \le 1.75\text{ acum}$ 零尖锐度惩罚）及 **Kao (2020)** 倒 U 型 Juice 边界，建立与方向二视觉 `Tier 0–4` 严格 1:1 咬合的声学预算：日常高频重复事件（Tier 1 哑光账本 `≤1.0 kHz / -22~-18 dBFS`、Tier 2 常规翻牌 `1.0–2.4 kHz / -16~-10 dBFS`）避开 `2.7–3.5 kHz` 生理敏感谷，将 `14–18 dB` 动态峰值余量与空气感全额留给 `NEW SSR`（Tier 3）与 `UR`（Tier 4，`≤-1.0 dBTP`），稳态短期响度锚定 `-24 ~ -20 LUFS`（对标 **ITU-R BS.1770-4/-5** 与 **Sony ASWG-R001**）。
2. **零体积抗习惯化微变体**：基于 **Thompson & Spencer (1966)** / **Rankin et al. (2009)** 习惯化 10 律与 **Wier et al. (1977)** 频率 JND，采用“3 槽防连撞抖动器”在 **0 KB 额外采样**下打破机关枪效应：无音高拟声（撕箔/翻纸/账本/UI）施加 `±6%–8%` 滤波微移与 `±25–35 cents` 微偏及 `42–65 ms` 冷却门禁；**有调性稀有度和声严格锁死 `±4 cents`（`±0.23%`）以内**，既消除死板机械感又 100% 保护五档稀有度听觉辨识锚点。
3. **动态防耳疲状态机（对接 `>12 包/30s` 声画联动红线）**：采用双阈值滞回（进入 `>12 包/30s`，退出 `≤8 包/30s` 或静息 `≥12s`）与慢斜率 `highshelf @ 4000 Hz`（进入 `-3.0 dB` 时间常数 $\tau=0.65\text{ s}$、`95%` 达标 `1.95 s`；恢复 $\tau=1.35\text{ s}$、`95%` 达标 `4.04 s`），**核心创新为“分层衰减隔离”**——仅衰减 `Foil / UI / Tier 1–2`，在 `smartSuspenseProtect === true` 时为 **`NEW SSR / UR`（Tier 3–4）开放 100% 原始空气感旁路**，实现“日常减压 × 高潮全开”的对比效价放大。
4. **主总线混响衰减正式裁定（终结 `1.4s` vs `1.6s` 分歧）**：**双双否决现役 `1.4s` 多项式全串混响与旧稿 `1.6s` 全局串入方案**——二者均会在 `M07` `80–150ms` 静默反差与 `M10` `800ms` 慢推中制造严重前向掩蔽（Forward Masking）与低频泥浆。正式裁定：**改为 4 子总线并行干湿发送（`Foil 3%` / `UI 5%` / `Riser 18%` / `Impact` 按 Tier `16%–34%`）+ 卷积器湿声返回后端挂载 `ReverbReturnDuck`（`M07` 静默瞬间 `15 ms` 压降 `-24 dB` 切断既有残响，`M09/M10` 揭示瞬间 `8 ms` 恢复 `1.0`）+ 采样率无关的双频段分离指数 IR（`f_c = 2.8 kHz` 互补分频：`RT60_low = 1.15 s` / `RT60_high = 0.55 s`，`12 ms` 预延迟、`200 Hz` 湿声高通切泥、`convolver.normalize = false` 显式标定）**。
5. **多终端适配与母带安全链**：用 **Schouten (1940) / Terhardt (1974) / Larsen & Aarts (2004)** Missing Fundamental 理论，通过单节点 `PeriodicWave` 为 `55→38 Hz` SSR/UR 心跳锁定二次（`0.42`）、三次（`0.24`）、四次（`0.10`）暖谐波，使 `3f₀ (165 Hz)` 在 `-18~-24 dB/oct` 滚降的手机微喇叭上较 `55 Hz` 基频实现约 **`+16~+25 dB` 净声学辐射增益**而不破音；主压限审定为 `threshold -12 dB / knee 10 dB / ratio 3.5 / attack 8 ms / release 180 ms` + `C^1` 光滑软削波护栏硬锁 **`≤ -1.0 dBFS`**；新增幂律音量滑块（仅存本地游戏偏好，遥测绝不上报浮点音量值防指纹化）。
6. **实验声学洁净与操作化**：从 TypeScript 类型签名层面将 `PityState` 与 `SafeAudioEngine` 物理隔离，静态与单测双重证明 `Exp 2 A_opaque` 下 $\partial \mathcal{A}/\partial\,\text{pity} \equiv 0$（同步封堵 25 抽中继 / 100 抽软保底在 `A_opaque` 的隐性提示音泄露）；并输出 Phase 2 `Exp 4 (exp_juice_fatigue)` 三臂可执行参数表与生存分析疲劳指标体系。

---

## 一、等响曲线、耳疲生理学与全站 `Audio Tier 0–Tier 4` 波浪式响度预算

### 1.1 证据等级标注的声学心理学基线

| 原理 / 标准 | 权威出处（已核验） | 证据等级 | 对 OW Cards 20–120 包长局的硬约束含义 |
|---|---|---|---|
| **外耳道共振与等响敏感谷（`2–5 kHz`）** | **ISO 226:2023**（第 3 版，对齐 ISO 389-7:2019，较 2003 版全频修正 `≤0.6 dB`）；**Shaw (1974)**, *JASA*, 56(6), 1848–1861 | **强物理/生理实证共识** | 外耳廓与外耳道构成一端封闭的近似 $\lambda/4$ 管腔谐振器（$L \approx 2.8\text{ cm}$，$f_0 \approx 3.06\text{ kHz}$），在 **`2–5 kHz`（主峰 `2.7–3.5 kHz`）** 对鼓膜声压产生 `+12 ~ +18 dB` 物理增益。相同数字振幅下，高频泛音与高 Q 白噪在此频段的主观响度与神经冲刷负荷远超中低频。 |
| **心理声学烦躁度（Sharpness & Roughness）** | **Fastl & Zwicker (2007)**, *Psychoacoustics: Facts and Models* (3rd ed., Springer); **DIN 45692** | **强实证共识** | 复合烦躁度 $PA = N_5\left(1 + \sqrt{w_S^2 + w_{FR}^2}\right)$：当尖锐度 $S > 1.75\text{ acum}$（DIN 45692 对 $>16\text{ Bark} \approx >3.15\text{ kHz}$ 施加高权）时，$w_S = (S - 1.75)\cdot 0.25 \cdot \log_{10}(N_5+10)$ 急剧拉高烦躁；粗糙度 $R$（asper）在 **`20–300 Hz`（峰值 `70 Hz`）** 快速包络调制区最强。**结论**：高频日常事件压至 `S ≤ 1.6 acum`（避开 `>3.15 kHz`）且防触发率落入 `40–100 Hz` 调制峰，可从根源掐灭刺耳烦躁。 |
| **响度标准化与动态压缩耳疲** | **ITU-R BS.1770-4 (2015)** / **BS.1770-5 (2023)**; **EBU R128** (`-23 LUFS`); **AES TD1008 / AES77**; **Sony ASWG-R001** (`-24 LKFS ±2 LU` 家用 / `-18 LKFS ±2 LU` 便携，统一 `-1 dBTP`); **Vickers (2010 AES 129th Paper 8175; 2011 *JAES*, 59(5), 346–351)** | **行业强标准 + 生理共识** | 过度压缩（低动态范围 / 砖墙压限）让中耳镫骨肌与听皮层缺乏瞬态休整空隙，导致持续“声音之墙”疲惫（Vickers, 2010）。交互式无 BGM 应用绝不该效仿 `-14 LUFS` 流行流媒体响度战争，而应保持 `12–16 dB` 峰值因数（Crest Factor）与 **`≤ -1.0 dBTP`** 真峰值天花板。 |
| **倒 U 型 Juice 过载边界** | **Kao (2020)**, *Entertainment Computing*, 34, 100359 ($N=3,018$) | **大样本实验强证据** | 四档对比（None / Medium / High / Extreme）呈显著倒 U 型：`Medium`/`High` 显著提升游玩时长、内在动机与体验，而 `Extreme` 造成感官过载、核心信号被淹没并显著拉低游玩时长。声音设计必须呈**“低噪波谷 × 稀缺波峰”波浪分布**，禁全程极值轰炸。 |

### 1.2 现役 `audio.ts` 的响度与频谱疲劳隐患取证

核验 [`apps/web/src/lib/audio.ts`](../../../apps/web/src/lib/audio.ts) 暴露 4 处导致长局 `audio_mute_rate` 升高的根因：
1. **未受控的高频尖锐度堆积**：`playTearFriction`（`L279`）将 Q=2.8 的窄带白噪扫至 `4.8 kHz`，直击 `2–5 kHz` 耳道灵敏谷且无疲劳回落；`playAnticipationRiser`（`L369`）与 `playRevealChord`（`L433, L438`）对 SSR/UR 使用无泛音平滑的原始 `sawtooth`，叠加 `lp = 5600 Hz` 后在 `2.5–5 kHz` 产生高尖锐度锯齿毛刺。
2. **动态层级塌缩（N 卡与 UR 听感落差不足）**：`playRevealChord`（`L455`）按 `peak = 0.24 / Math.sqrt(spec.notes.length)` 给单音定幅，再经 `impactBus = 0.85`（`L187`）直接打入 `threshold = -14 dB`（`L153`）的主压缩器；单张 N 卡与 7 音 UR 和弦之间的主观响度梯度过窄，同时缺乏反软 LDW 重复账本低频静音隔离。
3. **缺真峰值护栏与高并发削波风险**：`masterGain = 0.72`（`-2.85 dB`，`L160`）前无软削波/真峰值限幅器，且 `dryGain (0.88) + wetGain (0.16)` 并行叠加于压缩器**之后**（`L171-176`），批量翻卡或高速连点时仍可能产生采样间峰值 `>0 dBTP` 硬削波咔嗒声。
4. **全总线无差别长混响污染**：见第四章详细解剖。

### 1.3 全站 `Audio Tier 0–Tier 4` 波浪式声学动态预算表（与方向二视觉 §3.2 严格 1:1 咬合）

> **全局参考定标**：本表以 Web Audio 数字满刻度 `0 dBFS` 为基准（经母带 `WaveShaper` 硬钳制 `≤ -1.0 dBFS`），默认用户音量滑块 `0.80`（`-3.5 dB`）下，常规连续开包 3 秒短期响度（ITU-R BS.1770-4 K-加权）锚定 **`-24 ~ -20 LUFS`**，高稀有高潮窗瞬时抬升至 **`-16 ~ -13 LUFS`**，与方向二 [`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md) §3.2 视觉五层振幅完全同步。

| Audio Tier | 绑定场景与 `M01–M16` 锚点 | 主总线峰值目标 (`dBFS`) | 400ms 瞬时响度窗 (`LUFS`) | 频谱重心上限 (`Hz`) | 尖锐度上限 (`acum`) & 瞬态约束 | 并发声部上限 (Voices) | 立体声像宽 (`Pan ∈ [-1, 1]`) | 单事件主体时长上限 |
|---|---|---:|---:|---:|---|---:|---|---|
| **Tier 0 · 静谧基座** | `IDLE` 待机台、静态图鉴网格、`S8` 章节/22 包揭秘卡、`Exp 2 A_opaque` 保底区、`M03 <15%` 取消 | **`-∞`**（完全静音；仅被动 UI 切页点击 `≤ -24 dBFS`） | `≤ -36` | **`≤ 1,200`**（仅 UI 轻点） | `≤ 0.7 acum`；零背景底噪/零待机循环 hum | **`0–1`** | `0.00`（纯中置） | `≤ 45 ms`（仅 UI 点按） |
| **Tier 1 · 静音账本** | **`M06` 全重复 N/R 哑光账本坍缩 (`120ms`)**、单张重复折尘、`S5` 速判答错、`M03` `15–29.9%` 柔和回皱 | **`-22 ~ -18`** | **`-30 ~ -26`** | **`≤ 1,000`**（硬上限 `1,200 Hz`，彻底避开 `2–5 kHz` 耳道峰） | **`≤ 0.8 acum`**；起音 `≥ 8 ms` 圆润斜坡，**绝对零上升大调/硬币高频叮当（反软 LDW）** | **`≤ 2`**（`65 ms` 合并门禁） | `±0.05`（微漂近单声道） | `≤ 180 ms`（账本核心 `110–140 ms`） |
| **Tier 2 · 清晰正向** | `M01/M02/M04/M05` 撕箔与破封、`M08` 悬停微光（`-28~-20 dBFS`）、`M09` `NEW N/R/SR` 翻面、`S4` `M16` CDR/留门锁、`S5` 速判答对、25 抽中继 | **`-16 ~ -10`**（`M08` 悬停限 `-28 ~ -20`） | **`-24 ~ -19`** | **`1,000–2,400`**（仅 `18 ms` 破封气爆瞬态可短探 `3,200 Hz`） | **`≤ 1.6 acum`**（低于 `1.75 acum` 惩罚阈，$w_S = 0$）；破封气爆受 `≤25 ms` 能量积分门控 | **`≤ 4`** | `±0.18`（3 卡槽位 `-0.18/0/+0.18`） | `≤ 450 ms`（`M07` SR 蓄力 `680 ms` 除外） |
| **Tier 3 · 高阶仪式** | **`NEW SSR`**、`M10` 慢推（`800ms` 三阶 / 保护 `480ms` 二阶）、`M11` 18% 非硬保底升格 SSR（`350ms`）、`M13` 钢印（`125ms`）、`M14` 火漆（`280ms`）、`M15` 5v5 级联（`95/110ms ≤980ms`） | **`-8 ~ -4`** | **`-18 ~ -15`** | **`1,400–3,200`**（短时铜管/金属空气泛音 `<300 ms` 可探 `3,800 Hz`） | **`≤ 2.0 acum`**；起音动态压限前自然穿透 `8 ms`，和弦后段低通柔和收敛 | **`≤ 8`** | `±0.35`（声像展宽营造空间仪式） | 主体 `≤ 1.2 s`（含 `1.15 s` 混响尾韵自然消散） |
| **Tier 4 · 殿堂峰值** | **`UR` 殿堂卡出货**（含 150 抽主题锁 UR、18% 升格 UR） | **`-3.5 ~ -1.5`**（软削波硬顶 **`≤ -1.0 dBTP`**） | **`-15 ~ -12`** | **`1,800–4,000`**（前 `400 ms` 开放晶莹空气感，随后滤波器平滑回落至 `≤ 2,400 Hz`） | 瞬态峰值 `≤ 2.4 acum`，尾韵 `≤ 1.4 acum`；全频瀑布铺开但绝无 `>6 kHz` 刺耳白噪 | **`≤ 12`**（全引擎并发硬顶 `16`） | `±0.55`（宽声场殿堂展开 + 立体声湿混响包裹） | 蓄力 `≤ 1.65 s` + 慢推 `800 ms` + `CLIMAX_HOLD` 自然尾韵 |

> **波浪振幅梯度自检**：Tier 1（`-20 dBFS`）→ Tier 2（`-13 dBFS`）→ Tier 3（`-6 dBFS`）→ Tier 4（`-2 dBFS`），每跨一阶净抬升约 **`+4 ~ +7 dB`**（感知响度阶梯清晰可辨，且 Tier 1 与 Tier 4 拉开高达 **`18 dB` 的完整动态反差**），彻底根治现役压缩扁平与长局听觉麻木。

---

## 二、听觉习惯化与“零体积”程序化微变体（Anti-Machine-Gun Synthesis）

### 2.1 习惯化机制与辨识锚点的心理学双界

- **为什么完全相同的程序化波形在 20 包后令人烦躁？（强实证）**：
  - **Thompson & Spencer (1966)** 与 **Rankin et al. (2009, *Neurobiology of Learning and Memory*, 92(2), 135–138)** 总结的习惯化 10 项核心特征指出：**刺激呈现频率越高，中枢反应衰减越快（特征 4）**，且在反应趋零后继续重复相同刺激会进入**“低于零点习惯化（Below-zero habituation，特征 6）”**，大幅拉长恢复所需静息时间；同时，游戏音频中完全相同的短促波形高频连发会诱发强烈的**机关枪效应（Machine-Gun Effect；Farnell, 2010, *Designing Sound*, MIT Press）**，引发极强的人工机械感。
  - **Galak, Kruger, & Loewenstein (2013, *Journal of Consumer Research*, 39(5), 993–1009)** 证实：当用户自主控制消费节奏（如极速连拆）时，会系统性低估高速重复带来的**感官饱和（Satiation）**，导致愉悦感断崖式下跌。
- **为什么微变体绝不能“乱抖”？（辨识锚点边界）**：
  - 依据 **Wier, Jesteadt, & Green (1977, *JASA*, 61(1), 178–184)** 与 **Moore (2012, *An Introduction to the Psychology of Hearing*, 6th ed., Brill)**，人耳在 `500–2000 Hz` 乐音区间的频率辨别阈限（JND）低至 **`0.1%–0.2%`（约 `3–5 cents`）**。如果对带有明确音乐音程语义的 R/SR/SSR/UR 和弦施加 `±30–50 cents` 随机音高抖动，玩家会立刻听出“走音/跑调”，破坏和声锚点与品质感；
  - 相反，依据 **Rankin et al. (2009)** 特征 7/8（刺激特异性与泛化边界），**无音高/宽带噪声拟声**（撕纸、翻纸、账本归档）的知觉类别宽容度极高（`±6%–8%` 滤波器频移与 `±25–35 cents` 瞬态共振偏移恰好模拟现实世界每次撕包装袋手劲与纸张纤维的微小物理差异），而**乐音和声**仅需 `±4 cents`（`±0.23%`）的“自然合唱呼吸感”配合 `±5%` 滤波色温微移即可消除死板数字味。

### 2.2 零体积（0 KB 外部采样）确定性受控微变体算法

为避免纯 `Math.random()` 约 `33%` 概率连续两次落入同一微区产生“局部双响机枪”，设计极简 **3 槽防连撞准随机抖动器（No-Back-to-Back 3-Bin Jitterer，仅 ~12 行 JS，0 KB 采样）**：

```ts
// 每个高频声源通道独立持有一个 tiny 状态槽 (lastBin: 0 | 1 | 2)
// 将 [-1, +1] 分为 3 个互斥区间: [-1, -0.35], [-0.25, +0.25], [+0.35, +1]
// 每次触发强制从非 lastBin 的其余 2 槽中抽取，确保相邻两次物理波形 100% 不可雷同
export function nextAntiRepeatUnit(state: { lastBin: number }): number {
  const step = Math.random() < 0.5 ? 1 : 2;
  const bin = (state.lastBin + step) % 3;
  state.lastBin = bin;
  const u = Math.random();
  if (bin === 0) return -1.0 + u * 0.65;      // [-1.00, -0.35]
  if (bin === 1) return -0.25 + u * 0.50;     // [-0.25, +0.25]
  return 0.35 + u * 0.65;                     // [+0.35, +1.00]
}
```

### 2.3 四类高频重复事件微变体参数锁定表

| 高频事件类型 | 音高微抖动 (`±cents` / 比例) | 滤波中心频 / Q 值微移 | 起音与衰减包络微变 | 声像微漂 (`StereoPanner`) | 缓冲偏移 / 冷却防堆叠门禁 | 稀有度辨识锚点零破坏证明 |
|---|---|---|---|---|---|---|
| **1. 撕纸白噪摩擦颗粒**（`M02` / `M05`） | 无音高（宽带白噪） | 中心频 **`±6%`**（叠于 `1.4→4.8 kHz` 进度曲线上，顶限钳制 `≤4.8 kHz`）；Q 值 `2.8 ± 10%`（`2.52–3.08`） | 起音 `8–14 ms`；衰减 `48–60 ms` | 随手势位移 `-0.08 → +0.08` + `±0.03` 微漂 | 预生成 `0.6 s` 白噪缓冲每次**前跳 `0.13–0.31 s`（取模 `0.50 s`）**防同段梳状滤波；**硬冷却 `≥ 40 ms`（基准 `42 ms`）**避开 70 Hz 粗糙峰 | 进度主频跨度达 `243%`（`1.4→4.8 kHz`），`±6%` 微移不扰动阻力单调上升知觉 |
| **2. 翻卡纸声 & 常规揭示**（`M09`） | **气动纸声层**：无音高；<br>**乐音和声层（R/SR/SSR/UR）**：**硬锁 `±4 cents`（`±0.23%`）** | 纸声带通 **`±8%`**；<br>和声 LPF 截止频 **`±5%`** | 纸声起音 `6–12 ms`；<br>和声起音 `13–17 ms` | 3 卡槽位固定 `-0.18 / 0.00 / +0.18` + `±0.05` 微漂 | 单卡翻面冷却 `≥ 35 ms`；极速自动翻（`90 ms`）自带天然错峰 | `±4 cents` 仅为半音（`100 cents`）的 `1/25`，绝不导致任何音程跑调或混淆 R（纯五）/SR（大七）/SSR（大九） |
| **3. 哑光账本归档声**（`M06` / 重复折尘） | 极弱低频纸体共振（`~150 Hz`）微偏 **`±35 cents`（`±2.02%`）** | 低通截止频 **`±7%`**（严格硬钳制 **`≤ 1,000 Hz`**） | 起音 `10–16 ms`；衰减 `105–135 ms` | **`±0.08`** 随机微漂 | **`65 ms` 合并冷却门禁**：全重复 3 卡坍缩或批量折尘在 `65 ms` 窗内**合并为唯一 1 声**，禁 3 倍响度堆叠 | 频谱重心恒锁定 `<1.0 kHz` 且下行/平直无大调音程，与 `NEW SR+` 形成 `>1.4 kHz` 频谱隔离墙 |
| **4. UI 轻点 / 补给 / 速判微反馈**（`playUiTick` 等） | **`±25 cents`（`±1.45%`）**（短促 `35 ms` 非旋律木/纸轻敲） | 滤波/共振峰 **`±6%`** | 衰减 `32–38 ms`（`±8%`） | **`±0.06`** 微漂 | **`45 ms` 冷却门禁**；同类 UI 并发上限 `≤ 2`，超限抢占最旧节点 `12 ms` 淡出 | 极短瞬态不建立调性参照，`±25 cents` 刚好跨过 JND 破除“电子滴滴”机枪感且维持统一材质族 |

---

## 三、动态防耳疲状态机（对接 `>12 包/30s` 声画联动红线）

### 3.1 与方向一/二单一事实源同步的滞回状态机

严格对接 [`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md) §4.2 条款 5 与 [`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md) §3.2 / §4.1 条款 3 的 `>12 包/30s` 声画联动契约，防止玩家在边界处（12↔13 包）反复开关引发听感抽动：

```mermaid
stateDiagram-v2
    [*] --> NORMAL : fatigueShelf = 0.0 dB / foilUiTrim = 0.0 dB
    NORMAL --> SOFTENING : 30s滑动窗内 packsIn30s > 12 (且≥3次拆包动作)<br/>或 极速态30s内连续跳过 ≥ 5 次
    SOFTENING --> NORMAL : 30s滑动窗滑落至 packsIn30s <= 8<br/>或 连续静息(无拆包) >= 12s
    SOFTENING --> SOFTENING : 命中 NEW SSR / UR 且 smartSuspenseProtect=true<br/>[该事件走 ClimaxBypass 直通支路 100% 原始高频!]
```

- **批量拆包防误触界定**：单次点击 `×10`（10 包）再补 `×5`（共 15 包但仅触发 2 次开包演出）并不构成连续听觉疲惫；故进入条件锁定为 **`(packsIn30s > 12 && openActionsIn30s >= 3) || rapidSkipsIn30s >= 5`**，并向 UI 层暴露唯一共享派生状态 `isFatigueSofteningActive`——同时驱动方向二 Tier 2 视觉动效像素腰斩与方向三高频衰减，保证 **100% 声画步调一致**。

### 3.2 隐蔽式平滑时间常数（消除突兀“捂耳朵”感）

在受控支路上固定串联 `fatigueShelf: BiquadFilterNode`（`type = "highshelf"`, `frequency = 4000 Hz`）与 `fatigueTrim: GainNode`：

| 状态切换 | `fatigueShelf.gain` 目标 | `fatigueTrim.gain` 目标 | Web Audio 调度函数与时间常数 $\tau$ | 达 `95%` 目标耗时 ($t_{95} \approx 3\tau$) | 心理声学工程理由 |
|---|---|---|---:|---:|---|
| **进入防疲劳衰减** (`NORMAL → SOFTENING`) | **`-3.0 dB`**（`>4 kHz` 柔和滚降） | **`-1.5 dB`**（线性 `0.841`，仅作用于 `Foil/UI`） | `setTargetAtTime(target, now, 0.65)` | **`1.95 s`**（精准落入 `1.5–2.5 s` 隐蔽窗） | 瞬时切 `-3 dB` 会产生明显“突然捂耳朵/音色发闷”跳变；`~2 s` 一阶渐进衰减处于人耳慢适应盲区，使听感在毫无察觉中变温润耐听，高频尖锐度 $S$ 降低约 `15%–20%`。 |
| **静息自然恢复** (`SOFTENING → NORMAL`) | **`0.0 dB`** | **`0.0 dB`**（线性 `1.000`） | `setTargetAtTime(target, now, 1.35)` | **`4.04 s`**（缓坡自发恢复） | 遵循 **Rankin et al. (2009)** 自发恢复慢于高频习惯化的不对称特性，避免玩家稍作停顿后声音突然“炸亮刺耳”。 |

### 3.3 核心架构创新：分层衰减隔离（日常减压 × 高潮全开）

如果将 `fatigueShelf (-3 dB @ 4kHz)` 粗暴挂载于总输出 `MasterGain` 前，玩家在连刷 20 包后触发珍贵 `NEW SSR` 或 `UR` 时，高潮空气感与金属光泽也会被压闷——直接违背 **Huron (2006)** 对比效价与方向二 §3.2 **“`smartSuspenseProtect` 开启时维持 Tier 3/4 100% 原始预算”** 的跨方向契约。

因此锁定 **双支路隔离路由（Tier-Isolated Fatigue Bypass）**：
1. **疲劳受控支路（`fatigueManagedBus`）**：承载 **`FoilBus`**、**`UIBus`**、以及 **Tier 1–2 的 `Riser / Impact`（N / R / SR / 重复卡 / 非保护态）**，经由 `fatigueShelf (4 kHz, 0 ↔ -3 dB)` → `subsonicHPF` → `MasterCompressor`。
2. **高潮豁免支路（`climaxBypassBus`）**：**当且仅当 `smartSuspenseProtect === true` 且触发事件为 `Tier 3 (NEW SSR / M13 钢印 / M14 火漆 / M15 5v5 级联)` 或 `Tier 4 (UR)`** 时，该事件干声及对应混响发送**旁路 `fatigueShelf`** 直接汇入 `subsonicHPF → MasterCompressor`，100% 保留原始 `4–8 kHz` 晶莹空气感与瞬态动态冲击！
3. **去习惯化联动（Dishabituation, Rankin 特征 9）**：当 `UR` 或 `NEW SSR` 在 `SOFTENING` 态爆发并进入 `CLIMAX_HOLD` 欣赏停留时，系统自然形成视觉与听觉停顿（静息计时自然推进），高潮与柔和日常形成**额外 `+3 dB` 高频动态对比反差**，让高稀有出货比“静态全程刺耳模式”更显通透震撼；若玩家显式关闭 `smartSuspenseProtect === false`（纯极速静音感刷卡偏好），则全事件走 `fatigueManagedBus` 统一柔化，100% 尊重用户控制权。

### 3.4 极速连开 / 批量 `×5`/`×10` 声音合并与节流门禁（Voice Throttling）

| 高压交互场景 | 硬性节流与声音合并规格 | 爆音与失真防护机制 |
|---|---|---|
| **全局活跃 Voice 硬上限** | **硬上限 `16` 个并发发声源**（`AudioScheduledSourceNode` 活跃池计数）；优先级队列：`Tier 4 UR (P4) > Tier 3 SSR/仪式 (P3) > Tier 2 破封/SR (P2) > Tier 2 摩擦 (P1) > Tier 1 账本/UI (P0)`。 | 触及 `16` 声部上限时，按最低优先级抢占最旧节点，对其独立 `GainNode` 执行 **`15 ms` 指数淡出至 `0.0001`** 后再 `stop()`，严禁零毫秒硬截断产生 DC 咔嗒爆音。 |
| **批量 `×5`（15 卡）/ `×10`（30 卡）聚焦开包** | 严格对齐 `ARCHITECTURE_PLAN.md` §2.2 与方向一 FSM：仅对 `1–2` 张最高稀有度 / `NEW SSR/UR` 播完整揭示音效；其余自动并入 `SUMMARY` 的低稀有度卡**严禁逐卡并发触发**，统一合并为 **1 次「批量整叠纸张归档声」**（`160 ms`，LPF `1.1 kHz`，峰值 `-16 dBFS`）。 | 杜绝 15–30 张卡同时触发造成 `+12~+15 dB` 瞬时叠加轰炸与移动浏览器音频线程卡顿（Glitch/Dropout）。 |
| **极速连续按 `S` / 点「全部翻开」** | `skipAll()` 触发时，经 `EffectController` 对未完结的 `Riser` / 慢推执行 **`25 ms` 平滑淡出中止**；并在 **`180 ms` 节流冷却窗内最多播放 1 次**本批最高未揭示卡的精简和弦（全重复 N/R 则只播 1 次哑光归档声）。 | 彻底消灭狂按 `S` 或 `Space` 时多个和弦交错叠加产生的浊音共振与压缩器严重抽吸（Pumping）。 |

---

## 四、主总线混响衰减正式裁定（`1.4s` vs `1.6s` 与干湿发送矩阵）

### 4.1 现役 `1.4s` 与旧稿 `1.6s` 的硬核声学诊断

对照 [`audio.ts:163-176, 222-237`](../../../apps/web/src/lib/audio.ts#L163-L176)（现役 `1.4s`）与 [`ARCHITECTURE_PLAN.md:95`](../../ARCHITECTURE_PLAN.md#L95)（旧稿 `1.6s`），**两者共享三项结构性声学缺陷，均不可直接沿用**：

1. **多项式衰减曲线严重偏离真实 RT60，在前向掩蔽关键窗制造 `+7.6 dB` 泥浆**：
   - 现役 `audio.ts:232` 使用多项式包络 $(1 - t/1.4)^{2.8}$ 而非物理声学指数包络 $e^{-(\ln 1000/\text{RT60})\,t}$。数学实算表明：在 $t = 250\text{ ms}$ 处，现役曲线剩余振幅仍高达 $(1 - 0.25/1.4)^{2.8} = 0.5765$（仅衰减 **`-4.8 dB`**！）；而真实指数衰减（`RT60 = 1.15 s` + `12 ms` 预延迟）在 $t = 250\text{ ms}$ 处已衰减至 `0.2394`（**`-12.4 dB`**），两者在 **Moore (2012) / Zwicker & Fastl (2007) `100–200 ms` 前向掩蔽（Forward Masking）核心敏感窗**相差高达 **`+7.6 dB`**！
   - 旧稿 `1.6 s` 即使改用纯指数衰减，在 `M10` 三阶慢推第一拍结束处（`280 ms`）也仅衰减 `-10.5 dB`（$e^{-6.9078 \times 0.28 / 1.6} = 0.2985$），在极速 `×5` 连拆与 `M15` `95/110 ms` 级联步进中会产生明显的和声交错拖泥感。
2. **全总线串入混响直接摧毁 `M07` `80–150 ms` 静默反差与近场拟物触感**：
   - 现役将 4 个子总线合并进压缩器后统一分出 `16%` 湿声送入 `ConvolverNode`（`L171-175`）：① 当 `M07` 干声 `Riser` 骤降至 `-60 dB` 进入 `SR 80 / SSR 110 / UR 150 ms` 静默真空时，无遮挡的 1.4s 混响尾音仍在剧烈轰鸣，把“悬崖真空”糊成“回声澡堂”，削弱 Huron (2006) 对比效价；② 将近场 `Foil` 撕纸与 `UI` 点击送入 `16%` 湿声，破坏实体卡包在指尖 30 cm 处的干脆直接声/混响声比（DRR）。
3. **无滤波全频白噪 IR + `ConvolverNode.normalize = true` 隐患**：
   - 现役 IR 未做低切与空气吸收高频阻尼，导致 `55 Hz` 心跳与 `180→62 Hz` 气爆低频在混响池堆积浑浊低频泥（Mud），而 `4.8 kHz` 撕箔白噪拖出尖锐金属“嘶嘶”尾声；此外 W3C Web Audio 规范中 `ConvolverNode.normalize` 默认为 `true`，会在赋值 `buffer` 时执行隐式 RMS 自动缩放，使工程干湿比例难以跨浏览器精确预测。

### 4.2 正式架构裁定：4 子总线并行干湿发送 + 锁定 `RT60 = 1.15 s` 阻尼混响

> **正式唯一裁定**：废除 `1.4s`（现役）与 `1.6s`（旧稿）全局串入架构；锁定 **「4 子总线前置并行 Aux Send + 湿声带通切泥（`200 Hz HPF` + `5.5 kHz LPF`）+ 卷积器后端 `ReverbReturnDuck`（`M07` 静默瞬间 `15 ms` 压降 `-24 dB`，`M09/M10` 揭示瞬间 `8 ms` 恢复 `1.0`）+ 采样率无关双频段分离指数 IR（`f_c = 2.8 kHz` 互补分频：`RT60_low = 1.15 s` / `RT60_high = 0.55 s`，IR 缓冲总长 `1.20 s`，`12 ms` 预延迟）」**。

> **关键拓扑纠偏说明（为什么 `ReverbReturnDuck` 必须置于 `ConvolverNode` 后端）**：`ConvolverNode` 具有 `1.20 s` 线性记忆尾韵；在 `M07` 蓄力前 `0–1.5 s` 灌入卷积器的信号，即使在静默期切断前端发送（干声 Riser 骤降本就已停送新信号），卷积器内部仍会继续振铃输出长达 `1.15 s` 的混响尾音。唯有将 `ReverbReturnDuck` 挂载于湿声返回后端（`LPF_W → ReverbReturnDuck → SUM`），方能在静默真空起帧 `15 ms` 内将既有残响整体压降 `-24 dB`（增益 `1.0 → 0.0631`），再于 `M09/M10` 揭示瞬间用 `8 ms`（`5–10 ms` 无咔嗒斜坡）复归 `1.0`，从物理上确保 `80/110/150 ms` 静默反差纯净无瑕。

```mermaid
flowchart LR
    FOIL["FoilBus (撕箔/气爆/回皱)"] -->|"Dry 1.00"| FM["fatigueManagedBus"]
    UI["UIBus (UI/M06账本/S4/S5)"] -->|"Dry 1.00"| FM
    RISER["RiserBus (M07蓄力/M08微光)"] -->|"Dry 1.00"| FM
    IMP_LOW["ImpactBus Tier 1-2 (N/R/SR)"] -->|"Dry 1.00"| FM
    IMP_HIGH["ImpactBus Tier 3-4 (NEW SSR/UR/仪式)"] -->|"smartSuspenseProtect=true"| CB["climaxBypassBus (0 dB 旁路)"]
    IMP_HIGH -.->|"smartSuspenseProtect=false"| FM

    FOIL -->|"Aux 0.03 (-30.5dB)"| REV_IN["ReverbSendBus"]
    UI -->|"Aux 0.05 (-26.0dB)"| REV_IN
    RISER -->|"Aux 0.18 (-14.9dB)"| REV_IN
    IMP_LOW -->|"Aux 0.16 (-15.9dB)"| REV_IN
    IMP_HIGH -->|"Aux 0.26 SSR / 0.34 UR"| REV_IN

    REV_IN --> HPF_W["Wet HPF 200Hz (切泥)"] --> CONV["ConvolverNode<br/>Dual-Band RT60 1.15s/0.55s<br/>PreDelay 12ms · normalize=false"] --> LPF_W["Wet LPF 5.5kHz"] --> DUCK["ReverbReturnDuck<br/>(M07 静默 15ms -24dB<br/>揭示 8ms 恢复 1.0)"] --> SUM["MasterSum"]
    FM --> SHELF["fatigueShelf<br/>highshelf 4kHz (0 ↔ -3dB)"] --> SUM
    CB --> SUM

    SUM --> SUB_HPF["Subsonic HPF 30Hz"] --> COMP["DynamicsCompressor<br/>-12dB / knee 10 / 3.5:1<br/>8ms atk / 180ms rel"] --> CLIP["SoftClipper WaveShaper<br/>oversample 2x · ≤ -1.0 dBFS"] --> MASTER["MasterGain<br/>(vol^1.8 / Mute)"] --> DEST["destination"]
```

#### （1）4 子总线干湿发送矩阵（Dry/Wet Aux Send Matrix）

| 子总线 | 承载内容 | Dry 路由与增益 | Wet Aux Send 线性增益 (`dB`) | 声学心理设计理由 |
|---|---|---:|---:|---|
| **`FoilBus`** | `M01–M05` 触箔、拖撕、柔和回皱、`18 ms` 气爆 | `1.00` (`0 dB`) → `fatigueManagedBus` | **`0.03` (`-30.5 dB`)**（极干） | 保持实体钛箔近场触感（手距耳 ~40 cm 高 DRR），杜绝“瓷砖浴室撕袋子”失真。 |
| **`UIBus`** | `playUiTick`、`M06` 全重复哑光账本、`S4`/`S5` 微循环 | `1.00` (`0 dB`) → `fatigueManagedBus` | **`0.05` (`-26.0 dB`)**（极干） | 干净利落的暖纸与机械微触感，高频连点零空间堆叠糊音。 |
| **`RiserBus`** | `M07` 蓄力升调、缺失基频心跳、`M08` 悬停微光 | `1.00` (`0 dB`) → `fatigueManagedBus`（UR/NEW SSR 蓄力可按保护态旁路） | **`0.18` (`-14.9 dB`)**（搭配湿返回后端 `ReverbReturnDuck`） | 提供轻微空气纵深；`55 Hz` 心跳自动被 `200 Hz` 湿声 HPF 滤净零低频泥；**进入 `M07` `80/110/150 ms` 静默反差瞬间，湿声返回后端 `ReverbReturnDuck` 在 `15 ms` 内急降 `-24 dB`（彻底静音卷积器内残余尾音），并于 `M09/M10` 揭示瞬间 `8 ms` 恢复 `1.0`**，确保静默真空物理级纯净！ |
| **`ImpactBus`** | `M09/M10` 揭示和弦、`M11` 裂变、`M13` 钢印、`M14` 火漆、`M15` 5v5 级联 | `1.00` (`0 dB`) → 分层路由（Tier 1–2 受控 / Tier 3–4 保护旁路） | **分层发送**：<br>· Tier 2（N/R/SR）：**`0.16` (`-15.9 dB`)**<br>· Tier 3（SSR/火漆/5v5）：**`0.26` (`-11.7 dB`)**<br>· Tier 4（UR 殿堂）：**`0.34` (`-9.4 dB`)** | 将空间宏伟感本身做成稀缺资源：日常近场清脆，唯独 SSR/UR 绽放建筑策展厅般的宽广丝绒尾韵，且在 `M12` 移动 `1100 ms` 首扫结束时刚好优雅落至 `-60 dB`！ |

#### （2）采样率无关的双频段分离指数立体声 IR 公式（0 KB 外部资产，内存 `450 KiB`）

- **参数定义**：采样率 $f_s$（任意 `44.1 / 48 / 96 kHz` 均精确一致），总缓冲长 $N = \lfloor 1.20 \cdot f_s \rfloor$，预延迟 $t_{\text{pre}} = 0.012\text{ s}$（`12 ms`，让直达瞬态先穿透以保清晰度与定位），互补分频点 $f_c = 2,800\text{ Hz}$（精准切在人耳 `2–5 kHz` 敏感区下沿），双频段独立衰减常数：
  $$k_{\text{low}} = \frac{\ln(1000)}{1.15} = \frac{6.907755}{1.15} \approx 6.00674\text{ s}^{-1}\ (\text{RT60}_{\text{low}} = 1.15\text{ s}), \qquad k_{\text{high}} = \frac{\ln(1000)}{0.55} = \frac{6.907755}{0.55} \approx 12.5596\text{ s}^{-1}\ (\text{RT60}_{\text{high}} = 0.55\text{ s})$$
- **采样率无关一阶互补分频系数**：
  $$\alpha_c = 1 - \exp\!\left(-\frac{2\pi f_c}{f_s}\right) \qquad (\text{44.1 kHz}: 0.3290\ /\ \text{48 kHz}: 0.3069\ /\ \text{96 kHz}: 0.1675)$$
- 对左右独立去相关通道 $c \in \{L, R\}$（互相关 $\approx 0$），取白噪 $n_c[i] \sim \mathcal{U}(-1, 1)$：
  - 当 $t = i / f_s < t_{\text{pre}}$：$h_c[i] = 0$；
  - 当 $t \ge t_{\text{pre}}$，令 $t' = t - t_{\text{pre}}$：
    1. **互补一阶低/高频分频**（$y_{\text{low},c} + y_{\text{high},c} \equiv n_c$，零相位凹陷且跨采样率严格恒定）：
       $$y_{\text{low}, c}[i] = \alpha_c\,n_c[i] + (1 - \alpha_c)\,y_{\text{low}, c}[i-1], \qquad y_{\text{high}, c}[i] = n_c[i] - y_{\text{low}, c}[i]$$
    2. **双频段独立指数包络 × `6 ms` 软起音**（避免 pre-delay 跳变咔嗒声，同时物理精确分离空气高频吸收与低中频暖尾韵）：
       $$\tilde{h}_c[i] = \left(y_{\text{low}, c}[i]\cdot e^{-6.00674\,t'} + y_{\text{high}, c}[i]\cdot e^{-12.5596\,t'}\right)\cdot\left(1 - e^{-t'/0.006}\right)$$
    3. **确定性 RMS 标定（显式设 `convolver.normalize = false`）**：遍历单声道累加能量 $E_c = \sum_{i=0}^{N-1} \tilde{h}_c[i]^2$，令最终 $h_c[i] = \tilde{h}_c[i] \cdot \sqrt{0.16 / \max(E_c, 10^{-9})}$（锁定整条 IR 总能量为 `0.16`，对应单位发送 `-8.0 dB` 确定性湿声参考，彻底消除跨浏览器 `normalize` 差异）。
- **双频段精确衰减验算（跨 `44.1 / 48 / 96 kHz` 恒定成立）**：
  - `M10` 慢推第 1 拍 `280 ms`（$t' = 0.268\text{ s}$）：低中频 $e^{-6.00674 \times 0.268} = 0.200$（**`-14.0 dB`**），高频段（`>2.8 kHz`）$e^{-12.5596 \times 0.268} = 0.0345$（精确 **`-29.2 dB`**，严格 `< -26 dB`），完全不掩蔽第 2 拍线索跃升；
  - `M10` 第 2 拍 `560 ms`（$t' = 0.548\text{ s}$）：低中频 $e^{-6.00674 \times 0.548} = 0.0372$（**`-28.6 dB`**），高频段 $e^{-12.5596 \times 0.548} = 0.00103$（**`-59.8 dB`**），终态和弦冲击零浊音干扰；
  - 高频衰减终点 $t' = 0.550\text{ s}$：$e^{-12.5596 \times 0.55} = 0.00100$（精确 **`-60.0 dB`**）；
  - 低中频衰减终点 $t' = 1.150\text{ s}$（总时刻 `1.162 s`）：$e^{-6.00674 \times 1.15} = 0.00100$（精确 **`-60.0 dB`**）；缓冲末端 $t = 1.20\text{ s}$（$t' = 1.188\text{ s}$）处已降至 `-62.0 dB`（`0.00080`），零截断咔嗒；
  - 内存占用：`2 ch × 1.20 s × 48,000 Hz × 4 B = 460,800 B = 450.0 KiB`（`<0.5 MB`）。

---

## 五、多终端回放声学适配与“缺失基频（Missing Fundamental）”工程补偿

### 5.1 三大主流回放终端的物理声学差异矩阵

| 回放终端 | 物理频响短板与风险点 | 对现役 `audio.ts` 的具体伤害 | 方向三统一工程对策（无需指纹探测设备型号） |
|---|---|---|---|
| **智能手机外放**（Micro-Speaker） | `<150–250 Hz` 急剧滚降（`-12 ~ -24 dB/oct`）；微型腔体常在 **`2–4 kHz`** 叠加机械峰，与耳道共振峰叠加导致极端刺耳；低频大振幅易触发手机系统硬件限幅器抽吸或振膜破音。 | 现役 `55→38 Hz` 纯正弦心跳在手机外放几乎完全听不见（只剩白噪与高频锯齿）；撕箔 `4.8 kHz` 极易令用户 10 包内点静音。 | ① **Missing Fundamental 暖谐波心跳**（`2f₀/3f₀/4f₀` 让手机清晰“听出” 55 Hz 压迫感）；② `30 Hz` 次声高通保护微振膜；③ 日常频谱重心严守 `<2.4 kHz` + 动态 `-3 dB @ 4 kHz` 防疲劳。 |
| **入耳式耳机 / TWS**（IEM / AirPods） | 封闭耳道消除房间自然串扰与空气吸收；亚低频 `40–80 Hz` 与超快硬瞬态（`<3 ms`）直击鼓膜；堵耳效应放大头中疲劳感。 | 现役无起音保护的高频锯齿波与突发高幅瞬态在耳机下易“扎耳”；纯单声道重复声像聚焦颅内中点易产生头中压迫感。 | ① 所有瞬态强制 `≥6–8 ms` 软起音（心跳 `18 ms`）；② 轻微立体声微漂（`±0.06~±0.55`）+ 高频阻尼立体声湿混响缓解颅内干压感；③ 默认滑块 `0.80 (-3.5 dB)` + `-1.0 dBFS` 软削波护栏防突发惊吓。 |
| **桌面扬声器**（Desktop） | 具备 `80–120 Hz` 有效低频与真实房间自然混响叠加；通常中远场听音，对动态反差与声像宽窄最敏感。 | 现役 `1.4s` 全局混响叠加真实房间反射导致“双倍回声糊音”。 | 并行干湿发送（`Foil/UI` 极干）+ `200 Hz` 湿声切泥，保留清晰立体声定位与 `18 dB` Tier 1–4 戏剧动态。 |

### 5.2 缺失基频（Missing Fundamental）心跳脉冲合成配方

依据 **Schouten (1940, *Proc. Kon. Ned. Akad. v. Wetensch.*, 43(3), 356–365)** 残余音高理论、**Terhardt (1974, *JASA*, 55(5), 1061–1069)** 虚拟音高模式识别理论与 **Larsen & Aarts (2004, *Audio Bandwidth Extension*, Wiley)** 小扬声器虚拟低音工程框架：当物理换能器无法辐射基频 $f_0$ 时，听觉系统依据锁相谐波序列 $\{2f_0, 3f_0, 4f_0\}$ 的等间距 $\Delta f = f_0$ 在中枢重建出与 $f_0$ 等效的低音音高与胸腔压迫感。

- **单节点 `PeriodicWave` 锁相配方（升级 [`audio.ts:398-416`](../../../apps/web/src/lib/audio.ts#L398-L416)，零额外多振荡器开销）**：
  - 滑音轨迹保持 $f_0(t): 55\text{ Hz} \xrightarrow{120\text{ ms}} 38\text{ Hz}$（指数下滑），利用 `ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1.0, 0.42, 0.24, 0.10]), { disableNormalization: false })` 构造单周期固定谐波正弦波形，由 **1 个 `OscillatorNode`** 同步驱动全部 4 阶谐波（天然 100% 锁相、零拍频浑浊）：
    - **1 次谐波 $f_0$（`55 → 38 Hz`）**：相对权重 **`1.00`**（`0.0 dB`）— 耳机/桌面真亚低频胸腔压迫；
    - **2 次谐波 $2f_0$（`110 → 76 Hz`）**：相对权重 **`0.42`**（`-7.5 dB`）— 笔记本/手机双扬声器温暖低频体量；
    - **3 次谐波 $3f_0$（`165 → 114 Hz`）**：相对权重 **`0.24`**（`-12.4 dB`）— 智能手机微喇叭虚拟低音主锚，与 $2f_0$ 锁定精确 `55 → 38 Hz` 残余音高差频；
    - **4 次谐波 $4f_0$（`220 → 152 Hz`）**：相对权重 **`0.10`**（`-20.0 dB`）— 兜底 `<200 Hz` 极端微型喇叭的节拍轮廓，低权重保证绝不产生“电音嗡鸣”；
  - **包络、峰值归一化与滤波保护**：起音 `18 ms` 线性爬升（耳机零硬冲击），衰减 `140 ms` 指数至 `0.0001`；经 `280 Hz` 2 阶低通滤波消除任何高频溢漏；`disableNormalization: false` 由 Web Audio 自动将合成波形时域最大峰值归一至 `1.0`（在维持谐波精确相对比 `0 / -7.5 / -12.4 / -20.0 dB` 与原 `0.36` 等数字峰值、**绝不推高总峰值或诱发手机破音**的前提下：因纯 `55 Hz` 正弦波在 `>150 Hz` 理论能量为 `0 (-∞ dB)`，而在典型 `-18 ~ -24 dB/oct` 低频滚降的手机微喇叭上，`3f₀ (165 Hz)` 较 `55 Hz` 跨越 $\log_2(3) \approx 1.585\text{ oct}$ 带来 `+28.5 ~ +38.0 dB` 换能器辐射优势，抵消 `-12.4 dB` 三次谐波数字权重后，较 `55 Hz` 基频实现约 **`+16.1 ~ +25.6 dB`（约 `+16 ~ +25 dB`）的净声学辐射增益**！）。

### 5.3 主总线压缩器、真峰值软削波护栏与音量持久化规范

#### （1）主总线母带级安全链精确参数（审定并升级 [`audio.ts:152-160`](../../../apps/web/src/lib/audio.ts#L152-L160)）

1. **次声清泥高通（`subsonicHPF`）**：`BiquadFilterNode`，`type = "highpass"`，`frequency = 30 Hz`，`Q = 0.707`（拦截次声直流偏移与无用亚低频，保护微型扬声器振膜与压缩器检测侧链）。
2. **主粘合压限器（`DynamicsCompressorNode`）**：
   | 参数 | 现役 `audio.ts` 值 | **正式审定值** | 声学工程理由（含 W3C Lookahead 校验） |
   |---|---:|---:|---|
   | `threshold` | `-14 dB` | **`-12 dB`** | 抬高 2 dB 门槛，确保日常 Tier 1/2 几乎零增益衰减（GR ≈ `0 dB`），完整保留动态呼吸防止 **Vickers (2010)** 压缩疲劳。 |
   | `knee` | `12 dB` | **`10 dB`** | 柔滑软拐点进入压限，兼顾清晰动态拐角与零突兀抽吸感。 |
   | `ratio` | `4` | **`3.5`** | 轻柔音乐性粘合，避免将 `NEW SSR / UR` 压成砖墙平顶。 |
   | `attack` | `0.005 s` (`5 ms`) | **`0.008 s` (`8 ms`)** | 放行破封气爆、钢印轻敲的前 `8 ms` 瞬态脆度，再由压缩器接管持续能量（注：Chromium/WebKit `DynamicsCompressorNode` 内置约 **`6 ms` 隐式 lookahead**，可提前预览瞬态防削顶，且此 `6 ms` 固定管线延迟须与 `02` 报告 `scheduleAt` 音画锁相补偿协同计入）。 |
   | `release` | `0.14 s` (`140 ms`) | **`0.18 s` (`180 ms`)** | 略微放缓释放时间，避免与 `95–150 ms` 连抽/级联步进同频产生听感呼吸抽动（Pumping）。 |
3. **真峰值安全软削波护栏（`WaveShaperNode`, `oversample = "2x"`）**：
   - 紧接 `DynamicsCompressorNode` 之后、`MasterGain` 之前，构造 **2049 点对称 $C^1$ 光滑分段软限幅曲线**，硬上限锁定 $C = 10^{-1/20} = 0.89125$（精确 **`-1.000 dBFS`**）：
     $$f(x) = \begin{cases} x, & |x| \le 0.75 \quad (\le -2.50\text{ dBFS，100\% 线性零染色}) \\ \mathrm{sgn}(x)\cdot\left[0.75 + (0.89125 - 0.75)\,\tanh\!\left(\dfrac{|x| - 0.75}{0.89125 - 0.75}\right)\right], & |x| > 0.75 \end{cases}$$
   - **数学边界保障**：在 $|x|=0.75$ 处满足 $f(0.75^-)=f(0.75^+)=0.75$ 且 $f'(0.75^-)=f'(0.75^+)=1.0$（$C^1$ 连续零奇点谐波）；$\forall x \in \mathbb{R}, |f(x)| < 0.89125$，叠加 `2x` 过采样抗混叠，**从数学上绝对根绝数字削波与采样间超顶（`≤ -1.0 dBTP`）**。

#### （2）独立音量滑块与静音持久化（隐私合规严守）

- **感知对数/幂律映射**：顶栏/音效控制区在现役一键静音键旁新增轻量独立音量滑块 $v \in [0, 1]$（步进 `0.05`，**默认 `v = 0.80`**）：
  $$G_{\text{master}}(v, \text{muted}) = \begin{cases} 0.0001\ (-80\text{ dB}), & \text{muted} = \text{true} \lor v \le 0 \\ v^{1.8}, & v \in (0, 1] \end{cases}$$
  - 在默认 `v = 0.80` 时 $G_{\text{master}} = 0.80^{1.8} \approx 0.669$（`-3.49 dB`），叠加前端 `-1.0 dBFS` 护栏，出厂即提供舒适耳机/手机听感；拉至 `1.00` 时满刻度仍受 `-1.0 dBFS` 硬顶保护；拖动与切换静音统一使用 `setTargetAtTime(target, now, 0.02)` 平滑过渡零咔嗒声。
  - **为什么必须补齐独立音量滑块？（直击 `audio_mute_rate`）**：仅有二元“全开 / 静音”开关时，桌面一边听播客/音乐一边开包的玩家无法调低游戏音效至 30%–50%，被迫直接点静音，人为推高 `audio_mute_rate` 并损失有声实验样本。
- **本地存档持久化与 ePrivacy 零追踪红线**：
  - 扩展 [`packages/core/src/save.ts:35-43, 123-129`](../../../packages/core/src/save.ts#L35-L43) 的 `SavePreferences`，新增 `audioVolume: number`（Valibot 消毒钳制为 `[0, 1]` 有限数值，默认 `0.80`），随用户主动保存的游戏进度一起写入本地 `CommittedState.preferences`；
  - **严格隐私红线（对齐 EU ePrivacy Art. 5(3) 与 WP29 Opinion 04/2012 §3.6）**：① 在隐私与存档说明中透明告知本地存储仅含用户游戏进度与界面/音效偏好（`audioMuted` / `audioVolume`），绝不关联任何遥测标识符；② **绝对禁止将连续浮点 `audioVolume` 上报至任何遥测事件或 `ctx` 包头**（杜绝连续音量值沦为跨会话伪指纹！遥测 `ctx.audio` 严格保持现役布尔值 `audioOn = !audioMuted && audioVolume > 0`，`pacing_control_toggle` 仅记录 `control: "audio_mute"` 的布尔开关）；③ 纯内存 `session_id` 依旧保持 **0 字节终端存储**。

---

## 六、`Exp 2 A_opaque` 声学零泄露审计与 Phase 2 `Exp 4` 操作化

### 6.1 `Exp 2 A_opaque` 声学零泄露形式化证明与跨方向盲区封堵

承继 [`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md) §3.4 / §4.1 S6 与 [`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md) §3.5 S6 / §4.2 门禁，在 `Exp 2 (exp_pity_framing)` 的 `A_opaque` 臂（`features.pityDisplayMode === "opaque"`）下，声学引擎必须严格满足 **保底零偏导不变量**：

$$\frac{\partial \mathcal{A}(\text{event}, \text{state})}{\partial\,\text{ssrPity}} \equiv 0, \qquad \frac{\partial \mathcal{A}(\text{event}, \text{state})}{\partial\,\text{urPity}} \equiv 0 \qquad (\forall\,\text{pityDisplayMode} = \text{"opaque"})$$

#### 4 大声学“暗泄露”攻击面审计与硬封堵规范

| 潜在泄露面 | 风险描述 | 锁定硬封堵规范（编译期 + 运行期 + 单测三重保险） |
|---|---|---|
| **1. API 类型隔离（核心证明）** | 若音频引擎可访问 `CommittedState.pity` 或 `ssrPity/urPity`，后续迭代极易无意引入保底相关音效分支。 | **编译期物理隔离**：`SafeAudioEngine` 的全部公开方法入参**严禁包含 `PityState`、`ssrPity`、`urPity`、`effectiveRates` 或 `pityDisplayMode` 字段**，仅接收纯单次事件载荷 `{ rarity, isNew, isAllDupLow, overloadReversal, mode, smartSuspenseProtect, fatigueActive }`。由函数纯度直接证明 $\partial \mathcal{A}/\partial\,\text{pity} \equiv 0$。 |
| **2. 软保底临近环境音 / 升调（严禁项）** | 在 `ssrPity ≥ 35` 或 `urPity ≥ 100` 时给开包台、撕箔摩擦或 `M07` Riser 暗加心跳、压低背景、或提高扫频上限。 | **全臂永久禁用（`A_opaque`、`B_count_up`、`C_countdown` 统一禁止）**：不仅保护 `A_opaque` 零泄露，更避免给 `B/C` 臂混入额外声学刺激而污染 `Exp 2` 纯框架效应归因。 |
| **3. 跨方向隐藏盲区：25 抽中继 & 100 抽软保底启动提示音** | 方向一 §3.4 规定 `ssrPity === 25` 三臂一致发 `+30 粉尘` 中继礼、`urPity === 50/100` 里程碑提示。**若在 `A_opaque` 臂于 `ssrPity === 25` 或 `urPity === 100` 播放专属“里程碑/软保底启动”音效，会立刻反向暴露玩家的隐藏保底计数！** | **精确裁定**：① `urPity === 50/100` 软保底提示在 `A_opaque` 臂**100% 静默禁播**（视觉与声学同步仅于 `RatesModal` 可查）；② `ssrPity === 25` 的 `+30 粉尘` 在 `A_opaque` 臂**严禁播放特殊中继和弦**（仅走无特殊标识的静默入账，或在 `B/C` 也保持纯视觉无专属中继音以保 `Exp 2` 跨臂声学 100% 对称！**推荐 Phase 1 `Exp 2` 采数期全 3 臂统一对保底里程碑保持零专属声学提示**）。 |
| **4. F6 硬保底禁 18% 过载逆转的正交性** | F6 要求 `ssrPity === 50` 或 `urPity === 150`（$P=1$）时 `overloadReversal = false`，故不会播放 `M11` 紫光裂变音。 | 该字段由底层 `packages/core/src/pity.ts` 在三臂完全一致的发卡阶段决定，`SafeAudioEngine` 仅被动消费 `card.overloadReversal` 布尔值，不构成对 `pity` 的额外泄露路径（玩家即使在硬保底未触发 18% 逆转，也与 82% 常规 SSR/UR 听感完全一致）。 |

- **自动化零泄露 CI 断言（对接 `04` 测试套件）**：在 `OfflineAudioContext` / Web Audio Mock 单元测试中，固定 4 组相同抽卡结果（全重复 N/R、NEW SR、非保底 NEW SSR、非保底 UR），分别注入 `(ssrPity=0, urPity=0)`、`(25, 50)`、`(35, 100)`、`(49, 149)`，在 `pityDisplayMode === "opaque"` 下断言 `SafeAudioEngine` 的方法调用序列、全部 `AudioParam` 调度值与渲染 PCM 输出 **100% 位级相同（最大样本差 `=== 0`）**。

### 6.2 Phase 2 `Exp 4 (exp_juice_fatigue)` 声学操作化与实验观测矩阵

严格对齐 [`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md) §3.1（`layer_sensory`, 3-arm 1:1:1，**严禁与 `Exp 1` 并行，待 Phase 1 结束后顺次运行**；目标每组 `~250` 有声且非减动效会话，总计 `~750` 有声 / `~1,800` 进站；全臂底层掉率 100% 恒定）：

#### （1）三臂完全可执行声学参数操作化对照表

| 声学与声画联动模块 | **`A_minimal`（极简低刺激基线）** | **`B_full_static`（满配静态高刺激 · 无防疲劳）** | **`C_adaptive_juice`（波浪式自适应防疲劳 · 方向三完整锁定版）** |
|---|---|---|---|
| **波浪式 `Audio Tier 0–4` 动态预算** | **扁平低刺激**：全事件峰值压至 `-22 ~ -14 dBFS`（动态跨度仅 `8 dB`）；全站 LPF 硬锁 `≤ 2.2 kHz` | **高负载压缩态**：Tier 1/2 抬升至 `-12 ~ -6 dBFS`，Tier 3/4 `-3 ~ -1.5 dBFS`（全时段高亮度 `≤ 5.6 kHz`，缩小日常与高潮反差） | **完整 5 层波浪梯度**：Tier 1 `-22~-18 dBFS (≤1.0 kHz)` → Tier 2 `-16~-10` → Tier 3 `-8~-4` → Tier 4 `-3.5~-1.5`（净跨度 `18 dB`） |
| **混响拓扑与 RT60** | **关闭**（`wetReturn = 0`，100% 纯干声） | **旧版全局串入静态混响**（`RT60 = 1.4 s` 无高频阻尼、全总线 `16%` 湿声、无湿返回 `ReverbReturnDuck`） | **4 子总线并行干湿发送**（`Foil 3% / UI 5% / Riser 18% / Impact 16%–34%`）+ 后端 `ReverbReturnDuck` + 双频段阻尼 IR（`RT60 1.15s/0.55s`）+ `200 Hz` 切泥 |
| **抗习惯化微变体** | **关闭**（固定参数，纯简短点击/单音） | **关闭**（完整和弦与撕箔白噪但零随机微变体，暴露机关枪重复效应） | **完整 3 槽防连撞微变体**（无音高 `±6%–8%` 滤波 / `±25–35 cents`；乐音和声锁 `±4 cents`） |
| **动态防耳疲状态机（`>12 包/30s`）** | **关闭**（视觉同步保持低噪静态） | **强制关闭**（恒定 `0 dB` 高架，无论连开多快均不衰减、视觉 Tier 2 亦不腰斩） | **完整启用**：`>12 包/30s` 经 `1.95 s` 滑入 `>4 kHz -3.0 dB` + `Foil/UI -1.5 dB`（同期视觉 Tier 2 腰斩），**`smartSuspenseProtect` 开启时 `NEW SSR/UR` 100% 旁路全开** |
| **静默反差 / 缺失基频 / 级联五声** | 无 `55 Hz` 心跳、无 `M07` 静默真空（统一 `120/0ms`）、无 `M11` 裂变、无 `M15` 五声爬坡 | 完整开启（`55 Hz` 谐波心跳、静默反差、`M11` 裂变、`M15` 级联），但**关闭批量合并降压**与正向微呼吸 | 完整开启 + **Missing Fundamental 单节点心跳** + 批量 `×5/×10` 声音合并节流 + 方向一正向模态微呼吸 |
| **母带安全护栏（伦理底线全臂一致）** | 开启 `30 Hz` HPF + `-1.0 dBFS` 软削波（**严禁在任何实验臂故意制造数字削波伤害玩家听力！**） | **同样强制开启** `30 Hz` HPF + `-1.0 dBFS` 软削波（伦理安全红线不可作为实验劣化手段） | 完整母带链（`30 Hz` HPF + `-12 dB / 3.5:1` 粘合压限 + `-1.0 dBFS` 软削波） |
| **反软 LDW 伦理底线（全臂一致）** | 严守 `M06` 全重复 N/R 无大调/无硬币音 | **同样严守** `M06` 无软 LDW 欺骗音（伦理红线恒定） | 严守 `M06` 哑光账本归档声（`≤1.0 kHz`） |

> **实验伦理与构念效度护栏**：`B_full_static` 绝不通过“制造数字削波爆音”或“播软 LDW 欺骗音”来人为做坏对照组——它忠实代表业界常见的“高感官满配但不做波浪分级、不做抗习惯化微变体与高频疲劳衰减”的静态高 Juice 实现，从而干净检验 **Kao (2020) 倒 U 边界 × 自适应防耳疲（`C` vs `B`）** 与 **基础感官价值（`C` vs `A`）**。

#### （2）疲劳观测代理指标、预期假设与统计分析护栏（复用现役 8 类事件 Schema）

| 指标类别 | 精确指标名与事件溯源 | 计算口径与统计检验 | `C_adaptive_juice` 成功验收预期 |
|---|---|---|---|
| **主因变量 1（核心耳疲直测）** | **`audio_mute_rate`**（`pacing_control_toggle` 中 `control === "audio_mute" && new_state === true`） | 仅计入初始 `ctx.audio === true` 的会话；拆分为 **早段（1–5 包，外环境静音）** 与 **长局疲劳段（`session_packs_so_far ≥ 6`，主指标）**，逻辑回归 + Holm 校正。 | 长局疲劳静音率 **`C < B`**（目标相对降幅 `≥ 25%–35%`）；且 `C` 接近 `A` 的低打扰水平。 |
| **主因变量 2（行为疲劳拐点）** | **疲劳拐点包序（`fatigue_inflection_pack`）**（`pack_open_complete` + `pacing_control_toggle` + `session_checkpoint`） | 首次出现以下任一信号计事件发生：① 连续 5 包纯净 `decision_inter_pull_ms` 较个人第 4–10 包基线中位数上浮 **`> 40%`**；② 触发静音；③ 切极速跳过；④ 主动结束会话。采用 **Kaplan-Meier + Cox 比例风险模型**处理右删失。 | 中位疲劳拐点包序 **`C > B`** 且 **`C > A`**（验证倒 U 峰顶延缓饱和）。 |
| **主因变量 3（具身仪式留存）** | **`drag_tear_retention`**（`pack_open_complete.tear_method === "drag"`） | 统计 `packOrdinal ≥ 15` 会话中，玩家仍主动采用物理拖拽撕包（而非退化为纯点击/跳过）的比例。 | **`C > B`**（证明微变体与温和摩擦未引发具身厌烦）。 |
| **护栏指标（防“变闷伪胜利”）** | **`ur_excitement (1–5)`** & **`satisfaction_p15 (1–5)`**（`survey_responses`）+ 后 1/3 `skip_rate` 斜率 | Kruskal-Wallis + Mann-Whitney 事后比较（Holm 校正）；核查 `C` 是否因减压而失去高潮爽感。 | `ur_excitement` 满足 **`C ≥ B > A`**（靠高潮旁路实现“日常减压但 UR 更震撼”），且 `skip_rate` 爬坡斜率 `C ≤ B`。 |
| **预设亚组交互检验** | **`arm × vp`（`mobile` vs `desktop`）** | 检验手机微喇叭高危群（`vp === "mobile"`）是否从 `C` 的高频衰减与 Missing Fundamental 补偿中获得更大幅度的 `audio_mute_rate` 下降。 | 预期 `mobile` 亚组 `C vs B` 静音降幅效应量大于 `desktop`。 |

---

## 七、可供拍板的关键工程权衡图谱（供 `05` 综合简报吸收）

为便于 [`05-verification-and-synthesis-brief.md`](./05-verification-and-synthesis-brief.md) 汇总面向用户的终极拍板决策，提炼本领域 3 组存在真实架构差异的权衡项：

| 决策张力 | **方案 A（推荐：极致心理学纵深 × 严守红线）** | **方案 B（务实保守：最小代码改动）** | **方案 C（极简 / 激进替代）** | 决定性取舍依据 |
|---|---|---|---|---|
| **T1. 混响拓扑与 RT60 裁定** | **4 子总线并行干湿发送**（`Foil 3% / UI 5% / Riser 18% / Impact 16–34%`）+ 卷积器后端 **`ReverbReturnDuck`**（`M07` `15 ms -24 dB` / 揭示 `8 ms` 归 `1.0`）+ 采样率无关双频段 IR（`f_c=2.8 kHz`, `RT60 1.15s / 0.55s`）+ `200 Hz` 切泥 + `normalize = false`。 | 保留现役全局发送结构，仅将 IR 改为指数 `RT60 = 0.85 s` + `200 Hz` 切泥 + 全站湿比压至 `0.08`。 | 彻底删除 `ConvolverNode`，全站纯干声合成（零卷积 CPU 开销）。 | 方案 B 无法实现“撕箔极干 × UR 殿堂宽广”的空间反差且仍轻度干扰 `M07` 静默；方案 C 虽省 450 KiB 内存但令 UR 失去殿堂仪式包裹感；方案 A 节点仅多 4 个轻量 `GainNode`（`<0.3 KB br` JS），收益压倒性胜出。 |
| **T2. `>12 包/30s` 防耳疲衰减隔离** | **分层旁路衰减**：仅衰减 `Foil / UI / Tier 1–2` 高频 `>4 kHz -3.0 dB`（进入 `1.95 s` / 恢复 `4.04 s`），**`smartSuspenseProtect` 开启时 `NEW SSR/UR` 100% 原始高频旁路**，同步联动方向二视觉腰斩。 | **主总线一刀切**：在主压限前统一插 1 个 `highshelf 4 kHz -3.0 dB`（全事件平等衰减，无旁路支路）。 | **激进双阶衰减**：`>12 包/30s` 降 `-3 dB @ 4 kHz`、`>24 包/30s` 追加降 `-5 dB @ 3.2 kHz` 且全局压低 `-2 dB`。 | 方案 B 会令长局辛苦抽出的 UR 发闷；方案 C 对重度极速玩家可能显得过闷丧失爽点；方案 A 以仅 1 条旁路母线的极低代价换取“日常护耳 × 高潮更炸”的双赢。 |
| **T3. 终端低频补偿与音量交互** | **`PeriodicWave` 单节点 Missing Fundamental 心跳**（`1.0 / 0.42 / 0.24 / 0.10`）+ `-12 dB` 粘合压限 + `-1.0 dBFS` `WaveShaper` 软削波 + **独立幂律音量滑块**（仅存本地偏好，遥测仅报布尔 `audioOn`）。 | 保留现役二元“静音/开启”键（无滑块）+ 固定 `-3.5 dB` 主增益，仍启用谐波心跳与软削波。 | 开放手动“手机外放 / 耳机 / 桌面”三档 EQ 预设切换菜单供用户自选。 | 方案 B 迫使想边听音乐边开包的玩家直接点静音，推高 `audio_mute_rate`；方案 C 增加 UI 决策摩擦与配置负担；方案 A 用单一心理声学兼容配方通吃三端，配合轻量音量滑块实现零摩擦长局留存。 |

---

## 八、参考文献与国际标准核验清单

1. **ISO 226:2023**. *Acoustics — Normal equal-loudness-level contours* (3rd ed.). International Organization for Standardization. （对齐 ISO 389-7:2019，全频较 2003 版修正 `≤0.6 dB`）
2. **Shaw, E. A. G. (1974)**. Transformation of sound pressure level from the free field to the eardrum in the horizontal plane. *The Journal of the Acoustical Society of America*, 56(6), 1848–1861.
3. **ITU-R BS.1770-4 (2015)** & **ITU-R BS.1770-5 (2023)**. *Algorithms to measure audio programme loudness and true-peak audio level*. International Telecommunication Union.
4. **EBU R128 (2010; rev. v5.0, 2023)**. *Loudness normalisation and permitted maximum level of audio signals*. European Broadcasting Union. (`-23 LUFS`, `-1 dBTP`)
5. **AES TD1008 / AES77**. *Recommendations for Loudness of Internet Audio Streaming and On-Demand Distribution*. Audio Engineering Society.
6. **Sony Interactive Entertainment / Audio Standards Working Group (ASWG-R001)**. *Loudness and True-Peak Guidelines for Interactive Game Audio* (`-24 LKFS ±2 LU` home / `-18 LKFS ±2 LU` portable, `-1 dBTP`).
7. **Fastl, H., & Zwicker, E. (2007)**. *Psychoacoustics: Facts and Models* (3rd ed.). Springer. （含尖锐度 acum / **DIN 45692**、粗糙度 asper 70 Hz 峰、前向掩蔽与心理声学烦躁度 $PA$ 公式）
8. **Vickers, E. (2010)**. The Loudness War: Background, Speculation, and Recommendations. *129th Audio Engineering Society (AES) Convention*, Paper 8175.
9. **Vickers, E. (2011)**. The Loudness War: Do louder, hypercompressed recordings sell better? *Journal of the Audio Engineering Society (JAES)*, 59(5), 346–351.
10. **Kao, D. (2020)**. The effects of juiciness in an action RPG. *Entertainment Computing*, 34, 100359. ($N=3,018$)
11. **Thompson, R. F., & Spencer, W. A. (1966)**. Habituation: A model phenomenon for the study of neuronal substrates of behavior. *Psychological Review*, 73(1), 16–43.
12. **Rankin, C. H., Abrams, T., Barry, R. J., Bhatnagar, S., Clayton, D. F., Colombo, J., ... & Thompson, R. F. (2009)**. Habituation revisited: An updated and revised description of the behavioral characteristics of habituation. *Neurobiology of Learning and Memory*, 92(2), 135–138.
13. **Galak, J., Kruger, J., & Loewenstein, G. (2013)**. Slow down! Insensitivity to rate of consumption leads to avoidable satiation. *Journal of Consumer Research*, 39(5), 993–1009.
14. **Wier, C. C., Jesteadt, W., & Green, D. M. (1977)**. Frequency discrimination as a function of frequency and sensation level. *The Journal of the Acoustical Society of America*, 61(1), 178–184.
15. **Moore, B. C. J. (2012/2013)**. *An Introduction to the Psychology of Hearing* (6th ed.). Emerald / Brill.
16. **Farnell, A. (2010)**. *Designing Sound*. The MIT Press.
17. **Schouten, J. F. (1940)**. The residue, a new component in subjective sound analysis. *Proceedings of the Koninklijke Nederlandsche Akademie van Wetenschappen*, 43(3), 356–365.
18. **Terhardt, E. (1974)**. Pitch, consonance, and harmony. *The Journal of the Acoustical Society of America*, 55(5), 1061–1069.
19. **Larsen, E., & Aarts, R. M. (2004)**. *Audio Bandwidth Extension: Application of Psychoacoustics, Signal Processing and Loudspeaker Design*. John Wiley & Sons.
20. **W3C Web Audio API Specification**. `DynamicsCompressorNode` (k-rate 参数与 Chromium/WebKit `~6 ms` 隐式 lookahead) & `ConvolverNode.normalize` (默认 `true` RMS 归一化机制).
21. **Article 29 Data Protection Working Party (2012)**. *Opinion 04/2012 on Cookie Consent Exemption* (WP 194, §3.6 User Interface Customization) & **EU ePrivacy Directive Art. 5(3)**.
