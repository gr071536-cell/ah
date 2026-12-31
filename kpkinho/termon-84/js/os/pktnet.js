// termon-84/js/os/pktnet.js
// Terminal de rádio-pacote PKT-NET (PKTNET.BIN, ADDR C000, CHK 3D88).
import {
  getLatestRfAudioSnapshot,
  getLatestTxCarrierSnapshot,
  getLatestTapePlayFrame,
  getPatchbayRoutes,
  isRouteConnected,
  emitBusEvent,
  onBusEvent
} from '../../../shared/bus.js';

const capturedPayloads = {
  RF_SW_FSK_01: 'PKT-NET v1.0 // SW 10.110 MHz // CHK 3D88',
  RF_SW_NUM_01: '42-19-07-84 // NUMBERS FRAME',
  RF_SW_CW_01: 'CQ DE SW7040 K',
  TX_TONE_1K: 'CALIBRATION TONE 1000Hz'
};

const seenRoutes = new Set();
let listenUnsub = null;

function pseudoCrc(str) {
  let h = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      h = (h & 0x8000) ? ((h << 1) ^ 0x1021) : (h << 1);
    }
    h &= 0xFFFF;
  }
  return h.toString(16).toUpperCase().padStart(4, '0');
}

function recordRoute(label) {
  if (label) seenRoutes.add(label);
}

function printHexDump(text, title, ctx) {
  ctx.printLine(`=== HEX: ${title} (${text.length} B) ===`);
  for (let off = 0; off < text.length; off += 12) {
    const chunk = text.slice(off, off + 12);
    const hex = [];
    let asc = '';
    for (let i = 0; i < 12; i++) {
      if (i < chunk.length) {
        const code = chunk.charCodeAt(i);
        hex.push(code.toString(16).toUpperCase().padStart(2, '0'));
        asc += (code >= 32 && code <= 126) ? chunk[i] : '.';
      } else {
        hex.push('  ');
        asc += ' ';
      }
    }
    ctx.printLine(`${off.toString(16).toUpperCase().padStart(4, '0')}: ${hex.join(' ')}  |${asc}|`);
  }
}

export function startPktNet(state, ctx) {
  state.osType = 'PKTNET';
  state.mode = 'OS_PKTNET';
  ctx.dom.outputLog.innerHTML = '';
  ctx.printLine('=== PKT-NET v1.0 // RADIO-PACOTE [ADDR C000 | CHK 3D88] ===', 'term-inv');
  ctx.printLine('Comandos: LISTEN | BEACON <msg> | HEX <payloadId> | ROUTES | ROM');
  ctx.printLine('');
  ctx.setBusy(false);
}

