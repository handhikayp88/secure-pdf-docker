<template>
  <div class="bg-slate-900 rounded-xl border border-slate-700 p-4 space-y-3">
    <h3 class="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
      <span :class="['w-2 h-2 rounded-full', connected ? 'bg-cyan-400 animate-pulse' : 'bg-red-500']"></span>
      Smart Contract Info
    </h3>

    <div class="space-y-2 text-xs font-mono">
      <InfoRow label="Status" :value="connected ? 'CONNECTED' : 'DISCONNECTED'" :class="connected ? 'text-cyan-400' : 'text-red-400'" />
      <InfoRow label="Network" value="Ganache Local (ID: 5777)" />
      <InfoRow label="RPC URL" value="http://localhost:7545" />
      <InfoRow label="Contract" :value="contractAddress || 'Belum terdeploy'" copy />
      <InfoRow label="Deployer" :value="deployerAddress || '-'" copy />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { wsStatus } from '../services/websocket.js'
import { computed } from 'vue'

const contractAddress = ref(null)
const deployerAddress = ref(null)

const connected = computed(() => wsStatus.value === 'connected')

onMounted(async () => {
  // Baca dari env atau coba fetch dari backend
  try {
    const r = await fetch('/api/v1/audit/statistics')
    const d = await r.json()
    contractAddress.value = d?.data?.blockchain?.contractAddress || null
    deployerAddress.value = d?.data?.blockchain?.deployerAddress || null
  } catch {}
})
</script>
