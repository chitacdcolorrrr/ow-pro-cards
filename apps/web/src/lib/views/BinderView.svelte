<script lang="ts">
  import { onMount } from "svelte";
  import {
    CONCRETE_ROLES,
    ERAS,
    RARITIES,
    RARITY_ORDER,
    REGIONS,
    ROSTER_SLOT_ROLES,
    generateNostalgiaCoachBrief,
    getActiveRosterSlots,
    matchesRole,
    rankMicroFolios,
    validateDreamRoster,
    type ConcreteRole,
    type DreamRosterSlotKey,
    type Era,
    type PlayerCard,
    type Rarity,
    type Region,
  } from "@ow-pro-cards/core";
  import CardFace from "../components/CardFace.svelte";
  import CardThumbCompact from "../components/CardThumbCompact.svelte";
  import { STAT_META, clampStrokeForCardBg } from "../format.js";
  import { appStore } from "../store.svelte.js";

  const PAGE_SIZE = 48; // Strictly <= 60 DOM cards per page
  const FOLIO_PAGE_SIZE = 10; // <= 50 card slots per folio page

  const catalog = $derived(appStore.catalog);
  const committed = $derived(appStore.committed);
  const isRosterRoute = $derived(appStore.route === "/binder/roster");

  // V5-A: /binder lands on "folios" (微集合精装画册) by default; switches to "catalog" if synergy filter set
  let binderSubTab = $state<"folios" | "catalog">("folios");
  let folioPage = $state(1);
  let folioKindFilter = $state<"ALL" | "all_same" | "all_different" | "SEALED">("ALL");
  let justSealedFolioId = $state<string | null>(null);

  $effect(() => {
    if (appStore.binderSynergyFilter) {
      binderSubTab = "catalog";
    }
  });

  // Track <640px breakpoint so ONLY CardThumbCompact OR CardFace mounts
  let isMobileViewport = $state(false);
  onMount(() => {
    void appStore.ensureFoliosLoaded();
    void appStore.loadMetaAudio();
    const mq = window.matchMedia("(max-width: 639px)");
    isMobileViewport = mq.matches;
    const listener = (e: MediaQueryListEvent) => {
      isMobileViewport = e.matches;
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  });

  // Ranked Micro-Folios
  const rankedFolios = $derived.by(() => {
    const all = rankMicroFolios(
      appStore.folios,
      committed.collection,
      committed.sealedFolioIds,
    );
    if (folioKindFilter === "SEALED") return all.filter((f) => f.isSealed);
    if (folioKindFilter !== "ALL") {
      return all.filter((f) => f.folio.kind === folioKindFilter);
    }
    return all;
  });

  const sealedCount = $derived(Object.keys(committed.sealedFolioIds).length);
  const folioTotalPages = $derived(
    Math.max(1, Math.ceil(rankedFolios.length / FOLIO_PAGE_SIZE)),
  );
  const safeFolioPage = $derived(Math.min(folioPage, folioTotalPages));
  const pagedFolios = $derived(
    rankedFolios.slice(
      (safeFolioPage - 1) * FOLIO_PAGE_SIZE,
      safeFolioPage * FOLIO_PAGE_SIZE,
    ),
  );

  // Catalog Index Search & Filters
  let rawSearch = $state("");
  let searchQuery = $state("");
  let searchTimer: ReturnType<typeof setTimeout> | null = null;

  function onSearchInput(val: string): void {
    rawSearch = val;
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchQuery = val.trim().toLowerCase();
      currentPage = 1;
    }, 150);
  }

  let filterEra = $state<Era | "ALL">("ALL");
  let filterRegion = $state<Region | "ALL">("ALL");
  let filterRole = $state<ConcreteRole | "ALL">("ALL");
  let filterRarity = $state<Rarity | "ALL">("ALL");
  let filterOwned = $state<"ALL" | "OWNED" | "UNOWNED" | "FAV" | "WISH">("ALL");
  let sortMode = $state<"ovr" | "rarity" | "era">("ovr");
  let mobileFiltersOpen = $state(false);
  let currentPage = $state(1);

  const synergyFilter = $derived(appStore.binderSynergyFilter);
  const ownedUniqueCount = $derived(
    Object.values(committed.collection).filter((n) => n > 0).length,
  );
  const totalCatalogCount = $derived(catalog?.cards.length ?? 0);

  const cardIndexById = $derived.by(() => {
    const map = new Map<string, number>();
    if (!catalog) return map;
    catalog.cards.forEach((c, i) => map.set(c.id, i));
    return map;
  });

  const filteredCards = $derived.by<PlayerCard[]>(() => {
    if (!catalog) return [];
    const favSet = new Set(committed.favorites);
    const wishSet = new Set(committed.wishlistCardIds);
    const bond = synergyFilter ? catalog.synergyById.get(synergyFilter) : undefined;
    const bondPlayerSet = bond ? new Set(bond.playerIds) : null;

    const list = catalog.cards.filter((c) => {
      if (filterEra !== "ALL" && c.era !== filterEra) return false;
      if (filterRegion !== "ALL" && c.region !== filterRegion) return false;
      if (filterRole !== "ALL" && !matchesRole(c, filterRole)) return false;
      if (filterRarity !== "ALL" && c.rarity !== filterRarity) return false;
      const owned = (committed.collection[c.id] ?? 0) > 0;
      if (filterOwned === "OWNED" && !owned) return false;
      if (filterOwned === "UNOWNED" && owned) return false;
      if (filterOwned === "FAV" && !favSet.has(c.id)) return false;
      if (filterOwned === "WISH" && !wishSet.has(c.id)) return false;
      if (bondPlayerSet && !bondPlayerSet.has(c.playerId)) return false;
      if (searchQuery) {
        const hay = `${c.handle} ${c.realName ?? ""} ${c.teamName} ${c.teamCode} ${c.signatureHeroes.join(" ")}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortMode === "rarity") {
        const rd = RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
        if (rd !== 0) return rd;
      } else if (sortMode === "era") {
        const ed = a.era.localeCompare(b.era);
        if (ed !== 0) return ed;
      }
      return b.ovr - a.ovr || a.handle.localeCompare(b.handle);
    });
  });

  const totalPages = $derived(Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE)));
  const safePage = $derived(Math.min(currentPage, totalPages));
  const pagedCards = $derived(
    filteredCards.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
  );

  function resetFilters(): void {
    rawSearch = "";
    searchQuery = "";
    filterEra = "ALL";
    filterRegion = "ALL";
    filterRole = "ALL";
    filterRarity = "ALL";
    filterOwned = "ALL";
    appStore.binderSynergyFilter = null;
    currentPage = 1;
  }

  // Dream Roster State (5v5 / 6v6 tactical board + Nostalgia Coach Brief)
  let pickingSlot = $state<DreamRosterSlotKey | null>(null);
  const activeSlots = $derived(getActiveRosterSlots(committed.roster.format));
  const rosterValidation = $derived(
    catalog ? validateDreamRoster(committed.roster, committed.collection, catalog) : null,
  );
  const coachBrief = $derived(
    catalog && rosterValidation
      ? generateNostalgiaCoachBrief(committed.roster, rosterValidation, catalog)
      : null,
  );

  const slotCandidates = $derived.by<PlayerCard[]>(() => {
    if (!catalog || !pickingSlot) return [];
    const expectedRole = ROSTER_SLOT_ROLES[pickingSlot];
    const usedPlayerIds = new Set<string>();
    for (const s of activeSlots) {
      if (s === pickingSlot) continue;
      const cid = committed.roster.slots[s];
      const card = cid ? catalog.cardById.get(cid) : undefined;
      if (card) usedPlayerIds.add(card.playerId);
    }

    return catalog.cards
      .filter(
        (c) =>
          (committed.collection[c.id] ?? 0) > 0 &&
          matchesRole(c, expectedRole) &&
          !usedPlayerIds.has(c.playerId),
      )
      .sort((a, b) => b.ovr - a.ovr || RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
  });

  const SLOT_LABELS: Record<DreamRosterSlotKey, string> = {
    T1: "主重装 TANK 1",
    T2: "副重装 TANK 2",
    D1: "输出位 DAMAGE 1",
    D2: "输出位 DAMAGE 2",
    S1: "支援位 SUPPORT 1",
    S2: "支援位 SUPPORT 2",
  };
</script>

<section class="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5">
  <!-- Top Mode Switcher: Micro-Folios (default V5-A) | 336 Catalog Index | 5v5/6v6 Dream Roster -->
  <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onclick={() => {
          binderSubTab = "folios";
          if (isRosterRoute) appStore.navigate("/binder");
        }}
        aria-current={!isRosterRoute && binderSubTab === "folios" ? "page" : undefined}
        class={`hit-target rounded-lg px-3.5 py-2 text-xs font-bold transition ${
          !isRosterRoute && binderSubTab === "folios"
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
        }`}
      >
        微集合精装画册 ({sealedCount}/{appStore.folios.length || 36})
      </button>

      <button
        type="button"
        onclick={() => {
          binderSubTab = "catalog";
          if (isRosterRoute) appStore.navigate("/binder");
        }}
        aria-current={!isRosterRoute && binderSubTab === "catalog" ? "page" : undefined}
        class={`hit-target rounded-lg px-3.5 py-2 text-xs font-bold transition ${
          !isRosterRoute && binderSubTab === "catalog"
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
        }`}
      >
        336 全库索引 ({ownedUniqueCount}/{totalCatalogCount})
      </button>

      <button
        type="button"
        onclick={() => appStore.navigate("/binder/roster")}
        aria-current={isRosterRoute ? "page" : undefined}
        class={`hit-target rounded-lg px-3.5 py-2 text-xs font-bold transition ${
          isRosterRoute
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
        }`}
      >
        梦之队战术板 ({committed.roster.format})
      </button>
    </div>

    <div class="font-mono-num text-xs text-[#474D57]">
      全库收藏率 <strong class="text-[#B84400]">
        {totalCatalogCount > 0 ? Math.round((ownedUniqueCount / totalCatalogCount) * 100) : 0}%
      </strong>
    </div>
  </div>

  {#if !isRosterRoute && binderSubTab === "folios"}
    <!-- V5-A DEFAULT LANDING: MICRO-FOLIOS HARDCOVER ALBUM (Zero Currency, Wax Seal M14, Curator Essays) -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
      <div>
        <h1 class="text-base font-extrabold text-[#181B20]">微集合精装画册 · 36 组历史策展专页</h1>
        <p class="mt-0.5 text-xs text-[#474D57]">
          每组仅 3–5 张卡（零货币奖励，纯审美封册与策展长评）。跨过 2 张临界点自动置顶浮升，集齐即可压印火漆章（享 -1m 补给加速）。
        </p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each [
          { id: "ALL" as const, label: "全部 36 册" },
          { id: "all_same" as const, label: "王朝同源 (连轴)" },
          { id: "all_different" as const, label: "跨代互补 (矩阵)" },
          { id: "SEALED" as const, label: `已封册 (${sealedCount})` },
        ] as item}
          <button
            type="button"
            onclick={() => {
              folioKindFilter = item.id;
              folioPage = 1;
            }}
            aria-pressed={folioKindFilter === item.id}
            class={`hit-target rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              folioKindFilter === item.id
                ? "bg-[#181B20] text-[#F5F2EB]"
                : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
            }`}
          >
            {item.label}
          </button>
        {/each}
      </div>
    </div>

    {#if appStore.foliosLoading && appStore.folios.length === 0}
      <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-8 text-center font-mono-num text-xs text-[#555C66]">
        正在装帧微集合画册 (/data/folios-v1.json)...
      </div>
    {:else if catalog}
      <div class="flex flex-col gap-3.5">
        {#each pagedFolios as fp (fp.folio.id)}
          {@const f = fp.folio}
          {@const safeAccent = clampStrokeForCardBg(f.accentColor, false)}
          {@const isBookmarked =
            committed.bookmarkedGoal?.kind === "folio" &&
            committed.bookmarkedGoal.targetId === f.id}
          <article
            class={`relative overflow-hidden rounded-2xl border p-4 shadow-sm transition ${
              fp.isSealed
                ? "border-[#9F1239]/35 bg-[#FFFBF5]"
                : fp.isTippingPoint || fp.isComplete
                  ? "border-[1.5px] border-[#B84400]/75 bg-[#FFFFFF]"
                  : "border-[#181B20]/14 bg-[#FFFFFF]"
            }`}
          >
            <!-- Type A (all_same): 3px Dynasty horizontal spine rule -->
            {#if f.kind === "all_same"}
              <span
                class="absolute top-0 right-0 left-0 h-[3px]"
                style={`background-color:${safeAccent};`}
                aria-hidden="true"
              ></span>
            {/if}

            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px]">
                  <span class="rounded bg-[#F5F2EB] px-2 py-0.5 font-bold text-[#474D57]">
                    {f.kind === "all_same" ? "王朝连轴" : "互补矩阵"}
                  </span>
                  <span class="font-bold text-[#181B20]">
                    {fp.ownedCount} / {fp.totalCount}
                  </span>
                  {#if fp.isTippingPoint}
                    <span class="font-bold text-[#AD3F00]">
                      · 仅差 {fp.missingCardIds.length} 张即可封册
                    </span>
                  {/if}
                </div>
                <h2 class="mt-1 text-base font-extrabold text-[#181B20]">{f.title}</h2>
                <p class="text-xs text-[#474D57]">{f.subtitle}</p>
              </div>

              <div class="flex shrink-0 items-center gap-2">
                {#if fp.isSealed}
                  <!-- M14 Permanent -5deg Wax Seal Emblem -->
                  <span
                    class={`inline-flex h-11 items-center justify-center rounded-full border border-[#FFF8F1]/40 bg-[#9F1239] px-3.5 font-mono-num text-xs font-extrabold text-[#FFF8F1] shadow-sm ${
                      justSealedFolioId === f.id ? "anim-wax-seal" : "wax-seal-badge"
                    }`}
                  >
                    已火漆封册 ✓
                  </span>
                {:else if fp.isComplete}
                  <button
                    type="button"
                    onclick={async () => {
                      if (await appStore.sealFolio(f)) {
                        justSealedFolioId = f.id;
                      }
                    }}
                    class="hit-target rounded-xl bg-[#9F1239] px-4 py-2 text-xs font-bold text-[#FFF8F1] shadow-xs hover:bg-[#881337]"
                  >
                    落火漆封印 · 解锁长评
                  </button>
                {:else}
                  <button
                    type="button"
                    onclick={() =>
                      appStore.setBookmark(
                        isBookmarked
                          ? null
                          : { kind: "folio", targetId: f.id, label: f.title },
                      )}
                    aria-pressed={isBookmarked}
                    class={`hit-target rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      isBookmarked
                        ? "border-[#B84400] bg-[#FFF7ED] text-[#B84400]"
                        : "border-[#181B20]/18 bg-[#F5F2EB] text-[#474D57] hover:border-[#B84400]"
                    }`}
                  >
                    {isBookmarked ? "📌 已夹书签" : "📌 夹入书签"}
                  </button>
                {/if}
              </div>
            </div>

            <!-- Folio Card Slots: Type A Horizontal Dynasty Ribbon vs Type B Complementary Matrix -->
            <div
              class={`mt-3 grid gap-2.5 ${
                f.kind === "all_same"
                  ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-5"
                  : "grid-cols-2 sm:grid-cols-4"
              }`}
            >
              {#each f.cardIds as cid, sIdx (cid)}
                {@const card = catalog.cardById.get(cid)}
                {@const owned = committed.collection[cid] ?? 0}
                {#if card}
                  {#if owned > 0}
                    <div class="flex flex-col gap-1">
                      <span class="truncate font-mono-num text-[11px] font-semibold text-[#555C66]">
                        {f.slotLabels[sIdx] ?? `槽位 ${sIdx + 1}`}
                      </span>
                      <CardFace
                        {card}
                        compact={true}
                        ownedCount={owned}
                        imprintTag={committed.cardImprints[card.id] ?? null}
                        onclick={() => appStore.openModal({ kind: "card", card })}
                      />
                    </div>
                  {:else}
                    <!-- Recessed dashed empty archival slot (no red dot!) -->
                    <div class="flex flex-col gap-1">
                      <span class="truncate font-mono-num text-[11px] text-[#555C66]">
                        {f.slotLabels[sIdx] ?? `槽位 ${sIdx + 1}`}
                      </span>
                      <button
                        type="button"
                        onclick={() => appStore.openModal({ kind: "card", card })}
                        class="hit-target flex aspect-[2/3] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-[#181B20]/25 bg-[#EAE5DA]/85 p-3 text-center text-[#555C66] transition hover:border-[#B84400]"
                      >
                        <span class="font-mono-num text-[11px] font-bold text-[#474D57]">
                          {card.era} · {card.teamCode}
                        </span>
                        <span class="text-sm font-bold text-[#181B20]/75">{card.handle}</span>
                        <span class="font-mono-num text-[11px] text-[#555C66]">
                          {card.rarity} · 未收录
                        </span>
                      </button>
                    </div>
                  {/if}
                {/if}
              {/each}
            </div>

            <!-- Permanent Curator Essay unlocked upon Wax Seal (M14) -->
            {#if fp.isSealed}
              <div class="mt-3.5 rounded-xl border border-[#9F1239]/20 bg-[#FAF7F2] p-3.5">
                <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#9F1239]">
                  CURATOR ESSAY · 策展典藏评语
                </span>
                <p class="mt-1.5 max-w-[65ch] text-xs leading-relaxed text-[#181B20] sm:text-sm">
                  {f.curatorEssay}
                </p>
              </div>
            {/if}
          </article>
        {/each}
      </div>

      {#if folioTotalPages > 1}
        <div class="flex items-center justify-between gap-2 text-xs text-[#474D57]">
          <span class="font-mono-num">
            画册第 {safeFolioPage} / {folioTotalPages} 页（共 {rankedFolios.length} 册）
          </span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeFolioPage <= 1}
              onclick={() => (folioPage = Math.max(1, safeFolioPage - 1))}
              class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] disabled:opacity-40"
            >
              上一页
            </button>
            <button
              type="button"
              disabled={safeFolioPage >= folioTotalPages}
              onclick={() => (folioPage = Math.min(folioTotalPages, safeFolioPage + 1))}
              class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        </div>
      {/if}
    {/if}
  {:else if !isRosterRoute}
    <!-- 336 FULL CATALOG INDEX VIEW -->
    <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
      <div class="flex flex-wrap items-center gap-2">
        <div class="min-w-[180px] flex-1">
          <label for="binder-search" class="sr-only">搜索选手 ID、战队或招牌英雄</label>
          <input
            id="binder-search"
            type="search"
            value={rawSearch}
            oninput={(e) => onSearchInput(e.currentTarget.value)}
            placeholder="搜索选手 ID / 战队 / 英雄（如 Proper、Tracer、Shock）"
            class="w-full rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-2 text-xs text-[#181B20] placeholder:text-[#555C66]"
          />
        </div>

        <button
          type="button"
          onclick={() => (mobileFiltersOpen = !mobileFiltersOpen)}
          aria-expanded={mobileFiltersOpen}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-2 text-xs font-semibold text-[#181B20] sm:hidden"
        >
          筛选 {mobileFiltersOpen ? "▲" : "▼"}
        </button>

        <button
          type="button"
          onclick={resetFilters}
          class="hit-target rounded-lg border border-[#181B20]/16 px-2.5 py-2 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
        >
          重置
        </button>
      </div>

      {#if synergyFilter && catalog?.synergyById.get(synergyFilter)}
        <div class="mt-2 flex items-center justify-between rounded-lg bg-[#FFF7ED] px-3 py-1.5 text-xs">
          <span>
            当前仅显示羁绊成员：<strong>{catalog.synergyById.get(synergyFilter)?.name}</strong>
          </span>
          <button
            type="button"
            onclick={() => (appStore.binderSynergyFilter = null)}
            class="hit-target font-bold text-[#B84400] underline"
          >
            清除羁绊筛选
          </button>
        </div>
      {/if}

      <div class={`mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6 ${mobileFiltersOpen ? "grid" : "hidden sm:grid"}`}>
        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          时代 Era
          <select
            bind:value={filterEra}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">全部时代</option>
            {#each ERAS as era}<option value={era}>{era}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          赛区 Region
          <select
            bind:value={filterRegion}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">全部赛区</option>
            {#each REGIONS as reg}<option value={reg}>{reg}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          位置 Role
          <select
            bind:value={filterRole}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">全部位置</option>
            {#each CONCRETE_ROLES as r}<option value={r}>{r}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          稀有度
          <select
            bind:value={filterRarity}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">全部稀有度</option>
            {#each [...RARITIES].reverse() as rar}<option value={rar}>{rar}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          拥有状态
          <select
            bind:value={filterOwned}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">全部卡片</option>
            <option value="OWNED">仅已拥有</option>
            <option value="UNOWNED">仅未拥有</option>
            <option value="FAV">仅已收藏 ★</option>
            <option value="WISH">心愿目标 ({committed.wishlistCardIds.length}/3)</option>
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          排序方式
          <select
            bind:value={sortMode}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ovr">OVR 从高到低</option>
            <option value="rarity">稀有度从高到低</option>
            <option value="era">时代分组</option>
          </select>
        </label>
      </div>
    </div>

    <!-- Pagination & Result Count -->
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[#474D57]">
      <span class="font-mono-num">
        共匹配 <strong class="text-[#181B20]">{filteredCards.length}</strong> 张卡（每页最多 {PAGE_SIZE} 张，当前第 {safePage}/{totalPages} 页）
      </span>
      {#if totalPages > 1}
        <div class="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onclick={() => (currentPage = Math.max(1, safePage - 1))}
            class="hit-target shrink-0 whitespace-nowrap rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] disabled:opacity-40"
          >
            上一页
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onclick={() => (currentPage = Math.min(totalPages, safePage + 1))}
            class="hit-target shrink-0 whitespace-nowrap rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] disabled:opacity-40"
          >
            下一页
          </button>
        </div>
      {/if}
    </div>

    <!-- Paginated Card Grid (<= 48 cards in DOM; <640px CardThumbCompact vs >=640px 2:3 CardFace; 0 mix-blend-mode/will-change) -->
    {#if pagedCards.length === 0}
      <div class="rounded-2xl border border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-8 text-center text-sm text-[#555C66]">
        当前筛选条件下暂无匹配卡片。
      </div>
    {:else if isMobileViewport}
      <div class="grid grid-cols-2 gap-2.5">
        {#each pagedCards as card (card.id)}
          <CardThumbCompact
            {card}
            ownedCount={committed.collection[card.id] ?? 0}
            isFavorite={committed.favorites.includes(card.id)}
            imprintTag={committed.cardImprints[card.id] ?? null}
            onInspect={() => appStore.openModal({ kind: "card", card })}
            onToggleFavorite={() => appStore.toggleFavorite(card.id)}
          />
        {/each}
      </div>
    {:else}
      <div class="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {#each pagedCards as card (card.id)}
          {@const owned = committed.collection[card.id] ?? 0}
          <CardFace
            {card}
            ownedCount={owned}
            unowned={owned <= 0}
            compact={true}
            imprintTag={committed.cardImprints[card.id] ?? null}
            catalogIndex={cardIndexById.get(card.id)}
            catalogTotal={totalCatalogCount}
            onclick={() => appStore.openModal({ kind: "card", card })}
          />
        {/each}
      </div>
    {/if}
  {:else}
    <!-- DREAM ROSTER TACTICAL BOARD (Unlocked at pack #2! 5v5 1T-2D-2S / 6v6 + M15 Cascade + Nostalgia Coach Brief) -->
    {#if !appStore.unlocked.dreamRoster}
      <div class="rounded-2xl border border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-6 text-center text-sm text-[#474D57]">
        5v5 梦之队战术板将在开启 <strong>第 2 包</strong> 后即刻解锁（当前已开 {committed.totalPacksOpened} 包）。
        <div class="mt-3">
          <button
            type="button"
            onclick={() => appStore.navigate("/")}
            class="hit-target rounded-xl bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF]"
          >
            返回开包台拆第 2 包
          </button>
        </div>
      </div>
    {:else}
      <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#181B20]/10 pb-3">
          <div>
            <h1 class="text-base font-bold text-[#181B20]">
              历史梦之队战术板 · {committed.roster.format === "5v5" ? "OW2 5v5 (1T-2D-2S)" : "经典 6v6 (2T-2D-2S)"}
            </h1>
            <p class="text-xs text-[#474D57]">
              仅限已拥有卡牌上阵，同位按 matchesRole 校验，严禁同一选手跨版本重复上阵；首次激活新化学反应享 -1m 补给加速。
            </p>
          </div>
          <div class="flex items-center gap-1.5">
            {#each ["5v5", "6v6"] as fmt (fmt)}
              <button
                type="button"
                onclick={() => appStore.setRosterFormat(fmt as "5v5" | "6v6")}
                aria-pressed={committed.roster.format === fmt}
                class={`hit-target rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold ${
                  committed.roster.format === fmt
                    ? "bg-[#B84400] text-[#FFFFFF]"
                    : "bg-[#EAE5DA] text-[#181B20]"
                }`}
              >
                {fmt}
              </button>
            {/each}
          </div>
        </div>

        <!-- Team OVR, 6-Dim Stats & Chemistry Reactions -->
        {#if rosterValidation}
          <div class="grid grid-cols-1 gap-3 rounded-xl bg-[#F5F2EB] p-3.5 md:grid-cols-2">
            <div>
              <div class="flex items-baseline gap-3">
                <span class="font-display text-[32px] font-extrabold leading-none text-[#181B20]">
                  OVR {rosterValidation.averageOvr.toFixed(1)}
                </span>
                <span class="font-mono-num text-xs text-[#474D57]">
                  已上阵 {rosterValidation.filledCount} / {rosterValidation.requiredCount}
                  {rosterValidation.isComplete ? " · 完整合规 ✓" : ""}
                </span>
              </div>
              <div class="mt-2 grid grid-cols-3 gap-1.5 font-mono-num text-[11px]">
                {#each STAT_META as stat, i (stat.key)}
                  <div class="rounded bg-[#FFFFFF] px-2 py-1">
                    <span class="text-[#555C66]">{stat.code}</span>
                    <strong class="ml-1 text-[#181B20]">{rosterValidation.teamStats[i]?.toFixed(1)}</strong>
                  </div>
                {/each}
              </div>
            </div>

            <div>
              <p class="text-xs font-bold text-[#181B20]">
                团队化学反应（已激活 {rosterValidation.activeReactions.length} 项）
              </p>
              {#if rosterValidation.activeReactions.length === 0}
                <p class="mt-1 text-xs text-[#555C66]">
                  尝试组合同王朝核心（≥3 人）、同国家队（≥4 人）、四时代全满贯或主辅+枪辅完整支援轴激活级联共振。
                </p>
              {:else}
                <div class="mt-1.5 flex flex-wrap gap-1.5">
                  {#each rosterValidation.activeReactions as rx (rx.code)}
                    <span
                      class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#047857]"
                      title={rx.detail}
                    >
                      {rx.label}
                    </span>
                  {/each}
                </div>
              {/if}
            </div>
          </div>
        {/if}

        <!-- Tactical 5v5 / 6v6 Topology Grid with M15 Staggered 95ms Cascade Hop -->
        {#key appStore.lastRosterCascadeTick}
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {#each activeSlots as slot, sIdx (slot)}
              {@const cardId = committed.roster.slots[slot]}
              {@const slottedCard = cardId && catalog ? catalog.cardById.get(cardId) : undefined}
              <div
                style={slottedCard && appStore.lastRosterCascadeTick > 0
                  ? `animation-delay:${sIdx * 95}ms;`
                  : ""}
                class={`flex flex-col gap-2 rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-3 ${
                  slottedCard && appStore.lastRosterCascadeTick > 0 ? "anim-roster-hop" : ""
                }`}
              >
                <div class="flex items-center justify-between text-xs">
                  <span class="font-mono-num font-bold text-[#181B20]">{SLOT_LABELS[slot]}</span>
                  {#if slottedCard}
                    <button
                      type="button"
                      onclick={() => appStore.setRosterSlot(slot, null)}
                      class="hit-target px-1.5 text-[11px] font-semibold text-[#BE123C] hover:underline"
                    >
                      移出
                    </button>
                  {/if}
                </div>

                {#if slottedCard}
                  <CardFace
                    card={slottedCard}
                    compact={true}
                    imprintTag={committed.cardImprints[slottedCard.id] ?? null}
                    onclick={() => (pickingSlot = slot)}
                  />
                {:else}
                  <button
                    type="button"
                    onclick={() => (pickingSlot = slot)}
                    class="hit-target flex min-h-[160px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-4 text-xs font-bold text-[#555C66] hover:border-[#B84400] hover:text-[#B84400]"
                  >
                    + 选择 {ROSTER_SLOT_ROLES[slot]} 选手
                  </button>
                {/if}
              </div>
            {/each}
          </div>
        {/key}

        <!-- Swiss-Newspaper Cross-Era Nostalgia Coach Tactical Brief (D5-A / S7) -->
        {#if coachBrief}
          <aside class="rounded-xl border border-[#181B20]/18 bg-[#FAF7F2] p-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/14 pb-2">
              <span class="font-mono-num text-[11px] font-bold tracking-widest text-[#9A4D00]">
                OW ARCHIVE DISPATCH · 跨时代怀旧主教练战报
              </span>
              <span class="rounded bg-[#181B20] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#F5F2EB]">
                {coachBrief.eraSpanLabel}
              </span>
            </div>
            <h3 class="mt-2 text-base font-extrabold text-[#181B20]">{coachBrief.headline}</h3>
            <p class="mt-0.5 font-mono-num text-[11px] font-semibold text-[#474D57]">
              {coachBrief.subline}
            </p>
            <p class="mt-2 max-w-[65ch] text-xs leading-relaxed text-[#181B20]">
              {coachBrief.commentary}
            </p>
          </aside>
        {/if}

        <!-- Inline Slot Picker Drawer -->
        {#if pickingSlot}
          <div class="rounded-xl border-2 border-[#B84400] bg-[#FFF7ED] p-3.5">
            <div class="mb-2 flex items-center justify-between">
              <h3 class="text-xs font-bold text-[#181B20]">
                为 {SLOT_LABELS[pickingSlot]} 选择已拥有候选选手（共 {slotCandidates.length} 名合规）
              </h3>
              <button
                type="button"
                onclick={() => (pickingSlot = null)}
                class="hit-target rounded-md bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20]"
              >
                收起
              </button>
            </div>
            {#if slotCandidates.length === 0}
              <p class="text-xs text-[#474D57]">
                暂无可上阵的 {ROSTER_SLOT_ROLES[pickingSlot]} 已拥有卡牌，快去开包补充阵容吧。
              </p>
            {:else}
              <div class="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
                {#each slotCandidates.slice(0, 36) as cand (cand.id)}
                  <button
                    type="button"
                    onclick={() => {
                      if (pickingSlot) {
                        appStore.setRosterSlot(pickingSlot, cand.id);
                        pickingSlot = null;
                      }
                    }}
                    class="hit-target flex items-center justify-between rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-3 py-2 text-left text-xs hover:border-[#B84400]"
                  >
                    <div class="min-w-0">
                      <p class="truncate font-bold text-[#181B20]">{cand.handle}</p>
                      <p class="truncate font-mono-num text-[11px] text-[#555C66]">
                        {cand.era} · {cand.teamCode} · {cand.subRole}
                      </p>
                    </div>
                    <span class="ml-2 shrink-0 font-mono-num font-extrabold text-[#B84400]">
                      {cand.ovr} {cand.rarity}
                    </span>
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</section>
