// Bütün sesler WebAudio ile kodla üretilir; ses dosyası yok.
// İlk tıklamada başlar (tarayıcılar kullanıcı hareketi olmadan ses açtırmaz).
type Wave = OscillatorType;
type CleaningSound = 'click' | 'scrape' | 'hit' | 'miss' | 'crit' | 'done' | 'tidydone' | 'goldcatch';

class GameAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private music!: GainNode; private amb!: GainNode;
  private seaGain!: GainNode; private windGain!: GainNode; private rainGain!: GainNode;
  private noiseBuf!: AudioBuffer;
  private reelOsc: OscillatorNode | null = null;
  private reelFilter: BiquadFilterNode | null = null;
  private reelToneGain: GainNode | null = null;
  private reelNoise: AudioBufferSourceNode | null = null;
  private reelNoiseGain: GainNode | null = null;
  private reelGain: GainNode | null = null;
  private vol = { master: 0.8, sfx: 0.9, music: 0.35 };
  private musicTimer = 0; private step = 0; private nextGull = 4; private nextCricket = 1;
  private last = new Map<string, number>();
  private cleaningPending: { name: CleaningSound; pitch: number; priority: number } | null = null;
  private cleaningQueued = false;
  private cleaningUntil = 0;

  /** Kullanıcı hareketinden çağrılmalı. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      this.ctx = ctx;
      const g = (to: AudioNode, v = 1) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
      this.master = g(ctx.destination, this.vol.master);
      this.sfx = g(this.master, this.vol.sfx);
      this.music = g(this.master, this.vol.music);
      this.amb = g(this.master, 0.5);
      const len = ctx.sampleRate * 2;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.seaGain = this.loopNoise(420, 'lowpass', 0);
      this.windGain = this.loopNoise(900, 'bandpass', 0);
      this.rainGain = this.loopNoise(5200, 'highpass', 0);
      // dalga nefesi
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
      const lg = ctx.createGain(); lg.gain.value = 0.45;
      const mod = g(this.amb, 0.6);
      lfo.connect(lg); lg.connect(mod.gain); lfo.start();
      this.seaGain.disconnect(); this.seaGain.connect(mod);
    } catch { this.ctx = null; }
  }
  private loopNoise(freq: number, type: BiquadFilterType, vol: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.6;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(f); f.connect(gain); gain.connect(this.amb); src.start();
    return gain;
  }
  setVolumes(master: number, sfx: number, music: number) {
    this.vol = { master, sfx, music };
    if (!this.ctx) return;
    this.master.gain.value = master; this.sfx.gain.value = sfx; this.music.gain.value = music;
  }

  private tone(freq: number, dur: number, type: Wave = 'sine', vol = 0.2, to?: number, delay = 0, out: AudioNode = this.sfx) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.03);
  }
  private noise(dur: number, vol: number, freq: number, type: BiquadFilterType = 'lowpass', to?: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loopStart = Math.random();
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = 0.9;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t, Math.random()); src.stop(t + dur + 0.03);
  }
  private arp(notes: number[], gap: number, dur: number, type: Wave = 'triangle', vol = 0.16) {
    notes.forEach((n, i) => this.tone(n, dur, type, vol, undefined, i * gap));
  }

  startReel(tension = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.reelOsc) { this.updateReel(tension); return; }
    const ctx = this.ctx;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 2;
    const toneGain = ctx.createGain();
    const noise = ctx.createBufferSource(); noise.buffer = this.noiseBuf; noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter(); noiseFilter.type = 'highpass'; noiseFilter.frequency.value = 500;
    const noiseGain = ctx.createGain();
    const gain = ctx.createGain(); gain.gain.value = 0.0001;
    osc.connect(filter); filter.connect(toneGain); toneGain.connect(gain);
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(gain);
    gain.connect(this.sfx);
    this.reelOsc = osc; this.reelFilter = filter; this.reelToneGain = toneGain;
    this.reelNoise = noise; this.reelNoiseGain = noiseGain; this.reelGain = gain;
    osc.start(); noise.start();
    this.updateReel(tension);
  }
  updateReel(tension: number) {
    if (!this.ctx || !this.reelOsc || !this.reelFilter || !this.reelToneGain || !this.reelNoiseGain || !this.reelGain) return;
    const t = this.ctx.currentTime, v = Math.max(0, Math.min(1, tension));
    this.reelOsc.frequency.setTargetAtTime(62 + v * 118, t, 0.06);
    this.reelFilter.frequency.setTargetAtTime(420 + v * 1150, t, 0.06);
    this.reelToneGain.gain.setTargetAtTime(0.035 + v * 0.075, t, 0.06);
    this.reelNoiseGain.gain.setTargetAtTime(0.012 + v * 0.055, t, 0.06);
    this.reelGain.gain.setTargetAtTime(0.045 + v * 0.12, t, 0.06);
  }
  stopReel() {
    if (!this.ctx || !this.reelOsc || !this.reelNoise || !this.reelGain) return;
    const t = this.ctx.currentTime, osc = this.reelOsc, noise = this.reelNoise, gain = this.reelGain;
    this.reelOsc = null; this.reelFilter = null; this.reelToneGain = null;
    this.reelNoise = null; this.reelNoiseGain = null; this.reelGain = null;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0.0001, t, 0.025);
    osc.stop(t + 0.12); noise.stop(t + 0.12);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    noise.onended = () => noise.disconnect();
  }

  /** pitch: kombo gibi durumlarda sesi inceltir (1 = normal). */
  play(name: string, pitch = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime, prev = this.last.get(name) ?? 0;
    if (now - prev < 0.03) return; // aynı sesi üst üste bindirme
    this.last.set(name, now);
    switch (name) {
      case 'click': this.tone(700, 0.05, 'square', 0.05); break;
      case 'pop': this.tone(420, 0.08, 'sine', 0.14, 760); break;
      case 'error': this.tone(180, 0.16, 'sawtooth', 0.08, 120); break;
      case 'cast': this.noise(0.32, 0.18, 500, 'bandpass', 2600); break;
      case 'cast-whip': this.noise(0.42, 0.14, 380, 'bandpass', 2400); this.tone(420, 0.3, 'sawtooth', 0.09, 1150); break;
      case 'plop': this.tone(520, 0.14, 'sine', 0.2, 150); this.noise(0.18, 0.1, 1400, 'lowpass', 400); break;
      case 'water-drop': this.tone(560, 0.16, 'sine', 0.17, 150); this.noise(0.2, 0.09, 1500, 'lowpass', 420); break;
      case 'nibble': this.tone(760, 0.06, 'sine', 0.035, 540); this.noise(0.09, 0.025, 1800, 'lowpass', 700); break;
      case 'check-tick': this.tone(1040, 0.045, 'square', 0.06, 720); break;
      case 'splash': this.noise(0.5, 0.22, 2200, 'lowpass', 500); this.tone(300, 0.2, 'sine', 0.1, 120); break;
      case 'line-snap': this.noise(0.16, 0.28, 3200, 'highpass', 700); this.tone(520, 0.12, 'sawtooth', 0.1, 95); break;
      case 'strike': this.noise(0.2, 0.24, 2600 * pitch, 'bandpass', 500); this.tone(230, 0.22, 'sine', 0.17, 75); this.tone(1180 * pitch, 0.07, 'square', 0.12); break;
      case 'bite': this.tone(1320, 0.07, 'square', 0.1); this.tone(1760, 0.1, 'square', 0.1, undefined, 0.09); this.noise(0.12, 0.08, 1600, 'bandpass', 600); break;
      case 'bigbite': this.arp([880, 1175, 1568], 0.07, 0.12, 'square', 0.1); this.noise(0.18, 0.12, 1800, 'bandpass', 500); break;
      case 'tick': this.tone(900 * pitch, 0.03, 'square', 0.05); break;
      case 'reel': this.tone((260 + Math.random() * 40) * pitch, 0.03, 'sawtooth', 0.03); break;
      case 'hit': this.tone(880, 0.09, 'triangle', 0.16, 1320); break;
      case 'miss': this.tone(220, 0.18, 'sawtooth', 0.09, 110); this.noise(0.15, 0.08, 900, 'lowpass', 300); break;
      case 'catch': this.arp([523, 659, 784, 1047], 0.08, 0.22); break;
      case 'firstcatch': this.arp([659, 784, 988, 1175], 0.09, 0.28, 'triangle', 0.18); break;
      case 'recordcatch': this.arp([784, 988, 1175, 1568, 1976], 0.065, 0.32, 'triangle', 0.2); break;
      case 'goldcatch': this.arp([784, 988, 1175, 1568, 1976], 0.07, 0.3, 'triangle', 0.18); break;
      case 'bosscatch': this.arp([523, 659, 784, 1047, 1319, 1568], 0.07, 0.38, 'triangle', 0.2); this.tone(196, 0.65, 'sawtooth', 0.09, 261.6); break;
      case 'fail': this.arp([392, 330, 262], 0.11, 0.2, 'triangle', 0.12); break;
      case 'scrape': this.noise(0.06, 0.16, 2600 * pitch, 'highpass'); this.tone(300 * pitch, 0.04, 'triangle', 0.06); break;
      case 'crit': this.arp([1568, 2093], 0.05, 0.16, 'square', 0.1); break;
      case 'done': this.arp([659, 988], 0.07, 0.16, 'triangle', 0.15); break;
      case 'tidydone': this.arp([659, 880, 1175], 0.06, 0.2, 'triangle', 0.17); break;
      case 'result-perfect': this.arp([784, 988, 1175, 1568], 0.065, 0.24, 'triangle', 0.18); break;
      case 'result-good': this.arp([523, 659, 784], 0.09, 0.18, 'triangle', 0.14); break;
      case 'result-missed': this.arp([330, 262, 196], 0.12, 0.22, 'sawtooth', 0.11); break;
      case 'chop': this.noise(0.09, 0.25, 500, 'lowpass'); this.tone(150, 0.1, 'sine', 0.2, 70); break;
      case 'mine': this.noise(0.07, 0.2, 2200, 'bandpass'); this.tone(980, 0.12, 'triangle', 0.1, 700); break;
      case 'chop-weak': this.noise(0.05, 0.1, 700, 'lowpass'); this.tone(190, 0.05, 'sine', 0.08, 120); break;
      case 'chop-weakspot': this.noise(0.1, 0.3, 600, 'lowpass'); this.tone(140, 0.14, 'sine', 0.24, 60); this.tone(1240, 0.06, 'triangle', 0.08); break;
      case 'fell': this.noise(0.35, 0.18, 1800, 'highpass', 400); this.noise(0.5, 0.32, 260, 'lowpass', 60, 0.32); this.tone(90, 0.4, 'sine', 0.22, 40, 0.32); break;
      case 'crack-open': this.noise(0.05, 0.14, 3200, 'highpass'); this.tone(1400, 0.05, 'square', 0.04, 900); break;
      case 'rock-break': this.noise(0.22, 0.3, 1400, 'bandpass', 300); this.tone(620, 0.16, 'triangle', 0.14, 240); this.noise(0.18, 0.18, 500, 'lowpass', undefined, 0.08); break;
      case 'coin': this.arp([1568, 2093], 0.06, 0.18, 'sine', 0.14); break;
      case 'raresell': this.arp([1319, 1568, 2093, 2637], 0.055, 0.22, 'triangle', 0.16); break;
      case 'bosssell': this.arp([1047, 1319, 1568, 2093, 2637], 0.06, 0.28, 'triangle', 0.18); break;
      case 'buy': this.arp([523, 784], 0.07, 0.14); break;
      case 'upgrade': this.arp([523, 659, 880], 0.06, 0.16); break;
      case 'build': this.noise(0.1, 0.2, 400, 'lowpass'); this.noise(0.1, 0.2, 400, 'lowpass', undefined, 0.14); this.arp([392, 523, 659], 0.08, 0.2, 'triangle', 0.14); break;
      case 'hire': this.arp([440, 554, 659], 0.07, 0.16); break;
      case 'fanfare': this.arp([523, 659, 784, 1047, 1319], 0.09, 0.32, 'triangle', 0.16); break;
      case 'step': this.noise(0.05, 0.035, 380 + Math.random() * 200, 'lowpass'); break;
      case 'wood': this.tone(210 + Math.random() * 40, 0.05, 'triangle', 0.05, 120); break;
      case 'gull-screech': this.tone(2100, 0.16, 'sawtooth', 0.07, 1500); this.tone(2400, 0.2, 'sawtooth', 0.07, 1300, 0.18); this.tone(1900, 0.26, 'sawtooth', 0.06, 1100, 0.4); break;
      case 'event': this.arp([523, 659, 784, 659, 784, 1047], 0.09, 0.26, 'triangle', 0.15); break;
      case 'crate-tick': this.tone(1250, 0.025, 'square', 0.045); break;
      case 'crate-rare': this.arp([659, 880, 1175], 0.08, 0.22, 'triangle', 0.16); break;
      case 'crate-epic': this.arp([523, 659, 784, 1047, 1319], 0.07, 0.3, 'triangle', 0.18); break;
      case 'crate-legend': this.arp([523, 659, 784, 1047, 1319, 1568, 2093], 0.065, 0.4, 'triangle', 0.2); this.tone(196, 0.6, 'sawtooth', 0.08, 261.6); break;
      case 'dig': this.noise(0.12, 0.18, 700, 'lowpass', 250); this.tone(120, 0.08, 'sine', 0.12, 70); break;
      case 'horn': this.tone(147, 0.7, 'sawtooth', 0.1); this.tone(110, 0.7, 'sawtooth', 0.08); break;
      case 'thunder': this.noise(1.8, 0.4, 160, 'lowpass', 50); break;
      case 'gull': this.tone(1500, 0.18, 'sine', 0.05, 1050); this.tone(1700, 0.22, 'sine', 0.05, 1000, 0.22); break;
      case 'cricket': for (let i = 0; i < 4; i++) this.tone(4300, 0.03, 'square', 0.012, undefined, i * 0.055); break;
    }
  }

  playCleaning(name: CleaningSound, pitch = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const priority: Record<CleaningSound, number> = {
      click: 0, scrape: 1, hit: 2, miss: 2, crit: 3, done: 4, tidydone: 5, goldcatch: 6,
    };
    if (!this.cleaningPending || priority[name] > this.cleaningPending.priority) {
      this.cleaningPending = { name, pitch, priority: priority[name] };
    }
    if (this.cleaningQueued) return;
    this.cleaningQueued = true;
    requestAnimationFrame(() => {
      this.cleaningQueued = false;
      const sound = this.cleaningPending;
      this.cleaningPending = null;
      const ctx = this.ctx;
      if (!sound || !ctx || ctx.state !== 'running' || ctx.currentTime < this.cleaningUntil) return;
      const duration: Record<CleaningSound, number> = {
        click: 0.06, scrape: 0.08, hit: 0.1, miss: 0.2, crit: 0.22, done: 0.24, tidydone: 0.32, goldcatch: 0.6,
      };
      this.cleaningUntil = ctx.currentTime + duration[sound.name];
      this.play(sound.name, sound.pitch);
    });
  }

  /** Her karede: ortam seslerini ve müziği günceller. shore 0–1 (denize yakınlık), night 0–1, storm 0–1. */
  update(dt: number, shore: number, night: number, storm: number, rain: number) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.seaGain.gain.setTargetAtTime(0.1 + shore * 0.5 + storm * 0.4, t, 0.5);
    this.windGain.gain.setTargetAtTime(0.03 + storm * 0.25, t, 0.8);
    this.rainGain.gain.setTargetAtTime(rain * 0.2, t, 0.6);
    this.nextGull -= dt;
    if (this.nextGull <= 0) { this.nextGull = 6 + Math.random() * 14; if (night < 0.5 && shore > 0.3) this.play('gull'); }
    this.nextCricket -= dt;
    if (this.nextCricket <= 0) { this.nextCricket = 0.7 + Math.random() * 1.6; if (night > 0.6 && storm < 0.3) this.play('cricket'); }
    // müzik: yavaş pentatonik, gece daha seyrek ve pes
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.62;
      const scale = [196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3];
      const s = this.step++;
      if (s % 16 === 0) for (const n of [[98, 196, 293.7], [110, 220, 329.6], [130.8, 261.6, 392], [98, 246.9, 293.7]][(s / 16) % 4 | 0]) this.tone(n, 5.5, 'sine', 0.05, undefined, 0, this.music);
      if (Math.random() < (night > 0.5 ? 0.3 : 0.55)) {
        const n = scale[Math.floor(Math.random() * scale.length)] * (night > 0.5 ? 1 : 2);
        this.tone(n, 1.6, 'triangle', 0.07, undefined, 0, this.music);
      }
    }
  }
}

export const audio = new GameAudio();
