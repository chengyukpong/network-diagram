<template>
  <div class="simple-node">
    <Handle
      type="target"
      :position="Position.Left"
    />
    <div class="simple-node__label">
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
.simple-node {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 120px;
  height: 48px;
  padding: 0 12px;
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: var(--ui-bg);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.1);
  font-size: 14px;
  font-weight: 600;
}
</style>
