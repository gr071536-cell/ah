// rf-deck/js/rf.js
// Receptor MW / SW / SSB / CW integrado ao relógio UTC, tx_carrier_snapshot e patchbay via shared/bus.js.
import {
  getClockSnapshot,
  publishRfAudioSnapshot,
  getLatestTxCarrierSnapshot,
  onBusEvent
} from '../../shared/bus.js';
import { pickBestStation, getBirdieLevel } from './schedule.js';

const STORAGE_KEY = 'bancada84_rf_deck_v1';

const BANDS = {
  MW: { min: 530,  max: 1700, unit: 'kHz', defaultFreq: 1120, ticks: [530, 700, 900, 1100, 1300, 1500, 1700] },
  SW: { min: 3000, max: 18000, unit: 'MHz', defaultFreq: 7040, ticks: [3000, 5000, 7000, 10000, 13000, 15000, 18000] }
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const saved = loadPrefs();
const state = {
  isOn: saved.isOn !== undefined ? Boolean(saved.isOn) : true,
  band: saved.band === 'MW' ? 'MW' : 'SW',
  freqKhz: Number(saved.freqKhz) || 7040,
  vernierKhz: Number(saved.vernierKhz) || 0,
  mode: ['AM', 'FM', 'USB', 'LSB', 'CW'].includes(saved.mode) ? saved.mode : 'AM',
  bfoKhz: Number(saved.bfoKhz) || 0,
  rfGain: Number.isFinite(Number(saved.rfGain)) ? Number(saved.rfGain) : 85,
  volume: Number.isFinite(Number(saved.volume)) ? Number(saved.volume) : 55,
  nbOn: Boolean(saved.nbOn),
  muted: Boolean(saved.muted),
  snr: 0,
  quality: 0,
  qsbFactor: 1,
  isNight: false,
  locked: false,
  signalLabel: null,
  carrier: null,
  birdieLevel: 0,
  txInterference: 0,
  bfoErrorKhz: 0,
  lastTx: getLatestTxCarrierSnapshot()
};

function clampFreq(band, f) {
  const b = BANDS[band];
  return Math.max(b.min, Math.min(b.max, Math.round(f)));
}
state.freqKhz = clampFreq(state.band, state.freqKhz);

function getEffFreqKhz() {
  const b = BANDS[state.band];
  return Math.max(b.min, Math.min(b.max, Number((state.freqKhz + state.vernierKhz).toFixed(1))));
}

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      isOn: state.isOn,
      band: state.band,
      freqKhz: state.freqKhz,
      vernierKhz: state.vernierKhz,
      mode: state.mode,
      bfoKhz: state.bfoKhz,
      rfGain: state.rfGain,
      volume: state.volume,
      nbOn: state.nbOn,
      muted: state.muted
    }));
  } catch {}
}

onBusEvent((msg) => {
  if (msg?.type === 'tx_carrier_snapshot' && msg.payload) {
    state.lastTx = msg.payload;
  }
});

