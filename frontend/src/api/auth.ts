import { httpClient } from './http'

// Types
export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  member_type: 'buyer' | 'seller'
  username: string
  email: string
  password: string
  password_confirm: string
  /** 휴대폰 인증을 마치면 받는 증표 */
  phone_token: string
  postal_code: string
  address: string
  address_detail: string
}

export type SocialProvider = 'google' | 'kakao'

/** 구글·카카오로 처음 로그인한 사람. signup_token으로 30분 안에 가입을 마쳐야 함 */
export interface SocialSignup {
  signup_token: string
  /** 카카오는 이메일을 주지 않아 빈 문자열이며, 가입할 때 직접 입력받음 */
  email: string
  name: string
}

export type SocialRegisterRequest = { signup_token: string; email?: string } & Pick<
  RegisterRequest, 'member_type' | 'phone_token' | 'postal_code' | 'address' | 'address_detail'>

export interface AuthResponse {
  token: string
  refresh_token?: string
  user: {
    id: number
    username: string
    email: string
    first_name?: string
  }
}

/** 본인에게만 보이는 정보 */
export interface Profile {
  id: number
  username: string
  email: string
  first_name: string
  phone_number: string | null
  postal_code: string
  address: string
  address_detail: string
  /** 구글·카카오로 가입했으면 false */
  has_password: boolean
}

export interface PasswordChange {
  current_password: string
  password: string
  password_confirm: string
}

export interface RefreshRequest {
  refresh_token: string
}

// Auth API functions
export const authApi = {
  /**
   * User login
   */
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    try {
      const response = await httpClient.post('/auth/login/', credentials, { skipLoginRedirect: true })
      const data = response.data
      
      // Store tokens
      if (data.token) {
        localStorage.setItem('access_token', data.token)
      }
      if (data.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token)
      }
      
      return data
    } catch (error: any) {
      console.error('🔐 Login failed:', error.response?.data || error.message)
      
      // Handle specific error cases
      if (error.response?.status === 400) {
        throw new Error('아이디 또는 비밀번호가 올바르지 않습니다.')
      } else if (error.response?.status === 404) {
        throw new Error('로그인 서버를 찾을 수 없습니다.')
      } else if (error.response?.status === 500) {
        throw new Error('서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.')
      } else if (!error.response) {
        throw new Error('서버에 연결할 수 없습니다. 네트워크를 확인해주세요.')
      } else {
        throw new Error(error.response?.data?.message || '로그인에 실패했습니다. 다시 시도해주세요.')
      }
    }
  },

  /**
   * User registration (가입하면 바로 로그인됨). 오류는 칸별로 보여주도록 그대로 넘김
   */
  async register(userData: RegisterRequest): Promise<AuthResponse> {
    const response = await httpClient.post('/auth/register/', userData, { skipLoginRedirect: true })
    return response.data
  },

  async getSocialLoginUrl(provider: SocialProvider): Promise<string> {
    return (await httpClient.get(`/auth/${provider}/`, { skipLoginRedirect: true })).data.url
  },

  /** 구글·카카오가 준 code로 로그인. 처음이면 토큰 대신 가입용 증표를 받음 */
  async socialLogin(provider: SocialProvider, code: string): Promise<AuthResponse | SocialSignup> {
    return (await httpClient.post(`/auth/${provider}/`, { code }, { skipLoginRedirect: true })).data
  },

  async socialRegister(provider: SocialProvider, data: SocialRegisterRequest): Promise<AuthResponse> {
    return (await httpClient.post(`/auth/${provider}/register/`, data, { skipLoginRedirect: true })).data
  },

  /** 인증번호 문자 보내기. dev_code는 문자를 보내지 않는 개발용 서버만 알려줌 */
  async sendPhoneCode(phone: string): Promise<{ detail: string; dev_code?: string }> {
    return (await httpClient.post('/auth/phone/send/', { phone })).data
  },

  async verifyPhoneCode(phone: string, code: string): Promise<{ phone_token: string }> {
    return (await httpClient.post('/auth/phone/verify/', { phone, code })).data
  },

  /**
   * Refresh access token
   */
  async refreshToken(): Promise<{ token: string }> {
    try {
      const refreshToken = localStorage.getItem('refresh_token')
      if (!refreshToken) {
        throw new Error('No refresh token available')
      }

      const response = await httpClient.post('/auth/token/refresh/', {
        refresh_token: refreshToken
      })
      
      const { token } = response.data
      localStorage.setItem('access_token', token)
      
      return { token }
    } catch (error: any) {
      console.error('🔄 Token refresh failed:', error.response?.data || error.message)
      
      // Clear invalid tokens
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      
      throw new Error('Token refresh failed. Please login again.')
    }
  },

  /**
   * Get user profile
   */
  async getProfile(): Promise<any> {
    try {
      const response = await httpClient.get('/auth/profile/', { skipLoginRedirect: true })
      return response.data
    } catch (error: any) {
      console.error('👤 Profile fetch failed:', error.response?.data || error.message)
      throw error
    }
  },

  async updateProfile(data: Pick<Profile, 'first_name' | 'postal_code' | 'address' | 'address_detail'>): Promise<Profile> {
    return (await httpClient.patch('/auth/profile/', data)).data
  },

  /** 바꾸면 전에 받은 토큰을 모두 못 쓰게 되므로, 새로 받은 토큰으로 이 기기의 로그인을 이어감 */
  async changePassword(data: PasswordChange): Promise<void> {
    const { token, refresh_token } = (await httpClient.post<AuthResponse>('/auth/password/', data)).data
    localStorage.setItem('access_token', token)
    if (refresh_token) localStorage.setItem('refresh_token', refresh_token)
  },

  /** 비밀번호를 새로 정하는 링크를 메일로 받음. test_mode는 메일을 보내지 않는 개발용 서버만 알려줌 */
  async requestPasswordReset(email: string): Promise<{ detail: string; test_mode?: boolean }> {
    // 메일 서버의 답을 기다리느라 다른 요청보다 오래 걸릴 수 있음
    return (await httpClient.post('/auth/password/reset/', { email }, { skipLoginRedirect: true, timeout: 30000 })).data
  },

  async resetPassword(data: { uid: string; token: string; password: string; password_confirm: string }): Promise<void> {
    await httpClient.post('/auth/password/reset/confirm/', data, { skipLoginRedirect: true })
  },

  /**
   * Logout user
   */
  logout(): void {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    console.log('👋 User logged out')
  },

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return !!localStorage.getItem('access_token')
  },

  /**
   * Get stored auth token
   */
  getToken(): string | null {
    return localStorage.getItem('access_token')
  }
}

// Export default for convenience
export default authApi
