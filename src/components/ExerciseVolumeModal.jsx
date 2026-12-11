import {useState} from 'react'

const exVolume = ex => ex.sets.reduce((a,s)=>a+(parseFloat(s.w)||0)*(parseFloat(s.r)||0),0)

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

// 특정 운동 종목 하나의 볼륨(무게×횟수 합) 추이를 보여주는 팝업입니다. 트레이너용 PT 운동일지
// 상세 화면과, 회원이 토큰 링크로 보는 공개 화면(MemberDiaryView) 양쪽에서 똑같이 씁니다.
// 단일 계열이라 범례는 두지 않고(skill 규칙: 단일 계열은 범례 불필요), 제목이 무엇을 그렸는지
// 말해줍니다.
export default function ExerciseVolumeModal({exerciseName, logs, onClose}) {
  const [hover, setHover] = useState(null)
  const [showTable, setShowTable] = useState(false)
  const color = '#2a78d6'

  const pointsByDate = {}
  logs.slice().sort((a,b)=>a.date-b.date).forEach(l => {
    l.exs.forEach(e => {
      if (e.name !== exerciseName) return
      const t = l.date.getTime()
      pointsByDate[t] = (pointsByDate[t]||0) + exVolume(e)
    })
  })
  const points = Object.entries(pointsByDate).map(([t,volume])=>({date:new Date(+t), volume})).sort((a,b)=>a.date-b.date)

  const xMin = points.length ? points[0].date.getTime() : Date.now()
  const xMax = points.length ? points[points.length-1].date.getTime() : Date.now()+86400000
  const xSpan = (xMax-xMin) || 86400000
  const maxVol = Math.max(0, ...points.map(p=>p.volume))
  const yTicks = buildYTicks(maxVol)
  const yMax = yTicks[yTicks.length-1] || 10

  const W=460, H=190, padL=48, padR=12, padT=10, padB=26
  const innerW = W-padL-padR, innerH = H-padT-padB
  const px = t => padL + (t-xMin)/xSpan*innerW
  const py = v => padT + innerH - (v/yMax)*innerH

  const distinctDates = points.map(p=>p.date.getTime())
  const xTickTimes = distinctDates.length<=6 ? distinctDates : [0,0.25,0.5,0.75,1].map(f=>distinctDates[Math.round(f*(distinctDates.length-1))])
  const fmtShort = t => { const d=new Date(t); return `${d.getMonth()+1}/${d.getDate()}` }
  const d = points.map((p,i)=>`${i===0?'M':'L'}${px(p.date.getTime())},${py(p.volume)}`).join(' ')

  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{width:480}}>
        <div className="modal-title">📈 {exerciseName} 볼륨 추이</div>
        <div style={{fontSize:11,color:'var(--text3)',marginBottom:12}}>무게×횟수 합 · 총 {points.length}회 기록</div>
        {points.length===0 ? (
          <div style={{textAlign:'center',padding:'1.5rem',color:'var(--text3)',fontSize:12}}>이 종목의 기록이 아직 없어요.</div>
        ) : (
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
                    {points.slice().reverse().map(p=>(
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
                {points.map((p,i)=>(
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
        )}
        <button className="btn btn-g" style={{width:'100%',marginTop:14}} onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}