// --- Web Audio leve ---
const audio = {
  ctx: null,
  master: null,
  noiseGain: null,
  beatOsc: null,
  beatGain: null,
  sigOsc: null,
  sigGain: null,
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 0.65;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0;
    src.connect(bp);
    bp.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    src.start();

    this.beatOsc = this.ctx.createOscillator();
    this.beatOsc.type = 'sine';
    this.beatOsc.frequency.value = 900;
    this.beatGain = this.ctx.createGain();
    this.beatGain.gain.value = 0;
    this.beatOsc.connect(this.beatGain);
    this.beatGain.connect(this.master);
    this.beatOsc.start();

    this.sigOsc = this.ctx.createOscillator();
    this.sigOsc.type = 'triangle';
    this.sigOsc.frequency.value = 700;
    this.sigGain = this.ctx.createGain();
    this.sigGain.gain.value = 0;
    this.sigOsc.connect(this.sigGain);
    this.sigGain.connect(this.master);
    this.sigOsc.start();
  },
  update(nowSec) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    if (!state.isOn || state.muted || state.volume === 0) {
      this.master.gain.setTargetAtTime(0, t, 0.04);
      return;
    }

    this.master.gain.setTargetAtTime((state.volume / 100) * 0.28, t, 0.04);

    // NB/ANL reduz estalos impulsivos
    const crackle = !state.nbOn && Math.random() > 0.96 ? 0.14 : 0;
    const baseAtm = state.band === 'SW' ? (state.isNight ? 0.13 : 0.20) : 0.17;
    const rfScale = 0.35 + (state.rfGain / 100) * 0.65;
    const noiseLvl = Math.max(0.02, (baseAtm * (1 - state.quality * 0.72) + crackle) * rfScale);
    this.noiseGain.gain.setTargetAtTime(noiseLvl, t, 0.04);

    // Batimento de birdie ou interferência do TX-DECK ON AIR
    const isSsbOrCw = state.mode === 'USB' || state.mode === 'LSB' || state.mode === 'CW';
    if (state.txInterference > 0.15) {
      const txBeat = 640 + Math.abs(getEffFreqKhz() - (state.lastTx?.freqKhz || 0)) * 85;
      this.beatOsc.frequency.setTargetAtTime(Math.min(2600, txBeat), t, 0.02);
      this.beatGain.gain.setTargetAtTime(0.095 * state.txInterference, t, 0.02);
    } else if (state.birdieLevel > 0.2 && !state.carrier) {
      this.beatOsc.frequency.setTargetAtTime(1180 + state.birdieLevel * 220, t, 0.03);
      this.beatGain.gain.setTargetAtTime(0.024 * state.birdieLevel * rfScale, t, 0.03);
    } else if (state.carrier && state.quality > 0.18 && (isSsbOrCw || Math.abs(state.bfoKhz) > 0.15)) {
      const beatHz = Math.min(2800, 340 + Math.abs(state.bfoErrorKhz) * 650);
      this.beatOsc.frequency.setTargetAtTime(beatHz, t, 0.02);
      const amp = Math.min(0.11, 0.022 + Math.abs(state.bfoErrorKhz) * 0.038) * state.quality;
      this.beatGain.gain.setTargetAtTime(amp, t, 0.03);
    } else {
      this.beatGain.gain.setTargetAtTime(0, t, 0.04);
    }

    if (state.carrier && state.quality > 0.18) {
      const cType = state.carrier.carrierType;
      const pitchShift = isSsbOrCw ? state.bfoErrorKhz * 190 : 0;
      if (cType === 'morse') {
        const pat = '1011010010101110100101';
        const on = pat[Math.floor(nowSec * 4.5) % pat.length] === '1';
        this.sigOsc.type = 'sine';
        this.sigOsc.frequency.setTargetAtTime(Math.max(220, 740 + pitchShift), t, 0.01);
        this.sigGain.gain.setTargetAtTime(on ? 0.11 * state.quality : 0, t, 0.012);
      } else if (cType === 'fsk') {
        const bit = Math.sin(nowSec * 24) > 0;
        this.sigOsc.type = 'square';
        this.sigOsc.frequency.setTargetAtTime(Math.max(220, (bit ? 2125 : 2295) + pitchShift), t, 0.008);
        this.sigGain.gain.setTargetAtTime(0.06 * state.quality, t, 0.01);
      } else if (cType === 'numbers') {
        const pulse = Math.sin(nowSec * 3.8) > 0.25;
        const f = 520 + (Math.floor(nowSec * 1.8) % 5) * 85 + pitchShift;
        this.sigOsc.type = 'triangle';
        this.sigOsc.frequency.setTargetAtTime(Math.max(200, f), t, 0.02);
        this.sigGain.gain.setTargetAtTime(pulse ? 0.095 * state.quality : 0, t, 0.02);
      } else {
        this.sigOsc.type = 'sine';
        this.sigOsc.frequency.setTargetAtTime(Math.max(180, 440 + Math.sin(nowSec * 1.2) * 30 + pitchShift), t, 0.04);
        this.sigGain.gain.setTargetAtTime(0.03 * state.quality, t, 0.04);
      }
    } else {
      this.sigGain.gain.setTargetAtTime(0, t, 0.04);
    }
  }
};

