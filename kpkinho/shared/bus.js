// bancada-84/shared/bus.js
const CHANNEL_NAME = 'bancada_84_bus';
const CASE01_KEY = 'bancada84_case01_state_v1';
const CLOCK_KEY = 'bancada84_clock_v1';
const TV_AUDIO_KEY = 'bancada84_tv_audio_v1';
const TAPE_PLAY_KEY = 'bancada84_tape_play_v1';
const TAPE_REC_KEY = 'bancada84_tape_rec_v1';
const RF_AUDIO_KEY = 'bancada84_rf_audio_v1';
const SCOPE_PROBE_KEY = 'bancada84_scope_probe_v1';
const TX_CARRIER_KEY = 'bancada84_tx_carrier_v1';
const PATCHBAY_KEY = 'bancada84_patchbay_v1';

// Horário inicial padrão do sistema: 14/10/1984 03:10:00 (hora local)
const DEFAULT_START_MS = new Date(1984, 9, 14, 3, 10, 0, 0).getTime();
const MAX_OFFLINE_ELAPSED_MS = 60 * 1000;

const ANOMALY_WINDOW = {
  start: 3 * 60 + 11, // 03:11
  end: 3 * 60 + 19    // 03:19 (bate com o despacho)
};

const TARGET_INFO = {
  targetChannel: 4,
  targetFreqMhz: 67.25,
  targetAzimuthDeg: 215
};

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

function createDefaultClockAnchor() {
  return {
    simMs: DEFAULT_START_MS,
    realMs: Date.now(),
    rate: 1, // 1 = tempo real (1s simulado por 1s real)
    paused: false
  };
}

function loadClockAnchor() {
  try {
    const raw = localStorage.getItem(CLOCK_KEY);
    if (!raw) return createDefaultClockAnchor();
    const parsed = JSON.parse(raw);
    if (typeof parsed?.simMs !== 'number' || !Number.isFinite(parsed.simMs)) {
      return createDefaultClockAnchor();
    }
    const now = Date.now();
    const rate = typeof parsed.rate === 'number' && Number.isFinite(parsed.rate) && parsed.rate >= 0 ? parsed.rate : 1;
    const paused = Boolean(parsed.paused);
    const savedReal = typeof parsed.realMs === 'number' && Number.isFinite(parsed.realMs) ? parsed.realMs : now;
    const elapsed = Math.max(0, now - savedReal);

    // Continua sem salto se o reload foi rápido; se ficou fechado por muito tempo, retoma do ponto salvo
    const carriedSimMs = (!paused && elapsed <= MAX_OFFLINE_ELAPSED_MS)
      ? parsed.simMs + elapsed * rate
      : parsed.simMs;

    return { simMs: carriedSimMs, realMs: now, rate, paused };
  } catch {
    return createDefaultClockAnchor();
  }
}

let clockAnchor = loadClockAnchor();

function persistClockAnchor(anchor = clockAnchor) {
  clockAnchor = anchor;
  try {
    localStorage.setItem(CLOCK_KEY, JSON.stringify(anchor));
  } catch {}
}

// Garante que o estado inicial exista no localStorage para sincronizar iframes
if (typeof localStorage !== 'undefined' && !localStorage.getItem(CLOCK_KEY)) {
  persistClockAnchor(clockAnchor);
}

function computeCurrentSimMs(anchor = clockAnchor) {
  if (anchor.paused) return anchor.simMs;
  const elapsed = Math.max(0, Date.now() - anchor.realMs);
  return anchor.simMs + elapsed * anchor.rate;
}

function syncAnchorFromStorage() {
  try {
    const raw = localStorage.getItem(CLOCK_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.simMs !== 'number' || !Number.isFinite(parsed.simMs)) return;
    clockAnchor = {
      simMs: parsed.simMs,
      realMs: typeof parsed.realMs === 'number' && Number.isFinite(parsed.realMs) ? parsed.realMs : Date.now(),
      rate: typeof parsed.rate === 'number' && Number.isFinite(parsed.rate) && parsed.rate >= 0 ? parsed.rate : 1,
      paused: Boolean(parsed.paused)
    };
  } catch {}
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (ev) => {
    if (ev.key === CLOCK_KEY) syncAnchorFromStorage();
  });
  window.addEventListener('beforeunload', () => {
    persistClockAnchor({
      simMs: computeCurrentSimMs(),
      realMs: Date.now(),
      rate: clockAnchor.rate,
      paused: clockAnchor.paused
    });
  });
}

