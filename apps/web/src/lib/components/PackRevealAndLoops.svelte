<script lang="ts">
  import type { DrawnCardRecord } from "@ow-pro-cards/core";
  import { RARITY_META, STAT_META } from "../format.js";
  import { appStore } from "../store.svelte.js";
  import CardFace from "./CardFace.svelte";

  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);

  // Scouting Blitz local step state
  let blitzStep = $state<0 | 1 | 2>(0);
  let blitzAnswers = $state<Array<"A" | "B">>([]);
  let blitzFeedback = $state<{
    chosen: "A" | "B";
    correct: boolean;
    valA: number;
    valB: number;
  } | null>(null);

  $effect(() => {
    if (!appStore.blitzSession) {
      blitzStep = 0;
      blitzAnswers = [];
      blitzFeedback = null;
    }
  });

  function metricLabel(metric: string): string {
    if (metric === "ovr") return "综合评分 OVR";
    const found = STAT_META.find((m) => m.key === metric);
    return found ? `${found.name} (${found.code})` : metric.toUpperCase();
  }

  function answerBlitz(choice: "A" | "B"): void {
    const session = appStore.blitzSession;
    if (!session || blitzFeedback) return;
    const q = session.questions[blitzStep];
    if (!q) return;
    const nextAnswers = [...blitzAnswers, choice];
    blitzAnswers = nextAnswers;
    blitzFeedback = {
      chosen: choice,
      correct: choice === q.correctChoice,
      valA: q.valueA,
      valB: q.valueB,
    };

    const delay = appStore.isReducedMotion() ? 220 : 650;
    setTimeout(() => {
      if (!appStore.blitzSession) return;
      blitzFeedback = null;
      if (blitzStep < 2) {
        blitzStep = (blitzStep + 1) as 0 | 1 | 2;
      } else if (nextAnswers.length === 3) {
        appStore.finishScoutingBlitz([
          nextAnswers[0]!,
          nextAnswers[1]!,
          nextAnswers[2]!,
        ]);
      }
    }, delay);
  }

  // Ordered summary cards: highlight cards first for multi-open scannability
  const summaryCards = $derived.by<DrawnCardRecord[]>(() => {
    const batch = fsm.batch;
    if (!batch) return [];
    if (batch.cardsDrawn < 6) return batch.cards;
    const highlightSet = new Set(batch.highlightIndices);
    const highlights = batch.cards.filter((_, i) => highlightSet.has(i));
    const rest = batch.cards.filter((_, i) => !highlightSet.has(i));
    return [...highlights, ...rest];
  });
</script>

