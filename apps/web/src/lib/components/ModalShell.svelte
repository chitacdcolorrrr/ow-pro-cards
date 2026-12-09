<script lang="ts">
  import { onDestroy, onMount, type Snippet } from "svelte";
  import { i18n } from "../i18n/index.svelte.js";

  interface Props {
    titleId: string;
    title: string;
    subtitle?: string;
    maxWidthClass?: string;
    onClose: () => void;
    children: Snippet;
  }

  let {
    titleId,
    title,
    subtitle,
    maxWidthClass = "max-w-2xl",
    onClose,
    children,
  }: Props = $props();

  let dialogEl = $state<HTMLDivElement | null>(null);
  let scrollEl = $state<HTMLDivElement | null>(null);
  let showTopFade = $state(false);
  let showBottomFade = $state(false);
  let previousFocus: HTMLElement | null = null;
  let rafId: number | null = null;
  let inertTargets: Array<{ el: HTMLElement; prevInert: boolean }> = [];

  function updateScrollFades(): void {
    if (!scrollEl) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollEl;
    showTopFade = scrollTop > 4;
    showBottomFade = scrollTop + clientHeight < scrollHeight - 4;
  }

  function scheduleFadeUpdate(): void {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      updateScrollFades();
    });
  }

  function getFocusable(): HTMLElement[] {
    if (!dialogEl) return [];
    const nodes = dialogEl.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    return Array.from(nodes).filter((el) => el.offsetParent !== null);
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === "Tab" && dialogEl) {
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        dialogEl.focus();
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  onMount(() => {
    previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // V-F10: Apply native `inert` to background landmarks while modal is open
    const landmarks = document.querySelectorAll<HTMLElement>("header, main, nav");
    inertTargets = [];
    for (const el of landmarks) {
      if (dialogEl && el.contains(dialogEl)) continue;
      const prevInert = Boolean(el.inert);
      inertTargets.push({ el, prevInert });
      el.inert = true;
      el.setAttribute("inert", "");
    }

    window.addEventListener("keydown", handleWindowKeydown, true);

    const focusable = getFocusable();
    if (focusable[0]) {
      focusable[0].focus();
    } else {
      dialogEl?.focus();
    }

    scheduleFadeUpdate();

    let ro: ResizeObserver | null = null;
    if (scrollEl && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        scheduleFadeUpdate();
      });
      ro.observe(scrollEl);
    }

    return () => {
      ro?.disconnect();
    };
  });

  onDestroy(() => {
    window.removeEventListener("keydown", handleWindowKeydown, true);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
    }
    for (const { el, prevInert } of inertTargets) {
      el.inert = prevInert;
      if (!prevInert) {
        el.removeAttribute("inert");
      }
    }
    inertTargets = [];
    previousFocus?.focus();
  });
</script>

<!-- Pure semi-transparent scrim (0 backdrop-blur, V-F12) + inert background + focus trap -->
<div
  class="fixed inset-0 z-50 flex items-center justify-center bg-[#181B20]/60 p-3 sm:p-5"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
>
  <div
    bind:this={dialogEl}
    role="dialog"
    aria-modal="true"
    aria-labelledby={titleId}
    tabindex="-1"
    class={`relative flex max-h-[88dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-[#181B20]/20 bg-[#FFFFFF] text-[#181B20] shadow-2xl`}
  >
    <div class="flex items-start justify-between gap-3 border-b border-[#181B20]/12 bg-[#F5F2EB] px-4 py-3.5 sm:px-5">
      <div class="min-w-0">
        <h2 id={titleId} class="text-base font-bold tracking-tight text-[#181B20] sm:text-lg">
          {title}
        </h2>
        {#if subtitle}
          <p class="mt-0.5 text-xs text-[#474D57]">{subtitle}</p>
        {/if}
      </div>
      <button
        type="button"
        onclick={onClose}
        aria-label={i18n.ready ? i18n.m.modal.closeAria : "Close"}
        class="hit-target inline-flex shrink-0 items-center justify-center rounded-lg border border-[#181B20]/18 bg-[#FFFFFF] px-2.5 py-1 text-sm font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>

    <div
      bind:this={scrollEl}
      onscroll={scheduleFadeUpdate}
      class="modal-scroll-area flex-1 px-4 py-4 sm:px-5"
    >
      <div
        class="modal-fade-top"
        style:opacity={showTopFade ? "1" : "0"}
        aria-hidden="true"
      ></div>
      {@render children()}
      <div
        class="modal-fade-bottom"
        style:opacity={showBottomFade ? "1" : "0"}
        aria-hidden="true"
      ></div>
    </div>
  </div>
</div>
