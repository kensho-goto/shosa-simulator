// 音：WebAudio で作る効果音（録音素材なし）。
export class Sound {
  constructor() { this.ctx = null; this.vol = 0.8; this.tickGain = null; }
  ensure() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol;
    const comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp).connect(this.ctx.destination);
    // 部屋の空気（ごく小さなノイズ）
    const n = this.noise(4, true); const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    const g = this.ctx.createGain(); g.gain.value = 0.012; n.connect(f).connect(g).connect(this.master); n.start();
  }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  noise(sec, loop = false) {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * sec, this.ctx.sampleRate);
    const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = loop; return s;
  }
  env(node, t0, a, peak, dec) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); node.connect(g).connect(this.master); return g; }
  play(kind, k = 1, pitch = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const tone = (freq, type, a, peak, dec, glide) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + dec); this.env(o, t, a, peak * k, dec); o.start(t); o.stop(t + a + dec + 0.05); };
    const burst = (dur, fType, freq, q, peak, a = 0.005) => { const n = this.noise(dur + 0.1); const f = c.createBiquadFilter(); f.type = fType; f.frequency.value = freq; f.Q.value = q; n.connect(f); this.env(f, t, a, peak * k, dur); n.start(t); n.stop(t + dur + 0.1); };
    switch (kind) {
      case 'rustle': burst(0.35, 'bandpass', 3200 * pitch, 0.8, 0.06, 0.08); break;               // 衣ずれ
      case 'step': burst(0.08, 'lowpass', 500, 1, 0.25); break;                            // 足音
      case 'creak': tone(180, 'sawtooth', 0.02, 0.05, 0.4, 120); burst(0.3, 'bandpass', 900, 6, 0.08); break; // きしみ
      case 'thud': tone(90, 'sine', 0.005, 0.5, 0.35, 45); burst(0.12, 'lowpass', 700, 1, 0.3); break;          // 物が落ちる
      case 'clink': tone(2400, 'sine', 0.002, 0.15, 0.5); tone(3700, 'sine', 0.002, 0.07, 0.35); break;          // 陶器
      case 'set': tone(1400, 'sine', 0.002, 0.08, 0.2); burst(0.05, 'bandpass', 2000, 2, 0.08); break;         // 置く
      case 'spill': burst(0.6, 'bandpass', 1500, 1.5, 0.12, 0.03); break;                    // こぼれる
      case 'wipe': burst(0.25, 'highpass', 2500, 0.7, 0.05, 0.05); break;
      case 'bonk': tone(220, 'square', 0.002, 0.18, 0.25, 110); burst(0.08, 'lowpass', 1200, 1, 0.3); break;     // ごつん
      case 'good': tone(880, 'sine', 0.01, 0.06, 0.6); tone(1320, 'sine', 0.04, 0.04, 0.7); break;              // うまくいった
      case 'awk': tone(140, 'triangle', 0.05, 0.05, 0.9, 120); break;                       // 気まずい
      case 'door': burst(0.7, 'lowpass', 900, 0.7, 0.2, 0.05); tone(160, 'triangle', 0.02, 0.05, 0.4); break;
      case 'chime': tone(1046, 'sine', 0.005, 0.12, 1.2); setTimeout(() => this.play('chimeLo', k), 380); break;
      case 'chimeLo': tone(784, 'sine', 0.005, 0.12, 1.4); break;
      case 'best': tone(784, 'triangle', 0.005, 0.1, 0.25); setTimeout(() => this.play('best2', k), 90); break;   // 見事
      case 'best2': tone(1175, 'triangle', 0.005, 0.1, 0.5); tone(1568, 'sine', 0.01, 0.05, 0.6); break;
      case 'boing': tone(330, 'sine', 0.005, 0.18, 0.5, 90); tone(500, 'triangle', 0.005, 0.05, 0.3, 180); break; // 珍事
      case 'whoosh': burst(0.3, 'bandpass', 1800, 1.2, 0.1, 0.06); break;
      case 'ban': tone(98, 'sawtooth', 0.004, 0.32, 0.55, 49); burst(0.3, 'lowpass', 1600, 0.8, 0.45); tone(660, 'square', 0.004, 0.07, 0.35, 1320); break;   // ドン！（叱られる）
      case 'kira': tone(1318, 'sine', 0.004, 0.1, 0.4); setTimeout(() => this.play('best2', k), 110); break;   // キラーン
      case 'tick': tone(3000, 'square', 0.001, 0.03, 0.03); break;                          // 時計
      case 'rin': tone(1560, 'sine', 0.003, 0.16, 2.6); tone(2350, 'sine', 0.003, 0.06, 1.8); tone(3900, 'sine', 0.002, 0.03, 0.9); break; // おりん
      case 'slurp': { const n = this.noise(0.4); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.28); n.connect(f); this.env(f, t, 0.03, 0.22 * k, 0.28); n.start(t); n.stop(t + 0.4); break; } // ずるっ
    }
  }
  // しゃべり音：言葉に聞こえない短い声（人ごとの高さ）。1文字ごとに鳴らす
  voice(who, k = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const now = performance.now(); if (now - (this._vAt || 0) < 55) return; this._vAt = now;
    const P = { player: 150, father: 105, mother: 255, partner: 300 }[who] || 200;
    const f = P * (0.85 + Math.random() * 0.35);
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.18 : 0.86), t + 0.07);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 900; bp.Q.value = 1.4;
    o.connect(bp); this.env(bp, t, 0.008, 0.11 * k, 0.07 * Math.max(1, k * 0.8)); o.start(t); o.stop(t + 0.1 * Math.max(1, k));
  }
}

