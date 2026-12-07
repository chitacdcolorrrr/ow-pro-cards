<script lang="ts">
  import type { Rarity } from "@ow-pro-cards/core";
  import { CARD_H, CARD_W, getBackContours, getV5TierTokens } from "../card-v5.js";

  interface Props {
    seed: number;
    rarity: Rarity | "anonymous";
    uid: string;
  }

  let { seed, rarity, uid }: Props = $props();

  const isAnon = $derived(rarity === "anonymous");
  const t = $derived(isAnon ? null : getV5TierTokens(rarity as Rarity, false));
  const contours = $derived(getBackContours(seed));
  const prismId = $derived(`btopo-prism-${uid}`);

  const majorStroke = $derived(
    isAnon
      ? "#CBD5E1"
      : rarity === "UR"
        ? `url(#${prismId})`
        : (t?.contourMajor ?? "#CBD5E1"),
  );
  const minorStroke = $derived(isAnon ? "#64748B" : (t?.contourMinor ?? "#64748B"));
  const majorOp = $derived(isAnon ? 0.34 : (t?.contourMajorOp ?? 0.46));
  const minorOp = $derived(isAnon ? 0.18 : (t?.contourMinorOp ?? 0.25));
</script>

<svg
  viewBox={`0 0 ${CARD_W} ${CARD_H}`}
  class="pointer-events-none absolute inset-0 h-full w-full"
  preserveAspectRatio="xMidYMid slice"
  aria-hidden="true"
>
  <defs>
    <linearGradient id={prismId} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#67E8F9" />
      <stop offset="50%" stop-color="#FDE68A" />
      <stop offset="100%" stop-color="#F0ABFC" />
    </linearGradient>
  </defs>

  <path
    d={contours.minor}
    stroke={minorStroke}
    stroke-width="0.78"
    stroke-opacity={minorOp}
    fill="none"
    stroke-linecap="round"
  />
  <path
    d={contours.major}
    stroke={majorStroke}
    stroke-width="1.25"
    stroke-opacity={majorOp}
    fill="none"
    stroke-linecap="round"
  />

  {#if isAnon}
    <polygon points="14,4.5 246,4.5 255.5,14 255.5,376 246,385.5 14,385.5 4.5,376 4.5,14" fill="none" stroke="#CBD5E1" stroke-opacity="0.28" stroke-width="0.9" />
    <path d="M4.5 22 V14 L14 4.5 H22 M238 4.5 H246 L255.5 14 V22 M4.5 368 V376 L14 385.5 H22 M238 385.5 H246 L255.5 376 V368" fill="none" stroke="#F8FAFC" stroke-opacity="0.65" stroke-width="1.35" />
  {:else if rarity === "N"}
    <rect x="4.5" y="4.5" width="251" height="381" rx="5.5" fill="none" stroke="#161A22" stroke-opacity="0.14" stroke-width="0.75" />
    <path d="M12 4.5 H24 M236 4.5 H248 M12 385.5 H24 M236 385.5 H248" stroke="#161A22" stroke-opacity="0.32" stroke-width="1.1" />
  {:else if rarity === "R"}
    <rect x="4.5" y="4.5" width="251" height="381" rx="5.5" fill="none" stroke="#BAE6FD" stroke-opacity="0.30" stroke-width="0.8" />
    <path d="M12 4.5 H28 M232 4.5 H248 M12 385.5 H28 M232 385.5 H248" stroke="#E0F2FE" stroke-opacity="0.78" stroke-width="1.3" />
  {:else if rarity === "SR"}
    <polygon points="14,4.5 246,4.5 255.5,14 255.5,376 246,385.5 14,385.5 4.5,376 4.5,14" fill="none" stroke="#DDD6FE" stroke-opacity="0.40" stroke-width="0.9" />
    <path d="M4.5 22 V14 L14 4.5 H22 M238 4.5 H246 L255.5 14 V22 M4.5 368 V376 L14 385.5 H22 M238 385.5 H246 L255.5 376 V368" fill="none" stroke="#F3E8FF" stroke-opacity="0.88" stroke-width="1.5" />
  {:else if rarity === "SSR"}
    <polygon points="14,4.5 246,4.5 255.5,14 255.5,376 246,385.5 14,385.5 4.5,376 4.5,14" fill="none" stroke="#F5D782" stroke-opacity="0.60" stroke-width="1.05" />
    <path d="M4.5 24 V14 L14 4.5 H24 M236 4.5 H246 L255.5 14 V24 M4.5 366 V376 L14 385.5 H24 M236 385.5 H246 L255.5 376 V366" fill="none" stroke="#FFF4CC" stroke-opacity="0.95" stroke-width="1.65" />
  {:else}
    <polygon points="15,4.5 245,4.5 255.5,15 255.5,375 245,385.5 15,385.5 4.5,375 4.5,15" fill="none" stroke={`url(#${prismId})`} stroke-opacity="0.82" stroke-width="1.15" />
    <path d="M4.5 26 V15 L15 4.5 H26 M234 4.5 H245 L255.5 15 V26 M4.5 364 V375 L15 385.5 H26 M234 385.5 H245 L255.5 375 V364" fill="none" stroke="#FFFFFF" stroke-opacity="0.95" stroke-width="1.65" />
  {/if}
</svg>
