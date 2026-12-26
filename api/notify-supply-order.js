import { sendPush } from './_lib/notify.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { name, trainer, location } = req.body || {}
    if (!name) return res.status(400).json({ error: 'name required' })
    await sendPush('원장님', {
      title: '📦 비품 주문 필요',
      body: `${trainer ? trainer+' 선생님이 ' : ''}"${name}"${location ? ' ('+location+')' : ''} 주문이 필요하다고 표시했어요.`,
      page: 'supplies',
    })
    res.status(200).json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
