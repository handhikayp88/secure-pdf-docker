<template>
  <div class="bg-black rounded-xl border border-green-900/40 overflow-hidden">
    <!-- Header -->
    <div class="bg-green-950/20 border-b border-green-900/40 px-4 py-2 flex items-center justify-between">
      <div class="flex items-center gap-2 text-xs font-mono">
        <span class="text-green-400 font-bold animate-pulse">■ SYSTEM LOG</span>
        <span class="text-green-800">{{ logs.length }} entries</span>
      </div>
      <div class="flex items-center gap-2">
        <!-- Filter -->
        <select
          v-model="filterLevel"
          class="bg-black border border-green-900/40 rounded px-2 py-0.5 text-[10px] font-mono text-green-600 focus:outline-none"
        >
          <option value="">ALL</option>
          <option value="INFO">INFO</option>
          <option value="CRYPTO">CRYPTO</option>
          <option value="BLOCKCHAIN">BLOCKCHAIN</option>
          <option value="MINIO">MINIO</option>
          <option value="ERROR">ERROR</option>
        </select>

        <!-- Search -->
        <input
          v-model="search"
          type="text"
          placeholder="search..."
          class="bg-black border border-green-900/40 rounded px-2 py-0.5 text-[10px] font-mono text-green-400 w-24 focus:outline-none focus:border-green-600"
        />

        <!-- Clear -->
        <button @click="$emit('clear')" class="text-[10px] font-mono text-green-800 hover:text-green-500 transition-colors">
          [CLR]
        </button>

        <!-- Export -->
        <button @click="exportLogs" class="text-[10px] font-mono text-green-800 hover:text-green-500 transition-colors">
          [EXP]
        </button>
      </div>
    </div>

    <!-- Log entries -->
    <div ref="logEl" class="h-64 overflow-y-auto p-3 space-y-0.5">
      <div v-if="!filteredLogs.length" class="text-green-900 italic text-[10px] font-mono">
        Menunggu log dari sistem...
      </div>
      <TransitionGroup name="log-fade">
        <div
          v-for="log in filteredLogs"
          :key="log.id"
          class="text-[10px] font-mono flex gap-2 leading-relaxed"
        >
          <span class="text-green-900 shrink-0">{{ formatTime(log.timestamp) }}</span>
          <span :class="levelColor(log.level)" class="shrink-0 w-16">[{{ log.level }}]</span>
          <span :class="msgColor(log.level)" class="break-all">{{ log.message }}</span>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'

const props = defineProps({
  logs: { type: Array, default: () => [] }
})
const emit = defineEmits(['clear'])

const filterLevel = ref('')
const search = ref('')
const logEl = ref(null)

// Auto-scroll ke bawah saat ada log baru
watch(() => props.logs.length, () => {
  nextTick(() => {
    if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight
  })
})

const filteredLogs = computed(() => {
  let result = props.logs
  if (filterLevel.value) result = result.filter(l => l.level === filterLevel.value)
  if (search.value) {
    const q = search.value.toLowerCase()
    result = result.filter(l => l.message.toLowerCase().includes(q))
  }
  return result.slice(0, 200) // Max tampil 200
})

function levelColor(level) {
  const map = {
    INFO: 'text-blue-600',
    CRYPTO: 'text-purple-500',
    BLOCKCHAIN: 'text-cyan-600',
    MINIO: 'text-green-600',
    WARN: 'text-yellow-600',
    ERROR: 'text-red-500'
  }
  return map[level] || 'text-green-700'
}

function msgColor(level) {
  if (level === 'ERROR') return 'text-red-400'
  if (level === 'CRYPTO') return 'text-purple-400'
  if (level === 'BLOCKCHAIN') return 'text-cyan-400'
  return 'text-green-500'
}

function formatTime(iso) {
  if (!iso) return '--:--:--'
  const d = new Date(iso)
  return d.toLocaleTimeString('id-ID', { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0')
}

function exportLogs() {
  const content = props.logs.map(l =>
    `${l.timestamp} [${l.level}] ${l.message}`
  ).join('\n')
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `system-log-${Date.now()}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<style scoped>
.log-fade-enter-active { animation: fadeSlide 0.2s ease; }
@keyframes fadeSlide {
  from { opacity: 0; transform: translateX(-4px); }
  to   { opacity: 1; transform: translateX(0); }
}
</style>
