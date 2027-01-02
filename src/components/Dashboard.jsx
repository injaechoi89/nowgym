import {useState} from 'react'
import {TRAINERS,ML,fmt,fmtM,ptInsenFor,ptInsenPolicyFor,PT_INSEN_POLICY_INIT,PT_MEMBERS_INIT,addWeeks} from '../data.js'
import {useLiveSales} from '../useLiveSales.js'
import {useSyncedState} from '../useSyncedState.js'

// 트레이너별(계약의 staff 기준) 이번 달 신규(소개/센터배정)·재등록 건수와, 이번 달에 만료된
// 계약 중 실제로 다음 계약(재등록)으로 이어진 비율을 계산합니다.
function computeTrainerRegStats(members, year, month) {
  const monthStart = new Date(year, month-1, 1)
  const monthEnd = new Date(year, month, 1)
  const stats = {}
  const ensure = name => (stats[name] ||= {newCenter:0, newReferral:0, reReg:0, expiredCohort:0, renewed:0})
  TRAINERS.forEach(t => ensure(t.name))
  members.forEach(m => {
    const contracts = (m.contracts && m.contracts.length) ? m.contracts : [{id:'legacy-'+m.id, product:m.product, regType:m.regType, source:m.source, start:m.start, expire:m.expire, staff:m.staff||m.trainer}]
    contracts.forEach((c,i) => {
      const s = ensure(c.staff || m.trainer)
      const startDate = c.start instanceof Date ? c.start : new Date(c.start)
      if (startDate >= monthStart && startDate < monthEnd) {
        if (c.regType === '재등록') s.reReg++
        else if (c.source === '소개') s.newReferral++
        else s.newCenter++
      }
      const expireDate = c.expire ? (c.expire instanceof Date ? c.expire : new Date(c.expire)) : (c.product ? addWeeks(startDate, c.product.weeks) : null)
      if (expireDate && expireDate >= monthStart && expireDate < monthEnd) {
        s.expiredCohort++
        if (contracts[i+1]) s.renewed++
      }
    })
  })
  return stats
}

