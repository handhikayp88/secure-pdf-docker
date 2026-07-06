import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  timeout: 30000
})

export async function getEvents(docHash) {
  const url = docHash ? `/audit/events/${docHash}` : '/audit/events'
  const r = await api.get(url)
  return r.data
}

export async function getTransaction(txHash) {
  const r = await api.get(`/audit/transactions/${txHash}`)
  return r.data
}

export async function getStatistics() {
  const r = await api.get('/audit/statistics')
  return r.data
}

export default api
