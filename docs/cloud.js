const el=id=>document.getElementById(id)
const text=(tag,value)=>{const a=document.createElement(tag);a.textContent=value;return a}
const button=(label,action)=>{
 const a=text('button',label)
 a.type='button'
 a.onclick=async()=>{a.disabled=true;try{await action()}catch(e){alert(e.message)}finally{a.disabled=false}}
 return a
}
const check=({data,error})=>{if(error)throw error;return data}
let googleEnabled=false,db,user,admin=false,edits=[],books=[],stats={},mine={},pending={}
const scope=key=>(user?'account:'+user.id+':':'')+key
const requireUser=()=>{
 if(user)return true
 el('account').click()
 return false
}
async function init(){
 try{
  const config=await fetch('cloud-config.json',{cache:'no-store'}).then(r=>r.json())
  if(!config.url||!config.publishableKey)return
  const {createClient}=await import('./vendor/supabase-2.121.0.js')
  db=createClient(config.url,config.publishableKey,{auth:{flowType:'pkce'}})
  const settings=fetch(config.url+'/auth/v1/settings',{headers:{apikey:config.publishableKey}}).then(r=>r.json()).catch(()=>({}))
  const totals=db.rpc('comic_totals').then(r=>r)
  const updates=db.from('comic_edits').select('*').then(r=>r)
  const callback=new URLSearchParams(location.search).has('code')
  user=check(await db.auth.getSession()).session?.user
  if(callback&&user){
   const dest=sessionStorage.getItem('googleReturn')||''
   sessionStorage.removeItem('googleReturn')
   if(dest.startsWith('#'))history.replaceState(null,'',location.pathname+dest)
  }
  if(user){
   const [roles,history,votes]=await Promise.all([
    db.rpc('comic_claim_admin').then(check),
    db.from('comic_positions').select('*').then(check),
    db.from('comic_votes').select('*').then(check)
   ])
   admin=roles===true
   for(const row of history){
    const key=scope('place:'+row.book)
    let local
    try{local=JSON.parse(localStorage[key])}catch{}
    if(local?.changed>row.changed){
     check(await db.from('comic_positions').upsert({book:row.book,user_id:user.id,position:local,changed:local.changed}))
    }
    if(!local||row.changed>=(local.changed||0)){
     localStorage[key]=JSON.stringify(row.position)
     localStorage[scope('last'+row.book)]=row.position.j
    }
   }
   for(const v of votes)mine[v.book]=v
  }
  edits=check(await updates)
  googleEnabled=!!(await settings).external?.google
  for(const s of check(await totals))stats[s.book]=s
  el('account').hidden=false
  el('account').textContent=user?'Tài khoản':'Đăng nhập'
  el('account').onclick=profile
  cloud.ready=true
  db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.reload()})
 }catch(e){console.warn('Không thể kết nối tài khoản',e)}
}
function apply(items){
 books=items
 for(const {book,content} of edits){
  const index=items.findIndex(x=>x.id===book)
  if(content.removed){if(index>=0)items.splice(index,1);continue}
  if(index>=0){
   const original=items[index]
   if(original.source&&content.count<original.count&&content.updated<original.updated){
    content.syncCount=original.count
    content.syncVersion=original.updated
   }
   Object.assign(original,content,{id:book})
  }
  else items.unshift({...content,id:book})
 }
}
function merge(b,chapters){
 for(const chapter of chapters){
   if(!chapter.sequence)continue
   const [prefix,start,suffix,length]=chapter.sequence
   chapter.pages=Array.from({length},(_,i)=>prefix+(start+i)+suffix)
   delete chapter.sequence
 }
 if(!b.chapters)b.chapters=chapters
 else if(b.syncCount){
   const extra=chapters.filter(c=>Number(c.name.split(' ').pop())>b.last)
   b.chapters.push(...extra)
   b.count=b.chapters.length
   b.updated=b.syncVersion
   b.last=Number(chapters.at(-1).name.split(' ').pop())
   delete b.syncCount
   delete b.syncVersion
 }
}
function profile(){
 const box=el('profile')
 box.replaceChildren()
 if(!user){
  if(googleEnabled){
   const google=button('Đăng nhập bằng Google',async()=>{
    sessionStorage.setItem('googleReturn',location.hash)
    check(await db.auth.signInWithOAuth({provider:'google',options:{
     redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}
    }}))
   })
   google.className='btn primary'
   box.append(google)
  }
  const email=document.createElement('input')
  email.type='email'
  email.placeholder='Email của bạn'
  email.autocomplete='email'
  const note=text('p','Nhận liên kết đăng nhập qua email.')
  box.append(note,email,button('Gửi liên kết đăng nhập',async()=>{
   if(!email.value.trim()||!email.reportValidity())return
   check(await db.auth.signInWithOtp({email:email.value.trim(),options:{emailRedirectTo:location.origin+location.pathname}}))
   note.textContent='Kiểm tra email và mở liên kết trong trình duyệt này.'
  }))
 }else{
  box.append(text('p',user.email))
  if(admin)box.append(button('Quản trị truyện',()=>manage(box)))
  box.append(text('h3','Đọc gần đây'))
  for(const b of books.filter(b=>localStorage[scope('place:'+b.id)]).sort((a,b)=>JSON.parse(localStorage[scope('place:'+b.id)]).changed-JSON.parse(localStorage[scope('place:'+a.id)]).changed)){
   const link=text('a',b.name+' ›')
   link.href='#'+b.id+'/'+(localStorage[scope('last'+b.id)]||0)
   link.onclick=()=>el('accountModal').close()
   box.append(link)
  }
  box.append(button('Đăng xuất',async()=>check(await db.auth.signOut())))
 }
 el('accountModal').showModal()
}
async function manage(box){
 box.replaceChildren(button('＋ Thêm truyện',()=>editor(box,{id:crypto.randomUUID(),chapters:[]})))
 for(const b of books)box.append(button(b.name,async()=>{
  if(!b.chapters||b.syncCount){
   const root=location.hostname==='vancac.pages.dev'?'https://phamdinh5302.github.io/comic/':''
   const r=await fetch(root+'direct/catalog/'+b.id+'.json',{cache:'no-cache'})
   if(!r.ok)throw Error('Chưa tải được danh sách chương')
   merge(b,await r.json())
  }
  editor(box,structuredClone(b))
 }))
 for(const row of edits.filter(r=>r.content.removed))box.append(button('Khôi phục '+row.content.name,async()=>{
  const content={...row.content,removed:false}
  check(await db.from('comic_edits').upsert({book:row.book,content}))
  location.reload()
 }))
}
function editor(box,b){
 box.replaceChildren(button('‹ Danh sách',()=>manage(box)))
 const field=(label,value,large=false)=>{
  const input=document.createElement(large?'textarea':'input')
  input.value=value||''
  const title=text('label',label)
  title.append(input)
  box.append(title)
  return input
 }
 for(const [key,label] of Object.entries({name:'Tên truyện',genre:'Thể loại, ngăn cách bằng dấu phẩy',author:'Tác giả',cover:'Ảnh bìa HTTPS',desc:'Mô tả'})){
  const input=field(label,b[key],key==='desc')
  input.oninput=()=>b[key]=input.value.trim()
 }
 const list=document.createElement('div')
 const valid=v=>/^https:\/\/[^\s"'<>]+$/i.test(v)
 function chapters(){
  list.replaceChildren()
  b.chapters.forEach((c,i)=>{
   list.append(button(c.name,()=>edit(i)),button('Xóa chương',()=>{if(confirm('Xóa '+c.name+'?')){b.chapters.splice(i,1);chapters()}}))
  })
 }
 function edit(i){
  const c=b.chapters[i]||{}
  const name=field('Tên chương',c.name)
  const pages=field('Mỗi dòng một URL ảnh HTTPS hoặc liên kết tệp Drive',(c.pages||c.drivePages?.map(id=>'https://drive.google.com/file/d/'+id+'/view')||[]).join('\n'),true)
  box.append(button('Áp dụng chương',()=>{
   const urls=pages.value.trim().split(/\s+/)
   if(!name.value.trim()||!urls.every(valid))throw Error('Kiểm tra tên chương và URL ảnh')
   const ids=urls.map(v=>v.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/)?.[1])
   if(ids.some(Boolean)&&!ids.every(Boolean))throw Error('Hãy dùng cùng một loại liên kết')
   b.chapters[i]={name:name.value.trim(),...(ids.every(Boolean)?{drivePages:ids}:{pages:urls})}
   editor(box,b)
  }))
  name.focus()
 }
 async function publish(removed=false){
  if(!removed&&(!b.name||!(valid(b.cover)||/^images\/[\w.-]+$/.test(b.cover)||b.cover==='mountains.svg')))throw Error('Kiểm tra tên truyện và ảnh bìa')
  const content={...b,count:b.chapters.length,removed}
  check(await db.from('comic_edits').upsert({book:b.id,content}))
  location.reload()
 }
 chapters()
 box.append(button('Lưu và xuất bản',()=>publish()),button('Xóa truyện',async()=>{if(confirm('Xóa '+b.name+'?'))await publish(true)}),list,button('＋ Thêm chương',()=>edit(b.chapters.length)))
}
async function vote(book,patch){
 if(!requireUser())return
 const v={...mine[book],book,user_id:user.id,...patch}
 check(await db.from('comic_votes').upsert(v))
 mine[book]=v
 for(const s of check(await db.rpc('comic_totals')))stats[s.book]=s
}
async function discuss(b,box){
 if(!cloud.ready||!box)return
 const book=b.id
 box.replaceChildren()
 const t=stats[book]
 box.append(text('h2','Đánh giá · '+(t?.rating||'—')+'/5 ('+(t?.votes||0)+')'))
 const stars=document.createElement('nav')
 for(let i=1;i<=5;i++)stars.append(button(i<=mine[book]?.stars?'★':'☆',async()=>{await vote(book,{stars:i});if(user)discuss(b,box)}))
 box.append(stars,text('h2','Bình luận'))
 const body=document.createElement('textarea')
 body.placeholder='Viết bình luận…'
 body.maxLength=1000
 box.append(body,button('Gửi bình luận',async()=>{
  if(!requireUser()||!body.value.trim())return
  check(await db.from('comic_comments').insert({book,body:body.value.trim(),nickname:(user.user_metadata.full_name||'Bạn đọc').slice(0,80)}))
  discuss(b,box)
 }))
 const result=await db.from('comic_comments').select('*').eq('book',book).order('created',{ascending:false}).limit(50)
 if(result.error){box.append(text('p','Chưa tải được bình luận'));return}
 for(const row of result.data){
  const item=document.createElement('article')
  item.append(text('strong',row.nickname),text('p',row.body))
  if(admin||row.user_id===user?.id)item.append(button('Xóa',async()=>{check(await db.from('comic_comments').delete().eq('id',row.id));discuss(b,box)}))
  box.append(item)
 }
}
export const cloud={scope,merge,init,apply,discuss,ready:false,total:id=>stats[id]||{},liked:id=>!!mine[id]?.liked,
 async like(id){try{await vote(id,{liked:!mine[id]?.liked})}catch(e){alert(e.message)}},
 async hit(target){
  const {error}=await db.rpc('comic_hit',{target})
  if(!error){stats[target]??={};stats[target].views=(stats[target].views||0)+1}
 },
 save(book,position){
  if(!user||!cloud.ready)return
  clearTimeout(pending[book])
  const send=async()=>{
   const {error}=await db.from('comic_positions').upsert({book,user_id:user.id,position,changed:position.changed})
   if(error)console.warn('Chưa đồng bộ vị trí',error.message)
  }
  if(document.hidden)send()
  else pending[book]=setTimeout(send,700)
 }}
