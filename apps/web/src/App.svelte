<script lang="ts">
  import { onDestroy, onMount, type Component } from "svelte";
  import { DEFAULT_PACK_DEFINITIONS } from "@ow-pro-cards/core";
  import PackStage from "./lib/components/PackStage.svelte";
  import TopBar from "./lib/components/TopBar.svelte";
  import { appStore, type AppRoute } from "./lib/store.svelte.js";

  // Memoized dynamic imports keep secondary views & modals strictly out of initial blocking JS
  let supplyModPromise: Promise<{ default: Component }> | null = null;
  let binderModPromise: Promise<{ default: Component }> | null = null;
  let honorsModPromise: Promise<{ default: Component }> | null = null;
  let ratesModPromise: Promise<{ default: Component<{ onClose: () => void }> }> | null = null;
  let saveModPromise: Promise<{ default: Component<{ onClose: () => void }> }> | null = null;
  let inspectorModPromise: Promise<{ default: Component<{ onClose: () => void }> }> | null = null;
  let cardDetailModPromise: Promise<{
    default: Component<{
      card: NonNullable<Extract<typeof appStore.activeModal, { kind: "card" }>>["card"];
      onClose: () => void;
    }>;
  }> | null = null;

  function loadSupplyView() {
    supplyModPromise ??= import("./lib/views/SupplyView.svelte");
    return supplyModPromise;
  }
  function loadBinderView() {
    binderModPromise ??= import("./lib/views/BinderView.svelte");
    return binderModPromise;
  }
  function loadHonorsView() {
    honorsModPromise ??= import("./lib/views/HonorsView.svelte");
    return honorsModPromise;
  }
  function loadRatesModal() {
    ratesModPromise ??= import("./lib/modals/RatesModal.svelte");
    return ratesModPromise;
  }
  function loadSaveModal() {
    saveModPromise ??= import("./lib/modals/SaveModal.svelte");
    return saveModPromise;
  }
  function loadInspectorModal() {
    inspectorModPromise ??= import("./lib/modals/InspectorModal.svelte");
    return inspectorModPromise;
  }
  function loadCardDetailModal() {
    cardDetailModPromise ??= import("./lib/modals/CardDetailModal.svelte");
    return cardDetailModPromise;
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.isContentEditable) return true;
    if (target.getAttribute("role") === "slider") return true;
    return false;
  }

  function handleGlobalKeydown(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (appStore.activeModal !== null) return;
    if (isEditableTarget(e.target)) return;

    const key = e.key.toLowerCase();

    if (key === "m") {
      e.preventDefault();
      appStore.toggleMute();
      return;
    }

    if (key === "f") {
      e.preventDefault();
      appStore.toggleFastMode();
      return;
    }

    if (
      key === "q" &&
      appStore.route === "/" &&
      (appStore.fsm.state === "IDLE" ||
        appStore.fsm.state === "CLIMAX_HOLD" ||
        appStore.fsm.state === "SUMMARY")
    ) {
      if (appStore.features.ultDraftEnabled && appStore.committed.ultCharge >= 100) {
        e.preventDefault();
        appStore.startUltDraft();
      }
      return;
    }

    if (key === "s" && appStore.route === "/") {
      if (
        appStore.fsm.state === "ANTICIPATING" ||
        appStore.fsm.state === "REVEALING" ||
        appStore.fsm.state === "CLIMAX_HOLD"
      ) {
        e.preventDefault();
        appStore.skipReveal();
      }
      return;
    }

    if (
      (e.key === " " || e.key === "Enter") &&
      appStore.route === "/" &&
      !(e.target instanceof HTMLButtonElement) &&
      !(e.target instanceof HTMLAnchorElement)
    ) {
      if (appStore.fsm.state === "IDLE" && appStore.getSelectedPackCount() > 0) {
        e.preventDefault();
        appStore.commitTear("key", 1);
      } else if (appStore.fsm.state === "REVEALING") {
        e.preventDefault();
        appStore.flipNextFocusCard();
      } else if (appStore.fsm.state === "CLIMAX_HOLD") {
        e.preventDefault();
        appStore.advanceFromClimaxToSummary();
      }
      return;
    }

    if (
      (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
      appStore.route === "/" &&
      appStore.fsm.state === "IDLE"
    ) {
      e.preventDefault();
      const idx = DEFAULT_PACK_DEFINITIONS.findIndex(
        (p) => p.id === appStore.committed.selectedPackId,
      );
      const current = idx >= 0 ? idx : 0;
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const nextIdx =
        (current + delta + DEFAULT_PACK_DEFINITIONS.length) %
        DEFAULT_PACK_DEFINITIONS.length;
      const nextPack = DEFAULT_PACK_DEFINITIONS[nextIdx];
      if (nextPack) appStore.selectPack(nextPack.id);
    }
  }

  onMount(() => {
    void appStore.init();
    window.addEventListener("keydown", handleGlobalKeydown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeydown);
    };
  });

  onDestroy(() => {
    appStore.destroy();
  });

  const navLocked = $derived(appStore.fsm.isNavLocked);
  const route = $derived(appStore.route);

  // Full distraction-free spotlight mode while revealing cards (Apex Cards / 100B Cards discipline)
  const isImmersiveReveal = $derived(
    route === "/" &&
      !appStore.ultDraft &&
      !appStore.blitzSession &&
      (appStore.fsm.state === "ANTICIPATING" ||
        appStore.fsm.state === "REVEALING" ||
        appStore.fsm.state === "CLIMAX_HOLD"),
  );

  const hasSupplyReady = $derived(
    appStore.unlocked.supplyAndForge &&
      (appStore.committed.supply.stacks > 0 || appStore.committed.supply.restedPacks > 0),
  );

  const navItems: readonly {
    id: AppRoute;
    label: string;
    srSuffix: string;
    match: (r: AppRoute) => boolean;
  }[] = [
    { id: "/", label: "开包", srSuffix: "台", match: (r) => r === "/" },
    { id: "/supply", label: "补给", srSuffix: "锻造", match: (r) => r === "/supply" },
    {
      id: "/binder",
      label: "图鉴",
      srSuffix: "阵容",
      match: (r) => r === "/binder" || r === "/binder/roster",
    },
    {
      id: "/honors",
      label: "荣誉",
      srSuffix: "实验",
      match: (r) => r === "/honors" || r === "/honors/lab",
    },
  ];
