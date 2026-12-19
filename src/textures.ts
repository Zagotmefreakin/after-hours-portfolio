// Procedural canvas textures. Zero downloaded image assets in Phase 0:
// every surface is generated at load from a seeded RNG, so the provenance is "this file".
import * as THREE from 'three';

let seed = 2043;
export function rand(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
export const rr = (a: number, b: number) => a + rand() * (b - a);

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  return { c, g };
}

function tex(c: HTMLCanvasElement, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Cheap multi-octave blotch noise: many translucent blurred circles.
function blotches(destination: CanvasRenderingContext2D, w: number, h: number, n: number, light: string, dark: string, maxR: number) {
  // Apply the destination blur once to the complete layer, not once per dab.
  const { c, g } = canvas(w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() > 0.5 ? light : dark;
    g.globalAlpha = rr(0.02, 0.08);
    g.beginPath();
    g.arc(rand() * w, rand() * h, rr(maxR * 0.1, maxR), 0, Math.PI * 2);
    g.fill();
  }
  destination.drawImage(c, 0, 0);
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < n; i++) {
    const p = ((rand() * h) | 0) * w + ((rand() * w) | 0);
    const v = rand() > 0.5 ? 255 : 0;
    d[p * 4] += (v - d[p * 4]) * alpha;
    d[p * 4 + 1] += (v - d[p * 4 + 1]) * alpha;
    d[p * 4 + 2] += (v - d[p * 4 + 2]) * alpha;
  }
  g.putImageData(img, 0, 0);
}

/** Board-formed concrete: panel seams, tie holes, rain streaks. Returns colour + roughness. */
export function concrete(base = '#6f6f6a', w = 1024, h = 1024) {
  const { c, g } = canvas(w, h);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  g.filter = 'blur(6px)';
  blotches(g, w, h, 900, '#8a8983', '#3d3d3a', 90);
  g.filter = 'none';
  // horizontal board marks
  for (let y = 0; y < h; y += 32) {
    g.fillStyle = `rgba(0,0,0,${rr(0.03, 0.09)})`;
    g.fillRect(0, y + rr(-2, 2), w, 2);
  }
  // panel seams + tie holes
  for (let x = 0; x <= w; x += w / 2) {
    g.fillStyle = 'rgba(15,15,14,0.55)';
    g.fillRect(x - 2, 0, 4, h);
  }
  for (let y = 0; y <= h; y += h / 2) {
    g.fillStyle = 'rgba(15,15,14,0.45)';
    g.fillRect(0, y - 2, w, 3);
  }
  for (let x = w / 8; x < w; x += w / 4)
    for (let y = h / 8; y < h; y += h / 4) {
      g.fillStyle = 'rgba(20,20,18,0.8)';
      g.beginPath();
      g.arc(x, y, 6, 0, Math.PI * 2);
      g.fill();
      // rust bleed under tie holes
      const grd = g.createLinearGradient(x, y, x, y + rr(40, 140));
      grd.addColorStop(0, 'rgba(90,45,20,0.35)');
      grd.addColorStop(1, 'rgba(90,45,20,0)');
      g.fillStyle = grd;
      g.fillRect(x - 3, y, 6, 140);
    }
  // vertical rain streaks
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const len = rr(60, h);
    const grd = g.createLinearGradient(x, 0, x, len);
    grd.addColorStop(0, `rgba(20,20,18,${rr(0.1, 0.3)})`);
    grd.addColorStop(1, 'rgba(20,20,18,0)');
    g.fillStyle = grd;
    g.fillRect(x, 0, rr(1, 6), len);
  }
  speckle(g, w, h, 60000, 0.25);
  const map = tex(c);

  const r = canvas(256, 256);
  r.g.fillStyle = '#d8d8d8';
  r.g.fillRect(0, 0, 256, 256);
  r.g.filter = 'blur(3px)';
  blotches(r.g, 256, 256, 200, '#ffffff', '#909090', 30);
  const rough = tex(r.c, 1, false);
  return { map, rough };
}

