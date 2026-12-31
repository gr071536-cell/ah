import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import {
  createBaseboards,
  createBed,
  createCassetteStack,
  createCeilingFixture,
  createDeskFan,
  createDeskLamp,
  createDeskPhone,
  createDoor,
  createFloppyStack,
  createFloorTexture,
  createFrequencyPoster,
  createK7DeckDevice,
  createLightSwitch,
  createModemDevice,
  createMug,
  createNightLamp,
  createNightstand,
  createOpenNotebook,
  createPencilCup,
  createPowerStripAndCables,
  createRadioDevice,
  createRetroChair,
  createRetroPoster,
  createRfDeckDevice,
  createRug,
  createScopeDevice,
  createTapeCrate,
  createTerminalDevice,
  createTrashBin,
  createTvDevice,
  createTxDeckDevice,
  createWallClock,
  createWallpaperTexture,
  createWindow,
  createWoodTexture,
  createWorkbench,
} from './room-assets.js';
import { createRoomAudio } from './room-audio.js';

const RENDER_WIDTH = 480;
const RENDER_HEIGHT = 270;

const ROOM_WIDTH = 6;
const ROOM_HEIGHT = 3;
const ROOM_DEPTH = 6;
const HALF_W = ROOM_WIDTH / 2;
const HALF_D = ROOM_DEPTH / 2;
const WALL_THICKNESS = 0.2;

const EYE_HEIGHT = 1.6;
const PLAYER_RADIUS = 0.35;
const MOVE_SPEED = 2.6;

const DESK = {
  width: 4.6,
  depth: 1.24,
  height: 0.85,
  topThickness: 0.09,
  shelfY: 1.48,
  shelfDepth: 0.62,
  shelfThickness: 0.055,
  x: 0,
  z: -2.33,
};

const CHAIR_POS = { x: -0.6, z: -1.1 };
const CHAIR_RADIUS = 0.32;

const BED = {
  width: 1.02,
  length: 1.96,
  x: -2.42,
  z: 1.85,
};

const NIGHTSTAND = {
  width: 0.52,
  depth: 0.5,
  x: -2.68,
  z: 0.44,
};

const canvas = document.getElementById('scene');
const crosshair = document.getElementById('crosshair');
const targetLabel = document.getElementById('target-label');
const hint = document.getElementById('hint');
const focusOverlay = document.getElementById('focus-overlay');
const focusDeviceName = document.getElementById('focus-device-name');
const focusBackBtn = document.getElementById('focus-back');
const focusFrame = document.getElementById('focus-frame');
const timeFade = document.getElementById('time-fade');
const timeFadePeriod = document.getElementById('time-fade-period');
const muteBtn = document.getElementById('mute-btn');
const radioPanel = document.getElementById('radio-panel');
const radioTrack = document.getElementById('radio-track');
const radioHintKey = document.getElementById('radio-hint-key');
const radioBandBtn = document.getElementById('radio-band-btn');
const radioHissBtn = document.getElementById('radio-hiss-btn');
let loadedFocusDeviceId = null;
const notebookOverlay = document.getElementById('notebook-overlay');
const notebookCloseBtn = document.getElementById('notebook-close');
const notebookText = document.getElementById('notebook-text');
const notebookStatus = document.getElementById('notebook-status');
const phoneOverlay = document.getElementById('phone-overlay');
const phoneHangupBtn = document.getElementById('phone-hangup');
const phoneDisplay = document.getElementById('phone-display');
const phoneStatus = document.getElementById('phone-status');
const phoneKeypad = document.getElementById('phone-keypad');
const touchDpad = document.getElementById('touch-dpad');
const touchUseBtn = document.getElementById('touch-use');
const touchBackBtn = document.getElementById('touch-back');
const touchConfigBtn = document.getElementById('touch-config');
const touchAudioBtn = document.getElementById('touch-audio');

const isTouchOrSmall =
  window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;

// Mapa pronto para adicionar números especiais de BBS / estação no futuro
const PHONE_NUMBERS = {};
let phoneDigits = '';
let phoneDialTimer = null;
const audioMixerToggle = document.getElementById('audio-mixer-toggle');
const audioMixerPanel = document.getElementById('audio-mixer-panel');
const resButtons = Array.from(document.querySelectorAll('#res-buttons button[data-res]'));
const configToggle = document.getElementById('config-toggle');
const configPanel = document.getElementById('config-panel');
const cfgResButtons = Array.from(document.querySelectorAll('#cfg-res-buttons button[data-cfg-res]'));
const cfgPresetButtons = Array.from(document.querySelectorAll('.cfg-presets button[data-preset]'));
const cfgLiveScreens = document.getElementById('cfg-live-screens');
const cfgWeatherFx = document.getElementById('cfg-weather-fx');
const cfgExtraAnims = document.getElementById('cfg-extra-anims');
const cfgFog = document.getElementById('cfg-fog');
const cfgRareEvents = document.getElementById('cfg-rare-events');
const cfgPauseFocus = document.getElementById('cfg-pause-focus');
const cfgFps = document.getElementById('cfg-fps');
const cfgOpenAudio = document.getElementById('cfg-open-audio');

const statusHud = document.getElementById('status-hud');
const stTime = document.getElementById('st-time');
const stWeather = document.getElementById('st-weather');
const stTv = document.getElementById('st-tv');
const stRadio = document.getElementById('st-radio');
const stModem = document.getElementById('st-modem');
const stK7 = document.getElementById('st-k7');
const stLight = document.getElementById('st-light');

const RES_STORAGE_KEY = 'bancada84_room_res_v1';
const GFX_STORAGE_KEY = 'bancada84_gfx_config_v1';
const RES_PRESETS = {
  '320x180': [320, 180],
  '480x270': [480, 270],
  '640x360': [640, 360],
};

const GFX_PRESETS = {
  low: {
    res: '320x180',
    liveScreens: false,
    weatherFx: false,
    extraAnims: false,
    fog: false,
    rareEvents: false,
    pauseInFocus: true,
  },
  default: {
    res: '480x270',
    liveScreens: true,
    weatherFx: true,
    extraAnims: true,
    fog: true,
    rareEvents: true,
    pauseInFocus: true,
  },
  full: {
    res: '640x360',
    liveScreens: true,
    weatherFx: true,
    extraAnims: true,
    fog: true,
    rareEvents: true,
    pauseInFocus: true,
  },
};

const gfxConfig = { ...(isTouchOrSmall ? GFX_PRESETS.low : GFX_PRESETS.default) };
try {
  const savedRes = localStorage.getItem(RES_STORAGE_KEY);
  const savedGfx = localStorage.getItem(GFX_STORAGE_KEY);
  if (savedRes && RES_PRESETS[savedRes] && savedGfx) gfxConfig.res = savedRes;
  if (savedGfx) {
    const parsed = JSON.parse(savedGfx);
    if (parsed.res && RES_PRESETS[parsed.res]) gfxConfig.res = parsed.res;
    if (typeof parsed.liveScreens === 'boolean') gfxConfig.liveScreens = parsed.liveScreens;
    if (typeof parsed.weatherFx === 'boolean') gfxConfig.weatherFx = parsed.weatherFx;
    if (typeof parsed.extraAnims === 'boolean') gfxConfig.extraAnims = parsed.extraAnims;
    if (typeof parsed.fog === 'boolean') gfxConfig.fog = parsed.fog;
    if (typeof parsed.rareEvents === 'boolean') gfxConfig.rareEvents = parsed.rareEvents;
    if (typeof parsed.pauseInFocus === 'boolean') gfxConfig.pauseInFocus = parsed.pauseInFocus;
  }
} catch {}
let activeResKey = gfxConfig.res;
let statusVisible = false;

const NOTEBOOK_STORAGE_KEY = 'bancada84_room_notebook_v1';
try {
  const savedNotes = localStorage.getItem(NOTEBOOK_STORAGE_KEY);
  if (savedNotes !== null) notebookText.value = savedNotes;
} catch {}

let notebookSaveTimer = null;
notebookText.addEventListener('input', () => {
  notebookStatus.textContent = 'Salvando...';
  if (notebookSaveTimer) clearTimeout(notebookSaveTimer);
  notebookSaveTimer = setTimeout(() => {
    try {
      localStorage.setItem(NOTEBOOK_STORAGE_KEY, notebookText.value);
      notebookStatus.textContent = 'Salvo';
    } catch {
      notebookStatus.textContent = 'Erro ao salvar';
    }
  }, 180);
});

notebookCloseBtn.addEventListener('click', closeNotebook);
phoneHangupBtn.addEventListener('click', closePhone);
phoneKeypad.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-digit]');
  if (!btn) return;
  pressPhoneDigit(btn.dataset.digit);
});

const roomAudio = createRoomAudio();

function updateMuteUI() {
  const isMuted = roomAudio.isMuted();
  muteBtn.textContent = isMuted ? 'MUDO [M]' : 'SOM [M]';
  muteBtn.classList.toggle('muted', isMuted);
  syncMixerUI();
}

const MIXER_CHANNELS = ['ambient', 'rain', 'tv', 'radio', 'sfx'];

function syncMixerUI() {
  const state = roomAudio.getMixerState();
  for (const ch of MIXER_CHANNELS) {
    const slider = document.getElementById(`mix-${ch}`);
    const btn = audioMixerPanel.querySelector(`[data-mute="${ch}"]`);
    if (slider && state[ch]) slider.value = String(state[ch].volume);
    if (btn && state[ch]) {
      btn.textContent = state[ch].muted ? 'OFF' : 'ON';
      btn.classList.toggle('muted', state[ch].muted);
    }
  }
}

