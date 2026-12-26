// PT 상담 예약자의 사전 설문 답변을 바탕으로, AI가 담당 트레이너에게 상담 진행 방향을
// 짧게 제안해주는 엔드포인트입니다.
// 필요한 환경변수(Vercel 프로젝트 설정 > Environment Variables에 등록):
//   ANTHROPIC_API_KEY - console.anthropic.com > API Keys에서 발급
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { name, trainer, answers } = req.body || {}
    if (!name || !Array.isArray(answers) || !answers.length) {
      return res.status(400).json({ error: 'name, answers required' })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      return res.status(501).json({ error: 'AI 상담 가이드가 아직 설정되지 않았어요. ANTHROPIC_API_KEY 환경변수를 등록해주세요.' })
    }

    const qa = answers.map(a => `- ${a.label}: ${a.value}`).join('\n')
    const prompt = `당신은 피트니스 센터의 베테랑 PT 트레이너 코치입니다. 아래는 회원 "${name}"님이 PT 상담 예약 전 작성한 사전 설문 답변입니다. 담당 트레이너는 "${trainer || '담당 트레이너'}"입니다.

${qa}

이 답변을 바탕으로, 담당 트레이너가 첫 상담을 어떻게 이어가면 좋을지 자세히 조언해주세요. 답변을 단순 나열하지 말고 맥락을 엮어서, 라포 형성 방식·주의할 점·추천 접근법·구체적으로 물어보면 좋을 질문 등을 충분히 풀어서 설명해주세요. 분량 제한은 없으니 실용적이고 구체적으로 적어주시고, 마지막 문장은 반드시 완전히 끝맺어주세요.

형식 주의사항: 이 글은 카카오톡 메시지처럼 일반 텍스트로만 표시됩니다. 제목, 번호 목록, #, *, **, -, 구분선(---) 같은 마크다운 서식을 절대 쓰지 말고, 자연스럽게 이어지는 말투의 문단 2~4개로만 작성해주세요(문단 사이는 줄바꿈으로 구분).`

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2026-10-21',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 3000,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    const data = await r.json()
    if (!r.ok) {
      return res.status(500).json({ error: data?.error?.message || 'AI 호출에 실패했어요.' })
    }
    const text = (data.content || []).map(c => c.text || '').join('').trim()
    res.status(200).json({ ok: true, text })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
