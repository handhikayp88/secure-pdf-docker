// WebSocket service untuk Dashboard C — sama seperti B
import { ref } from 'vue'

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws'

export const wsStatus = ref('disconnected')
export const cryptoSteps = ref([])  // Steps dari backend
export const systemLogs = ref([])   // System logs

let ws = null
let reconnectAttempts = 0
let reconnectTimer = null

export function connect() {
  if (ws && ws.readyState <= 1) return
  wsStatus.value = 'connecting'
  ws = new WebSocket(WS_URL)

  ws.onopen = () => {
    wsStatus.value = 'connected'
    reconnectAttempts = 0
    addLog('INFO', 'WebSocket terhubung ke backend')
  }

  ws.onmessage = (e) => {
    try { handleMsg(JSON.parse(e.data)) } catch {}
  }

  ws.onclose = () => {
    wsStatus.value = 'disconnected'
    ws = null
    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts++), 30000)
    reconnectTimer = setTimeout(connect, delay)
  }

  ws.onerror = () => {
    addLog('ERROR', 'WebSocket error')
  }
}

export function disconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  if (ws) { ws.close(); ws = null }
}

function handleMsg(msg) {
  switch (msg.type) {
    case 'crypto_step':
      addCryptoStep(msg.data)
      break
    case 'system_log':
      addLog(msg.level || 'INFO', msg.message)
      break
    case 'new_event':
      addLog('BLOCKCHAIN', `Event: ${msg.data?.eventType || 'Unknown'} | TX: ${(msg.data?.txHash || '-').slice(0, 10)}...`)
      break
    case 'heartbeat':
      break
    case 'connection_status':
      addLog('INFO', msg.message)
      break
    default:
      if (msg.message) addLog(msg.level || 'INFO', msg.message)
  }
}

function addCryptoStep(step) {
  cryptoSteps.value.unshift({ ...step, id: Date.now() })
  if (cryptoSteps.value.length > 50) cryptoSteps.value.pop()
}

export function addLog(level, message) {
  systemLogs.value.unshift({
    id: Date.now() + Math.random(),
    level,
    message,
    timestamp: new Date().toISOString()
  })
  if (systemLogs.value.length > 500) systemLogs.value.pop()
}
