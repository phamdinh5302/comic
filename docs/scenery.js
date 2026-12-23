import * as T from './vendor/three.js'

// The artwork stays in CSS, so the landscape also works without WebGL.
export function create(host){
 const canvas=document.createElement('canvas')
 const options={alpha:true,antialias:true,powerPreference:'low-power'}
 const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options)
 const renderer=context?new T.WebGLRenderer({...options,canvas,context}):software(canvas,host)
 host.append(renderer.domElement)
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.1,50)
 camera.position.z=10
 const uniforms={clock:{value:0},scale:{value:new T.Vector2()},offset:{value:new T.Vector2()},jade:{value:1},night:{value:0}}
 const air=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,depthTest:false,uniforms,
 vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform vec2 scale,offset;
 uniform float clock,jade,night;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fall(vec2 p,float x,float a,float b,float w){
   float mask=(1.-smoothstep(.25*w,w,abs(p.x-x)))*smoothstep(a,a+.03,p.y)*(1.-smoothstep(b-.04,b,p.y));
   return mask*noise(vec2(p.x*880.,p.y*32.+clock*7.));
 }
 void main(){
   vec2 p=v*scale+offset;
   float t=clock;
   float shore=mix(.30,.19,jade);
   float ripple=noise(vec2(p.x*68.+t*.8,p.y*390.+t*2.4)+noise(p*24.-t*.24)*1.7);
   float wave=smoothstep(.64,.95,ripple)*smoothstep(.015,.08,p.y)*(1.-smoothstep(shore-.06,shore,p.y));
   float haze=0.;
   if(jade>.5){
     vec2 q=p*vec2(6.,18.)-vec2(t*.105,0.);
     float fog=noise(q)*.62+noise(q*2.2+t*.05)*.28+noise(q*5.)*.1;
     haze=smoothstep(.35,.81,fog)*(1.-smoothstep(.01,.19,abs(p.y-.39)))*.24;
     if(night<.5)haze+=.42*(fall(p,.683,.19,.46,.021)+fall(p,.798,.19,.67,.025)+fall(p,.868,.21,.62,.012));
     else haze+=.44*(fall(p,.667,.19,.44,.02)+fall(p,.784,.19,.55,.028)+fall(p,.905,.29,.63,.018));
   }
   gl_FragColor=vec4(mix(vec3(1.),vec3(.66,.89,1.),night),haze+wave*.35);
 }`
 }))
 air.frustumCulled=false
 air.renderOrder=-5
 scene.add(air)
 const petals=new T.Group(), ships=new T.Group()
 scene.add(petals,ships,new T.HemisphereLight(0xffffff,0xffd6aa,2))
 const sun=new T.DirectionalLight(0xffffff,2)
 sun.position.set(3,6,4);scene.add(sun)
 const petal=new T.SphereGeometry(1,8,5)
 const colors=[0xffbec1,0xffdfbe,0xfff4da].map(color=>new T.MeshStandardMaterial({color,roughness:.8}))
 for(let i=0;i<24;i++){
   const m=new T.Mesh(petal,colors[i%3])
   m.scale.set(.052,.011,.024)
   m.position.z=Math.random()*5-2
   m.userData={u:Math.random(),v:Math.random(),k:.65+Math.random()*.7}
   petals.add(m)
 }
 const hull=new T.BufferGeometry()
 hull.setAttribute('position',new T.Float32BufferAttribute([.26,0,0,-.14,.05,0,-.21,0,.17,-.21,0,-.17,-.1,-.04,0],3))
 hull.setIndex([0,1,2,0,3,1,2,4,0,3,0,4,1,4,2,1,3,4])
 hull.computeVertexNormals()
 for(let i=0;i<3;i++){
   const ship=new T.Group()
   ship.add(new T.Mesh(hull,new T.MeshStandardMaterial({color:0x6982a5,metalness:.45,side:T.DoubleSide})))
   const tail=new T.Mesh(new T.ConeGeometry(.019,1.35,6),new T.MeshBasicMaterial({color:0x86edff,transparent:true,opacity:.72}))
   tail.rotation.z=Math.PI/2;tail.position.x=-.8;ship.add(tail)
   ship.position.z=-i*2;ship.rotation.x=.46;ship.rotation.z=.08
   ship.scale.setScalar(.72-i*.12)
   ships.add(ship)
 }
 let running=false,last=0,t=0,id,world
 function resize(){
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   const aspect=w/h,sx=Math.min(1,aspect/2.4),sy=Math.min(1,2.4/aspect)
   uniforms.scale.value.set(sx,sy)
   uniforms.offset.value.set((1-sx)*(world==='jade'?.81:.74),(1-sy)*(innerWidth<=850?.5:.74))
   camera.aspect=aspect;camera.updateProjectionMatrix()
   renderer.setSize(w,h,false)
 }
 new ResizeObserver(resize).observe(host)
 function frame(now){
   if(!running)return
   id=requestAnimationFrame(frame)
   if(now-last<40)return
   t+=Math.min(.08,(now-last)/1000);last=now
   uniforms.clock.value=t
   if(petals.visible)petals.children.forEach((m,i)=>{
     const {u,v,k}=m.userData,h=(10-m.position.z)*.728
     m.position.x=(((u+t*k*.029)%1)-.5)*h*camera.aspect*1.12+.23*Math.sin(t+i)
     m.position.y=(.5-(v+t*k*.046)%1)*h*1.12+.12*Math.cos(i+t)
     m.rotation.set(t*k,i+t*.77,t*.4+i)
   })
   else ships.children.forEach((m,i)=>{
     const u=(t*(.035-i*.005)+i*.38+.13)%1
     const h=(10-m.position.z)*.728
     m.position.x=(u-.5)*h*camera.aspect*1.5
     m.position.y=h*(.17+.105*i+(u-.5)*.13)
   })
   renderer.render(scene,camera, ...(context?[]:[uniforms,petals,ships]))
 }
 return {
   set(w,time){
     world=w
     petals.visible=w==='jade';ships.visible=!petals.visible
     uniforms.jade.value=+petals.visible;uniforms.night.value=+(time==='night')
     resize()
   },
   run(play){
     if(running===play)return
     running=play;renderer.domElement.hidden=!play
     if(play){last=performance.now();id=requestAnimationFrame(frame)}
     else cancelAnimationFrame(id)
   }
 }
}

// Project the same Three.js scene with the CPU if the browser has disabled WebGL.
function software(canvas){
 const ctx=canvas.getContext('2d')
 const point=new T.Vector3()
 function project(x,y,z,obj,camera){
   point.set(x,y,z).applyMatrix4(obj.matrixWorld).project(camera)
   return [(1+point.x)*canvas.width/2,(1-point.y)*canvas.height/2]
 }
 return {domElement:canvas,
 setSize(w,h){canvas.width=w;canvas.height=h},
 render(scene,camera,u,petals,ships){
   const w=canvas.width,h=canvas.height,t=u.clock.value
   const sw=w/u.scale.value.x,sh=h/u.scale.value.y
   ctx.clearRect(0,0,w,h)
   ctx.save()
   ctx.translate(-sw*u.offset.value.x,h-sh+sh*u.offset.value.y)
   const night=u.night.value
   if(petals.visible){
     for(let i=0;i<9;i++){
       const x=sw*((i*.237+t*.014)%1.5-.25),y=sh*(.54+.15*Math.sin(i*4+t*.16))
       ctx.save();ctx.translate(x,y);ctx.scale(sw*.25,sh*.078)
       const fog=ctx.createRadialGradient(0,0,0,0,0,1)
       fog.addColorStop(0,night?'#c0deff33':'#ffffff55');fog.addColorStop(1,'#ffffff00')
       ctx.fillStyle=fog;ctx.fillRect(-1,-1,2,2);ctx.restore()
     }
     const falls=night?[[.667,.56,.81],[.784,.45,.81],[.905,.37,.71]]:[[.683,.54,.81],[.798,.33,.81],[.868,.38,.79]]
     for(const [x,a,b] of falls)for(let j=0;j<26;j++){
       const k=(t*(.42+j%4*.08)+j*.618)%1
       ctx.fillStyle='rgba(235,251,255,'+Math.sin(k*Math.PI)*.32+')'
       ctx.fillRect(sw*(x+.008*Math.sin(j*17)),sh*(a+(b-a-.05)*k),1.3,sh*.045)
     }
   }
   for(let i=0;i<130;i++){
     const a=(1+Math.sin(t*1.9+i*4))*.16
     ctx.fillStyle='rgba(225,253,255,'+a+')'
     ctx.fillRect(sw*(.12+.73*((i*.618)%1)+.006*Math.sin(i+t)),sh*((petals.visible?.82:.71)+.115*((i*.43)%1)),sw*.009,1)
   }
   ctx.restore()
   scene.updateMatrixWorld();camera.updateMatrixWorld()
   if(petals.visible)petals.children.forEach((m,i)=>{
     const [x,y]=project(0,0,0,m,camera),[x1,y1]=project(1,0,0,m,camera)
     const r=Math.max(.6,Math.hypot(x1-x,y1-y))
     ctx.fillStyle=['#ffc1c0bf','#ffde9cbe','#fff2d9bd'][i%3]
     ctx.beginPath();ctx.ellipse(x,y,r,r*.46,Math.atan2(y1-y,x1-x),0,Math.PI*2);ctx.fill()
   })
   else ships.children.forEach(m=>{
     const pos=(x,y,z)=>project(x,y,z,m,camera)
     const a=pos(-1.46,0,0),b=pos(-.1,0,0)
     const trail=ctx.createLinearGradient(...a,...b)
     trail.addColorStop(0,'#83faff00');trail.addColorStop(1,'#c1ffff')
     ctx.strokeStyle=trail;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
     for(const side of [-1,1]){
       ctx.fillStyle=side===1?'#45567a':'#e3f4ff'
       ctx.beginPath();ctx.moveTo(...pos(.26,0,0));ctx.lineTo(...pos(-.21,0,side*.17));ctx.lineTo(...b);ctx.fill()
     }
   })
 }}
}
