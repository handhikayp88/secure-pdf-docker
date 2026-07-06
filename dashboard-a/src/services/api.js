// api.js — Service untuk komunikasi dengan Backend API
import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' }
})

// Interceptor request — log setiap request
api.interceptors.request.use(config => {
  console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`)
  return config
})

// Interceptor response — normalisasi error
api.interceptors.response.use(
  response => response,
  error => {
    const msg = error.response?.data?.error || error.message || 'Terjadi kesalahan'
    console.error(`[API] Error: ${msg}`)
    return Promise.reject(new Error(msg))
  }
)

// ============================================================
// FILE ENDPOINTS
// ============================================================

/**
 * Upload file terenkripsi ke backend
 * @param {File} file
 * @param {object} params - { recipientAddress, docType, ttl }
 * @param {function} onProgress - callback progress
 */
export async function uploadFile(file, params, onProgress) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('recipientAddress', params.recipientAddress)
  formData.append('docType', params.docType || 'general')
  formData.append('ttl', params.ttl || 86400)

  const response = await api.post('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: e => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }
  })
  return response.data
}

/**
 * List dokumen dengan filter
 */
export async function listFiles(params = {}) {
  const response = await api.get('/files/list', { params })
  return response.data
}

/**
 * Ambil detail dokumen berdasarkan docHash
 */
export async function getFile(docHash) {
  const response = await api.get(`/files/${docHash}`)
  return response.data
}

/**
 * Download dan dekripsi file
 */
export async function downloadFile(docHash) {
  const response = await api.get(`/files/${docHash}/download`, {
    responseType: 'blob',
    timeout: 120000
  })
  return response
}

/**
 * Grant akses ke instansi lain
 */
export async function grantAccess(docHash, payload) {
  const response = await api.post(`/files/${docHash}/grant-access`, payload)
  return response.data
}

/**
 * Revoke akses dari instansi
 */
export async function revokeAccess(docHash, payload) {
  const response = await api.post(`/files/${docHash}/revoke-access`, payload)
  return response.data
}

// ============================================================
// AUDIT ENDPOINTS
// ============================================================

export async function getAuditEvents(docHash) {
  const response = await api.get(docHash ? `/audit/events/${docHash}` : '/audit/events')
  return response.data
}

export async function getStatistics() {
  const response = await api.get('/audit/statistics')
  return response.data
}

export default api
