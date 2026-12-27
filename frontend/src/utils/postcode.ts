// 카카오 우편번호 서비스 (키 없이 무료). https://postcode.map.kakao.com/guide
const SCRIPT_URL = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js'

interface PostcodeResult {
  zonecode: string
  address: string
  roadAddress: string
  jibunAddress: string
  userSelectedType: 'R' | 'J'
}

declare global {
  interface Window {
    kakao?: {
      Postcode?: new (options: {
        oncomplete: (result: PostcodeResult) => void
        width: string
        height: string
      }) => { embed: (element: HTMLElement) => void }
    }
  }
}

let loading: Promise<void> | undefined

// 주소 찾기를 누를 때만 불러옴
const loadScript = (): Promise<void> => {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      loading = undefined // 다음에 누르면 다시 시도
      reject(new Error('postcode script failed'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/** 주소 검색 화면을 element 안에 띄우고, 고른 주소를 onSelect로 알려줌 */
export const showPostcodeSearch = async (
  element: HTMLElement,
  onSelect: (address: { postalCode: string; address: string }) => void,
): Promise<void> => {
  await loadScript()
  if (!window.kakao?.Postcode) throw new Error('postcode service unavailable')
  element.replaceChildren()
  new window.kakao.Postcode({
    width: '100%',
    height: '100%',
    oncomplete: (result) => onSelect({
      postalCode: result.zonecode,
      address: (result.userSelectedType === 'R' ? result.roadAddress : result.jibunAddress) || result.address,
    }),
  }).embed(element)
}