function toggleMixerPanel() {
  const willOpen = !audioMixerPanel.classList.contains('open');
  if (willOpen) {
    configPanel.classList.remove('open');
    configToggle.classList.remove('open');
  }
  audioMixerPanel.classList.toggle('open', willOpen);
  audioMixerToggle.classList.toggle('open', willOpen);
  if (willOpen) syncMixerUI();
}

function toggleConfigPanel() {
  const willOpen = !configPanel.classList.contains('open');
  if (willOpen) {
    audioMixerPanel.classList.remove('open');
    audioMixerToggle.classList.remove('open');
  }
  configPanel.classList.toggle('open', willOpen);
  configToggle.classList.toggle('open', willOpen);
  if (willOpen) syncConfigUI();
}

function saveGfxConfig() {
  try {
    localStorage.setItem(GFX_STORAGE_KEY, JSON.stringify(gfxConfig));
    localStorage.setItem(RES_STORAGE_KEY, gfxConfig.res);
  } catch {}
}

function detectGfxPreset() {
  for (const [name, p] of Object.entries(GFX_PRESETS)) {
    if (
      gfxConfig.res === p.res &&
      gfxConfig.liveScreens === p.liveScreens &&
      gfxConfig.weatherFx === p.weatherFx &&
      gfxConfig.extraAnims === p.extraAnims &&
      gfxConfig.fog === p.fog &&
      gfxConfig.rareEvents === p.rareEvents &&
      gfxConfig.pauseInFocus === p.pauseInFocus
    ) {
      return name;
    }
  }
  return '';
}

function syncConfigUI() {
  cfgLiveScreens.checked = gfxConfig.liveScreens;
  cfgWeatherFx.checked = gfxConfig.weatherFx;
  cfgExtraAnims.checked = gfxConfig.extraAnims;
  cfgFog.checked = gfxConfig.fog;
  cfgRareEvents.checked = gfxConfig.rareEvents;
  cfgPauseFocus.checked = gfxConfig.pauseInFocus;
  for (const btn of cfgResButtons) {
    btn.classList.toggle('active', btn.dataset.cfgRes === gfxConfig.res);
  }
  const activePreset = detectGfxPreset();
  for (const btn of cfgPresetButtons) {
    btn.classList.toggle('active', btn.dataset.preset === activePreset);
  }
}

function applyGfxFog() {
  if (typeof roomFog !== 'undefined') {
    scene.fog = gfxConfig.fog ? roomFog : null;
  }
}

function updateStatusHud() {
  if (!statusVisible) return;
  const preset = TIME_PRESETS[timePresetIndex];
  stTime.textContent = `${preset.name} · ${preset.clockText}`;
  stWeather.textContent = rainEnabled ? 'Chuva' : 'Limpo';
  stTv.textContent = tvDevice.userData.isPowered() ? 'ON' : 'OFF';
  stRadio.textContent = `${roomAudio.getRadioBand()}`;
  stModem.textContent = bridgeState.modemConnected ? 'CONECT.' : 'IDLE';
  stK7.textContent = bridgeState.k7Playing ? 'TOCANDO' : 'PARADO';
  stLight.textContent = lightsOn ? 'ACESA' : 'APAGADA';
}

configToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleConfigPanel();
});

cfgOpenAudio.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMixerPanel();
});

for (const btn of cfgPresetButtons) {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = GFX_PRESETS[btn.dataset.preset];
    if (!p) return;
    Object.assign(gfxConfig, p);
    applyResolution(gfxConfig.res);
    applyGfxFog();
    saveGfxConfig();
    syncConfigUI();
  });
}

for (const btn of cfgResButtons) {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    applyResolution(btn.dataset.cfgRes);
    syncConfigUI();
  });
}

cfgLiveScreens.addEventListener('change', () => {
  gfxConfig.liveScreens = cfgLiveScreens.checked;
  saveGfxConfig();
  syncConfigUI();
});
cfgWeatherFx.addEventListener('change', () => {
  gfxConfig.weatherFx = cfgWeatherFx.checked;
  saveGfxConfig();
  syncConfigUI();
});
cfgExtraAnims.addEventListener('change', () => {
  gfxConfig.extraAnims = cfgExtraAnims.checked;
  saveGfxConfig();
  syncConfigUI();
});
cfgFog.addEventListener('change', () => {
  gfxConfig.fog = cfgFog.checked;
  applyGfxFog();
  saveGfxConfig();
  syncConfigUI();
});
cfgRareEvents.addEventListener('change', () => {
  gfxConfig.rareEvents = cfgRareEvents.checked;
  saveGfxConfig();
  syncConfigUI();
});
cfgPauseFocus.addEventListener('change', () => {
  gfxConfig.pauseInFocus = cfgPauseFocus.checked;
  saveGfxConfig();
  syncConfigUI();
});

audioMixerToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  roomAudio.unlock();
  toggleMixerPanel();
});

for (const ch of MIXER_CHANNELS) {
  const slider = document.getElementById(`mix-${ch}`);
  const btn = audioMixerPanel.querySelector(`[data-mute="${ch}"]`);
  if (slider) {
    slider.addEventListener('input', (e) => {
      e.stopPropagation();
      roomAudio.unlock();
      roomAudio.setChannelVolume(ch, slider.value);
    });
  }
  if (btn) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      roomAudio.unlock();
      roomAudio.toggleChannelMute(ch);
      updateMuteUI();
    });
  }
}

function applyResolution(resKey) {
  const preset = RES_PRESETS[resKey] || RES_PRESETS['480x270'];
  activeResKey = RES_PRESETS[resKey] ? resKey : '480x270';
  gfxConfig.res = activeResKey;
  const [w, h] = preset;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  for (const btn of resButtons) {
    btn.classList.toggle('active', btn.dataset.res === activeResKey);
  }
  for (const btn of cfgResButtons) {
    btn.classList.toggle('active', btn.dataset.cfgRes === activeResKey);
  }
  saveGfxConfig();
}

for (const btn of resButtons) {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    applyResolution(btn.dataset.res);
  });
}

syncMixerUI();

muteBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  roomAudio.toggleMute();
  updateMuteUI();
});

radioHissBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const enabled = roomAudio.toggleRadioHiss();
  radioHissBtn.classList.toggle('active', enabled);
});

radioBandBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  roomAudio.unlock();
  const next = roomAudio.getRadioBand() === 'FM' ? 'AM' : 'FM';
  roomAudio.setRadioBand(next);
});

roomAudio.setRadioStateListener((state) => {
  radioTrack.textContent =
    state.band === 'AM'
      ? 'AM · Onda média (drift)'
      : 'FM · Estática suave';
  radioBandBtn.textContent = state.band || 'FM';
  radioBandBtn.classList.toggle('active', true);
  radioHissBtn.classList.toggle('active', state.hissEnabled);
  updateStatusHud();
});

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(RENDER_WIDTH, RENDER_HEIGHT, false);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const BG_COLOR = 0x0b0a0c;
scene.background = new THREE.Color(BG_COLOR);
const roomFog = new THREE.Fog(BG_COLOR, 2.2, 9.5);
scene.fog = gfxConfig.fog ? roomFog : null;
syncConfigUI();

const camera = new THREE.PerspectiveCamera(
  70,
  RENDER_WIDTH / RENDER_HEIGHT,
  0.05,
  25
);
camera.position.set(0, EYE_HEIGHT, 1.85);
applyResolution(activeResKey);

// Ciclos de iluminação para passagem de tempo na cama
const TIME_PRESETS = [
  {
    name: 'Noite',
    clockText: '23:40',
    bg: 0x0b0a0c,
    fogNear: 2.2,
    fogFar: 9.5,
    ambientColor: 0x2f4058,
    ambientIntensity: 0.42,
    ceilingColor: 0xffb878,
    ceilingIntensity: 3.4,
    frontColor: 0xd9e6f2,
    frontIntensity: 1.8,
    lampIntensity: 6.5,
    bulbEmissive: 1.5,
    windowColor: 0x0b1424,
    windowEmissive: 0x162a4a,
    windowEmissiveIntensity: 0.7,
    windowLightColor: 0x3b588c,
    windowLightIntensity: 0.7,
  },
  {
    name: 'Madrugada',
    clockText: '03:15',
    bg: 0x060a14,
    fogNear: 1.8,
    fogFar: 8.2,
    ambientColor: 0x1d2d4a,
    ambientIntensity: 0.3,
    ceilingColor: 0x6b82b5,
    ceilingIntensity: 1.25,
    frontColor: 0x8ea9d6,
    frontIntensity: 1.05,
    lampIntensity: 4.6,
    bulbEmissive: 1.2,
    windowColor: 0x13243b,
    windowEmissive: 0x284b7a,
    windowEmissiveIntensity: 0.95,
    windowLightColor: 0x5478b5,
    windowLightIntensity: 1.4,
  },
  {
    name: 'Manhã',
    clockText: '07:30',
    bg: 0x2b2722,
    fogNear: 3.4,
    fogFar: 12.5,
    ambientColor: 0xd9cbb8,
    ambientIntensity: 1.05,
    ceilingColor: 0xfff0d4,
    ceilingIntensity: 8.5,
    frontColor: 0xfff5e6,
    frontIntensity: 2.8,
    lampIntensity: 1.4,
    bulbEmissive: 0.35,
    windowColor: 0xffe8c2,
    windowEmissive: 0xffdfb0,
    windowEmissiveIntensity: 1.65,
    windowLightColor: 0xffe0ad,
    windowLightIntensity: 5.2,
  },
];

