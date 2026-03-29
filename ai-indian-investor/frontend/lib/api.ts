import axios from 'axios'
import toast from 'react-hot-toast'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor — attach token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('ai-investor-auth')
        if (stored) {
          const { state } = JSON.parse(stored)
          if (state?.token) {
            config.headers.Authorization = `Bearer ${state.token}`
          }
        }
      } catch {}
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor — handle common errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.error || error.message

    if (status === 401) {
      // Token expired — clear auth and redirect
      if (typeof window !== 'undefined') {
        localStorage.removeItem('ai-investor-auth')
        window.location.href = '/login'
      }
    } else if (status === 403) {
      toast.error('You don\'t have permission to perform this action.')
    } else if (status === 429) {
      toast.error('Too many requests. Please slow down.')
    } else if (status >= 500) {
      toast.error('Server error. Please try again later.')
    } else if (status !== 400) {
      // Don't toast 400 — let forms handle validation errors
      if (message) toast.error(message)
    }

    return Promise.reject(error)
  }
)

export default api
