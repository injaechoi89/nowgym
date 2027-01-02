import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { TRAINERS, CONSULT_STORE_KEY, CONSULT_INIT, genToken } from '../data.js'

const emptyForm = () => ({id:null, name:'', phone:'', trainer:TRAINERS[0].name, desiredAt:'', memo:''})

// 아직 정식 PT회원으로 등록되기 전, 상담을 예약한 분을 기록하는 화면입니다. 예약마다 고유 토큰을
// 가진 설문 페이지가 자동으로 생기고(ConsultSurveyView), "카카오 알림 발송" 버튼은 알림톡
// 발송대행사 연동(서버의 /api/send-consult-alimtalk)이 설정돼야 실제로 동작합니다.
const adTemplate = name => `(광고) [나우짐] ${name}님, 상담 때 좋은 시간이었어요! 운동 시작하고 싶으실 때 언제든 편하게 연락주세요 :) 문의 053-965-0513\n무료수신거부 053-965-0513`

// 상담 설문 문항은 설정에서 자유롭게 바꿀 수 있어서 고정된 id로 찾을 수 없다보니,
// "어떻게 알게 되셨나요" 류의 질문 라벨을 느슨하게 매칭해 유입 경로를 추정합니다.
const SOURCE_HINTS = ['어떻게 알게', '유입', '경로']
const sourceOf = (b) => {
  const hit = (b.answers||[]).find(a => SOURCE_HINTS.some(h => a.label.includes(h)))
  return hit && hit.value.trim() ? hit.value.trim() : null
}

