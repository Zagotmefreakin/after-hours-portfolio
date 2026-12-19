import * as THREE from 'three'

// The cube is GPU-only. Repaint the same target after WebGL restores its resources.
export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer, size: number) {
  const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType })
  const sky=new THREE.Mesh(new THREE.SphereGeometry(103,40,24),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.37,74.1)))*45316.1);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
    void main(){
      vec3 v=normalize(ray);vec2 p=v.xz/(.22+max(v.y,0.))*3.;
      float cloud=noise(p)*.48+noise(p*3.)*.28+noise(p*7.)*.16+noise(p*18.)*.08;
      // overcast, sodium-lit from below: warm grey haze at the horizon, neutral charcoal cloud above
      vec3 c=mix(vec3(.36,.29,.24),vec3(.062,.063,.068),smoothstep(.0,.55,v.y+cloud*.2));
      gl_FragColor=vec4(c*(.42+cloud*.85),1.);
    }`
  }))
  const skyScene = new THREE.Scene()
  skyScene.add(sky)
  const camera = new THREE.CubeCamera(1, 200, target)
  scene.background = target.texture
  return () => camera.update(renderer, skyScene)
}
