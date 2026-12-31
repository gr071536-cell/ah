// bancada-84/tv-sim/js/main.js
import { hashString, mulberry32 } from './rng.js';
import { STATIONS, SIGNAL_LINKS, SECRET_STATIONS, LOG_KEY, BLOCK_DURATION_SEC } from './stations.js';
import { getBlockIndexAndRemaining, buildProgramForStation } from './schedule.js';
import { createTvAudio } from './audio.js';
import { createTvRenderer } from './renderer.js';
import { attachQuasriumBus } from './bus-bridge.js';
import { tickClock, emitBusEvent, onBusEvent, publishTvAudioSnapshot } from '../../shared/bus.js';
import { loadCase01State, CASE01_HIDDEN_ANOMALIES } from '../../shared/case01.js';

const ANOMALY_PATTERN = '10110010111001001011010011010';

const stations = [...STATIONS];

const state = {
  isOn: false,
  powerAnim: 0,
  coarseFreq: 55.25,
  fineTune: 0.0,
  freq: 55.25,
  afc: false,
  antAngle: 20,
  manualMultipath: 0,
  ghostLevel: 0,
  hHold: 0,
  vHold: 0,
  convergence: 0,
  brightness: 100,
  contrast: 108,
  color: 112,
  dotCrawl: true,
  bloom: true,
  whineLevel: 22,
  volume: 45,
  muted: false,
  extMode: 'off',
  time: 0,
  vRoll: 0,
  snrDb: 0,
  signalQuality: 0,
  detune: 99,
  dominant: null,
  sstvRow: 0,
  blockOffset: 0,
  lastBlockKey: '',
  currentProgram: null,
  lockProgress: 0,
  lockTargetId: null,
  anomaly: {
    active: false,
    completed: Boolean(loadCase01State().completed),
    targetChannel: 4,
    targetFreqMhz: 67.25,
    targetAzimuthDeg: 215,
    echoAlign: 0,
    pulseLevel: 0,
    pulseBit: 0,
    alignedEmitted: false
  },
  hiddenAnomaly: {
    def: null,
    angleAlign: 0,
    holdAlign: 0,
    locked: false,
    visiblePhase: false,
    phaseTimer: 0,
    msgEmitted: false
  },
  discovered: loadDiscoveries()
};

const txState = {
  isLive: false,
  source: 'text',
  mod: 'am_vsb',
  freq: 98.50,
  powerW: 40,
  angle: 180,
  impedance: 50,
  harmonicFilter: true,
  text: 'TX PIRATA // TESTE VHF',
  mediaType: null,
  mediaUrl: null
};

function loadDiscoveries() {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveDiscoveries() {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(state.discovered));
  } catch { /* ignore storage errors */ }
}

// DOM refs
const crtCanvas = document.getElementById('crtCanvas');
const specCanvas = document.getElementById('spectrumCanvas');
const crtHousing = document.getElementById('crtHousing');
const crtGlow = document.getElementById('crtGlow');
const powerLed = document.getElementById('powerLed');
const powerLabel = document.getElementById('powerLabel');
const btnPower = document.getElementById('btnPower');
const btnPowerText = document.getElementById('btnPowerText');
const btnAfc = document.getElementById('btnAfc');
const panelFreqDisplay = document.getElementById('panelFreqDisplay');
const panelFineDisplay = document.getElementById('panelFineDisplay');
const panelAntDisplay = document.getElementById('panelAntDisplay');
const hudSnr = document.getElementById('hudSnr');
const hudGhost = document.getElementById('hudGhost');
const hudSync = document.getElementById('hudSync');
const osdChannel = document.getElementById('osdChannel');
const osdChNum = document.getElementById('osdChNum');
const osdFreq = document.getElementById('osdFreq');
const osdStatus = document.getElementById('osdStatus');
const osdVolume = document.getElementById('osdVolume');
const osdVolumeNum = document.getElementById('osdVolumeNum');
const osdVolumeBar = document.getElementById('osdVolumeBar');
const compassNeedle = document.getElementById('compassNeedle');

const progTitle = document.getElementById('progTitle');
const progTimer = document.getElementById('progTimer');
const progLockBarWrap = document.getElementById('progLockBarWrap');
const progLockBar = document.getElementById('progLockBar');
const btnNextBlock = document.getElementById('btnNextBlock');
const logCounter = document.getElementById('logCounter');
const logGrid = document.getElementById('logGrid');
const btnClearLog = document.getElementById('btnClearLog');

const sliderCoarse = document.getElementById('sliderCoarse');
const sliderFine = document.getElementById('sliderFine');
const sliderAnt = document.getElementById('sliderAnt');
const sliderMultipath = document.getElementById('sliderMultipath');
const sliderHHold = document.getElementById('sliderHHold');
const sliderVHold = document.getElementById('sliderVHold');
const sliderConvergence = document.getElementById('sliderConvergence');
const sliderBrightness = document.getElementById('sliderBrightness');
const sliderContrast = document.getElementById('sliderContrast');
const sliderWhine = document.getElementById('sliderWhine');
const chkDotCrawl = document.getElementById('chkDotCrawl');
const chkBloom = document.getElementById('chkBloom');

const valCoarse = document.getElementById('valCoarse');
const valFine = document.getElementById('valFine');
const valAnt = document.getElementById('valAnt');
const valMultipath = document.getElementById('valMultipath');
const valHold = document.getElementById('valHold');
const valConvergence = document.getElementById('valConvergence');
const valBrightness = document.getElementById('valBrightness');
const valContrast = document.getElementById('valContrast');
const valWhine = document.getElementById('valWhine');

