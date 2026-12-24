import {cloud} from "./cloud.js?v=27"
import {dressBanner} from "./seasons.js?v=20"
const main=document.querySelector('main'), mem=localStorage
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const jsonFile=async path=>{
 if(location.hostname==='vancac.pages.dev'&&path.startsWith('direct/')){
   try{
     const live=await fetch('https://phamdinh5302.github.io/comic/'+path,{cache:'no-cache',signal:AbortSignal.timeout(5000)})
     if(live.ok)return await live.json()
   }catch{}
 }
 const r=await fetch(path,{cache:'no-cache'})
 if(!r.ok)throw Error(path)
 return r.json()
}
const connection=cloud.init()
const [books,feed,taxonomy]=await Promise.all([jsonFile('books.json'),jsonFile('direct/feed.json').catch(()=>[]),jsonFile('direct/genres.json').catch(()=>({}))])
const el=id=>document.getElementById(id), html=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let scene
let visible=false
reduced.addEventListener('change',animate)
function animate(){
 const paused=reduced.matches
 html.classList.toggle('still',paused||document.hidden)
 reader?.schedule()
 const play=!paused&&!document.hidden&&!document.body.classList.contains('reading')&&visible
 if(html.classList.contains('modal-open')){scene?.freeze();return}
 if(play&&!scene){
   scene=create(el('land'))
   scene.set(html.dataset.world,html.dataset.time)
 }
 scene?.run(play)
}
function appearance(){
 const {world,time}=html.dataset
 el('realm').textContent=world==='jade'?'Tàng Thư Các':'Tinh Hà'
 for(const w of ['jade','orbit'])el(w).setAttribute('aria-pressed',w===world)
 el('theme').title=time==='day'?'Chuyển sang đêm':'Chuyển sang ngày'
 el('theme').setAttribute('aria-label',el('theme').title)
 scene?.set(world,time)
 if(html.dataset.season)dressBanner(Number(html.dataset.season),world)
}
for(const w of ['jade','orbit'])el(w).onclick=()=>{mem.world=html.dataset.world=w;appearance()}
el('theme').onclick=()=>{mem.timeOfDay=html.dataset.time=html.dataset.time==='day'?'night':'day';appearance()}
document.addEventListener('visibilitychange',animate)
const header=document.querySelector('header')
new ResizeObserver(()=>html.style.setProperty('--head',header.offsetHeight+'px')).observe(header)
let anchor=0
function reveal(){
 anchor=Math.max(0,scrollY)
 html.classList.remove('scroll-down')
}
window.addEventListener('scroll',()=>{
 const y=Math.max(0,Math.min(scrollY,document.documentElement.scrollHeight-innerHeight))
 if(y<=12||y<anchor-7)reveal()
 else if(y>anchor+14){
   if(y>header.offsetHeight)html.classList.add('scroll-down')
   anchor=y
 }
 reader?.schedule()
},{passive:true})
document.addEventListener('focusin',e=>{
 if(e.target.closest('header,.bar')&&e.target.matches(':focus-visible'))reveal()
})
appearance()
const url=b=>'#'+b.id
function resumeIndex(b){
 const last=Number(mem[cloud.scope('last'+b.id)])||0
 try{
   const saved=JSON.parse(mem[cloud.scope('place:'+b.id)]||'null')
   if(saved?.name&&saved.j===last){
     const index=b.chapters.findIndex(ch=>ch.name===saved.name)
     if(index>=0)return index
   }
 }catch{}
 return Math.min(last,b.chapters.length-1)
}
const read=b=>url(b)+'/'+resumeIndex(b)
const start=b=>{
 if(!mem[cloud.scope('last'+b.id)])return 'Đọc ngay'
 try{
   const r=JSON.parse(mem[cloud.scope('place:'+b.id)]||'null')
   if(r&&b.chapters[r.j]?.name===r.name&&r.j===Number(mem[cloud.scope('last'+b.id)]))return 'Đọc tiếp · Trang '+(r.page+1)
 }catch{}
 return 'Đọc tiếp'
}
const status=b=>b.chapters.length?b.chapters.length+' chương':'Sắp ra mắt'
const intro=b=>`<small>◆　${esc(b.genre||'Truyện tranh')}</small><h1>${esc(b.name)}</h1><div class="meta">${b.author?esc(b.author)+'　·　':''}${status(b)}</div><p>${esc(b.desc)}</p>`
const begin=b=>b.chapters.length?`<a class="btn primary" href="${read(b)}">${start(b)}　→</a>`:''
import {margins,create} from './atmosphere.js?v=27'
margins(el('drift'))
for(const type of ['dragstart'])main.addEventListener(type,e=>{
 if(e.target.closest('.pages,img'))e.preventDefault()
})
function chapterImages(c){
 if(c.drive)return `<iframe title="Nội dung chương" sandbox="allow-scripts allow-same-origin" src="https://drive.google.com/file/d/${encodeURIComponent(c.drive)}/preview${esc(c.query||'')}"></iframe>`
 return (c.drivePages||c.pages).map((page,i)=>{
 const src=c.drivePages?'https://lh3.googleusercontent.com/d/'+encodeURIComponent(page)+'=w1600':esc(page)
 return `<img decoding="async" draggable="false" data-page="${i}" referrerpolicy="no-referrer" loading="${i?'lazy':'eager'}" width="1024" height="1536" src="${src}" alt="Trang ${i+1}">`
 }).join('')
}
// Native lazy loading keeps later pages independent of the first CDN response.
main.addEventListener('load',event=>{
 const img=event.target
 if(!img.matches?.('.pages img'))return
 const section=img.closest('section')
 if(section?.dataset.source){
   section.dataset.loaded='true'
   delete section.dataset.unavailable
 }
 reader?.schedule()
},true)
main.addEventListener('error',event=>{
 const img=event.target
 if(!img.matches?.('.pages img'))return
 const section=img.closest('section')
 const row=document.createElement('div')
 row.className='row retry'
 row.dataset.page=img.dataset.page
 const button=document.createElement('button')
 button.className='chapter'
 button.textContent=img.alt+' chưa tải được · Thử lại'
 button.onclick=()=>{
   const src=img.src
   img.removeAttribute('src')
   row.replaceWith(img)
   img.src=src
 }
 row.append(button)
 if(section?.dataset.source){
   if(!section.dataset.loaded)section.dataset.unavailable='true'
   if(img.src.startsWith('https://')){
     const link=document.createElement('a')
     link.className='btn'
     link.href=img.src
     link.target='_blank'
     link.rel='noopener noreferrer'
     link.textContent='Mở ảnh trực tiếp ↗'
     row.append(link)
   }
 }
 img.replaceWith(row)
},true)
const perChapter=10
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
const titleKey=b=>norm(b.name).replace(/[^\p{L}\p{N}]/gu,'')
const seen=new Set(books.map(titleKey))
for(const b of feed){
 if(!chapterHost(b)||!/^web-[a-f0-9]{16}$/.test(b.id)||seen.has(titleKey(b)))continue
 seen.add(titleKey(b))
 books.push(b)
}
if(location.hash.length>1||location.search.includes('code='))await connection
const initialized=cloud.ready
cloud.apply(books)
const genreNames=b=>(b.genre||'Chưa phân loại').split(/[·,;|]/).map(x=>x.trim()).filter(Boolean)
const genres=new Map(Object.values(taxonomy).flat().map(g=>[norm(g),g]))
for(const b of books)for(const g of genreNames(b))if(!genres.has(norm(g)))genres.set(norm(g),g)
const number=new Intl.NumberFormat('vi-VN',{notation:'compact',maximumFractionDigits:1})
const localViews=b=>cloud.ready?(cloud.total(b.id).views||0):(Number(mem['views:'+b.id])||0)
const localLikes=b=>cloud.ready?(cloud.total(b.id).likes||0):(mem['like:'+b.id]?1:0)
function paginate(items,limit,requested,draw,container){
 const count=Math.max(1,Math.ceil(items.length/limit))
 const page=Math.min(count,Math.max(1,Math.floor(Number(requested))||1))
 const start=(page-1)*limit
 container.innerHTML=items.slice(start,start+limit).map((x,i)=>draw(x,start+i)).join('')||'<p>Chưa có nội dung phù hợp.</p>'
 const nav=el('pager')
 nav.hidden=count===1
 const button=(n,label,title)=>`<button data-n="${n}" aria-label="${title}" ${n===page?'aria-current="page"':''} ${n<1||n>count?'disabled':''}>${label}</button>`
 let links=button(page-1,'‹','Trang trước')
 const first=Math.max(1,Math.min(page-2,count-4))
 for(let j=first;j<=Math.min(count,first+4);j++)links+=button(j,j,'Trang '+j)
 nav.innerHTML=links+button(page+1,'›','Trang sau')
 nav.onclick=e=>{
   const n=Number(e.target.dataset.n)
   if(!n||n===page)return
   const query=new URLSearchParams({p:n})
   if(el('search')?.value)query.set('q',el('search').value)
   if(el('genre')?.value)query.set('genre',el('genre').value)
   location.hash=location.hash.slice(1).split('?')[0]+'?'+query
 }
 return start
}
const pager='<nav id="pager" aria-label="Phân trang"></nav>'
main.addEventListener('load',e=>{
 const img=e.target
 if(!img.matches?.('.jacket img'))return
 const ratio=img.naturalWidth/img.naturalHeight
 if(ratio>1.5||img.src.endsWith('/mountains.svg')){
   img.hidden=true
   img.parentElement.classList.add('missing')
 }else if(Math.abs(ratio-2/3)>.02){
   img.parentElement.style.setProperty('--backfill','url("'+img.src.replaceAll('"','%22')+'")')
 }
},true)
const views=b=>(b.importedViews||0)+localViews(b)
const likes=b=>(b.importedLikes||0)+localLikes(b)
function card(x){
 const count=x.count??x.chapters.length

 return `<a class="book-tile" href="${url(x)}">
 <div class="jacket" data-label="${esc(x.name)}" style="--place:${20+[...x.id].reduce((n,l)=>n+l.charCodeAt(0),0)%70}%"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(x.cover)}" alt=""></div>
 <strong>${esc(x.name)}</strong>
 <small>${count?count+' chương':'Sắp ra mắt'}</small>
 <small class="stats"><span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12Q12 -3 23 12Q12 27 1 12Z"/><circle cx="12" cy="12" r="3"/></svg>${number.format(views(x))}</span><span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21L3 12C-3 3 8 0 12 6C16 0 27 3 21 12Z"/></svg>${number.format(likes(x))}</span>${cloud.total(x.id).rating?'★ '+cloud.total(x.id).rating:''}</small></a>`
}
main.addEventListener('error',e=>{
 const img=e.target
 if(img.matches?.('.jacket img')){
   img.parentElement.classList.add('missing')
   img.hidden=true
 }else if(img.matches?.('.detail .cover')&&!img.src.endsWith('/mountains.svg'))img.src='mountains.svg'
},true)
history.scrollRestoration='manual'
let reader=null
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 html.classList.toggle('offstage',!visible)
 animate()
}).observe(el('vista'))
const settings=el('settings'),picker=el('picker')
const seasons=['Xuân','Hạ','Thu','Đông']
function applySeason(){
 const season=mem.season||'auto'
 const current=season==='auto'?Math.floor(((new Date().getMonth()+10)%12)/3):Number(season)
 html.dataset.season=current
 dressBanner(current,html.dataset.world)
 el('seasonList').innerHTML=['auto','0','1','2','3'].map((v,i)=>`<button data-season="${v}" aria-pressed="${season===v}">${i?seasons[i-1]:'Tự động · '+seasons[current]}</button>`).join('')
}
applySeason()
el('seasonList').onclick=e=>{
 if(!e.target.hasAttribute('data-season'))return
 mem.season=e.target.dataset.season
 applySeason()
}
const continuous=()=>mem.continuous!=='off'
const flow=el('flow')
flow.checked=continuous()
flow.onchange=()=>{
 mem.continuous=flow.checked?'on':'off'
 reader?.changeFlow()
}
let modalAnchor
const modalState=new MutationObserver(()=>{
 const open=!!document.querySelector('dialog[open]')
 html.classList.toggle('modal-open',open)
 animate()
})
for(const d of document.querySelectorAll('dialog'))modalState.observe(d,{attributeFilter:['open']})

