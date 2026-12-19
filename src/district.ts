import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {rr} from './textures'

// Static batches by finish, with world-scale UVs. The same silhouettes reach the road mirror.
export function district(scene:T.Scene, brick:T.Material, steel:T.Material, concrete:T.Material){
  const groups=new Map<T.Material,T.BufferGeometry[]>()
  const flat=(color:number)=>new T.MeshBasicMaterial({color})
  const charcoal=flat(0x0d1116), iron=flat(0x1b2027), slate=flat(0x272e33)
  const beacon=new T.MeshBasicMaterial({color:new T.Color(1.4,.008,.001)}) // steady obstruction lights
  const glass=[charcoal,iron,slate,flat(0x36414a),flat(0xffaf60),flat(0xaf774b)]
  const lit=new T.MeshBasicMaterial({color:new T.Color(5,2.2,.78)})
  const put=(m:T.Material,g:T.BufferGeometry)=>{
    if(!groups.has(m))groups.set(m,[])
    groups.get(m)!.push(g)
  }
  function block(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    const geo=new T.BoxGeometry(w,h,d)
    const {position:p,normal:n,uv}=geo.attributes
    for(let i=0;i<p.count;i++)uv.setXY(i,(n.getX(i)?p.getZ(i)+z:p.getX(i)+x)/5,(n.getY(i)?p.getZ(i):p.getY(i)+y)/5)
    put(m,geo.rotateZ(angle).translate(x,y,z))
  }
  function shaft(m:T.Material,x:number,z:number,y:number,h:number,r:number,top=r){
    put(m,new T.CylinderGeometry(top,r,h,12).translate(x,y+h/2,z))
  }
  // Occupied bays cluster by floor. Deep opaque frames stand proud of the glazing.
  function mill(x:number,z:number,h:number,w:number,m:T.Material){
    block(m,x,h/2,z,w,h,8)
    block(steel,x,h,z,w+.24,.25,8.3)
    const face=z+4.06
    for(let col=x-w/2+1.6;col<x+w/2-.9;col+=3){
      block(concrete,col-1.45,h/2,face,.25,h,.38)
      for(let y=3.7;y<h-1;y+=3.5){
        // one glazing tone per bay with rare odd panes; whole rooms light up, never single tiles
        const warm=rr(0,1)>.88, tone=Math.floor(rr(0,3)), boarded=rr(0,1)<.22
        block(charcoal,col,y,face,2.55,2,.15)
        block(steel,col,y-.96,face,2.65,.14,.55)
        for(let i=0;i<5;i++)for(let j=0;j<3;j++)
          block(boarded?charcoal:glass[warm?(rr(0,1)>.12?4+(i%2):tone):(rr(0,1)<.9?tone:Math.floor(rr(0,4)))],col-.96+i*.48,y-.6+j*.6,face+.09,.43,.54,.04)
      }
    }
  }
  mill(-8,-12,8,9,brick);mill(11,-17,12,11,brick)
  mill(-12,-25,17,13,concrete);mill(6,-43,10,20,brick)
  // Depth bands (2.8): near canyon, mid tenement, far hazed silhouettes, horizon blueprint (unfinished.ts).
  // Each band sits closer to the sky glow in value so nothing past the bridge outranks door 03.
  let seed=11
  const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
  const far=flat(0x2c2c31)
  // Mid band: one tenement block, punched windows, about 1 in 12 lit warm.
  {
    const x=-5.5,z=-34,w=7,h=13.5,face=z+3.02
    block(slate,x,h/2,z,w,h,6)
    block(iron,x,h+.15,z,w+.3,.3,6.3)
    for(let y=2.2;y<h-1;y+=2.6)for(let c=x-w/2+.9;c<x+w/2-.5;c+=1.35)
      block(rnd()<1/12?glass[5]:charcoal,c,y,face,.62,1.05,.06)
    block(far,x+2,h+1.1,z-1,.06,2.2,.06)
  }
  // Far band: flat silhouettes with rooftop clutter; windows almost all dark.
  for(let i=0;i<19;i++){
    const x=i*4-35,h=rr(8,25),z=rr(-77,-57)
    block(far,x,h/2,z,5,h,6)
    if(rnd()<.35)block(glass[5],x+Math.floor(rnd()*3)-1,h-2-2*Math.floor(rnd()*3),z+3.1,.56,.7,.15)
    if(i%4===0)shaft(far,x,z,h,7,.5,.25)
    const r=rnd()
    if(r<.4){ // water tank on legs
      const tx=x+rnd()*2-1,tz=z+rnd()*2-1
      for(const [a,b] of [[-.6,-.6],[.6,-.6],[-.6,.6],[.6,.6]])block(far,tx+a,h+.6,tz+b,.12,1.2,.12)
      shaft(far,tx,tz,h+1.2,1.8,.85)
      put(far,new T.ConeGeometry(.9,.5,12).translate(tx,h+3.25,tz))
    }else if(r<.75){ // antenna mast pair
      block(far,x-1.2,h+2.2,z,.08,4.4,.08); block(far,x+.9,h+1.4,z+.6,.06,2.8,.06)
      block(far,x-1.2,h+3.6,z,.9,.05,.05)
    }else block(far,x+rnd()*2-1,h+.5,z,1.6,1,1.4) // plant room
  }
  // One idle tower crane over the far blocks, jib parked away from the street axis.
  {
    const cx=-27,cz=-70,H=30
    block(far,cx,H/2,cz,.7,H,.7)
    for(let y=1;y<H;y+=2)block(far,cx,y,cz+.36,.05,2.6,.05,.7)
    block(far,cx-3,H+.3,cz,18,.45,.45)
    block(far,cx+4.8,H-.4,cz,2,1.3,1)
    block(far,cx,H+1.6,cz,.3,2.2,.3)
    block(far,cx-10,H-5,cz,.04,10.4,.04)
  }
  // Triangulated transmission mast with offset service galleries
  const tx=-.47,tz=-38
  shaft(iron,tx,tz,0,18,.46,.14)
  for(const side of [-1,1])block(iron,tx+side*.85,8,tz,.12,16,.13,side*.079)
  for(let i=0;i<12;i++)block(iron,tx,i+4,tz,.075,2-i*.07,.075,i%2?.82:-.82)
  for(const y of [14,15.4,15.8,18]){
    shaft(charcoal,tx,tz,y,.16,y===18?.43:1.17)
    shaft(slate,tx,tz,y,.52,.59)
  }
  shaft(iron,tx,tz,18,6,.098,.043)
  for(let i=0;i<3;i++)shaft(beacon,tx,tz,19+i*1.65,.18,.095)
  // Aviation light: ~1.5 s flash, steady under prefers-reduced-motion. Own mesh so it can blink.
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  const flash=new T.MeshBasicMaterial({color:new T.Color(5,.028,.004)})
  const light=new T.Mesh(new T.CylinderGeometry(.11,.11,.2,10).translate(tx,24.05,tz),flash)
  if(!calm)light.onBeforeRender=()=>{
    const p=(performance.now()/1500)%1
    flash.color.setRGB(5,.028,.004).multiplyScalar(p<.3?1:.04)
  }
  scene.add(light)
  // Elevated freight crossing, structural ribs and overhead power.
  for(const x of [-19,-8,3.45,15]){
    for(const z of [-19,-22]){
      block(concrete,x,2.9,z,1.15,5.8,1.2)
      block(iron,x,.58,z,1.5,1.16,1.52)
      for(const side of [-1,1])block(steel,x+side*1.2,4.94,z,3.5,.49,.63,side*.68)
    }
    block(charcoal,x,8.9,-19,.11,5.3,.14)
    block(charcoal,x+1,11.5,-19,2.6,.11,.12)
  }
  block(steel,0,6.1,-20.5,62,1.13,4.6)
  for(const y of [5.55,6.58,7.12,7.65,10.6,11.4])block(charcoal,0,y,-18.08,62,.07,.09)
  for(let i=-30;i<30;i++){
    block(iron,i,6.65,-18.15,.1,2.22,.13)
    if(i%4===0)block(glass[4],i,5.52,-18.07,.36,.07,.14)
  }
  // Utility lighting at diminishing intervals
  for(const [x,z] of [[-2.67,-7.3],[2.7,-14],[-3.2,-24],[4,-32],[.4,-37]]){
    shaft(iron,x,z,0,4.4,.069)
    block(iron,x+.38,4.4,z,1,.09,.15)
    block(lit,x+.74,4.29,z,.38,.1,.23)
  }
  for(const [mat,geos] of groups){
    const merged=mergeGeometries(geos)
    scene.add(new T.Mesh(merged,mat))
    geos.forEach(g=>g.dispose())
  }
}
