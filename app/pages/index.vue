<template>
  <div style="width: 100vw; height: 100vh;">
    <ClientOnly>
      <VueFlow
        :nodes="nodes"
        :edges="edges"
        :node-types="nodeTypes"
        :elevate-nodes-on-select="false"
        fit-view-on-init
      />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { VueFlow } from '@vue-flow/core'
import { ref } from 'vue'
import SimpleNode from '~/components/SimpleNode.vue'
import SubflowNode from '~/components/SubflowNode.vue'
import { TopologySerializer, type TopologyJSON } from '~/types/topology-serializer'
import { toVueFlow } from '~/types/topology-renderer'

const nodeTypes = {
  simple: SimpleNode,
  subflow: SubflowNode
}

// 调后端接口获取数据
const { data } = await useFetch<TopologyJSON>('/api/topology')
if (!data.value) {
  throw new Error('Failed to load topology')
}

const topology = new TopologySerializer().fromJSON(data.value)
const graph = await toVueFlow(topology)
const nodes = ref(graph.nodes)
const edges = ref(graph.edges)
</script>

<style>
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
</style>
