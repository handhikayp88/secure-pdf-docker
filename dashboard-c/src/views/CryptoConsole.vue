<template>
  <div class="min-h-screen bg-black text-green-400" style="font-family: 'Fira Code', monospace;">
    <!-- Scanline overlay -->
    <div class="fixed inset-0 pointer-events-none" style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,0,0.01) 2px, rgba(0,255,0,0.01) 4px); z-index: 1;"></div>

    <!-- Navbar -->
    <nav class="bg-black border-b border-green-900/50 px-6 py-3 flex items-center justify-between relative z-10">
      <div class="flex items-center gap-4">
        <div class="text-green-400 font-bold text-sm tracking-widest">
          <span class="text-green-600">[</span>CRYPTO<span class="text-green-600">]</span>
          <span class="text-green-700 ml-2 text-xs">MATH VISUALIZATION</span>
        </div>
        <span class="text-[10px] text-green-800 border border-green-900 px-2 py-0.5 rounded">Dashboard C</span>
      </div>

      <div class="flex items-center gap-3 text-[10px]">
        <!-- WS Status -->
        <span :class="['border px-2 py-1 rounded', wsStatus === 'connected' ? 'border-green-800 text-green-600' : 'border-red-900 text-red-700']">
          WS: {{ wsStatus.toUpperCase() }}
        </span>

        <!-- Demo button -->
        <button
          @click="runDemo"
          :disabled="demoRunning"
          class="border border-green-700 text-green-500 px-4 py-1 rounded hover:bg-green-900/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {{ demoRunning ? '⟳ RUNNING...' : '▶ RUN DEMO' }}
        </button>

        <a href="http://localhost:8080" target="_blank" class="border border-green-900 text-green-800 hover:text-green-600 px-3 py-1 rounded transition-colors">
          Dashboard A
        </a>
        <a href="http://localhost:8081" target="_blank" class="border border-green-900 text-green-800 hover:text-green-600 px-3 py-1 rounded transition-colors">
          Dashboard B
        </a>
      </div>
    </nav>

    <!-- Main content -->
    <div class="p-6 grid grid-cols-1 xl:grid-cols-2 gap-6 relative z-10">
      <!-- Left: Crypto Steps Timeline -->
      <div class="space-y-4">
        <div class="border-b border-green-900/40 pb-2 flex items-center justify-between">
          <h2 class="text-green-500 text-sm font-bold tracking-widest uppercase">
            ▸ Pipeline Kriptografi
          </h2>
          <button @click="cryptoSteps = []" class="text-[10px] text-green-800 hover:text-green-500 transition-colors">[CLEAR]</button>
        </div>

        <!-- Progress bar saat demo -->
        <div v-if="demoRunning" class="space-y-1">
          <div class="flex justify-between text-[10px]">
            <span class="text-green-700">{{ demoStepLabel }}</span>
            <span class="text-green-600">{{ demoProgress }}%</span>
          </div>
          <div class="w-full bg-green-950 rounded-full h-1">
            <div
              :style="{ width: demoProgress + '%' }"
              class="bg-green-500 h-1 rounded-full transition-all duration-500"
            ></div>
          </div>
        </div>

        <CryptoSteps :steps="cryptoSteps" />
      </div>

      <!-- Right: System Log -->
      <div class="space-y-4">
        <div class="border-b border-green-900/40 pb-2">
          <h2 class="text-green-500 text-sm font-bold tracking-widest uppercase">
            ▸ System Log
          </h2>
        </div>
        <SystemLog :logs="systemLogs" @clear="clearLogs" />

        <!-- Algorithm reference -->
        <div class="border-b border-green-900/40 pb-2 mt-4">
          <h2 class="text-green-500 text-sm font-bold tracking-widest uppercase">
            ▸ Algorithm Reference
          </h2>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <AlgorithmInfo
            v-for="alg in ['SHA-256', 'AES-256-GCM', 'RSA-2048-OAEP', 'RSA-SHA256']"
            :key="alg"
            :algorithm="alg"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import CryptoSteps from '../components/CryptoSteps.vue'
import SystemLog from '../components/SystemLog.vue'
import AlgorithmInfo from '../components/AlgorithmInfo.vue'
import { connect, disconnect, wsStatus, cryptoSteps as wsCryptoSteps, systemLogs as wsSystemLogs, addLog } from '../services/websocket.js'
import demoData from '../../demo-data.json'

const cryptoSteps = ref([])
const systemLogs = ref([])
const demoRunning = ref(false)
const demoProgress = ref(0)
const demoStepLabel = ref('')

// Sinkronisasi dari WebSocket
import { watch } from 'vue'
watch(wsCryptoSteps, (steps) => { cryptoSteps.value = steps }, { deep: true })
watch(wsSystemLogs, (logs) => { systemLogs.value = logs }, { deep: true })

// Jalankan demo mode — simulasi step-by-step
async function runDemo() {
  demoRunning.value = true
  demoProgress.value = 0
  cryptoSteps.value = []

  const steps = demoData.steps
  for (let i = 0; i < steps.length; i++) {
    const step = { ...steps[i], status: 'processing', id: Date.now() + i }
    demoStepLabel.value = `Memproses: ${step.algorithm}`

    // Tambah step sebagai processing
    cryptoSteps.value.push(step)
    addLog('CRYPTO', `Step ${i + 1}: ${step.algorithm} — ${step.input || ''}`)

    // Simulasi durasi
    await delay(step.duration || 300)

    // Update ke done
    cryptoSteps.value[cryptoSteps.value.length - 1] = { ...step, status: 'done' }
    demoProgress.value = Math.round(((i + 1) / steps.length) * 100)
  }

  addLog('INFO', 'Demo pipeline selesai!')
  demoRunning.value = false
}

function clearLogs() {
  systemLogs.value = []
  wsSystemLogs.value.splice(0)
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

onMounted(() => {
  connect()
  systemLogs.value = wsSystemLogs.value
  cryptoSteps.value = wsCryptoSteps.value
})

onUnmounted(() => disconnect())
</script>
