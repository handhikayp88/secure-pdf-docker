<template>
  <div class="space-y-3">
    <!-- Empty state -->
    <div v-if="!steps.length" class="text-green-900 italic text-xs font-mono text-center py-8">
      Belum ada langkah kriptografi. Jalankan demo atau upload file dari Dashboard A.
    </div>

    <!-- Step list -->
    <div
      v-for="(step, idx) in steps"
      :key="step.id || idx"
      class="border border-green-900/40 rounded-xl overflow-hidden bg-black/60"
    >
      <!-- Step header -->
      <div
        @click="toggleExpand(idx)"
        class="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-green-950/20 transition-colors"
      >
        <!-- Status indicator -->
        <div :class="['w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm', stepBg(step.status)]">
          {{ step.status === 'done' ? '✓' : step.status === 'processing' ? '⟳' : '○' }}
        </div>

        <!-- Step info -->
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-green-400 font-mono font-bold text-xs">Step {{ idx + 1 }}: {{ step.algorithm || step.name }}</span>
            <span class="text-[10px] font-mono bg-green-900/30 text-green-600 px-2 py-0.5 rounded">{{ step.algorithm }}</span>
            <span v-if="step.duration" class="text-[10px] font-mono text-green-800">{{ step.duration }}ms</span>
          </div>
          <div class="text-green-800 text-[10px] font-mono mt-0.5">
            Input: {{ step.input || '-' }}
          </div>
        </div>

        <!-- Toggle icon -->
        <svg
          :class="['w-4 h-4 text-green-700 transition-transform shrink-0', expanded[idx] ? 'rotate-180' : '']"
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
        </svg>
      </div>

      <!-- Expanded content -->
      <div v-if="expanded[idx]" class="border-t border-green-900/40 p-4 space-y-3">
        <!-- Output text -->
        <div class="text-[10px] font-mono">
          <span class="text-green-700">Output: </span>
          <span class="text-green-400">{{ step.output }}</span>
        </div>

        <!-- Algorithm info -->
        <AlgorithmInfo :algorithm="step.algorithm" />

        <!-- Tab selector untuk data -->
        <div v-if="step.rawHex">
          <MathPanel :raw-hex="cleanHex(step.rawHex)" :title="step.algorithm + ' — Output'" />
        </div>

        <!-- Copy button -->
        <button
          v-if="step.rawHex"
          @click="copyHex(step.rawHex)"
          class="text-[10px] font-mono text-green-700 hover:text-green-400 transition-colors border border-green-900/40 px-3 py-1 rounded"
        >
          [COPY RAW OUTPUT]
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import AlgorithmInfo from './AlgorithmInfo.vue'
import MathPanel from './MathPanel.vue'

const props = defineProps({
  steps: { type: Array, default: () => [] }
})

const expanded = ref({})

function toggleExpand(idx) {
  expanded.value[idx] = !expanded.value[idx]
}

function stepBg(status) {
  if (status === 'done') return 'bg-green-900/60 text-green-400'
  if (status === 'processing') return 'bg-yellow-900/60 text-yellow-400 animate-spin'
  return 'bg-slate-800 text-slate-500'
}

function cleanHex(raw) {
  // Ambil hanya hex chars, hapus " ... [TRUNCATED]" dll
  return (raw || '').replace(/\.\.\.\s*\[TRUNCATED\]/g, '').replace(/[^0-9a-fA-F]/g, '')
}

async function copyHex(raw) {
  try {
    await navigator.clipboard.writeText(raw)
  } catch {}
}
</script>
