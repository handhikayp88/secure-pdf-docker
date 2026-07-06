<template>
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
    <div
      v-for="card in cards" :key="card.label"
      class="bg-slate-900 rounded-xl border border-slate-700 p-4 space-y-2"
    >
      <div class="flex items-center justify-between">
        <span class="text-xs font-mono text-slate-400 uppercase tracking-wider">{{ card.label }}</span>
        <span class="text-lg">{{ card.icon }}</span>
      </div>
      <div :class="['text-2xl font-bold font-mono', card.color]">
        {{ loading ? '...' : card.value }}
      </div>
      <div v-if="card.sub" class="text-[10px] text-slate-500 font-mono">{{ card.sub }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getStatistics } from '../services/api.js'

const loading = ref(true)
const data = ref(null)
let timer = null

const cards = computed(() => [
  {
    label: 'Total Dokumen',
    value: data.value?.blockchain?.totalDocs ?? data.value?.database?.totalDocuments ?? '-',
    icon: '📄',
    color: 'text-blue-300',
    sub: 'di blockchain'
  },
  {
    label: 'Akses Aktif',
    value: data.value?.blockchain?.activeDocs ?? '-',
    icon: '🔓',
    color: 'text-green-300',
    sub: 'grant masih berlaku'
  },
  {
    label: 'Total Transaksi',
    value: data.value?.blockchain?.totalTx ?? '-',
    icon: '⛓️',
    color: 'text-purple-300',
    sub: 'on-chain'
  },
  {
    label: 'Gas Digunakan',
    value: data.value?.blockchain?.totalGas
      ? (Number(data.value.blockchain.totalGas) / 1e9).toFixed(4) + ' ETH'
      : '-',
    icon: '⛽',
    color: 'text-yellow-300',
    sub: 'total konsumsi'
  }
])

async function load() {
  try {
    const res = await getStatistics()
    if (res.success) data.value = res.data
  } catch {}
  finally { loading.value = false }
}

onMounted(() => {
  load()
  timer = setInterval(load, 10000)
})

onUnmounted(() => clearInterval(timer))
</script>
