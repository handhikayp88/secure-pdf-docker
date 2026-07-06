<template>
  <div class="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
    <!-- Header -->
    <div class="px-4 py-3 bg-slate-950/60 border-b border-slate-700 flex items-center justify-between">
      <div class="flex items-center gap-2 text-xs font-mono">
        <span
          :class="['w-2 h-2 rounded-full', paused ? 'bg-yellow-400' : 'bg-cyan-400 animate-pulse']"
        ></span>
        <span :class="paused ? 'text-yellow-400' : 'text-cyan-400'">
          {{ paused ? 'PAUSED' : 'LIVE' }}
        </span>
        <span class="text-slate-500">— {{ events.length }} events</span>
      </div>

      <div class="flex items-center gap-2">
        <!-- Filter -->
        <select
          v-model="filterType"
          class="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-300 focus:outline-none"
        >
          <option value="">Semua Event</option>
          <option value="DocumentUploaded">DocumentUploaded</option>
          <option value="AccessGranted">AccessGranted</option>
          <option value="AccessRevoked">AccessRevoked</option>
          <option value="DocumentAccessed">DocumentAccessed</option>
        </select>

        <!-- Pause/Resume -->
        <button
          @click="paused = !paused"
          :class="['px-3 py-1 rounded text-xs font-mono transition-colors',
            paused ? 'bg-yellow-700/60 text-yellow-300 hover:bg-yellow-700' : 'bg-slate-700 text-slate-300 hover:bg-slate-600']"
        >
          {{ paused ? '▶ Resume' : '⏸ Pause' }}
        </button>

        <!-- Clear -->
        <button @click="$emit('clear')" class="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs font-mono text-slate-300 transition-colors">
          Clear
        </button>
      </div>
    </div>

    <!-- Event list -->
    <div ref="feedEl" class="h-96 overflow-y-auto space-y-0 divide-y divide-slate-800/60">
      <div v-if="!filteredEvents.length" class="p-6 text-center text-slate-500 italic text-xs font-mono">
        Menunggu events dari smart contract...
      </div>

      <TransitionGroup name="event-fade">
        <div
          v-for="event in filteredEvents"
          :key="event.id"
          @click="$emit('select', event)"
          class="px-4 py-3 hover:bg-slate-800/60 cursor-pointer transition-colors"
        >
          <div class="flex items-start gap-3">
            <span class="text-lg shrink-0 mt-0.5">{{ eventIcon(event.eventType) }}</span>
            <div class="flex-1 min-w-0 text-xs font-mono">
              <div class="flex items-center gap-2 flex-wrap">
                <span :class="eventColor(event.eventType)" class="font-bold">{{ event.eventType }}</span>
                <span class="text-slate-500">Block #{{ event.blockNumber }}</span>
                <span class="text-slate-600 ml-auto shrink-0">{{ formatTime(event.timestamp) }}</span>
              </div>
              <div class="text-slate-400 mt-1 flex gap-3 flex-wrap">
                <span class="text-slate-500">Hash: <span class="text-blue-300">{{ truncate(event.docHash) }}</span></span>
                <span class="text-slate-500">Actor: <span class="text-green-300">{{ truncate(event.actor) }}</span></span>
                <span class="text-slate-500">TX: <span class="text-purple-300">{{ truncate(event.txHash) }}</span></span>
              </div>
            </div>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'

const props = defineProps({
  events: { type: Array, default: () => [] }
})
const emit = defineEmits(['select', 'clear'])

const paused = ref(false)
const filterType = ref('')
const feedEl = ref(null)

// Buffer events saat paused
const displayedEvents = ref([])

watch(() => props.events, (newEvents) => {
  if (!paused.value) {
    displayedEvents.value = [...newEvents]
    nextTick(() => {
      if (feedEl.value) feedEl.value.scrollTop = 0
    })
  }
}, { deep: true, immediate: true })

const filteredEvents = computed(() => {
  if (!filterType.value) return displayedEvents.value
  return displayedEvents.value.filter(e => e.eventType === filterType.value)
})

const eventIcons = {
  DocumentUploaded: '📤',
  AccessGranted: '🔓',
  AccessRevoked: '🔒',
  DocumentAccessed: '👁️'
}

const eventColors = {
  DocumentUploaded: 'text-blue-400',
  AccessGranted: 'text-green-400',
  AccessRevoked: 'text-red-400',
  DocumentAccessed: 'text-yellow-400'
}

function eventIcon(type) { return eventIcons[type] || '⚡' }
function eventColor(type) { return eventColors[type] || 'text-slate-300' }

function truncate(str) {
  if (!str || str === '-') return '-'
  return str.length > 14 ? str.slice(0, 6) + '…' + str.slice(-4) : str
}

function formatTime(iso) {
  if (!iso) return '-'
  return new Date(iso).toLocaleTimeString('id-ID', { hour12: false })
}
</script>

<style scoped>
.event-fade-enter-active { animation: slideIn 0.3s ease; }
@keyframes slideIn {
  from { opacity: 0; transform: translateY(-8px); }
  to   { opacity: 1; transform: translateY(0); }
}
</style>
