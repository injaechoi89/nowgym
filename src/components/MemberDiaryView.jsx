import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { PT_MEMBERS_INIT, EXERCISES_INIT, WORKOUT_LOGS_STORE_KEY, WORKOUT_LOGS_INIT, TRAINER_FULL_NAME, TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT, WD, fmtDate } from '../data.js'
import { shareKakaoText } from '../kakaoShare.js'
import ExerciseVolumeModal from './ExerciseVolumeModal.jsx'
import ExercisePhoto from './ExercisePhoto.jsx'
import TrainerPhoto from './TrainerPhoto.jsx'

const exVolume = ex => ex.sets.reduce((a,s)=>a+(parseFloat(s.w)||0)*(parseFloat(s.r)||0),0)

// 회원이 로그인 없이, 본인 전용 링크(토큰)로 자기 PT 운동일지 전체를 볼 수 있는 공개 화면입니다.
export default function MemberDiaryView({ token }) {
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [exercises] = useSyncedState('nowgym-exercises', EXERCISES_INIT)
  const [logs] = useSyncedState(WORKOUT_LOGS_STORE_KEY, WORKOUT_LOGS_INIT)
  const [trainerProfiles] = useSyncedState(TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT)
  const [exInfo, setExInfo] = useState(null)
  const [volEx, setVolEx] = useState(null)
  const [recKk, setRecKk] = useState(null)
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
        {myLogs.length===0 && <div style={{textAlign:'center',padding:'3rem 1rem',color:'var(--text3)'}}>아직 기록된 운동일지가 없어요.</div>}
        {myLogs.map(l => (
          <div key={l.id} className="card" style={{marginBottom:12}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8,flexWrap:'wrap',gap:6}}>
              <span style={{fontSize:14,fontWeight:600}}>{fmtDate(l.date)} ({WD[l.date.getDay()]})</span>
              <span className="badge badge-g">{l.cnt}번째 · {l.int}</span>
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
          </div>
        ))}
      </div>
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
