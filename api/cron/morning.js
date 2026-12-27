import { readStore, writeStore } from '../_lib/store.js'
import { sendPush, checkCronAuth } from '../_lib/notify.js'
import { TRAINER_NAMES, kstDateKey, kstDate } from '../_lib/kst.js'
import pkg from 'solapi'
const { SolapiMessageService } = pkg

// 날짜를 한국 시간 기준 'YYYY-M-D' 키로 바꿉니다 (kstDateKey와 동일한 방식, 임의 날짜용).
function dateKeyOf(d) {
  const shifted = new Date(d.getTime() + 9 * 3600 * 1000)
  return `${shifted.getUTCFullYear()}-${shifted.getUTCMonth() + 1}-${shifted.getUTCDate()}`
}

// 카카오 알림톡 버튼의 "이동할 주소"는 콘솔에서 https://#{변수} 형태로 등록하므로,
// 변수 값에는 스킴을 빼고 넣어야 https://https://... 로 중복되지 않습니다.
const stripScheme = (url) => (url || '').replace(/^https?:\/\//, '')

// 매일 아침(KST): (1) 오늘 내 PT 예약 알림, (2) 3일 후 휴일근무 등록 알림, (3) 매월 1일 급여 확인 알림,
// (4) PT 만료 14일 전 잔여 횟수 소진 안내 알림톡, (5) PT 만료 1일 전 리뷰 요청 알림톡
// (4), (5)는 솔라피에서 "PT 잔여 기간 안내" / "PT 리뷰 요청" 알림톡 템플릿이 승인되고
// SOLAPI_TEMPLATE_ID_EXPIRY / SOLAPI_TEMPLATE_ID_REVIEW 환경변수가 등록돼야 실제로 발송됩니다.
export default async function handler(req, res) {
  if (!checkCronAuth(req)) return res.status(401).json({ error: 'unauthorized' })
  try {
    const todayKey = kstDateKey(0)
    const in3Key = kstDateKey(3)
    const in14Key = kstDateKey(14)
    const in1Key = kstDateKey(1)
    const today = kstDate(0)

    const ptData = await readStore('nowgym-pt-schedule', {})
    let ptSent = 0
    for (const name of TRAINER_NAMES) {
      // 개인 일정(type:'personal', 이동·샤워·식사 등)은 PT가 아니므로 제외합니다.
      const pts = (ptData[name] || []).filter(p => p.dateKey === todayKey && p.type !== 'personal').sort((a, b) => (a.hour < b.hour ? -1 : 1))
      if (!pts.length) continue
      const lines = pts.map(p => `${p.hour} ${p.m}`).join(', ')
      await sendPush(name, { title: `오늘 PT ${pts.length}건`, body: lines, page: 'pt' })
      ptSent++
    }

    const holRecs = await readStore('nowgym-holiday-work', [])
    let holSent = 0
    for (const rec of holRecs) {
      if (rec.date !== in3Key) continue
      const [, m, d] = in3Key.split('-')
      await sendPush(rec.trainerName, { title: '휴일근무 안내', body: `3일 후 ${m}월 ${d}일에 휴일근무가 등록되어 있어요.`, page: 'schedule' })
      holSent++
    }

    let salarySent = 0
    if (today.d === 1) {
      const prevM = today.m === 1 ? 12 : today.m - 1
      const prevY = today.m === 1 ? today.y - 1 : today.y
      const prevMonthKey = `${prevY}-${String(prevM).padStart(2, '0')}`
      const confirmData = await readStore('nowgym-salary-confirm', {})
      const monthConfirms = confirmData[prevMonthKey] || {}
      for (const name of TRAINER_NAMES) {
        if (monthConfirms[name]) continue
        await sendPush(name, { title: '월급 확인 필요', body: `${prevM}월 급여 정산 내역을 확인해주세요.`, page: 'salary' })
        salarySent++
      }
    }

    let expirySent = 0
    let reviewSent = 0
    const apiKey = process.env.SOLAPI_API_KEY
    const apiSecret = process.env.SOLAPI_API_SECRET
    const pfId = process.env.SOLAPI_PFID
    const expiryTemplateId = process.env.SOLAPI_TEMPLATE_ID_EXPIRY
    const reviewTemplateId = process.env.SOLAPI_TEMPLATE_ID_REVIEW
    if (apiKey && apiSecret && pfId && (expiryTemplateId || reviewTemplateId)) {
      const messageService = new SolapiMessageService(apiKey, apiSecret)
      const members = await readStore('nowgym-pt-members', [])
      let membersChanged = false
      for (const m of members) {
        if (!m.expire || !m.phone) continue
        const expireKeyStr = dateKeyOf(new Date(m.expire))
        const latestContract = m.contracts && m.contracts.length ? m.contracts[m.contracts.length - 1] : null
        const contractId = latestContract ? latestContract.id : null

        if (expiryTemplateId && expireKeyStr === in14Key && m.expiryNotifiedFor !== contractId) {
          const contractUrl = m.token ? `https://nowgym.vercel.app/?member=${m.token}&page=contract${contractId ? `&cid=${contractId}` : ''}` : ''
          await messageService.send({
            to: m.phone.replace(/\D/g, ''),
            kakaoOptions: { pfId, templateId: expiryTemplateId, variables: {
              '#{회원명}': m.name, '#{잔여내용}': '14일', '#{트레이너명}': m.trainer || '', '#{상세보기}': stripScheme(contractUrl),
            }},
          }).catch(() => {})
          m.expiryNotifiedFor = contractId
          membersChanged = true
          expirySent++
        }

        if (reviewTemplateId && expireKeyStr === in1Key && m.reviewRequestedFor !== contractId) {
          const reviewUrl = m.token ? `https://nowgym.vercel.app/?member=${m.token}&page=review` : ''
          await messageService.send({
            to: m.phone.replace(/\D/g, ''),
            kakaoOptions: { pfId, templateId: reviewTemplateId, variables: {
              '#{회원명}': m.name, '#{트레이너명}': m.trainer || '', '#{상세보기}': stripScheme(reviewUrl),
            }},
          }).catch(() => {})
          m.reviewRequestedFor = contractId
          membersChanged = true
          reviewSent++
        }
      }
      if (membersChanged) await writeStore('nowgym-pt-members', members)
    }

    res.status(200).json({ ok: true, ptSent, holSent, salarySent, expirySent, reviewSent })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