// --- DOM refs ---
const el = {
  shell: document.querySelector('.rf-shell'),
  powerLed: document.getElementById('power-led'),
  btnPower: document.getElementById('btn-power'),
  propBadge: document.getElementById('prop-badge'),
  clockBadge: document.getElementById('clock-badge'),
  smeterNeedle: document.getElementById('smeter-needle'),
  snrReadout: document.getElementById('snr-readout'),
  bandReadout: document.getElementById('band-readout'),
  modeReadout: document.getElementById('mode-readout'),
  lockLed: document.getElementById('lock-led'),
  lockText: document.getElementById('lock-text'),
  carrierBadge: document.getElementById('carrier-badge'),
  freqDisplay: document.getElementById('freq-display'),
  freqUnit: document.getElementById('freq-unit'),
  bfoReadout: document.getElementById('bfo-readout'),
  fadeReadout: document.getElementById('fade-readout'),
  dialWindow: document.getElementById('dial-window'),
  dialTicks: document.getElementById('dial-ticks'),
  dialNeedle: document.getElementById('dial-needle'),
  sliderTune: document.getElementById('slider-tune'),
  sliderVernier: document.getElementById('slider-vernier'),
  vernierReadout: document.getElementById('vernier-readout'),
  dialMin: document.getElementById('dial-min'),
  dialMax: document.getElementById('dial-max'),
  btnBandMw: document.getElementById('btn-band-mw'),
  btnBandSw: document.getElementById('btn-band-sw'),
  btnNb: document.getElementById('btn-nb'),
  sliderBfo: document.getElementById('slider-bfo'),
  btnBfoZero: document.getElementById('btn-bfo-zero'),
  sliderRfGain: document.getElementById('slider-rfgain'),
  rfGainReadout: document.getElementById('rfgain-readout'),
  sliderVol: document.getElementById('slider-vol'),
  volReadout: document.getElementById('vol-readout'),
  btnMute: document.getElementById('btn-mute')
};

function buildDialTicks() {
  const b = BANDS[state.band];
  el.dialTicks.innerHTML = '';
  b.ticks.forEach((f, idx) => {
    const div = document.createElement('div');
    div.className = `dial-tick${idx % 2 === 0 ? ' major' : ''}`;
    const label = state.band === 'SW' ? (f / 1000).toFixed(1) : String(f);
    div.innerHTML = `<span>${label}</span><i></i>`;
    el.dialTicks.appendChild(div);
  });
  el.sliderTune.min = String(b.min);
  el.sliderTune.max = String(b.max);
  el.sliderTune.value = String(state.freqKhz);
  el.dialMin.textContent = state.band === 'SW' ? '3.0 MHz' : '530 kHz';
  el.dialMax.textContent = state.band === 'SW' ? '18.0 MHz' : '1700 kHz';
}

function evaluateSignal(nowSec) {
  const clk = getClockSnapshot();
  const utcHour = (clk.hours + 3) % 24;
  state.isNight = clk.hours >= 18 || clk.hours < 6;
  el.clockBadge.textContent = `${String(utcHour).padStart(2, '0')}:${String(clk.minutes).padStart(2, '0')} UTC`;
  el.propBadge.textContent = state.isNight ? 'PROP: NOTURNA' : 'PROP: DIURNA';
  el.propBadge.className = `badge${state.isNight ? ' night' : ''}`;

  if (!state.isOn) {
    state.carrier = null;
    state.quality = 0;
    state.snr = 0;
    state.qsbFactor = 0;
    state.locked = false;
    state.signalLabel = null;
    state.birdieLevel = 0;
    state.txInterference = 0;
    return;
  }

  const effFreq = getEffFreqKhz();
  const rfScale = 0.4 + (state.rfGain / 100) * 0.6;
  state.birdieLevel = getBirdieLevel(state.band, effFreq);

  // Interferência / eco de repetidora se o tx-deck estiver ON AIR na mesma banda
  const tx = state.lastTx;
  state.txInterference = 0;
  if (tx?.onAir && tx.band === state.band && Number(tx.power) > 0) {
    const txDiff = Math.abs(effFreq - Number(tx.freqKhz || 0));
    const txSpan = 20 + Math.min(80, Number(tx.power) * 0.8);
    if (txDiff <= txSpan) {
      state.txInterference = Math.max(0, 1 - txDiff / txSpan);
    }
  }

  const match = pickBestStation(state.band, effFreq, state.mode, utcHour, clk.minutesOfDay, nowSec);
  if (match) {
    const st = match.station;
    const isSsbOrCw = state.mode === 'USB' || state.mode === 'LSB' || state.mode === 'CW';
    const bfoPenalty = isSsbOrCw ? Math.min(0.42, Math.abs(state.bfoKhz) * 0.14) : 0;
    state.carrier = st;
    state.qsbFactor = match.qsb;
    state.bfoErrorKhz = (effFreq - st.freqKhz) * 0.25 + state.bfoKhz;
    const baseQ = (match.strength - bfoPenalty) * rfScale;
    const txPenalty = state.txInterference * 0.35;
    state.quality = Math.max(0, Math.min(1, baseQ - txPenalty));
    state.snr = Math.round(4 + state.quality * 38);
    state.locked = state.quality >= 0.52 && match.diffKhz <= 2.5;
    state.signalLabel = state.txInterference > 0.35 ? `${st.label} [QRM TX]` : st.label;
  } else if (state.txInterference > 0.25) {
    state.carrier = null;
    state.qsbFactor = 1;
    state.quality = Math.min(1, state.txInterference * rfScale);
    state.snr = Math.round(8 + state.quality * 32);
    state.locked = state.txInterference > 0.7;
    state.signalLabel = `TX-LOCAL ${tx.mode}`;
  } else {
    state.carrier = null;
    state.bfoErrorKhz = state.bfoKhz;
    state.quality = 0;
    state.snr = Math.round(3 + state.birdieLevel * 8 + Math.random() * 3);
    state.qsbFactor = 0.8 + 0.2 * Math.sin(nowSec * 0.35);
    state.locked = false;
    state.signalLabel = state.birdieLevel > 0.35 ? 'BIRDIE' : null;
  }
}

