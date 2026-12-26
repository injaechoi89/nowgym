// 설명(운동 방법)이 비어있는 운동 종목들에 대해, AI가 종목명만 보고 표준적인 운동 방법
// 설명을 한 번에 생성해주는 엔드포인트입니다. 사진은 생성하지 않습니다(실제 기구/자세와
// 다를 수 있어 안전상 트레이너가 직접 촬영해야 합니다).
// 필요한 환경변수: ANTHROPIC_API_KEY (console.anthropic.com에서 발급, 다른 AI 기능과 공유)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { items } = req.body || {}
    if (!Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'items required' })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      return res.status(501).json({ error: 'AI 기능이 아직 설정되지 않았어요. ANTHROPIC_API_KEY 환경변수를 등록해주세요.' })
    }

    const list = items.map(it => `- id:"${it.id}" / 종목명:"${it.name}" / 부위:"${it.category||''}"`).join('\n')
    const prompt = `당신은 피트니스 센터의 베테랑 PT 트레이너입니다. 아래 운동 종목들에 대해, 트레이너가 회원에게 설명해줄 표준적인 운동 방법(자세·동작·호흡·주의사항)을 각각 2~4문장으로 작성해주세요. 과장하지 말고 실용적이고 안전하게 작성해주세요.

${list}

반드시 아래 JSON 배열 형식으로만 응답하세요. 설명 문구, 마크다운, 코드블록 없이 순수 JSON만 출력하세요:
[{"id":"입력받은 id 그대로","desc":"운동 방법 설명"}]`

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2026-10-21',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    const data = await r.json()
    if (!r.ok) {
      return res.status(500).json({ error: data?.error?.message || 'AI 호출에 실패했어요.' })
    }
    let text = (data.content || []).map(c => c.text || '').join('').trim()
    text = text.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/```\s*$/, '').trim()
    let results
    try {
      results = JSON.parse(text)
    } catch {
      return res.status(500).json({ error: 'AI 응답을 해석하지 못했어요. 다시 시도해주세요.' })
    }
    if (!Array.isArray(results)) {
      return res.status(500).json({ error: 'AI 응답 형식이 올바르지 않아요.' })
    }
    res.status(200).json({ ok: true, results })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
