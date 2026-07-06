<template>
  <div class="bg-slate-900/50 border border-green-900/30 rounded-lg p-3 text-[10px] font-mono">
    <div class="text-green-600 font-bold mb-2 uppercase tracking-wider">{{ info.name }}</div>
    <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-green-800">
      <span>Key Size:</span><span class="text-green-500">{{ info.keySize }}</span>
      <span>Block Size:</span><span class="text-green-500">{{ info.blockSize }}</span>
      <span>Security:</span><span class="text-green-400">{{ info.security }}</span>
      <span>Mode:</span><span class="text-green-500">{{ info.mode }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  algorithm: { type: String, default: 'AES-256-GCM' }
})

const algorithmDB = {
  'SHA-256': { name: 'SHA-256 (Secure Hash Algorithm)', keySize: 'N/A', blockSize: '512 bits', security: '128-bit (collision)', mode: 'Hash' },
  'CSPRNG': { name: 'CSPRNG (crypto.randomBytes)', keySize: '256 bits', blockSize: 'N/A', security: 'Cryptographically Secure', mode: 'RNG' },
  'AES-256-GCM': { name: 'AES-256-GCM', keySize: '256 bits', blockSize: '128 bits', security: '256-bit symmetric', mode: 'AEAD' },
  'RSA-2048-OAEP': { name: 'RSA-2048-OAEP', keySize: '2048 bits', blockSize: '256 bytes', security: '112-bit equiv.', mode: 'Asymmetric' },
  'RSA-SHA256': { name: 'RSA-SHA256 Signature', keySize: '2048 bits', blockSize: '256 bytes', security: '112-bit equiv.', mode: 'Signature' },
  'Ethereum TX': { name: 'Ethereum Transaction', keySize: 'secp256k1', blockSize: 'N/A', security: '128-bit equiv.', mode: 'Blockchain' }
}

const info = computed(() => algorithmDB[props.algorithm] || algorithmDB['AES-256-GCM'])
</script>
