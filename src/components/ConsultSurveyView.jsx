import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { CONSULT_STORE_KEY, CONSULT_INIT, CONSULT_QUESTION_KEYS, CONSULT_SETTINGS_STORE_KEY, CONSULT_SETTINGS_INIT } from '../data.js'

const emptyAnswers = () => ({goal:'', health:'', preferred:'', note:''})

// 상담 예약자가 로그인 없이, 카카오톡으로 받은 본인 전용 링크로 상담 전 설문을 작성하는 공개 화면입니다.
export default function ConsultSurveyView({ token }) {
  const [bookings, setBookings] = useSyncedState(CONSULT_STORE_KEY, CONSULT_INIT)
  const [settings] = useSyncedState(CONSULT_SETTINGS_STORE_KEY, CONSULT_SETTINGS_INIT)
  const booking = bookings.find(b => b.token === token)
  const [answers, setAnswers] = useState(emptyAnswers())
  const [justSubmitted, setJustSubmitted] = useState(false)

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

  const submit = () => {
    setBookings(list => list.map(b => b.id===booking.id ? {...b, answers, surveyCompletedAt: Date.now()} : b))
    setJustSubmitted(true)
  }

  if (booking.answers || justSubmitted) {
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
        <div className="card">
          {CONSULT_QUESTION_KEYS.map(k=>(
            <div key={k} style={{marginBottom:16}}>
              <label style={{fontSize:13,fontWeight:500,display:'block',marginBottom:6}}>{settings.questions[k]}</label>
              <textarea value={answers[k]} onChange={e=>setAnswers(a=>({...a,[k]:e.target.value}))} rows={2} style={{width:'100%',boxSizing:'border-box'}}/>
            </div>
          ))}
          <button className="btn btn-g" style={{width:'100%',padding:12,fontSize:14,fontWeight:700}} onClick={submit}>제출하기</button>
        </div>
      </div>
    </div>
  )
}