export default function ConsultBookings({ onRegisterFromConsult }) {
  const [bookings, setBookings] = useSyncedState(CONSULT_STORE_KEY, CONSULT_INIT)
  const [form, setForm] = useState(null)
  const [sendingId, setSendingId] = useState(null)
  const [tab, setTab] = useState('all')
  const [adModal, setAdModal] = useState(null)
  const [sendingAd, setSendingAd] = useState(false)
  const [guideLoadingId, setGuideLoadingId] = useState(null)
  const [expanded, setExpanded] = useState(() => new Set())
  const toggleExpand = (id) => setExpanded(s => {
    const next = new Set(s)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const filtered = tab==='hold' ? bookings.filter(b=>b.outcome==='hold') : bookings
  const sorted = filtered.slice().sort((a,b) => (a.desiredAt||'').localeCompare(b.desiredAt||''))
  const holdCount = bookings.filter(b=>b.outcome==='hold').length

  const sourceStats = (() => {
    const map = {}
    bookings.forEach(b => {
      const src = sourceOf(b) || '미확인'
      if (!map[src]) map[src] = {total:0, converted:0}
      map[src].total++
      if (b.outcome==='converted') map[src].converted++
    })
    return Object.entries(map).sort((a,b)=>b[1].total-a[1].total)
  })()
  const hasSourceData = bookings.some(b=>sourceOf(b))

  const setOutcome = (b, outcome) => {
    setBookings(list => list.map(x => x.id===b.id ? {...x, outcome} : x))
    if (outcome==='converted' && onRegisterFromConsult) {
      onRegisterFromConsult({name:b.name, phone:b.phone, trainer:b.trainer, goal:b.memo||'', answers:b.answers||[]})
    }
  }

  const generateGuide = async (b) => {
    setGuideLoadingId(b.id)
    try {
      const res = await fetch('/api/consult-guide', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({name:b.name, trainer:b.trainer, answers:b.answers}),
      })
      const data = await res.json().catch(()=>({}))
      if (!res.ok) { alert(data.error || 'AI 가이드 생성에 실패했어요.'); return }
      setBookings(list => list.map(x => x.id===b.id ? {...x, aiGuide:data.text} : x))
    } catch {
      alert('AI 가이드 생성 중 문제가 생겼어요. 잠시 후 다시 시도해주세요.')
    } finally {
      setGuideLoadingId(null)
    }
  }

  const openAdModal = (b) => setAdModal({ id:b.id, name:b.name, phone:b.phone, text: adTemplate(b.name), agree:false })
  const sendAd = async () => {
    if (!adModal.agree) { alert('광고성 정보 수신 동의를 받은 분인지 먼저 확인해주세요.'); return }
    setSendingAd(true)
    try {
      const res = await fetch('/api/send-ad-sms', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({phone:adModal.phone, text:adModal.text}),
      })
      const data = await res.json().catch(()=>({}))
      if (!res.ok) { alert(data.error || '발송에 실패했어요.'); return }
      alert(`${adModal.name}님에게 문자를 발송했어요.`)
      setAdModal(null)
    } catch {
      alert('발송 중 문제가 생겼어요. 잠시 후 다시 시도해주세요.')
    } finally {
      setSendingAd(false)
    }
  }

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
      {hasSourceData && (
        <div className="card" style={{marginBottom:14}}>
          <div className="card-title">📊 유입 경로별 전환율</div>
          <div style={{display:'flex',flexDirection:'column',gap:6}}>
            {sourceStats.map(([src,st]) => (
              <div key={src} style={{display:'flex',alignItems:'center',gap:8,fontSize:12}}>
                <span style={{flex:1,minWidth:0,color:'var(--text2)'}}>{src}</span>
                <span style={{color:'var(--text3)'}}>{st.total}건</span>
                <span style={{fontWeight:600,color:st.converted>0?'var(--green-dark)':'var(--text3)'}}>등록 {st.converted}건 ({st.total?Math.round(st.converted/st.total*100):0}%)</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14,gap:10,flexWrap:'wrap'}}>
        <div style={{display:'flex',gap:6}}>
          <button className={`btn ${tab==='all'?'btn-g':'btn-outline'}`} style={{padding:'6px 12px',fontSize:12}} onClick={()=>setTab('all')}>전체</button>
          <button className={`btn ${tab==='hold'?'btn-g':'btn-outline'}`} style={{padding:'6px 12px',fontSize:12}} onClick={()=>setTab('hold')}>⏸ 보류 {holdCount>0?`(${holdCount})`:''}</button>
        </div>
        <button className="btn btn-g" onClick={openNew}>+ 상담 예약 추가</button>
      </div>
      {sorted.length===0 && <div className="empty-state">{tab==='hold'?'보류 처리된 상담이 없어요.':'등록된 상담 예약이 없어요.'}</div>}
      {sorted.map(b => (
        <div key={b.id} className="card" style={{marginBottom:10}}>
          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:10}}>
            <div style={{flex:1,minWidth:0,cursor:'pointer'}} onClick={()=>toggleExpand(b.id)}>
              <div style={{fontSize:14,fontWeight:500,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                <span style={{color:'var(--text2)',fontSize:18,fontWeight:700,lineHeight:1}}>{expanded.has(b.id)?'▾':'▸'}</span>
                {b.name}
                <span className={`badge ${b.status==='sent'?'badge-g':'badge-o'}`}>{b.status==='sent'?'발송완료':'발송대기'}</span>
                <span className={`badge ${b.answers&&b.answers.length>0?'badge-g':'badge-b'}`}>{b.answers&&b.answers.length>0?'설문 완료':'설문 미작성'}</span>
                {b.outcome==='converted' && <span className="badge badge-g">✅ 등록완료</span>}
                {b.outcome==='hold' && <span className="badge badge-o">⏸ 보류</span>}
              </div>
              <div style={{fontSize:12,color:'var(--text3)',marginTop:4}}>{b.phone} · {b.trainer} 트레이너</div>
              {b.desiredAt && <div style={{fontSize:12,color:'var(--text3)',marginTop:2}}>희망 상담: {b.desiredAt.replace('T',' ')}</div>}
            </div>
            <div style={{display:'flex',gap:6,flexShrink:0}}>
              <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12}} onClick={()=>openEdit(b)}>수정</button>
              <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>remove(b.id)}>삭제</button>
            </div>
          </div>
          {expanded.has(b.id) && <>
          {b.memo && <div style={{fontSize:12,color:'var(--text2)',marginTop:8}}>📝 {b.memo}</div>}
          {b.answers && b.answers.length>0 && (
            <div style={{marginTop:8,marginLeft:-20,marginRight:-20,padding:'8px 20px',background:'var(--surface1)'}}>
              {b.answers.map((a,i)=>(
                <div key={i} style={{fontSize:12,padding:'8px 0',borderBottom:i<b.answers.length-1?'1px solid var(--border)':'none'}}>
                  <div style={{color:'var(--text3)',marginBottom:3}}>{a.label}</div>
                  <div style={{color:'var(--text)',fontWeight:600}}>{a.value}</div>
                </div>
              ))}
            </div>
          )}
          {b.answers && b.answers.length>0 && (
            <div style={{marginTop:10}}>
              {b.aiGuide && (
                <div style={{background:'var(--blue-light)',borderRadius:'var(--radius)',padding:'10px 12px',marginBottom:8}}>
                  <div style={{fontSize:11,fontWeight:700,color:'var(--blue-dark)',marginBottom:5}}>🤖 AI 상담 가이드</div>
                  <div style={{fontSize:12.5,color:'var(--text)',lineHeight:1.6,whiteSpace:'pre-wrap'}}>{b.aiGuide}</div>
                </div>
              )}
              <button className="btn btn-outline" style={{width:'100%',padding:8,fontSize:12}} disabled={guideLoadingId===b.id} onClick={()=>generateGuide(b)}>
                {guideLoadingId===b.id ? 'AI 가이드 생성 중…' : (b.aiGuide ? '🤖 AI 가이드 다시 생성' : '🤖 AI 상담 가이드 보기')}
              </button>
            </div>
          )}
          <button className="btn btn-kk" style={{width:'100%',marginTop:10,padding:9,fontSize:13}} disabled={sendingId===b.id} onClick={()=>sendAlimtalk(b)}>
            {sendingId===b.id ? '발송 중…' : '💬 카카오 알림 발송 (설문지+상담안내)'}
          </button>
          <div style={{display:'flex',gap:6,marginTop:8}}>
            <button className="btn btn-outline" style={{flex:1,padding:8,fontSize:12}} onClick={()=>setOutcome(b,'converted')}>✅ 등록완료 → 회원 등록</button>
            <button className="btn btn-outline" style={{flex:1,padding:8,fontSize:12}} onClick={()=>setOutcome(b,'hold')}>⏸ 보류</button>
          </div>
          {b.outcome==='hold' && (
            <button className="btn btn-outline" style={{width:'100%',marginTop:6,padding:8,fontSize:12}} onClick={()=>openAdModal(b)}>📣 광고 문자 보내기</button>
          )}
          </>}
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
      {adModal && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setAdModal(null)}>
          <div className="modal">
            <div className="modal-title">{adModal.name}님께 광고 문자 보내기</div>
            <div style={{fontSize:12,color:'var(--text3)',marginBottom:10,lineHeight:1.6}}>
              광고성 문자는 사전에 수신 동의를 받은 분께만 보낼 수 있어요(정보통신망법). "(광고)" 표시와 수신거부 안내는 자동으로 들어가 있어요.
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>연락처</label>
              <input type="text" value={adModal.phone} readOnly style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>메시지 내용</label>
              <textarea value={adModal.text} onChange={e=>setAdModal(m=>({...m,text:e.target.value}))} rows={5} style={{width:'100%'}}/>
            </div>
            <label style={{display:'flex',alignItems:'flex-start',gap:8,fontSize:12,color:'var(--text2)',marginBottom:14,cursor:'pointer'}}>
              <input type="checkbox" checked={adModal.agree} onChange={e=>setAdModal(m=>({...m,agree:e.target.checked}))} style={{marginTop:2}}/>
              이 회원님께 광고성 정보 수신 동의를 받았음을 확인했어요.
            </label>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setAdModal(null)}>취소</button>
              <button className="btn btn-g" disabled={sendingAd} onClick={sendAd}>{sendingAd?'발송 중…':'문자 발송'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