export default function Dashboard({role}) {
  const {monthSales:MONTH_SALES, monthKeys:SALES_MONTH_KEYS} = useLiveSales()
  const [idx, setIdx] = useState(SALES_MONTH_KEYS.length-1)
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const salesYears = [...new Set(SALES_MONTH_KEYS.map(k=>+k.split('-')[0]))].sort((a,b)=>a-b)
  const [ptView, setPtView] = useState('month') // 'month' | 'year'
  const [ptYear, setPtYear] = useState(()=>salesYears[salesYears.length-1])
  if (role!=='원장님') {
    return (
      <div className="card" style={{textAlign:'center',padding:'3rem 1rem',color:'var(--text3)'}}>
        🔒 매출 대시보드는 원장님만 볼 수 있어요.
      </div>
    )
  }
  const key = SALES_MONTH_KEYS[idx]
  const [year,monthStr] = key.split('-'); const month = +monthStr
  const d = MONTH_SALES[key]
  const prevKey = SALES_MONTH_KEYS[idx-1]
  const prev = prevKey ? MONTH_SALES[prevKey] : null
  const diff = prev?Math.round((d.total-prev.total)/prev.total*100):0
  const ptPolicy = ptInsenPolicyFor(key, PT_INSEN_POLICY_INIT)
  const methods=[{label:'카드',val:d.card,c:'#378ADD'},{label:'계좌이체',val:d.account,c:'#1D9E75'},{label:'키오스크',val:d.kiosk,c:'#6B5CE7'},{label:'현금',val:d.cash,c:'#BA7517'}]
  const maxT = Math.max(...SALES_MONTH_KEYS.map(k=>MONTH_SALES[k].total))
  const regStats = computeTrainerRegStats(members, +year, month)
  const ptYearKeys = SALES_MONTH_KEYS.filter(k=>k.startsWith(ptYear+'-'))
  const ptYearTotals = {}
  TRAINERS.forEach(t => { ptYearTotals[t.name] = ptYearKeys.reduce((sum,k)=>sum+(MONTH_SALES[k].trainer[t.name]||0),0) })
  return (
    <div>
      <div className="cal-nav" style={{marginBottom:16}}>
        <button className="cal-nav-btn" disabled={idx<=0} onClick={()=>setIdx(i=>Math.max(0,i-1))}>◀</button>
        <span className="cal-nav-label">{year}년 {ML[month-1]}</span>
        <button className="cal-nav-btn" disabled={idx>=SALES_MONTH_KEYS.length-1} onClick={()=>setIdx(i=>Math.min(SALES_MONTH_KEYS.length-1,i+1))}>▶</button>
      </div>
      <div className="metric-grid" style={{marginBottom:14}}>
        <div className="metric"><div className="metric-label">총 매출</div><div className="metric-val g">{fmtM(d.total)}</div><div className="metric-sub">{prev?(diff>=0?'▲':'▼')+' 전월 '+Math.abs(diff)+'%':'—'}</div></div>
        <div className="metric"><div className="metric-label">총 회원</div><div className="metric-val">{d.newMem+d.reReg}명</div><div className="metric-sub">신규 {d.newMem} · 재등록 {d.reReg}</div></div>
        <div className="metric"><div className="metric-label">PT 매출</div><div className="metric-val b">{fmtM(d.ptTotal)}</div><div className="metric-sub">전체의 {Math.round(d.ptTotal/d.total*100)}%</div></div>
        <div className="metric"><div className="metric-label">1인 평균</div><div className="metric-val">{fmtM(Math.round(d.total/(d.newMem+d.reReg)))}</div><div className="metric-sub">만원 / 회원</div></div>
      </div>
      <div className="card" style={{marginBottom:14}}>
        <div className="card-title">신규 · 재등록 비율 <span style={{fontSize:11,color:'var(--text3)'}}>{ML[month-1]} 총 {d.newMem+d.reReg}명</span></div>
        {(()=>{
          const total=d.newMem+d.reReg
          const newPct=total?Math.round(d.newMem/total*100):0
          const rePct=total?100-newPct:0
          return (
            <>
              <div style={{display:'flex',height:10,borderRadius:5,overflow:'hidden',background:'var(--surface1)'}}>
                {d.newMem>0&&<div style={{width:newPct+'%',background:'var(--green)'}}></div>}
                {d.newMem>0&&d.reReg>0&&<div style={{width:2,flexShrink:0,background:'var(--surface)'}}></div>}
                {d.reReg>0&&<div style={{width:rePct+'%',background:'var(--blue)'}}></div>}
              </div>
              <div style={{display:'flex',justifyContent:'space-between',marginTop:8,fontSize:12,flexWrap:'wrap',gap:8}}>
                <span style={{display:'flex',alignItems:'center',gap:5,color:'var(--text2)'}}><span style={{width:9,height:9,borderRadius:'50%',background:'var(--green)',display:'inline-block',flexShrink:0}}></span>신규 {d.newMem}명 <span style={{color:'var(--text3)'}}>({newPct}%)</span></span>
                <span style={{display:'flex',alignItems:'center',gap:5,color:'var(--text2)'}}><span style={{width:9,height:9,borderRadius:'50%',background:'var(--blue)',display:'inline-block',flexShrink:0}}></span>재등록 {d.reReg}명 <span style={{color:'var(--text3)'}}>({rePct}%)</span></span>
              </div>
            </>
          )
        })()}
      </div>
      <div className="card" style={{marginBottom:14}}>
        <div className="card-title">선생님별 신규·재등록 현황 <span style={{fontSize:11,color:'var(--text3)'}}>{ML[month-1]} · 계약 담당 기준</span></div>
        {TRAINERS.map((tr,i)=>{
          const s = regStats[tr.name] || {newCenter:0,newReferral:0,reReg:0,expiredCohort:0,renewed:0}
          const newTotal = s.newCenter+s.newReferral
          const rate = s.expiredCohort ? Math.round(s.renewed/s.expiredCohort*100) : null
          return (
            <div key={tr.name} style={{padding:'10px 0',borderBottom:i<TRAINERS.length-1?'0.5px solid var(--border)':'none'}}>
              <div style={{fontSize:13,fontWeight:600,marginBottom:6}}>{tr.name}</div>
              <div style={{display:'flex',gap:16,flexWrap:'wrap',fontSize:12,color:'var(--text2)'}}>
                <span>신규 <b style={{color:'var(--text)'}}>{newTotal}</b>명 <span style={{color:'var(--text3)'}}>(소개 {s.newReferral} · 센터배정 {s.newCenter})</span></span>
                <span>재등록 <b style={{color:'var(--text)'}}>{s.reReg}</b>명</span>
                <span>재등록률 <b style={{color:rate===null?'var(--text3)':'var(--green-dark)'}}>{rate===null?'—':rate+'%'}</b> <span style={{color:'var(--text3)'}}>(만료 {s.expiredCohort}명 중 {s.renewed}명 재등록)</span></span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-title">결제 수단별 매출</div>
          {methods.map(m=>{const pct=Math.round(m.val/d.total*100);return(
            <div key={m.label} style={{marginBottom:10}}>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:4}}>
                <span style={{color:'var(--text3)'}}>{m.label}</span>
                <span style={{fontWeight:500}}>{fmt(m.val)} <span style={{color:'var(--text3)',fontWeight:400}}>({pct}%)</span></span>
              </div>
              <div className="bar-bg"><div className="bar-fill" style={{width:pct+'%',background:m.c}}></div></div>
            </div>
          )})}
        </div>
        <div className="card">
          <div className="card-title" style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
            <span>트레이너별 PT 매출</span>
            <div style={{display:'flex',gap:4}}>
              <button className={`btn ${ptView==='month'?'btn-g':'btn-outline'}`} style={{padding:'4px 10px',fontSize:11}} onClick={()=>setPtView('month')}>이번 달</button>
              <button className={`btn ${ptView==='year'?'btn-g':'btn-outline'}`} style={{padding:'4px 10px',fontSize:11}} onClick={()=>setPtView('year')}>연간</button>
            </div>
          </div>
          {ptView==='year' && (
            <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:10,margin:'4px 0 10px'}}>
              <button className="cal-nav-btn" disabled={salesYears.indexOf(ptYear)<=0} onClick={()=>setPtYear(y=>salesYears[salesYears.indexOf(y)-1])}>◀</button>
              <span style={{fontSize:12,color:'var(--text3)'}}>{ptYear}년</span>
              <button className="cal-nav-btn" disabled={salesYears.indexOf(ptYear)>=salesYears.length-1} onClick={()=>setPtYear(y=>salesYears[salesYears.indexOf(y)+1])}>▶</button>
            </div>
          )}
          {TRAINERS.map((tr,i)=>{
            const amt = ptView==='month' ? (d.trainer[tr.name]||0) : (ptYearTotals[tr.name]||0)
            const max = ptView==='month' ? Math.max(...Object.values(d.trainer)) : Math.max(...Object.values(ptYearTotals))
            return(
            <div key={tr.name} style={{display:'flex',alignItems:'center',gap:10,padding:'7px 0',borderBottom:i<TRAINERS.length-1?'0.5px solid var(--border)':'none'}}>
              <div className={`av ${tr.av}`} style={{width:32,height:32,fontSize:11}}>{tr.short}</div>
              <div style={{flex:1}}>
                <div style={{fontSize:13,fontWeight:500,marginBottom:4}}>{tr.name}</div>
                <div className="bar-bg"><div className="bar-fill" style={{width:(max?Math.round(amt/max*100):0)+'%',background:'var(--green)'}}></div></div>
              </div>
              <div style={{textAlign:'right'}}>
                <div style={{fontSize:13,fontWeight:500,color:'var(--green)'}}>{fmtM(amt)}</div>
                <div style={{fontSize:11,color:'var(--text3)'}}>{ptView==='month' ? (()=>{const pi=ptInsenFor(tr.name,d.trainer,ptPolicy);return pi>0?'인센 +'+fmt(pi):'인센 해당없음'})() : `${ptYearKeys.length}개월 합산`}</div>
              </div>
            </div>
          )})}
        </div>
      </div>
      <div className="card">
        <div className="card-title">월별 매출 추이 <span style={{fontSize:11,color:'var(--text3)'}}>최근 {SALES_MONTH_KEYS.length}개월</span></div>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {SALES_MONTH_KEYS.map((k,i)=>({k,i})).reverse().map(({k,i})=>{const md=MONTH_SALES[k];const pct=Math.round(md.total/maxT*100);const [ky,km]=k.split('-');return(
            <div key={k} style={{display:'flex',alignItems:'center',gap:10,cursor:'pointer'}} onClick={()=>{setIdx(i);window.scrollTo({top:0,behavior:'smooth'})}}>
              <div style={{fontSize:11,color:'var(--text3)',width:52,textAlign:'right',flexShrink:0}}>{ky.slice(2)}.{km}월</div>
              <div style={{flex:1,height:22,background:'var(--surface1)',borderRadius:4,overflow:'hidden'}}>
                <div style={{height:'100%',width:pct+'%',background:i===idx?'var(--green)':'var(--blue)',borderRadius:4,display:'flex',alignItems:'center',paddingLeft:8,fontSize:10,color:'#fff',fontWeight:500}}>{pct>25?fmtM(md.total):''}</div>
              </div>
              <div style={{fontSize:11,color:'var(--text3)',width:48,textAlign:'right',flexShrink:0}}>{fmtM(md.total)}</div>
            </div>
          )})}
        </div>
      </div>
    </div>
  )
}
