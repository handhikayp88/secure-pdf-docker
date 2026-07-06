<template>
  <div class="bg-black rounded-xl border border-green-900/40 overflow-hidden">
    <!-- Header -->
    <div class="bg-green-950/20 border-b border-green-900/40 px-4 py-2 flex items-center justify-between">
      <div class="flex items-center gap-2 text-xs font-mono">
        <span class="text-green-400 animate-pulse font-bold">▶ MATH PANEL</span>
        <span class="text-green-800">{{ title }}</span>
      </div>
      <div class="flex gap-1">
        <button
          v-for="tab in tabs" :key="tab"
          @click="activeTab = tab"
          :class="['px-2 py-0.5 rounded text-[10px] font-mono transition-colors',
            activeTab === tab ? 'bg-green-800 text-green-200' : 'text-green-800 hover:text-green-500']"
        >
          {{ tab }}
        </button>
      </div>
    </div>

    <!-- Content -->
    <div class="p-4 overflow-auto max-h-72">
      <div v-if="!rawHex" class="text-green-900 italic text-[10px] font-mono">Tidak ada data</div>

      <!-- HEX TAB -->
      <HexViewer v-else-if="activeTab === 'HEX'" :data="rawHex" :max-bytes="512" />

      <!-- BINARY TAB -->
      <BinaryViewer v-else-if="activeTab === 'BINARY'" :data="rawHex" />

      <!-- ASCII TAB -->
      <pre v-else-if="activeTab === 'ASCII'" class="text-green-400 text-[10px] whitespace-pre-wrap break-all leading-relaxed">{{ asciiView }}</pre>

      <!-- DECIMAL TAB -->
      <div v-else-if="activeTab === 'DECIMAL'" class="text-green-400 text-[10px] font-mono flex flex-wrap gap-1">
        <span v-for="(b, i) in decimalBytes" :key="i" class="text-green-600">{{ b }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import HexViewer from './HexViewer.vue'
import BinaryViewer from './BinaryViewer.vue'

const props = defineProps({
  rawHex: { type: String, default: '' },
  title:  { type: String, default: 'Output Data' }
})

const tabs = ['HEX', 'BINARY', 'ASCII', 'DECIMAL']
const activeTab = ref('HEX')

const asciiView = computed(() => {
  if (!props.rawHex) return ''
  const hex = props.rawHex.replace(/[^0-9a-fA-F]/g, '').slice(0, 2048)
  const bytes = hex.match(/.{1,2}/g) || []
  return bytes.map(b => {
    const code = parseInt(b, 16)
    return code >= 32 && code < 127 ? String.fromCharCode(code) : '.'
  }).join('')
})

const decimalBytes = computed(() => {
  if (!props.rawHex) return []
  const hex = props.rawHex.replace(/[^0-9a-fA-F]/g, '').slice(0, 512)
  return (hex.match(/.{1,2}/g) || []).map(b => parseInt(b, 16))
})
</script>
