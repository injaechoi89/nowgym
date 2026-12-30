import { sendPush } from './_lib/notify.js'
import { IDENTITIES } from './_lib/kst.js'

// 여러 개의 단순 알림 엔드포인트를 하나로 합쳤습니다. Vercel Hobby 플랜은 배포당
// 서버리스 함수를 12개까지만 허용하는데, 알림용 엔드포인트가 늘어나며 한도를 넘겨서
// 배포가 실패했습니다(type으로 어떤 알림인지 구분해서 분기 처리).
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  try {
    const { type, ...p } = req.body || {}
    switch (type) {
      case 'new-member': {
        const { name, trainer, regType } = p
        if (!name || !trainer) return res.status(400).json({ error: 'name, trainer required' })
        const label = regType === '재등록' ? '재등록' : '신규 등록'
        await sendPush('원장님', { title: `🏋️ ${label} 회원 등록`, body: `${trainer} 트레이너 · ${name}님이 ${label}됐어요.`, page: 'contract' })
        break
      }
      case 'notice': {
        const { author, preview } = p
        if (!author) return res.status(400).json({ error: 'author required' })
        const targets = IDENTITIES.filter(id => id !== author)
        if (targets.length) await sendPush(targets, { title: '📋 새 공지·인수인계', body: preview ? `${author}: ${preview}` : `${author}님이 새 글을 남겼어요.`, page: 'notice' })
        break
      }
      case 'notice-comment': {
        const { author, preview } = p
        if (!author) return res.status(400).json({ error: 'author required' })
        const targets = IDENTITIES.filter(id => id !== author)
        if (targets.length) await sendPush(targets, { title: '💬 공지에 댓글이 달렸어요', body: preview ? `${author}: ${preview}` : `${author}님이 댓글을 남겼어요.`, page: 'notice' })
        break
      }
      case 'salary-confirm': {
        const { trainer, monthLabel } = p
        if (!trainer || !monthLabel) return res.status(400).json({ error: 'trainer, monthLabel required' })
        await sendPush('원장님', { title: '월급 확인 완료', body: `${trainer} 선생님이 ${monthLabel} 급여 내역을 확인했어요.`, page: 'salary' })
        break
      }
      case 'salary-request': {
        const { trainers, monthLabel } = p
        if (!Array.isArray(trainers) || !trainers.length || !monthLabel) return res.status(400).json({ error: 'trainers(배열), monthLabel required' })
        await sendPush(trainers, { title: '월급 정산 확인 요청', body: `${monthLabel} 급여 내역이 나왔어요. 확인 후 "월급 확인 완료" 버튼을 눌러주세요.`, page: 'salary' })
        break
      }
      case 'supply-order': {
        const { name, trainer, location } = p
        if (!name) return res.status(400).json({ error: 'name required' })
        await sendPush('원장님', { title: '📦 비품 주문 필요', body: `${trainer ? trainer+' 선생님이 ' : ''}"${name}"${location ? ' ('+location+')' : ''} 주문이 필요하다고 표시했어요.`, page: 'supplies' })
        break
      }
      case 'vacation-request': {
        const { trainer, start, end, days } = p
        if (!trainer || !start || !end) return res.status(400).json({ error: 'trainer, start, end required' })
        const period = start === end ? start : `${start} ~ ${end}`
        await sendPush('원장님', { title: '🌴 휴가 신청', body: `${trainer} 트레이너가 ${period} (${days}일) 휴가를 신청했어요.`, page: 'schedule' })
        break
      }
      case 'vacation-decision': {
        const { trainer, start, end, approved } = p
        if (!trainer || !start || !end) return res.status(400).json({ error: 'trainer, start, end required' })
        const period = start === end ? start : `${start} ~ ${end}`
        await sendPush(trainer, { title: approved ? '🌴 휴가 승인' : '🌴 휴가 거절', body: approved ? `${period} 휴가 신청이 승인됐어요.` : `${period} 휴가 신청이 거절됐어요.`, page: 'schedule' })
        break
      }
      default:
        return res.status(400).json({ error: 'unknown notify type' })
    }
    res.status(200).json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
