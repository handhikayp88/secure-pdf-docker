<template>
  <!-- Hex viewer dengan format: offset | hex bytes | ASCII -->
  <div class="bg-black rounded-lg overflow-hidden border border-green-900/40 text-[11px] font-mono">
    <!-- Header -->
    <div class="bg-green-950/30 border-b border-green-900/40 px-3 py-1.5 flex justify-between items-center">
      <span class="text-green-500">HEX VIEW — {{ totalBytes }} bytes</span>
      <button @click="copyHex" class="text-green-700 hover:text-green-400 text-[10px] transition-colors">
        [COPY]
      </button>
    </div>

    <!-- Content -->
    <div class="p-3 overflow-auto max-h-64">
      <div v-if="!data" class="text-green-900 italic">Tidak ada data</div>
      <div v-else>
        <div v-for="(line, idx) in hexLines" :key="idx" class="flex gap-3 hover:bg-green-950/20 px-1">
          <!-- Offset -->
          <span class="text-green-800 w-10 shrink-0">{{ line.offset }}</span>
          <!-- Hex bytes -->
          <span class="text-green-400 flex-1 tracking-widest">{{ line.hex }}</span>
          <!-- ASCII -->
          <span class="text-green-600 w-20 shrink-0 text-right">{{ line.ascii }}</span>
        </div>
        <div v-if="truncated" class="text-green-800 italic mt-1 px-1">
          ... [TRUNCATED — {{ totalBytes - maxBytes }} bytes tersembunyi]
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  data: { type: String, default: '' },       // Hex string
  bytesPerLine: { type: Number, default: 16 },
  maxBytes: { type: Number, default: 256 }    // Max bytes yang ditampilkan
})

const totalBytes = computed(() => (props.data?.length || 0) / 2)
const truncated = computed(() => totalBytes.value > props.maxBytes)

const hexLines = computed(() => {
  if (!props.data) return []

  // Potong hex string ke maxBytes
  const hex = props.data.replace(/[^0-9a-fA-F]/g, '').slice(0, props.maxBytes * 2)
  const lines = []
  const bpl = props.bytesPerLine

  for (let i = 0; i < hex.length; i += bpl * 2) {
    const chunk = hex.slice(i, i + bpl * 2)
    const bytes = chunk.match(/.{1,2}/g) || []
    const offset = (i / 2).toString(16).padStart(4, '0')

    // Hex format dengan spasi
    const hexStr = bytes.join(' ').padEnd(bpl * 3 - 1, ' ')

    // ASCII printable
    const ascii = bytes.map(b => {
      const code = parseInt(b, 16)
      return code >= 32 && code < 127 ? String.fromCharCode(code) : '.'
    }).join('')

    lines.push({ offset, hex: hexStr, ascii })
  }

  return lines
})

async function copyHex() {
  try {
    await navigator.clipboard.writeText(props.data)
  } catch {}
}
</script>
