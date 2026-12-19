import { ENTRIES, entryById, entryByRoute, type NodeId } from './content';
import type { RendererState } from './contracts/stabilization';
import type { start } from './renderer';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const debug = new URLSearchParams(location.search).has('debug');


const canvas = $<HTMLCanvasElement>('#world');
const btnSound = $<HTMLButtonElement>('#btn-sound');
const sheet = $('#index');
const btnIndex = $('#btn-index');
const intro = $('#intro');
let engine: Awaited<ReturnType<typeof start>>;
let state: RendererState = 'loading';
let focus: NodeId = 'street';
let explicitIndex = false;
let introDone = reduced || location.pathname !== '/';

function syncIndex() {
  const open = explicitIndex || (introDone && state !== 'ready' && focus === 'street');
  const changed = open !== sheet.classList.contains('open');
  sheet.classList.toggle('open', open);
  btnIndex.setAttribute('aria-expanded', String(open));
  $('#close-index').hidden = focus === 'street' && state !== 'ready';
  for (const el of document.querySelectorAll<HTMLElement>('.bar,#spots,#panel,.pet-cat,.skip')) el.inert = open;
  if (changed && open) sheet.querySelector('a')?.focus({preventScroll:true});
  if (changed && !open && sheet.contains(document.activeElement)) btnIndex.focus();
}

function setIndex(open: boolean) {
  explicitIndex = open;
  syncIndex();
}

function lifecycle(next: RendererState) {
  state = next;
  document.body.dataset.renderer = state;
  canvas.style.visibility = state === 'ready' ? '' : 'hidden';
  $('#spots').hidden = state !== 'ready';
  const pet = document.querySelector<HTMLElement>('.pet-cat');
  if (pet) pet.hidden = state !== 'ready';
  btnSound.disabled = !engine;
  if (state === 'lost' || state === 'unavailable') endIntro();
  syncIndex();
}

let booted = false;
let opener: HTMLElement | null = null;
const usable = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el.isConnected && !el.closest('[inert]') && el.getClientRects().length > 0;

function routeTo(path: string, push = true) {
  const prev = focus;
  const from = document.activeElement as HTMLElement | null;
  focus = entryByRoute(path)?.id ?? 'street';
  if (push && location.pathname !== path) history.pushState({ id: focus }, '', path);
  document.body.dataset.place = focus;
  showPanel(focus);
  document.title = focus === 'street' ? 'AFTER HOURS — Manan Gulati' : `${entryById(focus)!.title} — AFTER HOURS`;
  if (push || focus !== 'street') endIntro();
  setIndex(false);
  if (booted) {
    // Screen readers hear the destination via focus, not a live region (no double announcement).
    if (focus !== 'street') {
      if (prev === 'street') opener = from && from !== document.body && !panel.contains(from) ? from : null;
      pTitle.focus({ preventScroll: true });
    } else if (prev !== 'street') {
      const o = opener, tryFocus = (el: HTMLElement | null) =>
        usable(el) && (el.focus({ preventScroll: true }), document.activeElement === el);
      const got = [o, btnIndex, sheet.querySelector<HTMLElement>('a')].find(tryFocus);
      // A hotspot stays hidden until the renderer's next frame; retry it once it is shown.
      if (o && got !== o) requestAnimationFrame(() => requestAnimationFrame(() => {
        if (focus === 'street' && document.activeElement === (got ?? document.body)) tryFocus(o);
      }));
      opener = null;
    }
  }
  if (state === 'ready') engine?.go(focus);
}
addEventListener('popstate', () => routeTo(location.pathname, false));

// ---------- the panel ----------
const panel = $('#panel');
const pTitle = panel.querySelector<HTMLElement>('.p-title')!;
pTitle.tabIndex = -1;
pTitle.id = 'p-title';
panel.setAttribute('aria-labelledby', 'p-title');

