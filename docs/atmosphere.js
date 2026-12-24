// Common animation pass shared by WebGL and the projected Canvas renderer.
// Coordinates are relative to the uncropped 800 × 333 panorama.
function surface(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
const tau=2*Math.PI
function cloudBank(night){
 const cloud=surface(640,190),c=cloud.getContext('2d')
 for(let i=0;i<125;i++){
   const u=Math.random(), z=Math.sin(u*Math.PI)
   const x=44+550*u,y=124-(.3+Math.random()*.7)*z*66
   const radius=20+Math.random()*58
   const g=c.createRadialGradient(x,y,0,x,y,radius)
   g.addColorStop(0,night?'#deefff40':'#ffffff63')
   g.addColorStop(.52,night?'#bcd8ff21':'#fbfeff35')
   g.addColorStop(1,'#eafaff00')
   c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2)
 }
 c.globalCompositeOperation='destination-in'
 const fade=c.createLinearGradient(0,0,0,190)
 fade.addColorStop(0,'transparent');fade.addColorStop(.28,'white');fade.addColorStop(.61,'white');fade.addColorStop(1,'transparent')
 c.fillStyle=fade;c.fillRect(0,0,640,190)
 return cloud
}

// Coordinates follow each original image, before CSS cover cropping.
// Each lake is bounded by its shoreline, excluding rocks, bridges and lotus beds.
const water=[
 [
  {shore:[[45,272],[250,275],[460,279],[697,277],[585,321],[236,327],[178,305],[45,305]],falls:[[669,131,176,2,666]]},
  {shore:[[50,276],[246,276],[455,278],[637,276],[612,321],[220,322],[54,304]],falls:[[672,133,177,2,671]]}
 ],
 [
  {shore:[[216,274],[710,278],[730,322],[446,324],[366,299],[223,289]],falls:[[547,109,171,6,538],[586,100,164,6,578],[633,96,158,5,626],[501,193,229,5,494],[557,186,229,5,549],[603,185,224,5,595],[492,249,272,4,487]]},
  {shore:[[196,276],[682,278],[778,302],[761,325],[411,322],[326,296]],falls:[[552,108,170,5,541],[601,102,159,6,590],[638,93,157,5,629],[509,194,230,5,500],[576,186,228,5,568],[495,251,273,4,489]]}
 ],
 [
  {shore:[[241,301],[357,301],[399,315],[470,316],[460,329],[254,329]],falls:[[493,159,218,3,482],[476,250,290,3,468],[568,220,255,3,558]]},
  {shore:[[236,298],[349,300],[390,311],[462,314],[444,328],[235,328]],falls:[[493,158,215,3,484],[472,249,290,3,465],[562,220,255,3,553]]}
 ]
]
function lake(c,t,shore,night){
 const [left,horizon]=shore[0],depth=330-horizon
 const spread=shore[2][0]-left
 c.save()
 c.beginPath()
 for(const [x,y] of shore)c.lineTo(x,y)
 c.closePath();c.clip()
 const shadow=night?'#041333':'#075c56'
 const light=night?'#bdeaff':'#fffff3'
 for(let i=0;i<9;i++){
   const phase=(i/9+t*.055)%1
   const y=horizon+depth*(.04+.96*phase*phase)
   const height=(.34+phase*1.25)
   const wave=(x)=>y+height*(Math.sin(.042*x+t*1.7+i*2)+.45*Math.sin(.099*x-t*2.2+i*4))
   const fade=Math.sin(phase*Math.PI)
   for(let j=0;j<6;j++){
     const x=left+spread*((j*.165+i*.618+.017*Math.sin(i+j+t))%1)
     const len=(18+phase*37)*(1+.35*Math.cos(i*4+j*.8+t*2))
     const gleam=.5+.5*Math.sin(i*1.6+j*3.9+t*2.2)
     c.beginPath();c.moveTo(x,wave(x))
     for(let k=1;k<=8;k++){
       const u=x+len*k/8
       c.lineTo(u,wave(u))
     }
     for(let k=7;k>=0;k--){
       const u=x+len*k/8
       c.lineTo(u,wave(u)+Math.sin(k*Math.PI/8)*height*1.2)
     }
     c.closePath()
     c.globalAlpha=fade*(.06+.16*gleam)
     c.fillStyle=shadow;c.fill()
     c.translate(0,-height*.92)
     c.globalAlpha=fade*(.06+.32*gleam**3)
     c.fillStyle=light;c.fill()
     c.translate(0,height*.92)
   }
 }
 for(let i=0;i<2;i++){
   const x=left+spread*(.25+i*.41),y=horizon+depth*(.21+(i%3)*.18)
   for(let k=0;k<3;k++){
     const f=((t*.21+.26*i+k*.17)%1)
     c.beginPath();c.ellipse(x,y,3+f*54,.6+f*6,0,0,tau)
     c.lineWidth=.85*(1-f)+.25
     c.globalAlpha=.36*Math.sin(f*Math.PI);c.strokeStyle=light;c.stroke()
   }
 }
 c.restore()
}

