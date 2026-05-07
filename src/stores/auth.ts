import { defineStore } from 'pinia'
import {
  getPublicKey,
  encryptPassword,
  login as apiLogin,
  register as apiRegister,
  logout as apiLogout,
} from '@/api/auth'
import type { LoginForm } from '@/types'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    userId: localStorage.getItem('user_id') || '',
    username: localStorage.getItem('username') || '',
  }),
  getters: {
    isLoggedIn: (s) => !!s.token,
  },
  actions: {
    async login(form: LoginForm) {
      const { public_key_pem, key_nonce } = await getPublicKey()
      const encrypted_password = await encryptPassword(form.password, public_key_pem)
      const res = await apiLogin({ username: form.username, encrypted_password, key_nonce })
      this.token = res.token
      this.userId = res.user_id
      this.username = form.username
      localStorage.setItem('token', res.token)
      localStorage.setItem('user_id', res.user_id)
      localStorage.setItem('username', form.username)
    },
    async register(form: LoginForm) {
      const { public_key_pem, key_nonce } = await getPublicKey()
      const encrypted_password = await encryptPassword(form.password, public_key_pem)
      return apiRegister({ username: form.username, encrypted_password, key_nonce })
    },
    async logout() {
      try {
        await apiLogout()
      } catch {}
      this.token = ''
      this.userId = ''
      this.username = ''
      localStorage.removeItem('token')
      localStorage.removeItem('user_id')
      localStorage.removeItem('username')
    },
  },
})