<!-- Inline Ult Draft (3-pick-1 guaranteed SR+) when active -->
{#if appStore.ultDraft}
  <div class="rounded-2xl border-2 border-[#B84400] bg-[#FFFFFF] p-4 shadow-lg">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="rounded bg-[#B84400] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#FFFFFF]">
          ULTIMATE DRAFT · 3 选 1
        </span>
        <h2 class="mt-1 text-base font-bold text-[#181B20]">
          终极技能已充能完毕：任选 1 名 SR+ 职业选手入队
        </h2>
        <p class="text-xs text-[#474D57]">
          本选秀 SSR/UR 权重提升 ×1.5 且计入双轨保底（不计入标准欧气连胜奖杯）。
        </p>
      </div>
      <button
        type="button"
        onclick={() => (appStore.ultDraft = null)}
        class="rounded-lg border border-[#181B20]/18 px-3 py-1.5 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
      >
        暂缓选择
      </button>
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {#each appStore.ultDraft.choices as card, idx (card.id)}
        <div class="flex flex-col gap-2">
          <CardFace
            {card}
            isNew={(committed.collection[card.id] ?? 0) === 0}
            ownedCount={committed.collection[card.id] ?? 0}
            onclick={() => appStore.claimUltDraft(idx as 0 | 1 | 2)}
          />
          <button
            type="button"
            onclick={() => appStore.claimUltDraft(idx as 0 | 1 | 2)}
            class="rounded-lg bg-[#181B20] py-2 text-xs font-bold text-[#F5F2EB] transition hover:bg-[#B84400]"
          >
            收入 {card.handle}
          </button>
        </div>
      {/each}
    </div>
  </div>
{/if}

<!-- Inline 15s Scouting Blitz (zero cooldown OVR/stat duel) when active -->
{#if appStore.blitzSession}
  {@const q = appStore.blitzSession.questions[blitzStep]}
  {#if q}
    <div class="rounded-2xl border-2 border-[#181B20] bg-[#FFFFFF] p-4 shadow-lg">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="rounded bg-[#181B20] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#F06A00]">
            SCOUTING BLITZ · 第 {blitzStep + 1} / 3 题
          </span>
          <h2 class="mt-1 text-base font-bold text-[#181B20]">
            哪位选手的「{metricLabel(q.metric)}」更高？
          </h2>
          <p class="text-xs text-[#474D57]">
            保底 +1 基础包 +15% 充能 · 全对 +2 基础包 +35% 充能 +40 粉尘（0 冷却）
          </p>
        </div>
        <button
          type="button"
          onclick={() => (appStore.blitzSession = null)}
          class="rounded-lg border border-[#181B20]/18 px-3 py-1.5 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
        >
          退出速判
        </button>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {#each [
          { side: "A" as const, card: q.cardA, val: q.valueA },
          { side: "B" as const, card: q.cardB, val: q.valueB },
        ] as item}
          {@const isPicked = blitzFeedback?.chosen === item.side}
          {@const isWinner = q.correctChoice === item.side}
          <button
            type="button"
            disabled={blitzFeedback !== null}
            onclick={() => answerBlitz(item.side)}
            class={`flex flex-col gap-1.5 rounded-xl border-2 p-3.5 text-left transition ${
              blitzFeedback
                ? isWinner
                  ? "border-[#047857] bg-[#ECFDF5]"
                  : isPicked
                    ? "border-[#BE123C] bg-[#FFF1F2]"
                    : "border-[#181B20]/15 bg-[#F5F2EB]"
                : "border-[#181B20]/20 bg-[#F5F2EB] hover:border-[#B84400] hover:bg-[#FFFFFF]"
            }`}
          >
            <div class="flex items-center justify-between">
              <span class="font-mono-num text-xs font-bold text-[#555C66]">
                选项 {item.side} · {item.card.era} · {item.card.region}
              </span>
              <span class="rounded bg-[#181B20]/10 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[#181B20]">
                {item.card.rarity}
              </span>
            </div>
            <p class="text-lg font-extrabold text-[#181B20]">{item.card.handle}</p>
            <p class="text-xs text-[#474D57]">
              {item.card.teamName} ({item.card.seasonLabel}) · {item.card.subRole}
            </p>
            <p class="text-xs text-[#555C66]">
              招牌英雄：{item.card.signatureHeroes.slice(0, 3).join(" / ")}
            </p>
            {#if blitzFeedback}
              <p class="mt-1 font-mono-num text-sm font-extrabold text-[#181B20]">
                {metricLabel(q.metric)}：{item.val}
                {isWinner ? " ✓ 更高" : ""}
              </p>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  {/if}
{/if}

<!-- Reveal Stage: 1-2 Highlights for Multi-open, or all 3 Cards for Single Pack -->
{#if fsm.state === "REVEALING" && fsm.batch}
  {@const batch = fsm.batch}
  <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/16 bg-[#FFFFFF] p-4 shadow-sm sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
      <div>
        <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#B84400]">
          {batch.cardsDrawn >= 6
            ? `批量开包聚焦 · ${batch.batchPacks} 包共 ${batch.cardsDrawn} 张（先揭晓 ${batch.highlightIndices.length} 张高光）`
            : `开包揭晓 · 共 ${batch.cardsDrawn} 张球星卡`}
        </span>
        <h2 class="text-base font-bold text-[#181B20]">
          点击未翻开的箔面卡片逐张揭晓，或按 S 键全部翻开
        </h2>
      </div>

      <button
        type="button"
        onclick={() => appStore.skipReveal()}
        class="hit-target rounded-lg bg-[#181B20] px-3.5 py-2 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
      >
        全部翻开 (S)
      </button>
    </div>

    <div
      class={`grid gap-3 ${
        batch.highlightIndices.length === 1
          ? "mx-auto w-full max-w-xs grid-cols-1"
          : batch.highlightIndices.length === 2
            ? "mx-auto w-full max-w-xl grid-cols-1 sm:grid-cols-2"
            : "grid-cols-1 sm:grid-cols-3"
      }`}
    >
      {#each batch.highlightIndices as cardIdx (cardIdx)}
        {@const rec = batch.cards[cardIdx]}
        {@const isRevealed = Boolean(fsm.revealedMask[cardIdx])}
        {#if rec}
          {#if isRevealed}
            <div class="anim-card-enter flex flex-col gap-1.5">
              <CardFace
                card={rec.card}
                isNew={rec.isNew}
                badgeNote={
                  rec.triggeredPity !== "none"
                    ? rec.triggeredPity === "starter_guarantee"
                      ? "新手保底"
                      : "保底触发"
                    : rec.deltaDust > 0
                      ? `+${rec.deltaDust}粉尘`
                      : undefined
                }
                onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
              />
              {#if rec.fromFiftyFiftyStandard}
                <p class="text-center font-mono-num text-[11px] text-[#555C66]">
                  50/50 混合池产自全库常驻 UR
                </p>
              {/if}
            </div>
          {:else}
            {@const meta = RARITY_META[rec.card.rarity]}
            <button
              type="button"
              onclick={() => appStore.flipFocusCard(cardIdx, true)}
              aria-label={`翻开第 ${cardIdx + 1} 张卡（${rec.card.rarity} 信号）`}
              style={`border-color:${meta.borderColor};`}
              class="foil-pack-surface flex min-h-[168px] flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 text-center transition hover:-translate-y-0.5"
            >
              <span
                class={`rounded-full px-2.5 py-0.5 font-mono-num text-xs font-extrabold ${
                  meta.isPrismatic ? "ur-prism-bg" : ""
                }`}
                style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
              >
                {rec.card.rarity} 信号
              </span>
              <span class="font-display text-lg font-bold tracking-wider text-[#F5F2EB]">
                点击翻开
              </span>
              <span class="font-mono-num text-[11px] text-[#D4D0C8]">
                按 Space 翻开下一张
              </span>
            </button>
          {/if}
        {/if}
      {/each}
    </div>
  </div>
{:else if fsm.state === "SUMMARY" && fsm.batch}
  <!-- Honest Summary Stage -->
  {@const batch = fsm.batch}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}
  <div class="flex flex-col gap-4 rounded-2xl border border-[#181B20]/16 bg-[#FFFFFF] p-4 shadow-sm sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#181B20]/10 pb-3">
      <div>
        <span class="font-mono-num text-[11px] font-bold tracking-wider text-[#047857]">
          OPENING SUMMARY · 结算完成
        </span>
        <h2 class="mt-0.5 text-lg font-extrabold text-[#181B20]">
          本次开启 {batch.batchPacks} 包（{batch.cardsDrawn} 张卡）· 最高 {batch.maxRarity}
        </h2>
        <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-xs text-[#474D57]">
          <span>新收录 <strong class="text-[#BE123C]">{batch.newCount}</strong></span>
          <span>重复 <strong class="text-[#181B20]">{batch.dupCount}</strong></span>
          <span>+{batch.totalDeltaXp} XP</span>
          {#if batch.totalDeltaDust > 0}
            <span>+{batch.totalDeltaDust} 粉尘</span>
          {/if}
          {#if batch.totalDeltaPrisms > 0}
            <span class="font-bold text-[#9A4D00]">+{batch.totalDeltaPrisms} UR 虹晶</span>
          {/if}
          <span>+{batch.totalDeltaUltCharge}% 终极充能</span>
        </p>
      </div>

      <!-- Honest Dual CTA (no dark patterns, equal visual clarity) -->
      <div class="flex flex-wrap items-center gap-2">
        {#if remainingSamePack > 0}
          <button
            type="button"
            onclick={() => appStore.openAgainFromSummary()}
            class="hit-target rounded-xl bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
          >
            再拆 {Math.min(batch.batchPacks, remainingSamePack)} 包（余 {remainingSamePack}）
          </button>
        {/if}
        <button
          type="button"
          onclick={() => appStore.finishSummary()}
          class="hit-target rounded-xl border border-[#181B20]/20 bg-[#F5F2EB] px-4 py-2 text-xs font-bold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          收起返回卡包台
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {#each summaryCards as rec, i (`${rec.cardId}_${i}`)}
        <CardFace
          card={rec.card}
          compact={batch.cardsDrawn > 6}
          isNew={rec.isNew}
          badgeNote={
            rec.deltaPrisms > 0
              ? `+${rec.deltaPrisms} 虹晶`
              : rec.deltaDust > 0
                ? `+${rec.deltaDust} 粉尘`
                : undefined
          }
          onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
        />
      {/each}
    </div>
  </div>
{/if}