// Rasterize each motif once. The small canvases also supply the fixed side gutters.
const motifs=new Map()
function motif(season,variant){
 const key=season*3+variant
 if(motifs.has(key))return motifs.get(key)
 const tile=surface(72,72),g=tile.getContext('2d')
 g.translate(36,36)
 g.lineJoin=g.lineCap='round'
 if(season===3){
   const ice=new Path2D()
   for(let i=0;i<6;i++){
     const a=i*tau/6
     const path=new Path2D(['M0 0V-31 M-9 -16L0 -24L9 -16 M-6 -9L0 -14L6 -9',
       'M0 0V-30 M-8 -19L0 -26L8 -19 M-10 -10L0 -18L10 -10 M0 -7L6 -4',
       'M0 0V-31 M-10 -12L0 -21L10 -12 M-4 -23L0 -28L4 -23 M0 -11L9 -5'][variant])
     ice.addPath(path,new DOMMatrix().rotate(a*180/Math.PI))
   }
   g.strokeStyle='#3977a9aa';g.lineWidth=6;g.stroke(ice)
   g.strokeStyle='white';g.lineWidth=3.6;g.stroke(ice)
 }else{
   const shape=new Path2D([
     'M0 27C-15 18 -29 -9 -10 -23Q-4 -28 0 -18Q9 -34 17 -18C26 -1 12 19 0 27Z',
     'M-2 26Q-32 1 7 -32Q22 3 -2 26Z',
     'M0 22L-20 25L-16 17L-31 7L-22 5L-25 -9L-9 0L-14 -23L-6 -17L0 -32L7 -16L13 -23L10 0L25 -9L22 5L31 7L17 17L20 25Z'
   ][season])
   const colors=[['#fff0ec','#ffacc5','#c74070'],['#d4ec70','#6da42f','#175437'],['#ffe37b','#f39819','#ab3411']][season]
   const grad=g.createLinearGradient(-16,-14,16,23)
   grad.addColorStop(0,colors[0]);grad.addColorStop(.4,colors[1]);grad.addColorStop(1,colors[2])
   g.fillStyle=grad;g.fill(shape);g.strokeStyle=colors[2]+'99';g.lineWidth=1.3;g.stroke(shape)
   g.strokeStyle=colors[0];g.lineWidth=1.6
   g.stroke(new Path2D(['M0 25Q-8 11 -7 1M1 23Q8 10 8 -6','M-5 32Q3 6 6 -26M0 12L-7 0M2 6L10 -5','M0 32V-24M0 17L-21 1M0 17L20 1M0 11L-9 -13M0 12L10 -14'][season]))
 }
 motifs.set(key,tile)
 return tile
}
function weather(c,t,w,h,season){
 const snow=season===3
 const count=Math.round([22,14,20,66][season]*Math.min(1,w/900+.24))
 for(let i=1;i<=count;i++){
   const z=.27+.73*(i*.618%1),drift=Math.sin(t*.83+i*83)
   const f=(t*[.09,.072,.097,.104][season]*z+i*.731)%1
   const x=((i*.387+f*[.17,.13,.31,.09][season]+.032*drift+1)%1)*w
   const size=(snow?5+16*z*z:9+17*z)*Math.min(1.25,h/300)
   c.save();c.translate(x,f*(h+50)-25)
   c.globalAlpha=.55+.45*z
   c.rotate(i+drift*.64+t*(i%2?1:-1)*z*(snow?.42:1.3))
   if(!snow)c.scale(.26+.74*Math.abs(Math.sin(i+t*z*2)),1)
   c.drawImage(motif(season,i%3),-size/2,-size/2,size,size)
   c.restore()
 }
}

