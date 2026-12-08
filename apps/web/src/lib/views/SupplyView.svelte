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
  import { PACK_VISUAL_META, formatCountdownMs } from "../format.js";
  import PackFoilGraphic from "../components/PackFoilGraphic.svelte";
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
      <h1 class="text-lg font-extrabold text-[#181B20]">补给站与锻造</h1>
      <p class="mt-0.5 text-xs text-[#555C66]">
        每 15 分钟补 1 券（上限 {maxStacks}），满券后自动转入休整池
      </p>
    </div>
    <div class="flex flex-wrap items-center gap-2 font-mono-num text-xs">
      <div class="rounded-full bg-[#F3EFE6] px-3 py-1.5">
        <span class="text-[#555C66]">粉尘</span>
        <strong class="ml-1 text-[#181B20]">{committed.dust}</strong>
      </div>
      <div class="rounded-full bg-[#FEF3C7] px-3 py-1.5">
        <span class="text-[#9A4D00]">虹晶</span>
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
          球探快闪赚包
        </button>
      {/if}
    </div>
  </div>

  <!-- S4 Rested Harvest Sage Inn-Parcel Pool (D2-A: zero-FOMO overflow protection, #F2F5F1/#245542) -->
  <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#245542]/25 bg-[#F2F5F1] p-4 text-[#245542]">
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full bg-[#245542] px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#F2F5F1]">
          休整旅馆包裹池 · RESTED HARVEST
        </span>
        <span class="font-mono-num text-xs font-bold">
          已寄存 {committed.supply.restedPacks} / {restedMax} 份自选主题单包
        </span>
      </div>
      <p class="mt-1 text-xs text-[#245542]/90">
        {committed.supply.restedPacks > 0
          ? "你暂离期间为你安全收存了休整主题包裹，随时按需挑选心仪赛区或位置单包拆封。"
          : `常规补给券存满 ${maxStacks} 叠后，离线时间自动以 1/3 节拍（90 分钟/包，上限 ${restedMax} 包）温柔转入此池，绝不浪费。`}
      </p>
    </div>

    {#if committed.supply.restedPacks > 0}
      <div class="flex flex-wrap items-center gap-2">
        <label for="rested-pack-select" class="sr-only">选择休整包裹主题包</label>
        <select
          id="rested-pack-select"
          bind:value={restedPackId}
          class="rounded-lg border border-[#245542]/30 bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#181B20]"
        >
          {#each THEME_PACK_IDS as pid (pid)}
            <option value={pid}>{packById(pid)?.name ?? pid}</option>
          {/each}
        </select>
        <button
          type="button"
          onclick={() => appStore.claimRestedHarvest(restedPackId)}
          class="hit-target rounded-lg bg-[#245542] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#1C4435]"
        >
          拆领 1 份包裹
        </button>
      </div>
    {/if}
  </div>

  <!-- Theme Pack Voucher Redemption -->
  {#if committed.themePackVouchers > 0}
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#B84400] bg-[#FFF7ED] p-4">
      <div>
        <p class="text-sm font-bold text-[#181B20]">
          拥有 {committed.themePackVouchers} 张「Lv.5 里程碑主题包自选券」
        </p>
        <p class="text-xs text-[#474D57]">确定性升级奖励，可免费兑换任意赛区或位置主题包。</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label for="voucher-pack-select" class="sr-only">选择主题包</label>
        <select
          id="voucher-pack-select"
          bind:value={voucherPackId}
          class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#181B20]"
        >
          {#each THEME_PACK_IDS as pid (pid)}
            <option value={pid}>{packById(pid)?.name ?? pid}</option>
          {/each}
        </select>
        <button
          type="button"
          onclick={() => appStore.redeemVoucher(voucherPackId)}
          class="hit-target rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
        >
          立即兑换
        </button>
      </div>
    </div>
  {/if}

  <!-- 6-Pick-2 Supply Station with Free 1-Slot Keep-One-Door-Open Rivet Lock & Semantic Anchors -->
  <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
      <div>
        <h2 class="text-base font-bold text-[#181B20]">6 选 2 主题补给货架</h2>
        <p class="font-mono-num text-xs text-[#474D57]">
          活跃刷新券：<strong class="text-[#181B20]">{committed.supply.stacks} / {maxStacks}</strong>
          {#if committed.supply.stacks < maxStacks}
            · 下一张券约 <strong class="text-[#B84400]">{formatCountdownMs(msNext)}</strong>（探索可减时）
          {:else}
            · 已满额（休整池运转中）
          {/if}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full bg-[#F5F2EB] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[#181B20]">
          本轮已选 {pickedCount} / {SUPPLY_FREE_PICKS} 免费位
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
          {committed.supply.pinnedSlotIndex !== null ? "刷新其余 5 格" : "刷新新一轮货架"}
        </button>
      </div>
    </div>

    {#if !unlocked.supplyAndForge}
      <div class="mt-3 rounded-xl border border-dashed border-[#181B20]/20 bg-[#F5F2EB] p-4 text-xs text-[#474D57]">
        当前等级 Lv.{committed.level}：开启前 2 包升至 <strong>Lv.2</strong> 后即刻解锁补给站与粉尘锻造。
        <button
          type="button"
          onclick={() => appStore.navigate("/")}
          class="hit-target ml-2 inline-flex items-center px-1.5 font-bold text-[#B84400] underline"
        >
          返回开包台
        </button>
      </div>
    {:else}
      <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {#each committed.supply.shelfPackIds as packId, idx (`${packId}_${idx}`)}
          {@const pack = packById(packId)}
          {@const pv = PACK_VISUAL_META[packId] ?? PACK_VISUAL_META["ow-core"]!}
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
                  <span>#{idx + 1} · 库存 ×{owned}</span>
                  {#if !isPicked}
                    <button
                      type="button"
                      onclick={() => appStore.toggleSupplyPin(idx)}
                      aria-pressed={isPinned}
                      aria-label={isPinned ? `已留门：解除货架 #${idx + 1} 留门锁` : `留门：免费锁定货架 #${idx + 1}`}
                      title="免费留门锁（最多 1 格，刷新货架时原位保留）"
                      class={`hit-target inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-mono-num text-[11px] font-bold transition ${
                        isPinned
                          ? "border-[#B84400] bg-[#B84400] text-[#FFFFFF]"
                          : "border-[#181B20]/18 bg-[#FFFFFF] text-[#474D57] hover:border-[#B84400]"
                      }`}
                    >
                      <span>{isPinned ? "已留门" : "留门"}</span>
                    </button>
                  {/if}
                </div>

                <p class="mt-1 text-sm font-bold text-[#181B20]">{pack?.name ?? packId}</p>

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
                    {hint.text}
                  </p>
                {/if}

                {#if odds?.urPoolPolicy === "cap_ssr"}
                  <p class="mt-1.5 inline-block rounded bg-[#FEF3C7] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#9A4D00]">
                    SSR 封顶池 · 不涨 UR 保底
                  </p>
                {/if}
              </div>
            </div>

            {#if isPicked}
              <span class="rounded-lg bg-[#047857]/15 py-1.5 text-center text-xs font-bold text-[#047857]">
                本轮已领取 ✓
              </span>
            {:else if canPickFree}
              <button
                type="button"
                onclick={() => appStore.pickSupply(idx)}
                class="hit-target rounded-lg bg-[#B84400] py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
              >
                {pickedCount === 0 ? "消耗 1 券领取（第 1/2 免费位）" : "免费领取（第 2/2 免费位）"}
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
                加选第 3 位（{SUPPLY_EXTRA_PICK_COST_DUST} 粉尘）
              </button>
            {:else}
              <span class="rounded-lg bg-[#EAE5DA] py-2 text-center text-xs text-[#555C66]">
                {committed.supply.stacks < 1 ? "等待刷新券回复或去速判加速" : "请先刷新新一轮货架"}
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
            刚刚领入「{pickedPack?.name ?? appStore.lastSupplyPickPackId}」（当前库存 ×{lastPickedStock}）
          </span>
          <button
            type="button"
            onclick={() => appStore.openSupplyPickedPack()}
            class="hit-target rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
          >
            立即去拆刚领包 (×{lastPickedStock}) →
          </button>
        </div>
      {/if}
    {/if}
  </div>

  <!-- Dust Forge & Targeted UR Prism Recast -->
  <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
    <h2 class="text-base font-bold text-[#181B20]">星探粉尘兑换 &amp; 虹晶定向锻造</h2>
    <p class="mt-0.5 text-xs text-[#474D57]">
      重复卡自动折算粉尘（Lv.10 起额外 +15%），重复 UR 额外返还 1 枚虹晶，集齐 2 枚可定向锻造任意未拥有 UR。
    </p>

    <div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
      {#each CRAFT_RECIPES as recipe (recipe.id)}
        {@const locked = committed.level < recipe.minLevel}
        {@const balance = recipe.currency === "dust" ? committed.dust : committed.prisms}
        {@const affordable = !locked && balance >= recipe.cost}
        <div class="flex flex-col justify-between gap-2.5 rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-3.5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-[#181B20]">{recipe.name}</h3>
              <span class="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-[#B84400]">
                {recipe.cost} {recipe.currency === "dust" ? "粉尘" : "虹晶"}
              </span>
            </div>
            {#if locked}
              <p class="mt-1 text-xs text-[#555C66]">需要 Lv.{recipe.minLevel} 解锁</p>
            {/if}
          </div>

          {#if recipe.rewardKind === "theme_pack"}
            <div class="flex flex-wrap items-center gap-2">
              <label for="craft-theme-select" class="sr-only">选择兑换主题包</label>
              <select
                id="craft-theme-select"
                bind:value={selectedThemePackId}
                class="min-w-0 flex-1 rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#181B20]"
              >
                {#each THEME_PACK_IDS as pid (pid)}
                  <option value={pid}>{packById(pid)?.name ?? pid}</option>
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
                兑换
              </button>
            </div>
          {:else if recipe.rewardKind === "targeted_unowned_ur"}
            {#if unownedUrs.length === 0}
              <p class="text-xs font-semibold text-[#047857]">已收集全部殿堂 UR 卡！</p>
            {:else}
              <div class="flex flex-wrap items-center gap-2">
                <label for="craft-ur-select" class="sr-only">选择定向锻造的未拥有 UR</label>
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
                  定向锻造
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
              {affordable ? `使用 ${recipe.cost} 粉尘兑换` : `粉尘不足（需 ${recipe.cost}）`}
            </button>
          {/if}
        </div>
      {/each}
    </div>
  </div>
</section>
