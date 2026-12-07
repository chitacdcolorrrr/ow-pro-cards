<script lang="ts">
  import { onMount } from "svelte";
  import {
    CONCRETE_ROLES,
    ERAS,
    RARITIES,
    RARITY_ORDER,
    REGIONS,
    ROSTER_SLOT_ROLES,
    getActiveRosterSlots,
    matchesRole,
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
  import { STAT_META } from "../format.js";
  import { appStore } from "../store.svelte.js";

  const PAGE_SIZE = 48; // Strictly <= 60 DOM cards per page

  const catalog = $derived(appStore.catalog);
  const committed = $derived(appStore.committed);
  const isRosterTab = $derived(appStore.route === "/binder/roster");

  // Track <640px breakpoint so ONLY CardThumbCompact OR CardFace mounts (zero double DOM nodes!)
  let isMobileViewport = $state(false);
  onMount(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    isMobileViewport = mq.matches;
    const listener = (e: MediaQueryListEvent) => {
      isMobileViewport = e.matches;
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  });

  // Search with 150ms debounce & Filters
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
  let filterOwned = $state<"ALL" | "OWNED" | "UNOWNED" | "FAV">("ALL");
  let sortMode = $state<"ovr" | "rarity" | "era">("ovr");
  let mobileFiltersOpen = $state(false);
  let currentPage = $state(1);

  const synergyFilter = $derived(appStore.binderSynergyFilter);

  const ownedUniqueCount = $derived(
    Object.values(committed.collection).filter((n) => n > 0).length,
  );
  const totalCatalogCount = $derived(catalog?.cards.length ?? 0);

  const filteredCards = $derived.by<PlayerCard[]>(() => {
    if (!catalog) return [];
    const favSet = new Set(committed.favorites);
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

  // Dream Roster State
  let pickingSlot = $state<DreamRosterSlotKey | null>(null);
  const activeSlots = $derived(getActiveRosterSlots(committed.roster.format));
  const rosterValidation = $derived(
    catalog ? validateDreamRoster(committed.roster, committed.collection, catalog) : null,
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

<section class="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5">
  <!-- Top Mode Switcher: Binder vs 5v5/6v6 Dream Roster -->
  <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        onclick={() => appStore.navigate("/binder")}
        aria-current={!isRosterTab ? "page" : undefined}
        class={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
          !isRosterTab
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
        }`}
      >
        职业选手图鉴 ({ownedUniqueCount}/{totalCatalogCount})
      </button>
      <button
        type="button"
        onclick={() => appStore.navigate("/binder/roster")}
        aria-current={isRosterTab ? "page" : undefined}
        class={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
          isRosterTab
            ? "bg-[#181B20] text-[#F5F2EB]"
            : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
        }`}
      >
        梦之队布阵 ({committed.roster.format})
      </button>
    </div>

    <div class="font-mono-num text-xs text-[#474D57]">
      收藏率 <strong class="text-[#B84400]">
        {totalCatalogCount > 0 ? Math.round((ownedUniqueCount / totalCatalogCount) * 100) : 0}%
      </strong>
    </div>
  </div>

  {#if !isRosterTab}
    <!-- BINDER VIEW -->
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
          class="rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-2 text-xs font-semibold text-[#181B20] sm:hidden"
        >
          筛选 {mobileFiltersOpen ? "▲" : "▼"}
        </button>

        <button
          type="button"
          onclick={resetFilters}
          class="rounded-lg border border-[#181B20]/16 px-2.5 py-2 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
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
            class="font-bold text-[#B84400] underline"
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
            class="shrink-0 whitespace-nowrap rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] disabled:opacity-40"
          >
            上一页
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onclick={() => (currentPage = Math.min(totalPages, safePage + 1))}
            class="shrink-0 whitespace-nowrap rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20] disabled:opacity-40"
          >
            下一页
          </button>
        </div>
      {/if}
    </div>

    <!-- Paginated Card Grid (strictly <= 48 cards in DOM; switches CardThumbCompact <640px vs CardFace >=640px) -->
    {#if pagedCards.length === 0}
      <div class="rounded-2xl border border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-8 text-center text-sm text-[#555C66]">
        当前筛选条件下暂无匹配卡片。
      </div>
    {:else if isMobileViewport}
      <div class="grid grid-cols-1 gap-2">
        {#each pagedCards as card (card.id)}
          <CardThumbCompact
            {card}
            ownedCount={committed.collection[card.id] ?? 0}
            isFavorite={committed.favorites.includes(card.id)}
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
            onclick={() => appStore.openModal({ kind: "card", card })}
          />
        {/each}
      </div>
    {/if}
  {:else}
    <!-- DREAM ROSTER VIEW (5v5 / 6v6 + 4 chemistry reactions) -->
    {#if !appStore.unlocked.dreamRoster}
      <div class="rounded-2xl border border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-6 text-center text-sm text-[#474D57]">
        梦之队布阵台将于 <strong>Lv.3</strong> 解锁（当前 Lv.{committed.level}，继续开包发现新卡即可快速升级）。
      </div>
    {:else}
      <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#181B20]/10 pb-3">
          <div>
            <h2 class="text-base font-bold text-[#181B20]">
              历史梦之队布阵 · {committed.roster.format === "5v5" ? "OW2 5v5 (1T-2D-2S)" : "经典 6v6 (2T-2D-2S)"}
            </h2>
            <p class="text-xs text-[#474D57]">
              仅限已拥有卡牌上阵，同位按 matchesRole 校验，严禁同一选手跨版本重复上阵。
            </p>
          </div>
          <div class="flex items-center gap-1.5">
            {#each ["5v5", "6v6"] as fmt (fmt)}
              <button
                type="button"
                onclick={() => appStore.setRosterFormat(fmt as "5v5" | "6v6")}
                aria-pressed={committed.roster.format === fmt}
                class={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold ${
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

        <!-- Team OVR, 6-Dim Stats & 4 Chemistry Reactions -->
        {#if rosterValidation}
          <div class="grid grid-cols-1 gap-3 rounded-xl bg-[#F5F2EB] p-3.5 md:grid-cols-2">
            <div>
              <div class="flex items-baseline gap-3">
                <span class="font-display text-3xl font-extrabold text-[#181B20]">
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
                  尝试组合同王朝核心（≥3 人）、同国家队（≥4 人）、四时代全满贯或主辅+枪辅完整支援轴激活反应。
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

        <!-- Active Slots Grid -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {#each activeSlots as slot (slot)}
            {@const cardId = committed.roster.slots[slot]}
            {@const slottedCard = cardId && catalog ? catalog.cardById.get(cardId) : undefined}
            <div class="flex flex-col gap-2 rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-3">
              <div class="flex items-center justify-between text-xs">
                <span class="font-mono-num font-bold text-[#181B20]">{SLOT_LABELS[slot]}</span>
                {#if slottedCard}
                  <button
                    type="button"
                    onclick={() => appStore.setRosterSlot(slot, null)}
                    class="text-[11px] font-semibold text-[#BE123C] hover:underline"
                  >
                    移出
                  </button>
                {/if}
              </div>

              {#if slottedCard}
                <CardFace
                  card={slottedCard}
                  compact={true}
                  onclick={() => (pickingSlot = slot)}
                />
              {:else}
                <button
                  type="button"
                  onclick={() => (pickingSlot = slot)}
                  class="flex min-h-[120px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#181B20]/20 bg-[#FFFFFF] p-4 text-xs font-bold text-[#555C66] hover:border-[#B84400] hover:text-[#B84400]"
                >
                  + 选择 {ROSTER_SLOT_ROLES[slot]} 选手
                </button>
              {/if}
            </div>
          {/each}
        </div>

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
                class="rounded-md bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#181B20]"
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
                    class="flex items-center justify-between rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-3 py-2 text-left text-xs hover:border-[#B84400]"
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
