<script lang="ts">
  import { onDestroy, onMount, type Component } from "svelte";
  import { DEFAULT_PACK_DEFINITIONS } from "@ow-pro-cards/core";
  import PackStage from "./lib/components/PackStage.svelte";
  import TopBar from "./lib/components/TopBar.svelte";
  import { TEST_IDS, i18n } from "./lib/i18n/index.svelte.js";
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
      const ownedPacks = DEFAULT_PACK_DEFINITIONS.filter(
        (p) => (appStore.committed.inventory[p.id] ?? 0) > 0,
      );
      if (ownedPacks.length === 0) return;
      const idx = ownedPacks.findIndex(
        (p) => p.id === appStore.committed.selectedPackId,
      );
      const current = idx >= 0 ? idx : 0;
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const nextIdx = (current + delta + ownedPacks.length) % ownedPacks.length;
      const nextPack = ownedPacks[nextIdx];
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

  // Exact 100dvh viewport-locked tabletop on / IDLE & TEARING so hero pack + CTAs + tray + nav never clip
  const isHomeTabletop = $derived(
    route === "/" &&
      !appStore.loading &&
      !appStore.loadError &&
      !appStore.ultDraft &&
      !appStore.blitzSession &&
      !appStore.goldenShowcaseActive &&
      appStore.fsm.pendingChapterMilestone === null &&
      (appStore.fsm.state === "IDLE" || appStore.fsm.state === "TEARING"),
  );

  const hasSupplyReady = $derived(
    appStore.unlocked.supplyAndForge &&
      (appStore.committed.supply.stacks > 0 || appStore.committed.supply.restedPacks > 0),
  );

  const navItems = $derived<
    readonly {
      id: AppRoute;
      testId: string;
      label: string;
      srSuffix: string;
      match: (r: AppRoute) => boolean;
    }[]
  >([
    {
      id: "/",
      testId: TEST_IDS.navPacks,
      label: i18n.ready ? i18n.m.app.nav.packs.label : i18n.boot.navPacks,
      srSuffix: i18n.ready ? i18n.m.app.nav.packs.srSuffix : "",
      match: (r) => r === "/",
    },
    {
      id: "/supply",
      testId: TEST_IDS.navSupply,
      label: i18n.ready ? i18n.m.app.nav.supply.label : i18n.boot.navSupply,
      srSuffix: i18n.ready ? i18n.m.app.nav.supply.srSuffix : "",
      match: (r) => r === "/supply",
    },
    {
      id: "/binder",
      testId: TEST_IDS.navBinder,
      label: i18n.ready ? i18n.m.app.nav.binder.label : i18n.boot.navBinder,
      srSuffix: i18n.ready ? i18n.m.app.nav.binder.srSuffix : "",
      match: (r) => r === "/binder" || r === "/binder/roster",
    },
    {
      id: "/honors",
      testId: TEST_IDS.navHonors,
      label: i18n.ready ? i18n.m.app.nav.honors.label : i18n.boot.navHonors,
      srSuffix: i18n.ready ? i18n.m.app.nav.honors.srSuffix : "",
      match: (r) => r === "/honors" || r === "/honors/lab",
    },
  ]);

  const storageWarningText = $derived.by(() => {
    const code = appStore.storageStatus.warningCode;
    if (code && i18n.ready) {
      return i18n.m.app.storageWarnings[code];
    }
    return appStore.storageStatus.warningMessage ?? "";
  });
</script>

<div
  class={`ow-paper-ground flex flex-col text-[#181B20] ${
    isHomeTabletop ? "h-[100dvh] overflow-hidden" : "min-h-[100dvh]"
  }`}
