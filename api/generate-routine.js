// 회원 운동일지 기록을 바탕으로 "오늘 할 운동 루틴"을 AI가 구성해주는 엔드포인트입니다.
// AI는 부위 구성·종목·세트 수만 정하고, 무게·횟수는 여기서 정하지 않습니다(프론트에서 각
// 종목의 회원 최근 실제 기록을 그대로 채워넣습니다).
// 필요한 환경변수(Vercel 프로젝트 설정 > Environment Variables에 등록):
//   ANTHROPIC_API_KEY - console.anthropic.com > API Keys에서 발급
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { memberName, trainer, goal, history, exerciseCatalog, partsSinceLastTrained } = req.body || {}
    if (!memberName || !Array.isArray(history) || !Array.isArray(exerciseCatalog) || !exerciseCatalog.length) {
      return res.status(400).json({ error: 'memberName, history, exerciseCatalog required' })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      return res.status(501).json({ error: 'AI 루틴 생성이 아직 설정되지 않았어요. ANTHROPIC_API_KEY 환경변수를 등록해주세요.' })
    }

    const catalogText = exerciseCatalog.map(e => `- ${e.name} (${e.category})`).join('\n')
    const historyText = history.map(h => `- ${h.date} [${(h.parts||[]).join(', ')||'-'}]: ${(h.exercises||[]).join(', ')}`).join('\n')
    // 부위별로 마지막으로 한 지 며칠 지났는지는 AI가 기록 더미에서 추측하게 두지 않고 서버가
    // 직접 계산해 보내줍니다 - 이게 "뜸한 부위"를 정확히 잡아내는 핵심 기준입니다.
    const partsText = (Array.isArray(partsSinceLastTrained) ? partsSinceLastTrained : [])
      .slice().sort((a,b) => b.daysAgo - a.daysAgo)
      .map(p => `- ${p.part}: ${p.daysAgo}일 전`).join('\n')

    const prompt = `당신은 피트니스 센터의 PT 트레이너입니다. 아래는 회원 "${memberName}"님의 최근 운동 기록입니다(담당 트레이너: ${trainer || '-'}${goal ? `, 운동 목표: ${goal}` : ''}).

[최근 운동 기록]
${historyText || '(기록 없음)'}

[부위별 마지막으로 훈련한 지 며칠 지났는지 - 숫자가 클수록 오래 쉰 부위입니다]
${partsText || '(계산된 기록 없음)'}

[선택 가능한 운동 종목 목록 - 이 회원이 과거에 실제로 해본 종목만 들어있습니다. 반드시 이 목록에 있는 이름을 정확히 그대로만 사용하고, 목록에 없는 종목은 절대 포함하지 마세요]
${catalogText}

위 "부위별 마지막 훈련 경과일" 숫자를 핵심 기준으로 삼아, 오래 쉰 부위를 우선적으로 포함하는 오늘의 운동 루틴을 반드시 위 종목 목록 안에서만 골라 짜주세요.${goal ? ` 회원의 운동 목표("${goal}")도 부위 배분에 가볍게 참고하되, 위 우선순위 기준을 깨지는 마세요.` : ''} 종목 수는 4~6개로 하되, 목록에 있는 종목 수가 그보다 적으면 있는 만큼만 고르세요. 각 종목의 세트 수는 2~5 사이로 정하세요. 무게나 횟수는 정하지 마세요(이건 따로 처리합니다).

아래 JSON 형식으로만 답하세요. 다른 설명이나 마크다운 없이 순수 JSON 객체 하나만 출력하세요:
{"parts": ["부위1","부위2"], "exercises": [{"name":"종목명","sets":4}]}`

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2026-10-21',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        // 이 모델은 답을 쓰기 전에 내부적으로 "생각"(thinking) 토큰을 먼저 소모하는 경우가 있어서,
        // max_tokens가 너무 작으면 생각만 하다가 실제 답(JSON)은 한 글자도 못 쓰고 끝나버립니다.
        // 그래서 실제 JSON 분량에 비해 넉넉하게 잡아둡니다.
        model: 'claude-haiku-5-5',
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    const data = await r.json()
    if (!r.ok) {
      return res.status(500).json({ error: data?.error?.message || 'AI 호출에 실패했어요.' })
    }
    const text = (data.content || []).filter(c => c.type==='text').map(c => c.text || '').join('').trim()
    // 모델이 지시를 따르지 않고 JSON 앞뒤에 설명을 덧붙이는 경우를 대비해, 첫 '{'부터 마지막 '}'까지만
    // 잘라내서 파싱합니다(코드펜스로 감싸 보내는 경우도 이 범위 안에 포함되므로 같이 처리됩니다).
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    let parsed
    try {
      if (start<0 || end<0 || end<start) throw new Error('no json found')
      parsed = JSON.parse(text.slice(start, end+1))
    } catch {
      return res.status(500).json({ error: 'AI 응답을 해석하지 못했어요. 다시 시도해주세요.' })
    }
    res.status(200).json({ ok: true, parts: parsed.parts || [], exercises: parsed.exercises || [] })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
