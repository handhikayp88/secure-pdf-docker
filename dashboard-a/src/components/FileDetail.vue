<template>
  <!-- Modal overlay -->
  <div v-if="file" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" @click.self="$emit('close')">
    <div class="bg-slate-800 border border-slate-600 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
      <!-- Header -->
      <div class="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
        <h3 class="font-bold text-blue-400 font-mono text-sm uppercase tracking-wider">Detail Dokumen</h3>
        <button @click="$emit('close')" class="text-slate-500 hover:text-slate-300 transition-colors">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Tabs -->
      <div class="flex border-b border-slate-700 text-xs font-mono">
        <button
          v-for="tab in tabs" :key="tab.id"
          @click="activeTab = tab.id"
          :class="['px-5 py-3 transition-colors',
            activeTab === tab.id
              ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-900/10'
              : 'text-slate-500 hover:text-slate-300']"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Content -->
      <div class="overflow-y-auto flex-1 p-5 space-y-3 text-xs font-mono">

        <!-- Tab: Info -->
        <template v-if="activeTab === 'info'">
          <div class="grid grid-cols-3 gap-2">
            <InfoRow label="Filename" :value="file.original_filename" copy />
            <InfoRow label="Doc Hash" :value="file.doc_hash" copy />
            <InfoRow label="Status">
              <StatusBadge :status="file.status" />
            </InfoRow>
            <InfoRow label="Ukuran File" :value="formatSize(file.file_size)" />
            <InfoRow label="Ukuran Enkripsi" :value="formatSize(file.encrypted_size)" />
            <InfoRow label="Tipe Dokumen" :value="file.doc_type" />
            <InfoRow label="Pengirim" :value="file.sender_address" copy />
            <InfoRow label="Penerima" :value="file.receiver_address" copy />
            <InfoRow label="TX Hash" :value="file.tx_hash" copy />
            <InfoRow label="Block" :value="file.block_number" />
            <InfoRow label="MinIO Path" :value="file.minio_path" />
            <InfoRow label="Nonce (GCM)" :value="file.nonce" />
            <InfoRow label="Auth Tag" :value="file.auth_tag" />
            <InfoRow label="Dibuat" :value="formatDate(file.created_at)" />
            <InfoRow label="Kedaluwarsa" :value="formatDate(file.expires_at)" />
          </div>
        </template>

        <!-- Tab: Access Control -->
        <template v-if="activeTab === 'access'">
          <div class="bg-slate-900 rounded-lg p-3 space-y-2">
            <p class="text-slate-400 mb-3">Grant akses ke instansi lain:</p>
            <div class="flex gap-2">
              <input
                v-model="grantAddress"
                type="text"
                placeholder="0x... (Ethereum address)"
                class="flex-1 bg-slate-800 border border-slate-600 rounded px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
              />
              <button
                @click="handleGrant"
                :disabled="grantLoading"
                class="bg-green-600 hover:bg-green-500 disabled:bg-slate-700 px-4 py-2 rounded text-white transition-colors"
              >
                Grant
              </button>
            </div>
          </div>

          <div class="bg-slate-900 rounded-lg p-3">
            <p class="text-slate-400 mb-2">Revoke akses:</p>
            <div class="flex gap-2">
              <input
                v-model="revokeAddress"
                type="text"
                placeholder="0x... (Ethereum address)"
                class="flex-1 bg-slate-800 border border-slate-600 rounded px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
              />
              <button
                @click="handleRevoke"
                :disabled="revokeLoading"
                class="bg-red-700 hover:bg-red-600 disabled:bg-slate-700 px-4 py-2 rounded text-white transition-colors"
              >
                Revoke
              </button>
            </div>
          </div>

          <div v-if="accessMsg" class="text-green-400">{{ accessMsg }}</div>
          <div v-if="accessError" class="text-red-400">{{ accessError }}</div>
        </template>

        <!-- Tab: Audit Log -->
        <template v-if="activeTab === 'audit'">
          <div v-if="loadingLogs" class="text-slate-500 text-center py-4">Memuat log...</div>
          <div v-else-if="!auditLogs.length" class="text-slate-500 text-center py-4 italic">Belum ada log.</div>
          <div v-else class="space-y-2">
            <div
              v-for="(log, idx) in auditLogs"
              :key="idx"
              class="flex gap-3 bg-slate-900 rounded-lg p-3"
            >
              <div class="shrink-0 w-20 text-slate-500">{{ formatTime(log.created_at) }}</div>
              <div>
                <span :class="actionColor(log.action)" class="font-bold uppercase">{{ log.action }}</span>
                <span class="text-slate-400 ml-2">{{ truncateHash(log.accessor_address) }}</span>
                <div v-if="log.tx_hash" class="text-purple-300 mt-0.5">{{ truncateHash(log.tx_hash) }}</div>
              </div>
            </div>
          </div>
        </template>

      </div>

      <!-- Footer -->
      <div class="px-5 py-3 border-t border-slate-700 flex justify-end">
        <button @click="$emit('close')" class="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded text-slate-300 transition-colors text-xs font-mono">
          Tutup
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { getAuditEvents, grantAccess, revokeAccess } from '../services/api.js'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({ file: Object })
const emit = defineEmits(['close'])