let timePresetIndex = 0;
let isPassingTime = false;
let lightsOn = true;
let nightLampOn = true;
let rainEnabled = false;
let nextLightningAt = 16;
let lightningFlash = 0;
let hoveredTvPowerBtn = false;

// Eventos raros noturnos (60–150s)
let nextRareEventAt = 60 + Math.random() * 90;
let headlightProgress = -1;
let modemPingUntil = 0;
let flickerUntil = 0;

// Estado sincronizado via postMessage do iframe (ponte leve)
const bridgeState = {
  modemConnected: false,
  k7Playing: false,
  tvOn: true,
  tvChannel: null,
  tapeNames: ['Fita A (01)', 'Fita B (02)', 'Fita C (03)'],
};
let pendingTapeIndex = null;
let lastActivityMs = performance.now();

function markUserActivity() {
  lastActivityMs = performance.now();
}
window.addEventListener('mousemove', markUserActivity, { passive: true });

// Estado do Modo Foco: 'roam' | 'focusing' | 'focused' | 'returning' | 'notebook'
let mode = 'roam';
let activeDevice = null;
let overlayShown = false;

const savedPosition = new THREE.Vector3();
const savedQuaternion = new THREE.Quaternion();
const focusTargetPos = new THREE.Vector3();
const focusTargetQuat = new THREE.Quaternion();

const LERP_SPEED = 8;

const controls = new PointerLockControls(camera, renderer.domElement);

function interactWithHovered() {
  if (!hoveredDevice) return;
  const id = hoveredDevice.userData.deviceId;
  if (id === 'bed') {
    passTimeOnBed();
  } else if (id === 'light-switch') {
    toggleRoomLights();
  } else if (id === 'night-lamp') {
    toggleNightLamp();
  } else if (id === 'notebook') {
    openNotebook();
  } else if (id === 'phone') {
    openPhone();
  } else if (id === 'k7-tape') {
    pendingTapeIndex = hoveredDevice.userData.tapeIndex ?? 0;
    enterFocusMode(k7DeckDevice);
  } else if (id === 'tv' && hoveredTvPowerBtn) {
    toggleTvPower();
  } else {
    pendingTapeIndex = null;
    enterFocusMode(hoveredDevice);
  }
}

// Controles touch (D-pad, arrastar 1 dedo para olhar, botões de ação)
let touchLookId = null;
let touchLookX = 0;
let touchLookY = 0;
const touchEuler = new THREE.Euler(0, 0, 0, 'YXZ');

if (touchDpad) {
  const bindDirBtn = (btn) => {
    const dir = btn.dataset.dir;
    if (!dir) return;
    const setActive = (val) => {
      roomAudio.unlock();
      keys[dir] = val;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setActive(true);
    });
    const end = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setActive(false);
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('pointerleave', end);
  };
  touchDpad.querySelectorAll('button[data-dir]').forEach(bindDirBtn);
}

if (touchUseBtn) {
  touchUseBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    roomAudio.unlock();
    if (mode === 'roam') interactWithHovered();
  });
}

if (touchBackBtn) {
  touchBackBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mode === 'focusing' || mode === 'focused') exitFocusMode();
    else if (mode === 'notebook') closeNotebook();
    else if (mode === 'phone') closePhone();
  });
}

if (touchConfigBtn) {
  touchConfigBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleConfigPanel();
  });
}

if (touchAudioBtn) {
  touchAudioBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    roomAudio.unlock();
    toggleMixerPanel();
  });
}

renderer.domElement.addEventListener('touchstart', (e) => {
  roomAudio.unlock();
  if (mode !== 'roam' || e.changedTouches.length === 0) return;
  if (touchLookId !== null) return;
  const t = e.changedTouches[0];
  touchLookId = t.identifier;
  touchLookX = t.clientX;
  touchLookY = t.clientY;
  hint.classList.add('hidden');
}, { passive: true });

renderer.domElement.addEventListener('touchmove', (e) => {
  if (mode !== 'roam' || touchLookId === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier !== touchLookId) continue;
    const dx = t.clientX - touchLookX;
    const dy = t.clientY - touchLookY;
    touchLookX = t.clientX;
    touchLookY = t.clientY;
    touchEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    touchEuler.y -= dx * 0.0045;
    touchEuler.x = THREE.MathUtils.clamp(touchEuler.x - dy * 0.0045, -1.25, 1.25);
    camera.quaternion.setFromEuler(touchEuler);
    markUserActivity();
    break;
  }
}, { passive: true });

renderer.domElement.addEventListener('touchend', (e) => {
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === touchLookId) {
      touchLookId = null;
      break;
    }
  }
}, { passive: true });

renderer.domElement.addEventListener('touchcancel', () => {
  touchLookId = null;
}, { passive: true });

function updateTouchHudState() {
  if (touchUseBtn) {
    touchUseBtn.classList.toggle('visible', mode === 'roam' && Boolean(hoveredDevice));
  }
  if (touchBackBtn) {
    const showBack =
      mode === 'focusing' || mode === 'focused' || mode === 'notebook' || mode === 'phone';
    touchBackBtn.classList.toggle('visible', showBack);
  }
}

renderer.domElement.addEventListener('click', () => {
  roomAudio.unlock();
  if (mode !== 'roam') return;

  if (isTouchOrSmall) {
    hint.classList.add('hidden');
    return;
  }

  if (!controls.isLocked) {
    controls.lock();
    return;
  }

  interactWithHovered();
});

controls.addEventListener('lock', () => {
  if (mode === 'roam') {
    hint.classList.add('hidden');
  }
});

controls.addEventListener('unlock', () => {
  clearMovementKeys();
  if (mode === 'roam') {
    hint.classList.remove('hidden');
  }
});

