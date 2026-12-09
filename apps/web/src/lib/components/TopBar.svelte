<script lang="ts">
  import { xpForNextLevel } from "@ow-pro-cards/core";
  import {
    BOOT_MESSAGES,
    SUPPORTED_LOCALES,
    TEST_IDS,
    getNextLocale,
    i18n,
    type Locale,
  } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";

  const presented = $derived(appStore.fsm.presented);
  const committed = $derived(appStore.committed);
  const xpNeeded = $derived(xpForNextLevel(presented.level));
  const xpRatio = $derived(
    presented.xp <= 0
      ? 0
      : Math.max(0.025, Math.min(1, presented.xp / Math.max(1, xpNeeded))),
  );
  const totalCatalog = $derived(appStore.catalog?.cards.length ?? 336);
  const audioSilent = $derived(
    committed.preferences.audioMuted || committed.preferences.audioVolume <= 0,
  );

  const levelPrefix = $derived(
    i18n.ready ? i18n.m.meta.levelPrefix : i18n.boot.levelPrefix,
  );
  const brandMark = $derived(
    i18n.ready ? i18n.m.meta.brandMark : i18n.boot.brandMark,
  );
  const brandSub = $derived(
    i18n.ready ? i18n.m.meta.brandSub : i18n.boot.brandSub,
  );
  const currentLangName = $derived(
    i18n.ready ? i18n.m.meta.langName : i18n.boot.langName,
  );
  const currentLangShort = $derived(
    i18n.ready ? i18n.m.meta.langShort : i18n.boot.langShort,
  );
  const nextLocale = $derived(getNextLocale(i18n.locale));
  const nextLangName = $derived(BOOT_MESSAGES[nextLocale].langName);
  const subtitlePrefix = $derived(
    i18n.ready ? i18n.m.topBar.subtitlePrefix.trim() : "",
  );
  const settingsLabel = $derived(
    i18n.ready ? i18n.m.topBar.settingsLabel : i18n.boot.settingsLabel,
  );

  const langTestIds: Readonly<Record<Locale, string>> = {
    zh: TEST_IDS.langSwitchZh,
    en: TEST_IDS.langSwitchEn,
    es: TEST_IDS.langSwitchEs,
  };
</script>

