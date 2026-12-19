import * as THREE from 'three';
import * as T from './textures';
import type { NodeId } from './content';
import type { Quality } from './quality';
import { wetWall, wetFan, drainRing } from './weathering';

export const LAYER_REAL = 1; // seen by the visitor, not by the puddle
export const LAYER_REFLECT = 2; // seen only inside the puddle

export interface World {
  bakeSky(): void;
  update(t: number, dt: number, camera: THREE.PerspectiveCamera, focus: NodeId): void;
  hotspots: { id: NodeId; mesh: THREE.Object3D; anchor: THREE.Vector3; label: string }[];
  doorPos: THREE.Vector3;
  transformerPos: THREE.Vector3;
  trainProgress(): number; // -1 when no train, else 0..1
  carProgress(): number; // -1 when no car on the cross street, else 0..1
  neonPos: THREE.Vector3;
  neonSputter(): number; // 0 steady, 1 while the EN is buzzing out
  cat: THREE.Object3D;
  catPos: THREE.Vector3;
  pet(): void;
  stars: { proxy: THREE.Object3D; anchor: THREE.Vector3; touch(): void };
  doorOpen(): number;
  setUnlocked(v: boolean): void;
}

function onlyLayer(o: THREE.Object3D, layer: number) {
  o.traverse((c) => c.layers.set(layer));
}

function std(params: THREE.MeshStandardMaterialParameters) {
  return new THREE.MeshStandardMaterial({ envMapIntensity: 0.25, ...params });
}

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Planar UVs in metres so textures keep a physical scale on any box. */
function worldUV(geo: THREE.BufferGeometry, scale: number) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, p.getX(i) / scale, p.getZ(i) / scale);
    else if (ax > 0.5) uv.setXY(i, p.getZ(i) / scale, p.getY(i) / scale);
    else uv.setXY(i, p.getX(i) / scale, p.getY(i) / scale);
  }
  uv.needsUpdate = true;
  return geo;
}

function placedBox(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, uvScale: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  worldUV(g, uvScale);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cable(a: THREE.Vector3, b: THREE.Vector3, sag: number, mat: THREE.Material) {
  const mid = a.clone().lerp(b, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.012, 4), mat);
}

import { district } from './district'
import { streetWater } from './water'
import { paint } from './surfaces'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beatAt } from './beat'
import { ambient } from './ambient'
import { unfinished } from './unfinished'
import { mergeStatic } from './merge'
import { streetDebris } from './debris'
import { windowBays } from './windows'
import { gust } from './gust'
import { birds } from './birds'
import { ripples } from './ripples'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createSky } from './sky'
import { constellation } from './constellation'

// Allow navigation and paint between procedural material batches.
const yieldInput = () => new Promise<void>(resolve => setTimeout(resolve, 0))

