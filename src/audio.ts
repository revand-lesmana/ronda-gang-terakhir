// Procedural midnight-kampung soundscape, all synthesised (no files).
export class Audio {
  ctx!: AudioContext;
  master!: GainNode;
  private amb!: GainNode;      // night ambience bus
  private morning!: GainNode;  // dawn ambience bus
  private verb!: ConvolverNode;
  private tv!: GainNode;
  private tvPan!: StereoPannerNode;
  private house!: GainNode;
  private housePan!: StereoPannerNode;
  private houseFilter!: BiquadFilterNode;
  private transientRoutes = new WeakMap<StereoPannerNode,GainNode[]>();
  private buzzG!: GainNode;
  private noise!: AudioBuffer;
  private timers: Record<string, number> = { bark: 8, moto: 20, kent: 30, rustle: 4, bird: 1, cricket: 0 };
  isMorning = false;
  started = false;

  start() {
    if (this.started) { this.ctx.resume(); return; }
    this.started = true;
    const C = (this.ctx = new AudioContext());
    this.master = C.createGain(); this.master.gain.value = 0.9; this.master.connect(C.destination);
    this.amb = C.createGain(); this.amb.connect(this.master);
    this.morning = C.createGain(); this.morning.gain.value = 0; this.morning.connect(this.master);
    const n = C.sampleRate * 2; this.noise = C.createBuffer(1, n, C.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // reverb impulse
    this.verb = C.createConvolver();
    const ir = C.createBuffer(2, C.sampleRate * 2.5, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3); }
    this.verb.buffer = ir; const vg = C.createGain(); vg.gain.value = 0.6; this.verb.connect(vg); vg.connect(this.amb);
    // insect bed
    this.loopNoise('bandpass', 5200, 3, 0.035, this.amb);
    // wind
    const wind = this.loopNoise('lowpass', 380, 0.7, 0.08, this.amb);
    const lfo = C.createOscillator(); lfo.frequency.value = 0.07; const lg = C.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(wind.gain); lfo.start();
    // faint TV: babble-ish band noise with syllabic modulation
    this.tv = C.createGain(); this.tv.gain.value = 0;
    this.tvPan=C.createStereoPanner(); this.tv.connect(this.tvPan); this.tvPan.connect(this.amb);
    const tvn = this.loopNoise('bandpass', 1100, 1.2, 1, this.tv);
    const syl = C.createOscillator(); syl.type = 'square'; syl.frequency.value = 5.3; const sg = C.createGain(); sg.gain.value = 0.5; syl.connect(sg); sg.connect(tvn.gain); syl.start();
    // A single quiet, muffled house ambience voice, reused for the nearest occupied house.
    this.house=C.createGain(); this.house.gain.value=0;
    this.housePan=C.createStereoPanner(); this.house.connect(this.housePan); this.housePan.connect(this.amb);
    this.houseFilter=this.loopNoise('bandpass',620,.9,1,this.house,1).flt;
    const talk=C.createOscillator();talk.frequency.value=2.1;const tg=C.createGain();tg.gain.value=95;talk.connect(tg);tg.connect(this.houseFilter.frequency);talk.start();
    // electrical buzz of a failing streetlight (gain set per frame)
    this.buzzG = C.createGain(); this.buzzG.gain.value = 0; this.buzzG.connect(this.amb);
    const bz = C.createOscillator(); bz.type = 'sawtooth'; bz.frequency.value = 100;
    const bzf = C.createBiquadFilter(); bzf.type = 'bandpass'; bzf.frequency.value = 900; bzf.Q.value = 3;
    bz.connect(bzf); bzf.connect(this.buzzG); bz.start();
    // morning: soft wind only, birds scheduled
    this.loopNoise('lowpass', 600, 0.7, 0.05, this.morning);
  }