// Helper: apenas BoxGeometry para toda a cena
function makeBox(w, h, d, color, x, y, z, materialOptions = {}) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const { roughness, metalness, flatShading, ...lambertOptions } = materialOptions;
  const material = new THREE.MeshLambertMaterial({
    color,
    ...lambertOptions,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

// Iluminação: AmbientLight fria baixa + preenchimento suave na frente da bancada/TV
const ambientLight = new THREE.AmbientLight(0x2f4058, 0.42);
scene.add(ambientLight);

// Preenchimento sutil acima do quarto para legibilidade com a neblina
const ceilingFill = new THREE.PointLight(0xffb878, 3.4, 8.5, 1.8);
ceilingFill.position.set(0, 2.6, -0.6);
scene.add(ceilingFill);

// Luz frontal bem fraca na frente da TV/mesa para destacar a silhueta dos aparelhos
const frontFillLight = new THREE.PointLight(0xd9e6f2, 1.8, 4.2, 1.8);
frontFillLight.position.set(0, DESK.height + 0.65, DESK.z + 1.05);
scene.add(frontFillLight);

// Texturas procedurais pixeladas do ambiente
const floorTex = createFloorTexture({ repeatX: 6, repeatY: 6 });
const wallTexNorthSouth = createWallpaperTexture({ repeatX: 4, repeatY: 2 });
const wallTexEastWest = createWallpaperTexture({ repeatX: 4, repeatY: 2, seed: 198409 });
const deskWoodTex = createWoodTexture({ repeatX: 3, repeatY: 1, seed: 1984 });

// Estrutura do quarto (chão, 4 paredes, teto)
const floor = makeBox(
  ROOM_WIDTH + WALL_THICKNESS * 2,
  WALL_THICKNESS,
  ROOM_DEPTH + WALL_THICKNESS * 2,
  0xffffff,
  0,
  -WALL_THICKNESS / 2,
  0,
  { map: floorTex, roughness: 0.95 }
);
scene.add(floor);

const ceiling = makeBox(
  ROOM_WIDTH + WALL_THICKNESS * 2,
  WALL_THICKNESS,
  ROOM_DEPTH + WALL_THICKNESS * 2,
  0x575247,
  0,
  ROOM_HEIGHT + WALL_THICKNESS / 2,
  0
);
scene.add(ceiling);

const northWall = makeBox(
  ROOM_WIDTH + WALL_THICKNESS * 2,
  ROOM_HEIGHT,
  WALL_THICKNESS,
  0xffffff,
  0,
  ROOM_HEIGHT / 2,
  -HALF_D - WALL_THICKNESS / 2,
  { map: wallTexNorthSouth, roughness: 0.95 }
);
const southWall = makeBox(
  ROOM_WIDTH + WALL_THICKNESS * 2,
  ROOM_HEIGHT,
  WALL_THICKNESS,
  0xffffff,
  0,
  ROOM_HEIGHT / 2,
  HALF_D + WALL_THICKNESS / 2,
  { map: wallTexNorthSouth, roughness: 0.95 }
);
const westWall = makeBox(
  WALL_THICKNESS,
  ROOM_HEIGHT,
  ROOM_DEPTH,
  0xf2ede4,
  -HALF_W - WALL_THICKNESS / 2,
  ROOM_HEIGHT / 2,
  0,
  { map: wallTexEastWest, roughness: 0.95 }
);
const eastWall = makeBox(
  WALL_THICKNESS,
  ROOM_HEIGHT,
  ROOM_DEPTH,
  0xf2ede4,
  HALF_W + WALL_THICKNESS / 2,
  ROOM_HEIGHT / 2,
  0,
  { map: wallTexEastWest, roughness: 0.95 }
);
scene.add(northWall, southWall, westWall, eastWall);

// Bancada técnica em dois níveis (tampo principal + gaveteiro + prateleira elevada)
const workbench = createWorkbench(DESK);
scene.add(workbench);
const SHELF_TOP_Y = workbench.userData.shelfTopY;
const SHELF_Z = workbench.userData.shelfWorldZ;

// Luminária de mesa no canto frontal direito da bancada
const deskLamp = createDeskLamp();
deskLamp.position.set(1.98, DESK.height, -2.04);
scene.add(deskLamp);

// Cadeira retrô anos 80 em frente à bancada
const retroChair = createRetroChair();
retroChair.position.set(CHAIR_POS.x, 0, CHAIR_POS.z);
retroChair.rotation.y = 0.42;
scene.add(retroChair);

// Aparelhos low-poly procedurais da Bancada-84 + cama interativa
const devices = [];

function placeDevice(group, x, z, scale = 1.15, supportY = DESK.height) {
  group.scale.setScalar(scale);
  group.position.set(x, supportY, z);
  group.updateMatrixWorld(true);

  // Garante que a base real do grupo encoste perfeitamente na superfície de apoio
  const bounds = new THREE.Box3().setFromObject(group);
  group.position.y += supportY - bounds.min.y;
  group.updateMatrixWorld(true);

  scene.add(group);
  devices.push(group);
  return group;
}

// Nível principal (y = DESK.height): modem, terminal, k7-deck (+ fitas)
const modemDevice = placeDevice(createModemDevice(), -1.62, -2.12, 1.18, DESK.height);
const terminalDevice = placeDevice(createTerminalDevice(), -0.78, -2.14, 1.12, DESK.height);
const k7DeckDevice = placeDevice(createK7DeckDevice(), 0.34, -2.12, 1.18, DESK.height);
const k7WorldPos = new THREE.Vector3();
new THREE.Box3().setFromObject(k7DeckDevice).getCenter(k7WorldPos);

const cassetteStack = createCassetteStack();
cassetteStack.position.set(0.8, DESK.height, -2.1);
cassetteStack.updateMatrixWorld(true);
const stackBounds = new THREE.Box3().setFromObject(cassetteStack);
cassetteStack.position.y += DESK.height - stackBounds.min.y;
scene.add(cassetteStack);
if (Array.isArray(cassetteStack.userData.tapes)) {
  for (const tape of cassetteStack.userData.tapes) {
    devices.push(tape);
  }
}

// Prateleira elevada (y = SHELF_TOP_Y): scope, tv, pilha rf-deck + tx-deck, radio
const scopeDevice = placeDevice(createScopeDevice(), -1.66, SHELF_Z, 1.12, SHELF_TOP_Y);
const tvDevice = placeDevice(createTvDevice(), -0.48, SHELF_Z + 0.01, 1.15, SHELF_TOP_Y);
const tvWorldPos = new THREE.Vector3();
new THREE.Box3().setFromObject(tvDevice).getCenter(tvWorldPos);

const rfDeck = placeDevice(createRfDeckDevice(), 0.68, SHELF_Z, 1.12, SHELF_TOP_Y);
const rfBounds = new THREE.Box3().setFromObject(rfDeck);
placeDevice(createTxDeckDevice(), 0.68, SHELF_Z, 1.12, rfBounds.max.y);

const radioDevice = placeDevice(createRadioDevice(), 1.72, SHELF_Z, 1.12, SHELF_TOP_Y);
const radioWorldPos = new THREE.Vector3();
new THREE.Box3().setFromObject(radioDevice).getCenter(radioWorldPos);

// Cama low-poly interativa encostada na parede oeste
placeDevice(createBed(), BED.x, BED.z, 1.0, 0);

// Criado-mudo baixo ao lado da cama + ventilador + abajur independente
const nightstand = createNightstand();
nightstand.position.set(NIGHTSTAND.x, 0, NIGHTSTAND.z);
scene.add(nightstand);

const deskFan = createDeskFan();
deskFan.position.set(NIGHTSTAND.x + 0.11, 0.54, NIGHTSTAND.z - 0.11);
deskFan.rotation.y = Math.PI * 0.62;
scene.add(deskFan);

const nightLamp = createNightLamp();
nightLamp.position.set(NIGHTSTAND.x - 0.1, 0.54, NIGHTSTAND.z + 0.1);
scene.add(nightLamp);
devices.push(nightLamp);

// Janela low-poly na parede leste reagindo ao ciclo de tempo e chuva
const roomWindow = createWindow();
roomWindow.position.set(HALF_W - 0.01, 1.65, -0.35);
roomWindow.rotation.y = -Math.PI / 2;
scene.add(roomWindow);
const windowWorldPos = new THREE.Vector3();
roomWindow.getWorldPosition(windowWorldPos);

// Porta fechada na parede leste (fechando o cômodo, livre da janela)
const roomDoor = createDoor();
roomDoor.position.set(HALF_W - 0.01, 0, 1.78);
roomDoor.rotation.y = -Math.PI / 2;
scene.add(roomDoor);

// Interruptor de luz na parede perto da porta (deviceId: 'light-switch')
const lightSwitch = createLightSwitch();
lightSwitch.position.set(HALF_W - 0.015, 1.24, 1.12);
lightSwitch.rotation.y = -Math.PI / 2;
scene.add(lightSwitch);
devices.push(lightSwitch);

// Relógio digital movido para a parede da cabeceira da cama (parede oeste)
const wallClock = createWallClock();
wallClock.position.set(-HALF_W + 0.045, 1.56, 2.05);
wallClock.rotation.y = Math.PI / 2;
scene.add(wallClock);

// Pôster retrô e mapa de frequências na parede oposta à bancada (parede sul)
const freqPoster = createFrequencyPoster();
freqPoster.position.set(-1.12, 1.86, HALF_D - 0.015);
freqPoster.rotation.y = Math.PI;
scene.add(freqPoster);

const retroPoster = createRetroPoster();
retroPoster.position.set(1.12, 1.86, HALF_D - 0.015);
retroPoster.rotation.y = Math.PI;
scene.add(retroPoster);

// Tapete retangular pixelado no centro ligando cama, cadeira e bancada
const rug = createRug({ width: 3.3, depth: 2.8 });
rug.position.set(-0.22, 0.007, 0.25);
scene.add(rug);

// Lixeira baixa embaixo da bancada (fora da área da cadeira)
const trashBin = createTrashBin();
trashBin.position.set(-1.7, 0, -2.18);
scene.add(trashBin);

// Caixote baixo de fitas K7 no canto sudeste livre
const tapeCrate = createTapeCrate();
tapeCrate.position.set(2.44, 0, 2.58);
tapeCrate.rotation.y = -0.35;
scene.add(tapeCrate);

// Detalhes estáticos leves: régua de tomadas + cabos, caneca, porta-lápis, rodapé e calha no teto
const powerStrip = createPowerStripAndCables();
powerStrip.position.set(-0.25, 0, -2.55);
scene.add(powerStrip);

const coffeeMug = createMug();
coffeeMug.position.set(1.62, DESK.height, -1.96);
coffeeMug.rotation.y = -0.6;
scene.add(coffeeMug);

const pencilCup = createPencilCup();
pencilCup.position.set(1.74, DESK.height, -2.14);
scene.add(pencilCup);

const deskPhone = createDeskPhone();
deskPhone.position.set(-0.2, DESK.height, -1.96);
deskPhone.updateMatrixWorld(true);
const phoneBounds = new THREE.Box3().setFromObject(deskPhone);
deskPhone.position.y += DESK.height - phoneBounds.min.y;
scene.add(deskPhone);
devices.push(deskPhone);

scene.add(createBaseboards(ROOM_WIDTH, ROOM_DEPTH));
scene.add(createCeilingFixture(ROOM_HEIGHT));

// Detalhes nos cantos livres da mesa principal (caderno clicável + pilha de disquetes)
const notebook = createOpenNotebook();
notebook.position.set(1.32, DESK.height, -2.02);
notebook.rotation.y = -0.22;
notebook.updateMatrixWorld(true);
const notebookBounds = new THREE.Box3().setFromObject(notebook);
notebook.position.y += DESK.height - notebookBounds.min.y;
scene.add(notebook);
devices.push(notebook);

const floppyStack = createFloppyStack();
floppyStack.position.set(-1.98, DESK.height, -2.04);
floppyStack.updateMatrixWorld(true);
const floppyBounds = new THREE.Box3().setFromObject(floppyStack);
floppyStack.position.y += DESK.height - floppyBounds.min.y;
scene.add(floppyStack);

// Aplica o ciclo de luz inicial (Noite)
function applyTimePreset(preset) {
  scene.background.setHex(preset.bg);
  roomFog.color.setHex(preset.bg);
  roomFog.near = preset.fogNear;
  roomFog.far = preset.fogFar;
  applyGfxFog();

  ambientLight.color.setHex(preset.ambientColor);
  ambientLight.intensity = lightsOn ? preset.ambientIntensity : Math.min(0.14, preset.ambientIntensity * 0.25);

  ceilingFill.color.setHex(preset.ceilingColor);
  ceilingFill.intensity = lightsOn ? preset.ceilingIntensity : 0;

  frontFillLight.color.setHex(preset.frontColor);
  frontFillLight.intensity = lightsOn ? preset.frontIntensity : 0;

  if (deskLamp.userData.lampLight) {
    deskLamp.userData.lampLight.intensity = lightsOn ? preset.lampIntensity : 0;
  }
  if (deskLamp.userData.bulbMat) {
    deskLamp.userData.bulbMat.emissiveIntensity = lightsOn ? preset.bulbEmissive : 0.05;
  }

  if (roomWindow.userData.glassMat) {
    roomWindow.userData.glassMat.color.setHex(0xffffff);
    roomWindow.userData.glassMat.emissive.setHex(preset.windowEmissive);
    roomWindow.userData.glassMat.emissiveIntensity = preset.windowEmissiveIntensity;
  }
  if (roomWindow.userData.windowLight) {
    roomWindow.userData.windowLight.color.setHex(preset.windowLightColor);
    roomWindow.userData.windowLight.intensity = preset.windowLightIntensity;
  }
  if (roomWindow.userData.updateWeather) {
    const skyHex = `#${preset.windowEmissive.toString(16).padStart(6, '0')}`;
    roomWindow.userData.updateWeather(performance.now() * 0.001, rainEnabled, skyHex);
  }

  if (lightSwitch.userData.setOn) {
    lightSwitch.userData.setOn(lightsOn);
  }

  if (wallClock.userData.setTimeText && preset.clockText) {
    wallClock.userData.setTimeText(preset.clockText);
  }
}
applyTimePreset(TIME_PRESETS[timePresetIndex]);

function toggleRoomLights() {
  roomAudio.unlock();
  roomAudio.playClick(lightsOn);
  lightsOn = !lightsOn;
  applyTimePreset(TIME_PRESETS[timePresetIndex]);
  updateHoverLabel();
}

function toggleNightLamp() {
  roomAudio.unlock();
  nightLampOn = !nightLampOn;
  if (nightLamp.userData.setOn) nightLamp.userData.setOn(nightLampOn);
  roomAudio.playClick(nightLampOn);
  updateHoverLabel();
}

function toggleTvPower() {
  roomAudio.unlock();
  const next = !tvDevice.userData.isPowered();
  tvDevice.userData.setPowered(next);
  roomAudio.setTvOn(next);
  roomAudio.playClick(next);
  updateHoverLabel();
}

function toggleRain() {
  roomAudio.unlock();
  rainEnabled = !rainEnabled;
  roomAudio.setRainEnabled(rainEnabled);
  applyTimePreset(TIME_PRESETS[timePresetIndex]);
}

// Controles de movimento WASD
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
};

function clearMovementKeys() {
  keys.forward = false;
  keys.backward = false;
  keys.left = false;
  keys.right = false;
}

function setKey(code, pressed) {
  switch (code) {
    case 'KeyW':
      keys.forward = pressed;
      break;
    case 'KeyS':
      keys.backward = pressed;
      break;
    case 'KeyA':
      keys.left = pressed;
      break;
    case 'KeyD':
      keys.right = pressed;
      break;
    default:
      break;
  }
}

window.addEventListener('keydown', (e) => {
  markUserActivity();

  if (mode === 'notebook') {
    if (e.code === 'Escape') {
      closeNotebook();
    }
    return;
  }

  if (mode === 'phone') {
    if (e.code === 'Escape') {
      closePhone();
      return;
    }
    if (/^[0-9*#]$/.test(e.key)) {
      pressPhoneDigit(e.key);
    }
    return;
  }

  if (e.code === 'KeyM') {
    roomAudio.toggleMute();
    updateMuteUI();
    return;
  }

  if (e.code === 'KeyN') {
    toggleMixerPanel();
    return;
  }

  if (e.code === 'KeyG') {
    toggleConfigPanel();
    return;
  }

  if (e.code === 'Tab') {
    e.preventDefault();
    statusVisible = !statusVisible;
    statusHud.classList.toggle('visible', statusVisible);
    updateStatusHud();
    return;
  }

  if (e.code === 'Escape') {
    if (mode === 'focusing' || mode === 'focused') {
      exitFocusMode();
    }
    return;
  }

  if (e.code === 'KeyT' && mode === 'roam') {
    if (hoveredDevice?.userData.deviceId === 'tv' || camera.position.distanceTo(tvWorldPos) < 2.6) {
      toggleTvPower();
    }
    return;
  }

  if (e.code === 'KeyC' && mode === 'roam') {
    toggleRain();
    return;
  }

  if (e.code === 'KeyE' && mode === 'roam' && controls.isLocked && hoveredDevice) {
    const id = hoveredDevice.userData.deviceId;
    if (id === 'bed') {
      passTimeOnBed();
    } else if (id === 'light-switch') {
      toggleRoomLights();
    } else if (id === 'night-lamp') {
      toggleNightLamp();
    } else if (id === 'notebook') {
      openNotebook();
    } else if (id === 'tv' && hoveredTvPowerBtn) {
      toggleTvPower();
    } else {
      enterFocusMode(hoveredDevice);
    }
    return;
  }

  setKey(e.code, true);
});
window.addEventListener('keyup', (e) => setKey(e.code, false));
window.addEventListener('blur', clearMovementKeys);

focusBackBtn.addEventListener('click', exitFocusMode);

// Permite sair do Modo Foco com ESC mesmo quando o foco do teclado está no iframe
focusFrame.addEventListener('load', () => {
  try {
    focusFrame.contentWindow.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && (mode === 'focusing' || mode === 'focused')) {
        exitFocusMode();
      }
    });
  } catch {
    // Ignora caso o navegador restrinja acesso ao iframe
  }
});

