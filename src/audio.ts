// Procedural sound. Nothing is sampled or downloaded: every source is synthesised here,
// so the asset provenance record for audio is this file.
// Nothing is created until the visitor opts in (browsers require a gesture anyway).
import * as THREE from 'three';
import { beat as clubClock } from './beat';
import { BPM } from './contracts/stabilization';

const STEP = 60 / BPM / 4; // one 16th note
const LEAD = 0.06;          // first event after a (re)start lands this far ahead: never in the past
const AHEAD = 0.12;         // scheduling window

export class Sound {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private clubLP!: BiquadFilterNode;
  private clubGain!: GainNode;
  private clubPan!: PannerNode;
  private humPan!: PannerNode;
  private trainGain!: GainNode;
  private carGain!: GainNode;
  private neonGain: GainNode | null = null;
  private carPan!: StereoPannerNode;
  private carBP!: BiquadFilterNode;
  private rainGain!: GainNode;
  private dropNoise!: AudioBuffer;
  private nextDrop = 0;
  // the distant city: a shared bus with a big, dark room on it, and when each far-off thing next happens
  private cityBus!: GainNode;
  private cityVerb!: GainNode;
  private dogEcho!: DelayNode;
  private nextSiren = 0;
  private nextDog = 0;
  private nextBottle = 0;
  private beatZero = 0;
  private nextBeat = 0;
  private beat = 0;
  timer = 0;
  on = false;
  private noise!: AudioBuffer;
  private seq = 0;          // bumps on every on/off/visibility change; stale async work checks it and stops
  private stale = true;     // the schedule must be rebased before anything else is scheduled
  private lastUpdate = 0;   // audio time of the last update() from the render loop
  private hidden = false;

  /**
   * Opt in / out. Muting fades out, then suspends the context so its clock stops and nothing can
   * accumulate. Unmuting resumes, discards anything that would have been due, and joins the club on
   * the next future 16th of the shared grid, fading in from silence.
   */
  async toggle(): Promise<boolean> {
    if (!this.ctx) this.build();
    this.on = !this.on;
    const seq = ++this.seq;
    if (this.on) await this.wake(seq);
    else this.sleep(seq, 0.12);
    return this.on;
  }

  private gainTo(v: number, tc: number) {
    const g = this.master.gain, now = this.ctx!.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(v, now, tc);
  }

  private async wake(seq: number) {
    const ctx = this.ctx!;
    if (ctx.state !== 'running') { try { await ctx.resume(); } catch { /* retried on the next gesture */ } }
    if (seq !== this.seq || !this.on || this.hidden || ctx.state !== 'running') return;
    // toggle() and onstatechange can both land here after one resume: rebase once, never re-queue beats
    if (this.stale) this.rebase();
    const g = this.master.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(0.9, now, 0.35); // continue from wherever the last fade got to: no jump
  }

  private sleep(seq: number, tc: number) {
    const ctx = this.ctx!;
    this.gainTo(0, tc);
    this.stale = true;
    // suspend once the fade has settled (~6 time constants), unless something changed meanwhile
    window.setTimeout(() => { if (seq === this.seq && ctx.state === 'running' && (!this.on || this.hidden)) ctx.suspend().catch(() => {}); }, tc * 6000 + 60);
  }

