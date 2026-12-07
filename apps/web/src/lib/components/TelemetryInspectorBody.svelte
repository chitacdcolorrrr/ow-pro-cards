<script lang="ts">
  import {
    PHASE1_EXPERIMENT_LAYERS,
    computeLocalPsychProfile,
    type ExperimentLayerId,
    type StopReasonCode,
  } from "@ow-pro-cards/core";
  import { appStore } from "../store.svelte.js";

  const FIELD_ANNOTATIONS: Readonly<Record<string, string>> = {
    schema_v: "遥测协议版本号（固定 1）",
    app_v: "前端应用版本号",
    exp_v: "当前实验期次版本（Frozen 2.0: Dir1/Dir2/Dir3 全 A 定稿基线）",
    sid: "纯内存随机 UUID v4（0 字节写入 localStorage/Cookie，关闭页面即销毁）",
    is_reset_sid: "是否由用户手动点击「重置匿名 ID」生成（用于去重）",
    lab_override: "是否曾提前查看揭秘/切换沙盒组/评审预览（true 时自动剔除主实验 ITT 统计）",
    exp_arms: "无状态 FNV-1a 分桶结果（底层真实掉率 100% 恒定）",
    ctx: "极粗粒度环境标签（布尔 audio 开关，绝不含具体音量数值、UA 或指纹）",
    t_rel_ms: "距本次打开页面的相对毫秒偏移（无精确挂钟时间防侧信道关联）",
    inter_pull_ms: "两次开包总间隔毫秒数（含动画时长）",
    decision_inter_pull_ms: "纯净决策间隔毫秒数（剔除翻卡动画时长，更准确反映保底目标梯度）",
    climax_hold_ms: "高光卡在 CLIMAX_HOLD 聚光舞台的把玩停留时长",
    all_dup_low: "本次是否触发全重复 N/R 哑光账本静默坍缩",
    ssr_pity_before: "本次开包前 SSR 保底计数（确保 Exp 2 arm × pity_half 回归口径准确）",
    ur_pity_before: "本次开包前 UR 保底计数（cap_ssr 池严格冻结）",
    end_trigger: "阶段停手原因枚举（空包/保底后/出 UR 后/正常）",
  };

  interface Props {
    initialTab?: "stream" | "debrief" | "privacy";
  }

  let { initialTab = "stream" }: Props = $props();
  let tab = $state<"stream" | "debrief" | "privacy">("stream");

  $effect(() => {
    tab = initialTab;
  });

  const telemetryState = $derived.by(() => {
    void appStore.telemetryRev;
    return {
      sid: appStore.telemetry.getSessionId(),
      enabled: appStore.telemetry.isEnabled(),
      dryRun: appStore.telemetry.isDryRun(),
      labOverride: appStore.telemetry.isLabOverride(),
      gpcDetected: appStore.telemetry.gpcDetected,
      queued: appStore.telemetry.getQueuedCount(),
      events: appStore.telemetry.getEventLog(),
      batches: appStore.telemetry.getBatchLog(),
    };
  });

  const debriefUnlocked = $derived(appStore.isDebriefAvailable());
  const debriefThreshold = $derived(appStore.getDebriefThreshold());
  const debriefRatio = $derived(
    Math.min(1, appStore.committed.totalPacksOpened / Math.max(1, debriefThreshold)),
  );
  const psychProfile = $derived.by(() => {
    void appStore.telemetryRev;
    void appStore.committed.totalPacksOpened;
    return computeLocalPsychProfile(appStore.telemetry.getLocalPsychInputs());
  });

  let selfTestResult = $state<string | null>(null);
  let selfTestBusy = $state(false);
  let surveyScore = $state<1 | 2 | 3 | 4 | 5>(4);
  let surveyStopReason = $state<StopReasonCode>("curious_done");

  async function runManualSelfTest(): Promise<void> {
    selfTestBusy = true;
    selfTestResult = null;
    const res = await appStore.telemetry.sendManualSelfTest();
    selfTestBusy = false;
    selfTestResult = res.ok
      ? `自验成功：POST /api/v1/events 返回 HTTP ${res.status}（lab_override=true 已隔离主统计）`
      : `自验未达服务端（HTTP ${res.status}，若为纯静态预览属正常现象）`;
  }

  function downloadSessionTelemetry(): void {
    const json = appStore.telemetry.exportSessionJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ow-pro-cards-telemetry-${telemetryState.sid.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const ARCHETYPE_TEXT = {
    ritualist: "仪式感收藏家（偏爱手动撕封口与逐张品味）",
    balanced: "平衡型观察者（仪式感与开包效率兼顾）",
    efficiency_hunter: "高效刷池猎手（偏爱极速模式与高频连开）",
  } as const;

  const PERSONA_TEXT = {
    tactical_scout: "战术球探型（空包优先以 3 层线索速判破局）",
    craft_alchemist: "锻造炼金型（善用补给站与粉尘精准补齐）",
    sprint_opener: "冲刺连开型（偏爱大批量连抽快速推进）",
    zen_collector: "佛系图鉴派（按自己节奏稳步收藏画册）",
  } as const;

  const VERDICT_TEXT = {
    lucky: "高于数学期望（手气偏欧）",
    within_expected: "完全落入正常随机波动区间",
    unlucky: "略低于数学期望（正常方差，不存在暗改）",
  } as const;

  // Sandbox exposes D_dynamic_small_area alongside the 3 Phase 1 Exp 2 arms (S8)
  const SANDBOX_LAYERS: readonly {
    layerId: ExperimentLayerId;
    title: string;
    subtitle: string;
    arms: readonly { id: string; label: string }[];
  }[] = [
    {
      layerId: "layer_framing",
      title: "Exp 2 · 保底进度呈现方式（零掉率差异）",
      subtitle: "底层真实保底阈值完全一致（SSR 35软/50硬 · UR 100软/150硬），仅切换界面数字框架。",
      arms: [
        { id: "A_opaque", label: "A 组 · 隐性保底（零泄露纯说明）" },
        { id: "B_count_up", label: "B 组 · 正向累计（已抽 N / 50）" },
        { id: "C_countdown", label: "C 组 · 倒计时框架（差 N 张必出）" },
        { id: "D_dynamic_small_area", label: "D 组 · 50% 动态小区域（沙盒预研）" },
      ],
    },
    {
      layerId: "layer_loop",
      title: "Exp 3 · 零空窗微循环 vs 传统冷却（零掉率差异）",
      subtitle: "对比 0 冷却 3 层线索速判 + 明牌终极选秀 与 传统补给等待对照。",
      arms: [
        { id: "A_timer_gate", label: "A 组 · 仅补给等待（对照）" },
        { id: "C_full_zero_deadtime", label: "C 组 · 明牌选秀 + 0 冷却速判" },
      ],
    },
  ];

  // Keep PHASE1_EXPERIMENT_LAYERS reference aligned for type clarity
  const activeLayerCount = PHASE1_EXPERIMENT_LAYERS.length;
</script>

<div class="flex flex-col gap-4">
  <!-- Hard Trust Verification Badges -->
  <div class="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px]">
    <span class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857]">
      第三方请求: 0
    </span>
    <span class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857]">
      Cookie: 0
    </span>
    <span class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857]">
      遥测本地写入: 0 B
    </span>
    <span class="rounded-full border border-[#181B20]/16 bg-[#EAE5DA] px-2.5 py-0.5 font-semibold text-[#181B20]">
      会话状态: {telemetryState.dryRun ? "评审只读 Dry-Run" : telemetryState.enabled ? "匿名记录中" : "已关闭"}
    </span>
  </div>

  <!-- Sub-navigation Tabs -->
  <div class="flex flex-wrap gap-1.5 border-b border-[#181B20]/12 pb-2" role="tablist" aria-label="透明面板分页">
    {#each [
      { id: "stream" as const, label: `实时数据流 (${telemetryState.events.length})` },
      { id: "debrief" as const, label: debriefUnlocked ? "实验揭秘与画像" : `画像 (${appStore.committed.totalPacksOpened}/${debriefThreshold}包)` },
      { id: "privacy" as const, label: "隐私声明与控制" },
    ] as item}
      <button
        type="button"
        role="tab"
        aria-selected={tab === item.id}
        onclick={() => (tab = item.id)}
        class={`hit-target rounded-lg px-3 py-1.5 text-xs font-bold transition ${
          tab === item.id
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#EAE5DA] text-[#181B20] hover:bg-[#DFD9CC]"
        }`}
      >
        {item.label}
      </button>
    {/each}
  </div>

  {#if tab === "stream"}
    <!-- TAB 1: Live Glass-Box Telemetry Stream -->
    {#if telemetryState.dryRun}
      <div class="rounded-xl border border-[#9A4D00]/35 bg-[#FFF7ED] p-3 text-xs text-[#181B20]">
        <p class="font-bold text-[#9A4D00]">
          评审只读模式（?preview=reviewer）：已自动暂停真实网络写入
        </p>
        <p class="mt-1 text-[#474D57]">
          下方展示脱敏协议结构预览，浏览过程不会向 D1 写入任何数据以保护主实验样本纯净。如需现场验收边缘 Worker 与 HTTP 202 响应，可点击下方按钮手动发送 1 条带 lab_override=true 标记的自验批次。
        </p>
        <div class="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selfTestBusy}
            onclick={runManualSelfTest}
            class="hit-target rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400] disabled:opacity-50"
          >
            {selfTestBusy ? "发送中..." : "发送 1 条真实自验请求"}
          </button>
          {#if selfTestResult}
            <span class="font-mono-num text-[11px] font-semibold text-[#181B20]">
              {selfTestResult}
            </span>
          {/if}
        </div>
      </div>
    {/if}

    <div class="grid grid-cols-1 gap-2.5 rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3 font-mono-num text-xs sm:grid-cols-2">
      <div>
        <span class="text-[11px] text-[#555C66]">纯内存匿名 sid（关闭页即销毁）</span>
        <p class="break-all font-bold text-[#181B20]">{telemetryState.sid}</p>
      </div>
      <div class="flex flex-col gap-0.5">
        <span class="text-[11px] text-[#555C66]">队列、实验层数 ({activeLayerCount}) 与隔离标记</span>
        <p class="text-[#181B20]">
          待发事件 <strong>{telemetryState.queued}</strong> · lab_override:
          <strong>{telemetryState.labOverride ? "true (已剔除主统计)" : "false"}</strong>
        </p>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold text-[#181B20]">
          最近上报批次原始 JSON（保留最近 20 批，发什么你就看什么）
        </h3>
        {#if telemetryState.queued > 0 && !telemetryState.dryRun && telemetryState.enabled}
          <button
            type="button"
            onclick={() => void appStore.telemetry.flush("manual")}
            class="hit-target rounded-md border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
          >
            立即上报队列 ({telemetryState.queued})
          </button>
        {/if}
      </div>

      {#if telemetryState.batches.length === 0}
        <!-- F9: Accurate 15 events / 15 seconds cadence copy! -->
        <p class="rounded-lg border border-dashed border-[#181B20]/20 p-3 text-xs text-[#555C66]">
          尚无已打包批次（当事件满 15 条、每 15 秒或切换标签页时自动打包上报至同源 /api/v1/events）。
        </p>
      {:else}
        <div class="flex flex-col gap-2">
          {#each telemetryState.batches.slice(0, 5) as batch (batch.id)}
            <details class="rounded-lg border border-[#181B20]/14 bg-[#FFFFFF]" open={batch === telemetryState.batches[0]}>
              <summary class="flex cursor-pointer items-center justify-between px-3 py-2 font-mono-num text-[11px] font-semibold text-[#181B20]">
                <span>
                  {batch.status} {batch.httpStatus ? `· HTTP ${batch.httpStatus}` : ""} · {batch.payload.events.length} events
                </span>
                <span class="text-[#555C66]">{batch.byteLength} B</span>
              </summary>
              <pre class="max-h-56 overflow-auto border-t border-[#181B20]/10 bg-[#181B20] p-3 font-mono-num text-[11px] leading-relaxed text-[#F5F2EB]">{JSON.stringify(batch.payload, null, 2)}</pre>
            </details>
          {/each}
        </div>
      {/if}
    </div>

    <details class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3">
      <summary class="cursor-pointer text-xs font-bold text-[#181B20]">
        字段中文白话说明（点击展开全部遥测字段含义）
      </summary>
      <dl class="mt-2.5 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
        {#each Object.entries(FIELD_ANNOTATIONS) as [key, desc]}
          <div class="rounded-lg bg-[#FFFFFF] px-2.5 py-1.5">
            <dt class="font-mono-num text-[11px] font-bold text-[#B84400]">{key}</dt>
            <dd class="mt-0.5 text-[11px] text-[#474D57]">{desc}</dd>
          </div>
        {/each}
      </dl>
    </details>
  {:else if tab === "debrief"}
    <!-- TAB 2: S8 Chapter 1 — Three-Domain Randomness x 4-Dimension Local Psych Profile -->
    {#if !debriefUnlocked}
      <div class="rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-4">
        <h3 class="text-sm font-bold text-[#181B20]">
          心理学画像与三域随机性揭秘将在第 {debriefThreshold} 包自动解锁
        </h3>
        <p class="mt-1 text-xs leading-relaxed text-[#474D57]">
          当前已开 <strong class="font-mono-num text-[#181B20]">{appStore.committed.totalPacksOpened}</strong> 包。为确保 Exp 2（保底进度呈现框架）在首次触达 SSR 保底前后的真实行为不被观察者效应提前剧透，我们默认在第 max(22, 首次 SSR 保底重置 + 4) 包自动揭秘。
        </p>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-[#FFFFFF]">
          <div
            class="scale-bar h-full w-full rounded-full bg-[#B84400]"
            style:transform={`scaleX(${debriefRatio})`}
          ></div>
        </div>
        <button
          type="button"
          onclick={() => appStore.unlockDebriefEarly()}
          class="hit-target mt-3 rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#181B20] hover:border-[#B84400] hover:text-[#B84400]"
        >
          我已知晓 · 提前查看揭秘与沙盒（将永久标记 lab_override=true 隔离主统计）
        </button>
      </div>
    {:else}
      <!-- S8 Swiss Editorial Three-Domain Randomness Module (#3B4A5A / #8A4B08 / #2D5A47) -->
      <div class="rounded-xl border border-[#181B20]/14 bg-[#F4EFE6] p-3.5">
        <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#1E2229]">
          CHAPTER 01 · 三域随机性科学对照（打破赌徒谬误，绝不污名化合理概率直觉）
        </span>
        <div class="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <div class="rounded-lg border border-[#3B4A5A]/25 bg-[#FAF7F2] p-3">
            <span class="font-mono-num text-[11px] font-extrabold text-[#3B4A5A]">
              域 1 · 独立随机（前 34 抽）
            </span>
            <p class="mt-1 text-xs leading-relaxed text-[#1E2229]">
              未进软保底区间时每张卡严格独立同分布，连续未出高阶不改变下一次基础概率，亦无“连黑补偿暗改”。
            </p>
          </div>
          <div class="rounded-lg border border-[#8A4B08]/25 bg-[#FAF7F2] p-3">
            <span class="font-mono-num text-[11px] font-extrabold text-[#8A4B08]">
              域 2 · 贝叶斯软保底更新（≥35 / ≥100）
            </span>
            <p class="mt-1 text-xs leading-relaxed text-[#1E2229]">
              跨过 35/100 抽起，规则显式叠加 +2.5%/+0.4% 条件概率；越接近硬保底越期待，属于完全理性的贝叶斯更新。
            </p>
          </div>
          <div class="rounded-lg border border-[#2D5A47]/25 bg-[#FAF7F2] p-3">
            <span class="font-mono-num text-[11px] font-extrabold text-[#2D5A47]">
              域 3 · 有限样本热手错觉与行为恢复
            </span>
            <p class="mt-1 text-xs leading-relaxed text-[#1E2229]">
              小样本内的连出或停顿均服从真实二项方差；单点微集合钩子基于奥夫相金娜行为恢复效应，而非催促焦虑。
            </p>
          </div>
        </div>
      </div>

      <!-- 4-Dimension Real-Time Local Psychological Profile -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">维度 1 · 仪式感 vs 效率</span>
          <p class="mt-1 text-sm font-bold text-[#181B20]">
            {ARCHETYPE_TEXT[psychProfile.ritualVsEfficiency.archetype]}
          </p>
          <p class="mt-1 font-mono-num text-[11px] text-[#474D57]">
            手动撕包占比 {Math.round(psychProfile.ritualVsEfficiency.dragRate * 100)}% · 极速/跳过占比 {Math.round(psychProfile.ritualVsEfficiency.fastOrSkipRate * 100)}%
            {#if psychProfile.ritualVsEfficiency.medianInterPullMs !== null}
              · 纯决策中位 {(psychProfile.ritualVsEfficiency.medianInterPullMs / 1000).toFixed(1)}s
            {/if}
          </p>
        </div>

        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">维度 2 · 保底目标梯度与 50% 折点</span>
          {#if psychProfile.goalGradientSensitivity.sampleSufficient && psychProfile.goalGradientSensitivity.speedupPct !== null}
            <p class="mt-1 text-sm font-bold text-[#181B20]">
              逼近软保底后决策节奏 {psychProfile.goalGradientSensitivity.speedupPct > 0 ? "提速" : "放缓"}
              {Math.abs(psychProfile.goalGradientSensitivity.speedupPct)}%
            </p>
            <p class="mt-1 font-mono-num text-[11px] text-[#474D57]">
              低保底 {((psychProfile.goalGradientSensitivity.baselineMedianMs ?? 0) / 1000).toFixed(1)}s vs 软保底区 {((psychProfile.goalGradientSensitivity.nearPityMedianMs ?? 0) / 1000).toFixed(1)}s
              {#if psychProfile.goalGradientSensitivity.halfShiftPct !== null}
                · 前后半程变化 {psychProfile.goalGradientSensitivity.halfShiftPct > 0 ? "+" : ""}{psychProfile.goalGradientSensitivity.halfShiftPct}%
              {/if}
            </p>
          {:else}
            <p class="mt-1 text-sm font-bold text-[#181B20]">样本积累中（需跨过首轮软保底区间）</p>
            <p class="mt-1 text-[11px] text-[#474D57]">
              仅统计第 4 包后纯净决策间隔，比较前/后半程（25 抽折点）及 ≥35 软保底区节奏。
            </p>
          {/if}
          {#if psychProfile.saturationDiagnostic.satiationFlag}
            <p class="mt-1 font-mono-num text-[11px] font-semibold text-[#8A4B08]">
              防饱和提示：末段 1/3 跳过率偏高（{Math.round(psychProfile.saturationDiagnostic.lateThirdSkipRate * 100)}%），建议转去翻画册或适时休整。
            </p>
          {/if}
        </div>

        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">维度 3 · 空包应对画像</span>
          <p class="mt-1 text-sm font-bold text-[#181B20]">
            {PERSONA_TEXT[psychProfile.zeroPackPersona.persona]}
          </p>
          <p class="mt-1 font-mono-num text-[11px] text-[#474D57]">
            球探速判 {psychProfile.zeroPackPersona.blitzCount} 次 · 补给/锻造 {psychProfile.zeroPackPersona.craftAndSupplyCount} 次 · 连开 {psychProfile.zeroPackPersona.multiPullCount} 次
          </p>
        </div>

        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">维度 4 · 精确条件概率 vs 欧气 Z-Score</span>
          <p class="mt-1 text-sm font-bold text-[#181B20]">
            Z = {psychProfile.luckZScore.compositeZ > 0 ? "+" : ""}{psychProfile.luckZScore.compositeZ}（超越 {psychProfile.luckZScore.percentile}% 理论分布）
          </p>
          <p class="mt-1 text-[11px] text-[#474D57]">
            {VERDICT_TEXT[psychProfile.luckZScore.verdict]} · 共 {psychProfile.luckZScore.totalCards} 张（SSR+ 实出 {psychProfile.luckZScore.ssrPlus.observed} / 精确期望 {psychProfile.luckZScore.ssrPlus.expected}）
          </p>
        </div>
      </div>

      <!-- Interactive Experiment Sandbox Arm Switcher (incl. D_dynamic_small_area) -->
      <div class="rounded-xl border border-[#181B20]/16 bg-[#FFFFFF] p-3.5">
        <h3 class="text-xs font-bold text-[#181B20]">
          Phase 1 双层正交实验沙盒（自由切换体验差异 · 底层真实概率恒定不变）
        </h3>
        <div class="mt-3 flex flex-col gap-3">
          {#each SANDBOX_LAYERS as layer (layer.layerId)}
            {@const currentArm = appStore.arms[layer.layerId]}
            <div class="rounded-lg bg-[#F5F2EB] p-2.5">
              <p class="text-xs font-bold text-[#181B20]">{layer.title}</p>
              <p class="mt-0.5 text-[11px] text-[#474D57]">{layer.subtitle}</p>
              <div class="mt-2 flex flex-wrap gap-1.5">
                {#each layer.arms as arm (arm.id)}
                  <button
                    type="button"
                    onclick={() => appStore.switchSandboxArm(layer.layerId, arm.id)}
                    aria-pressed={currentArm === arm.id}
                    class={`hit-target rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      currentArm === arm.id
                        ? "border-[#B84400] bg-[#B84400] text-[#FFFFFF]"
                        : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] hover:bg-[#EAE5DA]"
                    }`}
                  >
                    {arm.label}
                  </button>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>

      <!-- Optional Single-Item Anonymous Micro-Survey -->
      {#if !appStore.surveySubmittedIds["exit_survey"]}
        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <h3 class="text-xs font-bold text-[#181B20]">可选匿名 1 题主观反馈（验证客观指标与主观愉悦度的一致性）</h3>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <span class="text-xs text-[#474D57]">整体抽卡节奏满意度 (1–5)：</span>
            {#each [1, 2, 3, 4, 5] as n}
              <button
                type="button"
                onclick={() => (surveyScore = n as 1 | 2 | 3 | 4 | 5)}
                class={`hit-target inline-flex items-center justify-center rounded-lg border px-2.5 py-1 font-mono-num text-xs font-bold ${
                  surveyScore === n
                    ? "border-[#B84400] bg-[#B84400] text-[#FFFFFF]"
                    : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20]"
                }`}
              >
                {n}
              </button>
            {/each}
          </div>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <label for="stop-reason-select" class="text-xs text-[#474D57]">如果现在停手，最主要原因是：</label>
            <select
              id="stop-reason-select"
              bind:value={surveyStopReason}
              class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#181B20]"
            >
              <option value="curious_done">体验完实验原理心满意足</option>
              <option value="got_target">抽到了喜欢的选手</option>
              <option value="no_packs">卡包开完了</option>
              <option value="time_up">只是碎片时间试玩</option>
              <option value="bored">觉得节奏偏慢/无聊</option>
            </select>
            <button
              type="button"
              onclick={() =>
                void appStore.submitMicroSurvey("exit_survey", surveyScore, surveyStopReason)}
              class="hit-target rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
            >
              提交匿名反馈
            </button>
          </div>
        </div>
      {/if}
    {/if}
  {:else}
    <!-- TAB 3: Privacy Controls, GPC & Under-16 Guidance -->
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
        <div>
          <p class="text-sm font-bold text-[#181B20]">匿名行为实验遥测开关</p>
          <p class="mt-0.5 text-xs text-[#474D57]">
            {#if telemetryState.gpcDetected}
              已检测到浏览器 Global Privacy Control (GPC) 信号，已默认关闭遥测。
            {:else}
              关闭后立即停止一切事件上报（0 网络请求），本地游戏进度与抽卡体验完全不受影响。
            {/if}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={telemetryState.enabled}
          onclick={() => appStore.setTelemetryEnabled(!telemetryState.enabled)}
          class={`hit-target rounded-full px-4 py-1.5 text-xs font-bold transition ${
            telemetryState.enabled
              ? "bg-[#047857] text-[#FFFFFF]"
              : "bg-[#555C66] text-[#FFFFFF]"
          }`}
        >
          {telemetryState.enabled ? "已开启 · 点击关闭" : "已关闭 · 点击开启"}
        </button>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          onclick={() => appStore.resetAnonSessionId()}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          重置纯内存匿名 ID（刷新分桶）
        </button>
        <button
          type="button"
          onclick={downloadSessionTelemetry}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          下载本次会话遥测 JSON
        </button>
      </div>

      <div class="rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#474D57]">
        <h3 class="text-sm font-bold text-[#181B20]">完整隐私声明与行为研究伦理边界</h3>
        <ul class="mt-2 list-disc space-y-1.5 pl-4">
          <li>
            <strong>零变现纯免费个人作品集研究：</strong>本应用为个人交互设计与行为心理学实验作品，无任何充值、付费道具或商业广告。
          </li>
          <li>
            <strong>零跨会话追踪与零终端遥测写入：</strong>遥测仅使用页面内存中的随机 UUID v4，不写入任何 Cookie、localStorage 或 IndexedDB；页面关闭即销毁。浏览器 localStorage 仅保存你的本地游戏进度与本地偏好（音量滑块数值绝不进遥测）。
          </li>
          <li>
            <strong>零个人身份信息收集：</strong>不要求账号登录，不采集姓名、邮箱、精确设备指纹、原始浏览器标识或来源网络地址；时间戳仅记录相对页面打开的毫秒偏移，服务端只存粗粒度 UTC 日期。
          </li>
          <li>
            <strong>严守概率诚实红线：</strong>所有实验分组只调整界面呈现或零空窗微循环，<strong>绝对不会</strong>暗改单卡真实掉率或隐藏保底阈值。
          </li>
          <li>
            <strong>未满 16 周岁访客提示：</strong>本项目面向成年玩家与交互研究评审。若你未满 16 周岁，请点击上方按钮关闭匿名实验记录或在监护人知情下体验。
          </li>
        </ul>
      </div>
    </div>
  {/if}
</div>