function renderUi() {
  const b = BANDS[state.band];
  const effFreq = getEffFreqKhz();
  el.shell.classList.toggle('is-off', !state.isOn);
  el.powerLed.classList.toggle('on', state.isOn);
  el.btnPower.classList.toggle('active', state.isOn);

  el.bandReadout.textContent = state.band;
  el.modeReadout.textContent = state.mode;
  el.btnBandMw.classList.toggle('active', state.band === 'MW');
  el.btnBandSw.classList.toggle('active', state.band === 'SW');
  el.btnNb.classList.toggle('active', state.nbOn);
  el.btnNb.textContent = state.nbOn ? 'NB/ANL: ON' : 'NB/ANL: OFF';

  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });

  if (state.isOn) {
    el.freqDisplay.textContent = state.band === 'SW'
      ? (effFreq / 1000).toFixed(3)
      : effFreq.toFixed(1);
  } else {
    el.freqDisplay.textContent = state.band === 'SW' ? '--.---' : '----.-';
  }
  el.freqUnit.textContent = b.unit;

  const pct = ((effFreq - b.min) / (b.max - b.min)) * 100;
  el.dialNeedle.style.left = `${Math.max(0, Math.min(100, pct))}%`;
  el.sliderTune.value = String(state.freqKhz);
  el.sliderVernier.value = String(state.vernierKhz);
  el.vernierReadout.textContent = `${state.vernierKhz >= 0 ? '+' : ''}${state.vernierKhz.toFixed(1)} kHz`;

  el.bfoReadout.textContent = `${state.bfoKhz >= 0 ? '+' : ''}${state.bfoKhz.toFixed(2)} kHz`;
  el.sliderBfo.value = String(state.bfoKhz);
  el.sliderRfGain.value = String(state.rfGain);
  el.rfGainReadout.textContent = `${state.rfGain}%`;
  el.volReadout.textContent = `AF: ${state.volume}%`;
  el.btnMute.textContent = state.muted ? 'SOM: MUDO' : 'SOM: ON';
  el.fadeReadout.textContent = `QSB: ${Math.round(state.qsbFactor * 100)}%`;

  el.lockLed.classList.toggle('on', state.isOn && state.locked);
  el.lockText.textContent = state.isOn ? (state.locked ? 'LOCK' : 'NO LOCK') : 'OFF';

  if (state.isOn && state.signalLabel) {
    el.carrierBadge.textContent = state.signalLabel;
    el.carrierBadge.className = `tag carrier${state.txInterference > 0.35 ? ' warn' : ' live'}`;
  } else {
    el.carrierBadge.textContent = state.isOn ? 'SEM PORTADORA' : 'DESLIGADO';
    el.carrierBadge.className = 'tag carrier';
  }

  const meterDeg = state.isOn ? (-46 + Math.min(1, state.quality + state.txInterference * 0.4) * 92 + (Math.random() - 0.5) * 3) : -46;
  el.smeterNeedle.style.transform = `translateX(-50%) rotate(${meterDeg.toFixed(1)}deg)`;
  el.snrReadout.textContent = state.isOn ? `SNR ${state.snr} dB` : 'SNR -- dB';
}