  private loopNoise(type: BiquadFilterType, f: number, q: number, gain: number, out: AudioNode, rate?: number) {
    const C = this.ctx; const src = C.createBufferSource(); src.buffer = this.noise; src.loop = true;
    src.playbackRate.value = rate ?? (0.9 + Math.random() * 0.2);
    const flt = C.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = C.createGain(); g.gain.value = gain;
    src.connect(flt); flt.connect(g); g.connect(out); src.start();
    return { src, flt, gain: g };
  }

  private env(g: GainNode, t: number, peak: number, a: number, dcy: number) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
  }
  private panner(pan: number, wet: number, out: AudioNode) {
    const C = this.ctx; const p = C.createStereoPanner(); p.pan.value = pan;
    const dry = C.createGain(); dry.gain.value = 1 - wet; const w = C.createGain(); w.gain.value = wet;
    p.connect(dry); dry.connect(out); p.connect(w); w.connect(this.verb); this.transientRoutes.set(p,[dry,w]); return p;
  }

  private releasePanner(p:StereoPannerNode){
    p.disconnect(); for(const g of this.transientRoutes.get(p)??[])g.disconnect(); this.transientRoutes.delete(p);
  }
  private cricket() {
    const C = this.ctx, t = C.currentTime + 0.05; const f = 4000 + Math.random() * 1200;
    const pan = this.panner(Math.random() * 2 - 1, 0.3, this.amb);
    const chirps = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < chirps; i++) {
      const o = C.createOscillator(); o.frequency.value = f; const g = C.createGain();
      this.env(g, t + i * 0.07, 0.025 + Math.random() * 0.02, 0.005, 0.04);
      o.connect(g); g.connect(pan); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.06);
      o.onended=()=>{o.disconnect();g.disconnect();if(i===chirps-1)this.releasePanner(pan);};
    }
  }
  private bark() {
    const C = this.ctx; const pan = this.panner(Math.random() * 2 - 1, 0.75, this.amb);
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(pan);
    const n = 2 + Math.floor(Math.random() * 3); const base = 420 + Math.random() * 200;
    for (let i = 0; i < n; i++) {
      const t = C.currentTime + 0.1 + i * (0.28 + Math.random() * 0.15);
      const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.4, t); o.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.14);
      const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2.5;
      const g = C.createGain(); this.env(g, t, 0.18, 0.01, 0.15);
      o.connect(bp); bp.connect(g); g.connect(lp); o.start(t); o.stop(t + 0.2);
    }
  }
  private moto() {
    const C = this.ctx, t = C.currentTime + 0.1, dur = 7;
    const p = C.createStereoPanner(); p.pan.setValueAtTime(-0.9, t); p.pan.linearRampToValueAtTime(0.9, t + dur);
    const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(55, t);
    o.frequency.linearRampToValueAtTime(95, t + dur * 0.4); o.frequency.linearRampToValueAtTime(70, t + dur * 0.55); o.frequency.linearRampToValueAtTime(90, t + dur);
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 450;
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(p); p.connect(this.amb); p.connect(this.verb); o.start(t); o.stop(t + dur + 0.1);
  }
  private kentongan() {
    const C = this.ctx; const pan = this.panner(Math.random() * 2 - 1, 0.8, this.amb);
    const pattern = [0, 0.35, 0.7, 1.4, 1.75, 2.1];
    for (const dt of pattern) {
      const t = C.currentTime + 0.1 + dt;
      for (const [f, a] of [[820, 0.12], [1310, 0.05]]) {
        const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = C.createGain();
        this.env(g, t, a, 0.003, 0.12); o.connect(g); g.connect(pan); o.start(t); o.stop(t + 0.2);
      }
    }
  }
  private rustle() {
    const C = this.ctx, t = C.currentTime; const s = C.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 1;
    const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.6;
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    s.connect(bp); bp.connect(g); g.connect(this.panner(Math.random() * 2 - 1, 0.2, this.amb)); s.start(t, Math.random()); s.stop(t + 3.1);
  }
  private bird() {
    const C = this.ctx, t0 = C.currentTime + 0.05; const f = 2500 + Math.random() * 2000;
    const p = C.createStereoPanner(); p.pan.value = Math.random() * 2 - 1; p.connect(this.morning);
    for (let i = 0; i < 2 + Math.random() * 4; i++) {
      const t = t0 + i * 0.13; const o = C.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.08);
      const g = C.createGain(); this.env(g, t, 0.05, 0.01, 0.08); o.connect(g); g.connect(p); o.start(t); o.stop(t + 0.12);
    }
  }

  step(run = 0) {
    if (!this.started) return;
    const C = this.ctx, t = C.currentTime; const s = C.createBufferSource(); s.buffer = this.noise;
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 + 400 * run + Math.random() * 500;
    const g = C.createGain(); this.env(g, t, 0.35 + 0.15 * run, 0.005, 0.09);
    s.connect(lp); lp.connect(g); g.connect(this.master); s.start(t, Math.random() * 1.5); s.stop(t + 0.12);
  }
  /** stray cat: a short formant-ish meow */
  meow(pan: number, vol: number) {
    if (!this.started || this.isMorning) return;
    const C = this.ctx, t = C.currentTime + 0.02, dur = 0.45 + Math.random() * 0.35;
    const base = 520 + Math.random() * 160;
    const o = C.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 0.9, t); o.frequency.linearRampToValueAtTime(base * 1.45, t + dur * 0.35); o.frequency.exponentialRampToValueAtTime(base * 0.75, t + dur);
    const f1 = C.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 6;
    f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1500, t + dur * 0.4); f1.frequency.linearRampToValueAtTime(800, t + dur);
    const f2 = C.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 8; f2.frequency.value = 2600;
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.06); g.gain.setValueAtTime(0.22 * vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = C.createGain(); g2.gain.value = 0.4;
    const p = this.panner(pan, 0.35, this.amb);
    o.connect(f1); f1.connect(g); o.connect(f2); f2.connect(g2); g2.connect(g); g.connect(p);
    o.start(t); o.stop(t + dur + 0.05);
  }
  /** wrong call: the night holds its breath, then a breathy whisper from just behind one ear (no words, no hint) */
  whisper() {
    if (!this.started || this.isMorning) return;
    const C = this.ctx, t0 = C.currentTime;
    // the crickets and wind sink away for a couple of seconds
    this.amb.gain.cancelScheduledValues(t0);
    this.amb.gain.setValueAtTime(this.amb.gain.value, t0);
    this.amb.gain.linearRampToValueAtTime(0.25, t0 + 0.25);
    this.amb.gain.setValueAtTime(0.25, t0 + 2.4);
    this.amb.gain.linearRampToValueAtTime(1, t0 + 4.2);
    // low unease under it
    const sub = C.createOscillator(); sub.type = 'sine'; sub.frequency.setValueAtTime(46, t0); sub.frequency.linearRampToValueAtTime(38, t0 + 2.6);
    const sg = C.createGain(); sg.gain.setValueAtTime(0.0001, t0); sg.gain.exponentialRampToValueAtTime(0.13, t0 + 0.9); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
    sub.connect(sg); sg.connect(this.master); sub.start(t0); sub.stop(t0 + 2.9);
    // the whisper: breathy noise shaped like four soft syllables, vowel-ish formants, wet with reverb
    const side = Math.random() < 0.5 ? -1 : 1;
    const pan = this.panner(side * 0.85, 0.35, this.master);
    const sylls: [number, number, number, number][] = [
      // start offset, length, formant1, formant2
      [0.35, 0.34, 520, 1900], [0.8, 0.28, 700, 1500], [1.22, 0.5, 400, 2300], [1.9, 0.62, 560, 1700],
    ];
    for (const [off, len, f1, f2] of sylls) {
      const t = t0 + off;
      const src = C.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = 1;
      const a = C.createBiquadFilter(); a.type = 'bandpass'; a.Q.value = 5; a.frequency.setValueAtTime(f1, t); a.frequency.linearRampToValueAtTime(f1 * 1.18, t + len);
      const b = C.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 7; b.frequency.setValueAtTime(f2, t); b.frequency.linearRampToValueAtTime(f2 * 0.88, t + len);
      const hiss = C.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 4200;
      const g = C.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1.7, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      const hg = C.createGain(); hg.gain.value = 0.07;
      src.connect(a); a.connect(g); src.connect(b); b.connect(g); src.connect(hiss); hiss.connect(hg); hg.connect(g);
      g.connect(pan); src.start(t, Math.random()); src.stop(t + len + 0.05);
    }
  }
  /** Short cloth shuffle with a muffled thump, listener-relative HRTF. */
  pocongCue(right:number,forward:number,distance:number){
    if(!this.started||this.isMorning)return;
    const C=this.ctx,t=C.currentTime;const src=C.createBufferSource();src.buffer=this.noise;src.playbackRate.value=.67;
    const lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1150;
    const g=C.createGain();this.env(g,t,.15*Math.max(.22,1-distance/28),.045,.36);
    const p=C.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.rolloffFactor=0;
    p.positionX.value=right;p.positionY.value=-.6;p.positionZ.value=-forward;
    src.connect(lp);lp.connect(g);g.connect(p);p.connect(this.amb);src.start(t,.2);src.stop(t+.43);
    src.onended=()=>{src.disconnect();lp.disconnect();g.disconnect();p.disconnect();};
  }
  setBuzz(v: number) { if (this.started) this.buzzG.gain.value = this.isMorning ? 0 : v * 0.012; }

  click() {
    if (!this.started) return;
    const C = this.ctx, t = C.currentTime; const o = C.createOscillator(); o.type = 'square'; o.frequency.value = 2400;
    const g = C.createGain(); this.env(g, t, 0.05, 0.001, 0.025); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.04);
  }

  update(dt: number, tvDist: number, tvPan=0, houseGain=0, housePan=0) {
    if (!this.started) return;
    for (const k in this.timers) this.timers[k] -= dt;
    const t=this.ctx.currentTime;
    this.tv.gain.setTargetAtTime(this.isMorning?0:.035*Math.max(0,1-tvDist/22),t,.12);
    this.tvPan.pan.setTargetAtTime(Math.max(-1,Math.min(1,tvPan)),t,.12);
    this.house.gain.setTargetAtTime(this.isMorning?0:.014*houseGain,t,.24);
    this.housePan.pan.setTargetAtTime(housePan,t,.24);
    if (!this.isMorning) {
      if (this.timers.cricket < 0) { this.cricket(); this.timers.cricket = 0.12 + Math.random() * 0.35; }
      if (this.timers.bark < 0) { this.bark(); this.timers.bark = 18 + Math.random() * 30; }
      if (this.timers.moto < 0) { this.moto(); this.timers.moto = 30 + Math.random() * 40; }
      if (this.timers.kent < 0) { this.kentongan(); this.timers.kent = 45 + Math.random() * 50; }
      if (this.timers.rustle < 0) { this.rustle(); this.timers.rustle = 6 + Math.random() * 10; }
    } else if (this.timers.bird < 0) { this.bird(); this.timers.bird = 0.6 + Math.random() * 2.2; }
  }

  setMorning(on: boolean) {
    this.isMorning = on;
    if (!this.started) return;
    const t = this.ctx.currentTime;
    this.amb.gain.cancelScheduledValues(t); this.morning.gain.cancelScheduledValues(t);
    this.amb.gain.setValueAtTime(this.amb.gain.value, t); this.morning.gain.setValueAtTime(this.morning.gain.value, t);
    this.amb.gain.linearRampToValueAtTime(on ? 0 : 1, t + (on ? 8 : 0.5));
    this.morning.gain.linearRampToValueAtTime(on ? 1 : 0, t + (on ? 8 : 0.5));
  }
}
