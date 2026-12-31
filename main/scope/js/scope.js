// scope/js/scope.js
// Osciloscópio analógico dual-trace CRT conectado via shared/bus.js (sem lógica de caso e sem PCM em localStorage).
import {
  getLatestTvAudioSnapshot,
  getLatestRfAudioSnapshot,
  getLatestTapePlayFrame,
  getLatestTapeRecFrame,
  onBusEvent,
  publishScopeProbeFrame
} from '../../shared/bus.js';

const STORAGE_KEY = 'bancada84_scope_v1';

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
  theme: saved.theme === 'amber' ? 'amber' : 'green',
  ch1Source: saved.ch1Source || 'TV',
  ch2Source: saved.ch2Source || 'RF',
  ch1Vdiv: Number(saved.ch1Vdiv) || 1,
  ch2Vdiv: Number(saved.ch2Vdiv) || 1,
  ch1Ypos: Number.isFinite(Number(saved.ch1Ypos)) ? Number(saved.ch1Ypos) : 40,
  ch2Ypos: Number.isFinite(Number(saved.ch2Ypos)) ? Number(saved.ch2Ypos) : -40,
  timeDiv: Number(saved.timeDiv) || 2,
  trigSource: saved.trigSource === 'CH2' ? 'CH2' : 'CH1',
  trigLevel: Number.isFinite(Number(saved.trigLevel)) ? Number(saved.trigLevel) : 0.2,
  viewMode: saved.viewMode === 'XY' ? 'XY' : 'YT',
  beamFindActive: false,
  triggered: true,
  driftPhase: 0
};

const snapshots = {
  TV: getLatestTvAudioSnapshot(),
  RF: getLatestRfAudioSnapshot(),
  TAPE: getLatestTapePlayFrame() || getLatestTapeRecFrame(),
  MODEM: { online: false, ringing: false, carrier: false }
};

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      isOn: state.isOn,
      theme: state.theme,
      ch1Source: state.ch1Source,
      ch2Source: state.ch2Source,
      ch1Vdiv: state.ch1Vdiv,
      ch2Vdiv: state.ch2Vdiv,
      ch1Ypos: state.ch1Ypos,
      ch2Ypos: state.ch2Ypos,
      timeDiv: state.timeDiv,
      trigSource: state.trigSource,
      trigLevel: state.trigLevel,
      viewMode: state.viewMode
    }));
  } catch {}
}

onBusEvent((msg) => {
  if (!msg?.type) return;
  if (msg.type === 'tv_audio_snapshot' && msg.payload) snapshots.TV = msg.payload;
  if (msg.type === 'rf_audio_snapshot' && msg.payload) snapshots.RF = msg.payload;
  if ((msg.type === 'tape_play_frame' || msg.type === 'tape_rec_frame') && msg.payload) {
    snapshots.TAPE = msg.payload;
  }
  if (String(msg.type).includes('node_connected') || String(msg.type).includes('ring') || msg.source === 'MODEM') {
    snapshots.MODEM = { online: true, ringing: String(msg.type).includes('ring'), carrier: true, updatedAt: Date.now() };
  }
});

// --- DOM refs ---
const el = {
  shell: document.getElementById('scope-shell'),
  canvas: document.getElementById('scope-canvas'),
  powerLed: document.getElementById('power-led'),
  btnPower: document.getElementById('btn-power'),
  btnPhosphor: document.getElementById('btn-phosphor'),
  trigBadge: document.getElementById('trig-badge'),
  modeBadge: document.getElementById('mode-badge'),
  ch1Readout: document.getElementById('ch1-readout'),
  ch2Readout: document.getElementById('ch2-readout'),
  timeReadout: document.getElementById('time-readout'),
  ch1Source: document.getElementById('ch1-source'),
  ch2Source: document.getElementById('ch2-source'),
  ch1Vdiv: document.getElementById('ch1-vdiv'),
  ch2Vdiv: document.getElementById('ch2-vdiv'),
  ch1Ypos: document.getElementById('ch1-ypos'),
  ch2Ypos: document.getElementById('ch2-ypos'),
  timeDiv: document.getElementById('time-div'),
  trigSource: document.getElementById('trig-source'),
  trigLevel: document.getElementById('trig-level'),
  btnModeYt: document.getElementById('btn-mode-yt'),
  btnModeXy: document.getElementById('btn-mode-xy'),
  btnBeamFind: document.getElementById('btn-beam-find')
};