export function margins(host){
 const root=document.documentElement
 const nodes=Array.from({length:22},(_,i)=>{
   const particle=document.createElement('span')
   particle.style.cssText=`--fraction:${(i*17)%83/100};--delay:-${(i*4.83)%16}s;--speed:${9+i%8}s;--size:${11+i%6*2}px`
   host.append(particle)
   return particle
 })
 const paint=()=>{
   const season=Number(root.dataset.season)
   if(root.dataset.world==='jade'){
     for(let j=0;j<3;j++)host.style.setProperty('--sprite'+j,'url('+motif(season,j).toDataURL()+')')
   }
   nodes.forEach((p,i)=>p.style.setProperty('--sprite','var(--sprite'+i%3+')'))
 }
 new MutationObserver(paint).observe(root,{attributeFilter:['data-world','data-season']})
 paint()
}

// Animate only the luminous matter in the illustrated portal, sun and planets.
// Feathered patches use the existing WebP, leaving the silhouette and foreground fixed.
function animateArtwork(c,t,img,season,night){
 if(!img?.naturalWidth)return
 const region=[
   [683,111,57,65],[798,101,79,84],night?[116,49,59,51]:null,[321,53,86,75]
 ][season]
 if(!region)return
 const [x,y,rx,ry]=region
 const patch=artPatch,ctx=patch.getContext('2d')
 ctx.clearRect(0,0,240,240)
 ctx.save()
 ctx.scale(120/rx,120/ry)
 ctx.translate(rx,ry)
 if(season===0){
   ctx.rotate(t*.24)
   ctx.drawImage(img,-x,-y,800,333)
 }else{
   ctx.rotate(season===3?-.38:0)
   // Drift successive bands at different rates within the planetary disc.
   for(let i=-12;i<12;i++){
     const v=i*ry/10
     const k=t*(.23+.04*Math.cos(i*.37))+i*.075
     const offset=rx*.25*Math.sin(k)
     ctx.save()
     ctx.beginPath();ctx.rect(-2*rx,v,4*rx,ry/10+.6);ctx.clip()
     ctx.translate(offset,0)
     if(season===3)ctx.rotate(.38)
     ctx.drawImage(img,-x,-y,800,333)
     ctx.restore()
   }
 }
 ctx.restore()
 ctx.globalCompositeOperation='destination-in'
 ctx.fillStyle=artFade;ctx.fillRect(0,0,240,240)
 ctx.globalCompositeOperation='source-over'
 c.save();c.globalAlpha=season===0?.82:.63
 c.drawImage(patch,x-rx,y-ry,rx*2,ry*2)
 c.restore()
}
const artPatch=surface(240,240)
const artFade=artPatch.getContext('2d').createRadialGradient(120,120,40,120,120,120)
artFade.addColorStop(0,'black');artFade.addColorStop(1,'transparent')

