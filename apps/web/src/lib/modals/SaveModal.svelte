<script lang="ts">
  import ModalShell from "../components/ModalShell.svelte";
  import { BOOT_MESSAGES, TEST_IDS, i18n, type Locale } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

  const LANG_OPTIONS: readonly { locale: Locale; label: string; testId: string }[] = [
    { locale: "zh", label: BOOT_MESSAGES.zh.langName, testId: TEST_IDS.saveLangZh },
    { locale: "en", label: BOOT_MESSAGES.en.langName, testId: TEST_IDS.saveLangEn },
    { locale: "es", label: BOOT_MESSAGES.es.langName, testId: TEST_IDS.saveLangEs },
  ];

  const prefs = $derived(appStore.committed.preferences);
  const volumePct = $derived(Math.round(prefs.audioVolume * 100));

  let exportText = $state("");
  let showFallbackTextarea = $state(false);
  let copyStatusKind = $state<"ok" | "fallback" | null>(null);

  let importText = $state("");
  let importEmptyError = $state(false);
  let importResult = $state<{ ok: boolean; summary: string } | null>(null);
  let confirmReset = $state(false);

  async function handleCopySave(): Promise<void> {
    const json = appStore.exportSaveJson();
    exportText = json;
    copyStatusKind = null;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(json);
      copyStatusKind = "ok";
    } catch {
      showFallbackTextarea = true;
      copyStatusKind = "fallback";
    }
  }

  function handleDownloadSave(): void {
    const json = appStore.exportSaveJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ow-pro-cards-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportSubmit(): Promise<void> {
    if (!importText.trim()) {
      importEmptyError = true;
      importResult = null;
      return;
    }
    importEmptyError = false;
    importResult = await appStore.importSaveJson(importText);
  }

  function handleFileChange(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      importText = typeof reader.result === "string" ? reader.result : "";
      importEmptyError = false;
      importResult = await appStore.importSaveJson(importText);
    };
    reader.readAsText(file);
  }
</script>

<ModalShell
  titleId="save-modal-title"
  title={i18n.m.save.title}
  subtitle={i18n.m.save.subtitle}
  {onClose}
