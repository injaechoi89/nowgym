import { sendPush } from './_lib/notify.js'
import { IDENTITIES } from './_lib/kst.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { author, preview } = req.body || {}
    if (!author) return res.status(400).json({ error: 'author required' })
    const targets = IDENTITIES.filter(id => id !== author)
    if (targets.length) {
      await sendPush(targets, {
        title: '📋 새 공지·인수인계',
        body: preview ? `${author}: ${preview}` : `${author}님이 새 글을 남겼어요.`,
        page: 'notice',
      })
    }
    res.status(200).json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
