import SingleSeriesLineChart from './SingleSeriesLineChart.jsx'

const exVolume = ex => ex.sets.reduce((a,s)=>a+(parseFloat(s.w)||0)*(parseFloat(s.r)||0),0)

// 특정 운동 종목 하나의 볼륨(무게×횟수 합) 추이를 보여주는 팝업입니다. 트레이너용 PT 운동일지
// 상세 화면과, 회원이 토큰 링크로 보는 공개 화면(MemberDiaryView) 양쪽에서 똑같이 씁니다.
export default function ExerciseVolumeModal({exerciseName, logs, onClose}) {
  const pointsByDate = {}
  logs.slice().sort((a,b)=>a.date-b.date).forEach(l => {
    l.exs.forEach(e => {
      if (e.name !== exerciseName) return
      const t = l.date.getTime()
      pointsByDate[t] = (pointsByDate[t]||0) + exVolume(e)
    })
  })
  const points = Object.entries(pointsByDate).map(([t,volume])=>({date:new Date(+t), volume})).sort((a,b)=>a.date-b.date)

  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{width:480}}>
        <div className="modal-title">📈 {exerciseName} 볼륨 추이</div>
        <div style={{fontSize:11,color:'var(--text3)',marginBottom:12}}>무게×횟수 합 · 총 {points.length}회 기록</div>
        <SingleSeriesLineChart points={points} emptyText="이 종목의 기록이 아직 없어요." width={460}/>
        <button className="btn btn-g" style={{width:'100%',marginTop:14}} onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}
