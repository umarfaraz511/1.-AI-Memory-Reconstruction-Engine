import axios from "axios"
import { useAuthStore } from "../store/authStore"

const api = axios.create({
  baseURL: "/api/v1",
  headers: { "Content-Type": "application/json" },
  maxRedirects: 0,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().access_token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const { refresh_token, setTokens, logout } = useAuthStore.getState()
      if (refresh_token) {
        try {
          const res = await axios.post("/api/v1/auth/refresh", { refresh_token })
          setTokens(res.data.access_token, res.data.refresh_token)
          original.headers.Authorization = `Bearer ${res.data.access_token}`
          return api(original)
        } catch {
          logout()
          window.location.href = "/login"
        }
      } else {
        logout()
        window.location.href = "/login"
      }
    }
    return Promise.reject(error)
  }
)

export default api