export function atmosphere(host){
 const layer=surface(1,1),c=layer.getContext('2d')
 host.prepend(layer)
 const clouds=[cloudBank(false),cloudBank(true)]
 const stars=Array.from({length:155},()=>[Math.random()*800,Math.random()*145,Math.random()])
 function space(t,n){
   for(const [x,y,s] of stars){
     if(x>470&&x<695)continue
     const a=.5+.5*Math.sin(t*(1.8+s*3)+x)
     const r=(.35+1.1*s)*a
     c.fillStyle=n?'#d6f8ff':'white'
     c.globalAlpha=(n?1:.76)*a
     c.beginPath();c.arc(x,y,r,0,tau);c.fill()
     if(s>.88){c.fillRect(x-3*r,y-.32,6*r,.64);c.fillRect(x-.32,y-4*r,.64,8*r)}
   }
   c.globalAlpha=1
   const season=Number(document.documentElement.dataset.season)
   c.save()
   const tint=['#ff8ade','#ffe280','#ff9854','#96eeff'][season]
   c.strokeStyle=tint
   c.globalAlpha=n?.68:.46
   if(season===0){
     for(let i=0;i<3;i++){
       const a=t*.52+i*2.09
       c.beginPath();c.arc(678,100,67+i*6,a,a+1.25);c.stroke()
     }
   }else if(season===3){
     c.translate(725,124);c.rotate(.4*Math.sin(t*.7))
     const beam=c.createLinearGradient(0,0,-280,0)
     beam.addColorStop(0,'#bcffffaa');beam.addColorStop(1,'#8dedff00')
     c.fillStyle=beam;c.beginPath();c.moveTo(0,0);c.lineTo(-280,-20);c.lineTo(-280,22);c.fill()
   }else{
     for(let i=0;i<22;i++){
       const k=(t*(season===1?.19:.33)+i*.618)%1
       const x=season===1?840-k*440:i*97%830,y=season===1?i*71%320:334-k*210
       c.globalAlpha=.8*Math.sin(k*Math.PI)
       c.beginPath();c.moveTo(x,y);c.lineTo(x+(season===1?32:3),y+4);c.stroke()
     }
   }
   c.restore()
   fleet(c,t*[.8,1.2,1,.62][season],n,tint)
   for(let i=0;i<2;i++){
     const k=((t+i*3.9)%7.8)/1.55
     if(k>1)continue
     const x=(i?830:452)-k*235,y=8+k*91
     c.globalAlpha=Math.sin(k*Math.PI)
     const tail=c.createLinearGradient(x,y,x+86,y-33)
     tail.addColorStop(0,'white');tail.addColorStop(.2,'#abf3ff');tail.addColorStop(1,'#98deff00')
     c.strokeStyle=tail;c.lineWidth=1.1;c.beginPath();c.moveTo(x,y);c.lineTo(x+86,y-33);c.stroke()
     c.fillStyle='white';c.beginPath();c.arc(x,y,1.6,0,tau);c.fill()
   }
   c.globalAlpha=1
 }
 function mountains(t,n,season){
   for(let i=0;i<7;i++){
     const x=((i*191+t*([10,7,13,5][season]+3*(i%3)))%1210)-390
     const y=60+(i%4)*43+Math.sin(t*.7+i)*6
     c.globalAlpha=(n?.23:.43)+.1*(i%3)
     c.drawImage(clouds[n],x,y,290+i*16,47+10*(i%3))
   }
   c.globalAlpha=1
   // Start at the lip, bend outwards, then descend along the rock face.
   const scene=water[season]?.[n]
   if(!scene)return
   lake(c,t,scene.shore,n)
   const falls=scene.falls
   cranes(c,t,n)
   for(const [lip,a,b,w,x] of falls){
     for(let j=0;j<22;j++){
       const f=(j*.618+t*(.78+.11*(j%4)))%1
       const Y=a+(b-a)*f*f,X=x+(lip-x)*Math.exp(-f*7)+Math.sin(j*41)*w
       const len=Math.min(b-Y,3+f*23)
       const stream=c.createLinearGradient(0,Y,0,Y+len)
       stream.addColorStop(0,'#ffffff00')
       stream.addColorStop(.56,n?'#c4edff9c':'#ffffffad')
       stream.addColorStop(1,'#ffffff00')
       c.globalAlpha=.52*Math.sin(f*Math.PI)
       c.fillStyle=stream
       c.fillRect(X,Y,1.4,len)
     }
     c.globalAlpha=1
     if(season!==1||b<264)continue
     for(let j=0;j<14;j++){
       const k=(t*1.5+j*.286)%1
       c.fillStyle='rgba(235,251,255,'+(.42*(1-k))+')'
       c.beginPath();c.arc(x+Math.cos(j*21)*k*19,b-3-12*Math.sin(k*Math.PI),1+k*2.4,0,tau);c.fill()
     }
     for(let j=0;j<3;j++){
       const f=(t*.55+j/3)%1
       c.strokeStyle='rgba(239,255,255,'+(.7*(1-f))+')';c.lineWidth=.8
       c.beginPath();c.ellipse(x,b+2+f*6,42*f,5*f,0,0,tau);c.stroke()
     }
   }
   for(let i=0;i<3;i++){
     const x=((t*[57,41,80][season]+i*269)%1100)-240,y=57+i*52+8*Math.sin(t+i)
     const ink=c.createLinearGradient(x,y,x+169,y)
     ink.addColorStop(0,'#ffffff00');ink.addColorStop(.7,'#ffffffbe');ink.addColorStop(1,'#ffffff00')
     c.strokeStyle=ink;c.lineWidth=.9;c.beginPath();c.moveTo(x,y)
     c.bezierCurveTo(x+86,y+21,x+98,y-25,x+170,y-7);c.stroke()
   }
 }
 return {
   resize(w,h){layer.width=w;layer.height=h},
   hide(hidden){layer.hidden=hidden},
   draw(t,u){
     const w=layer.width,h=layer.height,sw=w/u.scale.value.x,sh=h/u.scale.value.y
     c.clearRect(0,0,w,h);c.save()
     c.translate(-sw*u.offset.value.x,(h-sh)/2)
     c.scale(sw/800,sh/333)
     const season=Number(document.documentElement.dataset.season)
     if(u.jade.value)mountains(t,u.night.value,season)
     else {animateArtwork(c,t,u.art,season,u.night.value);space(t,u.night.value)}
     c.restore()
     if(u.jade.value)weather(c,t,w,h,season,u.night.value)

   }
 }
}

