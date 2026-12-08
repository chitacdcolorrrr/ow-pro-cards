<script lang="ts">
  import ModalShell from "../components/ModalShell.svelte";
  import { appStore } from "../store.svelte.js";

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

  const prefs = $derived(appStore.committed.preferences);
  const volumePct = $derived(Math.round(prefs.audioVolume * 100));

  let exportText = $state("");
  let showFallbackTextarea = $state(false);
  let copyStatus = $state<string | null>(null);

  let importText = $state("");
  let importResult = $state<{ ok: boolean; summary: string } | null>(null);
  let confirmReset = $state(false);

  async function handleCopySave(): Promise<void> {
    const json = appStore.exportSaveJson();
    exportText = json;
    copyStatus = null;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(json);
      copyStatus = "存档 JSON 已成功复制到剪贴板。";
    } catch {
      showFallbackTextarea = true;
      copyStatus = "浏览器拒绝了自动剪贴板写入，已在下方展开只读文本框，请手动全选复制或直接下载 .json 文件。";
    }
  }

  function handleDownloadSave(): void {
    const json = appStore.exportSaveJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ow-pro-cards-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportSubmit(): Promise<void> {
    if (!importText.trim()) {
      importResult = { ok: false, summary: "请先粘贴存档 JSON 或选择本地 .json 文件。" };
      return;
    }
    importResult = await appStore.importSaveJson(importText);
  }

  function handleFileChange(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      importText = typeof reader.result === "string" ? reader.result : "";
      importResult = await appStore.importSaveJson(importText);
    };
    reader.readAsText(file);
  }
</script>

<ModalShell
  titleId="save-modal-title"
  title="偏好设置、音频控制与本地存档"
  subtitle="音量与节奏偏好 100% 仅存本地 localStorage，绝不上报任何遥测或指纹"
  {onClose}