function isMinutesInAnomaly(minutesOfDay) {
  return minutesOfDay >= ANOMALY_WINDOW.start && minutesOfDay <= ANOMALY_WINDOW.end;
}

function formatClockFromMs(simMs) {
  const d = new Date(simMs);
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const yy = String(yyyy).slice(-2);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const minutesOfDay = d.getHours() * 60 + d.getMinutes();

  return {
    day: `${dd}/${mo}/${yyyy}`,
    dateShort: `${dd}/${mo}/${yy}`,
    time: `${hh}:${mm}:${ss}`,
    timeShort: `${hh}:${mm}`,
    year: yyyy,
    month: d.getMonth() + 1,
    date: d.getDate(),
    hours: d.getHours(),
    minutes: d.getMinutes(),
    seconds: d.getSeconds(),
    minutesOfDay,
    secondsOfDay: minutesOfDay * 60 + d.getSeconds(),
    simMs: Math.floor(simMs),
    rate: clockAnchor.rate,
    paused: clockAnchor.paused,
    anomalyActive: isMinutesInAnomaly(minutesOfDay),
    ...TARGET_INFO
  };
}

function emitWindowTransition(prevMs, nextMs) {
  const prevDate = new Date(prevMs);
  const nextDate = new Date(nextMs);
  const wasInWindow = isMinutesInAnomaly(prevDate.getHours() * 60 + prevDate.getMinutes());
  const inWindow = isMinutesInAnomaly(nextDate.getHours() * 60 + nextDate.getMinutes());
  if (inWindow && !wasInWindow) emitBusEvent('anomaly_window_open', getClockSnapshot());
  if (!inWindow && wasInWindow) emitBusEvent('anomaly_window_close', getClockSnapshot());
}

export function sendSignal(source, type, payload = {}) {
  channel?.postMessage({ source, type, payload, ts: Date.now() });
}

export function onSignal(callback) {
  const handler = (event) => {
    if (event.data) callback(event.data);
  };
  channel?.addEventListener('message', handler);
  return () => channel?.removeEventListener('message', handler);
}

export function emitBusEvent(type, payload = {}, source = 'BUS') {
  const msg = { source, type, payload, ts: Date.now(), clock: getClockSnapshot() };
  channel?.postMessage(msg);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('bancada84:bus', { detail: msg }));
  }
}

export function onBusEvent(handler) {
  const onMsg = (ev) => {
    if (!ev.data) return;
    if (ev.data.type === 'clock_sync') syncAnchorFromStorage();
    handler(ev.data);
  };
  const onDom = (ev) => handler(ev.detail);
  channel?.addEventListener('message', onMsg);
  if (typeof window !== 'undefined') {
    window.addEventListener('bancada84:bus', onDom);
  }
  return () => {
    channel?.removeEventListener('message', onMsg);
    if (typeof window !== 'undefined') {
      window.removeEventListener('bancada84:bus', onDom);
    }
  };
}

// Mantém sincronizado em background caso outro iframe altere o relógio
onSignal((msg) => {
  if (msg?.type === 'clock_sync' || msg?.type === 'CLOCK_SYNC') {
    syncAnchorFromStorage();
  }
});

export function getClockDate() {
  return new Date(computeCurrentSimMs());
}

export function getClockSnapshot() {
  return formatClockFromMs(computeCurrentSimMs());
}

export function isAnomalyWindowActive() {
  const d = getClockDate();
  return isMinutesInAnomaly(d.getHours() * 60 + d.getMinutes());
}

let lastObservedMs = computeCurrentSimMs();

export function tickClock() {
  const prevMs = lastObservedMs;
  const curMs = computeCurrentSimMs();
  lastObservedMs = curMs;
  if (!clockAnchor.paused) {
    emitWindowTransition(prevMs, curMs);
  }
  return formatClockFromMs(curMs);
}

