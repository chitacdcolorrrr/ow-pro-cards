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
  import {
    ERA_LABELS,
    RARITY_META,
    REGION_LABELS,
    STAT_META,
    clampStrokeForCardBg,
    formatCoachBrief,
    formatCountryName,
    formatHeroName,
    formatRoleFull,
    formatRosterReaction,
    formatRosterSlot,
    formatSubRole,
    formatTeamName,
  } from "../format.js";
  import { TEST_IDS, i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";

  const PAGE_SIZE = 48; // Strictly <= 60 DOM cards per page
  const FOLIO_PAGE_SIZE = 10; // <= 50 card slots per folio page

  const catalog = $derived(appStore.catalog);
  const committed = $derived(appStore.committed);
  const isRosterRoute = $derived(appStore.route === "/binder/roster");

  // V5-A: /binder lands on "folios" by default; switches to "catalog" if synergy filter set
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

  // Lazy cross-locale hero & national team search index (loaded only once user types a query)
  let multiLocaleSearchPromise: Promise<void> | null = null;
  let heroSearchIndex = $state<Record<string, string>>({});
  let teamSearchIndex = $state<Record<string, string>>({});

  function normalizeSearchText(input: string): string {
    return input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function ensureMultiLocaleSearchIndex(): void {
    if (multiLocaleSearchPromise) return;
    multiLocaleSearchPromise = Promise.all([
      import("../i18n/locales/zh.js").catch(() => null),
      import("../i18n/locales/en.js").catch(() => null),
      import("../i18n/locales/es.js").catch(() => null),
    ]).then((mods) => {
      const heroes: Record<string, Set<string>> = {};
      const teams: Record<string, Set<string>> = {};
      for (const mod of mods) {
        const dom = mod?.default?.domain;
        if (!dom) continue;
        for (const [slug, name] of Object.entries(dom.heroes)) {
          const bucket = (heroes[slug] ??= new Set([slug, slug.replace(/-/g, " ")]));
          bucket.add(name);
          bucket.add(normalizeSearchText(name));
        }
        for (const [code, name] of Object.entries(dom.nationalTeams)) {
          const bucket = (teams[code] ??= new Set([code]));
          bucket.add(name);
          bucket.add(normalizeSearchText(name));
        }
      }
      heroSearchIndex = Object.fromEntries(
        Object.entries(heroes).map(([k, v]) => [k, Array.from(v).join(" ").toLowerCase()]),
      );
      teamSearchIndex = Object.fromEntries(
        Object.entries(teams).map(([k, v]) => [k, Array.from(v).join(" ").toLowerCase()]),
      );
    });
  }

  // Catalog Index Search & Filters
  let rawSearch = $state("");
  let searchQuery = $state("");
  let searchTimer: ReturnType<typeof setTimeout> | null = null;

  function onSearchInput(val: string): void {
    rawSearch = val;
    if (val.trim().length > 0) {
      ensureMultiLocaleSearchIndex();
    }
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
    const normQuery = searchQuery ? normalizeSearchText(searchQuery) : "";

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
        const heroTerms = c.signatureHeroes
          .map((h) => {
            const slug = h.trim().toLowerCase();
            return `${slug} ${slug.replace(/-/g, " ")} ${formatHeroName(h)} ${heroSearchIndex[slug] ?? ""}`;
          })
          .join(" ");
        const teamTerms = `${c.teamName} ${c.teamCode} ${formatTeamName(c.teamCode, c.teamName)} ${teamSearchIndex[c.teamCode] ?? ""}`;
        const countryTerms = `${c.country} ${formatCountryName(c.country)}`;
        const rawHay = `${c.id} ${c.handle} ${c.realName ?? ""} ${countryTerms} ${teamTerms} ${heroTerms}`.toLowerCase();
        if (!rawHay.includes(searchQuery) && !normalizeSearchText(rawHay).includes(normQuery)) {
          return false;
        }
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
  const rawCoachBrief = $derived(
    catalog && rosterValidation
      ? generateNostalgiaCoachBrief(committed.roster, rosterValidation, catalog)
      : null,
  );
  const coachBrief = $derived(rawCoachBrief ? formatCoachBrief(rawCoachBrief) : null);
  const displayRosterName = $derived(
    !committed.roster.rosterName || committed.roster.rosterName === "My Dream 5v5"
      ? i18n.m.domain.defaultRosterName
      : committed.roster.rosterName,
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
</script>

<section class="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5">
  <!-- Top Mode Switcher: Micro-Folios (default V5-A) | 336 Catalog Index | 5v5/6v6 Dream Roster -->
  <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        data-testid={TEST_IDS.binderTabFolios}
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
        {i18n.m.binder.tabFolios(sealedCount, appStore.folios.length || 36)}
      </button>

      <button
        type="button"
        data-testid={TEST_IDS.binderTabCatalog}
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
        {i18n.m.binder.tabCatalog(ownedUniqueCount, totalCatalogCount)}
      </button>

      <button
        type="button"
        data-testid={TEST_IDS.binderTabRoster}
        onclick={() => appStore.navigate("/binder/roster")}
        aria-current={isRosterRoute ? "page" : undefined}
        class={`hit-target rounded-lg px-3.5 py-2 text-xs font-bold transition ${
          isRosterRoute
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
        }`}
      >
        {i18n.m.binder.tabRoster(committed.roster.format)}
      </button>
    </div>

    <div class="font-mono-num text-xs text-[#474D57]">
      {i18n.m.binder.completionRateLabel}
      <strong class="text-[#B84400]">
        {totalCatalogCount > 0 ? Math.round((ownedUniqueCount / totalCatalogCount) * 100) : 0}%
      </strong>
    </div>
  </div>

  {#if !isRosterRoute && binderSubTab === "folios"}
    <!-- V5-A DEFAULT LANDING: MICRO-FOLIOS HARDCOVER ALBUM (Zero Currency, Wax Seal M14, Curator Essays) -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
      <div>
        <h1 class="text-base font-extrabold text-[#181B20]">{i18n.m.binder.foliosHeading}</h1>
        <p class="mt-0.5 text-xs text-[#474D57]">
          {i18n.m.binder.foliosDesc}
        </p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each [
          { id: "ALL" as const, label: i18n.m.binder.folioFilterAll(appStore.folios.length || 36) },
          { id: "all_same" as const, label: i18n.m.binder.folioFilterDynasty },
          { id: "all_different" as const, label: i18n.m.binder.folioFilterMatrix },
          { id: "SEALED" as const, label: i18n.m.binder.folioFilterSealed(sealedCount) },
        ] as item (item.id)}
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
        {i18n.m.binder.foliosLoading}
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
                    {f.kind === "all_same"
                      ? i18n.m.binder.folioKindDynasty
                      : i18n.m.binder.folioKindMatrix}
                  </span>
                  <span class="font-bold text-[#181B20]">
                    {fp.ownedCount} / {fp.totalCount}
                  </span>
                  {#if fp.isTippingPoint}
                    <span class="font-bold text-[#AD3F00]">
                      {" · "}{i18n.m.binder.folioMissingHint(fp.missingCardIds.length)}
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
                    {i18n.m.binder.folioSealedBadge}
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
                    {i18n.m.binder.folioSealCta}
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
                    {isBookmarked ? i18n.m.binder.folioBookmarked : i18n.m.binder.folioBookmark}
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
                        {f.slotLabels[sIdx] ?? i18n.m.binder.folioSlotFallback(sIdx + 1)}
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
                        {f.slotLabels[sIdx] ?? i18n.m.binder.folioSlotFallback(sIdx + 1)}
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
                          {i18n.m.binder.folioUnownedSlot(card.rarity)}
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
                  {i18n.m.binder.curatorEssayLabel}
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
            {i18n.m.binder.folioPagination(safeFolioPage, folioTotalPages, rankedFolios.length)}
          </span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeFolioPage <= 1}
              onclick={() => (folioPage = Math.max(1, safeFolioPage - 1))}
              class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] disabled:opacity-40"
            >
              {i18n.m.common.prevPage}
            </button>
            <button
              type="button"
              disabled={safeFolioPage >= folioTotalPages}
              onclick={() => (folioPage = Math.min(folioTotalPages, safeFolioPage + 1))}
              class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] disabled:opacity-40"
            >
              {i18n.m.common.nextPage}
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
          <label for="binder-search" class="sr-only">{i18n.m.binder.searchSrLabel}</label>
          <input
            id="binder-search"
            type="search"
            value={rawSearch}
            oninput={(e) => onSearchInput(e.currentTarget.value)}
            placeholder={i18n.m.binder.searchPlaceholder}
            class="w-full rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-2 text-xs text-[#181B20] placeholder:text-[#555C66]"
          />
        </div>

        <button
          type="button"
          onclick={() => (mobileFiltersOpen = !mobileFiltersOpen)}
          aria-expanded={mobileFiltersOpen}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-2 text-xs font-semibold text-[#181B20] sm:hidden"
        >
          {i18n.m.common.filter} {mobileFiltersOpen ? "▲" : "▼"}
        </button>

        <button
          type="button"
          onclick={resetFilters}
          class="hit-target rounded-lg border border-[#181B20]/16 px-2.5 py-2 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
        >
          {i18n.m.common.reset}
        </button>
      </div>

      {#if synergyFilter && catalog?.synergyById.get(synergyFilter)}
        <div class="mt-2 flex items-center justify-between rounded-lg bg-[#FFF7ED] px-3 py-1.5 text-xs">
          <span>
            {i18n.m.binder.synergyFilterBanner(catalog.synergyById.get(synergyFilter)?.name ?? "")}
          </span>
          <button
            type="button"
            onclick={() => (appStore.binderSynergyFilter = null)}
            class="hit-target font-bold text-[#B84400] underline"
          >
            {i18n.m.binder.clearSynergyFilter}
          </button>
        </div>
      {/if}

      <div class={`mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6 ${mobileFiltersOpen ? "grid" : "hidden sm:grid"}`}>
        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          {i18n.m.binder.filterEra}
          <select
            bind:value={filterEra}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">{i18n.m.binder.allEras}</option>
            {#each ERAS as era}<option value={era}>{ERA_LABELS[era]}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          {i18n.m.binder.filterRegion}
          <select
            bind:value={filterRegion}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">{i18n.m.binder.allRegions}</option>
            {#each REGIONS as reg}<option value={reg}>{REGION_LABELS[reg]}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          {i18n.m.binder.filterRole}
          <select
            bind:value={filterRole}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">{i18n.m.binder.allRoles}</option>
            {#each CONCRETE_ROLES as r}<option value={r}>{formatRoleFull(r)}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          {i18n.m.binder.filterRarity}
          <select
            bind:value={filterRarity}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">{i18n.m.binder.allRarities}</option>
            {#each [...RARITIES].reverse() as rar}<option value={rar}>{RARITY_META[rar].label}</option>{/each}
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          {i18n.m.binder.filterOwned}
          <select
            bind:value={filterOwned}
            onchange={() => (currentPage = 1)}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ALL">{i18n.m.binder.ownedAll}</option>
            <option value="OWNED">{i18n.m.binder.ownedOnly}</option>
            <option value="UNOWNED">{i18n.m.binder.unownedOnly}</option>
            <option value="FAV">{i18n.m.binder.favOnly}</option>
            <option value="WISH">{i18n.m.binder.wishOnly(committed.wishlistCardIds.length)}</option>
          </select>
        </label>

        <label class="flex flex-col gap-1 text-[11px] text-[#555C66]">
          {i18n.m.binder.sortLabel}
          <select
            bind:value={sortMode}
            class="rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2 py-1.5 text-xs text-[#181B20]"
          >
            <option value="ovr">{i18n.m.binder.sortOvr}</option>
            <option value="rarity">{i18n.m.binder.sortRarity}</option>
            <option value="era">{i18n.m.binder.sortEra}</option>
          </select>
        </label>
      </div>
    </div>

    <!-- Pagination & Result Count -->
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[#474D57]">
      <span class="font-mono-num">
        {i18n.m.binder.matchSummary(filteredCards.length, PAGE_SIZE, safePage, totalPages)}
      </span>
      {#if totalPages > 1}
        <div class="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onclick={() => (currentPage = Math.max(1, safePage - 1))}
            class="hit-target shrink-0 whitespace-nowrap rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] disabled:opacity-40"
          >
            {i18n.m.common.prevPage}
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onclick={() => (currentPage = Math.min(totalPages, safePage + 1))}
            class="hit-target shrink-0 whitespace-nowrap rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] disabled:opacity-40"
          >
            {i18n.m.common.nextPage}
          </button>
        </div>
      {/if}
    </div>

    <!-- Paginated Card Grid (<= 48 cards in DOM; <640px CardThumbCompact vs >=640px 2:3 CardFace; 0 mix-blend-mode/will-change) -->
    {#if pagedCards.length === 0}
      <div class="rounded-2xl border border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-8 text-center text-sm text-[#555C66]">
        {i18n.m.binder.noMatches}
      </div>
    {:else if isMobileViewport}
      <div class="grid grid-cols-2 gap-2.5">
        {#each pagedCards as card (card.id)}
          <div class="min-w-0" data-testid={TEST_IDS.binderCardTile}>
            <CardThumbCompact
              {card}
              ownedCount={committed.collection[card.id] ?? 0}
              isFavorite={committed.favorites.includes(card.id)}
              imprintTag={committed.cardImprints[card.id] ?? null}
              onInspect={() => appStore.openModal({ kind: "card", card })}
              onToggleFavorite={() => appStore.toggleFavorite(card.id)}
            />
          </div>
        {/each}
      </div>
    {:else}
      <div class="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {#each pagedCards as card (card.id)}
          {@const owned = committed.collection[card.id] ?? 0}
          <div class="min-w-0" data-testid={TEST_IDS.binderCardTile}>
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
          </div>
        {/each}
      </div>
    {/if}
  {:else}
    <!-- DREAM ROSTER TACTICAL BOARD (Unlocked at pack #2! 5v5 1T-2D-2S / 6v6 + M15 Cascade + Nostalgia Coach Brief) -->
    {#if !appStore.unlocked.dreamRoster}
      <div class="rounded-2xl border border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-6 text-center text-sm text-[#474D57]">
        {i18n.m.binder.rosterLockedNotice(committed.totalPacksOpened)}
        <div class="mt-3">
          <button
            type="button"
            onclick={() => appStore.navigate("/")}
            class="hit-target rounded-xl bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF]"
          >
            {i18n.m.binder.rosterLockedCta}
          </button>
        </div>
      </div>
    {:else}
      <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#181B20]/10 pb-3">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-base font-bold text-[#181B20]">
                {committed.roster.format === "5v5"
                  ? i18n.m.binder.rosterTitle5v5
                  : i18n.m.binder.rosterTitle6v6}
              </h1>
              <span class="rounded bg-[#F5F2EB] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#474D57]">
                {displayRosterName}
              </span>
            </div>
            <p class="mt-0.5 text-xs text-[#474D57]">
              {i18n.m.binder.rosterSubtitle}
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
                  {i18n.m.binder.rosterSlotted(
                    rosterValidation.filledCount,
                    rosterValidation.requiredCount,
                  )}
                  {#if rosterValidation.isComplete}
                    {" · "}{i18n.m.binder.rosterCompleteBadge}
                  {/if}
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
                {i18n.m.binder.reactionsTitle(rosterValidation.activeReactions.length)}
              </p>
              {#if rosterValidation.activeReactions.length === 0}
                <p class="mt-1 text-xs text-[#555C66]">
                  {i18n.m.binder.reactionsEmptyHint}
                </p>
              {:else}
                <div class="mt-1.5 flex flex-wrap gap-1.5">
                  {#each rosterValidation.activeReactions as rx (rx.code)}
                    {@const rxText = formatRosterReaction(rx)}
                    <span
                      class="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#047857]"
                      title={rxText.detail}
                    >
                      {rxText.label}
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
                  <span class="font-mono-num font-bold text-[#181B20]">{formatRosterSlot(slot)}</span>
                  {#if slottedCard}
                    <button
                      type="button"
                      onclick={() => appStore.setRosterSlot(slot, null)}
                      class="hit-target px-1.5 text-[11px] font-semibold text-[#BE123C] hover:underline"
                    >
                      {i18n.m.binder.removeSlotBtn}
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
                    {i18n.m.binder.pickSlotPrompt(formatRoleFull(ROSTER_SLOT_ROLES[slot]))}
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
                {i18n.m.binder.coachDispatchHeader}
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
                {i18n.m.binder.slotPickerTitle(formatRosterSlot(pickingSlot), slotCandidates.length)}
              </h3>
              <button
                type="button"
                onclick={() => (pickingSlot = null)}
                class="hit-target rounded-md bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20]"
              >
                {i18n.m.common.collapse}
              </button>
            </div>
            {#if slotCandidates.length === 0}
              <p class="text-xs text-[#474D57]">
                {i18n.m.binder.slotPickerEmpty(formatRoleFull(ROSTER_SLOT_ROLES[pickingSlot]))}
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
                        {cand.era} · {cand.teamCode} · {formatSubRole(cand.subRole, true)}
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
