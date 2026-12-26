// PT 상담 예약자에게 카카오 알림톡(설문지 링크 + 상담 안내)을 솔라피(SOLAPI)로 보내는 엔드포인트입니다.
// 필요한 환경변수(Vercel 프로젝트 설정 > Environment Variables에 등록):
//   SOLAPI_API_KEY      - 솔라피 콘솔 > 개발 > API Keys에서 발급
//   SOLAPI_API_SECRET   - 위와 함께 발급되는 Secret (생성 시 한 번만 보여줌)
//   SOLAPI_PFID         - 연동한 카카오톡 채널의 PFID (채널/그룹 탭에서 확인)
//   SOLAPI_TEMPLATE_ID  - 카카오 검수 승인된 "PT 상담 예약 안내" 알림톡 템플릿의 ID
import pkg from 'solapi'
const { SolapiMessageService } = pkg

// 카카오 알림톡 버튼의 "이동할 주소"는 콘솔에서 반드시 https://로 시작하는 고정 문자열 뒤에
// 변수를 붙이는 방식(예: https://#{링크})으로 등록하므로, 변수 값 자체에는 스킴을 빼고 넣어야
// https://https://... 처럼 중복되지 않습니다.
const stripScheme = (url) => (url || '').replace(/^https?:\/\//, '')

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { name, phone, trainer, desiredAt, surveyUrl } = req.body || {}
    if (!name || !phone) return res.status(400).json({ error: 'name, phone required' })

    const apiKey = process.env.SOLAPI_API_KEY
    const apiSecret = process.env.SOLAPI_API_SECRET
    const pfId = process.env.SOLAPI_PFID
    const templateId = process.env.SOLAPI_TEMPLATE_ID
    if (!apiKey || !apiSecret || !pfId || !templateId) {
      return res.status(501).json({ error: '알림톡 발송 계정이 아직 설정되지 않았어요. 솔라피 가입·템플릿 승인 후 환경변수(SOLAPI_API_KEY 등)를 등록해주세요.' })
    }

    const desiredAtLabel = desiredAt ? desiredAt.replace('T', ' ') : '미정'
    const toPhone = phone.replace(/\D/g, '')

    const messageService = new SolapiMessageService(apiKey, apiSecret)
    const result = await messageService.send({
      to: toPhone,
      kakaoOptions: {
        pfId,
        templateId,
        variables: {
          '#{고객명}': name,
          '#{상담일시}': desiredAtLabel,
          '#{트레이너명}': trainer || '',
          '#{설문지링크}': stripScheme(surveyUrl),
        },
      },
    })

    res.status(200).json({ ok: true, result })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
