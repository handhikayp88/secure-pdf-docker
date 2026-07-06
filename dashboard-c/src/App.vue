<template>
  <CryptoConsole />
</template>

<script setup>
import CryptoConsole from './views/CryptoConsole.vue'
</script>

<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #000; color: #4ade80; font-family: 'Fira Code', monospace; }
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: #000; }
::-webkit-scrollbar-thumb { background: #14532d; border-radius: 2px; }
</style>
