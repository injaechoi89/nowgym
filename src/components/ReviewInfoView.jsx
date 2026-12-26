import { useSyncedState } from '../useSyncedState.js'
import { PT_MEMBERS_INIT, REVIEW_SETTINGS_STORE_KEY, REVIEW_SETTINGS_INIT } from '../data.js'

// PT 만료 임박 리뷰 요청 알림톡의 "자세히 보기" 버튼이 연결되는 공개 랜딩 페이지입니다.
// 알림톡 본문 자체는 정보성으로 유지하고, 회원이 직접 눌러서 들어온 이 페이지에서만
// 리뷰 작성 혜택과 네이버플레이스 리뷰 링크를 안내합니다.
export default function ReviewInfoView({ token }) {
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [settings] = useSyncedState(REVIEW_SETTINGS_STORE_KEY, REVIEW_SETTINGS_INIT)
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

  return (
    <div style={{minHeight:'100vh',background:'var(--bg)'}}>
      <div style={{maxWidth:480,margin:'0 auto',padding:'24px 16px 60px'}}>
        <div style={{fontSize:11,color:'var(--text3)',textAlign:'center',marginBottom:16}}>🏋️ 나우짐 · 대구 혁신도시</div>
        <div className="card" style={{textAlign:'center',marginBottom:14}}>
          <div style={{fontSize:28,marginBottom:8}}>⭐</div>
          <div style={{fontSize:16,fontWeight:600,marginBottom:10}}>{member.name}님, 그동안 수고 많으셨어요!</div>
          <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.7,whiteSpace:'pre-wrap',margin:0}}>{settings.benefitText}</p>
        </div>
        {settings.naverUrl ? (
          <a href={settings.naverUrl} target="_blank" rel="noreferrer" className="btn btn-g" style={{display:'block',width:'100%',padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',textAlign:'center',textDecoration:'none',boxSizing:'border-box'}}>📝 네이버플레이스 리뷰 작성하러 가기</a>
        ) : (
          <div className="empty-state">리뷰 링크가 아직 설정되지 않았어요.</div>
        )}
      </div>
    </div>
  )
}