const ctx = el.canvas.getContext('2d');
const W = el.canvas.width;
const H = el.canvas.height;
const DIV_X = 10;
const DIV_Y = 8;
const PX_PER_DIV_Y = H / DIV_Y;

function getSignalDescriptor(source) {
  if (source === 'OFF') return { active: false, amp: 0, freq: 1, noise: 0.015, kind: 'flat' };

  if (source === 'TV') {
    const s = snapshots.TV || getLatestTvAudioSnapshot();
    if (!s?.isOn) return { active: false, amp: 0.05, freq: 1, noise: 0.06, kind: 'flat' };
    const q = Math.max(0.08, s.quality || 0);
    return {
      active: true,
      amp: 0.6 + q * 1.15,
      freq: s.hasDataCarrier ? 4.8 : 2.2,
      noise: Math.max(0.04, (1 - q) * 0.52),
      kind: s.hasDataCarrier ? 'pulse' : 'composite'
    };
  }

  if (source === 'RF') {
    const s = snapshots.RF || getLatestRfAudioSnapshot();
    if (!s?.isOn) return { active: false, amp: 0.04, freq: 1, noise: 0.05, kind: 'flat' };
    const q = Math.max(0.05, s.quality || 0);
    const bfoDistort = (s.mode === 'USB' || s.mode === 'LSB') ? Math.abs(s.bfoKhz || 0) * 0.6 : 0;
    return {
      active: true,
      amp: 0.5 + q * 1.2,
      freq: 2.6 + bfoDistort + (s.carrierType === 'fsk' ? 3.0 : 0),
      noise: Math.max(0.05, (1 - q) * 0.65),
      kind: s.carrierType === 'fsk' ? 'fsk' : (s.carrierType === 'morse' ? 'pulse' : (s.carrierType === 'numbers' ? 'am' : 'sine'))
    };
  }

  if (source === 'TAPE') {
    const s = snapshots.TAPE || getLatestTapePlayFrame() || getLatestTapeRecFrame();
    if (!s || !s.tapeId || s.mode === 'STOP' || s.mode === 'EJECT') {
      return { active: false, amp: 0.04, freq: 1, noise: 0.08, kind: 'flat' };
    }
    const q = s.segment ? Math.max(0.1, s.quality || 0.2) : 0.12;
    return {
      active: Boolean(s.segment),
      amp: s.segment ? (0.45 + q * 1.1) : 0.12,
      freq: s.payloadId ? 5.2 : 1.8,
      noise: s.corrupted ? 0.48 : Math.max(0.05, (1 - q) * 0.35),
      kind: s.payloadId ? 'fsk' : 'am'
    };
  }

  if (source === 'MODEM') {
    const recent = snapshots.MODEM?.updatedAt && (Date.now() - snapshots.MODEM.updatedAt < 12000);
    if (!recent) return { active: false, amp: 0.04, freq: 1, noise: 0.03, kind: 'flat' };
    return {
      active: true,
      amp: 1.1,
      freq: snapshots.MODEM.ringing ? 1.5 : 6.0,
      noise: 0.05,
      kind: 'fsk'
    };
  }

  return { active: false, amp: 0, freq: 1, noise: 0.02, kind: 'flat' };
}

function sampleWave(desc, u, timeSec, phaseOffset) {
  const w = (u * 2 * Math.PI * desc.freq * (state.timeDiv / 2)) + phaseOffset;
  let v = 0;

  if (desc.kind === 'flat') v = 0;
  else if (desc.kind === 'sine') v = Math.sin(w) * desc.amp;
  else if (desc.kind === 'am') v = Math.sin(w) * (0.55 + 0.45 * Math.sin(w * 0.18 + timeSec * 2.1)) * desc.amp;
  else if (desc.kind === 'composite') {
    v = (Math.sin(w) * 0.65 + Math.sin(w * 3.0) * 0.25 + (Math.sin(w * 0.5) < -0.82 ? -0.65 : 0)) * desc.amp;
  } else if (desc.kind === 'pulse') {
    const p = (u * desc.freq + timeSec * 0.7) % 1;
    v = (p < 0.18 || (p > 0.32 && p < 0.42)) ? desc.amp : -0.25 * desc.amp;
  } else if (desc.kind === 'fsk') {
    const high = Math.sin(w * 0.28 + timeSec * 6) > 0;
    v = Math.sign(Math.sin(w * (high ? 1.6 : 0.9))) * 0.85 * desc.amp;
  }

  v += (Math.random() - 0.5) * desc.noise * 1.4;
  return v;
}

