// websocket.js — Service WebSocket dengan auto-reconnect (exponential backoff)
import { ref, readonly } from 'vue'

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws'

// State yang bisa diobservasi dari luar
export const wsStatus = ref('disconnected') // connected | disconnected | connecting
export const wsEvents = ref([])             // list event dari blockchain
export const wsLogs = ref([])               // system logs

let ws = null
let reconnectAttempts = 0
let reconnectTimer = null
const MAX_EVENTS = 100
const MAX_LOGS = 500

// Daftar subscriber untuk event baru
const subscribers = new Set()

/**
 * Subscribe ke event baru
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribe(callback) {
  subscribers.add(callback)
  return () => subscribers.delete(callback)
}

/**
 * Connect ke WebSocket backend
 */
export function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return

  wsStatus.value = 'connecting'
  console.log(`[WS] Menghubungkan ke ${WS_URL}... (attempt ${reconnectAttempts + 1})`)

  ws = new WebSocket(WS_URL)

  ws.onopen = () => {
    wsStatus.value = 'connected'
    reconnectAttempts = 0
    console.log('[WS] Terhubung!')
    addLog('INFO', 'WebSocket terhubung ke backend')
  }

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data)
      handleMessage(msg)
    } catch (e) {
      console.warn('[WS] Parse error:', e.message)
    }
  }

  ws.onerror = (err) => {
    console.error('[WS] Error:', err)
    addLog('ERROR', 'WebSocket error — cek koneksi backend')
  }

  ws.onclose = () => {
    wsStatus.value = 'disconnected'
    ws = null
    addLog('WARN', 'WebSocket terputus — mencoba reconnect...')
    scheduleReconnect()
  }
}

/**
 * Disconnect WebSocket
 */
export function disconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  if (ws) { ws.close(); ws = null }
  wsStatus.value = 'disconnected'
}

// Jadwalkan reconnect dengan exponential backoff
function scheduleReconnect() {
  const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000)
  reconnectAttempts++
  console.log(`[WS] Reconnect dalam ${delay}ms...`)
  reconnectTimer = setTimeout(connect, delay)
}

// Handle pesan masuk
function handleMessage(msg) {
  switch (msg.type) {
    case 'new_event':
      addEvent(msg.data || msg)
      break

    case 'heartbeat':
      // Tidak perlu action
      break

    case 'connection_status':
      addLog('INFO', msg.message || 'Status koneksi diperbarui')
      break

    case 'system_log':
      addLog(msg.level || 'INFO', msg.message)
      break

    case 'error':
      addLog('ERROR', msg.message)
      break

    default:
      // Treat semua unknown message sebagai potential event
      if (msg.event || msg.eventType) addEvent(msg)
  }
}

// Tambah event ke list (FIFO, max MAX_EVENTS)
function addEvent(data) {
  const event = {
    id: Date.now() + Math.random(),
    eventType: data.eventType || data.event || 'Unknown',
    docHash: data.docHash || data.returnValues?.docHash || '-',
    actor: data.actor || data.returnValues?.owner || data.returnValues?.institution || '-',
    txHash: data.txHash || data.transactionHash || '-',
    blockNumber: data.blockNumber || '-',
    timestamp: data.timestamp ? new Date(Number(data.timestamp) * 1000).toISOString() : new Date().toISOString(),
    metadata: data.metadata || null
  }

  wsEvents.value.unshift(event)
  if (wsEvents.value.length > MAX_EVENTS) wsEvents.value.pop()

  subscribers.forEach(fn => fn(event))
}

// Tambah log
function addLog(level, message) {
  wsLogs.value.unshift({
    id: Date.now() + Math.random(),
    level,
    message,
    timestamp: new Date().toISOString()
  })
  if (wsLogs.value.length > MAX_LOGS) wsLogs.value.pop()
}
