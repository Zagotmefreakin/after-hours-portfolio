import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {asphalt,rand} from './textures'

// A second layer visible only to the planar camera. One continuous helical
// handrail, thin risers and individual luminous nosings share two draws.
function helix(scene:T.Scene){
  const stair=new T.Group();stair.position.set(.71,0,1.14);scene.add(stair)
  stair.scale.set(.84, 1, .84)
  const count = 32, rise = 3.26 / count, turn = .293
  const steps:T.BufferGeometry[]=[], wire:T.BufferGeometry[]=[]
  const points:T.Vector3[]=[]
  for(let i=0;i<=count;i++){
    const a=i*turn+.5,y=.11+i*rise
    const point=(r:number,dy:number)=>new T.Vector3(Math.cos(a)*r,y+dy,Math.sin(a)*r)
    const slab = new T.BoxGeometry(.63,.021,.106)
    const normals = slab.getAttribute('normal')
    const colors = new T.BufferAttribute(new Float32Array(normals.count * 3), 3)
    for (let v = 0; v < normals.count; v++) {
      const light = Math.abs(normals.getY(v)) > .5 ? .48 : 1
      colors.setXYZ(v, light, light, light)
    }
    slab.setAttribute('color', colors)
    steps.push(slab.rotateY(-a).translate(...point(.42,0).toArray()))
    if(i%2===0)wire.push(new T.CylinderGeometry(.0055,.0055,.43,5).translate(...point(.735,.21).toArray()))
    points.push(point(.735,.43))
  }
  wire.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),120,.008,5),new T.CylinderGeometry(.019,.019,3.45,10).translate(0,1.725,0))
  for(const set of [wire,steps]){
    const mesh=new T.Mesh(mergeGeometries(set),new T.MeshBasicMaterial({vertexColors:set===steps,color:set===wire?new T.Color(.38,.31,.21):new T.Color(.79,.61,.41)}))
    // Mark the reflection-only geometry in the target alpha. Attenuate the
    // underside of each step separately from its edge to keep the risers legible.
    mesh.material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        #include <opaque_fragment>
        gl_FragColor.a = 0.;
      `)
    }
    mesh.layers.set(2)
    stair.add(mesh)
  }
  // Someone small is climbing it, one step at a time, toward the dawn; at the top they fade into the
  // light and, a while later, start again from the bottom. Only the puddle ever shows them.
  // the puddle sees the stair from beneath, so the figure is drawn over the slabs as a silhouette
  const ink=new T.MeshBasicMaterial({color:0x050505,transparent:true,depthTest:false})
  const who=new T.Group();who.scale.setScalar(1.5);who.renderOrder=5
  const body=new T.Mesh(new T.CapsuleGeometry(.035,.12,3,6),ink);body.position.y=.13
  const head=new T.Mesh(new T.SphereGeometry(.03,8,6),ink);head.position.y=.25
  const legs=[-1,1].map(sd=>{const l=new T.Mesh(new T.CapsuleGeometry(.014,.08,2,4),ink);l.position.set(sd*.018,.05,0);return l})
  who.add(body,head,...legs);who.traverse(o=>{o.layers.set(2);o.renderOrder=5});stair.add(who)
  const climb=95,rest=20
  return (time:number,calm:boolean,eye:T.Vector3)=>{
    // A point at height y reflects at (eye.y * z + y * eye.z) / (eye.y + y).
    // Keep the highest rail inside the near bank throughout the dolly.
    const maxRise = eye.y * (3.56 - 1.76) / Math.max(.1, eye.z - 3.56)
    stair.scale.y = Math.min(1, maxRise / 3.8)
    const c=calm?climb*.45:time%(climb+rest), u=Math.min(1,c/climb)
    const f=u*count, i=Math.floor(f), step=f-i
    const a=(i+step)*turn+.5, lift=step<.5?Math.sin(step*Math.PI*2)*.03:0 // lift the foot, then set it down
    who.position.set(Math.cos(a)*.38,.13+(i+Math.min(1,step*2))*rise+lift,Math.sin(a)*.38)
    who.rotation.y=-a-Math.PI/2
    legs[0].position.z=Math.sin(step*Math.PI*2)*.015;legs[1].position.z=-legs[0].position.z
    ink.opacity=c>climb?0:1-T.MathUtils.smoothstep(u,.9,1)
  }
}
export function streetWater(scene:T.Scene,size:number,halfRate=false){
  const climber=helix(scene)
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  const surface=asphalt()
  const data=new Uint8Array(512*512)
  for(let i=0;i<data.length;i++)data[i]=rand()*255
  const grain=new T.DataTexture(data,512,512,T.RedFormat)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true
  const shader={
    name:'Rain on patched asphalt',
    uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},grain:{value:null},road:{value:null},wet:{value:null},time:{value:0}},
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 mirror;
      varying vec2 ground;
      void main(){
        mirror=textureMatrix*vec4(position,1.);
        ground=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 mirror;
      varying vec2 ground;
      uniform sampler2D tDiffuse,grain,road,wet;
      uniform float time;
      float n(vec2 p){return texture2D(grain,p/512.).r-.5;}
      float streak(vec2 p,float span){
        return exp(-abs(p.x)*(4.+span)) * exp(-abs(p.y)*.37);
      }
      void main(){
        vec2 p=ground;
        float grit=n(p*105.);
        float coarse=n(p*4.)*.46+n(p*12.)*.22+n(p*51.)*.09;
        float depth=length((p-vec2(.48,2.16))/vec2(2.03,1.92))+coarse*.49+grit*.08;
        float pool=1.-smoothstep(.94,1.,depth);
        float wetness=1.-texture2D(wet,p*.116).g+coarse+.15*grit;
        float gloss=mix(.13+.28*smoothstep(.17,.38,wetness),.83,pool);
        float ripples=sin(p.y*64.+time*2.+n(p*6.)*2.)*.00072;
        vec2 uv=mirror.xy/mirror.w;
        vec2 scatter=vec2(n(p*35.),n(p*82.));
        uv+=vec2(.001*coarse,ripples)+scatter*mix(vec2(.015,.16),vec2(.0007,.0017),pool);
        vec4 sampleColor=texture2D(tDiffuse,clamp(uv,.001,.999));
        vec3 reflected=sampleColor.rgb*mix(pool,1.,sampleColor.a);
        vec3 stone=texture2D(road,p*.15).rgb;
        float fleck=max(0.,.52+grit*1.45+coarse);
        vec3 key=vec3(.44,.14,.027)*exp(-distance(p,vec2(-2.85,1.7))*.91)
          +vec3(.36,.032,.006)*exp(-distance(p,vec2(3.5,-.8))*1.15);
        vec3 light=key*(.38+fleck)+vec3(.037,.051,.069);
        vec3 base=stone*light*12.*(.28+fleck);
        vec3 spec=vec3(1.,.42,.095)*(streak(p-vec2(-1.92+coarse,2.),-.9)*.4+streak(p-vec2(1.2+coarse,-6.),1.)*.53)
          +vec3(1.,.044,.005)*streak(p-vec2(2.47+coarse,-.5),2.);
        vec3 col=base*(1.-pool)+gloss*mix(min(reflected,vec3(.36)),reflected,pool)
          +spec*fleck*max(0.,wetness)*(1.-pool);
        col*=1.-.82*exp(-length((p-vec2(-2.32,3.55))*vec2(2.65,4.)));
        col=mix(col,vec3(.16,.19,.22),smoothstep(12.,54.,length(p-cameraPosition.xz)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }
  const mirror=new Reflector(new T.PlaneGeometry(110,110),{textureWidth:size,textureHeight:size,shader,multisample:0})
  mirror.rotation.x=-Math.PI/2
  const mat=mirror.material as T.ShaderMaterial
  mat.uniforms.grain.value=grain;mat.uniforms.road.value=surface.map;mat.uniforms.wet.value=surface.rough
  const getCamera=mirror.getReflectionCamera.bind(mirror)
  mirror.getReflectionCamera=(camera:T.Camera)=>{
    const proxy=getCamera(camera)
    proxy.layers.set(0);proxy.layers.enable(2)
    return proxy
  }
  // low tier: refresh the reflection every other frame; the previous one holds in between
  if(halfRate){const draw=mirror.onBeforeRender;let n=0
    mirror.onBeforeRender=function(this:T.Object3D,...a:Parameters<typeof draw>){if(n++%2===0)draw.apply(this,a)}}
  scene.add(mirror)
  return (time:number,eye:T.Vector3)=>{mat.uniforms.time.value=time;climber(time,calm,eye)}
}
