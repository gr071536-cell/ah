// tx-deck/js/tx.js
// Transmissor de bancada / radioamador conectado via shared/bus.js (sem lógica de caso e sem PCM em localStorage).
import {
  publishTxCarrierSnapshot,
  getLatestTapePlayFrame,
  onBusEvent
} from '../../shared/bus.js';

const STORAGE_KEY = 'bancada84_tx_deck_v1';

const BANDS = {
  'AF/LINE': { min: 1,     max: 20,     unit: 'kHz', defaultFreq: 1,     step: 0.1 },
  MW:        { min: 530,   max: 1700,   unit: 'kHz', defaultFreq: 1120,  step: 1 },
  SW:        { min: 3000,  max: 18000,  unit: 'MHz', defaultFreq: 7050,  step: 1 },
  VHF:       { min: 54000, max: 216000, unit: 'MHz', defaultFreq: 98500, step: 25 }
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
  powerState: ['OFF', 'STANDBY', 'TX'].includes(saved.powerState) ? saved.powerState : 'OFF',
  meterMode: ['VU', 'RF', 'SWR'].includes(saved.meterMode) ? saved.meterMode : 'VU',
  band: BANDS[saved.band] ? saved.band : 'SW',
  vfoKhz: Number(saved.vfoKhz) || 7050,
  fineKhz: Number(saved.fineKhz) || 0,
  mode: ['AM', 'FM', 'CW', 'AFSK'].includes(saved.mode) ? saved.mode : 'AM',
  source: ['TONE', 'TAPE', 'PC / DATA', 'KEY'].includes(saved.source) ? saved.source : 'TONE',
  drive: Number.isFinite(Number(saved.drive)) ? Number(saved.drive) : 55,
  powerPct: Number.isFinite(Number(saved.powerPct)) ? Number(saved.powerPct) : 35,
  tune: Number.isFinite(Number(saved.tune)) ? Number(saved.tune) : 50,
  load: Number.isFinite(Number(saved.load)) ? Number(saved.load) : 50,
  muted: Boolean(saved.muted),
  keyDown: false,
  warmupProgress: 0, // 0..1 enquanto aquece em STANDBY/TX
  driftKhz: 0,
  lastTapeFrame: getLatestTapePlayFrame(),
  lastPcPayloadId: null
};

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      powerState: state.powerState,
      meterMode: state.meterMode,
      band: state.band,
      vfoKhz: state.vfoKhz,
      fineKhz: state.fineKhz,
      mode: state.mode,
      source: state.source,
      drive: state.drive,
      powerPct: state.powerPct,
      tune: state.tune,
      load: state.load,
      muted: state.muted
    }));
  } catch {}
}

onBusEvent((msg) => {
  if (msg?.type === 'tape_play_frame' && msg.payload) state.lastTapeFrame = msg.payload;
  if (msg?.type === 'tx_queue_payload' && msg.payload?.payloadId) {
    state.lastPcPayloadId = String(msg.payload.payloadId);
  }
});

// --- Web Audio sidetone leve ---
const audio = {
  ctx: null,
  osc: null,
  gain: null,
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.osc = this.ctx.createOscillator();
    this.osc.type = 'sine';
    this.osc.frequency.value = 720;
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0;
    this.osc.connect(this.gain);
    this.gain.connect(this.ctx.destination);
    this.osc.start();
  },
  update(nowSec) {
    if (!this.ctx || !this.gain) return;
    const t = this.ctx.currentTime;
    if (state.muted || state.powerState !== 'TX') {
      this.gain.gain.setTargetAtTime(0, t, 0.02);
      return;
    }
    if (state.mode === 'CW' || state.source === 'KEY') {
      this.osc.type = 'sine';
      this.osc.frequency.setTargetAtTime(740, t, 0.008);
      this.gain.gain.setTargetAtTime(state.keyDown ? 0.08 : 0, t, 0.008);
    } else if (state.mode === 'AFSK') {
      const bit = Math.sin(nowSec * 22) > 0;
      this.osc.type = 'square';
      this.osc.frequency.setTargetAtTime(bit ? 2125 : 2295, t, 0.008);
      this.gain.gain.setTargetAtTime(0.025, t, 0.015);
    } else if (state.source === 'TONE') {
      this.osc.type = state.drive > 70 ? 'sawtooth' : 'sine';
      this.osc.frequency.setTargetAtTime(1000, t, 0.02);
      this.gain.gain.setTargetAtTime(0.025, t, 0.02);
    } else {
      this.gain.gain.setTargetAtTime(0, t, 0.03);
    }
  }
};

