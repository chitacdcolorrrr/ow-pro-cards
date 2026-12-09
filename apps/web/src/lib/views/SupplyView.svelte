<script lang="ts">
  import { onMount } from "svelte";
  import {
    CRAFT_RECIPES,
    DEFAULT_PACK_DEFINITIONS,
    SUPPLY_EXTRA_PICK_COST_DUST,
    SUPPLY_FREE_PICKS,
    THEME_PACK_IDS,
    computeSupplyShelfHint,
    getMsUntilNextSupplyStack,
    getSupplyMaxStacks,
    getSupplyRestedMaxPacks,
    resolveEffectiveOdds,
    type PackDefinition,
  } from "@ow-pro-cards/core";
  import {
    formatCountdownMs,
    formatRecipeName,
    formatSupplyShelfHint,
    getPackName,
    getPackVisualMeta,
  } from "../format.js";
  import PackFoilGraphic from "../components/PackFoilGraphic.svelte";
  import { i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";

  const committed = $derived(appStore.committed);
  const catalog = $derived(appStore.catalog);
  const unlocked = $derived(appStore.unlocked);
  const maxStacks = $derived(getSupplyMaxStacks(committed.level));
  const restedMax = $derived(getSupplyRestedMaxPacks(committed.level));

  let nowTick = $state(Date.now());
  onMount(() => {
    appStore.accrueSupplyNow();
    void appStore.ensureFoliosLoaded();
    void appStore.loadMetaAudio();
    const id = setInterval(() => {
      nowTick = Date.now();
      appStore.accrueSupplyNow();
    }, 1000);
    return () => clearInterval(id);
  });

  const msNext = $derived(
    getMsUntilNextSupplyStack(committed.supply, committed.level, nowTick),
  );

  let selectedThemePackId = $state(THEME_PACK_IDS[0] ?? "region-kr");
  let voucherPackId = $state(THEME_PACK_IDS[0] ?? "region-kr");
  let restedPackId = $state(THEME_PACK_IDS[0] ?? "region-kr");
  let selectedUrId = $state("");

  const unownedUrs = $derived.by(() => {
    if (!catalog) return [];
    return catalog.cardsByRarity.UR.filter(
      (c) => (committed.collection[c.id] ?? 0) === 0,
    ).sort((a, b) => b.ovr - a.ovr || a.handle.localeCompare(b.handle));
  });

  $effect(() => {
    if (
      unownedUrs.length > 0 &&
      !unownedUrs.some((c) => c.id === selectedUrId)
    ) {
      selectedUrId = unownedUrs[0]!.id;
    }
  });

  function packById(id: string): PackDefinition | undefined {
    return DEFAULT_PACK_DEFINITIONS.find((p) => p.id === id);
  }

  const pickedCount = $derived(committed.supply.pickedIndices.length);
  const canPickFree = $derived(
    unlocked.supplyAndForge &&
      ((pickedCount === 0 && committed.supply.stacks >= 1) || pickedCount === 1),
  );
  const canPickExtra = $derived(
    unlocked.supplyAndForge &&
      pickedCount === SUPPLY_FREE_PICKS &&
      !committed.supply.extraPickPurchased &&
      committed.dust >= SUPPLY_EXTRA_PICK_COST_DUST,
  );
  const canRefresh = $derived(
    unlocked.supplyAndForge &&
      pickedCount >= SUPPLY_FREE_PICKS &&
      committed.supply.stacks >= 1,
  );
  const lastPickedStock = $derived(
    appStore.lastSupplyPickPackId
      ? (committed.inventory[appStore.lastSupplyPickPackId] ?? 0)
      : 0,
  );
</script>

<section class="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5">
  <!-- Header summary -->
  <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#181B20]/12 bg-[#FFFFFF] p-4 shadow-2xs">
    <div>
      <h1 class="text-lg font-extrabold text-[#181B20]">{i18n.m.supply.title}</h1>
      <p class="mt-0.5 text-xs text-[#555C66]">
        {i18n.m.supply.subtitle(maxStacks)}
      </p>
    </div>
    <div class="flex flex-wrap items-center gap-2 font-mono-num text-xs">
      <div class="rounded-full bg-[#F3EFE6] px-3 py-1.5">
        <span class="text-[#555C66]">{i18n.m.common.dustShort}</span>
        <strong class="ml-1 text-[#181B20]">{committed.dust}</strong>
      </div>
      <div class="rounded-full bg-[#FEF3C7] px-3 py-1.5">
        <span class="text-[#9A4D00]">{i18n.m.common.prismShort}</span>
        <strong class="ml-1 text-[#181B20]">{committed.prisms}</strong>
      </div>
      {#if appStore.features.scoutingBlitzEnabled}
        <button
          type="button"
          onclick={() => {
            appStore.navigate("/");
            appStore.startScoutingBlitz();
          }}
          class="hit-target rounded-full bg-[#181B20] px-3.5 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
        >
          {i18n.m.reveal.blitzEarnPacks}
        </button>
      {/if}
    </div>
  </div>

  <!-- S4 Rested Harvest Sage Inn-Parcel Pool (D2-A: zero-FOMO overflow protection, #F2F5F1/#245542) -->
  <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#245542]/25 bg-[#F2F5F1] p-4 text-[#245542]">
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full bg-[#245542] px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#F2F5F1]">
          {i18n.m.supply.restedBadge}
        </span>
        <span class="font-mono-num text-xs font-bold">
          {i18n.m.supply.restedCount(committed.supply.restedPacks, restedMax)}
        </span>
      </div>
      <p class="mt-1 text-xs text-[#245542]/90">
        {committed.supply.restedPacks > 0
          ? i18n.m.supply.restedHasPacksDesc
          : i18n.m.supply.restedEmptyDesc(maxStacks, restedMax)}
      </p>
    </div>

    {#if committed.supply.restedPacks > 0}
      <div class="flex flex-wrap items-center gap-2">
        <label for="rested-pack-select" class="sr-only">{i18n.m.supply.restedSelectSr}</label>
        <select
          id="rested-pack-select"
          bind:value={restedPackId}
          class="rounded-lg border border-[#245542]/30 bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#181B20]"
        >
          {#each THEME_PACK_IDS as pid (pid)}
            <option value={pid}>{getPackName(pid, packById(pid)?.name)}</option>
          {/each}
        </select>
        <button
          type="button"
          onclick={() => appStore.claimRestedHarvest(restedPackId)}
          class="hit-target rounded-lg bg-[#245542] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#1C4435]"
        >
          {i18n.m.supply.restedClaimBtn}
        </button>
      </div>
    {/if}
  </div>

  <!-- Theme Pack Voucher Redemption -->
  {#if committed.themePackVouchers > 0}
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#B84400] bg-[#FFF7ED] p-4">
      <div>
        <p class="text-sm font-bold text-[#181B20]">
          {i18n.m.supply.voucherTitle(committed.themePackVouchers)}
        </p>
        <p class="text-xs text-[#474D57]">{i18n.m.supply.voucherDesc}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label for="voucher-pack-select" class="sr-only">{i18n.m.supply.voucherSelectSr}</label>
        <select
          id="voucher-pack-select"
          bind:value={voucherPackId}
          class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#181B20]"
        >
          {#each THEME_PACK_IDS as pid (pid)}
            <option value={pid}>{getPackName(pid, packById(pid)?.name)}</option>
          {/each}
        </select>
        <button
          type="button"
          onclick={() => appStore.redeemVoucher(voucherPackId)}
          class="hit-target rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
        >
          {i18n.m.supply.voucherRedeemBtn}
        </button>
      </div>
    </div>
  {/if}

  <!-- 6-Pick-2 Supply Station with Free 1-Slot Keep-One-Door-Open Rivet Lock & Semantic Anchors -->
  <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
      <div>
        <h2 class="text-base font-bold text-[#181B20]">{i18n.m.supply.shelfTitle}</h2>
        <p class="font-mono-num text-xs text-[#474D57]">
          {i18n.m.supply.activeTicketsLabel}<strong class="text-[#181B20]">{committed.supply.stacks} / {maxStacks}</strong>
          {#if committed.supply.stacks < maxStacks}
            {" · "}{i18n.m.supply.nextTicketEta(formatCountdownMs(msNext))}
          {:else}
            {" · "}{i18n.m.supply.ticketsFullStatus}
          {/if}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full bg-[#F5F2EB] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[#181B20]">
          {i18n.m.supply.pickedFreeCount(pickedCount, SUPPLY_FREE_PICKS)}
        </span>
        <button
          type="button"
          disabled={!canRefresh}
          onclick={() => appStore.refreshSupply()}
          class={`hit-target rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            canRefresh
              ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
              : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
          }`}
        >
          {committed.supply.pinnedSlotIndex !== null
            ? i18n.m.supply.refreshKeepPin
            : i18n.m.supply.refreshShelf}
        </button>
      </div>
    </div>

    {#if !unlocked.supplyAndForge}
      <div class="mt-3 rounded-xl border border-dashed border-[#181B20]/20 bg-[#F5F2EB] p-4 text-xs text-[#474D57]">
        {i18n.m.supply.unlockNotice(committed.level)}
        <button
          type="button"
          onclick={() => appStore.navigate("/")}
          class="hit-target ml-2 inline-flex items-center px-1.5 font-bold text-[#B84400] underline"
        >
          {i18n.m.supply.backToStage}
        </button>
      </div>
    {:else}
      <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {#each committed.supply.shelfPackIds as packId, idx (`${packId}_${idx}`)}
          {@const pack = packById(packId)}
          {@const pv = getPackVisualMeta(packId)}
          {@const isPicked = committed.supply.pickedIndices.includes(idx)}
          {@const isPinned = committed.supply.pinnedSlotIndex === idx}
          {@const owned = committed.inventory[packId] ?? 0}
          {@const odds = pack && catalog ? resolveEffectiveOdds(pack, catalog) : null}
          {@const hint = catalog
            ? computeSupplyShelfHint(packId, committed, catalog, appStore.folios)
            : null}
          <div
            class={`relative flex flex-col justify-between gap-2 overflow-hidden rounded-xl border p-3 transition ${
              isPicked
                ? "border-[#047857]/35 bg-[#ECFDF5]/60"
                : isPinned
                  ? "border-2 border-dashed border-[#B84400] bg-[#FFFBF5]"
                  : "border-[#181B20]/16 bg-[#F5F2EB]"
            }`}
          >
            <!-- Top pack color foil stripe -->
            <span
              class="absolute top-0 right-0 left-0 h-1"
              style={`background-color:${pv.accent};`}
              aria-hidden="true"
            ></span>

            <div class="flex items-start gap-3 pt-1">
              {#if pack}
                <div class="shrink-0">
                  <PackFoilGraphic {pack} size="shelf" count={owned} {odds} />
                </div>
              {/if}

              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1 font-mono-num text-[11px] text-[#555C66]">
                  <span>{i18n.m.supply.slotStock(idx + 1, owned)}</span>
                  {#if !isPicked}
                    <button
                      type="button"
                      onclick={() => appStore.toggleSupplyPin(idx)}
                      aria-pressed={isPinned}
                      aria-label={isPinned
                        ? i18n.m.supply.unpinAria(idx + 1)
                        : i18n.m.supply.pinAria(idx + 1)}
                      title={i18n.m.supply.pinTitle}
                      class={`hit-target inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono-num text-[11px] font-bold transition ${
                        isPinned
                          ? "border-[#B84400] bg-[#B84400] text-[#FFFFFF]"
                          : "border-[#181B20]/18 bg-[#FFFFFF] text-[#474D57] hover:border-[#B84400]"
                      }`}
                    >
                      <span>{isPinned ? i18n.m.supply.pinnedLabel : i18n.m.supply.pinLabel}</span>
                    </button>
                  {/if}
                </div>

                <p class="mt-1 text-sm font-bold text-[#181B20]">
                  {getPackName(packId, pack?.name)}
                </p>

                {#if hint}
                  <p
                    class={`mt-1 truncate font-mono-num text-[11px] font-semibold ${
                      hint.kind === "wishlist" || hint.kind === "folio_gap"
                        ? "text-[#AD3F00]"
                        : hint.kind === "roster_gap"
                          ? "text-[#047857]"
                          : "text-[#474D57]"
                    }`}
                  >
                    {formatSupplyShelfHint(hint)}
                  </p>
                {/if}

                {#if odds?.urPoolPolicy === "cap_ssr"}
                  <p class="mt-1.5 inline-block rounded bg-[#FEF3C7] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#9A4D00]">
                    {i18n.m.supply.capSsrBadge}
                  </p>
                {/if}
              </div>
            </div>

            {#if isPicked}
              <span class="rounded-lg bg-[#047857]/15 py-1.5 text-center text-xs font-bold text-[#047857]">
                {i18n.m.supply.claimedBadge}
              </span>
            {:else if canPickFree}
              <button
                type="button"
                onclick={() => appStore.pickSupply(idx)}
                class="hit-target rounded-lg bg-[#B84400] py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
              >
                {pickedCount === 0 ? i18n.m.supply.pickFirstFree : i18n.m.supply.pickSecondFree}
              </button>
            {:else if pickedCount === SUPPLY_FREE_PICKS && !committed.supply.extraPickPurchased}
              <button
                type="button"
                disabled={!canPickExtra}
                onclick={() => appStore.pickSupply(idx)}
                class={`hit-target rounded-lg py-2 text-xs font-bold ${
                  canPickExtra
                    ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
                    : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
                }`}
              >
                {i18n.m.supply.pickThirdExtra(SUPPLY_EXTRA_PICK_COST_DUST)}
              </button>
            {:else}
              <span class="rounded-lg bg-[#EAE5DA] py-2 text-center text-xs text-[#555C66]">
                {committed.supply.stacks < 1
                  ? i18n.m.supply.waitTicketHint
                  : i18n.m.supply.needRefreshHint}
              </span>
            {/if}
          </div>
        {/each}
      </div>

      <!-- In-place post-pick CTA straight back to opening newly acquired pack -->
      {#if appStore.lastSupplyPickPackId && lastPickedStock > 0}
        {@const pickedPack = packById(appStore.lastSupplyPickPackId)}
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B84400]/40 bg-[#FFF7ED] px-3.5 py-2.5">
          <span class="text-xs font-bold text-[#181B20]">
            {i18n.m.supply.justPickedBanner(
              getPackName(appStore.lastSupplyPickPackId, pickedPack?.name),
              lastPickedStock,
            )}
          </span>
          <button
            type="button"
            onclick={() => appStore.openSupplyPickedPack()}
            class="hit-target rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
          >
            {i18n.m.supply.openJustPickedCta(lastPickedStock)}
          </button>
        </div>
      {/if}
    {/if}
  </div>

  <!-- Dust Forge & Targeted UR Prism Recast -->
  <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
    <h2 class="text-base font-bold text-[#181B20]">{i18n.m.supply.forgeTitle}</h2>
    <p class="mt-0.5 text-xs text-[#474D57]">
      {i18n.m.supply.forgeDesc}
    </p>

    <div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
      {#each CRAFT_RECIPES as recipe (recipe.id)}
        {@const locked = committed.level < recipe.minLevel}
        {@const balance = recipe.currency === "dust" ? committed.dust : committed.prisms}
        {@const affordable = !locked && balance >= recipe.cost}
        <div class="flex flex-col justify-between gap-2.5 rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-3.5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-[#181B20]">
                {formatRecipeName(recipe.id, recipe.name)}
              </h3>
              <span class="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-[#B84400]">
                {recipe.cost} {recipe.currency === "dust" ? i18n.m.common.dustShort : i18n.m.common.prismShort}
              </span>
            </div>
            {#if locked}
              <p class="mt-1 text-xs text-[#555C66]">{i18n.m.supply.requiresLevel(recipe.minLevel)}</p>
            {/if}
          </div>

          {#if recipe.rewardKind === "theme_pack"}
            <div class="flex flex-wrap items-center gap-2">
              <label for="craft-theme-select" class="sr-only">{i18n.m.supply.selectThemePackSr}</label>
              <select
                id="craft-theme-select"
                bind:value={selectedThemePackId}
                class="min-w-0 flex-1 rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#181B20]"
              >
                {#each THEME_PACK_IDS as pid (pid)}
                  <option value={pid}>{getPackName(pid, packById(pid)?.name)}</option>
                {/each}
              </select>
              <button
                type="button"
                disabled={!affordable}
                onclick={() => appStore.craft(recipe.id, { targetPackId: selectedThemePackId })}
                class={`hit-target rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                  affordable
                    ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
                    : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
                }`}
              >
                {i18n.m.supply.craftBtn}
              </button>
            </div>
          {:else if recipe.rewardKind === "targeted_unowned_ur"}
            {#if unownedUrs.length === 0}
              <p class="text-xs font-semibold text-[#047857]">{i18n.m.supply.allUrOwned}</p>
            {:else}
              <div class="flex flex-wrap items-center gap-2">
                <label for="craft-ur-select" class="sr-only">{i18n.m.supply.selectUrSr}</label>
                <select
                  id="craft-ur-select"
                  bind:value={selectedUrId}
                  class="min-w-0 flex-1 rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#181B20]"
                >
                  {#each unownedUrs as card (card.id)}
                    <option value={card.id}>
                      {card.handle} · OVR {card.ovr} ({card.era} · {card.teamCode})
                    </option>
                  {/each}
                </select>
                <button
                  type="button"
                  disabled={!affordable || !selectedUrId}
                  onclick={async () => {
                    const forged = await appStore.craft(recipe.id, { targetCardId: selectedUrId });
                    if (forged) appStore.openModal({ kind: "card", card: forged });
                  }}
                  class={`hit-target rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                    affordable && selectedUrId
                      ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
                      : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
                  }`}
                >
                  {i18n.m.supply.forgeUrBtn}
                </button>
              </div>
            {/if}
          {:else}
            <button
              type="button"
              disabled={!affordable}
              onclick={async () => {
                const forged = await appStore.craft(recipe.id);
                if (forged) appStore.openModal({ kind: "card", card: forged });
              }}
              class={`hit-target rounded-lg py-2 text-xs font-bold transition ${
                affordable
                  ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
                  : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
              }`}
            >
              {affordable
                ? i18n.m.supply.craftWithDust(recipe.cost)
                : i18n.m.supply.insufficientDustBtn(recipe.cost)}
            </button>
          {/if}
        </div>
      {/each}
    </div>
  </div>
</section>
