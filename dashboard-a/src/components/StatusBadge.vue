<template>
  <!-- Badge status dengan warna berbeda -->
  <span :class="badgeClass" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold font-mono">
    <span :class="dotClass" class="w-1.5 h-1.5 rounded-full mr-1.5"></span>
    {{ label }}
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  status: {
    type: String,
    required: true
  }
})

// Konfigurasi warna per status
const statusConfig = {
  pending:   { badge: 'bg-yellow-900/50 text-yellow-300 border border-yellow-700/50', dot: 'bg-yellow-400', label: 'PENDING' },
  uploaded:  { badge: 'bg-blue-900/50 text-blue-300 border border-blue-700/50',       dot: 'bg-blue-400',   label: 'UPLOADED' },
  delivered: { badge: 'bg-green-900/50 text-green-300 border border-green-700/50',    dot: 'bg-green-400',  label: 'DELIVERED' },
  expired:   { badge: 'bg-red-900/50 text-red-300 border border-red-700/50',          dot: 'bg-red-400',    label: 'EXPIRED' },
  revoked:   { badge: 'bg-gray-700/50 text-gray-300 border border-gray-600/50',       dot: 'bg-gray-400',   label: 'REVOKED' }
}

const config = computed(() => statusConfig[props.status] || statusConfig.pending)
const badgeClass = computed(() => config.value.badge)
const dotClass = computed(() => config.value.dot)
const label = computed(() => config.value.label)
</script>