// --- DOM refs ---
const el = {
  shell: document.getElementById('tx-shell'),
  onairLed: document.getElementById('onair-led'),
  warmBadge: document.getElementById('warm-badge'),
  clipBadge: document.getElementById('clip-badge'),
  onairBadge: document.getElementById('onair-badge'),
  meterNeedle: document.getElementById('meter-needle'),
  meterVal: document.getElementById('meter-val'),
  mLbl1: document.getElementById('m-lbl-1'),
  mLbl2: document.getElementById('m-lbl-2'),
  mLbl3: document.getElementById('m-lbl-3'),
  mLbl4: document.getElementById('m-lbl-4'),
  bandTag: document.getElementById('band-tag'),
  modeTag: document.getElementById('mode-tag'),
  swrTag: document.getElementById('swr-tag'),
  leakTag: document.getElementById('leak-tag'),
  vfoDisplay: document.getElementById('vfo-display'),
  vfoUnit: document.getElementById('vfo-unit'),
  pwrReadout: document.getElementById('pwr-readout'),
  srcReadout: document.getElementById('src-readout'),
  vfoRange: document.getElementById('vfo-range'),
  sliderVfo: document.getElementById('slider-vfo'),
  sliderFine: document.getElementById('slider-fine'),
  fineReadout: document.getElementById('fine-readout'),
  selInput: document.getElementById('sel-input'),
  inputMeta: document.getElementById('input-meta'),
  btnCwKey: document.getElementById('btn-cw-key'),
  sliderDrive: document.getElementById('slider-drive'),
  driveReadout: document.getElementById('drive-readout'),
  sliderPower: document.getElementById('slider-power'),
  rfpwrReadout: document.getElementById('rfpwr-readout'),
  sliderTune: document.getElementById('slider-tune'),
  tuneReadout: document.getElementById('tune-readout'),
  sliderLoad: document.getElementById('slider-load'),
  loadReadout: document.getElementById('load-readout'),
  btnMute: document.getElementById('btn-mute')
};

function getOutputPowerWatts() {
  // Curva não-linear de 0.05 W (50 mW) até 100 W
  if (state.powerPct <= 0) return 0;
  return Number((0.05 + Math.pow(state.powerPct / 100, 2.2) * 99.95).toFixed(2));
}

function calcSwr() {
  // TUNE e LOAD variam o ponto ideal suavemente conforme a banda
  const idealTune = state.band === 'VHF' ? 68 : (state.band === 'MW' ? 36 : (state.band === 'AF/LINE' ? 50 : 52));
  const idealLoad = state.band === 'VHF' ? 42 : (state.band === 'MW' ? 62 : (state.band === 'AF/LINE' ? 50 : 48));
  const err = Math.hypot(state.tune - idealTune, state.load - idealLoad);
  return Number(Math.max(1.0, Math.min(9.9, 1.0 + err * 0.085)).toFixed(2));
}

function getEffectiveFreqKhz() {
  return Number((state.vfoKhz + state.fineKhz + state.driftKhz).toFixed(2));
}

function getActivePayloadId() {
  if (state.source === 'TAPE') return state.lastTapeFrame?.payloadId || null;
  if (state.source === 'PC / DATA') return state.lastPcPayloadId || 'PC_DATA_STREAM';
  if (state.source === 'KEY') return 'CW_MANUAL';
  return 'TX_TONE_1K';
}

function syncBandSlider() {
  const b = BANDS[state.band];
  el.sliderVfo.min = String(b.min);
  el.sliderVfo.max = String(b.max);
  el.sliderVfo.step = String(b.step);
  state.vfoKhz = Math.max(b.min, Math.min(b.max, state.vfoKhz));
  el.sliderVfo.value = String(state.vfoKhz);
  el.vfoRange.textContent = b.unit === 'MHz'
    ? `${(b.min / 1000).toFixed(1)} – ${(b.max / 1000).toFixed(1)} MHz`
    : `${b.min} – ${b.max} kHz`;
}

