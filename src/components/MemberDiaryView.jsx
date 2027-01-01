import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { PT_MEMBERS_INIT, EXERCISES_INIT, WORKOUT_LOGS_STORE_KEY, WORKOUT_LOGS_INIT, TRAINER_FULL_NAME, TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT, WD, fmtDate, BODY_PARTS, latestExerciseRecord, MEMBER_ROUTINES_STORE_KEY, MEMBER_ROUTINES_INIT, TODAY, toDateInput } from '../data.js'
import { shareKakaoText } from '../kakaoShare.js'
import ExerciseVolumeModal from './ExerciseVolumeModal.jsx'
import ExercisePhoto from './ExercisePhoto.jsx'
import TrainerPhoto from './TrainerPhoto.jsx'

const exVolume = ex => ex.sets.reduce((a,s)=>a+(parseFloat(s.w)||0)*(parseFloat(s.r)||0),0)
const GEN_COOLDOWN_MS = 24*60*60*1000

// 회원이 로그인 없이, 본인 전용 링크(토큰)로 자기 PT 운동일지 전체를 볼 수 있는 공개 화면입니다.
// 여기서 회원이 직접 운동 기록을 남기거나(selfLogged:true, PT 횟수에는 영향 없음), AI가 그동안의
// 기록을 참고해 오늘의 추천 루틴을 만들어주는 것도 회원이 직접 할 수 있습니다.
export default function MemberDiaryView({ token }) {
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [exercises] = useSyncedState('nowgym-exercises', EXERCISES_INIT)
  const [logs, setLogs] = useSyncedState(WORKOUT_LOGS_STORE_KEY, WORKOUT_LOGS_INIT)
  const [trainerProfiles] = useSyncedState(TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT)
  const [routines, setRoutines] = useSyncedState(MEMBER_ROUTINES_STORE_KEY, MEMBER_ROUTINES_INIT)
  const [exInfo, setExInfo] = useState(null)
  const [volEx, setVolEx] = useState(null)
  const [recKk, setRecKk] = useState(null)
  const [writing, setWriting] = useState(false)
  const [editingSelfLogId, setEditingSelfLogId] = useState(null)
  const [wDate, setWDate] = useState('')
  const [wInt, setWInt] = useState('💪 보통')
  const [wParts, setWParts] = useState([])
  const [wMemo, setWMemo] = useState('')
  const [wExs, setWExs] = useState([])
  const [exModal, setExModal] = useState(false)
  const [exModalTarget, setExModalTarget] = useState(null) // 'log' | 'routine'
  const [exPickSearch, setExPickSearch] = useState('')
  const [genLoading, setGenLoading] = useState(false)
  const member = members.find(m => m.token === token)

  if (!member) {
    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,textAlign:'center',background:'var(--bg)'}}>
        <div>
          <div style={{fontSize:40,marginBottom:10}}>🔒</div>
          <div style={{fontSize:15,color:'var(--text3)',lineHeight:1.6}}>링크가 올바르지 않거나 만료되었어요.<br/>담당 트레이너에게 문의해주세요.</div>
        </div>
      </div>
    )
  }

  const myLogs = (logs[member.trainer]||[])
    .map(l => l.date instanceof Date ? l : {...l, date:new Date(l.date)})
    .filter(l => l.memberName===member.name)
    .sort((a,b) => b.date-a.date)

  // 진행중인 PT 현황: 트레이너가 운동일지 저장 시 "PT 횟수에 포함"으로 직접 확정한 회차만
  // 집계합니다(ptSession 필드). 자동으로 순서를 추측하지 않고 트레이너가 확정한 값만 신뢰합니다.
  const currentContract = member.contracts && member.contracts.length ? member.contracts[member.contracts.length-1] : null
  const confirmedLogs = myLogs
    .filter(l => l.ptSession && (!currentContract || l.ptSession.contractId===currentContract.id))
    .slice().sort((a,b)=>a.ptSession.n-b.ptSession.n)
  const totalCount = currentContract ? (currentContract.count ?? currentContract.product.count) : (member.count ?? member.product.count)
  // startOffset: 다른 곳에서 이미 진행한 횟수가 있으면(등록 때 "PT 남은 횟수"를 줄여 입력),
  // 운동일지를 한 번도 안 썼어도 그만큼은 이미 완료된 것으로 봅니다.
  const completedCount = confirmedLogs.reduce((max,l)=>Math.max(max,l.ptSession.n), currentContract?.startOffset||0)
  const remainCount = Math.max(0, totalCount-completedCount)
  const expireDate = currentContract?.expire ?? member.expire

  const trainerFullName = TRAINER_FULL_NAME[member.trainer] || member.trainer
  const trainerProfileUrl = `${window.location.origin}${window.location.pathname}?trainer=${member.trainer}`
  const openRecommendKk = () => {
    setRecKk({
      msg: `[🏋️ ${trainerFullName} 트레이너를 추천해요]\n\n${member.name}님이 나우짐에서 ${trainerFullName} 트레이너와 함께 PT를 진행하고 있어요.\n\n📋 프로필 보기\n${trainerProfileUrl}\n\n나우짐 📞 053-965-0513`,
      shortText: `[나우짐] ${member.name}님이 ${trainerFullName} 트레이너를 추천해요`,
      linkUrl: trainerProfileUrl,
    })
  }
  const sendRecommendKk = () => {
    try { shareKakaoText({text:recKk.shortText, linkUrl:recKk.linkUrl, buttonTitle:'프로필 보기'}) }
    catch (err) { alert(err.message||'카카오톡 공유를 시작하지 못했어요.') }
  }

  // ── 회원 직접 작성 운동 기록 ──────────────────────────────────────────────
  const exByCat = {}; exercises.forEach(e=>{(exByCat[e.category]=exByCat[e.category]||[]).push(e)})
  const togglePart = p => setWParts(ps=>ps.includes(p)?ps.filter(x=>x!==p):[...ps,p])
  const toggleWEx = ex => {
    setWExs(es => {
      const idx = es.findIndex(e=>e.name===ex.name)
      if (idx>=0) return es.filter((_,i)=>i!==idx)
      const prev = latestExerciseRecord(myLogs, ex.name)
      return [...es, {name:ex.name, memo:'', sets: prev ? prev.sets.map(s=>({...s})) : [{w:'',r:'',u:''}]}]
    })
    if (ex.category) setWParts(ps=>ps.includes(ex.category)?ps:[...ps,ex.category])
  }
  const addWSet = i => setWExs(es=>es.map((e,ei)=>{
    if (ei!==i) return e
    const last = e.sets[e.sets.length-1]
    return {...e, sets:[...e.sets, last?{w:last.w,r:last.r,u:last.u}:{w:'',r:'',u:''}]}
  }))
  const rmWEx = i => setWExs(es=>es.filter((_,ei)=>ei!==i))
  const rmWSet = (ei,si) => setWExs(es=>es.map((e,i)=>i===ei?{...e,sets:e.sets.filter((_,j)=>j!==si)}:e))
  const updWSet = (ei,si,field,val) => setWExs(es=>es.map((e,i)=>i===ei?{...e,sets:e.sets.map((s,j)=>j===si?{...s,[field]:val}:s)}:e))
  const updWExMemo = (ei,val) => setWExs(es=>es.map((e,i)=>i===ei?{...e,memo:val}:e))
  const moveWEx = (ei,dir) => setWExs(es=>{
    const ni=ei+dir
    if (ni<0||ni>=es.length) return es
    const arr=[...es]; [arr[ei],arr[ni]]=[arr[ni],arr[ei]]; return arr
  })
  const prevRecordForW = exName => latestExerciseRecord(myLogs.filter(l=>!(editingSelfLogId && l.id===editingSelfLogId)), exName)
  const loadPrevW = (bi, sets, memo) => setWExs(es=>es.map((e,i)=>i===bi?{...e,sets:sets.map(s=>({...s})),memo:memo||e.memo}:e))

  const openNewSelfLog = () => {
    setEditingSelfLogId(null); setWDate(toDateInput(TODAY)); setWInt('💪 보통'); setWParts([]); setWMemo(''); setWExs([])
    setWriting(true)
  }
  const openEditSelfLog = log => {
    setEditingSelfLogId(log.id); setWDate(toDateInput(log.date)); setWInt(log.int); setWParts([...log.parts]); setWMemo(log.memo)
    setWExs(log.exs.map(e=>({name:e.name,memo:e.memo||'',sets:e.sets.map(s=>({...s}))})))
    setWriting(true)
  }
  const saveSelfLog = () => {
    if (!wExs.length) { alert('종목을 추가해주세요'); return }
    if (!wDate) { alert('날짜를 선택해주세요'); return }
    const [py,pm,pd] = wDate.split('-').map(Number)
    const ld = new Date(py,pm-1,pd)
    const id = editingSelfLogId || 'sl'+Date.now()
    const nl = {id, memberName:member.name, date:ld, int:wInt, parts:[...wParts], exs:wExs.map(e=>({name:e.name,memo:e.memo||'',sets:e.sets.map(s=>({...s}))})), memo:wMemo, media:[], ptSession:null, selfLogged:true}
    setLogs(l=>{
      const rest=(l[member.trainer]||[]).filter(x=>x.id!==id)
      return {...l,[member.trainer]:[...rest,nl]}
    })
    setWriting(false)
  }
  const deleteSelfLog = log => {
    if (!window.confirm('이 기록을 삭제할까요?')) return
    setLogs(l=>({...l,[member.trainer]:(l[member.trainer]||[]).filter(x=>x.id!==log.id)}))
  }

  // ── AI 추천 루틴 ──────────────────────────────────────────────────────
  const myRoutine = routines[member.id] || null
  const canGenerate = myLogs.length >= 3
  const cooldownActive = !!(myRoutine?.lastGeneratedAt && (Date.now()-myRoutine.lastGeneratedAt < GEN_COOLDOWN_MS))
  const updRoutineExSet = (ei,si,field,val) => setRoutines(r=>{
    const rt = r[member.id]; if (!rt) return r
    const exs = rt.exercises.map((e,i)=>i===ei?{...e,sets:e.sets.map((s,j)=>j===si?{...s,[field]:val}:s)}:e)
    return {...r,[member.id]:{...rt,exercises:exs}}
  })
  const addRoutineSet = ei => setRoutines(r=>{
    const rt = r[member.id]; if (!rt) return r
    const exs = rt.exercises.map((e,i)=>{
      if (i!==ei) return e
      const last=e.sets[e.sets.length-1]
      return {...e,sets:[...e.sets,last?{w:last.w,r:last.r,u:last.u}:{w:'',r:'',u:''}]}
    })
    return {...r,[member.id]:{...rt,exercises:exs}}
  })
  const rmRoutineSet = (ei,si) => setRoutines(r=>{
    const rt = r[member.id]; if (!rt) return r
    return {...r,[member.id]:{...rt,exercises:rt.exercises.map((e,i)=>i===ei?{...e,sets:e.sets.filter((_,j)=>j!==si)}:e)}}
  })
  const rmRoutineEx = ei => setRoutines(r=>{
    const rt = r[member.id]; if (!rt) return r
    return {...r,[member.id]:{...rt,exercises:rt.exercises.filter((_,i)=>i!==ei)}}
  })
  const toggleExForTarget = ex => {
    if (exModalTarget==='routine') {
      setRoutines(r=>{
        const rt = r[member.id] || {id:'r'+Date.now(), parts:[], exercises:[], createdAt:Date.now(), lastGeneratedAt:null}
        const idx = rt.exercises.findIndex(e=>e.name===ex.name)
        let exs
        if (idx>=0) exs = rt.exercises.filter((_,i)=>i!==idx)
        else {
          const prev = latestExerciseRecord(myLogs, ex.name)
          exs = [...rt.exercises, {name:ex.name, memo:'', sets: prev ? prev.sets.map(s=>({...s})) : [{w:'',r:'',u:''}]}]
        }
        return {...r,[member.id]:{...rt,exercises:exs}}
      })
    } else {
      toggleWEx(ex)
    }
  }
  const generateRoutine = async () => {
    if (!canGenerate || genLoading) return
    if (cooldownActive) { alert('루틴은 하루에 한 번만 새로 만들 수 있어요. 내일 다시 시도해주세요.'); return }
    if (myRoutine && !window.confirm('새로 만들면 지금 루틴은 덮어써요. 계속할까요?')) return
    setGenLoading(true)
    try {
      const history = myLogs.slice(0,30).map(l=>({date:fmtDate(l.date), parts:l.parts, exercises:l.exs.map(e=>e.name)}))
      const exerciseCatalog = exercises.map(e=>({name:e.name, category:e.category}))
      const r = await fetch('/api/generate-routine', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({memberName:member.name, trainer:member.trainer, history, exerciseCatalog})})
      const data = await r.json()
      if (!r.ok) throw new Error(data.error || 'AI 호출에 실패했어요.')
      const validNames = new Set(exercises.map(e=>e.name))
      const picked = (data.exercises||[]).filter(e=>e && e.name && validNames.has(e.name))
      if (!picked.length) throw new Error('추천할 루틴을 만들지 못했어요. 다시 시도해주세요.')
      const builtExercises = picked.map(p=>{
        const n = Math.min(Math.max(parseInt(p.sets)||3,1),6)
        const prev = latestExerciseRecord(myLogs, p.name)
        const sets = Array.from({length:n},(_,i)=> prev?.sets[i] ? {...prev.sets[i]} : (prev?.sets.length ? {...prev.sets[prev.sets.length-1]} : {w:'',r:'',u:''}))
        return {name:p.name, memo:'', sets}
      })
      setRoutines(r0=>({...r0, [member.id]: {id:'r'+Date.now(), parts: Array.isArray(data.parts)?data.parts:[], exercises: builtExercises, createdAt: r0[member.id]?.createdAt || Date.now(), lastGeneratedAt: Date.now()}}))
    } catch (err) {
      alert(err.message || '루틴 생성에 실패했어요.')
    } finally {
      setGenLoading(false)
    }
  }

  return (
    <div style={{minHeight:'100vh',background:'var(--bg)'}}>
      <div style={{maxWidth:640,margin:'0 auto',padding:'24px 16px 60px'}}>
        <div style={{textAlign:'center',marginBottom:20}}>
          <div style={{fontSize:20,fontWeight:600}}>🏋️ {member.name}님의 운동일지</div>
          <div style={{fontSize:13,color:'var(--text3)',marginTop:4}}>{member.trainer} 트레이너 · {member.product.name}</div>
        </div>
        <div className="card" style={{marginBottom:16}}>
          <div className="card-title">담당 트레이너</div>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            <div style={{width:48,height:48,borderRadius:'50%',background:'var(--surface1)',flexShrink:0,overflow:'hidden'}}>
              <TrainerPhoto trainerName={member.trainer} style={{width:48,height:48,borderRadius:'50%',objectFit:'cover',display:'block'}}/>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:14,fontWeight:500}}>{trainerFullName} 트레이너</div>
              <div style={{fontSize:12,color:'var(--text3)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{trainerProfiles[member.trainer]?.intro || '소개가 아직 등록되지 않았어요'}</div>
            </div>
          </div>
          <div style={{display:'flex',gap:8,marginTop:12}}>
            <a href={`?trainer=${member.trainer}`} className="btn btn-outline" style={{flex:1,textAlign:'center',textDecoration:'none',padding:'9px 0',fontSize:13}}>프로필 보기 →</a>
            <button className="btn btn-kk" style={{flex:1,fontSize:13}} onClick={openRecommendKk}>💬 내 트레이너 추천하기</button>
          </div>
        </div>
        <div className="card" style={{marginBottom:16}}>
          <div className="card-title">
            PT 진행 현황
            {currentContract && <a href={`?member=${token}&page=contract&cid=${currentContract.id}`} style={{fontSize:12,color:'var(--text3)',textDecoration:'none'}}>자세히 →</a>}
          </div>
          <div className="rrow"><span className="rl">진행중 상품</span><span className="rv">{currentContract?.product?.name || member.product.name}</span></div>
          <div className="rrow"><span className="rl">완료</span><span className="rv g">{completedCount}회 / {totalCount}회</span></div>
          <div className="rrow"><span className="rl">남은 횟수</span><span className="rv">{remainCount}회</span></div>
          {expireDate && <div className="rrow"><span className="rl">계약 만료일</span><span className="rv">{fmtDate(expireDate)}</span></div>}
          {confirmedLogs.length>0 && (
            <div style={{marginTop:10}}>
              <div style={{fontSize:11,color:'var(--text3)',marginBottom:6}}>진행한 날짜</div>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {confirmedLogs.map(l=>(
                  <span key={l.id} style={{fontSize:11,padding:'3px 8px',borderRadius:10,background:'var(--surface1)',color:'var(--text2)'}}>{l.ptSession.n}. {l.date.getMonth()+1}/{l.date.getDate()}</span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="card" style={{marginBottom:16}}>
          <div className="card-title">내 운동</div>
          <div style={{display:'flex',gap:8}}>
            <button className="btn btn-outline" style={{flex:1}} onClick={openNewSelfLog}>✏️ 오늘 운동 기록하기</button>
            <button className="btn btn-g" style={{flex:1}} disabled={genLoading||!canGenerate||cooldownActive} onClick={generateRoutine}>{genLoading?'생성 중…':'🤖 추천 루틴 생성'}</button>
          </div>
          {!canGenerate && <div style={{fontSize:11,color:'var(--text3)',marginTop:8}}>운동 기록이 3개 이상 쌓이면 AI 추천 루틴을 만들 수 있어요.</div>}
          {canGenerate && cooldownActive && <div style={{fontSize:11,color:'var(--text3)',marginTop:8}}>루틴은 하루에 한 번만 새로 만들 수 있어요.</div>}
          {myRoutine && (
            <div style={{marginTop:12}}>
              {myRoutine.parts?.length>0 && (
                <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>
                  {myRoutine.parts.map(p=><span key={p} style={{fontSize:11,padding:'2px 8px',borderRadius:10,background:'var(--surface1)',color:'var(--text3)'}}>{p}</span>)}
                </div>
              )}
              {myRoutine.exercises.map((ex,ei)=>(
                <div key={ei} style={{border:'0.5px solid var(--border)',borderRadius:'var(--radius)',padding:10,marginBottom:8}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                    <span style={{fontSize:13,fontWeight:500}}>🏋️ {ex.name}</span>
                    <button style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:14}} onClick={()=>rmRoutineEx(ei)}>✕</button>
                  </div>
                  <div style={{display:'grid',gridTemplateColumns:'20px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) 18px',gap:4,marginBottom:4}}>
                    {['세트','무게','횟수','단위',''].map((h,i)=><div key={i} style={{fontSize:10,color:'var(--text3)',textAlign:'center'}}>{h}</div>)}
                  </div>
                  {ex.sets.map((s,si)=>(
                    <div key={si} style={{display:'grid',gridTemplateColumns:'20px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) 18px',gap:4,marginBottom:4,alignItems:'center'}}>
                      <div style={{fontSize:11,color:'var(--text3)',textAlign:'center'}}>{si+1}</div>
                      <input type="number" value={s.w} onChange={e=>updRoutineExSet(ei,si,'w',e.target.value)} placeholder="0" style={{textAlign:'center',fontSize:12,padding:'4px 2px'}}/>
                      <input type="number" value={s.r} onChange={e=>updRoutineExSet(ei,si,'r',e.target.value)} placeholder="0" style={{textAlign:'center',fontSize:12,padding:'4px 2px'}}/>
                      <select value={s.u} onChange={e=>updRoutineExSet(ei,si,'u',e.target.value)} style={{fontSize:11,padding:'4px 2px'}}>
                        <option value="">회</option><option value="초">초</option><option value="분">분</option>
                      </select>
                      <button style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:12}} onClick={()=>rmRoutineSet(ei,si)}>✕</button>
                    </div>
                  ))}
                  <button style={{width:'100%',padding:'4px',border:'0.5px dashed var(--border)',background:'transparent',borderRadius:'var(--radius)',fontSize:11,color:'var(--text3)',cursor:'pointer',marginTop:4}} onClick={()=>addRoutineSet(ei)}>+ 세트 추가</button>
                </div>
              ))}
              <button className="btn btn-outline" style={{width:'100%'}} onClick={()=>{setExModalTarget('routine');setExPickSearch('');setExModal(true)}}>+ 종목 추가</button>
              <div style={{fontSize:11,color:'var(--text3)',textAlign:'center',marginTop:8}}>수정하면 바로 저장돼요</div>
            </div>
          )}
        </div>
        {myLogs.length===0 && <div style={{textAlign:'center',padding:'3rem 1rem',color:'var(--text3)'}}>아직 기록된 운동일지가 없어요.</div>}
        {myLogs.map(l => (
          <div key={l.id} className="card" style={{marginBottom:12}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8,flexWrap:'wrap',gap:6}}>
              <span style={{fontSize:14,fontWeight:600}}>{fmtDate(l.date)} ({WD[l.date.getDay()]})</span>
              <div style={{display:'flex',gap:6,alignItems:'center'}}>
                {l.selfLogged && <span className="badge badge-o">✏️ 내가 작성</span>}
                <span className="badge badge-g">컨디션 · {l.int}</span>
              </div>
            </div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>
              {l.parts.map(p => <span key={p} style={{fontSize:11,padding:'2px 8px',borderRadius:10,background:'var(--surface1)',color:'var(--text3)'}}>{p}</span>)}
            </div>
            {l.exs.map((e,i) => {
              const info = exercises.find(ex => ex.name===e.name)
              const hasInfo = info && (info.desc||info.videoUrl||info.hasPhoto)
              return (
                <div key={i} style={{marginBottom:8,paddingBottom:8,borderBottom:i<l.exs.length-1?'0.5px solid var(--border)':'none'}}>
                  <div style={{display:'flex',justifyContent:'space-between',fontSize:13,fontWeight:500}}>
                    <span>{e.name}{hasInfo&&<button style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:13,padding:'0 0 0 4px'}} onClick={()=>setExInfo(info)}>ⓘ</button>}<button title={`${e.name} 볼륨 추이 보기`} style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:13,padding:'0 0 0 4px'}} onClick={()=>setVolEx(e.name)}>📈</button></span>
                    <span style={{color:'var(--text3)',fontSize:11}}>VOL {Math.round(exVolume(e)).toLocaleString()}kg</span>
                  </div>
                  <div style={{fontSize:12,color:'var(--text2)',marginTop:2}}>
                    {e.sets.map((s,si) => `${si+1}세트 ${s.w>0?s.w+'kg ':''}${s.r}${s.u||'회'}`).join(', ')}
                  </div>
                  {e.memo && <div style={{fontSize:11,color:'var(--text3)',marginTop:3}}>📝 {e.memo}</div>}
                </div>
              )
            })}
            {l.memo && <div style={{fontSize:12,color:'var(--text2)',marginTop:6}}>📝 {l.memo}</div>}
            {l.selfLogged && (
              <div style={{display:'flex',gap:8,marginTop:10}}>
                <button className="btn btn-outline" style={{flex:1,fontSize:12,padding:'6px 0'}} onClick={()=>openEditSelfLog(l)}>수정</button>
                <button className="btn btn-danger" style={{flex:1,fontSize:12,padding:'6px 0'}} onClick={()=>deleteSelfLog(l)}>삭제</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {writing && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setWriting(false)}>
          <div className="modal" style={{width:560}}>
            <div className="modal-title">{editingSelfLogId?'운동 기록 수정':'오늘 운동 기록하기'}</div>
            <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>날짜</label>
            <input type="date" value={wDate} onChange={e=>setWDate(e.target.value)} style={{marginBottom:10,width:'100%',boxSizing:'border-box'}}/>
            <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>컨디션</label>
            <div style={{display:'flex',gap:6,marginBottom:10}}>
              {['😄 최상','🙂 좋음','😐 보통','😣 안좋음'].map(v=><button key={v} style={{flex:1,minWidth:0,padding:'6px 2px',border:'0.5px solid '+(wInt===v?'var(--green)':'var(--border)'),borderRadius:'var(--radius)',background:wInt===v?'var(--green-light)':'transparent',fontSize:11,cursor:'pointer',color:wInt===v?'var(--green-dark)':'var(--text2)',fontWeight:wInt===v?500:400}} onClick={()=>setWInt(v)}>{v}</button>)}
            </div>
            <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>운동 부위</label>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:12}}>
              {BODY_PARTS.map(p=><button key={p} style={{padding:'5px 12px',border:'0.5px solid '+(wParts.includes(p)?'var(--green)':'var(--border)'),borderRadius:20,fontSize:12,background:wParts.includes(p)?'var(--green-light)':'transparent',color:wParts.includes(p)?'var(--green-dark)':'var(--text2)',cursor:'pointer'}} onClick={()=>togglePart(p)}>{p}</button>)}
            </div>
            {wExs.map((ex,bi)=>(
              <div key={bi} style={{border:'0.5px solid var(--border)',borderRadius:'var(--radius)',padding:10,marginBottom:8}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:6}}>
                  <span style={{fontSize:13,fontWeight:500}}>🏋️ {ex.name}</span>
                  <div style={{display:'flex',alignItems:'center',gap:2}}>
                    <button disabled={bi===0} style={{background:'transparent',border:'none',color:bi===0?'var(--border)':'var(--text3)',cursor:bi===0?'default':'pointer',fontSize:13,padding:'0 4px'}} onClick={()=>moveWEx(bi,-1)}>▲</button>
                    <button disabled={bi===wExs.length-1} style={{background:'transparent',border:'none',color:bi===wExs.length-1?'var(--border)':'var(--text3)',cursor:bi===wExs.length-1?'default':'pointer',fontSize:13,padding:'0 4px'}} onClick={()=>moveWEx(bi,1)}>▼</button>
                    <button style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:15,padding:'0 4px'}} onClick={()=>rmWEx(bi)}>✕</button>
                  </div>
                </div>
                {(()=>{const prev=prevRecordForW(ex.name); return prev&&(
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,fontSize:11,color:'var(--text3)',background:'var(--surface1)',borderRadius:8,padding:'5px 8px',marginBottom:6}}>
                    <span>지난 기록({fmtDate(prev.date)}): {prev.sets.map(s=>`${s.w>0?s.w+'kg ':''}${s.r}${s.u||'회'}`).join(', ')}</span>
                    <button style={{background:'transparent',border:'none',color:'var(--blue)',cursor:'pointer',fontSize:11,fontWeight:600,whiteSpace:'nowrap'}} onClick={()=>loadPrevW(bi,prev.sets,prev.memo)}>불러오기</button>
                  </div>
                )})()}
                {ex.sets.map((s,si)=>(
                  <div key={si} style={{display:'grid',gridTemplateColumns:'20px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) 18px',gap:4,marginBottom:4,alignItems:'center'}}>
                    <div style={{fontSize:11,color:'var(--text3)',textAlign:'center'}}>{si+1}</div>
                    <input type="number" value={s.w} onChange={e=>updWSet(bi,si,'w',e.target.value)} placeholder="무게" style={{textAlign:'center',fontSize:12,padding:'4px 2px'}}/>
                    <input type="number" value={s.r} onChange={e=>updWSet(bi,si,'r',e.target.value)} placeholder="횟수" style={{textAlign:'center',fontSize:12,padding:'4px 2px'}}/>
                    <select value={s.u} onChange={e=>updWSet(bi,si,'u',e.target.value)} style={{fontSize:11,padding:'4px 2px'}}>
                      <option value="">회</option><option value="초">초</option><option value="분">분</option>
                    </select>
                    <button style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:12}} onClick={()=>rmWSet(bi,si)}>✕</button>
                  </div>
                ))}
                <button style={{width:'100%',padding:'5px',border:'0.5px dashed var(--border)',background:'transparent',borderRadius:'var(--radius)',fontSize:12,color:'var(--text3)',cursor:'pointer',marginTop:4}} onClick={()=>addWSet(bi)}>+ 세트 추가</button>
                <div style={{marginTop:6}}>
                  <input type="text" value={ex.memo} onChange={e=>updWExMemo(bi,e.target.value)} placeholder="이 종목 메모 (선택)" style={{width:'100%',fontSize:12,padding:'6px 8px',boxSizing:'border-box'}}/>
                </div>
              </div>
            ))}
            <button className="btn btn-outline" style={{width:'100%',marginBottom:10}} onClick={()=>{setExModalTarget('log');setExPickSearch('');setExModal(true)}}>+ 종목 추가</button>
            <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>메모</label>
            <textarea value={wMemo} onChange={e=>setWMemo(e.target.value)} rows={3} placeholder="오늘 느낀 점 등" style={{width:'100%',marginBottom:12,boxSizing:'border-box'}}/>
            <div style={{display:'flex',gap:8}}>
              <button className="btn btn-outline" style={{flex:1}} onClick={()=>setWriting(false)}>취소</button>
              <button className="btn btn-g" style={{flex:2}} onClick={saveSelfLog}>저장</button>
            </div>
          </div>
        </div>
      )}
      {exModal && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setExModal(false)}>
          <div className="modal">
            <div className="modal-title">운동 종목 선택</div>
            <input
              type="text"
              value={exPickSearch}
              onChange={e=>setExPickSearch(e.target.value)}
              placeholder="🔍 운동명으로 검색"
              style={{width:'100%',marginBottom:12,boxSizing:'border-box'}}
            />
            {(()=>{
              const q=exPickSearch.trim().toLowerCase()
              const filtered=Object.fromEntries(
                Object.entries(exByCat)
                  .map(([cat,exs])=>[cat, q?exs.filter(ex=>ex.name.toLowerCase().includes(q)):exs])
                  .filter(([,exs])=>exs.length>0)
              )
              if(q&&Object.keys(filtered).length===0) return <div style={{textAlign:'center',padding:'1.5rem',color:'var(--text3)',fontSize:13}}>검색 결과가 없어요.</div>
              const selectedSet = exModalTarget==='routine' ? new Set((myRoutine?.exercises||[]).map(e=>e.name)) : new Set(wExs.map(e=>e.name))
              return Object.entries(filtered).map(([cat,exs])=>(
              <div key={cat} style={{marginBottom:12}}>
                <div style={{fontSize:12,fontWeight:500,color:'var(--text3)',marginBottom:6}}>{cat}</div>
                <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                  {exs.map(ex=>{
                    const selected=selectedSet.has(ex.name)
                    return (
                      <div key={ex.id} style={{display:'flex',alignItems:'center',border:'1.5px solid '+(selected?'var(--green)':'var(--border)'),borderRadius:20,background:selected?'var(--green-light)':'var(--surface1)'}}>
                        <button style={{display:'flex',alignItems:'center',gap:6,padding:'6px 8px 6px 14px',border:'none',background:'transparent',borderRadius:20,fontSize:13,cursor:'pointer',color:selected?'var(--green-dark)':'var(--text)',fontWeight:selected?600:400}} onClick={()=>toggleExForTarget(ex)}>
                          {selected?'✓ ':''}
                          {ex.hasPhoto&&<ExercisePhoto exerciseId={ex.id} style={{width:20,height:20,borderRadius:4,objectFit:'cover'}}/>}
                          {ex.name}
                        </button>
                        {(ex.desc||ex.videoUrl||ex.hasPhoto)&&<button style={{background:'transparent',border:'none',color:'var(--text3)',cursor:'pointer',fontSize:13,padding:'4px 10px 4px 0'}} onClick={()=>setExInfo(ex)}>ⓘ</button>}
                      </div>
                    )
                  })}
                </div>
              </div>
              ))
            })()}
            <button className="btn btn-g" style={{width:'100%',marginTop:8}} onClick={()=>setExModal(false)}>선택 완료</button>
          </div>
        </div>
      )}
      {exInfo && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setExInfo(null)}>
          <div className="modal">
            <div className="modal-title">{exInfo.name}</div>
            {exInfo.hasPhoto && <ExercisePhoto exerciseId={exInfo.id} alt={exInfo.name} style={{width:'100%',borderRadius:'var(--radius)',marginBottom:10,display:'block'}}/>}
            {exInfo.desc && <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.6,marginBottom:10,whiteSpace:'pre-wrap'}}>{exInfo.desc}</p>}
            {exInfo.videoUrl && <a href={exInfo.videoUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{width:'100%',display:'block',textAlign:'center',marginBottom:10,textDecoration:'none',boxSizing:'border-box'}}>▶ 운동 영상 보기</a>}
            <button className="btn btn-g" style={{width:'100%'}} onClick={()=>setExInfo(null)}>닫기</button>
          </div>
        </div>
      )}
      {volEx&&<ExerciseVolumeModal exerciseName={volEx} logs={myLogs} onClose={()=>setVolEx(null)}/>}
      {recKk && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setRecKk(null)}>
          <div className="modal">
            <div className="modal-title">💬 트레이너 추천하기</div>
            <div style={{background:'#FEE500',borderRadius:12,padding:14,fontSize:13,color:'#3C1E1E',lineHeight:1.8,whiteSpace:'pre-wrap',marginBottom:6}}>{recKk.msg}</div>
            <div style={{fontSize:11,color:'var(--text3)',marginBottom:12}}>💬 카카오톡 공유하기는 카카오 정책상 짧은 알림 문구 + 링크로만 발송돼요 ("{recKk.shortText}"). 전체 내용은 링크를 눌러 확인하게 됩니다.</div>
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <button className="btn btn-outline" style={{flex:1}} onClick={()=>setRecKk(null)}>닫기</button>
            </div>
            <button className="btn btn-kk" style={{width:'100%',padding:11,fontSize:14,fontWeight:700}} onClick={sendRecommendKk}>💬 카카오톡 공유하기</button>
          </div>
        </div>
      )}
    </div>
  )
}
