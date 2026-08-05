<template>
  <div style="width: 100vw; height: 100vh; position: relative;">
    <ClientOnly>
      <VueFlow
        :nodes="nodes"
        :edges="edges"
        :node-types="nodeTypes"
        :elevate-nodes-on-select="false"
        fit-view-on-init
      />
    </ClientOnly>

    <div class="layout-switcher">
      <UButton
        label="ELK"
        :color="layoutMode === 'elk' ? 'primary' : 'neutral'"
        variant="subtle"
        @click="switchLayout('elk')"
      />
      <UButton
        label="Absolute"
        :color="layoutMode === 'absolute' ? 'primary' : 'neutral'"
        variant="subtle"
        @click="switchLayout('absolute')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { VueFlow } from '@vue-flow/core'
import { markRaw, ref } from 'vue'
import SimpleNode from '~/components/SimpleNode.vue'
import SubflowNode from '~/components/SubflowNode.vue'
import { TopologySerializer, type TopologyJSON } from '~/types/topology-serializer'
import {
  ElkTopologyLayout,
  layoutFromJSON,
  type LayoutJSON,
  type TopologyLayout
} from '~/types/topology-layout'
import { toVueFlow, type VueFlowGraph } from '~/types/topology-renderer'
import type { Topology } from '~/types/topology'

const nodeTypes = markRaw({
  simple: SimpleNode,
  subflow: SubflowNode
})

// 调后端接口获取数据
const { data } = await useFetch<TopologyJSON>('/api/topology')
if (!data.value) {
  throw new Error('Failed to load topology')
}

const topology: Topology = new TopologySerializer().fromJSON(data.value)
const elementById = new Map(topology.getFlattenedElements().map(element => [element.id, element]))

const layoutMode = ref<'elk' | 'absolute'>('elk')
const absoluteLayout = ref<TopologyLayout | null>(null)
const nodes = ref<VueFlowGraph['nodes']>([])
const edges = ref<VueFlowGraph['edges']>([])

async function loadAbsoluteLayout(): Promise<TopologyLayout> {
  if (absoluteLayout.value === null) {
    const json = await $fetch<LayoutJSON>(`/api/absolute-layout?id=${topology.id}`)
    absoluteLayout.value = layoutFromJSON(json, elementById)
  }
  return absoluteLayout.value
}

async function render(): Promise<void> {
  const layout: TopologyLayout = layoutMode.value === 'elk'
    ? new ElkTopologyLayout()
    : await loadAbsoluteLayout()
  const graph = await toVueFlow(topology, layout)
  nodes.value = graph.nodes
  edges.value = graph.edges
}

async function switchLayout(mode: 'elk' | 'absolute'): Promise<void> {
  if (mode === layoutMode.value) {
    return
  }
  layoutMode.value = mode
  await render()
}

await render()
</script>

<style scoped>
.layout-switcher {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 10;
  display: flex;
  gap: 8px;
}
</style>

<style>
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
</style>