function renderUi(nowSec) {
  const isOff = state.powerState === 'OFF';
  const isStby = state.powerState === 'STANDBY';
  const isTx = state.powerState === 'TX';
  const swr = calcSwr();
  const watts = getOutputPowerWatts();
  const clipping = !isOff && state.drive > 70;
  const effFreq = getEffectiveFreqKhz();
  const b = BANDS[state.band];

  el.shell.classList.toggle('is-off', isOff);
  el.onairLed.className = `led red${isTx ? ' is-live' : (isStby ? ' is-standby' : '')}`;
  el.onairBadge.className = `badge onair${isTx ? ' is-live' : ''}`;

  if (isOff) {
    el.warmBadge.textContent = 'OFF';
    el.warmBadge.className = 'badge muted';
  } else if (state.warmupProgress < 0.99) {
    el.warmBadge.textContent = `AQUEC. ${Math.round(state.warmupProgress * 100)}%`;
    el.warmBadge.className = 'badge';
  } else {
    el.warmBadge.textContent = isTx ? 'VFO LOCK' : 'STANDBY OK';
    el.warmBadge.className = 'badge ok';
  }

  el.clipBadge.textContent = clipping ? 'CLIP / HARM!' : 'MOD: OK';
  el.clipBadge.className = `badge${clipping ? ' warn' : ' muted'}`;

  el.bandTag.textContent = state.band;
  el.modeTag.textContent = state.mode;
  el.swrTag.textContent = `SWR ${swr.toFixed(1)}:1`;
  el.swrTag.className = `tag${swr > 2.8 ? ' warn' : ''}`;
  el.leakTag.textContent = watts >= 45 ? 'VAZA VIZ.' : (watts >= 10 ? 'MÉDIO' : 'BAIXO');
  el.leakTag.className = `tag${watts >= 45 ? ' warn' : ' muted'}`;

  if (isOff) {
    el.vfoDisplay.textContent = b.unit === 'MHz' ? '--.---' : '----';
  } else {
    el.vfoDisplay.textContent = b.unit === 'MHz'
      ? (effFreq / 1000).toFixed(3)
      : effFreq.toFixed(state.band === 'AF/LINE' ? 1 : 0);
  }
  el.vfoUnit.textContent = b.unit;

  const pwrLabel = watts < 1 ? `${Math.round(watts * 1000)} mW` : `${watts.toFixed(1)} W`;
  el.pwrReadout.textContent = pwrLabel;
  el.rfpwrReadout.textContent = pwrLabel;
  el.srcReadout.textContent = state.source;
  el.fineReadout.textContent = `${state.fineKhz >= 0 ? '+' : ''}${state.fineKhz.toFixed(1)} kHz`;
  el.driveReadout.textContent = `${state.drive}%`;
  el.tuneReadout.textContent = String(state.tune);
  el.loadReadout.textContent = String(state.load);
  el.btnMute.textContent = state.muted ? 'SOM: MUDO' : 'SOM: ON';
  el.btnCwKey.classList.toggle('is-down', state.keyDown);
  el.selInput.value = state.source;

  if (state.source === 'TAPE') {
    const tf = state.lastTapeFrame;
    el.inputMeta.textContent = tf?.tapeId ? `${tf.tapeLabel || tf.tapeId} (${tf.mode})` : 'Aguardando tape-deck';
  } else if (state.source === 'PC / DATA') {
    el.inputMeta.textContent = state.lastPcPayloadId ? `Payload: ${state.lastPcPayloadId}` : 'Pronto p/ fila de dados';
  } else if (state.source === 'KEY') {
    el.inputMeta.textContent = 'Manipulador CW (SPACE)';
  } else {
    el.inputMeta.textContent = 'Sinal interno 1 kHz';
  }

  document.querySelectorAll('[data-state]').forEach((btn) => btn.classList.toggle('active', btn.dataset.state === state.powerState));
  document.querySelectorAll('[data-band]').forEach((btn) => btn.classList.toggle('active', btn.dataset.band === state.band));
  document.querySelectorAll('[data-mode]').forEach((btn) => btn.classList.toggle('active', btn.dataset.mode === state.mode));
  document.querySelectorAll('[data-meter]').forEach((btn) => btn.classList.toggle('active', btn.dataset.meter === state.meterMode));

  // Medidor analógico chaveável (VU/MOD | RF OUT | SWR)
  let ratio = 0;
  if (state.meterMode === 'VU') {
    el.mLbl1.textContent = '-20'; el.mLbl2.textContent = '0'; el.mLbl3.textContent = '+3'; el.mLbl4.textContent = 'PK';
    const modActive = !isOff && (state.mode !== 'CW' && state.source !== 'KEY' ? true : state.keyDown);
    ratio = modActive ? Math.min(1, (state.drive / 95) * (0.78 + 0.22 * Math.sin(nowSec * 14))) : 0;
    el.meterVal.textContent = isOff ? '--' : `${state.drive}%`;
  } else if (state.meterMode === 'RF') {
    el.mLbl1.textContent = '0'; el.mLbl2.textContent = '25'; el.mLbl3.textContent = '75'; el.mLbl4.textContent = '100W';
    ratio = isTx ? Math.min(1, (watts / 100) * (state.mode === 'CW' && !state.keyDown ? 0 : 1)) : 0;
    el.meterVal.textContent = isTx ? pwrLabel : '0 W';
  } else {
    el.mLbl1.textContent = '1:1'; el.mLbl2.textContent = '2:1'; el.mLbl3.textContent = '4:1'; el.mLbl4.textContent = 'HI';
    ratio = isOff ? 0 : Math.min(1, (swr - 1.0) / 5.0);
    el.meterVal.textContent = isOff ? '--' : `${swr.toFixed(1)}:1`;
  }

  const deg = -48 + ratio * 96;
  el.meterNeedle.style.transform = `translateX(-50%) rotate(${deg.toFixed(1)}deg)`;
}

