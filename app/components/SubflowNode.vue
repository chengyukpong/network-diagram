<template>
  <div class="subflow-node">
    <div class="subflow-node__title">
      {{ data.label }}
    </div>
    <Handle
      type="source"
      :position="Position.Right"
    />
  </div>
</template>

<script setup lang="ts">
import { Handle, Position, type NodeProps } from '@vue-flow/core'

defineProps<NodeProps>()
</script>

<style scoped>
.subflow-node {
  width: 100%;
  height: 100%;
  border: 1px dashed var(--ui-border-accented);
  border-radius: 10px;
  background: var(--ui-bg-muted);
}

.subflow-node__title {
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 700;
  border-bottom: 1px dashed var(--ui-border);
}
</style>