const tabs = [
  { id: 'info', label: 'Info' },
  { id: 'access', label: 'Access Control' },
  { id: 'audit', label: 'Audit Log' }
]
const activeTab = ref('info')
const auditLogs = ref([])
const loadingLogs = ref(false)
const grantAddress = ref('')
const revokeAddress = ref('')
const grantLoading = ref(false)
const revokeLoading = ref(false)
const accessMsg = ref(null)
const accessError = ref(null)

// Muat audit logs saat tab audit dibuka
watch(activeTab, async (tab) => {
  if (tab === 'audit' && props.file) {
    loadingLogs.value = true
    try {
      const res = await getAuditEvents(props.file.doc_hash)
      auditLogs.value = res.data?.databaseLogs || []
    } catch { auditLogs.value = [] }
    finally { loadingLogs.value = false }
  }
})

async function handleGrant() {
  if (!grantAddress.value) return
  grantLoading.value = true
  accessMsg.value = null
  accessError.value = null
  try {
    await grantAccess(props.file.doc_hash, { institution: grantAddress.value, duration: 86400, canShare: false })
    accessMsg.value = 'Akses berhasil diberikan!'
    grantAddress.value = ''
  } catch (e) { accessError.value = e.message }
  finally { grantLoading.value = false }
}

async function handleRevoke() {
  if (!revokeAddress.value) return
  revokeLoading.value = true
  accessMsg.value = null
  accessError.value = null
  try {
    await revokeAccess(props.file.doc_hash, { institution: revokeAddress.value })
    accessMsg.value = 'Akses berhasil dicabut!'
    revokeAddress.value = ''
  } catch (e) { accessError.value = e.message }
  finally { revokeLoading.value = false }
}

function formatSize(bytes) {
  if (!bytes) return '-'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function formatDate(d) {
  if (!d) return '-'
  return new Date(d).toLocaleString('id-ID')
}

function formatTime(d) {
  if (!d) return '-'
  return new Date(d).toLocaleTimeString('id-ID')
}

function truncateHash(h) {
  if (!h) return '-'
  return h.length > 12 ? h.slice(0, 6) + '...' + h.slice(-4) : h
}

function actionColor(action) {
  const map = { upload: 'text-blue-400', download: 'text-green-400', grant_access: 'text-yellow-400', revoke_access: 'text-red-400' }
  return map[action] || 'text-slate-400'
}
</script>

<!-- InfoRow helper component (inline) -->
<script>
// Komponen InfoRow didefinisikan inline sebagai reusable di dalam modul ini
</script>
