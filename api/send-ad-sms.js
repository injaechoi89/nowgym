// 상담 후 등록하지 않은(보류) 분께 광고성 문자(SMS)를 보내는 엔드포인트입니다.
// 정보통신망법상 영리목적 광고성 정보는 (1) 사전에 수신 동의를 받은 분께만, (2) 제목 앞에 "(광고)"를
// 표시하고, (3) 수신거부 방법을 안내해야 합니다 — 프런트에서 동의 확인 체크 없이는 호출하지 않습니다.
// 필요한 환경변수(Vercel 프로젝트 설정 > Environment Variables에 등록):
//   SOLAPI_API_KEY      - 솔라피 콘솔 > 개발 > API Keys에서 발급 (알림톡과 동일한 키 재사용 가능)
//   SOLAPI_API_SECRET   - 위와 함께 발급되는 Secret
//   SOLAPI_SMS_SENDER    - 솔라피에 사전 등록한 문자 발신번호 (하이픈 없이, 예: 0539650513)
import pkg from 'solapi'
const { SolapiMessageService } = pkg

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { phone, text } = req.body || {}
    if (!phone || !text) return res.status(400).json({ error: 'phone, text required' })

    const apiKey = process.env.SOLAPI_API_KEY
    const apiSecret = process.env.SOLAPI_API_SECRET
    const from = process.env.SOLAPI_SMS_SENDER
    if (!apiKey || !apiSecret || !from) {
      return res.status(501).json({ error: '문자 발신 계정이 아직 설정되지 않았어요. 솔라피에서 발신번호 등록(본인인증·사업자 서류) 후 SOLAPI_SMS_SENDER 환경변수를 등록해주세요.' })
    }

    const toPhone = phone.replace(/\D/g, '')
    const messageService = new SolapiMessageService(apiKey, apiSecret)
    const result = await messageService.send({ to: toPhone, from, text })

    res.status(200).json({ ok: true, result })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
