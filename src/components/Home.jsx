import { useEffect, useState } from 'react'
import { TRAINERS, TODAY, PT_MEMBERS_INIT, PT_DATA, HOL_RECORDS_INIT, SALARY_POLICY_INIT, PT_INSEN_POLICY_INIT, VAC_DATA, VACATION_QUOTA_INIT, VACATION_REQUESTS_STORE_KEY, VACATION_REQUESTS_INIT, datesBetween, formatVacPeriod, WORKOUT_LOGS_STORE_KEY, WORKOUT_LOGS_INIT, fmt, fmtM, fmtDate, ML, ptInsenFor, ptInsenPolicyFor, calcTrainerSalaryForMonth, addWeeks, genToken, extendExpiryForVacationDays } from '../data.js'
import { SALES_MONTH_KEYS } from '../salesData.js'
import { useLiveSales } from '../useLiveSales.js'
import { useSyncedState } from '../useSyncedState.js'
import { subscribeCertPhotos } from '../photoUtils.js'
import { shareKakaoText } from '../kakaoShare.js'
import { TYPES, TYPE_LABEL, DOT_COLOR, MONTHLY_TARGET, hasPhoto } from './Task.jsx'

// 만료가 다가오는데(이 안에, 일 단위) 아직 못 끝낸 횟수가 남아있으면 "재등록 확인" 대상으로 봅니다.
const EXPIRY_WINDOW_DAYS = 14

// 회원 한 명의 현재 계약 기준 남은 횟수·만료까지 남은 일수를 계산합니다. 운동일지의 ptSession
// 확정값(MemberDiaryView의 "PT 진행 현황"과 동일한 기준)으로 완료 횟수를 셉니다.
function memberRiskInfo(mem, logsForTrainer) {
  const currentContract = mem.contracts && mem.contracts.length ? mem.contracts[mem.contracts.length-1] : null
  const expireRaw = currentContract?.expire ?? mem.expire
  if (!expireRaw) return null
  const total = currentContract ? (currentContract.count ?? currentContract.product.count) : (mem.count ?? mem.product.count)
  const confirmed = logsForTrainer.filter(l => l.memberName===mem.name && l.ptSession && (!currentContract || l.ptSession.contractId===currentContract.id))
  // startOffset: 다른 곳에서 이미 진행한 횟수가 있으면(등록 때 "PT 남은 횟수"를 줄여 입력),
  // 운동일지를 한 번도 안 썼어도 그만큼은 이미 완료된 것으로 봅니다.
  const completed = confirmed.reduce((max,l)=>Math.max(max,l.ptSession.n), currentContract?.startOffset||0)
  const remaining = Math.max(0, total-completed)
  const expire = expireRaw instanceof Date ? expireRaw : new Date(expireRaw)
  const todayMid = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate())
  const daysLeft = Math.ceil((expire-todayMid)/86400000)
  return {mem, currentContract, total, completed, remaining, expire, daysLeft}
}

