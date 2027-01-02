import {useState} from 'react'
import {useSyncedState} from '../useSyncedState.js'
import {TRAINERS,SALARY_POLICY_INIT,salaryPolicyFor,MT,QT,AT,ML,HOL_RECORDS_INIT,getTier,fmt,fmtM,sumHolidayBonus,PT_INSEN_TRAINERS,PT_INSEN_POLICY_INIT,ptInsenPolicyFor,ptInsenGroupTotal,ptInsenFor,getQInsen,getYInsen,calcWithholding,WITHHOLDING_TRAINERS,VAC_DATA,VACATION_QUOTA_INIT,VAC_CASHOUT_RATE,remainingVacationDays,vacationCashOut} from '../data.js'
import {useLiveSales} from '../useLiveSales.js'

export default function Salary({role, myTrainer}) {
  const isOwner = role==='원장님'
  const visibleTrainers = isOwner ? TRAINERS : TRAINERS.filter(t=>t.name===myTrainer)
  const [holRecs] = useSyncedState('nowgym-holiday-work', HOL_RECORDS_INIT)
  const [salaryPolicies] = useSyncedState('nowgym-salary-policy', SALARY_POLICY_INIT)
  const [vacData] = useSyncedState('nowgym-vacations', VAC_DATA)
  const [vacQuota] = useSyncedState('nowgym-vacation-quota', VACATION_QUOTA_INIT)
  const [confirms, setConfirms] = useSyncedState('nowgym-salary-confirm', {})
  const {monthSales:MONTH_SALES, monthKeys:SALES_MONTH_KEYS} = useLiveSales()
  const [idx, setIdx] = useState(SALES_MONTH_KEYS.length-1)
  const [payView, setPayView] = useState('net') // 'net'(세후) | 'gross'(세전)
  const key = SALES_MONTH_KEYS[idx]
  const [year,monthStr] = key.split('-'); const month = +monthStr
  const d = MONTH_SALES[key]
  const policy = salaryPolicyFor(key, salaryPolicies)
  const totalManwon = Math.round(d.total/10000)
  const mi = getTier(MT,totalManwon)[1]
  const qInfo = getQInsen(key,MONTH_SALES)
  const qEnds=[3,6,9,12]; const isQEndMonth=qEnds.includes(month); const hasQ=isQEndMonth&&qInfo.insen>0
  // 다음 구간(아직 못 넘은 것 중 가장 가까운 것) 하나만 보여주고, 전체 구간표는 눌렀을 때 팝업으로.
  const nearestTier = (tiers, sum) => tiers.find(t=>t[0]>0 && t[0]>sum) || null
  const [tierModal, setTierModal] = useState(null)
  const miNext = nearestTier(MT, totalManwon)
  const qNext = nearestTier(QT, qInfo.qSum||0)
  const yInfo = getYInsen(key,MONTH_SALES)
  const hasY = month===12&&yInfo.insen>0
  const yNext = nearestTier(AT, yInfo.ySum||0)
  const hasVacCash = month===12
  const ptPolicy = ptInsenPolicyFor(key, PT_INSEN_POLICY_INIT)
  const ptGroupTotal = ptPolicy.type==='group' ? ptInsenGroupTotal(d.trainer, ptPolicy) : 0
  const ptGroupEligible = ptPolicy.type==='group' && ptGroupTotal >= ptPolicy.threshold
  const ptTierInfoFor = name => {
    if (ptPolicy.type!=='individual') return null
    const tiers = ptPolicy.tiers[name]
    if (!tiers) return null
    const amt = d.trainer[name]||0
    const hit = [...tiers].sort((a,b)=>b.min-a.min).find(t=>amt>=t.min)
    const desc = [...tiers].sort((a,b)=>a.min-b.min).map(t=>`${fmtM(t.min)}↑ ${Math.round(t.rate*100)}%`).join(' · ')
    return {hit, desc}
  }
  const nextMonth = month<12?ML[month]:'익년 1월'
  const calcTrainer = tr => {
    const base=policy.base[tr.name]||1300000
    const taskInsen=policy.taskInsen[tr.name]??400000
    const fixed=base+taskInsen
    const ptAmt=d.trainer[tr.name]||0
    const ptEligible=ptPolicy.type==='group' ? ptPolicy.trainers.includes(tr.name) : !!ptPolicy.tiers[tr.name]
    const ptInsen=ptInsenFor(tr.name,d.trainer,ptPolicy)
    const ptTier=ptTierInfoFor(tr.name)
    const hol=sumHolidayBonus(holRecs, tr.name, +year, month)
    const qI=qInfo.insen
    const yI=yInfo.insen
    const vacDays=remainingVacationDays(tr.name, +year, vacData, vacQuota)
    const vacCash=hasVacCash?vacationCashOut(tr.name, +year, vacData, vacQuota):0
    const total=fixed+mi+ptInsen+hol+qI+yI+vacCash
    const wh=calcWithholding(tr.name,total)
    const viewTotal=payView==='net'?wh.net:total
    return {tr, base, taskInsen, ptAmt, ptEligible, ptInsen, ptTier, hol, qI, yI, vacDays, vacCash, total, wh, viewTotal}
  }
  const trainerCalcs = visibleTrainers.map(calcTrainer)
  const excInjaeTotal = trainerCalcs.filter(c=>c.tr.name!=='인재').reduce((a,c)=>a+c.viewTotal,0)
  const calcTotalForMonth = (name, mk) => {
    const md = MONTH_SALES[mk]
    const [my, mmStr] = mk.split('-'); const mm = +mmStr
    const pol = salaryPolicyFor(mk, salaryPolicies)
    const miM = getTier(MT, Math.round(md.total/10000))[1]
    const qIM = getQInsen(mk, MONTH_SALES).insen
    const yIM = getYInsen(mk, MONTH_SALES).insen
    const base = pol.base[name] || 1300000
    const taskInsen = pol.taskInsen[name] ?? 400000
    const ptInsen = ptInsenFor(name, md.trainer, ptInsenPolicyFor(mk, PT_INSEN_POLICY_INIT))
    const hol = sumHolidayBonus(holRecs, name, +my, mm)
    const vacCashM = mm===12 ? vacationCashOut(name, +my, vacData, vacQuota) : 0
    const total = base + taskInsen + miM + ptInsen + hol + qIM + yIM + vacCashM
    return payView==='net' ? calcWithholding(name,total).net : total
  }
  const calcExcInjaeTotalForMonth = mk => PT_INSEN_TRAINERS.reduce((sum, name) => sum + calcTotalForMonth(name, mk), 0)
  const monthlyExcInjaeTotals = SALES_MONTH_KEYS.map(mk => ({mk, total: calcExcInjaeTotalForMonth(mk)}))
  const maxMonthlyTotal = Math.max(...monthlyExcInjaeTotals.map(m=>m.total))
  const monthlyMyTotals = SALES_MONTH_KEYS.map(mk => ({mk, total: calcTotalForMonth(myTrainer, mk)}))
  const maxMyMonthlyTotal = Math.max(...monthlyMyTotals.map(m=>m.total))
  // 트레이너별 1년 총 월급: 선택한 연도에 데이터가 있는 달들의 월급(calcTotalForMonth)을 그대로 합산합니다.
  const salaryYears = [...new Set(SALES_MONTH_KEYS.map(k=>+k.split('-')[0]))].sort((a,b)=>a-b)
  const [salaryYear, setSalaryYear] = useState(()=>salaryYears[salaryYears.length-1])
  const salaryYearKeys = SALES_MONTH_KEYS.filter(k=>k.startsWith(salaryYear+'-'))
  const yearlyTotalsByTrainer = {}
  visibleTrainers.forEach(t => { yearlyTotalsByTrainer[t.name] = salaryYearKeys.reduce((sum,mk)=>sum+calcTotalForMonth(t.name, mk), 0) })
  const monthConfirms = confirms[key] || {}
  const monthLabel = `${year}년 ${ML[month-1]}`
  const fmtConfirmTime = ts => {
    const dt = new Date(ts)
    return `${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`
  }
  const confirmSalary = () => {
    setConfirms(prev => ({...prev, [key]: {...(prev[key]||{}), [myTrainer]: Date.now()}}))
    fetch('/api/notify', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({type:'salary-confirm', trainer: myTrainer, monthLabel})}).catch(()=>{})
  }
  const cancelConfirmSalary = () => {
    setConfirms(prev => { const mc = {...(prev[key]||{})}; delete mc[myTrainer]; return {...prev, [key]: mc} })
  }
  const unconfirmedTrainers = TRAINERS.map(t=>t.name).filter(name=>!monthConfirms[name])
  const [requesting, setRequesting] = useState(false)
  const requestSalaryConfirm = async () => {
    if (!unconfirmedTrainers.length) return
    setRequesting(true)
    try {
      await fetch('/api/notify', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({type:'salary-request', trainers: unconfirmedTrainers, monthLabel})})
      alert(`${unconfirmedTrainers.join(', ')} 선생님에게 ${monthLabel} 급여 확인 요청을 보냈어요.`)
    } catch {
      alert('알림 발송에 실패했어요. 다시 시도해주세요.')
    } finally {
      setRequesting(false)
    }
  }
  return (
    <div>
      <div className="cal-nav" style={{marginBottom:16}}>
        <button className="cal-nav-btn" disabled={idx<=0} onClick={()=>setIdx(i=>Math.max(0,i-1))}>◀</button>
        <span className="cal-nav-label">{year}년 {ML[month-1]} 정산</span>
        <button className="cal-nav-btn" disabled={idx>=SALES_MONTH_KEYS.length-1} onClick={()=>setIdx(i=>Math.min(SALES_MONTH_KEYS.length-1,i+1))}>▶</button>
      </div>
      <div style={{display:'flex',gap:6,marginBottom:16}}>
        <button className={`btn ${payView==='gross'?'btn-g':'btn-outline'}`} style={{flex:1,padding:'8px 4px',fontSize:13}} onClick={()=>setPayView('gross')}>세전</button>
        <button className={`btn ${payView==='net'?'btn-g':'btn-outline'}`} style={{flex:1,padding:'8px 4px',fontSize:13}} onClick={()=>setPayView('net')}>세후 (실지급액)</button>
      </div>
      {isOwner && (
        <div className="card" style={{padding:0,overflow:'hidden',marginBottom:16}}>
          <div style={{background:'var(--blue)',padding:'12px 16px'}}>
            <div style={{color:'rgba(255,255,255,.85)',fontSize:12,marginBottom:3}}>정우·준혁·건호 합산 {payView==='net'?'실지급액':'세전 월급'} (인재 제외) · {ML[month-1]}</div>
            <div style={{color:'#fff',fontSize:24,fontWeight:600}}>{fmt(excInjaeTotal)}</div>
          </div>
          <div style={{padding:'12px 16px',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
            {unconfirmedTrainers.length ? (
              <>
                <span style={{fontSize:12,color:'var(--text3)'}}>미확인: {unconfirmedTrainers.join(', ')}</span>
                <button className="btn btn-g" style={{marginLeft:'auto',fontSize:12,padding:'7px 12px'}} disabled={requesting} onClick={requestSalaryConfirm}>{requesting?'발송중...':`🔔 ${monthLabel} 월급 확인 요청 보내기`}</button>
              </>
            ) : (
              <span style={{fontSize:12,color:'var(--green)'}}>✅ 전 트레이너 확인 완료</span>
            )}
          </div>
        </div>
      )}
      {!isOwner && (
        <div className="card" style={{marginBottom:16,padding:16,background:monthConfirms[myTrainer]?'var(--green-light)':'var(--surface1)'}}>
          <div style={{fontSize:13,fontWeight:600,marginBottom:4}}>{monthLabel} 급여 확인</div>
          {monthConfirms[myTrainer] ? (
            <>
              <div style={{fontSize:12,color:'var(--green)',marginBottom:8}}>✅ 확인 완료 · {fmtConfirmTime(monthConfirms[myTrainer])}</div>
              <button className="btn btn-outline" style={{fontSize:12,padding:'6px 12px'}} onClick={cancelConfirmSalary}>확인 취소</button>
            </>
          ) : (
            <>
              <div style={{fontSize:12,color:'var(--text2)',marginBottom:8}}>급여 내역을 확인하신 후 버튼을 눌러주세요.</div>
              <button className="btn btn-g" style={{fontSize:13,padding:'8px 14px'}} onClick={confirmSalary}>월급 확인 완료</button>
            </>
          )}
        </div>
      )}
      <div className="grid-2">
        {trainerCalcs.map(({tr, base, taskInsen, ptAmt, ptEligible, ptInsen, ptTier, hol, qI, yI, vacDays, vacCash, total, wh, viewTotal})=>{
          const withheld = WITHHOLDING_TRAINERS.includes(tr.name)
          return (
            <div key={tr.name} className="card" style={{padding:0,overflow:'hidden'}}>
              <div style={{background:'var(--green)',padding:'12px 16px'}}>
                <div style={{color:'rgba(255,255,255,.85)',fontSize:12,marginBottom:3}}>{tr.name} · {ML[month-1]} → {nextMonth} 10일 지급{withheld&&<span> · {payView==='net'?'세후 실지급액':'세전 총액'}</span>}</div>
                <div style={{color:'#fff',fontSize:24,fontWeight:600}}>{fmt(viewTotal)}</div>
                {isOwner && (
                  <div style={{marginTop:6}}>
                    {monthConfirms[tr.name] ? (
                      <span style={{fontSize:11,background:'rgba(255,255,255,.25)',color:'#fff',padding:'2px 8px',borderRadius:10}}>✅ 확인 완료 · {fmtConfirmTime(monthConfirms[tr.name])}</span>
                    ) : (
                      <span style={{fontSize:11,background:'rgba(0,0,0,.15)',color:'rgba(255,255,255,.85)',padding:'2px 8px',borderRadius:10}}>⏳ 미확인</span>
                    )}
                  </div>
                )}
              </div>
              <div style={{padding:'10px 16px'}}>
                <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',padding:'6px 0 3px'}}>고정급 <span style={{fontWeight:400}}>({policy.effectiveFrom.slice(0,4)}년 {+policy.effectiveFrom.slice(5)}월~ 기준)</span></div>
                <div className="rrow"><span className="rl">기본급</span><span className="rv">{fmt(base)}</span></div>
                <div className="rrow"><span className="rl">과업 인센티브</span><span className="rv g">+{fmt(taskInsen)}</span></div>
                <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',padding:'6px 0 3px'}}>센터 매출 연동</div>
                <div className="rrow">
                  <span className="rl" style={{cursor:'pointer'}} onClick={()=>setTierModal({title:'센터 매출 인센 구간', tiers:MT})}>
                    센터 매출 인센 <span style={{fontSize:10,color:'var(--text3)'}}>{totalManwon.toLocaleString()}만원 구간</span>
                    <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>{miNext?`다음 구간 ${miNext[0].toLocaleString()}만↑ ${fmt(miNext[1])}`:'최고 구간 달성'}</span>
                  </span>
                  <span className="rv g">{mi>0?'+'+fmt(mi):'0원'}</span>
                </div>
                <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',padding:'6px 0 3px'}}>PT 인센</div>
                <div className="rrow">
                  <span className="rl">
                    {!ptEligible ? 'PT 인센 (대상 제외)'
                      : ptPolicy.type==='group' ? `PT 인센 (${fmtM(ptAmt)} × ${Math.round(ptPolicy.rate*100)}%)`
                      : ptTier?.hit ? `PT 인센 (${fmtM(ptAmt)} × ${Math.round(ptTier.hit.rate*100)}%)`
                      : `PT 인센 (${fmtM(ptAmt)}, 기준 미달)`}
                    {ptEligible && ptPolicy.type==='group' && <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>정우·준혁·건호 합산 {fmtM(ptGroupTotal)} {ptGroupEligible?'≥':'<'} {fmtM(ptPolicy.threshold)} {ptGroupEligible?'(지급 대상)':'(미달)'}</span>}
                    {ptEligible && ptPolicy.type==='individual' && <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>기준 {ptTier.desc}</span>}
                  </span>
                  <span className="rv g">{ptEligible?(ptInsen>0?'+'+fmt(ptInsen):'0원'):'해당없음'}</span>
                </div>
                <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',padding:'6px 0 3px'}}>추가 항목</div>
                <div className="rrow">
                  <span className="rl">휴일 근무 <span style={{fontSize:10,background:'var(--amber-light)',color:'var(--amber)',padding:'1px 6px',borderRadius:8,marginLeft:4}}>휴일</span></span>
                  <span className="rv" style={{color:'#E05A2B'}}>{hol>0?'+'+fmt(hol):'0원'}</span>
                </div>
                <div className="rrow">
                  <span className="rl" style={{cursor:'pointer'}} onClick={()=>setTierModal({title:'분기 인센 구간', tiers:QT})}>
                    분기 인센 <span style={{fontSize:10,background:'var(--blue-light)',color:'var(--blue-dark)',padding:'1px 6px',borderRadius:8,marginLeft:4}}>분기</span>
                    {isQEndMonth && <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>{qInfo.label}{!hasQ&&' · 기준 미달'}</span>}
                    {isQEndMonth && <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>{qNext?`다음 구간 ${qNext[0].toLocaleString()}만↑ ${fmt(qNext[1])}`:'최고 구간 달성'}</span>}
                  </span>
                  <span className="rv" style={{color:hasQ?'var(--blue)':'var(--text3)'}}>{isQEndMonth?(hasQ?'+'+fmt(qI):'0원'):'해당없음'}</span>
                </div>
                <div className="rrow">
                  <span className="rl" style={{cursor:'pointer'}} onClick={()=>setTierModal({title:'연 인센 구간', tiers:AT})}>
                    연 인센 <span style={{fontSize:10,background:'var(--blue-light)',color:'var(--blue-dark)',padding:'1px 6px',borderRadius:8,marginLeft:4}}>12월</span>
                    {month===12 && <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>{yInfo.label}{!hasY&&' · 기준 미달'}</span>}
                    {month===12 && <span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>{yNext?`다음 구간 ${yNext[0].toLocaleString()}만↑ ${fmt(yNext[1])}`:'최고 구간 달성'}</span>}
                  </span>
                  <span className="rv" style={{color:hasY?'var(--blue)':'var(--text3)'}}>{month===12?(hasY?'+'+fmt(yI):'0원'):'해당없음'}</span>
                </div>
                <div className="rrow">
                  <span className="rl">미사용 휴가 현금 <span style={{fontSize:10,background:'var(--blue-light)',color:'var(--blue-dark)',padding:'1px 6px',borderRadius:8,marginLeft:4}}>12월</span>{hasVacCash&&VAC_CASHOUT_RATE[tr.name]&&<span style={{fontSize:10,color:'var(--text3)',display:'block',marginTop:2}}>남은 {vacDays}일 × {fmt(VAC_CASHOUT_RATE[tr.name])}</span>}</span>
                  <span className="rv" style={{color:hasVacCash&&vacCash>0?'var(--blue)':'var(--text3)'}}>{!VAC_CASHOUT_RATE[tr.name]?'대상 제외':hasVacCash?(vacCash>0?'+'+fmt(vacCash):'0원'):'해당없음'}</span>
                </div>
                {withheld && (
                  <>
                    <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',padding:'6px 0 3px'}}>세금 공제 <span style={{fontSize:10,background:'var(--red-light)',color:'var(--red)',padding:'1px 6px',borderRadius:8,marginLeft:4}}>사업소득 3.3%</span></div>
                    <div className="rrow"><span className="rl">세전 총액</span><span className="rv">{fmt(total)}</span></div>
                    <div className="rrow"><span className="rl">사업소득세 (3%)</span><span className="rv" style={{color:'var(--red)'}}>-{fmt(wh.incomeTax)}</span></div>
                    <div className="rrow"><span className="rl">지방소득세 (0.3%)</span><span className="rv" style={{color:'var(--red)'}}>-{fmt(wh.localTax)}</span></div>
                  </>
                )}
                <div className="rrow" style={{marginTop:6,paddingTop:8,borderTop:'0.5px solid var(--border-strong)'}}>
                  <span style={{fontWeight:500,color:'var(--text)'}}>{withheld?(payView==='net'?'세후 실지급액':'세전 합계'):'최종 합계'}</span>
                  <span style={{fontSize:16,fontWeight:600,color:'var(--green)'}}>{fmt(viewTotal)}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <div className="card" style={{marginTop:16}}>
        <div className="card-title" style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
          <span>트레이너별 1년 총 {payView==='net'?'실지급액':'세전 월급'}</span>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <button className="cal-nav-btn" disabled={salaryYears.indexOf(salaryYear)<=0} onClick={()=>setSalaryYear(y=>salaryYears[salaryYears.indexOf(y)-1])}>◀</button>
            <span style={{fontSize:12,color:'var(--text3)'}}>{salaryYear}년</span>
            <button className="cal-nav-btn" disabled={salaryYears.indexOf(salaryYear)>=salaryYears.length-1} onClick={()=>setSalaryYear(y=>salaryYears[salaryYears.indexOf(y)+1])}>▶</button>
          </div>
        </div>
        {visibleTrainers.map((tr,i)=>{
          const amt = yearlyTotalsByTrainer[tr.name]||0
          const max = Math.max(...Object.values(yearlyTotalsByTrainer))
          return (
            <div key={tr.name} style={{display:'flex',alignItems:'center',gap:10,padding:'7px 0',borderBottom:i<visibleTrainers.length-1?'0.5px solid var(--border)':'none'}}>
              <div className={`av ${tr.av}`} style={{width:32,height:32,fontSize:11}}>{tr.short}</div>
              <div style={{flex:1}}>
                <div style={{fontSize:13,fontWeight:500,marginBottom:4}}>{tr.name}</div>
                <div className="bar-bg"><div className="bar-fill" style={{width:(max?Math.round(amt/max*100):0)+'%',background:'var(--green)'}}></div></div>
              </div>
              <div style={{textAlign:'right'}}>
                <div style={{fontSize:13,fontWeight:500,color:'var(--green)'}}>{fmt(amt)}</div>
                <div style={{fontSize:11,color:'var(--text3)'}}>{salaryYearKeys.length}개월 합산</div>
              </div>
            </div>
          )
        })}
      </div>
      {isOwner && (
        <div className="card" style={{marginTop:16}}>
          <div className="card-title">월별 합산 {payView==='net'?'실지급액':'세전 월급'} 추이 <span style={{fontSize:11,color:'var(--text3)'}}>정우·준혁·건호, 인재 제외</span></div>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {monthlyExcInjaeTotals.map(({mk},i)=>({mk,i})).reverse().map(({mk,i})=>{
              const total=monthlyExcInjaeTotals[i].total
              const pct=Math.round(total/maxMonthlyTotal*100)
              const [ky,km]=mk.split('-')
              return (
                <div key={mk} style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer'}} onClick={()=>{setIdx(i);window.scrollTo({top:0,behavior:'smooth'})}}>
                  <div style={{fontSize:11,color:'var(--text3)',width:52,textAlign:'right',flexShrink:0}}>{ky.slice(2)}.{km}월</div>
                  <div style={{flex:1,height:22,background:'var(--surface1)',borderRadius:4,overflow:'hidden'}}>
                    <div style={{height:'100%',width:pct+'%',background:i===idx?'var(--green)':'var(--blue)',borderRadius:4,display:'flex',alignItems:'center',paddingLeft:8,fontSize:10,color:'#fff',fontWeight:500}}>{pct>25?fmtM(total):''}</div>
                  </div>
                  <div style={{fontSize:11,color:'var(--text3)',width:48,textAlign:'right',flexShrink:0}}>{fmtM(total)}</div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {!isOwner && (
        <div className="card" style={{marginTop:16}}>
          <div className="card-title">월별 {payView==='net'?'실지급액':'세전 급여'} <span style={{fontSize:11,color:'var(--text3)'}}>{myTrainer}</span></div>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {monthlyMyTotals.map(({mk},i)=>({mk,i})).reverse().map(({mk,i})=>{
              const total=monthlyMyTotals[i].total
              const pct=Math.round(total/maxMyMonthlyTotal*100)
              const [ky,km]=mk.split('-')
              return (
                <div key={mk} style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer'}} onClick={()=>{setIdx(i);window.scrollTo({top:0,behavior:'smooth'})}}>
                  <div style={{fontSize:11,color:'var(--text3)',width:52,textAlign:'right',flexShrink:0}}>{ky.slice(2)}.{km}월</div>
                  <div style={{flex:1,height:22,background:'var(--surface1)',borderRadius:4,overflow:'hidden'}}>
                    <div style={{height:'100%',width:pct+'%',background:i===idx?'var(--green)':'var(--blue)',borderRadius:4,display:'flex',alignItems:'center',paddingLeft:8,fontSize:10,color:'#fff',fontWeight:500}}>{pct>25?fmtM(total):''}</div>
                  </div>
                  <div style={{fontSize:11,color:'var(--text3)',width:48,textAlign:'right',flexShrink:0}}>{fmtM(total)}</div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {tierModal && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setTierModal(null)}>
          <div className="modal">
            <div className="modal-title">{tierModal.title}</div>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
              <thead><tr>{['매출 구간','인센 금액'].map(h=><th key={h} style={{padding:'6px 4px',textAlign:'left',color:'var(--text3)',fontWeight:500,borderBottom:'0.5px solid var(--border)'}}>{h}</th>)}</tr></thead>
              <tbody>
                {tierModal.tiers.map((t,i)=>(
                  <tr key={i}>
                    <td style={{padding:'6px 4px',borderBottom:'0.5px solid var(--border)'}}>{t[0]===0?'0원~':`${t[0].toLocaleString()}만원↑`}</td>
                    <td style={{padding:'6px 4px',borderBottom:'0.5px solid var(--border)',fontWeight:500}}>{fmt(t[1])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn btn-g" style={{width:'100%',marginTop:14}} onClick={()=>setTierModal(null)}>닫기</button>
          </div>
        </div>
      )}
    </div>
  )
}
