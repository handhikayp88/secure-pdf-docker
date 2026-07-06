<template>
  <div class="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
    <!-- Header & Filter -->
    <div class="px-4 py-3 bg-slate-900/60 border-b border-slate-700 flex flex-wrap items-center gap-3">
      <h2 class="text-sm font-bold text-blue-400 font-mono uppercase tracking-wider flex-1">
        History Transaksi File
        <span class="ml-2 text-slate-500 font-normal text-xs">(auto-refresh 5s)</span>
      </h2>

      <!-- Search -->
      <input
        v-model="search"
        type="text"
        placeholder="Cari hash / filename..."
        class="bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 w-48 focus:outline-none focus:border-blue-500 placeholder-slate-600"
      />

      <!-- Filter Status -->
      <select
        v-model="filterStatus"
        class="bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
      >
        <option value="">Semua Status</option>
        <option value="pending">Pending</option>
        <option value="uploaded">Uploaded</option>
        <option value="delivered">Delivered</option>
        <option value="expired">Expired</option>
        <option value="revoked">Revoked</option>
      </select>

      <!-- Refresh -->
      <button
        @click="loadFiles"
        :class="['p-1.5 rounded-lg border transition-colors text-xs font-mono',
          loading ? 'border-blue-600 text-blue-400' : 'border-slate-600 text-slate-400 hover:border-slate-500']"
      >
        <svg :class="['w-4 h-4', loading && 'animate-spin']" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </button>
    </div>

    <!-- Table -->
    <div class="overflow-x-auto">
      <table class="w-full text-left text-xs font-mono">
        <thead class="bg-slate-900/40 text-slate-400 border-b border-slate-700">
          <tr>
            <th class="px-4 py-3">Filename</th>
            <th class="px-4 py-3">From</th>
            <th class="px-4 py-3">To</th>
            <th class="px-4 py-3">Size</th>
            <th class="px-4 py-3">TX Hash</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3">Waktu</th>
            <th class="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-700/60 text-slate-300">
          <!-- Loading skeleton -->
          <tr v-if="loading && !files.length" v-for="n in 5" :key="'sk-' + n">
            <td colspan="8" class="px-4 py-3">
              <div class="h-3 bg-slate-700 rounded animate-pulse"></div>
            </td>
          </tr>

          <!-- Empty state -->
          <tr v-else-if="!loading && !filteredFiles.length">
            <td colspan="8" class="px-4 py-8 text-center text-slate-500 italic">
              Belum ada transaksi file.
            </td>
          </tr>

          <!-- Data rows -->
          <tr
            v-for="file in paginatedFiles"
            :key="file.doc_hash"
            class="hover:bg-slate-700/30 transition-colors"
          >
            <td class="px-4 py-3 max-w-[150px]">
              <span :title="file.original_filename" class="truncate block">
                {{ file.original_filename || '-' }}
              </span>
            </td>
            <td class="px-4 py-3">
              <span :title="file.sender_address" class="text-blue-300">
                {{ truncateHash(file.sender_address) }}
              </span>
            </td>
            <td class="px-4 py-3">
              <span :title="file.receiver_address" class="text-green-300">
                {{ truncateHash(file.receiver_address) }}
              </span>
            </td>
            <td class="px-4 py-3 text-slate-400">{{ formatSize(file.file_size) }}</td>
            <td class="px-4 py-3">
              <span
                v-if="file.tx_hash"
                :title="file.tx_hash"
                class="text-purple-300 cursor-pointer hover:text-purple-200"
                @click="copyToClipboard(file.tx_hash)"
              >
                {{ truncateHash(file.tx_hash) }}
              </span>
              <span v-else class="text-slate-600">-</span>
            </td>
            <td class="px-4 py-3">
              <StatusBadge :status="file.status" />
            </td>
            <td class="px-4 py-3 text-slate-400">{{ formatDate(file.created_at) }}</td>
            <td class="px-4 py-3">
              <div class="flex gap-1 justify-end">
                <button
                  @click="$emit('view-detail', file)"
                  class="px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded text-[10px] text-slate-300 transition-colors"
                >
                  Detail
                </button>
                <button
                  @click="handleDownload(file)"
                  :disabled="file.status === 'revoked' || file.status === 'expired'"
                  class="px-2 py-1 bg-blue-700/60 hover:bg-blue-700 disabled:bg-slate-700 disabled:cursor-not-allowed rounded text-[10px] text-blue-300 transition-colors"
                >
                  Unduh
                </button>
                <button
                  v-if="file.status === 'uploaded' || file.status === 'delivered'"
                  @click="$emit('revoke', file)"
                  class="px-2 py-1 bg-red-900/50 hover:bg-red-900/80 rounded text-[10px] text-red-300 transition-colors"
                >
                  Revoke
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div class="px-4 py-3 border-t border-slate-700 flex items-center justify-between text-xs font-mono text-slate-400">
      <span>{{ filteredFiles.length }} dokumen</span>
      <div class="flex gap-1">
        <button
          v-for="page in totalPages" :key="page"
          @click="currentPage = page"
          :class="['px-2.5 py-1 rounded transition-colors',
            currentPage === page ? 'bg-blue-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300']"
        >
          {{ page }}
        </button>
      </div>
    </div>

    <!-- Toast -->
    <div v-if="toast" class="fixed bottom-4 right-4 bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-sm font-mono text-slate-200 shadow-xl z-50">
      {{ toast }}
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { listFiles, downloadFile } from '../services/api.js'
import StatusBadge from './StatusBadge.vue'

