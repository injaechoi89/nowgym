import { useSyncedState } from '../useSyncedState.js'
import { PT_MEMBERS_INIT, TRAINER_FULL_NAME, fmt, fmtDate, fmtDateShort, addWeeks } from '../data.js'

// 회원이 로그인 없이, 본인 전용 링크(토큰)로 PT 이용 계약서를 볼 수 있는 공개 화면입니다.
// contractId를 함께 전달하면(가입서 카카오 발송 등) 그 당시의 계약을 그대로 고정해서 보여주고,
// 없으면(운동일지의 "자세히" 버튼 등) 현재 진행중인 최신 계약을 보여줍니다.
export default function ContractInfoView({ token, contractId }) {
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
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

  const contracts = (member.contracts && member.contracts.length)
    ? member.contracts
    : [{id:'legacy-'+member.id, product:member.product, regType:member.regType, payMethod:member.payMethod, start:member.start, actual:member.actual, staff:member.staff, expire:member.expire, count:member.count}]
  const c = (contractId && contracts.find(x => x.id === contractId)) || contracts[contracts.length-1]
  const expire = c.expire ? new Date(c.expire) : addWeeks(c.start, c.product.weeks)
  const otherContracts = contracts.filter(x => x.id !== c.id).slice().reverse()

  return (
    <div style={{minHeight:'100vh',background:'var(--bg)'}}>
      <div style={{maxWidth:480,margin:'0 auto',padding:'24px 16px 60px'}}>
        <div className="card" style={{padding:0,overflow:'hidden'}}>
          <div style={{background:'var(--green)',padding:16}}>
            <div style={{color:'rgba(255,255,255,.8)',fontSize:12,marginBottom:4}}>🏋️ 나우짐 · 대구 혁신도시</div>
            <div style={{color:'#fff',fontSize:18,fontWeight:500,marginBottom:3}}>PT 이용 계약서</div>
            <div style={{color:'rgba(255,255,255,.8)',fontSize:12}}>{fmtDate(c.start)} 등록</div>
          </div>
          <div style={{padding:'14px 16px'}}>
            <div className="rrow"><span className="rl">성명</span><span className="rv">{member.name}</span></div>
            <div className="rrow"><span className="rl">담당 트레이너</span><span className="rv">{TRAINER_FULL_NAME[member.trainer] || member.trainer}</span></div>
            <div className="rrow"><span className="rl">PT 종류</span><span className="rv">{c.product.type==='half'?'하프PT (30분)':'일반PT (50분)'}</span></div>
            <div className="rrow"><span className="rl">상품</span><span className="rv">{c.product.name}</span></div>
            <div className="rrow"><span className="rl">PT 횟수</span><span className="rv">{c.count??c.product.count}회</span></div>
            <div className="rrow"><span className="rl">시작일</span><span className="rv">{fmtDate(c.start)}</span></div>
            <div className="rrow"><span className="rl">만료일</span><span className="rv">{fmtDate(expire)}</span></div>
            {c.extensionHistory?.length>0 && (
              <div style={{fontSize:11,color:'var(--text3)',margin:'2px 0 8px',lineHeight:1.6}}>
                {c.extensionHistory.map((h,i)=>(
                  <div key={i}>🌴 트레이너의 휴가({fmtDateShort(h.date)})로 수업이 {h.days}일 연장됐어요.</div>
                ))}
              </div>
            )}
            <div className="rrow"><span className="rl">등록 구분</span><span className="rv">{c.regType}</span></div>
            <div className="rrow"><span className="rl">결제 방법</span><span className="rv">{c.payMethod}</span></div>
            <div className="rrow"><span className="rl">정가</span><span className="rv">{fmt(c.product.price)}</span></div>
            {c.product.price-c.actual>0 && <div className="rrow"><span className="rl">할인</span><span className="rv">-{fmt(c.product.price-c.actual)}</span></div>}
            <div style={{background:'var(--green-light)',borderRadius:'var(--radius)',padding:'10px 14px',display:'flex',justifyContent:'space-between',marginTop:10}}>
              <span style={{fontSize:14,color:'var(--green-dark)'}}>실결제액</span>
              <span style={{fontSize:20,fontWeight:500,color:'var(--green)'}}>{fmt(c.actual)}</span>
            </div>
          </div>
        </div>
        {otherContracts.length > 0 && (
          <div style={{marginTop:14}}>
            <div style={{fontSize:12,color:'var(--text3)',marginBottom:8,paddingLeft:2}}>이전 계약 이력</div>
            {otherContracts.map(oc => {
              const ocExpire = oc.expire ? new Date(oc.expire) : addWeeks(oc.start, oc.product.weeks)
              return (
                <div key={oc.id} className="card" style={{marginBottom:8,opacity:.85}}>
                  <div className="rrow"><span className="rl">상품</span><span className="rv">{oc.product.name}</span></div>
                  <div className="rrow"><span className="rl">기간</span><span className="rv">{fmtDate(oc.start)} ~ {fmtDate(ocExpire)}</span></div>
                  {oc.extensionHistory?.length>0 && (
                    <div style={{fontSize:11,color:'var(--text3)',margin:'2px 0 6px',lineHeight:1.6}}>
                      {oc.extensionHistory.map((h,i)=>(
                        <div key={i}>🌴 트레이너의 휴가({fmtDateShort(h.date)})로 수업이 {h.days}일 연장됐어요.</div>
                      ))}
                    </div>
                  )}
                  <div className="rrow"><span className="rl">등록 구분</span><span className="rv">{oc.regType}</span></div>
                  <div className="rrow"><span className="rl">결제액</span><span className="rv">{fmt(oc.actual)}</span></div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
