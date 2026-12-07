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
  import { RARITY_META, UR_POLICY_DESC, formatPct } from "../format.js";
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
  title="公开概率、池深与双轨保底公示"
  subtitle="由引擎核心 resolveEffectiveOdds 单一事实源实时推导，100% 与实际抽卡逻辑一致"
  {onClose}
>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <label for="rates-pack-select" class="text-xs font-bold text-[#181B20]">查看卡包：</label>
      <select
        id="rates-pack-select"
        bind:value={inspectPackId}
        class="rounded-lg border border-[#181B20]/20 bg-[#F5F2EB] px-3 py-1.5 text-xs font-semibold text-[#181B20]"
      >
        {#each DEFAULT_PACK_DEFINITIONS as p (p.id)}
          <option value={p.id}>{p.name}</option>
        {/each}
      </select>
    </div>

    {#if odds}
      <!-- Explicit Three-Tier UR Pool Policy Banner -->
      <div class="rounded-xl border border-[#181B20]/16 bg-[#F5F2EB] p-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold text-[#181B20]">{pack.name} · 实池 {odds.totalCardsInPool} 张</span>
          <span class="rounded-full bg-[#181B20] px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#F06A00]">
            {UR_POLICY_DESC[odds.urPoolPolicy].tag}
          </span>
        </div>
        <p class="mt-1.5 leading-relaxed text-[#474D57]">
          {UR_POLICY_DESC[odds.urPoolPolicy].detail}
        </p>
        {#if liveRates && (liveRates.ssrSoftActive || liveRates.ssrHardNext || liveRates.urSoftActive || liveRates.urHardNext)}
          <p class="mt-1.5 rounded-md bg-[#FEF3C7] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#9A4D00]">
            当前实测下张概率：SSR {formatPct(liveRates.liveSsrRate)} · UR {formatPct(liveRates.liveUrRate)}（含软/硬保底叠加）
          </p>
        {/if}
      </div>

      <!-- Exact Odds Table -->
      <div class="overflow-x-auto rounded-xl border border-[#181B20]/14">
        <table class="w-full border-collapse text-left text-xs">
          <thead class="bg-[#F5F2EB] font-mono-num text-[11px] text-[#474D57]">
            <tr>
              <th class="px-3 py-2">稀有度</th>
              <th class="px-3 py-2">池内实卡</th>
              <th class="px-3 py-2">单卡均率</th>
              <th class="px-3 py-2">槽 1 / 2</th>
              <th class="px-3 py-2">槽 3 (压轴)</th>
              <th class="px-3 py-2">单包至少 1 张</th>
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
                  {odds.countsByRarity[rarity]} 张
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
        <h3 class="font-bold text-[#181B20]">双轨保底与公平性承诺（严格按抽取张数计次）</h3>
        <ul class="mt-1.5 list-disc space-y-1 pl-4">
          <li><strong>SR 硬保底：</strong>连续 {SR_HARD_PITY - 1} 张未出 SR+ 时，第 {SR_HARD_PITY} 张 100% 产出 SR 及以上。</li>
          <li><strong>SSR 中继与软/硬保底：</strong>累计至第 {SSR_MIDPOINT_RELAY_PITY} 张未出 SSR+ 自动发放 +{SSR_MIDPOINT_RELAY_DUST} 粉尘中继补给；第 {SSR_SOFT_PITY_START} 张起每张额外 +2.5% SSR 概率，第 {SSR_HARD_PITY} 张 100% 产出 SSR+。</li>
          <li><strong>UR 软/硬保底与 150 主题锁：</strong>第 {UR_SOFT_PITY_START} 张起每张额外 +0.4% UR 概率，第 {UR_HARD_PITY} 张 100% 产出 UR；所有主题 UR ≥ 3 张的卡池触发 150 抽硬保底时 <strong>100% 锁定本主题池 UR</strong>（SSR 封顶池严格冻结 UR 保底计数）。</li>
          <li><strong>防重复倾斜：</strong>抽出 UR 时享有 70% 未拥有优先倾向；重复 UR 额外返还 1 枚虹晶（2 枚定向锻造任意未拥有 UR）。</li>
          <li><strong>诚实零暗改红线：</strong>前 3 个标准包享第 1 包必 SR+、第 3 包必 SSR+；心愿单与任何实验分组均绝不修改底层单卡真实概率；18% 过载跃迁在硬保底必出位强制关闭。</li>
        </ul>
      </div>
    {/if}
  </div>
</ModalShell>
