import { defineStore } from 'pinia'
import { request } from '@/hotshoe'
import { getToken, removeToken, setToken } from '@/utils/auth'

export interface UserInfo {
  userId: number
  userName: string
  nickName: string
  shopId?: number
  shopName?: string
}

interface InfoResponse {
  user: UserInfo
  roles: string[]
  permissions: string[]
}

export const useUserStore = defineStore('user', {
  state: () => ({
    token: getToken(),
    user: undefined as UserInfo | undefined,
    roles: [] as string[],
    permissions: [] as string[]
  }),
  actions: {
    async login(form: { username: string; password: string }) {
      const { token } = await request.post<{ token: string }>('/login', form)
      setToken(token)
      this.token = token
    },
    async fetchInfo() {
      const info = await request.get<InfoResponse>('/getInfo')
      this.user = info.user
      this.roles = info.roles
      this.permissions = info.permissions
    },
    async logout() {
      await request.post('/logout').catch(() => undefined)
      this.reset()
    },
    reset() {
      removeToken()
      this.token = null
      this.user = undefined
      this.roles = []
      this.permissions = []
    }
  }
})
