<script lang="ts">
  import ModalShell from "../components/ModalShell.svelte";
  import TelemetryInspectorBody from "../components/TelemetryInspectorBody.svelte";
  import { i18n } from "../i18n/index.svelte.js";

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();
</script>

<ModalShell
  titleId="inspector-modal-title"
  title={i18n.m.inspector.modalTitle}
  subtitle={i18n.m.inspector.modalSubtitle}
  maxWidthClass="max-w-3xl"
  {onClose}
>
  <TelemetryInspectorBody initialTab="stream" />
</ModalShell>