const txLed = document.getElementById('txLed');
const btnTxOnAir = document.getElementById('btnTxOnAir');
const btnTxTuneToRx = document.getElementById('btnTxTuneToRx');
const txSourceSelect = document.getElementById('txSourceSelect');
const txTextInput = document.getElementById('txTextInput');
const txFileWrap = document.getElementById('txFileWrap');
const txFileInput = document.getElementById('txFileInput');
const txModSelect = document.getElementById('txModSelect');
const sliderTxFreq = document.getElementById('sliderTxFreq');
const sliderTxPower = document.getElementById('sliderTxPower');
const sliderTxAngle = document.getElementById('sliderTxAngle');
const sliderTxImpedance = document.getElementById('sliderTxImpedance');
const chkTxHarmonicFilter = document.getElementById('chkTxHarmonicFilter');
const valTxFreq = document.getElementById('valTxFreq');
const valTxPower = document.getElementById('valTxPower');
const valTxAngle = document.getElementById('valTxAngle');
const valTxImpedance = document.getElementById('valTxImpedance');
const txMeterFwd = document.getElementById('txMeterFwd');
const txMeterRef = document.getElementById('txMeterRef');
const txMeterSwr = document.getElementById('txMeterSwr');

const media = {
  extVideo: document.getElementById('extVideo'),
  extImage: document.getElementById('extImage'),
  userMediaAudio: document.getElementById('userMediaAudio'),
  userMediaVideo: document.getElementById('userMediaVideo'),
  userMediaImage: document.getElementById('userMediaImage'),
  txMediaVideo: document.getElementById('txMediaVideo'),
  txMediaImage: document.getElementById('txMediaImage')
};
const extFileInput = document.getElementById('extFileInput');
const extFolderInput = document.getElementById('extFolderInput');

let activeStream = null;
let userObjectUrls = [];
let osdChTimer = null, osdVolTimer = null, osdStTimer = null;

const tvAudio = createTvAudio(state, txState);