</script>

<div class="ow-paper-ground flex min-h-[100dvh] flex-col text-[#181B20]">
  {#if !isImmersiveReveal}
    <TopBar />
  {/if}

  <!-- StorageAdapter memory-only degradation banner -->
  {#if appStore.storageStatus.memoryOnly && !appStore.storageWarningDismissed}
    <div
      class="border-b border-[#9A4D00]/30 bg-[#FFF7ED] px-3 py-2 text-center text-xs text-[#9A4D00]"
      role="alert"
    >
      <span>{appStore.storageStatus.warningMessage}</span>
      <button
        type="button"
        onclick={() => (appStore.storageWarningDismissed = true)}
        class="hit-target ml-2 inline-flex items-center px-1.5 underline"
      >
        知道了
      </button>
    </div>
  {/if}

  <!-- Debounced non-blocking Toast Stack (top-right on desktop, above nav on mobile — never overlaps title!) -->
  {#if appStore.toasts.length > 0}
    <div
      class="pointer-events-none fixed right-3 left-3 z-40 flex flex-col items-center gap-1.5 sm:left-auto sm:right-5 sm:items-end"
      style={`top: ${isImmersiveReveal ? "14px" : "calc(var(--header-h) + 10px)"};`}
      aria-live="polite"
      role="status"
    >
      {#each appStore.toasts as toast (toast.id)}
        <div
          class={`rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-md ${
            toast.tone === "success"
              ? "border-[#047857]/30 bg-[#181B20] text-[#ECFDF5]"
              : toast.tone === "warn"
                ? "border-[#B84400]/40 bg-[#FFF7ED] text-[#9A4D00]"
                : "border-[#181B20]/18 bg-[#181B20] text-[#F5F2EB]"
          }`}
        >
          {toast.message}{toast.count > 1 ? ` ×${toast.count}` : ""}
        </div>
      {/each}
    </div>
  {/if}

  <!-- Optional UR excitement survey strictly guarded to SUMMARY state ONLY -->
  {#if appStore.pendingSurveyPrompt === "ur_excitement" && appStore.fsm.state === "SUMMARY"}
    <div class="mx-auto mt-2 w-full max-w-[760px] px-3 sm:px-4">
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0F172A]/20 ur-prism-bg px-3.5 py-2 text-xs text-[#0F172A]">
        <span class="font-bold">恭喜抽出殿堂 UR！这一刻的惊喜感打几分？（匿名 1 题）</span>
        <div class="flex items-center gap-1.5">
          {#each [1, 2, 3, 4, 5] as score}
            <button
              type="button"
              onclick={() =>
                void appStore.submitMicroSurvey("ur_excitement", score as 1 | 2 | 3 | 4 | 5)}
              class="hit-target inline-flex items-center justify-center rounded-md border border-[#0F172A]/25 bg-[#FFFFFF]/90 px-2 font-mono-num text-xs font-extrabold text-[#0F172A] hover:bg-[#0F172A] hover:text-[#FFFFFF]"
            >
              {score}
            </button>
          {/each}
          <button
            type="button"
            onclick={() => (appStore.pendingSurveyPrompt = null)}
            aria-label="跳过提问"
            class="hit-target ml-1 inline-flex items-center justify-center rounded px-2 py-1 text-[11px] font-semibold text-[#0F172A]/80 hover:bg-[#FFFFFF]/60"
          >
            跳过
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- Main Workspace -->
  <main class={isImmersiveReveal ? "flex flex-1 flex-col" : "flex-1 pb-24"}>
    {#if appStore.loading}
      <div class="mx-auto flex max-w-[960px] flex-col items-center justify-center gap-3 px-4 py-24 text-center">
        <div class="h-9 w-9 rounded-full border-2 border-[#B84400] border-t-transparent animate-spin" aria-hidden="true"></div>
        <p class="font-mono-num text-xs font-semibold text-[#474D57]">
          正在载入守望先锋职业选手卡库...
        </p>
      </div>
    {:else if appStore.loadError}
      <div class="mx-auto my-12 max-w-md rounded-2xl border border-[#BE123C]/30 bg-[#FFFFFF] p-6 text-center shadow-sm">
        <p class="text-sm font-bold text-[#BE123C]">{appStore.loadError}</p>
        <button
          type="button"
          onclick={() => window.location.reload()}
          class="hit-target mt-3 rounded-full bg-[#181B20] px-5 py-2 text-xs font-bold text-[#F5F2EB]"
        >
          刷新页面重试
        </button>
      </div>
    {:else if route === "/"}
      <PackStage />
    {:else if route === "/supply"}
      {#await loadSupplyView()}
        <div class="mx-auto max-w-[960px] px-4 py-12 text-center font-mono-num text-xs text-[#555C66]">
          正在载入补给站...
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {:else if route === "/binder" || route === "/binder/roster"}
      {#await loadBinderView()}
        <div class="mx-auto max-w-[960px] px-4 py-12 text-center font-mono-num text-xs text-[#555C66]">
          正在载入图鉴画册...
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {:else}
      {#await loadHonorsView()}
        <div class="mx-auto max-w-[960px] px-4 py-12 text-center font-mono-num text-xs text-[#555C66]">
          正在载入荣誉与实验室...
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {/if}

    <!-- Quiet single-line attribution (Full legal notice & telemetry access cleanly inside Settings modal) -->
    {#if !isImmersiveReveal}
      <footer class="mx-auto mt-2 max-w-[960px] px-4 py-3 text-center text-[11px] text-[#555C66]">
        <span>数据参考 Liquipedia (CC BY-SA 3.0) · 零付费行为实验模拟器</span>
        <span aria-hidden="true" class="mx-1.5">·</span>
        <a
          href="https://tnyh0330.com/projects/ow-cards/"
          class="font-semibold text-[#474D57] underline decoration-[#181B20]/25 underline-offset-2 hover:text-[#B84400]"
        >
          项目展签
        </a>
      </footer>
    {/if}
  </main>

  <!-- Floating Dark Pill Bottom Navigation (Apex Cards clean floating capsule, hidden during single-card reveal) -->
  {#if !isImmersiveReveal}
    <nav
      aria-label="主功能导航"
      class="pointer-events-none fixed right-0 bottom-0 left-0 z-30 flex justify-center px-3 pb-3"
      style="padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));"
    >
      <div class="pointer-events-auto grid w-full max-w-[388px] grid-cols-4 gap-1 rounded-full border border-white/10 bg-[#181B20] p-1.5 shadow-[0_14px_34px_rgba(16,20,28,0.28)]">
        {#each navItems as item (item.id)}
          {@const active = item.match(route)}
          <button
            type="button"
            disabled={navLocked}
            aria-current={active ? "page" : undefined}
            onclick={() => appStore.navigate(item.id)}
            class={`hit-target relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-bold transition ${
              active
                ? "bg-[#2C323E] text-[#FBBF24]"
                : navLocked
                  ? "cursor-not-allowed text-[#94A3B8] opacity-50"
                  : "text-[#CBD5E1] hover:text-[#FFFFFF]"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              class="h-4 w-4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              {#if item.id === "/"}
                <rect x="6" y="3" width="12" height="18" rx="2" />
                <path d="M6 8h12" />
              {:else if item.id === "/supply"}
                <path d="M4 9l8-5 8 5v6l-8 5-8-5V9z" />
                <path d="M12 14v6M4 9l8 5 8-5" />
              {:else if item.id === "/binder"}
                <rect x="4" y="4" width="7" height="16" rx="1.5" />
                <rect x="13" y="4" width="7" height="16" rx="1.5" />
              {:else}
                <path d="M8 21h8M12 17v4M6 4h12v5a6 6 0 0 1-12 0V4z" />
                <path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3" />
              {/if}
            </svg>
            <span>{item.label}<span class="sr-only">{item.srSuffix}</span></span>

            {#if item.id === "/supply" && hasSupplyReady && !active}
              <span
                class="pointer-events-none absolute top-1.5 right-4 h-1.5 w-1.5 rounded-full bg-[#FBBF24]"
                aria-hidden="true"
              ></span>
            {/if}
          </button>
        {/each}
      </div>
    </nav>
  {/if}

  <!-- Lazy-Loaded Modals -->
  {#if appStore.activeModal?.kind === "rates"}
    {#await loadRatesModal() then mod}
      <mod.default onClose={() => appStore.closeModal()} />
    {/await}
  {:else if appStore.activeModal?.kind === "save"}
    {#await loadSaveModal() then mod}
      <mod.default onClose={() => appStore.closeModal()} />
    {/await}
  {:else if appStore.activeModal?.kind === "inspector"}
    {#await loadInspectorModal() then mod}
      <mod.default onClose={() => appStore.closeModal()} />
    {/await}
  {:else if appStore.activeModal?.kind === "card"}
    {@const activeCard = appStore.activeModal.card}
    {#await loadCardDetailModal() then mod}
      <mod.default card={activeCard} onClose={() => appStore.closeModal()} />
    {/await}
  {/if}
</div>
