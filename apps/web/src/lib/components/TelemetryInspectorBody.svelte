<script lang="ts">
  import {
    PHASE1_EXPERIMENT_LAYERS,
    computeLocalPsychProfile,
    type ExperimentLayerId,
    type StopReasonCode,
  } from "@ow-pro-cards/core";
  import { TEST_IDS, i18n, type TelemetryFieldKey } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";

  const FIELD_KEYS: readonly TelemetryFieldKey[] = [
    "schema_v",
    "app_v",
    "exp_v",
    "sid",
    "is_reset_sid",
    "lab_override",
    "exp_arms",
    "ctx",
    "t_rel_ms",
    "inter_pull_ms",
    "decision_inter_pull_ms",
    "climax_hold_ms",
    "all_dup_low",
    "ssr_pity_before",
    "ur_pity_before",
    "end_trigger",
  ];

  const STOP_REASON_CODES: readonly StopReasonCode[] = [
    "curious_done",
    "got_target",
    "no_packs",
    "time_up",
    "bored",
  ];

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

  let selfTestState = $state<{ ok: boolean; status: number } | null>(null);
  let selfTestBusy = $state(false);
  let surveyScore = $state<1 | 2 | 3 | 4 | 5>(4);
  let surveyStopReason = $state<StopReasonCode>("curious_done");

  async function runManualSelfTest(): Promise<void> {
    selfTestBusy = true;
    selfTestState = null;
    const res = await appStore.telemetry.sendManualSelfTest();
    selfTestBusy = false;
    selfTestState = { ok: res.ok, status: res.status };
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

  // Sandbox exposes D_dynamic_small_area alongside the 3 Phase 1 Exp 2 arms (S8)
  const sandboxLayers = $derived.by((): readonly {
    layerId: ExperimentLayerId;
    title: string;
    subtitle: string;
    arms: readonly { id: string; label: string }[];
  }[] => {
    const sl = i18n.m.inspector.sandboxLayers;
    return [
      {
        layerId: "layer_framing",
        title: sl.framing.title,
        subtitle: sl.framing.subtitle,
        arms: [
          { id: "A_opaque", label: sl.framing.arms.A_opaque },
          { id: "B_count_up", label: sl.framing.arms.B_count_up },
          { id: "C_countdown", label: sl.framing.arms.C_countdown },
          { id: "D_dynamic_small_area", label: sl.framing.arms.D_dynamic_small_area },
        ],
      },
      {
        layerId: "layer_loop",
        title: sl.loop.title,
        subtitle: sl.loop.subtitle,
        arms: [
          { id: "A_timer_gate", label: sl.loop.arms.A_timer_gate },
          { id: "C_full_zero_deadtime", label: sl.loop.arms.C_full_zero_deadtime },
        ],
      },
    ];
  });

  // Keep PHASE1_EXPERIMENT_LAYERS reference aligned for type clarity
  const activeLayerCount = PHASE1_EXPERIMENT_LAYERS.length;
</script>

<div class="flex flex-col gap-4">
  <!-- Hard Trust Verification Badges -->
  <div class="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px]">
    <span class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857]">
      {i18n.m.inspector.badgeThirdParty}
    </span>
    <span class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857]">
      {i18n.m.inspector.badgeCookies}
    </span>
    <span class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857]">
      {i18n.m.inspector.badgeLocalTelemetry}
    </span>
    <span class="rounded-full border border-[#181B20]/16 bg-[#EAE5DA] px-2.5 py-0.5 font-semibold text-[#181B20]">
      {i18n.m.inspector.badgeSessionStatus(
        telemetryState.dryRun ? "dry_run" : telemetryState.enabled ? "enabled" : "disabled",
      )}
    </span>
  </div>

  <!-- Sub-navigation Tabs -->
  <div
    class="flex flex-wrap gap-1.5 border-b border-[#181B20]/12 pb-2"
    role="tablist"
    aria-label={i18n.m.inspector.tablistAria}
  >
    {#each [
      {
        id: "stream" as const,
        testId: TEST_IDS.inspectorTabStream,
        label: i18n.m.inspector.tabStream(telemetryState.events.length),
      },
      {
        id: "debrief" as const,
        testId: TEST_IDS.inspectorTabDebrief,
        label: debriefUnlocked
          ? i18n.m.inspector.tabDebriefUnlocked
          : i18n.m.inspector.tabDebriefLocked(
              appStore.committed.totalPacksOpened,
              debriefThreshold,
            ),
      },
      {
        id: "privacy" as const,
        testId: TEST_IDS.inspectorTabPrivacy,
        label: i18n.m.inspector.tabPrivacy,
      },
    ] as item (item.id)}
      <button
        type="button"
        role="tab"
        data-testid={item.testId}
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
          {i18n.m.inspector.dryRunBannerTitle}
        </p>
        <p class="mt-1 text-[#474D57]">
          {i18n.m.inspector.dryRunBannerDesc}
        </p>
        <div class="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selfTestBusy}
            onclick={runManualSelfTest}
            class="hit-target rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400] disabled:opacity-50"
          >
            {selfTestBusy ? i18n.m.inspector.selfTestSending : i18n.m.inspector.selfTestBtn}
          </button>
          {#if selfTestState}
            <span class="font-mono-num text-[11px] font-semibold text-[#181B20]">
              {selfTestState.ok
                ? i18n.m.inspector.selfTestOk(selfTestState.status)
                : i18n.m.inspector.selfTestErr(selfTestState.status)}
            </span>
          {/if}
        </div>
      </div>
    {/if}

    <div class="grid grid-cols-1 gap-2.5 rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3 font-mono-num text-xs sm:grid-cols-2">
      <div>
        <span class="text-[11px] text-[#555C66]">{i18n.m.inspector.sidLabel}</span>
        <p class="break-all font-bold text-[#181B20]">{telemetryState.sid}</p>
      </div>
      <div class="flex flex-col gap-0.5">
        <span class="text-[11px] text-[#555C66]">
          {i18n.m.inspector.queueAndLayersLabel(activeLayerCount)}
        </span>
        <p class="text-[#181B20]">
          {i18n.m.inspector.queuedEventsLabel} <strong>{telemetryState.queued}</strong> · lab_override:
          <strong>
            {telemetryState.labOverride ? `true (${i18n.m.inspector.labOverrideExcluded})` : "false"}
          </strong>
        </p>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold text-[#181B20]">
          {i18n.m.inspector.recentBatchesTitle}
        </h3>
        {#if telemetryState.queued > 0 && !telemetryState.dryRun && telemetryState.enabled}
          <button
            type="button"
            onclick={() => void appStore.telemetry.flush("manual")}
            class="hit-target rounded-md border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
          >
            {i18n.m.inspector.flushNowBtn(telemetryState.queued)}
          </button>
        {/if}
      </div>

      {#if telemetryState.batches.length === 0}
        <!-- F9: Accurate 15 events / 15 seconds cadence copy! -->
        <p class="rounded-lg border border-dashed border-[#181B20]/20 p-3 text-xs text-[#555C66]">
          {i18n.m.inspector.noBatchesNotice}
        </p>
      {:else}
        <div class="flex flex-col gap-2">
          {#each telemetryState.batches.slice(0, 5) as batch (batch.id)}
            <details class="rounded-lg border border-[#181B20]/14 bg-[#FFFFFF]" open={batch === telemetryState.batches[0]}>
              <summary class="flex cursor-pointer items-center justify-between px-3 py-2 font-mono-num text-[11px] font-semibold text-[#181B20]">
                <span>
                  {i18n.m.inspector.batchSummary(
                    batch.status,
                    batch.httpStatus,
                    batch.payload.events.length,
                  )}
                </span>
                <span class="text-[#555C66]">{batch.byteLength} B</span>
              </summary>
              <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
              <pre
                tabindex="0"
                class="max-h-56 overflow-auto border-t border-[#181B20]/10 bg-[#181B20] p-3 font-mono-num text-[11px] leading-relaxed text-[#F5F2EB] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#F06A00]"
              >{JSON.stringify(batch.payload, null, 2)}</pre>
            </details>
          {/each}
        </div>
      {/if}
    </div>

    <details class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3">
      <summary class="cursor-pointer text-xs font-bold text-[#181B20]">
        {i18n.m.inspector.fieldDocsSummary}
      </summary>
      <dl class="mt-2.5 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
        {#each FIELD_KEYS as key (key)}
          <div class="rounded-lg bg-[#FFFFFF] px-2.5 py-1.5">
            <dt class="font-mono-num text-[11px] font-bold text-[#B84400]">{key}</dt>
            <dd class="mt-0.5 text-[11px] text-[#474D57]">
              {i18n.m.inspector.fieldAnnotations[key]}
            </dd>
          </div>
        {/each}
      </dl>
    </details>
  {:else if tab === "debrief"}
    <!-- TAB 2: S8 Chapter 1 — Three-Domain Randomness x 4-Dimension Local Psych Profile -->
    {#if !debriefUnlocked}
      <div class="rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-4">
        <h3 class="text-sm font-bold text-[#181B20]">
          {i18n.m.inspector.debriefLockedTitle(debriefThreshold)}
        </h3>
        <p class="mt-1 text-xs leading-relaxed text-[#474D57]">
          {i18n.m.inspector.debriefLockedDesc(appStore.committed.totalPacksOpened)}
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
          {i18n.m.inspector.debriefUnlockEarlyBtn}
        </button>
      </div>
    {:else}
      <!-- S8 Swiss Editorial Three-Domain Randomness Module (#3B4A5A / #8A4B08 / #2D5A47) -->
      <div class="rounded-xl border border-[#181B20]/14 bg-[#F4EFE6] p-3.5">
        <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#1E2229]">
          {i18n.m.inspector.chapter1Title}
        </span>
        <div class="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <div class="rounded-lg border border-[#3B4A5A]/25 bg-[#FAF7F2] p-3">
            <span class="font-mono-num text-[11px] font-extrabold text-[#3B4A5A]">
              {i18n.m.inspector.domain1Title}
            </span>
            <p class="mt-1 text-xs leading-relaxed text-[#1E2229]">
              {i18n.m.inspector.domain1Desc}
            </p>
          </div>
          <div class="rounded-lg border border-[#8A4B08]/25 bg-[#FAF7F2] p-3">
            <span class="font-mono-num text-[11px] font-extrabold text-[#8A4B08]">
              {i18n.m.inspector.domain2Title}
            </span>
            <p class="mt-1 text-xs leading-relaxed text-[#1E2229]">
              {i18n.m.inspector.domain2Desc}
            </p>
          </div>
          <div class="rounded-lg border border-[#2D5A47]/25 bg-[#FAF7F2] p-3">
            <span class="font-mono-num text-[11px] font-extrabold text-[#2D5A47]">
              {i18n.m.inspector.domain3Title}
            </span>
            <p class="mt-1 text-xs leading-relaxed text-[#1E2229]">
              {i18n.m.inspector.domain3Desc}
            </p>
          </div>
        </div>
      </div>

      <!-- 4-Dimension Real-Time Local Psychological Profile -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">
            {i18n.m.inspector.dim1Title}
          </span>
          <p class="mt-1 text-sm font-bold text-[#181B20]">
            {i18n.m.inspector.archetypes[psychProfile.ritualVsEfficiency.archetype]}
          </p>
          <p class="mt-1 font-mono-num text-[11px] text-[#474D57]">
            {i18n.m.inspector.dim1Stats(
              Math.round(psychProfile.ritualVsEfficiency.dragRate * 100),
              Math.round(psychProfile.ritualVsEfficiency.fastOrSkipRate * 100),
              psychProfile.ritualVsEfficiency.medianInterPullMs !== null
                ? (psychProfile.ritualVsEfficiency.medianInterPullMs / 1000).toFixed(1)
                : null,
            )}
          </p>
        </div>

        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">
            {i18n.m.inspector.dim2Title}
          </span>
          {#if psychProfile.goalGradientSensitivity.sampleSufficient && psychProfile.goalGradientSensitivity.speedupPct !== null}
            <p class="mt-1 text-sm font-bold text-[#181B20]">
              {i18n.m.inspector.dim2Trend(
                psychProfile.goalGradientSensitivity.speedupPct > 0,
                Math.abs(psychProfile.goalGradientSensitivity.speedupPct),
              )}
            </p>
            <p class="mt-1 font-mono-num text-[11px] text-[#474D57]">
              {i18n.m.inspector.dim2Stats(
                ((psychProfile.goalGradientSensitivity.baselineMedianMs ?? 0) / 1000).toFixed(1),
                ((psychProfile.goalGradientSensitivity.nearPityMedianMs ?? 0) / 1000).toFixed(1),
                psychProfile.goalGradientSensitivity.halfShiftPct,
              )}
            </p>
          {:else}
            <p class="mt-1 text-sm font-bold text-[#181B20]">{i18n.m.inspector.dim2Collecting}</p>
            <p class="mt-1 text-[11px] text-[#474D57]">
              {i18n.m.inspector.dim2CollectingDesc}
            </p>
          {/if}
          {#if psychProfile.saturationDiagnostic.satiationFlag}
            <p class="mt-1 font-mono-num text-[11px] font-semibold text-[#8A4B08]">
              {i18n.m.inspector.dim2SaturationWarn(
                Math.round(psychProfile.saturationDiagnostic.lateThirdSkipRate * 100),
              )}
            </p>
          {/if}
        </div>

        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">
            {i18n.m.inspector.dim3Title}
          </span>
          <p class="mt-1 text-sm font-bold text-[#181B20]">
            {i18n.m.inspector.personas[psychProfile.zeroPackPersona.persona]}
          </p>
          <p class="mt-1 font-mono-num text-[11px] text-[#474D57]">
            {i18n.m.inspector.dim3Stats(
              psychProfile.zeroPackPersona.blitzCount,
              psychProfile.zeroPackPersona.craftAndSupplyCount,
              psychProfile.zeroPackPersona.multiPullCount,
            )}
          </p>
        </div>

        <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">
            {i18n.m.inspector.dim4Title}
          </span>
          <p class="mt-1 text-sm font-bold text-[#181B20]">
            {i18n.m.inspector.dim4ZScore(
              `${psychProfile.luckZScore.compositeZ > 0 ? "+" : ""}${psychProfile.luckZScore.compositeZ}`,
              psychProfile.luckZScore.percentile,
            )}
          </p>
          <p class="mt-1 text-[11px] text-[#474D57]">
            {i18n.m.inspector.dim4Stats(
              i18n.m.inspector.verdicts[psychProfile.luckZScore.verdict],
              psychProfile.luckZScore.totalCards,
              psychProfile.luckZScore.ssrPlus.observed,
              psychProfile.luckZScore.ssrPlus.expected,
            )}
          </p>
        </div>
      </div>

      <!-- Interactive Experiment Sandbox Arm Switcher (incl. D_dynamic_small_area) -->
      <div class="rounded-xl border border-[#181B20]/16 bg-[#FFFFFF] p-3.5">
        <h3 class="text-xs font-bold text-[#181B20]">
          {i18n.m.inspector.sandboxTitle}
        </h3>
        <div class="mt-3 flex flex-col gap-3">
          {#each sandboxLayers as layer (layer.layerId)}
            {@const currentArm = appStore.arms[layer.layerId]}
            <div class="rounded-lg bg-[#F5F2EB] p-2.5">
              <p class="text-xs font-bold text-[#181B20]">{layer.title}</p>
              <p class="mt-0.5 text-[11px] text-[#474D57]">{layer.subtitle}</p>
              <div class="mt-2 flex flex-wrap gap-1.5">
                {#each layer.arms as arm (arm.id)}
                  <button
                    type="button"
                    data-testid={`${TEST_IDS.sandboxArmPrefix}${arm.id}`}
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
          <h3 class="text-xs font-bold text-[#181B20]">{i18n.m.inspector.surveyTitle}</h3>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <span class="text-xs text-[#474D57]">{i18n.m.inspector.surveyRatingLabel}</span>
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
            <label for="stop-reason-select" class="text-xs text-[#474D57]">
              {i18n.m.inspector.surveyStopReasonLabel}
            </label>
            <select
              id="stop-reason-select"
              bind:value={surveyStopReason}
              class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#181B20]"
            >
              {#each STOP_REASON_CODES as code (code)}
                <option value={code}>{i18n.m.inspector.stopReasons[code]}</option>
              {/each}
            </select>
            <button
              type="button"
              onclick={() =>
                void appStore.submitMicroSurvey("exit_survey", surveyScore, surveyStopReason)}
              class="hit-target rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
            >
              {i18n.m.inspector.surveySubmitBtn}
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
          <p class="text-sm font-bold text-[#181B20]">{i18n.m.inspector.privacyToggleTitle}</p>
          <p class="mt-0.5 text-xs text-[#474D57]">
            {telemetryState.gpcDetected
              ? i18n.m.inspector.privacyGpcNotice
              : i18n.m.inspector.privacyToggleDesc}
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
          {telemetryState.enabled
            ? i18n.m.inspector.privacySwitchOn
            : i18n.m.inspector.privacySwitchOff}
        </button>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          onclick={() => appStore.resetAnonSessionId()}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          {i18n.m.inspector.resetSidBtn}
        </button>
        <button
          type="button"
          onclick={downloadSessionTelemetry}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          {i18n.m.inspector.downloadTelemetryBtn}
        </button>
      </div>

      <div class="rounded-xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#474D57]">
        <h3 class="text-sm font-bold text-[#181B20]">{i18n.m.inspector.ethicsHeading}</h3>
        <ul class="mt-2 list-disc space-y-1.5 pl-4">
          {#each i18n.ready ? i18n.m.inspector.ethicsBullets : [] as bullet (bullet.strong)}
            <li>
              <strong>{bullet.strong}</strong>{bullet.text}
            </li>
          {/each}
        </ul>
      </div>
    </div>
  {/if}
</div>
