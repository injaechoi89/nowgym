import { useEffect, useState } from 'react'
import { IDENTITIES, setPin } from '../auth.js'
import { getHolBonusSettings, setHolBonusSettings, subscribeHolBonusSettings } from '../holSettings.js'
import { getPtHoursSettings, setPtHoursSettingsFor, subscribePtHoursSettings } from '../ptHoursSettings.js'
import { useSyncedState } from '../useSyncedState.js'
import { getSyncedValue, setSyncedValue } from '../docStore.js'
import { EXERCISES_INIT, PRODUCTS_INIT, TRAINERS, TRAINER_FULL_NAME, TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT, CONSULT_SETTINGS_STORE_KEY, CONSULT_SETTINGS_INIT, SALARY_POLICY_INIT, VACATION_QUOTA_INIT, REVIEW_SETTINGS_STORE_KEY, REVIEW_SETTINGS_INIT, DELETED_EXERCISES_STORE_KEY, DELETED_EXERCISES_INIT } from '../data.js'
import { readFileAsDataUrl, processImage } from '../photoUtils.js'
import { exercisePhotoKey } from '../exercisePhotos.js'
import { trainerPhotoKey } from '../trainerPhotos.js'
import ExercisePhoto from './ExercisePhoto.jsx'
import TrainerPhoto from './TrainerPhoto.jsx'
import { enablePush, checkAndHealPush } from '../push.js'


// 설정 화면이 너무 길어서, 섹션마다 펼치기/닫기로 접을 수 있게 하는 공통 카드입니다.
function Collapsible({ title, defaultOpen=false, children }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="card" style={{marginBottom:14}}>
      <div className="card-title" style={{cursor:'pointer',marginBottom:open?14:0}} onClick={()=>setOpen(o=>!o)}>
        <span>{title}</span>
        <span style={{fontSize:11,color:'var(--text3)',fontWeight:400}}>{open?'닫기 ▲':'펼치기 ▼'}</span>
      </div>
      {open && children}
    </div>
  )
}
const emptyExForm = () => ({id:null,category:'',name:'',desc:'',imageUrl:'',videoUrl:''})
const emptyProdForm = () => ({id:null,type:'full',name:'',count:'',weeks:'',price:''})
const emptySalaryForm = () => ({
  id: null,
  effectiveFrom: '',
  base: Object.fromEntries(TRAINERS.map(t=>[t.name, ''])),
  taskInsen: Object.fromEntries(TRAINERS.map(t=>[t.name, ''])),
})