<!-- Quiet symmetrical top bar: level badge + language switcher + brand lockup + 3 utility controls -->
<header class="relative z-30 w-full shrink-0">
  <div class="ow-topbar-grid mx-auto max-w-[960px] px-2.5 py-1.5 min-[380px]:px-3 sm:px-5 sm:py-2">
    <!-- Left: Level + XP Progress Pill & Trilingual Switcher (3-seg pill on sm+, single cycle pill on mobile) -->
    <div class="flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5">
      <div
        data-testid={TEST_IDS.topbarLevel}
        title={i18n.ready
          ? i18n.m.topBar.levelTitle(presented.level, presented.xp, xpNeeded)
          : `${levelPrefix}${presented.level} · ${presented.xp}/${xpNeeded}`}
        class="inline-flex h-8 shrink-0 flex-col justify-center gap-[3px] rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 px-2 font-mono-num text-[11px] leading-none whitespace-nowrap text-[#181B20] shadow-2xs min-[380px]:px-2.5 sm:h-9 sm:min-w-[68px] sm:px-3"
      >
        <div class="flex items-baseline justify-center gap-1.5 min-[860px]:justify-between">
          <span class="font-bold">{levelPrefix}{presented.level}</span>
          <span
            aria-hidden="true"
            class="hidden font-medium text-[#555C66] min-[860px]:inline"
          >
            {presented.xp}/{xpNeeded}
          </span>
        </div>
        <span
          aria-hidden="true"
          class="block h-[3px] w-full min-w-[28px] overflow-hidden rounded-full bg-[#181B20]/14 sm:h-[3.5px]"
        >
          <span
            data-testid={TEST_IDS.topbarXpBar}
            class="scale-bar block h-full w-full rounded-full bg-[#B84400]"
            style:transform={`scaleX(${xpRatio})`}
          ></span>
        </span>
        {#if i18n.ready}
          <span class="sr-only">{i18n.m.topBar.levelSr(presented.xp, xpNeeded)}</span>
        {/if}
      </div>

      <!-- Desktop (>=640px): 3-segment language switcher pill -->
      <div
        role="group"
        aria-label={i18n.ready ? i18n.m.topBar.langGroupAria : "Language"}
        class="hidden min-h-9 shrink-0 items-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 p-0.5 shadow-2xs sm:inline-flex"
      >
        {#each SUPPORTED_LOCALES as loc (loc)}
          {@const active = i18n.locale === loc}
          {@const locName = BOOT_MESSAGES[loc].langName}
          <button
            type="button"
            data-testid={langTestIds[loc]}
            aria-pressed={active}
            title={locName}
            onclick={() => void appStore.setLocale(loc)}
            class={`hit-target inline-flex h-8 items-center justify-center rounded-full px-2 font-mono-num text-[11px] font-bold leading-none transition ${
              active
                ? "bg-[#181B20] text-[#F5F2EB]"
                : "text-[#474D57] hover:text-[#181B20]"
            }`}
          >
            <span>{BOOT_MESSAGES[loc].langShort}</span>
            <span class="sr-only">
              {" "}· {i18n.ready ? i18n.m.topBar.langSwitchToAria(locName) : locName}
            </span>
          </button>
        {/each}
      </div>

      <!-- Mobile (<640px): single compact locale cycle pill (zh -> en -> es) -->
      <button
        type="button"
        data-testid={TEST_IDS.langCycleMobile}
        onclick={() => void i18n.cycleLocale()}
        title={i18n.ready
          ? i18n.m.topBar.langCycleAria(currentLangName, nextLangName)
          : currentLangName}
        class="hit-target inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 font-mono-num text-[11px] font-bold leading-none text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:hidden"
      >
        <span>{currentLangShort}</span>
        <span class="sr-only">
          {" "}· {i18n.ready
            ? i18n.m.topBar.langCycleAria(currentLangName, nextLangName)
            : `${currentLangName} / ${nextLangName}`}
        </span>
      </button>
    </div>

    <!-- Center: Brand Lockup & Compact Single-Line Subtitle -->
    <div class="flex min-w-0 flex-col items-center text-center">
      <h1 class="m-0 flex items-baseline justify-center gap-1 whitespace-nowrap font-extrabold leading-none tracking-tight min-[380px]:gap-1.5">
        <span class="font-display text-[17px] tracking-wide text-[#B84400] min-[380px]:text-[22px] sm:text-[28px] sm:tracking-wider">
          {brandMark}
        </span>
        {#if brandSub}
          {#if i18n.locale === "zh"}
            <span class="text-[13px] text-[#181B20] min-[380px]:text-[17px] sm:text-[22px]">
              {brandSub}
            </span>
          {:else}
            <span class="hidden text-[13px] font-bold tracking-normal text-[#474D57] sm:inline sm:text-[15px]">
              {brandSub}
            </span>
          {/if}
        {/if}
      </h1>
      <p class="mt-0.5 max-w-full truncate font-mono-num text-[11px] text-[#555C66]">
        {#if i18n.ready}
          {#if subtitlePrefix}<span class="hidden md:inline">{subtitlePrefix}{subtitlePrefix.endsWith("·") ? " " : " · "}</span>{/if}{i18n.m.topBar.subtitleStats(totalCatalog, committed.totalPacksOpened)}
        {:else}
          {totalCatalog} · {committed.totalPacksOpened}
        {/if}
      </p>
    </div>

    <!-- Right: 3 Crisp Utility Controls (Sound, Rates, Settings/About) -->
    <div class="flex shrink-0 items-center justify-end gap-1 sm:gap-1.5">
      <button
        type="button"
        data-testid={TEST_IDS.topbarAudio}
        onclick={() => appStore.toggleMute()}
        aria-label={i18n.ready
          ? audioSilent
            ? i18n.m.topBar.unmuteAria
            : i18n.m.topBar.muteAria
          : "Audio"}
        aria-pressed={audioSilent}
        title={i18n.ready ? i18n.m.topBar.audioTitle : "Audio"}
        class="hit-target inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:h-9 sm:w-9"
      >
        {#if audioSilent}
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            <path d="M22 9l-6 6M16 9l6 6" />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </svg>
        {/if}
      </button>

      <button
        type="button"
        data-testid={TEST_IDS.topbarRates}
        onclick={() => appStore.openModal({ kind: "rates" })}
        title={i18n.ready ? i18n.m.topBar.ratesTitle : i18n.boot.ratesSr}
        class="hit-target inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 font-mono-num text-xs font-extrabold text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:h-9 sm:w-9"
      >
        <span aria-hidden="true">%</span>
        <span class="sr-only">{i18n.ready ? i18n.m.topBar.ratesSr : i18n.boot.ratesSr}</span>
      </button>

      <button
        type="button"
        data-testid={TEST_IDS.topbarSettings}
        onclick={() => appStore.openModal({ kind: "save" })}
        title={i18n.ready ? i18n.m.topBar.settingsTitle : settingsLabel}
        class="hit-target inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#181B20]/14 bg-[#FFFFFF]/92 text-xs font-bold text-[#181B20] shadow-2xs transition hover:border-[#181B20]/35 sm:h-9 sm:w-auto sm:px-3"
      >
        <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3m0 14v3M4.9 4.9l2.1 2.1m10 10l2.1 2.1M2 12h3m14 0h3M4.9 19.1L7 17m10-10l2.1-2.1" />
        </svg>
        <span class="sr-only sm:not-sr-only">
          {settingsLabel}{#if i18n.ready && i18n.m.topBar.settingsSrSuffix}<span class="sr-only">{i18n.m.topBar.settingsSrSuffix}</span>{/if}
        </span>
      </button>
    </div>
  </div>
</header>