function showDialog(d){
 modalAnchor={y:scrollY,hash:location.hash}
 d.showModal()
}
el('prefs').onclick=()=>showDialog(settings)
for(const d of [settings,picker,el("genreModal"),el("accountModal")]){
 d.onclose=()=>{
   if(modalAnchor?.hash===location.hash){
     window.scrollTo(0,modalAnchor.y)
     reveal()
     reader?.schedule()
   }
   modalAnchor=null
 }
 d.querySelector('.close').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
}
const filter=el('genre'),input=el('search'),genreModal=el('genreModal')
const toggleSearch=el('toggleSearch')
function searchMode(open){
 header.classList.toggle('search-open',open)
 toggleSearch.setAttribute('aria-expanded',String(open))
 if(open)input.focus()
 else input.blur()
}
toggleSearch.onclick=()=>searchMode(!header.classList.contains('search-open'))
input.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();searchMode(false)}}
function findBooks(){
 const q=new URLSearchParams()
 if(filter.value)q.set('genre',filter.value)
 if(input.value.trim())q.set('q',input.value.trim())
 const path=location.hash.startsWith('#saved')?'saved':''
 const hash='#'+path+(q.size?'?'+q:'')
 if(document.body.classList.contains('reading')||main.querySelector('.detail'))location.hash=hash
 else{
   history.replaceState(null,'',hash)
   drawLibrary(1)
   el('listStart').scrollIntoView()
   reveal()
 }
}
el('findBook').onsubmit=e=>{e.preventDefault();findBooks();searchMode(false)}
input.oninput=()=>{if(main.querySelector('.grid'))findBooks()}
let hoverTimer
filter.addEventListener('pointerenter',e=>{
 if(e.pointerType!=='mouse'||!matchMedia('(hover:hover)').matches)return
 hoverTimer=setTimeout(()=>{
   if(filter.matches(':hover')&&!document.querySelector('dialog[open]'))filter.click()
 },180)
})
filter.addEventListener('pointerleave',()=>clearTimeout(hoverTimer))
const genreOptions=[['','Tất cả'],...[...genres].sort((a,b)=>a[1].localeCompare(b[1],'vi'))]
filter.onclick=()=>{
 clearTimeout(hoverTimer)
 if(genreModal.open)return
 const box=el('genreList'),query=el('genreFilter')
 query.value=''
 query.oninput=()=>{
   const term=norm(query.value.trim())
   if(box.childElementCount&&box.dataset.term===term&&box.dataset.selected===filter.value)return
   box.dataset.term=term
   box.dataset.selected=filter.value
   box.innerHTML=genreOptions
    .filter(([k])=>k.includes(term))
    .map(([k,v])=>`<button data-value="${esc(k)}" aria-pressed="${k===filter.value}">${esc(v)}</button>`).join('')||'Không tìm thấy'
 }
 query.oninput()
 box.onclick=e=>{
   if(!e.target.hasAttribute('data-value'))return
   filter.value=e.target.dataset.value
   filter.textContent=genres.get(filter.value)||'Thể loại'
   modalAnchor=null
   genreModal.close()
   findBooks()
 }
 showDialog(genreModal)
}
// Read the actual CSS tracks, including empty auto-fill columns.
function capacity(grid){
 const tracks=getComputedStyle(grid).gridTemplateColumns
 const columns=Math.max(1,tracks.split(/\s+/).length)
 return Math.ceil(18/columns)*columns
}
const libraryLayout=new ResizeObserver(([{target}])=>{
 if(!target.isConnected)return
 const limit=capacity(target)
 if(limit===Number(target.dataset.limit))return
 const page=1+Math.floor(Number(target.dataset.start)/limit)
 const [path,query]=location.hash.split('?')
 const params=new URLSearchParams(query)
 if(page>1)params.set('p',page)
 else params.delete('p')
 history.replaceState(null,'',(path||'#')+(params.size?'?'+params:''))
 drawLibrary(page)
})
function drawLibrary(page){
 const saved=location.hash.startsWith('#saved')
 const items=books.filter(x=>(!filter.value||genreNames(x).some(g=>norm(g)===filter.value))&&(!saved||mem['fav'+x.id])&&norm(x.name).includes(norm(input.value.trim())))
 el('listStart').textContent=(genres.get(filter.value)||(saved?'Truyện đã lưu':'Tất cả truyện'))+' · '+items.length
 const grid=main.querySelector('.grid')
 const limit=capacity(grid)
 grid.dataset.limit=limit
 grid.dataset.start=paginate(items,limit,page,card,grid)
 libraryLayout.observe(grid)
}
function chooseChapter(b,index){
 const list=el('choices'),q=el('filter')
 q.value=''
 const names=b.chapters.map(c=>norm(c.name))
 let matches=[],offset=0
 const batch=32
 function draw(){
   const chunk=matches.slice(offset,offset+batch)
   const more=(n,label)=>`<button data-offset="${n}">${label}</button>`
   list.innerHTML=(offset?more(Math.max(0,offset-batch),'↑ Các chương trước'):'')+
     chunk.map(j=>`<button data-index="${j}" ${j===index?'aria-current="true"':''}>${esc(b.chapters[j].name)}<span>${j===index?'Đang đọc':'›'}</span></button>`).join('')+
     (offset+batch<matches.length?more(offset+batch,'Các chương sau ↓'):'')||'<p>Không tìm thấy chương.</p>'
   list.scrollTop=0
 }
 function results(){
   const term=norm(q.value.trim())
   matches=[]
   for(let j=0;j<names.length;j++){
     if(!names[j].includes(term))continue
     if(term&&names[j]==='chuong '+term)matches.unshift(j)
     else matches.push(j)
   }
   offset=term?0:Math.floor(index/batch)*batch
   draw()
 }
 q.oninput=results
 q.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button[data-index]')?.click()}
 list.onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   if(button.dataset.offset!==undefined){offset=Number(button.dataset.offset);draw();return}
   picker.close()
   const j=Number(button.dataset.index)
   if(j!==index)location.hash=b.id+'/'+j
 }
 results()
 showDialog(picker)
 list.querySelector('[aria-current]')?.scrollIntoView({block:'center'})
}
function chapterHost(chapter){
 if(!chapter?.source)return
 try{
   const u=new URL(chapter.source)
   if(u.protocol!=='https:'||u.username||u.password||u.port)return
   if(u.hostname==='nettruyenus.monster')return 'net'
   if(u.hostname==='www.baotangtruyen.vip')return 'bao'
 }catch{}
}