export default function Settings({ role, myTrainer }) {
  const isOwner = role === '원장님'
  const creatorId = isOwner ? '원장님' : myTrainer
  const myIdentity = isOwner ? '원장님' : myTrainer
  const [inputs, setInputs] = useState(Object.fromEntries(IDENTITIES.map(id => [id, ''])))
  const [savedMsg, setSavedMsg] = useState('')
  const [holSettings, setHolSettingsState] = useState(getHolBonusSettings())
  const [holSavedMsg, setHolSavedMsg] = useState('')
  const [ptHoursAll, setPtHoursAllState] = useState(getPtHoursSettings())
  const [ptHoursSavedMsg, setPtHoursSavedMsg] = useState('')
  const [exercises, setExercises] = useSyncedState('nowgym-exercises', EXERCISES_INIT)
  const [deletedExercises, setDeletedExercises] = useSyncedState(DELETED_EXERCISES_STORE_KEY, DELETED_EXERCISES_INIT)
  const [exForm, setExForm] = useState(null)
  const [exView, setExView] = useState(null)
  const [exPreview, setExPreview] = useState(null)
  const [exUploading, setExUploading] = useState(false)
  const [products, setProducts] = useSyncedState('nowgym-pt-products', PRODUCTS_INIT)
  const [prodForm, setProdForm] = useState(null)
  const [salaryPolicies, setSalaryPolicies] = useSyncedState('nowgym-salary-policy', SALARY_POLICY_INIT)
  const [salaryForm, setSalaryForm] = useState(null)
  const [vacQuota, setVacQuota] = useSyncedState('nowgym-vacation-quota', VACATION_QUOTA_INIT)
  const [trainerProfiles, setTrainerProfiles] = useSyncedState(TRAINER_PROFILE_STORE_KEY, TRAINER_PROFILE_INIT)
  const [consultSettings, setConsultSettings] = useSyncedState(CONSULT_SETTINGS_STORE_KEY, CONSULT_SETTINGS_INIT)
  const [reviewSettings, setReviewSettings] = useSyncedState(REVIEW_SETTINGS_STORE_KEY, REVIEW_SETTINGS_INIT)
  const [tpForm, setTpForm] = useState(null)
  const [tpUploading, setTpUploading] = useState(false)
  const [pushStatus, setPushStatus] = useState('default')
  const [pushBusy, setPushBusy] = useState(false)
  const [pushMsg, setPushMsg] = useState('')

  useEffect(() => subscribeHolBonusSettings(setHolSettingsState), [])
  useEffect(() => subscribePtHoursSettings(setPtHoursAllState), [])
  useEffect(() => { checkAndHealPush(myIdentity).then(setPushStatus) }, [myIdentity])

  const onEnablePush = async () => {
    setPushBusy(true); setPushMsg('')
    try {
      await enablePush(myIdentity)
      setPushStatus('granted')
      setPushMsg('알림이 켜졌어요!')
    } catch (e) {
      setPushStatus('error')
      setPushMsg(e.message || '알림 설정에 실패했어요.')
    } finally {
      setPushBusy(false)
    }
  }

  const save = async (id) => {
    const val = (inputs[id]||'').trim()
    if (!/^\d{4}$/.test(val)) { alert('PIN은 숫자 4자리로 입력해주세요'); return }
    await setPin(id, val)
    setInputs(f => ({...f, [id]:''}))
    setSavedMsg(`${id} PIN이 변경되었습니다.`)
    setTimeout(()=>setSavedMsg(''), 2500)
  }

  const saveHolSettings = () => {
    setHolBonusSettings(holSettings)
    setHolSavedMsg('추가금 설정이 저장되었습니다.')
    setTimeout(()=>setHolSavedMsg(''), 2500)
  }

  const savePtHoursFor = (name) => {
    const h = ptHoursAll[name] || {start:'09:00', end:'19:00'}
    if (h.start >= h.end) { alert('시작 시간이 끝 시간보다 빨라야 해요.'); return }
    setPtHoursSettingsFor(name, h)
    setPtHoursSavedMsg(`${name} PT 운영시간이 저장되었습니다.`)
    setTimeout(()=>setPtHoursSavedMsg(''), 3500)
  }
  const updatePtHours = (name, field, val) => setPtHoursAllState(s => ({...s, [name]: {...(s[name]||{start:'09:00',end:'19:00'}), [field]: val}}))

  const exByCat = {}
  exercises.forEach(e => { (exByCat[e.category] = exByCat[e.category] || []).push(e) })
  const [exSearch, setExSearch] = useState('')
  const exSearchQ = exSearch.trim().toLowerCase()
  const filteredExByCat = Object.fromEntries(
    Object.entries(exByCat)
      .map(([cat, exs]) => [cat, exSearchQ ? exs.filter(e=>e.name.toLowerCase().includes(exSearchQ)) : exs])
      .filter(([,exs]) => exs.length>0)
  )

  const openNewEx = () => setExForm(emptyExForm())
  const openEditEx = (ex) => setExForm({...ex, imageUrl: getSyncedValue(exercisePhotoKey(ex.id), '')})
  const onExImageChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setExUploading(true)
    try {
      const raw = await readFileAsDataUrl(file)
      const compressed = await processImage(raw, { maxWidth: 700, quality: 0.6 })
      setExForm(f => ({...f, imageUrl: compressed}))
    } finally {
      setExUploading(false)
    }
  }
  const canEditEx = ex => isOwner || ex.createdBy === creatorId
  const saveEx = () => {
    if (!exForm.category.trim() || !exForm.name.trim()) { alert('운동 부위와 운동명을 입력해주세요'); return }
    const id = exForm.id || 'ex'+Date.now()
    const nex = {id, category: exForm.category.trim(), name: exForm.name.trim(), desc: exForm.desc, videoUrl: exForm.videoUrl, hasPhoto: !!exForm.imageUrl, createdBy: exForm.id ? exForm.createdBy : creatorId}
    setExercises(list => exForm.id ? list.map(x => x.id === exForm.id ? nex : x) : [...list, nex])
    setSyncedValue(exercisePhotoKey(id), '', exForm.imageUrl || '')
    setExForm(null)
  }
  const deleteEx = (id) => {
    if (!window.confirm('이 운동 종목을 삭제할까요? 삭제 기록에서 나중에 복구할 수 있어요.')) return
    const ex = exercises.find(x => x.id === id)
    setExercises(list => list.filter(x => x.id !== id))
    if (ex) setDeletedExercises(list => [{...ex, deletedAt:Date.now(), deletedBy:creatorId}, ...list].slice(0,50))
  }
  const restoreEx = (entry) => {
    const {deletedAt, deletedBy, ...ex} = entry
    setExercises(list => [...list, ex])
    setDeletedExercises(list => list.filter(x => x.id !== entry.id))
  }
  const purgeDeletedEx = (entry) => {
    if (!window.confirm('이 기록을 완전히 삭제할까요? 더 이상 복구할 수 없어요.')) return
    setDeletedExercises(list => list.filter(x => x.id !== entry.id))
    setSyncedValue(exercisePhotoKey(entry.id), '', '')
  }

  const canEditTrainer = name => isOwner || name === myTrainer
  const openEditTrainer = (name) => {
    const p = trainerProfiles[name] || {}
    setTpForm({trainer:name, intro:p.intro||'', tagsText:(p.tags||[]).join(', '), career:p.career||'', style:p.style||'', phone:p.phone||'', blogUrl:p.blogUrl||'', instaUrl:p.instaUrl||'', kakaoUrl:p.kakaoUrl||'', photo:getSyncedValue(trainerPhotoKey(name), '')})
  }
  const onTpImageChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setTpUploading(true)
    try {
      const raw = await readFileAsDataUrl(file)
      const compressed = await processImage(raw, { maxWidth: 500, quality: 0.6 })
      setTpForm(f => ({...f, photo: compressed}))
    } finally {
      setTpUploading(false)
    }
  }
  const saveTrainerProfile = () => {
    const tags = tpForm.tagsText.split(',').map(s=>s.trim()).filter(Boolean)
    setTrainerProfiles(p => ({...p, [tpForm.trainer]: {intro:tpForm.intro, tags, career:tpForm.career, style:tpForm.style, phone:tpForm.phone, blogUrl:tpForm.blogUrl, instaUrl:tpForm.instaUrl, kakaoUrl:tpForm.kakaoUrl}}))
    setSyncedValue(trainerPhotoKey(tpForm.trainer), '', tpForm.photo||'')
    setTpForm(null)
  }

  const updateConsultQuestion = (id, label) => setConsultSettings(s => ({...s, questions: s.questions.map(q => q.id===id ? {...q, label} : q)}))
  const addConsultQuestion = () => setConsultSettings(s => ({...s, questions: [...s.questions, {id:'q'+Date.now(), label:''}]}))
  const removeConsultQuestion = (id) => {
    if (consultSettings.questions.length <= 1) { alert('최소 1개의 질문은 남아있어야 해요.'); return }
    if (!window.confirm('이 질문을 삭제할까요?')) return
    setConsultSettings(s => ({...s, questions: s.questions.filter(q => q.id !== id)}))
  }
  const moveConsultQuestion = (index, dir) => {
    const ni = index + dir
    if (ni < 0 || ni >= consultSettings.questions.length) return
    setConsultSettings(s => {
      const arr = [...s.questions]
      ;[arr[index], arr[ni]] = [arr[ni], arr[index]]
      return {...s, questions: arr}
    })
  }

  const openNewProd = () => setProdForm(emptyProdForm())
  const openEditProd = (p) => setProdForm({...p})
  const saveProd = () => {
    const name = prodForm.name.trim()
    const count = parseInt(prodForm.count)
    const weeks = parseInt(prodForm.weeks)
    const price = parseInt(prodForm.price)
    if (!name || !count || !weeks || !price) { alert('상품명·횟수·기간·가격을 모두 입력해주세요'); return }
    const np = {id: prodForm.id || 'p'+Date.now(), type: prodForm.type, name, count, weeks, price}
    setProducts(list => prodForm.id ? list.map(x => x.id === prodForm.id ? np : x) : [...list, np])
    setProdForm(null)
  }
  const deleteProd = (id) => {
    if (products.length <= 1) { alert('최소 1개의 PT 상품은 남아있어야 해요.'); return }
    if (!window.confirm('이 PT 상품을 삭제할까요?')) return
    setProducts(list => list.filter(x => x.id !== id))
  }
  const moveProd = (index, dir) => {
    const ni = index + dir
    if (ni < 0 || ni >= products.length) return
    setProducts(list => {
      const arr = [...list]
      ;[arr[index], arr[ni]] = [arr[ni], arr[index]]
      return arr
    })
  }

  const openNewSalaryPolicy = () => setSalaryForm(emptySalaryForm())
  const openEditSalaryPolicy = (p) => setSalaryForm({
    id: p.id,
    effectiveFrom: p.effectiveFrom,
    base: Object.fromEntries(TRAINERS.map(t => [t.name, p.base[t.name] ?? ''])),
    taskInsen: Object.fromEntries(TRAINERS.map(t => [t.name, p.taskInsen[t.name] ?? ''])),
  })
  const saveSalaryPolicy = () => {
    if (!salaryForm.effectiveFrom) { alert('적용 시작월을 선택해주세요'); return }
    const base = {}, taskInsen = {}
    for (const t of TRAINERS) {
      base[t.name] = parseInt(salaryForm.base[t.name]) || 0
      taskInsen[t.name] = parseInt(salaryForm.taskInsen[t.name]) || 0
    }
    const np = { id: salaryForm.id || 'sp'+Date.now(), effectiveFrom: salaryForm.effectiveFrom, base, taskInsen }
    setSalaryPolicies(list => [...list.filter(p => p.id !== np.id && p.effectiveFrom !== np.effectiveFrom), np])
    setSalaryForm(null)
  }
  const deleteSalaryPolicy = (id) => {
    if (salaryPolicies.length <= 1) { alert('최소 1개의 급여 기준은 남아있어야 해요.'); return }
    if (!window.confirm('이 급여 기준을 삭제할까요?')) return
    setSalaryPolicies(list => list.filter(x => x.id !== id))
  }

  const [tab, setTab] = useState('exercises')

  return (
    <div>
      <div style={{display:'flex',gap:8,marginBottom:14}}>
        <button className={`btn ${tab==='exercises'?'btn-g':'btn-outline'}`} onClick={()=>setTab('exercises')}>운동 종목 관리</button>
        <button className={`btn ${tab==='trainers'?'btn-g':'btn-outline'}`} onClick={()=>setTab('trainers')}>트레이너 프로필</button>
        <button className={`btn ${tab==='general'?'btn-g':'btn-outline'}`} onClick={()=>setTab('general')}>일반 설정</button>
      </div>
      {tab==='trainers' && (
      <Collapsible title="트레이너 프로필" defaultOpen>
        <p style={{fontSize:13,color:'var(--text3)',margin:'6px 0 14px'}}>
          회원이 지인에게 공유할 수 있는 트레이너 소개 페이지입니다. 사진·소개·전문분야·경력·지도 스타일·연락처·블로그/인스타 링크를 등록할 수 있어요.
        </p>
        {TRAINERS.map(t=>{
          const p = trainerProfiles[t.name] || {}
          return (
            <div key={t.name} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderBottom:'0.5px solid var(--border)'}}>
              <div style={{width:40,height:40,borderRadius:'50%',background:'var(--surface1)',flexShrink:0,overflow:'hidden'}}>
                <TrainerPhoto trainerName={t.name} style={{width:40,height:40,borderRadius:'50%',objectFit:'cover',display:'block'}}/>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:500}}>{TRAINER_FULL_NAME[t.name]||t.name}</div>
                <div style={{fontSize:12,color:'var(--text3)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.intro || '소개가 아직 없어요'}</div>
              </div>
              {canEditTrainer(t.name) && <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12,flexShrink:0}} onClick={()=>openEditTrainer(t.name)}>수정</button>}
            </div>
          )
        })}
      </Collapsible>
      )}
      {tpForm && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setTpForm(null)}>
          <div className="modal">
            <div className="modal-title">{TRAINER_FULL_NAME[tpForm.trainer]||tpForm.trainer} 프로필 수정</div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>사진</label>
              {tpForm.photo && (
                <div style={{marginBottom:6}}>
                  <img src={tpForm.photo} alt="" style={{width:100,height:100,borderRadius:'50%',objectFit:'cover',marginBottom:6,display:'block'}}/>
                  <button type="button" className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>setTpForm(f=>({...f,photo:''}))}>사진 삭제</button>
                </div>
              )}
              <input type="file" accept="image/*" onChange={onTpImageChange}/>
              {tpUploading && <span style={{fontSize:12,color:'var(--text3)'}}> 업로드 중…</span>}
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>한 줄 소개</label>
              <input type="text" value={tpForm.intro} onChange={e=>setTpForm(f=>({...f,intro:e.target.value}))} placeholder="예: 체지방 감량 전문, 3년차 트레이너" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>전문 분야 <span style={{fontWeight:400}}>(쉼표로 구분)</span></label>
              <input type="text" value={tpForm.tagsText} onChange={e=>setTpForm(f=>({...f,tagsText:e.target.value}))} placeholder="예: 다이어트, 재활, 바디프로필" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>경력/자격증</label>
              <textarea value={tpForm.career} onChange={e=>setTpForm(f=>({...f,career:e.target.value}))} rows={3} placeholder="한 줄씩 적어주세요" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>지도 스타일</label>
              <textarea value={tpForm.style} onChange={e=>setTpForm(f=>({...f,style:e.target.value}))} rows={3} placeholder="어떤 식으로 PT를 진행하는지 소개해주세요" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>상담 문의 연락처</label>
              <input type="text" value={tpForm.phone} onChange={e=>setTpForm(f=>({...f,phone:e.target.value}))} placeholder="010-0000-0000" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>카카오톡 오픈채팅 링크</label>
              <input type="text" value={tpForm.kakaoUrl} onChange={e=>setTpForm(f=>({...f,kakaoUrl:e.target.value}))} placeholder="https://open.kakao.com/o/..." style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>블로그 링크</label>
              <input type="text" value={tpForm.blogUrl} onChange={e=>setTpForm(f=>({...f,blogUrl:e.target.value}))} placeholder="https://blog.naver.com/..." style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>인스타그램 링크</label>
              <input type="text" value={tpForm.instaUrl} onChange={e=>setTpForm(f=>({...f,instaUrl:e.target.value}))} placeholder="https://instagram.com/..." style={{width:'100%'}}/>
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setTpForm(null)}>취소</button>
              <button className="btn btn-g" onClick={saveTrainerProfile}>저장</button>
            </div>
          </div>
        </div>
      )}
      {tab==='exercises' && (
      <>
      <Collapsible title="운동 종목 관리" defaultOpen>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,marginBottom:14}}>
          <p style={{fontSize:13,color:'var(--text3)',margin:0}}>
            PT 운동일지에서 선택할 수 있는 운동 종목입니다. 운동명·설명·사진·영상 링크를 등록/수정할 수 있어요.
          </p>
          <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12,flexShrink:0}} onClick={openNewEx}>+ 종목 추가</button>
        </div>
        <input
          type="text"
          value={exSearch}
          onChange={e=>setExSearch(e.target.value)}
          placeholder="🔍 운동명으로 검색"
          style={{width:'100%',marginBottom:14,boxSizing:'border-box'}}
        />
        {exSearchQ && Object.keys(filteredExByCat).length===0 && (
          <div style={{textAlign:'center',padding:'1.5rem',color:'var(--text3)',fontSize:13}}>검색 결과가 없어요.</div>
        )}
        {Object.entries(filteredExByCat).map(([cat, exs]) => (
          <div key={cat} style={{border:'0.5px solid var(--border)',borderRadius:'var(--radius)',marginBottom:10,overflow:'hidden'}}>
            <div style={{fontSize:12,fontWeight:600,color:'var(--green-dark)',background:'var(--green-light)',padding:'6px 12px'}}>{cat} <span style={{fontWeight:400,color:'var(--text3)'}}>· {exs.length}개</span></div>
            <div style={{padding:'0 12px'}}>
              {exs.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko')).map(ex => (
                <div key={ex.id} className="rrow" style={{gap:8}}>
                  {ex.hasPhoto && <ExercisePhoto exerciseId={ex.id} style={{width:28,height:28,borderRadius:6,objectFit:'cover',cursor:'pointer'}} onClick={setExPreview}/>}
                  <span style={{flex:1,fontSize:13}}>{ex.name}</span>
                  {ex.createdBy && <span style={{fontSize:11,color:'var(--text3)'}}>{ex.createdBy==='원장님'?'원장님':`${ex.createdBy} 선생님`} 등록</span>}
                  {canEditEx(ex) ? (
                    <>
                      <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12}} onClick={()=>openEditEx(ex)}>수정</button>
                      <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>deleteEx(ex.id)}>삭제</button>
                    </>
                  ) : (
                    <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12}} onClick={()=>setExView(ex)}>보기</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {exForm && (
          <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setExForm(null)}>
            <div className="modal">
              <div className="modal-title">{exForm.id ? '운동 종목 수정' : '운동 종목 추가'}</div>
              <div style={{marginBottom:10}}>
                <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>운동 부위</label>
                <input type="text" list="ex-cat-list" value={exForm.category} onChange={e=>setExForm(f=>({...f,category:e.target.value}))} placeholder="예: 가슴, 하체, 코어" style={{width:'100%'}}/>
                <datalist id="ex-cat-list">{Object.keys(exByCat).map(c=><option key={c} value={c}/>)}</datalist>
              </div>
              <div style={{marginBottom:10}}>
                <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>운동명</label>
                <input type="text" value={exForm.name} onChange={e=>setExForm(f=>({...f,name:e.target.value}))} placeholder="예: 벤치프레스" style={{width:'100%'}}/>
              </div>
              <div style={{marginBottom:10}}>
                <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>운동 설명</label>
                <textarea value={exForm.desc} onChange={e=>setExForm(f=>({...f,desc:e.target.value}))} rows={3} placeholder="자세, 주의사항 등" style={{width:'100%'}}/>
              </div>
              <div style={{marginBottom:10}}>
                <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>운동 이미지</label>
                {exForm.imageUrl && (
                  <div style={{marginBottom:6}}>
                    <img src={exForm.imageUrl} alt="" style={{width:'100%',maxHeight:160,objectFit:'cover',borderRadius:'var(--radius)',marginBottom:6}}/>
                    <button type="button" className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>setExForm(f=>({...f,imageUrl:''}))}>이미지 삭제</button>
                  </div>
                )}
                <input type="file" accept="image/*" onChange={onExImageChange}/>
                {exUploading && <span style={{fontSize:12,color:'var(--text3)'}}> 업로드 중…</span>}
              </div>
              <div style={{marginBottom:14}}>
                <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>운동 영상 링크</label>
                <input type="text" value={exForm.videoUrl} onChange={e=>setExForm(f=>({...f,videoUrl:e.target.value}))} placeholder="유튜브 등 영상 URL" style={{width:'100%'}}/>
              </div>
              <div className="modal-btns">
                <button className="btn btn-outline" onClick={()=>setExForm(null)}>취소</button>
                <button className="btn btn-g" onClick={saveEx}>저장</button>
              </div>
            </div>
          </div>
        )}
        {exView && (
          <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setExView(null)}>
            <div className="modal">
              <div className="modal-title">{exView.name}</div>
              {exView.hasPhoto && <ExercisePhoto exerciseId={exView.id} alt={exView.name} style={{width:'100%',borderRadius:'var(--radius)',marginBottom:10,display:'block'}}/>}
              {exView.desc
                ? <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.6,marginBottom:10,whiteSpace:'pre-wrap'}}>{exView.desc}</p>
                : <p style={{fontSize:13,color:'var(--text3)',marginBottom:10}}>등록된 설명이 없어요.</p>}
              {exView.videoUrl && <a href={exView.videoUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{width:'100%',display:'block',textAlign:'center',marginBottom:10,textDecoration:'none',boxSizing:'border-box'}}>▶ 운동 영상 보기</a>}
              <button className="btn btn-g" style={{width:'100%'}} onClick={()=>setExView(null)}>닫기</button>
            </div>
          </div>
        )}
        {exPreview && (
          <div className="modal-backdrop" onClick={()=>setExPreview(null)}>
            <img src={exPreview} alt="운동 사진 미리보기" style={{maxWidth:'90vw',maxHeight:'90vh',borderRadius:8}}/>
          </div>
        )}
      </Collapsible>
      <Collapsible title="🗑 삭제된 운동 종목">
        <p style={{fontSize:13,color:'var(--text3)',margin:'6px 0 14px'}}>
          최근에 삭제한 운동 종목이에요. 실수로 지웠다면 복구할 수 있어요(최근 50개까지 보관).
        </p>
        {deletedExercises.length===0 && <div style={{textAlign:'center',padding:'1.5rem',color:'var(--text3)',fontSize:13}}>삭제된 운동 종목이 없어요.</div>}
        {deletedExercises.map(entry => (
          <div key={entry.id} className="rrow" style={{gap:8}}>
            {entry.hasPhoto && <ExercisePhoto exerciseId={entry.id} style={{width:28,height:28,borderRadius:6,objectFit:'cover',cursor:'pointer'}} onClick={setExPreview}/>}
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13}}>{entry.name} <span style={{fontSize:11,color:'var(--text3)'}}>· {entry.category}</span></div>
              <div style={{fontSize:11,color:'var(--text3)'}}>{new Date(entry.deletedAt).toLocaleString('ko-KR')} · {entry.deletedBy==='원장님'?'원장님':`${entry.deletedBy} 선생님`} 삭제</div>
            </div>
            <button className="btn btn-g" style={{padding:'5px 10px',fontSize:12}} onClick={()=>restoreEx(entry)}>복구</button>
            <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>purgeDeletedEx(entry)}>완전 삭제</button>
          </div>
        ))}
      </Collapsible>
      </>
      )}
      {tab==='general' && (
        <>
          <Collapsible title="내 로그인 비밀번호 변경">
            <p style={{fontSize:13,color:'var(--text3)',marginBottom:14}}>
              로그인에 사용하는 4자리 PIN을 변경합니다.
            </p>
            {savedMsg && savedMsg.startsWith(myIdentity) && <div style={{fontSize:13,color:'var(--green)',marginBottom:10}}>{savedMsg}</div>}
            <div className="rrow" style={{gap:10}}>
              <span className="rl" style={{minWidth:80}}>{myIdentity==='원장님'?'👑 원장님':`${myIdentity} 선생님`}</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="새 PIN 4자리"
                value={inputs[myIdentity]}
                onChange={e=>setInputs(f=>({...f, [myIdentity]: e.target.value.replace(/\D/g,'')}))}
                style={{flex:1,textAlign:'center',letterSpacing:6}}
              />
              <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12}} onClick={()=>save(myIdentity)}>변경</button>
            </div>
          </Collapsible>
          <Collapsible title="🔔 알림 받기">
            <p style={{fontSize:13,color:'var(--text3)',marginBottom:14}}>
              오늘 PT 일정, 과업 인증 알림, 휴일근무 안내 등을 이 기기로 푸시 알림 받을 수 있어요. 한 번만 켜두면 돼요.
            </p>
            {pushMsg && <div style={{fontSize:13,color:pushStatus==='granted'?'var(--green)':'#E05A2B',marginBottom:10}}>{pushMsg}</div>}
            {pushStatus==='unsupported' ? (
              <div style={{fontSize:13,color:'var(--text3)'}}>이 브라우저(또는 앱 설치 전 상태)에서는 알림을 지원하지 않아요.</div>
            ) : pushStatus==='denied' ? (
              <div style={{fontSize:13,color:'var(--text3)'}}>브라우저에서 알림 권한이 차단되어 있어요. 브라우저 설정에서 이 사이트의 알림 권한을 허용한 뒤 다시 시도해주세요.</div>
            ) : pushStatus==='granted' ? (
              <div style={{fontSize:13,color:'var(--green)'}}>✓ 이 기기에서 알림이 켜져 있어요.</div>
            ) : pushStatus==='error' ? (
              <>
                <div style={{fontSize:13,color:'#E05A2B',marginBottom:8}}>알림 권한은 허용돼 있지만 등록이 실패했어요. 다시 시도해주세요.</div>
                <button className="btn btn-g" disabled={pushBusy} onClick={onEnablePush}>{pushBusy?'설정 중...':'다시 시도'}</button>
              </>
            ) : (
              <button className="btn btn-g" disabled={pushBusy} onClick={onEnablePush}>{pushBusy?'설정 중...':'이 기기에서 알림 켜기'}</button>
            )}
          </Collapsible>
          <Collapsible title="PT 시간표 운영시간">
            <p style={{fontSize:13,color:'var(--text3)',marginBottom:14}}>
              PT 시간표에 표시되는 하루 시작/끝 시간입니다. 트레이너마다 근무시간이 다르면 각자 따로 설정할 수 있어요. 30분 단위로 칸이 생성됩니다.
            </p>
            {ptHoursSavedMsg && <div style={{fontSize:13,color:'var(--green)',marginBottom:10}}>{ptHoursSavedMsg}</div>}
            {(isOwner ? TRAINERS : TRAINERS.filter(t=>t.name===myTrainer)).map(t => {
              const h = ptHoursAll[t.name] || {start:'09:00', end:'19:00'}
              return (
                <div key={t.name} style={{border:'0.5px solid var(--border)',borderRadius:'var(--radius)',padding:'10px 12px',marginBottom:10}}>
                  <div style={{fontSize:13,fontWeight:500,marginBottom:8}}>{t.name}</div>
                  <div className="rrow" style={{gap:10}}>
                    <span className="rl" style={{minWidth:80}}>시작 시간</span>
                    <input type="time" value={h.start} onChange={e=>updatePtHours(t.name,'start',e.target.value)} style={{flex:1}} />
                  </div>
                  <div className="rrow" style={{gap:10}}>
                    <span className="rl" style={{minWidth:80}}>끝 시간</span>
                    <input type="time" value={h.end} onChange={e=>updatePtHours(t.name,'end',e.target.value)} style={{flex:1}} />
                  </div>
                  <button className="btn btn-g" style={{marginTop:10,padding:'6px 14px',fontSize:12}} onClick={()=>savePtHoursFor(t.name)}>{t.name} 운영시간 저장</button>
                </div>
              )
            })}
          </Collapsible>
          {isOwner ? (
          <>
          <Collapsible title="PT 상담 예약 설문 문항">
            <p style={{fontSize:13,color:'var(--text3)',margin:'6px 0 14px'}}>
              상담 예약자에게 카카오 알림톡으로 보내는 설문 페이지의 내용입니다.
            </p>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>안내 문구 <span style={{fontWeight:400}}>(설문 맨 위에 보여요)</span></label>
              <textarea value={consultSettings.intro} onChange={e=>setConsultSettings(s=>({...s,intro:e.target.value}))} rows={4} style={{width:'100%',boxSizing:'border-box'}}/>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)'}}>질문 목록</label>
              <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12,flexShrink:0}} onClick={addConsultQuestion}>+ 질문 추가</button>
            </div>
            {consultSettings.questions.map((q,i)=>(
              <div key={q.id} className="rrow" style={{gap:8}}>
                <div style={{display:'flex',flexDirection:'column',gap:0}}>
                  <button disabled={i===0} style={{background:'transparent',border:'none',color:i===0?'var(--border)':'var(--text3)',cursor:i===0?'default':'pointer',fontSize:12,padding:'0 4px',lineHeight:1}} onClick={()=>moveConsultQuestion(i,-1)}>▲</button>
                  <button disabled={i===consultSettings.questions.length-1} style={{background:'transparent',border:'none',color:i===consultSettings.questions.length-1?'var(--border)':'var(--text3)',cursor:i===consultSettings.questions.length-1?'default':'pointer',fontSize:12,padding:'0 4px',lineHeight:1}} onClick={()=>moveConsultQuestion(i,1)}>▼</button>
                </div>
                <input type="text" value={q.label} onChange={e=>updateConsultQuestion(q.id, e.target.value)} placeholder="질문 문구" style={{flex:1}}/>
                <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12,flexShrink:0}} onClick={()=>removeConsultQuestion(q.id)}>삭제</button>
              </div>
            ))}
          </Collapsible>
          <Collapsible title="PT 리뷰 요청 랜딩 페이지">
            <p style={{fontSize:13,color:'var(--text3)',margin:'6px 0 14px'}}>
              PT 만료 임박 리뷰 요청 알림톡의 "자세히 보기" 버튼을 누르면 보여지는 페이지 내용이에요.
            </p>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>혜택 안내 문구</label>
              <textarea value={reviewSettings.benefitText} onChange={e=>setReviewSettings(s=>({...s,benefitText:e.target.value}))} rows={3} style={{width:'100%',boxSizing:'border-box'}}/>
            </div>
            <div>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>네이버플레이스 리뷰 작성 링크</label>
              <input type="text" value={reviewSettings.naverUrl} onChange={e=>setReviewSettings(s=>({...s,naverUrl:e.target.value}))} placeholder="https://naver.me/..." style={{width:'100%'}}/>
            </div>
          </Collapsible>
          <Collapsible title="PT 상품 관리">
            <div style={{display:'flex',justifyContent:'flex-end',marginBottom:10}}>
              <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12,flexShrink:0}} onClick={openNewProd}>+ 상품 추가</button>
            </div>
            <p style={{fontSize:13,color:'var(--text3)',margin:'6px 0 14px'}}>
              PT 가입/재등록 시 선택할 수 있는 상품입니다. 종류·횟수·기간·가격을 등록/수정할 수 있어요.
            </p>
            {products.map((p,i) => (
              <div key={p.id} className="rrow" style={{gap:8}}>
                <div style={{display:'flex',flexDirection:'column',gap:0}}>
                  <button disabled={i===0} style={{background:'transparent',border:'none',color:i===0?'var(--border)':'var(--text3)',cursor:i===0?'default':'pointer',fontSize:12,padding:'0 4px',lineHeight:1}} onClick={()=>moveProd(i,-1)}>▲</button>
                  <button disabled={i===products.length-1} style={{background:'transparent',border:'none',color:i===products.length-1?'var(--border)':'var(--text3)',cursor:i===products.length-1?'default':'pointer',fontSize:12,padding:'0 4px',lineHeight:1}} onClick={()=>moveProd(i,1)}>▼</button>
                </div>
                <span style={{fontSize:10,padding:'2px 7px',borderRadius:8,background:p.type==='half'?'#FBEAF0':'#E6F1FB',color:p.type==='half'?'#712B13':'#042C53',flexShrink:0}}>{p.type==='half'?'하프 30분':'일반 50분'}</span>
                <span style={{flex:1,fontSize:13}}>{p.name}</span>
                <span style={{fontSize:12,color:'var(--text3)'}}>{p.count}회 · {p.weeks}주 · {p.price.toLocaleString()}원</span>
                <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12}} onClick={()=>openEditProd(p)}>수정</button>
                <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>deleteProd(p.id)}>삭제</button>
              </div>
            ))}
            {prodForm && (
              <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setProdForm(null)}>
                <div className="modal">
                  <div className="modal-title">{prodForm.id ? 'PT 상품 수정' : 'PT 상품 추가'}</div>
                  <div style={{marginBottom:10}}>
                    <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>PT 종류</label>
                    <div style={{display:'flex',gap:8}}>
                      <button style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(prodForm.type==='half'?'#D4537E':'var(--border)'),borderRadius:'var(--radius)',background:prodForm.type==='half'?'#FBEAF0':'transparent',color:prodForm.type==='half'?'#712B13':'var(--text2)',fontSize:12,fontWeight:500,cursor:'pointer'}} onClick={()=>setProdForm(f=>({...f,type:'half'}))}>하프PT (30분)</button>
                      <button style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(prodForm.type==='full'?'#378ADD':'var(--border)'),borderRadius:'var(--radius)',background:prodForm.type==='full'?'#E6F1FB':'transparent',color:prodForm.type==='full'?'#042C53':'var(--text2)',fontSize:12,fontWeight:500,cursor:'pointer'}} onClick={()=>setProdForm(f=>({...f,type:'full'}))}>일반PT (50분)</button>
                    </div>
                  </div>
                  <div style={{marginBottom:10}}>
                    <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>상품명</label>
                    <input type="text" value={prodForm.name} onChange={e=>setProdForm(f=>({...f,name:e.target.value}))} placeholder="예: 일반PT 10회" style={{width:'100%'}}/>
                  </div>
                  <div style={{marginBottom:10}}>
                    <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>횟수</label>
                    <input type="number" value={prodForm.count} onChange={e=>setProdForm(f=>({...f,count:e.target.value}))} placeholder="예: 10" style={{width:'100%'}}/>
                  </div>
                  <div style={{marginBottom:10}}>
                    <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>과정 기간(주)</label>
                    <input type="number" value={prodForm.weeks} onChange={e=>setProdForm(f=>({...f,weeks:e.target.value}))} placeholder="예: 5" style={{width:'100%'}}/>
                  </div>
                  <div style={{marginBottom:14}}>
                    <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>가격(원)</label>
                    <input type="number" value={prodForm.price} onChange={e=>setProdForm(f=>({...f,price:e.target.value}))} placeholder="예: 600000" style={{width:'100%'}}/>
                  </div>
                  <div className="modal-btns">
                    <button className="btn btn-outline" onClick={()=>setProdForm(null)}>취소</button>
                    <button className="btn btn-g" onClick={saveProd}>저장</button>
                  </div>
                </div>
              </div>
            )}
          </Collapsible>
          <Collapsible title="트레이너 급여 관리">
            <div style={{display:'flex',justifyContent:'flex-end',marginBottom:10}}>
              <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12,flexShrink:0}} onClick={openNewSalaryPolicy}>+ 급여 변경 추가</button>
            </div>
            <p style={{fontSize:13,color:'var(--text3)',margin:'6px 0 14px'}}>
              트레이너별 기본급·과업 인센티브입니다. 새로 추가하면 지정한 달부터 적용되고, 그 이전 달의 급여 정산은 그때 적용되던 값을 그대로 사용해요.
            </p>
            {salaryPolicies.slice().sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)).map(p => (
              <div key={p.id} style={{border:'0.5px solid var(--border)',borderRadius:'var(--radius)',marginBottom:10,overflow:'hidden'}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:12,fontWeight:600,color:'var(--green-dark)',background:'var(--green-light)',padding:'6px 12px'}}>
                  <span>{p.effectiveFrom.slice(0,4)}년 {+p.effectiveFrom.slice(5)}월부터 적용</span>
                  <div style={{display:'flex',gap:6}}>
                    <button className="btn btn-outline" style={{padding:'3px 9px',fontSize:11,background:'var(--surface)'}} onClick={()=>openEditSalaryPolicy(p)}>수정</button>
                    <button className="btn btn-danger" style={{padding:'3px 9px',fontSize:11}} onClick={()=>deleteSalaryPolicy(p.id)}>삭제</button>
                  </div>
                </div>
                <div style={{padding:'8px 12px'}}>
                  {TRAINERS.map(t=>(
                    <div key={t.name} className="rrow" style={{fontSize:12}}>
                      <span className="rl">{t.name}</span>
                      <span className="rv">기본급 {(p.base[t.name]||0).toLocaleString()}원 · 과업 {(p.taskInsen[t.name]||0).toLocaleString()}원</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {salaryForm && (
              <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setSalaryForm(null)}>
                <div className="modal">
                  <div className="modal-title">{salaryForm.id ? '급여 기준 수정' : '급여 변경 추가'}</div>
                  <div style={{marginBottom:12}}>
                    <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>적용 시작월</label>
                    <input type="month" value={salaryForm.effectiveFrom} onChange={e=>setSalaryForm(f=>({...f,effectiveFrom:e.target.value}))} style={{width:'100%'}}/>
                  </div>
                  {TRAINERS.map(t=>(
                    <div key={t.name} style={{marginBottom:10}}>
                      <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>{t.name}</label>
                      <div style={{display:'flex',gap:8}}>
                        <input type="number" value={salaryForm.base[t.name]} onChange={e=>setSalaryForm(f=>({...f,base:{...f.base,[t.name]:e.target.value}}))} placeholder="기본급" style={{flex:1}}/>
                        <input type="number" value={salaryForm.taskInsen[t.name]} onChange={e=>setSalaryForm(f=>({...f,taskInsen:{...f.taskInsen,[t.name]:e.target.value}}))} placeholder="과업 인센티브" style={{flex:1}}/>
                      </div>
                    </div>
                  ))}
                  <div className="modal-btns">
                    <button className="btn btn-outline" onClick={()=>setSalaryForm(null)}>취소</button>
                    <button className="btn btn-g" onClick={saveSalaryPolicy}>저장</button>
                  </div>
                </div>
              </div>
            )}
          </Collapsible>
          <Collapsible title="근무 추가금 설정">
            <p style={{fontSize:13,color:'var(--text3)',marginBottom:14}}>
              스케줄 &gt; 휴일근무에서 등록하는 근무 유형별 추가금입니다. 정상근무는 항상 추가금이 없습니다.
            </p>
            {holSavedMsg && <div style={{fontSize:13,color:'var(--green)',marginBottom:10}}>{holSavedMsg}</div>}
            <div className="rrow" style={{gap:10}}>
              <span className="rl" style={{minWidth:80}}>정상근무</span>
              <input type="text" value="0 (고정)" disabled style={{flex:1,textAlign:'right',color:'var(--text3)'}} />
              <span style={{fontSize:13,color:'var(--text3)'}}>원</span>
            </div>
            <div className="rrow" style={{gap:10}}>
              <span className="rl" style={{minWidth:80}}>추가근무</span>
              <input type="number" value={holSettings.extra} onChange={e=>setHolSettingsState(s=>({...s, extra: Number(e.target.value)||0}))} style={{flex:1,textAlign:'right'}} />
              <span style={{fontSize:13,color:'var(--text3)'}}>원</span>
            </div>
            <button className="btn btn-g" style={{marginTop:10}} onClick={saveHolSettings}>추가금 저장</button>
          </Collapsible>
          <Collapsible title="선생님별 연차 일수">
            <p style={{fontSize:13,color:'var(--text3)',marginBottom:14}}>
              스케줄 &gt; 휴가에서 각 트레이너가 사용할 수 있는 연간 휴가 일수입니다. 트레이너마다 다르게 설정할 수 있어요.
            </p>
            {TRAINERS.map(t => (
              <div key={t.name} className="rrow" style={{gap:10}}>
                <span className="rl" style={{minWidth:80}}>{t.name}</span>
                <input type="number" value={vacQuota[t.name] ?? 12} onChange={e=>setVacQuota(q=>({...q, [t.name]: Number(e.target.value)||0}))} style={{flex:1,textAlign:'right'}} />
                <span style={{fontSize:13,color:'var(--text3)'}}>일</span>
              </div>
            ))}
          </Collapsible>
          <Collapsible title="전체 로그인 PIN 관리">
            <p style={{fontSize:13,color:'var(--text3)',marginBottom:14}}>
              각 트레이너/원장님의 로그인 PIN을 새로 설정할 수 있습니다. 기존 PIN을 몰라도 바꿀 수 있어요 — 잊어버렸을 때 여기서 새 PIN으로 바꿔주세요.
            </p>
            {savedMsg && <div style={{fontSize:13,color:'var(--green)',marginBottom:10}}>{savedMsg}</div>}
            {IDENTITIES.map(id => (
              <div key={id} className="rrow" style={{gap:10}}>
                <span className="rl" style={{minWidth:80}}>{id==='원장님'?'👑 원장님':`${id} 선생님`}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="새 PIN 4자리"
                  value={inputs[id]}
                  onChange={e=>setInputs(f=>({...f, [id]: e.target.value.replace(/\D/g,'')}))}
                  style={{flex:1,textAlign:'center',letterSpacing:6}}
                />
                <button className="btn btn-g" style={{padding:'6px 14px',fontSize:12}} onClick={()=>save(id)}>변경</button>
              </div>
            ))}
          </Collapsible>
          </>
          ) : (
            <div className="card" style={{textAlign:'center',padding:'2rem 1rem',color:'var(--text3)'}}>
              🔒 나머지 설정은 원장님만 볼 수 있어요.
            </div>
          )}
        </>
      )}
    </div>
  )
}