/** Wet asphalt with worn paint, cracks and a puddle-shaped roughness map. */
export function asphalt(w = 1024, h = 1024) {
  const { c, g } = canvas(w, h);
  g.fillStyle = '#161617';
  g.fillRect(0, 0, w, h);
  g.filter = 'blur(10px)';
  blotches(g, w, h, 500, '#26262a', '#0b0b0c', 120);
  g.filter = 'none';
  speckle(g, w, h, 95000, 0.11);
  // cracks: random walks
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  for (let i = 0; i < 14; i++) {
    let x = rand() * w, y = rand() * h, a = rand() * Math.PI * 2;
    g.lineWidth = rr(1, 2.5);
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 40; s++) {
      a += rr(-0.6, 0.6);
      x += Math.cos(a) * 8;
      y += Math.sin(a) * 8;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // tar seal patches
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(5,5,6,0.6)';
    g.fillRect(rand() * w, rand() * h, rr(60, 260), rr(10, 40));
  }
  const map = tex(c);

  // roughness: wet everywhere, very wet in puddle blobs
  const r = canvas(512, 512);
  r.g.fillStyle = '#c0c0c0';
  r.g.fillRect(0, 0, 512, 512);
  r.g.filter = 'blur(8px)';
  for (let i = 0; i < 26; i++) {
    r.g.fillStyle = `rgb(${rr(55, 90)},${rr(55, 90)},${rr(55, 90)})`;
    r.g.beginPath();
    r.g.ellipse(rand() * 512, rand() * 512, rr(10, 60), rr(6, 30), rand() * 3, 0, Math.PI * 2);
    r.g.fill();
  }
  r.g.filter = 'none';
  speckle(r.g, 512, 512, 19000, 0.055);
  const rough = tex(r.c, 1, false);
  return { map, rough };
}

export function bricks() {
  const { c, g } = canvas(1024, 1024);
  g.fillStyle = '#2b2422';
  g.fillRect(0, 0, 1024, 1024);
  const bw = 64, bh = 24;
  for (let y = 0, row = 0; y < 1024; y += bh, row++)
    for (let x = row % 2 ? -bw / 2 : 0; x < 1024; x += bw) {
      const l = rr(22, 40);
      g.fillStyle = `hsl(${rr(8, 18)},${rr(15, 30)}%,${l}%)`;
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  g.filter = 'blur(8px)';
  blotches(g, 1024, 1024, 400, '#111', '#000', 120);
  g.filter = 'none';
  speckle(g, 1024, 1024, 80000, 0.3);
  return tex(c);
}

export function corrugated() {
  const { c, g } = canvas(512, 512);
  for (let x = 0; x < 512; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, '#2b2d2b');
    grd.addColorStop(0.5, '#4a4d49');
    grd.addColorStop(1, '#232523');
    g.fillStyle = grd;
    g.fillRect(x, 0, 16, 512);
  }
  g.filter = 'blur(12px)';
  blotches(g, 512, 512, 200, '#6b3d22', '#141414', 80);
  g.filter = 'none';
  speckle(g, 512, 512, 40000, 0.3);
  return tex(c);
}

/** Soft round sprite for steam / glow. */
export function softDot() {
  const { c, g } = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// ---------- Environmental typography ----------

function tornRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 0; i <= 20; i++) g.lineTo(x + (w * i) / 20, y + rr(-4, 4));
  for (let i = 0; i <= 14; i++) g.lineTo(x + w + rr(-3, 3), y + (h * i) / 14);
  for (let i = 20; i >= 0; i--) g.lineTo(x + (w * i) / 20, y + h + rr(-10, 6) * (rand() > 0.85 ? 3 : 1));
  for (let i = 14; i >= 0; i--) g.lineTo(x + rr(-3, 3), y + (h * i) / 14);
  g.closePath();
  g.fill();
}

/** Stencil lettering: text with bridges knocked out, overspray and drips. */
function stencil(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, spacing = 0.06) {
  g.save();
  g.font = `900 ${size}px "Arial Black", "Helvetica Neue", Impact, sans-serif`;
  g.textBaseline = 'alphabetic';
  // overspray
  g.shadowColor = color;
  g.shadowBlur = size * 0.12;
  g.globalAlpha = 0.25;
  g.fillStyle = color;
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + size * spacing;
  }
  g.shadowBlur = 0;
  g.globalAlpha = 0.92;
  cx = x;
  const lt = document.createElement('canvas');
  lt.width = g.canvas.width;
  lt.height = g.canvas.height;
  const l = lt.getContext('2d')!;
  l.font = g.font;
  l.fillStyle = color;
  for (const ch of text) {
    l.fillText(ch, cx, y);
    const cw = l.measureText(ch).width;
    // stencil bridges
    l.globalCompositeOperation = 'destination-out';
    l.fillRect(cx + cw * rr(0.35, 0.6), y - size, size * 0.05, size * 1.1);
    l.globalCompositeOperation = 'source-over';
    // drips
    for (let d = 0; d < 2; d++) {
      if (rand() > 0.55) continue;
      const dx = cx + rand() * cw;
      l.fillRect(dx, y - 4, rr(2, 5), rr(10, size * 0.9));
    }
    cx += cw + size * spacing;
  }
  // spray grain: punch random holes
  l.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9000; i++) l.fillRect(rand() * lt.width, y - size + rand() * size * 1.9, 2, 2);
  g.drawImage(lt, 0, 0);
  g.restore();
}

