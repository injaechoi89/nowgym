import {useState} from 'react'
import {useSyncedState} from '../useSyncedState.js'
import {TODAY,ML,WD,TRAINERS,VAC_DATA,VAC_LEGACY_NOTE,isVacNote,vacationEntriesInYear,HOL_RECORDS_INIT,VACATION_QUOTA_INIT,VACATION_REQUESTS_STORE_KEY,VACATION_REQUESTS_INIT,datesBetween,formatVacPeriod,fmt,fmtDate,fmtDateShort,toDateInput,isPast,extendExpiryForVacationDays,revertExpiryForVacationDay,previewVacationAffectedMembers,PT_MEMBERS_INIT,PT_DATA} from '../data.js'
import {HOL_TYPES,HOL_TYPE_COLOR,holidayBonusAmount,recordBonusAmount,holidayLabel} from '../holSettings.js'
const holAmt = holidayBonusAmount
const holLbl = holidayLabel
function holColor(t){return HOL_TYPE_COLOR[t]||'#8b8fa3';}
const TRAINER_DOT_COLOR = {정우:'#6B5CE7', 준혁:'#1D9E75', 건호:'#D4537E', 인재:'#378ADD'}
export default function Schedule({role, myTrainer}) {
  const isOwner = role==='원장님'
  const [tab, setTab] = useState('hol')
  const [trainer, setTrainer] = useState(isOwner ? '정우' : myTrainer)
  const effectiveTrainer = trainer
  const canEditVac = isOwner
  const [year, setYear] = useState(TODAY.getFullYear())
  const [month, setMonth] = useState(TODAY.getMonth())
  const [vacData, setVacData] = useSyncedState('nowgym-vacations', VAC_DATA)
  const [vacQuota] = useSyncedState('nowgym-vacation-quota', VACATION_QUOTA_INIT)
  const [vacRequests, setVacRequests] = useSyncedState(VACATION_REQUESTS_STORE_KEY, VACATION_REQUESTS_INIT)
  const [members, setMembers] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [ptData] = useSyncedState('nowgym-pt-schedule', PT_DATA)
  const [reqForm, setReqForm] = useState(null)
  const [holRecs, setHolRecs] = useSyncedState('nowgym-holiday-work', HOL_RECORDS_INIT)
  const [holModal, setHolModal] = useState(null)
  const [holSelTrainer, setHolSelTrainer] = useState('정우')
  const [holSelType, setHolSelType] = useState('normal')
  const [holSelAmt, setHolSelAmt] = useState(0)
  const amtForType = (t, rec) => t==='normal' ? 0 : (rec && rec.type===t ? recordBonusAmount(rec) : holAmt(t))
  const changeMonth = d=>{let m=month+d,y=year;if(m>11){m=0;y++}if(m<0){m=11;y--}setMonth(m);setYear(y)}
  const quota = vacQuota[effectiveTrainer] ?? 12
  // 휴가는 매년 1월에 quota만큼 새로 생기므로, 사용량 집계는 항상 지금 보고 있는 연도(year) 기준입니다.
  const entriesThisYear = vacationEntriesInYear(effectiveTrainer, year, vacData)
  const dateVacs = entriesThisYear.filter(k=>!isVacNote(k))
  const noteVacs = entriesThisYear.filter(isVacNote)
  const used = noteVacs.length + dateVacs.filter(k=>{const p=k.split('-');return isPast(new Date(+p[0],+p[1]-1,+p[2]))}).length
  const upcoming = dateVacs.filter(k=>{const p=k.split('-');return !isPast(new Date(+p[0],+p[1]-1,+p[2]))}).length
  const remain = quota-used-upcoming
  const myPendingRequests = vacRequests.filter(r=>r.trainer===effectiveTrainer && r.status==='pending')
  const allPendingRequests = vacRequests.filter(r=>r.status==='pending').sort((a,b)=>a.requestedAt-b.requestedAt)

  const openNewRequest = () => setReqForm({start: toDateInput(TODAY), end: toDateInput(TODAY)})
  const submitRequest = () => {
    if (!reqForm.start || !reqForm.end) { alert('날짜를 선택해주세요'); return }
    const keys = datesBetween(reqForm.start, reqForm.end)
    if (keys.length===0) { alert('종료일이 시작일보다 빠를 수 없어요'); return }
    const approvedKeys = new Set((vacData[effectiveTrainer]||[]).filter(k=>!isVacNote(k)))
    const pendingKeys = new Set(myPendingRequests.flatMap(r=>datesBetween(r.start,r.end)))
    if (keys.some(k=>approvedKeys.has(k)||pendingKeys.has(k))) { alert('이미 신청했거나 승인된 날짜가 포함돼 있어요.'); return }
    if (keys.length > remain - pendingKeys.size) { alert(`신청하려는 ${keys.length}일이 남은 연차(${remain-pendingKeys.size}일)보다 많아요.`); return }
    const req = {id:'vr'+Date.now(), trainer:effectiveTrainer, start:reqForm.start, end:reqForm.end, status:'pending', requestedAt:Date.now()}
    setVacRequests(list=>[...list, req])
    setReqForm(null)
    fetch('/api/notify', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'vacation-request', trainer:effectiveTrainer, start:reqForm.start, end:reqForm.end, days:keys.length})}).catch(()=>{})
  }
  const notifyDecision = (req, approved) => {
    fetch('/api/notify', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'vacation-decision', trainer:req.trainer, start:req.start, end:req.end, approved})}).catch(()=>{})
  }
  const approveRequest = (req) => {
    const keys = datesBetween(req.start, req.end)
    setVacData(v=>({...v, [req.trainer]: [...new Set([...(v[req.trainer]||[]), ...keys])]}))
    setVacRequests(list=>list.map(r=>r.id===req.id?{...r,status:'approved',decidedAt:Date.now()}:r))
    const { members: nextMembers, extended } = extendExpiryForVacationDays(req.trainer, keys, members, ptData)
    if (extended.length) {
      setMembers(nextMembers)
      alert(`${req.trainer} 트레이너 휴가로 인해 ${[...new Set(extended.map(e=>e.name))].join(', ')}님의 PT 만료일이 자동 연장됐어요.`)
    }
    notifyDecision(req, true)
  }
  const rejectRequest = (req) => {
    if (!window.confirm(`${req.trainer}님의 휴가 신청을 거절할까요?`)) return
    setVacRequests(list=>list.map(r=>r.id===req.id?{...r,status:'rejected',decidedAt:Date.now()}:r))
    notifyDecision(req, false)
  }

  const monthRecs = holRecs.filter(r=>{const p=r.date.split('-');return +p[0]===year&&+p[1]===month+1})
  const holTotal = monthRecs.reduce((a,r)=>a+recordBonusAmount(r),0)
  const fd = new Date(year,month,1).getDay()
  const dim = new Date(year,month+1,0).getDate()
  return (
    <div>
      <div style={{display:'flex',gap:4,background:'var(--surface1)',borderRadius:'var(--radius)',padding:4,marginBottom:16,width:'fit-content'}}>
        <button className={`btn${tab==='hol'?' btn-g':''}`} onClick={()=>setTab('hol')}>🌞 휴일근무</button>
        <button className={`btn${tab==='vac'?' btn-g':''}`} onClick={()=>setTab('vac')}>🌴 휴가</button>
      </div>
      {tab==='vac'&&(
        <>
        {isOwner && allPendingRequests.length>0 && (
          <div className="card" style={{marginBottom:14,background:'var(--amber-light)'}}>
            <div className="card-title" style={{color:'var(--amber)'}}>🌴 승인 대기 중인 휴가 신청 <span style={{fontSize:11,fontWeight:400}}>{allPendingRequests.length}건</span></div>
            {allPendingRequests.map(r=>{
              const days = datesBetween(r.start,r.end).length
              return (
                <div key={r.id} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderBottom:'0.5px solid var(--border)'}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:500}}>{r.trainer} <span style={{fontWeight:400,color:'var(--text3)'}}>· {formatVacPeriod(r.start,r.end)} ({days}일)</span></div>
                  </div>
                  <button className="btn btn-g" style={{padding:'6px 12px',fontSize:12,flexShrink:0}} onClick={()=>approveRequest(r)}>승인</button>
                  <button className="btn btn-danger" style={{padding:'6px 12px',fontSize:12,flexShrink:0}} onClick={()=>rejectRequest(r)}>거절</button>
                </div>
              )
            })}
          </div>
        )}
        <div className="grid-2">
          <div>
            {isOwner ? (
              <div style={{display:'flex',gap:8,marginBottom:8,flexWrap:'wrap'}}>
                {TRAINERS.map(t=><button key={t.name} className={`btn ${effectiveTrainer===t.name?'btn-g':'btn-outline'}`} onClick={()=>setTrainer(t.name)}>{t.name}</button>)}
              </div>
            ) : (
              <div style={{fontSize:13,fontWeight:500,marginBottom:8}}>내 휴가: {myTrainer}</div>
            )}
            <button className="btn btn-outline" style={{marginBottom:10}} onClick={openNewRequest}>+ 휴가 신청</button>
            <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:10}}>
              {TRAINERS.map(t=><div key={t.name} style={{display:'flex',alignItems:'center',gap:4,fontSize:11,color:'var(--text3)'}}><div style={{width:8,height:8,borderRadius:'50%',background:TRAINER_DOT_COLOR[t.name]}}></div>{t.name}</div>)}
            </div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontSize:11,color:'var(--text3)',marginBottom:4}}>{year}년 휴가</div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'baseline',gap:4}}><span style={{fontSize:32,fontWeight:500}}>{used}</span><span style={{fontSize:13,color:'var(--text3)'}}>/ {quota}일 사용</span></div>
                <span className="badge badge-g">{remain}일 남음</span>
              </div>
              <div className="bar-bg"><div className="bar-fill" style={{width:(quota?Math.round((used+upcoming)/quota*100):0)+'%',background:'var(--green)'}}></div></div>
              <div style={{display:'flex',gap:4,flexWrap:'wrap',marginTop:8}}>
                {Array(quota).fill(0).map((_,i)=><div key={i} style={{width:22,height:22,borderRadius:'50%',border:'1.5px solid var(--border)',background:i<used?'var(--green)':i<used+upcoming?'var(--amber-light)':'var(--surface1)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,color:i<used?'#fff':i<used+upcoming?'var(--amber)':'var(--text3)'}}>{i+1}</div>)}
              </div>
            </div>
            <div className="card">
              <div className="cal-nav">
                <button className="cal-nav-btn" onClick={()=>changeMonth(-1)}>◀</button>
                <span className="cal-nav-label">{year}년 {ML[month]}</span>
                <button className="cal-nav-btn" onClick={()=>changeMonth(1)}>▶</button>
              </div>
              <div className="cal-weekdays">{['일','월','화','수','목','금','토'].map((d,i)=><div key={i} className={`cal-wd${i===0?' s':i===6?' sa':''}`}>{d}</div>)}</div>
              <div className="cal-grid">
                {Array(fd).fill(0).map((_,i)=><div key={i} className="cc emp"></div>)}
                {Array(dim).fill(0).map((_,i)=>{
                  const d=i+1,k=year+'-'+(month+1)+'-'+d
                  const isVac=dateVacs.includes(k)
                  const onVacAll=TRAINERS.filter(t=>(vacData[t.name]||[]).filter(v=>!isVacNote(v)).includes(k))
                  const past=isPast(new Date(year,month,d))
                  const isToday=d===TODAY.getDate()&&month===TODAY.getMonth()&&year===TODAY.getFullYear()
                  const dw=new Date(year,month,d).getDay()
                  const atLimit = used+upcoming>=quota
                  return (
                    <div key={i} className={`cc${isVac&&past?' vac-used':isVac?' vac-up':''}${isToday?' today':''}`}
                      style={{opacity:(past&&onVacAll.length===0)||(atLimit&&!isVac&&!past)?0.4:1,cursor:canEditVac&&!(atLimit&&!isVac&&!past)?'pointer':'default'}}
                      onClick={()=>{
                        if(!canEditVac)return
                        if(!past&&!isVac){
                          if(used+upcoming>=quota){alert(`휴가는 연간 ${quota}일까지만 사용할 수 있어요.`);return}
                          setVacData(v=>({...v,[effectiveTrainer]:[...v[effectiveTrainer],k]}))
                        }
                        else if(isVac&&!past){
                          const nextForTrainer = vacData[effectiveTrainer].filter(x=>x!==k)
                          setVacData(v=>({...v,[effectiveTrainer]:nextForTrainer}))
                          const { members: nextMembers, reverted } = revertExpiryForVacationDay(effectiveTrainer, k, nextForTrainer, members)
                          if (reverted.length) {
                            setMembers(nextMembers)
                            alert(`휴가 취소로 ${[...new Set(reverted.map(r=>r.name))].join(', ')}님의 PT 만료일 연장이 취소됐어요.`)
                          }
                        }
                      }}>
                      <div className={`cdn${dw===0?' s':dw===6?' sa':''}`}>{d}</div>
                      {onVacAll.length>0&&(
                        <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:1}}>
                          {onVacAll.map(t=>(
                            <div key={t.name} style={{display:'flex',alignItems:'center',gap:2,fontSize:8,lineHeight:1,color:TRAINER_DOT_COLOR[t.name],fontWeight:600}}>
                              <div style={{width:5,height:5,borderRadius:'50%',background:TRAINER_DOT_COLOR[t.name],flexShrink:0}}></div>
                              {t.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-title">{effectiveTrainer} 휴가 내역</div>
            {[
              ...noteVacs,
              ...[...dateVacs].sort((a,b)=>{
                const pa=a.split('-').map(Number), pb=b.split('-').map(Number)
                return new Date(pa[0],pa[1]-1,pa[2]) - new Date(pb[0],pb[1]-1,pb[2])
              }),
            ].map((k,i)=>({k,idx:i})).reverse().map(({k,idx})=>{
              if (isVacNote(k)) {
                return <div key={k} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderBottom:'0.5px solid var(--border)',fontSize:13}}>
                  <span style={{fontSize:11,color:'var(--text3)',minWidth:32}}>{idx+1}번째</span>
                  <span style={{flex:1,fontWeight:500,color:'var(--text3)'}}>{VAC_LEGACY_NOTE}</span>
                  <span className="badge badge-g">사용완료</span>
                </div>
              }
              const p=k.split('-');const past=isPast(new Date(+p[0],+p[1]-1,+p[2]));const dw=new Date(+p[0],+p[1]-1,+p[2]).getDay()
              return <div key={k} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderBottom:'0.5px solid var(--border)',fontSize:13}}>
                <span style={{fontSize:11,color:'var(--text3)',minWidth:32}}>{idx+1}번째</span>
                <span style={{flex:1,fontWeight:500}}>{p[0]}년 {p[1]}월 {p[2]}일 ({WD[dw]})</span>
                <span className={`badge ${past?'badge-g':'badge-b'}`}>{past?'사용완료':'예정'}</span>
              </div>
            })}
          </div>
        </div>
        {vacRequests.some(r=>r.trainer===effectiveTrainer) && (
          <div className="card" style={{marginTop:16}}>
            <div className="card-title">{effectiveTrainer} 휴가 신청 내역</div>
            {vacRequests.filter(r=>r.trainer===effectiveTrainer).slice().sort((a,b)=>b.requestedAt-a.requestedAt).map(r=>(
              <div key={r.id} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderBottom:'0.5px solid var(--border)',fontSize:13}}>
                <span style={{flex:1,fontWeight:500}}>{formatVacPeriod(r.start,r.end)} <span style={{fontWeight:400,color:'var(--text3)'}}>({datesBetween(r.start,r.end).length}일)</span></span>
                <span className={`badge ${r.status==='approved'?'badge-g':r.status==='rejected'?'badge-r':'badge-o'}`}>{r.status==='approved'?'승인됨':r.status==='rejected'?'거절됨':'대기중'}</span>
              </div>
            ))}
          </div>
        )}
        </>
      )}
      {tab==='hol'&&(
        <div>
            {isOwner ? (
              <div className="card" style={{marginBottom:12,background:'#E05A2B'}}>
                <div style={{color:'#fff',fontSize:13,opacity:.85,marginBottom:4}}>{ML[month]} 휴일 근무 추가금 합계</div>
                <div style={{color:'#fff',fontSize:28,fontWeight:600}}>{fmt(holTotal)}</div>
                <div style={{display:'flex',gap:8,marginTop:8,flexWrap:'wrap'}}>
                  {TRAINERS.map(tr=>{const cnt=monthRecs.filter(r=>r.trainerName===tr.name).length;const amt=monthRecs.filter(r=>r.trainerName===tr.name).reduce((a,r)=>a+recordBonusAmount(r),0);return cnt>0?<span key={tr.name} style={{fontSize:11,background:'rgba(255,255,255,.2)',color:'#fff',borderRadius:20,padding:'2px 10px'}}>{tr.short} {cnt}일 +{fmt(amt)}</span>:null})}
                </div>
              </div>
            ) : (()=>{
              const myRecs=monthRecs.filter(r=>r.trainerName===myTrainer)
              const myAmt=myRecs.reduce((a,r)=>a+recordBonusAmount(r),0)
              return (
                <div className="card" style={{marginBottom:12,background:'#E05A2B'}}>
                  <div style={{color:'#fff',fontSize:13,opacity:.85,marginBottom:4}}>{ML[month]} 내 휴일 근무 추가금</div>
                  <div style={{color:'#fff',fontSize:28,fontWeight:600}}>{fmt(myAmt)}</div>
                  <div style={{color:'rgba(255,255,255,.8)',fontSize:11,marginTop:6}}>{myRecs.length}일 근무</div>
                </div>
              )
            })()}
            <div className="card">
              <div className="cal-nav">
                <button className="cal-nav-btn" onClick={()=>changeMonth(-1)}>◀</button>
                <span className="cal-nav-label">{year}년 {ML[month]}</span>
                <button className="cal-nav-btn" onClick={()=>changeMonth(1)}>▶</button>
              </div>
              <div style={{display:'flex',gap:10,marginBottom:10}}>
                {HOL_TYPES.map(t=><div key={t} style={{display:'flex',alignItems:'center',gap:4,fontSize:12,color:'var(--text3)'}}><div style={{width:9,height:9,borderRadius:'50%',background:HOL_TYPE_COLOR[t]}}></div>{holLbl(t)}</div>)}
                <div style={{fontSize:11,color:'var(--text3)',marginLeft:'auto'}}>{isOwner?'날짜 클릭 → 등록':'등록은 원장님만 할 수 있어요'}</div>
              </div>
              <div className="cal-weekdays">{['일','월','화','수','목','금','토'].map((d,i)=><div key={i} className={`cal-wd${i===0?' s':i===6?' sa':''}`}>{d}</div>)}</div>
              <div className="cal-grid">
                {Array(fd).fill(0).map((_,i)=><div key={i} className="cc emp"></div>)}
                {Array(dim).fill(0).map((_,i)=>{
                  const d=i+1,k=year+'-'+(month+1)+'-'+d
                  const rec=holRecs.find(r=>r.date===k)
                  const isToday=d===TODAY.getDate()&&month===TODAY.getMonth()&&year===TODAY.getFullYear()
                  const dw=new Date(year,month,d).getDay()
                  const lockedOut = !isOwner
                  return (
                    <div key={i} className={`cc hday${rec?' worked':''}${isToday?' today':''}`}
                      style={{cursor:lockedOut?'default':'pointer'}}
                      onClick={()=>{if(lockedOut)return;setHolSelTrainer(rec?rec.trainerName:(isOwner?'정우':myTrainer));const t=rec?rec.type:'normal';setHolSelType(t);setHolSelAmt(amtForType(t,rec));setHolModal({k,d,rec})}}>
                      <div className={`cdn${dw===0?' s':dw===6?' sa':''}`}>{d}</div>
                      {rec&&<div style={{fontSize:9,fontWeight:600,borderRadius:3,padding:'1px 3px',background:'#E1F5EE',color:'#085041'}}>{rec.trainerName.slice(0,2)}</div>}
                      {rec&&<div style={{width:6,height:6,borderRadius:'50%',background:holColor(rec.type)}}></div>}
                    </div>
                  )
                })}
              </div>
            </div>
        </div>
      )}
      {reqForm&&(
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setReqForm(null)}>
          <div className="modal" style={{width:360}}>
            <div className="modal-title">휴가 신청</div>
            <div style={{fontSize:13,color:'var(--text3)',marginBottom:12}}>{effectiveTrainer}</div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>시작일</label>
              <input type="date" value={reqForm.start} onChange={e=>setReqForm(f=>({...f,start:e.target.value}))} style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>종료일</label>
              <input type="date" value={reqForm.end} onChange={e=>setReqForm(f=>({...f,end:e.target.value}))} style={{width:'100%'}}/>
            </div>
            {reqForm.start && reqForm.end && reqForm.start<=reqForm.end && (()=>{
              const affected = previewVacationAffectedMembers(effectiveTrainer, datesBetween(reqForm.start,reqForm.end), ptData)
              if (!affected.length) return null
              return (
                <div style={{background:'var(--amber-light)',borderRadius:'var(--radius)',padding:'10px 12px',marginBottom:14,fontSize:12,color:'var(--amber)'}}>
                  <div style={{fontWeight:600,marginBottom:4}}>🌴 이 기간에 PT가 예정된 회원님</div>
                  <div style={{color:'var(--text2)',lineHeight:1.6}}>
                    {affected.map(a=>(
                      <div key={a.name}>{a.name}님 ({a.dates.map(fmtDateShort).join(', ')})</div>
                    ))}
                  </div>
                  <div style={{marginTop:6,color:'var(--text2)'}}>휴가가 승인되면 위 회원님들의 PT 만료일이 겹치는 주차당 7일씩 자동 연장돼요.</div>
                </div>
              )
            })()}
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setReqForm(null)}>취소</button>
              <button className="btn btn-g" onClick={submitRequest}>신청하기</button>
            </div>
          </div>
        </div>
      )}
      {holModal&&(
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setHolModal(null)}>
          <div className="modal" style={{width:380}}>
            <div className="modal-title">근무 등록</div>
            <div style={{fontSize:18,fontWeight:600,color:'#E05A2B',marginBottom:12}}>{year}년 {month+1}월 {holModal.d}일</div>
            <div style={{fontSize:12,color:'var(--text3)',marginBottom:6}}>근무 선생님</div>
            <div style={{display:'flex',gap:8,marginBottom:12}}>
              {(isOwner?TRAINERS:TRAINERS.filter(t=>t.name===myTrainer)).map(t=><button key={t.name} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(holSelTrainer===t.name?'var(--green)':'var(--border)'),borderRadius:'var(--radius)',background:holSelTrainer===t.name?'var(--green-light)':'transparent',color:holSelTrainer===t.name?'var(--green-dark)':'var(--text2)',cursor:isOwner?'pointer':'default',fontSize:12,fontWeight:500}} onClick={()=>isOwner&&setHolSelTrainer(t.name)}>{t.name}</button>)}
            </div>
            <div style={{fontSize:12,color:'var(--text3)',marginBottom:6}}>휴일 유형</div>
            <div style={{display:'flex',gap:8,marginBottom:12}}>
              {HOL_TYPES.map(t=>{
                const shown = t===holSelType ? holSelAmt : amtForType(t, holModal.rec)
                return <button key={t} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(holSelType===t?'#E05A2B':'var(--border)'),borderRadius:'var(--radius)',background:holSelType===t?'var(--orange-light)':'transparent',cursor:'pointer',fontSize:12,fontWeight:500,color:holSelType===t?'#E05A2B':'var(--text2)'}} onClick={()=>{setHolSelType(t);setHolSelAmt(amtForType(t,holModal.rec))}}>{holLbl(t)}<br/><span style={{fontSize:10,opacity:.7}}>{shown>0?'+'+fmt(shown):'추가금 없음'}</span></button>
              })}
            </div>
            <div style={{background:'var(--surface1)',borderRadius:'var(--radius)',padding:'10px 14px',display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12,gap:10}}>
              <span style={{fontSize:13,color:'var(--text3)'}}>추가금</span>
              {holSelType==='normal' ? (
                <span style={{fontWeight:600,color:'var(--text3)'}}>없음</span>
              ) : (
                <div style={{display:'flex',alignItems:'center',gap:4}}>
                  <span style={{fontWeight:600,color:'#E05A2B'}}>+</span>
                  <input type="number" value={holSelAmt} onChange={e=>setHolSelAmt(Number(e.target.value)||0)} style={{width:100,textAlign:'right',fontWeight:600,color:'#E05A2B',border:'0.5px solid var(--border-strong)',borderRadius:'var(--radius)',padding:'4px 8px',background:'var(--surface)'}} />
                  <span style={{fontSize:13,color:'var(--text3)'}}>원</span>
                </div>
              )}
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setHolModal(null)}>취소</button>
              {holModal.rec&&<button className="btn btn-danger" onClick={()=>{setHolRecs(r=>r.filter(x=>x.date!==holModal.k));setHolModal(null)}}>삭제</button>}
              <button className="btn btn-g" onClick={()=>{setHolRecs(r=>[...r.filter(x=>x.date!==holModal.k),{date:holModal.k,trainerName:holSelTrainer,type:holSelType,amount:holSelType==='normal'?0:holSelAmt}]);setHolModal(null)}}>등록 완료</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
