<template>
  <div class="bg-slate-900 rounded-xl border border-slate-700 p-4">
    <h3 class="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-3">Filter Events</h3>

    <div class="space-y-3 text-xs font-mono">
      <!-- Event Types -->
      <div>
        <label class="text-slate-500 block mb-1.5">Tipe Event:</label>
        <div class="space-y-1">
          <label v-for="type in eventTypes" :key="type.value" class="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              :value="type.value"
              v-model="selectedTypes"
              class="accent-cyan-500"
            />
            <span>{{ type.icon }} {{ type.label }}</span>
          </label>
        </div>
      </div>

      <!-- Search -->
      <div>
        <label class="text-slate-500 block mb-1.5">Cari (hash/address):</label>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="0x..."
          class="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
        />
      </div>

      <!-- Clear -->
      <button @click="clearFilters" class="w-full py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-300 transition-colors">
        Hapus Filter
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const emit = defineEmits(['filter-change'])

const eventTypes = [
  { value: 'DocumentUploaded', label: 'DocumentUploaded', icon: '📤' },
  { value: 'AccessGranted',    label: 'AccessGranted',    icon: '🔓' },
  { value: 'AccessRevoked',    label: 'AccessRevoked',    icon: '🔒' },
  { value: 'DocumentAccessed', label: 'DocumentAccessed', icon: '👁️' }
]

const selectedTypes = ref([])
const searchQuery = ref('')

watch([selectedTypes, searchQuery], () => {
  emit('filter-change', {
    types: selectedTypes.value,
    search: searchQuery.value
  })
}, { deep: true })

function clearFilters() {
  selectedTypes.value = []
  searchQuery.value = ''
}
</script>
