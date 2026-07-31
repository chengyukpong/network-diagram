<script setup lang="ts">
import { ref } from 'vue'
import { VueFlow } from '@vue-flow/core'
import type { Node, Edge } from '@vue-flow/core'

const nodes = ref<Node[]>([
  { id: '1', type: 'input', position: { x: 250, y: 5 }, data: { label: 'Internet' } },
  { id: '2', position: { x: 150, y: 150 }, data: { label: 'Router2' } },
  { id: '3', position: { x: 350, y: 150 }, data: { label: 'Firewall' } },
  { id: '4', position: { x: 50, y: 300 }, data: { label: 'Switch A' } },
  { id: '5', position: { x: 250, y: 300 }, data: { label: 'Switch B' } },
  { id: '6', position: { x: 100, y: 450 }, data: { label: 'Server 1' } },
  { id: '7', position: { x: 250, y: 450 }, data: { label: 'Server 2' } },
  { id: '8', position: { x: 400, y: 450 }, data: { label: 'Workstation' } },
])

const edges = ref<Edge[]>([
  { id: 'e1-2', source: '1', target: '2', animated: true },
  { id: 'e1-3', source: '1', target: '3', animated: true },
  { id: 'e2-4', source: '2', target: '4' },
  { id: 'e2-5', source: '2', target: '5' },
  { id: 'e3-5', source: '3', target: '5' },
  { id: 'e4-6', source: '4', target: '6' },
  { id: 'e5-7', source: '5', target: '7' },
  { id: 'e5-8', source: '5', target: '8' },
])
</script>

<template>
  <div class="h-screen">
    <VueFlow :nodes="nodes" :edges="edges" fit-view-on-init />
  </div>
</template>