function embedChapter(section,chapter,host){
 section.classList.add('embedded',host)
 section.innerHTML=`<div class="frame-tools">
 <span>${host==='bao'?'Bảo Tàng Truyện':'NetTruyenUS'}</span>
 <button type="button" class="adjust" aria-expanded="false">Căn khung</button>
 <button type="button" class="native">Đọc từng ảnh</button>
 <a href="${esc(chapter.source)}" target="_blank" rel="noopener noreferrer">Mở chương ↗</a>
 <div class="offset" hidden><label>Ẩn phần đầu <input type="range" min="0" max="1500" step="5"></label>
 <button type="button">Tự động</button></div></div>
 <div class="window"><iframe title="${esc(chapter.name)}" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin" allow="camera 'none'; microphone 'none'; geolocation 'none'; autoplay 'none'" src="${esc(chapter.source)}"></iframe></div>`
 const offset=section.querySelector('.offset'),range=offset.querySelector('input')
 const win=section.querySelector('.window')
 const adjust=section.querySelector('.adjust')
 const sync=()=>range.value=Math.round(-parseFloat(getComputedStyle(win.firstElementChild).top))
 adjust.onclick=()=>{
   offset.hidden=!offset.hidden
   adjust.setAttribute('aria-expanded',String(!offset.hidden))
   sync()
 }
 range.oninput=()=>win.style.setProperty('--trim-top',range.value+'px')
 offset.querySelector('button').onclick=()=>{win.style.removeProperty('--trim-top');sync()}
 section.querySelector('.native').onclick=()=>{mem['imageMode:'+host]='direct';render()}
}

