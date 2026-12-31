// bancada-84/tv-sim/js/renderer.js
import { getClockDate } from '../../shared/bus.js';

export function createTvRenderer({
  crtCanvas,
  specCanvas,
  state,
  txState,
  stations,
  signalLinks,
  secretStations,
  stationStrength,
  media,
  playPongBlip
}) {
  const SW = 320, SH = 240;
  const DW = 640, DH = 480;

  const dctx = crtCanvas.getContext('2d');
  const spctx = specCanvas.getContext('2d');

  const sigCanvas = document.createElement('canvas');
  sigCanvas.width = SW;
  sigCanvas.height = SH;
  const sctx = sigCanvas.getContext('2d');

  const postCanvas = document.createElement('canvas');
  postCanvas.width = SW;
  postCanvas.height = SH;
  const pctx = postCanvas.getContext('2d');

  const bloomCanvas = document.createElement('canvas');
  bloomCanvas.width = 80;
  bloomCanvas.height = 60;
  const bctx = bloomCanvas.getContext('2d');

  const sstvCanvas = document.createElement('canvas');
  sstvCanvas.width = SW;
  sstvCanvas.height = SH;
  const sstvCtx = sstvCanvas.getContext('2d');
  sstvCtx.fillStyle = '#030806';
  sstvCtx.fillRect(0, 0, SW, SH);

  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 160;
  snowCanvas.height = 120;
  const snowCtx = snowCanvas.getContext('2d');
  const snowImg = snowCtx.createImageData(160, 120);

  let activeUserStationId = null;

  const pong = {
    bx: 160, by: 120, vx: 2.3, vy: 1.7,
    ly: 96, ry: 96, ph: 44, pw: 6,
    sl: 0, sr: 0, up: false, down: false
  };

  function drawSnow(ctx, w, h, alpha) {
    const buf = snowImg.data;
    for (let i = 0; i < buf.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      buf[i] = v;
      buf[i + 1] = v;
      buf[i + 2] = v;
      buf[i + 3] = 255;
    }
    snowCtx.putImageData(snowImg, 0, 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(snowCanvas, 0, 0, w, h);
    ctx.restore();
  }

  function drawTermonRf(st) {
    sctx.fillStyle = '#03150b';
    sctx.fillRect(0, 0, SW, SH);
    sctx.strokeStyle = '#34d399';
    sctx.lineWidth = 2;
    sctx.strokeRect(12, 12, SW - 24, SH - 24);

    sctx.fillStyle = '#6ee7b7';
    sctx.font = '18px VT323, monospace';
    sctx.textAlign = 'center';
    sctx.fillText(`TERMON-84 // ${st.freq.toFixed(2)} MHz`, SW / 2, 48);

    sctx.fillStyle = '#ffffff';
    sctx.font = '22px VT323, monospace';
    const text = String(st.remoteText || 'PORTADORA ATIVA');
    const lines = text.match(/.{1,26}/g) || [text];
    lines.slice(0, 4).forEach((line, i) => {
      sctx.fillText(line, SW / 2, 102 + i * 26);
    });

    sctx.fillStyle = '#fbbf24';
    sctx.font = '13px VT323, monospace';
    sctx.fillText(`MOD: ${st.category} • SNR: ${state.snrDb} dB`, SW / 2, 212);
  }

  function drawTxUser(isHarmonic = false) {
    if (txState.source === 'file' && txState.mediaType === 'video' && media.txMediaVideo.readyState >= 2) {
      sctx.drawImage(media.txMediaVideo, 0, 0, SW, SH);
    } else if (txState.source === 'file' && txState.mediaType === 'image' && media.txMediaImage.complete && media.txMediaImage.naturalWidth > 0) {
      sctx.drawImage(media.txMediaImage, 0, 0, SW, SH);
    } else if (txState.source === 'tone') {
      drawCh2();
    } else {
      sctx.fillStyle = '#180508';
      sctx.fillRect(0, 0, SW, SH);
      sctx.strokeStyle = '#ef4444';
      sctx.lineWidth = 2;
      sctx.strokeRect(14, 14, SW - 28, SH - 28);
      sctx.fillStyle = '#fca5a5';
      sctx.font = '18px VT323, monospace';
      sctx.textAlign = 'center';
      sctx.fillText(isHarmonic ? 'ESPURIO HARMONICO (2f)' : 'TX-VHF // ON AIR', SW / 2, 52);
      sctx.fillStyle = '#fff';
      sctx.font = '24px VT323, monospace';
      sctx.fillText(txState.text || 'TESTE DE TRANSMISSAO', SW / 2, 124);
      sctx.fillStyle = '#fbbf24';
      sctx.font = '14px VT323, monospace';
      sctx.fillText(`${txState.freq.toFixed(2)} MHz • ${txState.mod.toUpperCase()} • ${txState.powerW}W`, SW / 2, 192);
    }
    if (isHarmonic) {
      sctx.fillStyle = 'rgba(0,0,0,0.45)';
      sctx.fillRect(0, 0, SW, SH);
    }
  }

  function getProgFor(stationId, fallback) {
    return state.currentProgram?.stationId === stationId ? state.currentProgram : fallback;
  }

  function drawCh2() {
    const p = getProgFor('ch2', { tpl: 'smpte', slogan: 'TV QUASRIUM', accent: '#facc15' });
    if (p.tpl === 'aviso') {
      sctx.fillStyle = '#0c1a2e'; sctx.fillRect(0, 0, SW, SH);
      sctx.strokeStyle = p.accent; sctx.lineWidth = 3; sctx.strokeRect(18, 18, SW - 36, SH - 36);
      sctx.fillStyle = p.accent; sctx.font = '28px VT323, monospace'; sctx.textAlign = 'center';
      sctx.fillText('AVISO TECNICO', SW / 2, 74);
      sctx.fillStyle = '#e5e7eb'; sctx.font = '18px VT323, monospace';
      sctx.fillText('REDE VHF EM MANUTENCAO', SW / 2, 118);
      sctx.fillText('RETORNO NO PROXIMO BLOCO', SW / 2, 144);
      sctx.fillStyle = '#94a3b8'; sctx.font = '14px VT323, monospace';
      sctx.fillText(`FAIXA: ${p.mood || 'AO VIVO'}`, SW / 2, 192);
      return;
    }
    if (p.tpl === 'vinheta') {
      const bg = sctx.createRadialGradient(SW / 2, SH / 2, 12, SW / 2, SH / 2, 180);
      bg.addColorStop(0, '#1e3a8a'); bg.addColorStop(1, '#020617');
      sctx.fillStyle = bg; sctx.fillRect(0, 0, SW, SH);
      sctx.save(); sctx.translate(SW / 2, SH / 2); sctx.rotate(Math.sin(state.time) * 0.12);
      sctx.strokeStyle = p.accent; sctx.lineWidth = 3; sctx.strokeRect(-92, -36, 184, 72);
      sctx.fillStyle = '#fff'; sctx.font = '32px VT323, monospace'; sctx.textAlign = 'center';
      sctx.fillText('REDE CH 02', 0, 8);
      sctx.restore();
      return;
    }
    if (p.tpl === 'comercial') {
      sctx.fillStyle = '#1f1024'; sctx.fillRect(0, 0, SW, SH);
      sctx.fillStyle = p.accent; sctx.fillRect(0, 0, SW, 32);
      sctx.fillStyle = '#000'; sctx.font = '20px VT323, monospace'; sctx.textAlign = 'center';
      sctx.fillText('INTERVALO COMERCIAL', SW / 2, 22);
      sctx.fillStyle = '#f8fafc'; sctx.font = '18px VT323, monospace';
      sctx.fillText(p.slogan, SW / 2, 118);
      sctx.fillStyle = '#fbbf24'; sctx.font = '22px VT323, monospace';
      if (Math.sin(state.time * 6) > 0) sctx.fillText('LIGUE JA: 0800-CRT-1992', SW / 2, 168);
      return;
    }
    const top = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
    const bw = SW / 7;
    for (let i = 0; i < 7; i++) { sctx.fillStyle = top[i]; sctx.fillRect(i * bw, 0, bw + 1, SH * 0.68); }
    const mid = ['#0000c0', '#121212', '#c000c0', '#121212', '#00c0c0', '#121212', '#c0c0c0'];
    for (let i = 0; i < 7; i++) { sctx.fillStyle = mid[i]; sctx.fillRect(i * bw, SH * 0.68, bw + 1, SH * 0.08); }
    sctx.fillStyle = '#00214c'; sctx.fillRect(0, SH * 0.76, SW * 0.25, SH * 0.24);
    sctx.fillStyle = '#ffffff'; sctx.fillRect(SW * 0.25, SH * 0.76, SW * 0.25, SH * 0.24);
    sctx.fillStyle = '#111111'; sctx.fillRect(SW * 0.5, SH * 0.76, SW * 0.5, SH * 0.24);
    const now = getClockDate();
    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    sctx.fillStyle = 'rgba(0,0,0,0.82)'; sctx.fillRect(78, 86, 164, 52);
    sctx.strokeStyle = '#fff'; sctx.strokeRect(78, 86, 164, 52);
    sctx.fillStyle = '#fff'; sctx.font = '28px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText(clock, SW / 2, 118);
    sctx.font = '12px VT323, monospace'; sctx.fillStyle = '#facc15';
    sctx.fillText('PAL-M • 1000Hz TEST', SW / 2, 132);
  }

  function drawCh4() {
    const p = getProgFor('ch4', { tpl: 'grid', color: '#ef4444' });
    sctx.fillStyle = '#050505'; sctx.fillRect(0, 0, SW, SH);
    if (p.tpl === 'freqtable') {
      sctx.fillStyle = '#22d3ee'; sctx.font = '18px VT323, monospace'; sctx.textAlign = 'left';
      sctx.fillText('TABELA VHF PADRAO', 20, 28);
      sctx.fillStyle = '#e5e7eb'; sctx.font = '15px VT323, monospace';
      ['CH 02 ...  55.25 MHz', 'CH 04 ...  67.25 MHz', 'CH 05 ...  77.25 MHz', 'CH 07 ... 175.25 MHz', 'CH 09 ... 187.25 MHz', 'CH 11 ... 199.25 MHz'].forEach((l, i) => {
        sctx.fillText(l, 24, 64 + i * 24);
      });
      return;
    }
    if (p.tpl === 'clock') {
      const cx = SW / 2, cy = SH / 2, r = 78;
      sctx.strokeStyle = '#e5e7eb'; sctx.lineWidth = 2;
      sctx.beginPath(); sctx.arc(cx, cy, r, 0, Math.PI * 2); sctx.stroke();
      const now = getClockDate();
      const sA = (now.getSeconds() / 60) * Math.PI * 2 - Math.PI / 2;
      const mA = (now.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
      const hA = ((now.getHours() % 12) / 12) * Math.PI * 2 - Math.PI / 2;
      sctx.strokeStyle = '#fff'; sctx.lineWidth = 3;
      sctx.beginPath(); sctx.moveTo(cx, cy); sctx.lineTo(cx + Math.cos(hA) * 42, cy + Math.sin(hA) * 42); sctx.stroke();
      sctx.beginPath(); sctx.moveTo(cx, cy); sctx.lineTo(cx + Math.cos(mA) * 60, cy + Math.sin(mA) * 60); sctx.stroke();
      sctx.strokeStyle = p.color; sctx.lineWidth = 1.5;
      sctx.beginPath(); sctx.moveTo(cx, cy); sctx.lineTo(cx + Math.cos(sA) * 68, cy + Math.sin(sA) * 68); sctx.stroke();
      return;
    }
    sctx.strokeStyle = p.tpl === 'crosshatch' ? '#94a3b8' : '#e5e7eb';
    sctx.lineWidth = 1;
    const stepX = p.tpl === 'crosshatch' ? 20 : 28;
    const stepY = p.tpl === 'crosshatch' ? 20 : 26;
    for (let x = 20; x < SW; x += stepX) { sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, SH); sctx.stroke(); }
    for (let y = 16; y < SH; y += stepY) { sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(SW, y); sctx.stroke(); }
    sctx.strokeStyle = '#fff'; sctx.beginPath(); sctx.arc(SW / 2, SH / 2, 82, 0, Math.PI * 2); sctx.stroke();
    sctx.strokeStyle = p.color;
    sctx.beginPath(); sctx.moveTo(SW / 2 - 20, SH / 2); sctx.lineTo(SW / 2 + 20, SH / 2);
    sctx.moveTo(SW / 2, SH / 2 - 20); sctx.lineTo(SW / 2, SH / 2 + 20); sctx.stroke();

    if (state.anomaly?.active) {
      drawCh4AnomalyOverlay();
    }
  }

  function drawCh4AnomalyOverlay() {
    const align = state.anomaly.echoAlign || 0;
    const pulse = state.anomaly.pulseLevel || 0;
    const bit = state.anomaly.pulseBit || 0;
    const targetAz = state.anomaly.targetAzimuthDeg ?? 215;

    // 1. Eco lateral (deslocado horizontalmente, sem derrubar o sincronismo)
    const ghostShift = Math.round(14 + (1 - align) * 18 + Math.sin(state.time * 3.5) * 2);
    sctx.save();
    sctx.globalAlpha = 0.16 + align * 0.34;
    sctx.drawImage(sigCanvas, ghostShift, 0);
    sctx.restore();

    // 2. Trem de pulsos fora do padrão (faixa e onda irregular, sem códigos/spoilers)
    if (bit) {
      const bandY = 34 + (Math.floor(state.time * 11) % 3) * 72;
      sctx.save();
      sctx.fillStyle = `rgba(255, 255, 255, ${0.14 + pulse * 0.38})`;
      sctx.fillRect(0, bandY, SW, 4);
      sctx.fillStyle = `rgba(250, 204, 21, ${0.10 + pulse * 0.32})`;
      for (let x = 8; x < SW; x += 22) {
        const w = ((x + Math.floor(state.time * 40)) % 3 === 0) ? 14 : 5;
        sctx.fillRect(x, bandY - 2, w, 8);
      }
      sctx.restore();
    }

    // Oscilograma discreto do trem de pulsos fora do padrão
    const waveBaseY = SH - 34;
    sctx.save();
    sctx.fillStyle = `rgba(0, 0, 0, ${0.42 + align * 0.30})`;
    sctx.fillRect(10, waveBaseY - 22, SW - 20, 38);
    sctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + align * 0.5})`;
    sctx.lineWidth = 1.6;
    sctx.beginPath();
    const pattern = '10110010111001001011010011010';
    const scroll = Math.floor(state.time * 14);
    for (let i = 0; i <= 28; i++) {
      const x = 16 + i * ((SW - 32) / 28);
      const b = pattern[(scroll + i) % pattern.length] === '1';
      const y = b ? waveBaseY - 14 - (i % 4 === 0 ? 4 : 0) : waveBaseY + 6;
      if (i === 0) sctx.moveTo(x, y);
      else {
        const prevB = pattern[(scroll + i - 1) % pattern.length] === '1';
        const prevY = prevB ? waveBaseY - 14 - ((i - 1) % 4 === 0 ? 4 : 0) : waveBaseY + 6;
        sctx.lineTo(x, prevY);
        sctx.lineTo(x, y);
      }
    }
    sctx.stroke();

    // Apenas confirma o eco lateral quando o azimute se aproxima de 215°
    if (align > 0.45) {
      sctx.globalAlpha = Math.min(1, (align - 0.45) / 0.45);
      sctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      sctx.fillRect(12, 10, 148, 22);
      sctx.strokeStyle = '#38bdf8';
      sctx.lineWidth = 1;
      sctx.strokeRect(12, 10, 148, 22);
      sctx.fillStyle = '#bae6fd';
      sctx.font = '14px VT323, monospace';
      sctx.textAlign = 'left';
      sctx.fillText(`ECO LATERAL ${targetAz}°`, 18, 25);
    }
    sctx.restore();
  }

  function drawHiddenAnomaly(ha) {
    const def = ha.def;
    if (!def) {
      drawSnow(sctx, SW, SH, 1);
      return;
    }

    // Se travado na janela/freq/azimute/H/V-HOLD, exibe a mensagem e depois some na estática
    if (ha.locked) {
      if (!ha.visiblePhase) {
        drawSnow(sctx, SW, SH, 0.96);
        return;
      }
      const fadeJitter = Math.random() > 0.93 ? 0.45 : 1;
      sctx.fillStyle = '#040608';
      sctx.fillRect(0, 0, SW, SH);

      // Linhas de varredura discretas
      for (let y = 0; y < SH; y += 8) {
        sctx.fillStyle = `rgba(226, 232, 240, ${0.03 + Math.random() * 0.05})`;
        sctx.fillRect(0, y, SW, 2);
      }

      sctx.save();
      sctx.globalAlpha = fadeJitter;
      sctx.textAlign = 'center';
      if (def.isPrimary) {
        sctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
        sctx.lineWidth = 1.5;
        sctx.strokeRect(28, 76, SW - 56, 88);
        sctx.fillStyle = '#f8fafc';
        sctx.font = '32px VT323, monospace';
        sctx.fillText(def.lines[0], SW / 2, 128);
      } else {
        sctx.fillStyle = '#94a3b8';
        sctx.font = '18px VT323, monospace';
        (def.lines || []).forEach((ln, i) => {
          sctx.fillText(ln, SW / 2, 96 + i * 26);
        });
      }
      sctx.restore();
      return;
    }

    // Antes de alinhar antena e H/V-HOLD: ruído com faixas e eco sutil indicando sinal oculto
    drawSnow(sctx, SW, SH, 0.88 - (ha.angleAlign * 0.16 + ha.holdAlign * 0.14));
    const strength = Math.max(0.15, ha.angleAlign * 0.6 + ha.holdAlign * 0.4);
    for (let i = 0; i < 4; i++) {
      const y = (state.time * (55 + i * 19) + i * 61) % SH;
      sctx.fillStyle = `rgba(226, 232, 240, ${0.12 + strength * 0.22})`;
      sctx.fillRect(0, y, SW, 3);
    }
    if (ha.angleAlign > 0.45) {
      sctx.save();
      sctx.globalAlpha = 0.25 + ha.angleAlign * 0.35;
      sctx.fillStyle = '#e2e8f0';
      sctx.font = '20px VT323, monospace';
      sctx.textAlign = 'center';
      const jx = (Math.random() - 0.5) * (1 - ha.holdAlign) * 44;
      sctx.fillText(def.isPrimary ? 'C0NF1R-- --- -' : '--- S1N4L ---', SW / 2 + jx, SH / 2);
      sctx.restore();
    }
  }

  function drawCh6() {
    const p = getProgFor('ch6', {
      tpl: 'manchetes',
      headlines: ['BOLETIM INFORMATIVO', 'PLANTAO DA EMISSORA'],
      ticker: 'PROGRAMACAO NORMAL • CANAL 06 •',
      accent: '#f59e0b'
    });
    const now = getClockDate();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    sctx.fillStyle = '#0f172a'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#1e293b'; sctx.fillRect(0, 0, SW, 34);
    sctx.fillStyle = p.accent || '#f59e0b'; sctx.fillRect(0, 34, SW, 3);
    sctx.font = '20px VT323, monospace'; sctx.textAlign = 'left';
    sctx.fillStyle = '#f8fafc';
    sctx.fillText('CANAL 06 // NOTICIAS', 12, 23);
    sctx.textAlign = 'right'; sctx.fillStyle = '#facc15';
    sctx.fillText(`${hh}:${mm}:${ss}`, SW - 12, 23);

    if (p.tpl === 'horacerta') {
      sctx.textAlign = 'center';
      sctx.fillStyle = '#94a3b8'; sctx.font = '16px VT323, monospace';
      sctx.fillText('HORA CERTA OFICIAL', SW / 2, 82);
      sctx.fillStyle = '#f8fafc'; sctx.font = '56px VT323, monospace';
      sctx.fillText(`${hh}:${mm}:${ss}`, SW / 2, 140);
      sctx.fillStyle = '#38bdf8'; sctx.font = '16px VT323, monospace';
      sctx.fillText(`${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`, SW / 2, 170);
    } else {
      sctx.textAlign = 'left';
      sctx.fillStyle = p.accent || '#f59e0b'; sctx.font = '18px VT323, monospace';
      sctx.fillText((p.title || 'MANCHETES').toUpperCase(), 16, 68);
      sctx.fillStyle = '#e2e8f0'; sctx.font = '17px VT323, monospace';
      (p.headlines || []).forEach((h, i) => {
        sctx.fillText(`• ${h}`, 16, 106 + i * 30);
      });
    }

    // Faixa de rodapé (ticker)
    sctx.fillStyle = '#020617'; sctx.fillRect(0, SH - 28, SW, 28);
    sctx.fillStyle = '#38bdf8'; sctx.font = '15px VT323, monospace'; sctx.textAlign = 'left';
    const ticker = String(p.ticker || 'CANAL 06 NOTICIAS • ');
    const off = (state.time * 42) % 340;
    sctx.fillText(ticker + '   ' + ticker, 12 - off, SH - 10);
  }

  function drawCh5() {
    sctx.fillStyle = 'rgba(0,0,0,0.45)'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let y = 6; y < SH; y += 16) sctx.fillRect(SW / 2 - 1, y, 2, 8);
    if (pong.up) pong.ly -= 3.5; else if (pong.down) pong.ly += 3.5; else pong.ly += ((pong.by - pong.ph / 2) - pong.ly) * 0.08;
    pong.ly = Math.max(0, Math.min(SH - pong.ph, pong.ly));
    pong.ry += ((pong.by - pong.ph / 2) - pong.ry) * 0.095;
    pong.ry = Math.max(0, Math.min(SH - pong.ph, pong.ry));
    pong.bx += pong.vx; pong.by += pong.vy;
    if (pong.by < 4 || pong.by > SH - 4) { pong.vy *= -1; playPongBlip(380); }
    if (pong.bx < 18 && pong.bx > 10 && pong.by > pong.ly && pong.by < pong.ly + pong.ph) { pong.vx = Math.abs(pong.vx); playPongBlip(560); }
    if (pong.bx > SW - 18 && pong.bx < SW - 10 && pong.by > pong.ry && pong.by < pong.ry + pong.ph) { pong.vx = -Math.abs(pong.vx); playPongBlip(490); }
    if (pong.bx < 0) { pong.sr++; pong.bx = SW / 2; pong.by = SH / 2; pong.vx = 2.3; }
    if (pong.bx > SW) { pong.sl++; pong.bx = SW / 2; pong.by = SH / 2; pong.vx = -2.3; }
    sctx.fillStyle = '#fff';
    sctx.fillRect(12, pong.ly, pong.pw, pong.ph);
    sctx.fillRect(SW - 18, pong.ry, pong.pw, pong.ph);
    sctx.fillRect(pong.bx - 3.5, pong.by - 3.5, 7, 7);
    sctx.font = '32px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText(pong.sl, SW / 2 - 42, 32); sctx.fillText(pong.sr, SW / 2 + 42, 32);
  }

  function drawCh7() {
    const p = getProgFor('ch7', {
      tpl: 'boletim',
      title: 'Boletim Local CH 07',
      slogan: 'REDE VHF 07 — ESTUDIO NO AR',
      match: 'NACIONAL 2 x 1 AMERICA',
      accent: '#22c55e'
    });
    const bg = sctx.createLinearGradient(0, 0, 0, SH);
    bg.addColorStop(0, '#052e16'); bg.addColorStop(1, '#020617');
    sctx.fillStyle = bg; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = p.accent || '#22c55e'; sctx.fillRect(0, 0, SW, 30);
    sctx.fillStyle = '#052e16'; sctx.font = '20px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText(`REDE 07 // ${(p.title || 'PROGRAMACAO').toUpperCase()}`, SW / 2, 21);

    if (p.tpl === 'esportes') {
      sctx.strokeStyle = '#4ade80'; sctx.lineWidth = 2; sctx.strokeRect(20, 68, SW - 40, 88);
      sctx.fillStyle = '#bbf7d0'; sctx.font = '16px VT323, monospace';
      sctx.fillText('PLACAR DA RODADA', SW / 2, 92);
      sctx.fillStyle = '#ffffff'; sctx.font = '26px VT323, monospace';
      sctx.fillText(p.match || 'ATLETICO 1 x 0 UNIAO', SW / 2, 132);
    } else {
      sctx.fillStyle = '#dcfce7'; sctx.font = '22px VT323, monospace';
      sctx.fillText(p.slogan || 'REDE VHF 07', SW / 2, 114);
      sctx.fillStyle = '#86efac'; sctx.font = '15px VT323, monospace';
      sctx.fillText(`FAIXA: ${p.mood || 'NO AR'} • TRANSMISSAO REGULAR`, SW / 2, 152);
    }

    sctx.fillStyle = 'rgba(0,0,0,0.45)'; sctx.fillRect(0, SH - 24, SW, 24);
    sctx.fillStyle = '#4ade80'; sctx.font = '14px VT323, monospace';
    sctx.fillText('CANAL 07 VHF • 175.25 MHz', SW / 2, SH - 8);
  }

  function drawCh9() {
    const p = getProgFor('ch9', {
      tpl: 'cine',
      title: 'Cine Clube 09',
      feature: 'NOITE DE CINEMA NACIONAL',
      accent: '#22d3ee'
    });
    const bg = sctx.createLinearGradient(0, 0, SW, SH);
    bg.addColorStop(0, '#0c192c'); bg.addColorStop(1, '#111827');
    sctx.fillStyle = bg; sctx.fillRect(0, 0, SW, SH);

    sctx.strokeStyle = p.accent || '#22d3ee'; sctx.lineWidth = 2;
    sctx.strokeRect(16, 16, SW - 32, SH - 32);

    // Barras sutis de cinema no topo e base
    sctx.fillStyle = '#020617';
    sctx.fillRect(16, 16, SW - 32, 30);
    sctx.fillRect(16, SH - 46, SW - 32, 30);

    sctx.fillStyle = p.accent || '#22d3ee';
    sctx.font = '18px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText(`TV CULTURA 09 // ${(p.mood || 'NO AR')}`, SW / 2, 37);

    sctx.fillStyle = '#f8fafc'; sctx.font = '24px VT323, monospace';
    sctx.fillText((p.title || 'PROGRAMACAO CULTURAL').toUpperCase(), SW / 2, 102);

    sctx.fillStyle = '#e2e8f0'; sctx.font = '18px VT323, monospace';
    sctx.fillText(p.feature || 'MOSTRA ESPECIAL', SW / 2, 138);

    sctx.fillStyle = '#94a3b8'; sctx.font = '14px VT323, monospace';
    sctx.fillText('CANAL 09 VHF • 187.25 MHz', SW / 2, SH - 26);
  }

  function drawCh12() {
    const p = getProgFor('ch12', {
      page: 101,
      heading: 'UTILITARIOS DA ESTACAO',
      lines: ['SERVICO VHF 12 // 205.25 MHz', 'AGUARDANDO PROXIMA PAGINA...']
    });
    const now = getClockDate();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    sctx.fillStyle = '#041226'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#0d2b4e'; sctx.fillRect(0, 0, SW, 32);
    sctx.fillStyle = '#38bdf8'; sctx.fillRect(0, 32, SW, 2);

    sctx.font = '18px VT323, monospace';
    sctx.textAlign = 'left'; sctx.fillStyle = '#facc15';
    sctx.fillText(`P${p.page}  SERVICO VHF 12`, 10, 22);
    sctx.textAlign = 'right'; sctx.fillStyle = '#e2e8f0';
    sctx.fillText(`${hh}:${mm}`, SW - 10, 22);

    sctx.textAlign = 'center';
    sctx.fillStyle = '#38bdf8';
    sctx.font = '20px VT323, monospace';
    sctx.fillText(p.heading || 'GUIA TECNICO', SW / 2, 62);

    sctx.strokeStyle = 'rgba(56,189,248,0.35)';
    sctx.beginPath(); sctx.moveTo(16, 72); sctx.lineTo(SW - 16, 72); sctx.stroke();

    sctx.textAlign = 'left';
    sctx.fillStyle = '#f1f5f9';
    sctx.font = '16px VT323, monospace';
    (p.lines || []).forEach((ln, i) => {
      sctx.fillText(ln, 18, 102 + i * 26);
    });

    sctx.fillStyle = '#071b36'; sctx.fillRect(0, SH - 24, SW, 24);
    sctx.textAlign = 'center';
    sctx.fillStyle = '#7dd3fc';
    sctx.font = '13px VT323, monospace';
    sctx.fillText('BOLETIM AO ASSINANTE • 205.25 MHz • P101-P104', SW / 2, SH - 8);
  }

  function drawCh13() {
    const p = getProgFor('ch13', {
      tpl: 'aula',
      title: 'Teleaula Educativa',
      lesson: ['TV EDUCATIVA 13', 'PROGRAMACAO ESCOLAR', 'SEG A SEX'],
      accent: '#38bdf8'
    });
    sctx.fillStyle = '#062c22'; sctx.fillRect(0, 0, SW, SH); // fundo tipo lousa
    sctx.strokeStyle = '#78350f'; sctx.lineWidth = 10;
    sctx.strokeRect(5, 5, SW - 10, SH - 10);

    sctx.fillStyle = p.accent || '#fde047';
    sctx.font = '20px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText(`EDUCATIVA 13 // ${(p.title || 'TELEAULA').toUpperCase()}`, SW / 2, 38);

    sctx.strokeStyle = 'rgba(255,255,255,0.28)'; sctx.lineWidth = 1;
    sctx.beginPath(); sctx.moveTo(28, 50); sctx.lineTo(SW - 28, 50); sctx.stroke();

    sctx.fillStyle = '#f8fafc'; sctx.font = '16px VT323, monospace'; sctx.textAlign = 'left';
    (p.lesson || []).forEach((line, i) => {
      sctx.fillText(line, 28, 92 + i * 32);
    });

    sctx.fillStyle = '#a7f3d0'; sctx.font = '14px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('CANAL 13 VHF • 211.25 MHz', SW / 2, SH - 22);
  }

  function drawCh11() {
    const p = getProgFor('ch11', { rows: [['SP', '24°C LIMPO']], radarSpeed: 1.8 });
    const bg = sctx.createLinearGradient(0, 0, 0, SH);
    bg.addColorStop(0, '#1e1b4b'); bg.addColorStop(1, '#090920');
    sctx.fillStyle = bg; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#facc15'; sctx.font = '20px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('REDE CLIMA • RADAR VHF', SW / 2, 26);
    const cx = 92, cy = 122, r = 56;
    sctx.strokeStyle = '#38bdf8'; sctx.lineWidth = 1.5;
    sctx.beginPath(); sctx.arc(cx, cy, r, 0, Math.PI * 2); sctx.stroke();
    const ang = state.time * (p.radarSpeed || 1.8);
    sctx.strokeStyle = '#4ade80';
    sctx.beginPath(); sctx.moveTo(cx, cy); sctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); sctx.stroke();
    sctx.textAlign = 'left'; sctx.font = '15px VT323, monospace';
    (p.rows || []).forEach((c, i) => {
      sctx.fillStyle = '#e5e7eb'; sctx.fillText(c[0], 178, 86 + i * 24);
      sctx.fillStyle = '#38bdf8'; sctx.fillText(c[1], 210, 86 + i * 24);
    });
  }

  function drawBeacon() {
    sctx.fillStyle = '#031018'; sctx.fillRect(0, 0, SW, SH);
    const cx = SW / 2, cy = 112, r = 60;
    sctx.strokeStyle = 'rgba(56,189,248,0.45)'; sctx.lineWidth = 1.5;
    sctx.beginPath(); sctx.arc(cx, cy, r, 0, Math.PI * 2); sctx.stroke();
    const ang = state.time * 1.1;
    sctx.strokeStyle = '#38bdf8'; sctx.beginPath(); sctx.moveTo(cx, cy);
    sctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); sctx.stroke();
    const pattern = '10101101001101010100101010';
    if (pattern[Math.floor(state.time * 4.2) % pattern.length] === '1') {
      sctx.fillStyle = '#7dd3fc';
      sctx.beginPath(); sctx.arc(cx, cy, 8, 0, Math.PI * 2); sctx.fill();
    }
    sctx.fillStyle = '#38bdf8'; sctx.font = '18px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('BEACON MORSE // 61.80 MHz', SW / 2, 28);
    sctx.fillStyle = '#bae6fd'; sctx.font = '15px VT323, monospace';
    sctx.fillText('CQ VHF 143  ->  143.15 @ 85°', SW / 2, 210);
  }

  function drawDataFsk() {
    sctx.fillStyle = '#02120a'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#10b981'; sctx.font = '14px VT323, monospace'; sctx.textAlign = 'left';
    sctx.fillText('RX RTTY/FSK 2125/2295 Hz', 12, 20);
    for (let i = 0; i < 8; i++) {
      const y = 44 + i * 20;
      const v = (Math.floor(state.time * 4) + i * 17) % 256;
      const hex = v.toString(16).toUpperCase().padStart(2, '0');
      const tag = i === 3 ? 'LINK 187.25' : (i === 6 ? 'DEST 208.60' : 'SYNC FRAME');
      sctx.fillStyle = i % 2 === 0 ? '#34d399' : '#059669';
      sctx.fillText(`0x${hex}A${i}  ${tag}  CRC:OK`, 14, y);
    }
  }

  function drawCarrier() {
    sctx.fillStyle = '#120b02'; sctx.fillRect(0, 0, SW, SH);
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 4);
    sctx.fillStyle = '#f59e0b'; sctx.fillRect(0, SH / 2 - 2, SW, 4);
    sctx.fillStyle = `rgba(251,191,36,${pulse})`; sctx.fillRect(SW / 2 - 4, 0, 8, SH);
    sctx.font = '16px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('PORTADORA DE CALIBRACAO 92.50 MHz', SW / 2, 34);
  }

  function drawPirate() {
    sctx.fillStyle = '#16040a'; sctx.fillRect(0, 0, SW, SH);
    for (let i = 0; i < 5; i++) {
      const y = (state.time * 75 + i * 52) % SH;
      sctx.fillStyle = 'rgba(244,63,94,0.22)';
      sctx.fillRect(0, y, SW, 8);
    }
    const jx = (Math.random() - 0.5) * 3;
    sctx.fillStyle = '#fb7185'; sctx.font = '22px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('SINAL DA MEIA-NOITE', SW / 2 + jx, 54);
    sctx.fillStyle = '#ffe4e6'; sctx.font = '14px VT323, monospace';
    sctx.fillText('ESTACAO DE NUMEROS: 136.80 MHz', SW / 2 - jx, 108);
    sctx.fillStyle = '#fda4af';
    sctx.fillText('ELES TRANSMITEM NAS COSTAS', SW / 2 + jx, 146);
    sctx.fillText('DO CANAL 09  (187.25 @ 190°)', SW / 2 - jx, 168);
  }

  function drawPager() {
    sctx.fillStyle = '#071204'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#a3e635'; sctx.font = '16px VT323, monospace'; sctx.textAlign = 'left';
    sctx.fillText('POCSAG RX // 169.90 MHz', 14, 24);
    sctx.strokeStyle = 'rgba(163,230,53,0.35)';
    sctx.beginPath(); sctx.moveTo(12, 32); sctx.lineTo(SW - 12, 32); sctx.stroke();
    const msgs = [
      '[T1] SETOR 4: VERIFICAR CAM-02',
      '[T2] SUB-QUADRO EM 208.60 @ 125°',
      '[T1] CHAVE NUMBERS: 136.80 MHz',
      '[T3] STATUS: CO-CANAL ATIVO',
      '[T2] NAO DEIXAR RASTRO NO CH 09'
    ];
    const scroll = Math.floor(state.time * 0.7) % msgs.length;
    for (let i = 0; i < 5; i++) {
      const m = msgs[(scroll + i) % msgs.length];
      sctx.fillStyle = i === 0 ? '#ecfccb' : '#a3e635';
      sctx.fillText(m, 14, 62 + i * 30);
    }
  }

  function drawSubframe() {
    sctx.fillStyle = '#0a0a0c'; sctx.fillRect(0, 0, SW, SH);
    for (let y = 0; y < SH; y += 6) {
      const a = 0.04 + Math.random() * 0.08;
      sctx.fillStyle = `rgba(220,220,235,${a})`;
      sctx.fillRect(0, y, SW, 2);
    }
    const flash = (Math.floor(state.time * 0.8) % 5) === 0;
    if (flash) {
      sctx.fillStyle = '#3b0764'; sctx.fillRect(16, 84, SW - 32, 72);
      sctx.strokeStyle = '#e879f9'; sctx.strokeRect(16, 84, SW - 32, 72);
      sctx.fillStyle = '#f5d0fe'; sctx.font = '15px VT323, monospace'; sctx.textAlign = 'center';
      sctx.fillText('CONEXAO DETECTADA:', SW / 2, 114);
      sctx.fillText('105.70 + 187.25 + 208.60', SW / 2, 138);
    } else {
      const cx = SW / 2, cy = SH / 2;
      sctx.strokeStyle = '#d4d4d8'; sctx.lineWidth = 1.6;
      sctx.beginPath(); sctx.arc(cx, cy, 48, 0, Math.PI * 2); sctx.stroke();
      sctx.beginPath(); sctx.arc(cx, cy, 18, 0, Math.PI * 2); sctx.stroke();
      sctx.beginPath(); sctx.moveTo(cx - 64, cy); sctx.lineTo(cx + 64, cy);
      sctx.moveTo(cx, cy - 64); sctx.lineTo(cx, cy + 64); sctx.stroke();
    }
    const now = getClockDate();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    sctx.fillStyle = '#e5e7eb'; sctx.font = '14px VT323, monospace'; sctx.textAlign = 'left';
    sctx.fillText(`SETOR 4 // CAM-02  ${ts}`, 12, 20);
    sctx.fillStyle = '#f43f5e'; sctx.fillText('REC', SW - 38, 20);
  }

  function drawSstv() {
    const y = state.sstvRow;
    for (let x = 0; x < SW; x += 2) {
      const dist = Math.hypot(x - SW / 2, y - SH / 2);
      const ring = Math.sin(dist * 0.14) > 0;
      const grid = (x % 32 === 0 || y % 24 === 0);
      const noise = Math.random() > state.signalQuality;
      sstvCtx.fillStyle = noise ? '#0a2a1f' : (grid ? '#34d399' : (ring ? '#10b981' : '#064e3b'));
      sstvCtx.fillRect(x, y, 2, 1);
    }
    state.sstvRow = (state.sstvRow + 1) % SH;
    sctx.drawImage(sstvCanvas, 0, 0);
    sctx.fillStyle = '#86efac'; sctx.fillRect(0, state.sstvRow, SW, 2);
    sctx.font = '14px VT323, monospace'; sctx.textAlign = 'left';
    sctx.fillText('SSTV FAX // 118.40 MHz', 10, 18);
  }

  function drawNumbers() {
    const p = state.currentProgram || { code: '42 - 19 - 07' };
    sctx.fillStyle = '#180404'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#ef4444'; sctx.font = '26px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('ESTACAO DE NUMEROS', SW / 2, 46);
    sctx.font = '44px VT323, monospace';
    sctx.fillStyle = '#fca5a5';
    sctx.fillText(p.code, SW / 2, 128);
    for (let i = 0; i < 16; i++) {
      const bh = ((Math.sin(state.time * 5 + i * 0.9) * 0.5 + 0.5) * 40) | 0;
      sctx.fillStyle = '#ef4444';
      sctx.fillRect(40 + i * 15, SH - 20 - bh, 10, bh);
    }
  }

  function drawMotorEmi() {
    sctx.fillStyle = '#090909'; sctx.fillRect(0, 0, SW, SH);
    const off = (state.time * 90) % 28;
    for (let y = -28; y < SH + 28; y += 28) {
      sctx.fillStyle = 'rgba(250,204,21,0.55)';
      sctx.fillRect(0, y + off, SW, 6);
    }
    sctx.fillStyle = '#facc15'; sctx.font = '16px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('INTERFERENCIA INDUSTRIAL (EMI)', SW / 2, SH / 2);
  }

  function drawHarmonic() {
    drawCh2();
    sctx.fillStyle = 'rgba(0,0,0,0.62)'; sctx.fillRect(0, 0, SW, SH);
    sctx.fillStyle = '#cbd5e1'; sctx.font = '14px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('ECO / HARMONICO FRACO 164.30', SW / 2, 24);
  }

  function drawHidden187() {
    sctx.fillStyle = '#12031f'; sctx.fillRect(0, 0, SW, SH);
    sctx.strokeStyle = '#c084fc'; sctx.lineWidth = 2;
    sctx.save(); sctx.translate(SW / 2, SH / 2); sctx.rotate(state.time * 0.4);
    for (let i = 0; i < 6; i++) {
      sctx.rotate(Math.PI / 3);
      sctx.strokeRect(-42, -42, 84, 84);
    }
    sctx.restore();
    sctx.fillStyle = '#e9d5ff'; sctx.font = '18px VT323, monospace'; sctx.textAlign = 'center';
    sctx.fillText('ESTACAO OCULTA // 190 DEG', SW / 2, 32);
    sctx.font = '13px VT323, monospace';
    sctx.fillText('CO-CANAL COM CH 09 (187.25)', SW / 2, SH - 18);
  }

  function drawUserMedia(st) {
    if (activeUserStationId !== st.id) {
      activeUserStationId = st.id;
      media.userMediaAudio.pause();
      media.userMediaVideo.pause();
      if (st.mediaType === 'video') {
        media.userMediaVideo.src = st.mediaUrl;
        media.userMediaVideo.muted = state.muted || !state.isOn;
        media.userMediaVideo.volume = Math.max(0, Math.min(1, state.volume / 100));
        media.userMediaVideo.play().catch(() => {});
      } else if (st.mediaType === 'image') {
        media.userMediaImage.src = st.mediaUrl;
      } else if (st.mediaType === 'audio') {
        media.userMediaAudio.src = st.mediaUrl;
        media.userMediaAudio.muted = state.muted || !state.isOn;
        media.userMediaAudio.volume = Math.max(0, Math.min(1, state.volume / 100));
        media.userMediaAudio.play().catch(() => {});
      }
    }

    if (st.mediaType === 'video') {
      media.userMediaVideo.muted = state.muted || !state.isOn;
      media.userMediaVideo.volume = Math.max(0, Math.min(1, (state.volume / 100) * state.signalQuality));
      if (media.userMediaVideo.readyState >= 2) sctx.drawImage(media.userMediaVideo, 0, 0, SW, SH);
      else drawSnow(sctx, SW, SH, 0.85);
    } else if (st.mediaType === 'image') {
      if (media.userMediaImage.complete && media.userMediaImage.naturalWidth > 0) sctx.drawImage(media.userMediaImage, 0, 0, SW, SH);
      else drawSnow(sctx, SW, SH, 0.85);
    } else {
      media.userMediaAudio.muted = state.muted || !state.isOn;
      media.userMediaAudio.volume = Math.max(0, Math.min(1, (state.volume / 100) * state.signalQuality));
      sctx.fillStyle = '#04140e'; sctx.fillRect(0, 0, SW, SH);
      sctx.fillStyle = '#34d399'; sctx.font = '18px VT323, monospace'; sctx.textAlign = 'center';
      sctx.fillText('TRANSMISSAO LOCAL (AUDIO)', SW / 2, 42);
      sctx.fillStyle = '#e5e7eb'; sctx.font = '15px VT323, monospace';
      sctx.fillText(st.label, SW / 2, 66);
      for (let i = 0; i < 16; i++) {
        const bar = 16 + Math.abs(Math.sin(state.time * 5.5 + i * 0.7)) * 105 * Math.max(0.2, state.signalQuality);
        const x = 28 + i * 16.5;
        sctx.fillStyle = bar > 90 ? '#ef4444' : (bar > 62 ? '#facc15' : '#34d399');
        sctx.fillRect(x, 200 - bar, 11, bar);
      }
    }
  }

  function renderPipeline() {
    if (!state.dominant || !state.dominant.isUserMedia) {
      if (activeUserStationId !== null) {
        activeUserStationId = null;
        media.userMediaAudio.pause();
        media.userMediaVideo.pause();
      }
    }

    if (state.extMode === 'cam' || state.extMode === 'video') {
      sctx.drawImage(media.extVideo, 0, 0, SW, SH);
    } else if (state.extMode === 'image') {
      sctx.drawImage(media.extImage, 0, 0, SW, SH);
    } else if (state.hiddenAnomaly?.def) {
      drawHiddenAnomaly(state.hiddenAnomaly);
    } else if (!state.dominant || state.signalQuality < 0.08) {
      drawSnow(sctx, SW, SH, 1);
    } else if (state.dominant.isUserMedia) {
      drawUserMedia(state.dominant);
    } else {
      switch (state.dominant.id) {
        case 'termon_rf': drawTermonRf(state.dominant); break;
        case 'tx_user': drawTxUser(false); break;
        case 'tx_harmonic': drawTxUser(true); break;
        case 'ch2': drawCh2(); break;
        case 'ch4': drawCh4(); break;
        case 'ch5': drawCh5(); break;
        case 'ch6': drawCh6(); break;
        case 'ch7': drawCh7(); break;
        case 'ch9': drawCh9(); break;
        case 'ch11': drawCh11(); break;
        case 'ch12': drawCh12(); break;
        case 'ch13': drawCh13(); break;
        case 'beacon': drawBeacon(); break;
        case 'carrier': drawCarrier(); break;
        case 'data_fsk': drawDataFsk(); break;
        case 'pirate': drawPirate(); break;
        case 'sstv': drawSstv(); break;
        case 'numbers': drawNumbers(); break;
        case 'motor': drawMotorEmi(); break;
        case 'harmonic': drawHarmonic(); break;
        case 'pager': drawPager(); break;
        case 'hidden': drawHidden187(); break;
        case 'subframe': drawSubframe(); break;
      }
    }

    pctx.fillStyle = '#000';
    pctx.fillRect(0, 0, SW, SH);
    const isCh4Anomaly = state.dominant?.id === 'ch4' && state.anomaly?.active;
    const isHiddenLocked = Boolean(state.hiddenAnomaly?.def && state.hiddenAnomaly?.locked);
    const noise = (state.extMode !== 'off' || (state.hiddenAnomaly?.def && isHiddenLocked && state.hiddenAnomaly?.visiblePhase))
      ? 0
      : (state.hiddenAnomaly?.def ? 0.12 : Math.max(0, 1 - state.signalQuality));
    const vLoss = (isCh4Anomaly || isHiddenLocked) ? 0 : Math.abs(state.vHold) + (noise > 0.58 ? (noise - 0.58) * 55 : 0);
    if (vLoss > 8) {
      state.vRoll = (state.vRoll + (state.vHold === 0 ? 2.8 : state.vHold * 0.14)) % SH;
      if (state.vRoll < 0) state.vRoll += SH;
    } else state.vRoll = 0;

    const ry = Math.floor(state.vRoll);
    pctx.drawImage(sigCanvas, 0, ry);
    if (ry > 0) {
      pctx.drawImage(sigCanvas, 0, ry - SH);
      pctx.fillStyle = 'rgba(0,0,0,0.86)';
      pctx.fillRect(0, ry - 4, SW, 8);
    }

    if (state.ghostLevel > 4) {
      const m = state.ghostLevel / 100;
      pctx.save();
      pctx.globalAlpha = m * 0.42;
      pctx.drawImage(sigCanvas, m * 22, ry);
      if (ry > 0) pctx.drawImage(sigCanvas, m * 22, ry - SH);
      pctx.restore();
    }

    const hLoss = (isCh4Anomaly || isHiddenLocked) ? 0 : Math.abs(state.hHold) + (noise > 0.48 ? (noise - 0.48) * 42 : 0);
    if (hLoss > 10) {
      const strips = 12, sh = SH / strips;
      for (let i = 0; i < strips; i++) {
        const y = i * sh;
        const shear = ((i / strips) - 0.5) * hLoss * 1.4 + Math.sin(state.time * 18 + i) * (hLoss * 0.18);
        pctx.drawImage(pctx.canvas, 0, y, SW, sh, shear, y, SW, sh);
      }
    }

    if (state.dotCrawl) {
      pctx.save();
      pctx.globalAlpha = 0.08;
      pctx.fillStyle = '#ff00ff';
      pctx.fillRect((state.time * 60) % 4, 0, 1, SH);
      pctx.restore();
    }

    if (noise > 0.04) drawSnow(pctx, SW, SH, noise * 0.72);

    dctx.save();
    dctx.fillStyle = '#020203';
    dctx.fillRect(0, 0, DW, DH);

    if (state.powerAnim > 0.005) {
      let sx = 1, sy = 1;
      if (state.powerAnim < 0.45) { sx = state.powerAnim / 0.45; sy = 0.015; }
      else { sx = 1; sy = 0.015 + ((state.powerAnim - 0.45) / 0.55) * 0.985; }

      dctx.translate(DW / 2, DH / 2);
      dctx.scale(sx, sy);
      dctx.translate(-DW / 2, -DH / 2);
      const effColor = Math.max(0, state.color * (state.extMode !== 'off' ? 1 : (0.1 + state.signalQuality * 0.9)));
      dctx.filter = `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${effColor}%)`;
      dctx.drawImage(postCanvas, 0, 0, DW, DH);

      if (state.convergence > 0.1) {
        dctx.globalCompositeOperation = 'screen';
        dctx.globalAlpha = 0.28;
        dctx.drawImage(postCanvas, -state.convergence * 2, 0, DW, DH);
        dctx.drawImage(postCanvas, state.convergence * 2, 0, DW, DH);
        dctx.globalAlpha = 1;
      }

      if (state.bloom) {
        bctx.drawImage(postCanvas, 0, 0, 80, 60);
        dctx.globalCompositeOperation = 'screen';
        dctx.globalAlpha = 0.22;
        dctx.filter = 'blur(8px)';
        dctx.drawImage(bloomCanvas, 0, 0, DW, DH);
      }
      dctx.filter = 'none';
      dctx.globalCompositeOperation = 'source-over';
      dctx.globalAlpha = 1;
    }

    if (!state.isOn && state.powerAnim > 0.01 && state.powerAnim < 0.5) {
      dctx.fillStyle = `rgba(220,255,235,${state.powerAnim * 2})`;
      dctx.beginPath();
      dctx.arc(DW / 2, DH / 2, 10 + state.powerAnim * 20, 0, Math.PI * 2);
      dctx.fill();
    }

    dctx.restore();
  }

    function isVisibleInSpectrum(st) {
    if (!st) return false;
    if (st.hidden) return false;
    if (st.id === 'termon_rf') return true;
    if (!st.secret) return true;
    return st.spectrum === true;
  }

  function drawSpectrum() {
    const w = specCanvas.width, h = specCanvas.height;
    spctx.fillStyle = '#05080b';
    spctx.fillRect(0, 0, w, h);

    spctx.strokeStyle = 'rgba(74, 222, 128, 0.12)';
    spctx.lineWidth = 1;
    for (let x = 0; x < w; x += 60) {
      spctx.beginPath();
      spctx.moveTo(x, 0);
      spctx.lineTo(x, h);
      spctx.stroke();
    }

    const visibleStations = stations.filter(isVisibleInSpectrum);
    const visibleIds = new Set(visibleStations.map(s => s.id));

    spctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    spctx.lineWidth = 1.1;
    signalLinks.forEach(([idA, idB]) => {
      if (!visibleIds.has(idA) || !visibleIds.has(idB)) return;
      if (state.discovered.includes(idA) && state.discovered.includes(idB)) {
        const sA = visibleStations.find(s => s.id === idA);
        const sB = visibleStations.find(s => s.id === idB);
        if (!sA || !sB) return;
        const x1 = ((sA.freq - 54) / (216 - 54)) * w;
        const x2 = ((sB.freq - 54) / (216 - 54)) * w;
        const midX = (x1 + x2) / 2;
        const arcH = Math.max(8, Math.min(h - 6, Math.abs(x2 - x1) * 0.22));
        spctx.beginPath();
        spctx.moveTo(x1, h - 4);
        spctx.quadraticCurveTo(midX, h - 4 - arcH, x2, h - 4);
        spctx.stroke();
      }
    });

    spctx.strokeStyle = '#4ade80';
    spctx.lineWidth = 1.6;
    spctx.beginPath();
    for (let x = 0; x < w; x++) {
      const f = 54 + (x / w) * (216 - 54);
      let e = 0.08 + Math.random() * 0.08;
      for (const st of visibleStations) e = Math.max(e, stationStrength(st, f));
      if (state.anomaly?.active && state.anomaly.pulseBit) {
        const df = Math.abs(f - state.anomaly.targetFreqMhz);
        if (df > 0.6 && df < 5.2) {
          const spike = Math.max(0, 1 - df / 5.2) * (0.45 + 0.45 * (state.anomaly.echoAlign || 0));
          e = Math.max(e, spike * (0.6 + 0.4 * Math.sin(f * 7 + state.time * 24)));
        }
      }
      const y = h - 4 - e * (h - 10);
      if (x === 0) spctx.moveTo(x, y);
      else spctx.lineTo(x, y);
    }
    spctx.stroke();

    if (txState.isLive) {
      const txX = ((txState.freq - 54) / (216 - 54)) * w;
      spctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      spctx.lineWidth = 1.8;
      spctx.beginPath();
      spctx.moveTo(txX, 0);
      spctx.lineTo(txX, h);
      spctx.stroke();
    }

    const cx = ((state.freq - 54) / (216 - 54)) * w;
    spctx.strokeStyle = '#f59e0b';
    spctx.lineWidth = 2;
    spctx.beginPath();
    spctx.moveTo(cx, 0);
    spctx.lineTo(cx, h);
    spctx.stroke();
  }


  return {
    SW,
    SH,
    pong,
    renderPipeline,
    drawSpectrum,
    resetActiveUserMedia() {
      activeUserStationId = null;
    }
  };
}
