# OW Cards 方向三专项报告 04：现役音频代码取证、跨界声学标杆与零外链 Web Audio DSP 工程架构

> **报告角色**：OW Cards 方向三（声学心理学与程序化 Web Audio 混音）第 4 份专项研究报告  
> **上游契约**：[`DIRECTION1_DESIGN_SPEC.md`](../dir1-interaction/DIRECTION1_DESIGN_SPEC.md)（§2、`F2/F6/F10`、§4.2）、[`DIRECTION2_DESIGN_SPEC.md`](../dir2-visual/DIRECTION2_DESIGN_SPEC.md)（§3.6 `M01–M16`、§4.1–§4.2）、[`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（§2.3、§5.1–§5.2）、[`apps/web/public/_headers`](../../../apps/web/public/_headers)  
> **审计基线**：只读实测 `apps/web/src/`、`packages/core/src/` 与现役构建产物 `apps/web/dist/client/`（零源码改动，100% 真实行号与 Brotli-11 实测字节）

---

## 核心结论摘要（Executive Summary）

1. **现役代码全链路声学取证结论**：共定位 **23 项真实声学违约、DSP 隐患与功能缺口（8 P0 / 9 P1 / 6 P2）**。其中最致命的工程与心理学问题包括：① `store.svelte.ts:638` 在 `enterRevealing()` 提前剧透最高稀有度和弦（违反 F2）；② `store.svelte.ts:675` 对重复 `R` 卡播放上升纯五度 `D4→A4` 构成软 LDW（违反 F10/`M06`）；③ **`audio.ts:48-54` + `store.svelte.ts:348, 710, 1179, 1196` 致命全站哑音 Bug**：切页离开、按 `S` 跳过或导入/重置存档仅调用 `this.effects.dispose()` 而不 `reset()`，令 `ac.signal.aborted` 持久挂死，随后全站二级页与微循环（`selectPack/UltDraft/ScoutingBlitz/Supply/Craft/Roster` 共 10 处）传入 `this.effects` 时被 `trackAudio()` 立即 `stopNode()` 掐死，直到下次撕包才复活；④ `audio.ts:171-175` 将全总线强行串入压缩器**之后**的 `1.4s` 无滤波白噪混响，既制造低频泥泞与前向掩蔽，又导致 `M07` 静默反差期混响尾音穿透（实际仅跌至 `-45.1/-49.5 dB`）且峰值绕过压缩器；⑤ `audio.ts:12,48-54,443-446` 缺少 `onended` 摘除与中间节点 `disconnect()` 造成泄漏，且 `stopNode()`（`audio.ts:56-70`）直接同步 `stop()` 产生切页/跳过爆音；⑥ `audio.ts:203` 漏判 Safari `"interrupted"` 态、`store.svelte.ts:300-306` 切后台未挂起 `AudioContext`、`store.svelte.ts:1195-1206` 重置存档未同步取消静音；⑦ `reducedMotion` 下 UR 蓄力缩短至 `120ms` 时 `playAnticipationRiser` 仍发出 3 拍心跳溢出至 `218.6ms` 与揭晓撞车，且 `55→38Hz` 纯正弦心跳在手机外放几乎完全不可闻。
2. **硬 CSP (`worker-src 'none'`) 裁定**：核实 `apps/web/public/_headers:16` 锁死 `script-src 'self'`（禁 `blob:`）与 `worker-src 'none'`。**硬性禁用 `AudioWorklet` 与已废弃的 `ScriptProcessorNode`**；`SafeAudioEngine v2` 100% 基于原生 C++/SIMD Web Audio 节点图构建，升级为 **4 子总线并行干湿发送（Aux Send，对齐报告 `03` 裁定的采样率无关双频段指数阻尼 `RT60_low = 1.15s / RT60_high = 0.55s`、`1.20s` IR、`convolver.normalize = false` + 卷积后级 `ReverbReturnDuck`）+ 分层高频防疲劳架式滤波（`>4kHz -3 dB`，仅 `smartSuspenseProtect` 下旁路 Tier 3–4 `NEW SSR/UR`）+ `30Hz` 次声高通 + 混响前置压缩（`-12 dB / 3.5:1`）+ 奇数点 $C^1$ 软限幅 `WaveShaper`（`|x|≤0.75` 线性、硬顶 `0.89125 = -1.0 dBFS`）+ `≤16` 声部抢占池 + 开包/常驻信号解耦与 `AbortSignal` `10ms` 无爆音中止**。
3. **首屏 JS 体积实测与 `≤65 KB br` 分片方案**：实测现役 `index-DS8IT0fp.js` 为 **`57.30 KB br`**（`58,674 B`），其中 `audio.ts` 仅占边际贡献 **`1.87 KB br`**（`1,914 B`）。叠加方向二 `≤+3.20 KB br` 后，方向一+方向三剩余首屏硬空间为 `4.50 KB br`。通过 **Core（`audio-core.ts`，首屏边际净增量严格 `≤ +1.65 KB br`）+ 双懒加载配方模块（`audio-reveal.ts` `~0.85 KB br` 随 `PackRevealAndLoops.svelte` 预加载、`audio-meta.ts` `~0.65 KB br` 随 `BinderView`/`SupplyView` 加载）**，首屏 JS 稳控在 **`≤ 62.15 KB br`**，仍余 **`≥ 2.85 KB br`** 安全缓冲。
4. **零人耳依赖自动化门禁**：设计「Vitest `MockAudioContext` 协议断言（`<300ms`）」+「Playwright Chromium `OfflineAudioContext` 真 PCM 波形/削波/静默深坑/频谱重心门禁（`<2s`）」+「CSP/体积静态扫描」三层 CI 门禁。

---

## 一、现役代码全链路声学审计（精确到 `file:line`）

### 1.1 `apps/web/src/lib/audio.ts` 底层 DSP 与生命周期逐行解剖

现役 [`apps/web/src/lib/audio.ts`](../../../apps/web/src/lib/audio.ts) 共 `470` 行（源码 `14,658 B`，编译至入口包后 `6,781 B` 原始压缩 JS / `1,914 B` 边际 Brotli），包含 `EffectController`（`L8-L99`）与 `SafeAudioEngine`（`L110-L470`）。全量代码取证发现 **6 大底层工程缺陷**：

#### （1）节点图拓扑与混响算法缺陷（`audio.ts:152-237`）
- **现役链路**：`[foilBus(0.55), riserBus(0.50), impactBus(0.85), uiBus(0.45)] → DynamicsCompressor (-14 dBFS, knee 12, ratio 4, attack 5ms, release 140ms) → 并联 { dryGain(0.88), Convolver(1.4s IR) → wetGain(0.16) } → masterGain(0.72) → destination`（`audio.ts:152-192`）。
- **缺陷 1（无分总线干湿发送）**：`foilBus`（每 42ms 触发的宽带撕纸白噪）与 `uiBus`（高频点击）被迫以 16% 湿比灌入 `1.4s` 立体声卷积混响（`audio.ts:171-175`），在连抽与 `×5` 连拆中造成显著**低频浑浊（Mud）**与**前向掩蔽（Forward Masking）**。
- **缺陷 2（混响置于压缩器之后 + 无峰值保护）**：`ConvolverNode` 默认 `normalize = true`，其卷积输出叠加 `dryGain(0.88) + wetGain(0.16)` 时**完全绕过了前级 `DynamicsCompressor`**（`audio.ts:171-176`），多音色并响（如 7 声部 UR 锯齿波和弦）存在数字削波（`|sample| > 1.0`）风险。
- **缺陷 3（IR 生成算法粗糙且参数漂移）**：
  - `audio.ts:164` 写死 `1.4s`（`decay = 2.8`），与 `ARCHITECTURE_PLAN.md:95` 的 `1.6s` 存在文档-代码漂移；
  - `createImpulseResponse`（`audio.ts:222-237`）采用多项式衰减 `(1 - i / length)^2.8 * 0.4`（`L232-L233`）乘以**无滤波全频白噪**，且**预延迟为 `0ms`**、无高频空气阻尼（`>4kHz` 尖锐尾音残留）与 `200Hz` 湿声高通切泥，导致 `55Hz` 心跳与 `180→62Hz` 破封低频全数进入混响淤积。
- **缺陷 4（静默反差被混响穿透且实际跌落不足 `-60 dB`）**：`playAnticipationRiser`（`audio.ts:388`）在 `activeSec` 后用 `15ms` 淡出至 `0.001`——既吃掉了 `80ms` SR 静默窗的前 `15ms`，且相对于峰值 `0.18`（SR）和 `0.30`（UR），`0.001` 的真实相对衰减仅分别为 **$20\log_{10}(0.001/0.18) = -45.1\text{ dB}$** 与 **$20\log_{10}(0.001/0.30) = -49.5\text{ dB}$**（不足标注的 `-60 dB`）；更致命的是，压缩器后级的 `1.4s` 混响尾音在静默窗内持续响鸣，彻底瓦解了 Huron ITPRA 对比效价。

#### （2）咔嗒声 / 爆音（Click/Pop）安全漏洞（`audio.ts:56-70, 125-129, 250, 311, 325`）
- **零时间硬阶跃起音（Step Attack Click）**：
  - `playUiTick`（`audio.ts:250`）：`gain.gain.setValueAtTime(0.18, now)`，`0 → 0.18` 瞬时跃变产生高频寄生咔嗒声；
  - `playTearSnap`（`audio.ts:311, 325`）：噪声支路 `0 → 0.50`、低频正弦 `thump` 支路 `0 → 0.28` 双双硬跳起音。
- **中止爆音（Abrupt Stop Click）**：`EffectController.stopNode`（`audio.ts:56-70`）直接调用 `sched.stop()`（`L60`）后立刻 `disconnect()`（`L66`），**未对下游 `GainNode` 执行 `5–15ms` 微淡出**。每当用户按 `S` 跳过（`store.svelte.ts:710`）、切换 Tab 离场（`store.svelte.ts:348`）或连续开包触发 `effects.reset()`（`store.svelte.ts:434, 463`），正在发声的锯齿波/正弦波被齐根斩断，在耳机中产生明显爆音。
- **静音开关参数叠加**：`setMuted`（`audio.ts:125-129`）直接追加 `setTargetAtTime` 而未先执行 `cancelAndHold`；且静音后仅将增益压至 `0.0001`，**从未挂起 `AudioContext`**，静音状态下 `ConvolverNode` 仍持续在音频线程空转耗电。

#### （3）节点 `onended` 断连、内存泄漏与 `EffectController.dispose()` 持久哑音致命缺陷（`audio.ts:12, 48-54, 240-469`、`store.svelte.ts:348, 710, 1179, 1196`）
- **致命 Bug（`dispose()` 未 `reset()` 掐死全站二级页与微循环音频）**：`audio.ts:48-54` 的 `trackAudio(node)` 会在 `this.ac.signal.aborted === true` 时立即执行 `this.stopNode(node)` 杀死新节点。实查 `store.svelte.ts` 发现 `leavePackStageIfNeeded()`（`L348`）、`skipReveal()`（`L710`）、`importSaveJson()`（`L1179`）与 `resetLocalSave()`（`L1196`）全部只调用了 `this.effects.dispose()` 而**未调用 `reset()`**，导致全局唯一 `this.effects` 长期停留在 `aborted === true` 死态！此后玩家在 `/supply`、`/binder`、`SUMMARY` 或 `IDLE` 触发的 10 处调用（`selectPack:421`、`startUltDraft:787`、`claimUltDraft:813`、`startScoutingBlitz:835`、`finishScoutingBlitz:855`、`pickSupply:891`、`refreshSupply:915`、`craft:932`、`redeemVoucher:967`、`setRosterSlot:1002`）因全部复用该 `this.effects`，新创建的振荡器会被 `trackAudio()` **在发声前当场掐死**，全站进入静默假死状态，直至下一次撕包调用 `this.effects.reset()`（`L434, 463`）才恢复。
- **泄漏链 1（`EffectController.audioNodes` 只增不减）**：`trackAudio(node)`（`audio.ts:48-54`）把每个 `OscillatorNode`/`AudioBufferSourceNode` 塞入 `Set<AudioNode>`（`L12`），**却从未监听 `node.onended` 自动移出**。若玩家在 `/supply`、`/binder` 或卡包仓库反复点击，或反复拖撕回弹不提交（`L442`），数千个已播放完毕的源节点永久滞留于 `Set` 中，阻止 GC 回收。
- **泄漏链 2（中间节点孤儿挂载于常驻总线）**：`playRevealChord`（`audio.ts:443-446`）每次调用新建 `BiquadFilterNode (lp)` 直接连入常驻 `this.impactBus`（`L446`），**既不纳入 `EffectController` 也不在 `onended` 断连**；`playUiTick`（`L253`）、`playTearFriction`（`L287-289`）、`playTearSnap`（`L314-316, 328`）、`playAnticipationRiser`（`L390-392, 411`）同理。在源节点被 `audioNodes` 强引用期间，整条 `source → filter → gain → bus` 链条在音频图与 JS 堆中均无法释放。
- **无并发声部上限（Polyphony Unbounded）**：连按方向键切包或快速连翻卡片时无任何 Voice 上限或抢占机制。

#### （4）和声/频谱设计与移动端回放失配（`audio.ts:398-416, 429-440`）
- **五档和弦调性中心漂移**（`audio.ts:429-440`）：`N` 为 C4 (`261.63Hz`)、`R` 跳至 D 大调纯五度 (`293.66, 440.0Hz`)、`SR` 跳至 E 大七 (`329.63, 415.3, 493.88, 622.25Hz`)、`SSR/UR` 又跳回 C 大九 (`261.63Hz` 起)——缺乏统一调性锚点；且 `SSR/UR` 使用 5–7 个无失谐原始 `sawtooth` 叠加在静态 `3400/5600Hz` 低通下，高频谐波毛刺重、入耳式耳机易疲劳。
- **手机外放听不见 `55Hz` 心跳**（`audio.ts:398-416`）：`hb` 为纯正弦 `55Hz → 38Hz` 扫频。智能手机微型扬声器物理截止频率普遍在 `150–250Hz` 以上，无**缺失基频（Missing Fundamental）**二次/三次谐波补偿（`110Hz`/`165Hz`）时，移动端外放几乎完全丢失 SSR/UR 心跳压迫感。
- **减动效与极速态心跳溢出撞车**（`store.svelte.ts:528-551` + `audio.ts:398-415`）：当 `reducedMotion === true`（或极速态无保护抽到重复 SSR）时，`anticipationMs` 缩至 `120ms`、`silenceMs = 0`，但 `store.svelte.ts:546` 仍调用 `playAnticipationRiser(batch.maxRarity, 120, 0)`；UR 的第 3 拍心跳起始于 `now + 68.6ms`、结束于 **`now + 218.6ms`**，越过 `120ms` 揭晓切点整整 `98.6ms`，直接违背方向二 §4.1 条款 4「减动效锁定 `120ms/0ms`，跳过长 Riser 与静默真空」。

#### （5）浏览器与移动端音频生命周期缺陷（`audio.ts:140-210`、`store.svelte.ts:281-322, 1195-1206`）
| 生命周期场景 | 现役代码位置与行为 | 真实风险与兼容后果 |
|---|---|---|
| **iOS Safari `"interrupted"` 态** | `audio.ts:203-205` 仅判断 `this.ctx.state === "suspended"`，无 `statechange` 监听 | iOS 来电、Siri、锁屏、蓝牙/AirPods 切换会将 `AudioContext.state` 置为 WebKit 特有的 `"interrupted"`；用户返回页面后音频**永久静默死锁**。 |
| **首次用户手势冷启动延迟** | `PackStage.svelte:85-98` 与 `store.svelte.ts:425-437` (`beginTearDrag`) 未预解锁 `AudioContext`；直到 `pointerup → commitTear → playTearSnap`（`store.svelte.ts:486`）才首次 `new AudioCtx()` + 同步生成 `134,400` 点 IR + 异步 `resume()` | ① 首帧同步生成 IR 阻塞主线程 `10–25ms`；② `resume()` 未完成前 `playTearSnap` 已按 `currentTime = 0` 调度，导致**首包破封气爆吞音或失真**。 |
| **切后台/息屏 (`visibilitychange`)** | `store.svelte.ts:300-306` 仅触发 `storage.flush()` 与遥测上报，**未操作 `this.audio`** | 撕包中途切 App/锁屏，蓄力 Riser 与和弦在后台续播或卡死在音频缓冲区，切回瞬间爆出残留噪音。 |
| **iOS 硬件静音键 (`navigator.audioSession`)** | 全项目零检测 `navigator.audioSession` | iOS 17+ Safari 默认归类为 `"ambient"`（拨下静音键全站无声）；用户若显式点击顶栏「音效」按钮仍听不到声音，易误判 Bug。 |
| **重置存档静音状态脱节** | `store.svelte.ts:1182` 导入存档时调用了 `this.audio.setMuted(...)`，但 `resetLocalSave`（`store.svelte.ts:1195-1206`）重置 `committed` 后**遗漏调用 `this.audio.setMuted(false)`** | 静音状态下点击「重置存档」后，UI 按钮恢复显示「音效（已开）」，但引擎内部 `this.muted` 仍为 `true`，形成假开声状态。 |
| **销毁未释放硬件句柄** | `store.svelte.ts:312-322` (`destroy()`) 仅调用 `this.effects.dispose()`，未 `close()` `AudioContext` | 多次挂载/测试环境泄漏硬件 `AudioContext` 配额；此外 `PackRevealAndLoops.svelte:49` `answerBlitz` 使用裸 `setTimeout` 未托管于 `EffectController`，离场后仍可能触发 `finishScoutingBlitz` 音效（`store.svelte.ts:855`）。 |

---

### 1.2 现役全站音频触发调用链盘点与声学违约/缺口分级总表（P0 / P1 / P2）

现役 `apps/web/src/` 中全部音频调用均收口于 `store.svelte.ts`（共 **18 处**调用点：**15 处 `play*`** [`L421, 442, 486, 546, 638, 675, 787, 813, 835, 855, 891, 915, 932, 967, 1002`] + **3 处 `setMuted`** [`L255, 1037, 1182`]）。逐条对照方向一 §2/`F2`/`F6`/`F10`/§4.2 与方向二 §3.6 `M01–M16`/§4.1，输出完整违约与缺口清单：

| 编号 | 级别 | 违约/缺口项 | 现役精确位置 (`file:line`) | 违背的上游硬契约 | 工程修复目标 (`SafeAudioEngine v2`) |
|---|---|---|---|---|---|
| **A-01** | **P0** | **`enterRevealing()` 提前剧透整批最高稀有度和弦** | `store.svelte.ts:638` | Dir1 §2 **F2**、§4.2 #2；Dir2 §4.1 #2 | 彻底删除 `enterRevealing()` 内 `playRevealChord` 调用；完整稀有度和弦严格锁相单卡翻开瞬间（`M09 130ms` / `M10` 慢推终拍）。 |
| **A-02** | **P0** | **重复 N/R 卡播放上升五度/常规和弦（软 LDW 违约）** | `store.svelte.ts:675`、`audio.ts:430-431` | Dir1 §2 **F10**、§4.2 #4；Dir2 **M06** | `flipFocusCard` 校验 `rec.isNew` 且新增全重复 N/R `M06` 分支（`120ms` 触发低频温润哑光纸张归档声，零上升大调/硬币声）。 |
| **A-03** | **P0** | **18% 过载逆转音频剧透 + 硬保底 $P=1$ 位未禁播** | `packages/core/src/pity.ts:440-442`、`store.svelte.ts:542-551, 626-630` | Dir1 §2 **F6**、§4.2 #3；Dir2 **M11** | 硬保底（`ssr_hard`/`ur_hard`）禁置 `overloadReversal`；命中合法 18% 时 `0–350ms` 播 `SR` 紫框轻蓄音、`350ms` 播裂变脆响再接真 SSR/UR 和弦。 |
| **A-04** | **P0** | **全总线后置无滤波 `1.4s` 混响破坏 `M07` 静默反差与峰值安全** | `audio.ts:163-176, 222-237, 388` | Dir1 §4.2 #3、#5；Dir2 **M07** | 改 4 子总线并行 Aux Send（`foil 0–3%`、`ui 0–5%`、`riser 18%`、`impact 16%/26%/34%` 分档，双频段指数 IR `RT60_low = 1.15s / RT60_high = 0.55s`，`normalize = false`）；`M07` 静默窗在**卷积后级返回端**（`ReverbReturnDuck`）`15ms` 压降 `-24 dB`；混响迁至 `30Hz` HPF + 压缩器 + `-1.0 dBFS` 软限幅之前。 |
| **A-05** | **P0** | **`dispose()` 后未 `reset()` 导致切页/跳过后全站二级页与微循环永久哑音** | `audio.ts:48-54`、`store.svelte.ts:348, 710, 1179, 1196`（波及 `L421, 787, 813, 835, 855, 891, 915, 932, 967, 1002`） | 全站交互音频可用性底线 | **解耦开包周期 `packEffects` 与非开包常驻 UI/微循环音频**（二级页/补给/图鉴/速判/选秀不再绑定易失效的 `packEffects`），且 `leavePackStageIfNeeded` / `skipReveal` / `importSaveJson` / `resetLocalSave` 统一改调 `packEffects.reset()`。 |
| **A-06** | **P0** | **节点 `onended` 永不摘除与中间滤/增节点泄漏 + 中止爆音** | `audio.ts:12, 48-70, 253, 287-289, 314-316, 390-392, 443-446` | 工程零爆音/零泄漏底线 | 引入 `VoiceHandle` + `onended` 全节点 `disconnect()` + `MAX_VOICES = 16` 抢占 + `AbortSignal` `10ms` 线性淡出中止 + `≥3ms` 防阶跃起音。 |
| **A-07** | **P0** | **iOS Safari `"interrupted"` 死锁与切后台未挂起** | `audio.ts:203-205`、`store.svelte.ts:300-306`、`PackStage.svelte:85-98` | 移动端零静默故障 | 监听 `statechange` + 双判 `suspended`/`interrupted`；`pointerdown` 预解锁；`visibilitychange: hidden` `15ms` 淡出并 `suspend()`。 |
| **A-08** | **P0** | **缺失 `M09/M10` 音画锁相（`130ms` 过零 / `800ms` 三阶 / `480ms` 二阶慢推）** | `store.svelte.ts:675` | Dir1 §4.2 #3；Dir2 **M09/M10**、§4.1 #1-2 | 统一三类延迟自适应 `scheduleAt` 锁相调度（对齐报告 `02`）；补齐 `M09` 翻纸气动掠声+`130ms` 落音、`M10` `0/280/560ms` 与极速保护 `0/240ms` 乐谱。 |
| **A-09** | **P1** | **减动效（`120ms`）下 UR/SSR 心跳溢出撞车 + 手机外放无低频** | `store.svelte.ts:528-551`、`audio.ts:398-416` | Dir2 §4.1 #4、`M07` | `reducedMotion` 跳过长 Riser 与心跳；正常态采用单节点 `PeriodicWave` 缺失基频心跳（`55→38Hz` + 2–4 次暖谐波，过 `280Hz` LPF）适配手机外放。 |
| **A-10** | **P1** | **缺失 `>12 包/30s` 动态高频防耳疲衰减（`>4kHz -3 dB`）** | `audio.ts`（完全缺失） | Dir1 §4.2 #5；Dir2 §3.2、§4.1 #3 | 滞回 30s 窗口计数，触发后对 **`Foil / UI / Tier 1–2 Riser & Impact`** 经 `fatigueFilter` 施加 `4kHz -3.0 dB`（进入 $\tau=0.65\text{s}$ / $t_{95}=1.95\text{s}$，恢复 $\tau=1.35\text{s}$ / $t_{95}=4.04\text{s}$），仅 `smartSuspenseProtect = true` 时 **Tier 3–4 `NEW SSR/UR`** 旁路豁免。 |
| **A-11** | **P1** | **撕包手势声学缺口：缺 `M01` 触箔、`M02` 速度/阻尼映射、`M03` 回皱、`M05` 180ms 快捷撕封** | `store.svelte.ts:425-448, 486, 757`、`PackStage.svelte:85-127` | Dir1 §4.2 #1；Dir2 **M01–M05** | `pointerdown` 触发 `M01`；`M02` 传入 $(u, v)$ 绑定 $p_{\text{vis}}(u)$；`abortTear` 按 `15–29.9%` 播 `M03`（`<15%` 静音）；`commitTear("tap"/"key")` 走 `M05` `0/42ms` 2 粒白噪 + `100ms` 气爆。 |
| **A-12** | **P1** | **缺失 `M08` 匿名卡背 `≥120ms` 悬停/长按/聚焦音色微光** | `PackRevealAndLoops.svelte:258-279` | Dir1 §4.2 #2；Dir2 **M08** | 悬停/长按/聚焦满 `120ms` 触发极低响度微光音色（支持 5 档或双档拍板，绝非完整和弦）。 |
| **A-13** | **P1** | **缺失 `M13` 钢印、`M14` 火漆、`M15` 5v5 五声级联、`M16` 补给/留门锁/CDR 听觉图标** | `store.svelte.ts:891, 915, 967, 1002`、`BinderView.svelte`、`SupplyView.svelte` | Dir1 §4.2 #5；Dir2 **M13–M16** | 通过懒加载 `audio-reveal.ts` / `audio-meta.ts` 精准补齐 `125ms` 钢印、`280ms` 火漆、`95/110ms` 五声音阶（`+7` 半音封顶）与 `M16` 充能/铆钉音。 |
| **A-14** | **P1** | **速判 `S5` 无逐题反馈且 `0/3` 播 `R` 升调和弦 + 裸 `setTimeout`** | `PackRevealAndLoops.svelte:34-62`、`store.svelte.ts:835, 855` | Dir1 §3.3；Dir2 `S5`、`V-F11` | `answerBlitz` 定时器入 `EffectController`；补 3 层线索翻纸音、答对清脆短音 vs 答错温和低频翻页音（`E4→D4`）；终局分档非羞辱反馈。 |
| **A-15** | **P1** | **Ult 满 `100%` 无就绪音，`Q` 释放借用普通 `SR` 卡和弦** | `store.svelte.ts:787, 813` | Dir2 `S7` | 补原创合成 Ult 满格短促昂扬提示音与 `Q` 展开音；选秀领取区分新卡与重复折尘。 |
| **A-16** | **P1** | **`Exp 2 A_opaque` 缺代码级声学防火墙** | `audio.ts`、`store.svelte.ts` | Dir2 §3.5 `S6`、§4.2 #4 | 在 `SafeAudioEngine v2` 参数契约与门禁测试中硬锁定：`pityDisplayMode === "opaque"` 时所有音频函数禁止读取或响应 `ssrPity`/`urPity`（$\partial\text{Audio}/\partial\text{pity} \equiv 0$）。 |
| **A-17** | **P1** | **重置存档不同步取消静音状态** | `store.svelte.ts:1195-1206` | UI 与引擎状态一致性 | `resetLocalSave()` 末尾补 `this.audio.setMuted(this.committed.preferences.audioMuted)`。 |
| **A-18** | **P2** | **无“反机关枪”微变体（`playUiTick` 每次 100% 恒定）** | `audio.ts:240-260` | 抗听觉习惯化（Rankin 2009） | 对高频重复短音施加 `±25–35 cents` 音高微移、`±6–8%` 截止频微漂与 `±0.06` 声像微抖；有调性和声锁 `±4 cents` 保锚点。 |
| **A-19** | **P2** | **五档和弦调性漂移（C→D→E→C）与 UR 7 锯齿波刺耳** | `audio.ts:429-446` | 统一调性美学与防耳疲 | 收敛至统一 **D 大调**调性中心（对齐报告 `01`），UR 采用宽排列 10 声部动态低通分层替代静态 7 路原始锯齿。 |
| **A-20** | **P2** | **`audio.ts` 现役 `1.4s` vs `ARCHITECTURE_PLAN.md:95` `1.6s` 口径冲突** | `audio.ts:164` vs `ARCHITECTURE_PLAN.md:95` | Dir1 §4.2 #5；Dir2 §4.1 #3 | 统一收口至与报告 `03` 一致的双频段并行指数阻尼混响（**`RT60_low = 1.15s / RT60_high = 0.55s` / IR 缓冲 `1.20s`**，`convolver.normalize = false`）。 |
| **A-21** | **P2** | **缺少独立音量滑块与 `AudioContext.close()` 销毁清理** | `TopBar.svelte:73-82`、`store.svelte.ts:312-322` | 多终端舒适听感与防句柄泄漏 | 保留顶栏一键静音（`M`），在展开/设置提供幂律主音量滑块 $v^{1.8}$（默认 `0.80`，存档偏好，0 遥测追踪）；`destroy()` 调用 `audio.disposeEngine()`。 |
| **A-22** | **P2** | **噪声与 IR 使用非确定性 `Math.random()`** | `audio.ts:217, 233, 291` | 离线渲染回归测试可复现性 | 噪声池与 IR 改用轻量确定性 `mulberry32` 种子 PRNG（`<120 B`），保障 `OfflineAudioContext` 波形断言跨 CI 100% 可复现。 |
| **A-23** | **P2** | **硬编码 `setTargetAtTime` 静音缺 `cancelAndHoldAtTime` 兼容封装** | `audio.ts:125-129` | Firefox 兼容（不支持 `cancelAndHoldAtTime`） | 全引擎参数中止统一走 `cancelAndHoldSafe()` 兼容层（支持原生时调用原生，Firefox 回退 `cancelScheduledValues + setValueAtTime`）。 |

> **统计**：共 `23` 项（**`8 P0` · `9 P1` · `6 P2`**）；同时确认现役代码在 **`Exp 2 A_opaque` 零泄露**（当前未将 `pity` 传入音频层）与 **`try/catch` 静默兜底**两项基线表现良好，v2 将通过显式防火墙与单测永久锁死。

---

## 二、跨界声学标杆深度拆解（核实公开来源 × 零外链可迁移边界）

> **版权与合规铁律**：严守零暴雪版权素材、零外部音频采样红线——只提炼可经 100% 原创程序化 Web Audio 合成复现的**心理声学机制**，明确划清“程序化迁移”与“依赖高容量采样应放弃”的工程边界。

| 标杆作品 | 已核实公开来源与信息级别 | 核心心理声学与混音机制 | OW Cards 零外链程序化可迁移配方（✅ 采纳） | 采样依赖边界（❌ 坚决放弃） |
|---|---|---|---|---|
| ***Overwatch***<br>(Blizzard) | **强公开一手来源**：<br>① **Scott Lawlor & Tomas Neumann (GDC 2016)** *"Overwatch – The Elusive Goal: Play by Sound"*（GDC Vault）：Importance System、Threat Calculation、动态 Ducking 与大招双语/高优先级声学锚；<br>② **Paul Lackey**（*Overwatch Collector's Edition Source Book*，*Kotaku* / *Eurogamer* 2016 核实）：击杀/命中确认 `hit-pip` 取自**拉开一罐 Tecate 啤酒的 `"pssht"` 声并倒放调音**（中文圈常俗称“啤酒瓶盖”，实为啤酒罐开罐气爆倒放瞬态），凭极短高频气态瞬态在 12 人混战中零冲突穿透。 | **① 重要性驱动动态闪避（Priority Ducking）**：不为突出关键事件而无脑推高总音量，而是瞬时压低次要总线；<br>**② 非音乐化超短高频气爆瞬态**：用 `15–25ms` 宽频微倒放包络（快起→尖峰→利落切断）制造“一击命中”的清脆满足感，不与任何乐器频率打架；<br>**③ 大招就绪高辨识度声标**。 | ① **总线级 Priority Ducking**：`Impact`（Tier 3–4）触发时自动将 `foil/ui` 压低 `-6 dB`（`15ms` 起、`220ms` 复），无需抬高主响度即让 SSR/UR 穿透混音；<br>② **倒放感气爆瞬态**：`M04` 破封（`18ms` 高通 `2.2kHz` 噪声 + `4ms` 微加速斜坡）与 `S5` 速判答对清脆短音；<br>③ **100% 原创双音程合成 Ult 就绪 / Q 释放音**（仅取“能量蓄满→利落展开”心理动态，零旋律/素材侵权）。 | ❌ 英雄语音台词、枪械实录多普勒/HRTF 空间引擎、数百 MB 拟音库。 |
| ***Hearthstone***<br>(Blizzard Team 5) | **公开一手+行业剖析**：<br>① **Derek Sakamoto (GDC 2015)** *"Hearthstone: How to Create an Immersive User Interface"*（GDC Vault）：“Let's Get Physical”实体拟物哲学与视听触耦合；<br>② 首席/主音效师 **Andy Brock** 与音频总监 **Derek Duke** 团队设计原则（Blizzard 官方档案 & *The Game Audio Strategy Guide*）：物理拟音叠加音乐刺音（Stinger）的分层发声法。 | **① 三层实体卡声学解耦**：低频厚重体（卡纸重量）+ 中高频气动摩擦（翻面位移）+ 仅在翻开瞬间落下的稀有度乐音；<br>**② 动作-信息耦合悬停预兆**：卡背本身不主动尖叫剧透，仅在玩家悬停/探查时释放克制的悬念微反馈，把揭晓顺序的掌控权还给玩家。 | ① **`M09` 翻卡双层合成**：`0–130ms` 粉噪带通扫频（`850→1800Hz` 气动翻纸）+ `130ms` 过零瞬间叠加短促低频体（`130→65Hz` `45ms`）与稀有度和弦；<br>② **`M08` 悬停微光音色**：严格锁在 `≥120ms` 主动悬停/长按/聚焦后触发低电平谐波微光，彻底杜绝自动剧透。 | ❌ 旅店老板配音（"WHOA! LEGENDARY!"）、管弦铜管/合唱团多采样 Stinger。 |
| ***Balatro***<br>(LocalThunk / LouisF) | **公开开发者访谈与技术拆解**：<br>① **LocalThunk** 公开访谈（*The Game Maker's Notebook*、*Noclip*）；<br>② 作曲 **LouisF (Luis Clemente)** 原声分析与社区音频拆解：算术计分（Chips × Mult）借**阶梯式递增音高**（Pitch Stepping）将线性数字转为身体可感的加速度；同时背景音有意降速降调（约 `70%` 速度）压暗频谱重心，令脆亮计分短音破幕而出。 | **① 递增音高阶梯 × 视觉脉冲锁相**：每一步联结触发抬高半音/音阶，建立强烈“越叠越高”的多巴胺递增预期；<br>**② 暗基座 × 亮前景反差**：背景极度克制低噪，前景瞬态无需高声压即可产生极强存在感；<br>**③ 节奏留白**：计分段落间微小停顿放大最终结算冲击。 | ① **`M15` 5v5 梦之队级联**：严格对齐 `95ms`（5 卡）+ `110ms`（羁绊线）`≤980ms`，采用**五声音阶递增音高并硬封顶 `+7` 半音**（避免高频刺耳与无限爬坡），末段 `+90ms` 微休止后落总评主和弦；<br>② **零 BGM 静谧基座**：`Tier 0–1` 保持极干低频谱重心，令 `Tier 3–4` 瞬间脱颖而出。 | ❌ 连续循环背景音乐（Web 抽卡模拟器长局循环 BGM 极易引发疲劳并增加解码/内存负担，OW Cards 坚持 0 BGM）。 |
| ***Pokémon TCG Pocket***<br>(Creatures / DeNA) | **产品拆解与社区音频观测** *(注：目前无公开 GDC 音频演讲，以下基于已上线产品实测拆解与 UX 音频分析，属“产品观测”级证据)*：水平滑撕箔包的多层纸纤+金属箔摩擦、翻卡气动短瞬态、普通卡哑沉落点 vs 稀有卡超低音冲击与混响尾韵。 | **① 连续手势-摩擦颗粒耦合**：手指位移与速度实时驱动摩擦频谱，将玻璃触屏转化为“摸到实体铝箔”的跨模态错觉；<br>**② 效价两极分化**：普通卡极干低沉不拖泥带水，高阶卡才解锁低频重量与空间尾韵。 | ① **`M02` 无奇点分段阻尼声学映射**：以方向二 $p_{\text{vis}}(u)$ 与速度 $v$ 连续调制带通白噪（`1.4→4.8kHz`）频率、Q 值与颗粒节流间隔；<br>② **反例警示**：该作在撕包前偶有稀有度“叮”声提前剧透——OW Cards 依据方向一 **F2** 明确**拒绝任何翻前剧透音**。 | ❌ 高码率真卡包多力度实录 Foley 音频、3D 沉浸卡长环境音轨。 |
| ***Marvel Snap***<br>(Second Dinner / Chris Alan) | **公开演讲与制作团队访谈**：<br>① **Ben Brode (GDC 2023)** *"Designing MARVEL SNAP"*（GDC Vault）：3 分钟高频快节奏情绪峰谷与翻倍赌注“Snap”张力设计；<br>② **Chris Alan**（Second Dinner Audio Director）*"The Sounds of Snap"* 专访及合作音频团队 **Clean Cuts Interactive** 案例：强调超利落微瞬态（Micro-SFX）防长局疲劳、材质化落牌声与标志性 Snap 升压转折。 | **① 超短衰减纪律（Transient Discipline）**：日常高频操作音频严控在 `40–140ms` 迅速收干净，防止高速连点堆叠浑浊；<br>**② 明确的状态跃迁升压**：单次“Snap”用短促压迫升调+脆响瞬时切换赌注心理档位。 | ① **日常防疲劳时值硬帽**：`UI` `35–55ms`、`M06` 哑光账本 `80–110ms`、`M13` 钢印 `125ms`，绝不拖尾；<br>② **`M11` 18% 诚实过载逆转**：借鉴短促跃迁张力——`0–350ms` 克制紫光轻蓄 → `350ms` 高通噪声+短调频脆裂响 → 瞬切真实金/虹和弦（硬保底位严禁触发）。 | ❌ 漫威角色专属语音台词、数百张单卡定制场地音效包。 |

---

## 三、硬 CSP (`worker-src 'none'`) 下的纯原生 Web Audio DSP 架构（`SafeAudioEngine v2`）

### 3.1 `apps/web/public/_headers` 硬 CSP 策略实测核查与技术选型裁定

实读 [`apps/web/public/_headers:16`](../../../apps/web/public/_headers#L16)（已核实与构建产物 [`apps/web/dist/client/_headers:16`](../../../apps/web/dist/client/_headers#L16) 完全一致）：

```http
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; worker-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

*(同时核实 [`apps/web/src/worker/security.ts:11`](../../../apps/web/src/worker/security.ts#L11) API 响应锁死 `default-src 'none'; frame-ancestors 'none'`。)*

| Web Audio 技术方案 | 本站硬 CSP 兼容性实判 | 工程性能与首屏影响 | 最终裁定 |
|---|---|---|---|
| **内联 / `blob:` `AudioWorklet`**（如 Tone.js / 动态 `URL.createObjectURL`） | **100% 硬封禁**：`script-src 'self'` 禁止 `blob:`/`data:`，且 `worker-src 'none'` 显式禁止派生工作线程，Chrome / Firefox / Safari 均直接抛出 `DOMException` + CSP 违规报错。 | 无法运行。 | **❌ 绝对禁止** |
| **同源独立文件 `AudioWorklet.addModule('/worklet.js')`** | **架构冲突与高风险**：虽 W3C CSP3/Fetch 规范将 `audioworklet` 归入 `script-src-elem → script-src` 而非 `worker-src`，但安全审计与部分浏览器实现/文档视 `worker-src 'none'` 为零工作线程红线；且独立静态文件打破零额外 RTT 与单入口缓存架构。 | 异步 `addModule()` 冷启动延迟破坏 `M01 ≤50ms` 首次触摸首馈；测试环境无 Worklet 支持。 | **❌ 硬性禁止** |
| **`ScriptProcessorNode`** | 虽不受 CSP 拦截，但已被 W3C/MDN 正式废弃。 | 音频回调在**主 UI 线程**执行，60fps 撕包/3D 倾角期间极易产生断音（Underrun）与掉帧。 | **❌ 绝对禁止** |
| **`<audio>` / `fetch('/sfx/*.ogg')`**（`media-src 'self'`） | `media-src 'self'` 仅允许同源静态媒体（**禁止外链 CDN，禁止 `data:`/`blob:` 媒体**）。 | 即使极度压缩仍吞噬宝贵的 `≤150 KB br` 预算，且静态采样无法随撕包 $(u,v)$ 连续参数化形变。 | **❌ 放弃采样** |
| **纯原生 Web Audio API 节点图**（`Oscillator` / `AudioBufferSource` / `BiquadFilter` / `Gain` / `Convolver` / `WaveShaper` / `DynamicsCompressor` / `StereoPanner`） | **100% 零违规通过**：零 Worker、零 `blob:` 脚本、零外部/媒体网络请求。 | 全部 DSP 在浏览器底层 **C++/SIMD 独立实时音频渲染线程**执行，主线程仅发轻量时间调度指令（`<0.1ms`），首屏极小。 | **✅ 唯一锁定方案** |

---

### 3.2 `SafeAudioEngine v2` 全节点图拓扑与核心 DSP 模块规范

```mermaid
flowchart LR
    subgraph VOICES["Voice Pool (硬上限 MAX_VOICES = 16 · onended 全断连 · AbortSignal 10ms 淡出)"]
        V_FOIL["Foil 合成源\n(白/粉/红噪缓冲池)"]
        V_UI["UI / 哑光账本 / 微循环源\n(极短低重心脉冲)"]
        V_RISER["Riser + 缺失基频心跳源\n(55+110+165Hz)"]
        V_IMPACT["五档和弦 / 慢推 / 级联源\n(统一调性 + 动态滤波)"]
    end

    subgraph BUSES["4 子总线 + Priority Ducking + 分层防疲劳"]
        B_FOIL["foilBus (0.55)\n[Impact 触发时 Duck -6dB]"]
        B_UI["uiBus (0.45)\n[Impact 触发时 Duck -6dB]"]
        B_RISER["riserBus (0.50)\n[M07 静默窗骤降 -70.5dB]"]
        B_IMP_LOW["impactTier12Bus (0.85)\n[Tier 1-2 日常/重复/N-R-SR]"]
        FATIGUE["fatigueFilter\nBiquadFilter highshelf 4kHz\n0dB -> -3.0dB (进入 tau=0.65s / t95=1.95s\n恢复 tau=1.35s / t95=4.04s)"]
        B_IMP_HI["impactClimaxBus (0.85)\n[Tier 3-4 NEW SSR/UR\nsmartSuspenseProtect 旁路免衰减]"]
    end

    subgraph REVERB["并行双频段高频阻尼混响 Aux 母线 (Foil 0-3% / UI 0-5%)"]
        R_SEND["riserSend (0.18)"]
        I_SEND["impactSend\n(Tier2 0.16 / Tier3 0.26 / Tier4 0.34)"]
        W_HP["wetHP\nhighpass 200Hz\n(切低频泥泞)"]
        CONV["ConvolverNode (normalize=false)\n确定性 1.20s 双频段指数 IR\n(fc=2.8kHz: RT60_low=1.15s / RT60_high=0.55s)"]
        W_LP["wetLP\nlowpass 5.5kHz"]
        W_DUCK["ReverbReturnDuck (1.0)\n[位于 Convolver 后端!\nM07 静默窗 15ms Duck -24dB / 揭示 8ms 复原]"]
    end

    subgraph MASTER["后级母带安全护栏 (0 削波 · 0 爆音)"]
        SUM["preCompSum (Gain 1.0)"]
        M_HP["masterHPF\nhighpass 30Hz\n(去次声直流偏移)"]
        COMP["DynamicsCompressor\n-12dBFS · knee 10 · 3.5:1\nattack 8ms · release 180ms (~6ms lookahead)"]
        CLIP["WaveShaperNode (1025 点奇数)\nC1 软限幅: |x|<=0.75 线性\n渐近硬顶 0.89125 (-1.00 dBFS)"]
        MGAIN["masterGain\nv^1.8 (默认 0.80 -> 0.67)\n(mute -> 0.0001 -> suspend)"]
        DEST["ctx.destination"]
    end

    V_FOIL --> B_FOIL --> FATIGUE --> SUM
    V_UI --> B_UI --> FATIGUE
    V_RISER --> B_RISER --> FATIGUE
    B_RISER --> R_SEND --> W_HP
    V_IMPACT --> B_IMP_LOW --> FATIGUE
    B_IMP_LOW --> I_SEND --> W_HP
    V_IMPACT --> B_IMP_HI --> SUM
    B_IMP_HI --> I_SEND
    W_HP --> CONV --> W_LP --> W_DUCK --> SUM
    SUM --> M_HP --> COMP --> CLIP --> MGAIN --> DEST
```

#### （1）预构建确定性可复用 `AudioBuffer` 与曲线池（Zero-Allocation 热路径）
全部在 `AudioContext` 首次解锁时经轻量确定性 PRNG（`mulberry32(seed)`，替代 `Math.random()`）一次性构建并复用，**运行时触发单次音效 0 缓冲分配**：

1. **三色噪声缓冲池**（总内存实算 `487.5 KB` @ 48kHz mono Float32）：
   - `whiteNoiseBuf`（`1.0s`, mono）：均匀白噪，归一化峰值 `0.95`，用于 `M02` 钛箔摩擦、`M04/M05` 破封气爆、`M11` 紫光裂变脆响。
   - `pinkNoiseBuf`（`1.0s`, mono，Paul Kellet 3 阶经济型 `-3 dB/oct` 滤波）：温润自然频谱，用于 `M09` 翻纸气动掠声、`M06` 哑光纸张归档、`M03` 柔和回皱、`S5` 线索翻页。
   - `brownNoiseBuf`（`0.6s`, mono，漏积分器 `y[n] = (y[n-1] + 0.02 * x[n]) / 1.02` 归一化，`-6 dB/oct`）：厚实低频质地，用于 `M14` 火漆黏弹性压实与 `M04` 袋身后坐体。
2. **采样率无关的双频段分离指数阻尼立体声 IR（`reverbIrBuf`，`450.0 KB` @ 48kHz stereo Float32）**：
   - 严格对齐报告 `03`（`#12`）正式裁定：IR 总长 **`1.20s`**，前置 **`12ms` Pre-Delay**，显式设置 **`convolver.normalize = false`** 并按固定能量系数标定（规避自动归一化在 `44.1/48/96 kHz` 下响度漂移）；
   - 对每通道白噪 $n[k]$ 施加**采样率无关的互补单极点分频**（$f_c = 2,800\text{ Hz}$，$\alpha_c = 1 - e^{-2\pi f_c / f_s}$）：
     $$y_{\text{low}}[k] = y_{\text{low}}[k-1] + \alpha_c\,(n[k] - y_{\text{low}}[k-1]), \quad y_{\text{high}}[k] = n[k] - y_{\text{low}}[k]$$
     $$h(t') = y_{\text{low}}\cdot e^{-6.00674\,t'} + y_{\text{high}}\cdot e^{-12.5596\,t'} \quad (t' = t - 0.012 \ge 0)$$
     精确实现跨任意采样率 **`RT60_low = 1.15s`**（$\ln 1000 / 1.15 = 6.00674$）与 **`RT60_high = 0.55s`**（$\ln 1000 / 0.55 = 12.5596$），避免固定系数 1-pole 滤波在 48kHz 下高频衰减不足（仅 `~0.96s`）的问题；配合卷积后级 **`ReverbReturnDuck`（`W_LP → W_DUCK → SUM`）**，在 `M07` 静默入口 `15ms` 压降 `-24 dB` 真正切断已在卷积器中振铃的残响，于 `M09/M10` 揭示瞬间 `8ms` 恢复 `1.0`；
   - **延迟异步构建**：首次 `unlock()` 先立即构建噪声池（`<0.5ms`）确保 `M01 ≤50ms` 零卡顿，IR 经 `queueMicrotask` / `requestAnimationFrame` 后一帧挂载至 `ConvolverNode`（`<2ms`），彻底根治首次触屏卡顿。
3. **奇数点 $C^1$ 平滑软限幅 `WaveShaperNode` 曲线（`1025` 点保证中点 `i=512` 精确落于 `x=0` 零直流偏移，`oversample = "2x"`，低端机可回退 `"none"`）**：
   $$f(x) = \begin{cases} x, & |x| \le 0.75 \quad (\le -2.50\text{ dBFS，零谐波失真}) \\ \operatorname{sgn}(x)\!\left(0.75 + 0.14125\,\tanh\!\left(\dfrac{|x| - 0.75}{0.14125}\right)\right), & |x| > 0.75 \quad (\text{单调渐近硬顶 } 0.89125 = -1.00\text{ dBFS}) \end{cases}$$
   - **连续性校验**：$f(0.75^-) = f(0.75^+) = 0.75$；右导数 $f'(0.75^+) = \operatorname{sech}^2(0) = 1.0 = f'(0.75^-)$，严格 $C^1$ 光滑，绝不引入折点奇次谐波毛刺，且数学上保证输出永不越过 `±0.89125`（**0 削波、0 `|sample| > 1.0`**）。
4. **手机外放缺失基频心跳补强（`M07` SSR/UR，单节点 `PeriodicWave` 零多声部开销）**：
   - 预构建单个可复用 `PeriodicWave`（对齐报告 `03` 谐波权重 `imag = [0, 1.0, 0.42, 0.24, 0.10]`，覆盖基频 `55Hz` + 2–4 次暖谐波 `110/165/220Hz`），驱动单路 `OscillatorNode` 执行 `55→38Hz` 同步滑音并过 **`280Hz` 低通**（与报告 `03` 统一）——相比 3 个独立振荡器节省 67% 声部占用与 ~200 B 代码，同时在 `-18~-24 dB/oct` 滚降的手机微喇叭上令 `3f₀ (165Hz)` 实现约 `+16~+25 dB` 净声学辐射增益，清晰感知深沉心跳搏动。

---

### 3.3 零咔嗒声包络规范、并发声部上限（`≤16`）与 `EffectController` 毫秒级中止机制

#### （1）5 条零爆音 / 零异常硬规范
1. **禁 `0` 阶跃起音**：所有声部包络必须从 `0.0001`（`-80 dB`）起笔，经 `linearRampToValueAtTime(peak, t0 + attackSec)` 爬升；`attackSec` 下限为 **`0.003s`（3ms，仅限 `M04`/`M13` 脆响）**，常规音色 **`0.008–0.015s`**。
2. **禁 `exponentialRampToValueAtTime(0)`**：统一经 `safeExpRamp(param, value, endTime)` 钳制 `Math.max(0.0001, value)`，并在 `endTime + 0.002` 补 `setValueAtTime(0, ...)` 后于 `endTime + 0.005` `stop()`，彻底消灭 `RangeError` 与截止咔嗒声。
3. **跨浏览器 `cancelAndHoldSafe` 兼容层**（兼容不支持 `cancelAndHoldAtTime` 的 Firefox）：
   ```ts
   function cancelAndHoldSafe(param: AudioParam, atTime: number): void {
     if (typeof param.cancelAndHoldAtTime === "function") {
       param.cancelAndHoldAtTime(atTime);
     } else {
       const held = param.value;
       param.cancelScheduledValues(atTime);
       param.setValueAtTime(held, atTime);
     }
   }
   ```
4. **A/V 锁相统一调度器（对齐方向二 §4.1 条款 1 与报告 `02` 三类硬件延迟自适应模型）**：提供 `scheduleAt(delayMs = 0, syncClass)`，计入主总线压缩器内置 `6ms` lookahead（`L_dsp = 0.006s`）与 `baseLatency + 0.70 * clamp(outputLatency, 0, 0.120)`，导出 $\delta_{\text{comp}} = \mathrm{clamp}(L_{\text{vis}} + 0.008 - L_{\text{pipe,comp}}, -0.080, +0.014)$——低延迟桌面保持视觉领先半帧防抢跑，高延迟移动端/蓝牙对编舞冲击（`M06/M09/M10/M11/M13/M14`）安全预发且绝不拖慢即时触控（`M01–M04`）与等时序列（`M05/M07/M15`）。
5. **`Exp 2 A_opaque` 编译期 + 运行期声学防火墙**：引擎任何公开 `play*` API **不接收 `ssrPity` / `urPity` 数值参数**；仅在 `pityDisplayMode !== "opaque"` 且未来有里程碑中继提示时才允许外层显式触发中性短音，从而保证 `A_opaque` 下音频调用序列对 `pity` 偏导数**结构性恒为 `0`**。

#### （2）峰值并发 Voice 池（`MAX_VOICES = 16`）、开包/常驻解耦与 `AbortSignal` 毫秒级全节点中止
- **声部句柄与优先级抢占**：
  ```ts
  interface VoiceHandle {
    readonly priority: 1 | 2 | 3 | 4; // 1=UI/Foil粒, 2=Ledger/Blitz/Supply, 3=SR/SSR/Riser, 4=UR Climax
    readonly startedAt: number;
    readonly gain: GainNode;
    readonly sources: AudioScheduledSourceNode[];
    readonly nodes: AudioNode[];      // 含全部 sources + filters + panners + gains
    cleanup: () => void;
    abort: (fadeSec?: number) => void;
  }
  ```
  - 当 `activeVoices.size >= 16` 时，遍历查找**优先级最低且 `startedAt` 最早**的活跃声部；若新请求优先级严格低于池内所有声部（如 UR 高潮期狂点无关 UI），直接静默丢弃新请求；否则对被抢占声部执行 `8ms` 淡出释放。
- **开包态与常驻 UI/微循环生命周期解耦（根治 P0 违约 `A-05`）**：
  - 将开包周期专用的 `packEffects: EffectController` 与全站常驻 UI/二级视图/微循环声部彻底解耦：`/supply`（补给/锻造/留门锁）、`/binder`（梦之队/画册火漆）、`selectPack`、以及非开包态 `UltDraft` / `ScoutingBlitz` **严禁传入易中止的 `packEffects.signal`**（改为无信号自托管 `onended` 自动回收，或各自持有独立局部控制器）；
  - 同时规定 `leavePackStageIfNeeded()`、`skipReveal()`、`importSaveJson()` 与 `resetLocalSave()` 统一调用 `packEffects.reset()`（中止旧周期后立即重建新鲜 `AbortController`），彻底杜绝 `aborted === true` 持久挂死。
- **确定性 0 泄漏清理闭环**：
  - 主发声源绑定 `onended` → 触发 `voice.cleanup()`：移出 `activeVoices`、解绑 `AbortSignal` 监听、对 `voice.nodes` 中**每一个节点**（含中间 `BiquadFilterNode` 与 `GainNode`）执行 `try { n.disconnect(); } catch {}`。
  - **绑定 `packEffects.signal`**：不再由 `EffectController` 直接裸持并粗暴 `stop()` 单个 `AudioNode`，而是由 `SafeAudioEngine v2` 监听 `signal.addEventListener("abort", () => voice.abort(0.010), { once: true })`：
    - 若 `ctx.state === "running"`：`cancelAndHoldSafe(gain, now)` → `linearRampToValueAtTime(0.0001, now + 0.010)` → `src.stop(now + 0.014)` → `onended` 全断连（附 `25ms` 安全兜底定时器防极端挂起）；
    - 若 `ctx.state !== "running"`（如暂停/切后台/单元测试 Mock 同步态）：立刻同步 `stop()` + 全节点 `disconnect()` + 移出 `activeVoices`，保证 `packEffects.dispose()` / `reset()` 后活跃开包节点归 `0`。

#### （3）全平台浏览器生命周期状态机（iOS Safari / Chrome / Firefox / 蓝牙耳机）
1. **统一手势预解锁（`unlock()`）**：在 `PackStage.svelte` `onpointerdown` 与 `App.svelte` 首次 `pointerdown`/`keydown`（捕获阶段、仅在 `!unlocked` 时触发）同步执行：
   - 实例化 `window.AudioContext || webkitAudioContext`（若未建）；
   - 调用 `ctx.resume().catch(() => {})` 并缓存 Promise，避免首帧 `M01/M04` 撞上未就绪的 `suspended` 状态。
2. **iOS 17+ `navigator.audioSession` 礼貌策略**：
   - 页面初载保持浏览器默认（`"ambient"`，尊重实体静音拨片，公共场合不社死）；
   - 当用户**主动点击顶栏取消静音**或在 iOS 上显式调节音量时，特性检测 `if ("audioSession" in navigator)` 后可切为 `"playback"`（或提供「穿透静音键」说明，并在切换前捕获异常），同时监听 `navigator.audioSession.addEventListener("statechange", ...)` 在系统打断结束（`state === "active"`）时自动拉起处于 `"interrupted"` 的 `AudioContext`。
3. **双态恢复与切后台治理**：
   - `ensureContext()` 同时判断 `ctx.state === "suspended" || (ctx.state as string) === "interrupted"`；
   - `ctx.addEventListener("statechange", ...)` 捕获蓝牙耳机热插拔/来电造成的 `"interrupted"`，在下次用户手势或中断解除时自动 `resume()`；
   - `store.svelte.ts` 现有 `visibilitychange` 监听补挂 `this.audio.handleVisibility(document.visibilityState === "hidden")`：`hidden` 时 `15ms` 淡出 `masterGain`、中止活跃开包声部并 `ctx.suspend()`；回到 `visible` 且 `!muted` 时平滑 `resume()` 恢复 `masterGain`。
4. **静音挂起节电与 `disposeEngine()`**：`setMuted(true)` 在 `25ms` 淡出完成后自动 `ctx.suspend()` 停掉 `ConvolverNode` CPU 消耗；`setMuted(false)` 立刻 `resume()` 并淡入；`AppStore.destroy()` 调用 `audio.disposeEngine()` 移除监听并 `ctx.close()`。

---

## 四、首屏 JS 体积实测与 `≤65 KB br` 分片预算分配

### 4.1 现役构建产物与 `audio.ts` 精确 Brotli-11 实测

使用 Node.js 内置 `zlib.brotliCompressSync(..., { BROTLI_PARAM_QUALITY: 11 })` 对 [`apps/web/dist/client/`](../../../apps/web/dist/client/) 现役生产构建产物执行纯只读实测（与方向二 `DIRECTION2_DESIGN_SPEC.md` §4.2 基线完全吻合）：

| 文件 / 分片 | 原始字节 (Raw) | Gzip-9 | **Brotli-11 (实测)** | 占比 / 说明 |
|---|---:|---:|---:|---|
| 首屏 `index-DS8IT0fp.js`（全量入口） | `204,028 B` | `67,867 B` | **`58,674 B` (`57.30 KB br`)** | 距 `65.00 KB br` 红线余 `7.70 KB br` |
| ├ 其中 `audio.ts` 编译剥离后剩余入口 JS | `197,247 B` | — | `56,760 B` (`55.43 KB br`) | 移除 `EffectController + SafeAudioEngine` 切片实测 |
| └ **`audio.ts` 实际边际贡献**（`EffectController` `1,041 B` + `SafeAudioEngine` `5,739 B` raw） | `6,781 B`（源码 `14,658 B`） | `2,233 B`（独立） | **`1,914 B` (`1.87 KB br`)**<br>*(独立压缩 `1.93 KB br`)* | 仅占首屏入口 JS **`3.26%`**（实测边际压缩比 `3.54:1`） |
| 懒加载 `PackRevealAndLoops-CoeVjFL3.js` | `11,062 B` | `4,377 B` | `3,720 B` (`3.63 KB br`) | 在 `TEARING`/`ANTICIPATING` 已 0ms 预加载（`PackStage.svelte:52-63`） |
| 懒加载 `SupplyView-cnHBZ0xG.js` | `11,331 B` | `4,168 B` | `3,566 B` (`3.48 KB br`) | 切换 `/supply` 按需加载 |
| 懒加载 `BinderView-BiRmOA_7.js` | `19,340 B` | `6,707 B` | `5,693 B` (`5.56 KB br`) | 切换 `/binder` 按需加载 |
| 懒加载 `HonorsView-CUupNrFG.js` | `5,973 B` | `2,704 B` | `2,266 B` (`2.21 KB br`) | 切换 `/honors` 按需加载 |

### 4.2 `Core + 2 Lazy` 数据驱动分片架构（稳守 `≤65 KB br`）

**核心减重原理**：现役 `audio.ts` 用大量重复的命令式节点拼装代码写 5 个 `play*` 方法就占去 `5,739 B` 压缩 JS。`SafeAudioEngine v2` 改为**底层引擎 + 3 个可复用合成原语**（`playTone`、`playNoise`、`playChord` + `duckBus`），把所有具体音效压缩为**声明式参数表/极简配方函数**，并按首屏/二级视图硬切分为 **3 个物理模块**：

| 模块文件 | 加载时机 | 承载职责与覆盖锚点 | 预计编译 Raw | 预计 Brotli-11 | **对首屏 JS 净增量** |
|---|---|---|---:|---:|---:|
| **`src/lib/audio-core.ts`**<br>*(取代现役 `audio.ts` 留在入口包)* | **首屏入口** | `EffectController` + `SafeAudioEngine v2` 节点图（4 子总线 / Aux 混响 / 缺失基频 / `highshelf` 疲劳滤波 / `WaveShaper` 软限幅 / 16 声部池 / 生命周期状态机）+ 3 大合成原语 + 首屏高频配方：`UI tick`、`M01` 触箔、`M02` 阻尼拖撕、`M03` 柔和回皱、`M04/M05` 破封气爆、`M06` 哑光账本归档、`M07` 蓄力+静默反差、`M09` 常规翻卡。 | `~12.2 KB` | `~3.45 KB br` | **`+1.58 KB br`**<br>*(目标红线 `≤ +1.80 KB br`)* |
| **`src/lib/audio-reveal.ts`**<br>*(动态 `import()` 挂入 `PackRevealAndLoops.svelte`)* | **撕包瞬间并行预加载（0ms 感知延迟）** | 纯配方函数（调用 `audioCore` 原语，0 重复引擎代码）：`M08` 卡背悬停微光、`M10` `800ms` 三阶/`480ms` 二阶慢推、`M11` 18% 过载裂变、`M13` `125ms` 钢印、`S5` 速判 3 层线索/对错/心愿、`S7` Ult 满格与 `Q` 释放。 | `~2.9 KB` | **`~0.85 KB br`** | **`+0.00 KB br`** |
| **`src/lib/audio-meta.ts`**<br>*(动态 `import()` 挂入 `BinderView.svelte` & `SupplyView.svelte`)* | **切入 `/binder` 或 `/supply` 时按需加载** | 纯配方函数：`M14` `280ms` 火漆落章、`M15` 5v5 梦之队 `95/110ms` 五声级联（`+7` 半音封顶）、`M16` 补给 Active CDR 微跃音 / 满券提示 / 留门锁铆钉轻扣 / 休整包裹拆封。 | `~2.2 KB` | **`~0.65 KB br`** | **`+0.00 KB br`** |

### 4.3 三方向合流后的首屏 JS (`≤65.00 KB br`) 终极预算平衡表

| 入口 JS 构成项 | Brotli-11 体积 | 累计占比（对比 `65.00 KB` 上限） |
|---|---:|---:|
| 现役实测基线 `index-DS8IT0fp.js`（已含旧版 `audio.ts` `1.87 KB br`） | `57.30 KB br` | `88.2%` |
| + 方向二视觉与交互增量（`DIRECTION2_DESIGN_SPEC.md` §4.2 锁定上限） | `≤ +3.20 KB br` | `93.1%` (`60.50 KB`) |
| + 方向三 `audio-core.ts` 相对旧 `audio.ts` 净增量（硬上限 `≤ +1.80 KB br`） | **`+1.58 KB br`**（帽 `≤ +1.80 KB`） | **`95.5%–95.8%` (`62.08–62.30 KB`)** |
| **剩余硬安全余量（留给方向一 `packages/core` 6 态 FSM/休整池/微集合索引小增 + 编译器波动）** | **`≥ 2.70–2.92 KB br`** | **稳守 `≤ 65.00 KB br` 红线！** |

> **防回归硬规则**：若三方向合流实测入口 JS 逼近 `63.5 KB br`，可立即把 `M09` 高阶 SSR/UR 复杂和弦表迁入已 0ms 预加载的 `audio-reveal.ts`（首屏 `audio-core.ts` 仅保留 N/R/SR 与 Riser/Foil），可再无损削减首屏入口 **`~0.35 KB br`**。

---

## 五、自动化声学验证与 CI 门禁设计（零人耳依赖）

依托项目现有 [`apps/web/vitest.config.ts`](../../../apps/web/vitest.config.ts)（Node `vitest run`）、[`apps/web/test/ui.test.ts`](../../../apps/web/test/ui.test.ts) 与规划的 Playwright 浏览器回归，构建 **3 层 100% 自动化、零人耳依赖的声学验收门禁**：

### 5.1 Layer 1：Vitest 确定性 `MockAudioContext` 合约单测（`apps/web/test/audio.test.ts`，`<300ms`）

构建轻量可观测 `MockAudioContext`（完整记录节点创建/连接/断连图、全部 `AudioParam` 自动化事件时间表与 `state` 迁移），对 **7 条核心声学不变量** 执行硬断言：

| 门禁项 | 测试场景与输入 | 自动化断言（必须 100% Pass） |
|---|---|---|
| **G1. 0 未捕获异常与静默容错** | ① `window.AudioContext = undefined`；② 构造器抛 `NotAllowedError`；③ `ctx.state = "interrupted"`；④ 传入 `NaN` / 负数 / `0` 增益目标；⑤ `muted = true` | 所有 `play*` / `setMuted` / `unlock` / `dispose` 调用 `expect(() => ...).not.toThrow()`；所有 `exponentialRampToValueAtTime` 调用参数严格 `> 0`。 |
| **G2. `enterRevealing()` 0 剧透（F2）** | 驱动 FSM 完成 `startTearing → commitTearAndOpen → ANTICIPATING(到期) → enterRevealing()`（分别覆盖 `N / SR / UR`） | 在 `enterRevealing()` 回调期间记录的 `impactBus` 节点创建数 **`=== 0`**；直至调用 `flipFocusCard(idx)` 才在 `t0 + 0.130 + 0.008` 调度单卡和弦。 |
| **G3. `Exp 2 A_opaque` 零泄露（$\partial\text{Audio}/\partial\text{pity} \equiv 0$）** | 固定确定性 RNG 与相同卡面输出，在 `pityDisplayMode = "opaque"` 下遍历 `ssrPity ∈ {0, 24, 25, 35, 49}` × `urPity ∈ {0, 50, 99, 100, 149}` | 记录的完整音频事件序列 `[{ bus, type, freq, peakGain, startOffsetMs, durMs }]` 跨全部保底组合 **`deepStrictEqual` 100% 一致**。 |
| **G4. 硬保底禁过载音（F6）与反软 LDW 边界（F10/`M06`）** | ① `triggeredPity = "ssr_hard" / "ur_hard"` 模拟 500 批；② 对比「全重复 N/R 账本」vs「`NEW SR/SSR/UR`」调用轨迹 | ① 硬保底批中过载裂变音触发数 **`=== 0`**；② 重复 N/R 仅路由 `uiBus`、**零上升音高（`freqEnd <= freqStart`）**、滤波截止频 **`≤ 900 Hz`**、峰值电平严格低于 `NEW SR+` **`≥ 6.0 dB`**（对齐 `01`/`03` 实差 `8 dB`：`-18` vs `-10 dBFS`）、时长 `≤ 130ms`。 |
| **G5. 零咔嗒包络与 `≤16` 声部上限** | 50ms 内连发 40 次混合音（UI + Foil + 翻卡 + UR 高潮） | ① 每个新建声部 `GainNode` 初始值 `≤ 0.001` 且首个正斜率 `attackSec ≥ 0.003`；② 任意时刻 `engine.getActiveVoiceCount() <= 16`；③ 高优先级 UR 声部不被 UI tick 抢占。 |
| **G6. `dispose()/reset()` 活跃节点归 0 + 二级页不哑音回归 + 减动效无溢出** | ① 播放 UR Riser + 10 声部和弦中途触发 `packEffects.dispose()/reset()`；② 模拟 `skipReveal()` / `leavePackStageIfNeeded()` / `resetLocalSave()` 后紧接调用 `pickSupply()`、`setRosterSlot()`、`selectPack()`、`startScoutingBlitz()`；③ `reducedMotion = true` 下触发 UR 开包 | ① 中止后 `activePackVoiceCount === 0`、`trackedTimers === 0`、`disconnectedNodes === createdTransientNodes`；② 切页/跳过/重置后上述二级页与微循环调用均**成功调度并启动非中止态声部（回归封堵 P0 `A-05`）**；③ `reducedMotion` 下 `ANTICIPATING` 期间无任何音频事件调度超过 `120ms`。 |
| **G7. `>12 包/30s` 分层防疲劳与静音重置同步** | ① 25 秒内模拟开包 13 次（含 `smartSuspenseProtect = true`）；② 静音态调用 `resetLocalSave()` | ① `fatigueFilter.gain` 调度目标达到 `-3.0 dB`（覆及 `foil/ui/riser/impactTier12Bus`）而 `impactClimaxBus`（Tier 3–4 `NEW SSR/UR`）旁路保持 `0 dB`；② `resetLocalSave()` 后 `audio.isMuted() === committed.preferences.audioMuted === false`。 |

### 5.2 Layer 2：Playwright Chromium `OfflineAudioContext` 真 PCM 信号检验（`<2s`）

在无头 Chromium Playwright 回归中，将 `SafeAudioEngine v2` 挂载至真实 `OfflineAudioContext(2, 48000 * 2.5, 48000)` 执行 `startRendering()`，直接对返回的真实 `Float32Array` 立体声 PCM 缓冲区执行 **5 项物理波形硬断言**：

1. **数值纯净与零削波断言**：渲染 16 声部最坏并发冲击（对齐报告 `01` 的 **UR 10 声部**宽排列瀑布和弦 + 破封 + 缺失基频心跳 + 满湿混响），遍历全部 `240,000` 样本断言：
   - `Number.isFinite(sample) === true`（0 `NaN` / `±Infinity`）；
   - `peakAbs = max(|sample|) <= 0.92`（严格 `< 1.0`，实证奇数点 `1025` `WaveShaper` `-1.00 dBFS` 软限幅在真实卷积混响后级仍 100% 生效）。
2. **`M07` 静默深坑真 RMS 验证**：渲染 UR Riser (`1500ms`) + 静默窗 (`150ms`)，对比 `1200–1450ms` 蓄力峰值 RMS 与 `1520–1635ms` 静默窗内 RMS，断言**实测静默跌落 `≥ 35 dB`**（验证 `riserBus` 压降 + 卷积后级 `ReverbReturnDuck` `-24 dB` 彻底清除旧版混响穿透）。
3. **反软 LDW 频谱重心（Spectral Centroid）量化隔离（对齐报告 `01`）**：对渲染出的 `M06` 重复 N/R 账本 PCM 与 `NEW SR+`（含 `NEW SR Dmaj7 ~920 Hz`、`NEW SSR ~1,380 Hz`、`UR`）和弦 PCM 执行轻量 DFT，断言：
   - $\text{Centroid}(\text{M06 Dup Ledger}) \le 550\text{ Hz}$（硬失败容差 `< 650 Hz`）；
   - $\text{Centroid}(\text{NEW SR+}) \ge 900\text{ Hz}$ 且 $\text{Centroid}(\text{NEW SR+}) - \text{Centroid}(\text{M06 Dup Ledger}) \ge 350\text{ Hz}$。
4. **移动端缺失基频谐波能量验证**：对 `55Hz` 心跳单独渲染做带通能量积分，断言 `100–200Hz` 频带 RMS 相对 `40–70Hz` 基频带比值落于 `[-12 dB, -3 dB]`（确认手机扬声器可清晰听见心跳搏动，又不喧宾夺主）。
5. **浏览器运行期 0 违规**：Playwright 真实点击撕包/翻卡/切 Tab/模拟 `visibilitychange`，断言控制台报错 `=== 0`、CSP 违规事件 `=== 0`、外域网络请求 `=== 0`。

### 5.3 Layer 3：静态 CSP 与首屏 Brotli 体积 CI 门禁

在现有 `apps/web/test/ui.test.ts` 与构建后校验脚本中追加 3 条硬断言：
1. **禁用高危 Web Audio API 静态扫描**：扫描 `apps/web/src/**/*.{ts,svelte}`，硬断言 **0 处 `audioWorklet`**、**0 处 `createScriptProcessor`**、**0 处 `URL.createObjectURL` 用于音频加载**、**0 处 `<audio` / `.mp3` / `.wav` / `.ogg` 音频外链**。
2. **CSP 头完整性守护**：校验 `apps/web/public/_headers` 与 `apps/web/dist/client/_headers` 持续锁死 `worker-src 'none'`、`script-src 'self'` 与 `media-src 'self'`。
3. **Brotli-11 体积硬红线**：构建完成后用 Node `zlib.brotliCompressSync`（quality 11）硬断言：
   - 入口 `index-*.js ≤ 65.00 KB br`（`66,560 B`）；
   - 全首屏阻塞资源总计 `≤ 150.00 KB br`；
   - 独立检查 `audio-core` 增量未把非首屏配方（火漆/5v5 级联/速判/留门锁）误打包进入口 chunk。

---

## 六、与其他专项报告的对齐接口与待拍板工程权衡

1. **与报告 `01`（和声与反软 LDW）接口对齐**：`audio-core.ts` 与 `audio-reveal.ts` 将 5 档和弦频率表、调性中心、`M08` 悬停微光档位（5 档精确微光 vs 双档模糊热感微光）与 `M15` 五声音阶步进表完全参数化，直接消费报告 `01` 定稿乐谱表，0 架构改动成本。
2. **与报告 `02`（拟物材质与音画锁相）接口对齐**：`scheduleAt(offsetMs)` 预留 `baseLatency` / `outputLatency` 动态补偿钩子，直接采用报告 `02` 推导的跨平台补偿阈值与 `M01–M16` 精确偏移；`M02` 拖撕合成函数直接接收 `(u, v, pVis)` 三元参数。
3. **与报告 `03`（防疲劳混音与混响裁定）接口对齐**：本报告在拓扑与 DSP 参数层已与报告 `03`（`#7/#12`）实现 100% 锁死对齐——采用 4 子总线并行 Aux Send、采样率无关双频段指数 IR（$f_c=2.8\text{kHz}$、`RT60_low = 1.15s / RT60_high = 0.55s`、IR `1.20s`、`12ms` 预延迟、`convolver.normalize = false`、`200Hz` HP + `5.5kHz` LP + **卷积后级 `ReverbReturnDuck` `15ms -24 dB`**）、`30Hz` 母带 HPF + `DynamicsCompressor(-12 dB / knee 10 / 3.5:1 / 8ms / 180ms)` + `1025` 点 $C^1$ `WaveShaper`（`|x|≤0.75` 线性、硬顶 `0.89125 = -1.00 dBFS`）、单节点 `PeriodicWave` 缺失基频心跳（`280Hz` LPF）、以及幂律音量曲线 $v^{1.8}$（默认 `0.80`）；疲劳衰减高架滤波覆及 `Foil / UI / Tier 1–2 Riser & Impact`（进入 $\tau=0.65\text{s}$ / $t_{95}=1.95\text{s}$，恢复 $\tau=1.35\text{s}$ / $t_{95}=4.04\text{s}$），仅 `smartSuspenseProtect = true` 时旁路保护 Tier 3–4 `NEW SSR/UR`，同时支持 `Exp 4` 三臂一键切换参数配置。
4. **供终极拍板的 2 项工程级权衡**：
   - **iOS 17+ 静音键策略**：默认 `"ambient"` 尊重实体静音拨片、仅在用户手动点击顶栏「音效/取消静音」时升级 `"playback"`（推荐，兼顾公共场合礼貌与“想听就有声”确定性） vs 全程强制 `"playback"`；
   - **主音量控制呈现**：顶栏保持单一「音效/静音 (`M`)」按钮（不破坏 3 列 Grid `≤320px` 零碰撞底线），将 `0–100%` 音量滑块收纳于二级面板/设置抽屉（推荐） vs 顶栏弹出迷你气泡滑块。