function angleDiffDeg(a, b) {
  let d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function stationStrength(st, freq) {
  if (st.hidden) return 0;
  const diff = Math.abs(freq - st.freq);
  if (diff > st.bw) return 0;
  let spectral = Math.max(0, 1 - diff / st.bw);
  spectral = spectral * spectral * (3 - 2 * spectral);
  const ad = angleDiffDeg(state.antAngle, st.angle);
  let dirGain = 0.22 + 0.78 * Math.pow(Math.cos((ad * Math.PI) / 180) * 0.5 + 0.5, 1.8);
  // Durante a anomalia no CH 04, o eco lateral em 215° mantém a portadora forte e em sincronismo
  if (st.id === 'ch4' && state.anomaly.active) {
    const echoAd = angleDiffDeg(state.antAngle, state.anomaly.targetAzimuthDeg);
    const echoGain = 0.22 + 0.78 * Math.pow(Math.cos((echoAd * Math.PI) / 180) * 0.5 + 0.5, 1.8);
    dirGain = Math.max(dirGain, echoGain * 0.96);
  }
  const fade = 1 - st.fading * (0.5 + 0.5 * Math.sin(state.time * 0.45 + st.freq));
  return st.power * spectral * dirGain * fade;
}

const tvRenderer = createTvRenderer({
  crtCanvas,
  specCanvas,
  state,
  txState,
  stations,
  signalLinks: SIGNAL_LINKS,
  secretStations: SECRET_STATIONS,
  stationStrength,
  media,
  playPongBlip: tvAudio.playPongBlip
});

const bus = attachQuasriumBus(stations, {
  onRfPacket(pkt) {
    if (state.isOn) {
      showOsdStatus(`RF RX: ${Number(pkt.freq).toFixed(2)} MHz`);
    }
  },
  onRemoteTune(pkt) {
    applyHardwareInput({
      coarse: typeof pkt.freq === 'number' ? pkt.freq : undefined,
      fine: typeof pkt.fine === 'number' ? pkt.fine : undefined,
      ant: typeof pkt.angle === 'number' ? pkt.angle : undefined
    });
  }
});

onBusEvent((msg) => {
  if (msg?.type === 'case01_completed') {
    state.anomaly.completed = true;
    state.anomaly.active = false;
    state.hiddenAnomaly.def = null;
    state.hiddenAnomaly.locked = false;
    state.hiddenAnomaly.visiblePhase = false;
    if (state.isOn) showOsdStatus('SINAL ANOMALO ENCERRADO');
  }
});

function syncTunerUi() {
  sliderCoarse.value = state.coarseFreq.toFixed(2);
  sliderFine.value = state.fineTune.toFixed(2);
  sliderAnt.value = state.antAngle;
  valCoarse.textContent = `${state.coarseFreq.toFixed(2)} MHz`;
  valFine.textContent = `${state.fineTune >= 0 ? '+' : ''}${state.fineTune.toFixed(2)} MHz`;
  panelFreqDisplay.textContent = state.isOn ? `${state.freq.toFixed(2)} MHz` : '---.-- MHz';
  panelFineDisplay.textContent = `${state.fineTune >= 0 ? '+' : ''}${state.fineTune.toFixed(2)}`;
  panelAntDisplay.textContent = `${state.antAngle}°`;
  valAnt.textContent = `${state.antAngle}°`;
  compassNeedle.style.transform = `translate(-50%, -100%) rotate(${state.antAngle}deg)`;
}

function showOsdChannel() {
  if (!state.isOn) return;
  const st = state.dominant;
  osdChNum.textContent = state.extMode !== 'off'
    ? 'AV / CVBS'
    : (state.signalQuality > 0.25 && st
      ? (st.secret && !state.discovered.includes(st.id) ? 'SINAL ???' : st.label)
      : 'VHF');
  osdFreq.textContent = state.extMode !== 'off' ? state.extMode.toUpperCase() : `${state.freq.toFixed(2)} MHz`;
  osdChannel.style.opacity = '1';
  clearTimeout(osdChTimer);
  osdChTimer = setTimeout(() => { osdChannel.style.opacity = '0'; }, 2500);
}

function showOsdStatus(txt) {
  if (!state.isOn) return;
  osdStatus.textContent = txt;
  osdStatus.style.opacity = '1';
  clearTimeout(osdStTimer);
  osdStTimer = setTimeout(() => { if (!state.muted) osdStatus.style.opacity = '0'; }, 2600);
}

function showOsdVolume() {
  if (!state.isOn) return;
  osdVolumeNum.textContent = state.muted ? 'MUDO' : state.volume;
  osdVolumeBar.style.width = state.muted ? '0%' : `${state.volume}%`;
  osdVolume.style.opacity = '1';
  clearTimeout(osdVolTimer);
  osdVolTimer = setTimeout(() => { osdVolume.style.opacity = '0'; }, 2000);
}

function applyHardwareInput({ coarse, fine, ant, vol } = {}) {
  let changedFreq = false;
  if (typeof coarse === 'number' && !Number.isNaN(coarse)) {
    state.extMode = 'off';
    state.coarseFreq = Math.max(54, Math.min(216, coarse));
    changedFreq = true;
  }
  if (typeof fine === 'number' && !Number.isNaN(fine)) {
    state.extMode = 'off';
    state.fineTune = Math.max(-1, Math.min(1, fine));
    changedFreq = true;
  }
  if (typeof ant === 'number' && !Number.isNaN(ant)) {
    state.antAngle = ((Math.round(ant) % 360) + 360) % 360;
  }
  if (typeof vol === 'number' && !Number.isNaN(vol)) {
    state.volume = Math.max(0, Math.min(100, Math.round(vol)));
    state.muted = false;
    showOsdVolume();
  }
  // Atualiza sintonia e canal dominante ANTES do OSD para evitar nome trocado/misturado
  if (changedFreq || typeof ant === 'number') {
    state.freq = Math.max(54.0, Math.min(216.0, state.coarseFreq + state.fineTune));
    if (state.isOn) evaluateTuner(0, true);
  }
  syncTunerUi();
  if (changedFreq) showOsdChannel();
}
window.applyHardwareInput = applyHardwareInput;

function togglePower() {
  tvAudio.init();
  state.isOn = !state.isOn;
  if (!state.isOn) {
    tvAudio.cutImmediately();
    media.userMediaAudio.pause();
    media.userMediaVideo.pause();
  }
  bus.notifyPower(state.isOn);
  if (!state.isOn) {
    publishTvAudioSnapshot({ isOn: false, channel: null, freqMhz: 0, snr: 0, quality: 0, hasDataCarrier: false, payloadId: null });
  }
  tvAudio.playClick(state.isOn ? 190 : 105, 0.08);
  powerLed.classList.toggle('is-on', state.isOn);
  powerLabel.textContent = state.isOn ? 'Ligada' : 'Standby';
  btnPower.classList.toggle('is-on', state.isOn);
  btnPowerText.textContent = state.isOn ? 'Desligar TV' : 'Ligar TV';
  crtGlow.style.opacity = state.isOn ? '0.72' : '0';
  if (state.isOn) showOsdChannel();
  else { osdChannel.style.opacity = '0'; osdVolume.style.opacity = '0'; osdStatus.style.opacity = '0'; }
  syncTunerUi();
}

function toggleMute() {
  tvAudio.init();
  if (!state.isOn) return;
  state.muted = !state.muted;
  showOsdVolume();
  if (state.muted) { osdStatus.textContent = 'MUDO'; osdStatus.style.opacity = '1'; }
  else osdStatus.style.opacity = '0';
}
function stepAntenna(deltaDeg) {
  tvAudio.init();
  const nextAngle = (((state.antAngle ?? 20) + deltaDeg) % 360 + 360) % 360;
  applyHardwareInput({ ant: nextAngle });
}

function tuneStep(delta) {
  tvAudio.init();
  applyHardwareInput({ coarse: state.coarseFreq + delta });
}

function syncTxStation() {
  for (let i = stations.length - 1; i >= 0; i--) {
    if (stations[i].id === 'tx_user' || stations[i].id === 'tx_harmonic') {
      stations.splice(i, 1);
    }
  }

  const z = txState.impedance;
  const swr = z >= 50 ? z / 50 : 50 / z;
  const gamma = (swr - 1) / (swr + 1);
  const fwdW = txState.isLive ? txState.powerW : 0;
  const refW = txState.isLive ? txState.powerW * gamma * gamma : 0;
  const effectiveW = Math.max(0, fwdW - refW);

  txMeterFwd.textContent = `${fwdW.toFixed(0)} W`;
  txMeterRef.textContent = `${refW.toFixed(1)} W`;
  txMeterSwr.textContent = `${swr.toFixed(1)}:1`;
  txMeterSwr.className = swr > 2.5 ? 'text-rose-400' : (swr > 1.6 ? 'text-amber-400' : 'text-cyan-400');

  if (!txState.isLive) return;

  const bwMap = { am_vsb: 3.0, fm: 1.8, fsk: 1.4, cw: 1.0 };
  const normPower = Math.max(0.25, Math.min(1.0, effectiveW / 80));

  stations.push({
    id: 'tx_user',
    label: 'TX-LOCAL ON AIR',
    category: txState.mod.toUpperCase(),
    freq: txState.freq,
    bw: bwMap[txState.mod] || 2.4,
    power: normPower,
    angle: txState.angle,
    fading: 0.02,
    secret: false,
    hasSchedule: false,
    ambient: 'rgba(239,68,68,0.18)'
  });

  const harmFreq = txState.freq * 2;
  if (!txState.harmonicFilter && harmFreq >= 54 && harmFreq <= 216) {
    stations.push({
      id: 'tx_harmonic',
      label: 'TX HARM (2f)',
      category: 'ESPÚRIO RF',
      freq: harmFreq,
      bw: 1.8,
      power: normPower * 0.45,
      angle: txState.angle,
      fading: 0.08,
      secret: false,
      hasSchedule: false,
      ambient: 'rgba(251,146,60,0.14)'
    });
  }
}

function updateAnomalyState(dt = 0) {
  const snap = tickClock();
  state.anomaly.targetChannel = snap.targetChannel ?? 4;
  state.anomaly.targetFreqMhz = snap.targetFreqMhz ?? 67.25;
  state.anomaly.targetAzimuthDeg = snap.targetAzimuthDeg ?? 215;

  const wasActive = state.anomaly.active;
  const completed = state.anomaly.completed || Boolean(loadCase01State().completed);
  state.anomaly.completed = completed;
  state.anomaly.active = !completed && Boolean(snap.anomalyActive);

  if (!state.anomaly.active) {
    state.anomaly.echoAlign = 0;
    state.anomaly.pulseBit = 0;
    state.anomaly.pulseLevel = 0;
    if (wasActive) state.anomaly.alignedEmitted = false;
  } else {
    const echoDiff = angleDiffDeg(state.antAngle, state.anomaly.targetAzimuthDeg);
    state.anomaly.echoAlign = Math.max(0, 1 - echoDiff / 45);
    const bit = ANOMALY_PATTERN[Math.floor(state.time * 14) % ANOMALY_PATTERN.length] === '1' ? 1 : 0;
    state.anomaly.pulseBit = bit;
    state.anomaly.pulseLevel = bit ? (0.45 + 0.55 * state.anomaly.echoAlign) : 0;
  }

  // Anomalias ocultas fora do Canal 4 (não aparecem no espectro nem em CH+/CH-)
  const ha = state.hiddenAnomaly;
  if (completed || state.extMode !== 'off') {
    ha.def = null;
    ha.locked = false;
    ha.visiblePhase = false;
    ha.phaseTimer = 0;
    return;
  }

  const mins = snap.minutesOfDay;
  const matched = CASE01_HIDDEN_ANOMALIES.find((a) => (
    mins >= a.startMin &&
    mins <= a.endMin &&
    Math.abs(state.freq - a.freq) <= a.bw
  )) || null;

  if (!matched) {
    ha.def = null;
    ha.angleAlign = 0;
    ha.holdAlign = 0;
    ha.locked = false;
    ha.visiblePhase = false;
    ha.phaseTimer = 0;
    return;
  }

  if (ha.def?.id !== matched.id) {
    ha.phaseTimer = 0;
    ha.msgEmitted = false;
  }
  ha.def = matched;

  const angleDiff = angleDiffDeg(state.antAngle, matched.angle);
  const hDiff = Math.abs(state.hHold - matched.targetHHold);
  const vDiff = Math.abs(state.vHold - matched.targetVHold);
  ha.angleAlign = Math.max(0, 1 - angleDiff / 40);
  ha.holdAlign = Math.min(Math.max(0, 1 - hDiff / 12), Math.max(0, 1 - vDiff / 12));

  const isLocked = Math.abs(state.freq - matched.freq) <= 0.8 && angleDiff <= 18 && hDiff <= 5 && vDiff <= 5;
  ha.locked = isLocked;

  if (isLocked) {
    ha.phaseTimer += Math.max(0, dt);
    // Aparece nitidamente por 5.5s e depois desaparece na estática por 4s (ciclo)
    const cycle = ha.phaseTimer % 9.5;
    ha.visiblePhase = cycle < 5.5;
    if (matched.isPrimary && ha.visiblePhase && !ha.msgEmitted) {
      ha.msgEmitted = true;
      emitBusEvent('anomaly_locked', {
        isHiddenMsg: true,
        freq: matched.freq,
        azimuth: matched.angle,
        message: matched.lines[0]
      }, 'QUASRIUM_TV');
    }
  } else {
    ha.phaseTimer = 0;
    ha.visiblePhase = false;
  }
}

function evaluateTuner(dt, skipAfc = false) {
  state.freq = Math.max(54.0, Math.min(216.0, state.coarseFreq + state.fineTune));
  updateAnomalyState(dt);

  if (state.extMode !== 'off') {
    state.signalQuality = 1;
    state.snrDb = 48;
    state.detune = 0;
    state.ghostLevel = state.manualMultipath;
    state.dominant = null;
    progLockBarWrap.classList.add('hidden');
    progLockBarWrap.classList.remove('flex');
    return;
  }

  let best = null, bestStr = 0, totalInt = 0;
  for (const st of stations) {
    if (st.hidden) continue;
    const s = stationStrength(st, state.freq);
    if (s > bestStr) {
      totalInt += bestStr;
      bestStr = s;
      best = st;
    } else {
      totalInt += s;
    }
  }

  if (!skipAfc && state.afc && best && Math.abs(state.freq - best.freq) < 1.1) {
    state.coarseFreq += (best.freq - state.freq) * 0.08;
    state.fineTune *= 0.92;
    sliderCoarse.value = state.coarseFreq.toFixed(2);
    sliderFine.value = state.fineTune.toFixed(2);
  }

  state.dominant = best;
  state.detune = best ? Math.abs(state.freq - best.freq) : 99;

  const antGhost = best ? (angleDiffDeg(state.antAngle, best.angle) / 180) * 65 : 0;
  const anomalyGhost = (best?.id === 'ch4' && state.anomaly.active)
    ? Math.round(14 + (1 - state.anomaly.echoAlign) * 18)
    : 0;
  state.ghostLevel = Math.min(100, Math.round(Math.max(antGhost, anomalyGhost) + state.manualMultipath));

  const coChannelPenalty = totalInt * 0.48;
  state.signalQuality = Math.max(0, Math.min(1, bestStr - coChannelPenalty * 0.35));
  state.snrDb = Math.round(4 + state.signalQuality * 40);

  if (best?.id === 'ch4' && state.anomaly.active && state.anomaly.echoAlign >= 0.72 && state.signalQuality >= 0.45 && !state.anomaly.alignedEmitted) {
    state.anomaly.alignedEmitted = true;
    showOsdStatus(`ECO LATERAL // AZM ${state.anomaly.targetAzimuthDeg}°`);
    emitBusEvent('anomaly_locked', {
      channel: 4,
      freq: state.anomaly.targetFreqMhz,
      azimuth: state.anomaly.targetAzimuthDeg
    }, 'QUASRIUM_TV');
  }

  const { idx, rem } = getBlockIndexAndRemaining(state.blockOffset, BLOCK_DURATION_SEC);
  if (best && state.signalQuality > 0.25) {
    if (best.hasSchedule) {
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      progTimer.textContent = `${mm}:${ss}`;
      btnNextBlock.classList.remove('opacity-40');
      const blockKey = `${idx}|${best.id}`;
      if (state.lastBlockKey !== blockKey || state.currentProgram?.stationId !== best.id) {
        state.lastBlockKey = blockKey;
        state.currentProgram = buildProgramForStation(best.id, state.blockOffset, BLOCK_DURATION_SEC);
      }
      progTitle.textContent = `${best.label} • ${state.currentProgram.title}`;
    } else {
      progTimer.textContent = 'CONT.';
      btnNextBlock.classList.add('opacity-40');
      state.currentProgram = null;
      progTitle.textContent = best.secret && !state.discovered.includes(best.id)
        ? 'Sinal não identificado'
        : `${best.label} • ${best.category}`;
    }
  } else {
    state.currentProgram = null;
    state.lastBlockKey = '';
    progTimer.textContent = '--:--';
    progTitle.textContent = 'Buscando portadora...';
  }

  if (best && best.secret && state.signalQuality >= 0.72 && !state.discovered.includes(best.id)) {
    if (state.lockTargetId !== best.id) {
      state.lockTargetId = best.id;
      state.lockProgress = 0;
    }
    state.lockProgress += dt;
    const pct = Math.min(100, (state.lockProgress / 1.5) * 100);
    progLockBarWrap.classList.remove('hidden');
    progLockBarWrap.classList.add('flex');
    progLockBar.style.width = `${pct}%`;

    if (state.lockProgress >= 1.5) {
      state.discovered.push(best.id);
      saveDiscoveries();
      renderLogbook();
      tvAudio.playDiscoveryChime();
      showOsdStatus('NOVO SINAL REGISTRADO!');
      state.lockProgress = 0;
      state.lockTargetId = null;
      progLockBarWrap.classList.add('hidden');
      progLockBarWrap.classList.remove('flex');
    }
  } else {
    state.lockProgress = 0;
    state.lockTargetId = null;
    progLockBarWrap.classList.add('hidden');
    progLockBarWrap.classList.remove('flex');
  }
}

function renderLogbook() {
  const secrets = stations.filter(s => s.secret && !s.hidden);
  const foundCount = secrets.filter(s => state.discovered.includes(s.id)).length;
  logCounter.textContent = `${foundCount} / ${secrets.length} descobertos`;
  logGrid.innerHTML = '';

  secrets.forEach((st) => {
    const found = state.discovered.includes(st.id);
    const card = document.createElement('div');
    if (found) {
      card.className = 'bg-black/60 border border-emerald-500/40 rounded-xl p-2.5 flex items-center justify-between gap-2';
      card.innerHTML = `
        <div class="min-w-0">
          <div class="font-osd text-base text-emerald-300 leading-tight truncate">${st.label}</div>
          <div class="text-[10px] text-zinc-400">${st.freq.toFixed(2)} MHz • ${st.angle}°</div>
          <div class="text-[9px] uppercase tracking-wider text-amber-400/90 mt-0.5">${st.category}</div>
          ${st.linkNote ? `<div class="text-[9px] text-cyan-300/80 mt-0.5 leading-tight">${st.linkNote}</div>` : ''}
        </div>
        <button class="tv-btn rounded px-2 py-1 text-[10px] font-semibold text-cyan-300 shrink-0 cursor-pointer">Ir</button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        tvAudio.init();
        if (!state.isOn) togglePower();
        applyHardwareInput({ coarse: st.freq, fine: 0, ant: st.angle });
      });
    } else {
      card.className = 'bg-black/30 border border-zinc-800/80 rounded-xl p-2.5 flex items-center justify-between gap-2 opacity-65';
      card.innerHTML = `
        <div class="min-w-0">
          <div class="font-osd text-base text-zinc-500 leading-tight">??? MHz</div>
          <div class="text-[10px] text-zinc-600">[Não catalogado]</div>
        </div>
        <span class="text-[10px] font-osd text-zinc-700">---°</span>
      `;
    }
    logGrid.appendChild(card);
  });
}

btnClearLog.addEventListener('click', () => {
  state.discovered = [];
  saveDiscoveries();
  renderLogbook();
  showOsdStatus('LOG LIMPO');
});

specCanvas.addEventListener('click', (e) => {
  tvAudio.init();
  const rect = specCanvas.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  applyHardwareInput({ coarse: 54 + ratio * (216 - 54), fine: 0 });
});

btnNextBlock.addEventListener('click', () => {
  tvAudio.init();
  state.blockOffset++;
  state.lastBlockKey = '';
  tvAudio.playClick(420, 0.05);
  if (state.isOn && state.dominant?.hasSchedule) {
    state.currentProgram = buildProgramForStation(state.dominant.id, state.blockOffset, BLOCK_DURATION_SEC);
    showOsdStatus(`BLOCO: ${state.currentProgram.title}`);
  }
});

crtHousing.addEventListener('wheel', (e) => {
  e.preventDefault();
  const step = e.shiftKey ? 0.02 : 0.25;
  tuneStep(e.deltaY < 0 ? step : -step);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') tvRenderer.pong.up = true;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') tvRenderer.pong.down = true;
  if (!e.altKey && !e.ctrlKey && !e.metaKey) {
    if (e.key === 'ArrowRight') tuneStep(e.shiftKey ? 0.02 : 0.25);
    if (e.key === 'ArrowLeft') tuneStep(e.shiftKey ? -0.02 : -0.25);
  }
  if (e.key === 'p' || e.key === 'P') togglePower();
  if (e.key === 'm' || e.key === 'M') toggleMute();
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') tvRenderer.pong.up = false;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') tvRenderer.pong.down = false;
});
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    stepAntenna(e.key === 'ArrowLeft' ? (e.shiftKey ? -1 : -5) : (e.shiftKey ? 1 : 5));
  } else if (!e.ctrlKey && !e.metaKey && (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E')) {
    e.preventDefault();
    const dir = e.key.toLowerCase() === 'q' ? -1 : 1;
    stepAntenna(dir * (e.shiftKey ? 1 : 5));
  }
}, { capture: true });

btnPower.addEventListener('click', togglePower);
document.getElementById('btnMute').addEventListener('click', toggleMute);
document.getElementById('btnVolUp').addEventListener('click', () => { tvAudio.init(); applyHardwareInput({ vol: state.volume + 5 }); });
document.getElementById('btnVolDown').addEventListener('click', () => { tvAudio.init(); applyHardwareInput({ vol: state.volume - 5 }); });

btnAfc.addEventListener('click', () => {
  tvAudio.init();
  state.afc = !state.afc;
  btnAfc.textContent = state.afc ? 'AFC: ON' : 'AFC: OFF';
  btnAfc.classList.toggle('text-emerald-400', state.afc);
  btnAfc.classList.toggle('text-zinc-400', !state.afc);
  showOsdStatus(state.afc ? 'AFC ON' : 'AFC OFF');
});

const VHF_CHANNELS = [
  { ch: 2,  freq: 55.25 },
  { ch: 4,  freq: 67.25 },
  { ch: 6,  freq: 83.25 },
  { ch: 7,  freq: 175.25 },
  { ch: 9,  freq: 187.25 },
  { ch: 11, freq: 199.25 },
  { ch: 12, freq: 205.25 },
  { ch: 13, freq: 211.25 }
];
let currentVhfIdx = 0;

function stepVhfChannel(delta) {
  tvAudio.init();
  // Sincroniza o índice com o canal normal mais próximo da sintonia atual
  let nearest = 0;
  let minDiff = Infinity;
  VHF_CHANNELS.forEach((c, i) => {
    const d = Math.abs(state.coarseFreq - c.freq);
    if (d < minDiff) { minDiff = d; nearest = i; }
  });
  currentVhfIdx = (nearest + delta + VHF_CHANNELS.length) % VHF_CHANNELS.length;
  applyHardwareInput({ coarse: VHF_CHANNELS[currentVhfIdx].freq, fine: 0 });
}


document.getElementById('btnChDown')?.addEventListener('click', () => stepVhfChannel(-1));
document.getElementById('btnChUp')?.addEventListener('click', () => stepVhfChannel(1));


sliderCoarse.addEventListener('input', (e) => applyHardwareInput({ coarse: parseFloat(e.target.value) }));
sliderFine.addEventListener('input', (e) => applyHardwareInput({ fine: parseFloat(e.target.value) }));
sliderAnt.addEventListener('input', (e) => applyHardwareInput({ ant: parseInt(e.target.value, 10) }));
sliderMultipath.addEventListener('input', (e) => { state.manualMultipath = parseInt(e.target.value, 10); valMultipath.textContent = `${state.manualMultipath}%`; });
sliderHHold.addEventListener('input', (e) => { state.hHold = parseInt(e.target.value, 10); valHold.textContent = `${state.hHold} / ${state.vHold}`; });
sliderVHold.addEventListener('input', (e) => { state.vHold = parseInt(e.target.value, 10); valHold.textContent = `${state.hHold} / ${state.vHold}`; });
sliderConvergence.addEventListener('input', (e) => { state.convergence = parseFloat(e.target.value); valConvergence.textContent = `${state.convergence.toFixed(1)} px`; });
sliderBrightness.addEventListener('input', (e) => { state.brightness = parseInt(e.target.value, 10); valBrightness.textContent = `${state.brightness}%`; });
sliderContrast.addEventListener('input', (e) => { state.contrast = parseInt(e.target.value, 10); valContrast.textContent = `${state.contrast}%`; });
sliderWhine.addEventListener('input', (e) => { state.whineLevel = parseInt(e.target.value, 10); valWhine.textContent = `${state.whineLevel}%`; });
chkDotCrawl.addEventListener('change', (e) => { state.dotCrawl = e.target.checked; });
chkBloom.addEventListener('change', (e) => { state.bloom = e.target.checked; });

btnTxOnAir.addEventListener('click', () => {
  tvAudio.init();
  txState.isLive = !txState.isLive;
  tvAudio.playClick(txState.isLive ? 620 : 210, 0.07);
  btnTxOnAir.classList.toggle('is-live', txState.isLive);
  btnTxOnAir.textContent = txState.isLive ? 'ON AIR' : 'STANDBY';
  txLed.classList.toggle('is-live', txState.isLive);
  syncTxStation();
  bus.notifyTx(txState.isLive, txState);
  if (state.isOn) showOsdStatus(txState.isLive ? `TX NO AR: ${txState.freq.toFixed(2)} MHz` : 'TX EM STANDBY');
});

btnTxTuneToRx.addEventListener('click', () => {
  tvAudio.init();
  if (!state.isOn) togglePower();
  applyHardwareInput({ coarse: txState.freq, fine: 0, ant: txState.angle });
});

txSourceSelect.addEventListener('change', (e) => {
  txState.source = e.target.value;
  txTextInput.classList.toggle('hidden', txState.source !== 'text');
  txFileWrap.classList.toggle('hidden', txState.source !== 'file');
});
txTextInput.addEventListener('input', (e) => { txState.text = e.target.value.toUpperCase(); });
txFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  txState.mediaUrl = url;
  if (file.type.startsWith('video/')) {
    txState.mediaType = 'video';
    media.txMediaVideo.src = url;
    media.txMediaVideo.play().catch(() => {});
  } else {
    txState.mediaType = 'image';
    media.txMediaImage.src = url;
  }
});
txModSelect.addEventListener('change', (e) => { txState.mod = e.target.value; syncTxStation(); });
sliderTxFreq.addEventListener('input', (e) => { txState.freq = parseFloat(e.target.value); valTxFreq.textContent = `${txState.freq.toFixed(2)} MHz`; syncTxStation(); });
sliderTxPower.addEventListener('input', (e) => { txState.powerW = parseInt(e.target.value, 10); valTxPower.textContent = `${txState.powerW} W`; syncTxStation(); });
sliderTxAngle.addEventListener('input', (e) => { txState.angle = parseInt(e.target.value, 10); valTxAngle.textContent = `${txState.angle}°`; syncTxStation(); });
sliderTxImpedance.addEventListener('input', (e) => { txState.impedance = parseInt(e.target.value, 10); valTxImpedance.textContent = `${txState.impedance} Ω`; syncTxStation(); });
chkTxHarmonicFilter.addEventListener('change', (e) => { txState.harmonicFilter = e.target.checked; syncTxStation(); });

document.getElementById('btnExtOff').addEventListener('click', () => {
  if (activeStream) { activeStream.getTracks().forEach(t => t.stop()); activeStream = null; }
  state.extMode = 'off';
  showOsdChannel();
});
document.getElementById('btnExtCam').addEventListener('click', async () => {
  tvAudio.init();
  try {
    activeStream = await navigator.mediaDevices.getUserMedia({ video: { width: tvRenderer.SW, height: tvRenderer.SH }, audio: false });
    media.extVideo.srcObject = activeStream;
    await media.extVideo.play();
    state.extMode = 'cam';
    showOsdChannel();
  } catch { showOsdStatus('SEM WEBCAM'); }
});
extFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  tvAudio.init();
  const url = URL.createObjectURL(file);
  if (file.type.startsWith('video/')) {
    media.extVideo.srcObject = null;
    media.extVideo.src = url;
    media.extVideo.play();
    state.extMode = 'video';
  } else if (file.type.startsWith('image/')) {
    media.extImage.src = url;
    state.extMode = 'image';
  }
  showOsdChannel();
});

function findFreeFrequency(seedRng, existingFreqs) {
  for (let tries = 0; tries < 200; tries++) {
    const candidate = Number((57.0 + seedRng() * 156.0).toFixed(2));
    if (!existingFreqs.some(f => Math.abs(f - candidate) < 3.6)) return candidate;
  }
  return Number((58.0 + seedRng() * 152.0).toFixed(2));
}

extFolderInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files || []).filter(f =>
    f.type.startsWith('video/') || f.type.startsWith('image/') || f.type.startsWith('audio/')
  );
  if (!files.length) return;
  tvAudio.init();

  userObjectUrls.forEach(u => URL.revokeObjectURL(u));
  userObjectUrls = [];
  for (let i = stations.length - 1; i >= 0; i--) {
    if (stations[i].isUserMedia) stations.splice(i, 1);
  }
  tvRenderer.resetActiveUserMedia();

  const usedFreqs = stations.map(s => s.freq);
  files.slice(0, 12).forEach((file) => {
    const url = URL.createObjectURL(file);
    userObjectUrls.push(url);
    const rng = mulberry32(hashString(`${file.name}|${file.size}`));
    const freq = findFreeFrequency(rng, usedFreqs);
    usedFreqs.push(freq);
    const angle = Math.floor(rng() * 36) * 10;
    const mediaType = file.type.startsWith('video/') ? 'video' : (file.type.startsWith('image/') ? 'image' : 'audio');
    const cleanName = file.name.replace(/\.[^/.]+$/, '').toUpperCase().slice(0, 20);

    stations.push({
      id: `user_${hashString(file.name + '_' + freq)}`,
      label: cleanName || 'ARQUIVO LOCAL',
      category: mediaType === 'video' ? 'ARQUIVO VÍDEO' : (mediaType === 'image' ? 'ARQUIVO FOTO' : 'ARQUIVO ÁUDIO'),
      freq,
      bw: 2.0,
      power: 0.88,
      angle,
      fading: 0.04,
      secret: true,
      hasSchedule: false,
      isUserMedia: true,
      mediaType,
      mediaUrl: url,
      ambient: mediaType === 'video' ? 'rgba(56,189,248,0.16)' : (mediaType === 'image' ? 'rgba(250,204,21,0.14)' : 'rgba(52,211,153,0.15)'),
      linkNote: `Mídia da pasta local (${file.name})`
    });
  });

  renderLogbook();
  showOsdStatus(`${Math.min(12, files.length)} CANAIS DA PASTA NO AR!`);
});

document.getElementById('btnReset').addEventListener('click', () => {
  state.fineTune = 0; state.antAngle = 20; state.manualMultipath = 0; state.hHold = 0; state.vHold = 0;
  state.convergence = 0; state.brightness = 100; state.contrast = 108; state.whineLevel = 22;
  sliderMultipath.value = 0; valMultipath.textContent = '0%';
  sliderHHold.value = 0; sliderVHold.value = 0; valHold.textContent = '0 / 0';
  sliderConvergence.value = 0; valConvergence.textContent = '0.0 px';
  sliderBrightness.value = 100; valBrightness.textContent = '100%';
  sliderContrast.value = 108; valContrast.textContent = '108%';
  sliderWhine.value = 22; valWhine.textContent = '22%';
  syncTunerUi();
  showOsdStatus('RESET OK');
});

let lastTime = 0;
let lastAudioSnapAt = 0;

function publishCurrentAudioSnapshot(nowTs) {
  if (nowTs - lastAudioSnapAt < 450) return;
  lastAudioSnapAt = nowTs;

  const isCh4Anomaly = state.dominant?.id === 'ch4' && state.anomaly.active && state.signalQuality > 0.2;
  const isHiddenPrimary = Boolean(
    state.hiddenAnomaly?.def?.isPrimary &&
    state.hiddenAnomaly.locked &&
    state.hiddenAnomaly.visiblePhase
  );
  const hasDataCarrier = Boolean(isCh4Anomaly || isHiddenPrimary);
  const payloadId = isHiddenPrimary
    ? 'HIDDEN_MSG_112'
    : (isCh4Anomaly ? 'CH04_ANOMALY_01' : null);
  const channel = state.dominant?.id?.startsWith('ch')
    ? Number(state.dominant.id.slice(2))
    : null;

  publishTvAudioSnapshot({
    isOn: state.isOn,
    channel,
    freqMhz: Number(state.freq.toFixed(2)),
    snr: isHiddenPrimary ? Math.max(state.snrDb, 34) : state.snrDb,
    quality: isHiddenPrimary ? 0.9 : state.signalQuality,
    hasDataCarrier,
    payloadId
  });
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
  lastTime = ts;
  state.time += dt;

  const target = state.isOn ? 1 : 0;
  state.powerAnim += (target - state.powerAnim) * Math.min(1, dt * (state.isOn ? 8 : 12));
  if (!state.isOn && state.powerAnim < 0.004) state.powerAnim = 0;

  if (state.isOn) {
    evaluateTuner(dt);
    hudSnr.textContent = `SNR: ${state.snrDb} dB`;
    hudGhost.textContent = `GHOST: ${state.ghostLevel}%`;
    const isCh4Anomaly = state.dominant?.id === 'ch4' && state.anomaly.active;
    const isHiddenLocked = Boolean(state.hiddenAnomaly?.def && state.hiddenAnomaly?.locked && state.hiddenAnomaly?.visiblePhase);
    const locked = isHiddenLocked || ((state.signalQuality > 0.3 || isCh4Anomaly) && Math.abs(state.hHold) < 18 && Math.abs(state.vHold) < 16);
    hudSync.textContent = locked ? 'SYNC: LOCK' : 'SYNC: LOSS';
    hudSync.className = locked ? 'text-cyan-400' : 'text-red-400';
    const amb = state.extMode !== 'off' ? 'rgba(100,160,210,0.14)' : (state.dominant?.ambient || 'rgba(80,80,90,0.08)');
    document.documentElement.style.setProperty('--ambient-color', amb);
    tvAudio.update();
    publishCurrentAudioSnapshot(ts);
  } else {
    hudSnr.textContent = 'SNR: -- dB';
    hudGhost.textContent = 'GHOST: --%';
    hudSync.textContent = 'SYNC: OFF';
  }

  tvRenderer.renderPipeline();
  tvRenderer.drawSpectrum();
  requestAnimationFrame(loop);
}

window.addEventListener('load', () => {
  syncTunerUi();
  syncTxStation();
  renderLogbook();
  requestAnimationFrame(loop);
});
