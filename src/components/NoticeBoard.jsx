import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { setSyncedValue, getSyncedValue } from '../docStore.js'
import { readFileAsDataUrl, processImage } from '../photoUtils.js'
import { noticePhotoKey } from '../noticePhotos.js'
import { manualPhotoKey } from '../manualPhotos.js'
import NoticePhoto from './NoticePhoto.jsx'
import ManualPhoto from './ManualPhoto.jsx'
import { NOTICES_STORE_KEY, NOTICES_INIT, MANUAL_SECTIONS_STORE_KEY, MANUAL_SECTIONS_INIT } from '../data.js'

function Collapsible({ title, defaultOpen=false, children }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="card" style={{marginBottom:10}}>
      <div className="card-title" style={{cursor:'pointer',marginBottom:open?14:0}} onClick={()=>setOpen(o=>!o)}>
        <span>{title}</span>
        <span style={{fontSize:11,color:'var(--text3)',fontWeight:400}}>{open?'닫기 ▲':'펼치기 ▼'}</span>
      </div>
      {open && children}
    </div>
  )
}

const fmt = ts => new Date(ts).toLocaleString('ko-KR', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'})
const MAX_NOTICE_PHOTOS = 5

// 근무자 간 공지·인수인계(시간순 게시글)와, 원장님이 관리하는 고정 운영 매뉴얼을 보여주는 화면입니다.
export default function NoticeBoard({ role, myTrainer }) {
  const isOwner = role === '원장님'
  const myIdentity = isOwner ? '원장님' : myTrainer
  const [tab, setTab] = useState('notice')
  const [notices, setNotices] = useSyncedState(NOTICES_STORE_KEY, NOTICES_INIT)
  const [sections, setSections] = useSyncedState(MANUAL_SECTIONS_STORE_KEY, MANUAL_SECTIONS_INIT)
  const [noticeForm, setNoticeForm] = useState(null)
  const [noticeUploading, setNoticeUploading] = useState(false)
  const [sectionForm, setSectionForm] = useState(null)
  const [preview, setPreview] = useState(null)
  const [commentDrafts, setCommentDrafts] = useState({})

  const sorted = notices.slice().sort((a,b) => b.createdAt - a.createdAt)

  const openNewNotice = () => setNoticeForm({id:null, content:'', images:[], oldPhotoIds:[]})
  const openEditNotice = (n) => {
    const oldPhotoIds = n.photoIds||(n.hasPhoto?[n.id]:[])
    const images = oldPhotoIds.map(pid => getSyncedValue(noticePhotoKey(pid), '')).filter(Boolean)
    setNoticeForm({id:n.id, content:n.content, images, oldPhotoIds, wasLegacyHasPhoto:!!n.hasPhoto})
  }
  const onNoticeImageChange = async (e) => {
    const files = Array.from(e.target.files||[])
    if (!files.length) return
    setNoticeUploading(true)
    try {
      for (const file of files) {
        const raw = await readFileAsDataUrl(file)
        const compressed = await processImage(raw, { maxWidth: 900, quality: 0.6 })
        setNoticeForm(f => (f.images.length>=MAX_NOTICE_PHOTOS ? f : {...f, images:[...f.images, compressed]}))
      }
    } finally {
      setNoticeUploading(false)
    }
  }
  const removeNoticeImage = (i) => setNoticeForm(f => ({...f, images: f.images.filter((_,idx)=>idx!==i)}))
  const saveNotice = () => {
    const content = noticeForm.content.trim()
    if (!content) { alert('내용을 입력해주세요'); return }
    const id = noticeForm.id || 'nt'+Date.now()
    const photoIds = noticeForm.images.map((_,i) => `${id}-p${i}`)
    const maxLen = Math.max(noticeForm.oldPhotoIds.length, photoIds.length)
    for (let i=0; i<maxLen; i++) {
      const key = noticePhotoKey(`${id}-p${i}`)
      if (i < photoIds.length) setSyncedValue(key, '', noticeForm.images[i])
      else setSyncedValue(key, '', '')
    }
    if (noticeForm.wasLegacyHasPhoto) setSyncedValue(noticePhotoKey(id), '', '')
    if (noticeForm.id) {
      setNotices(list => list.map(x => x.id===id ? {...x, content, photoIds, hasPhoto:false} : x))
    } else {
      const n = {id, author:myIdentity, content, createdAt:Date.now(), photoIds}
      setNotices(list => [n, ...list])
      fetch('/api/notify', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({type:'notice', author:myIdentity, preview: content.slice(0,40)}),
      }).catch(()=>{})
    }
    setNoticeForm(null)
  }
  const deleteNotice = (n) => {
    if (!(isOwner || n.author===myIdentity)) return
    if (!window.confirm('이 공지를 삭제할까요?')) return
    setNotices(list => list.filter(x => x.id !== n.id))
    if (n.hasPhoto) setSyncedValue(noticePhotoKey(n.id), '', '')
    ;(n.photoIds||[]).forEach(pid => setSyncedValue(noticePhotoKey(pid), '', ''))
  }

  const addComment = (n) => {
    const content = (commentDrafts[n.id]||'').trim()
    if (!content) return
    const c = {id:'ctm'+Date.now(), author:myIdentity, content, createdAt:Date.now()}
    setNotices(list => list.map(x => x.id===n.id ? {...x, comments:[...(x.comments||[]), c]} : x))
    setCommentDrafts(d => ({...d, [n.id]:''}))
    fetch('/api/notify', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({type:'notice-comment', author:myIdentity, preview: content.slice(0,40)}),
    }).catch(()=>{})
  }
  const deleteComment = (n, c) => {
    if (!(isOwner || c.author===myIdentity)) return
    setNotices(list => list.map(x => x.id===n.id ? {...x, comments:(x.comments||[]).filter(y=>y.id!==c.id)} : x))
  }

  const [sectionUploading, setSectionUploading] = useState(false)
  const openNewSection = () => setSectionForm({id:null, title:'', body:'', images:[], oldPhotoIds:[]})
  const openEditSection = (s) => {
    const oldPhotoIds = s.photoIds||[]
    const images = oldPhotoIds.map(pid => getSyncedValue(manualPhotoKey(pid), '')).filter(Boolean)
    setSectionForm({...s, images, oldPhotoIds})
  }
  const onSectionImageChange = async (e) => {
    const files = Array.from(e.target.files||[])
    if (!files.length) return
    setSectionUploading(true)
    try {
      for (const file of files) {
        const raw = await readFileAsDataUrl(file)
        const compressed = await processImage(raw, { maxWidth: 900, quality: 0.6 })
        setSectionForm(f => (f.images.length>=MAX_NOTICE_PHOTOS ? f : {...f, images:[...f.images, compressed]}))
      }
    } finally {
      setSectionUploading(false)
    }
  }
  const removeSectionImage = (i) => setSectionForm(f => ({...f, images: f.images.filter((_,idx)=>idx!==i)}))
  const saveSection = () => {
    if (!sectionForm.title.trim()) { alert('제목을 입력해주세요'); return }
    const id = sectionForm.id || 'm'+Date.now()
    const photoIds = sectionForm.images.map((_,i) => `${id}-p${i}`)
    const ns = {id, title:sectionForm.title.trim(), body:sectionForm.body, photoIds}
    setSections(list => sectionForm.id ? list.map(x => x.id===id ? ns : x) : [...list, ns])
    const maxLen = Math.max(sectionForm.oldPhotoIds.length, photoIds.length)
    for (let i=0; i<maxLen; i++) {
      const key = manualPhotoKey(`${id}-p${i}`)
      if (i < photoIds.length) setSyncedValue(key, '', sectionForm.images[i])
      else setSyncedValue(key, '', '')
    }
    setSectionForm(null)
  }
  const deleteSection = (s) => {
    if (!window.confirm('이 매뉴얼 항목을 삭제할까요?')) return
    setSections(list => list.filter(x => x.id !== s.id))
    ;(s.photoIds||[]).forEach(pid => setSyncedValue(manualPhotoKey(pid), '', ''))
  }
  const moveSection = (index, dir) => {
    setSections(list => {
      const next = list.slice()
      const target = index + dir
      if (target < 0 || target >= next.length) return list
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  return (
    <div>
      <div style={{display:'flex',gap:6,marginBottom:14}}>
        <button className={`btn ${tab==='notice'?'btn-g':'btn-outline'}`} style={{padding:'6px 14px',fontSize:12}} onClick={()=>setTab('notice')}>공지·인수인계</button>
        <button className={`btn ${tab==='manual'?'btn-g':'btn-outline'}`} style={{padding:'6px 14px',fontSize:12}} onClick={()=>setTab('manual')}>운영 매뉴얼</button>
      </div>

      {tab==='notice' && (
        <div>
          <div style={{display:'flex',justifyContent:'flex-end',marginBottom:14}}>
            <button className="btn btn-g" onClick={openNewNotice}>+ 공지 작성</button>
          </div>
          {sorted.length===0 && <div className="empty-state">등록된 공지·인수인계가 없어요.</div>}
          {sorted.map(n => (
            <div key={n.id} className="card" style={{marginBottom:10}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8,marginBottom:6}}>
                <div style={{fontSize:12,color:'var(--text3)'}}>
                  <b style={{color:'var(--text2)'}}>{n.author==='원장님'?'원장님':`${n.author} 선생님`}</b> · {fmt(n.createdAt)}
                </div>
                {(isOwner || n.author===myIdentity) && (
                  <div style={{display:'flex',gap:4,flexShrink:0}}>
                    <button className="btn btn-outline" style={{padding:'3px 8px',fontSize:11}} onClick={()=>openEditNotice(n)}>수정</button>
                    <button className="btn btn-danger" style={{padding:'3px 8px',fontSize:11}} onClick={()=>deleteNotice(n)}>삭제</button>
                  </div>
                )}
              </div>
              <p style={{fontSize:13,color:'var(--text)',lineHeight:1.6,whiteSpace:'pre-wrap',margin:(n.hasPhoto||n.photoIds?.length)?'0 0 10px':0}}>{n.content}</p>
              {n.hasPhoto && <NoticePhoto noticeId={n.id} style={{maxWidth:'100%',maxHeight:240,borderRadius:'var(--radius)',display:'block',cursor:'pointer'}} onClick={setPreview}/>}
              {n.photoIds?.length>0 && (
                <div style={{display:'grid',gridTemplateColumns:`repeat(${Math.min(n.photoIds.length,3)},1fr)`,gap:6}}>
                  {n.photoIds.map(pid => (
                    <NoticePhoto key={pid} noticeId={pid} style={{width:'100%',aspectRatio:'1',objectFit:'cover',borderRadius:'var(--radius)',cursor:'pointer'}} onClick={setPreview}/>
                  ))}
                </div>
              )}
              {(n.comments||[]).length>0 && (
                <div style={{marginTop:12,paddingTop:10,borderTop:'0.5px solid var(--border)',display:'flex',flexDirection:'column',gap:8}}>
                  {n.comments.map(c => (
                    <div key={c.id} style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8}}>
                      <div style={{fontSize:12,color:'var(--text2)',lineHeight:1.5}}>
                        <b style={{color:'var(--text)'}}>{c.author==='원장님'?'원장님':`${c.author} 선생님`}</b> <span style={{color:'var(--text3)',fontSize:11}}>· {fmt(c.createdAt)}</span>
                        <div style={{whiteSpace:'pre-wrap'}}>{c.content}</div>
                      </div>
                      {(isOwner || c.author===myIdentity) && (
                        <button style={{background:'transparent',border:'none',color:'var(--text3)',fontSize:11,cursor:'pointer',flexShrink:0}} onClick={()=>deleteComment(n,c)}>삭제</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div style={{display:'flex',gap:6,marginTop:10}}>
                <input
                  type="text"
                  value={commentDrafts[n.id]||''}
                  onChange={e=>setCommentDrafts(d=>({...d,[n.id]:e.target.value}))}
                  onKeyDown={e=>{if(e.key==='Enter')addComment(n)}}
                  placeholder="댓글 달기"
                  style={{flex:1,minWidth:0,fontSize:12,padding:'7px 10px'}}
                />
                <button className="btn btn-g" style={{padding:'7px 12px',fontSize:12,flexShrink:0}} onClick={()=>addComment(n)}>등록</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab==='manual' && (
        <div>
          {isOwner && (
            <div style={{display:'flex',justifyContent:'flex-end',marginBottom:14}}>
              <button className="btn btn-g" onClick={openNewSection}>+ 항목 추가</button>
            </div>
          )}
          {sections.length===0 && <div className="empty-state">등록된 매뉴얼 항목이 없어요.</div>}
          {sections.map((s,i) => (
            <Collapsible key={s.id} title={s.title}>
              {s.body
                ? <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.7,whiteSpace:'pre-wrap',margin:'0 0 12px'}}>{s.body}</p>
                : <p style={{fontSize:13,color:'var(--text3)',margin:'0 0 12px'}}>아직 내용이 없어요.</p>}
              {s.photoIds?.length>0 && (
                <div style={{display:'grid',gridTemplateColumns:`repeat(${Math.min(s.photoIds.length,3)},1fr)`,gap:6,marginBottom:12}}>
                  {s.photoIds.map(pid => (
                    <ManualPhoto key={pid} photoId={pid} style={{width:'100%',aspectRatio:'1',objectFit:'cover',borderRadius:'var(--radius)',cursor:'pointer'}} onClick={setPreview}/>
                  ))}
                </div>
              )}
              {isOwner && (
                <div style={{display:'flex',gap:6}}>
                  <button disabled={i===0} style={{background:'transparent',border:'1px solid var(--border)',borderRadius:8,width:32,color:i===0?'var(--border)':'var(--text2)',cursor:i===0?'default':'pointer'}} onClick={()=>moveSection(i,-1)}>▲</button>
                  <button disabled={i===sections.length-1} style={{background:'transparent',border:'1px solid var(--border)',borderRadius:8,width:32,color:i===sections.length-1?'var(--border)':'var(--text2)',cursor:i===sections.length-1?'default':'pointer'}} onClick={()=>moveSection(i,1)}>▼</button>
                  <button className="btn btn-outline" style={{flex:1,padding:8,fontSize:12}} onClick={()=>openEditSection(s)}>수정</button>
                  <button className="btn btn-danger" style={{flex:1,padding:8,fontSize:12}} onClick={()=>deleteSection(s)}>삭제</button>
                </div>
              )}
            </Collapsible>
          ))}
        </div>
      )}

      {noticeForm && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setNoticeForm(null)}>
          <div className="modal">
            <div className="modal-title">공지·인수인계 {noticeForm.id?'수정':'작성'}</div>
            <div style={{marginBottom:10}}>
              <textarea value={noticeForm.content} onChange={e=>setNoticeForm(f=>({...f,content:e.target.value}))} rows={6} placeholder="전달할 내용을 적어주세요" style={{width:'100%',boxSizing:'border-box'}} autoFocus/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>사진 (선택, 최대 {MAX_NOTICE_PHOTOS}장)</label>
              {noticeForm.images.length>0 && (
                <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6,marginBottom:8}}>
                  {noticeForm.images.map((img,i) => (
                    <div key={i} style={{position:'relative'}}>
                      <img src={img} alt="" style={{width:'100%',aspectRatio:'1',objectFit:'cover',borderRadius:'var(--radius)',display:'block'}}/>
                      <button type="button" onClick={()=>removeNoticeImage(i)} style={{position:'absolute',top:4,right:4,width:20,height:20,borderRadius:'50%',border:'none',background:'rgba(0,0,0,.6)',color:'#fff',fontSize:12,lineHeight:'20px',padding:0,cursor:'pointer'}}>×</button>
                    </div>
                  ))}
                </div>
              )}
              {noticeForm.images.length<MAX_NOTICE_PHOTOS && <input type="file" accept="image/*" multiple onChange={onNoticeImageChange}/>}
              {noticeUploading && <span style={{fontSize:12,color:'var(--text3)'}}> 업로드 중…</span>}
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setNoticeForm(null)}>취소</button>
              <button className="btn btn-g" onClick={saveNotice}>{noticeForm.id?'수정 완료':'등록'}</button>
            </div>
          </div>
        </div>
      )}

      {sectionForm && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setSectionForm(null)}>
          <div className="modal">
            <div className="modal-title">{sectionForm.id ? '매뉴얼 항목 수정' : '매뉴얼 항목 추가'}</div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>제목</label>
              <input type="text" value={sectionForm.title} onChange={e=>setSectionForm(f=>({...f,title:e.target.value}))} placeholder="예: 결제 방법" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>내용</label>
              <textarea value={sectionForm.body} onChange={e=>setSectionForm(f=>({...f,body:e.target.value}))} rows={8} placeholder="절차나 안내 내용을 적어주세요" style={{width:'100%',boxSizing:'border-box'}}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>사진 (선택, 최대 {MAX_NOTICE_PHOTOS}장)</label>
              {sectionForm.images.length>0 && (
                <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6,marginBottom:8}}>
                  {sectionForm.images.map((img,i) => (
                    <div key={i} style={{position:'relative'}}>
                      <img src={img} alt="" style={{width:'100%',aspectRatio:'1',objectFit:'cover',borderRadius:'var(--radius)',display:'block'}}/>
                      <button type="button" onClick={()=>removeSectionImage(i)} style={{position:'absolute',top:4,right:4,width:20,height:20,borderRadius:'50%',border:'none',background:'rgba(0,0,0,.6)',color:'#fff',fontSize:12,lineHeight:'20px',padding:0,cursor:'pointer'}}>×</button>
                    </div>
                  ))}
                </div>
              )}
              {sectionForm.images.length<MAX_NOTICE_PHOTOS && <input type="file" accept="image/*" multiple onChange={onSectionImageChange}/>}
              {sectionUploading && <span style={{fontSize:12,color:'var(--text3)'}}> 업로드 중…</span>}
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setSectionForm(null)}>취소</button>
              <button className="btn btn-g" onClick={saveSection}>저장</button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="modal-backdrop" onClick={()=>setPreview(null)}>
          <img src={preview} alt="공지 사진 미리보기" style={{maxWidth:'90vw',maxHeight:'90vh',borderRadius:8}}/>
        </div>
      )}
    </div>
  )
}
