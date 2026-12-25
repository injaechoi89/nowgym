import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { TRAINERS, CONSULT_STORE_KEY, CONSULT_INIT, CONSULT_QUESTION_KEYS, genToken } from '../data.js'

const QUESTION_LABEL = {goal:'운동 목적', health:'부상/질환 이력', preferred:'선호 요일/시간', note:'특이사항'}
const emptyForm = () => ({id:null, name:'', phone:'', trainer:TRAINERS[0].name, desiredAt:'', memo:''})

// 아직 정식 PT회원으로 등록되기 전, 상담을 예약한 분을 기록하는 화면입니다. 예약마다 고유 토큰을
// 가진 설문 페이지가 자동으로 생기고(ConsultSurveyView), "카카오 알림 발송" 버튼은 알림톡
// 발송대행사 연동(서버의 /api/send-consult-alimtalk)이 설정돼야 실제로 동작합니다.
export default function ConsultBookings() {
  const [bookings, setBookings] = useSyncedState(CONSULT_STORE_KEY, CONSULT_INIT)
  const [form, setForm] = useState(null)
  const [sendingId, setSendingId] = useState(null)

  const sorted = bookings.slice().sort((a,b) => (a.desiredAt||'').localeCompare(b.desiredAt||''))

  const openNew = () => setForm(emptyForm())
  const openEdit = (b) => setForm({...b})
  const save = () => {
    if (!form.name.trim()) { alert('이름을 입력해주세요'); return }
    if (!form.phone.trim()) { alert('연락처를 입력해주세요'); return }
    const id = form.id || 'cb'+Date.now()
    const existing = bookings.find(x=>x.id===form.id)
    const nb = {id, name:form.name.trim(), phone:form.phone.trim(), trainer:form.trainer, desiredAt:form.desiredAt, memo:form.memo, status: existing?.status||'pending', token: existing?.token || genToken(), answers: existing?.answers, surveyCompletedAt: existing?.surveyCompletedAt}
    setBookings(list => form.id ? list.map(x => x.id===form.id ? nb : x) : [...list, nb])
    setForm(null)
  }
  const remove = (id) => {
    if (!window.confirm('이 상담 예약을 삭제할까요?')) return
    setBookings(list => list.filter(x => x.id !== id))
  }

  const sendAlimtalk = async (b) => {
    setSendingId(b.id)
    try {
      const surveyUrl = `${window.location.origin}${window.location.pathname}?consult=${b.token}`
      const res = await fetch('/api/send-consult-alimtalk', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({name:b.name, phone:b.phone, trainer:b.trainer, desiredAt:b.desiredAt, surveyUrl}),
      })
      const data = await res.json().catch(()=>({}))
      if (!res.ok) { alert(data.error || '발송에 실패했어요.'); return }
      setBookings(list => list.map(x => x.id===b.id ? {...x, status:'sent'} : x))
      alert(`${b.name}님에게 알림톡을 발송했어요.`)
    } catch {
      alert('발송 중 문제가 생겼어요. 잠시 후 다시 시도해주세요.')
    } finally {
      setSendingId(null)
    }
  }

  return (
    <div>
      <div style={{display:'flex',justifyContent:'flex-end',marginBottom:14}}>
        <button className="btn btn-g" onClick={openNew}>+ 상담 예약 추가</button>
      </div>
      {sorted.length===0 && <div className="empty-state">등록된 상담 예약이 없어요.</div>}
      {sorted.map(b => (
        <div key={b.id} className="card" style={{marginBottom:10}}>
          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:10}}>
            <div>
              <div style={{fontSize:14,fontWeight:500,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                {b.name}
                <span className={`badge ${b.status==='sent'?'badge-g':'badge-o'}`}>{b.status==='sent'?'발송완료':'발송대기'}</span>
                <span className={`badge ${b.answers?'badge-g':'badge-b'}`}>{b.answers?'설문 완료':'설문 미작성'}</span>
              </div>
              <div style={{fontSize:12,color:'var(--text3)',marginTop:4}}>{b.phone} · {b.trainer} 트레이너</div>
              {b.desiredAt && <div style={{fontSize:12,color:'var(--text3)',marginTop:2}}>희망 상담: {b.desiredAt.replace('T',' ')}</div>}
              {b.memo && <div style={{fontSize:12,color:'var(--text2)',marginTop:4}}>📝 {b.memo}</div>}
              {b.answers && (
                <div style={{marginTop:8,padding:'8px 10px',background:'var(--surface1)',borderRadius:'var(--radius)'}}>
                  {CONSULT_QUESTION_KEYS.map(k=>b.answers[k] && (
                    <div key={k} style={{fontSize:12,marginBottom:4}}>
                      <span style={{color:'var(--text3)'}}>{QUESTION_LABEL[k]}: </span>
                      <span style={{color:'var(--text2)'}}>{b.answers[k]}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{display:'flex',gap:6,flexShrink:0}}>
              <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12}} onClick={()=>openEdit(b)}>수정</button>
              <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>remove(b.id)}>삭제</button>
            </div>
          </div>
          <button className="btn btn-kk" style={{width:'100%',marginTop:10,padding:9,fontSize:13}} disabled={sendingId===b.id} onClick={()=>sendAlimtalk(b)}>
            {sendingId===b.id ? '발송 중…' : '💬 카카오 알림 발송 (설문지+상담안내)'}
          </button>
        </div>
      ))}
      {form && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setForm(null)}>
          <div className="modal">
            <div className="modal-title">{form.id ? '상담 예약 수정' : '상담 예약 추가'}</div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>이름</label>
              <input type="text" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="홍길동" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>연락처</label>
              <input type="text" value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} placeholder="010-0000-0000" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>담당 트레이너</label>
              <select value={form.trainer} onChange={e=>setForm(f=>({...f,trainer:e.target.value}))} style={{width:'100%'}}>
                {TRAINERS.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}
              </select>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>희망 상담 일시</label>
              <input type="datetime-local" value={form.desiredAt} onChange={e=>setForm(f=>({...f,desiredAt:e.target.value}))} style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>메모</label>
              <textarea value={form.memo} onChange={e=>setForm(f=>({...f,memo:e.target.value}))} rows={3} placeholder="상담 요청 내용 등" style={{width:'100%'}}/>
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setForm(null)}>취소</button>
              <button className="btn btn-g" onClick={save}>저장</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
