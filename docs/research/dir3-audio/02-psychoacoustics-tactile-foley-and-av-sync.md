# OW Cards 方向三专项研究（02）：拟物材质声学、跨模态触觉错觉与全站音画锁相

> **研究角色**：方向三「拟物材质声学、跨模态触觉错觉与音画锁相」专项报告  
> **目标路径**：`docs/research/dir3-audio/02-psychoacoustics-tactile-foley-and-av-sync.md`  
> **上游锁定契约**：[`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（`LOCKED v1.0`，§1.2、§3.1–§3.5、§4.2）、[`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md)（`LOCKED v1.0`，§1.2、§3.2、§3.5 `S1–S8`、§3.6 `M01–M16`、§4.1）、[`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（§2.3、§5.1 硬 CSP `worker-src 'none'`）  
> **工程红线**：100% 零外链纯原生 Web Audio 节点图合成（严守 `apps/web/public/_headers` `worker-src 'none'`，**零 `AudioWorklet`、零 `ScriptProcessorNode`、零外部音频采样**）；严守防剧透（F2）、硬保底禁过载音（F6）、反软 LDW 声学隔离（F10/`M06`）、`Exp 2 A_opaque` 零泄露（声学对 `pity` 偏导恒为 `0`）与 Langer (1975) 控制错觉红线（撕包音色对 `rarity`/`pity` 偏导恒为 `0`）。

---

## 核心结论与工程速览（Executive Summary）

1. **升级方向二固定 `+8 ms` 调度为「三类硬件延迟自适应锁相 `scheduleAt`」**：浏览器真实音频端到端延迟 $L_{\text{pipe}} = L_{\text{dsp}}(6\text{ ms 压缩器预延迟}) + \text{baseLatency} + \text{outputLatency}$ 在 macOS 有线（`~21–31 ms`）、iOS Safari（`~50–66 ms`）、Android Chrome（`~70–126 ms`）与蓝牙 A2DP（`~166–306 ms`）间跨度超 10 倍。若全平台机械叠加 `currentTime + 0.008`，会在移动端白白恶化触控滞后；若盲目 `currentTime + 0` 又会在低延迟桌面 60 Hz 屏双缓冲抖动时逼近 `+15 ms` 声音抢跑红线。本文推导的 **Class I（即时触控）/ Class II（等时节律序列）/ Class III（编舞未来锚点预补偿）** 三类公式在低延迟桌面自动输出 `+5–14 ms`（与方向二 `+8 ms` 区间无缝衔接），在移动端自动去冗余降至 `3 ms` 渲染量子安全下限，并把 `M09/M10/M13/M14` 等编舞冲击的 Android/蓝牙滞后最多拉回 `80 ms`（且经 `0.70` 保守阻尼系数闭合证明：即便驱动虚报高估 `40%` 仍满足 $\Delta t_{\text{eff}} \le +4.0\text{ ms} \ll +15\text{ ms}$）。
2. **4 大核心实体材质实现 100% 零外链纯合成且在声学特征空间正交分离**：基于 Parchment-Skin（Jousmäki & Hari, 1998）、粗糙度/脆度跨模态研究（Guest et al., 2002; Zampini & Spence, 2004）与撞击材质识别边界（Klatzky et al., 2000; Giordano & McAdams, 2006），全站瞬态起音下限统一锁死 `≥3.0 ms`（防入耳式扎耳且稳过 `04` `G5` 门禁），将**冷哑光阳极钛箔**（高频 `1.4–4.8 kHz`、清脆起音 `3.0 ms`、极干 `0–5%` 湿声）、**暖建筑重磅稿纸**（中低频 `550–1450 Hz`、低 Q 纤维空气掠声、零金属谐振、`5–6%` 湿声，归档声入 `uiBus`）、**机械藏书票钢印**（锐利起音 `3.0 ms` + 高 Q 非谐钢模态 `1.86/2.94/4.42 kHz` + 纸台顿挫）、**沉实火漆腊印**（黏弹性缓冲起音 `7–8 ms` + `128→48 Hz` 低频压实与手机可听二次谐波 + 低通温润黄铜纯五度尾韵 `22%` 湿声）锁定为可直接编码的原生 `BiquadFilter`/`Oscillator`/`AudioBufferSource` 参数表。
3. **`M02` 三段伪触觉阻尼 $p_{\text{vis}}(u)$ 精确映射为分段无奇点张力声场**：将方向二 `15–30%` 阻尼段（导数 `0.80→0.50`）映射为线性归一张力 $R(u) = (u-0.15)/0.15$，驱动带通中心频 $f_c(u,\hat{v}) = \mathrm{clamp}((f_{\text{base}}(u)+500\hat{v})(1+\varepsilon_f), 1400, 4800)\text{ Hz}$（`±6%` 抗机关枪抖动置于夹钳内严锁 `[1400, 4800] Hz`，与 `03` 对齐）、品质因数 $Q(u)\in[2.20, 4.80]$（$p_{\text{vis}}, f_c, Q$ 全程 $C^0$ 连续）、速度自适应颗粒间隔 $\Delta t_{\text{grain}}=\mathrm{clamp}(50-14\hat{v}, 36, 50)\text{ ms}$（常规拖速落 `42 ms` 基准，下限 `36 ms` 避开 `70 Hz` 粗糙度峰）及 `0–30%` 蓄张段 $C^0$ 连续的增益/停顿张力底噪（峰值 `-27 dBFS`，于 $u=0.30$ 脆断瞬间主动泄压交棒 `M04`），严格锁定 $\partial/\partial\text{rarity}\equiv 0$、$\partial/\partial\text{pity}\equiv 0$。
4. **非开包微循环（`S4/S5/S7/S8`）建立「从属音色家族」**：以 Gaver (1986/1993) 听觉图标承载物理操作（留门锁铆钉、休整包裹、速判翻档），以 Blattner et al. (1989) / Brewster et al. (1993) 耳标承载系统状态（Active CDR、满券、速判答对、Ult 100% 与 `Q` 释放，100% 原创 **D 大调/五声体系**，与报告 `01` 调性中心无缝咬合、零暴雪版权素材）；全部响度锚定 `-26` 至 `-13 dBFS`，不与主舞台 Tier 3–4 抢焦；`S5` 答错改用温和档案翻页音 + `E4→D4` 柔降（禁羞辱蜂鸣），`S8` 收官与章节卡彻底回归 Tier 0 静谧。
5. **`M12` `CLIMAX_HOLD` 推荐保持「方案 A：纯混响自然静默」**：贴合生态声学真实（物理全息卡倾转无摩擦声）、守护 Huron Appraisal 品味对比与后续 `M13` 钢印动态余量，同时杜绝桌面悬停引发 `2–6 kHz` 耳疲；并在 §5 列出方案 B/C 供综合简报 `05` 拍板。
6. **`prefers-reduced-motion` 与 iOS 无震动精准跨模态代偿**：减动效模式下除严格锁死 `M07 = 120ms/0ms`（跳过长 Riser/心跳/静默真空）外，关键修正 **`M09`（`130→0 ms`）、`M11`（`350→140 ms`）、`M13`（`125→30 ms`）、`M14`（`280→40 ms`）** 的触发偏移，根治原动画缩短后声音孤立滞后穿帮；针对 iOS Safari 全系不支持 `navigator.vibrate` 的客观平台限制，启用触屏极干近场瞬态 `+1.5–2.0 dB` 与中低频二次谐波代偿。

> **跨报告接口声明（供 `audio-verifier` 交叉核对）**：  
> - **与 `01`（和声/奖赏）对齐**：本文所有微循环耳标及 `M14` 黄铜尾韵均已锁定 **D 大调（`D4 = 293.66 Hz` / `A4 = 440.00 Hz`, 12-TET）**（与 `01` 统一调性中心、`M07` `55 Hz = A1` 属低音及 `S5` 答错 `E4→D4` 100% 咬合）；`M06` 频谱重心压至 `≤550 Hz` 同时满足 `01`（`≤550 Hz`）与 `03`（`≤1.0 kHz`）硬约束；`M09`/`M10`/`M11`/`M15` 的和声与旋律音高归 `01` 裁定，本文锁定其前导物理材质声与毫秒级锁相调度点；`M08` 悬停微光仅规定 `120 ms` 锁相与减动效去抖动约束，具体音色方案归 `01`。  
> - **与 `03`（防疲劳/混音/混响裁定）对齐**：本文各材质仅声明**干湿发送比例（Aux Send %）**与峰幅预算（`M06` 严格锁定 `-22 ~ -18 dBFS` 齐平 `03` Tier 1），并已将主总线压缩器 `6 ms` 内置 lookahead 纳入 §1 锁相方程，与 `03` 裁定的 `RT60 = 1.15 s` 并行混响及 `>12包/30s` 高架衰减架构完全解耦咬合。  
> - **与 `04`（代码审计/DSP 工程）对齐**：本文所有配方 100% 基于现役 `SafeAudioEngine`（`apps/web/src/lib/audio.ts`）的原生节点与 `EffectController` 托管体系，严禁 `exponentialRampToValueAtTime(0)` 与 `AudioWorklet`。

---

## 一、视听锁相窗口与 Web Audio 硬件输出延迟自适应补偿

### 1.1 跨模态时间绑定心理学依据（事实 vs 边界条件）

| 文献 / 标准 | 实证核心结论（事实） | 对 OW Cards 的适用边界与推断 |
|---|---|---|
| **ITU-R BT.1359-1 (1998)** *Relative timing of sound and vision for broadcasting* | 广播视听相对时序 $\Delta t = t_{\text{vis}} - t_{\text{aud}}$（正值=声音超前，负值=声音滞后）：平均**可察觉阈限为 `+45 ms`（声早）至 `-125 ms`（声晚）**；**可接受阈限为 `+90 ms` 至 `-185 ms`**。 | 【边界】源自被动电视口型观看，容忍度宽于主动触控 UI；仅作为蓝牙极端延迟的底线护栏（绝不可超出 `-185 ms`）。 |
| **Kaaresoja, Brewster, & Lantz (2014)** *ACM TAP* | 移动触屏虚拟按键主客观同步点（PSS）：触觉 `~5 ms`、**音频 `~19 ms`**、**视觉 `~32 ms`**；音频/触觉延迟一旦超过 **`70–100 ms`**（视觉超过 `100–150 ms`），主观交互质感显著下滑。 | 【强实证共识】直接限定 `M01–M05` 等主动触控反馈在移动端的真实声学到达预算：理想 `≤55 ms`，严控不越 `70–100 ms` 质感滑坡区。 |
| **Spence & Squire (2003)** *Current Biology*, 13(13), R519–R521 | 提出多感官整合依赖可移动的时间窗与**时间腹语效应（Temporal Ventriloquism）**：不同模态物理传播与神经传导延迟不同，大脑在窄窗内将略微异步的输入绑定为单一事件。 | 【强实证共识】为合理范围内的轻微视觉领先（`-16` 至 `0 ms`）仍能产生“严丝合缝”触感提供神经基础。 |
| **Vroomen & Keetels (2010)** *Attention, Perception, & Psychophysics*, 72(4), 871–884 | 系统综述跨模态同步四大机制：① 非对称时间绑定窗（TBW，声晚比声早宽）；② 物理规律预期补偿；③ 长期滞后适应（PSS 重校准，参见 **Fujisaki et al., 2004, *Nature Neuroscience*, 7(7), 773–778**）；④ 时间腹语牵引。 | 【强实证共识】支持**严防声音抢跑**（因果违背）；同时解释为何蓝牙耳机下绝不可反推延迟手势视觉（大脑会适应蓝牙音频固定滞后，却无法容忍手指拖拽视觉卡顿）。 |
| **Stetson, Cui, Montague, & Eagleman (2006)** *Neuron*, 51(5), 651–659 | 主动运动—感觉通道存在动态重校准；当感觉反馈意外早于预期因果点时，被试会出现因果倒置错觉并激活前扣带皮层/内侧额叶（ACC/MFC）冲突监测信号。 | 【强实证共识】解释为何音频一旦**抢跑视觉 `>+15 ms`** 会产生刺耳的“剧透/脱节感”——哪怕在 ITU-R 被动 `+45 ms` 阈限内，主动交互仍应将声早红线死守在 **`≤ +15 ms`**（目标 `≤ +8 ms`）。 |
| **Shams, Kamitani, & Shimojo (2000)** *Nature*, 408(6814), 788 | 声致闪光错觉（Sound-Induced Flash Illusion）：单次视觉闪光配多声短促蜂鸣会被知觉为多次闪光，证明**听觉在时间分割精度上主导视觉**。 | 【工程推断】在 `M04` 破封、`M09` 翻面过零、`M10` 三阶慢推、`M13` 钢印、`M14` 火漆落印瞬间，精准锁相的短瞬态声能反向“锐化”视觉干脆感。 |

### 1.2 审视方向二 `currentTime + 0.008` 在真实浏览器管线中的落点陷阱

方向二（`DIRECTION2_DESIGN_SPEC.md` §4.1 条款 1）基于理想假设提出：“当前帧提交视觉状态 → 音频调度于 `AudioContext.currentTime + 0.008`”，目标体感窗口 `Δt ∈ [-16 ms, +8 ms]`。但根据 **W3C Web Audio API 规范**，`ctx.currentTime` 代表**下一个待渲染的 128 帧音频量子（render quantum，48 kHz 下 `2.67 ms`、44.1 kHz 下 `2.90 ms`）的起点**，而非声音离开扬声器的物理时刻。

设 JavaScript 在墙钟时刻 $t_0$ 提交视觉更新（DOM/CSS 状态变更）并调度偏移为 $\tau_{\text{vis}} \ge 0$ 的动画锚点与偏移为 $\Delta_{\text{sched}}$ 的音频：
- **视觉到达人眼时刻**：$T_{\text{vis}} = t_0 + \tau_{\text{vis}} + L_{\text{vis}}$，其中 $L_{\text{vis}}$ 为等待下一 `vsync` + 合成器扫描延迟（60 Hz 屏典型中位 `~16.7 ms`、范围 `16–25 ms`；120 Hz ProMotion 屏典型 `~8.3–14 ms`）。
- **音频到达人耳时刻**：$T_{\text{aud}} = t_0 + \Delta_{\text{sched}} + L_{\text{pipe}}$，其中真实端到端管线延迟须同时计入主总线 `DynamicsCompressorNode` 在 Blink/WebCore 内核中固定内置的 `6 ms` 预延迟（`L_dsp = 0.006 s`，与报告 `03` 一致，且不包含在 `baseLatency`/`outputLatency` 内）：
  $$L_{\text{pipe}} = \underbrace{0.006\text{ s}}_{L_{\text{dsp}}\text{ 压缩器 lookahead}} + \underbrace{\texttt{ctx.baseLatency}}_{\text{浏览器渲染至系统缓冲}} + \underbrace{\texttt{ctx.outputLatency}}_{\text{OS/驱动/DAC/蓝牙输出延迟}}$$
  > **浏览器兼容核实（事实）**：Chrome/Edge ≥102、Firefox ≥70、**Safari macOS/iOS ≥18.4（2025-03）** 支持 `AudioContext.outputLatency`；更旧版 Safari 或部分虚拟声卡可能返回 `undefined` 或 `0`，生产代码必须特性检测并附保守先验回退。同时初始化 `AudioContext` 必须显式传入 `{ latencyHint: "interactive" }` 以压低 Android Chrome 默认大缓冲。
- **真实体感音画偏差**（采用 ITU-R 符号：正值=声音抢跑，负值=声音滞后）：
  $$\Delta t_{\text{eff}} = T_{\text{vis}} - T_{\text{aud}} = \tau_{\text{vis}} + L_{\text{vis}} - \big(\Delta_{\text{sched}} + L_{\text{pipe}}\big)$$

**直接代入真实硬件数据即暴露盲目 `+8 ms` 的双重缺陷**：
1. 在 **iOS Safari（$L_{\text{pipe}} \approx 50\text{–}66\text{ ms}$）** 与 **Android Chrome（$L_{\text{pipe}} \approx 70\text{–}126\text{ ms}$）** 上，硬件加主总线压缩器本身已使声音落后视觉 `35–105 ms`，再强加 `+8 ms` 属于纯冗余叠加，把触控反应进一步推向 Kaaresoja (2014) `70–100 ms` 质感悬崖。
2. 在 **极低延迟桌面环境**（如 Firefox + 60 Hz 屏双缓冲抖动，$L_{\text{base}} \approx 0\text{ ms}$、$L_{\text{out}} \approx 8\text{ ms}$、$L_{\text{dsp}} = 6\text{ ms}$、$L_{\text{vis}} \approx 22\text{–}28\text{ ms}$），若直接 `Δ_sched = 0`，仍可能出现 $\Delta t_{\text{eff}} = +8\text{ 至 }+14\text{ ms}$，在渲染抖动下逼近 `+15 ms` 主动抢跑红线。

### 1.3 三类硬件延迟自适应锁相算法（可直接编码）

为同时实现「低延迟桌面严守 `[-16, +8] ms` 绝不抢跑」「移动端零冗余叠加」「编舞未来锚点跨平台拉回同步窗」，设计**三类自适应 `scheduleAt` 规则**：

1. **保守有效管线延迟估计**（防蓝牙/驱动虚报 `outputLatency` 导致过度提前而抢跑）：
   $$L_{\text{out,est}} = \begin{cases} \texttt{ctx.outputLatency} & \text{if }\texttt{outputLatency} > 0\text{ and finite} \\ 0.015\text{ s (Desktop)} \;/\; 0.025\text{ s (iOS<18.4)} \;/\; 0.050\text{ s (Android)} & \text{otherwise} \end{cases}$$
   $$L_{\text{pipe,comp}} = 0.006 + \mathrm{clamp}(\texttt{ctx.baseLatency} \lor 0,\; 0,\; 0.060) + 0.70 \cdot \mathrm{clamp}(L_{\text{out,est}},\; 0,\; 0.120)$$
   *（安全界闭合证明：因补偿仅抵扣 $0.70\,L_{\text{out,est}}$ 且目标留有 $-8.0\text{ ms}$ 视觉领先余量，即便驱动严重虚报令真实输出延迟低至 $L_{\text{out,true}} = 0.60\,L_{\text{out,est}}$，对任意 $L_{\text{out,est}} \le 120\text{ ms}$ 均有 $\Delta t_{\text{eff,worst}} \le -8.0 + (0.70 - 0.60)\times 120 = +4.0\text{ ms} \ll +15\text{ ms}$，从数学上杜绝抢跑！）*
2. **显示帧延迟估计与全局补偿偏移 $\delta_{\text{comp}}$**：
   - 通过 3 帧 `rAF` 采样测得刷新周期 $T_{\text{frame}}$，取 $L_{\text{vis}} = \mathrm{clamp}(T_{\text{frame}}, 0.008, 0.020)\text{ s}$（未采样前默认 `0.0167 s`）。
   - 锁定目标体感偏移 $\Delta t_{\text{target}} = -0.008\text{ s}$（视觉领先半帧 `8 ms`，居 `[-16, +8] ms` 正中），求解：
     $$\delta_{\text{comp}} = \mathrm{clamp}\!\big(L_{\text{vis}} + 0.008 - L_{\text{pipe,comp}},\; -0.080,\; +0.014\big)$$
   - 定义渲染量子防爆音安全下限 $q_{\min} = 0.003\text{ s}$（`3.0 ms > 2.90 ms`，覆盖 44.1/48 kHz 单量子，防漏帧咔嗒声）。
3. **按动作时间拓扑分 3 类调度（解决等时节奏失真与未来锚点预补偿）**：
   - **Class I（即时触控动作，$\tau_{\text{vis}} = 0$：`M01, M02, M03, M04, M08, M16-instant`）**：
     $$t_{\text{sched}} = \texttt{ctx.currentTime} + \mathrm{clamp}(\delta_{\text{comp}},\; 0.003,\; 0.014)$$
     *永不延迟主动手势视觉*；低延迟桌面自动延 `5–14 ms` 防抢跑，高延迟移动/蓝牙自动落 `3 ms` 下限零冗余。
   - **Class II（起点为 $\tau_0 = 0$ 的等时节律序列：`M05` 速划 `0/42/100ms`、`M15` 5v5 级联 `k×95ms / 520+m×110ms`）**：
     序列起点锁定唯一基准 $t_{\text{base}} = \texttt{ctx.currentTime} + \mathrm{clamp}(\delta_{\text{comp}}, 0.003, 0.014)$，所有节拍 $k$ 严格调度于 $t_{\text{base}} + \tau_k$，**确保节拍间距 `42/95/110 ms` 100% 等时无畸变**。
     - **`M07` 蓄力与静默反差特例**：起音平滑淡入于 `ctx.currentTime + 0.003`；而末段骤降至 `-60 dB` 的切断点 `τ_cut = (durationMs - silenceMs)/1000` 与随后自动揭晓点 `τ_end = durationMs/1000` **成对**应用同一未来偏移 $\delta_{\text{comp}}$：
       $$t_{\text{cut}} = t_0 + \max(0.060,\; \tau_{\text{cut}} + \delta_{\text{comp}}),\qquad t_{\text{end}} = t_{\text{cut}} + \frac{\text{silenceMs}}{1000}$$
       从而同时满足：① 切断瞬间与视觉微缩 `scale(1.03→0.96)` 同帧锁相；② 物理听觉静默时长**微秒级精确等于 `80 / 110 / 150 ms`**！
   - **Class III（存在前导动画的编舞冲击点，$\tau_{\text{impact}} \ge 100\text{ ms}$：`M06@120ms`、`M09@130ms`、`M10@280/560ms` & `@240ms`、`M11@350ms`、`M13@125ms`、`M14@280ms`）**：
     柔和铺垫层（如 `M09` 翻纸气动掠声、`M10 L1` 时代底音、`M11` SR 轻蓄）于 `t0 + 0.003` 起音；所有锐利视觉冲击锚点 $\tau_k \ge 0.100\text{ s}$ 调度于：
     $$t_{\text{sched}}(\tau_k) = t_0 + \max\!\big(0.003,\; \tau_k + \delta_{\text{comp}}\big)$$
     高延迟移动端/蓝牙自动提前预发，使声音到达人耳瞬间精准咬合视觉冲击帧！

### 1.4 五类真实终端实算落点核验表（含 `L_dsp = 6.0 ms` 压缩器预延迟）

| 终端与音频链路 | $L_{\text{vis}}$ | $L_{\text{base}}$ | $L_{\text{out}}$ (真实 $L_{\text{pipe}}$) | $L_{\text{pipe,comp}}$ | $\delta_{\text{comp}}$ | Class I ($\tau=0$) 实测 $\Delta t_{\text{eff}}$ | Class III (`M09@130ms`) 调度与实测 $\Delta t_{\text{eff}}$ | 极端虚报复核（真 $L_{\text{out}}=0.60\times$ 报值） |
|---|---:|---:|---:|---:|---:|---|---|---|
| **macOS CoreAudio 有线（60 Hz）** | `16.7 ms` | `5.3 ms` | `12.0 ms` (`23.3`) | `19.7 ms` | `+5.0 ms` | `Δ=5.0 ms` → **`-11.6 ms`** ✅ | `Δ=135.0 ms` → **`-11.6 ms`** ✅（紧锁 `[-16,+8]`） | 零抢跑（**`-6.8 ms`** ✅） |
| **桌面 Firefox 低延迟（60 Hz）** | `16.7 ms` | `0.0 ms` | `8.0 ms` (`14.0`) | `11.6 ms` | `+13.1 ms` | `Δ=13.1 ms` → **`-10.4 ms`** ✅（防抢跑） | `Δ=143.1 ms` → **`-10.4 ms`** ✅（紧锁 `[-16,+8]`） | 零抢跑（**`-7.2 ms`** ✅） |
| **iOS Safari 18.4+ 扬声器（120 Hz）** | `8.3 ms` | `21.3 ms` | `28.0 ms` (`55.3`) | `46.9 ms` | `-30.6 ms` | `Δ=3.0 ms` → **`-50.0 ms`**（去冗余，`<70 ms`） | `Δ=99.4 ms` → **`-16.4 ms`** ✅（对比盲加 `-55.0 ms`） | 零抢跑（**`-5.2 ms`** ✅） |
| **Android Chrome 扬声器（60 Hz, interactive）** | `16.7 ms` | `26.7 ms` | `60.0 ms` (`92.7`) | `74.7 ms` | `-50.0 ms` | `Δ=3.0 ms` → **`-79.0 ms`**（`<125 ms`） | `Δ=80.0 ms` → **`-26.0 ms`** ✅（对比盲加 `-84.0 ms`） | 零抢跑（**`-2.0 ms`** ✅） |
| **蓝牙 A2DP 耳机（60 Hz）** | `16.7 ms` | `10.0 ms` | `220.0 ms` (`236.0`) | `100.0 ms` | `-75.3 ms` | `Δ=3.0 ms` → `-222.3 ms`（**绝不拖慢视觉拖拽**） | `Δ=54.7 ms` → **`-144.0 ms`** ✅（救回 ITU `-185 ms` 内） | 零抢跑（**`-56.0 ms`** ✅） |

---

## 二、拟物材质声学：跨模态触觉错觉与 4 大材质零外链纯合成配方

### 2.1 视-听-触材质错觉的心理学证据与科学边界

1. **高频摩擦重塑指尖干燥度、粗糙度与脆感（强实证共识）**：
   - **Jousmäki & Hari (1998, *Current Biology*, 8(6), R190–R191)** 发现 **Parchment-Skin Illusion（羊皮纸皮肤错觉）**：仅将搓手声中 `>2 kHz` 频段增强（实验中总体 `+20 dB`、高频额外 `+12 dB`），被试即感到手掌变得如干羊皮纸般干燥脆硬；衰减高频则感到湿润柔软。
   - **Guest, Catmur, Lloyd, & Spence (2002, *Experimental Brain Research*, 146(2), 161–171)** 在真实砂纸触摸中验证了声音高频衰减显著降低主观粗糙度，并证明**引入时间延迟会削弱该错觉**（进一步论证 §1 毫秒级锁相的必要性）。
   - **Zampini & Spence (2004, *Journal of Sensory Studies*, 19(5), 347–363)** 证实增强 `2–20 kHz` 断裂高频或整体响度能显著提高主观“脆度与新鲜感”。
2. **撞击阻尼识别“材质大类”强、识别“类内细质”需多模态融合（条件依赖与边界）**：
   - **Klatzky, Pai, & Krotkov (2000, *Presence*, 9(4), 399–410)** 用合成模态敲击声证明频率相关的内部阻尼衰减率（damping）是听觉判别材质（金属/玻璃 vs 木头/塑料）的最强线索。
   - **Giordano & McAdams (2006, *JASA*, 119(2), 1171–1181)** 使用不同尺寸的真实钢、玻璃、木、有机玻璃板检验后给出了关键修正边界：听众对**力学大类（强弹性低阻尼「钢-玻璃」 vs 高阻尼「木-有机玻璃」）识别近乎完美**，但对同大类内具体材质识别受物体尺寸干扰显著，且频率/时长线索贡献与阻尼相当，**并不支持“单一阻尼参数即可唯一表征所有材质”的过度外推**。
   - **工程设计推论**：不能指望纯音频孤立区分“钛合金”和“不锈钢”，而应让 OW Cards 的 4 大材质在**四维声学正交空间（频谱重心 × 模态品质因数 $Q$ × 起音斜率 × 噪声/音调比）**占据彼此最远象限，并与方向二锁定的冷钛箔/暖稿纸/机械钢印/火漆视觉肌理同步绑定（参见 **Tajadura-Jiménez et al., 2014, NordiCHI; 2015, *IEEE MultiMedia*, 22(1), 48–57** 的多点触控材质感与触控行为联动证据）。

### 2.2 四大核心实体材质 100% 原生 Web Audio 物理合成配方总表

> **硬 CSP 与入耳式瞬态安全保证**：以下全部配方仅使用 Web Audio 原生节点（`AudioBufferSourceNode` 复用启动期预生成的 `0.6 s` 白噪与 `-3 dB/oct` 粉噪缓冲 + `BiquadFilterNode` + `OscillatorNode` + `GainNode`），**零 `AudioWorklet`、零外部采样**；全部包络**起音下限严格锁死 `attackSec ≥ 0.003`（`≥3.0 ms`，48 kHz 下 144 样本仍保持清脆瞬态，同时满足 `03` §5.1 入耳式防 `<3 ms` 扎耳红线与 `04` `G5` CI 门禁）**；所有指数衰减终点均锁死 `0.0001`（严禁 `0` 防 `RangeError` 与爆音）。

| 材质与物理机理 | 绑定动作与锚点 | 频谱重心 / 干湿发送 | 分层原生节点图配方（精确频带、$Q$、模态点、起音/衰减 ms、子总线峰值） | 心理学与红线约束 |
|---|---|---|---|---|
| **① 冷哑光阳极钛箔**<br>（薄金属复合膜：高频脆噪 + 稀疏非谐薄板瞬态 + 极干近场） | **`M01` 触箔微触**<br>`0 ms`（全长 `32 ms ≤ 50 ms`） | `~2.9 kHz`<br>混响湿 send **`0%`**（极干贴指尖） | · **层 A（指腹压箔顿挫）**：`sine` `160→95 Hz` (`18 ms`)，起音 `3.0 ms` / 衰 `18 ms`，`-24 dBFS`（`foilBus`）；<br>· **层 B（哑光箔微折）**：白噪 → `bandpass(fc=3100 Hz, Q=4.2)`，起音 `3.0 ms` / 衰 `24 ms`，`-22 dBFS`。 | 建立 `≤50 ms` Haggard 因果锚定；无音高防任何稀有度暗示。 |
| | **`M02` 拖撕摩擦**<br>连续颗粒（见 §3） | `1.4→4.8 kHz`<br>湿 send **`2%`** | · 见 §3 精确公式：`bandpass` 中心频 `1400→4800 Hz`、`Q 2.20→4.80` + `1.45×fc` 微弱金属光泽副峰（`Q=6.0, -14 dB`）+ Seg-2 张力底噪。 | 严格 $\partial/\partial\text{rarity}\equiv 0$、$\partial/\partial\text{pity}\equiv 0$。 |
| | **`M03` 柔和回皱**<br>`15–29.9%` `0 ms`（`150 ms`）<br>**`<15%` 严禁发声** | `1.6→0.95 kHz`<br>湿 send **`3%`** | · 白噪 → `highpass(400 Hz)` → `bandpass` **下行扫频** `2400→950 Hz` (`120 ms`, `Q=1.8`)；<br>· 双波柔落包络：波 1 `0 ms`（`-22 dBFS`, 起 `6 ms`/衰 `55 ms`）+ 波 2 `58 ms`（`-27 dBFS`, 起 `8 ms`/衰 `85 ms`）。 | 下行频谱表达弹性松弛回位；禁任何报错音/金属硬响。 |
| | **`M04` 破封气爆**<br>`0 ms`（`18 ms` 气爆，全长 `110 ms ≤ 220 ms`） | `3.2–4.8 kHz` 瞬态<br>湿 send **`5%`** | · **层 A（`18 ms` 脆裂气爆）**：白噪 → `highpass(2400 Hz)` → `peaking(+4 dB @ 4800 Hz, Q=1.6)`，起 `3.0 ms` / 衰 `15 ms`（总 `18 ms`），`-8 dBFS`；<br>· **层 B（真空封口弹爆）**：`sine` `190→58 Hz` (`55 ms`) + 手机可听二次谐波 `380→116 Hz` (`-20 dBFS`)，起 `3.0 ms` / 衰 `70 ms`，`-13 dBFS`；<br>· **层 C（封条飞脱气尾，`18–110 ms`）**：白噪 → `bandpass(3600→1600 Hz, Q=2.0)`，起 `8 ms` / 衰 `90 ms`，`-18 dBFS`。 | Zampini (2004) 高频脆度峰；对齐 `M04` `18 ms` 暖白光裂与封条飞脱。 |
| | **`M05` 快捷/连拆撕封**<br>`0/42 ms` 2 粒 + `100 ms` 气爆（全长 `175 ms ≤ 180 ms`） | `2.1→4.2 kHz`<br>湿 send **`4%`** | · **粒 1 (`0 ms`)**：白噪 `BP(2100 Hz, Q=3.0)`，起 `6 ms` / 衰 `36 ms`（`42 ms`），`-16 dBFS`；<br>· **粒 2 (`42 ms`)**：白噪 `BP(3900 Hz, Q=3.8)`，起 `6 ms` / 衰 `42 ms`（`48 ms`），`-13 dBFS`；<br>· **压缩气爆 (`100 ms`)**：`M04` 层 A (`3 ms` 起 + `15 ms` 衰 = `18 ms`, `-9 dBFS`) + 层 B (`3 ms` 起 + `55 ms` 衰, `-14 dBFS`)，省略长气尾确保 `175 ms` 利落收束。 | 保留 `180 ms` 仪式完整性（F10），不淹没紧随的 `M06/M07`。 |
| **② 暖建筑重磅稿纸**<br>（300–350 gsm 棉质卡纸：高内阻、低 Q、低频谱重心 `<1.5 kHz`，避开 `>2 kHz` 刺耳干纸区） | **`M06` 全重复哑光纸张归档声**<br>`120 ms`（全长 `135 ms`） | **`≤ 550 Hz`**<br>湿 send **`5%`**（`uiBus` 极干账本） | · **层 A（重纸滑入归档袋）**：粉噪 → `lowpass(900 Hz)` → `bandpass(620→380 Hz, Q=1.1)`，起 `14 ms` / 衰 `95 ms`，`-18.5 dBFS`（**`uiBus`**，对齐 `03/04`）；<br>· **层 B（纸面落台微沉，`+28 ms`）**：`triangle` → `lowpass(320 Hz)`，`135→82 Hz` (`42 ms`)，起 `5 ms` / 衰 `55 ms`，`-20 dBFS`；<br>· **层 C（3 行错峰微拂，`+20/+40 ms`）**：粉噪 `BP(500 Hz, Q=1.0)`，起 `5 ms` / 衰 `20 ms`，`-28 dBFS`。 | **反软 LDW 隔离墙（Dixon et al., 2015）**：零音高比、下行包络、频谱重心 **`≤550 Hz`**、峰值锁定 **`-22 ~ -18 dBFS`**（同时严齐 `01` `≤550 Hz` 与 `03` Tier 1 `≤-18 dBFS`），绝对禁止上升大调与硬币叮当。 |
| | **`M09` 翻卡气动掠声 + 落音**<br>`0–130 ms` 翻掠 → `130 ms` 过零落音 | `520→1450 Hz`<br>湿 send **`6%`** | · **段 1（`0–130 ms` 卡背翻掠）**：白噪 → `bandpass(520→1350 Hz, Q=1.2)`，起 `35 ms` 缓起至 `105 ms` 达峰 `-21 dBFS`，`128 ms` 略收；<br>· **段 2（`130 ms` 卡面翻正落音）**：白噪 `BP(1450 Hz, Q=1.6)`（起 `3.0 ms`/衰 `38 ms`, `-15 dBFS`）+ 纸体弹性 `sine 165→105 Hz`（起 `3.0 ms`/衰 `35 ms`, `-20 dBFS`），同帧移交 `01` 单卡稀有度和弦。 | 严格锁相 `rotateY(90°)` 过零点；翻前绝不泄露稀有度音高（F2）。 |
| **③ 机械藏书票钢印**<br>（硬弹性钢模撞击高阻尼厚纸台：双材质复合——极短高 Q 非谐钢模态 + 纸台压沉） | **`M13` 1 秒神圣化个人钢印**<br>`125 ms`（对齐 `-6°→-3°` 压实冲击，全长 `110 ms`） | `~2.6 kHz`<br>湿 send **`10%`** | · **层 A（钢模机械脆击）**：白噪 → `bandpass(3400 Hz, Q=2.4)`，起 `3.0 ms` / 衰 `12 ms`，`-10 dBFS`（`impactBus`）；<br>· **层 B（3 模态非谐钢体短振）**：3 路 `sine` 经 `highpass(1200 Hz)`——**`1860 Hz` ($1.00\times$, 衰 `75 ms`) / `2940 Hz` ($1.58\times$, 衰 `52 ms`) / `4420 Hz` ($2.38\times$, 衰 `34 ms`)**，起 `3.0 ms`，总峰 `-12 dBFS`；<br>· **层 C（卡面 `1px` 下沉顿挫）**：`sine` `210→78 Hz` (`38 ms`)，起 `3.0 ms` / 衰 `48 ms`，`-13 dBFS`；<br>· **层 D（弹簧回位轻扣，`+65 ms`）**：白噪 `BP(2800 Hz, Q=5.0)`，起 `3.0 ms` / 衰 `10 ms`，`-24 dBFS`。 | Giordano & McAdams (2006) 硬钢非谐高频特征与纸台闷击并存，塑造“博物馆藏书票”仪式权属感（Belk, 1989）。 |
| **④ 沉实火漆腊印**<br>（高内耗黏弹性蜡液 + 实心黄铜印章压实木纸案台：缓冲起音 + 深沉低频 + 温润尾韵） | **`M14` 微集合集齐火漆封印**<br>前导 `0–150 ms` 微晕；主落印 **`280 ms`**（对齐 `-8°→-5°` 压实 + 长评展开） | `260–620 Hz`<br>湿 send **`22%`**（温润展厅尾韵） | · **前导（`0–150 ms` 蜡滴微晕，可选极轻）**：粉噪 `LP(380→220 Hz)`，起 `40 ms` / 衰 `110 ms`，`-26 dBFS`；<br>· **层 A（`280 ms` 黏弹性压实低沉重击）**：`sine` `128→48 Hz` (`95 ms`)，**缓冲起音 `7 ms`** / 衰 `145 ms`，`-9 dBFS` + 手机可听二次谐波 `256→96 Hz`（`-18 dBFS`）；<br>· **层 B（热蜡外挤阻尼音）**：粉噪 `BP(520→260 Hz, Q=1.4)`，起 `8 ms` / 衰 `90 ms`，`-17 dBFS`（严禁 `>2 kHz` 脆噪！）；<br>· **层 C（黄铜印章温润五度尾韵）**：2 路 `sine` 经 `lowpass(1600 Hz)`——**`D5 (587.33 Hz)` + `A5 (880.00 Hz)`**，起 `6 ms` / 衰 `240 ms`，`-22 dBFS`，顺滑托起策展长评展开。 | 与 `M13` 形成“冷脆钢印 vs 温厚火漆”鲜明材质对比；绝不出现廉价金光大礼包电子号角。 |

---

## 三、具身代理感与 `M02` 无奇点分段阻尼 $p_{\text{vis}}(u)$ 的连续声学映射

### 3.1 具身代理感、连续摩擦合成与反控制错觉红线

- **主动因果压缩（强实证共识）**：**Haggard, Clark, & Kalogeras (2002, *Nature Neuroscience*, 5(4), 382–385)** 证实自主动作与随后的听觉后果在意识时间上相互拉近（**意向绑定 Intentional Binding**，实验 2 验证 `250 ms` 窗口下绑定最强、`450/650 ms` 显著衰减），是大脑构建“我在亲手操作”**具身代理感（Sense of Agency）**的核心神经机制。
- **听觉伪触觉刚度与摩擦（强实证共识）**：**DiFranco, Beauregard, & Srinivasan (1997, ASME IMECE)** 与 **Avanzini & Crosato (2006, HAID LNCS 4129, pp. 24–35)** 证实提高接触声的高频/共振特征可显著增强主观刚度与阻力感；**van den Doel, Kry, & Pai (2001, SIGGRAPH *FoleyAutomatic*, pp. 537–544)** 与 **Franinović & Serafin (2013, MIT Press *Sonic Interaction Design*)** 确立了“滑动速度调制微凸体碰撞率 + 应力调制共振峰”的连续摩擦合成范式。当指尖在玻璃屏上遇方向二 `0.80→0.50` 视觉 C/D 阻尼时，同步收窄滤波带宽、抬升中心频与张力底噪，可将视觉伪触觉放大为跨模态“指尖拉紧钛箔”错觉。
- **Langer (1975, *JPSP*, 32(2), 311–328) 控制错觉伦理硬红线**：任何暗示“慢拉/快拉/画弧/听见特定摩擦音能提升出货率”的声学反馈均构成暗黑控制错觉。因此 `M02` 全部参数向量 $\mathbf{\theta}_{\text{tear}} = (f_c, Q, \Delta t_{\text{grain}}, g_{\text{grain}}, g_{\text{tension}})$ 必须**仅是物理手势运动学 $(u, v)$ 的纯确定性函数**，强制满足两个零偏导不变量：
  $$\frac{\partial \mathbf{\theta}_{\text{tear}}}{\partial \text{rarity}} \equiv \mathbf{0}, \qquad \frac{\partial \mathbf{\theta}_{\text{tear}}}{\partial \text{pity}} \equiv \mathbf{0}$$

### 3.2 与方向二 $p_{\text{vis}}(u)$ 精确咬合的分段无奇点声学映射

承继 `DIRECTION2_DESIGN_SPEC.md` §3.6 (1) 定义的归一化位移 $u = \mathrm{clamp}(\frac{x - x_0}{0.8 W}, 0, 1)$、3 样本滑动瞬时划速 $v = \frac{|\Delta x|}{\max(8, \Delta t)}\ (\text{px/ms})$、归一速度 $\hat{v} = \mathrm{clamp}(v / 0.80,\; 0,\; 1)$（快划锁定线 $v = 0.65\text{ px/ms}$ 对应 $\hat{v} = 0.8125$），以及三段显示进度：

$$p_{\text{vis}}(u) = \begin{cases} 0.92\,u & 0 \le u < 0.15 \quad (p' = 0.92,\; p(0.15^-)=0.1380) \\ 0.138 + 0.80\,(u - 0.15) - 1.00\,(u - 0.15)^2 & 0.15 \le u < 0.30 \quad (p': 0.80\to 0.50,\; p(0.30^-)=0.2355) \\ \min\!\big(1,\; 0.2355 + 1.42\,(u - 0.30)\big) & u \ge 0.30 \quad (p' = 1.42,\; \text{饱和于 } u\approx 0.8384) \end{cases}$$

由阻尼导数下降量直接导出**归一机械张力指标 $R(u) \in [0, 1]$**：
$$R(u) = \begin{cases} 0 & 0 \le u < 0.15 \\ \dfrac{0.80 - p'_{\text{vis}}(u)}{0.80 - 0.50} = \dfrac{u - 0.15}{0.15} & 0.15 \le u < 0.30 \\ 0\ \text{（脆断释压，转交 M04 气爆）} & u \ge 0.30 \end{cases}$$

由此建立无奇点 5 维声学映射方程（其中 **$p_{\text{vis}}(u)$、$f_c(u,\hat{v})$ 与 $Q(u)$ 全程 $C^0$ 连续**；**$R(u)$ 与 $g_{\text{grain}}/g_{\text{tension}}$ 在 `0–30%` 拖撕蓄张段内 $C^0$ 连续，于 $u=0.30$ 脆断锁破瞬间主动阶跃泄压并交棒 `M04` 气爆**）：

| 声学参数 | 精确数学公式（三段衔接与泄压） | 分段境界数值检验（数学自检） | 具身触觉心理学作用 |
|---|---|---|---|
| **1. 主带通中心频 $f_c(u, \hat{v})$** | $f_{\text{base}}(u) = \begin{cases} 1400 + 4000\,u & 0 \le u < 0.15 \\ 2000 + 1600\,R(u)^{1.35} & 0.15 \le u < 0.30 \\ \min\!\big(4300,\, 3600 + 1000(u-0.30)\big) & u \ge 0.30 \end{cases}$<br>$f_c(u,\hat{v}) = \mathrm{clamp}\!\Big(\big(f_{\text{base}}(u) + 500\,\hat{v}\big)\cdot(1 + \varepsilon_f),\; 1400,\; 4800\Big)$<br>（$\varepsilon_f \in [-0.06, +0.06]$ 抗机关枪微抖动置于 `clamp` 内，与 `03` 对齐） | · 无抖动基准：$u=0,\hat{v}=0$: **`1400 Hz`**；$u=0.15^\pm$: **`2000 Hz`** ($C^0$)；$u=0.30^\pm$: **`3600 Hz`** ($C^0$)；$u=1,\hat{v}=1$: **`4800 Hz`**<br>· 叠 `±6%` 抖动后仍严格闭区间锁定 **`[1400, 4800] Hz`**（零上下越界） | 起手轻柔贴合；阻尼段幂指数 `1.35` 加速抬升音调，直观编码箔膜绷紧逼近断裂极限；快划提亮增强切穿利落感。 |
| **2. 带通品质因数 $Q(u)$** | $Q(u) = \begin{cases} 2.20 + 4.00\,u & 0 \le u < 0.15 \\ 2.80 + 2.00\,R(u) & 0.15 \le u < 0.30 \\ \max\!\big(2.60,\; 4.80 - \frac{2.20}{0.70}(u - 0.30)\big) & u \ge 0.30 \end{cases}$ | · $u=0$: `2.20`<br>· $u=0.15^\pm$: **`2.80`** ($C^0$)<br>· $u=0.30^\pm$: **`4.80`** ($C^0$，无自激啸叫)<br>· $u=1.0$: **`2.60`** | 阻尼区带宽收窄（$Q$ 升至 `4.80`），使白噪呈现冷金属紧绷锐利咬合感；脆断后骤然松开回落。 |
| **3. 颗粒触发间隔 $\Delta t_{\text{grain}}(\hat{v})$** | 静止死区门禁：$v < 0.03\text{ px/ms}$ 时**禁发新颗粒**；<br>$\Delta t_{\text{grain}}(\hat{v}) = \mathrm{clamp}\!\big(50 - 14\,\hat{v},\; 36,\; 50\big)\ \text{ms}$<br>每粒从预建白噪随机偏移采样，包络：起 `10 ms` / 衰 `42 ms`（总长 `52 ms`） | · 慢拉 ($\hat{v}=0.10$): `48.6 ms`（清晰纤维阻力颗感）<br>· 常规拖撕 ($\hat{v}=0.57$): **`42.0 ms`**（精准锚定 `~42 ms` 基准）<br>· 快划 ($\hat{v}=1.0$): 硬下限 **`36 ms`**（调制率 `≤27.8 Hz`，远离 `70 Hz` 粗糙峰且并发 `≤2` 粒） | 模仿物理粗糙面微凸体随速碰撞密度；`36 ms` 硬底线同时保护移动端声部上限与耳疲粗糙度边界（对齐 `03`）。 |
| **4. 颗粒峰幅与张力微底噪** | · 颗粒增益：$g_{\text{grain}} = \big(0.14 + 0.14\,p_{\text{vis}}(u) + 0.10\,R(u)\big)(0.55 + 0.45\,\hat{v})$<br>· **Seg-2 持续张力底噪**（仅 `isDragging && 0.15 ≤ u < 0.30` 激活，单节点复用）：白噪 → `BP(2600 + 1400 R(u) Hz, Q=5.5)`，增益 $g_{\text{tension}} = 0.0001 + 0.045\,R(u)^{1.5}$（峰值 `-27 dBFS`），破封/松手 `15 ms` 指数归 `0.0001`。 | · $g_{\text{grain}} \in [0.077, 0.280]$（`-22.3` 至 `-11.1 dBFS` 绝不削波）<br>· $u=0.30$ 锁破处因 $R(u): 1\to 0$，颗粒峰幅主动阶跃泄压（$\hat{v}=1$ 时 `0.273 → 0.173`, `-4.0 dB`）并交棒 `M04` 气爆；<br>· 拖至 `24%` 暂停手指不动时，极轻张力丝声仍在，松手/锁破瞬间泄压！ | 解决“手指悬停阻力段断音”的拟物缺口，并借 $u=0.30$ 泄压阶跃衬托 `M04` 破封爽脆感。 |
| **5. 跟随声像 `StereoPanner`** | `pan = -0.18 + 0.36 * p_vis(u)`（`prefers-reduced-motion` 下锁死 `0`） | `[-0.18, +0.18]` 温和左→右横移 | 耳机中呈现箔封自左向右撕开的细微空间轨迹，且绝不致外放偏声。 |

---

## 四、`S4 / S5 / S7 / S8` 非开包微循环的听觉图标与耳标架构

### 4.1 理论框架与“从属音色家族”约束

- **听觉图标（Auditory Icons，Gaver, 1986, *HCI*, 2(2), 167–177；Gaver, 1993, *Ecological Psychology*, 5(1), 1–29）**：利用日常生态听觉经验（金属铆钉扣合、牛皮纸包裹拆封、档案纸翻页），实现“零说明书直觉理解”。
- **耳标（Earcons，Blattner, Sumikawa, & Greenberg, 1989, *HCI*, 4(1), 11–44；Brewster, Wright, & Edwards, 1993, *INTERCHI '93*, pp. 222–227）**：用共享音色家族、音区与节律动机编码抽象系统状态（CDR 推进、满券就绪、球探答对、Ult 100%）。Brewster et al. (1993) 证实结构化丰富音色在非音乐专业用户中同样具备高辨识度，同时须严控响度与音区防止听觉疲劳和相互掩蔽。
- **全站从属层级硬边界**：非开包微循环音频统一路由至 `uiBus`（物理质感类可局部借道 `foilBus`），**峰值上限严格压制在 `-26` 至 `-13 dBFS`**（较主舞台 `SSR/UR` 峰值低 `6–12 dB`），且全部起音严格守 `attackSec ≥ 0.003`（`3–6 ms`）；所有音高统一锁定报告 `01` 裁定的全局调性中心 **D 大调（`D4 = 293.66 Hz`, `A4 = 440.00 Hz`, 12-TET）**，确保与主舞台 `M07` `55 Hz (A1)` 及五档和声零调性冲突。

### 4.2 `S4 / S5 / S7 / S8` 全量声学规格表

| 表面 | 事件与交互状态 | 类型 | 总长 / 响度上限 | 原生 Web Audio 合成参数（D 大调 `D4=293.66 Hz` 基准，100% 原创零外链） | 心理学红线与防抢焦设计 |
|---|---|---|---|---|---|
| **`S4` 补给站** | **`M16a` 隐钟 Active CDR 前冲**（`-3m/-1m`） | 耳标 | `180 ms`<br>`-19 dBFS` | 柔和木琴三角波（`LP 2200 Hz`）上行纯四度 **`A4 (440.00) → D5 (587.33 Hz)`**（V→I 微解决，间隔 `65 ms`，各衰 `110 ms`）+ 轻空气推流粉噪 `BP(1200→2000 Hz, Q=1.5, 70 ms, -26 dBFS)`。 | 强化 Perez & Dickinson (2020) 行为—冷却速率联结；无机械滴答读秒感。 |
| | **`M16b` 补给券满槽 / 就绪提示** | 耳标 | `280 ms`<br>`-16 dBFS` | 清澈铃音（`sine` 基频 + `2.0×` 泛音 `-10 dB`, `LP 3200 Hz`）：**`D5 (587.33) → A5 (880.00 Hz)`**，错峰 `55 ms`，衰 `220 ms`，湿 send `12%`。 | 单次触发，绝不循环催促。 |
| | **`M16c` 1 格留门锁金属铆钉轻扣** | 听觉图标 | Lock `40 ms`<br>Unlock `32 ms`<br>`-16 dBFS` | · **上锁**：高 Q 金属卡扣模态 `2150 Hz + 3420 Hz`（衰 `26 ms`, `-16 dBFS`）+ 机械定位顿挫 `240→140 Hz`（`22 ms`, `-18 dBFS`）；<br>· **解锁**：轻释放 `1680 Hz`（`18 ms`, `-20 dBFS`）+ `180→240 Hz`（`18 ms`, `-22 dBFS`）；<br>· **刷新保位微压（`M16` 货架刷新）**：极轻 `1900 Hz`（`15 ms`, `-24 dBFS`）自证仅此格钉牢。 | 借金属机械锁感消除 Shin & Ariely (2004) 关门焦虑与 *Marvel Snap* 冻盘误解。 |
| | **`M16d` 休整丰收池拆包裹** | 听觉图标 + 轻耳标 | `260 ms`<br>`-17 dBFS` | 温润牛皮纸拆封粉噪 `BP(900→1550→700 Hz, Q=1.3, 180 ms, -17 dBFS)` + 暖木质三度欢迎和音 **`F#4 (369.99) + A4 (440.00 Hz)`**（`LP 1800 Hz`, 衰 `240 ms`, `-18 dBFS`）。 | 呼应 *WoW* 旅馆休整正向重框，与冷钛箔截然分离；上限满载零警报声。 |
| **`S5` 球探速判** | **3 层档案线索揭晓**（`0s / +2.5s / +5.0s`） | 听觉图标 | `50–60 ms`<br>`-20 dBFS` | · **L1 (`0.0s`)**：档案页微翻 `BP(950→1400 Hz, Q=1.4, 55 ms, -21 dBFS)`；<br>· **L2 (`+2.5s`)**：纸滑 `BP(1150→1700 Hz, 50 ms)` + 轻档案钉点 `1100 Hz` (`12 ms, -25 dBFS`)；<br>· **L3 (`+5.0s`)**：雷达微扫 `BP(1350→1950 Hz, 55 ms)` + 柔和 `sine D5 (587.33 Hz)` (`45 ms, -26 dBFS`)。 | **严禁编码任何卡片稀有度信息（F7）**；手机单屏安静解密氛围。 |
| | **`800 ms` 审题门禁解锁** | 静音边界 | **`0 ms`（默认静音）** | 默认**完全静音**（仅凭视觉细线平滑完成）；避免节拍解锁“嘀”声诱发速点焦虑。 | 守住防盲点节拍（Zagal, 2013）而不引入倒计时压迫。 |
| | **答对（信息性胜任回报）** | 耳标 | `180 ms`<br>`-15 dBFS` | 清澈信息确认音（`sine` + 柔 `triangle`, `LP 2800 Hz`）：常规答对 **`D5 (587.33) → F#5 (739.99 Hz)`**（间隔 `45 ms`）；线索 1 秒答/全对加收尾 **`A5 (880.00 Hz)`**（间隔 `42 ms`）。 | 提升 PENS 胜任感（Deci et al., 1999），响度与谐波密度严守低于 `NEW SR+`。 |
| | **答错（温和低饱和档案翻页）** | 听觉图标 | `120 ms`<br>`-20 dBFS` | 暖棉纸翻页 `BP(920→520 Hz, Q=1.2, 95 ms, -20 dBFS)` + 极柔和木质纯正弦缓降大二度 **`E4 (329.63) → D4 (293.66 Hz)`**（间隔 `65 ms`, `LP 950 Hz`, `-20 dBFS`，与 `01` 精确统一）。 | **绝对禁止锯齿波蜂鸣/增四度/低频“嘟嘟”羞辱报错音**；保护 Kang (2009) 好奇心转化。 |
| | **一键「★ 加心愿目标」** | 混合微标 | `95 ms`<br>`-21 dBFS` | 铅笔轻标微点 `BP(2200 Hz, Q=3.5, 18 ms, -22 dBFS)` + 清透单泛音 **`A5 (880.00 Hz)`**（`sine`, 衰 `95 ms`, `-21 dBFS`）。 | 低打扰、高确立感。 |
| **`S7` 终极技能 Ult** | **Ult 满 `100%` 充能提示**<br>（若在 `CLIMAX_HOLD` 达满，自动延后 `+320 ms` 防掩蔽翻卡和弦） | 原创耳标 | `340 ms`<br>`-13 dBFS` | **100% 原创零暴雪侵权合成**（取“电容满载→昂扬纯五度定音”的通用声学原型）：<br>· **段 1 (`0–110 ms` 能量汇聚)**：`triangle` 经 `LP(1200→3200 Hz)` 上滑 `D4 (293.66) → D5 (587.33 Hz)`（`-18 dBFS`）；<br>· **段 2 (`105–340 ms` 昂扬结晶定音)**：开放纯五度 + 八度 **`D5 (587.33) + A5 (880.00) + D6 (1174.66 Hz)`**，双路微失谐 `±3 cents` 增宽，起 `4 ms` / 衰 `220 ms`，湿 send `18%`。 | 昂扬辨识度拉满但绝非暴雪语音/原旋律采样；`+320 ms` 错峰护航 `UR` 峰值体验。 |
| | **释放 `Q` 进明牌 3 选 1 选秀** | 混合展开 | `420 ms`<br>`-14 dBFS` | · **释放气推 (`0–85 ms`)**：白噪 `BP(600→2800 Hz, Q=1.4, -16 dBFS)` + 紧凑动能低脉冲 `sine 145→68 Hz`（`65 ms, -15 dBFS`）；<br>· **三卡明牌扇开 (`90 / 155 / 220 ms`)**：3 记厚卡纸轻弹 `BP(1100 / 1320 / 1560 Hz, Q=1.6, 35 ms, -18 dBFS)` + 同步铺底上行大三和弦 **`A4 (440.00) → D5 (587.33) → F#5 (739.99 Hz)`**（`LP 2600 Hz`, `-17 dBFS`, 尾 `200 ms`）；<br>· **「暂缓选择」关闭**：极轻归档折纸（`65 ms, -24 dBFS`），确认 `pendingUltDraft` 安全留存。 | 与全正面明牌 Set-Fit 展开节奏锁相；绝不播任何盲选落空惩罚音。 |
| **`S8` 收官与章节卡** | **黄金收官展台 / 22 包三域揭秘 / 60·120 包章节卡** | Tier 0 静谧 | `0–90 ms`<br>`≤ -23 dBFS` | · **黄金收官**：默认 **0 新音效**，令 `SUMMARY` 尾韵自然沉入静谧展厅（主动切入时仅附 `90 ms` 纸垫落位 `BP 520→340 Hz, -25 dBFS`）；<br>· **22/60/120 包章节研究卡**：单一策展画册翻页声 `BP(750→1100 Hz, Q=1.1, 75 ms, -23 dBFS)`；<br>· **「继续下一章」与「带着高光满意收手」**：**100% 相同中性 UI 轻点音**。 | 严禁空包哀乐、倒计时滴答、催促提示音，以及对“继续/收手”双按钮施加不对称听觉诱导。 |

---

## 五、`M12` `CLIMAX_HOLD` 3D 把玩与全息折射的静谧声场边界

在 `CLIMAX_HOLD` 独占舞台阶段（桌面指针 `rAF` 阻尼 `±8°` + `220%` `translate3d` `2.2×` 箔光；移动 `1100 ms` 自动对光缓扫 + 单指 `±6°` 把玩），存在一个经典声学边界决策：**此阶段应保持纯混响尾韵自然静默，还是为全息折射叠加极低响度微弱金属丝音？**

### 5.1 心理学与声学工程利弊论证

1. **生态声学一致性（事实 + 推理，Gaver, 1993）**：在真实物理世界中，手腕微倾实体全息卡观察光学折射**不产生摩擦声**；仅当手指擦过卡面才产生声波。桌面端鼠标无接触悬停若伴随持续高频丝音，易触发“电子合成器电流噪音”的不协调感，削弱本项目的瑞士建筑稿纸拟物真实度。
2. **高潮后品味反差与 `M13` 钢印动态余量（推理，Huron, 2006; Kao, 2020）**：`UR`/`NEW SSR` 刚刚释放完 Tier 3–4 峰值和弦，大脑进入 Huron ITPRA 理论的 **Appraisal（回味评估）期**。让混响尾韵（对接报告 `03` 裁定的主总线 RT60，推荐 `1.15 s` 指数阻尼）自然沉降为**洁净静谧声场**，既符合 Kao (2020) 波浪式 Juice 留白原则，又为玩家随后点击 `M13`「贴个人印记」时那一记清脆的 `125 ms` 钢印声腾出极致信噪比。
3. **长局高频耳疲与移动端能耗风险（事实）**：金属折射丝音能量必然落在 `3–7 kHz` 敏感区；桌面玩家在 `CLIMAX_HOLD` 细读六维与考据评语（常持续 `5–20 s`）时，若光标轻微晃动持续触发高频噪底，极易诱发耳疲与主动静音（拉高 `audio_mute_rate`）。
4. **反方合理收益**：在移动端单指滑动把玩（手确实贴在屏上）或 `UR` 首次 `1100 ms` 自动对光缓扫瞬间，一声极短极轻的光学空气微光确能强化“殿堂黑曜棱镜”的魔法稀缺仪式感。

### 5.2 面向用户拍板的三方案对比矩阵（供 `05` 综合简报决策）

| 候选方案 | 具体声学行为 | 心理学优势 | 风险与代价 | 推荐结论 |
|---|---|---|---|---|
| **方案 A（推荐）**：纯混响自然静默 | `M12` 把玩全程 **0 新增连续节点**，仅允许 `M09/M10` 终态和弦的混响尾韵自然衰减至静音；静态留白承接 `M13` 钢印。 | 100% 生态真实；Appraisal 回味反差最大；零高频疲劳；零 `rAF` 音频开销；与方向二 §3.6 `M12` 原注完美一致。 | 移动端单指扫动棱镜时纯靠视觉 `2.2×` 镜面滑移表达光泽，无听觉附着。 | **首选默认锁定** |
| **方案 B（折中备选）**：仅 `UR` 移动首扫单次轻拂 + 后续全静默 | 仅对 **`UR`** 在移动 `1100 ms` 自动对光缓扫（`300–900 ms` 窗，避开终态和弦起音）叠 1 次极轻高通空气丝光（`BP 4200→5800 Hz, Q=3.5, -30 dBFS`, `450 ms` 缓起缓落）；所有主动拖倾与非 UR 全静默。 | 给全库最稀缺的 `0.35%` UR 增加 1 次“棱镜开窗”轻呼吸感，且单次有限时长彻底杜绝悬停耳疲。 | 增加 1 条特例条件与 `~120 B` 代码；若混响未退净可能几乎被掩蔽。 | 次选（若用户偏爱 UR 额外魔法感） |
| **方案 C（不推荐）**：全高稀有实时倾角丝音 | `SSR/UR` 指针/单指倾转速度实时驱动 `-32 ~ -28 dBFS` 金属微音（`BP 3.5–6.2 kHz`）。 | 连续视听耦合最强，初见科技感强。 | 违背物理卡生态直觉；桌面阅读期光标微晃导致耳疲；触发 `>12包/30s` 衰减时需额外旁路逻辑。 | 不推荐 |

---

## 六、`M01–M16` 全站音画锁相、减动效与移动触觉代偿终极总表

### 6.1 移动触觉反馈（`navigator.vibrate`）平台实况与 iOS 声学代偿策略

- **平台核实事实**：
  - **Android Chrome / Firefox**：支持 W3C Vibration API `navigator.vibrate()`（须在用户手势激活后调用，受系统触感开关约束）。
  - **iOS / iPadOS Safari（含 iOS 上全部 Chrome/Firefox/Edge，强制 WebKit 内核）与 macOS Safari**：**完全不支持 `navigator.vibrate`**（WebKit 官方标准立场明确反对，`'vibrate' in navigator === false`，调用须先能力检测并静默降级）。
- **Android 极简克制震动词表**（仅非减动效且未关触感时启用；**`M06` 重复账本与 `S5` 答错严禁震动**防软 LDW/羞辱）：
  - `M02` 首次向上跨过 `15%` 阻尼起跑线：`navigator.vibrate(6)`（单次 `6 ms` 边界微触，绝不在拖撕全程连震）；
  - `M04` 破封瞬间：`navigator.vibrate(12)`（精确对齐方向二 `M04` `12 ms` 契约）；
  - `M11` 18% 诚实过载裂变（非硬保底 `350 ms`）：`navigator.vibrate([10, 35, 18])`；
  - `M13` 钢印落章（`125 ms`）：`navigator.vibrate(10)`；
  - `M14` 火漆封印（`280 ms`）：`navigator.vibrate(18)`。
- **iOS Safari 无马达跨模态声学代偿（依据 Hoggan, Brewster, & Johnston, 2008, *CHI '08*, pp. 1573–1582；Tajadura-Jiménez et al., 2015；Zampini & Spence, 2004）**：
  - 当检测到 `isTouchPrimary && !supportsVibrate && !muted`（精准锁定 iPhone/iPad 有声会话）：
    1. **极干近场定位**：`M01/M02/M04/M13` 混响湿声发送压至 `0–3%`，令干脆瞬态在感知上贴近指尖玻璃接触点；
    2. **微瞬态与机身可听二次谐波 `+1.5–2.0 dB` 补偿**：仅针对物理接触冲击层（`M01` 触箔、`M04` `18 ms` 气爆与 `380→116 Hz` 谐波、`M13` 钢印脆击、`M14` `256→96 Hz` 蜡印二次谐波，绝不整体拉高旋律响度导致耳疲），借 iPhone 微型扬声器在中高频与 `150–350 Hz` 耦合的细微机身振感代偿缺失的 Taptic Engine。
- **双静音态（静音 + 无震动）**：方向二已确保 `M01` `0.992` 压陷、`M02` $p_{\text{vis}}(u)$ 视觉阻尼、`M04` `5px` 后坐、`M13` `1px` 下沉独立传达完整状态；遥测忠实记录 `ctx.audio` 供 `Exp 1`/`Exp 4` 分层。

### 6.2 `M01–M16` 全站可直接编码音画锁相与减动效对照总表

> **符号说明**：调度类 `I/II/III` 见 §1.3；`prefers-reduced-motion: reduce` 下的触发偏移专为对齐方向二 `DIRECTION2_DESIGN_SPEC.md` §3.6 减动效缩短后的纯 `opacity`/色温显影时长，**彻底消除“视觉已淡完、孤立延迟音效才响”的穿帮**（尤其 `M05/M07/M09/M11/M13/M14`）。

| # | 表面 / 动作 | 调度类 | 标准视觉总长与关键帧 | 标准音频精确触发锚点与材质/模块 | `prefers-reduced-motion + 有声` 精确视觉与音频协同偏移 | Android 震动 / iOS 声学代偿 |
|---|---|---|---|---|---|---|
| **M01** | `S1` 触箔微触 | Class I | `≤50 ms`（`0–16 ms` 压陷） | **`0 ms`**：钛箔微触（`32 ms`，指压+`3.1 kHz` 箔折） | 视：零缩放 `60 ms` 边亮<br>音：**`0 ms` 相同微触（`32 ms`）** | And: `0` / iOS: 瞬态 `+1.5 dB` 极干 |
| **M02** | `S1` 分段阻尼拖撕 | Class I | 实时 $p_{\text{vis}}(u)$ 三段 | 实时颗粒（`1.4→4.8 kHz`, `Q 2.2→4.8`, `Δt 36–50 ms` 基准 `42 ms`）+ `15–30%` 张力微底噪 | 视：线性 `scaleX` 无折痕晃动<br>音：**保留 $u,v$ 摩擦；`pan` 锁 `0`，`Q` 封顶 `3.6`** | And: 跨 `15%` 触发 `6 ms` / iOS: 极干近场 |
| **M03** | `S1` 取消 vs 回皱 | Class I | `<15%` `110 ms` / `15–29.9%` `210 ms` | `<15%` **严格静音**；`15–29.9%` **`0 ms`** 下行双波回皱（`150 ms`） | 视：`100 ms` 静默复位<br>音：`<15%` 静音；`15–29.9%` **`0 ms` 压缩单波柔和落位（`90 ms ≤ 100 ms`）** | 无震动（禁报错感） |
| **M04** | `S1` 锁定破封爆点 | Class I | `220 ms`（`0–18 ms` 裂口→飞脱→后坐） | **`0 ms`**：`18 ms` 高频脆爆 + `70 ms` 真空弹爆 + `110 ms` 气尾（`≤220 ms`） | 视：`140 ms` 暖白框淡出<br>音：**`0 ms` `18 ms` 脆爆 + `60 ms` 紧凑弹爆（去飞脱气尾，`≤90 ms < 140 ms`）** | And: **`12 ms`** / iOS: 气爆与 `380→116 Hz` `+2.0 dB` |
| **M05** | `S1` 快捷/连拆撕封 | Class II | `180 ms`（`0–100` 划穿→`100–180` 飞脱） | **`0 ms / 42 ms`** 2 粒速划白噪 → **`100 ms`** 压缩 `18 ms` 气爆（`175 ms` 毕） | 视：`120 ms` 填充+单次暖白轻闪<br>音：**`0 ms` 1 粒轻划 → `60 ms` 压缩气爆（`118 ms ≤ 120 ms`）** | And: `100 ms` 处 `8 ms`（连拆仅首包） / iOS: `+1.5 dB` |
| **M06** | `S2` 全重复 N/R 坍缩 | Class III | `120+180 ms`（`120 ms` 3 行错峰落位） | **`120 ms`**：暖稿纸归档滑入 + 低沉落台（`≤550 Hz`, `-22~-18 dBFS`, 反软 LDW） | 视：`120 ms` 淡出 + `160 ms` 交叉淡入<br>音：**`120 ms` 相同哑光纸归档声（`255 ms ≤ 280 ms`）** | **严禁震动**（反软 LDW 双隔离） |
| **M07** | `S2` 蓄力与静默反差 | Class II*（配对截断） | 品味 `220/340/680/1150/1650`；静默 **`SR 80 / SSR 110 / UR 150 ms`**；极速 `120/0`（保护 `NEW SSR 650/80`、`UR 950/110`） | `0 ms` Riser 升调（SSR/UR 叠 `55 Hz` 心跳，见 `01`/`03`）→ 末段 `duration-silence` 成对预补偿骤降 `-60 dB`，**精确保持 `80/110/150 ms` 静默** | 视：锁定 **`120 ms / 0 ms`** 纯暖光聚拢<br>音：**跳过长 Riser、心跳与静默真空！仅播 `100 ms` 中性柔光短微升（`-24 dBFS`），`120 ms` 无缝入场** | 无震动（护静默真空） |
| **M08** | `S2` 匿名卡背微光 | Class I | 延迟 `120 ms` + `320 ms` 淡入 | **`120 ms`**：极轻低响度音色微光提示（归 `01` 定音色；**`enterRevealing()` 严禁播整批和弦 F2**） | 视：零倾角 `240 ms` 静态边光+角标<br>音：**`120 ms` 静态无颤音微光提示** | 无震动 |
| **M09** | `S2` 常规 N/R/SR 翻面 | Class III | `260 ms`（`0–130` 翻背→`130` 过零→`260` 落位） | `0–130 ms` 重磅纸气动微掠 → **`130 ms`** 过零落纸声 + 同帧播 `01` 单卡稀有度和弦 | 视：`180 ms` 原地交叉淡入（无 3D 翻背）<br>音：**锚点前移至 `0 ms`！去 `130 ms` 气动掠声，于淡入首帧直触发落纸+单卡和弦** | 无震动 |
| **M10** | `S2` SSR/UR 电竞慢推 | Class III | 品味 `800 ms`（`0/280/560`）；极速保护 `480 ms`（`0/240`） | 品味：**`0 ms` 时代底音 → `280 ms` 英雄跃升 → `560 ms` 终态和弦**；<br>保护：**`0 ms` 线索起音 → `240 ms` 终态和弦**（和声归 `01`） | 视：纯 `opacity` 分步显影 或 `240 ms` 全彩淡入<br>音：**分步态保留 `0/280/560`（或 `0/240`）并去箔刃立体声扫频；`240 ms` 全淡入态直坍缩为 `0 ms` 终态和弦** | And: 终态 `UR` 可选 `15 ms` / iOS: 正常混响全开 |
| **M11** | `S2` 18% 诚实过载逆转 | Class III | `350+240 ms`（`0–350` 紫框微颤→`350` 裂纹透金/虹） | **`0 ms`** SR 轻蓄 → **`350 ms`** 裂变脆响 + 真实金/虹和弦；**硬保底 $P=1$ 强制禁播（F6）** | 视：`260 ms` 无颤抖紫→金/虹色温渐显<br>音：**锚点前移至 `140 ms`！以平滑和声转调绽放替代突兀裂纹脆响（硬保底仍禁播）** | And: `350 ms` `[10,35,18]`（减动效关） |
| **M12** | `S3` `CLIMAX_HOLD` 把玩 | — | 桌面 `±8°` / 移动 `1100 ms` 首扫 + `±6°` | **推荐方案 A：纯混响尾韵自然静默**（见 §5 方案 A/B/C 拍板矩阵） | 视：锁死 `0°` 静态最佳全息<br>音：**强制纯静默衰减** | 无震动 |
| **M13** | `S3` 1 秒神圣化钢印 | Class III | `240 ms`（`0–130` 压实 `-6°→-3°`） | **`125 ms`**：钢印脆击 + 非谐钢三模态 + `1px` 卡台顿挫 + `+65 ms` 回弹轻扣 | 视：`180 ms` 原地油墨淡入<br>音：**锚点前移至 `30 ms`！去硬砸感（`-3 dB`），精准咬合显影起段** | And: **`10 ms`** / iOS: 钢印瞬态 `+1.5 dB` 极干 |
| **M14** | `S7` 微集合火漆封印 | Class III | `520 ms`（`0–160` 蜡晕→`160–290` `-8°→-5°` 落印→长评） | `0–150 ms` 极轻蜡晕 → **`280 ms`** 黏弹性低沉压实 + 黄铜五度温润尾韵 | 视：`240 ms` 火漆与长评原地淡入<br>音：**锚点前移至 `40 ms`！省去 `0–160 ms` 滴蜡前导，避免 `280 ms` 落于视觉结束后穿帮** | And: **`18 ms`** / iOS: `256 Hz` 二次谐波 `+2.0 dB` |
| **M15** | `S7` 5v5 梦之队级联 | Class II | 5 卡 `95 ms` 步进 + 羁绊 `110 ms` 步进，总长 `≤980 ms` | **等时序列锁定 `k×95 ms` 与 `520+m×110 ms`**，五声音阶递增封顶 `+7` 半音（旋律归 `01`） | 视：零跳跃，保留 `95 ms` 静态暖橙边点亮<br>音：**保留相同 `95/110 ms` 序列，`pan` 锁 `0`** | 无震动 |
| **M16** | `S4` 隐钟晶格 & 货架 | Class I | CDR `480 ms` / 货架 `445 ms` / 冲刺 `≤5000 ms` | CDR `0 ms` 上行四度微跃；满券 `0 ms` 清脆五度铃；留门锁 `0 ms` 铆钉轻扣；休整池 `0 ms` 暖纸拆包 | 视：静态 `scaleX` + `160 ms` 亮边<br>音：**相同微标音，锁相 `0 ms` 状态切换，去斜纹循环音（本即无循环音）** | And: 留门锁 `6 ms` / iOS: 铆钉瞬态 `+1.5 dB` |

---

## 七、已核验参考文献与证据强度分级

> 全部文献与技术标准均于本研究周期内经独立检索核实作者、年份、刊物与核心结论，无任何二手杜撰。

| 证据层级 | 完整引用（已核验） | 核心实证结论与本文调用处 |
|---|---|---|
| **国际标准** | ITU-R Recommendation BT.1359-1 (1998). *Relative timing of sound and vision for broadcasting*. International Telecommunication Union. | 音画可察觉窗 `+45 ms`（声早）至 `-125 ms`（声晚），可接受窗 `+90 ms` 至 `-185 ms`（§1.1、§1.4 蓝牙底线）。 |
| **Web 标准** | W3C Web Audio API Specification, MDN Compatibility Data (2025 Baseline), & Blink `DynamicsCompressorKernel` (`0.006 s` pre-delay). `BaseAudioContext.currentTime`, `AudioContext.baseLatency`, `AudioContext.outputLatency`, Vibration API `navigator.vibrate`. | 128 帧渲染量子（`2.67/2.90 ms`）；`DynamicsCompressorNode` 固定 `6 ms` 内置 lookahead；`outputLatency` 于 Safari 18.4（2025-03）落地；WebKit 全系（含全部 iOS 浏览器）正式不支持 `navigator.vibrate`（§1.2、§1.4、§6.1）。 |
| **强实证共识** | Spence, C., & Squire, S. (2003). Multisensory integration: Maintaining the perception of synchrony. *Current Biology*, 13(13), R519–R521. | 多感官整合依赖可移动时间窗与时间腹语效应（§1.1）。 |
| **强实证共识** | Vroomen, J., & Keetels, M. (2010). Perception of intersensory synchrony: A tutorial review. *Attention, Perception, & Psychophysics*, 72(4), 871–884. | 非对称时间绑定窗、时间腹语与滞后重校准四大机制（§1.1）。 |
| **强实证共识** | Fujisaki, W., Shimojo, S., Kashino, M., & Nishida, S. (2004). Recalibration of audiovisual simultaneity. *Nature Neuroscience*, 7(7), 773–778. | 暴露于固定视听延迟后，主观同时点（PSS）于感觉层发生自适应偏移（§1.1、§1.4 蓝牙策略）。 |
| **强实证共识** | Stetson, C., Cui, X., Montague, P. R., & Eagleman, D. M. (2006). Motor-sensory recalibration leads to an illusory reversal of action and sensation. *Neuron*, 51(5), 651–659. | 运动—感觉因果意外超前引发因果倒置与 ACC/MFC 冲突激活（§1.1 严守 `≤+15 ms` 防抢跑红线）。 |
| **强实证共识** | Shams, L., Kamitani, Y., & Shimojo, S. (2000). Illusions: What you see is what you hear. *Nature*, 408(6814), 788. | 声致闪光错觉，证实听觉时间分辨率主导跨模态事件切割（§1.1）。 |
| **强实证共识** | Kaaresoja, T., Brewster, S. A., & Lantz, V. (2014). Towards the temporally perfect virtual button: Touch-feedback simultaneity and perceived quality in mobile touchscreen press interactions. *ACM Transactions on Applied Perception*, 11(2), Article 9, 1–25. | 触屏按钮主客观同步点（触觉 `~5 ms`、音频 `~19 ms`、视觉 `~32 ms`）与 `70–100 ms` 音频质量下滑阈（§1.1、§1.2）。 |
| **强实证共识** | Jousmäki, V., & Hari, R. (1998). Parchment-skin illusion: Sound-biased touch. *Current Biology*, 8(6), R190–R191. | 增强 `>2 kHz` 摩擦高频使皮肤触感趋干脆如羊皮纸，衰减则趋湿润柔软（§2.1、§2.2）。 |
| **强实证共识** | Guest, S., Catmur, C., Lloyd, D., & Spence, C. (2002). Audiotactile interactions in roughness perception. *Experimental Brain Research*, 146(2), 161–171. | 高频衰减降低砂纸主观粗糙度，且错觉强度依赖听触时间同步（§2.1）。 |
| **强实证共识** | Zampini, M., & Spence, C. (2004). The role of auditory cues in modulating the perceived crispness and staleness of potato chips. *Journal of Sensory Studies*, 19(5), 347–363. | 增强 `2–20 kHz` 或响度显著提升断裂声触发的主观脆度感知（§2.1、§2.2 `M04/M13`）。 |
| **强实证共识** | Haggard, P., Clark, S., & Kalogeras, J. (2002). Voluntary action and conscious awareness. *Nature Neuroscience*, 5(4), 382–385. | 意向绑定效应及 `250 / 450 / 650 ms` 窗口梯度，奠定主动拖撕 `≤50 ms` 具身代理感（§3.1）。 |
| **强实证共识** | Langer, E. J. (1975). The illusion of control. *Journal of Personality and Social Psychology*, 32(2), 311–328. | 主动操作与技能隐喻易诱发非理性控制错觉，确立撕包音色对掉率零偏导伦理红线（§3.1）。 |
| **条件依赖与边界** | Klatzky, R. L., Pai, D. K., & Krotkov, E. P. (2000). Perception of material from contact sounds. *Presence: Teleoperators and Virtual Environments*, 9(4), 399–410；对照 Giordano, B. L., & McAdams, S. (2006). Material identification of real impact sounds: Effects of size variation in steel, glass, wood, and plexiglass plates. *JASA*, 119(2), 1171–1181. | 撞击阻尼与时长可近乎完美区分硬弹性 vs 高阻尼材质大类，但类内辨识受尺寸与频谱影响，须依赖视-听-动协同（§2.1、§2.2）。 |
| **实证与框架** | DiFranco, D. E., Beauregard, G. L., & Srinivasan, M. A. (1997). The effect of auditory cues on the haptic perception of stiffness in virtual environments. *Proc. ASME DSC (IMECE)*；Avanzini, F., & Crosato, S. (2006). Haptic-auditory rendering and perception of contact stiffness. *HAID (LNCS 4129)*, pp. 24–35. | 同步听觉接触特征可系统性改变虚拟界面主观刚度与阻力知觉（§3.1）。 |
| **实证与框架** | van den Doel, K., Kry, P. G., & Pai, D. K. (2001). FoleyAutomatic: Physically-based sound effects for interactive simulation and animation. *SIGGRAPH '01*, pp. 537–544；Franinović, K., & Serafin, S. (Eds.). (2013). *Sonic Interaction Design*. MIT Press. | 速度/接触力驱动的实时程序化摩擦与碰撞模态合成理论基础（§3.1、§3.2）。 |
| **实证与框架** | Tajadura-Jiménez, A., Liu, B., Bianchi-Berthouze, N., & Bevilacqua, F. (2014). Using sound in multi-touch interfaces to change materiality and touch behavior. *NordiCHI '14*；Tajadura-Jiménez, A. et al. (2015). Sonification of virtual and real surface tapping. *IEEE MultiMedia*, 22(1), 48–57. | 多点触控实时声音反馈可同时重塑材质硬度知觉与用户指尖施力动力学（§2.1、§6.1）。 |
| **实证与框架** | Hoggan, E., Brewster, S. A., & Johnston, J. (2008). Investigating the effectiveness of tactile feedback for mobile touchscreens. *CHI '08*, pp. 1573–1582. | 触屏触觉与非语音听觉反馈的互补机制，支撑 iOS 无震动时的极干近场瞬态声学代偿（§6.1）。 |
| **实证与框架** | Gaver, W. W. (1986). Auditory icons: Using sound in computer interfaces. *Human-Computer Interaction*, 2(2), 167–177；Gaver, W. W. (1993). What in the world do we hear? An ecological approach to auditory event perception. *Ecological Psychology*, 5(1), 1–29. | 生态日常听觉与听觉图标设计基石（§4.1、§5.1）。 |
| **实证与框架** | Blattner, M. M., Sumikawa, D. A., & Greenberg, R. M. (1989). Earcons and icons: Their structure and common design principles. *Human-Computer Interaction*, 4(1), 11–44；Brewster, S. A., Wright, P. C., & Edwards, A. D. N. (1993). An evaluation of earcons for use in auditory human-computer interfaces. *INTERCHI '93*, pp. 222–227. | 层次化音色家族耳标构建原则与非音乐用户高可懂度指南（§4.1）。 |
