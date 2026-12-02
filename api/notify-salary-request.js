import { sendPush } from './_lib/notify.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { trainers, monthLabel } = req.body || {}
    if (!Array.isArray(trainers) || !trainers.length || !monthLabel) {
      return res.status(400).json({ error: 'trainers(배열), monthLabel required' })
    }
    await sendPush(trainers, {
      title: '월급 정산 확인 요청',
      body: `${monthLabel} 급여 내역이 나왔어요. 확인 후 "월급 확인 완료" 버튼을 눌러주세요.`,
      page: 'salary',
    })
    res.status(200).json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
