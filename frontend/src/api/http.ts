import axios, { AxiosInstance, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios'

declare module 'axios' {
  interface AxiosRequestConfig {
    // 401이어도 로그인 화면으로 보내지 않음 (공개 화면에서 로그인 상태만 확인할 때)
    skipLoginRedirect?: boolean
    // 로그인 없이도 볼 수 있는 요청. 로그인이 만료됐으면 토큰 없이 다시 요청함
    publicRequest?: boolean
  }
}

type RetriableRequest = InternalAxiosRequestConfig & { _retried?: boolean }

function clearSession(request?: RetriableRequest) {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  if (request?.publicRequest) {
    request._retried = true
    request.headers.delete('Authorization')
    return httpClient.request(request)
  }
  if (!request?.skipLoginRedirect && window.location.pathname !== '/login') {
    window.location.href = '/login'
  }
  return undefined
}

// API Base URL from environment variable
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, '')

// Create axios instance
export const httpClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
httpClient.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    
    // Log request in development (no body: it can contain passwords)
    if (import.meta.env.DEV) {
      console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`)
    }
    
    return config
  },
  (error) => {
    console.error('❌ Request Error:', error)
    return Promise.reject(error)
  }
)

// Response interceptor
httpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Log response in development (no body: it can contain tokens)
    if (import.meta.env.DEV) {
      console.log(`✅ API Response: ${response.status} ${response.config.url}`)
    }
    
    return response
  },
  async (error: AxiosError) => {
    // Log error details
    console.error('❌ API Error:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: error.config?.url,
      method: error.config?.method,
      data: error.response?.data,
      message: error.message,
    })
    
    // Handle common errors
    // 재시도한 요청이 다시 401이면 무한 반복하지 않고 그대로 실패 처리
    const originalRequest = error.config as RetriableRequest | undefined
    if (error.response?.status === 401 && !originalRequest?._retried) {
      // 토큰 만료 시 자동 갱신 시도
      const refreshToken = localStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          // refresh token으로 새로운 access token 요청
          const response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ refresh_token: refreshToken }),
          })
          
          if (response.ok) {
            const data = await response.json()
            localStorage.setItem('access_token', data.token)
            
            // 원래 요청 재시도
            if (originalRequest) {
              originalRequest._retried = true
              return httpClient.request(originalRequest)
            }
          } else {
            // refresh 실패 시 로그아웃
            console.warn('🔒 Token refresh failed. Please login again.')
            const retry = clearSession(originalRequest)
            if (retry) return retry
          }
        } catch (refreshError) {
          console.error('❌ Token refresh error:', refreshError)
          const retry = clearSession(originalRequest)
          if (retry) return retry
        }
      } else {
        // refresh token이 없으면 바로 로그아웃
        console.warn('🔒 No refresh token. Please login again.')
        const retry = clearSession(originalRequest)
        if (retry) return retry
      }
    }
    
    // Handle network errors
    if (!error.response) {
      console.error('🌐 Network Error:', error.message)
    }
    
    return Promise.reject(error)
  }
)

// Export default instance
export default httpClient

// Export types for convenience
export type { AxiosInstance, AxiosResponse, AxiosError }
