<script lang="ts">
  import {
    PERSONAL_IMPRINT_TAGS,
    recommendBestPackForCard,
    type PlayerCard,
  } from "@ow-pro-cards/core";
  import CardShowcase from "../components/CardShowcase.svelte";
  import ModalShell from "../components/ModalShell.svelte";
  import { ERA_LABELS, REGION_LABELS } from "../format.js";
  import { appStore } from "../store.svelte.js";

  interface Props {
    card: PlayerCard;
    onClose: () => void;
  }

  let { card, onClose }: Props = $props();

  const ownedCount = $derived(appStore.committed.collection[card.id] ?? 0);
  const isFav = $derived(appStore.committed.favorites.includes(card.id));
  const isWishlisted = $derived(appStore.committed.wishlistCardIds.includes(card.id));
  const currentImprint = $derived(appStore.committed.cardImprints[card.id] ?? null);

  const bestPackRec = $derived(
    appStore.catalog ? recommendBestPackForCard(card.id, appStore.catalog) : null,
  );

  const liquipediaUrl = $derived(
    `https://liquipedia.net/overwatch/${encodeURIComponent(card.liquipediaSlug)}`,
  );
</script>

<ModalShell
  titleId="card-detail-title"
  title={`${card.handle}${card.realName ? ` · ${card.realName}` : ""}`}
  subtitle={`${card.teamName} (${card.seasonLabel}) · ${ERA_LABELS[card.era]} · ${REGION_LABELS[card.region]}`}
  {onClose}
>
  <div class="flex flex-col items-center gap-5 md:flex-row md:items-start">
    <!-- Left: Full Locked v5 Collector Card (310×465px 2:3) with Interactive Star-Sea & 3D Flip -->
    <div class="flex w-full justify-center md:w-[320px] md:shrink-0">
      <CardShowcase
        {card}
        imprintTag={currentImprint}
        showQuickActions={false}
      />
    </div>

    <!-- Right: Clean Collector Actions, Honors, Scout Note & Provenance -->
    <div class="flex min-w-0 w-full flex-1 flex-col gap-3.5">
      <!-- Ownership + Wishlist + Favorite -->
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#181B20]/12 bg-[#F3EFE6] px-3.5 py-2.5">
        <span class="font-mono-num text-xs font-bold text-[#181B20]">
          {ownedCount > 0 ? `已收录 ×${ownedCount}` : "尚未收录"}
        </span>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            onclick={() => appStore.toggleWishlist(card.id)}
            aria-pressed={isWishlisted}
            class={`hit-target rounded-full border px-3 py-1 text-xs font-bold transition ${
              isWishlisted
                ? "border-[#B84400] bg-[#FFF7ED] text-[#B84400]"
                : "border-[#181B20]/18 bg-[#FFFFFF] text-[#474D57] hover:border-[#B84400]"
            }`}
          >
            {isWishlisted ? "已在心愿" : "加心愿"}
          </button>
          <button
            type="button"
            onclick={() => appStore.toggleFavorite(card.id)}
            aria-pressed={isFav}
            class={`hit-target rounded-full border px-3 py-1 text-xs font-bold transition ${
              isFav
                ? "border-[#9A4D00] bg-[#FEF3C7] text-[#9A4D00]"
                : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] hover:border-[#9A4D00]"
            }`}
          >
            {isFav ? "♥ 已收藏" : "♡ 收藏"}
          </button>
        </div>
      </div>

      <!-- Personal Steel Imprint Selector (Owned) or Best-Pack Recommendation (Unowned) -->
      {#if ownedCount > 0}
        <div class="rounded-xl border border-[#9A4D00]/22 bg-[#FFFBF5] p-3 text-xs">
          <p class="font-bold text-[#9A4D00]">个人钢印（压印于卡面）</p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            {#each PERSONAL_IMPRINT_TAGS as tag (tag)}
              <button
                type="button"
                onclick={() => appStore.stampImprint(card.id, currentImprint === tag ? null : tag)}
                aria-pressed={currentImprint === tag}
                class={`hit-target rounded-full border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
                  currentImprint === tag
                    ? "border-[#9A4D00] bg-[#9A4D00] text-[#FFFFFF]"
                    : "border-[#181B20]/16 bg-[#FFFFFF] text-[#181B20] hover:border-[#9A4D00]"
                }`}
              >
                {tag}
              </button>
            {/each}
          </div>
        </div>
      {:else if bestPackRec}
        <div class="flex flex-col gap-2 rounded-xl border border-[#181B20]/12 bg-[#FAF7F2] p-3 text-xs">
          <p class="text-[#474D57]">
            收录于 <strong class="text-[#181B20]">{bestPackRec.packName}</strong>
            （池深 {bestPackRec.poolSize} 张 · 单卡率约
            <strong class="font-mono-num text-[#B84400]">{bestPackRec.chancePerCardPct}%</strong>）
          </p>
          <button
            type="button"
            onclick={() => {
              appStore.selectPack(bestPackRec.packId);
              onClose();
              appStore.navigate("/");
            }}
            class="hit-target self-start rounded-full bg-[#181B20] px-4 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
          >
            去开包台切到此包
          </button>
        </div>
      {/if}

      <!-- Scout Note -->
      {#if card.scoutNote}
        <div class="rounded-xl border border-[#181B20]/12 bg-[#FFFFFF] p-3.5 text-xs leading-relaxed text-[#474D57]">
          <p class="font-bold text-[#181B20]">球探简评</p>
          <p class="mt-1">{card.scoutNote}</p>
        </div>
      {/if}

      <!-- Honors -->
      {#if card.honors && card.honors.length > 0}
        <div class="rounded-xl border border-[#181B20]/12 bg-[#FFFFFF] p-3.5 text-xs">
          <p class="font-bold text-[#181B20]">主要荣誉</p>
          <ul class="mt-1.5 list-disc space-y-1 pl-4 text-[#474D57]">
            {#each card.honors as honor (honor)}
              <li>{honor}</li>
            {/each}
          </ul>
        </div>
      {/if}

      <!-- Rating Source & Liquipedia Attribution -->
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#555C66]">
        <span>
          {card.ratingSource === "curated" ? "评分来源：策展精校" : "评分来源：生涯指标估值"}
        </span>
        <a
          href={liquipediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="font-semibold text-[#B84400] underline decoration-[#B84400]/40 underline-offset-2 hover:text-[#993800]"
        >
          Liquipedia 履历 ↗
        </a>
      </div>
    </div>
  </div>
</ModalShell>
