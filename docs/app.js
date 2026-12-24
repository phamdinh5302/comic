import {dressBanner} from "./seasons.js?v=11"
const main=document.querySelector('main'), mem=localStorage
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const jsonFile=async path=>{
 const r=await fetch(path,{cache:'no-cache'})
 if(!r.ok)throw Error(path)
 return r.json()
}
const [books,feed]=await Promise.all([jsonFile('books.json'),jsonFile('feed.json').catch(()=>[])])
const el=id=>document.getElementById(id), html=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let scene, loading=false, paused=reduced.matches||mem.pause==='true'
let visible=false
function animate(){
 html.classList.toggle('still',paused||document.hidden)
 reader?.schedule()
 const play=!paused&&!document.hidden&&!document.body.classList.contains('reading')&&visible
 if(el('motion').dataset.paused!==String(paused)){el('motion').textContent=paused?'▷':'Ⅱ';el('motion').dataset.paused=paused}
 el('motion').title=paused?'Bật hiệu ứng':'Tạm dừng hiệu ứng'
 el('motion').setAttribute('aria-label',el('motion').title)
 if(scene)scene.run(play)
 else if(play&&!loading&&innerWidth>=900&&!navigator.connection?.saveData){
 const probe=document.createElement('canvas').getContext('webgl2')
 if(!probe){loading=true;return}
 probe.getExtension('WEBGL_lose_context')?.loseContext()
 loading=true
 import('./scenery.js?v=11').then(({create})=>{
 scene=create(el('land'))
 scene.set(html.dataset.world,html.dataset.time)
 animate()
 }).catch(()=>{console.warn('Không thể bật hiệu ứng phong cảnh')})
 }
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
el('motion').onclick=()=>{paused=!paused;mem.pause=paused;animate()}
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
const read=b=>url(b)+'/'+Math.min(Number(mem['last'+b.id])||0,b.chapters.length-1)
const start=b=>{
 if(!mem['last'+b.id])return 'Đọc ngay'
 try{
   const r=JSON.parse(mem['place:'+b.id]||'null')
   if(r&&b.chapters[r.j]?.name===r.name&&r.j===Number(mem['last'+b.id]))return 'Đọc tiếp · Trang '+(r.page+1)
 }catch{}
 return 'Đọc tiếp'
}
const status=b=>b.chapters.length?b.chapters.length+' chương':'Sắp ra mắt'
const intro=b=>`<small>◆　${esc(b.genre||'Truyện tranh')}</small><h1>${esc(b.name)}</h1><div class="meta">${b.author?esc(b.author)+'　·　':''}${status(b)}</div><p>${esc(b.desc)}</p>`
const begin=b=>b.chapters.length?`<a class="btn primary" href="${read(b)}">${start(b)}　→</a>`:''
const ambient=el('ambient')
for(let i=0;i<8;i++){
 const mote=document.createElement('i')
 mote.style.cssText=`--x:${(i*37)%100}%;--delay:-${i*3.71}s;--speed:${12+i%7*2}s;--size:${5+i%6}px`
 ambient.append(mote)
}
document.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase()
 if(k==='f12'||((e.ctrlKey||e.metaKey)&&(e.shiftKey||e.altKey)&&['i','j','c','k'].includes(k))||((e.ctrlKey||e.metaKey)&&k==='u'))e.preventDefault()
},true)
for(const type of ['contextmenu','dragstart'])main.addEventListener(type,e=>{
 if(e.target.closest('.pages,img'))e.preventDefault()
})
function chapterImages(c){
 if(c.drive)return `<iframe title="Nội dung chương" sandbox="allow-scripts allow-same-origin" src="https://drive.google.com/file/d/${encodeURIComponent(c.drive)}/preview${esc(c.query||'')}"></iframe>`
 return (c.drivePages||c.pages).map((page,i)=>{
 const src=c.drivePages?'https://lh3.googleusercontent.com/d/'+encodeURIComponent(page)+'=w1600':esc(page)
 return `<img decoding="async" draggable="false" data-page="${i}" referrerpolicy="no-referrer" loading="${i?'lazy':'eager'}" width="1024" height="1536" ${c.source&&i?'data-src':'src'}="${src}" alt="Trang ${i+1}">`
 }).join('')
}
// Only start the remaining remote requests after the first page is available.
main.addEventListener('load',event=>{
 const img=event.target
 if(!img.matches?.('.pages img[data-page="0"]'))return
 const section=img.closest('section[data-source]')
 if(!section)return
 for(const next of section.querySelectorAll('img[data-src]')){
   next.src=next.dataset.src
   delete next.dataset.src
 }
 reader?.schedule()
},true)
main.addEventListener('error',event=>{
 const img=event.target
 if(!img.matches?.('.pages img'))return
 const section=img.closest('section')
 if(section?.dataset.source){
   section.querySelector('.source-help').hidden=false
   if(img.dataset.page==='0')section.dataset.unavailable='true'
 }
 const button=document.createElement('button')
 button.className='chapter retry'
 button.dataset.page=img.dataset.page
 button.textContent=img.alt+' chưa tải được · Thử lại'
 button.onclick=()=>{
   if(section?.dataset.source&&img.dataset.page==='0'){
     delete section.dataset.unavailable
     section.querySelector('.source-help').hidden=true
   }
   const src=img.src
   img.removeAttribute('src')
   button.replaceWith(img)
   img.src=src
 }
 img.replaceWith(button)
},true)
const perBook=18,perChapter=10
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
const titleKey=b=>norm(b.name).replace(/[^\p{L}\p{N}]/gu,'')
const seen=new Set(books.map(titleKey))
for(const b of feed){
 if(!/^web-[a-f0-9]{16}$/.test(b.id)||seen.has(titleKey(b)))continue
 seen.add(titleKey(b))
 books.push(b)
}
const genreNames=b=>(b.genre||'Chưa phân loại').split(/[·,;|]/).map(x=>x.trim()).filter(Boolean)
const genres=new Map()
for(const b of books)for(const g of genreNames(b))if(!genres.has(norm(g)))genres.set(norm(g),g)
const number=new Intl.NumberFormat('vi-VN',{notation:'compact',maximumFractionDigits:1})
const views=b=>Number(mem['views:'+b.id])||0
const likes=b=>mem['like:'+b.id]?1:0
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
}
const pager='<nav id="pager" aria-label="Phân trang"></nav>'
function card(x){
 const count=x.count??x.chapters.length
 const source=x.sourceViews!=null
 return `<a class="book-tile" href="${url(x)}">
 <img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(x.cover)}" alt="">
 <strong>${esc(x.name)}</strong>
 <small>${count?count+' chương':'Sắp ra mắt'} · ${esc(genreNames(x)[0])}</small>
 <small title="Lượt xem ${source?'tại nguồn':'trên máy này'}">◉ ${number.format(source?x.sourceViews:views(x))} ${source?'nguồn':'máy'}　♥ ${likes(x)}</small></a>`
}
main.addEventListener('error',e=>{
 if(e.target.matches?.('.book-tile img,.detail .cover')&&!e.target.src.endsWith('/mountains.svg'))e.target.src='mountains.svg'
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
function showDialog(d){
 modalAnchor={y:scrollY,hash:location.hash}
 d.showModal()
}
el('prefs').onclick=()=>showDialog(settings)
for(const d of [settings,picker]){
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
function chooseChapter(b,index){
 const list=el('choices'),q=el('filter')
 q.value=''
 function results(){
   const term=norm(q.value.trim())
   list.innerHTML=b.chapters.map((c,j)=>({c,j})).filter(({c,j})=>norm(c.name).includes(term)||String(j+1)===term)
   .sort((a,z)=>(String(z.j+1)===term)-(String(a.j+1)===term))
   .map(({c,j})=>`<button data-index="${j}" ${j===index?'aria-current="true"':''}>${esc(c.name)}<span>${j===index?'Đang đọc':'›'}</span></button>`).join('')||'<p>Không tìm thấy chương.</p>'
   list.scrollTop=0
 }
 q.oninput=results
 q.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()}
 list.onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   picker.close()
   const j=Number(button.dataset.index)
   if(j!==index)location.hash=b.id+'/'+j
 }
 results()
 showDialog(picker)
 list.querySelector('[aria-current]')?.scrollIntoView({block:'center'})
}
function mountReader(b,initial){
 const id=b.id,key='place:'+id,chapters=b.chapters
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
   section.innerHTML=(pages.childElementCount?`<div class="divider">${esc(chapter.name)}</div>`:'')+chapterImages(chapter)
   if(chapter.source){
     section.dataset.source=chapter.source
     const help=document.createElement('div')
     help.hidden=true
     help.className='source-help'
     help.innerHTML=`Một số ảnh không tải được. <a class="btn primary" target="_blank" rel="noopener noreferrer" href="${esc(chapter.source)}">Mở ${esc(chapter.name)} tại nguồn ↗</a>`
     section.prepend(help)
   }
   pages.append(section)
   footer()
 }
 function activate(j){
   if(active===j)return
   active=j
   mem['last'+id]=j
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
   if(record)mem[key]=JSON.stringify(record)
 }
 function update(){
   if(settings.open||picker.open||!ready||!pages.isConnected||location.hash!==link(active))return
   const line=innerHeight*.42
   let section=pages.firstElementChild
   while(section.nextElementSibling&&section.nextElementSibling.getBoundingClientRect().top<=line)section=section.nextElementSibling
   const j=Number(section.dataset.chapter)
   activate(j)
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
     record={j,page:lo,ratio:(line-pos.top)/Math.max(1,pos.height),top:scrollY<4,hidden:html.classList.contains('scroll-down'),name:chapters[j].name}
     clearTimeout(timer);timer=setTimeout(flush,140)
   }
   if(continuous()&&!pages.lastElementChild.querySelector('img[data-src]')&&!pages.lastElementChild.dataset.unavailable&&last+1<chapters.length&&pages.getBoundingClientRect().bottom<innerHeight+Math.min(800,innerHeight*.8)){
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
 const observer=new ResizeObserver(schedule)
 observer.observe(pages)
 function restore(){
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
 const version=++rendering
 reader?.stop()
 reader=null
 if(picker.open)picker.close()
 if(settings.open)settings.close()
 const [route,query]=location.hash.slice(1).split('?')
 const params=new URLSearchParams(query)
 const [id,n]=route.split('/'), b=books.find(x=>x.id===id)
 if(b?.source&&!b.chapters){
   main.textContent='Đang tải danh sách chương…'
   try{
     b.chapters=await jsonFile('catalog/'+b.id+'.json?v='+b.updated)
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
 if(c)mem['views:'+id]=views(b)+1
 if(!b){
 const saved=id==='saved'
 main.innerHTML=`<div class="row" id="listStart"><h2>${saved?'Truyện đã lưu':'Tất cả truyện'}</h2><select id="genre" aria-label="Thể loại"><option value="">Tất cả thể loại</option>${[...genres].sort((a,b)=>a[1].localeCompare(b[1],'vi')).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select><input id="search" type="search" placeholder="Tìm tên truyện…" aria-label="Tìm truyện"></div><small class="counts-note">◉ Lượt xem tại nguồn hoặc trên máy này　·　♥ Lượt thích trên máy này</small><div class="grid"></div>${pager}`
 const input=el('search')
 input.value=params.get('q')||''
 const filter=el('genre')
 filter.value=params.get('genre')||''
 const show=page=>paginate(books.filter(x=>(!filter.value||genreNames(x).some(g=>norm(g)===filter.value))&&(!saved||mem['fav'+x.id])&&norm(x.name).includes(norm(input.value.trim()))),perBook,page,card,main.querySelector('.grid'))
 input.oninput=filter.onchange=()=>{
   const q=new URLSearchParams()
   if(filter.value)q.set('genre',filter.value)
   if(input.value)q.set('q',input.value)
   history.replaceState(null,'','#'+route+(q.size?'?'+q:''))
   show(1)
 }
 show(params.get('p'))
 }else if(!c){
 main.innerHTML=`<section class="detail" style="--art:url('${esc(b.banner||b.cover)}')"><img referrerpolicy="no-referrer" class="cover" src="${esc(b.cover)}" alt=""><article>${intro(b)}<div class="meta">${b.source?`<a href="${esc(b.source)}" rel="noopener noreferrer" target="_blank">${new URL(b.source).hostname} ↗</a> · `:''}${b.sourceViews!=null?b.sourceViews.toLocaleString('vi-VN')+' lượt xem tại nguồn · ':''}${views(b)} lượt đọc trên máy này</div><nav><button id="like"></button>${b.source?`<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(b.chapters[0].source)}">Đọc tại nguồn ↗</a>`:''}${begin(b)}<button id="favorite"></button></nav></article></section><h2 id="listStart">Danh sách chương <span>${b.chapters.length}</span></h2><div id="chapters"></div>${pager}`
 const like=el('like')
 const refreshLike=()=>{
   like.textContent=(likes(b)?'♥':'♡')+' Thích · '+likes(b)
   like.setAttribute('aria-pressed',String(!!likes(b)))
   like.title='Lượt thích trên máy này'
 }
 like.onclick=()=>{if(likes(b))delete mem['like:'+id];else mem['like:'+id]='1';refreshLike()}
 refreshLike()
 const fav=el('favorite')
 const refresh=()=>fav.textContent=mem[key]?'♥ Đã lưu':'♡ Lưu truyện'
 fav.onclick=()=>{if(mem[key])delete mem[key];else mem[key]='1';refresh()}
 refresh()
 paginate(b.chapters,perChapter,params.get('p'),(x,j)=>`<a class="chapter" href="#${id}/${j}"><strong>${esc(x.name)}</strong><span>${mem['last'+id]===String(j)?'Đang đọc　':''}${x.drive?'':(x.drivePages||x.pages).length+' trang'}　›</span></a>`,el('chapters'))
 if(!b.chapters.length)el('chapters').textContent='Chương đầu tiên sẽ được cập nhật tại đây.'
 }else{
 reader=mountReader(b,i)
 }
 if(params.has('p')&&el('listStart'))el('listStart').scrollIntoView()
 else window.scrollTo(0,0)
 reveal()
 reader?.restore()
 animate()
}
window.onhashchange=render
window.addEventListener('resize',animate)
render()
