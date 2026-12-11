import {useState} from 'react'

function niceStep(roughStep) {
  if (roughStep <= 0) return 1
  const exp = Math.floor(Math.log10(roughStep))
  const base = Math.pow(10, exp)
  const n = roughStep / base
  const niceN = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return niceN * base
}
function buildYTicks(maxVal) {
  if (maxVal <= 0) return [0, 10]
  const step = niceStep(maxVal / 4)
  const ticks = [0]
  while (ticks[ticks.length - 1] < maxVal - step * 0.001) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

// 하나의 계열(날짜별 {date, volume} 점들)을 꺾은선 그래프로 그리는 공용 컴포넌트입니다.
// 단일 계열이라 범례는 두지 않고(skill 규칙: 단일 계열은 범례 불필요), 점마다 호버하면
// 날짜·정확한 값을 보여주는 말풍선이 뜨고, "표로 보기"로 같은 데이터를 표로도 볼 수 있습니다.
export default function SingleSeriesLineChart({points, color='#2a78d6', emptyText='기록이 없어요.', width=600, height=190}) {
  const [hover, setHover] = useState(null)
  const [showTable, setShowTable] = useState(false)

  if (!points.length) {
    return <div style={{textAlign:'center',padding:'1.5rem',color:'var(--text3)',fontSize:12}}>{emptyText}</div>
  }

  const sorted = points.slice().sort((a,b)=>a.date-b.date)
  const xMin = sorted[0].date.getTime()
  const xMax = sorted[sorted.length-1].date.getTime()
  const xSpan = (xMax-xMin) || 86400000
  const maxVol = Math.max(0, ...sorted.map(p=>p.volume))
  const yTicks = buildYTicks(maxVol)
  const yMax = yTicks[yTicks.length-1] || 10

  const W=width, H=height, padL=48, padR=12, padT=10, padB=26
  const innerW = W-padL-padR, innerH = H-padT-padB
  const px = t => padL + (t-xMin)/xSpan*innerW
  const py = v => padT + innerH - (v/yMax)*innerH

  const distinctDates = sorted.map(p=>p.date.getTime())
  const xTickTimes = distinctDates.length<=6 ? distinctDates : [0,0.25,0.5,0.75,1].map(f=>distinctDates[Math.round(f*(distinctDates.length-1))])
  const fmtShort = t => { const d=new Date(t); return `${d.getMonth()+1}/${d.getDate()}` }
  const d = sorted.map((p,i)=>`${i===0?'M':'L'}${px(p.date.getTime())},${py(p.volume)}`).join(' ')

  return (
    <>
      <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:11,marginBottom:10}} onClick={()=>setShowTable(s=>!s)}>{showTable?'📈 그래프로 보기':'📋 표로 보기'}</button>
      {showTable ? (
        <div style={{overflowX:'auto',maxHeight:260,overflowY:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:12,minWidth:220}}>
            <thead>
              <tr style={{borderBottom:'1px solid var(--border-strong)'}}>
                <th style={{textAlign:'left',padding:'6px 8px',color:'var(--text3)',fontWeight:500,fontSize:11}}>날짜</th>
                <th style={{textAlign:'right',padding:'6px 8px',color:'var(--text3)',fontWeight:500,fontSize:11}}>볼륨</th>
              </tr>
            </thead>
            <tbody>
              {sorted.slice().reverse().map(p=>(
                <tr key={p.date.getTime()} style={{borderBottom:'0.5px solid var(--border)'}}>
                  <td style={{padding:'6px 8px',color:'var(--text2)'}}>{fmtShort(p.date.getTime())}</td>
                  <td style={{padding:'6px 8px',textAlign:'right',color:'var(--text)',fontWeight:500}}>{Math.round(p.volume).toLocaleString()}kg</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} style={{overflow:'visible'}}>
          {yTicks.map(t=>(
            <g key={t}>
              <line x1={padL} x2={W-padR} y1={py(t)} y2={py(t)} stroke="var(--border)" strokeWidth={1}/>
              <text x={padL-6} y={py(t)+3} textAnchor="end" fontSize={9} fill="var(--text3)">{t.toLocaleString()}</text>
            </g>
          ))}
          <line x1={padL} x2={W-padR} y1={padT+innerH} y2={padT+innerH} stroke="var(--border-strong)" strokeWidth={1}/>
          {xTickTimes.map(t=>(
            <text key={t} x={px(t)} y={H-8} textAnchor="middle" fontSize={9} fill="var(--text3)">{fmtShort(t)}</text>
          ))}
          <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
          {sorted.map((p,i)=>(
            <g key={i}
              onMouseEnter={()=>setHover({x:px(p.date.getTime()),y:py(p.volume),date:p.date,volume:p.volume})}
              onMouseLeave={()=>setHover(h=>h&&h.date===p.date?null:h)}
              style={{cursor:'pointer'}}>
              <circle cx={px(p.date.getTime())} cy={py(p.volume)} r={4} fill={color} stroke="var(--surface)" strokeWidth={2}/>
              <circle cx={px(p.date.getTime())} cy={py(p.volume)} r={12} fill="transparent"/>
            </g>
          ))}
          {hover && (()=>{
            const text = `${hover.date.getMonth()+1}/${hover.date.getDate()} · ${Math.round(hover.volume).toLocaleString()}kg`
            const boxW = text.length*5.8+16, boxH = 22
            let bx = hover.x-boxW/2; bx = Math.max(padL, Math.min(W-padR-boxW, bx))
            let by = hover.y-boxH-10; if (by<0) by = hover.y+10
            return (
              <g pointerEvents="none">
                <rect x={bx} y={by} width={boxW} height={boxH} rx={6} fill="var(--surface)" stroke="var(--border-strong)" strokeWidth={1}/>
                <text x={bx+8} y={by+15} fontSize={11} fontWeight={600} fill="var(--text)">{text}</text>
              </g>
            )
          })()}
        </svg>
      )}
    </>
  )
}