export async function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer, q: Quality): Promise<World> {
  const hotspots: World['hotspots'] = [];
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const addHotspot = (id: NodeId, label: string, size: [number, number, number], pos: [number, number, number], anchor?: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), proxyMat);
    m.position.set(...pos);
    scene.add(m);
    hotspots.push({ id, mesh: m, label, anchor: new THREE.Vector3(...(anchor ?? pos)) });
  };

  // ---------- materials ----------
  const conc = T.concrete();
  const concMat = std({ map: conc.map, roughnessMap: conc.rough, roughness: 0.95, color: 0xbdbdb6 });
  await yieldInput()
  const conc2 = T.concrete('#5c5c58');
  const pavMat = std({ map: conc2.map, roughnessMap: conc2.rough, roughness: 0.75, color: 0x9a9a94, envMapIntensity: 0.5 });
  const V=THREE.Vector3
  const steel=std({color:0x514942,roughness:.68,metalness:.36,map:conc2.map})
  const darkSteel=std({color:0x24262a,roughness:.67,metalness:.44})
  const brick=std({map:T.bricks(),color:0x978b82})
  const cableMat=new THREE.MeshBasicMaterial({color:0x080807})
  const leak=new THREE.MeshBasicMaterial({color:new THREE.Color(8,.085,.008)})
  const hot=new THREE.MeshBasicMaterial({color:new THREE.Color(8,4.1,1.2)})
  concMat.bumpMap=conc.map;concMat.bumpScale=.13
  district(scene,brick,steel,concMat)
  await yieldInput()
  const water=streetWater(scene,q.reflect,q.tier==='low')
  const bakeSky = createSky(scene, renderer, q.tier === 'high' ? 512 : 256)
  bakeSky()
  await yieldInput()
  const left=new THREE.Group(),right=new THREE.Group()
  left.position.set(-3.45,0,-.9);left.rotation.y=1.09
  right.position.set(4.45,0,-2.54);right.rotation.y=-.76
  scene.add(left,right)
  function plate(group:THREE.Object3D,w:number,h:number,x:number,y:number,z:number,mat:THREE.Material){
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat)
    plane.position.set(x,y,z);group.add(plane);return plane
  }
  function point(parent:THREE.Object3D,x:number,y:number,z:number,color:number,power:number,reach:number){
    const light=new THREE.PointLight(color,power,reach,2)
    light.position.set(x,y,z);parent.add(light);return light
  }
  const halo=T.softDot()
  function glow(parent:THREE.Object3D,x:number,y:number,z:number,size:number,color:number,opacity:number){
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))
    s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s)
  }
  for(const [x,z] of [[-2.1,-7.3],[2.7,-14],[-3.2,-24],[4,-32],[.4,-37]])glow(scene,x+.74,4.29,z,2.3,0xff9d46,.66)
  // Concrete print shop. A return wall closes the corner along the street.
  left.add(placedBox(10.5,9,5,concMat,-1.92,4.5,-2.5,3.9))
  left.add(placedBox(10.6,.18,.76,pavMat,-1.94,.09,.3,2.5))
  left.add(placedBox(10.5,.24,.45,steel,-1.92,4.91,.11,2))
  // Water story (1A.2 §2.5/2.6): runoff under the ledge, lamp and pipe brackets, a damp foot,
  // drawn under the paint so the lettering sits on wet concrete. Decals only: no lights.
  const small=q.tier==='low'
  const brk:[number,number][]=[[.18+7.17,4.85]]
  for(const x of [3.05,3.24,-3.17])for(let i=0;i<4;i++)brk.push([x+7.17+(x>3.1?.13:-.13),.4+i*1.43])
  const wetL=wetWall(10.5,4.79,brk,true,small);wetL.position.set(-1.92,2.395,.006);wetL.renderOrder=-1;left.add(wetL)
  // the single downpipe gets a shoe and a dark wet fan across the pavement to the kerb
  const shoe=new THREE.Mesh(new THREE.CylinderGeometry(.066,.075,.26,10),steel)
  shoe.rotation.x=1.05;shoe.position.set(3.24,.3,.24);left.add(shoe)
  const fan=wetFan(.62,.55);fan.position.set(3.24,.183,.4);fan.renderOrder=-1;left.add(fan)
  const fan2=wetFan(.9,.9);fan2.position.set(3.24,.004,1.13);fan2.renderOrder=-1;left.add(fan2)
  const print=paint('wall')
  plate(left,7.04,4.4,0,2.77,.016,std({map:print,transparent:true,roughness:1,bumpMap:conc.map,bumpScale:.17,emissiveMap:print,emissive:0x242120}))
  const lamp=point(left,.18,4.78,1.24,0xff9432,17,8)
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  lamp.castShadow=true
  lamp.shadow.mapSize.setScalar(Math.min(q.shadow,512));lamp.shadow.normalBias=.025
  // §2.1 caged sodium wall lamp: bolted plate, a 35 mm goose-neck under the ledge, shallow shade,
  // glass globe in a wire cage. The cage and globe cast no shadow, so the key stays one clean pool.
  left.add(box(.18,.24,.028,darkSteel,.18,4.64,.014))
  for(const bx of [-.065,.065])for(const by of [-.095,.095])left.add(box(.026,.026,.02,steel,.18+bx,4.64+by,.036,false))
  const neckPath=new THREE.CatmullRomCurve3([new V(.18,4.64,.03),new V(.18,4.66,.32),new V(.18,4.86,.5),new V(.18,5.03,.63),new V(.18,5.,.76),new V(.18,4.94,.785)])
  const neckM=new THREE.Mesh(new THREE.TubeGeometry(neckPath,20,.0175,6),steel);neckM.receiveShadow=true;left.add(neckM) // same flags as the bolts: one merged draw
  const shade=new THREE.Mesh(new THREE.CylinderGeometry(.045,.19,.07,14),darkSteel);shade.position.set(.18,4.905,.78);shade.castShadow=shade.receiveShadow=true;left.add(shade)
  const globe=new THREE.Mesh(new THREE.SphereGeometry(.082,14,10),hot);globe.position.set(.18,4.775,.78);globe.scale.y=1.15;globe.receiveShadow=true;left.add(globe)
  const wire=new THREE.TorusGeometry(.098,.0045,3,20)
  for(const [rx,ry,sc,y] of [[0,0,1,0],[0,Math.PI/3,1,0],[0,Math.PI*2/3,1,0],[Math.PI/2,0,1.01,0],[Math.PI/2,0,.62,-.075]]){
    const w=new THREE.Mesh(wire,cableMat);w.rotation.set(rx,ry,0);w.scale.set(sc,sc,sc);w.position.set(.18,4.775+y,.78)
    if(!rx)w.scale.y=1.15;w.receiveShadow=true;left.add(w)}
  glow(left,.18,4.72,.95,1.5,0xff9438,.48)
  for(const x of [3.05,3.24,-3.17]){
    const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.066,.066,8.7,12),steel)
    pipe.position.set(x,4.35,.12);left.add(pipe)
    for(let i=0;i<6;i++)left.add(box(.17,.078,.19,darkSteel,x,.4+i*1.43,.11))
  }
  // Layered returns leave an actual opening behind the hinged steel leaf.
  for(const side of [-1,1]){
    const width=side===1?6:2.6
    right.add(placedBox(width,11,5,brick,side*(1.14+width/2),5.5,-2.5,5))
    right.add(placedBox(.38,3.7,.85,concMat,side*1.31,1.85,.09,3))
  }
  const wetR=wetWall(5.6,2.4,[[1.2,2.3],[3.1,2.3],[4.7,2.3]],false,small);wetR.position.set(1.55+2.8,1.2,.006);wetR.renderOrder=-1;right.add(wetR)
  right.add(placedBox(2.3,7.6,5,brick,0,7.2,-2.5,5))
  right.add(box(2.32,3.5,.12,cableMat,0,1.7,-1.75))
  right.add(box(2.3,.6,2.45,pavMat,0,.3,-.73))
  right.add(box(3.55,.18,1.23,steel,0,3.61,.52))
  right.add(box(.042,2.78,.08,leak,1.066,2,-.08,false))
  await yieldInput()
  const air=ambient(left,right,calm)
  const sketch=unfinished(scene,calm)
  const paper=gust(scene,calm)
  const pigeons=birds(scene,calm)
  const rings=ripples(scene,calm)
  const sky2=constellation(scene,calm)
  right.add(box(1.9,.025,.05,leak,.06,.62,-.31,false))
  const doorPivot=new THREE.Group()
  doorPivot.position.set(-1.103,.6,-.24);right.add(doorPivot)
  doorPivot.add(placedBox(2.12,2.8,.13,std({map:T.corrugated(),color:0x514138,metalness:.53,roughness:.61}),1.06,1.4,0,2.4))
  for(const y of [.16,1.1,2.63])doorPivot.add(box(2.12,.09,.065,steel,1.06,y,.08))
  doorPivot.add(box(.055,.42,.1,steel,1.89,1.28,.15))
  for(let i=0;i<4;i++){
    right.add(placedBox(2.91,.15,2.35-i*.42,concMat,0,.075+i*.15,.84-i*.21,2.6))
    right.add(box(2.91,.034,.04,steel,0,.137+i*.15,2.01-i*.42))
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)right.add(box(.047,.89,.047,steel,side*1.36,.59+i*.15,1.88-i*.42))
    for(const h of [.71,1.256]){
      const r=box(.061,.053,1.78,steel,side*1.36,h,1.24);r.rotation.x=.343;right.add(r)
    }
  }
  const red=point(right,1.05,1.84,.33,0xff2406,10,5.6)
  point(right,.04,1.96,-1.24,0xff2406,7,3)
  glow(right,1.04,1.75,.3,.7,0xff2b08,.33)
  // ---------- upstairs: someone dancing with the lights off ----------
  // A flat diorama on the face above the canopy: a dim glow at the back of the room, a black
  // silhouette moving to the club's kick, a sill and mullions in front. Six cheap meshes.
  // A small figure in the one warm-lit window (two by two panes of the left bay): someone dancing
  // alone up there with the lamp on, sharing the club's beat through the floor.
  // Layering: warm room light (z .101) → figure (z .106) → glazing bars and the dark panes below
  // (front at z .135), so the window itself hides the figure from the knees down.
  const winX=-1.81,winY=5.47
  const warmMat=new THREE.MeshBasicMaterial({color:0x936442}),warmOn=new THREE.Color(0x936442),warmOff=new THREE.Color(0x14110e)
  right.add(box(.88,1.12,.001,warmMat,winX,5.92,.101,false))
  let lightsOut=0,nextSleep=200 // after a few minutes he calls it a night, for a while
  const ink=new THREE.MeshBasicMaterial({color:0x010101})
  const dancer=new THREE.Group();dancer.position.set(winX,winY,.106);dancer.scale.setScalar(.62);right.add(dancer)
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.14,.32,4,8),ink);torso.position.y=.3;torso.scale.set(1.12,1,.3)
  const shoulders=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.3,3,6),ink);shoulders.rotation.z=Math.PI/2;shoulders.position.y=.52;shoulders.scale.z=.3;torso.add(shoulders);shoulders.position.y=.22
  const dNeck=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,.1,6),ink);dNeck.position.y=.6
  const dHead=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),ink);dHead.position.y=.72;dHead.scale.set(.92,1.08,.3)
  // two-segment arms so a raised or bent arm reads as an arm against the glow
  const fore:THREE.Group[]=[]
  const arms=[-1,1].map(sd=>{const pivot=new THREE.Group();pivot.position.set(sd*.24,.52,0)
    const up=new THREE.Mesh(new THREE.CapsuleGeometry(.045,.22,3,6),ink);up.position.y=-.15;up.scale.z=.4
    const elbow=new THREE.Group();elbow.position.y=-.3
    const lo=new THREE.Mesh(new THREE.CapsuleGeometry(.04,.22,3,6),ink);lo.position.y=-.14;lo.scale.z=.4
    elbow.add(lo);pivot.add(up,elbow);fore.push(elbow);return pivot})
  // legs: thigh, knee, shin, foot, so the whole figure stands in the window
  const knees:THREE.Group[]=[]
  const legs=[-1,1].map(sd=>{const hip=new THREE.Group();hip.position.set(sd*.08,.02,0)
    const th=new THREE.Mesh(new THREE.CapsuleGeometry(.06,.2,3,6),ink);th.position.y=-.14;th.scale.z=.4
    const knee=new THREE.Group();knee.position.y=-.27
    const sh=new THREE.Mesh(new THREE.CapsuleGeometry(.05,.18,3,6),ink);sh.position.y=-.12;sh.scale.z=.4
    const ft=new THREE.Mesh(new THREE.BoxGeometry(.13,.05,.05),ink);ft.position.set(sd*.03,-.24,0)
    knee.add(sh,ft);hip.add(th,knee);knees.push(knee);return hip})
  dancer.add(torso,dNeck,dHead,...arms,...legs)
  right.add(box(.03,1.12,.02,cableMat,winX,5.92,.15,false),box(.88,.03,.02,cableMat,winX,5.92,.15,false))
  // cool-tinted albedo offsets the door's red key so the stencil still reads as off-white paint
  plate(right,1,1.25,2.21,2.39,.023,std({map:paint('number'),transparent:true,roughness:1,color:0xa9c2c6}))
  // A Berlin "OFFEN" (open) neon left of the door whose last two letters keep giving out, so most
  // nights it reads OFF. Two planes, so EN can die on its own; bloom does the glow.
  const neonFont='600 78px "Arial Narrow", Arial, sans-serif'
  const neonTex=(word:string)=>{const c=document.createElement('canvas');const g0=c.getContext('2d')!;g0.font=neonFont
    c.width=Math.ceil(g0.measureText(word).width)+20;c.height=96;const g=c.getContext('2d')!
    g.font=neonFont;g.textBaseline='middle';g.lineJoin='round'
    g.shadowColor='#c9ee3a';g.shadowBlur=14;g.strokeStyle='#e9ff9a';g.lineWidth=4.5
    for(let i=0;i<2;i++)g.strokeText(word,10,50)
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return {t,w:c.width/96}}
  const neonMat=(word:string)=>{const {t,w}=neonTex(word);return {m:new THREE.MeshBasicMaterial({map:t,color:new THREE.Color(2.2,2.6,1.4),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),w}}
  const off=neonMat('OFF'),en=neonMat('EN'),nH=.34,pad=20/96*nH // each canvas carries 10 px of margin a side
  const nX=-2.42-(off.w+en.w)*nH/2+pad/2
  plate(right,off.w*nH,nH,nX+off.w*nH/2,2.72,.05,off.m)
  plate(right,en.w*nH,nH,nX+off.w*nH-pad+en.w*nH/2,2.72,.05,en.m)
  right.add(box(1.02,.02,.02,cableMat,-2.42,2.53,.045,false),box(.02,.02,.06,cableMat,-2.85,2.53,.03,false),box(.02,.02,.06,cableMat,-2,2.53,.03,false))
  let enDead=0,enNext=14 // opening restraint: the sign holds while the visitor reads the name
  // Someone on a smoke break under the sign, leaning back on the wall with one foot up, hood up,
  // the cigarette the only warm point on that side. Lit material, so the neon greens his top and
  // the door's red key catches his right side; a faint emissive keeps the silhouette off the wall.
  const smoker=new THREE.Group();smoker.position.set(-2.25,0,.36);smoker.rotation.y=.55;right.add(smoker)
  const cloth=std({color:0x22262a,roughness:.92,emissive:0x18221a})
  const skin=std({color:0x3a2c26,roughness:.7,emissive:0x24180f})
  const sBody=new THREE.Group();sBody.rotation.x=-.07;smoker.add(sBody) // the lean: shoulders back on the wall
  const sPart=(parent:THREE.Object3D,geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
  // jacket: torso, shoulders, a little hem flare; hood around the head
  sPart(sBody,new THREE.CapsuleGeometry(.155,.42,4,10),cloth,0,1.2).scale.set(1.08,1,.62)
  sPart(sBody,new THREE.CapsuleGeometry(.075,.3,4,8),cloth,0,1.43).rotation.z=Math.PI/2
  sPart(sBody,new THREE.CylinderGeometry(.17,.19,.16,10),cloth,0,.93).scale.z=.65
  const sHead=new THREE.Group();sHead.position.set(0,1.62,.01);sBody.add(sHead)
  sPart(sHead,new THREE.SphereGeometry(.098,12,10),skin,0,0,.015).scale.set(.92,1.08,.95)
  sPart(sHead,new THREE.SphereGeometry(.122,12,10,0,Math.PI*2,0,Math.PI*.62),cloth,0,.02,-.018).rotation.x=-.35
  sPart(sBody,new THREE.CylinderGeometry(.045,.05,.08,8),skin,0,1.52)
  // legs: the left straight, the right bent with its sole flat against the wall
  sPart(smoker,new THREE.CapsuleGeometry(.065,.36,3,8),cloth,-.085,.62).rotation.z=.03
  sPart(smoker,new THREE.CapsuleGeometry(.058,.36,3,8),cloth,-.09,.24)
  sPart(smoker,new THREE.BoxGeometry(.1,.07,.27),cloth,-.09,.035,.05)
  const thigh=new THREE.Group();thigh.position.set(.085,.86,0);thigh.rotation.x=.65;smoker.add(thigh)
  sPart(thigh,new THREE.CapsuleGeometry(.065,.32,3,8),cloth,0,-.2)
  const knee=new THREE.Group();knee.position.y=-.4;knee.rotation.x=-1.55;thigh.add(knee)
  sPart(knee,new THREE.CapsuleGeometry(.058,.32,3,8),cloth,0,-.2)
  sPart(knee,new THREE.BoxGeometry(.1,.27,.07),cloth,0,-.43,-.04)
  // free arm: hand in the jacket pocket
  const idle=new THREE.Group();idle.position.set(-.2,1.42,0);idle.rotation.z=-.16;sBody.add(idle)
  sPart(idle,new THREE.CapsuleGeometry(.05,.26,3,8),cloth,0,-.17)
  const idleLo=new THREE.Group();idleLo.position.y=-.32;idleLo.rotation.x=-.5;idleLo.rotation.z=.3;idle.add(idleLo)
  sPart(idleLo,new THREE.CapsuleGeometry(.045,.22,3,8),cloth,0,-.13)
  // smoking arm, shoulder → elbow → hand with the cigarette
  const smokeArm=new THREE.Group();smokeArm.position.set(.2,1.42,0);sBody.add(smokeArm)
  sPart(smokeArm,new THREE.CapsuleGeometry(.05,.26,3,8),cloth,0,-.17)
  const elbow=new THREE.Group();elbow.position.y=-.32;smokeArm.add(elbow)
  sPart(elbow,new THREE.CapsuleGeometry(.045,.22,3,8),cloth,0,-.13)
  sPart(elbow,new THREE.SphereGeometry(.042,8,6),skin,0,-.29,.01)
  const cig=sPart(elbow,new THREE.CylinderGeometry(.005,.005,.07,5),new THREE.MeshBasicMaterial({color:0xd8d2c4}),.0,-.31,.05);cig.rotation.x=Math.PI/2
  const ember=new THREE.Sprite(new THREE.SpriteMaterial({map:halo,color:0xff6a1a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))
  ember.position.set(0,-.31,.09);ember.scale.setScalar(.06);elbow.add(ember)
  smoker.traverse(o=>{o.castShadow=true})
  let drag=0,nextDrag=12,glance=0,glanceT=3
  // smoke: a wispy, torn puff texture rather than a soft dot, so it reads as smoke and not glow
  const smokeTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!
    for(let i=0;i<46;i++){const a=Math.random()*Math.PI*2,r=Math.random()*34,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r*.8,rad=10+Math.random()*24
      const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(255,255,255,.16)');gr.addColorStop(1,'rgba(255,255,255,0)')
      g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2)}
    const fade=g.createRadialGradient(64,64,30,64,64,64);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)')
    g.globalCompositeOperation='destination-out';g.fillStyle=fade;g.fillRect(0,0,128,128)
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})()
  const smoke=Array.from({length:40},()=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,color:0x9aa797,transparent:true,opacity:0,depthWrite:false}))
    sp.visible=false;sp.userData={age:9,life:1,vx:0,vy:0,vz:0,grow:0,peak:.5,spin:0};smoker.add(sp);return sp})
  let smokeNext=0,exhale=0
  const _ember=new THREE.Vector3()
  const puffAt=(x:number,y:number,z:number,vx:number,vy:number,vz:number,life:number,size:number,grow:number,peak:number)=>{
    const sp=smoke[smokeNext++%smoke.length];sp.visible=true;sp.position.set(x,y,z);sp.scale.setScalar(size);sp.material.rotation=Math.random()*6.28
    Object.assign(sp.userData,{age:0,life,vx,vy,vz,grow,peak,spin:(Math.random()-.5)*.6})}
  // a car on the cross street behind you: its headlights sweep the alley mouth now and then
  const carLight=q.tier!=='high'?null:new THREE.SpotLight(0xdfe8ff,0,40,.3,.8,1.8)
  if(carLight){carLight.position.set(-30,.75,13);scene.add(carLight,carLight.target)}
  let carP=-1
  for(let i=-1;i<=2;i++){
    const x=i*2.47
    right.add(box(2.35,2.53,.12,darkSteel,x,5.36,.04))
    right.add(box(2.54,.17,.43,concMat,x,4.1,.09))
    right.add(box(.16,9,.26,steel,x-1.2,5.4,.07))
  }
  windowBays(right,(i,k,j)=>i===-1&&j>1&&k>2) // §2.4 variants; the dancer's 2x2 stays open onto the warm room
  for(let i=0;i<5;i++)scene.add(cable(new V(-3,6+i*.65,-2.7),new V(6,7+i*.37,1-i*4),1.6+(i%3)*.85,cableMat))
  for(let i=0;i<3;i++)scene.add(cable(new V(-2.2,5.6+i*.25,-3.8),new V(-.67,6.8,-21),1.45+i*.4,cableMat))
  // Storm grate, curb fragments and live feed from a wall junction box
  const grate=new THREE.Group();grate.position.set(-1.15,.008,1.78);grate.rotation.y=1.09;scene.add(grate)
  grate.add(box(.76,.008,.36,cableMat,0,0,0,false))
  const gully=drainRing();gully.position.y=-.004;gully.renderOrder=-1;grate.add(gully) // wet ring: the puddle drains here
  for(let i=0;i<16;i++)grate.add(box(.023,.012,.36,steel,-.36+i*.047,.007,0,false))
  // the box's world position needs the wall's matrix: before, the cord and the hum sat out in mid-air
  left.updateMatrixWorld(true)
  const outlet=left.localToWorld(new V(-3.1,.53,.26))
  left.add(box(.24,.31,.26,darkSteel,-3.1,.53,.25))
  const toL=(x:number,y:number,z:number)=>left.localToWorld(new V(x,y,z))
  const cord=new THREE.CatmullRomCurve3([new V(-2.29,.54,2.46),new V(-2.39,.03,2.5),new V(-3.26,.018,2.8),toL(-3.25,.02,.95),toL(-3.18,.2,.67),toL(-3.12,.19,.47),toL(-3.1,.42,.39)])
  // §2.6 power path: surface conduit from the box's top, back to the wall, up past the meter box and
  // along under the ledge into the lamp plate. Thin dark steel; same look as the box, so it merges.
  const run=(a:THREE.Vector3,b:THREE.Vector3)=>{
    const g=new THREE.CylinderGeometry(.014,.014,a.distanceTo(b),6)
    const m=new THREE.Mesh(g,darkSteel);m.castShadow=m.receiveShadow=true;m.position.copy(a).lerp(b,.5)
    m.quaternion.setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize());left.add(m)
  }
  const cx=-3,cz=.03,top=4.55
  run(new V(cx,.68,.2),new V(cx,.84,.2));run(new V(cx,.84,.2),new V(cx,.84,cz));run(new V(cx,.84,cz),new V(cx,top,cz));run(new V(cx,top,cz),new V(.1,top,cz))
  for(let y=1.2;y<top;y+=.75)if(y<1.3||y>1.8)left.add(box(.045,.022,.034,darkSteel,cx,y,.02))
  for(let x=-2.4;x<0;x+=.8)left.add(box(.022,.045,.034,darkSteel,x,top,.02))
  // meter box with a dented door: a shallow dish pushed into its face, off-centre
  left.add(box(.25,.33,.11,darkSteel,cx+.03,1.55,.06))
  const door=new THREE.BoxGeometry(.23,.31,.012,5,6,1),dp=door.attributes.position
  for(let i=0;i<dp.count;i++)if(dp.getZ(i)>0){const d=Math.hypot(dp.getX(i)+.03,dp.getY(i)-.04);dp.setZ(i,dp.getZ(i)-.009*Math.max(0,1-d/.09))}
  door.computeVertexNormals()
  const doorM=new THREE.Mesh(door,darkSteel);doorM.position.set(cx+.03,1.55,.121);doorM.rotation.z=.012;doorM.castShadow=doorM.receiveShadow=true;left.add(doorM)
  left.add(box(.012,.03,.01,steel,cx+.13,1.55,.13,false))
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(cord,42,.019,6),cableMat))
  // ---------- the CRT ----------
  const crtGroup = new THREE.Group();
  crtGroup.position.set(-2.32, 0, 3.55); // further along the wall and nearer the street camera, as in the concept
  crtGroup.rotation.y = .37;
  // milk crate
  const crateMat = std({ color: 0x563b28, roughness: 0.6 });
  for(const y of [.02,.29]) crtGroup.add(box(.63,.05,.46,crateMat,0,y,0));
  for(const x of [-.29,.29]) crtGroup.add(box(.035,.29,.43,crateMat,x,.15,0));
  for(let i=-2;i<=2;i++) for(const slope of [-.4,.4]){
    const rib=box(.019,.26,.02,crateMat,i*.108,.158,.209);
    rib.rotation.z=slope;
    crtGroup.add(rib);
  }
  // TV body
  // cream face, warm-grey shell, UV-yellowed: a clear value step off the dark crate, wall and cat
  const plastic = std({ color:0xd2c3a0,roughness:.55 });
  const shell = std({ color:0x9a8f7c,roughness:.62 });
  const housing=new THREE.Mesh(new RoundedBoxGeometry(.62,.5,.5,3,.036),plastic)
  housing.name="housing";housing.position.set(0,.57,-.02);crtGroup.add(housing)
  crtGroup.add(box(0.44, 0.38, 0.25, shell, 0, 0.57, -0.36)); // tube back
  const screenTex=paint('voidIdle')
  // a patch of a 1.4 m sphere: the bulge of a real tube, facing +z
  const screenGeo = new THREE.SphereGeometry(1.4, 16, 16, Math.PI / 2 - 0.17, 0.34, Math.PI / 2 - 0.13, 0.26);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(-.044, .585, .23 - 1.4 + .04);
  crtGroup.add(screen);
  // static: a noise tile scrolled at random each frame while the set is glitching
  const staticTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,d=g.createImageData(128,128)
    for(let i=0;i<d.data.length;i+=4){const v=Math.random()<.5?Math.random()*90:150+Math.random()*105;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}
    g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1.1,.8);t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;return t})()
  let glitchT=0,nextGlitch=18+Math.random()*20
  crtGroup.add(box(0.1, 0.3, 0.02, std({ color: 0x151515 }), 0.25, 0.55, 0.235)); // control strip
  for(const y of [.637,.721]){
    const dial=new THREE.Mesh(new THREE.CylinderGeometry(.031,.036,.024,16),steel);
    dial.rotation.x=Math.PI/2;
    dial.position.set(.25,y,.253);
    crtGroup.add(dial,box(.005,.028,.004,plastic,.25,y+.009,.266));
  }
  for(let i=0;i<9;i++){
    crtGroup.add(box(.07,.005,.004,plastic,.25,.46+i*.012,.246));
    crtGroup.add(box(.003,.14,.009,cableMat,-.311,.634,.02-i*.02));
  }
  // red standby LED, the VOID full stop's colour
  const led=new THREE.Mesh(new THREE.CylinderGeometry(.0065,.0065,.006,10),leak);led.rotation.x=Math.PI/2;led.position.set(.25,.425,.247);crtGroup.add(led)
  scene.add(crtGroup)
  crtGroup.traverse(m=>m.castShadow=true)
  // (the CRT's faint fill light was dropped: at .14 it cost a light on every lit surface for no visible change)
  // ---------- the cat ----------
  const cat = new THREE.Group();
  const fur = std({ color: 0x16130f, roughness: .9, envMapIntensity: 0 }); // §2.3 very dark brown-grey, never pure black
  // A grazing, warm key on upward and lamp-facing edges, without another light pass.
  fur.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.4);
      vec3 key = normalize(mat3(viewMatrix) * vec3(-.24, .86, -1.));
      outgoingLight += vec3(.49, .165, .041) * grazing * smoothstep(-.45, .6, dot(normal, key));
      // and a cool sky rim on the chest from the street side, so the outline separates from the casing
      vec3 sky = normalize(mat3(viewMatrix) * vec3(.55, -.15, 1.));
      outgoingLight += vec3(.045, .075, .12) * grazing * smoothstep(-.1, .7, dot(normal, sky));
      #include <opaque_fragment>`);
  };
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.16, 6, 10), fur);
  body.rotation.x = 0.35;
  body.position.y = 0.16;
  const headM = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), fur);
  headM.position.set(0, 0.36, 0.05);
  const earGeo = new THREE.ConeGeometry(0.03, 0.07, 4);
  const e1 = new THREE.Mesh(earGeo, fur); e1.position.set(-0.045, 0.44, 0.04);
  const e2 = e1.clone(); e2.position.x = 0.045;
  const tailCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.05, -0.1), new THREE.Vector3(0.12, 0.02, -0.05), new THREE.Vector3(0.22, 0.025, 0.16), new THREE.Vector3(0.21, -0.1, 0.24)]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.015, 5), fur);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xb4d81c }) // amber-green: catches the lamp, never glows;
  const eyeGeo = new THREE.SphereGeometry(0.012, 6, 4);
  const eye1 = new THREE.Mesh(eyeGeo, eyeMat); eye1.position.set(-0.03, 0.37, 0.125);
  const eye2 = eye1.clone(); eye2.position.x = 0.03;
  const headGroup = new THREE.Group();
  headGroup.add(headM, e1, e2, eye1, eye2);
  body.position.y=.18;
  body.scale.x=.83;
  e1.rotation.z=.32; e2.rotation.z=-.32;
  headM.scale.y=.88;
  eye1.scale.y=eye2.scale.y=.55;
  for(const sign of [-1,1]){
    const thigh=new THREE.Mesh(headM.geometry,fur);
    thigh.scale.set(.68,1.05,1.22);
    thigh.position.set(sign*.061,.09,-.043);
    const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.023,.161,4,8),fur);
    leg.position.set(sign*.035,.113,.08);
    const paw=new THREE.Mesh(headM.geometry,fur);
    paw.scale.set(.33,.25,.51);
    paw.position.set(sign*.035,.022,.094);
    cat.add(thigh,leg,paw);
  }
  cat.add(body, headGroup, tail);
  cat.traverse((o) => { o.castShadow = true; });
  cat.position.set(-.04,.821,-.038);cat.rotation.y=.65;cat.scale.setScalar(1.19)
  crtGroup.add(cat)
  const neck=new THREE.Mesh(headM.geometry,fur)
  neck.position.set(0,.27,.045);neck.scale.set(.84,1.3,.93);cat.add(neck)
  // petting: the cat leans into the hand, shuts its eyes, the tail swishes, a purr runs through it
  let petT=0
  const catAnchor=new THREE.Vector3(),catSeen=new THREE.Vector3(),look=new THREE.Vector3()
  const poses:[number,number][]=[[.65,-.04],[-.55,.06],[1.35,-.08],[-1.2,.1],[3.1,0]] // facing: street, door, wall, alley, away
  let unseen=0,pose=0
  // ---------- a freight train over the bridge every ~40 s ----------
  const train=new THREE.Group()
  const carGeo:THREE.BufferGeometry[]=[],winGeo:THREE.BufferGeometry[]=[]
  for(let i=0;i<4;i++){
    const x=-i*14.6
    carGeo.push(new THREE.BoxGeometry(14,3,2.9).translate(x,1.5+.25,0),new THREE.BoxGeometry(13.4,.3,2.6).translate(x,3.3,0))
    for(let k=0;k<8;k++)if((i*8+k)%5!==3)winGeo.push(new THREE.PlaneGeometry(1.1,.62).translate(x-6+k*1.7,2.1,1.46))
  }
  const trainBody=new THREE.Mesh(mergeGeometries(carGeo),std({color:0x1d1f22,metalness:.5,roughness:.55}))
  const trainWin=new THREE.Mesh(mergeGeometries(winGeo),new THREE.MeshBasicMaterial({color:new THREE.Color(3.2,2.3,1.1)}))
  train.add(trainBody,trainWin);train.position.set(-90,6.67,-20.5);train.visible=false;scene.add(train)
  glow(train,7.2,1.4,1.5,1.6,0xffe6b0,.55)
  let trainP=-1
  const hemi=new THREE.HemisphereLight(0xb5cfee,0x68646a,.76)
  scene.add(hemi)
  const moon=new THREE.DirectionalLight(0xa1b3c8,.53)
  moon.position.set(-6,8,-5);scene.add(moon)
  const rainN=q.rain
  const rp = new Float32Array(rainN * 6);
  const rs = new Float32Array(rainN * 2);
  for (let i = 0; i < rainN; i++) {
    const x = T.rr(-12, 12), y = T.rr(0, 14), z = T.rr(-6, 14);
    rp.set([x, y, z, x, y, z], i * 6);
    rs[i * 2] = 0; rs[i * 2 + 1] = 1;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rs, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uLamp: { value: new THREE.Vector3(-2.5,4.6,0) } },
    vertexShader: /* glsl */ `
      attribute float aEnd; uniform float uTime; uniform vec3 uLamp; varying float vA; varying float vLit;
      void main(){
        vec3 p = position;
        float speed = 11.0 + fract(p.x * 13.7) * 4.0;
        p.y = mod(p.y - uTime * speed, 14.0);
        p.x += p.y * 0.06; // wind slant
        p.y += aEnd * 0.14; // streak length
        vec4 w = modelMatrix * vec4(p, 1.0);
        float d = distance(w.xyz, uLamp);
        vLit = 0.25 + 1.8 / (1.0 + d * d * 0.08);
        vA = aEnd;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vLit;
      void main(){ gl_FragColor = vec4(vec3(1.0, 0.8, 0.6) * vLit * 0.067 * (0.2 + vA), 1.0); }`,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);

  // ---------- steam from the vent ----------
  const steamTex = T.softDot();
  const steam: THREE.Sprite[] = [];
  const steamMat = new THREE.SpriteMaterial({ map: steamTex, color: 0x8a7a6a, transparent: true, depthWrite: false, opacity: 0.15 });
  for (let i = 0; i < Math.min(8,q.steam); i++) {
    const s = new THREE.Sprite(steamMat.clone());
    s.userData.phase = i / Math.min(8,q.steam);
    steam.push(s);
    scene.add(s);
  }

  onlyLayer(rain,LAYER_REAL)
  steam.forEach(s=>onlyLayer(s,LAYER_REAL))
  addHotspot('wall','The wall — about',[6.4,4,.16],[-3.45,2.45,-.9])
  hotspots[0].mesh.rotation.y=left.rotation.y
  addHotspot('door','Warehouse 03 — CRYPT',[3.6,3.8,1.2],[4.45,1.85,-2.54])
  hotspots[1].mesh.rotation.y=right.rotation.y
  addHotspot('crt','Television — VOID',[.83,1.4,.7],[-2.32,.71,3.55])
  addHotspot('puddle','The puddle — becoming',[3.8,.08,3.6],[.48,.04,2.16])
  addHotspot('alley','Service alley — basement',[3.6,4,.2],[0,1.7,-8])
  let opened=0
  const signMat=std({map:T.alleySign(false),emissive:0x12130a})
  plate(scene,1.23,.53,-2.54,2.32,-7.8,signMat)
  streetDebris(scene,left,right)
  const merged=mergeStatic(left,right,crtGroup)
  if(new URLSearchParams(location.search).has('debug'))console.info('[after-hours] merged',merged.before,'static meshes into',merged.after)
  return {
    bakeSky, hotspots,doorPos:right.position.clone().setY(1.6),transformerPos:outlet,
    doorOpen:()=>opened,trainProgress:()=>trainP,carProgress:()=>carP,
    neonPos:(right.updateMatrixWorld(true),right.localToWorld(new THREE.Vector3(-2.42,2.72,.1))),neonSputter:()=>enDead>0&&(enDead<.5||enDead>1.6)?1:0,
    cat,catPos:(crtGroup.updateMatrixWorld(true),catAnchor.copy(crtGroup.localToWorld(new THREE.Vector3(0,1.05,0))),crtGroup.localToWorld(new THREE.Vector3(0,1.15,0))),
    stars:{proxy:sky2.proxy,anchor:sky2.anchor,touch(){rings.splash(sky2.anchor.x,sky2.anchor.z);sky2.rearrange()}},
    pet(){petT=2.4;if(!calm)glitchT=Math.max(glitchT,.35)},
    setUnlocked(v){signMat.map?.dispose();signMat.map=T.alleySign(v)},
    update(t,dt,camera,focus){
      air.update(t,calm ? 0 : dt)
      sketch.update(t)
      paper.update(dt,carP)
      rings.update(dt)
      sky2.update(dt)
      const target = focus === 'door' ? 1 : 0
      opened = calm ? target : THREE.MathUtils.damp(opened, target, 3, dt)
      doorPivot.rotation.y=-.04-opened*.44
      // club lights: the red key and the door-gap strip pulse with the kick; the wall lamp stutters
      // now and then like an old ballast. Under reduced motion everything holds steady.
      const kickPulse=calm?0:Math.exp(-beatAt(performance.now()/1000).f*6)
      red.intensity=(6+opened*3)*(.72+.5*kickPulse)
      // dancer
      const bt=beatAt(performance.now()/1000),bp=bt.n+bt.f
      if(!calm){
        const sway=Math.sin(bp*Math.PI),up=bt.n%32>=24
        dancer.position.x=winX+sway*.04+Math.sin(t*.17)*.1
        dancer.position.y=winY-.03*kickPulse
        legs.forEach((l,i)=>{const sd=i?1:-1
          l.rotation.z=sd*.06+sway*.1
          knees[i].rotation.z=-sway*.12-sd*.05*kickPulse})
        torso.rotation.z=sway*.12;dHead.rotation.z=-sway*.16;dHead.position.y=.7-.025*kickPulse
        arms.forEach((a,i)=>{const sd=i?1:-1 // negative swings the left arm outward
          const target=up?sd*(2.7+.15*kickPulse):sd*(.38+.2*Math.sin(bp*Math.PI+i*1.3))
          a.rotation.z=THREE.MathUtils.damp(a.rotation.z,target,8,dt)
          fore[i].rotation.z=THREE.MathUtils.damp(fore[i].rotation.z,up?sd*.2:-sd*(1.75+.3*kickPulse),8,dt)})
      }
      // TV: a short burst of static when the cat is petted, and now and then by itself
      if(!calm){nextGlitch-=dt;if(nextGlitch<=0){glitchT=.12+Math.random()*.25;nextGlitch=20+Math.random()*30}}
      glitchT=Math.max(0,glitchT-dt)
      const tvStatic=glitchT>0&&(glitchT>.08||Math.random()<.5)
      screenMat.map=tvStatic?staticTex:screenTex
      if(tvStatic){staticTex.offset.set(Math.random(),Math.random());screenMat.color.setScalar(.75+Math.random()*.25)}else screenMat.color.setScalar(1)
      // cat
      petT=Math.max(0,petT-dt)
      const pa=Math.min(1,petT/.6)
      headGroup.rotation.z=Math.sin(t*2.6)*.16*pa
      eye1.scale.y=eye2.scale.y=THREE.MathUtils.lerp(.55,.07,pa)
      tail.rotation.y=Math.sin(t*.8)*.07+(calm?0:Math.sin(t*7)*.22*pa)
      body.scale.y=1+Math.sin(t*44)*.012*pa
      // train
      // first pass ~35 s after arrival (opening restraint: name, cat and VOID, stair, 03 first), then every 50 s
      const cyc=(t+15)%50
      trainP=!calm&&cyc<20?cyc/20:-1
      pigeons.update(t,dt,trainP)
      train.visible=trainP>=0
      if(train.visible)train.position.x=-90+trainP*180
      const lk=.62+.55*kickPulse;leak.color.setRGB(8*lk,.085*lk,.008*lk)
      const tick=Math.floor(t*9),flick=calm?1:(Math.sin(tick*91.7+Math.floor(t/7)*13.1)*43758.5%1+1)%1>.975?.32:1
      lamp.intensity=17*flick;hot.color.setRGB(8*flick,4.1*flick,1.2*flick)
      // smoker: lift, draw (ember flares), lower, then breathe the smoke out in a stream
      if(!calm){nextDrag-=dt;if(nextDrag<=0){drag=2.4;nextDrag=8+Math.random()*6}}
      drag=Math.max(0,drag-dt)
      const lift=calm?0:THREE.MathUtils.smoothstep(drag,0,.5)*(1-THREE.MathUtils.smoothstep(drag,1.9,2.4))
      smokeArm.rotation.x=-lift*.6;smokeArm.rotation.z=lift*.3;elbow.rotation.x=-.35-lift*2.05;elbow.rotation.z=-lift*.25
      const puff=lift>.9?1:0
      ember.material.opacity=.6+.4*puff+(calm?0:.08*Math.sin(t*9))
      ember.scale.setScalar(.06+.06*puff)
      if(!calm){
        // breathing and the odd glance down the street
        sBody.position.y=Math.sin(t*1.6)*.006;sHead.rotation.x=-lift*.12
        glanceT-=dt;if(glanceT<=0){glance=glance?0:(Math.random()<.5?.7:-.4);glanceT=glance?2+Math.random()*2:5+Math.random()*6}
        sHead.rotation.y=THREE.MathUtils.damp(sHead.rotation.y,glance,3,dt)
        if(drag>1.2&&drag<1.25)exhale=1.1
        if(exhale>0){exhale-=dt
          // head turned: the stream leaves the mouth in the direction he is facing, down then lifting
          if(Math.random()<dt*26){const yaw=sHead.rotation.y+(Math.random()-.5)*.5,f=(.45+Math.random()*.35)*(.4+exhale) // strongest at the start of the breath
            puffAt(Math.sin(yaw)*.11,1.58,.12+Math.cos(yaw)*.05,Math.sin(yaw)*f,(Math.random()-.3)*.08,Math.cos(yaw)*f,2.4+Math.random()*1.4,.05,.42,.16+Math.random()*.08)}}
        // the wisp: a thin curl off the ember
        if(Math.random()<dt*5){ember.getWorldPosition(_ember);smoker.worldToLocal(_ember)
          puffAt(_ember.x,_ember.y+.02,_ember.z,(Math.random()-.5)*.02,.16+Math.random()*.05,0,2.4,.04,.2,.2)}
        for(const sp of smoke){const u=sp.userData;if(u.age>=u.life){sp.visible=false;continue}
          u.age+=dt;const k=Math.min(1,u.age/u.life) // never past 1: a negative base in pow() is NaN, and bloom smears NaN across the frame
          // smoke rises as it cools, slows, curls in the air and drifts with the alley's draught
          u.vy+=(.16-u.vy)*dt*.8;u.vx*=Math.exp(-dt*1.2);u.vz*=Math.exp(-dt*1.2)
          sp.position.x+=(u.vx+Math.sin(t*1.1+u.life*9)*.05+.03)*dt;sp.position.y+=u.vy*dt;sp.position.z+=u.vz*dt
          sp.material.rotation+=u.spin*dt
          sp.scale.setScalar(sp.scale.x+u.grow*dt*(1-k*.5))
          sp.material.opacity=Math.min(1,k*6)*Math.pow(1-k,1.6)*u.peak}
      }
      // the dancer's lamp goes off for a minute every few minutes; the room, and the dance, go dark
      if(!calm){nextSleep-=dt;if(nextSleep<=0){lightsOut=55+Math.random()*25;nextSleep=240+Math.random()*120}}
      lightsOut=Math.max(0,lightsOut-dt)
      const dark=lightsOut>0
      warmMat.color.copy(dark?warmOff:warmOn);dancer.visible=!dark
      // neon: EN gives out for a few seconds at a time, buzzing on its way down and back
      if(!calm){
        enNext-=dt;if(enNext<=0&&enDead<=0){enDead=2+Math.random()*5;enNext=7+Math.random()*12}
        enDead=Math.max(0,enDead-dt)
        const edge=enDead>0&&(enDead<.5||enDead>1.6)
        const buzz=(Math.sin(t*93)*Math.sin(t*41.3))>.1
        en.m.opacity=enDead>0?(edge&&buzz?.7:.04):((Math.sin(Math.floor(t*12)*12.9)*43758.5%1+1)%1>.985?.45:1)
      }
      // car: 37 s cycle, ~4.5 s to pass, offset from the train
      const cc=(t+28)%50;carP=!calm&&t>27&&cc<4.5?cc/4.5:-1 // same 50 s cycle as the train, half a cycle apart: first at ~72 s, never together
      if(carLight){
        carLight.intensity=carP<0||calm?0:Math.pow(Math.sin(carP*Math.PI),3)*160
        if(carP>=0){const x=-30+carP*60;carLight.position.x=x;carLight.target.position.set(x+9,.4,-8)}
      }
      // the cat watches you; and, as the poster warns, it moves when unobserved
      catSeen.copy(catAnchor).project(camera)
      const inView=catSeen.z<1&&Math.abs(catSeen.x)<1.05&&Math.abs(catSeen.y)<1.05
      if(!inView)unseen+=dt
      else{
        if(unseen>2.5&&petT<=0){pose=(pose+1+Math.floor(Math.random()*(poses.length-1)))%poses.length
          cat.rotation.y=poses[pose][0];cat.position.x=poses[pose][1]}
        unseen=0
      }
      cat.worldToLocal(look.copy(camera.position))
      const yaw=THREE.MathUtils.clamp(Math.atan2(look.x,look.z),-.9,.9)
      headGroup.rotation.y=THREE.MathUtils.damp(headGroup.rotation.y,calm?0:yaw*(1-pa),3,dt)
      water(t,camera.position)
      rain.position.set(camera.position.x,0,camera.position.z-6)
      rainMat.uniforms.uTime.value=t
      for(const s of steam){
        const u=(s.userData.phase+t*.09)%1
        s.position.set(-1.81+u*.78,u*4,-7.3)
        s.scale.setScalar(1+u*2)
        ;(s.material as THREE.SpriteMaterial).opacity=Math.sin(u*Math.PI)*.15
      }
    }
  }
}
