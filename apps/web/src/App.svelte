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

    // V-F9: Q shortcut works cleanly from IDLE, CLIMAX_HOLD, or SUMMARY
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

  const navItems: readonly { id: AppRoute; label: string; match: (r: AppRoute) => boolean }[] = [
    { id: "/", label: "开包台", match: (r) => r === "/" },
    { id: "/supply", label: "补给锻造", match: (r) => r === "/supply" },
    {
      id: "/binder",
      label: "图鉴阵容",
      match: (r) => r === "/binder" || r === "/binder/roster",
    },
    {
      id: "/honors",
      label: "荣誉实验",
      match: (r) => r === "/honors" || r === "/honors/lab",
    },
  ];
</script>

<div class="ow-paper-ground flex min-h-[100dvh] flex-col text-[#181B20]">
  <TopBar />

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

  <!-- Debounced non-blocking Toast Stack strictly below header -->
  {#if appStore.toasts.length > 0}
    <div
      class="pointer-events-none fixed right-3 left-3 z-40 mx-auto flex max-w-md flex-col items-center gap-1.5"
      style="top: calc(var(--header-h) + 8px);"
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

  <!-- F1 / V-F2: Optional UR excitement survey strictly guarded to SUMMARY state ONLY -->
  {#if appStore.pendingSurveyPrompt === "ur_excitement" && appStore.fsm.state === "SUMMARY"}
    <div class="mx-auto mt-2 w-full max-w-[1080px] px-3 sm:px-4">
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
  <main class="flex-1 pb-24">
    {#if appStore.loading}
      <div class="mx-auto flex max-w-[1080px] flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <div class="h-10 w-10 rounded-xl border-2 border-[#B84400] border-t-transparent animate-spin" aria-hidden="true"></div>
        <p class="font-mono-num text-xs font-semibold text-[#474D57]">
          正在解码守望先锋职业选手卡库（336 张 · 0 第三方外链）...
        </p>
      </div>
    {:else if appStore.loadError}
      <div class="mx-auto my-12 max-w-md rounded-2xl border border-[#BE123C]/30 bg-[#FFFFFF] p-6 text-center shadow-sm">
        <p class="text-sm font-bold text-[#BE123C]">{appStore.loadError}</p>
        <button
          type="button"
          onclick={() => window.location.reload()}
          class="hit-target mt-3 rounded-lg bg-[#181B20] px-4 py-2 text-xs font-bold text-[#F5F2EB]"
        >
          刷新页面重试
        </button>
      </div>
    {:else if route === "/"}
      <PackStage />
    {:else if route === "/supply"}
      {#await loadSupplyView()}
        <div class="mx-auto max-w-[1080px] px-4 py-10 text-center font-mono-num text-xs text-[#555C66]">
          正在载入补给与锻造模块...
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {:else if route === "/binder" || route === "/binder/roster"}
      {#await loadBinderView()}
        <div class="mx-auto max-w-[1080px] px-4 py-10 text-center font-mono-num text-xs text-[#555C66]">
          正在载入画册图鉴与梦之队模块...
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {:else}
      {#await loadHonorsView()}
        <div class="mx-auto max-w-[1080px] px-4 py-10 text-center font-mono-num text-xs text-[#555C66]">
          正在载入荣誉与行为实验室...
        </div>
      {:then mod}
        <mod.default />
      {/await}
    {/if}

    <!-- Portfolio Attribution, Mobile Utility Access & Legal Footer (same-tab links to tnyh0330.com!) -->
    <footer class="mx-auto mt-6 max-w-[1080px] border-t border-[#181B20]/12 px-3 py-5 text-xs text-[#555C66] sm:px-4">
      <div class="mb-3 flex flex-wrap items-center gap-2 md:hidden">
        <button
          type="button"
          onclick={() => appStore.openModal({ kind: "inspector" })}
          class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20]"
        >
          实时遥测透明面板 (0 第三方)
        </button>
        <button
          type="button"
          onclick={() => appStore.openModal({ kind: "save" })}
          class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] sm:hidden"
        >
          设置与本地存档
        </button>
      </div>

      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <a
            href="https://tnyh0330.com/projects/ow-cards/"
            class="font-semibold text-[#181B20] underline decoration-[#181B20]/30 underline-offset-2 hover:text-[#B84400]"
          >
            项目展签与实验架构 · tnyh0330.com/projects/ow-cards/
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://tnyh0330.com/"
            class="font-semibold text-[#474D57] hover:text-[#B84400]"
          >
            hqh 作品集首页
          </a>
        </div>
        <span class="font-mono-num text-[11px]">
          快捷键：Space 拆/翻/进结算 · S 跳过 · Q 选秀 · M 静音 · F 极速
        </span>
      </div>

      <p class="mt-2 text-[11px] leading-relaxed text-[#555C66]">
        声明：本应用为独立个人作品集项目与零付费行为心理学模拟器，与暴雪娱乐（Blizzard Entertainment）或 Overwatch Esports 无任何官方从属或商业合作关系。职业选手履历事实参考
        <a
          href="https://liquipedia.net/overwatch/"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-[#181B20]"
        >
          Liquipedia Overwatch Wiki
        </a>
        （遵循
        <a
          href="https://creativecommons.org/licenses/by-sa/3.0/"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-[#181B20]"
        >
          CC BY-SA 3.0
        </a>
        协议）；六维评分、卡牌几何纹样、微集合策展评语与程序化音效均为原创。
      </p>
    </footer>
  </main>

  <!-- Fixed Bottom 4-Tab Navigation: 0 backdrop-blur (V-F12), 0 competing notification dots (V-F8), 100% .hit-target -->
  <nav
    aria-label="主功能导航"
    class="fixed right-0 bottom-0 left-0 z-30 border-t border-[#181B20]/16 bg-[#F5F2EB]/98"
    style="min-height: var(--bottom-nav-h); padding-bottom: env(safe-area-inset-bottom, 0px);"
  >
    <div class="mx-auto grid max-w-[1080px] grid-cols-4 gap-1 px-2 py-1.5">
      {#each navItems as item (item.id)}
        {@const active = item.match(route)}
        <button
          type="button"
          disabled={navLocked}
          aria-current={active ? "page" : undefined}
          onclick={() => appStore.navigate(item.id)}
          class={`hit-target flex flex-col items-center justify-center rounded-xl py-1.5 text-xs font-bold transition ${
            active
              ? "bg-[#181B20] text-[#F5F2EB]"
              : navLocked
                ? "cursor-not-allowed text-[#555C66] opacity-50"
                : "text-[#474D57] hover:bg-[#EAE5DA] hover:text-[#181B20]"
          }`}
        >
          <span>{item.label}</span>
        </button>
      {/each}
    </div>
  </nav>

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