export function advanceClockSeconds(deltaSec, source = 'BUS') {
  const prevMs = computeCurrentSimMs();
  const nextMs = prevMs + deltaSec * 1000;
  persistClockAnchor({
    simMs: nextMs,
    realMs: Date.now(),
    rate: clockAnchor.rate,
    paused: clockAnchor.paused
  });
  emitWindowTransition(prevMs, nextMs);
  const snap = formatClockFromMs(nextMs);
  emitBusEvent('clock_sync', snap, source);
  return snap;
}

export function advanceClockMinutes(deltaMin, source = 'BUS') {
  return advanceClockSeconds(deltaMin * 60, source);
}

export function setClockDateTime({ year, month, date, hours, minutes, seconds } = {}, source = 'BUS') {
  const prevMs = computeCurrentSimMs();
  const d = new Date(prevMs);
  const nextYear = year ?? d.getFullYear();
  const nextMonth = month !== undefined ? month - 1 : d.getMonth();
  const nextDate = date ?? d.getDate();
  const nextHours = hours ?? d.getHours();
  const nextMinutes = minutes ?? d.getMinutes();
  const nextSeconds = seconds ?? d.getSeconds();
  const nextMs = new Date(nextYear, nextMonth, nextDate, nextHours, nextMinutes, nextSeconds, 0).getTime();
  persistClockAnchor({
    simMs: nextMs,
    realMs: Date.now(),
    rate: clockAnchor.rate,
    paused: clockAnchor.paused
  });
  emitWindowTransition(prevMs, nextMs);
  const snap = formatClockFromMs(nextMs);
  emitBusEvent('clock_sync', snap, source);
  return snap;
}

export function setClockPaused(paused, source = 'BUS') {
  const curMs = computeCurrentSimMs();
  persistClockAnchor({
    simMs: curMs,
    realMs: Date.now(),
    rate: clockAnchor.rate,
    paused: Boolean(paused)
  });
  const snap = formatClockFromMs(curMs);
  emitBusEvent('clock_sync', snap, source);
  return snap;
}

export function setClockRate(rate, source = 'BUS') {
  const num = Number(rate);
  if (!Number.isFinite(num) || num < 0) return getClockSnapshot();
  const curMs = computeCurrentSimMs();
  persistClockAnchor({
    simMs: curMs,
    realMs: Date.now(),
    rate: num,
    paused: num === 0 ? true : false
  });
  const snap = formatClockFromMs(curMs);
  emitBusEvent('clock_sync', snap, source);
  return snap;
}

export function resetClock(source = 'BUS') {
  const prevMs = computeCurrentSimMs();
  const anchor = createDefaultClockAnchor();
  persistClockAnchor(anchor);
  emitWindowTransition(prevMs, anchor.simMs);
  const snap = formatClockFromMs(anchor.simMs);
  emitBusEvent('clock_sync', snap, source);
  return snap;
}

export function loadCase01State() {
  try {
    const raw = localStorage.getItem(CASE01_KEY);
    return raw ? JSON.parse(raw) : {
      ringTriggered: false,
      faxReceived: false,
      discoveredTriagem: false,
      operatorUnlocked: false,
      anomalyLocked: false,
      completed: false,
      completedAt: null
    };
  } catch {
    return {
      ringTriggered: false,
      faxReceived: false,
      discoveredTriagem: false,
      operatorUnlocked: false,
      anomalyLocked: false,
      completed: false,
      completedAt: null
    };
  }
}

export function saveCase01State(nextState) {
  try {
    localStorage.setItem(CASE01_KEY, JSON.stringify(nextState));
  } catch {}
  sendSignal('BUS', 'CASE01_STATE', nextState);
  return nextState;
}

// --- Ponte de Áudio RF (TV -> Deck K7 -> TERMON-84) ---
let latestTvAudio = null;
let latestTapePlayFrame = null;
let latestTapeRecFrame = null;
let latestRfAudio = null;
let latestScopeProbe = null;
let latestTxCarrier = null;
let latestPatchbayRoutes = null;

function safeReadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function publishTvAudioSnapshot(snapshot = {}, source = 'QUASRIUM_TV') {
  const clean = {
    isOn: Boolean(snapshot.isOn),
    channel: snapshot.channel ?? null,
    freqMhz: Number(snapshot.freqMhz) || 0,
    snr: Math.round(Number(snapshot.snr) || 0),
    quality: Math.max(0, Math.min(1, Number(snapshot.quality) || 0)),
    hasDataCarrier: Boolean(snapshot.hasDataCarrier),
    payloadId: snapshot.payloadId || null,
    updatedAt: Date.now()
  };
  latestTvAudio = clean;
  safeWriteJson(TV_AUDIO_KEY, clean);
  emitBusEvent('tv_audio_snapshot', clean, source);
  return clean;
}

export function getLatestTvAudioSnapshot() {
  return safeReadJson(TV_AUDIO_KEY) || latestTvAudio || {
    isOn: false,
    channel: null,
    freqMhz: 0,
    snr: 0,
    quality: 0,
    hasDataCarrier: false,
    payloadId: null,
    updatedAt: 0
  };
}

export function publishTapeRecFrame(frame = {}, source = 'TAPE_DECK') {
  const clean = {
    ...frame,
    updatedAt: Date.now()
  };
  latestTapeRecFrame = clean;
  safeWriteJson(TAPE_REC_KEY, clean);
  emitBusEvent('tape_rec_frame', clean, source);
  return clean;
}

export function getLatestTapeRecFrame() {
  return safeReadJson(TAPE_REC_KEY) || latestTapeRecFrame;
}

export function publishTapePlayFrame(frame = {}, source = 'TAPE_DECK') {
  const clean = {
    ...frame,
    updatedAt: Date.now()
  };
  latestTapePlayFrame = clean;
  safeWriteJson(TAPE_PLAY_KEY, clean);
  emitBusEvent('tape_play_frame', clean, source);
  return clean;
}

export function getLatestTapePlayFrame() {
  return safeReadJson(TAPE_PLAY_KEY) || latestTapePlayFrame;
}

export function publishRfAudioSnapshot(snapshot = {}, source = 'RF_DECK') {
  const validCarrier = ['none', 'numbers', 'morse', 'fsk'];
  const carrierType = validCarrier.includes(snapshot.carrierType) ? snapshot.carrierType : 'none';
  const clean = {
    isOn: Boolean(snapshot.isOn),
    band: snapshot.band === 'MW' ? 'MW' : 'SW',
    freqKhz: Number(snapshot.freqKhz) || 0,
    mode: ['AM', 'FM', 'USB', 'LSB', 'CW'].includes(snapshot.mode) ? snapshot.mode : 'AM',
    bfoKhz: Number(snapshot.bfoKhz) || 0,
    snr: Math.round(Number(snapshot.snr) || 0),
    quality: Math.max(0, Math.min(1, Number(snapshot.quality) || 0)),
    hasDataCarrier: Boolean(snapshot.hasDataCarrier),
    carrierType,
    signalLabel: snapshot.signalLabel || null,
    locked: Boolean(snapshot.locked),
    payloadId: snapshot.payloadId || null,
    updatedAt: Date.now()
  };
  latestRfAudio = clean;
  safeWriteJson(RF_AUDIO_KEY, clean);
  emitBusEvent('rf_audio_snapshot', clean, source);
  return clean;
}

export function getLatestRfAudioSnapshot() {
  return safeReadJson(RF_AUDIO_KEY) || latestRfAudio || {
    isOn: false,
    band: 'SW',
    freqKhz: 7000,
    mode: 'AM',
    bfoKhz: 0,
    snr: 0,
    quality: 0,
    hasDataCarrier: false,
    carrierType: 'none',
    signalLabel: null,
    locked: false,
    payloadId: null,
    updatedAt: 0
  };
}

