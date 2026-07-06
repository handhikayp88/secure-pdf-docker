<template>
  <div class="bg-slate-800 rounded-xl border border-slate-700 p-6">
    <h2 class="text-sm font-bold text-blue-400 font-mono uppercase tracking-wider mb-4 flex items-center gap-2">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
      </svg>
      Upload & Enkripsi File
    </h2>

    <form @submit.prevent="handleUpload" class="space-y-4">
      <!-- Drag & Drop Area -->
      <div
        @dragover.prevent="isDragging = true"
        @dragleave="isDragging = false"
        @drop.prevent="handleDrop"
        :class="['border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer',
          isDragging ? 'border-blue-400 bg-blue-900/20' : 'border-slate-600 hover:border-slate-500']"
        @click="$refs.fileInput.click()"
      >
        <input ref="fileInput" type="file" class="hidden" @change="handleFileSelect" />
        <div v-if="selectedFile" class="text-green-400">
          <svg class="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p class="text-sm font-mono">{{ selectedFile.name }}</p>
          <p class="text-xs text-slate-400 mt-1">{{ formatSize(selectedFile.size) }}</p>
        </div>
        <div v-else class="text-slate-500">
          <svg class="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p class="text-sm">Drag & drop file atau klik untuk pilih</p>
          <p class="text-xs mt-1">Semua tipe file diizinkan (max 100MB)</p>
        </div>
      </div>

      <!-- Recipient Address -->
      <div>
        <label class="block text-xs font-mono text-slate-400 mb-1">Alamat Penerima (Ethereum Address)</label>
        <input
          v-model="form.recipientAddress"
          type="text"
          placeholder="0x..."
          class="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm font-mono text-slate-200 focus:outline-none focus:border-blue-500 placeholder-slate-600"
          required
        />
      </div>

      <!-- Document Type & TTL -->
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-mono text-slate-400 mb-1">Tipe Dokumen</label>
          <select
            v-model="form.docType"
            class="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm font-mono text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="general">General</option>
            <option value="confidential">Confidential</option>
            <option value="secret">Secret</option>
            <option value="top_secret">Top Secret</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-mono text-slate-400 mb-1">TTL (Hari)</label>
          <input
            v-model.number="form.ttlDays"
            type="number"
            min="1"
            max="365"
            class="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm font-mono text-slate-200 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      <!-- Progress Bar -->
      <div v-if="uploading" class="space-y-1">
        <div class="flex justify-between text-xs font-mono text-slate-400">
          <span>{{ progressLabel }}</span>
          <span>{{ progress }}%</span>
        </div>
        <div class="w-full bg-slate-700 rounded-full h-2">
          <div
            :style="{ width: progress + '%' }"
            class="bg-blue-500 h-2 rounded-full transition-all duration-300"
          ></div>
        </div>
      </div>

      <!-- Error -->
      <div v-if="error" class="bg-red-900/30 border border-red-700 rounded-lg px-3 py-2 text-sm text-red-300 font-mono">
        {{ error }}
      </div>

      <!-- Submit Button -->
      <button
        type="submit"
        :disabled="uploading || !selectedFile"
        class="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-bold font-mono py-2.5 px-4 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
      >
        <svg v-if="!uploading" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
        <svg v-else class="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
        {{ uploading ? 'Mengenkripsi & Mengupload...' : 'Upload & Enkripsi' }}
      </button>
    </form>

    <!-- Modal Hasil Upload -->
    <div v-if="uploadResult" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" @click.self="uploadResult = null">
      <div class="bg-slate-800 border border-slate-600 rounded-xl p-6 max-w-lg w-full space-y-4">
        <h3 class="text-green-400 font-bold font-mono flex items-center gap-2">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Upload Berhasil!
        </h3>

        <div class="space-y-2 text-xs font-mono">
          <div class="bg-slate-900 rounded-lg p-3 space-y-1.5">
            <div class="flex gap-2">
              <span class="text-slate-500 w-28 shrink-0">Doc Hash:</span>
              <span class="text-blue-300 break-all">{{ uploadResult.docHash }}</span>
            </div>
            <div v-if="uploadResult.txHash" class="flex gap-2">
              <span class="text-slate-500 w-28 shrink-0">TX Hash:</span>
              <span class="text-purple-300 break-all">{{ uploadResult.txHash }}</span>
            </div>
            <div class="flex gap-2">
              <span class="text-slate-500 w-28 shrink-0">MinIO Path:</span>
              <span class="text-green-300 break-all">{{ uploadResult.minioPath }}</span>
            </div>
            <div class="flex gap-2">
              <span class="text-slate-500 w-28 shrink-0">Durasi:</span>
              <span class="text-yellow-300">{{ uploadResult.duration }}ms</span>
            </div>
          </div>
        </div>

        <div class="flex gap-2">
          <button
            @click="viewMathSteps"
            class="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-mono text-xs py-2 rounded-lg transition-colors"
          >
            View Math Steps (Dashboard C)
          </button>
          <button
            @click="uploadResult = null; $emit('uploaded')"
            class="flex-1 bg-slate-700 hover:bg-slate-600 text-slate-200 font-mono text-xs py-2 rounded-lg transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { uploadFile } from '../services/api.js'

const emit = defineEmits(['uploaded'])

// State
const selectedFile = ref(null)
const isDragging = ref(false)
const uploading = ref(false)
const progress = ref(0)
const progressLabel = ref('Menyiapkan...')
const error = ref(null)
const uploadResult = ref(null)

const form = ref({
  recipientAddress: '',
  docType: 'general',
  ttlDays: 1
})

// Handle file dari drag & drop
function handleDrop(e) {
  isDragging.value = false
  const file = e.dataTransfer.files[0]
  if (file) selectedFile.value = file
}

// Handle file dari input
function handleFileSelect(e) {
  const file = e.target.files[0]
  if (file) selectedFile.value = file
}

// Format ukuran file
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
}

// Upload file
async function handleUpload() {
  if (!selectedFile.value || !form.value.recipientAddress) return

  uploading.value = true
  progress.value = 0
  error.value = null

  try {
    progressLabel.value = 'Mengenkripsi file...'
    const ttlSeconds = form.value.ttlDays * 86400

    const result = await uploadFile(
      selectedFile.value,
      {
        recipientAddress: form.value.recipientAddress,
        docType: form.value.docType,
        ttl: ttlSeconds
      },
      (pct) => {
        progress.value = pct
        progressLabel.value = pct < 50 ? 'Mengenkripsi file...' : 'Mengupload ke server...'
      }
    )

    if (result.success) {
      uploadResult.value = result.data
      progress.value = 100
      progressLabel.value = 'Selesai!'
      // Reset form
      selectedFile.value = null
      form.value.recipientAddress = ''
    } else {
      throw new Error(result.error || 'Upload gagal')
    }
  } catch (e) {
    error.value = e.message
  } finally {
    uploading.value = false
  }
}

// Buka Dashboard C untuk melihat math steps
function viewMathSteps() {
  window.open('http://localhost:8082', '_blank')
}
</script>
