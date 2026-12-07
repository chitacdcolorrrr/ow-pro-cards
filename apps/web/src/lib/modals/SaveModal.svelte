<script lang="ts">
  import ModalShell from "../components/ModalShell.svelte";
  import { appStore } from "../store.svelte.js";

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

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

  function handleImportSubmit(): void {
    if (!importText.trim()) {
      importResult = { ok: false, summary: "请先粘贴存档 JSON 或选择本地 .json 文件。" };
      return;
    }
    importResult = appStore.importSaveJson(importText);
  }

  function handleFileChange(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importText = typeof reader.result === "string" ? reader.result : "";
      importResult = appStore.importSaveJson(importText);
    };
    reader.readAsText(file);
  }
</script>

<ModalShell
  titleId="save-modal-title"
  title="本地存档导出、导入与重置"
  subtitle="仅保存你的游戏进度（卡包/图鉴/梦之队），不包含任何遥测会话 ID"
  {onClose}
>
  <div class="flex flex-col gap-4">
    <!-- Export -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">1. 导出当前进度</h3>
      <p class="mt-0.5 text-xs text-[#474D57]">
        当前 Lv.{appStore.committed.level} · 已开 {appStore.committed.totalPacksOpened} 包 · 已收录 {Object.values(appStore.committed.collection).filter((n) => n > 0).length} 张卡。
      </p>
      <div class="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          onclick={() => void handleCopySave()}
          class="rounded-lg bg-[#181B20] px-3.5 py-2 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
        >
          复制存档 JSON
        </button>
        <button
          type="button"
          onclick={handleDownloadSave}
          class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]"
        >
          下载 .json 文件
        </button>
        <button
          type="button"
          onclick={() => {
            exportText = appStore.exportSaveJson();
            showFallbackTextarea = !showFallbackTextarea;
          }}
          class="rounded-lg border border-[#181B20]/16 bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#474D57] hover:bg-[#EAE5DA]"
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

    <!-- Import (Valibot sanitizeSave protected) -->
    <div class="rounded-xl border border-[#181B20]/14 bg-[#F5F2EB] p-3.5">
      <h3 class="text-sm font-bold text-[#181B20]">2. 导入历史存档（Valibot 安全清洗）</h3>
      <p class="mt-0.5 text-xs text-[#474D57]">
        自动校验 Schema 版本、剔除失效卡牌/卡包 ID、钳制越界数值与未来时间戳（单档限 256 KB）。
      </p>

      <div class="mt-2.5 flex flex-wrap items-center gap-2">
        <label class="cursor-pointer rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20] hover:bg-[#EAE5DA]">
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
          class="rounded-lg bg-[#B84400] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#993800]"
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

    <!-- Reset -->
    <div class="rounded-xl border border-[#BE123C]/25 bg-[#FFF1F2]/70 p-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-[#BE123C]">3. 重置本地存档</h3>
          <p class="text-xs text-[#474D57]">清空本地收藏与等级，恢复为初始 6 包（不影响已发送的匿名统计）。</p>
        </div>
        {#if !confirmReset}
          <button
            type="button"
            onclick={() => (confirmReset = true)}
            class="rounded-lg border border-[#BE123C]/40 bg-[#FFFFFF] px-3 py-1.5 text-xs font-bold text-[#BE123C] hover:bg-[#FFF1F2]"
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
              class="rounded-lg bg-[#BE123C] px-3 py-1.5 text-xs font-bold text-[#FFFFFF]"
            >
              确认清空
            </button>
            <button
              type="button"
              onclick={() => (confirmReset = false)}
              class="rounded-lg border border-[#181B20]/20 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#181B20]"
            >
              取消
            </button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</ModalShell>
