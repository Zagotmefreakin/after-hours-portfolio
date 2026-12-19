import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Final look: controlled film grain, vignette, a hint of lens fringe at the edges. Folded into the
// output pass (tone mapping + sRGB) so the frame is read and written once; grain and vignette run
// after the sRGB transfer, in display space, so grain reads like film not like noise.
function filmify(output: OutputPass) {
  const u = output.uniforms as Record<string, THREE.IUniform>;
  u.uTime = { value: 0 }; u.uGrain = { value: 0.033 }; u.uRes = { value: new THREE.Vector2(1, 1) };
  let fs = output.material.fragmentShader;
  fs = fs.replace('uniform sampler2D tDiffuse;', `uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform vec2 uRes;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.13) * 43758.5453); }`);
  fs = fs.replace('gl_FragColor = texture2D( tDiffuse, vUv );', `vec2 c = vUv - 0.5; float r2 = dot(c, c); vec2 off = c * r2 * 0.006;
    gl_FragColor = vec4(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b, 1.0);`);
  const end = fs.lastIndexOf('}');
  fs = fs.slice(0, end) + `
    float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    float g = h(floor(vUv * uRes / 1.5)) - 0.5;
    gl_FragColor.rgb += g * uGrain * (1.0 - lum * 0.6); // grain lives in the shadows
    gl_FragColor.rgb *= 1.0 - smoothstep(0.18, 0.75, r2) * 0.55; // vignette
  }`;
  if (!fs.includes('uGrain') || !fs.includes('vUv + off')) throw new Error('film: OutputShader changed shape');
  output.material.fragmentShader = fs;
  return u;
}

export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, bloom: boolean) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloomPass: UnrealBloomPass | null = null;
  if (bloom) {
    bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.104, 0.31, 1.25);
    composer.addPass(bloomPass);
  }
  const output = new OutputPass();
  const film = filmify(output);
  composer.addPass(output);
  return {
    composer,
    setBloom(on: boolean) { if (bloomPass) bloomPass.enabled = on; },
    update(t: number, w: number, h: number) {
      film.uTime.value = t % 100;
      (film.uRes.value as THREE.Vector2).set(w, h);
    },
  };
}