>
  <div class="flex flex-col gap-4">
    <!-- Language Selector -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 class="text-sm font-bold text-[#181B20]">{i18n.m.save.languageHeading}</h3>
          <p class="mt-0.5 text-xs text-[#474D57]">{i18n.m.save.languageHint}</p>
        </div>
        <div
          class="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label={i18n.m.topBar.langGroupAria}
        >
          {#each LANG_OPTIONS as opt (opt.locale)}
            <button
              type="button"
              data-testid={opt.testId}
              aria-pressed={i18n.locale === opt.locale}
              onclick={() => void appStore.setLocale(opt.locale)}
              class={`hit-target rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                i18n.locale === opt.locale
                  ? "border-[#181B20] bg-[#181B20] text-[#F5F2EB]"
                  : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] hover:border-[#B84400]"
              }`}
            >
              {opt.label}
            </button>
          {/each}
        </div>
      </div>
    </div>

    <!-- Audio, Pacing & Vestibular Accessibility Preferences -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">{i18n.m.save.audioPacingHeading}</h3>

      <!-- Power-law master volume slider -->
      <div class="mt-2.5 flex flex-col gap-1.5 rounded-lg bg-[#FFFFFF] p-3">
        <div class="flex items-center justify-between gap-2 text-xs">
          <label for="audio-volume-slider" class="font-bold text-[#181B20]">
            {i18n.m.save.volumeLabel}
          </label>
          <span class="font-mono-num font-extrabold text-[#B84400]">
            {prefs.audioMuted ? i18n.m.save.mutedLabel : `${volumePct}%`}
          </span>
        </div>
        <input
          id="audio-volume-slider"
          type="range"
          min="0"
          max="100"
          step="5"
          value={volumePct}
          oninput={(e) => appStore.setAudioVolume(Number(e.currentTarget.value) / 100)}
          class="w-full accent-[#B84400]"
        />
        <p class="text-[11px] text-[#555C66]">
          {i18n.m.save.volumeHint}
        </p>
      </div>

      <!-- Toggle Switches -->
      <div class="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">{i18n.m.save.fastModeTitle}</p>
            <p class="text-[11px] text-[#555C66]">{i18n.m.save.fastModeDesc}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.fastMode}
            onclick={() => appStore.toggleFastMode()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.fastMode ? "bg-[#B84400] text-[#FFFFFF]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.fastMode ? i18n.m.common.on : i18n.m.common.off}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">{i18n.m.save.slowRollTitle}</p>
            <p class="text-[11px] text-[#555C66]">{i18n.m.save.slowRollDesc}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.slowRollEnabled}
            onclick={() => appStore.toggleSlowRoll()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.slowRollEnabled ? "bg-[#181B20] text-[#F5F2EB]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.slowRollEnabled ? i18n.m.common.on : i18n.m.common.off}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">{i18n.m.save.smartSuspenseTitle}</p>
            <p class="text-[11px] text-[#555C66]">{i18n.m.save.smartSuspenseDesc}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.smartSuspenseProtect}
            onclick={() => appStore.toggleSmartSuspense()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.smartSuspenseProtect ? "bg-[#181B20] text-[#F5F2EB]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.smartSuspenseProtect ? i18n.m.common.on : i18n.m.common.off}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">{i18n.m.save.gyroTitle}</p>
            <p class="text-[11px] text-[#555C66]">{i18n.m.save.gyroDesc}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.gyroTiltEnabled}
            onclick={() => void appStore.toggleGyroTilt()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.gyroTiltEnabled ? "bg-[#181B20] text-[#F5F2EB]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.gyroTiltEnabled ? i18n.m.common.on : i18n.m.common.off}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">{i18n.m.save.reducedMotionTitle}</p>
            <p class="text-[11px] text-[#555C66]">{i18n.m.save.reducedMotionDesc}</p>
          </div>
          <button
            type="button"
            onclick={() =>
              appStore.setReducedMotionOverride(
                prefs.reducedMotionOverride === null
                  ? true
                  : prefs.reducedMotionOverride === true
                    ? false
                    : null,
              )}
            class="hit-target shrink-0 rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#181B20]"
          >
            {prefs.reducedMotionOverride === null
              ? i18n.m.save.rmFollowSystem
              : prefs.reducedMotionOverride
                ? i18n.m.save.rmForceReduced
                : i18n.m.save.rmStandard}
          </button>
        </div>
      </div>
    </div>

    <!-- Export -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">{i18n.m.save.exportHeading}</h3>
      <p class="mt-0.5 text-xs text-[#474D57]">
        {i18n.m.save.exportStats(
          appStore.committed.level,
          appStore.committed.totalPacksOpened,
          Object.values(appStore.committed.collection).filter((n) => n > 0).length,
          Object.keys(appStore.committed.sealedFolioIds).length,
        )}
      </p>
      <div class="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          onclick={() => void handleCopySave()}
          class="hit-target rounded-lg bg-[#181B20] px-3.5 py-2 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
        >
          {i18n.m.save.copyJsonBtn}
        </button>
        <button
          type="button"
          onclick={handleDownloadSave}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          {i18n.m.save.downloadJsonBtn}
        </button>
        <button
          type="button"
          onclick={() => {
            exportText = appStore.exportSaveJson();
            showFallbackTextarea = !showFallbackTextarea;
          }}
          class="hit-target rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
        >
          {showFallbackTextarea ? i18n.m.save.hidePlaintextBtn : i18n.m.save.showPlaintextBtn}
        </button>
      </div>

      {#if copyStatusKind}
        <p class="mt-2 text-xs font-semibold text-[#B84400]" role="status">
          {copyStatusKind === "ok" ? i18n.m.save.copySuccess : i18n.m.save.copyFallback}
        </p>
      {/if}

      {#if showFallbackTextarea}
        <label for="save-export-readonly" class="mt-2 block text-[11px] font-semibold text-[#474D57]">
          {i18n.m.save.readonlyPlaintextLabel}
        </label>
        <textarea
          id="save-export-readonly"
          readonly
          value={exportText}
          onclick={(e) => e.currentTarget.select()}
          rows="5"
          class="mt-1 w-full rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] p-2 font-mono-num text-[11px] text-[#181B20]"
        ></textarea>
      {/if}
    </div>

    <!-- Import -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">{i18n.m.save.importHeading}</h3>
      <p class="mt-0.5 text-xs text-[#474D57]">
        {i18n.m.save.importDesc}
      </p>

      <div class="mt-2.5 flex flex-wrap items-center gap-2">
        <label class="hit-target inline-flex cursor-pointer items-center rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]">
          {i18n.m.save.chooseFileBtn}
          <input type="file" accept=".json,application/json" onchange={handleFileChange} class="sr-only" />
        </label>
      </div>

      <label for="save-import-input" class="mt-2.5 block text-[11px] font-semibold text-[#474D57]">
        {i18n.m.save.pasteJsonLabel}
      </label>
      <textarea
        id="save-import-input"
        bind:value={importText}
        rows="4"
        placeholder={'{"schemaVersion": 1, ...}'}
        class="mt-1 w-full rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] p-2 font-mono-num text-[11px] text-[#181B20]"
      ></textarea>

      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onclick={handleImportSubmit}
          class="hit-target rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
        >
          {i18n.m.save.validateImportBtn}
        </button>
        {#if importEmptyError}
          <span class="text-xs font-semibold text-[#BE123C]" role="status">
            {i18n.m.save.importEmptyPrompt}
          </span>
        {:else if importResult}
          <span
            class={`text-xs font-semibold ${importResult.ok ? "text-[#047857]" : "text-[#BE123C]"}`}
            role="status"
          >
            {importResult.summary}
          </span>
        {/if}
      </div>
    </div>

    <!-- Reset -->
    <div class="rounded-xl border border-[#BE123C]/25 bg-[#FFF1F2]/70 p-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-[#BE123C]">{i18n.m.save.resetHeading}</h3>
          <p class="text-xs text-[#474D57]">{i18n.m.save.resetDesc}</p>
        </div>
        {#if !confirmReset}
          <button
            type="button"
            onclick={() => (confirmReset = true)}
            class="hit-target rounded-lg border border-[#BE123C]/40 bg-[#FFFFFF] px-3 py-1.5 text-xs font-bold text-[#BE123C] hover:bg-[#FFF1F2]"
          >
            {i18n.m.save.resetBtn}
          </button>
        {:else}
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              onclick={() => {
                appStore.resetLocalSave();
                confirmReset = false;
              }}
              class="hit-target rounded-lg bg-[#BE123C] px-3 py-1.5 text-xs font-bold text-[#FFFFFF]"
            >
              {i18n.m.save.confirmResetBtn}
            </button>
            <button
              type="button"
              onclick={() => (confirmReset = false)}
              class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20]"
            >
              {i18n.m.common.cancel}
            </button>
          </div>
        {/if}
      </div>
    </div>

    <!-- Concise Privacy Note & Data Attribution -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F3EFE6] p-3.5 text-xs text-[#474D57]">
      <h3 class="text-sm font-bold text-[#181B20]">{i18n.m.save.aboutHeading}</h3>
      <p class="mt-1.5 leading-relaxed">
        {i18n.m.save.aboutPrivacyPrefix}<a
          href="https://github.com/chitacdcolorrrr/ow-pro-cards"
          target="_blank"
          rel="noopener noreferrer"
          class="font-semibold text-[#181B20] underline"
        >{i18n.m.save.aboutGithubLink}</a>{i18n.m.save.aboutPrivacySuffix}
      </p>
      <p class="mt-1.5 leading-relaxed">
        {i18n.m.save.aboutDisclaimerPrefix}<a
          href="https://liquipedia.net/overwatch/"
          target="_blank"
          rel="noopener noreferrer"
          class="font-semibold text-[#181B20] underline"
        >{i18n.m.save.aboutLiquipediaLink}</a>{i18n.m.save.aboutDisclaimerSuffix}
      </p>
      <p class="mt-1.5 font-mono-num text-[11px] text-[#555C66]">
        {i18n.m.save.shortcutsHint}
      </p>
    </div>
  </div>
</ModalShell>