// 音楽：その場で作る短い和風の曲（録音なし）。
//  陽音階（レ・ミ・ソ・ラ・シ）の琴のような音・低い三味線のような音・拍子木。
//  calm（ふだん）／tense（がまんが少ない：太鼓が入って速くなる）／lift（見事のあと：高い笛が入る）
export class Music {
  constructor(sound) { this.s = sound; this.on = false; this.step = 0; this.mode = 'calm'; this.liftUntil = 0; this.vol = 0.45; }
  start() {
    const s = this.s; s.ensure(); if (!s.ctx || this.on) return;
    this.on = true; this.step = 0; this.next = s.ctx.currentTime + 0.1;
    this.bus = s.ctx.createGain(); this.bus.gain.value = 0; this.bus.connect(s.master);
    this.bus.gain.linearRampToValueAtTime(this.vol, s.ctx.currentTime + 1.2);
    this.timer = setInterval(() => this.tick(), 40);
  }
  stop(fade = 0.8) {
    if (!this.on) return; this.on = false; clearInterval(this.timer);
    const c = this.s.ctx, b = this.bus; b.gain.cancelScheduledValues(c.currentTime); b.gain.setValueAtTime(b.gain.value, c.currentTime); b.gain.linearRampToValueAtTime(0, c.currentTime + fade);
    setTimeout(() => { try { b.disconnect(); } catch (_) { /* */ } }, fade * 1000 + 100);
  }
  setMode(m) { this.mode = m; }
  lift(sec = 6) { this.liftUntil = (this.s.ctx ? this.s.ctx.currentTime : 0) + sec; }
  duck(on) { if (!this.on) return; const c = this.s.ctx; this.bus.gain.setTargetAtTime(on ? this.vol * 0.25 : this.vol, c.currentTime, 0.08); }
  tick() {
    const c = this.s.ctx; if (!c || !this.on) return;
    const bpm = this.mode === 'tense' ? 112 : 92, dur = 60 / bpm / 2;   // 8分音符
    while (this.next < c.currentTime + 0.15) { this.play(this.step, this.next, dur); this.step++; this.next += dur; }
  }
  pluck(freq, t, peak, dec, type = 'triangle', bend = 1.012) {
    const c = this.s.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(freq * bend, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dec);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(f).connect(g).connect(this.bus); o.start(t); o.stop(t + dec + 0.05);
  }
  click(t, freq, peak) {
    const c = this.s.ctx, n = this.s.noise(0.06), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 9; g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(f).connect(g).connect(this.bus); n.start(t); n.stop(t + 0.07);
  }
  play(i, t, dur) {
    const Y = [293.66, 329.63, 392.0, 440.0, 493.88];   // レ ミ ソ ラ シ
    const note = (k, oct = 1) => Y[((k % 5) + 5) % 5] * oct * Math.pow(2, Math.floor(k / 5));
    const bar = Math.floor(i / 8) % 4, s = i % 8;
    // 琴：4小節でくり返す、ゆるい旋律
    const MEL = [[0, -1, 2, -1, 3, 2, 1, -1], [0, -1, 2, -1, 4, 3, 2, -1], [3, -1, 2, 1, 0, -1, 1, -1], [2, -1, 1, 0, -1, -1, -1, -1]][bar];
    if (MEL[s] >= 0) this.pluck(note(MEL[s] + 5), t, 0.16, 0.9);
    if (s % 2 === 1 && Math.random() < 0.35) this.pluck(note(MEL[(s + 1) % 8] >= 0 ? MEL[(s + 1) % 8] + 7 : 9), t, 0.05, 0.4);
    // 三味線のような低い音：1拍目と5拍目
    if (s === 0 || s === 4) this.pluck(note([0, 0, 3, 2][bar]) / 2, t, 0.13, 0.5, 'sawtooth', 1.03);
    // 拍子木：小節のはじめ（かるく）
    if (s === 0) this.click(t, 2200, 0.12);
    if (this.mode === 'tense') { if (s % 2 === 0) { const o = this.s.ctx.createOscillator(), g = this.s.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18); g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.3); } }
    // 見事のあと：高い笛（ゆれる正弦波）
    if (t < this.liftUntil && s % 2 === 0) {
      const c = this.s.ctx, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      const f0 = note([4, 5, 7, 5][s / 2] + 10);
      o.type = 'sine'; o.frequency.value = f0; lfo.frequency.value = 5.5; lg.gain.value = f0 * 0.012; lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.9);
      o.connect(g).connect(this.bus); o.start(t); lfo.start(t); o.stop(t + dur * 2); lfo.stop(t + dur * 2);
    }
  }
}
