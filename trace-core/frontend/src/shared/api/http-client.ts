import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { getAccessToken, login } from '../auth/keycloak'
import { env } from '../config/env'
import { showApiError } from '../errors/describe-error'

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

export const httpClient = axios.create({
  baseURL: env.apiUrl,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
  },
})

httpClient.interceptors.request.use(async (config) => {
  const token = await getAccessToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

httpClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequestConfig | undefined

    if (error.response?.status !== 401) {
      showApiError(error)
      return Promise.reject(error)
    }

    if (!request || request._retry) return Promise.reject(error)

    request._retry = true

    try {
      const token = await getAccessToken(true)
      if (!token) throw error

      request.headers.set('Authorization', `Bearer ${token}`)
      return httpClient.request(request)
    } catch {
      await login({ redirectUri: window.location.href })
      showApiError(error)
      return Promise.reject(error)
    }
  },
)
