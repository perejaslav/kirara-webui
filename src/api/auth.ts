import { http } from '@/utils/http'

export interface LoginResponse {
  access_token: string
}

export const authApi = {
  /**
   * 检查ДаНет首раз访问
   */
  checkFirstTime() {
    return http.get<{ is_first_time: boolean }>('/auth/check-first-time')
  },

  /**
   * ВойтиилиЗадать пароль
   */
  login(password: string) {
    return http.post<LoginResponse>('/auth/login', { password })
  }
}