const emit = defineEmits(['view-detail', 'revoke'])

// State
const files = ref([])
const loading = ref(false)
const search = ref('')
const filterStatus = ref('')
const currentPage = ref(1)
const toast = ref(null)
const PAGE_SIZE = 10

// Auto-refresh setiap 5 detik
let refreshTimer = null

// Filter + search
const filteredFiles = computed(() => {
  let result = files.value
  if (filterStatus.value) result = result.filter(f => f.status === filterStatus.value)
  if (search.value) {
    const q = search.value.toLowerCase()
    result = result.filter(f =>
      (f.original_filename || '').toLowerCase().includes(q) ||
      (f.doc_hash || '').toLowerCase().includes(q)
    )
  }
  return result
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredFiles.value.length / PAGE_SIZE)))

const paginatedFiles = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredFiles.value.slice(start, start + PAGE_SIZE)
})

// Load data
async function loadFiles() {
  loading.value = true
  try {
    const result = await listFiles({ limit: 100, status: filterStatus.value || undefined })
    if (result.success) files.value = result.data || []
  } catch {
    // silent - mungkin backend belum ready
  } finally {
    loading.value = false
  }
}

// Download file
async function handleDownload(file) {
  try {
    showToast('Mendekripsi dan mengunduh file...')
    const response = await downloadFile(file.doc_hash)
    const url = window.URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = file.original_filename || 'downloaded-file'
    link.click()
    window.URL.revokeObjectURL(url)
    showToast('File berhasil diunduh!')
  } catch (e) {
    showToast('Gagal mengunduh: ' + e.message)
  }
}

// Copy ke clipboard
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    showToast('Disalin ke clipboard!')
  } catch {}
}

// Toast notification
function showToast(msg) {
  toast.value = msg
  setTimeout(() => { toast.value = null }, 3000)
}

// Format helpers
function truncateHash(hash) {
  if (!hash) return '-'
  return hash.length > 12 ? hash.slice(0, 6) + '...' + hash.slice(-4) : hash
}

function formatSize(bytes) {
  if (!bytes) return '-'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function formatDate(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return d.toLocaleString('id-ID', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

// Lifecycle
onMounted(() => {
  loadFiles()
  refreshTimer = setInterval(loadFiles, 5000)
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})

// Expose reload untuk parent
defineExpose({ reload: loadFiles })
</script>
