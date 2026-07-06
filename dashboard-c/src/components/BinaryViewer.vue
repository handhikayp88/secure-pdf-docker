<template>
  <div class="bg-black rounded-lg border border-green-900/40 text-[10px] font-mono overflow-hidden">
    <div class="bg-green-950/30 border-b border-green-900/40 px-3 py-1.5">
      <span class="text-green-500">BINARY VIEW</span>
    </div>
    <div class="p-3 overflow-auto max-h-48">
      <div v-if="!data" class="text-green-900 italic">Tidak ada data</div>
      <div v-else class="space-y-0.5">
        <div v-for="(group, idx) in binaryGroups" :key="idx" class="flex gap-2">
          <span class="text-green-800 w-6 shrink-0">{{ idx }}</span>
          <span>
            <span
              v-for="(bit, bIdx) in group"
              :key="bIdx"
              :class="bit === '1' ? 'text-green-400' : 'text-green-900'"
            >{{ bit }}</span>
            <span v-if="bIdx !== group.length - 1" class="text-green-800"> </span>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  data: { type: String, default: '' }  // Hex string
})

const binaryGroups = computed(() => {
  if (!props.data) return []
  const hex = props.data.replace(/[^0-9a-fA-F]/g, '').slice(0, 128) // max 64 bytes display
  const bytes = hex.match(/.{1,2}/g) || []
  return bytes.map(b => parseInt(b, 16).toString(2).padStart(8, '0').split(''))
})
</script>