function mountReader(b,initial){
 const id=b.id,key=cloud.scope('place:'+id),chapters=b.chapters
 let saved
 try{saved=JSON.parse(mem[key]||'null')}catch{}
 let active=-1,last=initial,frame=0,timer=0,ready=false,record=null
 main.innerHTML=`<div class="reader"><a class="back">‹　${esc(b.name)}</a>
 <div class="bar"><div class="inscription" aria-hidden="true"><span class="jade-mark">Ngọc giản</span><span class="orbit-mark"></span></div>
 <a class="btn" id="previous"></a><button id="pick" aria-haspopup="dialog"><span></span>⌄</button><a class="btn primary" id="next"></a><div id="progress"></div></div>
 <div class="folio"><div class="pages"></div>
 <div class="rails" aria-hidden="true"><div><i></i></div><div><i></i></div></div></div><div class="row foot"></div></div>`
 const pages=main.querySelector('.pages'),foot=main.querySelector('.foot')
 el('pick').onclick=()=>chooseChapter(b,active)
 const toc=j=>'#'+id+'?p='+(Math.floor(j/perChapter)+1)
 const link=j=>'#'+id+'/'+j
 function footer(){
   foot.innerHTML=`<a class="btn" href="${toc(last)}">Mục lục</a>`+(last+1<chapters.length?`<a class="btn primary" href="${link(last+1)}">Chương tiếp →</a>`:'<span>Hết chương mới nhất</span>')
 }
 function append(j){
   last=j
   const chapter=chapters[j]
   const section=document.createElement('section')
   section.dataset.chapter=j
   const host=chapterHost(chapter)
   if(host&&mem['imageMode:'+host]==='frame'){
     embedChapter(section,chapter,host)
   }else{
   section.innerHTML=(pages.childElementCount?`<div class="divider">${esc(chapter.name)}</div>`:'')+chapterImages(chapter)
   if(host){
     const toggle=document.createElement('button')
     toggle.className='chapter'
     toggle.textContent='Đọc cả chương trong khung'
     toggle.onclick=()=>{mem['imageMode:'+host]='frame';render()}
     section.prepend(toggle)
   }
   }
   if(chapter.source)section.dataset.source='external'
   pages.append(section)
   footer()
 }
 function activate(j){
   if(active===j)return
   active=j
   mem[cloud.scope('last'+id)]=j
   if(location.hash!==link(j))history.replaceState(null,'',link(j))
   main.querySelector('.back').href=toc(j)
   main.querySelector('.orbit-mark').textContent='READER  /  '+String(j+1).padStart(2,'0')
   el('pick').querySelector('span').textContent=chapters[j].name
   el('pick').setAttribute('aria-label','Chọn chương · '+chapters[j].name)
   el('previous').href=j?link(j-1):toc(j)
   el('previous').textContent=j?'← Trước':'Mục lục'
   el('next').href=j+1<chapters.length?link(j+1):toc(j)
   el('next').textContent=j+1<chapters.length?'Sau →':'Mục lục'
 }
 function flush(){
   clearTimeout(timer)
   if(record){mem[key]=JSON.stringify(record);cloud.save(id,record)}
 }
 function update(){
   if(settings.open||picker.open||!ready||!pages.isConnected||location.hash!==link(active))return
   const line=innerHeight*.42
   let section=pages.firstElementChild
   while(section.nextElementSibling&&section.nextElementSibling.getBoundingClientRect().top<=line)section=section.nextElementSibling
   const j=Number(section.dataset.chapter)
   activate(j)
   if(section.classList.contains('embedded')){
     if(!record||record.j!==j){
       record={changed:Date.now(),j,page:0,ratio:0,top:true,hidden:false,name:chapters[j].name}
       flush()
     }
     return
   }
   const rect=section.getBoundingClientRect()
   el('progress').style.transform='scaleX('+Math.max(0,Math.min(1,(innerHeight-rect.top)/rect.height))+')'
   const nodes=section.querySelectorAll('[data-page]')
   if(nodes.length){
     let lo=0,hi=nodes.length-1
     while(lo<hi){
       const mid=(lo+hi)>>1
       if(nodes[mid].getBoundingClientRect().bottom<line)lo=mid+1
       else hi=mid
     }
     const pos=nodes[lo].getBoundingClientRect()
     record={changed:Date.now(),j,page:lo,ratio:(line-pos.top)/Math.max(1,pos.height),top:scrollY<4,hidden:html.classList.contains('scroll-down'),name:chapters[j].name}
     clearTimeout(timer);timer=setTimeout(flush,140)
   }
   if(continuous()&&(!pages.lastElementChild.dataset.source||pages.lastElementChild.dataset.loaded)&&!pages.lastElementChild.dataset.unavailable&&last+1<chapters.length&&pages.getBoundingClientRect().bottom<innerHeight+Math.min(800,innerHeight*.8)){
     append(last+1)
     schedule()
   }
 }
 function schedule(){
   if(frame||!ready)return
   frame=requestAnimationFrame(()=>{frame=0;update()})
 }
 function changeFlow(){
   if(!continuous()){
     while(last>active){pages.lastElementChild.remove();last--}
     footer()
   }
   schedule()
 }
 append(initial)
 activate(initial)
 const tools=pages.querySelector('.frame-tools')
 const controls=main.querySelector('.bar')
 const observer=new ResizeObserver(()=>{
   if(tools)pages.style.setProperty('--controls',(controls.offsetHeight+tools.offsetHeight)+'px')
   schedule()
 })
 if(tools){observer.observe(tools);observer.observe(controls)}
 else observer.observe(pages)
 function restore(){
   if(pages.firstElementChild.classList.contains('embedded')){
     const bar=main.querySelector('.bar')
     const top=bar.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(bar).top)
     window.scrollTo(0,Math.max(0,top))
     anchor=scrollY
     reveal()
   }
   const target=saved?.j===initial&&saved.name===chapters[initial].name&&!saved.top?pages.querySelector('[data-page="'+saved.page+'"]'):null
   if(target){
     const r=target.getBoundingClientRect()
     window.scrollTo(0,Math.max(0,scrollY+r.top+r.height*saved.ratio-innerHeight*.42))
     anchor=scrollY
     html.classList.toggle('scroll-down',!!saved.hidden)
   }
   ready=true
   update()
 }
 return {restore,schedule,changeFlow,flush,stop(){
   ready=false;observer.disconnect();cancelAnimationFrame(frame);flush()
 }}
}
window.addEventListener('pagehide',()=>reader?.flush())
document.addEventListener('visibilitychange',()=>{if(document.hidden)reader?.flush()})

