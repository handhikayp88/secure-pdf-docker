<template>
  <div class="min-h-screen bg-slate-950 text-slate-100">
    <!-- Navbar -->
    <nav class="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 bg-cyan-600 rounded-lg flex items-center justify-center">
          <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
          </svg>
        </div>
        <div>
          <h1 class="font-bold text-cyan-400 font-mono text-sm">AUDIT CONSOLE</h1>
          <p class="text-[10px] text-slate-500 font-mono">Dashboard B — Smart Contract Events</p>
        </div>
      </div>

      <div class="flex items-center gap-3 text-xs font-mono">
        <!-- WS Status -->
        <div class="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
          <span :class="['w-2 h-2 rounded-full', wsStatusColor]"></span>
          <span :class="wsStatusTextColor">{{ wsStatusLabel }}</span>
        </div>
        <a href="http://localhost:8080" target="_blank" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-400 transition-colors">
          Dashboard A
        </a>
        <a href="http://localhost:8082" target="_blank" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-400 transition-colors">
          Dashboard C
        </a>
      </div>
    </nav>

    <!-- Main layout -->
    <div class="p-6 grid grid-cols-1 xl:grid-cols-4 gap-6">
      <!-- Left sidebar -->
      <div class="space-y-4">
        <ContractInfo />
        <EventFilter @filter-change="handleFilterChange" />
      </div>

      <!-- Main area -->
      <div class="xl:col-span-3 space-y-5">
        <!-- Statistics -->
        <Statistics />

        <!-- Event Feed -->
        <EventFeed
          :events="filteredEvents"
          @select="selectedTx = $event"
          @clear="clearEvents"
        />
      </div>
    </div>

    <!-- Transaction Detail Modal -->
    <TransactionDetail :tx="selectedTx" @close="selectedTx = null" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import Statistics from '../components/Statistics.vue'
import EventFeed from '../components/EventFeed.vue'
import ContractInfo from '../components/ContractInfo.vue'
import EventFilter from '../components/EventFilter.vue'
import TransactionDetail from '../components/TransactionDetail.vue'
import { connect, disconnect, wsStatus, wsEvents } from '../services/websocket.js'

const selectedTx = ref(null)
const activeFilters = ref({ types: [], search: '' })

// Computed WS status display
const wsStatusColor = computed(() => {
  const map = { connected: 'bg-cyan-400 animate-pulse', connecting: 'bg-yellow-400', disconnected: 'bg-red-500' }
  return map[wsStatus.value] || 'bg-gray-500'
})
const wsStatusTextColor = computed(() => {
  const map = { connected: 'text-cyan-400', connecting: 'text-yellow-400', disconnected: 'text-red-400' }
  return map[wsStatus.value] || 'text-slate-400'
})
const wsStatusLabel = computed(() => {
  const map = { connected: 'CONNECTED', connecting: 'CONNECTING...', disconnected: 'DISCONNECTED' }
  return map[wsStatus.value] || 'UNKNOWN'
})

// Filter events berdasarkan filter aktif
const filteredEvents = computed(() => {
  let events = wsEvents.value
  const { types, search } = activeFilters.value

  if (types.length > 0) events = events.filter(e => types.includes(e.eventType))
  if (search) {
    const q = search.toLowerCase()
    events = events.filter(e =>
      (e.docHash || '').toLowerCase().includes(q) ||
      (e.actor || '').toLowerCase().includes(q) ||
      (e.txHash || '').toLowerCase().includes(q)
    )
  }
  return events
})

function handleFilterChange(filters) {
  activeFilters.value = filters
}

function clearEvents() {
  wsEvents.value.splice(0)
}

onMounted(() => connect())
onUnmounted(() => disconnect())
</script>
