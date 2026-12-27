// 서버가 알려준 이유({ detail } 또는 { 칸이름: [메시지] })를 그대로 보여줌
export const getErrorMessage = (error: any): string => {
  if (!error.response) return '서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.'
  const data = error.response.data
  const reason = data && typeof data === 'object' ? [Object.values(data)[0]].flat()[0] : undefined
  return typeof reason === 'string' ? reason : '처리하지 못했습니다. 잠시 후 다시 시도해주세요.'
}