>
  {#if !isImmersiveReveal}
    <TopBar />
  {/if}

  <!-- StorageAdapter memory-only degradation banner -->
  {#if appStore.storageStatus.memoryOnly && !appStore.storageWarningDismissed && storageWarningText}
    <div
      class="border-b border-[#9A4D00]/30 bg-[#FFF7ED] px-3 py-2 text-center text-xs text-[#9A4D00]"
      role="alert"
    >
      <span>{storageWarningText}</span>
      <button
        type="button"
        onclick={() => (appStore.storageWarningDismissed = true)}
        class="hit-target ml-2 inline-flex items-center px-1.5 underline"
      >
        {i18n.ready ? i18n.m.common.dismiss : "✕"}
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

  <!-- Main Workspace -->
  <main
    class={isImmersiveReveal
      ? "flex min-h-0 flex-1 flex-col"
      : isHomeTabletop
        ? "flex min-h-0 flex-1 flex-col overflow-hidden"
        : "flex-1 pb-24"}
  >
    {#if appStore.loading}
      <div class="mx-auto flex max-w-[960px] flex-col items-center justify-center gap-3 px-4 py-24 text-center">
        <div class="h-9 w-9 rounded-full border-2 border-[#B84400] border-t-transparent animate-spin" aria-hidden="true"></div>
        <p class="font-mono-num text-xs font-semibold text-[#474D57]">
          {i18n.ready ? i18n.m.app.loadingCatalog : i18n.boot.loadingCatalog}
        </p>
      </div>
    {:else if appStore.loadError}
      <div class="mx-auto my-12 max-w-md rounded-2xl border border-[#BE123C]/30 bg-[#FFFFFF] p-6 text-center shadow-sm">
        <p class="text-sm font-bold text-[#BE123C]">
          {appStore.loadError || i18n.boot.loadErrorFallback}
        </p>
        <button
          type="button"
          onclick={() => window.location.reload()}
          class="hit-target mt-3 rounded-full bg-[#181B20] px-5 py-2 text-xs font-bold text-[#F5F2EB]"
        >
          {i18n.ready ? i18n.m.app.reloadRetry : i18n.boot.reloadRetry}
        </button>
      </div>
    {:else if route === "/"}
      <PackStage />
    {:else if route === "/supply"}
      {#await loadSupplyView()}
        <div class="mx-auto max-w-[960px] px-4 py-12 text-center font-mono-num text-xs text-[#555C66]">
          {i18n.m.app.loadingSupply}
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {:else if route === "/binder" || route === "/binder/roster"}
      {#await loadBinderView()}
        <div class="mx-auto max-w-[960px] px-4 py-12 text-center font-mono-num text-xs text-[#555C66]">
          {i18n.m.app.loadingBinder}
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {:else}
      {#await loadHonorsView()}
        <div class="mx-auto max-w-[960px] px-4 py-12 text-center font-mono-num text-xs text-[#555C66]">
          {i18n.m.app.loadingHonors}
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {/if}

    <!-- Quiet single-line data attribution (omitted on 100dvh tabletop & immersive reveal) -->
    {#if !isImmersiveReveal && !isHomeTabletop}
      <footer class="mx-auto mt-2 max-w-[960px] px-4 py-3 text-center text-[11px] text-[#555C66]">
        <span>{i18n.m.app.attributionFooter}</span>
      </footer>
    {/if}
  </main>

  <!-- Floating Dark Pill Bottom Navigation (Apex Cards clean floating capsule, hidden during single-card reveal) -->
  {#if !isImmersiveReveal}
    <nav
      aria-label={i18n.ready ? i18n.m.app.navAriaLabel : i18n.boot.navAriaLabel}
      class="pointer-events-none fixed right-0 bottom-0 left-0 z-30 flex justify-center px-3 pb-3"
      style="padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));"
    >
      <div class="pointer-events-auto grid w-full max-w-[388px] grid-cols-4 gap-1 rounded-full border border-white/10 bg-[#181B20] p-1.5 shadow-[0_14px_34px_rgba(16,20,28,0.28)]">
        {#each navItems as item (item.id)}
          {@const active = item.match(route)}
          <button
            type="button"
            disabled={navLocked}
            data-testid={item.testId}
            aria-current={active ? "page" : undefined}
            onclick={() => appStore.navigate(item.id)}
            class={`hit-target relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
              active
                ? "bg-[#2C323E] text-[#FBBF24]"
                : navLocked
                  ? "cursor-not-allowed text-[#94A3B8] opacity-50"
                  : "text-[#CBD5E1] hover:text-[#FFFFFF]"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              class="h-4 w-4 shrink-0"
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
            <span class="max-w-full truncate whitespace-nowrap">
              {item.label}{#if item.srSuffix}<span class="sr-only">{item.srSuffix}</span>{/if}
            </span>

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