// Colisão simples nos limites do quarto, bancada, cadeira e cama
const DESK_MIN_X = DESK.x - DESK.width / 2 - PLAYER_RADIUS;
const DESK_MAX_X = DESK.x + DESK.width / 2 + PLAYER_RADIUS;
const DESK_MIN_Z = DESK.z - DESK.depth / 2 - PLAYER_RADIUS;
const DESK_MAX_Z = DESK.z + DESK.depth / 2 + PLAYER_RADIUS;

const BED_MIN_X = BED.x - BED.width / 2 - PLAYER_RADIUS;
const BED_MAX_X = BED.x + BED.width / 2 + PLAYER_RADIUS;
const BED_MIN_Z = BED.z - BED.length / 2 - PLAYER_RADIUS;
const BED_MAX_Z = BED.z + BED.length / 2 + PLAYER_RADIUS;

const NS_MIN_X = NIGHTSTAND.x - NIGHTSTAND.width / 2 - PLAYER_RADIUS;
const NS_MAX_X = NIGHTSTAND.x + NIGHTSTAND.width / 2 + PLAYER_RADIUS;
const NS_MIN_Z = NIGHTSTAND.z - NIGHTSTAND.depth / 2 - PLAYER_RADIUS;
const NS_MAX_Z = NIGHTSTAND.z + NIGHTSTAND.depth / 2 + PLAYER_RADIUS;

function pushOutAABB(pos, minX, maxX, minZ, maxZ) {
  if (pos.x <= minX || pos.x >= maxX || pos.z <= minZ || pos.z >= maxZ) return;

  const pushLeft = pos.x - minX;
  const pushRight = maxX - pos.x;
  const pushBack = pos.z - minZ;
  const pushFront = maxZ - pos.z;
  const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);

  if (minPush === pushFront) pos.z = maxZ;
  else if (minPush === pushBack) pos.z = minZ;
  else if (minPush === pushLeft) pos.x = minX;
  else pos.x = maxX;
}

function applyCollisions() {
  const pos = camera.position;

  // Limites das 4 paredes
  pos.x = THREE.MathUtils.clamp(pos.x, -HALF_W + PLAYER_RADIUS, HALF_W - PLAYER_RADIUS);
  pos.z = THREE.MathUtils.clamp(pos.z, -HALF_D + PLAYER_RADIUS, HALF_D - PLAYER_RADIUS);

  // Bancada, cama e criado-mudo (AABB)
  pushOutAABB(pos, DESK_MIN_X, DESK_MAX_X, DESK_MIN_Z, DESK_MAX_Z);
  pushOutAABB(pos, BED_MIN_X, BED_MAX_X, BED_MIN_Z, BED_MAX_Z);
  pushOutAABB(pos, NS_MIN_X, NS_MAX_X, NS_MIN_Z, NS_MAX_Z);

  // Cadeira retrô (círculo simples para contornar suavemente)
  const dx = pos.x - CHAIR_POS.x;
  const dz = pos.z - CHAIR_POS.z;
  const distSq = dx * dx + dz * dz;
  const minDist = CHAIR_RADIUS + PLAYER_RADIUS;
  if (distSq < minDist * minDist && distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    pos.x = CHAIR_POS.x + (dx / dist) * minDist;
    pos.z = CHAIR_POS.z + (dz / dist) * minDist;
  }

  // Reaplica limites das paredes caso a cadeira empurre para fora
  pos.x = THREE.MathUtils.clamp(pos.x, -HALF_W + PLAYER_RADIUS, HALF_W - PLAYER_RADIUS);
  pos.z = THREE.MathUtils.clamp(pos.z, -HALF_D + PLAYER_RADIUS, HALF_D - PLAYER_RADIUS);

  pos.y = EYE_HEIGHT;
}

// Raycaster no centro da tela para destacar o aparelho mirado
const raycaster = new THREE.Raycaster();
raycaster.far = 6;
const SCREEN_CENTER = new THREE.Vector2(0, 0);
let hoveredDevice = null;

