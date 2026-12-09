<script lang="ts">
  import { STATIC_TROPHY_DEFINITIONS } from "@ow-pro-cards/core";
  import TelemetryInspectorBody from "../components/TelemetryInspectorBody.svelte";
  import { getAccessibleBadgePair } from "../format.js";
  import { appStore } from "../store.svelte.js";

  const catalog = $derived(appStore.catalog);
  const committed = $derived(appStore.committed);
  const isLabTab = $derived(appStore.route === "/honors/lab");
  const showLabTab = $derived(appStore.entry.isReviewerPreview || isLabTab);

  const ownedPlayerIds = $derived.by(() => {
    const set = new Set<string>();
    if (!catalog) return set;
    for (const [id, count] of Object.entries(committed.collection)) {
      if (count > 0) {
        const card = catalog.cardById.get(id);
        if (card) set.add(card.playerId);
      }
    }
    return set;
  });

  const unlockedTrophyCount = $derived(
    STATIC_TROPHY_DEFINITIONS.filter((t) => committed.trophies[t.id] !== undefined).length,
  );
</script>

<section class="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5">
  <!-- Header strip: focused on player honors; lab tab only shown in reviewer preview or direct /honors/lab -->
  <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-3.5 shadow-sm">
    {#if showLabTab}
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onclick={() => appStore.navigate("/honors")}
          aria-current={!isLabTab ? "page" : undefined}
          class={`hit-target rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            !isLabTab
              ? "bg-[#181B20] text-[#F5F2EB]"
              : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
          }`}
        >
          王朝羁绊与荣誉 ({unlockedTrophyCount}/{STATIC_TROPHY_DEFINITIONS.length})
        </button>
        <button
          type="button"
          onclick={() => appStore.navigate("/honors/lab")}
          aria-current={isLabTab ? "page" : undefined}
          class={`hit-target rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            isLabTab
              ? "bg-[#B84400] text-[#FFFFFF]"
              : "bg-[#F5F2EB] text-[#181B20] hover:bg-[#EAE5DA]"
          }`}
        >
          实验检视
        </button>
      </div>
    {:else}
      <div class="flex items-center gap-2">
        <span class="rounded-lg bg-[#181B20] px-3 py-1.5 text-xs font-bold text-[#F5F2EB]">
          王朝羁绊与荣誉 ({unlockedTrophyCount}/{STATIC_TROPHY_DEFINITIONS.length})
        </span>
      </div>
    {/if}

    <span class="font-mono-num text-xs text-[#474D57]">
      累计开包 <strong class="text-[#181B20]">{committed.totalPacksOpened}</strong> · 抽卡 <strong class="text-[#181B20]">{committed.totalCardsDrawn}</strong>
    </span>
  </div>

  {#if isLabTab}
    <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm sm:p-5">
      <div class="mb-4 border-b border-[#181B20]/10 pb-3">
        <h1 class="text-lg font-extrabold text-[#181B20]">
          实时遥测透明面板与行为实验室
        </h1>
        <p class="mt-0.5 text-xs text-[#474D57]">
          检查所有匿名上报载荷与零第三方追踪，解锁后可自由体验实验分组对比。
        </p>
      </div>
      <TelemetryInspectorBody
        initialTab={appStore.entry.isReviewerPreview ? "stream" : "debrief"}
      />
    </div>
  {:else}
    <!-- 12 Static Honest Trophies -->
    <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
      <h1 class="text-base font-bold text-[#181B20]">诚实荣誉奖杯（零死锁 · 零刷榜漏洞）</h1>
      <p class="mt-0.5 text-xs text-[#474D57]">
        非酋奖杯上限设为 24 连（严格低于 25 抽硬保底），欧气连胜仅统计标准池（精英/保底选秀包不计入）。
      </p>

      <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {#each STATIC_TROPHY_DEFINITIONS as trophy (trophy.id)}
          {@const unlockedAt = committed.trophies[trophy.id]}
          <div
            class={`flex flex-col justify-between rounded-xl border p-3 ${
              unlockedAt !== undefined
                ? "border-[#047857]/40 bg-[#ECFDF5]/70"
                : "border-[#181B20]/14 bg-[#F5F2EB]/75"
            }`}
          >
            <div>
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-sm font-bold text-[#181B20]">{trophy.name}</h2>
                <span
                  class={`rounded-full px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                    unlockedAt !== undefined
                      ? "bg-[#047857] text-[#FFFFFF]"
                      : "bg-[#EAE5DA] text-[#474D57]"
                  }`}
                >
                  {unlockedAt !== undefined ? "已达成" : "未解锁"}
                </span>
              </div>
              <p class="mt-1 text-xs text-[#474D57]">{trophy.description}</p>
            </div>
            {#if trophy.category === "unlucky"}
              <p class="mt-2 font-mono-num text-[11px] text-[#555C66]">
                历史最长连续未出 SR+：{committed.pity.maxStandardNoSrStreak} 张
              </p>
            {:else if trophy.category === "lucky" && trophy.id !== "double_gold_batch"}
              <p class="mt-2 font-mono-num text-[11px] text-[#555C66]">
                标准池历史最长 SR+ 连胜：{committed.pity.maxStandardLuckStreak} 连
              </p>
            {/if}
          </div>
        {/each}
      </div>
    </div>

    <!-- 24 Dynasty / National / Era Synergy Bonds (V-F5 WCAG-clamped badge contrast!) -->
    {#if catalog}
      <div class="rounded-2xl border border-[#181B20]/14 bg-[#FFFFFF] p-4 shadow-sm">
        <h2 class="text-base font-bold text-[#181B20]">
          24 组历史王朝与国家队羁绊（点击跳转图鉴筛选）
        </h2>
        <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {#each catalog.synergies as bond (bond.id)}
            {@const ownedMembers = bond.playerIds.filter((pid) => ownedPlayerIds.has(pid)).length}
            {@const complete = ownedMembers >= bond.minMembers}
            {@const badgePair = getAccessibleBadgePair(bond.colors[0])}
            <div
              class={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
                complete
                  ? "border-[#B84400]/45 bg-[#FFF7ED]"
                  : "border-[#181B20]/14 bg-[#F5F2EB]"
              }`}
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="rounded px-2 py-0.5 font-mono-num text-[11px] font-extrabold"
                    style={`background-color:${badgePair.bg};color:${badgePair.fg};`}
                  >
                    {bond.badgeCode}
                  </span>
                  <span class="font-mono-num text-xs font-bold text-[#181B20]">
                    {ownedMembers} / {bond.minMembers} 人{complete ? " ✓" : ""}
                  </span>
                </div>
                <h3 class="mt-1.5 text-sm font-bold text-[#181B20]">{bond.name}</h3>
                <p class="mt-0.5 text-xs text-[#474D57]">{bond.description}</p>
              </div>

              <button
                type="button"
                onclick={() => appStore.jumpToBinderSynergy(bond.id)}
                class="hit-target rounded-lg border border-[#181B20]/18 bg-[#FFFFFF] py-1.5 text-xs font-semibold text-[#181B20] hover:border-[#B84400] hover:text-[#B84400]"
              >
                在图鉴中查看成员 ({bond.playerIds.length})
              </button>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</section>
