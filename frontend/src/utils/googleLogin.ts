import { authApi } from '@/api/auth'

const STATE_KEY = 'google_login_state'
const RETURN_KEY = 'google_login_return'

/** 구글 로그인 화면으로 이동. 로그인한 뒤 returnTo로 돌아옴 */
export const startGoogleLogin = async (returnTo: string) => {
  const url = new URL(await authApi.getGoogleLoginUrl())
  // 남이 만든 로그인 링크로 들어온 것이 아닌지, 돌아왔을 때 이 값으로 확인함
  const state = crypto.randomUUID()
  sessionStorage.setItem(STATE_KEY, state)
  sessionStorage.setItem(RETURN_KEY, returnTo)
  url.searchParams.set('state', state)
  window.location.assign(url)
}

/** 구글에서 돌아온 주소를 확인하고 code를 꺼냄. 한 번만 쓸 수 있음 */
export const readGoogleCode = (search: string): string => {
  const params = new URLSearchParams(search)
  const expected = sessionStorage.getItem(STATE_KEY)
  sessionStorage.removeItem(STATE_KEY)

  if (params.get('error') === 'access_denied') throw new Error('구글 로그인을 취소했습니다.')
  const code = params.get('code')
  if (!code || !expected || params.get('state') !== expected) {
    throw new Error('구글 로그인을 확인하지 못했습니다. 다시 로그인해주세요.')
  }
  return code
}

export const getGoogleReturnPath = () => sessionStorage.getItem(RETURN_KEY) || '/'