/** Hand-style tag: original loopy strokes, not a copy of any writer's letters. */
function tag(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = s * 0.09;
  g.beginPath();
  let px = x, py = y;
  g.moveTo(px, py);
  for (let i = 0; i < 7; i++) {
    const nx = px + rr(s * 0.15, s * 0.45);
    const ny = y + rr(-s * 0.5, s * 0.2);
    g.bezierCurveTo(px + rr(-s * 0.3, s * 0.5), py - s * rr(0.2, 0.9), nx - s * 0.2, ny + s * rr(0.2, 0.7), nx, ny);
    px = nx;
    py = ny;
  }
  g.stroke();
  g.lineWidth = s * 0.03;
  g.beginPath();
  g.moveTo(x - s * 0.1, y + s * 0.25);
  g.quadraticCurveTo((x + px) / 2, y + s * 0.5, px + s * 0.2, y + s * 0.1);
  g.stroke();
  g.restore();
}

function poster(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, paper = '#e8e5da') {
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(rot);
  g.translate(-w / 2, -h / 2);
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = 6;
  tornRect(g, 0, 0, w, h, paper);
  g.shadowBlur = 0;
  // photocopy toner grit
  for (let i = 0; i < (w * h) / 60; i++) {
    g.fillStyle = `rgba(0,0,0,${rr(0.05, 0.25)})`;
    g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
  paint(g, w, h);
  // wheatpaste wrinkles
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 5; i++) {
    g.lineWidth = rr(1, 3);
    g.beginPath();
    g.moveTo(rand() * w, 0);
    g.lineTo(rand() * w, h);
    g.stroke();
  }
  g.restore();
}

const MONO = '"Courier New", ui-monospace, monospace';
const HEAVY = '900 {s}px "Arial Black", "Helvetica Neue", Impact, sans-serif';
const heavy = (s: number) => HEAVY.replace('{s}', String(s));

/**
 * The warehouse facade decal, 4096x1536 → maps onto 20m x 7.5m of wall.
 * variant 'real' is what you see; 'reflected' is the world in the puddle.
 */