function emitTxSnapshot() {
  const isTx = state.powerState === 'TX';
  const cwSilent = (state.mode === 'CW' || state.source === 'KEY') && !state.keyDown;
  const watts = getOutputPowerWatts();
  const payloadId = getActivePayloadId();
  publishTxCarrierSnapshot({
    band: state.band,
    freqKhz: getEffectiveFreqKhz(),
    mode: state.mode,
    power: isTx && !cwSilent ? watts : 0,
    swr: calcSwr(),
    clipping: isTx && state.drive > 70,
    hasDataCarrier: Boolean(isTx && !cwSilent && (state.mode === 'AFSK' || state.mode === 'CW' || state.source === 'TAPE' || state.source === 'PC / DATA')),
    source: state.source,
    payloadId: isTx ? payloadId : null,
    onAir: isTx,
    state: state.powerState
  });
}

// --- Eventos ---
document.querySelectorAll('[data-state]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    const prev = state.powerState;
    state.powerState = btn.dataset.state;
    if (prev === 'OFF' && state.powerState !== 'OFF') {
      state.warmupProgress = 0;
    } else if (state.powerState === 'OFF') {
      state.warmupProgress = 0;
      state.driftKhz = 0;
    }
    savePrefs();
    renderUi(performance.now() / 1000);
    emitTxSnapshot();
  });
});

document.querySelectorAll('[data-band]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    state.band = btn.dataset.band;
    state.vfoKhz = BANDS[state.band].defaultFreq;
    syncBandSlider();
    savePrefs();
    emitTxSnapshot();
  });
});

document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    state.mode = btn.dataset.mode;
    savePrefs();
    emitTxSnapshot();
  });
});

document.querySelectorAll('[data-meter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.meterMode = btn.dataset.meter;
    savePrefs();
  });
});

el.sliderVfo.addEventListener('input', (e) => { audio.init(); state.vfoKhz = Number(e.target.value); savePrefs(); });
el.sliderFine.addEventListener('input', (e) => { audio.init(); state.fineKhz = Number(e.target.value); savePrefs(); });
el.selInput.addEventListener('change', (e) => { state.source = e.target.value; savePrefs(); emitTxSnapshot(); });
el.sliderDrive.addEventListener('input', (e) => { state.drive = Number(e.target.value); savePrefs(); });
el.sliderPower.addEventListener('input', (e) => { state.powerPct = Number(e.target.value); savePrefs(); });
el.sliderTune.addEventListener('input', (e) => { state.tune = Number(e.target.value); savePrefs(); });
el.sliderLoad.addEventListener('input', (e) => { state.load = Number(e.target.value); savePrefs(); });
el.btnMute.addEventListener('click', () => { audio.init(); state.muted = !state.muted; savePrefs(); });

// Manipulador CW (botão e tecla SPACE)
const setKeyDown = (down) => {
  if (state.keyDown === down) return;
  audio.init();
  state.keyDown = down;
  emitTxSnapshot();
};
el.btnCwKey.addEventListener('pointerdown', (e) => { e.preventDefault(); setKeyDown(true); });
window.addEventListener('pointerup', () => setKeyDown(false));
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    setKeyDown(true);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') setKeyDown(false);
});

// --- Loop ---
let lastTs = 0;
let lastPub = 0;
function loop(ts) {
  const dt = Math.min(0.1, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  const nowSec = ts / 1000;

  if (state.powerState !== 'OFF') {
    state.warmupProgress = Math.min(1, state.warmupProgress + dt / 4.5);
    state.driftKhz = (1 - state.warmupProgress) * Math.sin(nowSec * 3.1) * (state.band === 'AF/LINE' ? 0.2 : 1.8);
  } else {
    state.driftKhz = 0;
  }

  audio.update(nowSec);
  renderUi(nowSec);

  if (ts - lastPub >= 450) {
    lastPub = ts;
    emitTxSnapshot();
  }
  requestAnimationFrame(loop);
}

syncBandSlider();
renderUi(0);
emitTxSnapshot();
requestAnimationFrame(loop);
