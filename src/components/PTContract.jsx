import {useState, useEffect} from 'react'
import {useSyncedState} from '../useSyncedState.js'
import {TODAY,TRAINERS,PRODUCTS_INIT,PT_MEMBERS_INIT,PT_DATA,WD,fmt,fmtDate,fmtDateShort,toDateInput,addWeeks,genToken,TRAINER_FULL_NAME} from '../data.js'
import {shareKakaoText} from '../kakaoShare.js'
export default function PTContract({role, myTrainer, contractJump, onContractJumpHandled, contractPrefill, onContractPrefillHandled}) {
  const isOwner = role==='원장님'
  const [members,setMembers]=useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [, setPtData]=useSyncedState('nowgym-pt-schedule', PT_DATA)
  useEffect(()=>{
    if(members.some(m=>!m.token)) setMembers(list=>list.map(m=>m.token?m:{...m,token:genToken()}))
  }, [members])
  const [products]=useSyncedState('nowgym-pt-products', PRODUCTS_INIT)
  const [view,setView]=useState('list')
  const [cur,setCur]=useState(null)
  const [renewMode,setRenewMode]=useState(false)
  const [editContractId,setEditContractId]=useState(null)
  const parseDateInput=s=>{const p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2])}
  const defaultsFor=(startStr,prod)=>({expire:toDateInput(addWeeks(parseDateInput(startStr),prod.weeks)),count:prod.count})
  const [form,setForm]=useState({name:'',phone:'',birth:'',gender:'남',trainer:'인재',goal:'',regType:'신규',payMethod:'카드',start:toDateInput(TODAY),actual:'',staff:'인재',productId:'f10',expire:toDateInput(addWeeks(TODAY,PRODUCTS_INIT.find(p=>p.id==='f10').weeks)),count:PRODUCTS_INIT.find(p=>p.id==='f10').count,remaining:PRODUCTS_INIT.find(p=>p.id==='f10').count})
  const [surveyAnswers,setSurveyAnswers]=useState(null)
  const [kkModal,setKkModal]=useState(null)
  const [search,setSearch]=useState('')
  const selProd=products.find(p=>p.id===form.productId)||products[3]||products[0]
  const actual=parseInt(form.actual)||selProd.price
  const discount=selProd.price-actual
  const roleMembers = isOwner ? members : members.filter(m=>m.trainer===myTrainer)
  const searchQ = search.trim().toLowerCase()
  const searchDigits = search.replace(/\D/g,'')
  const visibleMembers = !searchQ ? roleMembers : roleMembers.filter(m=>
    m.name.toLowerCase().includes(searchQ) || (searchDigits && (m.phone||'').replace(/\D/g,'').includes(searchDigits))
  )
  const contractsOf = m => (m.contracts && m.contracts.length) ? m.contracts : [{id:'legacy-'+m.id,product:m.product,regType:m.regType,payMethod:m.payMethod,start:m.start,actual:m.actual,staff:m.staff}]
  const openNew=()=>{
    const start=toDateInput(TODAY)
    const prod=products.find(p=>p.id==='f10')||products[3]||products[0]
    setForm({name:'',phone:'',birth:'',gender:'남',trainer:isOwner?'인재':myTrainer,goal:'',regType:'신규',source:'센터배정',payMethod:'카드',start,actual:'',staff:isOwner?'인재':myTrainer,productId:prod.id,...defaultsFor(start,prod),remaining:prod.count})
    setCur(null);setRenewMode(false);setEditContractId(null);setSurveyAnswers(null);setView('form')
  }
  const openRenew=m=>{
    const start=toDateInput(TODAY)
    setForm({name:m.name,phone:m.phone,birth:m.birth,gender:m.gender,trainer:m.trainer,goal:m.goal||'',regType:'재등록',source:'',payMethod:m.payMethod,start,actual:'',staff:m.staff,productId:m.product.id,...defaultsFor(start,m.product),remaining:m.product.count})
    setCur(m);setRenewMode(true);setEditContractId(null);setSurveyAnswers(null);setView('form')
  }
  const openEditContract=(m,c)=>{
    const start=toDateInput(c.start)
    const cTotal=c.count??c.product.count
    setForm({name:m.name,phone:m.phone,birth:m.birth,gender:m.gender,trainer:m.trainer,goal:m.goal||'',regType:c.regType,source:c.source||'센터배정',payMethod:c.payMethod,start,actual:c.actual,staff:c.staff,productId:c.product.id,
      expire:c.expire?toDateInput(c.expire):toDateInput(addWeeks(c.start,c.product.weeks)),
      count:cTotal,remaining:Math.max(0,cTotal-(c.startOffset||0)),extensionHistory:c.extensionHistory||[]})
    setCur(m);setRenewMode(false);setEditContractId(c.id);setSurveyAnswers(null);setView('form')
  }
  useEffect(()=>{
    if(contractJump==null)return
    const m=members.find(x=>x.id===contractJump)
    if(m){
      const curContracts=contractsOf(m)
      openEditContract(m,curContracts[curContracts.length-1])
    }
    onContractJumpHandled&&onContractJumpHandled()
  }, [contractJump, members])
  useEffect(()=>{
    if(!contractPrefill)return
    const start=toDateInput(TODAY)
    const prod=products.find(p=>p.id==='f10')||products[3]||products[0]
    const trainer=contractPrefill.trainer||(isOwner?'인재':myTrainer)
    setForm({name:contractPrefill.name||'',phone:contractPrefill.phone||'',birth:'',gender:'남',trainer,goal:contractPrefill.goal||'',regType:'신규',source:'센터배정',payMethod:'카드',start,actual:'',staff:trainer,productId:prod.id,...defaultsFor(start,prod),remaining:prod.count})
    setCur(null);setRenewMode(false);setEditContractId(null);setSurveyAnswers(contractPrefill.answers&&contractPrefill.answers.length?contractPrefill.answers:null);setView('form')
    onContractPrefillHandled&&onContractPrefillHandled()
  }, [contractPrefill])
  const notifyNewMember=(name,trainer,regType)=>{
    fetch('/api/notify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'new-member',name,trainer,regType})}).catch(()=>{})
  }
  const saveForm=()=>{
    const p=form.start.split('-'); const sd=new Date(+p[0],+p[1]-1,+p[2])
    const ep=form.expire.split('-'); const expireDate=new Date(+ep[0],+ep[1]-1,+ep[2])
    const countVal=parseInt(form.count)||selProd.count
    const remainingVal=form.remaining===''||form.remaining==null?countVal:parseInt(form.remaining)
    const offsetVal=Math.max(0,countVal-remainingVal)
    const sourceVal=form.regType==='신규'?(form.source||'센터배정'):null
    if(cur&&renewMode){
      // 재등록 시점에 이 회원의 스케줄에 이미 잡혀있는 모든 예약(시작일/종료일과 무관하게)은
      // 전부 "이전 계약"으로 확정 처리합니다. 선생님들이 재등록할 때 시작일을 정확히 챙기지
      // 않는 경우가 많은데, 실제 수업은 순차적으로 진행되므로 이전 회차가 전부 끝난 뒤에만
      // 새 회차가 시작되도록 하기 위함입니다 — 이후 새로 잡는 예약부터 새 계약으로 집계됩니다.
      const prevContractId = (cur.contracts && cur.contracts.length) ? cur.contracts[cur.contracts.length-1].id : null
      const newContract={id:'c'+Date.now(),product:selProd,regType:form.regType,source:sourceVal,payMethod:form.payMethod,start:sd,actual,staff:form.staff,expire:expireDate,count:countVal,startOffset:offsetVal}
      const nm={...cur,name:form.name||cur.name,phone:form.phone||cur.phone,birth:form.birth,gender:form.gender,trainer:form.trainer,goal:form.goal,product:selProd,regType:form.regType,payMethod:form.payMethod,start:sd,actual,staff:form.staff,expire:expireDate,count:countVal,contracts:[...(cur.contracts||[]),newContract]}
      setMembers(ms=>ms.map(m=>m.id===cur.id?nm:m))
      if(prevContractId){
        setPtData(pd=>{
          const list=pd[cur.trainer]||[]
          const updated=list.map(p=>(p.m===cur.name && !p.contractId) ? {...p,contractId:prevContractId} : p)
          return {...pd,[cur.trainer]:updated}
        })
      }
      notifyNewMember(nm.name,nm.trainer,form.regType)
      setRenewMode(false); setView('preview'); setCur(nm)
      return
    }
    if(cur&&editContractId){
      const curContracts=contractsOf(cur)
      const isLatest=curContracts[curContracts.length-1].id===editContractId
      const contracts=curContracts.map(c=>c.id===editContractId?{...c,product:selProd,regType:form.regType,source:sourceVal,payMethod:form.payMethod,start:sd,actual,staff:form.staff,expire:expireDate,count:countVal,startOffset:offsetVal}:c)
      const nm={...cur,name:form.name||cur.name,phone:form.phone||cur.phone,birth:form.birth,gender:form.gender,trainer:form.trainer,goal:form.goal,contracts,...(isLatest?{product:selProd,regType:form.regType,payMethod:form.payMethod,start:sd,actual,staff:form.staff,expire:expireDate,count:countVal}:{})}
      setMembers(ms=>ms.map(m=>m.id===cur.id?nm:m))
      setEditContractId(null); setView('preview'); setCur(nm)
      return
    }
    const newContract={id:'c'+Date.now(),product:selProd,regType:form.regType,source:sourceVal,payMethod:form.payMethod,start:sd,actual,staff:form.staff,expire:expireDate,count:countVal,startOffset:offsetVal}
    const nm={id:Date.now(),name:form.name||'홍길동',phone:form.phone||'010-0000-0000',birth:form.birth,gender:form.gender,trainer:form.trainer,goal:form.goal,product:selProd,regType:form.regType,payMethod:form.payMethod,start:sd,actual,staff:form.staff,expire:expireDate,count:countVal,contracts:[newContract],token:genToken()}
    setMembers(ms=>[...ms,nm])
    notifyNewMember(nm.name,nm.trainer,form.regType)
    setView('preview'); setCur(nm)
  }
  const openKk=()=>{
    if(!cur)return
    const expire=cur.expire?new Date(cur.expire):addWeeks(cur.start,cur.product.weeks)
    // 발송 시점의 계약을 그대로 고정해서 보여줘야 하므로(나중에 재등록해도 이 링크는 안 바뀌도록)
    // 현재 최신 계약의 id를 cid로 같이 담습니다.
    const latestContract = cur.contracts && cur.contracts.length ? cur.contracts[cur.contracts.length-1] : null
    const linkUrl = cur.token ? `${window.location.origin}${window.location.pathname}?member=${cur.token}&page=contract${latestContract?`&cid=${latestContract.id}`:''}` : ''
    const linkLine = linkUrl ? `\n\n📋 자세히 보기\n${linkUrl}` : ''
    const msg=`[🏋️ 나우짐 PT 이용 계약서]\n\n안녕하세요 ${cur.name}님!\n나우짐에 등록해 주셔서 감사합니다 😊\n\n────────────\n🏋️ 담당: ${TRAINER_FULL_NAME[cur.trainer]||cur.trainer} 트레이너\n📋 ${cur.product.name} (${cur.product.weeks}주 과정)\n📅 ${fmtDate(cur.start)} ~ ${fmtDate(expire)}\n💳 ${cur.payMethod} · ${cur.regType}\n💰 결제: ${fmt(cur.actual)}${cur.actual<cur.product.price?' ('+fmt(cur.product.price-cur.actual)+' 할인)':''}\n────────────${linkLine}\n\n회원님의 건강한 라이프 스타일을 응원할게요!💪🏻\n나우짐 📞 053-965-0513`
    const shortText = `${cur.name}님 ${cur.product.name} 등록이 완료됐어요`
    setKkModal({msg,name:cur.name,linkUrl,shortText})
  }
  const sendKakaoContract=()=>{
    if(!kkModal.linkUrl){alert('회원 링크가 아직 준비되지 않았어요. 잠시 후 다시 시도해주세요.');return}
    try{ shareKakaoText({text:kkModal.shortText,linkUrl:kkModal.linkUrl,buttonTitle:'자세히 보기'}) }
    catch(err){ alert(err.message||'카카오톡 공유를 시작하지 못했어요.') }
  }
  const copyKkMsg=()=>{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(kkModal.msg).then(
        ()=>alert('전체 내용이 복사되었어요.'),
        ()=>window.prompt('아래 내용을 복사해주세요', kkModal.msg)
      )
    } else {
      window.prompt('아래 내용을 복사해주세요', kkModal.msg)
    }
  }
  const deleteMember=m=>{
    if(!window.confirm(`${m.name}님을 삭제할까요? 계약서를 포함한 모든 정보가 삭제되며 되돌릴 수 없어요.`))return
    setMembers(ms=>ms.filter(x=>x.id!==m.id))
    if(cur&&cur.id===m.id){setCur(null);setView('list')}
  }
  const deleteContract=(m,contractId)=>{
    const curContracts=contractsOf(m)
    if(curContracts.length<=1){alert('마지막 남은 계약서는 삭제할 수 없어요. 회원을 통째로 삭제하려면 회원 삭제를 이용해주세요.');return}
    if(!window.confirm('이 계약서를 삭제할까요? 되돌릴 수 없어요.'))return
    const remaining=curContracts.filter(c=>c.id!==contractId)
    const latest=remaining[remaining.length-1]
    const nm={...m,contracts:remaining,product:latest.product,regType:latest.regType,payMethod:latest.payMethod,start:latest.start,actual:latest.actual,staff:latest.staff}
    setMembers(ms=>ms.map(x=>x.id===m.id?nm:x))
    setCur(nm)
  }
  const copyDiaryLink=m=>{
    if(!m.token){alert('링크를 준비 중이에요. 잠시 후 다시 시도해주세요.');return}
    const url=`${window.location.origin}${window.location.pathname}?member=${m.token}`
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(
        ()=>alert('운동일지 링크가 복사되었어요. 회원님께 전달해주세요.'),
        ()=>window.prompt('아래 링크를 복사해주세요', url)
      )
    } else {
      window.prompt('아래 링크를 복사해주세요', url)
    }
  }
  const trI=['정우','준혁','건호','인재']
  return (
    <div>
      {view==='list'&&(
        <div>
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            <input
              type="text"
              value={search}
              onChange={e=>setSearch(e.target.value)}
              placeholder="🔍 이름 또는 전화번호로 검색"
              style={{flex:1,minWidth:0}}
            />
            <button className="btn btn-g" style={{flexShrink:0}} onClick={openNew}>+ 신규 등록</button>
          </div>
          {visibleMembers.length===0&&<div className="empty-state">{searchQ?'검색 결과가 없어요.':'등록된 회원이 없어요.'}</div>}
          <div className="grid-2">
            {visibleMembers.map(m=>{
              const expire=m.expire?new Date(m.expire):addWeeks(m.start,m.product.weeks)
              const avC=['av0','av1','av2','av3'][trI.indexOf(m.trainer)]||'av3'
              return (
                <div key={m.id} className="card" style={{cursor:'pointer'}} onClick={()=>{setCur(m);setView('preview')}}>
                  <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div className={`av ${avC}`} style={{width:40,height:40,fontSize:13}}>{m.name.slice(0,2)}</div>
                    <div style={{flex:1}}>
                      <div style={{fontSize:15,fontWeight:500}}>{m.name}</div>
                      <div style={{fontSize:12,color:'var(--text3)'}}>{m.trainer} · {m.product.name}</div>
                    </div>
                    <span className={`badge ${m.regType==='신규'?'badge-g':'badge-b'}`}>{m.regType}</span>
                    <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={e=>{e.stopPropagation();deleteMember(m)}}>삭제</button>
                  </div>
                  <div className="rrow"><span className="rl">시작일</span><span className="rv">{fmtDate(m.start)}</span></div>
                  <div className="rrow"><span className="rl">만료일</span><span className="rv">{fmtDate(expire)}</span></div>
                  <div className="rrow"><span className="rl">결제금액</span><span className="rv g">{fmt(m.actual)}</span></div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {view==='form'&&(
        <div className="grid-2">
          <div>
            {renewMode&&<div className="card" style={{marginBottom:12,background:'var(--green-light)',color:'var(--green-dark)',fontSize:13,fontWeight:500}}>🔄 {cur.name}님 재등록 · 새 계약 추가</div>}
            {editContractId&&<div className="card" style={{marginBottom:12,background:'var(--surface1)',color:'var(--text2)',fontSize:13,fontWeight:500}}>✏️ {cur.name}님 계약 정보 수정</div>}
            {surveyAnswers&&surveyAnswers.length>0&&(
              <details className="card" style={{marginBottom:12}}>
                <summary className="dd-summary" style={{fontWeight:500,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                  <span>📋 상담 설문 내용 보기 ({surveyAnswers.length}개 문항)</span>
                  <span className="dd-arrow" style={{fontSize:12,color:'var(--text3)',transition:'transform .15s',flexShrink:0}}>▶</span>
                </summary>
                <div style={{marginTop:10}}>
                  {surveyAnswers.map((a,i)=>(
                    <div key={i} style={{padding:'6px 0',borderTop:i>0?'0.5px solid var(--border)':'none'}}>
                      <div style={{fontSize:12,color:'var(--text3)',marginBottom:2}}>{a.label}</div>
                      <div style={{fontSize:13,color:'var(--text)'}}>{a.value||'—'}</div>
                    </div>
                  ))}
                </div>
              </details>
            )}
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontWeight:500,marginBottom:12}}>회원 정보</div>
              {[['이름','name','text','홍길동'],['연락처','phone','text','010-0000-0000'],['생년월일','birth','text','990101']].map(([l,k,t,ph])=>(
                <div className="rrow" key={k}><span className="rl">{l}</span><input type={t} value={form[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} placeholder={ph} style={{border:'none',background:'transparent',textAlign:'right',color:'var(--text)',fontSize:13,outline:'none'}}/></div>
              ))}
              <div className="rrow"><span className="rl">성별</span><select value={form.gender} onChange={e=>setForm(f=>({...f,gender:e.target.value}))} style={{border:'none',background:'transparent',textAlign:'right',fontSize:13}}><option value="남">남</option><option value="여">여</option></select></div>
              <div className="rrow"><span className="rl">담당 트레이너</span><select value={form.trainer} disabled={!isOwner} onChange={e=>setForm(f=>({...f,trainer:e.target.value}))} style={{border:'none',background:'transparent',textAlign:'right',fontSize:13}}>{(isOwner?TRAINERS:TRAINERS.filter(t=>t.name===myTrainer)).map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</select></div>
              <div className="rrow"><span className="rl">운동목적</span><input type="text" value={form.goal} onChange={e=>setForm(f=>({...f,goal:e.target.value}))} placeholder="예: 체지방 감량, 근력 강화" style={{border:'none',background:'transparent',textAlign:'right',color:'var(--text)',fontSize:13,outline:'none'}}/></div>
            </div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontWeight:500,marginBottom:12}}>결제 정보</div>
              <div className="rrow"><span className="rl">등록 구분</span><select value={form.regType} onChange={e=>setForm(f=>({...f,regType:e.target.value}))} style={{border:'none',background:'transparent',fontSize:13}}><option value="신규">신규</option><option value="재등록">재등록</option></select></div>
              {form.regType==='신규' && (
                <div className="rrow"><span className="rl">유입 경로</span><select value={form.source||'센터배정'} onChange={e=>setForm(f=>({...f,source:e.target.value}))} style={{border:'none',background:'transparent',fontSize:13}}><option value="센터배정">센터 배정</option><option value="소개">소개</option></select></div>
              )}
              <div className="rrow"><span className="rl">결제 방법</span><select value={form.payMethod} onChange={e=>setForm(f=>({...f,payMethod:e.target.value}))} style={{border:'none',background:'transparent',fontSize:13}}><option>카드</option><option>계좌이체</option><option>현금</option><option>키오스크</option></select></div>
              <div className="rrow"><span className="rl">시작일</span><input type="date" value={form.start} onChange={e=>{const start=e.target.value;setForm(f=>({...f,start,...defaultsFor(start,selProd)}))}} style={{border:'none',background:'transparent',fontSize:13}}/></div>
              <div className="rrow"><span className="rl">실결제액</span><input type="number" value={form.actual} onChange={e=>setForm(f=>({...f,actual:e.target.value}))} placeholder={selProd.price} style={{border:'none',background:'transparent',textAlign:'right',fontSize:13,outline:'none'}}/></div>
            </div>
          </div>
          <div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontWeight:500,marginBottom:12}}>PT 상품 선택</div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:8}}>
                {products.map(p=>(
                  <button key={p.id} style={{border:'1.5px solid '+(form.productId===p.id?'var(--green)':'var(--border)'),borderRadius:10,padding:'10px 8px',background:form.productId===p.id?'var(--green-light)':'transparent',cursor:'pointer',textAlign:'left'}} onClick={()=>{setForm(f=>({...f,productId:p.id,actual:'',...defaultsFor(f.start,p),remaining:p.count}))}}>
                    <span style={{fontSize:10,padding:'2px 7px',borderRadius:8,background:p.type==='half'?'#FBEAF0':'#E6F1FB',color:p.type==='half'?'#712B13':'#042C53',display:'inline-block',marginBottom:4}}>{p.type==='half'?'하프 30분':'일반 50분'}</span>
                    <div style={{fontSize:13,fontWeight:500,marginBottom:2}}>{p.name}</div>
                    <div style={{fontSize:11,color:'var(--text3)',marginBottom:4}}>{p.weeks}주 과정</div>
                    <div style={{fontSize:14,fontWeight:500,color:'var(--green)'}}>{fmt(p.price)}</div>
                  </button>
                ))}
              </div>
              <div style={{fontSize:11,color:'var(--text3)',margin:'12px 0 6px'}}>필요하면 아래 값을 직접 조정할 수 있어요 (기본값: 선택 상품 기준 자동 계산)</div>
              <div className="rrow"><span className="rl">만료일</span><input type="date" value={form.expire} onChange={e=>setForm(f=>({...f,expire:e.target.value}))} style={{border:'none',background:'transparent',fontSize:13}}/></div>
              {form.extensionHistory?.length>0 && (
                <div style={{fontSize:11,color:'var(--text3)',margin:'2px 0 6px',lineHeight:1.6}}>
                  {form.extensionHistory.map((h,i)=>(
                    <div key={i}>🌴 {fmtDate(h.extendedAt)}에 {h.trainer} 트레이너의 휴가 신청으로 {h.days}일 연장됨 ({fmtDateShort(h.date)} 수업)</div>
                  ))}
                </div>
              )}
              <div className="rrow"><span className="rl">PT 총 횟수</span><input type="number" value={form.count} onChange={e=>setForm(f=>({...f,count:e.target.value}))} style={{border:'none',background:'transparent',textAlign:'right',fontSize:13,outline:'none'}}/></div>
              <div className="rrow"><span className="rl">PT 남은 횟수</span><input type="number" value={form.remaining} onChange={e=>setForm(f=>({...f,remaining:e.target.value}))} style={{border:'none',background:'transparent',textAlign:'right',fontSize:13,outline:'none'}}/></div>
              <div style={{fontSize:11,color:'var(--text3)',marginTop:4}}>다른 곳에서 이미 진행해서 총 횟수보다 남은 횟수가 적다면, 남은 횟수만 줄여서 적어주세요. 스케줄에 그 다음 회차부터 이어서 표시돼요.</div>
            </div>
            <div style={{display:'flex',gap:8}}>
              <button className="btn btn-outline" style={{flex:1}} onClick={()=>{setRenewMode(false);setEditContractId(null);setView(cur?'preview':'list')}}>취소</button>
              <button className="btn btn-g" style={{flex:2,padding:12,fontSize:14}} onClick={saveForm}>확인</button>
            </div>
          </div>
        </div>
      )}
      {view==='preview'&&cur&&(
        <div>
          <button onClick={()=>setView('list')} style={{background:'transparent',border:'none',color:'var(--text2)',fontSize:13,cursor:'pointer',padding:0,marginBottom:14,display:'flex',alignItems:'center',gap:4}}>← 회원목록</button>
          <div className="grid-2">
            <div>
              <div className="card" style={{marginBottom:12}}>
                <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',marginBottom:8}}>회원 정보</div>
                <div className="rrow"><span className="rl">성명</span><span className="rv">{cur.name}</span></div>
                <div className="rrow"><span className="rl">연락처</span><span className="rv">{cur.phone}</span></div>
                {cur.goal&&<div className="rrow"><span className="rl">운동목적</span><span className="rv">{cur.goal}</span></div>}
                <div className="rrow"><span className="rl">담당 트레이너</span><span className="rv">{cur.trainer}</span></div>
              </div>
              {(()=>{const curContracts=contractsOf(cur);const latestId=curContracts[curContracts.length-1].id;return curContracts.slice().reverse().map(c=>{
                const expire=c.expire?new Date(c.expire):addWeeks(c.start,c.product.weeks)
                const isLatest=c.id===latestId
                return (
                  <div key={c.id} className="card" style={{padding:0,overflow:'hidden',marginBottom:12}}>
                    <div style={{background:'var(--green)',padding:'16px',position:'relative'}}>
                      <div style={{position:'absolute',top:12,right:12,display:'flex',gap:6}}>
                        <button onClick={()=>openEditContract(cur,c)} style={{background:'rgba(255,255,255,.22)',border:'none',borderRadius:8,color:'#fff',fontSize:12,padding:'5px 10px',cursor:'pointer'}}>수정</button>
                        <button onClick={()=>deleteContract(cur,c.id)} style={{background:'rgba(0,0,0,.2)',border:'none',borderRadius:8,color:'#fff',fontSize:12,padding:'5px 10px',cursor:'pointer'}}>삭제</button>
                      </div>
                      <div style={{color:'rgba(255,255,255,.8)',fontSize:12,marginBottom:4,paddingRight:95}}>🏋️ 나우짐 · 대구 혁신도시{isLatest?' · 현재 계약':''}</div>
                      <div style={{color:'#fff',fontSize:18,fontWeight:500,marginBottom:3}}>PT 이용 계약서</div>
                      <div style={{color:'rgba(255,255,255,.8)',fontSize:12}}>{fmtDate(c.start)} 등록</div>
                    </div>
                    <div style={{padding:'14px 16px'}}>
                      <div className="rrow"><span className="rl">PT 종류</span><span className="rv">{c.product.type==='half'?'하프PT (30분)':'일반PT (50분)'}</span></div>
                      <div className="rrow"><span className="rl">상품 기준 기간</span><span className="rv">{c.product.weeks}주</span></div>
                      <div className="rrow"><span className="rl">PT 총 횟수</span><span className="rv">{c.count??c.product.count}회</span></div>
                      <div className="rrow"><span className="rl">PT 남은 횟수</span><span className="rv">{Math.max(0,(c.count??c.product.count)-(c.startOffset||0))}회</span></div>
                      <div className="rrow"><span className="rl">시작일</span><span className="rv">{fmtDate(c.start)}</span></div>
                      <div className="rrow"><span className="rl">만료일</span><span className="rv">{fmtDate(expire)}</span></div>
                      {c.extensionHistory?.length>0 && (
                        <div style={{fontSize:11,color:'var(--text3)',margin:'2px 0 8px',lineHeight:1.6}}>
                          {c.extensionHistory.map((h,i)=>(
                            <div key={i}>🌴 {fmtDate(h.extendedAt)}에 {h.trainer} 트레이너의 휴가 신청으로 {h.days}일 연장됨 ({fmtDateShort(h.date)} 수업)</div>
                          ))}
                        </div>
                      )}
                      <div className="rrow"><span className="rl">등록 구분</span><span className="rv">{c.regType}</span></div>
                      {c.regType==='신규' && c.source && <div className="rrow"><span className="rl">유입 경로</span><span className="rv">{c.source==='소개'?'소개':'센터 배정'}</span></div>}
                      <div className="rrow"><span className="rl">결제 방법</span><span className="rv">{c.payMethod}</span></div>
                      <div className="rrow"><span className="rl">정가</span><span className="rv">{fmt(c.product.price)}</span></div>
                      {c.product.price-c.actual>0&&<div className="rrow"><span className="rl">할인</span><span className="rv">-{fmt(c.product.price-c.actual)}</span></div>}
                      <div style={{background:'var(--green-light)',borderRadius:'var(--radius)',padding:'10px 14px',display:'flex',justifyContent:'space-between',marginTop:10}}>
                        <span style={{fontSize:14,color:'var(--green-dark)'}}>실결제액</span>
                        <span style={{fontSize:20,fontWeight:500,color:'var(--green)'}}>{fmt(c.actual)}</span>
                      </div>
                    </div>
                  </div>
                )
              })})()}
            </div>
            <div>
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                <button className="btn btn-g" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',marginBottom:8}} onClick={()=>openRenew(cur)}>🔄 재등록 (새 계약 추가)</button>
                <button className="btn btn-kk" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',marginBottom:8}} onClick={openKk}>💬 계약서 카카오 발송</button>
                <button className="btn btn-outline" style={{padding:13,fontSize:14,fontWeight:700,borderRadius:'var(--radius)',marginBottom:8}} onClick={()=>copyDiaryLink(cur)}>🔗 회원 운동일지 링크 복사</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {kkModal&&(
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setKkModal(null)}>
          <div className="modal">
            <div className="modal-title">카카오톡 발송 미리보기</div>
            <div style={{fontSize:13,color:'var(--text3)',marginBottom:10}}>{kkModal.name}님에게 발송</div>
            <div style={{background:'#FEE500',borderRadius:12,padding:14,fontSize:13,color:'#3C1E1E',lineHeight:1.8,whiteSpace:'pre-wrap',marginBottom:6}}>{kkModal.msg}</div>
            <div style={{fontSize:11,color:'var(--text3)',marginBottom:12}}>💬 카카오톡 공유하기는 카카오 정책상 짧은 알림 문구 + 링크로만 발송돼요 ("{kkModal.shortText}"). 전체 내용은 링크를 눌러 확인하게 됩니다.</div>
            <div style={{display:'flex',gap:8,marginBottom:8}}>
              <button className="btn btn-outline" style={{flex:1}} onClick={()=>setKkModal(null)}>닫기</button>
              <button className="btn btn-outline" style={{flex:1}} onClick={copyKkMsg}>📋 전체 내용 복사</button>
            </div>
            <button className="btn btn-kk" style={{width:'100%',padding:11,fontSize:14,fontWeight:700}} onClick={sendKakaoContract}>💬 카카오톡으로 보내기</button>
          </div>
        </div>
      )}
    </div>
  )
}