  /** Throw away everything that would have been due and pick the grid up again from the shared clock. */
  /**
   * Page time minus audio time, for the moment a scheduled sound is actually heard.
   * getOutputTimestamp() pairs the two clocks at the output, latency included; right after a resume
   * it can be empty, so fall back to a direct reading plus the reported latencies.
   */
  private pageMinusAudio() {
    const ctx = this.ctx!;
    const ts = ctx.getOutputTimestamp?.();
    if (ts && ts.contextTime && ts.performanceTime) return ts.performanceTime / 1000 - ts.contextTime;
    return performance.now() / 1000 - ctx.currentTime + (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
  }

  private rebase() {
    const ctx = this.ctx!, now = ctx.currentTime;
    // audio time at which a kick must be scheduled to be heard at page time `origin`
    this.beatZero = clubClock.origin - this.pageMinusAudio();
    this.beat = Math.ceil((now + LEAD - this.beatZero) / STEP);
    this.nextBeat = this.beatZero + this.beat * STEP;
    this.nextDrop = now + LEAD;
    // distant city: missed events are dropped, not fired together
    if (this.nextSiren < now + 1) this.nextSiren = now + 20 + Math.random() * 40;
    if (this.nextDog < now + 1) this.nextDog = now + 12 + Math.random() * 30;
    if (this.nextBottle < now + 1) this.nextBottle = now + 8 + Math.random() * 25;
    this.stale = false;
  }

  private noiseBuffer(sec: number) {
    const ctx = this.ctx!;
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  /** Pink noise (Kellet's filter): energy falls with frequency, so it reads as water, not static. */
  private pinkBuffer(sec: number) {
    const ctx = this.ctx!;
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
    }
    return b;
  }

  /** Schedule individual raindrops a little ahead on the audio clock. ~15 a second: steady, ordinary rain. */
  private rain(ctx: AudioContext) {
    while (this.nextDrop < ctx.currentTime + AHEAD) {
      const t = this.nextDrop, k = Math.random();
      this.nextDrop += -Math.log(1 - Math.random()) / 15;
      const pan = ctx.createStereoPanner(); pan.pan.value = (Math.random() * 2 - 1) * 0.8; // same width as the bed
      const g = ctx.createGain(); g.gain.value = 0;
      g.connect(pan).connect(this.rainGain);
      if (k < 0.8) {
        // tick on wet asphalt: a few milliseconds of band-limited noise
        const s = ctx.createBufferSource(); s.buffer = this.dropNoise;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 + Math.random() * 2800; bp.Q.value = 1.4; // mix: was up to 6 kHz, the main source of fizz
        const a = 0.035 + Math.pow(Math.random(), 4) * 0.15, dec = 0.006 + Math.random() * 0.02;
        g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dec);
        s.connect(bp).connect(g); s.start(t, Math.random() * 0.9, dec + 0.01);
      } else {
        // bubble in a puddle (pitch rises as it resonates), or a tink off the steel canopy
        const metal = k > 0.99;
        const o = ctx.createOscillator();
        const f0 = metal ? 2300 + Math.random() * 500 : 900 + Math.random() * 1800;
        o.frequency.setValueAtTime(f0, t);
        if (!metal) o.frequency.exponentialRampToValueAtTime(f0 * 1.7, t + 0.05);
        const a = metal ? 0.05 : 0.02 + Math.random() * 0.05, dec = metal ? 0.16 : 0.05;
        g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dec);
        if (metal) pan.pan.value = 0.45;
        o.connect(g); o.start(t); o.stop(t + dec + 0.02);
        if (metal) {
          const o2 = ctx.createOscillator(); o2.frequency.value = f0 * 2.76;
          const g2 = ctx.createGain(); g2.gain.setValueAtTime(a * 0.4, t); g2.gain.exponentialRampToValueAtTime(0.0005, t + dec * 0.6);
          o2.connect(g2).connect(pan); o2.start(t); o2.stop(t + dec);
        }
      }
    }
  }

  private panner(p: THREE.Vector3, ref = 1.5, roll = 1.2) {
    const pn = this.ctx!.createPanner();
    pn.panningModel = 'HRTF';
    pn.distanceModel = 'inverse';
    pn.refDistance = ref;
    pn.rolloffFactor = roll;
    pn.positionX.value = p.x;
    pn.positionY.value = p.y;
    pn.positionZ.value = p.z;
    return pn;
  }

  doorPos = new THREE.Vector3();
  humPos = new THREE.Vector3();

  private build() {
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    // a touch of glue: gentle compression so the kick can't clip the rain
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    const noise = this.noiseBuffer(4);

    // rain, built like the real thing rather than as filtered static:
    //  1. a soft stereo bed: two decorrelated pink-noise loops, low-passed so there is no TV hiss,
    //     breathing slowly as gusts pass;
    //  2. individual drops scheduled one by one (see rain()): ticks on asphalt, bubble plinks in the
    //     puddles, and now and then a tink off the steel canopy.
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.16;
    this.rainGain.connect(this.master);
    for (const side of [-0.7, 0.7]) {
      const src = ctx.createBufferSource();
      src.buffer = this.pinkBuffer(6);
      src.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; lp.Q.value = 0.3;
      const gust = ctx.createGain(); gust.gain.value = 0.3;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.06;
      const depth = ctx.createGain(); depth.gain.value = 0.06;
      lfo.connect(depth).connect(gust.gain); lfo.start();
      const pan = ctx.createStereoPanner(); pan.pan.value = side;
      src.connect(hp).connect(lp).connect(gust).connect(pan).connect(this.rainGain);
      src.start(0, Math.random() * 5);
    }
    this.dropNoise = this.noiseBuffer(1);

    // transformer hum: 50 Hz mains (India) and its harmonics, spatialised at the box
    this.humPan = this.panner(this.humPos, 0.8, 2.2);
    const humG = ctx.createGain();
    humG.gain.value = 0.05;
    for (const [f, a] of [[50, 1], [100, 0.6], [150, 0.25], [200, 0.12]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = a;
      o.connect(g).connect(humG);
      o.start();
    }
    humG.connect(this.humPan).connect(this.master);

    // the club behind the concrete: kick + rumble + hats, through a low-pass that is the wall
    this.clubGain = ctx.createGain();
    this.clubGain.gain.value = 0.55;
    this.clubLP = ctx.createBiquadFilter();
    this.clubLP.type = 'lowpass';
    this.clubLP.frequency.value = 160;
    this.clubLP.Q.value = 0.9;
    this.clubPan = this.panner(this.doorPos, 2.5, 0.8);
    this.clubGain.connect(this.clubLP).connect(this.clubPan).connect(this.master);

    // train rumble
    this.trainGain = ctx.createGain();
    this.trainGain.gain.value = 0;
    const tsrc = ctx.createBufferSource();
    tsrc.buffer = noise;
    tsrc.loop = true;
    tsrc.playbackRate.value = 0.4;
    const tlp = ctx.createBiquadFilter();
    tlp.type = 'lowpass';
    tlp.frequency.value = 220;
    tsrc.connect(tlp).connect(this.trainGain).connect(this.master);
    tsrc.start();

    // a car on wet asphalt: band-passed noise (tyre hiss) that pans across as it passes
    this.carGain = ctx.createGain(); this.carGain.gain.value = 0;
    this.carPan = ctx.createStereoPanner();
    this.carBP = ctx.createBiquadFilter(); this.carBP.type = 'bandpass'; this.carBP.frequency.value = 1100; this.carBP.Q.value = 0.6;
    const csrc = ctx.createBufferSource(); csrc.buffer = this.pinkBuffer(4); csrc.loop = true;
    csrc.connect(this.carBP).connect(this.carGain).connect(this.carPan).connect(this.master);
    csrc.start();

    this.buildCity();

    this.noise = noise;
    this.stale = true;
    // exactly one scheduler loop for the life of the page
    if (!this.timer) this.timer = window.setInterval(() => this.schedule(), 25);
    // the system can suspend or interrupt us (iOS calls, other apps); coming back is a fresh start
    ctx.onstatechange = () => {
      if (ctx.state !== 'running') { this.stale = true; return; }
      if (this.on && !this.hidden) void this.wake(this.seq);
    };
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      if (!this.on) return;
      const seq = ++this.seq;
      if (this.hidden) this.sleep(seq, 0.05); else void this.wake(seq);
    });
    // an interrupted context may only resume from a gesture: try on the next tap or key
    const retry = () => { if (this.on && !this.hidden && ctx.state !== 'running') void this.wake(this.seq); };
    addEventListener('pointerdown', retry, { passive: true });
    addEventListener('keydown', retry);
  }

  /** Brown noise (integrated white): almost all energy at the bottom, the sound of a city breathing. */
  private brownBuffer(sec: number) {
    const ctx = this.ctx!;
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    return b;
  }

  /**
   * Everything further away than the street: a bus into a generated 2.2 s room (decaying stereo
   * noise, darkened as it decays), the low air of the city under everything, and a courtyard echo
   * for the dog. All of it sits well under the rain.
   */
  private buildCity() {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * 2.2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        // one-pole low-pass that closes as the tail goes on: far walls swallow the highs
        const a = 0.6 - k * 0.5;
        lp += a * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - k, 2.6);
      }
    }
    const verb = ctx.createConvolver(); verb.buffer = ir;
    this.cityVerb = ctx.createGain(); this.cityVerb.gain.value = 0.55;
    this.cityVerb.connect(verb).connect(this.master);
    this.cityBus = ctx.createGain(); this.cityBus.gain.value = 1;
    this.cityBus.connect(this.master);

    // the low air of a sleeping city: traffic on a ring road kilometres off, ventilation, the river
    const air = ctx.createBufferSource(); air.buffer = this.brownBuffer(8); air.loop = true;
    const alp = ctx.createBiquadFilter(); alp.type = 'lowpass'; alp.frequency.value = 120; alp.Q.value = 0.4;
    const ag = ctx.createGain(); ag.gain.value = 0.06;
    const swell = ctx.createOscillator(); swell.frequency.value = 0.023;
    const sd = ctx.createGain(); sd.gain.value = 0.015;
    swell.connect(sd).connect(ag.gain); swell.start();
    air.connect(alp).connect(ag).connect(this.master);
    air.start(0, Math.random() * 7);

    // courtyards: a short slap that comes back a couple of times
    this.dogEcho = ctx.createDelay(1); this.dogEcho.delayTime.value = 0.18;
    const fb = ctx.createGain(); fb.gain.value = 0.25;
    const elp = ctx.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 1400;
    this.dogEcho.connect(elp).connect(fb).connect(this.dogEcho);
    elp.connect(this.cityBus);

    const t = ctx.currentTime;
    this.nextSiren = t + 40 + Math.random() * 60;
    this.nextDog = t + 20 + Math.random() * 40;
    this.nextBottle = t + 15 + Math.random() * 30;
  }

  /** Fire whichever far-off event is due. Called from update(); allocates only when something fires. */
  private city(now: number) {
    if (this.stale) return;
    if (now >= this.nextSiren) { this.siren(now + 0.05); this.nextSiren = now + 90 + Math.random() * 60; }
    if (now >= this.nextDog) { this.dog(now + 0.05); this.nextDog = now + 60 + Math.random() * 60; }
    if (now >= this.nextBottle) { this.bottle(now + 0.05); this.nextBottle = now + 45 + Math.random() * 45; }
  }

  /** A European two-tone siren several streets away: hi-lo, ~8 s, fading in and out, dropping as it turns away. */
  private siren(t: number) {
    const ctx = this.ctx!;
    const dur = 8, half = 0.55 + Math.random() * 0.1;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    // walk the hi-lo pattern; in the last 2.5 s everything sags ~5% (doppler as it passes and recedes)
    let prev = 585;
    o.frequency.setValueAtTime(prev, t);
    for (let k = 0, x = 0; x < dur; k++, x += half) {
      const drift = x > dur - 2.5 ? 1 - 0.05 * ((x - (dur - 2.5)) / 2.5) : 1;
      const f = (k % 2 ? 440 : 585) * drift;
      o.frequency.setValueAtTime(prev, t + x);
      o.frequency.linearRampToValueAtTime(f, t + x + 0.04);
      prev = f;
    }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; lp.Q.value = 0.5;
    const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.022, t + 3);
    g.gain.setValueAtTime(0.022, t + 4.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pan = ctx.createStereoPanner();
    const side = Math.random() < 0.5 ? -1 : 1;
    pan.pan.setValueAtTime(side * 0.75, t);
    pan.pan.linearRampToValueAtTime(side * 0.55, t + dur);
    o.connect(lp).connect(lp2).connect(g).connect(pan);
    pan.connect(this.cityBus);
    const send = ctx.createGain(); send.gain.value = 1.6;
    pan.connect(send).connect(this.cityVerb);
    o.start(t); o.stop(t + dur + 0.1);
  }

  /** Two or three barks from a dog in a courtyard a few blocks over. */
  private dog(t: number) {
    const ctx = this.ctx!;
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    const pan = ctx.createStereoPanner(); pan.pan.value = (Math.random() * 2 - 1) * 0.8;
    const out = ctx.createGain(); out.gain.value = 0.03;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    out.connect(lp).connect(pan);
    pan.connect(this.cityBus); pan.connect(this.dogEcho); pan.connect(this.cityVerb);
    const voice = 240 + Math.random() * 80;
    let x = t;
    for (let i = 0; i < n; i++) {
      const len = 0.11 + Math.random() * 0.05;
      // the throat: a short buzzy tone that drops, through a formant that closes
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(voice * 1.25, x);
      o.frequency.exponentialRampToValueAtTime(voice * 0.8, x + len);
      // the breath: a noise burst
      const s = ctx.createBufferSource(); s.buffer = this.dropNoise;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
      bp.frequency.setValueAtTime(900, x); bp.frequency.exponentialRampToValueAtTime(600, x + len);
      const og = ctx.createGain(); og.gain.value = 0.35;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, x);
      g.gain.exponentialRampToValueAtTime(1, x + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, x + len);
      o.connect(og).connect(bp); s.connect(bp); bp.connect(g).connect(out);
      o.start(x); o.stop(x + len + 0.02);
      s.start(x, Math.random() * 0.8, len + 0.02);
      x += len + 0.16 + Math.random() * 0.14;
    }
  }

  /** A bottle knocked over somewhere down the alley: a few glassy pings, inharmonic, settling. */
  private bottle(t: number) {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner(); pan.pan.value = (Math.random() * 2 - 1) * 0.6;
    const out = ctx.createGain(); out.gain.value = 0.018;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    out.connect(hp).connect(pan);
    pan.connect(this.cityBus); pan.connect(this.cityVerb);
    const f0 = 2000 + Math.random() * 2000;
    const hits = 3 + Math.floor(Math.random() * 3);
    let x = t;
    for (let i = 0; i < hits; i++) {
      const a = Math.pow(0.7, i) * (0.6 + Math.random() * 0.4);
      const dec = 0.12 + Math.random() * 0.1;
      // glass: the fundamental plus non-integer partials that die faster
      for (const [r, w] of [[1, 1], [2.32, 0.45], [4.25, 0.2]]) {
        const o = ctx.createOscillator(); o.type = r === 1 ? 'triangle' : 'sine';
        o.frequency.value = f0 * r * (1 + (Math.random() - 0.5) * 0.01);
        const g = ctx.createGain();
        g.gain.setValueAtTime(a * w, x);
        g.gain.exponentialRampToValueAtTime(0.0001, x + dec / r);
        o.connect(g).connect(out);
        o.start(x); o.stop(x + dec / r + 0.02);
      }
      x += 0.05 + Math.random() * 0.17 * (i + 1) * 0.6;
    }
  }

  // BPM (shared contract), 16th-note grid, scheduled ahead on the audio clock; rebased, never caught up.
  private schedule() {
    const ctx = this.ctx!, noise = this.noise;
    if (!this.on || this.hidden || ctx.state !== 'running') { this.stale = true; return; }
    const now = ctx.currentTime;
    // late or throttled timer, or just resumed: never catch up on the past
    if (this.stale || this.nextBeat < now || this.nextDrop < now) this.rebase();
    else {
      // keep the grid on the lights: the clock pairing settles after a resume and drifts slowly;
      // correct quietly when it is more than 4 ms out (well under a frame, far under a 16th)
      const want = clubClock.origin - this.pageMinusAudio();
      if (Math.abs(want - this.beatZero) > 0.004) {
        this.beatZero = want; // keep the beat index: shift what is still to come, never re-schedule what is queued
        this.nextBeat = this.beatZero + this.beat * STEP;
        if (this.nextBeat < now) this.rebase();
      }
    }
    // render loop paused (index open, tab hidden): let car and train fade rather than hang
    if (now - this.lastUpdate > 0.5) { this.carGain.gain.setTargetAtTime(0, now, 0.15); this.trainGain.gain.setTargetAtTime(0, now, 0.3); }
    this.rain(ctx);
    const step = STEP;
    while (this.nextBeat < now + AHEAD) {
      const t = this.nextBeat;
      const s = this.beat % 16;
      // The set, derived from the beat index alone (so a resume lands mid-phrase, never replays):
      // 32-bar phrases, four of them to a 128-bar cycle, each phrase with its own layers.
      const bar = Math.floor(this.beat / 16);
      const pb = bar % 32;                    // bar within the phrase
      const ph = Math.floor(bar / 32) % 4;    // phrase: 0 plain, 1 acid, 2 clap+open hat, 3 everything
      const breakdown = pb >= 30;             // last 2 bars: kick and bass step out
      const swell = pb < 30 ? Math.pow(pb / 29, 2) : 0; // slow filter swell across the phrase
      const fill = pb % 16 === 15 && s >= 12; // last beat of each 16 bars: kick drops, the room inhales
      if (s % 4 === 0 && !breakdown && !fill) this.kick(t);
      if (s % 4 === 2) {
        if ((ph >= 2 && pb >= 16 && !breakdown) || (breakdown && pb === 31)) this.hat(t, noise, 0.2, 0.22);
        else this.hat(t, noise, breakdown ? 0.15 : 0.25);
      }
      if (s === 7 || s === 15) this.hat(t, noise, 0.08);
      if ((s === 4 || s === 12) && ph >= 2 && pb >= 8 && !breakdown) this.clap(t, noise);
      if (s % 4 === 3 && this.beat % 64 > 31 && !breakdown) this.rumble(t);
      if (s % 4 !== 0 && !breakdown) this.bass(t, s, swell);
      if (ph % 2 === 1 && pb >= 8 && (pb < 30 || (pb === 30 && s < 8))) this.acid(t, s, bar, swell);
      if (breakdown && pb === 30 && s === 0) this.riser(t, noise);
      this.nextBeat += step;
      this.beat++;
    }
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(1.7, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g).connect(this.clubGain);
    o.start(t);
    o.stop(t + 0.55);
    // sub layer: the part you feel through the door
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(41, t + 0.25);
    sg.gain.setValueAtTime(1.1, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    sub.connect(sg).connect(this.clubGain);
    sub.start(t);
    sub.stop(t + 0.4);
  }
  // Rolling off-beat bass in F minor: three 16ths between every kick, a turn every second bar.
  // Most of it is below the door's low-pass, so outside you feel it more than hear it.
  private bass(t: number, s: number, swell = 0) {
    const ctx = this.ctx!;
    const bar = Math.floor(this.beat / 16) % 4;
    const notes = bar === 3 ? [43.65, 51.91, 58.27, 65.41] : [43.65, 43.65, 51.91, 43.65];
    const f = notes[Math.floor(s / 4)] * (s % 4 === 2 && bar % 2 ? 2 : 1);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(520 + swell * 380, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.62, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(lp).connect(g).connect(this.clubGain);
    o.start(t);
    o.stop(t + 0.13);
  }
  private rumble(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 43.65; // F1
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 120;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(lp).connect(g).connect(this.clubGain);
    o.start(t);
    o.stop(t + 0.25);
  }
  private hat(t: number, noise: AudioBuffer, a: number, dec = 0.05) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = dec > 0.1 ? 6000 : 7000; // open hat: a touch lower, much longer
    const g = ctx.createGain();
    g.gain.setValueAtTime(a, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dec);
    s.connect(hp).connect(g).connect(this.clubGain);
    s.start(t, Math.random() * 3);
    s.stop(t + dec + 0.01);
  }
  // Clap on 2 and 4: three quick noise smacks through a band-pass, mostly lost in the wall.
  private clap(t: number, noise: AudioBuffer) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    for (const k of [0, 0.011, 0.022]) { g.gain.setValueAtTime(0.5, t + k); g.gain.exponentialRampToValueAtTime(0.05, t + k + 0.009); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    s.connect(bp).connect(g).connect(this.clubGain);
    s.start(t, Math.random() * 3);
    s.stop(t + 0.17);
  }
  // A 303-ish line: resonant saw, accented 16ths, cutoff opening with the phrase swell.
  // Behind the door it is a muffled squelch; with the door open it bites.
  private acid(t: number, s: number, bar: number, swell: number) {
    // semitones over F2; null = rest; accents on '!' positions
    const PAT = [0, null, 12, 0, null, 3, 0, 15, 0, null, 10, 0, 7, null, 12, 3];
    const ACC = [1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    const semi = PAT[(s + (bar % 4 === 3 ? 4 : 0)) % 16];
    if (semi === null) return;
    const ctx = this.ctx!;
    const acc = ACC[s];
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 87.31 * Math.pow(2, semi / 12);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 13;
    const base = 260 + swell * 520;
    lp.frequency.setValueAtTime(base * (acc ? 3.2 : 1.9), t);
    lp.frequency.exponentialRampToValueAtTime(base, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(acc ? 0.2 : 0.12, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(lp).connect(g).connect(this.clubGain);
    o.start(t);
    o.stop(t + 0.11);
  }
  // Breakdown: a 2-bar band-passed noise swell rising into the drop (one source, then gone).
  private riser(t: number, noise: AudioBuffer) {
    const ctx = this.ctx!;
    const len = STEP * 32;
    const s = ctx.createBufferSource();
    s.buffer = noise; s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(200, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + len * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(bp).connect(g).connect(this.clubGain);
    s.start(t, Math.random() * 3);
    s.stop(t + len + 0.01);
  }

  /** A purr at the cat: ~26 Hz flutter on soft low noise, about two seconds. */
  purr(at: THREE.Vector3) {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.pinkBuffer(2.4);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    const flutter = ctx.createGain(); flutter.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 26;
    const depth = ctx.createGain(); depth.gain.value = 0.5;
    lfo.connect(depth).connect(flutter.gain);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.7, t + 0.25);
    env.gain.setValueAtTime(0.7, t + 1.8); env.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    s.connect(lp).connect(flutter).connect(env).connect(this.panner(at, 1, 1.4)).connect(this.master);
    s.start(t); lfo.start(t); s.stop(t + 2.4); lfo.stop(t + 2.4);
  }

  /** Called every frame. doorOpen 0..1 opens the filter: the wall stops being a wall. */
  /** The OFFEN sign's transformer hum: 100 Hz mains buzz with odd harmonics, placed at the sign. */
  private neon(at: THREE.Vector3) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 1.2;
    this.neonGain = ctx.createGain(); this.neonGain.gain.value = 0;
    o.connect(bp).connect(this.neonGain).connect(this.panner(at, 1.2, 1.6)).connect(this.master);
    o.start();
  }

  update(cam: THREE.Camera, doorOpen: number, train: number, car = -1, neonAt?: THREE.Vector3, sputter = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const l = ctx.listener;
    const p = cam.position;
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const now = ctx.currentTime;
    this.lastUpdate = now;
    this.city(now);
    if (l.positionX) {
      l.positionX.setTargetAtTime(p.x, now, 0.05);
      l.positionY.setTargetAtTime(p.y, now, 0.05);
      l.positionZ.setTargetAtTime(p.z, now, 0.05);
      l.forwardX.setTargetAtTime(f.x, now, 0.05);
      l.forwardY.setTargetAtTime(f.y, now, 0.05);
      l.forwardZ.setTargetAtTime(f.z, now, 0.05);
    }
    const d = p.distanceTo(this.doorPos);
    const closed = THREE.MathUtils.clamp(420 - d * 9, 170, 420);
    const cutoff = closed + Math.pow(doorOpen, 2) * 7000;
    this.clubLP.frequency.setTargetAtTime(cutoff, now, 0.15);
    // pressure: the room gets louder as the door swings, and as you walk up to it
    this.clubGain.gain.setTargetAtTime(0.9 + doorOpen * 0.45 + THREE.MathUtils.clamp(1 - d / 9, 0, 1) * 0.2, now, 0.2);
    const tg = train < 0 ? 0 : Math.sin(train * Math.PI) * 0.4; // mix: rumble under the kick
    this.trainGain.gain.setTargetAtTime(tg, now, 0.3);
    // neon: a faint steady hum, crackling in bursts while the letters are giving out
    if (neonAt && !this.neonGain) this.neon(neonAt);
    if (this.neonGain) this.neonGain.gain.setTargetAtTime(sputter ? (Math.random() < 0.55 ? 0.025 : 0.001) : 0.003, now, sputter ? 0.005 : 0.1);
    // car: swells to the pass and pans left to right; the hiss drops in pitch as it goes by
    this.carGain.gain.setTargetAtTime(car < 0 ? 0 : Math.pow(Math.sin(car * Math.PI), 2) * 0.38, now, 0.08) // mix: under the club, not over it;
    if (car >= 0) {
      this.carPan.pan.setTargetAtTime(THREE.MathUtils.clamp((car - 0.5) * 2.2, -1, 1), now, 0.08);
      this.carBP.frequency.setTargetAtTime(car < 0.5 ? 1300 : 800, now, 0.25);
    }
  }
}