function cranes(c,t,night){
 c.save()
 for(let i=0;i<6;i++){
  const u=((t*35+674-i*20)%976)/976
  const x=u*976-80,y=48+Math.sin(u*7)*23+i*5+Math.cos(i*4+t)*4
  const flap=Math.sin(t*5.9+i*2.4),span=7+Math.cos(i)*2
  c.save()
  c.translate(x,y)
  c.rotate(.12*Math.cos(u*7))
  c.fillStyle=night?'#cadbf5':'#21323c'
  c.beginPath()
  c.moveTo(-span,flap*span)
  c.quadraticCurveTo(-4,-4+flap*3,0,0)
  c.quadraticCurveTo(4,-5+flap*4,span,flap*span*.83)
  c.quadraticCurveTo(3,-2+flap*3,.5,1.8)
  c.quadraticCurveTo(-4,-1+flap*2,-span,flap*span)
  c.fill()
  c.beginPath();c.ellipse(1,1,2.7,.7,-.16,0,tau);c.fill()
  c.restore()
 }
 c.restore()
}

const hull=new Path2D('M-26 -9L-9 -4L19 -1L28 2L-7 6L-18 4Z')
const deck=new Path2D('M-26 -9L-9 -4L17 -1L27 2L-12 1Z')
const fin=new Path2D('M-6 0L-21 8L8 3Z')
function fleet(c,t,n,tint){
 for(let i=0;i<3;i++){
  const u=(t*(.065+i*.019)+.27+i*.31)%1
  const x=1060*u-110,y=43+i*40-20*u+9*Math.sin(u*6+i)
  c.save();c.translate(x,y);c.scale(.46+i*.32,.46+i*.32)
  c.rotate(-.055+Math.cos(u*6+i)*.054)
  const trail=c.createLinearGradient(-116,0,-16,0)
  trail.addColorStop(0,'#009fff00');trail.addColorStop(.7,tint+'aa');trail.addColorStop(1,'#d9ffff')
  c.fillStyle=trail
  c.beginPath();c.moveTo(-120,4);c.lineTo(-14,-1);c.lineTo(-14,4);c.fill()
  c.fillStyle='#122746';c.fill(hull)
  c.fillStyle='#d2ecff';c.fill(deck)
  c.fillStyle='#668bb2';c.fill(fin)
  c.fillStyle='#005ca1';c.fillRect(6,-1,11,1.5)
  c.fillStyle='#9cffff';c.fillRect(-17,2,12,1)
  const g=c.createRadialGradient(-17,2,0,-17,2,11+Math.sin(t*7))
  g.addColorStop(0,'white');g.addColorStop(.2,'#5dfbff');g.addColorStop(1,'#107dff00')
  c.fillStyle=g;c.fillRect(-30,-11,26,26)
  c.restore()
 }
}

export function create(host){
 const fx=atmosphere(host)
 const u={scale:{value:{}},offset:{value:{}},jade:{},night:{}}
 let running=false,last=0,id,t=0
 function resize(){
  const w=host.clientWidth,h=host.clientHeight
  if(!w||!h)return
  if(!u.jade.value){
   const src='worlds/orbit-'+document.documentElement.dataset.season+'-banner-'+u.night.value+'.webp?v=20'
   if(u.art?.getAttribute('src')!==src){u.art=new Image();u.art.src=src}
  }
  const ratio=u.jade.value&&document.documentElement.dataset.season==='3'?1774/439:1402/555
  const x=Math.min(1,w/h/ratio),y=Math.min(1,ratio*h/w)
  u.scale.value={x,y}
  u.offset.value.x=(1-x)*parseFloat(getComputedStyle(host).backgroundPositionX)/100
  const k=Math.min(1.5,devicePixelRatio,1220/w,610/h)
  fx.resize(Math.round(w*k),Math.round(h*k))
 }
 new ResizeObserver(resize).observe(host)
 new MutationObserver(resize).observe(document.documentElement,{attributes:true,attributeFilter:['data-season']})
 function frame(now){
  if(!running)return
  id=requestAnimationFrame(frame)
  if(now-last<32)return
  t+=Math.min(.085,(now-last)/1000);last=now
  fx.draw(t,u)
 }
 return {
  set(world,time){u.jade.value=+(world==='jade');u.night.value=+(time==='night');resize()},
  freeze(){running=false;cancelAnimationFrame(id)},
  run(play){
   if(running===play)return
   running=play;fx.hide(!play)
   if(play){last=performance.now();id=requestAnimationFrame(frame)}
   else cancelAnimationFrame(id)
  }
 }
}
