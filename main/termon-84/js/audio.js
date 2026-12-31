// termon-84/js/audio.js
export const RetroAudio = {
  ctx: null,
  muted: false,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  playPowerOn() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.45);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  },

  playBeep(freq = 800, duration = 0.12, vol = 0.08) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.setValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  },

  playKeyClick() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const len = Math.floor(this.ctx.sampleRate * 0.014);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1600 + Math.random() * 450, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  },

  playFloppyRead(steps = 4) {
    if (this.muted) return;
    for (let i = 0; i < steps; i++) {
      setTimeout(() => {
        if (!this.muted) this.playBeep(110 + (i % 2) * 35, 0.025, 0.035);
      }, i * 65);
    }
  },

  playDTMF(digit, startOffset = 0, duration = 0.09) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const map = {
      '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
      '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
      '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
      '0': [941, 1336], '*': [941, 1209], '#': [941, 1477]
    };
    const f = map[digit];
    if (!f) return;

    const now = this.ctx.currentTime + startOffset;
    f.forEach(hz => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.setValueAtTime(0.001, now + duration);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now);
      o.stop(now + duration + 0.01);
    });
  },

  playModemHandshake() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const c = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    c.type = 'sine';
    c.frequency.setValueAtTime(2100, now);
    cg.gain.setValueAtTime(0.04, now);
    cg.gain.setValueAtTime(0.001, now + 0.55);
    c.connect(cg);
    cg.connect(this.ctx.destination);
    c.start(now);
    c.stop(now + 0.58);

    const len = Math.floor(this.ctx.sampleRate * 0.9);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const mod = Math.sin(i * 0.04) > 0 ? 1 : -1;
      data[i] = (Math.random() * 2 - 1) * 0.5 + mod * 0.25;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1400, now + 0.55);
    flt.frequency.linearRampToValueAtTime(2200, now + 1.0);
    flt.frequency.linearRampToValueAtTime(1100, now + 1.4);

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.045, now + 0.55);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    noise.connect(flt);
    flt.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(now + 0.55);

    
  },

    playSequence(seqText, tempoMs = 170) {
    if (this.muted) return Promise.resolve();
    this.init();
    if (!this.ctx) return Promise.resolve();

    const notes = {
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23,
      G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25
    };
    const tokens = String(seqText).trim().toUpperCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return Promise.resolve();

    return new Promise((resolve) => {
      let i = 0;
      const step = () => {
        if (i >= tokens.length || this.muted) {
          resolve();
          return;
        }
        const [rawNote, rawDur] = tokens[i].split(':');
        const dur = Math.min(1200, Math.max(40, Number(rawDur) || tempoMs));
        if (rawNote !== 'R' && notes[rawNote]) {
          this.playBeep(notes[rawNote], dur / 1000, 0.065);
        }
        i++;
        setTimeout(step, dur + 25);
      };
      step();
    });
  }
};