// Sobe pela hierarquia para encontrar o grupo raiz do aparelho a partir de qualquer peça filha
function findDeviceGroup(object) {
  let current = object;
  let match = null;
  while (current) {
    if (current.userData && current.userData.deviceId) {
      match = current;
    }
    current = current.parent;
  }
  return match;
}

function applyDeviceHighlight(group, highlighted) {
  if (!group) return;
  const tint = group.userData.highlightColor;

  group.traverse((child) => {
    if (!child.isMesh || !child.material || !child.material.emissive) return;
    const baseColor = child.userData.baseEmissive;
    const baseIntensity = child.userData.baseEmissiveIntensity ?? 0;

    if (highlighted) {
      if (baseIntensity > 0.1) {
        // Mantém o brilho próprio de telas/LEDs, apenas realçando levemente
        child.material.emissive.copy(baseColor);
        child.material.emissiveIntensity = baseIntensity + 0.25;
      } else {
        child.material.emissive.copy(tint);
        child.material.emissiveIntensity = 0.28;
      }
    } else {
      child.material.emissive.copy(baseColor || new THREE.Color(0x000000));
      child.material.emissiveIntensity = baseIntensity;
    }
  });
}

const DEVICE_LABELS = {
  terminal: 'Terminal',
  tv: 'TV',
  'rf-deck': 'RF-Deck',
  scope: 'Osciloscópio',
  'tx-deck': 'Transmissor',
  'k7-deck': 'Deck K7',
  modem: 'Modem',
  radio: 'Rádio',
  bed: 'Cama',
  'light-switch': 'Interruptor',
  'night-lamp': 'Abajur',
  notebook: 'Caderno',
  phone: 'Telefone',
  'k7-tape': 'Fita K7',
};

function getDeviceLabel(device) {
  return (
    device.userData.deviceName ||
    DEVICE_LABELS[device.userData.deviceId] ||
    device.userData.deviceId
  );
}

function updateHoverLabel() {
  if (!hoveredDevice) return;
  const id = hoveredDevice.userData.deviceId;
  if (id === 'bed') {
    targetLabel.textContent = '[E] Descansar / Passar o tempo';
  } else if (id === 'light-switch') {
    targetLabel.textContent = lightsOn ? '[E] Apagar luzes' : '[E] Acender luzes';
  } else if (id === 'night-lamp') {
    targetLabel.textContent = nightLampOn ? '[E] Apagar abajur' : '[E] Acender abajur';
  } else if (id === 'notebook') {
    targetLabel.textContent = '[E] Abrir caderno';
  } else if (id === 'phone') {
    targetLabel.textContent = '[E] Usar telefone';
  } else if (id === 'k7-tape') {
    const idx = hoveredDevice.userData.tapeIndex ?? 0;
    const tapeName = bridgeState.tapeNames[idx] || hoveredDevice.userData.deviceName || `Fita ${idx + 1}`;
    targetLabel.textContent = `[E] Fita: ${tapeName}`;
  } else if (id === 'tv') {
    const tvOnNow = tvDevice.userData.isPowered();
    targetLabel.textContent = hoveredTvPowerBtn
      ? tvOnNow
        ? '[E] Desligar TV'
        : '[E] Ligar TV'
      : `[E] Usar TV · [T] ${tvOnNow ? 'Desligar' : 'Ligar'}`;
  } else {
    targetLabel.textContent = `[E] Usar ${getDeviceLabel(hoveredDevice)}`;
  }
}

function setHoveredDevice(device, hitObject = null) {
  const isTvBtn = Boolean(hitObject?.userData?.tvPowerButton);
  if (hoveredDevice === device && hoveredTvPowerBtn === isTvBtn) return;

  if (hoveredDevice !== device) {
    if (hoveredDevice) {
      applyDeviceHighlight(hoveredDevice, false);
    }
    hoveredDevice = device;
    if (hoveredDevice) {
      applyDeviceHighlight(hoveredDevice, true);
    }
  }
  hoveredTvPowerBtn = isTvBtn;

  if (hoveredDevice) {
    crosshair.classList.add('active');
    updateHoverLabel();
    targetLabel.classList.add('visible');
  } else {
    crosshair.classList.remove('active');
    targetLabel.textContent = '';
    targetLabel.classList.remove('visible');
  }
}

let lastRaycastMs = 0;
const RAYCAST_INTERVAL_MS = 90;

function updateRaycast(nowMs = performance.now()) {
  if (nowMs - lastRaycastMs < RAYCAST_INTERVAL_MS) return;
  lastRaycastMs = nowMs;
  raycaster.setFromCamera(SCREEN_CENTER, camera);
  const hits = raycaster.intersectObjects(devices, true);
  if (hits.length > 0) {
    setHoveredDevice(findDeviceGroup(hits[0].object), hits[0].object);
  } else {
    setHoveredDevice(null, null);
  }
}

// Caderno de campo retrô (sem iframe, salvo em localStorage)
function openNotebook() {
  if (mode !== 'roam') return;
  roomAudio.unlock();
  roomAudio.playClick(true);
  clearMovementKeys();
  setHoveredDevice(null, null);

  mode = 'notebook';
  hint.classList.add('hidden');
  crosshair.classList.add('hidden');
  notebookOverlay.classList.add('open');
  notebookOverlay.setAttribute('aria-hidden', 'false');

  if (controls.isLocked) {
    controls.unlock();
  }
  setTimeout(() => notebookText.focus(), 40);
}

function closeNotebook() {
  if (mode !== 'notebook') return;
  roomAudio.playClick(false);
  try {
    localStorage.setItem(NOTEBOOK_STORAGE_KEY, notebookText.value);
  } catch {}
  notebookOverlay.classList.remove('open');
  notebookOverlay.setAttribute('aria-hidden', 'true');
  mode = 'roam';
  crosshair.classList.remove('hidden');
  hint.classList.remove('hidden');
}

// Telefone retrô (sem iframe, discador DTMF + linha ocupada / fora de serviço)
function openPhone() {
  if (mode !== 'roam') return;
  roomAudio.unlock();
  roomAudio.playClick(true);
  clearMovementKeys();
  setHoveredDevice(null, null);

  phoneDigits = '';
  if (phoneDialTimer) clearTimeout(phoneDialTimer);
  phoneDisplay.textContent = '_';
  phoneStatus.textContent = 'LINHA ABERTA';

  mode = 'phone';
  hint.classList.add('hidden');
  crosshair.classList.add('hidden');
  phoneOverlay.classList.add('open');
  phoneOverlay.setAttribute('aria-hidden', 'false');

  if (controls.isLocked) {
    controls.unlock();
  }
  roomAudio.startPhoneDialTone();
}

function pressPhoneDigit(digit) {
  if (mode !== 'phone' || phoneDigits.length >= 12) return;
  phoneDigits += digit;
  phoneDisplay.textContent = phoneDigits;
  phoneStatus.textContent = 'DISCANDO...';
  roomAudio.playDtmf(digit);

  if (phoneDialTimer) clearTimeout(phoneDialTimer);
  phoneDialTimer = setTimeout(() => {
    if (mode !== 'phone') return;
    const special = PHONE_NUMBERS[phoneDigits];
    if (typeof special === 'function') {
      special({ phoneStatus, roomAudio });
      return;
    }
    phoneStatus.textContent = 'CHAMANDO...';
    roomAudio.playPhoneRing(() => {
      if (mode !== 'phone') return;
      const busy = Math.random() < 0.6;
      if (busy) {
        phoneStatus.textContent = 'LINHA OCUPADA';
        roomAudio.playPhoneBusy();
      } else {
        phoneStatus.textContent = 'FORA DE SERVIÇO';
        roomAudio.stopPhoneTone();
      }
    });
  }, 1500);
}

function closePhone() {
  if (mode !== 'phone') return;
  if (phoneDialTimer) {
    clearTimeout(phoneDialTimer);
    phoneDialTimer = null;
  }
  roomAudio.stopPhoneTone();
  roomAudio.playClick(false);
  phoneOverlay.classList.remove('open');
  phoneOverlay.setAttribute('aria-hidden', 'true');
  mode = 'roam';
  crosshair.classList.remove('hidden');
  hint.classList.remove('hidden');
}

// Passagem de tempo na cama (sem iframe)
function passTimeOnBed() {
  if (isPassingTime) return;
  isPassingTime = true;
  roomAudio.playClick(false);
  clearMovementKeys();
  setHoveredDevice(null);

  const nextIndex = (timePresetIndex + 1) % TIME_PRESETS.length;
  const nextPreset = TIME_PRESETS[nextIndex];

  timeFadePeriod.textContent = nextPreset.name;
  timeFade.classList.add('visible');
  timeFade.setAttribute('aria-hidden', 'false');

  setTimeout(() => {
    timePresetIndex = nextIndex;
    // Alterna chuva aleatoriamente ao passar o tempo
    rainEnabled = Math.random() < 0.5;
    roomAudio.setRainEnabled(rainEnabled);
    applyTimePreset(nextPreset);
  }, 750);

  setTimeout(() => {
    timeFade.classList.remove('visible');
    timeFade.setAttribute('aria-hidden', 'true');
  }, 1500);

  setTimeout(() => {
    isPassingTime = false;
  }, 2150);
}

// Modo Foco
const lookMatrix = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const focusLookPoint = new THREE.Vector3();

