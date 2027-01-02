import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { setSyncedValueConfirmed } from '../docStore.js'
import { CONSULT_STORE_KEY, CONSULT_INIT, CONSULT_SETTINGS_STORE_KEY, CONSULT_SETTINGS_INIT, TRAINER_FULL_NAME, TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT } from '../data.js'
import TrainerPhoto from './TrainerPhoto.jsx'

// 상담 예약자가 로그인 없이, 카카오톡으로 받은 본인 전용 링크로 상담 전 설문을 작성하는 공개 화면입니다.
export default function ConsultSurveyView({ token }) {
  const [bookings] = useSyncedState(CONSULT_STORE_KEY, CONSULT_INIT)
  const [settings] = useSyncedState(CONSULT_SETTINGS_STORE_KEY, CONSULT_SETTINGS_INIT)
  const [trainerProfiles] = useSyncedState(TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT)
  const booking = bookings.find(b => b.token === token)
  const [answers, setAnswers] = useState({})
  const [justSubmitted, setJustSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  if (!booking) {
    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,textAlign:'center',background:'var(--bg)'}}>
        <div>
          <div style={{fontSize:40,marginBottom:10}}>🔒</div>
          <div style={{fontSize:15,color:'var(--text3)',lineHeight:1.6}}>링크가 올바르지 않거나 만료되었어요.<br/>담당 트레이너에게 문의해주세요.</div>
        </div>
      </div>
    )
  }

  // 답변을 질문 id가 아니라 "그때 그 질문 문구 + 값"으로 통째로 저장해둡니다. 나중에 원장님이
  // 질문을 수정·삭제해도 이미 제출된 답변은 당시 그대로 안전하게 남아있게 하기 위함입니다.
  const submit = async () => {
    const snapshot = settings.questions
      .map(q => ({label: q.label, value: (answers[q.id]||'').trim()}))
      .filter(a => a.value)
    setSubmitting(true)
    setSubmitError('')
    try {
      await setSyncedValueConfirmed(CONSULT_STORE_KEY, CONSULT_INIT, list =>
        list.map(b => b.id===booking.id ? {...b, answers: snapshot, surveyCompletedAt: Date.now()} : b)
      )
      setJustSubmitted(true)
    } catch {
      setSubmitError('네트워크 연결이 불안정해서 제출에 실패했어요. 다시 시도해주세요.')
    } finally {
      setSubmitting(false)
    }
  }

  if ((booking.answers && booking.answers.length>0) || justSubmitted) {
    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,textAlign:'center',background:'var(--bg)'}}>
        <div>
          <div style={{fontSize:40,marginBottom:10}}>✅</div>
          <div style={{fontSize:16,fontWeight:600,marginBottom:6}}>설문 작성이 완료됐어요</div>
          <div style={{fontSize:13,color:'var(--text3)',lineHeight:1.6}}>{booking.name}님, 소중한 답변 감사합니다.<br/>상담 때 뵙겠습니다 :)</div>
        </div>
      </div>
    )
  }

  return (
    <div style={{minHeight:'100vh',background:'var(--bg)'}}>
      <div style={{maxWidth:480,margin:'0 auto',padding:'24px 16px 60px'}}>
        <div style={{textAlign:'center',marginBottom:20}}>
          <div style={{fontSize:20,fontWeight:600}}>🏋️ 나우짐 PT 상담 설문</div>
          <div style={{fontSize:13,color:'var(--text3)',marginTop:4}}>{booking.name}님, 상담 전 아래 내용을 작성해주세요.</div>
        </div>
        {booking.trainer && (
          <div className="card" style={{marginBottom:14}}>
            <div className="card-title">담당 트레이너</div>
            <div style={{display:'flex',alignItems:'center',gap:12}}>
              <div style={{width:48,height:48,borderRadius:'50%',background:'var(--surface1)',flexShrink:0,overflow:'hidden'}}>
                <TrainerPhoto trainerName={booking.trainer} style={{width:48,height:48,borderRadius:'50%',objectFit:'cover',display:'block'}}/>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:500}}>{TRAINER_FULL_NAME[booking.trainer] || booking.trainer} 트레이너</div>
                <div style={{fontSize:12,color:'var(--text3)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{trainerProfiles[booking.trainer]?.intro || '소개가 아직 등록되지 않았어요'}</div>
              </div>
            </div>
            <a href={`?trainer=${booking.trainer}`} className="btn btn-outline" style={{display:'block',textAlign:'center',textDecoration:'none',padding:'9px 0',fontSize:13,marginTop:12}}>프로필 보기 →</a>
          </div>
        )}
        {settings.intro && (
          <div className="card" style={{marginBottom:14}}>
            <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.7,whiteSpace:'pre-wrap',margin:0}}>{settings.intro}</p>
          </div>
        )}
        <div className="card">
          {settings.questions.map(q=>(
            <div key={q.id} style={{marginBottom:16}}>
              <label style={{fontSize:13,fontWeight:500,display:'block',marginBottom:6}}>{q.label}</label>
              <textarea value={answers[q.id]||''} onChange={e=>setAnswers(a=>({...a,[q.id]:e.target.value}))} rows={2} style={{width:'100%',boxSizing:'border-box'}}/>
            </div>
          ))}
          {submitError && <div style={{fontSize:12,color:'var(--red)',marginBottom:10,textAlign:'center'}}>⚠️ {submitError}</div>}
          <button className="btn btn-g" style={{width:'100%',padding:12,fontSize:14,fontWeight:700}} disabled={submitting} onClick={submit}>{submitting?'제출 중…':'제출하기'}</button>
        </div>
      </div>
    </div>
  )
}
