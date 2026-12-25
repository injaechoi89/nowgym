// PT 상담 예약자에게 카카오 알림톡(설문지 링크 + 상담 안내)을 보내는 엔드포인트입니다.
//
// 알림톡은 카카오에 직접 호출하는 게 아니라, 발송대행사(비즈엠·알리고·솔라피 등)와 계약해서
// 그 업체의 API로 보내야 합니다. 아래 환경변수가 그 업체에서 발급받는 값들이고(업체마다 이름이
// 다를 수 있음), 계약·템플릿 승인이 끝나면 ALIMTALK_SEND 부분에 그 업체의 실제 발송 API 호출을
// 채워 넣으면 됩니다. 지금은 설정 전이라 아직 실제 발송은 되지 않고, 설정이 안 됐다는 안내만 돌려줍니다.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { name, phone, trainer, desiredAt, surveyUrl } = req.body || {}
    if (!name || !phone) return res.status(400).json({ error: 'name, phone required' })

    const apiKey = process.env.ALIMTALK_API_KEY
    const senderKey = process.env.ALIMTALK_SENDER_KEY
    const templateCode = process.env.ALIMTALK_TEMPLATE_CODE
    if (!apiKey || !senderKey || !templateCode) {
      return res.status(501).json({ error: '알림톡 발송 계정이 아직 설정되지 않았어요. 발송대행사 가입 후 환경변수(ALIMTALK_API_KEY 등)를 등록해주세요.' })
    }

    const desiredAtLabel = desiredAt ? desiredAt.replace('T', ' ') : '미정'

    // TODO: 발송대행사 계약 후, 그 업체의 실제 "알림톡 발송" API를 여기서 호출합니다.
    // 보통 수신번호(phone), 템플릿 코드(templateCode), 템플릿 변수(name, trainer, desiredAtLabel,
    // surveyUrl 등)를 그 업체가 요구하는 형식으로 넘기면 됩니다. 업체 API 문서를 주시면 이 부분을
    // 바로 채워 넣어드릴게요.
    return res.status(501).json({ error: '발송대행사 연동이 아직 구현되지 않았어요. (업체 API 문서를 전달해주시면 연동해드릴게요)' })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
