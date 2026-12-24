export function dressBanner(season,world){
 const root=document.documentElement
 const night=Number(root.dataset.time==='night')
 root.style.setProperty("--atlas",`url("worlds/preview-${world}-${night}.webp?v=19")`)
 for(const [name,type] of [['scene','banner'],['room','room']]){
   root.style.setProperty('--'+name,`url("worlds/${world}-${season}-${type}-${night}.webp?v=19")`)
 }
 const weather=document.getElementById('weather')
 if(weather.childElementCount)return
 for(let i=0;i<10;i++){
   const mote=document.createElement('i')
   mote.style.cssText=`left:${i*10+3}%;--s:${4+i%5}px;--drift:${i%2?65:-70}px;--d:${9+i%6}s;animation-delay:-${i*3.7}s`
   weather.append(mote)
 }
}
