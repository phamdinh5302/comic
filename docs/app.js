const main=document.querySelector('main'), mem=localStorage
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const books=await fetch('books.json',{cache:'no-store'}).then(r=>r.json())
const el=id=>document.getElementById(id), html=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let scene, loading=false, paused=reduced.matches||mem.pause==='true'
function animate(){
 const play=!paused&&!document.hidden&&!document.body.classList.contains('reading')&&scrollY<el('vista').offsetHeight+100
 el('motion').textContent=paused?'▷':'Ⅱ'
 el('motion').title=paused?'Bật hiệu ứng':'Tạm dừng hiệu ứng'
 el('motion').setAttribute('aria-label',el('motion').title)
 if(scene)scene.run(play)
 else if(play&&!loading){
 loading=true
 import('./scenery.js?v=5').then(({create})=>{
 scene=create(el('land'))
 scene.set(html.dataset.world,html.dataset.time)
 animate()
 }).catch(()=>{el('motion').hidden=true})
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
window.addEventListener('scroll',animate,{passive:true})
appearance()
const url=b=>'#'+b.id
const read=b=>url(b)+'/'+Math.min(Number(mem['last'+b.id])||0,b.chapters.length-1)
const start=b=>mem['last'+b.id]?'Đọc tiếp':'Đọc ngay'
const status=b=>b.chapters.length?b.chapters.length+' chương':'Sắp ra mắt'
const intro=b=>`<small>◆　${esc(b.genre||'Truyện tranh')}</small><h1>${esc(b.name)}</h1><div class="meta">${b.author?esc(b.author)+'　·　':''}${status(b)}</div><p>${esc(b.desc)}</p>`
const begin=b=>b.chapters.length?`<a class="btn primary" href="${read(b)}">${start(b)}　→</a>`:''
function driveChapter(c){
 const link='<a target="_blank" rel="noopener noreferrer" href="'+esc(c.folder)+'">Mở thư mục chương trên Drive ↗</a>'
 return link+c.drivePages.map((id,i)=>`<img data-id="${esc(id)}" referrerpolicy="no-referrer" loading="lazy" width="1024" height="1536" style="height:auto;aspect-ratio:auto 2/3" src="https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w1600" alt="Trang ${i+1}">`).join('')
}
main.addEventListener('error',event=>{
 const img=event.target
 if(!img.matches?.('img[data-id]'))return
 const id=encodeURIComponent(img.dataset.id)
 if(!img.dataset.retry){
   img.dataset.retry='yes'
   img.src='https://drive.google.com/thumbnail?id='+id+'&sz=w1600'
   return
 }
 const link=document.createElement('a')
 link.href='https://drive.google.com/file/d/'+id+'/view'
 link.className='chapter'
 link.target='_blank'
 link.rel='noopener noreferrer'
 link.textContent=img.alt+' · Xem trực tiếp trên Drive ↗'
 img.replaceWith(link)
},true)
function render(){
 window.scrollTo(0,0)
 const [id,n]=location.hash.slice(1).split('/'), b=books.find(x=>x.id===id)
 document.body.classList.toggle('reading',!!b?.chapters[Number(n)])
 document.body.classList.toggle('inside',!!b||id==='saved')
 el('library').classList.toggle('active',id!=='saved')
 el('saved').classList.toggle('active',id==='saved')
 animate()
 if(!b){
 const saved=id==='saved'
 main.innerHTML=`<div class="row"><h2>${saved?'Truyện đã lưu':'Tất cả truyện'}</h2><input type="search" placeholder="Tìm tên truyện…" aria-label="Tìm truyện"></div><div class="grid"></div>`
 const input=main.querySelector('input')
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
 input.oninput=()=>main.querySelector('.grid').innerHTML=books.filter(x=>(!saved||mem['fav'+x.id])&&norm(x.name).includes(norm(input.value.trim()))).map(x=>`<section class="card"><a href="${url(x)}"><img loading="lazy" src="${x.cover}" alt="${esc(x.name)}"></a><article>${intro(x)}<nav>${begin(x)}<a class="btn ${x.chapters.length?'':'primary'}" href="${url(x)}">Xem truyện　→</a></nav></article></section>`).join('')||'<p>Chưa có truyện phù hợp.</p>'
 input.oninput()
 return
 }
 const i=Number(n),c=b.chapters[i],key='fav'+id
 if(!c){
 main.innerHTML=`<section class="detail" style="--art:url('${b.banner||b.cover}')"><img class="cover" src="${b.cover}" alt=""><article>${intro(b)}<nav>${begin(b)}<button>${mem[key]?'♥ Đã lưu':'♡ Lưu truyện'}</button></nav></article></section><h2>Danh sách chương</h2>`+(b.chapters.map((x,j)=>`<a class="chapter" href="#${id}/${j}">${esc(x.name)}</a>`).join('')||'<p>Chương đầu tiên sẽ được cập nhật tại đây.</p>')
 main.querySelector('button').onclick=()=>{if(mem[key])delete mem[key];else mem[key]='1';render()}
 return
 }
 mem['last'+id]=i
 const next=i+1<b.chapters.length?`<a class="btn primary" href="#${id}/${i+1}">Sau →</a>`:`<a class="btn" href="#${id}">Mục lục</a>`
 main.innerHTML=`<div class="reader"><a href="#${id}">‹ ${esc(b.name)}</a><div class="row bar">${i?`<a href="#${id}/${i-1}">← Trước</a>`:' ' }<select aria-label="Chọn chương">${b.chapters.map((x,j)=>`<option ${i===j?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${next}</div>${c.drivePages?driveChapter(c):c.drive?`<a target="_blank" rel="noopener" href="https://drive.google.com/file/d/${c.drive}/view${c.query}">Mở trong Google Drive ↗</a><iframe title="Đọc trên Drive" src="https://drive.google.com/file/d/${c.drive}/preview${c.query}"></iframe>`:c.pages.map(p=>`<img loading="lazy" src="${p}" alt="Trang truyện">`).join('')}<div class="row">${next}</div></div>`
 main.querySelector('select').onchange=e=>location.hash=id+'/'+e.target.selectedIndex
}
window.onhashchange=render
render()
