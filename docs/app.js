const main=document.querySelector('main'), mem=localStorage
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const books=await fetch('books.json',{cache:'no-store'}).then(r=>r.json())
const el=id=>document.getElementById(id), html=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let scene, loading=false, paused=reduced.matches||mem.pause==='true'
function animate(){
 html.classList.toggle('still',paused||document.hidden)
 const bar=el('progress')
 if(bar){
   const area=main.querySelector('.pages')
   const top=area.getBoundingClientRect().top
   const progress=Math.min(1,Math.max(0,(innerHeight-top)/Math.max(1,area.offsetHeight)))
   bar.style.transform='scaleX('+progress+')'
 }
 const play=!paused&&!document.hidden&&!document.body.classList.contains('reading')&&scrollY<el('vista').offsetHeight+100
 if(el('motion').dataset.paused!==String(paused)){el('motion').textContent=paused?'▷':'Ⅱ';el('motion').dataset.paused=paused}
 el('motion').title=paused?'Bật hiệu ứng':'Tạm dừng hiệu ứng'
 el('motion').setAttribute('aria-label',el('motion').title)
 if(scene)scene.run(play)
 else if(play&&!loading){
 loading=true
 import('./scenery.js?v=8').then(({create})=>{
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
 animate()
},{passive:true})
document.addEventListener('focusin',e=>{
 if(e.target.closest('header,.bar')&&e.target.matches(':focus-visible'))reveal()
})
appearance()
const url=b=>'#'+b.id
const read=b=>url(b)+'/'+Math.min(Number(mem['last'+b.id])||0,b.chapters.length-1)
const start=b=>mem['last'+b.id]?'Đọc tiếp':'Đọc ngay'
const status=b=>b.chapters.length?b.chapters.length+' chương':'Sắp ra mắt'
const intro=b=>`<small>◆　${esc(b.genre||'Truyện tranh')}</small><h1>${esc(b.name)}</h1><div class="meta">${b.author?esc(b.author)+'　·　':''}${status(b)}</div><p>${esc(b.desc)}</p>`
const begin=b=>b.chapters.length?`<a class="btn primary" href="${read(b)}">${start(b)}　→</a>`:''
const ambient=el('ambient')
for(let i=0;i<26;i++){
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
 return `<img draggable="false" data-page="${i}" referrerpolicy="no-referrer" loading="${i?'lazy':'eager'}" width="1024" height="1536" src="${src}" alt="Trang ${i+1}">`
 }).join('')
}
main.addEventListener('error',event=>{
 const img=event.target
 if(!img.matches?.('.pages img'))return
 const button=document.createElement('button')
 button.className='chapter retry'
 button.textContent=img.alt+' chưa tải được · Thử lại'
 button.onclick=()=>{
   const src=img.src
   img.removeAttribute('src')
   button.replaceWith(img)
   img.src=src
 }
 img.replaceWith(button)
},true)
const perBook=8,perChapter=10
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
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
   location.hash=location.hash.slice(1).split('?')[0]+'?'+query
 }
}
const pager='<nav id="pager" aria-label="Phân trang"></nav>'
function card(x){
 return `<section class="card"><a href="${url(x)}"><img loading="lazy" src="${esc(x.cover)}" alt="${esc(x.name)}"></a><article>${intro(x)}<nav>${begin(x)}<a class="btn ${x.chapters.length?'':'primary'}" href="${url(x)}">Xem truyện　→</a></nav></article></section>`
}
function render(){
 const [route,query]=location.hash.slice(1).split('?')
 const params=new URLSearchParams(query)
 const [id,n]=route.split('/'), b=books.find(x=>x.id===id)
 const i=Number(n),c=b?.chapters[i],key='fav'+id
 document.body.classList.toggle('reading',!!c)
 document.body.classList.toggle('inside',!!b||id==='saved')
 el('library').classList.toggle('active',id!=='saved')
 el('saved').classList.toggle('active',id==='saved')
 if(!b){
 const saved=id==='saved'
 main.innerHTML=`<div class="row" id="listStart"><h2>${saved?'Truyện đã lưu':'Tất cả truyện'}</h2><input id="search" type="search" placeholder="Tìm tên truyện…" aria-label="Tìm truyện"></div><div class="grid"></div>${pager}`
 const input=el('search')
 input.value=params.get('q')||''
 const show=page=>paginate(books.filter(x=>(!saved||mem['fav'+x.id])&&norm(x.name).includes(norm(input.value.trim()))),perBook,page,card,main.querySelector('.grid'))
 input.oninput=()=>{
   const q=new URLSearchParams()
   if(input.value)q.set('q',input.value)
   history.replaceState(null,'','#'+route+(q.size?'?'+q:''))
   show(1)
 }
 show(params.get('p'))
 }else if(!c){
 main.innerHTML=`<section class="detail" style="--art:url('${b.banner||b.cover}')"><img class="cover" src="${esc(b.cover)}" alt=""><article>${intro(b)}<nav>${begin(b)}<button id="favorite"></button></nav></article></section><h2 id="listStart">Danh sách chương <span>${b.chapters.length}</span></h2><div id="chapters"></div>${pager}`
 const fav=el('favorite')
 const refresh=()=>fav.textContent=mem[key]?'♥ Đã lưu':'♡ Lưu truyện'
 fav.onclick=()=>{if(mem[key])delete mem[key];else mem[key]='1';refresh()}
 refresh()
 paginate(b.chapters,perChapter,params.get('p'),(x,j)=>`<a class="chapter" href="#${id}/${j}"><strong>${esc(x.name)}</strong><span>${mem['last'+id]===String(j)?'Đang đọc　':''}${x.drive?'':(x.drivePages||x.pages).length+' trang'}　›</span></a>`,el('chapters'))
 if(!b.chapters.length)el('chapters').textContent='Chương đầu tiên sẽ được cập nhật tại đây.'
 }else{
 mem['last'+id]=i
 const toc='#'+id+'?p='+(1+Math.floor(i/perChapter))
 const next=i+1<b.chapters.length?`<a class="btn primary" href="#${id}/${i+1}">Sau →</a>`:`<a class="btn" href="${toc}">Mục lục</a>`
 const prev=i?`<a class="btn" href="#${id}/${i-1}">← Trước</a>`:`<a class="btn" href="${toc}">Mục lục</a>`
 main.innerHTML=`<div class="reader"><a class="back" href="${toc}">‹　${esc(b.name)}</a><div class="bar"><div class="inscription" aria-hidden="true"><span class="jade-mark">Ngọc giản</span><span class="orbit-mark">READER &nbsp; / &nbsp; ${String(i+1).padStart(2,'0')}</span></div>${prev}<select aria-label="Chọn chương">${b.chapters.map((x,j)=>`<option ${i===j?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${next}<div id="progress"></div></div><div class="pages">${chapterImages(c)}</div><div class="row foot">${prev}${next}</div></div>`
 main.querySelector('select').onchange=e=>location.hash=id+'/'+e.target.selectedIndex
 }
 if(params.has('p')&&el('listStart'))el('listStart').scrollIntoView()
 else window.scrollTo(0,0)
 reveal()
 animate()
}
window.onhashchange=render
window.addEventListener('resize',animate)
render()