function showPanel(id: NodeId) {

  const e = entryById(id);
  if (!e) { panel.hidden = true; return; }
  panel.scrollTop = 0;
  panel.querySelector('.p-place')!.textContent = `${e.time} · ${e.place}`;
  panel.querySelector('.p-title')!.textContent = e.title;
  const st = panel.querySelector('.p-status')!;
  st.textContent = e.status;
  st.classList.toggle('red', /IN BUILD|CONSTRUCTION/.test(e.status));
  const body = panel.querySelector('.p-body')!;
  body.innerHTML = '';
  for (const l of e.lines) { const p = document.createElement('p'); p.textContent = l; body.append(p); }
  for (const l of e.links ?? []) { const a = document.createElement('a'); a.href = l.href; a.textContent = `→ ${l.label}`; a.target = '_blank'; a.rel = 'noopener'; body.append(a); }
  if (e.id === 'puddle') { // shown only once the street is drawn (style.css)
    const b = document.createElement('button'); b.type = 'button'; b.className = 'p-stars'; b.textContent = '✦ Show me the stars in the puddle';
    b.addEventListener('click', () => { routeTo('/'); dispatchEvent(new Event('ah:stars')); });
    body.append(b);
  }
  panel.hidden = false;

}
panel.querySelector('.p-back')!.addEventListener('click', () => routeTo('/'));


$('.skip').addEventListener('click', e => { e.preventDefault(); endIntro(); setIndex(true); });
btnIndex.addEventListener('click', () => setIndex(!sheet.classList.contains('open')));
$('#close-index').addEventListener('click', () => setIndex(false));
sheet.addEventListener('click', (e) => { if (e.target === sheet) setIndex(false); });
document.querySelectorAll<HTMLAnchorElement>('[data-route]').forEach((a) =>
  a.addEventListener('click', (ev) => { ev.preventDefault(); setIndex(false); routeTo(a.dataset.route!); }),
);

// ---------- sound ----------

async function toggleSound() {
  if (!engine) return;
  const on = await engine.toggle();
  btnSound.setAttribute('aria-pressed', String(on));
  btnSound.textContent = on ? 'Sound on' : 'Sound off';
}
btnSound.addEventListener('click', toggleSound);

// ---------- keyboard ----------
let typed = '';
let unlocked = false;
const toast = $('#toast');
function say(msg: string) { toast.textContent = msg; toast.classList.add('on'); setTimeout(() => toast.classList.remove('on'), 2600); }
addEventListener('keydown', (e) => {
  if (!introDone) endIntro();
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') {
    if (sheet.classList.contains('open')) setIndex(false);
    else if (focus !== 'street') routeTo('/');
    return;
  }
  if (e.key === 'Tab') document.body.classList.add('show-spots');
  if (e.key.toLowerCase() === 'i' && !e.metaKey && !e.ctrlKey) setIndex(!sheet.classList.contains('open'));
  if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) toggleSound();
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const order: NodeId[] = ['street', ...ENTRIES.map((x) => x.id)];
    const i = order.indexOf(focus);
    const n = order[(i + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length];
    routeTo(n === 'street' ? '/' : entryById(n)!.route);
  }
  // the maintenance code
  typed = (typed + e.key.toLowerCase()).slice(-4);
  if (typed === 'fafo' && !unlocked) {
    unlocked = true;
    engine?.unlock();
    say('maintenance mode · check the alley');
  }
});


function endIntro() {
  if (introDone) return;
  introDone = true;
  intro.classList.add('gone');
  intro.inert = true;
  setTimeout(() => intro.remove(), 1300);
  syncIndex();
  if (state === 'ready' && focus === 'street' && !explicitIndex) engine?.enter();
}
if (introDone) intro.remove();
else {
  $('#skip').addEventListener('click', endIntro);
  intro.addEventListener('pointerdown', endIntro);
  setTimeout(endIntro, 4200);
}

// ---------- the clock always starts at 02:43 ----------
const clock = $('#clock');
const t0 = performance.now();
setInterval(() => {
  const m = 2 * 60 + 43 + Math.floor((performance.now() - t0) / 60000);
  clock.textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}, 5000);


routeTo(location.pathname, false);
booted = true;
lifecycle('loading');
performance.mark('portfolio-ready');

// Let HTML paint even when the graphics bundle is cached.
requestAnimationFrame(() => setTimeout(async () => {
  try {
    const { start } = await import('./renderer');
    engine = await start(canvas, () => focus, routeTo, lifecycle);
    if (unlocked) engine?.unlock();
    if (state !== 'lost') lifecycle(engine ? 'ready' : 'unavailable');
  } catch (error) {
    if (debug) console.warn('Graphics unavailable', error);
    lifecycle('unavailable');
  }
}, 0));
