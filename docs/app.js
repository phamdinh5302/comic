const main=document.querySelector('main'), mem=localStorage
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const books=await fetch('books.json',{cache:'no-store'}).then(r=>r.json())
if(!books.length)books.push({id:'demo',name:'Ngọn đèn cuối biển',cover:'night.svg',desc:'Mỗi đêm, An thắp đèn cho tàu về bến. Đêm nay, có người đáp tín hiệu từ trên trời.',chapters:[{name:'Chương 1 · Tín hiệu',pages:['night.svg','signal.svg']}]})
const theme=document.querySelector('#theme')
document.body.classList.toggle('light',mem.theme==='light')
theme.onclick=()=>mem.theme=document.body.classList.toggle('light')?'light':'dark'
const url=b=>'#'+b.id
const read=b=>url(b)+'/'+Math.min(Number(mem['last'+b.id])||0,b.chapters.length-1)
const start=b=>mem['last'+b.id]?'Đọc tiếp':'Đọc ngay'
function render(){
 window.scrollTo(0,0)
 const [id,n]=location.hash.slice(1).split('/'), b=books.find(x=>x.id===id)
 if(!b){
 const f=books[0],saved=id==='saved'
 main.innerHTML=(saved?'':`<section class="hero"><small>${f.id==='demo'?'TRUYỆN MẪU':'MỚI CẬP NHẬT'}</small><h1>${esc(f.name)}</h1><p>${esc(f.desc.slice(0,140))}</p><nav><a class="btn primary" href="${read(f)}">▶　${start(f)}</a><a class="btn" href="${url(f)}">Chi tiết</a></nav></section>`)+`<div class="row"><h2>${saved?'Đã lưu':'Tất cả truyện'}</h2><input type="search" placeholder="Tìm tên truyện…" aria-label="Tìm truyện"></div><div class="grid"></div>`
 if(!saved&&f.id!=='demo')main.querySelector('.hero').style.backgroundImage='linear-gradient(90deg,#101831,#10183170),url('+f.cover+')'
 const input=main.querySelector('input')
 input.oninput=()=>main.querySelector('.grid').innerHTML=books.filter(x=>(!saved||mem['fav'+x.id])&&x.name.toLowerCase().includes(input.value.trim().toLowerCase())).map(x=>`<a class="card" href="${url(x)}"><img loading="lazy" src="${x.cover}" alt=""><strong>${esc(x.name)}</strong><span>${x.chapters.length} chương</span></a>`).join('')||'Chưa có truyện phù hợp.'
 input.oninput()
 return
 }
 const i=Number(n),c=b.chapters[i],key='fav'+id
 if(!c){
 main.innerHTML=`<img class="cover" src="${b.cover}" alt=""><h1>${esc(b.name)}</h1><p>${esc(b.desc)}</p><nav><a class="btn primary" href="${read(b)}">${start(b)}</a><button>${mem[key]?'♥ Đã lưu':'♡ Lưu truyện'}</button></nav><h2>Danh sách chương</h2>`+b.chapters.map((x,j)=>`<a class="chapter" href="#${id}/${j}">${esc(x.name)}</a>`).join('')
 main.querySelector('button').onclick=()=>{if(mem[key])delete mem[key];else mem[key]='1';render()}
 return
 }
 mem['last'+id]=i
 const next=i+1<b.chapters.length?`<a class="btn primary" href="#${id}/${i+1}">Sau →</a>`:`<a class="btn" href="#${id}">Mục lục</a>`
 main.innerHTML=`<div class="reader"><a href="#${id}">‹ ${esc(b.name)}</a><div class="row bar">${i?`<a href="#${id}/${i-1}">← Trước</a>`:' ' }<select aria-label="Chọn chương">${b.chapters.map((x,j)=>`<option ${i===j?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${next}</div>${c.drive?`<a target="_blank" rel="noopener" href="https://drive.google.com/file/d/${c.drive}/view${c.query}">Mở trong Google Drive ↗</a><iframe title="Đọc trên Drive" src="https://drive.google.com/file/d/${c.drive}/preview${c.query}"></iframe>`:c.pages.map(p=>`<img loading="lazy" src="${p}" alt="Trang truyện">`).join('')}<div class="row">${next}</div></div>`
 main.querySelector('select').onchange=e=>location.hash=id+'/'+e.target.selectedIndex
}
window.onhashchange=render
render()
