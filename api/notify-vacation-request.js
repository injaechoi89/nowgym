import { sendPush } from './_lib/notify.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { trainer, start, end, days } = req.body || {}
    if (!trainer || !start || !end) return res.status(400).json({ error: 'trainer, start, end required' })
    const period = start === end ? start : `${start} ~ ${end}`
    await sendPush('원장님', {
      title: '🌴 휴가 신청',
      body: `${trainer} 트레이너가 ${period} (${days}일) 휴가를 신청했어요.`,
      page: 'schedule',
    })
    res.status(200).json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