export function wallDecal(variant: 'real' | 'reflected') {
  seed = variant === 'real' ? 77 : 77; // same layout, different words
  const W = 4096, H = 1536;
  const { c, g } = canvas(W, H);
  const px = (m: number) => (m / 20) * W; // metres → px (wall spans x -14..6)
  const py = (m: number) => H - (m / 7.5) * H; // height metres → px

  // The reflected wall's words are painted upside down, so in the water they read the right way round.
  // A real reflection would mirror them. This one doesn't: the first quiet impossibility.
  const flipV = (yTop: number, yBot: number, draw: () => void) => {
    g.save();
    const yc = (yTop + yBot) / 2;
    g.translate(0, yc);
    g.scale(1, -1);
    g.translate(0, -yc);
    draw();
    g.restore();
  };
  if (variant === 'real') {
    // Broad dry brush. Each glyph follows a different hand-cut centreline.
    const letters: Record<string,string> = {
      M:'M3 105 L8 4 46 62 83 5 88 103',
      A:'M0 102 L42 4 84 102 M9 72 L80 61',
      N:'M6 102 L9 4 79 100 80 0',
      G:'M84 17 C45 -30 -20 41 14 86 Q39 123 81 85 L83 55 48 60',
      U:'M6 4 Q-1 112 44 98 Q82 98 80 2',
      L:'M9 1 L6 98 87 87',
      T:'M0 9 L89 2 M44 8 L38 106',
      I:'M6 11 L80 1 M44 6 L38 94 M4 102 L79 91',
    };
    for (const [row, word] of ['MANAN','GULATI'].entries()) {
      g.save();
      g.translate(px(3.34), py(5.62-row*1.36));
      g.transform(10.8/word.length,-0.16,-0.37,2.17,0,0);
      for (const ch of word) {
        const path = new Path2D(letters[ch]);
        g.save();
        g.rotate(rr(-0.055,0.055));
        g.lineJoin='bevel';
        for(let j=0;j<22;j++) {
          g.save();
          g.translate(rr(-9,9),rr(-5,5));
          g.lineWidth=j===0?14:rr(0.55,4);
          g.strokeStyle=j===0?'#f8ebcf':'rgba(255,241,216,.62)';
          g.stroke(path);
          g.restore();
        }
        g.fillStyle='#ebdfc8';
        g.fillRect(6,94,1,rr(8,34));
        g.restore();
        g.translate(105,0);
      }
      g.restore();
    }
    g.save();
    g.globalCompositeOperation='destination-out';
    for(let i=0;i<14000;i++) g.fillRect(rr(570,1900),rr(250,1000),rr(1,5),rr(.4,2));
    g.restore();
  } else {
    flipV(py(5.3) - 190, py(5.3) + 40, () => stencil(g, 'WHO HE IS BECOMING', px(3.2), py(5.3), 190, '#c3ff00'));
    flipV(py(4.75) - 60, py(4.75) + 14, () => {
      g.font = `700 64px ${MONO}`;
      g.fillStyle = 'rgba(232,229,218,0.85)';
      g.fillText('a café above the clouds · music after dark · nobody in a hurry', px(3.3), py(4.75));
    });
  }

  // red underline band — emergency red used sparingly, as signal not decoration
  g.fillStyle = 'rgba(255,50,30,0.85)';
  g.fillRect(px(3.25), py(2.97), px(5.7), 9);

  // poster cluster left of the door
  const posters: [number, number, number, number, number, (g: CanvasRenderingContext2D, w: number, h: number) => void, string?][] = [
    [4.2,0.35,1.7,2.32,-0.062,(g,w,h)=>{
      g.strokeStyle='#ff5933';
      g.lineWidth=5;
      for(let i=0;i<34;i++){
        g.beginPath();
        g.ellipse(w/2,115+i*6,145,40+i*1.7,i*.085,0,2*Math.PI);
        g.stroke();
      }
      g.font=heavy(60);
      g.fillStyle='#fbecd7';
      g.fillText('PHASE / Ø',14,h-40,w-28);
    },'#121214'],
    [5.9, 0.4, 1.9, 2.35, -0.03, (g, w) => {
      g.fillStyle = '#101011';
      g.font = heavy(130);
      g.fillText('AFTER', 24, 150);
      g.fillText('HOURS', 24, 280);
      g.fillStyle = '#ff321e';
      g.fillRect(24, 310, w - 48, 18);
      g.fillStyle = '#101011';
      g.font = `700 34px ${MONO}`;
      g.fillText('an unfinished world', 24, 390);
      g.fillText('by an unfinished person', 24, 432);
      g.font = `700 28px ${MONO}`;
      g.fillText('doors 02:43 — no closing time', 24, 520);
    }],
    [8.3, 0.7, 1.5, 2.1, 0.04, (g, w) => {
      g.fillStyle = '#101011';
      g.fillRect(0, 0, w, 130);
      g.fillStyle = '#e8e5da';
      g.font = heavy(110);
      g.fillText('VOID', 24, 112);
      g.fillStyle = '#101011';
      g.font = `700 30px ${MONO}`;
      ['no ads.', 'no clutter.', 'remote first.', 'v1.0.0', '→ the TV on the', '   pavement'].forEach((t, i) => g.fillText(t, 24, 190 + i * 44));
    }],
    [9.6, 2.7, 1.3, 1.3, -0.08, (g) => {
      g.fillStyle = '#101011';
      g.font = heavy(56);
      g.fillText('LOST:', 20, 80);
      g.font = `700 26px ${MONO}`;
      ['one black cat', 'answers to nothing', 'moves when', 'unobserved'].forEach((t, i) => g.fillText(t, 20, 130 + i * 34));
    }, '#e6dfc6'],
    [9.9, 0.9, 1.0, 1.0, 0.02, (g) => {
      g.fillStyle = '#c3ff00';
      g.fillRect(0, 0, 400, 400);
      g.fillStyle = '#101011';
      g.font = heavy(64);
      g.fillText('NOW', 20, 84);
      g.fillText('LEARN', 20, 150);
      g.fillText('ING:', 20, 216);
      g.font = `700 22px ${MONO}`;
      g.fillText('beatmatching.', 20, 270);
      g.fillText('be patient.', 20, 300);
    }, '#c3ff00'],
    [3.0, 0.6, 1.2, 1.7, 0.05, (g, w) => {
      g.fillStyle = '#101011';
      g.font = heavy(64);
      g.fillText('132', 20, 90);
      g.fillText('BPM', 20, 160);
      g.fillStyle = '#ff321e';
      for (let i = 0; i < 4; i++) g.fillRect(20 + i * ((w - 40) / 4), 200, (w - 40) / 4 - 10, 60);
      g.fillStyle = '#101011';
      g.font = `700 22px ${MONO}`;
      g.fillText('four on the floor', 20, 310);
      g.fillText('through concrete', 20, 340);
    }],
  ];
  for (const [mx, my, mw, mh, rot, paint, paper] of posters) {
    const w = px(mw), h = (mh / 7.5) * H;
    poster(g, px(mx), py(my + mh), w, h, rot, (gg) => paint(gg, w, h), paper);
  }

  // tags and stickers
  tag(g, px(1.0), py(1.2), 160, 'rgba(232,229,218,0.7)');
  tag(g, px(15.2), py(1.5), 200, 'rgba(195,255,0,0.65)');
  tag(g, px(11.6), py(3.4), 120, 'rgba(20,20,20,0.8)');
  for (let i = 0; i < 26; i++) {
    const sx = px(rr(5.5, 12)), sy = py(rr(0.4, 3.6));
    g.save();
    g.translate(sx, sy);
    g.rotate(rr(-0.4, 0.4));
    const col = ['#e8e5da', '#ff321e', '#101011', '#c3ff00', '#ff9d35'][(rand() * 5) | 0];
    g.fillStyle = col;
    if (rand() > 0.5) g.fillRect(-30, -20, 60, 40);
    else {
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = col === '#101011' ? '#e8e5da' : '#101011';
    g.font = `700 16px ${MONO}`;
    g.fillText(['4/4', 'MG', 'ACID', 'TB?', '02:43', 'VOID', '303', 'SYN'][(rand() * 8) | 0], -20, 6);
    g.restore();
  }
  // a tag only in the reflection
  if (variant === 'reflected') {
    flipV(py(2.4) - 54, py(2.4) + 12, () => {
      g.font = `700 54px ${MONO}`;
      g.fillStyle = '#ff9d35';
      g.fillText('↑ 2,600 m · keep walking', px(14.4), py(2.4));
    });
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Small emissive sign for the alley: "↓ BASEMENT" (normal) or the maintenance motto (unlocked). */
export function alleySign(unlocked: boolean) {
  const { c, g } = canvas(512, 256);
  g.fillStyle = '#0c0d0c';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#c3ff00';
  if (!unlocked) {
    g.font = heavy(84);
    g.fillText('↓ BASEMENT', 18, 150);
    g.font = `700 26px ${MONO}`;
    g.fillText('closed for construction', 22, 210);
  } else {
    g.font = heavy(44);
    g.fillText('FUCK AROUND.', 18, 58);
    g.fillText('FIND OUT.', 18, 114);
    g.fillStyle = '#ff321e';
    g.fillText('DOCUMENT', 18, 170);
    g.fillText('THE RESULTS.', 18, 226);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Train windows strip. */
export function trainWindows() {
  const { c, g } = canvas(1024, 64);
  g.fillStyle = '#121313';
  g.fillRect(0, 0, 1024, 64);
  for (let x = 8; x < 1024; x += 40) {
    if (rand() > 0.15) {
      g.fillStyle = rand() > 0.3 ? '#ffe9b8' : '#cfe3ff';
      g.fillRect(x, 16, 28, 26);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function sky(variant: 'night' | 'dawn') {
  const { c, g } = canvas(64, 512);
  const grd = g.createLinearGradient(0, 0, 0, 512);
  if (variant === 'night') {
    grd.addColorStop(0, '#040406');
    grd.addColorStop(0.5, '#45596b');
    grd.addColorStop(1, '#2a1a10'); // sodium light pollution near horizon
  } else {
    grd.addColorStop(0, '#0a1630');
    grd.addColorStop(0.55, '#3c3a5c');
    grd.addColorStop(0.8, '#c86c45');
    grd.addColorStop(1, '#f2b06a');
  }
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
