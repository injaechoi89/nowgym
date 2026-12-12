import {useState, useEffect, Fragment} from 'react'
import {useSyncedState} from '../useSyncedState.js'
import {TODAY, TRAINERS, PT_DATA, PT_MEMBERS_INIT, DAYS, ML} from '../data.js'
import {getPtHoursSettings, subscribePtHoursSettings, buildHourSlots} from '../ptHoursSettings.js'

function emptyForm() {
  return {m:'', type:'full'}
}

function toKey(d){return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`}
function dateKeyToDate(k){const p=k.split('-');return new Date(+p[0],+p[1]-1,+p[2])}
function mondayOf(d){
  const dow=d.getDay(); const diff=dow===0?-6:1-dow
  const r=new Date(d.getFullYear(),d.getMonth(),d.getDate()); r.setDate(r.getDate()+diff); return r
}

export default function PT({role, myTrainer, onOpenDiary}) {
  const isOwner = role==='원장님'
  const [trainer, setTrainer] = useState('정우')
  const effectiveTrainer = isOwner ? trainer : myTrainer
  const [offset, setOffset] = useState(0)
  const [ptData, setPtData] = useSyncedState('nowgym-pt-schedule', PT_DATA)
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [hoursSettings, setHoursSettings] = useState(getPtHoursSettings())
  useEffect(() => subscribePtHoursSettings(setHoursSettings), [])
  const myHours = hoursSettings[effectiveTrainer] || {start:'09:00', end:'19:00'}
  const PT_HOURS = buildHourSlots(myHours.start, myHours.end)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(emptyForm())
  const [memberPickerOpen, setMemberPickerOpen] = useState(false)
  const pts = (ptData[effectiveTrainer]||[]).filter(p=>typeof p.dateKey==='string')
  const myMembers = members.filter(m=>m.trainer===effectiveTrainer).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
  const selectedMember = myMembers.find(m=>m.name===form.m)
  // 회원이 하프PT·일반PT 계약을 둘 다 가지고 있으면(예: 재등록하면서 종목을 바꾸지 않고 추가로 등록) 둘 다 선택 가능해야 합니다.
  const latestContractOfType = (mem, type) => {
    const list = mem.contracts || []
    for (let i=list.length-1;i>=0;i--) if (list[i].product.type===type) return list[i]
    return null
  }
  // 새 예약이 그 종목(하프/일반)의 어느 계약에 속해야 하는지 고릅니다. 순차 소진 정책이라, 항상
  // 아직 다 안 쓴(이미 배정된 예약 수가 count보다 적은) 가장 오래된 계약부터 채워야 합니다 —
  // 무조건 "최신 계약"으로 바로 넘어가면, 이전 계약이 아직 안 끝났는데 재등록했다는 이유만으로
  // 새 예약이 새 계약으로 건너뛰어 버립니다. extraPts는 같은 작업(지난주 복사) 중에 아직
  // ptData에는 저장되지 않았지만 이미 배정하기로 확정된 예약들입니다.
  const contractIdForType = (mem, type, extraPts=[]) => {
    const contractsOfType = (mem.contracts||[]).filter(c=>c.product.type===type)
    if (!contractsOfType.length) return currentContractIdOf(mem)
    for (const c of contractsOfType) {
      const usedCount = pts.concat(extraPts).filter(p=>p.m===mem.name && p.contractId===c.id).length
      if (usedCount < (c.count ?? c.product.count)) return c.id
    }
    return contractsOfType[contractsOfType.length-1].id
  }
  const allowedTypes = selectedMember ? {
    half: !!latestContractOfType(selectedMember,'half'),
    full: !!latestContractOfType(selectedMember,'full'),
  } : {half:true, full:true}
  const lookup = {}
  pts.forEach(p=>{if(!lookup[p.dateKey])lookup[p.dateKey]={};lookup[p.dateKey][p.hour]=p})
  const getMonday = (off) => {
    const d=mondayOf(TODAY); d.setDate(d.getDate()+off*7); return d
  }
  const mon = getMonday(offset)
  const sun = new Date(mon); sun.setDate(sun.getDate()+6)
  const todayDow = (()=>{const d=TODAY.getDay();return d===0?6:d-1})()

  const thisWeekMon = mondayOf(TODAY)
  const weekDateKeys = new Set(Array.from({length:7},(_,i)=>{const d=new Date(thisWeekMon); d.setDate(d.getDate()+i); return toKey(d)}))
  const half = pts.filter(p=>p.type==='half' && weekDateKeys.has(p.dateKey)).length
  const full = pts.filter(p=>p.type==='full' && weekDateKeys.has(p.dateKey)).length

  const monthStats = (() => {
    const inMonth = p => { const dt=dateKeyToDate(p.dateKey); return dt.getFullYear()===TODAY.getFullYear() && dt.getMonth()===TODAY.getMonth() }
    const mHalf = pts.filter(p=>p.type==='half' && inMonth(p)).length
    const mFull = pts.filter(p=>p.type==='full' && inMonth(p)).length
    return {mHalf, mFull}
  })()

  // 예약이 있는 달마다 하프PT·일반PT 횟수, 총 횟수, 총 시간(하프 30분·일반 50분 기준)을 집계합니다. 최근 달이 먼저 나오도록 정렬.
  const monthlyBreakdown = (() => {
    const map = {}
    pts.forEach(p => {
      const dt = dateKeyToDate(p.dateKey)
      const key = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`
      if (!map[key]) map[key] = {half:0, full:0}
      map[key][p.type]++
    })
    return Object.keys(map).sort().reverse().map(key => {
      const [y,m] = key.split('-')
      const {half:h, full:f} = map[key]
      return {key, y:+y, m:+m, half:h, full:f, total:h+f, hours: Math.round((h*30+f*60)/60*10)/10}
    })
  })()

  // 회원의 현재(가장 최근) 계약 id. 새로 등록하는 예약에 이 id를 함께 저장해두면, 재등록 이후에도
  // "이 예약이 어느 계약 소속인지"를 날짜 비교가 아니라 이 id로 정확히 구분할 수 있습니다.
  const currentContractIdOf = mem => (mem.contracts && mem.contracts.length) ? mem.contracts[mem.contracts.length-1].id : null

  // 이 회원의 "대상 계약"에 속하는 예약만 날짜·시간 순으로 정렬했을 때 몇 번째 회차인지 계산합니다.
  // 대상 계약은 기본적으로 회원의 현재(최신) 계약이지만, 이미 등록된 예약을 표시할 때는 그 예약 자신에
  // 저장된 contractId를 targetContractId로 넘겨서 "그 예약이 실제로 속한 계약" 기준으로 계산합니다.
  // (재등록 전에 미리 잡아둔 미래 예약은 옛 계약 id로 태그돼 있으므로, 이렇게 해야 현재 계약 번호에 끼어들지 않습니다.)
  // contractId가 없는 예전 예약은 계약 시작일 이후 날짜인지로 대략 구분합니다(완벽하진 않지만 기존 동작 유지).
  // extraPts: 아직 ptData에는 저장되지 않았지만 같은 작업(예: 지난주 복사) 중에 추가하기로 확정된 예약들 — 한 번에 여러 건을 복사할 때도 횟수를 정확히 세기 위함.
  const computeSessionNumber = (memberName, dateKey, hour, extraPts=[], targetContractId) => {
    const mem = members.find(x=>x.name===memberName && x.trainer===effectiveTrainer)
    if (!mem) return null
    const contractId = targetContractId ?? currentContractIdOf(mem)
    const targetContract = (mem.contracts||[]).find(c=>c.id===contractId)
    const total = targetContract ? (targetContract.count ?? targetContract.product.count) : (mem.count ?? mem.product.count)
    const rawStart = targetContract ? targetContract.start : mem.start
    const memberStart = rawStart instanceof Date ? rawStart : new Date(rawStart)
    const existingSlots = pts.concat(extraPts).filter(p=>{
      if (p.m!==memberName) return false
      if (contractId && p.contractId) return p.contractId===contractId
      if (p.contractId) return false // 다른 계약으로 명시 태그된 예약은 제외
      return dateKeyToDate(p.dateKey)>=memberStart
    })
    const already = existingSlots.some(s=>s.dateKey===dateKey && s.hour===hour)
    const slots = (already ? existingSlots : existingSlots.concat([{dateKey,hour}])).slice().sort((a,b)=>{
      const da=dateKeyToDate(a.dateKey), db=dateKeyToDate(b.dateKey)
      return da-db || a.hour.localeCompare(b.hour)
    })
    const pos = slots.findIndex(s=>s.dateKey===dateKey && s.hour===hour) + 1
    return {n: pos, total}
  }

  const sessionCount = (booking) => {
    const sc = computeSessionNumber(booking.m, booking.dateKey, booking.hour, [], booking.contractId)
    if (!sc) return null
    return {n: Math.min(sc.n, sc.total), total: sc.total}
  }

  const nextSlotOf = (hour) => {
    const idx = PT_HOURS.indexOf(hour)
    return idx>=0 ? PT_HOURS[idx+1] : undefined
  }

  // 이 슬롯을 덮고 있는 예약을 찾는다 (본인 시작 슬롯이거나, 직전 슬롯에서 시작한 일반PT의 두번째 칸)
  const coveringOf = (dateKey, hour) => {
    const direct = lookup[dateKey] && lookup[dateKey][hour]
    if (direct) return {booking: direct, isStart: true}
    const idx = PT_HOURS.indexOf(hour)
    const prevHour = idx>0 ? PT_HOURS[idx-1] : undefined
    const prevBooking = prevHour && lookup[dateKey] && lookup[dateKey][prevHour]
    if (prevBooking && prevBooking.type==='full') return {booking: prevBooking, isStart: false}
    return null
  }

  const openCell = (dateKey, hour, dt) => {
    const covering = coveringOf(dateKey, hour)
    if (covering && !covering.isStart) return // 이어지는 칸은 시작 칸에서만 수정
    const existing = covering?.booking
    setForm(existing ? {m:existing.m, type:existing.type} : emptyForm())
    setMemberPickerOpen(false)
    setModal({dateKey, hour, y:dt.getFullYear(), m:dt.getMonth(), d:dt.getDate(), dow:(dt.getDay()===0?6:dt.getDay()-1), existing: !!existing})
  }

  const saveBooking = () => {
    if (!form.m.trim()) { alert('회원을 선택해주세요'); return }
    if (form.type==='full') {
      const next = nextSlotOf(modal.hour)
      if (!next) { alert('마지막 시간대에는 일반PT(50분)를 등록할 수 없어요.'); return }
      const nextBooking = lookup[modal.dateKey] && lookup[modal.dateKey][next]
      if (nextBooking) { alert(`${next}에 이미 다른 예약이 있어서 일반PT를 등록할 수 없어요.`); return }
    }
    const memberName = form.m.trim()
    const mem = members.find(x=>x.name===memberName && x.trainer===effectiveTrainer)
    const existing = lookup[modal.dateKey] && lookup[modal.dateKey][modal.hour]
    const isNewAllocation = !(existing && existing.m===memberName)
    // 이미 잡혀있던 예약을 그대로 두고 저장만 다시 누르는 경우(종목 변경 등)에는 원래 배정된
    // 계약을 그대로 유지합니다. 그 사이에 회원이 재등록을 했어도, 예약은 "저장을 다시 누른
    // 시점"이 아니라 "실제로 그 예약이 잡혔던 시점"의 계약에 속해야 하기 때문입니다 — 그렇지
    // 않으면 재등록 후 기존 예약을 한 번만 다시 열어봐도 새 계약으로 슬쩍 넘어가 버립니다.
    const contractId = isNewAllocation
      ? (mem ? contractIdForType(mem, form.type) : null)
      : existing.contractId
    if (isNewAllocation) {
      const sc = computeSessionNumber(memberName, modal.dateKey, modal.hour, [], contractId)
      if (sc && sc.n > sc.total) {
        alert(`${memberName}님은 등록한 PT ${sc.total}회를 이미 모두 사용해서 더 등록할 수 없어요.`)
        return
      }
    }
    setPtData(pd => {
      const list = (pd[effectiveTrainer]||[]).filter(p => !(p.dateKey===modal.dateKey && p.hour===modal.hour))
      list.push({dateKey: modal.dateKey, hour: modal.hour, type: form.type, m: memberName, contractId})
      return {...pd, [effectiveTrainer]: list}
    })
    setModal(null)
  }

  const removeBooking = () => {
    setPtData(pd => ({...pd, [effectiveTrainer]: (pd[effectiveTrainer]||[]).filter(p => !(p.dateKey===modal.dateKey && p.hour===modal.hour))}))
    setModal(null)
  }

  const copyLastWeek = () => {
    const prevMon = new Date(mon); prevMon.setDate(prevMon.getDate()-7)
    const prevSun = new Date(prevMon); prevSun.setDate(prevSun.getDate()+6)
    const prevKeys = Array.from({length:7},(_,i)=>{const d=new Date(prevMon); d.setDate(d.getDate()+i); return toKey(d)})
    const curKeys = Array.from({length:7},(_,i)=>{const d=new Date(mon); d.setDate(d.getDate()+i); return toKey(d)})
    const prevBookings = pts.filter(p=>prevKeys.includes(p.dateKey))
    if (!prevBookings.length) { alert(`${prevMon.getMonth()+1}월 ${prevMon.getDate()}일 – ${prevSun.getMonth()+1}월 ${prevSun.getDate()}일 주에는 예약이 없어요.`); return }
    if (!window.confirm(`${prevMon.getMonth()+1}월 ${prevMon.getDate()}일 주 예약 ${prevBookings.length}건을 이번에 보는 주로 복사할까요? 이미 등록된 시간대는 그대로 두고 빈 칸만 채워요. 등록한 PT 횟수를 이미 다 쓴 회원은 복사되지 않아요.`)) return
    const skippedNames = new Set()
    const sortedBookings = prevBookings.slice().sort((a,b)=>{
      const da=dateKeyToDate(a.dateKey), db=dateKeyToDate(b.dateKey)
      return da-db || a.hour.localeCompare(b.hour)
    })
    setPtData(pd => {
      const list = [...(pd[effectiveTrainer]||[])]
      const extraPts = []
      sortedBookings.forEach(p => {
        const idx = prevKeys.indexOf(p.dateKey)
        const newDateKey = curKeys[idx]
        if (list.some(x=>x.dateKey===newDateKey && x.hour===p.hour)) return
        const mem = members.find(x=>x.name===p.m && x.trainer===effectiveTrainer)
        const contractId = mem ? contractIdForType(mem, p.type, extraPts) : null
        const sc = computeSessionNumber(p.m, newDateKey, p.hour, extraPts, contractId)
        if (sc && sc.n > sc.total) { skippedNames.add(p.m); return }
        list.push({dateKey:newDateKey, hour:p.hour, type:p.type, m:p.m, contractId})
        extraPts.push({dateKey:newDateKey, hour:p.hour, type:p.type, m:p.m, contractId})
      })
      return {...pd, [effectiveTrainer]: list}
    })
    if (skippedNames.size) {
      alert(`${[...skippedNames].join(', ')}님은 등록한 PT 횟수를 이미 모두 사용해서 복사되지 않았어요. 재등록 후 다시 시도해주세요.`)
    }
  }

  const resetAllSchedules = () => {
    if (!window.confirm('모든 트레이너의 PT 시간표 예약을 전부 삭제할까요? 되돌릴 수 없어요.')) return
    setPtData({})
  }

  const hourRows = PT_HOURS.filter(h=>h.endsWith(':00'))
  const dayColWidthPct = (100 - 6) / 7 / 2 // 라벨 6% 남기고 7일 x 2칸 균등 분할

  const cellStyle = (covering, dayIndex) => {
    if (!covering) return {border:'1px solid var(--border)',background:dayIndex%2===0?'var(--surface)':'var(--surface1)',cursor:'pointer',height:32,width:dayColWidthPct+'%'}
    const isHalf = covering.booking.type==='half'
    return {border:'1px solid '+(isHalf?'#D4537E':'#378ADD'),background:isHalf?'#FBEAF0':'#E6F1FB',color:isHalf?'#712B13':'#042C53',textAlign:'center',fontWeight:500,fontSize:10,cursor:covering.isStart?'pointer':'default',height:32,width:dayColWidthPct+'%'}
  }

  return (
    <div>
      {isOwner&&(
        <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
          {TRAINERS.map(t=>(
            <button key={t.name} className={`btn ${effectiveTrainer===t.name?'btn-g':'btn-outline'}`} onClick={()=>setTrainer(t.name)}>{t.name}</button>
          ))}
          <button className="btn btn-danger" style={{marginLeft:'auto'}} onClick={resetAllSchedules}>전체 일정 삭제</button>
        </div>
      )}
      <div className="metric-grid" style={{gridTemplateColumns:'repeat(4,1fr)',marginBottom:16}}>
        <div className="metric"><div className="metric-label" style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:9,height:9,borderRadius:'50%',background:'#D4537E',display:'inline-block'}}></span>하프PT</div><div className="metric-val">{half}회 <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {monthStats.mHalf}회</span></div><div className="metric-sub">이번주 / 이번달</div></div>
        <div className="metric"><div className="metric-label" style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:9,height:9,borderRadius:'50%',background:'#378ADD',display:'inline-block'}}></span>일반PT</div><div className="metric-val">{full}회 <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {monthStats.mFull}회</span></div><div className="metric-sub">이번주 / 이번달</div></div>
        <div className="metric"><div className="metric-label">총 횟수</div><div className="metric-val">{half+full}회 <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {monthStats.mHalf+monthStats.mFull}회</span></div><div className="metric-sub">이번주 / 이번달</div></div>
        <div className="metric"><div className="metric-label">총 시간</div><div className="metric-val">{Math.round((half*30+full*60)/60*10)/10}h <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {Math.round((monthStats.mHalf*30+monthStats.mFull*60)/60*10)/10}h</span></div><div className="metric-sub">이번주 / 이번달</div></div>
      </div>
      <div className="card">
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={()=>setOffset(o=>o-1)}>◀</button>
          <span className="cal-nav-label">{mon.getMonth()+1}월 {mon.getDate()}일 – {sun.getMonth()+1}월 {sun.getDate()}일{offset===0?' (이번주)':''}</span>
          <button className="cal-nav-btn" onClick={()=>setOffset(o=>o+1)}>▶</button>
        </div>
        <div style={{display:'flex',gap:12,marginBottom:10,flexWrap:'wrap',alignItems:'center'}}>
          <button className="btn btn-outline" style={{padding:'6px 12px',fontSize:12}} onClick={copyLastWeek}>📋 지난주 그대로 복사</button>
          <div style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--text3)'}}><div style={{width:12,height:12,borderRadius:3,background:'#FBEAF0',border:'1.5px solid #D4537E'}}></div>하프PT 30분 (1칸)</div>
          <div style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--text3)'}}><div style={{width:12,height:12,borderRadius:3,background:'#E6F1FB',border:'1.5px solid #378ADD'}}></div>일반PT 50분 (2칸)</div>
          <div style={{fontSize:11,color:'var(--text3)',marginLeft:'auto'}}>빈 칸 클릭 → 등록 · 예약 클릭 → 수정/삭제 (해당 날짜에만 등록돼요)</div>
        </div>
        <div style={{overflowX:'auto'}}>
          <table style={{borderCollapse:'collapse',tableLayout:'fixed',width:'100%',minWidth:760,fontSize:11}}>
            <colgroup>
              <col style={{width:'6%'}}/>
              {DAYS.map((_,i)=>(<Fragment key={i}><col style={{width:dayColWidthPct+'%'}}/><col style={{width:dayColWidthPct+'%'}}/></Fragment>))}
            </colgroup>
            <thead>
              <tr>
                <th style={{padding:'4px 6px',color:'var(--text3)',fontWeight:500}}></th>
                {DAYS.map((d,i)=>{
                  const dt=new Date(mon); dt.setDate(dt.getDate()+i)
                  const isTd=offset===0&&i===todayDow
                  return <th key={i} colSpan={2} style={{padding:'4px 4px',textAlign:'center',color:isTd?'var(--blue)':'var(--text3)',fontWeight:500,borderLeft:'2px solid var(--border-strong)',background:i%2===0?'var(--surface)':'var(--surface1)'}}>{d}<br/><span style={{fontWeight:400,color:'var(--text3)'}}>{dt.getDate()}</span></th>
                })}
              </tr>
              <tr>
                <th></th>
                {DAYS.map((_,i)=>(
                  <Fragment key={i}>
                    <th style={{fontWeight:400,color:'var(--text3)',fontSize:9,padding:'0 0 3px',borderLeft:'2px solid var(--border-strong)',background:i%2===0?'var(--surface)':'var(--surface1)'}}>:00</th>
                    <th style={{fontWeight:400,color:'var(--text3)',fontSize:9,padding:'0 0 3px',background:i%2===0?'var(--surface)':'var(--surface1)'}}>:30</th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {hourRows.map(h=>{
                const half30 = nextSlotOf(h)
                return (
                  <tr key={h}>
                    <td style={{border:'1px solid var(--border)',padding:'0 6px',background:'var(--surface1)',color:'var(--text3)',whiteSpace:'nowrap',height:32}}>{h}</td>
                    {DAYS.map((_,i)=>{
                      const dt = new Date(mon); dt.setDate(dt.getDate()+i)
                      const dKey = toKey(dt)
                      const cov0 = coveringOf(dKey,h)
                      const cov1 = half30 && half30.endsWith(':30') ? coveringOf(dKey,half30) : null
                      return (
                        <Fragment key={i}>
                          <td onClick={()=>openCell(dKey,h,dt)} style={{...cellStyle(cov0,i), borderLeft:'2px solid var(--border-strong)'}}>
                            {cov0&&cov0.isStart?(()=>{const sc=sessionCount(cov0.booking);return <>{cov0.booking.type==='half'?'하프':'PT'}<br/>{cov0.booking.m.slice(0,3)}{sc?` ${sc.n}/${sc.total}`:''}</>})():null}
                          </td>
                          {half30&&half30.endsWith(':30') ? (
                            <td onClick={()=>openCell(dKey,half30,dt)} style={cellStyle(cov1,i)}>
                              {cov1&&cov1.isStart?(()=>{const sc=sessionCount(cov1.booking);return <>{cov1.booking.type==='half'?'하프':'PT'}<br/>{cov1.booking.m.slice(0,3)}{sc?` ${sc.n}/${sc.total}`:''}</>})():null}
                            </td>
                          ) : <td style={{border:'1px solid var(--border)',background:i%2===0?'var(--surface)':'var(--surface1)',width:dayColWidthPct+'%'}}></td>}
                        </Fragment>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card" style={{marginTop:16}}>
        <div className="card-title">월별 PT 통계 <span style={{fontSize:11,color:'var(--text3)'}}>{effectiveTrainer}</span></div>
        {monthlyBreakdown.length===0 ? (
          <div className="empty-state">등록된 예약이 없어요.</div>
        ) : (
          <div style={{overflowX:'auto'}}>
            <table style={{borderCollapse:'collapse',width:'100%',fontSize:13,minWidth:420}}>
              <thead>
                <tr style={{borderBottom:'1px solid var(--border-strong)'}}>
                  <th style={{textAlign:'left',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>월</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>하프PT</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>일반PT</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>총 횟수</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>총 시간</th>
                </tr>
              </thead>
              <tbody>
                {monthlyBreakdown.map(mm=>(
                  <tr key={mm.key} style={{borderBottom:'0.5px solid var(--border)'}}>
                    <td style={{padding:'8px 6px',fontWeight:500}}>{mm.y}년 {ML[mm.m-1]}</td>
                    <td style={{padding:'8px 6px',textAlign:'right',color:'#D4537E'}}>{mm.half}회</td>
                    <td style={{padding:'8px 6px',textAlign:'right',color:'#378ADD'}}>{mm.full}회</td>
                    <td style={{padding:'8px 6px',textAlign:'right',fontWeight:500}}>{mm.total}회</td>
                    <td style={{padding:'8px 6px',textAlign:'right',color:'var(--text3)'}}>{mm.hours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {modal&&(
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div className="modal" style={{width:360}}>
            <div className="modal-title">PT 예약 {modal.existing?'수정':'등록'}</div>
            <div style={{fontSize:13,color:'var(--text3)',marginBottom:12}}>{effectiveTrainer} · {modal.y}년 {modal.m+1}월 {modal.d}일 ({DAYS[modal.dow]}) {modal.hour}</div>
            <div style={{marginBottom:10,position:'relative'}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>회원 선택</label>
              <button
                type="button"
                onClick={()=>setMemberPickerOpen(o=>!o)}
                style={{width:'100%',textAlign:'left',padding:'8px 10px',border:'0.5px solid var(--border)',borderRadius:'var(--radius)',background:'var(--surface1)',color:form.m?'var(--text)':'var(--text3)',fontSize:13,cursor:'pointer'}}>
                {form.m||'회원을 선택하세요'} ▾
              </button>
              {memberPickerOpen&&(
                <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:10,background:'var(--surface)',border:'0.5px solid var(--border-strong)',borderRadius:'var(--radius)',marginTop:4,maxHeight:220,overflowY:'auto',boxShadow:'0 4px 12px rgba(0,0,0,0.12)'}}>
                  {myMembers.length===0&&<div style={{padding:10,fontSize:12,color:'var(--text3)'}}>{effectiveTrainer} 담당 PT 회원이 없어요. 먼저 PT회원 관리에서 등록해주세요.</div>}
                  {myMembers.map(m=>(
                    <div key={m.id}
                      onClick={()=>{setForm(f=>({...f,m:m.name,type:m.product.type}));setMemberPickerOpen(false)}}
                      style={{padding:'9px 12px',fontSize:13,cursor:'pointer',borderBottom:'0.5px solid var(--border)'}}
                      onMouseEnter={e=>e.currentTarget.style.background='var(--surface1)'}
                      onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                      {m.name} <span style={{color:'var(--text3)',fontSize:11}}>· {m.product.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{marginBottom:4}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>PT 종류{selectedMember&&<span style={{color:'var(--text3)',fontWeight:400}}> · {selectedMember.name}님 가입 종목만 선택 가능</span>}</label>
              <div style={{display:'flex',gap:8}}>
                {(()=>{const halfDisabled=!allowedTypes.half;return <button disabled={halfDisabled} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(form.type==='half'?'#D4537E':'var(--border)'),borderRadius:'var(--radius)',background:form.type==='half'?'#FBEAF0':'transparent',color:halfDisabled?'var(--text3)':form.type==='half'?'#712B13':'var(--text2)',opacity:halfDisabled?0.4:1,cursor:halfDisabled?'not-allowed':'pointer',fontSize:12,fontWeight:500}} onClick={()=>!halfDisabled&&setForm(f=>({...f,type:'half'}))}>하프PT (30분)</button>})()}
                {(()=>{const fullDisabled=!allowedTypes.full;return <button disabled={fullDisabled} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(form.type==='full'?'#378ADD':'var(--border)'),borderRadius:'var(--radius)',background:form.type==='full'?'#E6F1FB':'transparent',color:fullDisabled?'var(--text3)':form.type==='full'?'#042C53':'var(--text2)',opacity:fullDisabled?0.4:1,cursor:fullDisabled?'not-allowed':'pointer',fontSize:12,fontWeight:500}} onClick={()=>!fullDisabled&&setForm(f=>({...f,type:'full'}))}>일반PT (50분, 2칸)</button>})()}
              </div>
            </div>
            {modal.existing&&onOpenDiary&&(
              <button className="btn btn-outline" style={{width:'100%',marginBottom:8}} onClick={()=>{onOpenDiary({trainer:effectiveTrainer,member:form.m,dateKey:modal.dateKey});setModal(null)}}>📝 {form.m}님 운동일지 작성/보기</button>
            )}
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setModal(null)}>취소</button>
              {modal.existing&&<button className="btn btn-danger" onClick={removeBooking}>삭제</button>}
              <button className="btn btn-g" onClick={saveBooking}>저장</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