export function publishScopeProbeFrame(frame = {}, source = 'SCOPE') {
  const clean = {
    isOn: Boolean(frame.isOn),
    ch1Source: frame.ch1Source || 'OFF',
    ch2Source: frame.ch2Source || 'OFF',
    viewMode: frame.viewMode === 'XY' ? 'XY' : 'YT',
    triggered: Boolean(frame.triggered),
    updatedAt: Date.now()
  };
  latestScopeProbe = clean;
  safeWriteJson(SCOPE_PROBE_KEY, clean);
  emitBusEvent('scope_probe_frame', clean, source);
  return clean;
}

export function getLatestScopeProbeFrame() {
  return safeReadJson(SCOPE_PROBE_KEY) || latestScopeProbe || {
    isOn: false,
    ch1Source: 'OFF',
    ch2Source: 'OFF',
    viewMode: 'YT',
    triggered: false,
    updatedAt: 0
  };
}

export function publishTxCarrierSnapshot(snapshot = {}, source = 'TX_DECK') {
  const clean = {
    band: ['AF/LINE', 'MW', 'SW', 'VHF'].includes(snapshot.band) ? snapshot.band : 'SW',
    freqKhz: Number(snapshot.freqKhz) || 0,
    mode: ['AM', 'FM', 'CW', 'AFSK'].includes(snapshot.mode) ? snapshot.mode : 'AM',
    power: Number(snapshot.power) || 0,
    swr: Number(snapshot.swr) || 1.0,
    clipping: Boolean(snapshot.clipping),
    hasDataCarrier: Boolean(snapshot.hasDataCarrier),
    source: snapshot.source || 'TONE',
    payloadId: snapshot.payloadId || null,
    onAir: Boolean(snapshot.onAir),
    state: snapshot.state || (snapshot.onAir ? 'TX' : 'STANDBY'),
    updatedAt: Date.now()
  };
  latestTxCarrier = clean;
  safeWriteJson(TX_CARRIER_KEY, clean);
  emitBusEvent('tx_carrier_snapshot', clean, source);
  return clean;
}

export function getLatestTxCarrierSnapshot() {
  return safeReadJson(TX_CARRIER_KEY) || latestTxCarrier || {
    band: 'SW',
    freqKhz: 7050,
    mode: 'AM',
    power: 0,
    swr: 1.0,
    clipping: false,
    hasDataCarrier: false,
    source: 'TONE',
    payloadId: null,
    onAir: false,
    state: 'OFF',
    updatedAt: 0
  };
}

export function publishPatchbayRoutes(routes = [], source = 'PATCHBAY') {
  const clean = Array.isArray(routes)
    ? routes.filter((r) => r && r.from && r.to).map((r) => ({ from: String(r.from), to: String(r.to), color: r.color || '#f59e0b' }))
    : [];
  latestPatchbayRoutes = clean;
  safeWriteJson(PATCHBAY_KEY, clean);
  emitBusEvent('patchbay_routes_updated', { routes: clean }, source);
  return clean;
}

export function getPatchbayRoutes() {
  const stored = safeReadJson(PATCHBAY_KEY);
  if (Array.isArray(stored)) return stored;
  return latestPatchbayRoutes;
}

// Fallback true se o patchbay nunca tiver sido inicializado
export function isRouteConnected(from, to) {
  const routes = getPatchbayRoutes();
  if (!Array.isArray(routes)) return true;
  return routes.some((r) => r.from === from && r.to === to);
}

onSignal((msg) => {
  if (!msg?.type) return;
  if (msg.type === 'tv_audio_snapshot' && msg.payload) latestTvAudio = msg.payload;
  if (msg.type === 'tape_play_frame' && msg.payload) latestTapePlayFrame = msg.payload;
  if (msg.type === 'tape_rec_frame' && msg.payload) latestTapeRecFrame = msg.payload;
  if (msg.type === 'rf_audio_snapshot' && msg.payload) latestRfAudio = msg.payload;
  if (msg.type === 'scope_probe_frame' && msg.payload) latestScopeProbe = msg.payload;
  if (msg.type === 'tx_carrier_snapshot' && msg.payload) latestTxCarrier = msg.payload;
  if (msg.type === 'patchbay_routes_updated' && Array.isArray(msg.payload?.routes)) {
    latestPatchbayRoutes = msg.payload.routes;
  }
});