export default function Home({role, myTrainer, onNavigate, onOpenTodayTask, onOpenContract}) {
  const isOwner = role==='원장님'
  const curKey = SALES_MONTH_KEYS[SALES_MONTH_KEYS.length-1]
  const prevKey = SALES_MONTH_KEYS[SALES_MONTH_KEYS.length-2]
  const curMonthNum = +curKey.split('-')[1]
  const q = Math.ceil(curMonthNum/3)
  const qKeys = [q*3-2,q*3-1,q*3].map(mm=>`${curKey.split('-')[0]}-${String(mm).padStart(2,'0')}`)
  const { monthSales: MONTH_SALES } = useLiveSales([...new Set([prevKey, curKey, ...qKeys].filter(Boolean))])
  const d = MONTH_SALES[curKey]
  const prev = prevKey ? MONTH_SALES[prevKey] : null
  const curMonth = curMonthNum
  const diff = prev ? Math.round((d.total-prev.total)/prev.total*100) : 0
  const myAmt = d.trainer[myTrainer]||0
  const myPtInsen = ptInsenFor(myTrainer, d.trainer, ptInsenPolicyFor(curKey, PT_INSEN_POLICY_INIT))

  const [salaryPolicies] = useSyncedState('nowgym-salary-policy', SALARY_POLICY_INIT)
  const [holRecs] = useSyncedState('nowgym-holiday-work', HOL_RECORDS_INIT)
  const [vacData, setVacData] = useSyncedState('nowgym-vacations', VAC_DATA)
  const [vacQuota] = useSyncedState('nowgym-vacation-quota', VACATION_QUOTA_INIT)
  const [vacRequests, setVacRequests] = useSyncedState(VACATION_REQUESTS_STORE_KEY, VACATION_REQUESTS_INIT)
  const pendingVacRequests = vacRequests.filter(r=>r.status==='pending').sort((a,b)=>a.requestedAt-b.requestedAt)
  const mySalary = calcTrainerSalaryForMonth(myTrainer, curKey, {salaryPolicies, holRecs, monthSales: MONTH_SALES, vacData, vacQuota})

  const notifyVacDecision = (req, approved) => {
    fetch('/api/notify', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'vacation-decision', trainer:req.trainer, start:req.start, end:req.end, approved})}).catch(()=>{})
  }
  const approveVacRequest = (req) => {
    const keys = datesBetween(req.start, req.end)
    setVacData(v=>({...v, [req.trainer]: [...new Set([...(v[req.trainer]||[]), ...keys])]}))
    setVacRequests(list=>list.map(r=>r.id===req.id?{...r,status:'approved',decidedAt:Date.now()}:r))
    const { members: nextMembers, extended } = extendExpiryForVacationDays(req.trainer, keys, members, ptData)
    if (extended.length) {
      setMembers(nextMembers)
      alert(`${req.trainer} 트레이너 휴가로 인해 ${[...new Set(extended.map(e=>e.name))].join(', ')}님의 PT 만료일이 자동 연장됐어요.`)
    }
    notifyVacDecision(req, true)
  }
  const rejectVacRequest = (req) => {
    if (!window.confirm(`${req.trainer}님의 휴가 신청을 거절할까요?`)) return
    setVacRequests(list=>list.map(r=>r.id===req.id?{...r,status:'rejected',decidedAt:Date.now()}:r))
    notifyVacDecision(req, false)
  }

  const [members, setMembers] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const myActiveMembers = members.filter(m => m.trainer===myTrainer && TODAY <= (m.expire ? new Date(m.expire) : addWeeks(m.start, m.product.weeks))).length

  const [ptData] = useSyncedState('nowgym-pt-schedule', PT_DATA)
  const todayKey = `${TODAY.getFullYear()}-${TODAY.getMonth()+1}-${TODAY.getDate()}`
  const todayMemberCount = new Set((ptData[myTrainer]||[]).filter(p=>p.dateKey===todayKey).map(p=>p.m)).size

  // "재등록 확인 필요" 목록: 만료가 EXPIRY_WINDOW_DAYS일 안에 닥쳤는데(이미 지난 경우 포함) 아직
  // 다 못 쓴 횟수가 남은 회원. 가장 급한(만료가 가깝거나 이미 지난) 순, 그다음 남은 횟수 많은 순.
  const [logs] = useSyncedState(WORKOUT_LOGS_STORE_KEY, WORKOUT_LOGS_INIT)
  const scopedMembers = isOwner ? members : members.filter(m=>m.trainer===myTrainer)
  const [riskTrainerFilter, setRiskTrainerFilter] = useState('all')
  const riskMembers = scopedMembers
    .map(m => memberRiskInfo(m, logs[m.trainer]||[]))
    .filter(info => info && info.remaining>0 && info.daysLeft<=EXPIRY_WINDOW_DAYS)
    .filter(info => !isOwner || riskTrainerFilter==='all' || info.mem.trainer===riskTrainerFilter)
    .sort((a,b) => a.daysLeft-b.daysLeft || b.remaining-a.remaining)

  const [riskKk, setRiskKk] = useState(null)
  const openRiskKk = (info) => {
    let member = info.mem
    if (!member.token) {
      const newToken = genToken()
      setMembers(list=>list.map(m=>m.id===member.id?{...m,token:newToken}:m))
      member = {...member, token:newToken}
    }
    const linkUrl = member.token ? `${window.location.origin}${window.location.pathname}?member=${member.token}` : ''
    const expireLine = info.daysLeft<0 ? `${fmtDate(info.expire)}에 만료되었어요` : `${fmtDate(info.expire)}에 만료 예정이에요`
    const diaryLink = linkUrl ? `\n\n📖 지금까지 진행 기록 보기\n${linkUrl}` : ''
    const msg = `[🏋️ ${member.name} 회원님 PT 안내]\n\n현재 진행중이신 PT가 ${expireLine}.\n남은 횟수: ${info.remaining}회\n\n편하신 시간에 담당 트레이너와 일정을 맞춰보시면 좋을 것 같아요 :)${diaryLink}\n\n나우짐 📞 053-965-0513`
    const shortText = `[나우짐 PT 안내] ${member.name}님, PT가 ${expireLine} · 남은 ${info.remaining}회`
    setRiskKk({msg, name:member.name, linkUrl, shortText})
  }
  const sendRiskKk = () => {
    if (!riskKk.linkUrl) { alert('회원 링크가 아직 준비되지 않았어요. 다시 시도해주세요.'); return }
    try { shareKakaoText({text:riskKk.shortText, linkUrl:riskKk.linkUrl, buttonTitle:'자세히 보기'}) }
    catch (err) { alert(err.message||'카카오톡 공유를 시작하지 못했어요.') }
  }

  const [photos, setPhotos] = useState({})
  useEffect(() => subscribeCertPhotos(myTrainer, TODAY.getFullYear(), setPhotos), [myTrainer])
  const taskData = photos[myTrainer]||{}
  const taskKeysThisMonth = Object.keys(taskData).filter(k=>{const p=k.split('-');return +p[1]===TODAY.getMonth()+1 && +p[0]===TODAY.getFullYear()})
  const taskProgress = TYPES.map(t=>{
    const done = taskKeysThisMonth.filter(k=>hasPhoto(taskData[k]||{},t)).length
    const target = MONTHLY_TARGET[t]
    return {t, done, target, pct: Math.min(100, Math.round(done/target*100))}
  })

  const payDay = new Date(TODAY.getFullYear(), TODAY.getMonth() + (TODAY.getDate()>10?1:0), 10)
  const dDay = Math.round((payDay - new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate())) / 86400000)

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12,flexWrap:'wrap',marginBottom:20}}>
        <div>
          <div style={{fontSize:20,fontWeight:600,marginBottom:4}}>안녕하세요{isOwner?'':`, ${myTrainer} 선생님`} 👋</div>
          <div style={{fontSize:13,color:'var(--text3)'}}>오늘의 나우짐 현황입니다</div>
        </div>
        {isOwner && pendingVacRequests.length>0 && (
          <div style={{background:'var(--amber-light)',borderRadius:'var(--radius)',padding:'8px 10px',maxWidth:280}}>
            <div style={{fontSize:11,fontWeight:600,color:'var(--amber)',marginBottom:6}}>🌴 휴가 승인 대기 {pendingVacRequests.length}건</div>
            <div style={{display:'flex',flexDirection:'column',gap:4}}>
              {pendingVacRequests.map(r=>(
                <div key={r.id} style={{display:'flex',alignItems:'center',gap:6}}>
                  <span style={{fontSize:11,flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.trainer} · {formatVacPeriod(r.start,r.end)}</span>
                  <button style={{padding:'2px 7px',fontSize:10,fontWeight:600,border:'none',borderRadius:6,background:'var(--green)',color:'#fff',cursor:'pointer',flexShrink:0}} onClick={()=>approveVacRequest(r)}>승인</button>
                  <button style={{padding:'2px 7px',fontSize:10,fontWeight:600,border:'none',borderRadius:6,background:'var(--red)',color:'#fff',cursor:'pointer',flexShrink:0}} onClick={()=>rejectVacRequest(r)}>거절</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {isOwner ? (
        <div className="metric-grid" style={{gridTemplateColumns:'repeat(4,minmax(0,1fr))'}}>
          <div className="metric"><div className="metric-label">{ML[curMonth-1]} 총 매출</div><div className="metric-val g">{fmtM(d.total)}</div><div className="metric-sub">{prev?(diff>=0?'▲':'▼')+' 전월 '+Math.abs(diff)+'%':'—'}</div></div>
          <div className="metric"><div className="metric-label">이번달 회원</div><div className="metric-val">{d.newMem+d.reReg}명</div><div className="metric-sub">신규 {d.newMem} · 재등록 {d.reReg}</div></div>
          <div className="metric"><div className="metric-label">PT 매출</div><div className="metric-val b">{fmtM(d.ptTotal)}</div><div className="metric-sub">전체의 {Math.round(d.ptTotal/d.total*100)}%</div></div>
          <div className="metric"><div className="metric-label">{payDay.getMonth()+1}월 {payDay.getDate()}일 지급</div><div className="metric-val o">{dDay===0?'D-DAY':'D-'+dDay}</div><div className="metric-sub">급여 지급일</div></div>
        </div>
      ) : (
        <>
          <div className="metric-grid" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}}>
            <div className="metric" style={{cursor:'pointer'}} onClick={()=>onNavigate&&onNavigate('salary')}>
              <div className="metric-label">{ML[curMonth-1]} 내 예상 월급</div>
              <div className="metric-val g">{fmt(mySalary)}</div>
              <div className="metric-sub">급여 정산 바로가기 →</div>
            </div>
            <div className="metric" style={{cursor:'pointer'}} onClick={()=>onNavigate&&onNavigate('salary')}>
              <div className="metric-label">{ML[curMonth-1]} 내 PT 매출</div>
              <div className="metric-val b">{fmtM(myAmt)}</div>
              <div className="metric-sub">{myPtInsen>0?'인센 +'+fmt(myPtInsen):'인센 해당없음'}</div>
            </div>
          </div>
          <div className="metric-grid" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}}>
            <div className="metric" style={{cursor:'pointer'}} onClick={()=>onNavigate&&onNavigate('contract')}>
              <div className="metric-label">내 PT 유효 회원 수</div>
              <div className="metric-val">{myActiveMembers}명</div>
              <div className="metric-sub">PT회원 관리 바로가기 →</div>
            </div>
            <div className="metric" style={{cursor:'pointer'}} onClick={()=>onNavigate&&onNavigate('pt')}>
              <div className="metric-label">오늘 진행할 PT 회원수</div>
              <div className="metric-val o">{todayMemberCount}명</div>
              <div className="metric-sub">PT 시간표 바로가기 →</div>
            </div>
          </div>
          <div className="card" style={{cursor:'pointer',marginBottom:16}} onClick={()=>onNavigate&&onNavigate('task')}>
            <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:10,marginBottom:14}}>
              <div className="card-title" style={{marginBottom:0}}>과업 인증 · {ML[TODAY.getMonth()]} 진행률</div>
              <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12,flexShrink:0}} onClick={e=>{e.stopPropagation();onOpenTodayTask&&onOpenTodayTask()}}>오늘 과업 인증</button>
            </div>
            <div style={{display:'flex',gap:14,flexWrap:'wrap'}}>
              {taskProgress.map(({t,done,target,pct})=>(
                <div key={t} style={{flex:'1 1 100px',minWidth:100}}>
                  <div style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--text3)',marginBottom:4}}>
                    <span style={{width:8,height:8,borderRadius:'50%',background:DOT_COLOR[t],display:'inline-block'}}></span>
                    {TYPE_LABEL[t]}
                  </div>
                  <div className="bar-bg"><div className="bar-fill" style={{width:pct+'%',background:DOT_COLOR[t]}}></div></div>
                  <div style={{fontSize:11,color:'var(--text3)',marginTop:3}}>{done}/{target} · {pct}%</div>
                </div>
              ))}
            </div>
            <div style={{fontSize:11,color:'var(--text3)',marginTop:10}}>과업 인증 바로가기 →</div>
          </div>
        </>
      )}
      {isOwner && (
        <div className="card">
          <div className="card-title">트레이너별 PT 매출 ({ML[curMonth-1]})</div>
          {TRAINERS.map((tr,i)=>{
            const amt = d.trainer[tr.name]||0
            const max = Math.max(...Object.values(d.trainer))
            return (
              <div key={i} style={{display:'flex',alignItems:'center',gap:10,padding:'7px 0',borderBottom:i<TRAINERS.length-1?'0.5px solid var(--border)':'none'}}>
                <div className={`av ${tr.av}`} style={{width:30,height:30,fontSize:11}}>{tr.short}</div>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:500,marginBottom:4}}>{tr.name}</div>
                  <div className="bar-bg"><div className="bar-fill" style={{width:(max?Math.round(amt/max*100):0)+'%',background:'var(--green)'}}></div></div>
                </div>
                <div style={{fontSize:13,fontWeight:500,color:'var(--green)',whiteSpace:'nowrap'}}>{fmtM(amt)}</div>
              </div>
            )
          })}
        </div>
      )}
      <div className="card" style={{marginTop:isOwner?16:0}}>
        <div className="card-title">재등록 확인 필요 <span style={{fontSize:11,color:'var(--text3)'}}>만료 {EXPIRY_WINDOW_DAYS}일 이내 · 횟수 남음</span></div>
        {isOwner && (
          <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>
            <button className={`btn ${riskTrainerFilter==='all'?'btn-g':'btn-outline'}`} style={{padding:'4px 10px',fontSize:11}} onClick={()=>setRiskTrainerFilter('all')}>전체</button>
            {TRAINERS.map(t=>(
              <button key={t.name} className={`btn ${riskTrainerFilter===t.name?'btn-g':'btn-outline'}`} style={{padding:'4px 10px',fontSize:11}} onClick={()=>setRiskTrainerFilter(t.name)}>{t.name}</button>
            ))}
          </div>
        )}
        {riskMembers.length===0 ? (
          <div style={{textAlign:'center',padding:'1.2rem',color:'var(--text3)',fontSize:13}}>해당하는 회원이 없어요.</div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {riskMembers.map(info=>(
              <div key={info.mem.id} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderBottom:'0.5px solid var(--border)'}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:500,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                    <span
                      style={{cursor:onOpenContract?'pointer':'default',textDecoration:onOpenContract?'underline':'none',textDecorationColor:'var(--border)',textUnderlineOffset:3}}
                      onClick={()=>onOpenContract&&onOpenContract(info.mem.id)}
                    >{info.mem.name}</span>
                    {isOwner && <span style={{fontSize:11,color:'var(--text3)',fontWeight:400}}>{info.mem.trainer}</span>}
                    <span className="badge" style={{background:info.daysLeft<0?'var(--red-light)':'var(--amber-light)',color:info.daysLeft<0?'var(--red)':'var(--amber)'}}>{info.daysLeft<0?`만료 ${Math.abs(info.daysLeft)}일 지남`:(info.daysLeft===0?'오늘 만료':`D-${info.daysLeft}`)}</span>
                  </div>
                  <div style={{fontSize:11,color:'var(--text3)',marginTop:2}}>남은 {info.remaining}회 · 만료 {fmtDate(info.expire)}</div>
                </div>
                <button className="btn btn-kk" style={{padding:'6px 10px',fontSize:12,flexShrink:0}} onClick={()=>openRiskKk(info)}>💬 안내</button>
              </div>
            ))}
          </div>
        )}
      </div>
      {riskKk && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setRiskKk(null)}>
          <div className="modal">
            <div className="modal-title">💬 카카오톡 발송</div>
            <div style={{fontSize:13,color:'var(--text3)',marginBottom:10}}>{riskKk.name}님에게 발송 · 아래는 전체 기록 미리보기(복사용)이며, 자유롭게 수정할 수 있어요</div>
            <textarea
              value={riskKk.msg}
              onChange={e=>setRiskKk(m=>({...m,msg:e.target.value}))}
              rows={10}
              style={{width:'100%',boxSizing:'border-box',background:'#FEE500',borderRadius:12,padding:14,fontSize:13,color:'#3C1E1E',lineHeight:1.8,whiteSpace:'pre-wrap',marginBottom:6,border:'none',resize:'vertical',fontFamily:'inherit'}}
            />
            <div style={{fontSize:11,color:'var(--text3)',marginBottom:12}}>💬 카카오톡 공유하기는 카카오 정책상 짧은 알림 문구 + 링크로만 발송돼요 ("{riskKk.shortText}"). 전체 내용은 링크를 눌러 확인하게 됩니다.</div>
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <button className="btn btn-outline" style={{flex:1}} onClick={()=>setRiskKk(null)}>닫기</button>
            </div>
            <button className="btn btn-kk" style={{width:'100%',padding:11,fontSize:14,fontWeight:700}} onClick={sendRiskKk}>💬 카카오톡 공유하기</button>
          </div>
        </div>
      )}
    </div>
  )
}