>
  <div class="flex flex-col gap-4">
    <!-- 0. Audio, Pacing & Vestibular Accessibility Preferences (Dir2 V4-A + Dir3 A-F7) -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">0. 声学音量与仪式节拍偏好</h3>

      <!-- Power-law master volume slider (NEVER sent to telemetry!) -->
      <div class="mt-2.5 flex flex-col gap-1.5 rounded-lg bg-[#FFFFFF] p-3">
        <div class="flex items-center justify-between gap-2 text-xs">
          <label for="audio-volume-slider" class="font-bold text-[#181B20]">
            程序化合成器主音量（幂律平滑曲线）
          </label>
          <span class="font-mono-num font-extrabold text-[#B84400]">
            {prefs.audioMuted ? "已静音" : `${volumePct}%`}
          </span>
        </div>
        <input
          id="audio-volume-slider"
          type="range"
          min="0"
          max="100"
          step="5"
          value={volumePct}
          oninput={(e) => appStore.setAudioVolume(Number(e.currentTarget.value) / 100)}
          class="w-full accent-[#B84400]"
        />
        <p class="text-[11px] text-[#555C66]">
          纯浏览器原生 Web Audio 合成（0 音频外链），具体音量数值绝不进入遥测载荷。
        </p>
      </div>

      <!-- Toggle Switches -->
      <div class="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">极速开包模式 (F)</p>
            <p class="text-[11px] text-[#555C66]">压缩过渡时长，连开节奏更轻快</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.fastMode}
            onclick={() => appStore.toggleFastMode()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.fastMode ? "bg-[#B84400] text-[#FFFFFF]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.fastMode ? "开启" : "关闭"}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">SSR/UR 电竞慢推揭晓</p>
            <p class="text-[11px] text-[#555C66]">品味 800ms 三阶（任意点击可 0ms 跳过）</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.slowRollEnabled}
            onclick={() => appStore.toggleSlowRoll()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.slowRollEnabled ? "bg-[#181B20] text-[#F5F2EB]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.slowRollEnabled ? "开启" : "关闭"}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">极速智能悬念保护</p>
            <p class="text-[11px] text-[#555C66]">极速态遇新 SSR/UR 保留 480ms 二阶</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.smartSuspenseProtect}
            onclick={() => appStore.toggleSmartSuspense()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.smartSuspenseProtect ? "bg-[#181B20] text-[#F5F2EB]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.smartSuspenseProtect ? "开启" : "关闭"}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">移动端陀螺仪微倾（可选）</p>
            <p class="text-[11px] text-[#555C66]">默认关闭，仅在此显式授权（±6° 前庭安全）</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.gyroTiltEnabled}
            onclick={() => void appStore.toggleGyroTilt()}
            class={`hit-target shrink-0 rounded-full px-3 py-1 font-mono-num text-[11px] font-bold ${
              prefs.gyroTiltEnabled ? "bg-[#181B20] text-[#F5F2EB]" : "bg-[#EAE5DA] text-[#474D57]"
            }`}
          >
            {prefs.gyroTiltEnabled ? "开启" : "关闭"}
          </button>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#FFFFFF] px-3 py-2 text-xs">
          <div>
            <p class="font-bold text-[#181B20]">减动效模式（去位移留显影）</p>
            <p class="text-[11px] text-[#555C66]">禁用 3D 翻面/缩放，保留纯透明度高光</p>
          </div>
          <button
            type="button"
            onclick={() =>
              appStore.setReducedMotionOverride(
                prefs.reducedMotionOverride === null
                  ? true
                  : prefs.reducedMotionOverride === true
                    ? false
                    : null,
              )}
            class="hit-target shrink-0 rounded-lg border border-[#181B20]/18 bg-[#F5F2EB] px-2.5 py-1 font-mono-num text-[11px] font-bold text-[#181B20]"
          >
            {prefs.reducedMotionOverride === null
              ? "跟随系统"
              : prefs.reducedMotionOverride
                ? "强制减动效"
                : "标准动效"}
          </button>
        </div>
      </div>
    </div>

    <!-- 1. Export -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">1. 导出当前进度</h3>
      <p class="mt-0.5 text-xs text-[#474D57]">
        当前 Lv.{appStore.committed.level} · 已开 {appStore.committed.totalPacksOpened} 包 · 已收录 {Object.values(appStore.committed.collection).filter((n) => n > 0).length} 张卡 · 已封册 {Object.keys(appStore.committed.sealedFolioIds).length} 册。
      </p>
      <div class="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          onclick={() => void handleCopySave()}
          class="hit-target rounded-lg bg-[#181B20] px-3.5 py-2 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
        >
          复制存档 JSON
        </button>
        <button
          type="button"
          onclick={handleDownloadSave}
          class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          下载 .json 文件
        </button>
        <button
          type="button"
          onclick={() => {
            exportText = appStore.exportSaveJson();
            showFallbackTextarea = !showFallbackTextarea;
          }}
          class="hit-target rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
        >
          {showFallbackTextarea ? "收起明文" : "展开只读明文"}
        </button>
      </div>

      {#if copyStatus}
        <p class="mt-2 text-xs font-semibold text-[#B84400]" role="status">{copyStatus}</p>
      {/if}

      {#if showFallbackTextarea}
        <label for="save-export-readonly" class="mt-2 block text-[11px] font-semibold text-[#474D57]">
          只读存档明文（点击框内即可 Ctrl/Cmd+A 全选复制）：
        </label>
        <textarea
          id="save-export-readonly"
          readonly
          value={exportText}
          onclick={(e) => e.currentTarget.select()}
          rows="5"
          class="mt-1 w-full rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] p-2 font-mono-num text-[11px] text-[#181B20]"
        ></textarea>
      {/if}
    </div>

    <!-- 2. Import -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">2. 导入历史存档（Valibot 安全清洗）</h3>
      <p class="mt-0.5 text-xs text-[#474D57]">
        自动校验 Schema 版本、剔除失效卡牌/卡包 ID、钳制越界数值与未来时间戳（单档限 256 KB）。
      </p>

      <div class="mt-2.5 flex flex-wrap items-center gap-2">
        <label class="hit-target inline-flex cursor-pointer items-center rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]">
          选择本地 .json 文件
          <input type="file" accept=".json,application/json" onchange={handleFileChange} class="sr-only" />
        </label>
      </div>

      <label for="save-import-input" class="mt-2.5 block text-[11px] font-semibold text-[#474D57]">
        或直接粘贴存档 JSON：
      </label>
      <textarea
        id="save-import-input"
        bind:value={importText}
        rows="4"
        placeholder={'{"schemaVersion": 1, ...}'}
        class="mt-1 w-full rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] p-2 font-mono-num text-[11px] text-[#181B20]"
      ></textarea>

      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onclick={handleImportSubmit}
          class="hit-target rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
        >
          校验并导入
        </button>
        {#if importResult}
          <span
            class={`text-xs font-semibold ${importResult.ok ? "text-[#047857]" : "text-[#BE123C]"}`}
            role="status"
          >
            {importResult.summary}
          </span>
        {/if}
      </div>
    </div>

    <!-- 3. Reset -->
    <div class="rounded-xl border border-[#BE123C]/25 bg-[#FFF1F2]/70 p-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-[#BE123C]">3. 重置本地存档</h3>
          <p class="text-xs text-[#474D57]">清空本地收藏与等级，恢复为初始 6 包与默认 80% 音量。</p>
        </div>
        {#if !confirmReset}
          <button
            type="button"
            onclick={() => (confirmReset = true)}
            class="hit-target rounded-lg border border-[#BE123C]/40 bg-[#FFFFFF] px-3 py-1.5 text-xs font-bold text-[#BE123C] hover:bg-[#FFF1F2]"
          >
            重置进度
          </button>
        {:else}
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              onclick={() => {
                appStore.resetLocalSave();
                confirmReset = false;
              }}
              class="hit-target rounded-lg bg-[#BE123C] px-3 py-1.5 text-xs font-bold text-[#FFFFFF]"
            >
              确认清空
            </button>
            <button
              type="button"
              onclick={() => (confirmReset = false)}
              class="hit-target rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20]"
            >
              取消
            </button>
          </div>
        {/if}
      </div>
    </div>

    <!-- 4. About, Glass-Box Telemetry & Legal Notice (moved cleanly off homepage tabletop) -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F3EFE6] p-3.5 text-xs text-[#474D57]">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-[#181B20]">4. 关于项目、遥测透明面板与声明</h3>
        <button
          type="button"
          onclick={() => appStore.openModal({ kind: "inspector" })}
          class="hit-target rounded-full bg-[#181B20] px-3.5 py-1.5 text-[11px] font-bold text-[#F5F2EB] hover:bg-[#B84400]"
        >
          打开实时遥测透明面板
        </button>
      </div>
      <p class="mt-2 leading-relaxed">
        本应用为独立个人作品集项目与零付费行为心理学模拟器，与暴雪娱乐（Blizzard Entertainment）或 Overwatch Esports 无官方从属关系。选手履历参考
        <a
          href="https://liquipedia.net/overwatch/"
          target="_blank"
          rel="noopener noreferrer"
          class="font-semibold text-[#181B20] underline"
        >
          Liquipedia Overwatch Wiki
        </a>
        （CC BY-SA 3.0）；卡面等高线纹样、评分、策展评语与程序化音效均为原创。
      </p>
      <p class="mt-1.5 font-mono-num text-[11px] text-[#555C66]">
        快捷键：Space 拆/翻/继续 · S 跳过 · Q 终极选秀 · M 静音 · F 极速 · ←/→ 切包
      </p>
      <div class="mt-2 flex flex-wrap gap-3 text-[11px]">
        <a
          href="https://tnyh0330.com/projects/ow-cards/"
          class="font-semibold text-[#B84400] underline"
        >
          项目展签 · tnyh0330.com/projects/ow-cards/
        </a>
        <a href="https://tnyh0330.com/" class="font-semibold text-[#474D57] underline">
          hqh 作品集首页
        </a>
      </div>
    </div>
  </div>
</ModalShell>