function computeFocusPose(device) {
  const localTarget = device.userData.focusTarget || new THREE.Vector3(0, 0.25, 0);
  const baseDistance = device.userData.focusDistance || 0.95;
  const distance = baseDistance * (device.scale.x || 1);

  focusLookPoint.copy(localTarget);
  device.localToWorld(focusLookPoint);

  focusTargetPos.set(
    focusLookPoint.x,
    focusLookPoint.y + 0.04,
    focusLookPoint.z + distance
  );
  lookMatrix.lookAt(focusTargetPos, focusLookPoint, UP);
  focusTargetQuat.setFromRotationMatrix(lookMatrix);
}

let focusReadyTimer = null;

function revealFocusFrame() {
  if (focusReadyTimer !== null) {
    clearTimeout(focusReadyTimer);
    focusReadyTimer = null;
  }
  if (mode === 'focusing' || mode === 'focused') {
    focusFrame.classList.add('ready');
  }
}

window.addEventListener('message', (event) => {
  if (event.data?.type === 'focus-ready' && event.source === focusFrame.contentWindow) {
    revealFocusFrame();
    if (pendingTapeIndex !== null && focusFrame.contentWindow) {
      focusFrame.contentWindow.postMessage(
        { type: 'select-tape', tapeIndex: pendingTapeIndex },
        '*'
      );
    }
    return;
  }

  if (event.data?.type === 'state' || event.data?.type === 'k7-state') {
    const data = event.data;
    if (typeof data.modemConnected === 'boolean') {
      bridgeState.modemConnected = data.modemConnected;
    }
    if (typeof data.k7Playing === 'boolean') {
      bridgeState.k7Playing = data.k7Playing;
    }
    if (typeof data.playing === 'boolean') {
      bridgeState.k7Playing = data.playing;
    }
    if (Array.isArray(data.tapes)) {
      data.tapes.forEach((name, i) => {
        if (typeof name === 'string' && name.trim()) bridgeState.tapeNames[i] = name.trim();
      });
      if (hoveredDevice?.userData.deviceId === 'k7-tape') updateHoverLabel();
    }
    if (Array.isArray(data.tapeNames)) {
      data.tapeNames.forEach((name, i) => {
        if (typeof name === 'string' && name.trim()) bridgeState.tapeNames[i] = name.trim();
      });
      if (hoveredDevice?.userData.deviceId === 'k7-tape') updateHoverLabel();
    }
    if (typeof data.tapeName === 'string' && data.tapeName.trim()) {
      const idx = typeof data.tapeIndex === 'number' ? data.tapeIndex : (pendingTapeIndex ?? 0);
      bridgeState.tapeNames[idx] = data.tapeName.trim();
      if (hoveredDevice?.userData.deviceId === 'k7-tape') updateHoverLabel();
    }
    if (typeof data.tvOn === 'boolean' && data.tvOn !== tvDevice.userData.isPowered()) {
      bridgeState.tvOn = data.tvOn;
      tvDevice.userData.setPowered(data.tvOn);
      roomAudio.setTvOn(data.tvOn);
    }
    if (data.tvChannel !== undefined) {
      bridgeState.tvChannel = data.tvChannel;
    }
  }
});

function openFocusOverlay(device) {
  if (overlayShown) return;
  overlayShown = true;
  const deviceId = device.userData.deviceId || '';
  focusDeviceName.textContent = getDeviceLabel(device);

  // Mantém o iframe da K7 carregado ao sair/voltar para não cortar a música
  if (loadedFocusDeviceId === deviceId && deviceId === 'k7-deck' && focusFrame.getAttribute('src')) {
    focusFrame.classList.add('ready');
    if (pendingTapeIndex !== null && focusFrame.contentWindow) {
      focusFrame.contentWindow.postMessage(
        { type: 'k7-select', tapeIndex: pendingTapeIndex },
        '*'
      );
    }
  } else {
    focusFrame.classList.remove('ready');
    if (focusReadyTimer !== null) clearTimeout(focusReadyTimer);
    focusReadyTimer = setTimeout(revealFocusFrame, 420);

    let src = deviceId
      ? `./index.html?focus=${encodeURIComponent(deviceId)}`
      : './index.html';
    if (deviceId === 'k7-deck' && pendingTapeIndex !== null) {
      src += `&tape=${encodeURIComponent(pendingTapeIndex)}`;
    }
    loadedFocusDeviceId = deviceId;
    focusFrame.src = src;
  }

  focusOverlay.classList.add('open');
  focusOverlay.setAttribute('aria-hidden', 'false');
}

function enterFocusMode(device) {
  roomAudio.unlock();
  roomAudio.playClick(true);
  savedPosition.copy(camera.position);
  savedQuaternion.copy(camera.quaternion);
  activeDevice = device;
  overlayShown = false;

  computeFocusPose(device);
  setHoveredDevice(null);
  clearMovementKeys();

  mode = 'focusing';
  hint.classList.add('hidden');
  crosshair.classList.add('hidden');

  if (controls.isLocked) {
    controls.unlock();
  }
}

function exitFocusMode() {
  if (mode === 'roam' || mode === 'returning') return;
  roomAudio.playClick(false);

  if (focusReadyTimer !== null) {
    clearTimeout(focusReadyTimer);
    focusReadyTimer = null;
  }

  const keepAliveForK7 = loadedFocusDeviceId === 'k7-deck' && bridgeState.k7Playing;
  if (!keepAliveForK7) {
    focusFrame.classList.remove('ready');
    focusFrame.src = 'about:blank';
    loadedFocusDeviceId = null;
  }

  overlayShown = false;
  focusOverlay.classList.remove('open');
  focusOverlay.setAttribute('aria-hidden', 'true');

  mode = 'returning';
  hint.classList.add('hidden');
  crosshair.classList.add('hidden');
}

// Loop principal (com atualização escalonada de CanvasTextures para evitar micro-stutters)
let lastTime = performance.now();
let lastStaggerTick = 0;
const STAGGER_INTERVAL_MS = 135;
let staggerIndex = 0;
let footstepTimer = 0;
const listenerForward = new THREE.Vector3();
const listenerUp = new THREE.Vector3(0, 1, 0);

function updateStaggeredTexturesAndLeds(nowMs) {
  if (nowMs - lastStaggerTick < STAGGER_INTERVAL_MS) return;
  lastStaggerTick = nowMs;

  const timeSec = nowMs * 0.001;
  const isNight = TIME_PRESETS[timePresetIndex].name !== 'Manhã';
  const idleSec = (nowMs - lastActivityMs) * 0.001;
  const warGamesPing = isNight && bridgeState.modemConnected && idleSec > 18;

  if (terminalDevice.userData.setAlertPulse) {
    terminalDevice.userData.setAlertPulse(warGamesPing);
  }

  // Escalonamento round-robin: no máximo 1 CanvasTexture atualizada por tick (sem alocar arrays)
  const slot = staggerIndex;
  staggerIndex = (staggerIndex + 1) % 5;

  if (gfxConfig.liveScreens) {
    if (slot === 0) {
      if (terminalDevice.userData.updateScreen) terminalDevice.userData.updateScreen(timeSec);
    } else if (slot === 1) {
      if (tvDevice.userData.isPowered() && tvDevice.userData.updateScreen) {
        tvDevice.userData.updateScreen(timeSec);
      }
    } else if (slot === 2) {
      if (scopeDevice.userData.updateScreen) scopeDevice.userData.updateScreen(timeSec);
    }
  }

  if (slot === 3 && gfxConfig.extraAnims) {
    if (bridgeState.k7Playing && k7DeckDevice.userData.updateReels) {
      k7DeckDevice.userData.updateReels(timeSec, true);
    }
  } else if (slot === 4 && roomWindow.userData.updateWeather) {
    const showRain = gfxConfig.weatherFx && rainEnabled;
    const showHeadlight = headlightProgress >= 0 && headlightProgress <= 1;
    if (showRain || showHeadlight) {
      const preset = TIME_PRESETS[timePresetIndex];
      const skyHex = `#${preset.windowEmissive.toString(16).padStart(6, '0')}`;
      roomWindow.userData.updateWeather(timeSec, showRain, skyHex, headlightProgress);
    }
  }

  // LEDs são baratos (apenas emissiveIntensity, sem upload de textura)
  if (gfxConfig.extraAnims) {
    const modemPingActive = timeSec < modemPingUntil;
    for (const device of devices) {
      const leds = device.userData.leds;
      if (leds && hoveredDevice !== device) {
        const speedMult =
          device === modemDevice && (bridgeState.modemConnected || warGamesPing || modemPingActive)
            ? 3.0
            : 1.0;
        for (const led of leds) {
          const wave = 0.5 + 0.5 * Math.sin(timeSec * led.speed * speedMult + led.phase);
          const factor = led.minFactor + (1 - led.minFactor) * (wave > 0.45 ? 1 : 0.25);
          led.mesh.material.emissiveIntensity = led.baseIntensity * factor;
        }
      }
    }
  }
}

function triggerRareNightEvent(timeSec) {
  const pool = ['flicker', 'headlight', 'modem-ping', 'terminal-echo'];
  const pick = pool[Math.floor(Math.random() * pool.length)];

  if (pick === 'flicker' && lightsOn && gfxConfig.extraAnims) {
    flickerUntil = timeSec + 0.38;
    roomAudio.playClick(false);
    ceilingFill.intensity = 0;
    if (deskLamp.userData.lampLight) deskLamp.userData.lampLight.intensity = 0;
  } else if (pick === 'headlight' && gfxConfig.weatherFx) {
    headlightProgress = 0;
  } else if (pick === 'modem-ping' && gfxConfig.extraAnims) {
    modemPingUntil = timeSec + 3.0;
    roomAudio.playModemPing();
  } else if (pick === 'terminal-echo' && gfxConfig.liveScreens && terminalDevice.userData.setEchoText) {
    const msg = Math.random() < 0.5 ? 'HELLO.' : 'JOSHUA?';
    terminalDevice.userData.setEchoText(msg);
    setTimeout(() => {
      if (terminalDevice.userData.setEchoText) terminalDevice.userData.setEchoText(null);
    }, 2200);
  }
}

