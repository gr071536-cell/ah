// Áudio ambiente procedural + mixer por camada + rádio espacial local (Web Audio API pura)

const MIXER_STORAGE_KEY = 'bancada84_audio_mixer_v1';

const DEFAULT_MIXER = {
  ambient: { volume: 0.7, muted: false },
  rain: { volume: 0.75, muted: false },
  tv: { volume: 0.65, muted: false },
  radio: { volume: 0.8, muted: false },
  sfx: { volume: 0.8, muted: false },
};

const BASE_GAINS = {
  ambient: 0.085,
  rain: 0.11,
  tv: 0.065,
  radio: 0.8,
  sfx: 1.0,
};

function loadMixerState() {
  const out = {};
  for (const key of Object.keys(DEFAULT_MIXER)) {
    out[key] = { ...DEFAULT_MIXER[key] };
  }
  try {
    const raw = localStorage.getItem(MIXER_STORAGE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    for (const key of Object.keys(DEFAULT_MIXER)) {
      if (parsed[key]) {
        const v = Number(parsed[key].volume);
        if (Number.isFinite(v)) out[key].volume = Math.max(0, Math.min(1, v));
        out[key].muted = Boolean(parsed[key].muted);
      }
    }
  } catch {}
  return out;
}

export function createRoomAudio() {
  let ctx = null;
  let masterGain = null;
  let ambientGain = null;
  let sfxGain = null;
  let humStarted = false;
  const mixer = loadMixerState();
  let muted = mixer.ambient.muted;

  // TV espacial independente do mute geral
  let tvPanner = null;
  let tvGain = null;
  let tvOn = true;

  // Chuva espacial na janela + trovão distante
  let rainPanner = null;
  let rainGain = null;
  let rainEnabled = false;

  // Telefone retrô (tom de linha, DTMF, chamada, ocupado)
  let phoneOscA = null;
  let phoneOscB = null;
  let phoneToneGain = null;
  let phoneInterval = null;

  // Rádio AM/FM espacial (sintonia, estática e drift)
  let radioPanner = null;
  let radioGain = null;
  let radioHighpass = null;
  let radioBandpass = null;
  let radioFilter = null;
  let radioHissGain = null;
  let radioHissEnabled = true;
  let radioBand = 'FM'; // 'FM' | 'AM'
  let onRadioStateChange = null;
  let amDriftTimer = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 1;
    masterGain.connect(ctx.destination);

    ambientGain = ctx.createGain();
    ambientGain.gain.value = layerGain('ambient');
    ambientGain.connect(masterGain);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = layerGain('sfx');
    sfxGain.connect(masterGain);

    setupRadioGraph();
    setupTvStaticGraph();
    setupRainGraph();
    startAmbientHum();
    return ctx;
  }

  function saveMixerState() {
    try {
      localStorage.setItem(MIXER_STORAGE_KEY, JSON.stringify(mixer));
    } catch {}
  }

  function layerGain(channel) {
    const entry = mixer[channel];
    if (!entry || entry.muted) return 0;
    return entry.volume * (BASE_GAINS[channel] ?? 1);
  }

  function applyChannelGain(channel) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (channel === 'ambient' && ambientGain) {
      ambientGain.gain.setTargetAtTime(layerGain('ambient'), t, 0.04);
    } else if (channel === 'sfx' && sfxGain) {
      sfxGain.gain.setTargetAtTime(layerGain('sfx'), t, 0.03);
    } else if (channel === 'tv' && tvGain) {
      tvGain.gain.setTargetAtTime(tvOn ? layerGain('tv') : 0, t, 0.04);
    } else if (channel === 'radio' && radioGain) {
      radioGain.gain.setTargetAtTime(layerGain('radio'), t, 0.04);
    } else if (channel === 'rain' && rainGain) {
      rainGain.gain.setTargetAtTime(rainEnabled ? layerGain('rain') : 0, t, 0.12);
    }
  }

  function setChannelVolume(channel, volume) {
    if (!mixer[channel]) return;
    const v = Math.max(0, Math.min(1, Number(volume)));
    mixer[channel].volume = Number.isFinite(v) ? v : mixer[channel].volume;
    saveMixerState();
    applyChannelGain(channel);
  }

  function setChannelMuted(channel, isMuted) {
    if (!mixer[channel]) return;
    mixer[channel].muted = Boolean(isMuted);
    if (channel === 'ambient') muted = mixer.ambient.muted;
    saveMixerState();
    applyChannelGain(channel);
  }

  function toggleChannelMute(channel) {
    if (!mixer[channel]) return false;
    setChannelMuted(channel, !mixer[channel].muted);
    return mixer[channel].muted;
  }

  function getMixerState() {
    const copy = {};
    for (const key of Object.keys(mixer)) {
      copy[key] = { ...mixer[key] };
    }
    return copy;
  }

  function createNoiseBuffer(seconds = 2) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function startAmbientHum() {
    if (humStarted || !ctx) return;
    humStarted = true;

    // Hum elétrico suave de 60Hz + harmônico sutil de 120Hz (CRT/equipamentos)
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 180;
    humFilter.connect(ambientGain);

    const osc60 = ctx.createOscillator();
    osc60.type = 'sawtooth';
    osc60.frequency.value = 60;
    const g60 = ctx.createGain();
    g60.gain.value = 0.14;
    osc60.connect(g60);
    g60.connect(humFilter);
    osc60.start();

    const osc120 = ctx.createOscillator();
    osc120.type = 'sine';
    osc120.frequency.value = 120;
    const g120 = ctx.createGain();
    g120.gain.value = 0.07;
    osc120.connect(g120);
    g120.connect(humFilter);
    osc120.start();

    // Ventoinha / ar discreto com ruído filtrado
    const fanSource = ctx.createBufferSource();
    fanSource.buffer = createNoiseBuffer(2.5);
    fanSource.loop = true;

    const fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'bandpass';
    fanFilter.frequency.value = 260;
    fanFilter.Q.value = 0.7;

    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.22;

    fanSource.connect(fanFilter);
    fanFilter.connect(fanGain);
    fanGain.connect(ambientGain);
    fanSource.start();
  }

  function setupRadioGraph() {
    radioPanner = ctx.createPanner();
    radioPanner.panningModel = 'HRTF';
    radioPanner.distanceModel = 'inverse';
    radioPanner.refDistance = 1.25;
    radioPanner.maxDistance = 14;
    radioPanner.rolloffFactor = 1.35;
    radioPanner.coneInnerAngle = 360;
    radioPanner.connect(masterGain);

    radioGain = ctx.createGain();
    radioGain.gain.value = layerGain('radio');
    radioGain.connect(radioPanner);

    // Cadeia de filtro AM/FM estilo rádio de 1984
    radioHighpass = ctx.createBiquadFilter();
    radioHighpass.type = 'highpass';

    radioBandpass = ctx.createBiquadFilter();
    radioBandpass.type = 'peaking';
    radioBandpass.frequency.value = 1400;
    radioBandpass.Q.value = 0.85;
    radioBandpass.gain.value = 0;

    radioFilter = ctx.createBiquadFilter();
    radioFilter.type = 'lowpass';
    radioFilter.Q.value = 0.9;

    radioHighpass.connect(radioBandpass);
    radioBandpass.connect(radioFilter);
    radioFilter.connect(radioGain);
    applyRadioBandFilter();

    // Leve chiado opcional ligado ao rádio espacial
    const hissSource = ctx.createBufferSource();
    hissSource.buffer = createNoiseBuffer(2);
    hissSource.loop = true;

    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.value = 2100;
    hissFilter.Q.value = 0.85;

    radioHissGain = ctx.createGain();
    radioHissGain.gain.value = 0;

    hissSource.connect(hissFilter);
    hissFilter.connect(radioHissGain);
    radioHissGain.connect(radioPanner);
    hissSource.start();

    if (!amDriftTimer) {
      amDriftTimer = setInterval(() => {
        if (!ctx || radioBand !== 'AM') return;
        const t = ctx.currentTime;
        const drift = Math.sin(t * 0.45) * 220 + Math.sin(t * 1.15) * 90;
        radioBandpass.frequency.setTargetAtTime(1400 + drift, t, 0.25);
        const gainDip = 0.85 + Math.sin(t * 0.7) * 0.15;
        if (radioHissGain && radioHissEnabled) {
          radioHissGain.gain.setTargetAtTime(0.032 * gainDip * layerGain('radio'), t, 0.3);
        }
      }, 350);
    }
  }

  function applyRadioBandFilter() {
    if (!ctx || !radioHighpass || !radioBandpass || !radioFilter) return;
    const t = ctx.currentTime;
    if (radioBand === 'AM') {
      radioHighpass.frequency.setTargetAtTime(360, t, 0.08);
      radioBandpass.frequency.setTargetAtTime(1400, t, 0.08);
      radioBandpass.Q.setTargetAtTime(0.85, t, 0.08);
      radioBandpass.gain.setTargetAtTime(4.5, t, 0.08);
      radioFilter.frequency.setTargetAtTime(2200, t, 0.08);
    } else {
      // FM mais aberto e limpo
      radioHighpass.frequency.setTargetAtTime(110, t, 0.08);
      radioBandpass.gain.setTargetAtTime(0, t, 0.08);
      radioFilter.frequency.setTargetAtTime(5200, t, 0.08);
    }
  }

  function setRadioBand(band) {
    radioBand = band === 'AM' ? 'AM' : 'FM';
    applyRadioBandFilter();
    emitRadioState();
    return radioBand;
  }

  function updateHissLevel() {
    if (!radioHissGain || !ctx) return;
    const hissLevel = radioBand === 'AM' ? 0.032 : 0.008;
    const target = radioHissEnabled ? hissLevel * layerGain('radio') : 0;
    radioHissGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }

  function emitRadioState() {
    updateHissLevel();
    if (!onRadioStateChange) return;
    onRadioStateChange({
      hissEnabled: radioHissEnabled,
      band: radioBand,
    });
  }

  function setRadioPosition(x, y, z) {
    if (!radioPanner || !ctx) return;
    const t = ctx.currentTime;
    if (radioPanner.positionX) {
      radioPanner.positionX.setValueAtTime(x, t);
      radioPanner.positionY.setValueAtTime(y, t);
      radioPanner.positionZ.setValueAtTime(z, t);
    } else {
      radioPanner.setPosition(x, y, z);
    }
  }

  function updateListener(position, forward, up) {
    if (!ctx) return;
    const listener = ctx.listener;
    const t = ctx.currentTime;

    if (listener.positionX) {
      listener.positionX.setValueAtTime(position.x, t);
      listener.positionY.setValueAtTime(position.y, t);
      listener.positionZ.setValueAtTime(position.z, t);
      listener.forwardX.setValueAtTime(forward.x, t);
      listener.forwardY.setValueAtTime(forward.y, t);
      listener.forwardZ.setValueAtTime(forward.z, t);
      listener.upX.setValueAtTime(up.x, t);
      listener.upY.setValueAtTime(up.y, t);
      listener.upZ.setValueAtTime(up.z, t);
    } else {
      listener.setPosition(position.x, position.y, position.z);
      listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  function playFootstep() {
    if (!ctx || mixer.sfx.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Impacto leve abafado (piso/carpete)
    const buffer = createNoiseBuffer(0.08);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340 + Math.random() * 140;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    noise.start(now);
    noise.stop(now + 0.08);
  }

  function playClick(high = true) {
    if (!ctx || mixer.sfx.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Relé/clique seco curto
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1150 : 720, now);
    osc.frequency.exponentialRampToValueAtTime(high ? 320 : 180, now + 0.025);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = high ? 1400 : 880;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  function setupTvStaticGraph() {
    tvPanner = ctx.createPanner();
    tvPanner.panningModel = 'HRTF';
    tvPanner.distanceModel = 'inverse';
    tvPanner.refDistance = 1.0;
    tvPanner.maxDistance = 10;
    tvPanner.rolloffFactor = 1.6;
    tvPanner.coneInnerAngle = 360;
    // TV tem ganho próprio (independente de ambientGain)
    tvPanner.connect(masterGain);

    tvGain = ctx.createGain();
    tvGain.gain.value = tvOn ? layerGain('tv') : 0;
    tvGain.connect(tvPanner);

    const staticSource = ctx.createBufferSource();
    staticSource.buffer = createNoiseBuffer(2.2);
    staticSource.loop = true;

    const staticFilter = ctx.createBiquadFilter();
    staticFilter.type = 'bandpass';
    staticFilter.frequency.value = 2600;
    staticFilter.Q.value = 0.55;

    staticSource.connect(staticFilter);
    staticFilter.connect(tvGain);
    staticSource.start();
  }

  function setupRainGraph() {
    rainPanner = ctx.createPanner();
    rainPanner.panningModel = 'HRTF';
    rainPanner.distanceModel = 'inverse';
    rainPanner.refDistance = 1.6;
    rainPanner.maxDistance = 14;
    rainPanner.rolloffFactor = 1.1;
    rainPanner.coneInnerAngle = 360;
    rainPanner.connect(masterGain);

    rainGain = ctx.createGain();
    rainGain.gain.value = rainEnabled ? layerGain('rain') : 0;
    rainGain.connect(rainPanner);

    const rainSource = ctx.createBufferSource();
    rainSource.buffer = createNoiseBuffer(3.0);
    rainSource.loop = true;

    const rainLow = ctx.createBiquadFilter();
    rainLow.type = 'lowpass';
    rainLow.frequency.value = 1200;

    const rainBand = ctx.createBiquadFilter();
    rainBand.type = 'bandpass';
    rainBand.frequency.value = 620;
    rainBand.Q.value = 0.45;

    rainSource.connect(rainLow);
    rainLow.connect(rainBand);
    rainBand.connect(rainGain);
    rainSource.start();
  }

  function setTvPosition(x, y, z) {
    if (!tvPanner || !ctx) return;
    const t = ctx.currentTime;
    if (tvPanner.positionX) {
      tvPanner.positionX.setValueAtTime(x, t);
      tvPanner.positionY.setValueAtTime(y, t);
      tvPanner.positionZ.setValueAtTime(z, t);
    } else {
      tvPanner.setPosition(x, y, z);
    }
  }

  function setTvOn(on) {
    tvOn = Boolean(on);
    applyChannelGain('tv');
    return tvOn;
  }

  function setWindowPosition(x, y, z) {
    if (!rainPanner || !ctx) return;
    const t = ctx.currentTime;
    if (rainPanner.positionX) {
      rainPanner.positionX.setValueAtTime(x, t);
      rainPanner.positionY.setValueAtTime(y, t);
      rainPanner.positionZ.setValueAtTime(z, t);
    } else {
      rainPanner.setPosition(x, y, z);
    }
  }

  function setRainEnabled(on) {
    rainEnabled = Boolean(on);
    applyChannelGain('rain');
    return rainEnabled;
  }

  function playThunder() {
    if (!ctx || mixer.rain.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const buffer = createNoiseBuffer(2.4);
    const rumble = ctx.createBufferSource();
    rumble.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + 2.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14 * mixer.rain.volume, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.35);

    rumble.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    rumble.start(now);
    rumble.stop(now + 2.4);
  }

  function toggleMute() {
    ensureContext();
    muted = toggleChannelMute('ambient');
    return muted;
  }

  function loadAudioFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name));
    if (!files.length) return;
    ensureContext();
    playlist = files;
    trackIndex = 0;
    playTrack(0);
  }

  function playTrack(index) {
    if (!playlist.length) return;
    ensureContext();
    if (!k7El) return;

    trackIndex = ((index % playlist.length) + playlist.length) % playlist.length;
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
    }
    currentObjectUrl = URL.createObjectURL(playlist[trackIndex]);
    k7El.src = currentObjectUrl;
    playClick(true);
    k7El.play().catch(() => {});
    emitK7State();
  }

  function toggleK7Playback() {
    if (!playlist.length) return;
    ensureContext();
    if (!k7El) return;
    if (k7El.paused) {
      playClick(true);
      k7El.play().catch(() => {});
    } else {
      playClick(false);
      k7El.pause();
    }
    emitK7State();
  }

  function toggleK7Hiss() {
    k7HissEnabled = !k7HissEnabled;
    emitK7State();
    return k7HissEnabled;
  }

  function nextTrack() {
    if (playlist.length > 0) {
      playTrack(trackIndex + 1);
    }
  }

  function setK7StateListener(fn) {
    onK7StateChange = fn;
    emitK7State();
  }

  function stopPhoneTone() {
    if (phoneInterval) {
      clearInterval(phoneInterval);
      phoneInterval = null;
    }
    if (phoneOscA) {
      try { phoneOscA.stop(); } catch {}
      phoneOscA.disconnect();
      phoneOscA = null;
    }
    if (phoneOscB) {
      try { phoneOscB.stop(); } catch {}
      phoneOscB.disconnect();
      phoneOscB = null;
    }
    if (phoneToneGain) {
      phoneToneGain.disconnect();
      phoneToneGain = null;
    }
  }

  function startDualTone(freqA, freqB, gainLevel = 0.045) {
    if (!ctx || mixer.sfx.muted) return;
    stopPhoneTone();
    phoneToneGain = ctx.createGain();
    phoneToneGain.gain.value = gainLevel;
    phoneToneGain.connect(sfxGain);

    phoneOscA = ctx.createOscillator();
    phoneOscA.type = 'sine';
    phoneOscA.frequency.value = freqA;
    phoneOscA.connect(phoneToneGain);
    phoneOscA.start();

    phoneOscB = ctx.createOscillator();
    phoneOscB.type = 'sine';
    phoneOscB.frequency.value = freqB;
    phoneOscB.connect(phoneToneGain);
    phoneOscB.start();
  }

  function startPhoneDialTone() {
    ensureContext();
    startDualTone(350, 440, 0.038);
  }

  const DTMF_MAP = {
    '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
    '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
    '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
    '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
  };

  function playDtmf(digit) {
    ensureContext();
    stopPhoneTone();
    if (!ctx || mixer.sfx.muted || ctx.state !== 'running') return;
    const freqs = DTMF_MAP[String(digit)];
    if (!freqs) return;
    const now = ctx.currentTime;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    g.connect(sfxGain);

    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.frequency.value = freqs[0];
    o2.frequency.value = freqs[1];
    o1.connect(g);
    o2.connect(g);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.15);
    o2.stop(now + 0.15);
  }

  function playPhoneRing(onDone) {
    ensureContext();
    stopPhoneTone();
    if (!ctx || mixer.sfx.muted) {
      if (onDone) setTimeout(onDone, 1600);
      return;
    }
    let cycles = 0;
    const pulse = () => {
      if (cycles >= 2) {
        stopPhoneTone();
        if (onDone) onDone();
        return;
      }
      startDualTone(440, 480, 0.042);
      setTimeout(() => {
        if (phoneToneGain) phoneToneGain.gain.value = 0;
      }, 480);
      cycles += 1;
    };
    pulse();
    phoneInterval = setInterval(pulse, 1100);
  }

  function playPhoneBusy() {
    ensureContext();
    stopPhoneTone();
    if (!ctx || mixer.sfx.muted) return;
    let on = true;
    startDualTone(480, 620, 0.04);
    phoneInterval = setInterval(() => {
      on = !on;
      if (phoneToneGain) phoneToneGain.gain.value = on ? 0.04 : 0;
    }, 360);
  }

  function playModemPing() {
    if (!ctx || mixer.sfx.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Bipe curto e baixo estilo tentativa de conexão externa em linha discada
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1070, now);
    osc.frequency.setValueAtTime(1270, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function toggleRadioHiss() {
    radioHissEnabled = !radioHissEnabled;
    emitRadioState();
    return radioHissEnabled;
  }

  function setRadioStateListener(fn) {
    onRadioStateChange = fn;
    emitRadioState();
  }

  return {
    unlock: ensureContext,
    isMuted: () => muted,
    toggleMute,
    getMixerState,
    setChannelVolume,
    setChannelMuted,
    toggleChannelMute,
    playFootstep,
    playClick,
    setRadioPosition,
    setTvPosition,
    setTvOn,
    isTvOn: () => tvOn,
    setWindowPosition,
    setRainEnabled,
    isRainEnabled: () => rainEnabled,
    playThunder,
    updateListener,
    toggleRadioHiss,
    setRadioBand,
    getRadioBand: () => radioBand,
    playModemPing,
    startPhoneDialTone,
    stopPhoneTone,
    playDtmf,
    playPhoneRing,
    playPhoneBusy,
    setRadioStateListener,
  };
}
