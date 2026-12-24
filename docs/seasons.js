// Deterministic branches and orbital trails keep the edges clear of the title.
export function dressBanner(season,world){
 const host=document.getElementById('weather')
 if(host.dataset.key===world+season)return
 host.dataset.key=world+season
 let seed=31
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const orbit=world==='orbit'
 const palette=orbit?['#ff95f4','#53fff2','#ffb950','#9fceff']:['#ffb1c6','#76b54c','#ed6324','#eefaff']
 const hue=palette[season]
 let shapes=''
 function twig(x,y,angle,length,depth){
   const a=x+length*Math.cos(angle),b=y+length*Math.sin(angle)
   shapes+='<path d="M'+x+' '+y+' Q'+(x+a)/2+' '+(y-5)+' '+a+' '+b+'" fill="none" stroke="#422f2b" stroke-width="'+(depth*.96+.6)+'"/>'
   if(season===3)shapes+='<path d="M'+x+' '+(y-2)+' Q'+(x+a)/2+' '+(y-8)+' '+a+' '+(b-2)+'" stroke="#effaff" stroke-width="3" fill="none"/>'
   if(depth){
     for(const direction of [-1,1])twig(a,b,angle+direction*(.22+rand()*.55),length*(.56+rand()*.24),depth-1)
   }else if(season!==3){
     for(let j=0;j<6;j++){
       const size=.6+rand()*.75
       const color=rand()>.52?hue:['#fff1f0','#1e7452','#bb301b'][season]
       shapes+='<g transform="translate('+(a+rand()*20-10)+' '+(b+rand()*16-8)+') rotate('+rand()*360+') scale('+size+')" fill="'+color+'">'
       if(season===0){
         for(let k=0;k<5;k++)shapes+='<ellipse rx="2.6" ry="3.8" cy="3.2" transform="rotate('+k*72+')"/>'
         shapes+='<circle r="1.6" fill="#e89a45"/>'
       }else shapes+=season===1?'<path d="M0 0Q-8 8 0 20Q9 7 0 0"/>':'<path d="M0 8L-9 3 -5 1 -9 -6 -3 -4 0 -12 3 -4 9 -6 5 1 9 3Z"/>'
       shapes+='</g>'
     }
   }
 }
 if(orbit){
   for(let i=0;i<3;i++)shapes+='<path class="arc" d="M-20 '+(240+i*20)+' Q240 '+(15+i*16)+' 550 '+(46+i*11)+' T1230 '+(215+i*18)+'" stroke="'+hue+'" stroke-width="1.3" fill="none" opacity=".76" style="animation-delay:-'+i*3+'s"/>'
 }else{
   twig(-5,17,.32,95,5)
   twig(1205,2,2.55,64,4)
 }
 host.innerHTML='<svg viewBox="0 0 1200 500" preserveAspectRatio="none" aria-hidden="true">'+shapes+'</svg>'
 for(let i=0;i<(season===3?72:26);i++){
   const spark=document.createElement('i')
   spark.style.cssText='left:'+rand()*100+'%;--drift:'+(rand()*120-45)+'px;--d:'+(6+rand()*12)+'s;animation-delay:-'+rand()*20+'s;--s:'+(2+rand()*(season===3?4:7))+'px'
   host.append(spark)
 }
}
