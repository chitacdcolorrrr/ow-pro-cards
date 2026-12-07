<script lang="ts">
  import { onMount } from "svelte";
  import {
    CRAFT_RECIPES,
    DEFAULT_PACK_DEFINITIONS,
    SUPPLY_EXTRA_PICK_COST_DUST,
    SUPPLY_FREE_PICKS,
    THEME_PACK_IDS,
    getMsUntilNextSupplyStack,
    getSupplyMaxStacks,
    type PackDefinition,
  } from "@ow-pro-cards/core";
  import { formatCountdownMs } from "../format.js";
  import { appStore } from "../store.svelte.js";

  const committed = $derived(appStore.committed);
  const unlocked = $derived(appStore.unlocked);
  const maxStacks = $derived(getSupplyMaxStacks(committed.level));

  let nowTick = $state(Date.now());
  onMount(() => {
    appStore.accrueSupplyNow();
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
  let selectedUrId = $state("");

  const unownedUrs = $derived.by(() => {
    if (!appStore.catalog) return [];
    return appStore.catalog.cardsByRarity.UR.filter(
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
</script>

<section class="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5">
  <!-- Header summary -->
  <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
    <div>
      <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#B84400]">
        SUPPLY STATION &amp; DUST FORGE
      </span>
      <h1 class="text-lg font-extrabold text-[#181B20]">补给站（6 选 2）与粉尘 / 虹晶锻造</h1>
      <p class="text-xs text-[#474D57]">
        每 8 分钟自动累积 1 叠补给（支持离线累计，当前上限 {maxStacks} 叠，Lv.10 扩至 6 叠）。
      </p>
    </div>
    <div class="flex items-center gap-3 font-mono-num text-xs">
      <div class="rounded-lg bg-[#F5F2EB] px-3 py-1.5">
        <span class="text-[#555C66]">粉尘</span>
        <strong class="ml-1 text-sm text-[#181B20]">{committed.dust}</strong>
      </div>
      <div class="rounded-lg bg-[#FEF3C7] px-3 py-1.5">
        <span class="text-[#9A4D00]">UR 虹晶</span>
        <strong class="ml-1 text-sm text-[#181B20]">{committed.prisms}</strong>
      </div>
    </div>
  </div>

  <!-- Theme Pack Voucher Redemption (every 5 levels deterministic reward) -->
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
          class="rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
        >
          立即兑换
        </button>
      </div>
    </div>
  {/if}

  <!-- 6-Pick-2 Supply Station -->
  <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
      <div>
        <h2 class="text-base font-bold text-[#181B20]">6 选 2 主题补给货架</h2>
        <p class="font-mono-num text-xs text-[#474D57]">
          可用补给叠数：<strong class="text-[#181B20]">{committed.supply.stacks} / {maxStacks}</strong>
          {#if committed.supply.stacks < maxStacks}
            · 下一叠倒计时 <strong class="text-[#B84400]">{formatCountdownMs(msNext)}</strong>
          {:else}
            · 已满额
          {/if}
        </p>
      </div>

      <div class="flex items-center gap-2">
        <span class="rounded-full bg-[#F5F2EB] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[#181B20]">
          本轮已选 {pickedCount} / {SUPPLY_FREE_PICKS} 免费位
        </span>
        <button
          type="button"
          disabled={!canRefresh}
          onclick={() => appStore.refreshSupply()}
          class={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            canRefresh
              ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
              : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
          }`}
        >
          刷新新一轮货架
        </button>
      </div>
    </div>

    {#if !unlocked.supplyAndForge}
      <div class="mt-3 rounded-xl border border-dashed border-[#181B20]/20 bg-[#F5F2EB] p-4 text-xs text-[#474D57]">
        当前等级 Lv.{committed.level}：开启前 2 包升至 <strong>Lv.2</strong> 后即刻解锁补给站与粉尘锻造。
        <button
          type="button"
          onclick={() => appStore.navigate("/")}
          class="ml-2 font-bold text-[#B84400] underline"
        >
          返回开包台
        </button>
      </div>
    {:else}
      <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {#each committed.supply.shelfPackIds as packId, idx (`${packId}_${idx}`)}
          {@const pack = packById(packId)}
          {@const isPicked = committed.supply.pickedIndices.includes(idx)}
          {@const owned = committed.inventory[packId] ?? 0}
          <div
            class={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
              isPicked
                ? "border-[#047857]/35 bg-[#ECFDF5]/60"
                : "border-[#181B20]/16 bg-[#F5F2EB]"
            }`}
          >
            <div>
              <div class="flex items-center justify-between font-mono-num text-[11px] text-[#555C66]">
                <span>货架 #{idx + 1}</span>
                <span>库存 ×{owned}</span>
              </div>
              <p class="mt-1 text-sm font-bold text-[#181B20]">{pack?.name ?? packId}</p>
              {#if pack?.description}
                <p class="mt-0.5 text-[11px] text-[#474D57]">{pack.description}</p>
              {/if}
            </div>

            {#if isPicked}
              <span class="rounded-lg bg-[#047857]/15 py-1.5 text-center text-xs font-bold text-[#047857]">
                本轮已领取 ✓
              </span>
            {:else if canPickFree}
              <button
                type="button"
                onclick={() => appStore.pickSupply(idx)}
                class="rounded-lg bg-[#B84400] py-1.5 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
              >
                {pickedCount === 0 ? "消耗 1 叠领取（第 1/2 免费位）" : "免费领取（第 2/2 免费位）"}
              </button>
            {:else if pickedCount === SUPPLY_FREE_PICKS && !committed.supply.extraPickPurchased}
              <button
                type="button"
                disabled={!canPickExtra}
                onclick={() => appStore.pickSupply(idx)}
                class={`rounded-lg py-1.5 text-xs font-bold ${
                  canPickExtra
                    ? "bg-[#181B20] text-[#F5F2EB] hover:bg-[#B84400]"
                    : "cursor-not-allowed bg-[#EAE5DA] text-[#555C66]"
                }`}
              >
                加选第 3 位（{SUPPLY_EXTRA_PICK_COST_DUST} 粉尘）
              </button>
            {:else}
              <span class="rounded-lg bg-[#EAE5DA] py-1.5 text-center text-xs text-[#555C66]">
                {committed.supply.stacks < 1 ? "等待补给叠数回复" : "请先刷新新一轮货架"}
              </span>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <!-- Dust Forge & Targeted UR Prism Recast (SSOT CRAFT_RECIPES) -->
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
                class={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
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
              <p class="text-xs font-semibold text-[#047857]">已收集全部 35 张殿堂 UR 卡！</p>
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
                  onclick={() => {
                    const forged = appStore.craft(recipe.id, { targetCardId: selectedUrId });
                    if (forged) appStore.openModal({ kind: "card", card: forged });
                  }}
                  class={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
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
              onclick={() => {
                const forged = appStore.craft(recipe.id);
                if (forged) appStore.openModal({ kind: "card", card: forged });
              }}
              class={`rounded-lg py-2 text-xs font-bold transition ${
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
