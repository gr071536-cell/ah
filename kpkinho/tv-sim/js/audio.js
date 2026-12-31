// bancada-84/tv-sim/js/audio.js
export function createTvAudio(state, txState) {
  let audioCtx = null;
  let masterGain = null;
  let noiseGain = null;
  let hetOsc = null;
  let hetGain = null;
  let whineOsc = null;
  let whineGain = null;
  let humOsc = null;
  let humGain = null;
  let progOsc = null;
  let progGain = null;

  function init() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();

    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioCtx.destination);

    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    const nFilter = audioCtx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 1800;
    nFilter.Q.value = 0.7;

    noiseGain = audioCtx.createGain();
    noiseGain.gain.value = 0;
    noiseSrc.connect(nFilter);
    nFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSrc.start();

    hetOsc = audioCtx.createOscillator();
    hetOsc.type = 'sine';
    hetOsc.frequency.value = 1200;
    hetGain = audioCtx.createGain();
    hetGain.gain.value = 0;
    hetOsc.connect(hetGain);
    hetGain.connect(masterGain);
    hetOsc.start();

    progOsc = audioCtx.createOscillator();
    progOsc.type = 'sine';
    progOsc.frequency.value = 440;
    progGain = audioCtx.createGain();
    progGain.gain.value = 0;
    progOsc.connect(progGain);
    progGain.connect(masterGain);
    progOsc.start();

    whineOsc = audioCtx.createOscillator();
    whineOsc.type = 'sine';
    whineOsc.frequency.value = 15625;
    whineGain = audioCtx.createGain();
    whineGain.gain.value = 0;
    whineOsc.connect(whineGain);
    whineGain.connect(masterGain);
    whineOsc.start();

    humOsc = audioCtx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 60;
    humGain = audioCtx.createGain();
    humGain.gain.value = 0;
    humOsc.connect(humGain);
    humGain.connect(masterGain);
    humOsc.start();
  }

  function cutImmediately() {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    [masterGain, noiseGain, hetGain, progGain, whineGain, humGain].forEach((g) => {
      if (g) {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, 0.01);
      }
    });
  }

  function playClick(freq = 280, dur = 0.04) {
    if (!audioCtx || audioCtx.state !== 'running' || state.muted) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(0.06 * (state.volume / 100), audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  }

  function playDiscoveryChime() {
    if (!audioCtx || audioCtx.state !== 'running' || state.muted) return;
    const now = audioCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.08 * (state.volume / 100), now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.25);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.26);
    });
  }

  function playPongBlip(freq = 500) {
    if (!audioCtx || !state.isOn || state.muted || state.volume === 0 || !masterGain) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.05, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.07);
    osc.connect(g);
    g.connect(masterGain);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.07);
  }

  function update() {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;

    if (!state.isOn) {
      cutImmediately();
      return;
    }

    const vol = !state.muted ? (state.volume / 100) * 0.42 : 0;
    masterGain.gain.setTargetAtTime(vol, now, 0.04);

    const hiddenVis = Boolean(state.hiddenAnomaly?.def && state.hiddenAnomaly.locked && state.hiddenAnomaly.visiblePhase);
    const q = (state.extMode !== 'off' || hiddenVis) ? 0.92 : state.signalQuality;
    noiseGain.gain.setTargetAtTime(Math.max(0.01, (1 - q) * 0.32), now, 0.04);

    const w = state.whineLevel / 100;
    whineGain.gain.setTargetAtTime(w * 0.028, now, 0.08);
    humGain.gain.setTargetAtTime(
      w * 0.035 + (state.detune > 0.25 && state.detune < 3.0 ? 0.025 : 0),
      now,
      0.08
    );

    if (state.extMode === 'off' && state.dominant && state.detune > 0.03 && state.detune < 3.2) {
      const beatFreq = Math.min(2600, state.detune * 920);
      hetOsc.frequency.setTargetAtTime(beatFreq, now, 0.03);
      const beatAmp = (1 - Math.abs(state.detune - 0.9) / 2.6) * 0.09 * Math.max(0.2, q);
      hetGain.gain.setTargetAtTime(Math.max(0, beatAmp), now, 0.04);
    } else {
      hetGain.gain.setTargetAtTime(0, now, 0.04);
    }

    if (state.extMode === 'off' && state.hiddenAnomaly?.def && state.hiddenAnomaly.locked && state.hiddenAnomaly.visiblePhase) {
      // Tom pulsante discreto quando a mensagem oculta surge na tela
      const on = Math.sin(state.time * 9) > -0.2;
      progOsc.type = 'sine';
      progOsc.frequency.setTargetAtTime(state.hiddenAnomaly.def.isPrimary ? 1040 : 680, now, 0.015);
      progGain.gain.setTargetAtTime(on ? 0.042 : 0, now, 0.02);
    } else if (state.extMode === 'off' && state.dominant && q > 0.28) {
      const id = state.dominant.id;
      if (id === 'ch2') {
        progOsc.type = 'sine';
        progOsc.frequency.setTargetAtTime(1000, now, 0.04);
        progGain.gain.setTargetAtTime(0.035 * q, now, 0.05);
      } else if (id === 'ch4' && state.anomaly?.active) {
        // Trem de pulsos anômalo no CH 04 entre 03:11 e 03:19 (mais forte no azimute 215°)
        const boost = 0.45 + 0.55 * (state.anomaly.echoAlign || 0);
        if (state.anomaly.pulseBit) {
          progOsc.type = 'square';
          const freq = (Math.floor(state.time * 14) % 3 === 0) ? 1680 : 1240;
          progOsc.frequency.setTargetAtTime(freq, now, 0.004);
          progGain.gain.setTargetAtTime(0.055 * q * boost, now, 0.005);
        } else {
          progGain.gain.setTargetAtTime(0, now, 0.006);
        }
      } else if (id === 'ch6' || id === 'ch7' || id === 'ch13') {
        // Áudio discreto de transmissão regular
        progGain.gain.setTargetAtTime(0, now, 0.05);
      } else if (id === 'tx_user' || id === 'tx_harmonic') {
        if (txState.source === 'tone') {
          progOsc.type = 'sine';
          progOsc.frequency.setTargetAtTime(1000, now, 0.02);
          progGain.gain.setTargetAtTime(0.05 * q, now, 0.03);
        } else if (txState.mod === 'cw') {
          const on = Math.sin(state.time * 12) > 0.1;
          progOsc.type = 'sine';
          progOsc.frequency.setTargetAtTime(760, now, 0.01);
          progGain.gain.setTargetAtTime(on ? 0.055 * q : 0, now, 0.01);
        } else if (txState.mod === 'fsk') {
          const bit = Math.sin(state.time * 24) > 0;
          progOsc.type = 'square';
          progOsc.frequency.setTargetAtTime(bit ? 2125 : 2295, now, 0.01);
          progGain.gain.setTargetAtTime(0.03 * q, now, 0.01);
        } else {
          progGain.gain.setTargetAtTime(0, now, 0.04);
        }
      } else if (id === 'beacon') {
        const pattern = '10101101001101010100101010';
        const idx = Math.floor(state.time * 4.2) % pattern.length;
        const on = pattern[idx] === '1';
        progOsc.type = 'sine';
        progOsc.frequency.setTargetAtTime(780, now, 0.01);
        progGain.gain.setTargetAtTime(on ? 0.065 * q : 0, now, 0.012);
      } else if (id === 'carrier') {
        progOsc.type = 'sine';
        progOsc.frequency.setTargetAtTime(880, now, 0.04);
        progGain.gain.setTargetAtTime(0.065 * q, now, 0.05);
      } else if (id === 'data_fsk') {
        const bit = Math.sin(state.time * 28) > 0;
        progOsc.type = 'square';
        progOsc.frequency.setTargetAtTime(bit ? 2125 : 2295, now, 0.008);
        progGain.gain.setTargetAtTime(0.032 * q, now, 0.01);
      } else if (id === 'pirate') {
        const notes = [1, 1.189, 1.335, 1.498, 1.335, 1.189];
        const step = Math.floor(state.time * 3.2) % notes.length;
        progOsc.type = 'triangle';
        progOsc.frequency.setTargetAtTime(220 * notes[step], now, 0.03);
        progGain.gain.setTargetAtTime(0.065 * q, now, 0.04);
      } else if (id === 'sstv') {
        progOsc.type = 'sine';
        progOsc.frequency.setTargetAtTime(1500 + Math.sin(state.time * 18) * 650, now, 0.02);
        progGain.gain.setTargetAtTime(0.048 * q, now, 0.04);
      } else if (id === 'numbers') {
        const beep = Math.sin(state.time * 4.5) > 0.2;
        progOsc.type = 'triangle';
        progOsc.frequency.setTargetAtTime(520 + (Math.floor(state.time * 2) % 5) * 95, now, 0.02);
        progGain.gain.setTargetAtTime(beep ? 0.055 * q : 0, now, 0.02);
      } else if (id === 'pager') {
        const burst = (Math.floor(state.time * 6) % 7) < 2;
        progOsc.type = 'square';
        progOsc.frequency.setTargetAtTime(1200 + (Math.floor(state.time * 30) % 2) * 512, now, 0.005);
        progGain.gain.setTargetAtTime(burst ? 0.028 * q : 0, now, 0.01);
      } else if (id === 'ch9') {
        progGain.gain.setTargetAtTime(0, now, 0.05);
      } else {
        progGain.gain.setTargetAtTime(0, now, 0.05);
      }
    } else {
      progGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  return { init, cutImmediately, playClick, playDiscoveryChime, playPongBlip, update };
}
