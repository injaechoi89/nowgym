import { useSyncedState } from '../useSyncedState.js'
import { TRAINERS, TRAINER_FULL_NAME, TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT } from '../data.js'
import TrainerPhoto from './TrainerPhoto.jsx'

// 회원이 지인에게 공유할 수 있는, 로그인 없이 보는 트레이너 소개 공개 페이지입니다.
export default function TrainerProfileView({ name }) {
  const [profiles] = useSyncedState(TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT)
  const trainer = TRAINERS.find(t => t.name === name)

  if (!trainer) {
    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,textAlign:'center',background:'var(--bg)'}}>
        <div>
          <div style={{fontSize:40,marginBottom:10}}>🏋️</div>
          <div style={{fontSize:15,color:'var(--text3)',lineHeight:1.6}}>트레이너 정보를 찾을 수 없어요.</div>
        </div>
      </div>
    )
  }

  const p = profiles[name] || {}

  return (
    <div style={{minHeight:'100vh',background:'var(--bg)'}}>
      <div style={{maxWidth:480,margin:'0 auto',padding:'24px 16px 60px'}}>
        <div style={{fontSize:11,color:'var(--text3)',textAlign:'center',marginBottom:16}}>🏋️ 나우짐 · 대구 혁신도시</div>
        <div className="card" style={{textAlign:'center',marginBottom:14}}>
          <div style={{width:96,height:96,borderRadius:'50%',background:'var(--surface1)',margin:'0 auto 12px',overflow:'hidden'}}>
            <TrainerPhoto trainerName={name} style={{width:96,height:96,borderRadius:'50%',objectFit:'cover',display:'block'}}/>
          </div>
          <div style={{fontSize:18,fontWeight:600,marginBottom:4}}>{TRAINER_FULL_NAME[name]||name} 트레이너</div>
          {p.intro && <div style={{fontSize:13,color:'var(--text2)',marginBottom:10}}>{p.intro}</div>}
          {p.tags && p.tags.length>0 && (
            <div style={{display:'flex',flexWrap:'wrap',gap:6,justifyContent:'center'}}>
              {p.tags.map(tag=><span key={tag} className="badge badge-g">{tag}</span>)}
            </div>
          )}
        </div>
        {p.career && (
          <div className="card" style={{marginBottom:14}}>
            <div className="card-title">경력 · 자격증</div>
            <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.7,whiteSpace:'pre-wrap',margin:0}}>{p.career}</p>
          </div>
        )}
        {p.style && (
          <div className="card" style={{marginBottom:14}}>
            <div className="card-title">지도 스타일</div>
            <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.7,whiteSpace:'pre-wrap',margin:0}}>{p.style}</p>
          </div>
        )}
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {p.phone && <a href={`tel:${p.phone}`} className="btn btn-g" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',textAlign:'center',textDecoration:'none'}}>📞 전화로 문의하기</a>}
          {p.phone && <a href={`sms:${p.phone}`} className="btn btn-outline" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',textAlign:'center',textDecoration:'none'}}>💬 문자로 문의하기</a>}
          {p.kakaoUrl && <a href={p.kakaoUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',textAlign:'center',textDecoration:'none'}}>💬 카톡으로 문의하기</a>}
          {p.blogUrl && <a href={p.blogUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',textAlign:'center',textDecoration:'none'}}>📝 '{name}' 블로그 보기</a>}
          {p.instaUrl && <a href={p.instaUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',textAlign:'center',textDecoration:'none'}}>📷 '{name}' 인스타그램 보기</a>}
        </div>
      </div>
    </div>
  )
}
