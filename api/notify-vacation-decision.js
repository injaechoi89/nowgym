import { sendPush } from './_lib/notify.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { trainer, start, end, approved } = req.body || {}
    if (!trainer || !start || !end) return res.status(400).json({ error: 'trainer, start, end required' })
    const period = start === end ? start : `${start} ~ ${end}`
    await sendPush(trainer, {
      title: approved ? '🌴 휴가 승인' : '🌴 휴가 거절',
      body: approved ? `${period} 휴가 신청이 승인됐어요.` : `${period} 휴가 신청이 거절됐어요.`,
      page: 'schedule',
    })
    res.status(200).json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
