<script lang="ts">
  import ModalShell from "../components/ModalShell.svelte";
  import TelemetryInspectorBody from "../components/TelemetryInspectorBody.svelte";

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();
</script>

<ModalShell
  titleId="inspector-modal-title"
  title="Live Telemetry Inspector · 实时遥测透明面板"
  subtitle="开放式玻璃盒隐私审计 · 0 Cookie · 0 第三方请求 · 纯内存随机匿名 ID"
  maxWidthClass="max-w-3xl"
  {onClose}
>
  <TelemetryInspectorBody initialTab="stream" />
</ModalShell>
