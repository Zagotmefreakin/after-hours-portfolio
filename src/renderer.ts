import * as THREE from 'three';
import { buildWorld, LAYER_REAL } from './world';
import { constellationCaption } from './constellation';
import { Rail } from './rail';
import { Sound } from './audio';
import { makeComposer } from './post';
import { pickTier, quality, lower } from './quality';
import { entryById, type NodeId } from './content';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const debug = new URLSearchParams(location.search).has('debug');

import type { RendererState } from './contracts/stabilization';

export async function start(canvas: HTMLCanvasElement, current: () => NodeId,
  routeTo: (path: string) => void, lifecycle: (state: RendererState) => void) {
  const context = canvas.getContext('webgl2', { powerPreference: 'high-performance', alpha: true });
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const sheet = $('#index');
  let focus = current();
  let tier = pickTier();
  const q = quality(tier);
  renderer.setPixelRatio(q.dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.info.autoReset = false; // count the whole frame, all passes
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft is gone in this three.js; it fell back with a warning
  // The only shadow is the wall lamp's (a 6-face cube map). Redraw it at ~20 Hz, or every frame while the door swings.
  renderer.shadowMap.autoUpdate = false;
  let shadowAt = -1, lastDoor = -1;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x66636a, 0.021);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 260);
  camera.layers.enable(LAYER_REAL);


  const tBuild = performance.now();
  const world = await buildWorld(scene, renderer, q);
  const built = performance.now();
  await renderer.compileAsync(scene, camera);
  const buildMs = performance.now() - tBuild;
  const timing = { construction: built - tBuild, shaders: buildMs - (built - tBuild), firstFrame: 0 };
  const rail = new Rail(camera);
  rail.reduced = reduced;
  const post = makeComposer(renderer, scene, camera, q.bloom);
  const sound = new Sound();
  sound.doorPos.copy(world.doorPos);
  sound.humPos.copy(world.transformerPos);

  // ---------- hotspots: DOM buttons tracked to 3D anchors (keyboard + screen reader reachable) ----------
  const spotsEl = $('#spots');
  const spotBtns = world.hotspots.map((h) => {
    const b = document.createElement('button');
    b.className = 'spot';
    b.innerHTML = `<span>${h.label}</span>`;
    b.setAttribute('aria-label', h.label);
    b.addEventListener('click', () => routeTo(entryById(h.id)!.route));
    spotsEl.append(b);
    return b;
  });
  const v3 = new THREE.Vector3();
  const spotState = spotBtns.map(() => ({ off: null as boolean | null, tf: '' }));
  function placeSpots() {
    world.hotspots.forEach((h, i) => {
      v3.copy(h.anchor).project(camera);
      const off = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05 || focus === h.id;
      const tf = `translate(${Math.round(((v3.x + 1) / 2) * innerWidth)}px, ${Math.round(((1 - v3.y) / 2) * innerHeight)}px)`;
      const b = spotBtns[i], was = spotState[i];
      if (was.off !== off) { b.classList.toggle('off', off); b.tabIndex = off ? -1 : 0; was.off = off; }
      if (was.tf !== tf) { b.style.transform = tf; was.tf = tf; }
    });
  }
  let idle = 0;

  // ---------- pointer: look a little, hover, click ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hint = $('#hint');
  const proxies = world.hotspots.map((h) => h.mesh);
  function pick(x: number, y: number) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(proxies, false)[0];
    return hit ? world.hotspots.find((h) => h.mesh === hit.object) : undefined;
  }
  function pickCat(x: number, y: number) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(world.cat, true).length > 0;
  }
  function petCat() { world.pet(); sound.purr(world.catPos); }
  const petBtn = document.createElement('button');
  petBtn.className = 'pet-cat'; petBtn.textContent = 'Pet the cat';
  petBtn.addEventListener('click', petCat);
  document.body.appendChild(petBtn);
  // SymphonyGraph, the constellation in the puddle: its own small target, checked before the puddle's
  const caption = constellationCaption();
  function pickStars(x: number, y: number) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(world.stars.proxy, false).length > 0;
  }
  function touchStars() { world.stars.touch(); caption.show(); }
  const starsBtn = document.createElement('button');
  starsBtn.className = 'pet-cat sg-btn'; starsBtn.textContent = 'Stars in the puddle — SymphonyGraph';
  starsBtn.addEventListener('click', touchStars);
  document.body.appendChild(starsBtn);
  // 'Show me the stars' from the becoming panel: wait for the camera to settle on the street, then touch them
  addEventListener('ah:stars', () => setTimeout(touchStars, 1800));
  let dragging = false, lastX = 0, lastY = 0, moved = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; moved = 0; });
  addEventListener('pointerup', (e) => {
    if (dragging && moved < 8 && e.target === canvas) {
      if (pickCat(e.clientX, e.clientY)) petCat();
      else if (focus === 'street' && pickStars(e.clientX, e.clientY)) touchStars();
      else {
        const h = pick(e.clientX, e.clientY);
        if (h && h.id !== focus) routeTo(entryById(h.id)!.route);
      }
    }
    dragging = false;
  });
  addEventListener('pointermove', (e) => {
    idle = 0;
    document.body.classList.remove('show-spots');
    if (e.pointerType === 'mouse') rail.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (e.pointerType !== 'mouse') rail.nudge(dx * 0.003, -dy * 0.003);
      lastX = e.clientX; lastY = e.clientY;
    }
    if (e.pointerType === 'mouse') {
      const cat = pickCat(e.clientX, e.clientY);
      const stars = !cat && focus === 'street' && pickStars(e.clientX, e.clientY);
      const h = cat || stars ? undefined : pick(e.clientX, e.clientY);
      const show = cat || stars || (!!h && h.id !== focus);
      document.body.classList.toggle('hovering', show);
      hint.classList.toggle('on', show);
      if (show) { hint.textContent = cat ? 'Pet the cat' : stars ? 'Stars in the puddle · SymphonyGraph' : h!.label; hint.style.left = e.clientX + 16 + 'px'; hint.style.top = e.clientY + 14 + 'px'; }
    }
  });


  const panel = $('#panel');
  const bar = $('.bar');
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    post.composer.setPixelRatio(renderer.getPixelRatio());
    post.composer.setSize(innerWidth, innerHeight);
    reframe();
  }
  function reframe() { camera.aspect = innerWidth / innerHeight; rail.snap(focus); }
  addEventListener('resize', resize);
  visualViewport?.addEventListener('resize', reframe);
  const observer = new ResizeObserver(() => rail.reframe());
  observer.observe(bar);
  observer.observe(panel);

  // ---------- loop + adaptive quality ----------
  const stats = $('#stats');
  stats.hidden = !debug;
  const frameTimes: number[] = [];
  let last = performance.now();
  let time = 0;
  let sampleFrom = 5; // seconds after load before judging performance

  let raf = 0;
  let suspended = false;
  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  function resume() {
    if (suspended || document.hidden || raf) return;
    last = performance.now();
    frame(last);
  }
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    suspended = true;
    pause();
    lifecycle('lost');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      world.bakeSky();
      shadowAt = -1;
      focus = current();
      resize();
      suspended = false;
      resume();
      lifecycle('ready');
    } catch {
      suspended = true;
      pause();
      lifecycle('unavailable');
    }
  });

  // Frame budget: an ambient scene doesn't need the display's 120 Hz. 60 fps while looking at the
  // street, 30 with a panel open or after 15 s without input, 10 when the window is in the background.
  let focused = document.hasFocus();
  addEventListener('focus', () => { focused = true; });
  addEventListener('blur', () => { focused = false; });
  function frame(now: number) {
    if (suspended || document.hidden) return;
    const cap = !focused ? 10 : (focus !== 'street' || idle > 15) ? 30 : 60;
    if (now - last < 1000 / cap - 2) { raf = requestAnimationFrame(frame); return; }
    if (timing.firstFrame && sheet.classList.contains('open') && document.body.dataset.renderer === 'ready') {
      raf = requestAnimationFrame(frame);
      last = now;
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    const ambient = reduced ? 0 : time;
    renderer.info.reset();
    rail.update(dt, ambient);
    camera.updateMatrixWorld();
    world.update(ambient, dt, camera, focus);
    const door = world.doorOpen();
    // Bound the six-face shadow pass independently of display refresh.
    if (shadowAt < 0 || (time >= shadowAt && (Math.abs(door-lastDoor) > .001 || (!reduced && tier !== 'low')))) {
      renderer.shadowMap.needsUpdate = true;
      shadowAt = time + (Math.abs(door-lastDoor) > .001 ? 1/24 : 1/10);
      lastDoor = door;
    }
    sound.update(camera, world.doorOpen(), world.trainProgress(), world.carProgress(), world.neonPos, world.neonSputter());
    post.update(ambient, innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
    post.composer.render(dt);
    placeSpots();

    idle += dt;
    if (idle > 7) document.body.classList.add('show-spots');

    // adaptive: if the median frame stays over 22 ms, step down once per 4 s window
    // sample only at the full 60 fps budget: capped frames are slow on purpose
    if (cap === 60 && time > sampleFrom) {
      frameTimes.push(dt * 1000);
      if (frameTimes.length >= 120) {
        const med = [...frameTimes].sort((a, b) => a - b)[60];
        frameTimes.length = 0;
        const next = lower(tier);
        if (med > 22 && next) {
          tier = next;
          const nq = quality(next);
          renderer.setPixelRatio(nq.dpr);
          post.setBloom(nq.bloom);
          resize();
          sampleFrom = time + 4;
          if (debug) console.info('[after-hours] quality →', next, 'median', med.toFixed(1), 'ms');
        }
      }
    }
    if (debug) {
      const i = renderer.info;
      stats.textContent = `tier ${tier} · dpr ${renderer.getPixelRatio()}\n${(1 / Math.max(dt, 1e-3)).toFixed(0)} fps · ${(dt * 1000).toFixed(1)} ms\ncalls ${i.render.calls} · tris ${(i.render.triangles / 1000).toFixed(1)}k\ngeo ${i.memory.geometries} · tex ${i.memory.textures}`;
    }
    raf = requestAnimationFrame(frame);
  }

  focus = current();
  resize();
  if (context.isContextLost()) {
    suspended = true;
    lifecycle('lost');
  } else resume();
  timing.firstFrame = performance.now();
  if (debug) (window as any).__ah = { scene, renderer, camera, rail, world, buildMs, timing, get tier() { return tier; } };
  return {
    go(id: NodeId) { focus = id; rail.go(id); },
    enter() { if (!reduced && innerWidth >= innerHeight) rail.flyFrom(new THREE.Vector3(-.76, 2.3, 12), new THREE.Vector3(0, 2, -4), 'street', 3.2); },
    toggle: () => sound.toggle(),
    unlock: () => world.setUnlocked(true)
  };
  }
