<template>
  <div class="min-h-screen bg-slate-950 text-slate-100">
    <!-- Navbar -->
    <nav class="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
          <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <div>
          <h1 class="font-bold text-blue-400 font-mono text-sm">SECURE DATA EXCHANGE</h1>
          <p class="text-[10px] text-slate-500 font-mono">Dashboard A — History Transaksi File</p>
        </div>
      </div>

      <!-- Links ke dashboard lain -->
      <div class="flex items-center gap-2 text-xs font-mono">
        <a href="http://localhost:8081" target="_blank" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-400 hover:text-purple-400 transition-colors">
          Dashboard B (Audit)
        </a>
        <a href="http://localhost:8082" target="_blank" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-400 hover:text-green-400 transition-colors">
          Dashboard C (Crypto)
        </a>
      </div>
    </nav>

    <!-- Stats Bar -->
    <div class="bg-slate-900/50 border-b border-slate-800 px-6 py-3 grid grid-cols-4 gap-4">
      <div v-for="stat in stats" :key="stat.label" class="flex items-center gap-3">
        <div :class="['w-8 h-8 rounded-lg flex items-center justify-center', stat.iconBg]">
          <span class="text-sm">{{ stat.icon }}</span>
        </div>
        <div>
          <div class="text-xs text-slate-500 font-mono">{{ stat.label }}</div>
          <div :class="['text-lg font-bold font-mono', stat.color]">{{ stat.value }}</div>
        </div>
      </div>
    </div>

    <!-- Main Content -->
    <div class="p-6 space-y-6">
      <!-- Upload Panel -->
      <FileUpload @uploaded="handleUploaded" />

      <!-- File List -->
      <FileList
        ref="fileListRef"
        @view-detail="selectedFile = $event"
        @revoke="handleRevokeFromList"
      />
    </div>

    <!-- File Detail Modal -->
    <FileDetail :file="selectedFile" @close="selectedFile = null" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import FileUpload from '../components/FileUpload.vue'
import FileList from '../components/FileList.vue'
import FileDetail from '../components/FileDetail.vue'
import { getStatistics } from '../services/api.js'

const fileListRef = ref(null)
const selectedFile = ref(null)

// Statistik di stats bar
const stats = ref([
  { label: 'Total Dokumen', value: '-', icon: '📄', iconBg: 'bg-blue-900/50', color: 'text-blue-300' },
  { label: 'Terenkripsi', value: '-', icon: '🔒', iconBg: 'bg-green-900/50', color: 'text-green-300' },
  { label: 'Aktif', value: '-', icon: '✅', iconBg: 'bg-yellow-900/50', color: 'text-yellow-300' },
  { label: 'Expired/Revoked', value: '-', icon: '⛔', iconBg: 'bg-red-900/50', color: 'text-red-300' }
])

async function loadStats() {
  try {
    const res = await getStatistics()
    if (res.success) {
      const d = res.data
      stats.value[0].value = d.database?.totalDocuments ?? '-'
      stats.value[1].value = d.blockchain?.totalDocs ?? '-'
      stats.value[2].value = d.blockchain?.activeDocs ?? '-'
      stats.value[3].value = '-'
    }
  } catch {}
}

function handleUploaded() {
  fileListRef.value?.reload()
  loadStats()
}

function handleRevokeFromList(file) {
  // Buka modal detail dan arahkan ke tab access
  selectedFile.value = file
}

onMounted(() => {
  loadStats()
})
</script>