function updateLightningAndFan(delta, nowMs) {
  if (gfxConfig.extraAnims && deskFan.userData.blades) {
    deskFan.userData.blades.rotation.z -= delta * 7.5;
  }

  const timeSec = nowMs * 0.001;
  const preset = TIME_PRESETS[timePresetIndex];
  const isNight = preset.name !== 'Manhã';

  // Eventos raros somente à noite/madrugada e fora do Modo Foco
  if (gfxConfig.rareEvents && isNight && mode === 'roam' && timeSec >= nextRareEventAt) {
    nextRareEventAt = timeSec + 60 + Math.random() * 90;
    triggerRareNightEvent(timeSec);
  }

  // Finaliza queda rápida de luz
  if (flickerUntil > 0 && timeSec >= flickerUntil) {
    flickerUntil = 0;
    ceilingFill.intensity = lightsOn ? preset.ceilingIntensity : 0;
    if (deskLamp.userData.lampLight) {
      deskLamp.userData.lampLight.intensity = lightsOn ? preset.lampIntensity : 0;
    }
  }

  // Avança faixa do farol na janela (~2 segundos)
  if (headlightProgress >= 0) {
    headlightProgress += delta * 0.5;
    if (headlightProgress > 1) {
      headlightProgress = -1;
      if (roomWindow.userData.updateWeather) {
        const skyHex = `#${preset.windowEmissive.toString(16).padStart(6, '0')}`;
        roomWindow.userData.updateWeather(timeSec, gfxConfig.weatherFx && rainEnabled, skyHex, -1);
      }
    }
  }

  if (gfxConfig.weatherFx && rainEnabled && timeSec >= nextLightningAt) {
    lightningFlash = 1.0;
    nextLightningAt = timeSec + 14 + Math.random() * 18;
    roomAudio.playThunder();
  }

  if (gfxConfig.weatherFx && lightningFlash > 0) {
    lightningFlash = Math.max(0, lightningFlash - delta * 3.8);
    const pulse = lightningFlash > 0.65 || (lightningFlash > 0.25 && lightningFlash < 0.42) ? 1 : 0.2;
    const strength = lightningFlash * pulse;
    if (roomWindow.userData.windowLight) {
      roomWindow.userData.windowLight.intensity = preset.windowLightIntensity + strength * 18;
    }
    if (roomWindow.userData.glassMat) {
      roomWindow.userData.glassMat.emissiveIntensity = preset.windowEmissiveIntensity + strength * 2.2;
    }
    ambientLight.intensity =
      (lightsOn ? preset.ambientIntensity : Math.min(0.14, preset.ambientIntensity * 0.25)) +
      strength * 0.85;
  } else if (roomWindow.userData.windowLight) {
    roomWindow.userData.windowLight.intensity = preset.windowLightIntensity;
    if (roomWindow.userData.glassMat) {
      roomWindow.userData.glassMat.emissiveIntensity = preset.windowEmissiveIntensity;
    }
  }
}

let lastSpatialSendMs = 0;
let lastSentDist = -1;
let lastSentPan = 99;
let lastSentSpatialActive = null;
const k7ToCam = new THREE.Vector3();
const camRight = new THREE.Vector3();

function sendK7Spatial() {
  if (loadedFocusDeviceId !== 'k7-deck' || !focusFrame.contentWindow) return;

  const isFocusedOnK7 =
    (mode === 'focusing' || mode === 'focused') &&
    activeDevice?.userData.deviceId === 'k7-deck';
  const active = !isFocusedOnK7;

  // Ao entrar no Modo Foco da K7, restaura imediatamente ganho/pan normal
  if (!active) {
    if (lastSentSpatialActive !== false) {
      lastSentSpatialActive = false;
      focusFrame.contentWindow.postMessage(
        { type: 'k7-spatial', distance: 0, pan: 0, active: false },
        '*'
      );
    }
    return;
  }

  if (!bridgeState.k7Playing) return;

  const now = performance.now();
  if (now - lastSpatialSendMs < 66) return; // ~15 Hz máx.

  k7ToCam.subVectors(k7WorldPos, camera.position);
  const distance = k7ToCam.length();
  if (distance > 0.001) k7ToCam.divideScalar(distance);

  camRight.crossVectors(listenerForward, listenerUp).normalize();
  const pan = THREE.MathUtils.clamp(k7ToCam.dot(camRight), -1, 1);

  if (
    lastSentSpatialActive === true &&
    Math.abs(distance - lastSentDist) < 0.04 &&
    Math.abs(pan - lastSentPan) < 0.04
  ) {
    return;
  }

  lastSpatialSendMs = now;
  lastSentDist = distance;
  lastSentPan = pan;
  lastSentSpatialActive = true;

  focusFrame.contentWindow.postMessage(
    { type: 'k7-spatial', distance, pan, active: true },
    '*'
  );
}

function updateAudioAndRadioUI() {
  roomAudio.setRadioPosition(radioWorldPos.x, radioWorldPos.y, radioWorldPos.z);
  roomAudio.setTvPosition(tvWorldPos.x, tvWorldPos.y, tvWorldPos.z);
  roomAudio.setWindowPosition(windowWorldPos.x, windowWorldPos.y, windowWorldPos.z);
  camera.getWorldDirection(listenerForward);
  roomAudio.updateListener(camera.position, listenerForward, listenerUp);
  sendK7Spatial();

  const focusedOnRadio =
    (mode === 'focusing' || mode === 'focused') &&
    activeDevice?.userData.deviceId === 'radio';
  const nearRadioInRoam =
    mode === 'roam' &&
    (camera.position.distanceTo(radioWorldPos) < 2.2 ||
      hoveredDevice?.userData.deviceId === 'radio');

  radioPanel.classList.toggle('visible', focusedOnRadio || nearRadioInRoam);
  radioHintKey.textContent = 'Sintonia AM/FM';
}

let fpsFrames = 0;
let fpsLastSample = performance.now();

function animate(now) {
  requestAnimationFrame(animate);

  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const smooth = 1 - Math.exp(-LERP_SPEED * delta);

  if (mode === 'roam') {
    const canMove = (controls.isLocked || isTouchOrSmall) && !isPassingTime;
    if (canMove) {
      let moveZ = Number(keys.forward) - Number(keys.backward);
      let moveX = Number(keys.right) - Number(keys.left);

      if (moveZ !== 0 || moveX !== 0) {
        const length = Math.hypot(moveX, moveZ);
        moveX /= length;
        moveZ /= length;

        controls.moveRight(moveX * MOVE_SPEED * delta);
        controls.moveForward(moveZ * MOVE_SPEED * delta);
        applyCollisions();

        footstepTimer += delta;
        if (footstepTimer >= 0.42) {
          footstepTimer = 0;
          roomAudio.playFootstep();
        }
      } else {
        footstepTimer = 0.28;
      }
    }
    if (!isPassingTime) {
      updateRaycast(now);
    }
  } else if (mode === 'focusing') {
    camera.position.lerp(focusTargetPos, smooth);
    camera.quaternion.slerp(focusTargetQuat, smooth);

    const dist = camera.position.distanceTo(focusTargetPos);
    const angle = camera.quaternion.angleTo(focusTargetQuat);

    if (dist < 0.22 && !overlayShown && activeDevice) {
      openFocusOverlay(activeDevice);
    }

    if (dist < 0.015 && angle < 0.015) {
      camera.position.copy(focusTargetPos);
      camera.quaternion.copy(focusTargetQuat);
      mode = 'focused';
      if (activeDevice) openFocusOverlay(activeDevice);
    }
  } else if (mode === 'returning') {
    camera.position.lerp(savedPosition, smooth);
    camera.quaternion.slerp(savedQuaternion, smooth);

    const dist = camera.position.distanceTo(savedPosition);
    const angle = camera.quaternion.angleTo(savedQuaternion);

    if (dist < 0.015 && angle < 0.015) {
      camera.position.copy(savedPosition);
      camera.quaternion.copy(savedQuaternion);
      activeDevice = null;
      mode = 'roam';
      crosshair.classList.remove('hidden');
      hint.classList.remove('hidden');
    }
  }

  updateAudioAndRadioUI();
  updateStatusHud();
  updateTouchHudState();

  // Pausa renderização e atualização das telas 3D enquanto o iframe do Modo Foco estiver aberto
  if (gfxConfig.pauseInFocus && mode === 'focused') return;

  updateStaggeredTexturesAndLeds(now);
  updateLightningAndFan(delta, now);
  renderer.render(scene, camera);

  // Medidor leve de FPS, draw calls e triângulos exibido apenas quando [CONFIG] estiver aberto
  fpsFrames += 1;
  if (now - fpsLastSample >= 500) {
    if (configPanel.classList.contains('open')) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsLastSample));
      const { calls, triangles } = renderer.info.render;
      cfgFps.textContent = `FPS: ${fps} · DC: ${calls} · TRI: ${triangles}`;
    }
    fpsFrames = 0;
    fpsLastSample = now;
  }
}

requestAnimationFrame(animate);