function drawGraticule(isAmber) {
  ctx.strokeStyle = isAmber ? 'rgba(245, 158, 11, 0.13)' : 'rgba(52, 211, 153, 0.13)';
  ctx.lineWidth = 1;
  for (let i = 1; i < DIV_X; i++) {
    const x = (W / DIV_X) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let j = 1; j < DIV_Y; j++) {
    const y = (H / DIV_Y) * j;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Eixos centrais com subdivisões
  ctx.strokeStyle = isAmber ? 'rgba(245, 158, 11, 0.26)' : 'rgba(52, 211, 153, 0.26)';
  ctx.beginPath();
  ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
  ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
  ctx.stroke();
}

function renderScope(nowSec, dt) {
  const isAmber = state.theme === 'amber';
  el.shell.classList.toggle('theme-amber', isAmber);

  // Persistência leve fosforescente
  ctx.fillStyle = state.isOn
    ? (isAmber ? 'rgba(12, 8, 2, 0.30)' : 'rgba(3, 11, 6, 0.30)')
    : (isAmber ? '#0b0702' : '#020704');
  ctx.fillRect(0, 0, W, H);
  drawGraticule(isAmber);

  if (!state.isOn) return;

  const d1 = getSignalDescriptor(state.ch1Source);
  const d2 = getSignalDescriptor(state.ch2Source);
  const trigDesc = state.trigSource === 'CH2' ? d2 : d1;

  // Verifica se o trigger estabiliza o traço
  const trigInRange = trigDesc.active && Math.abs(state.trigLevel) <= trigDesc.amp * 0.92 && trigDesc.noise < 0.45;
  state.triggered = trigInRange;
  if (!trigInRange) {
    state.driftPhase += dt * (4.2 + trigDesc.noise * 6);
  }
  const phase = trigInRange ? Math.asin(Math.max(-0.98, Math.min(0.98, state.trigLevel / Math.max(0.05, trigDesc.amp)))) : state.driftPhase;

  const beamScale = state.beamFindActive ? 0.25 : 1;
  const off1 = state.beamFindActive ? 0 : state.ch1Ypos;
  const off2 = state.beamFindActive ? 0 : state.ch2Ypos;

  const col1 = isAmber ? '#fbbf24' : '#34d399';
  const col2 = isAmber ? '#fdba74' : '#fde68a';

  if (state.viewMode === 'XY') {
    ctx.strokeStyle = col1;
    ctx.lineWidth = 2;
    ctx.shadowColor = col1;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    const samples = 260;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const vx = sampleWave(d1, u, nowSec, phase);
      const vy = sampleWave(d2, u, nowSec, phase + Math.PI / 2);
      const x = W / 2 + (vx / state.ch1Vdiv) * PX_PER_DIV_Y * beamScale;
      const y = H / 2 - (vy / state.ch2Vdiv) * PX_PER_DIV_Y * beamScale - (off2 - off1) * 0.25;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    const drawTrace = (desc, vdiv, yOff, color) => {
      if (desc === d1 && state.ch1Source === 'OFF') return;
      if (desc === d2 && state.ch2Source === 'OFF') return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      const steps = 220;
      const jitter = trigInRange ? 0 : (Math.random() - 0.5) * 8;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * W + jitter;
        const v = sampleWave(desc, u, nowSec, phase);
        const y = H / 2 - yOff - (v / vdiv) * PX_PER_DIV_Y * beamScale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    drawTrace(d1, state.ch1Vdiv, off1, col1);
    drawTrace(d2, state.ch2Vdiv, off2, col2);

    // Marcador discreto de nível de trigger
    const trigVdiv = state.trigSource === 'CH2' ? state.ch2Vdiv : state.ch1Vdiv;
    const trigYoff = state.trigSource === 'CH2' ? off2 : off1;
    const trigY = H / 2 - trigYoff - (state.trigLevel / trigVdiv) * PX_PER_DIV_Y * beamScale;
    ctx.fillStyle = isAmber ? 'rgba(245, 158, 11, 0.7)' : 'rgba(56, 189, 248, 0.7)';
    ctx.fillRect(W - 8, Math.max(0, Math.min(H - 2, trigY - 1)), 8, 2);
  }
}

function syncUi() {
  el.powerLed.classList.toggle('on', state.isOn);
  el.btnPower.classList.toggle('active', state.isOn);
  el.btnPhosphor.textContent = state.theme === 'amber' ? 'P39 ÂMBAR' : 'P31 VERDE';
  el.ch1Source.value = state.ch1Source;
  el.ch2Source.value = state.ch2Source;
  el.ch1Vdiv.value = String(state.ch1Vdiv);
  el.ch2Vdiv.value = String(state.ch2Vdiv);
  el.ch1Ypos.value = String(state.ch1Ypos);
  el.ch2Ypos.value = String(state.ch2Ypos);
  el.timeDiv.value = String(state.timeDiv);
  el.trigSource.value = state.trigSource;
  el.trigLevel.value = String(state.trigLevel);

  el.btnModeYt.classList.toggle('active', state.viewMode === 'YT');
  el.btnModeXy.classList.toggle('active', state.viewMode === 'XY');
  el.modeBadge.textContent = state.viewMode;

  el.trigBadge.textContent = state.isOn ? (state.triggered ? 'TRIG: LOCK' : 'TRIG: UNSYNC') : 'TRIG: OFF';
  el.trigBadge.className = `badge${state.isOn ? (state.triggered ? ' lock' : ' unsync') : ''}`;

  el.ch1Readout.textContent = `CH1: ${state.ch1Source} (${state.ch1Vdiv}V/div)`;
  el.ch2Readout.textContent = `CH2: ${state.ch2Source} (${state.ch2Vdiv}V/div)`;
  el.timeReadout.textContent = `TIME: ${state.timeDiv}ms/div`;
}

// --- Eventos ---
el.btnPower.addEventListener('click', () => { state.isOn = !state.isOn; savePrefs(); syncUi(); });
el.btnPhosphor.addEventListener('click', () => {
  state.theme = state.theme === 'amber' ? 'green' : 'amber';
  savePrefs(); syncUi();
});
el.ch1Source.addEventListener('change', (e) => { state.ch1Source = e.target.value; savePrefs(); syncUi(); });
el.ch2Source.addEventListener('change', (e) => { state.ch2Source = e.target.value; savePrefs(); syncUi(); });
el.ch1Vdiv.addEventListener('change', (e) => { state.ch1Vdiv = Number(e.target.value); savePrefs(); syncUi(); });
el.ch2Vdiv.addEventListener('change', (e) => { state.ch2Vdiv = Number(e.target.value); savePrefs(); syncUi(); });
el.ch1Ypos.addEventListener('input', (e) => { state.ch1Ypos = Number(e.target.value); savePrefs(); });
el.ch2Ypos.addEventListener('input', (e) => { state.ch2Ypos = Number(e.target.value); savePrefs(); });
el.timeDiv.addEventListener('change', (e) => { state.timeDiv = Number(e.target.value); savePrefs(); syncUi(); });
el.trigSource.addEventListener('change', (e) => { state.trigSource = e.target.value; savePrefs(); });
el.trigLevel.addEventListener('input', (e) => { state.trigLevel = Number(e.target.value); savePrefs(); });
el.btnModeYt.addEventListener('click', () => { state.viewMode = 'YT'; savePrefs(); syncUi(); });
el.btnModeXy.addEventListener('click', () => { state.viewMode = 'XY'; savePrefs(); syncUi(); });

el.btnBeamFind.addEventListener('click', () => {
  state.beamFindActive = true;
  state.ch1Ypos = 40;
  state.ch2Ypos = -40;
  savePrefs();
  syncUi();
  setTimeout(() => { state.beamFindActive = false; }, 1100);
});

let lastTs = 0;
let lastPub = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  renderScope(ts / 1000, dt);
  if (ts - lastPub >= 600) {
    lastPub = ts;
    syncUi();
    publishScopeProbeFrame({
      isOn: state.isOn,
      ch1Source: state.ch1Source,
      ch2Source: state.ch2Source,
      viewMode: state.viewMode,
      triggered: state.triggered
    });
  }
  requestAnimationFrame(loop);
}

syncUi();
requestAnimationFrame(loop);
