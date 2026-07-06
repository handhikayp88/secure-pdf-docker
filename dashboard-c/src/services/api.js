import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  timeout: 60000
})

export async function calculateMathSteps(payload) {
  const r = await api.post('/math/calculate', payload)
  return r.data
}

export default api