function publishSnapshot() {
  const c = state.carrier;
  const activeData = Boolean(state.isOn && c && state.quality > 0.25 && c.carrierType !== 'none');
  publishRfAudioSnapshot({
    isOn: state.isOn,
    band: state.band,
    freqKhz: getEffFreqKhz(),
    mode: state.mode,
    bfoKhz: state.bfoKhz,
    snr: state.snr,
    quality: state.quality,
    hasDataCarrier: activeData,
    carrierType: activeData ? c.carrierType : 'none',
    signalLabel: state.signalLabel,
    locked: state.locked,
    payloadId: activeData ? c.payloadId : null
  });
}

// --- Eventos ---
el.btnPower.addEventListener('click', () => {
  audio.init();
  state.isOn = !state.isOn;
  savePrefs();
  renderUi();
  publishSnapshot();
});

el.btnBandMw.addEventListener('click', () => {
  audio.init();
  if (state.band === 'MW') return;
  state.band = 'MW';
  state.freqKhz = BANDS.MW.defaultFreq;
  state.vernierKhz = 0;
  buildDialTicks();
  savePrefs();
  renderUi();
  publishSnapshot();
});

el.btnBandSw.addEventListener('click', () => {
  audio.init();
  if (state.band === 'SW') return;
  state.band = 'SW';
  state.freqKhz = BANDS.SW.defaultFreq;
  state.vernierKhz = 0;
  buildDialTicks();
  savePrefs();
  renderUi();
  publishSnapshot();
});

el.btnNb.addEventListener('click', () => {
  audio.init();
  state.nbOn = !state.nbOn;
  savePrefs();
  renderUi();
});

document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    state.mode = btn.dataset.mode;
    savePrefs();
    renderUi();
    publishSnapshot();
  });
});

el.sliderTune.addEventListener('input', (e) => {
  audio.init();
  state.freqKhz = clampFreq(state.band, Number(e.target.value));
  savePrefs();
  renderUi();
});

el.sliderVernier.addEventListener('input', (e) => {
  audio.init();
  state.vernierKhz = Number(e.target.value);
  savePrefs();
  renderUi();
});

document.querySelectorAll('[data-step]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    state.freqKhz = clampFreq(state.band, state.freqKhz + Number(btn.dataset.step));
    savePrefs();
    renderUi();
  });
});

el.dialWindow.addEventListener('pointerdown', (e) => {
  audio.init();
  const move = (ev) => {
    const rect = el.dialWindow.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const b = BANDS[state.band];
    state.freqKhz = clampFreq(state.band, b.min + ratio * (b.max - b.min));
    savePrefs();
    renderUi();
  };
  move(e);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
});

el.sliderBfo.addEventListener('input', (e) => {
  audio.init();
  state.bfoKhz = Number(e.target.value);
  savePrefs();
  renderUi();
});

el.btnBfoZero.addEventListener('click', () => {
  audio.init();
  state.bfoKhz = 0;
  savePrefs();
  renderUi();
});

el.sliderRfGain.addEventListener('input', (e) => {
  audio.init();
  state.rfGain = Number(e.target.value);
  savePrefs();
  renderUi();
});

el.sliderVol.addEventListener('input', (e) => {
  audio.init();
  state.volume = Number(e.target.value);
  savePrefs();
  renderUi();
});

el.btnMute.addEventListener('click', () => {
  audio.init();
  state.muted = !state.muted;
  savePrefs();
  renderUi();
});

let lastPub = 0;
function loop(ts) {
  const nowSec = ts / 1000;
  evaluateSignal(nowSec);
  audio.update(nowSec);
  renderUi();
  if (ts - lastPub >= 450) {
    lastPub = ts;
    publishSnapshot();
  }
  requestAnimationFrame(loop);
}

buildDialTicks();
evaluateSignal(0);
renderUi();
publishSnapshot();
requestAnimationFrame(loop);