export function handlePktNetCommand(raw, state, ctx) {
  const parts = String(raw || '').trim().split(/\s+/);
  const cmd = (parts[0] || '').toUpperCase();
  const args = parts.slice(1);

  if (cmd === 'HELP') {
    ctx.printLine('PKT-NET:');
    ctx.printLine('  LISTEN [STOP]    - Monitora quadros RF/TX em tempo real');
    ctx.printLine('  BEACON <msg>     - Enfileira quadro AFSK/FSK no tx-deck (via patchbay)');
    ctx.printLine('  HEX <payloadId>  - Hexdump de pacote capturado (RF ou K7)');
    ctx.printLine('  ROUTES           - Lista repetidores/fontes detectadas na sessao');
    ctx.printLine('  CLS / ROM        - Limpa tela / retorna ao ROM-MON');
    return;
  }

  if (cmd === 'CLS' || cmd === 'CLEAR') {
    ctx.dom.outputLog.innerHTML = '';
    return;
  }

  if (cmd === 'ROM' || cmd === 'EXIT' || cmd === 'REBOOT') {
    if (listenUnsub) { listenUnsub(); listenUnsub = null; }
    state.osType = 'DOS';
    state.mode = 'SHELL';
    ctx.printLine('PKT-NET encerrado. Retornando ao ROM-MON...');
    ctx.printLine('=== ROM-MON v2.1 === (Use ROMMON LIST | VERIFY <img|bin> | BOOT <addr|id>)');
    ctx.setBusy(false);
    return;
  }

  if (cmd === 'LISTEN') {
    if ((args[0] || '').toUpperCase() === 'STOP') {
      if (listenUnsub) { listenUnsub(); listenUnsub = null; }
      ctx.printLine('LISTEN parado.');
      return;
    }

    const rf = getLatestRfAudioSnapshot();
    const tx = getLatestTxCarrierSnapshot();
    if (rf.isOn) {
      const id = rf.payloadId || `${rf.band}_${rf.freqKhz}`;
      recordRoute(`RF:${rf.band}@${rf.freqKhz}kHz`);
      if (rf.payloadId && !capturedPayloads[rf.payloadId]) {
        capturedPayloads[rf.payloadId] = `RX ${rf.band} ${rf.freqKhz}kHz ${rf.mode} SNR=${rf.snr}dB`;
      }
      ctx.printLine(`[RX RF] FREQ=${rf.freqKhz}kHz MODE=${rf.mode} SNR=${rf.snr}dB CRC=${pseudoCrc(id)} ${rf.payloadId || ''}`);
    }
    if (tx.onAir) {
      const id = tx.payloadId || `TX_${tx.freqKhz}`;
      recordRoute(`TX:${tx.band}@${tx.freqKhz}kHz`);
      ctx.printLine(`[RX TX] FREQ=${tx.freqKhz}kHz MODE=${tx.mode} PWR=${tx.power}W CRC=${pseudoCrc(id)} ${tx.payloadId || ''}`);
    }

    if (!listenUnsub) {
      let lastLogAt = 0;
      listenUnsub = onBusEvent((msg) => {
        const now = Date.now();
        if (now - lastLogAt < 1100) return;
        if (msg?.type === 'rf_audio_snapshot' && msg.payload?.isOn) {
          lastLogAt = now;
          const r = msg.payload;
          recordRoute(`RF:${r.band}@${r.freqKhz}kHz`);
          if (r.payloadId && !capturedPayloads[r.payloadId]) {
            capturedPayloads[r.payloadId] = `RX ${r.band} ${r.freqKhz}kHz ${r.mode} SNR=${r.snr}dB`;
          }
          ctx.printLine(`[RX RF] FREQ=${r.freqKhz}kHz MODE=${r.mode} SNR=${r.snr}dB CRC=${pseudoCrc(String(r.freqKhz))}`);
        } else if (msg?.type === 'tx_carrier_snapshot' && msg.payload?.onAir) {
          lastLogAt = now;
          const t = msg.payload;
          recordRoute(`TX:${t.band}@${t.freqKhz}kHz`);
          ctx.printLine(`[RX TX] FREQ=${t.freqKhz}kHz MODE=${t.mode} PWR=${t.power}W CRC=${pseudoCrc(String(t.freqKhz))}`);
        }
      });
      ctx.printLine('LISTEN ativo (use LISTEN STOP para parar).');
    }
    return;
  }

  if (cmd === 'BEACON') {
    const msgText = args.join(' ').trim();
    if (!msgText) {
      ctx.printLine('Uso: BEACON <mensagem>');
      return;
    }
    if (!isRouteConnected('PC_DATA_OUT', 'TX_AUX_IN')) {
      ctx.printLine('PATCHBAY: rota PC_DATA_OUT -> TX_AUX_IN desconectada!');
      return;
    }
    const payloadId = `PKT_${pseudoCrc(msgText)}`;
    capturedPayloads[payloadId] = msgText;
    recordRoute('TX:BEACON');
    emitBusEvent('tx_queue_payload', { payloadId, text: msgText, mode: 'AFSK' }, 'TERMON-84');
    ctx.printLine(`BEACON enfileirado no tx-deck: ${payloadId} CRC=${pseudoCrc(msgText)} ("${msgText}")`);
    return;
  }

  if (cmd === 'HEX') {
    const id = args[0] || '';
    const tape = getLatestTapePlayFrame();
    if (tape?.payloadId && !capturedPayloads[tape.payloadId]) {
      capturedPayloads[tape.payloadId] = `K7:${tape.tapeLabel || tape.tapeId} @ ${tape.counter} SNR=${tape.snr}dB`;
    }
    if (!id) {
      ctx.printLine(`Payloads disponiveis: ${Object.keys(capturedPayloads).join(', ')}`);
      return;
    }
    const data = capturedPayloads[id] || capturedPayloads[id.toUpperCase()];
    if (!data) {
      ctx.printLine(`Payload nao encontrado: ${id}`);
      return;
    }
    printHexDump(data, id, ctx);
    return;
  }

  if (cmd === 'ROUTES') {
    ctx.printLine('=== REPETIDORES / FONTES DA SESSAO ===');
    if (seenRoutes.size) {
      seenRoutes.forEach((r) => ctx.printLine(`  * ${r}`));
    } else {
      ctx.printLine('  (nenhuma fonte ouvida ainda — execute LISTEN)');
    }
    const pb = getPatchbayRoutes();
    if (Array.isArray(pb)) {
      ctx.printLine('--- PATCHBAY ---');
      if (!pb.length) ctx.printLine('  (sem cabos conectados)');
      else pb.forEach((r) => ctx.printLine(`  ${r.from} -> ${r.to}`));
    } else {
      ctx.printLine('--- PATCHBAY: BYPASS (padrao) ---');
    }
    return;
  }

  ctx.printLine(`PKT-NET: comando '${cmd}' invalido. Digite HELP.`);
}
