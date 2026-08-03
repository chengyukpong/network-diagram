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

const nodeTypes = {
  simple: SimpleNode,
  subflow: SubflowNode
}

// 调后端接口获取数据
const { data } = await useFetch('/api/topology')
const nodes = ref(data.value?.nodes || [])
const edges = ref(data.value?.edges || [])
</script>

<style>
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
</style>
