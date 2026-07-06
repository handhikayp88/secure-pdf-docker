<template>
  <!-- Modal -->
  <div v-if="tx" class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" @click.self="$emit('close')">
    <div class="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
        <h3 class="font-bold text-cyan-400 font-mono text-sm">Detail Transaksi</h3>
        <button @click="$emit('close')" class="text-slate-500 hover:text-slate-300">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>

      <div class="p-5 space-y-2 text-xs font-mono max-h-[70vh] overflow-y-auto">
        <TxRow label="TX Hash" :value="tx.txHash || tx.transactionHash" copy />
        <TxRow label="Block Number" :value="tx.blockNumber" />
        <TxRow label="Gas Used" :value="tx.gasUsed" />
        <TxRow label="Gas Price" :value="tx.gasPrice ? tx.gasPrice + ' wei' : '-'" />
        <TxRow label="Event Type" :value="tx.eventType" />
        <TxRow label="Doc Hash" :value="tx.docHash" copy />
        <TxRow label="Actor" :value="tx.actor" copy />
        <TxRow label="Timestamp" :value="formatDate(tx.timestamp)" />
        <TxRow label="Status" :value="tx.status || 'success'" />
        <div v-if="tx.metadata" class="bg-slate-800 rounded p-3 mt-2">
          <div class="text-slate-500 mb-1">Metadata:</div>
          <pre class="text-slate-300 text-[10px] whitespace-pre-wrap">{{ JSON.stringify(tx.metadata, null, 2) }}</pre>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({ tx: Object })
defineEmits(['close'])

function formatDate(ts) {
  if (!ts) return '-'
  const d = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts)
  return d.toLocaleString('id-ID')
}

// TxRow inline
</script>

<!-- Komponen TxRow helper (dipakai di template di atas, di-define di sini sebagai workaround) -->