let rendering=0
async function render(){
 libraryLayout.disconnect()
 const version=++rendering
 reader?.stop()
 reader=null
 if(picker.open)picker.close()
 if(settings.open)settings.close()
 searchMode(false)
 const [route,query]=location.hash.slice(1).split('?')
 const params=new URLSearchParams(query)
 const [id,n]=route.split('/'), b=books.find(x=>x.id===id)
 if(b?.source&&(!b.chapters||b.syncCount)){
   main.textContent='Đang tải danh sách chương…'
   try{
     cloud.merge(b,await jsonFile('direct/catalog/'+b.id+'.json?v='+(b.syncVersion||b.updated)))
   }catch{
     if(version===rendering){
       main.innerHTML='<button>Không tải được chương · Thử lại</button>'
       main.querySelector('button').onclick=render
     }
     return
   }
   if(version!==rendering)return
 }
 const i=Number(n),c=b?.chapters[i],key='fav'+id
 document.body.classList.toggle('reading',!!c)
 document.body.classList.toggle('inside',!!b||id==='saved')
 el('library').classList.toggle('active',id!=='saved')
 el('saved').classList.toggle('active',id==='saved')
 if(c){if(cloud.ready)cloud.hit(id);else mem['views:'+id]=localViews(b)+1}
 input.value=params.get('q')||''
 filter.value=params.get('genre')||''
 filter.textContent=genres.get(filter.value)||'Thể loại'
 if(!b){
 main.innerHTML=`<h2 id="listStart"></h2><div class="grid"></div>${pager}`
 drawLibrary(params.get('p'))
 }else if(!c){
 main.innerHTML=`<section class="detail" style="--art:url('${esc(b.banner||b.cover)}')"><img referrerpolicy="no-referrer" class="cover" src="${esc(b.cover)}" alt=""><article>${intro(b)}<div class="meta">${number.format(views(b))} lượt xem${b.importedFollowers?' · '+number.format(b.importedFollowers)+' theo dõi':''}</div><nav><button id="like"></button>${begin(b)}<button id="favorite"></button></nav></article></section><h2 id="listStart">Danh sách chương <span>${b.chapters.length}</span></h2><div id="chapters"></div>${pager}<section id="discussion"></section>`
 cloud.discuss(b,el("discussion"))
 const like=el('like')
 const refreshLike=()=>{
   like.textContent=((cloud.ready?cloud.liked(id):localLikes(b))?'♥':'♡')+' Thích · '+likes(b)
   like.setAttribute('aria-pressed',String(cloud.ready?cloud.liked(id):!!likes(b)))

 }
 like.onclick=async()=>{if(cloud.ready){await cloud.like(id);refreshLike();return}if(localLikes(b))delete mem['like:'+id];else mem['like:'+id]='1';refreshLike()}
 refreshLike()
 const fav=el('favorite')
 const refresh=()=>fav.textContent=mem[key]?'♥ Đã lưu':'♡ Lưu truyện'
 fav.onclick=()=>{if(mem[key])delete mem[key];else mem[key]='1';refresh()}
 refresh()
 paginate(b.chapters,perChapter,params.get('p'),(x,j)=>`<a class="chapter" href="#${id}/${j}"><strong>${esc(x.name)}</strong><span>${mem[cloud.scope('last'+id)]===String(j)?'Đang đọc　':''}${x.drive?'':(x.drivePages||x.pages).length+' trang'}　›</span></a>`,el('chapters'))
 if(!b.chapters.length)el('chapters').textContent='Chương đầu tiên sẽ được cập nhật tại đây.'
 }else{
 reader=mountReader(b,i)
 }
 if((params.has('p')||params.has('genre')||params.has('q'))&&el('listStart'))el('listStart').scrollIntoView()
 else window.scrollTo(0,0)
 reveal()
 reader?.restore()
 animate()
}
connection.then(()=>{
 if(!cloud.ready||initialized)return
 cloud.apply(books)
 for(const b of books)for(const g of genreNames(b))if(!genres.has(norm(g)))genres.set(norm(g),g)
 if(main.querySelector('.grid'))drawLibrary(new URLSearchParams(location.hash.split('?')[1]).get('p'))
 else if(!reader)render()
})
window.onhashchange=render
window.addEventListener('resize',animate)
render()
