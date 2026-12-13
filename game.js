'use strict';

/*
 * KOTLETY TŁUCZONE — etiuda kuchenna w trzech aktach.
 *
 *   Niedzielą rano
 *   Niestrudzeni Polacy
 *   Tłuczą kotlety
 */
(() => {
  const W = 960, H = 600, TAU = Math.PI * 2;
  const BOARD = { x: 170, y: 130, w: 620, h: 430 };
  const FONT = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
  const READY = 0.15;
  const SALT = { x: 835, y: 340, r: 48 };
  const SM_STEP = 1 / 12;
  const HISCORE_KEY = 'kotlety-tluczone-rekord';
  const EPILOGUE_SCORE = 2400;
  const GRANDMA_HIT_PENALTY = 250;
  const CAT_KILL_PENALTY = 500;
  const EPI_MERCY_TIME = 10;

  const ACTS = [
    {
      roman: 'I', line: 'Niedzielą rano',
      hint: 'Dzwony biją na sumę. Rozbij kotlety na cienko, zanim zejdą z deski.',
      tip: 'klik lub spacja — uderzenie  •  w rytm sąsiadów = mocniej',
      timeout: 'Wybiła dziesiąta.',
      quota: 4, time: 70, speed: 16, bpm: 80, conc: 2, esc: [9, 15], grandma: [14, 20], cat: false, hours: [9, 10], thud: 0.3,
    },
    {
      roman: 'II', line: 'Niestrudzeni Polacy',
      hint: 'Za ścianą tłuką sąsiedzi. Uderzaj w ich rytm. Babcia przytrzyma mięso — nie bij jej po rękach.',
      tip: 'babcia przytrzymuje uciekinierów — omijaj jej ręce',
      timeout: 'Wybiło wpół do dwunastej.',
      quota: 6, time: 80, speed: 40, bpm: 100, conc: 3, esc: [4, 7], grandma: [7, 12], cat: false, hours: [10, 11.5], thud: 0.4,
    },
    {
      roman: 'III', line: 'Tłuczą kotlety',
      hint: 'Tłucze cały blok. Obiad o trzynastej.',
      tip: 'łapa kota kradnie kotlety — bij ją tłuczkiem!',
      timeout: 'Wybiła trzynasta.',
      quota: 8, time: 85, speed: 52, bpm: 120, conc: 4, esc: [3, 5.5], grandma: [5, 9], cat: true, hours: [11.5, 13], thud: 0.5,
    },
  ];

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let PR = 1;

  // ---------------------------------------------------------------- utils

  const rand = (a, b) => (b === undefined ? Math.random() * (a ?? 1) : a + Math.random() * (b - a));
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };
  function hash(a, b, c) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Stop-motion: every value passed through jit() "boils" once per animation frame.
  let smFrame = 0, smAcc = 0;
  const jit = (id, k, amp) => (hash(smFrame, id * 131 + 7, k) - 0.5) * 2 * amp;

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function ellipse(g, x, y, rx, ry, rot = 0) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  }
  function blob(g, x, y, r, pts = 10, irr = 0.35) {
    g.beginPath();
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * TAU, d = r * (1 + rand(-irr, irr));
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  }
  function smoothClosed(g, pts) {
    const n = pts.length / 2;
    g.beginPath();
    g.moveTo((pts[(n - 1) * 2] + pts[0]) / 2, (pts[(n - 1) * 2 + 1] + pts[1]) / 2);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], (pts[i * 2] + pts[j * 2]) / 2, (pts[i * 2 + 1] + pts[j * 2 + 1]) / 2);
    }
    g.closePath();
  }
  function raggedRect(g, x, y, w, h, seed) {
    const step = 7;
    let i = 0;
    const J = () => (hash(seed, i++, smFrame) - 0.5) * 2.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let px = x + step; px < x + w; px += step) g.lineTo(px, y + J());
    g.lineTo(x + w, y);
    for (let py = y + step; py < y + h; py += step) g.lineTo(x + w + J(), py);
    g.lineTo(x + w, y + h);
    for (let px = x + w - step; px > x; px -= step) g.lineTo(px, y + h + J());
    g.lineTo(x, y + h);
    for (let py = y + h - step; py > y; py -= step) g.lineTo(x + J(), py);
    g.closePath();
  }
  function wrapText(g, text, maxW) {
    const words = text.split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  function spacedText(g, text, cx, y, spacing) {
    const chars = [...text];
    const widths = chars.map((ch) => g.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
    let x = cx - total / 2;
    const align = g.textAlign;
    g.textAlign = 'left';
    chars.forEach((ch, i) => {
      g.fillText(ch, x, y);
      x += widths[i] + spacing;
    });
    g.textAlign = align;
  }
  function layer(w, h, s = 2) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * s);
    c.height = Math.round(h * s);
    const g = c.getContext('2d');
    g.scale(s, s);
    return { c, g };
  }
  function loadHi() {
    try { return +localStorage.getItem(HISCORE_KEY) || 0; } catch { return 0; }
  }
  function saveHi(v) {
    try { localStorage.setItem(HISCORE_KEY, String(v)); } catch { /* prywatne okno */ }
  }

  // ---------------------------------------------------------------- dźwięk (wzmocnione foley)

  const SFX = {
    ctx: null, out: null, noise: null, muted: false,
    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = (this.ctx = new AC());
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      comp.connect(c.destination);
      this.out = c.createGain();
      this.out.gain.value = this.muted ? 0 : 0.9;
      this.out.connect(comp);
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.loadVoice();
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    },
    ok() { return !!this.ctx && this.ctx.state !== 'closed'; },
    gain(t, a, peak, dec, dest = this.out) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
      g.connect(dest);
      return g;
    },
    noiseSrc(t, dur) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      s.start(t, Math.random() * 1.5);
      s.stop(t + dur + 0.05);
      return s;
    },
    filter(type, f, q = 1) {
      const b = this.ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    },
    tone(type, f0, f1, t, dur, dest) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(dest);
      o.start(t);
      o.stop(t + dur + 0.05);
      return o;
    },
    thwack(p = 1) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 160, 40, t, 0.22, this.gain(t, 0.003, 0.9 * p, 0.2));
      this.noiseSrc(t, 0.1).connect(this.filter('bandpass', 1200, 0.8)).connect(this.gain(t, 0.001, 0.6 * p, 0.07));
      const bp = this.filter('bandpass', 350, 7);
      bp.frequency.setValueAtTime(350, t + 0.01);
      bp.frequency.exponentialRampToValueAtTime(1600 + Math.random() * 900, t + 0.17);
      this.noiseSrc(t, 0.3).connect(bp).connect(this.gain(t + 0.01, 0.01, 0.55 * p, 0.22));
    },
    squish(v = 0.1) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      const bp = this.filter('bandpass', 500, 9);
      bp.frequency.setValueAtTime(rand(380, 600), t);
      bp.frequency.exponentialRampToValueAtTime(rand(1200, 2000), t + 0.12);
      this.noiseSrc(t, 0.2).connect(bp).connect(this.gain(t, 0.01, v, 0.14));
    },
    knock(v = 0.5) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 420, 190, t, 0.1, this.gain(t, 0.002, v, 0.08));
      this.noiseSrc(t, 0.05).connect(this.filter('bandpass', 2600, 1.4)).connect(this.gain(t, 0.001, v * 0.5, 0.03));
    },
    neighbor(v, delay = 0) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime + delay;
      this.tone('sine', 105, 38, t, 0.3, this.gain(t, 0.004, v, 0.26));
      this.noiseSrc(t, 0.1).connect(this.filter('lowpass', 220, 0.7)).connect(this.gain(t, 0.002, v * 0.9, 0.07));
    },
    bell(f, delay = 0, v = 0.4) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime + delay;
      const P = [[0.5, 0.5, 4.5], [1, 0.6, 3.5], [1.183, 0.35, 2.8], [1.506, 0.3, 2.2], [2, 0.25, 1.8], [2.514, 0.14, 1.3], [2.662, 0.12, 1.1], [3.011, 0.1, 0.9]];
      for (const [m, a, d] of P) this.tone('sine', f * m, f * m, t, d, this.gain(t, 0.004, v * a, d));
    },
    tick(hi) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.noiseSrc(t, 0.02).connect(this.filter('highpass', hi ? 3500 : 2500, 1)).connect(this.gain(t, 0.001, hi ? 0.14 : 0.06, 0.015));
      if (hi) this.tone('sine', 1800, 1800, t, 0.05, this.gain(t, 0.001, 0.05, 0.04));
    },
    whoosh(v = 0.12) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      const bp = this.filter('bandpass', 300, 0.9);
      bp.frequency.setValueAtTime(300, t);
      bp.frequency.exponentialRampToValueAtTime(1500, t + 0.18);
      bp.frequency.exponentialRampToValueAtTime(400, t + 0.4);
      this.noiseSrc(t, 0.45).connect(bp).connect(this.gain(t, 0.15, v, 0.25));
    },
    ding() { this.gong(); },
    gong() {
      if (!this.ok()) return;
      const c = this.ctx, t = c.currentTime;
      [[78, 0.55, 1.8], [117, 0.28, 1.4], [156, 0.12, 1.0], [98, 0.18, 1.2]].forEach(([f, a, d]) => {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.92, t + d);
        const lp = this.filter('lowpass', 420, 0.7);
        o.connect(lp).connect(this.gain(t, 0.01, a, d));
        o.start(t);
        o.stop(t + d + 0.05);
      });
      this.noiseSrc(t, 0.12).connect(this.filter('bandpass', 180, 2)).connect(this.gain(t, 0.005, 0.22, 0.2));
    },
    grunt(v = 0.55) {
      if (!this.ok()) return;
      const c = this.ctx, t = c.currentTime;
      const dur = rand(0.12, 0.28);
      const o = c.createOscillator();
      o.type = 'sawtooth';
      const f0 = rand(85, 130);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * rand(0.7, 0.85), t + dur);
      for (let x = t; x < t + dur; x += 0.012) o.detune.setValueAtTime(rand(-80, 80), x);
      const vg = c.createGain();
      vg.gain.setValueAtTime(0.0001, t);
      vg.gain.linearRampToValueAtTime(v * 0.55, t + 0.02);
      vg.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(this.filter('bandpass', 320, 3.5)).connect(this.filter('lowpass', 700, 0.8)).connect(vg).connect(this.out);
      o.start(t);
      o.stop(t + dur + 0.05);
      const bp = this.filter('bandpass', rand(400, 700), 2.2);
      this.noiseSrc(t, dur).connect(bp).connect(this.gain(t, 0.01, v * 0.35, dur * 0.85));
    },
    tear() {
      if (!this.ok()) return;
      const c = this.ctx, t = c.currentTime;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      for (let k = 0; k < 30; k++) g.gain.setValueAtTime(Math.random() * 0.4 * (1 - k / 30), t + k * 0.009);
      g.gain.setValueAtTime(0, t + 0.28);
      g.connect(this.out);
      this.noiseSrc(t, 0.3).connect(this.filter('bandpass', 2400, 1.2)).connect(g);
    },
    plop() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 260, 70, t, 0.18, this.gain(t, 0.003, 0.45, 0.16));
      this.squish(0.25);
    },
    fled() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      const bp = this.filter('bandpass', 1500, 8);
      bp.frequency.setValueAtTime(1500, t);
      bp.frequency.exponentialRampToValueAtTime(260, t + 0.45);
      this.noiseSrc(t, 0.5).connect(bp).connect(this.gain(t, 0.02, 0.45, 0.45));
      const lp = this.filter('lowpass', 500, 1);
      lp.connect(this.gain(t, 0.02, 0.18, 0.55));
      this.tone('sawtooth', 150, 70, t, 0.6, lp);
    },
    lose(delay = 0.1) {
      if (!this.ok()) return;
      const t0 = this.ctx.currentTime + delay;
      [[233, 0, 0.4], [220, 0.45, 0.4], [208, 0.9, 0.4], [196, 1.35, 1.2]].forEach(([f, d, l]) => {
        const t = t0 + d, lp = this.filter('lowpass', 900, 1);
        lp.connect(this.gain(t, 0.03, 0.22, l));
        this.tone('sawtooth', f, f * 0.97, t, l + 0.05, lp);
      });
    },
    win() {
      [[392, 0], [330, 0.45], [262, 0.9], [196, 1.6]].forEach(([f, d]) => this.bell(f, d, 0.35));
    },
    // ---- głos babci: nagrania z voice/clips (dubele 1–4 + dyszenie 5–6)

    voice: { ready: false, loading: null, bank: {}, lastLine: 0 },
    voiceFiles: {
      ucieka: ['ucieka_1', 'ucieka_2'],
      tlucz: ['tlucz_1', 'tlucz_2'],
      szybko: ['szybko_1', 'szybko_2', 'szybko_3', 'szybko_4'],
      jezus: ['jezus_1', 'jezus_2', 'jezus_3', 'jezus_4'],
      auc: ['auc_1', 'auc_2', 'auc_3', 'auc_4'],
      uwazaj: ['uwazaj_1', 'uwazaj_2', 'uwazaj_3', 'uwazaj_4'],
      nie: ['nie1_1', 'nie1_2', 'nie1_3', 'nie1_4', 'nie2_1', 'nie2_2', 'nie2_3', 'nie2_4'],
      zarty: ['zarty_1', 'zarty_2', 'zarty_3', 'zarty_4'],
      ciucma: ['ciucma_1', 'ciucma_2'],
      hehe: ['hehe_1'],
      brawo: ['brawo_1', 'brawo_2'],
      dobrze: ['dobrze_1', 'dobrze_2'],
      trzymaj: ['trzymaj_1', 'trzymaj_2'],
      pant: ['pant_dyszy8_a', 'pant_dyszy8_b', 'pant_dyszy8_c', 'pant_dyszy10_a', 'pant_dyszy10_b', 'pant_dyszy10_c'],
      kot: ['kot_1', 'kot_2', 'kot_3', 'kot_4', 'kot_5', 'kot_6', 'kot_7'],
      narr0: ['narr_niedziela_rano'],
      narr1: ['narr_niestrudzeni_polacy'],
      narr2: ['narr_tlucza_kotlety'],
      narrEpi: ['narr_sproboje'],
      bobiczek: ['bobiczek'],
      punch: ['punch'],
      musicEpi: ['kaczmarskiego'],
    },
    loadVoice() {
      if (this.voice.ready) return Promise.resolve();
      if (this.voice.loading) return this.voice.loading;
      if (!this.ok()) return Promise.resolve();
      const names = [...new Set(Object.values(this.voiceFiles).flat())];
      this.voice.loading = Promise.all(names.map(async (n) => {
        try {
          const res = await fetch(`voice/clips/${n}.mp3`);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
          this.voice.bank[n] = buf;
        } catch (e) { console.warn('voice clip', n, e); }
      })).then(() => { this.voice.ready = true; this.voice.loading = null; });
      return this.voice.loading;
    },
    pickBuf(kind) {
      const list = (this.voiceFiles[kind] || []).map((n) => this.voice.bank[n]).filter(Boolean);
      if (!list.length) return null;
      return list[Math.floor(Math.random() * list.length)];
    },
    playBuf(buf, vol = 0.9, delay = 0, markTalk = true) {
      if (!buf || !this.ok()) return 0;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.setValueAtTime(vol, t + Math.max(0.05, buf.duration - 0.08));
      g.gain.linearRampToValueAtTime(0.0001, t + buf.duration + 0.02);
      src.connect(g).connect(this.out);
      src.start(t);
      if (markTalk) this.voice.lastLine = t + buf.duration;
      return buf.duration;
    },
    say(kind, vol = 0.9, delay = 0) {
      if (!this.ok()) return 0;
      const go = () => {
        const buf = this.pickBuf(kind);
        return buf ? this.playBuf(buf, vol, delay, true) : 0;
      };
      if (this.voice.ready) return go();
      this.loadVoice().then(go);
      return 0;
    },
    canTalk() {
      return this.ok() && this.ctx.currentTime >= (this.voice.lastLine || 0) - 0.05;
    },
    // k: 0 spokojna → 1 zniecierpliwiona
    breath(k, inhale) {
      if (!this.ok()) return;
      const go = () => {
        const buf = this.pickBuf('pant');
        if (!buf) return;
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = 1;
        const g = this.ctx.createGain();
        const peak = (inhale ? 0.32 : 0.65) * lerp(0.1, 0.95, k);
        const dur = Math.min(buf.duration, inhale ? 1.1 : 1.35);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + dur * (inhale ? 0.4 : 0.18));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        src.connect(g).connect(this.out);
        src.start(t);
        src.stop(t + dur + 0.05);
      };
      if (this.voice.ready) go();
      else this.loadVoice().then(go);
    },
    shout(name) {
      const map = { ucieka: 'ucieka', jezus: 'jezus', ludzie: 'zarty' };
      this.say(map[name] || name, 1);
    },
    hm() { this.say('uwazaj', 0.75); },
    grumble(k) { this.say(Math.random() < 0.5 ? 'nie' : 'ciucma', lerp(0.55, 0.9, k)); },
    growl() { this.say(Math.random() < 0.5 ? 'nie' : 'zarty', 0.95); },
    praise() {
      const pool = ['brawo', 'dobrze', 'trzymaj', 'hehe'];
      this.say(pool[Math.floor(Math.random() * pool.length)], 0.85);
    },
    warnEscape() {
      const pool = ['ucieka', 'szybko', 'tlucz'];
      this.say(pool[Math.floor(Math.random() * pool.length)], 0.95);
    },
    mutter(k) {
      if (Math.random() < 0.82) this.grunt(lerp(0.35, 0.85, k));
      else if (k > 0.75 && this.canTalk() && Math.random() < 0.35) this.say('nie', 0.55);
      else this.breath(k, false);
    },
    meow(vol = 0.95) { return this.say('kot', vol); },
    stopNarrator() {
      if (this.voice.narrGain && this.ok()) {
        try {
          const t = this.ctx.currentTime;
          this.voice.narrGain.gain.cancelScheduledValues(t);
          this.voice.narrGain.gain.setValueAtTime(this.voice.narrGain.gain.value, t);
          this.voice.narrGain.gain.linearRampToValueAtTime(0.0001, t + 0.08);
        } catch (e) { /* ignore */ }
      }
      this.voice.narrGain = null;
      this.voice.narrSrc = null;
    },
    narrate(kind, vol = 1) {
      // narrator dziadka — czeka na załadowanie sample'i (inicjacja jest asynchroniczna)
      if (!this.ok()) return;
      this.stopNarrator();
      const go = () => {
        if (!this.ok()) return;
        const names = this.voiceFiles[kind] || [];
        const buf = names.map((n) => this.voice.bank[n]).find(Boolean);
        if (!buf) {
          console.warn('brak narracji', kind, names);
          return;
        }
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.05);
        g.gain.setValueAtTime(vol, t + Math.max(0.1, buf.duration - 0.15));
        g.gain.linearRampToValueAtTime(0.0001, t + buf.duration + 0.05);
        src.connect(g).connect(this.out);
        src.start(t);
        this.voice.narrSrc = src;
        this.voice.narrGain = g;
      };
      if (this.voice.ready) go();
      else this.loadVoice().then(go);
    },
    punchHit(vol = 1) {
      this.say('punch', vol);
    },
    stopMusic() {
      if (this.voice.musicGain && this.ok()) {
        try {
          const t = this.ctx.currentTime;
          this.voice.musicGain.gain.cancelScheduledValues(t);
          this.voice.musicGain.gain.setValueAtTime(Math.max(0.0001, this.voice.musicGain.gain.value), t);
          this.voice.musicGain.gain.linearRampToValueAtTime(0.0001, t + 0.4);
        } catch (e) { /* ignore */ }
      }
      try { if (this.voice.musicSrc) this.voice.musicSrc.stop(); } catch (e) { /* ignore */ }
      this.voice.musicSrc = null;
      this.voice.musicGain = null;
    },
    music(kind, vol = 0.55) {
      if (!this.ok()) return;
      this.stopMusic();
      const go = () => {
        if (!this.ok()) return;
        const names = this.voiceFiles[kind] || [];
        const buf = names.map((n) => this.voice.bank[n]).find(Boolean);
        if (!buf) { console.warn('brak muzyki', kind); return; }
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.6);
        src.connect(g).connect(this.out);
        src.start(t);
        this.voice.musicSrc = src;
        this.voice.musicGain = g;
      };
      if (this.voice.ready) go();
      else this.loadVoice().then(go);
    },
  };

  // ---------------------------------------------------------------- tekstury

  const bg = layer(W, H, 2);
  const stains = layer(W, H, 2);

  function drawPlate(g, x, y, r) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(g, x + 6, y + 9, r, r);
    g.fill();
    const pg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    pg.addColorStop(0, '#fbf8ef');
    pg.addColorStop(1, '#d9d3c2');
    g.fillStyle = pg;
    ellipse(g, x, y, r, r);
    g.fill();
    g.strokeStyle = '#2c4f8a';
    g.lineWidth = r * 0.07;
    ellipse(g, x, y, r * 0.92, r * 0.92);
    g.stroke();
    g.fillStyle = '#2c4f8a';
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      ellipse(g, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, r * 0.025, r * 0.025);
      g.fill();
    }
    g.strokeStyle = 'rgba(120,110,90,0.25)';
    g.lineWidth = 1.5;
    ellipse(g, x, y, r * 0.72, r * 0.72);
    g.stroke();
  }

  function buildBackground() {
    const g = bg.g;
    // cerata w kratkę
    g.fillStyle = '#e7dcc4';
    g.fillRect(0, 0, W, H);
    const s = 34;
    for (let j = 0; j * s < H + s; j++) {
      for (let i = 0; i * s < W + s; i++) {
        const k = (i % 2) + (j % 2);
        if (!k) continue;
        g.fillStyle = k === 2 ? `rgba(128,28,30,${rand(0.85, 0.95)})` : `rgba(160,60,58,${rand(0.48, 0.58)})`;
        g.fillRect(i * s + rand(-1, 1), j * s + rand(-1, 1), s + 0.6, s + 0.6);
      }
    }
    for (let k = 0; k < 500; k++) {
      g.fillStyle = `rgba(255,250,235,${rand(0.03, 0.12)})`;
      ellipse(g, rand(W), rand(H), rand(1, 14), rand(0.5, 4), rand(TAU));
      g.fill();
    }
    for (let k = 0; k < 4; k++) {
      const x = rand(W), y = rand(H), r = rand(26, 36);
      g.strokeStyle = 'rgba(90,50,20,0.22)';
      g.lineWidth = rand(2, 4);
      ellipse(g, x, y, r, r * rand(0.92, 1));
      g.stroke();
    }

    // talerz z bułką tartą
    drawPlate(g, 84, 480, 74);
    g.fillStyle = '#c99a55';
    ellipse(g, 84, 480, 52, 52);
    g.fill();
    for (let k = 0; k < 800; k++) {
      const a = rand(TAU), d = Math.sqrt(Math.random()) * 52;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(120,70,25,0.6)' : 'rgba(245,210,140,0.7)';
      g.fillRect(84 + Math.cos(a) * d, 480 + Math.sin(a) * d, rand(0.6, 2), rand(0.6, 2));
    }
    // skorupki jajek
    for (const [x, y, a] of [[70, 300, 0.4], [112, 338, 2.6]]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      ellipse(g, 4, 5, 24, 17);
      g.fill();
      g.fillStyle = '#efe4cc';
      g.beginPath();
      g.ellipse(0, 0, 24, 17, 0, Math.PI * 0.5, Math.PI * 1.5);
      for (let k = 0; k <= 8; k++) g.lineTo((k % 2) * 5 - 2, -17 + k * 4.25);
      g.closePath();
      g.fill();
      g.strokeStyle = '#8a7a60';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = 'rgba(235,190,70,0.6)';
      ellipse(g, -8, 2, 8, 6);
      g.fill();
      g.restore();
    }
    // mąka
    for (let k = 0; k < 300; k++) {
      g.fillStyle = `rgba(255,255,250,${rand(0.1, 0.4)})`;
      ellipse(g, 40 + rand(110) + rand(20), 180 + rand(200), rand(0.5, 2.2), rand(0.5, 2.2));
      g.fill();
    }
    // miska z rozbełtanym jajkiem
    g.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(g, 884, 486, 62, 62);
    g.fill();
    const bw = g.createRadialGradient(866, 462, 10, 878, 478, 62);
    bw.addColorStop(0, '#a5643a');
    bw.addColorStop(1, '#4a2612');
    g.fillStyle = bw;
    ellipse(g, 878, 478, 60, 60);
    g.fill();
    g.fillStyle = '#e8b03a';
    ellipse(g, 878, 478, 47, 47);
    g.fill();
    g.strokeStyle = 'rgba(250,225,140,0.8)';
    g.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.arc(878 + rand(-8, 8), 478 + rand(-8, 8), rand(10, 38), rand(TAU), rand(TAU));
      g.stroke();
    }
    g.strokeStyle = '#8f8f8a';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(848, 470);
    g.lineTo(950, 420);
    g.stroke();
    g.lineWidth = 1.5;
    for (let k = -1; k <= 2; k++) {
      g.beginPath();
      g.moveTo(848, 470 + k * 3);
      g.lineTo(826, 482 + k * 4);
      g.stroke();
    }
    // solniczka
    g.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(g, 885, 306, 19, 19);
    g.fill();
    g.fillStyle = 'rgba(220,225,215,0.9)';
    ellipse(g, 880, 300, 19, 19);
    g.fill();
    g.fillStyle = '#9a9a92';
    ellipse(g, 880, 300, 13, 13);
    g.fill();
    g.fillStyle = '#3a3a36';
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU;
      ellipse(g, 880 + Math.cos(a) * 6, 300 + Math.sin(a) * 6, 1.3, 1.3);
      g.fill();
    }

    // deska
    const { x, y, w, h } = BOARD;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = 24;
    g.shadowOffsetX = 8;
    g.shadowOffsetY = 14;
    g.fillStyle = '#5c3a1d';
    rr(g, x, y + 8, w, h, 26);
    g.fill();
    g.restore();
    g.fillStyle = '#7a5230';
    rr(g, x, y + 8, w, h, 26);
    g.fill();
    g.save();
    rr(g, x, y, w, h, 26);
    g.clip();
    const grd = g.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, '#c49a63');
    grd.addColorStop(1, '#a97d48');
    g.fillStyle = grd;
    g.fillRect(x, y, w, h);
    for (let k = 0; k < 170; k++) {
      const yy = y + rand(-10, h + 10), amp = rand(1, 6), f = rand(0.004, 0.015), ph = rand(TAU);
      g.strokeStyle = `rgba(${randi(70, 110)},${randi(40, 60)},${randi(15, 30)},${rand(0.08, 0.3)})`;
      g.lineWidth = rand(0.4, 2.2);
      g.beginPath();
      for (let xx = x - 5; xx <= x + w + 5; xx += 8) {
        const yv = yy + Math.sin(xx * f + ph) * amp + Math.sin(xx * f * 3.1 + ph * 2) * amp * 0.3;
        xx === x - 5 ? g.moveTo(xx, yv) : g.lineTo(xx, yv);
      }
      g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const kx = rand(x + 60, x + w - 60), ky = rand(y + 60, y + h - 60);
      for (let ring = 1; ring < 8; ring++) {
        g.strokeStyle = `rgba(80,45,20,${0.32 - ring * 0.03})`;
        g.lineWidth = 1.2;
        ellipse(g, kx, ky, ring * 4.5, ring * 2.2);
        g.stroke();
      }
    }
    for (let k = 0; k < 180; k++) {
      const sx = rand(x, x + w), sy = rand(y, y + h), a = rand(TAU), l = rand(8, 46);
      g.strokeStyle = Math.random() < 0.6 ? `rgba(255,235,200,${rand(0.05, 0.18)})` : `rgba(60,30,10,${rand(0.05, 0.15)})`;
      g.lineWidth = rand(0.4, 1.2);
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
      g.stroke();
    }
    for (let k = 0; k < 25; k++) {
      g.fillStyle = `rgba(90,30,20,${rand(0.04, 0.1)})`;
      blob(g, rand(x, x + w), rand(y, y + h), rand(10, 50));
      g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,230,190,0.35)';
    g.lineWidth = 2;
    rr(g, x + 2, y + 2, w - 4, h - 4, 24);
    g.stroke();
    g.strokeStyle = 'rgba(50,25,10,0.6)';
    g.lineWidth = 1.5;
    rr(g, x, y, w, h, 26);
    g.stroke();
    g.fillStyle = '#2e1d10';
    ellipse(g, x + w - 30, y + h / 2, 12, 12);
    g.fill();
    g.strokeStyle = 'rgba(255,230,190,0.3)';
    g.stroke();
  }

  const grains = [];
  for (let k = 0; k < 4; k++) {
    const L = layer(320, 200, 1);
    const id = L.g.createImageData(320, 200);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 255 * (Math.random() < 0.5 ? 0.6 : 1);
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    L.g.putImageData(id, 0, 0);
    grains.push(L.c);
  }

  const vignette = layer(W, H, 1);
  {
    const g = vignette.g;
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.7, 'rgba(10,5,0,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0.85)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }

  // kwiecisty rękaw babcinego swetra
  const fabric = (() => {
    const L = layer(28, 28, 2), g = L.g;
    g.fillStyle = '#4e1a26';
    g.fillRect(0, 0, 28, 28);
    const flower = (x, y) => {
      g.fillStyle = '#d9c39a';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        ellipse(g, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 1.6, 1.6);
        g.fill();
      }
      g.fillStyle = '#b8862e';
      ellipse(g, x, y, 1.2, 1.2);
      g.fill();
      g.fillStyle = '#3d5a32';
      ellipse(g, x + 4, y + 3, 2, 1, 0.6);
      g.fill();
    };
    flower(7, 7);
    flower(21, 21);
    const p = ctx.createPattern(L.c, 'repeat');
    if (p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
    return p;
  })();

  function stain(x, y, r, color) {
    const g = stains.g;
    g.fillStyle = color;
    blob(g, x, y, r, 10, 0.3);
    g.fill();
  }
  function drawWaffle(g, x, y, a, size, color) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const k = 4, step = size / k, d = step * 0.32;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) {
        const px = -size / 2 + step * (i + 0.5), py = -size / 2 + step * (j + 0.5);
        g.moveTo(px, py - d);
        g.lineTo(px + d, py);
        g.lineTo(px, py + d);
        g.lineTo(px - d, py);
        g.closePath();
      }
    }
    g.fill();
    g.restore();
  }

  // ---------------------------------------------------------------- stan gry

  const mallet = { x: W / 2, y: H / 2, lift: 1, cool: 0, ang: -0.5, visible: false };
  const game = {
    state: 'title', act: 0, stateT: 0, clock: 0, paused: false,
    score: 0, lives: 3, combo: 0, bestCombo: 0,
    cutlets: [], hands: [], particles: [], labels: [],
    finished: 0, timeLeft: 0, beatAcc: 0, grandmaT: 0, spawnT: 0,
    shake: 0, hitStop: 0, pending: null, reason: '', bonus: 0,
    windows: new Float32Array(28), blokPulse: 0, lastSec: 0,
    breathT: 1.5, breathIn: false, sighT: 0, lastShout: -10,
    catT: 4, cat: null, catLives: 9, catDead: false, sadT: 0, epiWives: [], epiHits: 0,
    grandmaHits: 0, actGrandmaHits: 0, actCatPenalty: 0, actFled: 0, actStolen: 0, actStartScore: 0,
    totalFled: 0, totalStolen: 0, totalCatPenalty: 0, shareHide: false, shareMsg: '', shareMsgT: 0,
    actSummary: null, epiIdleT: 0, epiMercy: false, epiMercyShown: false,
    hiscore: loadHi(), newRecord: false,
    weaveX: 0, weaveY: 0, flicker: 0.05,
  };
  let nextId = 1;

  function setState(s) {
    game.state = s;
    game.stateT = 0;
  }

  function addLabel(text, x, y, o = {}) {
    game.labels.push({
      text, x, y, t: 0,
      life: o.life || 1.2, size: o.size || 22, rot: o.rot ?? rand(-0.12, 0.12),
      bg: o.bg || '#efe5cc', fg: o.fg || '#1b130e', vy: o.vy ?? -22, seed: randi(1, 1e6),
    });
  }

  // ---------------------------------------------------------------- kotlety

  function makeCutlet(x, y, o = {}) {
    const n = 28, r = new Float32Array(n), sp = new Float32Array(n).fill(1);
    const p1 = rand(TAU), p2 = rand(TAU), ax = rand(1.15, 1.3), ay = rand(0.8, 0.9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const e = 1 / Math.sqrt((Math.cos(a) / ax) ** 2 + (Math.sin(a) / ay) ** 2);
      r[i] = e * (1 + 0.1 * Math.sin(2 * a + p1) + 0.06 * Math.sin(3 * a + p2) + rand(-0.025, 0.025));
    }
    const marb = [];
    for (let k = 0, m = randi(5, 8); k < m; k++) {
      let px = rand(-0.8, 0.8), py = rand(-0.6, 0.6), a = rand(TAU);
      const pts = [px, py];
      for (let s = 0, l = randi(3, 6); s < l; s++) {
        a += rand(-0.8, 0.8);
        px += Math.cos(a) * 0.22;
        py += Math.sin(a) * 0.22;
        pts.push(px, py);
      }
      marb.push({ pts, w: rand(0.8, 2.6) });
    }
    const placed = !!o.state;
    const c = {
      id: nextId++, x, y, heading: o.heading ?? rand(TAU), n, r, sp, meanSp: 1,
      size: o.size || rand(38, 44), thick: 1, state: o.state || 'drop', z: placed ? 0 : 1, dropT: 0,
      marb, imprints: [], torn: [], fatA: rand(TAU), phase: rand(TAU),
      vx: 0, vy: 0, flinch: 0, mouth: 0, squint: 0, blink: 0, blinkT: rand(1, 4),
      escapeT: Infinity, escaping: false, held: false, readyT: 0, collector: false,
      hue: rand(-8, 6), fear: 0, trailT: 0, lastPulse: 0,
      breaded: !!o.breaded, faceOn: false, crumbs: null,
      dx: x, dy: y, drot: 0, dstx: 1, dsty: 1, dz: placed ? 0 : 1,
    };
    c.drot = c.heading;
    if (c.breaded) {
      c.crumbs = [];
      for (let k = 0; k < 300; k++) {
        const a = rand(TAU), d = Math.sqrt(Math.random()) * 1.05;
        c.crumbs.push(Math.cos(a) * d * 1.25, Math.sin(a) * d * 0.88, rand(0.8, 2.4), Math.random());
      }
    }
    return c;
  }

  function snapCutlet(c) {
    c.dx = c.x + jit(c.id, 90, 0.5);
    c.dy = c.y + jit(c.id, 91, 0.5);
    c.drot = c.heading + jit(c.id, 92, 0.02);
    const moving = (c.state === 'alive' && !c.held) || c.state === 'fled';
    const s = moving ? Math.sin(c.phase) : 0;
    c.dstx = 1 + 0.1 * s - c.flinch * 0.08;
    c.dsty = 1 - 0.07 * s + c.flinch * 0.1;
    c.dz = c.z;
  }

  function snapNow() {
    smFrame++;
    for (const c of game.cutlets) snapCutlet(c);
    for (const h of game.hands) {
      h.dx = h.x;
      h.dy = h.y;
      h.dang = h.ang + jit(h.id, 1, 0.015);
      h.dgrip = h.grip;
    }
    game.weaveX = jit(1, 1, 0.8);
    game.weaveY = jit(1, 2, 0.8);
    game.flicker = 0.03 + hash(smFrame, 9, 9) * 0.07;
  }

  function cutletPts(c, boil = 1.1) {
    const pts = new Array(c.n * 2);
    for (let i = 0; i < c.n; i++) {
      const a = (i / c.n) * TAU, rad = c.size * c.r[i] * c.sp[i] + jit(c.id, i, boil);
      pts[i * 2] = Math.cos(a) * rad * c.dstx;
      pts[i * 2 + 1] = Math.sin(a) * rad * c.dsty;
    }
    return pts;
  }

  function hitCutlet(c, px, py) {
    const dx = px - c.dx, dy = py - c.dy, ca = Math.cos(c.drot), sa = Math.sin(c.drot);
    const ux = (dx * ca + dy * sa) / c.dstx, uy = (-dx * sa + dy * ca) / c.dsty;
    let a = Math.atan2(uy, ux);
    if (a < 0) a += TAU;
    const fi = (a / TAU) * c.n, i0 = Math.floor(fi) % c.n, i1 = (i0 + 1) % c.n, t = fi - Math.floor(fi);
    const R = c.size * lerp(c.r[i0] * c.sp[i0], c.r[i1] * c.sp[i1], t);
    return Math.hypot(ux, uy) < R + 6 ? { ux, uy } : null;
  }

  // Mięso rozpływa się pod tłuczkiem: grubość maleje, a pole rośnie, z wybrzuszeniem w miejscu uderzenia.
  function applyPound(c, hit, power) {
    c.thick = Math.max(0.04, c.thick - 0.14 * power);
    const target = Math.pow(c.thick, -0.28), sig2 = 2 * (c.size * 0.85) ** 2;
    let sum = 0;
    for (let i = 0; i < c.n; i++) {
      const a = (i / c.n) * TAU, rad = c.size * c.r[i] * c.sp[i];
      const ddx = Math.cos(a) * rad - hit.ux, ddy = Math.sin(a) * rad - hit.uy;
      c.sp[i] += 0.16 * power * Math.exp(-(ddx * ddx + ddy * ddy) / sig2);
      sum += c.sp[i];
    }
    const k = target / (sum / c.n);
    const tmp = Array.from(c.sp, (v) => v * k);
    for (let i = 0; i < c.n; i++) c.sp[i] = tmp[i] * 0.6 + (tmp[(i + 1) % c.n] + tmp[(i + c.n - 1) % c.n]) * 0.2;
    c.meanSp = target;
    c.imprints.push({ x: hit.ux, y: hit.uy, a: mallet.ang - c.drot, m: target });
    if (c.imprints.length > 28) c.imprints.shift();
  }

  function spawnCutlet(A) {
    let best = null, bestD = -1;
    for (let k = 0; k < 24; k++) {
      const x = rand(BOARD.x + 100, BOARD.x + BOARD.w - 100), y = rand(BOARD.y + 90, BOARD.y + BOARD.h - 90);
      let d = Math.hypot(x - mallet.x, y - mallet.y) * 0.6;
      for (const c of game.cutlets) if (c.state !== 'gone' && c.state !== 'fled') d = Math.min(d, Math.hypot(x - c.x, y - c.y));
      if (d > bestD) {
        bestD = d;
        best = [x, y];
      }
    }
    const c = makeCutlet(best[0], best[1]);
    c.escapeT = rand(...A.esc);
    game.cutlets.push(c);
  }

  function flee(c) {
    c.state = 'fled';
    game.lives--;
    game.combo = 0;
    game.actFled++;
    addLabel('UCIEKŁ!', clamp(c.x, 140, W - 140), clamp(c.y, 160, H - 60), { size: 34, bg: '#151010', fg: '#efe6cf', life: 1.4 });
    SFX.fled();
    SFX.growl();
    game.breathT = Math.min(game.breathT, 0.4);
    game.shake = Math.max(game.shake, 6);
    if (game.lives <= 0) endGame('Kotlety uciekły. Babcia straciła cierpliwość.');
  }

  function becomeReady(c) {
    c.state = 'ready';
    c.readyT = 0;
    c.escaping = false;
    c.held = false;
    game.finished++;
    game.score += 100;
    addLabel('GOTOWY +100', c.x, c.y - 50, { size: 22, life: 1.3 });
    SFX.gong();
    if (SFX.canTalk() && Math.random() < 0.18) SFX.praise();
  }

  function updateCutlet(c, dt, A, demo) {
    c.flinch = Math.max(0, c.flinch - dt * 3);
    c.mouth = Math.max(0, c.mouth - dt * 2.2);
    c.squint = Math.max(0, c.squint - dt * 1.5);
    c.blinkT -= dt;
    if (c.blinkT <= 0) {
      c.blink = 0.14;
      c.blinkT = rand(1.5, 5);
    }
    c.blink = Math.max(0, c.blink - dt);
    const md = Math.hypot(c.x - mallet.x, c.y - mallet.y);
    c.fear = mallet.visible ? clamp(1 - md / 180, 0, 1) : 0;
    const speed = A ? A.speed : 14;
    const B = BOARD;

    switch (c.state) {
      case 'drop':
        c.dropT += dt;
        c.z = Math.max(0, 1 - c.dropT / 0.32) ** 2;
        if (c.dropT >= 0.32) {
          c.state = 'alive';
          c.z = 0;
          SFX.plop();
          splash(c.x, c.y, 10);
          stain(c.x, c.y, c.size * 0.9, 'rgba(120,25,30,0.1)');
          game.shake = Math.max(game.shake, 3);
          snapNow();
        }
        break;

      case 'alive': {
        if (c.held) {
          c.vx = c.vy = 0;
          c.phase += dt * 2;
          break;
        }
        if (!demo) {
          c.escapeT -= dt;
          if (c.escapeT <= 0 && !c.escaping) {
            c.escaping = true;
            if (game.clock - game.lastShout > 3.5 && SFX.canTalk()) {
              game.lastShout = game.clock;
              SFX.warnEscape();
            }
          }
        }
        let steer = Math.sin(game.clock * 0.8 + c.id * 2.3) * 0.9;
        let mul = 1;
        if (c.fear > 0) {
          const away = Math.atan2(c.y - mallet.y, c.x - mallet.x);
          steer += angDiff(c.heading, away) * 3 * c.fear;
          mul += c.fear * 1.3;
        }
        if (c.escaping && !demo) {
          const dl = c.x - B.x, dr = B.x + B.w - c.x, dtp = c.y - B.y, db = B.y + B.h - c.y;
          const m = Math.min(dl, dr, dtp, db);
          const dir = m === dl ? Math.PI : m === dr ? 0 : m === dtp ? -Math.PI / 2 : Math.PI / 2;
          steer += angDiff(c.heading, dir) * (game.act >= 1 ? 5.5 : 4);
          mul += game.act >= 1 ? 1.85 : 0.5;
        } else {
          const m = 85;
          let cx = 0, cy = 0;
          if (c.x < B.x + m) cx = 1; else if (c.x > B.x + B.w - m) cx = -1;
          if (c.y < B.y + m) cy = 1; else if (c.y > B.y + B.h - m) cy = -1;
          if (cx || cy) steer += angDiff(c.heading, Math.atan2(cy, cx)) * 3.5;
        }
        c.heading += clamp(steer, -5, 5) * dt;
        c.phase += dt * (4 + speed * 0.07) * mul;
        const s = Math.sin(c.phase);
        const mv = speed * mul * Math.max(0, s) * 1.7 * dt;
        c.x += Math.cos(c.heading) * mv + c.vx * dt;
        c.y += Math.sin(c.heading) * mv + c.vy * dt;
        const damp = Math.exp(-5 * dt);
        c.vx *= damp;
        c.vy *= damp;
        if (c.lastPulse < 0.95 && s >= 0.95 && Math.random() < 0.3) SFX.squish(0.035 + c.fear * 0.04);
        c.lastPulse = s;
        c.trailT -= dt;
        if (c.trailT <= 0) {
          c.trailT = 0.25;
          stain(c.x, c.y, c.size * c.meanSp * 0.5, 'rgba(110,25,25,0.022)');
        }
        if (c.escaping && !demo) {
          if (c.x < B.x || c.x > B.x + B.w || c.y < B.y || c.y > B.y + B.h) flee(c);
        } else {
          c.x = clamp(c.x, B.x + 25, B.x + B.w - 25);
          c.y = clamp(c.y, B.y + 25, B.y + B.h - 25);
        }
        if (c.state === 'alive' && c.thick <= READY) becomeReady(c);
        break;
      }

      case 'ready':
        c.readyT += dt;
        if (c.readyT > 0.55 && !c.collector) spawnCollect(c);
        break;

      case 'fled': {
        c.phase += dt * 12;
        const mv = (speed * 4 + 60) * Math.max(0, Math.sin(c.phase)) * 1.7 * dt;
        c.x += Math.cos(c.heading) * mv;
        c.y += Math.sin(c.heading) * mv;
        if (c.x < -200 || c.x > W + 200 || c.y < -200 || c.y > H + 200) c.state = 'gone';
        break;
      }
    }
  }

  function collide() {
    const L = game.cutlets;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.state !== 'alive' && a.state !== 'ready') continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        if (b.state !== 'alive' && b.state !== 'ready') continue;
        const ra = a.size * a.meanSp * 0.9, rb = b.size * b.meanSp * 0.9;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= ra + rb || d < 0.01) continue;
        const am = a.state === 'alive' && !a.held ? 1 : 0, bm = b.state === 'alive' && !b.held ? 1 : 0;
        if (!am && !bm) continue;
        const s = ((ra + rb - d) / (am + bm)) * 0.5, nx = dx / d, ny = dy / d;
        a.x -= nx * s * am;
        a.y -= ny * s * am;
        b.x += nx * s * bm;
        b.y += ny * s * bm;
      }
    }
  }

  function updateCutlets(dt, A, demo) {
    for (const c of game.cutlets) updateCutlet(c, dt, A, demo);
    collide();
    game.cutlets = game.cutlets.filter((c) => c.state !== 'gone');
  }

  // ---------------------------------------------------------------- ręce babci

  function makeHand(kind, ex, ey, target, speed) {
    const h = {
      id: nextId++, kind, x: ex, y: ey, ex, ey, tx: target.x, ty: target.y, target,
      state: 'in', t: 0, grip: 0, speed, hurt: false, carry: null, dead: false,
      ang: Math.atan2(target.y - ey, target.x - ex), hold: rand(2.2, 3.2),
    };
    h.dx = h.x;
    h.dy = h.y;
    h.dang = h.ang;
    h.dgrip = 0;
    game.hands.push(h);
    return h;
  }
  function spawnCollect(c) {
    c.collector = true;
    makeHand('collect', clamp(c.x + rand(-80, 80), 40, W - 40), -90, c, 1000);
    SFX.whoosh();
  }
  function spawnGrandma(c) {
    const opts = [
      { ex: -90, ey: c.y + rand(-40, 40), d: c.x },
      { ex: W + 90, ey: c.y + rand(-40, 40), d: W - c.x },
      { ex: c.x + rand(-60, 60), ey: H + 90, d: H - c.y },
    ].sort((a, b) => a.d - b.d);
    makeHand('grandma', opts[0].ex, opts[0].ey, c, 480);
    SFX.whoosh(0.08);
    SFX.hm();
  }
  function moveTo(h, tx, ty, step) {
    const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy);
    if (d <= step) {
      h.x = tx;
      h.y = ty;
      return true;
    }
    h.x += (dx / d) * step;
    h.y += (dy / d) * step;
    return false;
  }

  function updateHands(dt) {
    for (const h of game.hands) {
      const c = h.target;
      if (h.state === 'in') {
        if (h.kind === 'collect') {
          h.tx = c.x;
          h.ty = c.y;
        } else {
          if (c.state !== 'alive') {
            h.state = 'out';
            continue;
          }
          const ux = c.x - h.ex, uy = c.y - h.ey, ul = Math.hypot(ux, uy) || 1, R = c.size * c.meanSp;
          h.tx = c.x - (ux / ul) * R * 0.8;
          h.ty = c.y - (uy / ul) * R * 0.8;
        }
        h.ang = Math.atan2(h.ty - h.ey, h.tx - h.ex);
        if (moveTo(h, h.tx, h.ty, h.speed * dt)) {
          h.t = 0;
          if (h.kind === 'collect') h.state = 'grip';
          else {
            h.state = 'hold';
            c.held = true;
            c.escaping = false;
            c.escapeT = rand(4, 8);
            SFX.squish(0.12);
          }
        }
      } else if (h.state === 'grip') {
        h.t += dt;
        h.grip = Math.min(1, h.t / 0.14);
        if (h.t > 0.2) {
          h.state = 'out';
          c.state = 'carried';
          h.carry = c;
          SFX.squish(0.2);
          SFX.whoosh();
        }
      } else if (h.state === 'hold') {
        h.t += dt;
        h.grip = 0.3 + Math.sin(h.t * 5) * 0.05;
        if (c.state !== 'alive' || h.t > h.hold) {
          c.held = false;
          h.state = 'out';
        }
      } else if (h.state === 'out') {
        if (h.kind !== 'collect') h.grip = Math.max(0, h.grip - dt * 3);
        if (moveTo(h, h.ex, h.ey, h.speed * (h.hurt ? 1.5 : 0.9) * dt)) {
          h.dead = true;
          if (h.carry) h.carry.state = 'gone';
          else if (h.kind === 'collect' && h.target && h.target.state === 'ready') h.target.collector = false;
        }
      }
      if (h.carry) {
        h.carry.x = h.x;
        h.carry.y = h.y + 4;
        h.carry.z = 0.12;
      }
    }
    game.hands = game.hands.filter((h) => !h.dead);
  }

  function handHit(h, px, py) {
    const dx = px - h.dx, dy = py - h.dy, ca = Math.cos(-h.dang), sa = Math.sin(-h.dang);
    const lx = (dx * ca - dy * sa) / HAND_S, ly = (dx * sa + dy * ca) / HAND_S;
    return lx > -500 && lx < 58 && Math.abs(ly) < 30;
  }

  function hurtHand(h) {
    SFX.thwack(0.7);
    juice(mallet.x, mallet.y, 8);
    game.shake = Math.max(game.shake, 8);
    game.hitStop = 0.06;
    game.combo = 0;
    h.hurt = true;
    h.state = 'out';

    // Ręka zbierająca — nie zabiera życia i nie blokuje aktu.
    if (h.kind === 'collect') {
      if (h.target && h.target.state === 'ready') h.target.collector = false;
      addLabel('AUĆ!', mallet.x, mallet.y - 36, { size: 28, bg: '#8e1b1b', fg: '#f3e9d2', life: 0.9 });
      if (SFX.canTalk()) SFX.say('auc', 0.9);
      return;
    }

    if (h.target) h.target.held = false;
    game.lives--;
    game.grandmaHits++;
    game.actGrandmaHits++;
    game.score = Math.max(0, game.score - GRANDMA_HIT_PENALTY);
    addLabel('JEZUS MARIA!', mallet.x, mallet.y - 40, { size: 36, bg: '#8e1b1b', fg: '#f3e9d2', life: 1.3 });
    addLabel(`−${GRANDMA_HIT_PENALTY}`, mallet.x, mallet.y - 78, { size: 22, bg: '#efe5cc', fg: '#8e1b1b', life: 1.1 });
    SFX.say('jezus', 1);
    game.lastShout = game.clock;
    game.breathT = Math.min(game.breathT, 0.5);
    if (game.lives <= 0) endGame('Babcia dostała tłuczkiem po rękach. Obiad odwołany.');
  }


  // ---------------------------------------------------------------- łapa kota (akt III)

  function spawnCat() {
    if (game.cat || game.catDead || game.catLives <= 0) return;
    const cand = game.cutlets.filter((c) => c.state === 'alive' || c.state === 'ready');
    if (!cand.length) return;
    const prefer = cand.filter((c) => c.state === 'ready' || c.escaping);
    const pool = prefer.length ? prefer : cand;
    const target = pool[randi(0, pool.length - 1)];
    const side = randi(0, 3);
    const edge = [
      { x: -80, y: target.y + rand(-30, 30) },
      { x: W + 80, y: target.y + rand(-30, 30) },
      { x: target.x + rand(-40, 40), y: -80 },
      { x: target.x + rand(-40, 40), y: H + 80 },
    ][side];
    game.cat = {
      x: edge.x, y: edge.y, ex: edge.x, ey: edge.y, tx: target.x, ty: target.y, target,
      state: 'in', t: 0, ang: Math.atan2(target.y - edge.y, target.x - edge.x),
      dx: edge.x, dy: edge.y, dang: 0, speed: rand(340, 420), stealT: 0,
    };
    SFX.whoosh(0.1);
  }

  function updateCat(dt) {
    const cat = game.cat;
    if (!cat) return;
    const c = cat.target;
    if (cat.state === 'in') {
      if (!c || (c.state !== 'alive' && c.state !== 'ready')) { cat.state = 'out'; }
      else {
        cat.tx = c.x; cat.ty = c.y;
        cat.ang = Math.atan2(cat.ty - cat.y, cat.tx - cat.x);
        const step = cat.speed * dt;
        const dx = cat.tx - cat.x, dy = cat.ty - cat.y, d = Math.hypot(dx, dy);
        if (d <= 34) { cat.state = 'steal'; cat.t = 0; cat.stealT = 0; }
        else { cat.x += (dx / d) * step; cat.y += (dy / d) * step; }
      }
    } else if (cat.state === 'steal') {
      cat.t += dt; cat.stealT += dt;
      if (c && (c.state === 'alive' || c.state === 'ready')) {
        c.x = lerp(c.x, cat.x, 0.2); c.y = lerp(c.y, cat.y, 0.2);
        c.held = true; c.escaping = false;
      }
      if (cat.stealT > 0.48) {
        if (c && (c.state === 'alive' || c.state === 'ready')) {
          if (c.state === 'ready') game.finished = Math.max(0, game.finished - 1);
          c.state = 'fled';
          c.heading = cat.ang + Math.PI;
          game.combo = 0;
          game.actStolen++;
          addLabel('KOT UKRADŁ!', clamp(cat.x, 140, W - 140), clamp(cat.y, 160, H - 60), { size: 28, bg: '#151010', fg: '#efe6cf', life: 1.2 });
          SFX.fled();
          if (SFX.canTalk()) SFX.say('ciucma', 0.9);
          game.lives--;
          if (game.lives <= 0) endGame('Kot zjadł obiad. Babcia nie wybaczy.');
        }
        cat.state = 'out';
      }
    } else if (cat.state === 'dying') {
      cat.t += dt;
      cat.y += 40 * dt;
      if (cat.t > 1.2) game.cat = null;
    } else if (cat.state === 'out' || cat.state === 'hit') {
      cat.t += dt;
      const step = cat.speed * 1.4 * dt;
      cat.x += Math.cos(cat.ang + Math.PI) * step;
      cat.y += Math.sin(cat.ang + Math.PI) * step;
      if (c && cat.state === 'hit') { c.held = false; }
      if (cat.x < -120 || cat.x > W + 120 || cat.y < -120 || cat.y > H + 120 || cat.t > 1.4) {
        if (c && cat.state === 'hit') c.held = false;
        game.cat = null;
      }
    }
    cat.dx = cat.x + jit(77, 1, 0.6);
    cat.dy = cat.y + jit(77, 2, 0.6);
    cat.dang = cat.ang + jit(77, 3, 0.03);
  }

  function catHit(px, py) {
    const cat = game.cat;
    if (!cat || cat.state === 'out' || cat.state === 'hit') return false;
    const dx = px - cat.dx, dy = py - cat.dy, ca = Math.cos(-cat.dang), sa = Math.sin(-cat.dang);
    const lx = (dx * ca - dy * sa) / HAND_S, ly = (dx * sa + dy * ca) / HAND_S;
    return lx > -520 && lx < 52 && Math.abs(ly) < 28;
  }

  function swatCat() {
    const cat = game.cat;
    if (!cat || cat.state === 'hit' || cat.state === 'out' || cat.state === 'dying') return;
    if (cat.target) cat.target.held = false;
    game.catLives = Math.max(0, game.catLives - 1);
    game.score += 40;
    SFX.meow(1);
    SFX.thwack(0.55);
    game.shake = Math.max(game.shake, 6);
    juice(cat.dx, cat.dy, 4);

    if (game.catLives <= 0) {
      game.catDead = true;
      cat.state = 'dying';
      cat.t = 0;
      game.sadT = 0.4;
      game.score = Math.max(0, game.score - CAT_KILL_PENALTY);
      game.actCatPenalty = CAT_KILL_PENALTY;
      addLabel('KOTEK…', cat.dx, cat.dy - 44, { size: 28, bg: '#151010', fg: '#efe6cf', life: 1.4 });
      addLabel(`−${CAT_KILL_PENALTY}`, cat.dx, cat.dy - 80, { size: 28, bg: '#8e1b1b', fg: '#f3e9d2', life: 1.6 });
      game.breathT = Math.min(game.breathT, 0.3);
      return;
    }

    cat.state = 'hit';
    cat.t = 0;
    addLabel(`A KOTU!  ♥${game.catLives}`, cat.dx, cat.dy - 40, { size: 22, bg: '#efe5cc', fg: '#1b130e', life: 0.9 });
  }

  function drawCat(g, cat) {
    if (!cat) return;
    const scare = cat.state === 'hit' || cat.state === 'dying' ? 1 : 0;
    g.save();
    if (cat.state === 'dying') g.globalAlpha = clamp(1 - cat.t / 1.1, 0, 1);
    // cień długiego ramienia
    g.translate(cat.dx + 8, cat.dy + 12);
    g.rotate(cat.dang);
    g.scale(HAND_S, HAND_S);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(-520, -22, 500, 44);
    ellipse(g, 8, 0, 34, 22);
    g.fill();
    g.restore();

    g.save();
    g.translate(cat.dx, cat.dy);
    g.rotate(cat.dang);
    g.scale(HAND_S * (1 + scare * 0.06), HAND_S * (1 - scare * 0.12));
    if (scare) g.translate(jit(77, 5, 2.5), jit(77, 6, 2.5));

    // długie czarne ramię od krawędzi kadru — jak rękaw babci
    g.fillStyle = '#0c0c0c';
    g.fillRect(-520, -20, 500, 40);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(-520, -20, 500, 8);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(-520, 10, 500, 10);
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 1.4;
    g.strokeRect(-520, -20, 500, 40);
    // staw / mankiet sierści
    g.fillStyle = '#161616';
    g.fillRect(-36, -22, 12, 44);
    for (let k = 0; k < 5; k++) {
      g.strokeStyle = 'rgba(40,40,40,0.8)';
      g.beginPath();
      g.moveTo(-34, -18 + k * 9);
      g.lineTo(-26, -16 + k * 9);
      g.stroke();
    }

    // czarna łapa
    const pg = g.createRadialGradient(-2, -4, 3, 6, 0, 28);
    pg.addColorStop(0, '#2a2a2a');
    pg.addColorStop(1, '#050505');
    ellipse(g, 6, 0, 28, 22);
    g.fillStyle = pg;
    g.fill();
    g.strokeStyle = '#000';
    g.lineWidth = 1.3;
    g.stroke();

    // palce / pazury
    const toes = [[-0.45, 26], [-0.15, 32], [0.14, 31], [0.42, 25]];
    for (let k = 0; k < 4; k++) {
      const [a, L] = toes[k];
      g.save();
      g.translate(16, -12 + k * 8);
      g.rotate(a * 0.55);
      rr(g, 0, -4, L, 8, 4);
      g.fillStyle = '#0a0a0a';
      g.fill();
      g.strokeStyle = '#000';
      g.lineWidth = 1;
      g.stroke();
      // pazur
      g.strokeStyle = '#d8d0c0';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(L - 2, 0);
      g.lineTo(L + 10 + scare * 4, -1 + (k - 1.5));
      g.stroke();
      // opuszek
      g.fillStyle = '#1c1c1c';
      ellipse(g, L - 3, 0, 3.2, 2.8);
      g.fill();
      g.restore();
    }
    // kciuk
    g.save();
    g.translate(0, 14);
    g.rotate(0.85);
    rr(g, 0, -3.5, 20, 7, 3.5);
    g.fillStyle = '#0a0a0a';
    g.fill();
    g.strokeStyle = '#000';
    g.stroke();
    g.restore();

    // różowe opuszki
    g.fillStyle = '#6a3040';
    ellipse(g, 4, 2, 6, 5);
    g.fill();
    [[14, -10], [18, -2], [16, 8], [8, 12]].forEach(([x, y]) => {
      ellipse(g, x, y, 3.2, 2.8);
      g.fill();
    });

    g.restore();
    if (cat.state === 'steal') {
      drawPaperLabel(g, 'miau…', cat.dx, cat.dy - 36, 14, 0.05, '#efe5cc', '#1b130e', 88);
    }
  }

  // ---------------------------------------------------------------- krople soku

  function juice(x, y, n) {
    for (let k = 0; k < n; k++) {
      const a = rand(TAU), s = rand(50, 230);
      game.particles.push({ x, y, z: 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: rand(90, 260), r: rand(1.2, 3.2), dark: Math.random() < 0.4 });
    }
  }
  function splash(x, y, n) {
    for (let k = 0; k < n; k++) {
      const a = rand(TAU), s = rand(40, 120);
      game.particles.push({ x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 20, z: 1, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: rand(40, 120), r: rand(1, 2.4), dark: true });
    }
  }
  function updateParticles(dt) {
    for (const p of game.particles) {
      p.vz -= 700 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.dead = true;
        stain(p.x, p.y, p.r * 1.6, 'rgba(110,15,25,0.32)');
      }
    }
    game.particles = game.particles.filter((p) => !p.dead);
  }

  function updateLabels(dt) {
    for (const l of game.labels) {
      l.t += dt;
      l.y += l.vy * dt;
    }
    game.labels = game.labels.filter((l) => l.t < l.life);
  }

  // ---------------------------------------------------------------- przebieg

  function goTitle() {
    SFX.stopMusic();
    setState('title');
    game.cutlets = [
      makeCutlet(330, 300, { state: 'alive' }),
      makeCutlet(630, 430, { state: 'alive' }),
    ];
    game.hands = [];
    game.particles = [];
    game.labels = [];
    game.paused = false;
  }

  function startGame() {
    game.score = 0;
    game.lives = 3;
    game.combo = 0;
    game.bestCombo = 0;
    game.newRecord = false;
    game.catLives = 9;
    game.catDead = false;
    game.cat = null;
    game.grandmaHits = 0;
    game.actGrandmaHits = 0;
    game.actCatPenalty = 0;
    game.actFled = 0;
    game.actStolen = 0;
    game.totalFled = 0;
    game.totalStolen = 0;
    game.totalCatPenalty = 0;
    game.shareHide = false;
    game.shareMsg = '';
    game.shareMsgT = 0;
    game.actSummary = null;
    game.epiMercy = false;
    game.epiMercyShown = false;
    stains.g.clearRect(0, 0, W, H);
    startAct(0);
  }

  function startAct(i) {
    const A = ACTS[i];
    game.act = i;
    game.cutlets = [];
    game.hands = [];
    game.particles = [];
    game.labels = [];
    game.finished = 0;
    game.timeLeft = A.time;
    game.lastSec = Math.ceil(A.time);
    game.beatAcc = 0;
    game.grandmaT = A.grandma ? rand(...A.grandma) : Infinity;
    game.catT = A.cat ? rand(1.2, 2.4) : Infinity;
    game.cat = null;
    game.breathT = 1.5;
    game.breathIn = false;
    game.sighT = 0;
    game.spawnT = 0.4;
    game.pending = null;
    game.actGrandmaHits = 0;
    game.actCatPenalty = 0;
    game.actFled = 0;
    game.actStolen = 0;
    game.actStartScore = game.score;
    game.actSummary = null;
    setState('intertitle');
    SFX.init();
    SFX.narrate('narr' + i, 1);
  }

  function endGame(reason) {
    if (!game.pending) game.pending = { t: 1.3, kind: 'gameover', reason };
  }

  function finishGame(kind, reason) {
    game.pending = null;
    game.paused = false;
    if (game.score > game.hiscore) {
      game.hiscore = game.score;
      game.newRecord = true;
      saveHi(game.score);
    }
    game.hands = [];
    game.particles = [];
    game.labels = [];
    if (kind === 'victory') {
      if (game.score >= EPILOGUE_SCORE) startEpilogue();
      else showVictoryPlate();
    } else {
      setState('gameover');
      game.reason = reason;
      SFX.say('zarty', 1);
      SFX.say('nie', 0.95, 0.85);
      game.cutlets = [makeCutlet(20, 455, { state: 'alive', heading: 0, size: 34 })];
      SFX.lose(2);
    }
  }

  function showVictoryPlate() {
    SFX.stopMusic();
    setState('victory');
    const c = makeCutlet(425, 340, { state: 'alive', breaded: true, size: 44, heading: -0.35 });
    c.sp.fill(1.75);
    c.meanSp = 1.75;
    c.thick = 0.12;
    c.held = true;
    game.cutlets = [c];
    SFX.win();
    if (SFX.canTalk()) SFX.praise();
  }

  function startEpilogue() {
    setState('epilogue');
    game.epiHits = 0;
    game.epiIdleT = 0;
    game.epiMercy = false;
    game.epiMercyShown = false;
    game.pendingEpi = 0;
    game.cat = null;
    game.hands = [];
    const names = ['JOANNA', 'ZUZANNA'];
    game.epiWives = names.map((name, i) => {
      const c = makeCutlet(340 + i * 220, 340, { state: 'alive', size: 48, heading: rand(-0.4, 0.4) });
      c.wife = name;
      c.thick = 1;
      c.held = true;
      c.sp.fill(1);
      c.meanSp = 1;
      return c;
    });
    game.cutlets = game.epiWives.slice();
    addLabel('EPILOG', W / 2, 120, { size: 40, bg: '#151010', fg: '#efe6cf', life: 2.2 });
    SFX.init();
    SFX.narrate('narrEpi', 1);
    SFX.music('musicEpi', 0.5);
  }

  function actComplete() {
    game.bonus = Math.ceil(game.timeLeft) * 5;
    game.score += game.bonus;
    game.totalFled += game.actFled;
    game.totalStolen += game.actStolen;
    game.totalCatPenalty += game.actCatPenalty;
    SFX.bell(262, 0, 0.22);
    SFX.bell(330, 0.28, 0.22);
    nextAct();
  }

  function nextAct() {
    if (game.act < ACTS.length - 1) startAct(game.act + 1);
    else finishGame('victory');
  }

  function impatience() {
    const lost = clamp((3 - game.lives) / 2, 0, 1);
    const hurry = game.state === 'play' && game.finished < ACTS[game.act].quota ? clamp(1 - game.timeLeft / 20, 0, 1) : 0;
    return clamp(0.05 + lost * 0.75 + hurry * 0.3 + game.act * 0.04, 0, 1);
  }

  function updateBreath(dt) {
    const k = impatience();
    if (game.sighT > 0 && (game.sighT -= dt) <= 0) SFX.mutter(k);
    game.breathT -= dt;
    if (game.breathT > 0) return;
    game.breathIn = !game.breathIn;
    SFX.breath(k, game.breathIn);
    if (game.breathIn) game.breathT = lerp(0.95, 0.4, k);
    else {
      game.breathT = (lerp(1.15, 0.55, k) + lerp(1.6, 0.35, k)) * rand(0.9, 1.1);
      if (k > 0.35 && Math.random() < 0.08 + k * 0.1) game.sighT = lerp(0.9, 0.35, k);
      else if (k > 0.25 && Math.random() < 0.2 + k * 0.25) SFX.grunt(lerp(0.3, 0.7, k));
    }
  }

  function onBeat(A) {
    SFX.neighbor(A.thud);
    if (game.act >= 1) SFX.neighbor(A.thud * 0.6, 0.025);
    if (game.act >= 2) SFX.neighbor(A.thud * 0.5, 0.05);
    for (let k = randi(2, 3 + game.act * 2); k > 0; k--) game.windows[randi(0, 27)] = 1;
    game.blokPulse = 1;
    game.shake = Math.max(game.shake, 1.2);
  }

  function strike() {
    if (mallet.cool > 0) return;
    mallet.cool = 0.09;
    mallet.lift = 0;
    mallet.visible = true;
    const A = ACTS[game.act], iv = 60 / A.bpm;
    const rhythm = Math.min(game.beatAcc, iv - game.beatAcc) < 0.1;
    const px = mallet.x, py = mallet.y;

    if (catHit(px, py)) {
      swatCat();
      snapNow();
      return;
    }

    for (let i = game.hands.length - 1; i >= 0; i--) {
      const h = game.hands[i];
      if (h.hurt || h.state === 'out') continue;
      if (handHit(h, px, py)) {
        hurtHand(h);
        snapNow();
        return;
      }
    }

    for (let i = game.cutlets.length - 1; i >= 0; i--) {
      const c = game.cutlets[i];
      if (c.state !== 'alive' && c.state !== 'ready') continue;
      const hit = hitCutlet(c, px, py);
      if (!hit) continue;
      if (c.state === 'alive') {
        if (rhythm) {
          game.combo++;
          game.bestCombo = Math.max(game.bestCombo, game.combo);
          addLabel(game.combo > 1 ? `W RYTM ×${game.combo}` : 'W RYTM!', px, py - 60, { size: 17, life: 0.7, bg: '#1b130e', fg: '#efe5cc' });
        } else game.combo = 0;
        game.score += 5 * (rhythm ? 1 + Math.min(game.combo, 8) : 1);
        applyPound(c, hit, rhythm ? 1.6 : 1);
        c.flinch = 1;
        c.mouth = 1;
        c.squint = 0.4;
        if (!c.held) {
          const dx = c.x - px, dy = c.y - py, d = Math.hypot(dx, dy) || 1;
          c.vx += (dx / d) * 130;
          c.vy += (dy / d) * 130;
        }
        c.escaping = false;
        c.escapeT = rand(...A.esc);
        juice(px, py, rhythm ? 14 : 9);
        SFX.thwack(rhythm ? 1.15 : 0.9);
        game.shake = Math.max(game.shake, rhythm ? 7 : 5);
        game.hitStop = 0.035;
        if (c.thick <= READY) becomeReady(c);
      } else {
        c.torn.push({ x: hit.ux, y: hit.uy, r: rand(9, 15), m: c.meanSp, seed: randi(1, 1e6) });
        game.score = Math.max(0, game.score - 30);
        game.combo = 0;
        addLabel('PRZETŁUCZONY −30', px, py - 50, { size: 18, fg: '#8e1b1b' });
        SFX.tear();
        SFX.thwack(0.6);
        juice(px, py, 6);
        game.shake = Math.max(game.shake, 4);
      }
      snapNow();
      return;
    }

    game.combo = 0;
    const B = BOARD;
    if (px > B.x && px < B.x + B.w && py > B.y && py < B.y + B.h) {
      SFX.knock(0.5);
      drawWaffle(stains.g, px, py, mallet.ang, 30, 'rgba(60,35,15,0.14)');
    } else SFX.knock(0.25);
    game.shake = Math.max(game.shake, 2);
  }

  function updatePlay(dt) {
    const A = ACTS[game.act];
    if (game.pending) {
      game.pending.t -= dt;
      if (game.pending.t <= 0) {
        finishGame(game.pending.kind, game.pending.reason);
        return;
      }
    }
    const done = game.finished >= A.quota;
    if (!done && !game.pending) {
      game.timeLeft -= dt;
      const sec = Math.ceil(game.timeLeft);
      if (sec !== game.lastSec) {
        game.lastSec = sec;
        SFX.tick(sec <= 10);
      }
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        endGame(`${A.timeout} Kotlety wciąż grube — obiadu nie będzie.`);
      }
    }

    if (!game.pending) updateBreath(dt);

    const iv = 60 / A.bpm;
    game.beatAcc += dt;
    if (game.beatAcc >= iv) {
      game.beatAcc -= iv;
      onBeat(A);
    }

    game.spawnT -= dt;
    const active = game.cutlets.filter((c) => c.state === 'drop' || c.state === 'alive').length;
    if (!game.pending && game.spawnT <= 0 && active < A.conc && game.finished + active < A.quota) {
      spawnCutlet(A);
      game.spawnT = rand(0.9, 1.6);
    }

    if (A.grandma && !game.pending) {
      game.grandmaT -= dt;
      if (game.grandmaT <= 0) {
        const cand = game.cutlets.filter((c) => c.state === 'alive' && !c.held);
        const busy = game.hands.some((h) => h.kind === 'grandma');
        if (cand.length && !busy) {
          const runner = cand.find((c) => c.escaping);
          spawnGrandma(runner || cand[randi(0, cand.length - 1)]);
          game.grandmaT = rand(...A.grandma);
        } else game.grandmaT = 1;
      }
    }

    if (game.sadT > 0) {
      game.sadT -= dt;
      if (game.sadT <= 0) {
        game.sadT = 0;
        addLabel('BABCIA JEST SMUTNA', W / 2, 160, { size: 32, bg: '#8e1b1b', fg: '#f3e9d2', life: 2.2, vy: -8 });
        SFX.say('bobiczek', 1);
        game.breathT = 0.2;
      }
    }
    if (A.cat && !game.pending && !game.catDead) {
      game.catT -= dt;
      if (game.catT <= 0) {
        if (!game.cat) spawnCat();
        game.catT = rand(1.6, 3.2);
      }
    }
    updateCutlets(dt, A, false);
    updateHands(dt);
    updateCat(dt);
    updateParticles(dt);

    // Akt kończy się, gdy wypełniono kontyngent i na desce nie ma już żywego / gotowego mięsa.
    const blocking = game.cutlets.some((c) => c.state === 'drop' || c.state === 'alive' || c.state === 'ready' || c.state === 'carried');
    if (done && !game.pending && !blocking) actComplete();
    // Awaryjnie: gotowy kotlet bez ręki zbierającej (np. po uderzeniu) — wezwij rękę ponownie.
    for (const c of game.cutlets) {
      if (c.state === 'ready' && !c.collector && !game.hands.some((h) => h.target === c && h.kind === 'collect')) spawnCollect(c);
    }
  }

  function update(dt) {
    game.clock += dt;
    smAcc += dt;
    if (smAcc >= SM_STEP) {
      smAcc %= SM_STEP;
      snapNow();
    }
    mallet.lift = Math.min(1, mallet.lift + dt * 6);
    mallet.cool -= dt;
    if (game.paused) return;
    game.stateT += dt;
    game.shake *= Math.exp(-10 * dt);
    game.blokPulse = Math.max(0, game.blokPulse - dt * 4);
    for (let i = 0; i < 28; i++) game.windows[i] = Math.max(0, game.windows[i] - dt * 1.5);
    updateLabels(dt);
    if (game.hitStop > 0) {
      game.hitStop -= dt;
      return;
    }
    switch (game.state) {
      case 'title':
        updateCutlets(dt, null, true);
        break;
      case 'intertitle':
        if (game.stateT > 4.4) setState('play');
        break;
      case 'play':
        updatePlay(dt);
        break;
      case 'mess':
        if (game.shareMsgT > 0) game.shareMsgT = Math.max(0, game.shareMsgT - dt);
        break;
      case 'gameover': {
        const c = game.cutlets[0];
        if (c) {
          c.phase += dt * 6;
          c.x += 90 * Math.max(0, Math.sin(c.phase)) * 1.7 * dt;
          if (c.x > W + 140) c.x = -140;
          c.blinkT -= dt;
          if (c.blinkT <= 0) {
            c.blink = 0.14;
            c.blinkT = rand(1.5, 4);
          }
          c.blink = Math.max(0, c.blink - dt);
        }
        break;
      }
      case 'victory': {
        const c = game.cutlets[0];
        if (c) {
          c.faceOn = game.stateT > 2;
          c.blinkT -= dt;
          if (c.blinkT <= 0) {
            c.blink = 0.18;
            c.blinkT = rand(1.2, 3.5);
          }
          c.blink = Math.max(0, c.blink - dt);
        }
        break;
      }
      case 'epilogue':
        updateEpilogue(dt);
        break;
    }
  }

  function updateEpilogue(dt) {
    for (const c of game.epiWives) {
      c.blinkT -= dt;
      if (c.blinkT <= 0) { c.blink = 0.14; c.blinkT = rand(1.2, 3); }
      c.blink = Math.max(0, c.blink - dt);
      c.flinch = Math.max(0, c.flinch - dt * 3);
      c.mouth = Math.max(0, c.mouth - dt * 2);
      snapCutlet(c);
    }
    updateParticles(dt);

    // ukryty timer łagodności: bez uderzeń → ciućma
    if (!game.epiMercy) {
      game.epiIdleT += dt;
      if (game.epiIdleT >= EPI_MERCY_TIME) {
        game.epiMercy = true;
        game.epiMercyShown = true;
        SFX.say('ciucma', 1);
        if (!game.pendingEpi) game.pendingEpi = 2.4;
      }
    }

    if (!game.epiMercy && game.epiWives.every((c) => c.thick <= READY) && game.stateT > 1) {
      if (!game.pendingEpi) game.pendingEpi = 1.6;
    }
    if (game.pendingEpi) {
      game.pendingEpi -= dt;
      if (game.pendingEpi <= 0) {
        game.pendingEpi = 0;
        showVictoryPlate();
      }
    }
  }

  function strikeEpilogue() {
    if (mallet.cool > 0) return;
    mallet.cool = 0.09;
    mallet.lift = 0;
    const px = mallet.x, py = mallet.y;
    for (const c of game.epiWives) {
      if (c.thick <= READY) continue;
      const hit = hitCutlet(c, px, py);
      if (!hit) continue;
      // timer łagodności zeruje tylko trafienie w kotlet
      if (!game.epiMercy) game.epiIdleT = 0;
      applyPound(c, hit, 1.3);
      c.flinch = 1;
      c.mouth = 1;
      juice(px, py, 10);
      SFX.punchHit(1);
      game.shake = 7;
      game.epiHits++;
      game.score += 15;
      addLabel(c.wife, px, py - 50, { size: 18, bg: '#8e1b1b', fg: '#f3e9d2', life: 0.7 });
      if (c.thick <= READY) {
        addLabel('ROZPŁASZCZONA', c.x, c.y - 60, { size: 22, bg: '#151010', fg: '#efe6cf', life: 1.2 });
        if (SFX.canTalk()) SFX.say(Math.random() < 0.5 ? 'brawo' : 'zarty', 0.85);
      }
      snapNow();
      return;
    }
    SFX.knock(0.4);
  }

  function drawEpilogue(g) {
    drawScene(g);
    drawRansom(g, 'EPILOG', W / 2, 56, 44, 11);
    drawPaperLabel(g, 'Kotletami tłucze się żony Jacka Kaczmarskiego', W / 2, 108, 20, -0.02, '#efe5cc', '#1b130e', 66);
    drawPaperLabel(g, 'Joanna  •  Zuzanna — rozbij na cienko', W / 2, 148, 16, 0.03, '#151010', '#efe6cf', 67);
    if (game.epiMercyShown) {
      drawMercyFooter(g);
    } else if (game.epiWives.every((c) => c.thick <= READY)) {
      drawPaperLabel(g, 'Mury runą, kotlety też…', W / 2, 560, 22, -0.02, '#8e1b1b', '#f3e9d2', 68);
    } else {
      drawPaperLabel(g, 'bardzo dobry wynik zasłużył na bis', W / 2, 575, 15, 0.02, '#efe5cc', '#1b130e', 69);
    }
  }

  // ---------------------------------------------------------------- rysowanie: mięso

  function meatColor(c, l = 0) {
    const raw = clamp((c.thick - READY) / (1 - READY), 0, 1);
    return `hsl(${352 + c.hue},${lerp(38, 58, raw)}%,${lerp(66, 50, raw) + l}%)`;
  }

  function placeCutlet(g, c, oy) {
    g.translate(c.dx, c.dy + oy - c.dz * 110);
    g.rotate(c.drot);
    const s = 1 + c.dz * 0.45;
    if (s !== 1) g.scale(s, s);
  }

  function drawEye(g, x, y, r, open, lx, ly, fear, seed) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(80,10,18,0.45)';
    ellipse(g, 0, 0, r * 1.35, r * 0.95);
    g.fill();
    g.strokeStyle = '#2a0806';
    if (open > 0.05) {
      const h = r * 0.75 * Math.min(open, 1.25);
      g.beginPath();
      g.moveTo(-r, 0);
      g.quadraticCurveTo(0, -h * 1.6, r, 0);
      g.quadraticCurveTo(0, h * 1.3, -r, 0);
      g.closePath();
      g.save();
      g.clip();
      const sg = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.1);
      sg.addColorStop(0, '#f6efdf');
      sg.addColorStop(1, '#cfae98');
      g.fillStyle = sg;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.strokeStyle = 'rgba(170,20,30,0.55)';
      g.lineWidth = 0.6;
      for (let k = 0; k < 4; k++) {
        const a = hash(seed, k, 1) * TAU;
        g.beginPath();
        g.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.6);
        g.quadraticCurveTo(Math.cos(a + 0.3) * r * 0.6, Math.sin(a + 0.3) * r * 0.4, Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.25);
        g.stroke();
      }
      const ix = lx * r * 0.38, iy = ly * r * 0.22, ir = r * 0.5;
      const ig = g.createRadialGradient(ix, iy, ir * 0.2, ix, iy, ir);
      ig.addColorStop(0, '#8a7a3a');
      ig.addColorStop(0.7, '#4d5a2e');
      ig.addColorStop(1, '#1d2410');
      g.fillStyle = ig;
      ellipse(g, ix, iy, ir, ir);
      g.fill();
      const pr = ir * (0.5 - fear * 0.25);
      g.fillStyle = '#080504';
      ellipse(g, ix, iy, pr, pr);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      ellipse(g, ix - ir * 0.3, iy - ir * 0.35, ir * 0.16, ir * 0.16);
      g.fill();
      g.restore();
      g.strokeStyle = '#2a0806';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-r, 0);
      g.quadraticCurveTo(0, -h * 1.6, r, 0);
      g.stroke();
      g.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6, bx = r * (2 * t - 1), by = 2 * (1 - t) * t * -h * 1.6;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx * 1.15, by - r * 0.35);
        g.stroke();
      }
      g.strokeStyle = 'rgba(42,8,6,0.6)';
      g.beginPath();
      g.moveTo(-r, 0);
      g.quadraticCurveTo(0, h * 1.3, r, 0);
      g.stroke();
    } else {
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-r, 0);
      g.quadraticCurveTo(0, r * 0.45, r, 0);
      g.stroke();
      g.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6, bx = r * (2 * t - 1), by = 2 * (1 - t) * t * r * 0.45;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx * 1.1, by + r * 0.35);
        g.stroke();
      }
    }
    g.restore();
  }

  function drawFace(g, c, R) {
    if (c.breaded && !c.faceOn) return;
    const ex = R * 0.42, ey = -R * 0.2, er = 11 + c.size * 0.04;
    let open = 0;
    if (c.state === 'alive' || c.state === 'drop' || c.state === 'fled') {
      open = c.blink > 0 ? 0 : 1 + c.fear * 0.25;
      if (c.squint > 0.2) open = 0;
    }
    const wx = mallet.x - c.dx, wy = mallet.y - c.dy, ca = Math.cos(c.drot), sa = Math.sin(c.drot);
    let lx = wx * ca + wy * sa - ex, ly = -wx * sa + wy * ca - ey;
    const ll = Math.hypot(lx, ly) || 1;
    lx /= ll;
    ly /= ll;
    drawEye(g, ex, ey, er, open, lx, ly, c.fear, c.id);
    if (c.mouth > 0.04) {
      const mh = 7 * c.mouth;
      g.save();
      g.translate(R * 0.62, R * 0.2);
      g.rotate(0.3);
      ellipse(g, 0, 0, 9, mh + 0.5);
      g.fillStyle = '#2a0507';
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = '#efe6cf';
      for (let k = -3; k <= 3; k++) g.fillRect(k * 2.6 - 1, -mh - 1, 2, mh * 0.55 + 1);
      g.fillStyle = '#b5303a';
      ellipse(g, 0, mh * 0.8, 5.4, mh * 0.5);
      g.fill();
      g.restore();
      g.strokeStyle = '#3a0a0a';
      g.lineWidth = 1.2;
      ellipse(g, 0, 0, 9, mh + 0.5);
      g.stroke();
      g.restore();
    }
  }

  function drawCutlet(g, c) {
    const pts = cutletPts(c);
    const R = c.size * c.meanSp;

    g.save();
    g.translate(c.dx + 7 + c.dz * 30, c.dy + 9 + c.dz * 40);
    g.rotate(c.drot);
    smoothClosed(g, pts);
    g.fillStyle = `rgba(25,8,0,${0.32 * (1 - c.dz * 0.6)})`;
    g.fill();
    g.restore();

    g.save();
    placeCutlet(g, c, 2 + c.thick * 11);
    smoothClosed(g, pts);
    g.fillStyle = c.breaded ? '#6e3f16' : `hsl(${348 + c.hue},45%,${lerp(34, 26, c.thick)}%)`;
    g.fill();
    g.strokeStyle = 'rgba(40,5,5,0.7)';
    g.lineWidth = 1.2;
    g.stroke();
    g.restore();

    g.save();
    placeCutlet(g, c, 0);
    smoothClosed(g, pts);
    const gr = g.createRadialGradient(-R * 0.25, -R * 0.25, R * 0.1, 0, 0, R * 1.35);
    if (c.breaded) {
      gr.addColorStop(0, '#e6b465');
      gr.addColorStop(0.6, '#c98a3a');
      gr.addColorStop(1, '#8c561f');
    } else {
      gr.addColorStop(0, meatColor(c, 8));
      gr.addColorStop(0.6, meatColor(c, 0));
      gr.addColorStop(1, meatColor(c, -12));
    }
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    if (c.breaded) {
      for (let k = 0; k < c.crumbs.length; k += 4) {
        const s = c.crumbs[k + 2];
        g.fillStyle = c.crumbs[k + 3] < 0.5 ? 'rgba(110,60,15,0.55)' : 'rgba(250,215,140,0.6)';
        g.fillRect(c.crumbs[k] * R, c.crumbs[k + 1] * R, s, s);
      }
    } else {
      g.lineCap = 'round';
      for (const m of c.marb) {
        g.beginPath();
        for (let k = 0; k < m.pts.length; k += 2) {
          const x = m.pts[k] * R, y = m.pts[k + 1] * R;
          k ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = 'rgba(255,228,215,0.32)';
        g.lineWidth = m.w * (0.6 + c.meanSp * 0.4);
        g.stroke();
      }
      for (const im of c.imprints) {
        const f = c.meanSp / im.m;
        drawWaffle(g, im.x * f, im.y * f, im.a, 30 * f, 'rgba(80,5,15,0.28)');
      }
      const fatW = 9 + c.meanSp * 3;
      smoothClosed(g, pts);
      g.strokeStyle = 'rgba(200,110,105,0.55)';
      g.lineWidth = fatW + 5;
      g.stroke();
      g.strokeStyle = 'rgba(240,226,196,0.95)';
      g.lineWidth = fatW;
      g.stroke();
      const n = c.n, i0 = Math.round((c.fatA / TAU) * n);
      g.beginPath();
      for (let k = -5; k <= 5; k++) {
        const i = (((i0 + k) % n) + n) % n;
        k === -5 ? g.moveTo(pts[i * 2], pts[i * 2 + 1]) : g.lineTo(pts[i * 2], pts[i * 2 + 1]);
      }
      g.lineWidth = 22 + c.meanSp * 6;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(238,222,190,0.95)';
      g.stroke();
      for (const t of c.torn) {
        const f = c.meanSp / t.m;
        g.beginPath();
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU, d = t.r * f * (0.7 + hash(t.seed, k, 0) * 0.6);
          const x = t.x * f + Math.cos(a) * d, y = t.y * f + Math.sin(a) * d;
          k ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath();
        g.fillStyle = '#9a6e3e';
        g.fill();
        g.strokeStyle = 'rgba(120,20,30,0.9)';
        g.lineWidth = 2.5;
        g.stroke();
      }
    }
    g.restore();
    smoothClosed(g, pts);
    g.strokeStyle = c.breaded ? 'rgba(70,35,8,0.8)' : 'rgba(55,8,10,0.85)';
    g.lineWidth = 1.6;
    g.stroke();
    drawFace(g, c, R);
    g.restore();
  }

  // ---------------------------------------------------------------- rysowanie: ręce, tłuczek

  const SKIN = '#e4c0a2', SKIN_LINE = '#5a3626', HAND_S = 1.4;

  function drawHand(g, h) {
    const grip = h.dgrip;
    g.save();
    g.translate(h.dx + 10, h.dy + 14);
    g.rotate(h.dang);
    g.scale(HAND_S, HAND_S);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(-520, -30, 500, 60);
    ellipse(g, 6, 0, 46, 30);
    g.fill();
    g.restore();

    g.save();
    g.translate(h.dx, h.dy);
    g.rotate(h.dang);
    g.scale(HAND_S, HAND_S);
    if (h.hurt) g.translate(jit(h.id, 5, 3), jit(h.id, 6, 3));

    // kwiecisty rękaw — ten sam styl dla babci i ręki zbierającej
    g.fillStyle = fabric;
    g.fillRect(-520, -29, 494, 58);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(-520, 14, 494, 15);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(-520, -29, 494, 10);
    g.strokeStyle = '#1e0a0e';
    g.lineWidth = 1.5;
    g.strokeRect(-520, -29, 494, 58);
    g.fillStyle = '#efe8d6';
    g.fillRect(-34, -30, 9, 60);
    for (let k = 0; k < 6; k++) {
      ellipse(g, -24, -25 + k * 10, 5, 5);
      g.fill();
    }

    g.fillStyle = SKIN;
    g.fillRect(-26, -17, 22, 34);

    const fingers = [[-0.42, 30], [-0.14, 37], [0.12, 35], [0.38, 28]];
    for (let k = 0; k < 4; k++) {
      const [a, L] = fingers[k], len = L * (1 - grip * 0.5);
      g.save();
      g.translate(18, -13 + k * 8.6);
      g.rotate(a * 0.5);
      rr(g, 0, -4.6, len, 9.2, 4.6);
      g.fillStyle = SKIN;
      g.fill();
      g.strokeStyle = SKIN_LINE;
      g.lineWidth = 1.1;
      g.stroke();
      g.strokeStyle = 'rgba(90,50,35,0.5)';
      g.lineWidth = 0.7;
      for (const kk of [0.35, 0.65]) {
        g.beginPath();
        g.moveTo(len * kk, -3);
        g.quadraticCurveTo(len * kk + 1.5, 0, len * kk, 3);
        g.stroke();
      }
      ellipse(g, len - 4, 0, 3.4, 3);
      g.fillStyle = '#f0dccb';
      g.fill();
      g.strokeStyle = 'rgba(90,50,35,0.6)';
      g.stroke();
      if (k === 2) {
        g.fillStyle = '#c9a13b';
        g.fillRect(len * 0.22, -5, 3, 10);
      }
      g.restore();
    }
    g.save();
    g.translate(2, 16);
    g.rotate(0.9 - grip * 0.5);
    const tl = 26 * (1 - grip * 0.25);
    rr(g, 0, -5, tl, 10, 5);
    g.fillStyle = SKIN;
    g.fill();
    g.strokeStyle = SKIN_LINE;
    g.lineWidth = 1.1;
    g.stroke();
    ellipse(g, tl - 4, 0, 3.6, 3.2);
    g.fillStyle = '#f0dccb';
    g.fill();
    g.restore();

    const pg = g.createRadialGradient(-4, -6, 4, 4, 0, 28);
    pg.addColorStop(0, '#efd2b8');
    pg.addColorStop(1, '#c99c80');
    ellipse(g, 4, 0, 26, 21);
    g.fillStyle = pg;
    g.fill();
    g.strokeStyle = SKIN_LINE;
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = 'rgba(130,80,45,0.35)';
    for (let k = 0; k < 6; k++) {
      ellipse(g, -12 + hash(h.id, k, 3) * 30, -12 + hash(h.id, k, 4) * 24, 1.2 + hash(h.id, k, 5) * 1.6, 1 + hash(h.id, k, 6));
      g.fill();
    }
    g.strokeStyle = 'rgba(120,80,60,0.45)';
    g.lineWidth = 0.8;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(-14, -8 + k * 7);
      g.quadraticCurveTo(0, -10 + k * 7, 16, -11 + k * 9);
      g.stroke();
    }
    if (h.hurt) {
      g.fillStyle = 'rgba(210,30,30,0.3)';
      ellipse(g, 4, 0, 30, 24);
      g.fill();
    }
    g.restore();
  }

  function drawFist(g) {
    if (!mallet.visible) return;
    const L = mallet.lift, x = mallet.x, y = mallet.y;
    g.save();
    g.fillStyle = `rgba(10,4,0,${0.25 + (1 - L) * 0.2})`;
    ellipse(g, x + L * 10, y + L * 14, 28 + L * 8, 18 + L * 5, mallet.ang);
    g.fill();
    g.restore();
    g.save();
    g.translate(x + jit(0, 1, 0.5), y - L * 28 + jit(0, 2, 0.5));
    g.rotate(mallet.ang - 0.35 + L * 0.15);
    const s = 1.05 + L * 0.12;
    g.scale(s, s);
    // przedramię
    const arm = g.createLinearGradient(-14, 0, 14, 0);
    arm.addColorStop(0, '#c99a7a');
    arm.addColorStop(0.5, '#e4c0a2');
    arm.addColorStop(1, '#a87a5a');
    rr(g, -16, 18, 32, 90, 12);
    g.fillStyle = arm;
    g.fill();
    g.strokeStyle = '#5a3626';
    g.lineWidth = 1.3;
    g.stroke();
    // pięść
    const fist = g.createRadialGradient(-6, -8, 4, 0, 0, 34);
    fist.addColorStop(0, '#f0d2b8');
    fist.addColorStop(1, '#c99a7a');
    rr(g, -30, -34, 60, 52, 16);
    g.fillStyle = fist;
    g.fill();
    g.stroke();
    // kłykcie
    for (let k = 0; k < 4; k++) {
      const cx = -18 + k * 12;
      ellipse(g, cx, -28, 7, 6);
      g.fillStyle = '#e8c4a8';
      g.fill();
      g.strokeStyle = '#5a3626';
      g.lineWidth = 1;
      g.stroke();
      // zmarszczki
      g.beginPath();
      g.moveTo(cx - 4, -20);
      g.quadraticCurveTo(cx, -16, cx + 4, -20);
      g.strokeStyle = 'rgba(90,50,35,0.45)';
      g.stroke();
    }
    // kciuk
    g.save();
    g.translate(-28, 0);
    g.rotate(-0.7);
    rr(g, 0, -8, 22, 16, 7);
    g.fillStyle = '#e4c0a2';
    g.fill();
    g.strokeStyle = '#5a3626';
    g.stroke();
    g.restore();
    // mankiet
    g.fillStyle = '#1a1a1a';
    g.fillRect(-18, 20, 36, 14);
    g.fillStyle = '#efe8d6';
    g.fillRect(-18, 20, 36, 3);
    g.restore();
  }

  function drawMallet(g) {
    if (!mallet.visible) return;
    if (game.state === 'epilogue') { drawFist(g); return; }
    const L = mallet.lift, x = mallet.x, y = mallet.y;
    g.save();
    g.fillStyle = `rgba(10,4,0,${0.22 + (1 - L) * 0.18})`;
    ellipse(g, x + L * 16, y + L * 20, 34 + L * 10, 21 + L * 6, mallet.ang);
    g.fill();
    if (game.state === 'play' && !game.paused) {
      const iv = 60 / ACTS[game.act].bpm, toNext = 1 - game.beatAcc / iv;
      g.strokeStyle = `rgba(250,240,215,${0.12 + 0.35 * (1 - toNext)})`;
      g.lineWidth = 1.5;
      ellipse(g, x, y, 28 + 44 * toNext, (28 + 44 * toNext) * 0.62, mallet.ang);
      g.stroke();
    }
    g.restore();

    g.save();
    g.translate(x + jit(0, 1, 0.6), y - L * 36 + jit(0, 2, 0.6));
    g.rotate(mallet.ang + L * 0.12);
    const s = 1 + L * 0.14;
    g.scale(s, s);
    const hg = g.createLinearGradient(-9, 0, 9, 0);
    hg.addColorStop(0, '#6b4220');
    hg.addColorStop(0.5, '#a8743f');
    hg.addColorStop(1, '#5a361a');
    rr(g, -8, 10, 16, 150, 7);
    g.fillStyle = hg;
    g.fill();
    g.strokeStyle = '#2a170a';
    g.lineWidth = 1.3;
    g.stroke();
    g.strokeStyle = 'rgba(50,25,8,0.4)';
    g.lineWidth = 0.7;
    for (const gx of [-4, 1, 4]) {
      g.beginPath();
      g.moveTo(gx, 24);
      g.bezierCurveTo(gx + 2, 70, gx - 2, 110, gx + 1, 156);
      g.stroke();
    }
    ellipse(g, 0, 146, 3.2, 3.2);
    g.fillStyle = '#1a0f06';
    g.fill();
    g.strokeStyle = '#d8cfb4';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 146);
    g.bezierCurveTo(-16, 172, 14, 190, 3, 148);
    g.stroke();
    const fg = g.createLinearGradient(-11, 0, 11, 0);
    fg.addColorStop(0, '#5a5a55');
    fg.addColorStop(0.5, '#c4c4bb');
    fg.addColorStop(1, '#4a4a45');
    rr(g, -11, 8, 22, 14, 3);
    g.fillStyle = fg;
    g.fill();
    g.strokeStyle = '#22221f';
    g.stroke();
    const mg = g.createLinearGradient(0, -22, 0, 18);
    mg.addColorStop(0, '#c9c9c0');
    mg.addColorStop(0.45, '#8d8d86');
    mg.addColorStop(1, '#4a4a45');
    rr(g, -40, -20, 80, 36, 5);
    g.fillStyle = mg;
    g.fill();
    g.strokeStyle = '#22221f';
    g.lineWidth = 1.4;
    g.stroke();
    g.fillStyle = '#6a6a64';
    g.lineWidth = 0.8;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const yy = -18 + k * 6.8;
        g.beginPath();
        g.moveTo(side * 40, yy);
        g.lineTo(side * 46, yy + 3.4);
        g.lineTo(side * 40, yy + 6.8);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(-36, -17, 72, 3);
    g.fillStyle = 'rgba(120,60,20,0.35)';
    ellipse(g, -22, 6, 5, 3);
    g.fill();
    ellipse(g, 18, -8, 3, 2);
    g.fill();
    ellipse(g, 0, -2, 3, 3);
    g.fillStyle = '#3a3a36';
    g.fill();
    g.restore();
  }

  function drawParticles(g) {
    for (const p of game.particles) {
      g.fillStyle = 'rgba(20,5,0,0.22)';
      ellipse(g, p.x, p.y, p.r, p.r * 0.6);
      g.fill();
      g.fillStyle = p.dark ? '#5c0c14' : '#9b1e2a';
      ellipse(g, p.x, p.y - p.z, p.r, p.r);
      g.fill();
    }
  }

  // ---------------------------------------------------------------- rysowanie: kolaż papierowy

  const RANSOM = [['#efe6cf', '#151010'], ['#151010', '#efe6cf'], ['#8e1b1b', '#f3e9d2'], ['#d8c7a0', '#3a1010'], ['#f3efe4', '#8e1b1b']];

  function drawPaperLabel(g, text, x, y, size, rot, bg, fg, seed, alpha = 1, scale = 1) {
    g.save();
    g.font = `700 ${size}px ${FONT}`;
    const w = g.measureText(text).width + size * 0.9, h = size * 1.35;
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.rotate(rot);
    if (scale !== 1) g.scale(scale, scale);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    raggedRect(g, -w / 2 + 3, -h / 2 + 4, w, h, seed);
    g.fill();
    g.fillStyle = bg;
    raggedRect(g, -w / 2, -h / 2, w, h, seed);
    g.fill();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 0, size * 0.05);
    g.restore();
  }

  // stabilny napis epilogu — bez stop-motion jitteru raggedRect
  function drawMercyFooter(g) {
    const text = 'Bądźmy łagodni';
    g.save();
    g.font = `700 28px ${FONT}`;
    const w = g.measureText(text).width + 36, h = 40;
    const x = W / 2, y = 560;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(x - w / 2 + 3, y - h / 2 + 4, w, h);
    g.fillStyle = '#151010';
    g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = 'rgba(239,230,207,0.35)';
    g.lineWidth = 1;
    g.strokeRect(x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1);
    g.fillStyle = '#efe6cf';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y + 1);
    g.restore();
  }

  function drawPaperBlock(g, lines, x, y, size, rot, bg, fg, seed) {
    g.save();
    g.font = `600 ${size}px ${FONT}`;
    const lh = size * 1.3;
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + size * 1.6, h = lines.length * lh + size;
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    raggedRect(g, -w / 2 + 4, -h / 2 + 5, w, h, seed);
    g.fill();
    g.fillStyle = bg;
    raggedRect(g, -w / 2, -h / 2, w, h, seed);
    g.fill();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, 0, -h / 2 + size * 0.5 + lh * (i + 0.5)));
    g.restore();
  }

  function drawRansom(g, text, cx, cy, size, seed = 3) {
    const chars = [...text], pieces = [];
    let total = 0;
    chars.forEach((ch, i) => {
      if (ch === ' ') {
        pieces.push(null);
        total += size * 0.4;
        return;
      }
      const s = size * (0.82 + hash(seed, i, 1) * 0.36), italic = hash(seed, i, 2) < 0.3;
      g.font = `${italic ? 'italic 600' : '700'} ${s}px ${FONT}`;
      const w = g.measureText(ch).width + s * 0.34;
      pieces.push({ ch, s, italic, w });
      total += w + 3;
    });
    let x = cx - total / 2;
    pieces.forEach((p, i) => {
      if (!p) {
        x += size * 0.4;
        return;
      }
      const pal = RANSOM[Math.floor(hash(seed, i, 3) * RANSOM.length)];
      const rot = (hash(seed, i, 4) - 0.5) * 0.22 + jit(seed * 50 + i, 1, 0.02);
      const yy = cy + (hash(seed, i, 5) - 0.5) * size * 0.18 + jit(seed * 50 + i, 2, 0.6);
      const h = p.s * 1.15;
      g.save();
      g.translate(x + p.w / 2, yy);
      g.rotate(rot);
      g.fillStyle = 'rgba(0,0,0,0.4)';
      raggedRect(g, -p.w / 2 + 3, -h / 2 + 4, p.w, h, seed * 100 + i);
      g.fill();
      g.fillStyle = pal[0];
      raggedRect(g, -p.w / 2, -h / 2, p.w, h, seed * 100 + i);
      g.fill();
      g.fillStyle = pal[1];
      g.font = `${p.italic ? 'italic 600' : '700'} ${p.s}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(p.ch, 0, p.s * 0.06);
      g.restore();
      x += p.w + 3;
    });
  }

  function drawLabels(g) {
    for (const l of game.labels) {
      const s = l.t < 0.12 ? 0.5 + (l.t / 0.12) * 0.5 : 1;
      drawPaperLabel(g, l.text, l.x, l.y, l.size, l.rot, l.bg, l.fg, l.seed, clamp((l.life - l.t) / 0.25, 0, 1), s);
    }
  }

  // ---------------------------------------------------------------- rysowanie: HUD

  function lookAt(x, y) {
    const dx = mallet.x - x, dy = mallet.y - y, d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }

  function drawClock(g, x, y, r, hours, warn) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    ellipse(g, 4, 6, r, r);
    g.fill();
    g.fillStyle = '#5b3a1e';
    ellipse(g, 0, 0, r, r);
    g.fill();
    const fg = g.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    const hot = warn && Math.floor(game.clock * 4) % 2 === 0;
    fg.addColorStop(0, hot ? '#f0c2b0' : '#efe6cf');
    fg.addColorStop(1, hot ? '#c46a5a' : '#cdbf9c');
    g.fillStyle = fg;
    ellipse(g, 0, 0, r * 0.86, r * 0.86);
    g.fill();
    g.strokeStyle = '#1a120c';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      g.lineWidth = k % 3 ? 1 : 2.4;
      g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      g.stroke();
    }
    g.fillStyle = '#1a120c';
    g.font = `700 10px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [['XII', 0, -0.56], ['III', 0.56, 0], ['VI', 0, 0.56], ['IX', -0.56, 0]].forEach(([t, cx, cy]) => g.fillText(t, cx * r, cy * r));
    const [lx, ly] = lookAt(x, y + r * 0.34);
    drawEye(g, 0, r * 0.34, 6, Math.floor(game.clock * 1.3) % 7 === 0 ? 0 : 1, lx, ly, 0, 77);
    const ha = ((hours % 12) / 12) * TAU - Math.PI / 2, ma = (hours % 1) * TAU - Math.PI / 2;
    g.lineCap = 'round';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(ha) * r * 0.42, Math.sin(ha) * r * 0.42);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(ma) * r * 0.66, Math.sin(ma) * r * 0.66);
    g.stroke();
    ellipse(g, 0, 0, 3, 3);
    g.fill();
    g.restore();
  }

  function drawCameo(g, x, y, alive, i) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    ellipse(g, 3, 4, 19, 24);
    g.fill();
    g.fillStyle = '#b89a52';
    ellipse(g, 0, 0, 19, 24);
    g.fill();
    g.strokeStyle = '#4a3410';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#2a1a14';
    ellipse(g, 0, 0, 15, 20);
    g.fill();
    g.fillStyle = '#d9b597';
    ellipse(g, 0, 0, 13, 17);
    g.fill();
    const [lx, ly] = lookAt(x, y);
    const blink = Math.floor(game.clock * 2 + i * 7) % 9 === 0;
    drawEye(g, 0, 0, 9, alive && !blink ? 1 : 0, lx, ly, 0, 100 + i);
    if (!alive) {
      g.strokeStyle = '#1a0a06';
      g.lineWidth = 1.3;
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.moveTo(k * 5, -1);
        g.lineTo(k * 5 + 1, 9);
        g.stroke();
      }
    }
    g.restore();
  }

  function drawBlok(g, x, y) {
    const w = 66, h = 96, p = game.blokPulse;
    g.save();
    g.translate(x + w / 2, y + h);
    g.scale(1 + p * 0.04, 1 + p * 0.06);
    g.translate(-w / 2, -h);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(4, 5, w, h);
    g.fillStyle = '#9c978a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,55,50,0.5)';
    g.lineWidth = 0.8;
    for (let r = 1; r < 8; r++) {
      g.beginPath();
      g.moveTo(0, r * 12 + 2);
      g.lineTo(w, r * 12 + 2);
      g.stroke();
    }
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 4; c++) {
        const lit = game.windows[r * 4 + c];
        g.fillStyle = lit > 0.02 ? `rgba(255,210,110,${0.35 + 0.65 * lit})` : '#3b3a40';
        g.fillRect(7 + c * 14.5, 6 + r * 12, 9, 7);
        if (hash(r, c, 4) < 0.18) {
          g.fillStyle = '#e8e4da';
          ellipse(g, 16 + c * 14.5, 9 + r * 12, 2.4, 2.4);
          g.fill();
        }
      }
    }
    g.fillStyle = 'rgba(70,60,50,0.25)';
    g.fillRect(40, 0, 6, h);
    g.strokeStyle = '#2a2826';
    g.lineWidth = 1.3;
    g.strokeRect(0, 0, w, h);
    g.beginPath();
    g.moveTo(18, 0);
    g.lineTo(18, -10);
    g.moveTo(12, -8);
    g.lineTo(24, -8);
    g.moveTo(14, -5);
    g.lineTo(22, -5);
    g.stroke();
    g.restore();
    drawPaperLabel(g, `sąsiedzi ♩=${ACTS[game.act].bpm}`, x + w / 2 - 6, y + h + 12, 12, 0.04, '#efe5cc', '#1b130e', 41);
  }

  function drawHUD(g) {
    const A = ACTS[game.act];
    const hours = lerp(A.hours[0], A.hours[1], 1 - game.timeLeft / A.time);
    drawClock(g, 64, 64, 46, hours, game.timeLeft < 10 && game.finished < A.quota);
    for (let i = 0; i < 3; i++) drawCameo(g, 152 + i * 46, 50, i < game.lives, i);
    drawPaperLabel(g, 'cierpliwość babci', 198, 94, 13, -0.03, '#efe5cc', '#1b130e', 11);
    drawPaperLabel(g, `AKT ${A.roman}`, 335, 38, 20, -0.06, '#151010', '#efe6cf', 12);
    drawPaperLabel(g, `KOTLETY  ${game.finished} / ${A.quota}`, 500, 38, 28, 0.02, '#efe5cc', '#1b130e', 13);
    drawPaperLabel(g, `PUNKTY  ${game.score}`, 500, 86, 20, -0.02, '#d8c7a0', '#3a1010', 14);
    if (game.combo > 1) drawPaperLabel(g, `W RYTM ×${game.combo}`, 690, 56, 20, 0.08, '#8e1b1b', '#f3e9d2', 15);
    if (game.timeLeft < 12 && game.finished < A.quota) {
      drawPaperLabel(g, 'POŚPIESZ SIĘ!', 335, 86, 16, 0.05, '#8e1b1b', '#f3e9d2', 16, Math.floor(game.clock * 3) % 2 ? 1 : 0.6);
    }
    drawBlok(g, 862, 10);
    if (A.cat) {
      if (game.catDead) drawPaperLabel(g, 'kotek †', 862, 130, 14, 0.05, '#151010', '#efe6cf', 44);
      else drawPaperLabel(g, `kot ♥ ${game.catLives}/9`, 862, 130, 14, 0.05, '#efe5cc', '#1b130e', 44);
    }
  }

  function drawHint(g) {
    if (game.stateT > 7) return;
    drawPaperLabel(g, ACTS[game.act].tip, W / 2, 582, 16, -0.01, '#efe5cc', '#1b130e', 21, clamp(7 - game.stateT, 0, 1));
  }

  // ---------------------------------------------------------------- rysowanie: sceny

  function drawScene(g) {
    g.drawImage(bg.c, 0, 0, W, H);
    g.drawImage(stains.c, 0, 0, W, H);
    const list = game.cutlets.filter((c) => c.state !== 'carried').sort((a, b) => (a.dz > 0) - (b.dz > 0));
    for (const c of list) drawCutlet(g, c);
    for (const c of list) {
      if (c.escaping && c.state === 'alive' && !c.held) {
        drawPaperLabel(g, 'ucieka!', c.dx, c.dy - c.size * c.meanSp - 16, 15, jit(c.id, 77, 0.08), '#efe5cc', '#8e1b1b', c.id);
      }
    }
    drawParticles(g);
    for (const h of game.hands) {
      if (h.carry) drawCutlet(g, h.carry);
      drawHand(g, h);
    }
    if (game.cat) drawCat(g, game.cat);
    for (const c of list) {
      if (c.wife) drawPaperLabel(g, c.wife, c.dx, c.dy - c.size * c.meanSp - 18, 16, -0.04, '#151010', '#efe6cf', c.id + 9);
    }
  }

  function drawCard(g) {
    g.fillStyle = '#0c0a08';
    g.fillRect(-10, -10, W + 20, H + 20);
    g.strokeStyle = 'rgba(225,215,190,0.85)';
    g.lineWidth = 2;
    g.strokeRect(58, 48, W - 116, H - 96);
    g.lineWidth = 0.8;
    g.strokeRect(68, 58, W - 136, H - 116);
    for (const [x, y, sx, sy] of [[68, 58, 1, 1], [W - 68, 58, -1, 1], [68, H - 58, 1, -1], [W - 68, H - 58, -1, -1]]) {
      g.beginPath();
      g.arc(x + sx * 14, y + sy * 14, 6, 0, TAU);
      g.stroke();
      g.beginPath();
      g.moveTo(x + sx * 24, y + sy * 8);
      g.quadraticCurveTo(x + sx * 50, y + sy * 4, x + sx * 60, y + sy * 18);
      g.moveTo(x + sx * 8, y + sy * 24);
      g.quadraticCurveTo(x + sx * 4, y + sy * 50, x + sx * 18, y + sy * 60);
      g.stroke();
    }
  }

  function drawOrnament(g, x, y) {
    g.strokeStyle = 'rgba(225,215,190,0.8)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 140, y);
    g.lineTo(x - 14, y);
    g.moveTo(x + 14, y);
    g.lineTo(x + 140, y);
    g.stroke();
    g.beginPath();
    g.moveTo(x, y - 7);
    g.lineTo(x + 7, y);
    g.lineTo(x, y + 7);
    g.lineTo(x - 7, y);
    g.closePath();
    g.stroke();
  }

  function drawIntertitle(g) {
    const A = ACTS[game.act], t = game.stateT;
    drawCard(g);
    g.save();
    g.globalAlpha = clamp(t * 2.5, 0, 1) * clamp((4.4 - t) * 3, 0, 1);
    g.fillStyle = '#e9e1cc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 24px ${FONT}`;
    spacedText(g, `AKT ${A.roman}`, W / 2, 165, 8);
    g.font = `italic 600 70px ${FONT}`;
    g.fillText(A.line, W / 2, 262);
    drawOrnament(g, W / 2, 322);
    g.font = `500 24px ${FONT}`;
    wrapText(g, A.hint, 620).forEach((l, i) => g.fillText(l, W / 2, 378 + i * 32));
    const [lx, ly] = lookAt(W / 2, 478);
    drawEye(g, W / 2, 478, 17, Math.floor(t * 2.2) % 5 === 4 ? 0 : 1, lx, ly, 0, 5);
    if (t > 0.6) {
      g.globalAlpha *= 0.6;
      g.font = `italic 500 16px ${FONT}`;
      g.fillText('kliknij, by pominąć', W / 2, H - 82);
    }
    g.restore();
  }

  function drawTitle(g) {
    g.fillStyle = 'rgba(10,5,2,0.35)';
    g.fillRect(-10, -10, W + 20, H + 20);
    drawRansom(g, 'KOTLETY TŁUCZONE', W / 2, 78, 54, 3);
    drawPaperLabel(g, 'etiuda kuchenna w trzech aktach', W / 2, 140, 18, -0.02, '#151010', '#efe6cf', 51);
    g.save();
    [['Niedzielą rano', -0.04, 212], ['Niestrudzeni Polacy', 0.03, 256], ['Tłuczą kotlety', -0.02, 300]].forEach(([line, rot, y], i) => {
      g.save();
      g.translate(W / 2 + (i - 1) * 18, y);
      g.rotate(rot);
      g.font = `italic 600 30px ${FONT}`;
      const w = g.measureText(line).width + 40;
      g.fillStyle = 'rgba(0,0,0,0.4)';
      raggedRect(g, -w / 2 + 3, -21, w, 42, 60 + i);
      g.fill();
      g.fillStyle = '#f3efe4';
      raggedRect(g, -w / 2, -24, w, 42, 60 + i);
      g.fill();
      g.fillStyle = '#1b130e';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(line, 0, -2);
      g.restore();
    });
    g.restore();
    drawPaperBlock(g, [
      'Mysz — tłuczek. Klik lub spacja — uderzenie.',
      'Rozbij kotlet na cienko, zanim zejdzie z deski.',
      'M — dźwięk   •   P — pauza',
    ], W / 2, 432, 17, 0.012, '#d8c7a0', '#2a1208', 71);
    if (Math.floor(game.clock * 1.6) % 2 === 0) drawPaperLabel(g, 'kliknij, aby rozpocząć seans', W / 2, 540, 22, -0.02, '#8e1b1b', '#f3e9d2', 81);
    if (game.hiscore) drawPaperLabel(g, `rekord: ${game.hiscore}`, W - 120, 578, 14, 0.04, '#efe5cc', '#1b130e', 91);
    drawPaperLabel(g, 'w hołdzie Janowi Švankmajerowi', 150, 578, 13, -0.03, '#151010', '#efe6cf', 92);
  }

  function drawGameOver(g) {
    drawCard(g);
    g.save();
    g.fillStyle = '#e9e1cc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `italic 600 84px ${FONT}`;
    g.fillText('Koniec', W / 2, 160);
    drawOrnament(g, W / 2, 215);
    g.font = `500 26px ${FONT}`;
    wrapText(g, game.reason, 640).forEach((l, i) => g.fillText(l, W / 2, 262 + i * 32));
    g.font = `600 22px ${FONT}`;
    g.fillText(`punkty: ${game.score}   •   rekord: ${game.hiscore}   •   najdłuższa seria w rytm: ${game.bestCombo}`, W / 2, 352);
    if (game.newRecord) {
      g.font = `italic 600 22px ${FONT}`;
      g.fillText('— nowy rekord —', W / 2, 386);
    }
    if (game.stateT > 1.5) {
      g.globalAlpha = 0.7;
      g.font = `italic 500 18px ${FONT}`;
      g.fillText('kliknij, aby wrócić do kuchni', W / 2, H - 82);
    }
    g.restore();
    g.save();
    g.beginPath();
    g.rect(70, 60, W - 140, H - 120);
    g.clip();
    for (const c of game.cutlets) drawCutlet(g, c);
    g.restore();
  }

  function drawPotato(g, x, y, r, rot, seed) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, 3, 4, r * 1.2, r * 0.9);
    g.fill();
    const pg = g.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r * 1.2);
    pg.addColorStop(0, '#f7e6a8');
    pg.addColorStop(1, '#c9a85a');
    g.fillStyle = pg;
    ellipse(g, 0, 0, r * 1.2, r * 0.9);
    g.fill();
    g.strokeStyle = 'rgba(110,80,30,0.6)';
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = '#3d6b2a';
    g.lineWidth = 1.2;
    for (let k = 0; k < 9; k++) {
      const px = (hash(seed, k, 1) - 0.5) * r * 1.6, py = (hash(seed, k, 2) - 0.5) * r * 1.1, a = hash(seed, k, 3) * TAU;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.4)';
    ellipse(g, -r * 0.4, -r * 0.35, r * 0.3, r * 0.15, -0.5);
    g.fill();
    g.restore();
  }

  function hitPaperBtn(x, y, cx, cy, w, h) {
    return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
  }

  function drawFlour(g, x, y, r, seed) {
    g.save();
    for (let i = 0; i < 18; i++) {
      const a = hash(seed, i, 1) * TAU, d = hash(seed, i, 2) * r;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.72;
      g.globalAlpha = 0.18 + hash(seed, i, 3) * 0.35;
      g.fillStyle = hash(seed, i, 4) < 0.35 ? '#f7f1e2' : '#efe6cf';
      ellipse(g, px, py, 2 + hash(seed, i, 5) * 5, 1.4 + hash(seed, i, 6) * 3.5, a);
      g.fill();
    }
    g.restore();
  }

  function drawEggshell(g, x, y, rot, seed) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    ellipse(g, 2, 3, 14, 10);
    g.fill();
    g.fillStyle = '#f4ead2';
    g.beginPath();
    g.moveTo(-16, 2);
    g.quadraticCurveTo(-6, -12, 4, -8);
    g.quadraticCurveTo(10, -2, 8, 6);
    g.quadraticCurveTo(0, 10, -14, 6);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(120,90,50,0.45)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#fff8ea';
    g.beginPath();
    g.moveTo(-2, -2);
    g.quadraticCurveTo(6, -10, 12, -1);
    g.quadraticCurveTo(8, 6, 0, 4);
    g.closePath();
    g.fill();
    g.stroke();
    // jagged rim
    g.strokeStyle = 'rgba(90,60,30,0.55)';
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const px = lerp(-12, 10, t), py = -6 + Math.sin(t * 9 + seed) * 2.2;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    g.restore();
  }

  function drawMeatScrap(g, x, y, s, rot, seed) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(g, 2, 3, s * 1.1, s * 0.75);
    g.fill();
    g.fillStyle = `hsl(${350 + hash(seed, 1, 1) * 8},${45 + hash(seed, 1, 2) * 12}%,${48 + hash(seed, 1, 3) * 10}%)`;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const rr = s * (0.7 + 0.35 * hash(seed, i, 2));
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.7;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(70,20,20,0.45)';
    g.lineWidth = 1;
    g.stroke();
    g.restore();
  }

  function drawDeadCatPaw(g, x, y) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.55);
    g.globalAlpha = 0.95;
    // limp arm
    g.strokeStyle = '#0c0a0a';
    g.lineWidth = 18;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-90, -10);
    g.quadraticCurveTo(-40, 18, 8, 8);
    g.stroke();
    g.fillStyle = '#0c0a0a';
    ellipse(g, 18, 10, 28, 22, 0.2);
    g.fill();
    // pads
    g.fillStyle = '#2a1814';
    ellipse(g, 10, 14, 7, 5.5);
    g.fill();
    for (let i = 0; i < 4; i++) {
      const a = -0.55 + i * 0.38;
      ellipse(g, 18 + Math.cos(a) * 18, 4 + Math.sin(a) * 14, 5.5, 4.2, a);
      g.fill();
    }
    // dried blood hint
    g.fillStyle = 'rgba(110,20,20,0.35)';
    ellipse(g, -20, 16, 16, 5, 0.2);
    g.fill();
    g.restore();
  }

  function hitSalt(x, y) {
    return Math.hypot(x - SALT.x, y - SALT.y) <= SALT.r;
  }

  function drawSaltShaker(g) {
    const near = hitSalt(mallet.x, mallet.y);
    const bob = near ? Math.sin(game.clock * 10) * 1.5 : 0;
    g.save();
    g.translate(SALT.x, SALT.y + bob);
    g.rotate(-0.08);
    // shadow
    g.fillStyle = 'rgba(0,0,0,0.28)';
    ellipse(g, 4, 38, 28, 10);
    g.fill();
    // metal base
    g.fillStyle = '#8a8f96';
    ellipse(g, 0, 30, 22, 8);
    g.fill();
    // body
    const body = g.createLinearGradient(-18, -30, 22, 30);
    body.addColorStop(0, '#f7f4ee');
    body.addColorStop(0.45, '#e8e0d2');
    body.addColorStop(1, '#cfc4b2');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(-16, 28);
    g.lineTo(-14, -8);
    g.quadraticCurveTo(-10, -28, 0, -32);
    g.quadraticCurveTo(10, -28, 14, -8);
    g.lineTo(16, 28);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(70,55,40,0.45)';
    g.lineWidth = 1.2;
    g.stroke();
    // glass glint
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-8, -10);
    g.lineTo(-6, 18);
    g.stroke();
    // perforated top
    g.fillStyle = '#6d7278';
    ellipse(g, 0, -30, 12, 5);
    g.fill();
    g.fillStyle = '#2a2c30';
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3;
      ellipse(g, Math.cos(a) * 6, -30 + Math.sin(a) * 2, 1.4, 1.1);
      g.fill();
    }
    // label band
    g.fillStyle = near ? '#8e1b1b' : '#efe5cc';
    g.fillRect(-12, 2, 24, 14);
    g.strokeStyle = near ? '#f3e9d2' : '#1b130e';
    g.strokeRect(-12.5, 1.5, 25, 15);
    g.fillStyle = near ? '#f3e9d2' : '#1b130e';
    g.font = `700 9px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('SÓL', 0, 9);
    g.restore();
    if (game.stateT > 1.1) {
      drawPaperLabel(g, 'uderz w solniczkę', SALT.x, SALT.y + 70, 14, 0.03, '#151010', '#efe6cf', 66);
    }
  }

  function drawVictory(g) {
    g.drawImage(bg.c, 0, 0, W, H);
    g.drawImage(stains.c, 0, 0, W, H);
    drawPlate(g, 480, 345, 168);
    drawPotato(g, 572, 282, 22, 0.3, 1);
    drawPotato(g, 610, 326, 20, -0.4, 2);
    drawPotato(g, 572, 352, 19, 1.2, 3);
    g.fillStyle = '#f2eedf';
    ellipse(g, 560, 430, 48, 38);
    g.fill();
    g.strokeStyle = 'rgba(150,140,110,0.5)';
    g.stroke();
    for (let k = 0; k < 6; k++) {
      const x = 540 + (k % 3) * 20 + jit(k, 1, 0.4), y = 416 + Math.floor(k / 3) * 26 + jit(k, 2, 0.4);
      g.fillStyle = '#d4e2ac';
      ellipse(g, x, y, 11, 10);
      g.fill();
      g.strokeStyle = '#4f6b2a';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = 'rgba(250,250,230,0.9)';
      for (let s = 0; s < 3; s++) {
        ellipse(g, x + Math.cos(s * 2.1) * 4, y + Math.sin(s * 2.1) * 4, 1.6, 1);
        g.fill();
      }
    }
    for (const c of game.cutlets) drawCutlet(g, c);
    drawSaltShaker(g);
    drawRansom(g, 'SMACZNEGO!', W / 2, 64, 52, 9);
    drawPaperLabel(g, 'Obiad o trzynastej. Niedziela uratowana.', W / 2, 124, 18, 0.01, '#151010', '#efe6cf', 63);
    if (game.stateT > 1.2) {
      drawPaperLabel(g, 'kliknij indziej, aby tłuc od nowa', W / 2, 568, 15, 0.02, '#efe5cc', '#1b130e', 65);
    }
  }

  function drawMess(g) {
    // close-up dirty counter
    const wood = g.createLinearGradient(0, 0, 0, H);
    wood.addColorStop(0, '#b08958');
    wood.addColorStop(0.45, '#9a7346');
    wood.addColorStop(1, '#7a5632');
    g.fillStyle = wood;
    g.fillRect(0, 0, W, H);
    // grain
    for (let i = 0; i < 40; i++) {
      const y = hash(3, i, 1) * H;
      g.strokeStyle = `rgba(60,35,15,${0.04 + hash(3, i, 2) * 0.06})`;
      g.lineWidth = 1 + hash(3, i, 3);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(W * 0.3, y + 8, W * 0.7, y - 6, W, y + 4);
      g.stroke();
    }
    // grease puddles
    for (let i = 0; i < 7; i++) {
      const x = 80 + hash(8, i, 1) * (W - 160), y = 90 + hash(8, i, 2) * (H - 180);
      g.fillStyle = `rgba(70,45,20,${0.12 + hash(8, i, 3) * 0.16})`;
      ellipse(g, x, y, 40 + hash(8, i, 4) * 70, 18 + hash(8, i, 5) * 30, hash(8, i, 6));
      g.fill();
    }
    drawFlour(g, 210, 170, 90, 11);
    drawFlour(g, 620, 260, 110, 12);
    drawFlour(g, 400, 430, 70, 13);
    drawFlour(g, 780, 480, 55, 14);

    drawEggshell(g, 260, 320, -0.4, 1);
    drawEggshell(g, 310, 350, 0.9, 2);
    drawEggshell(g, 700, 180, 0.25, 3);
    drawEggshell(g, 740, 210, -1.1, 4);

    drawMeatScrap(g, 480, 250, 28, 0.3, 21);
    drawMeatScrap(g, 540, 310, 18, -0.7, 22);
    drawMeatScrap(g, 180, 420, 22, 1.1, 23);
    drawMeatScrap(g, 820, 340, 16, -0.2, 24);
    drawMeatScrap(g, 360, 180, 14, 0.5, 25);
    drawMeatScrap(g, 600, 470, 20, -1.3, 26);

    // crumbs
    for (let i = 0; i < 55; i++) {
      g.fillStyle = hash(9, i, 1) < 0.5 ? '#d8b48a' : '#8e3a2a';
      ellipse(g, hash(9, i, 2) * W, hash(9, i, 3) * H, 1 + hash(9, i, 4) * 2.5, 0.8 + hash(9, i, 5) * 1.6, i);
      g.fill();
    }

    if (game.catDead) drawDeadCatPaw(g, 150, 500);

    // result slip
    const rows = [
      ['punkty', `${game.score}`],
      ['rekord', `${game.hiscore}`],
      ['seria w rytm', `${game.bestCombo}`],
    ];
    if (game.totalFled) rows.push(['uciekło', `${game.totalFled}`]);
    if (game.totalStolen) rows.push(['kot ukradł', `${game.totalStolen}`]);
    if (game.grandmaHits) rows.push(['uderzenia w babcię', `${game.grandmaHits}`]);
    if (game.catDead) rows.push(['kotek', '†']);
    if (game.totalCatPenalty) rows.push(['kara za kotka', `−${game.totalCatPenalty}`]);
    if (game.newRecord) rows.push(['', 'NOWY REKORD']);

    drawPaperLabel(g, 'PO OBIADZIE', W / 2, 56, 34, -0.03, '#151010', '#efe6cf', 31);
    const gap = rows.length > 7 ? 34 : 38;
    const startY = 118;
    rows.forEach(([k, v], i) => {
      const y = startY + i * gap;
      if (k) drawPaperLabel(g, k, W / 2 - 150, y, 17, -0.02 + i * 0.004, '#d8c7a0', '#2a1208', 40 + i);
      drawPaperLabel(g, v, W / 2 + (k ? 150 : 0), y, 19, 0.02 - i * 0.003, '#efe5cc', '#1b130e', 50 + i);
    });

    if (!game.shareHide) {
      drawPaperLabel(g, 'udostępnij wynik', W / 2 - 150, 545, 18, -0.02, '#8e1b1b', '#f3e9d2', 70);
      drawPaperLabel(g, 'wróć do talerza', W / 2 + 150, 545, 18, 0.02, '#151010', '#efe6cf', 71);
      if (game.shareMsgT > 0) {
        drawPaperLabel(g, game.shareMsg, W / 2, 500, 16, 0, '#efe5cc', '#1b130e', 72);
      }
    }
  }

  function drawPause(g) {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(-10, -10, W + 20, H + 20);
    drawPaperLabel(g, 'PAUZA', W / 2, 270, 52, -0.03, '#efe5cc', '#1b130e', 33);
    drawPaperLabel(g, 'kliknij lub naciśnij P', W / 2, 336, 18, 0.02, '#151010', '#efe6cf', 34);
  }

  // ---------------------------------------------------------------- taśma filmowa

  function postFX(g) {
    g.setTransform(PR, 0, 0, PR, 0, 0);
    g.save();
    g.globalCompositeOperation = 'saturation';
    g.globalAlpha = 0.32;
    g.fillStyle = '#808080';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.28;
    g.fillStyle = '#e8b878';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = 0.22;
    g.drawImage(grains[smFrame % 4], -hash(smFrame, 3, 1) * 60, -hash(smFrame, 3, 2) * 40, W + 60, H + 40);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = `rgba(0,0,0,${game.flicker})`;
    g.fillRect(0, 0, W, H);

    const sc = hash(smFrame, 5, 5);
    if (sc < 0.55) {
      const x = hash(smFrame, 5, 6) * W;
      g.strokeStyle = sc < 0.2 ? 'rgba(20,10,0,0.35)' : 'rgba(255,248,225,0.22)';
      g.lineWidth = 0.6 + hash(smFrame, 5, 7) * 1.2;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 6, H * 0.3, x - 5, H * 0.6, x + 3, H);
      g.stroke();
    }
    const ls = Math.floor(smFrame / 30);
    if (hash(ls, 8, 8) < 0.5) {
      const x = hash(ls, 8, 9) * W + (smFrame % 30) * 0.6;
      g.strokeStyle = 'rgba(255,245,220,0.12)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 2, H);
      g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      if (hash(smFrame, k, 11) < 0.35) {
        const r = 0.8 + hash(smFrame, k, 14) * 2.4;
        g.fillStyle = hash(smFrame, k, 15) < 0.7 ? 'rgba(15,8,0,0.6)' : 'rgba(255,250,235,0.5)';
        ellipse(g, hash(smFrame, k, 12) * W, hash(smFrame, k, 13) * H, r, r * 0.7, k);
        g.fill();
      }
    }
    if (hash(smFrame, 20, 1) < 0.06) {
      const x = hash(smFrame, 20, 2) * W, y = hash(smFrame, 20, 3) * H;
      g.strokeStyle = 'rgba(10,5,0,0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 20, y - 15, x + 5, y + 30, x + 35, y + 18);
      g.stroke();
    }
    if (smFrame % 300 < 2) {
      g.fillStyle = 'rgba(255,250,240,0.3)';
      ellipse(g, W - 60, 52, 14, 14);
      g.fill();
    }
    if (SFX.muted) drawPaperLabel(g, 'bez dźwięku', W - 70, H - 20, 12, 0.03, '#151010', '#efe6cf', 99);
    g.drawImage(vignette.c, 0, 0, W, H);
    g.restore();
  }

  function render() {
    const g = ctx;
    g.setTransform(PR, 0, 0, PR, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(game.weaveX + (Math.random() - 0.5) * game.shake * 2, game.weaveY + (Math.random() - 0.5) * game.shake * 2);
    switch (game.state) {
      case 'title':
        drawScene(g);
        drawTitle(g);
        break;
      case 'intertitle':
        drawIntertitle(g);
        break;
      case 'play':
        drawScene(g);
        drawHUD(g);
        drawHint(g);
        break;
      case 'gameover':
        drawGameOver(g);
        break;
      case 'victory':
        drawVictory(g);
        break;
      case 'mess':
        drawMess(g);
        break;
      case 'epilogue':
        drawEpilogue(g);
        break;
    }
    const hideMallet = game.state === 'intertitle' || game.state === 'mess' || game.state === 'gameover' || game.state === 'title';
    if (!hideMallet && !game.paused) drawMallet(g);
    drawLabels(g);
    if (game.paused) drawPause(g);
    g.restore();
    postFX(g);
  }

  // ---------------------------------------------------------------- wejście

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function onPress() {
    SFX.init();
    if (game.paused) {
      game.paused = false;
      return;
    }
    switch (game.state) {
      case 'title':
        startGame();
        break;
      case 'intertitle':
        if (game.stateT > 0.6) {
          // narrator może dokończyć w tle
          setState('play');
        }
        break;
      case 'play':
        strike();
        break;
      case 'epilogue':
        strikeEpilogue();
        break;
      case 'victory':
        if (game.stateT < 0.6) break;
        if (hitSalt(mallet.x, mallet.y)) {
          mallet.lift = 0;
          mallet.cool = 0.12;
          SFX.knock(0.55);
          game.shake = Math.max(game.shake, 4);
          setState('mess');
          break;
        }
        if (game.stateT > 1.2) goTitle();
        break;
      case 'mess':
        if (hitPaperBtn(mallet.x, mallet.y, W / 2 - 150, 545, 220, 42)) {
          shareResult();
          break;
        }
        if (hitPaperBtn(mallet.x, mallet.y, W / 2 + 150, 545, 220, 42)) {
          setState('victory');
          break;
        }
        break;
      case 'gameover':
        if (game.stateT > 1.5) goTitle();
        break;
    }
  }

  async function shareResult() {
    if (game.shareBusy) return;
    game.shareBusy = true;
    game.shareHide = true;
    try {
      render();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      game.shareHide = false;
      if (!blob) throw new Error('blob');
      const file = new File([blob], `kotlety-tluczone-${game.score}.png`, { type: 'image/png' });
      const text = `Kotlety tłuczone — ${game.score} pkt`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Kotlety tłuczone', text });
        game.shareMsg = 'udostępniono';
      } else if (navigator.share) {
        await navigator.share({ title: 'Kotlety tłuczone', text: `${text} https://iciunelis.github.io/kotlety-tluczone/` });
        // still offer download of the image
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(a.href);
        game.shareMsg = 'zapisano obraz';
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(a.href);
        game.shareMsg = 'zapisano obraz';
      }
      game.shareMsgT = 2.4;
    } catch (err) {
      game.shareHide = false;
      if (err && err.name === 'AbortError') {
        game.shareMsg = '';
        game.shareMsgT = 0;
      } else {
        game.shareMsg = 'nie udało się udostępnić';
        game.shareMsgT = 2.2;
      }
    }
    game.shareBusy = false;
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e);
    mallet.x = p.x;
    mallet.y = p.y;
    mallet.visible = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = toGame(e);
    mallet.x = p.x;
    mallet.y = p.y;
    mallet.visible = true;
    onPress();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) onPress();
    } else if (e.key === 'm' || e.key === 'M') {
      SFX.init();
      SFX.toggleMute();
    } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (game.state === 'play') game.paused = !game.paused;
    }
  });
  window.addEventListener('blur', () => {
    if (game.state === 'play') game.paused = true;
  });

  function resize() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = Math.floor(W * s) + 'px';
    canvas.style.height = Math.floor(H * s) + 'px';
    PR = Math.min(2, (window.devicePixelRatio || 1) * s);
    canvas.width = Math.round(W * PR);
    canvas.height = Math.round(H * PR);
  }
  window.addEventListener('resize', resize);

  resize();
  buildBackground();
  goTitle();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
