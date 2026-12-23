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

// Precompute longitude, latitude, limb shading and the foreground occlusion mask.
// Only the longitude changes each frame. The projected sphere keeps a fixed light source.
function gasGiant(night){
 const size=320,disc=surface(size,size),ctx=disc.getContext('2d')
 const pixels=ctx.createImageData(size,size),data=pixels.data
 const ids=[],uv=[],weights=[]
 const cx=night?568:640,cy=night?65:111,r=night?91:149
 const tilt=-.27,cs=Math.cos(tilt),sn=Math.sin(tilt)
 const map=new Float32Array(512*256)
 for(let y=0;y<256;y++)for(let x=0;x<512;x++){
   const lon=x*tau/512
   const lat=y+7*Math.sin(lon*3+y*.095)+4*Math.cos(lon*8-y*.18)+1.4*Math.sin(lon*13+y*.46)
   map[y*512+x]=.51+.2*Math.cos(lat*.25)+.16*Math.sin(lat*.61+lon*4)+.09*Math.sin(lat*1.67)+.04*Math.sin(lon*34+lat*3)
 }
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const x=(i+.5)*2/size-1,y=(j+.5)*2/size-1,d=x*x+y*y
   if(d>=1)continue
   const X=cx+x*r,Y=cy+y*r
   const ring=night?97-(X-480)*.29:104-(X-490)*.3
   const lower=night?Math.max(0,Math.min(.36,(Y-ring-9)/35,(142-Y)/65)):0
   const opacity=Math.min(1,(1-d)*8,Math.max(lower,(ring-Y-6)/8),((night?647:682)-X)/24)
   if(opacity<=0)continue
   const z=Math.sqrt(1-d),a=x*cs+y*sn,b=y*cs-x*sn
   const k=(j*size+i)*4
   ids.push(k)
   uv.push(Math.floor((Math.atan2(a,z)/tau+.5)*512),Math.floor((Math.asin(b)/Math.PI+.5)*255))
   weights.push(.55+.45*Math.max(0,z*.6-x*.72-y*.2))
   data[k+3]=Math.round(185*opacity)
 }
 return (c,t)=>{
   const shift=Math.floor(t*17)
   for(let i=0;i<ids.length;i++){
     const k=ids[i],lon=(uv[2*i]+shift)&511
     const light=map[uv[2*i+1]*512+lon]*weights[i]
     data[k]=(night?30:64)+light*(night?174:195)
     data[k+1]=(night?40:147)+light*(night?121:123)
     data[k+2]=(night?111:200)+light*(night?160:70)
   }
   ctx.putImageData(pixels,0,0)
   c.drawImage(disc,cx-r,cy-r,r*2,r*2)
 }
}

// Wave crests advance toward the viewer. Match the shoreline and rock silhouettes
// of each panorama; keep the factory image behind the transparent water surface.
function lake(c,t,jade,night){
 const horizon=jade?271:230
 const depth=333-horizon
 c.save()
 c.beginPath()
 if(jade){
   c.moveTo(86,horizon);c.lineTo(657,horizon);c.lineTo(720,294)
   c.lineTo(681,325);c.lineTo(650,333);c.lineTo(189,333);c.lineTo(122,306)
 }else{
   c.moveTo(0,horizon);c.lineTo(485,horizon);c.lineTo(627,249)
   c.lineTo(530,312);c.lineTo(336,333);c.lineTo(0,333)
 }
 c.closePath();c.clip()
 const shadow=night?'#041333':jade?'#075c56':'#0656ac'
 const light=night?'#bdeaff':'#fffff3'
 const spread=jade?630:660
 for(let i=0;i<19;i++){
   const phase=(i/19+t*.121)%1
   const y=horizon+depth*(.04+.96*phase*phase)
   const height=(.34+phase*1.52)*(jade?1:1.2)
   const wave=(x)=>y+height*(Math.sin(.042*x+t*1.7+i*2)+.45*Math.sin(.099*x-t*2.2+i*4))
   const fade=Math.sin(phase*Math.PI)
   for(let j=0;j<10;j++){
     const x=(jade?90:0)+spread*((j*.1+i*.618+.017*Math.sin(i+j+t))%1)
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
     c.globalAlpha=fade*(.1+.32*gleam)
     c.fillStyle=shadow;c.fill()
     c.translate(0,-height*.92)
     c.globalAlpha=fade*(.11+.67*gleam**3)
     c.fillStyle=light;c.fill()
     c.translate(0,height*.92)
   }
 }
 for(let i=0;i<4;i++){
   const x=(jade?147:42)+i*142,y=horizon+depth*(.21+(i%3)*.18)
   for(let k=0;k<3;k++){
     const f=((t*.39+.26*i+k*.17)%1)
     c.beginPath();c.ellipse(x,y,3+f*54,.6+f*6,0,0,tau)
     c.lineWidth=.85*(1-f)+.25
     c.globalAlpha=.75*Math.sin(f*Math.PI);c.strokeStyle=light;c.stroke()
   }
 }
 c.restore()
}

export function atmosphere(host){
 const layer=surface(1,1),c=layer.getContext('2d')
 host.prepend(layer)
 const clouds=[cloudBank(false),cloudBank(true)],planets=[]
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
   planets[n]??=gasGiant(n)
   planets[n](c,t)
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
 function mountains(t,n){
   for(let i=0;i<7;i++){
     const x=((i*191+t*(10+4*(i%3)))%1210)-390
     const y=120+(i%4)*27+Math.sin(t*.7+i)*6
     c.globalAlpha=.45+.12*(i%3)
     c.drawImage(clouds[n],x,y,290+i*16,47+10*(i%3))
   }
   c.globalAlpha=1
   // Start at the lip, bend outwards, then descend along the rock face.
   const falls=n?
     [[540,174,265,4,531],[561,167,252,2,559],[624,216,268,2,619],[710,184,215,2,707],[689,133,161,2,684],[444,69,102,1,444]]:
     [[550,188,268,3,543],[561,185,261,2,555],[646,115,224,5,639],[634,119,234,3,625],[532,42,87,1,532],[560,42,74,1,560]]
   for(const [lip,a,b,w,x] of falls){
     for(let j=0;j<22;j++){
       const f=(j*.618+t*(.78+.11*(j%4)))%1
       const Y=a+(b-a)*f*f,X=x+(lip-x)*Math.exp(-f*7)+Math.sin(j*41)*w
       const len=Math.min(b-Y,3+f*23)
       const stream=c.createLinearGradient(0,Y,0,Y+len)
       stream.addColorStop(0,'#ffffff00')
       stream.addColorStop(.56,n?'#c4edff9c':'#ffffffad')
       stream.addColorStop(1,'#ffffff00')
       c.globalAlpha=.78*Math.sin(f*Math.PI)
       c.fillStyle=stream
       c.fillRect(X,Y,1.4,len)
     }
     c.globalAlpha=1
     if(b<264)continue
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
   for(let i=0;i<4;i++){
     const x=((t*89+i*269)%1100)-240,y=57+i*52+8*Math.sin(t+i)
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
     c.translate(-sw*u.offset.value.x,h-sh+sh*u.offset.value.y)
     c.scale(sw/800,sh/333)
     lake(c,t,u.jade.value,u.night.value)
     if(u.jade.value)mountains(t,u.night.value)
     else space(t,u.night.value)
     c.restore()
   }
 }
}
