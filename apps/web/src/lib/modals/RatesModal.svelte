<script lang="ts">
  import {
    DEFAULT_PACK_DEFINITIONS,
    SR_HARD_PITY,
    SSR_HARD_PITY,
    SSR_MIDPOINT_RELAY_DUST,
    SSR_MIDPOINT_RELAY_PITY,
    SSR_SOFT_PITY_START,
    UR_HARD_PITY,
    UR_SOFT_PITY_START,
    getLiveSoftPityRates,
    resolveEffectiveOdds,
  } from "@ow-pro-cards/core";
  import ModalShell from "../components/ModalShell.svelte";
  import { RARITY_META, UR_POLICY_DESC, formatPct, getPackName } from "../format.js";
  import { i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();
  let inspectPackId = $state(appStore.committed.selectedPackId);

  const odds = $derived(
    appStore.catalog ? resolveEffectiveOdds(inspectPackId, appStore.catalog) : null,
  );
  const liveRates = $derived(
    odds ? getLiveSoftPityRates(odds, appStore.committed.pity) : null,
  );
  const pack = $derived(
    DEFAULT_PACK_DEFINITIONS.find((p) => p.id === inspectPackId) ??
      DEFAULT_PACK_DEFINITIONS[0]!,
  );
</script>

<ModalShell
  titleId="rates-modal-title"
  title={i18n.m.rates.title}
  subtitle={i18n.m.rates.subtitle}
  {onClose}
>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <label for="rates-pack-select" class="text-xs font-bold text-[#181B20]">
        {i18n.m.rates.selectPackLabel}
      </label>
      <select
        id="rates-pack-select"
        bind:value={inspectPackId}
        class="rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-1.5 text-xs font-semibold text-[#181B20]"
      >
        {#each DEFAULT_PACK_DEFINITIONS as p (p.id)}
          <option value={p.id}>{getPackName(p.id, p.name)}</option>
        {/each}
      </select>
    </div>

    {#if odds}
      <!-- Explicit Three-Tier UR Pool Policy Banner -->
      <div class="rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold text-[#181B20]">
            {i18n.m.rates.poolHeader(getPackName(pack.id, pack.name), odds.totalCardsInPool)}
          </span>
          <span class="rounded-full bg-[#181B20] px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#F06A00]">
            {UR_POLICY_DESC[odds.urPoolPolicy].tag}
          </span>
        </div>
        <p class="mt-1.5 leading-relaxed text-[#474D57]">
          {UR_POLICY_DESC[odds.urPoolPolicy].detail}
        </p>
        {#if liveRates && (liveRates.ssrSoftActive || liveRates.ssrHardNext || liveRates.urSoftActive || liveRates.urHardNext)}
          <p class="mt-1.5 rounded-md bg-[#FEF3C7] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#9A4D00]">
            {i18n.m.rates.liveRatesBanner(
              formatPct(liveRates.liveSsrRate),
              formatPct(liveRates.liveUrRate),
            )}
          </p>
        {/if}
      </div>

      <!-- Exact Odds Table -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        tabindex="0"
        class="overflow-x-auto rounded-xl border border-[#181B20]/14 focus-visible:outline-2 focus-visible:outline-[#B84400]"
      >
        <table class="w-full border-collapse text-left text-xs">
          <thead class="bg-[#F5F2EB] font-mono-num text-[11px] text-[#474D57]">
            <tr>
              <th class="px-3 py-2">{i18n.m.rates.colRarity}</th>
              <th class="px-3 py-2">{i18n.m.rates.colInPool}</th>
              <th class="px-3 py-2">{i18n.m.rates.colPerCard}</th>
              <th class="px-3 py-2">{i18n.m.rates.colSlot12}</th>
              <th class="px-3 py-2">{i18n.m.rates.colSlot3}</th>
              <th class="px-3 py-2">{i18n.m.rates.colPerPack}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#181B20]/10 font-mono-num">
            {#each [...odds.presentRarities].reverse() as rarity (rarity)}
              {@const meta = RARITY_META[rarity]}
              <tr class="bg-[#FFFFFF]">
                <td class="px-3 py-2">
                  <span
                    class={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      meta.isPrismatic ? "ur-prism-bg border border-[#0F172A]/20" : ""
                    }`}
                    style={meta.isPrismatic ? "" : `background:${meta.badgeBg};color:${meta.textColor};`}
                  >
                    <span aria-hidden="true">{meta.emblem}</span>
                    <span>{rarity}</span>
                  </span>
                </td>
                <td class="px-3 py-2 font-semibold text-[#181B20]">
                  {i18n.m.rates.inPoolCount(odds.countsByRarity[rarity])}
                </td>
                <td class="px-3 py-2 font-bold text-[#181B20]">
                  {formatPct(odds.effectiveRates[rarity])}
                </td>
                <td class="px-3 py-2 text-[#474D57]">
                  {formatPct(odds.slotProbabilities[0][rarity])}
                </td>
                <td class="px-3 py-2 font-semibold text-[#B84400]">
                  {formatPct(odds.slotProbabilities[2][rarity])}
                </td>
                <td class="px-3 py-2 text-[#474D57]">
                  {formatPct(odds.perPackAtLeast[rarity])}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <!-- Dual-Track Pity & Fairness Rules -->
      <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5 text-xs leading-relaxed text-[#474D57]">
        <h3 class="font-bold text-[#181B20]">{i18n.m.rates.rulesHeading}</h3>
        <ul class="mt-1.5 list-disc space-y-1 pl-4">
          <li>
            <strong>{i18n.m.rates.ruleSrLabel}</strong>{i18n.m.rates.ruleSrBody(SR_HARD_PITY - 1, SR_HARD_PITY)}
          </li>
          <li>
            <strong>{i18n.m.rates.ruleSsrLabel}</strong>{i18n.m.rates.ruleSsrBody(
              SSR_MIDPOINT_RELAY_PITY,
              SSR_MIDPOINT_RELAY_DUST,
              SSR_SOFT_PITY_START,
              SSR_HARD_PITY,
            )}
          </li>
          <li>
            <strong>{i18n.m.rates.ruleUrLabel}</strong>{i18n.m.rates.ruleUrBody(UR_SOFT_PITY_START, UR_HARD_PITY)}
          </li>
          <li>
            <strong>{i18n.m.rates.ruleDupLabel}</strong>{i18n.m.rates.ruleDupBody}
          </li>
          <li>
            <strong>{i18n.m.rates.ruleHonestyLabel}</strong>{i18n.m.rates.ruleHonestyBody}
          </li>
        </ul>
      </div>
    {/if}
  </div>
</ModalShell>
