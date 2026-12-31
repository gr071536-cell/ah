// termon-84/js/os/rt84.js
// Ambiente RT-84 de telemetria em tempo real (RT84.IMG, ADDR B000, CHK 7E10).
import {
  getClockSnapshot,
  getLatestTvAudioSnapshot,
  getLatestRfAudioSnapshot,
  getLatestTxCarrierSnapshot,
  getLatestTapePlayFrame,
  getLatestScopeProbeFrame,
  onBusEvent
} from '../../../shared/bus.js';
import {
  FLOPPY_CAPACITY_BYTES,
  calcDiskUsage,
  checkDriveReady,
  getDosDate,
  saveAllStorage
} from '../fs.js';

const MAX_BUFFER = 64;
let circularBuffer = [];
let armedTrigger = null; // { expr, metric, op, val, firedAt }
let unsubBus = null;

function readSourceSnapshot(source) {
  const src = String(source || 'TV').toUpperCase();
  if (src === 'TV') {
    const s = getLatestTvAudioSnapshot();
    return { source: 'TV', active: Boolean(s.isOn), snr: Number(s.quality) || 0, snrDb: Number(s.snr) || 0, carrier: Boolean(s.hasDataCarrier), freq: s.freqMhz ? `${s.freqMhz}MHz` : '-' };
  }
  if (src === 'RF') {
    const s = getLatestRfAudioSnapshot();
    return { source: 'RF', active: Boolean(s.isOn), snr: Number(s.quality) || 0, snrDb: Number(s.snr) || 0, carrier: Boolean(s.hasDataCarrier), freq: s.freqKhz ? `${s.freqKhz}kHz` : '-' };
  }
  if (src === 'TX') {
    const s = getLatestTxCarrierSnapshot();
    return { source: 'TX', active: Boolean(s.onAir), snr: s.onAir ? Math.max(0.1, Math.min(1, 1 - (s.swr - 1) * 0.12)) : 0, snrDb: s.onAir ? Math.round(38 - (s.swr - 1) * 5) : 0, carrier: Boolean(s.onAir), freq: s.freqKhz ? `${s.freqKhz}kHz` : '-' };
  }
  if (src === 'TAPE') {
    const s = getLatestTapePlayFrame();
    const active = Boolean(s?.tapeId && s.mode !== 'STOP' && s.mode !== 'EJECT');
    return { source: 'TAPE', active, snr: active ? (Number(s.quality) || 0) : 0, snrDb: active ? (Number(s.snr) || 0) : 0, carrier: Boolean(s?.payloadId), freq: s?.counter || '-' };
  }
  if (src === 'MODEM') {
    return { source: 'MODEM', active: true, snr: 0.85, snrDb: 34, carrier: true, freq: 'COM1' };
  }
  return null;
}

function checkTrigger(sample, ctx) {
  if (!armedTrigger || armedTrigger.firedAt) return;
  let fired = false;
  if (armedTrigger.metric === 'SNR') {
    if (armedTrigger.op === '>' && sample.snr > armedTrigger.val) fired = true;
    if (armedTrigger.op === '>=' && sample.snr >= armedTrigger.val) fired = true;
    if (armedTrigger.op === '<' && sample.snr < armedTrigger.val) fired = true;
  } else if (armedTrigger.metric === 'CARRIER') {
    fired = sample.carrier === armedTrigger.val;
  }
  if (fired) {
    const clk = getClockSnapshot();
    armedTrigger.firedAt = `${clk.day} ${clk.time}`;
    ctx?.printLine?.(`[TRIG DISPARADO] ${armedTrigger.expr} @ ${armedTrigger.firedAt} (${sample.source} SNR=${sample.snr.toFixed(2)})`);
  }
}

function ensureBusWatch(ctx) {
  if (unsubBus) return;
  unsubBus = onBusEvent((msg) => {
    if (!armedTrigger || armedTrigger.firedAt) return;
    if (msg?.type === 'tv_audio_snapshot') checkTrigger(readSourceSnapshot('TV'), ctx);
    if (msg?.type === 'rf_audio_snapshot') checkTrigger(readSourceSnapshot('RF'), ctx);
    if (msg?.type === 'tx_carrier_snapshot') checkTrigger(readSourceSnapshot('TX'), ctx);
    if (msg?.type === 'tape_play_frame') checkTrigger(readSourceSnapshot('TAPE'), ctx);
  });
}

export function startRt84(state, ctx) {
  state.osType = 'RT84';
  state.mode = 'OS_RT84';
  ensureBusWatch(ctx);
  ctx.dom.outputLog.innerHTML = '';
  ctx.printLine('=== RT-84 // TELEMETRIA EM TEMPO REAL [ADDR B000 | CHK 7E10] ===', 'term-inv');
  ctx.printLine('Comandos: STATUS | SAMPLE <fonte> <n> | TRIG <cond> | DUMP | ROM');
  ctx.printLine('');
  handleRt84Command('STATUS', state, ctx);
  ctx.setBusy(false);
}

export function handleRt84Command(raw, state, ctx) {
  const parts = String(raw || '').trim().split(/\s+/);
  const cmd = (parts[0] || 'STATUS').toUpperCase();
  const args = parts.slice(1);

  if (cmd === 'HELP') {
    ctx.printLine('RT-84:');
    ctx.printLine('  STATUS               - Fontes ativas (TV, RF, TAPE, TX, MODEM)');
    ctx.printLine('  SAMPLE <fonte> <n>   - Captura n leituras no buffer circular');
    ctx.printLine('  TRIG <condicao>      - Ex.: TRIG SNR > 0.6  |  TRIG CARRIER == TRUE');
    ctx.printLine('  DUMP                 - Grava o buffer capturado em B:\\');
    ctx.printLine('  CLS / ROM            - Limpa tela / retorna ao ROM-MON');
    return;
  }

  if (cmd === 'CLS' || cmd === 'CLEAR') {
    ctx.dom.outputLog.innerHTML = '';
    return;
  }

  if (cmd === 'ROM' || cmd === 'EXIT' || cmd === 'REBOOT') {
    if (unsubBus) { unsubBus(); unsubBus = null; }
    state.osType = 'DOS';
    state.mode = 'SHELL';
    ctx.printLine('RT-84 encerrado. Retornando ao ROM-MON...');
    ctx.printLine('=== ROM-MON v2.1 === (Use ROMMON LIST | VERIFY <img|bin> | BOOT <addr|id>)');
    ctx.setBusy(false);
    return;
  }

  if (cmd === 'STATUS') {
    const clk = getClockSnapshot();
    const scope = getLatestScopeProbeFrame();
    ctx.printLine(`[${clk.day} ${clk.time}] FONTES NO BARRAMENTO:`);
    ['TV', 'RF', 'TAPE', 'TX', 'MODEM'].forEach((src) => {
      const s = readSourceSnapshot(src);
      ctx.printLine(`  ${src.padEnd(6, ' ')} ${s.active ? 'ATIVO  ' : 'OFF    '} SNR=${s.snr.toFixed(2)} (${String(s.snrDb).padStart(2, ' ')} dB)  CARRIER=${s.carrier ? 'TRUE ' : 'FALSE'}  ${s.freq}`);
    });
    ctx.printLine(`  SCOPE  ${scope.isOn ? `${scope.viewMode} ${scope.triggered ? 'LOCK' : 'UNSYNC'}` : 'OFF'}`);
    ctx.printLine(`  BUFFER ${circularBuffer.length}/${MAX_BUFFER} amostras | TRIG: ${armedTrigger ? `${armedTrigger.expr} (${armedTrigger.firedAt ? 'DISPARADO ' + armedTrigger.firedAt : 'ARMADO'})` : 'OFF'}`);
    return;
  }

  if (cmd === 'SAMPLE') {
    const srcName = (args[0] || 'TV').toUpperCase();
    const count = Math.max(1, Math.min(32, Number(args[1]) || 8));
    const base = readSourceSnapshot(srcName);
    if (!base) {
      ctx.printLine('Fonte invalida. Use: TV | RF | TAPE | TX | MODEM');
      return;
    }

    const clk = getClockSnapshot();
    const batch = [];
    for (let i = 0; i < count; i++) {
      const jitter = (Math.random() - 0.5) * (base.active ? 0.14 : 0.04);
      const val = Number(Math.max(0, Math.min(1, base.snr + jitter)).toFixed(3));
      const entry = {
        ts: `${clk.time}`,
        source: srcName,
        snr: val,
        carrier: base.carrier
      };
      batch.push(entry);
      circularBuffer.push(entry);
      if (circularBuffer.length > MAX_BUFFER) circularBuffer.shift();
      checkTrigger(entry, ctx);
    }

    const vals = batch.map((b) => b.snr);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    ctx.printLine(`SAMPLE ${srcName} (${count} leituras) -> MIN=${min.toFixed(3)} MAX=${max.toFixed(3)} MED=${avg.toFixed(3)} PICO=${max.toFixed(3)}`);
    ctx.printLine(`Buffer circular: ${circularBuffer.length}/${MAX_BUFFER} amostras.`);
    return;
  }

  if (cmd === 'TRIG') {
    const expr = args.join(' ').toUpperCase();
    if (!expr) {
      ctx.printLine(armedTrigger ? `TRIG: ${armedTrigger.expr} (${armedTrigger.firedAt || 'ARMADO'})` : 'Uso: TRIG SNR > 0.6  |  TRIG CARRIER == TRUE');
      return;
    }
    const snrM = expr.match(/^SNR\s*(>=|>|<)\s*([0-9.]+)$/);
    const carM = expr.match(/^CARRIER\s*==\s*(TRUE|FALSE)$/);
    if (snrM) {
      armedTrigger = { expr, metric: 'SNR', op: snrM[1], val: Number(snrM[2]), firedAt: null };
      ctx.printLine(`TRIG armado: ${expr}`);
      return;
    }
    if (carM) {
      armedTrigger = { expr, metric: 'CARRIER', op: '==', val: carM[1] === 'TRUE', firedAt: null };
      ctx.printLine(`TRIG armado: ${expr}`);
      return;
    }
    ctx.printLine('Condicao invalida. Ex.: TRIG SNR > 0.6 | TRIG CARRIER == TRUE');
    return;
  }

  if (cmd === 'DUMP') {
    if (!circularBuffer.length) {
      ctx.printLine('Buffer vazio. Execute SAMPLE <fonte> <n> primeiro.');
      return;
    }
    if (!checkDriveReady('B', state, ctx)) return;
    const clk = getClockSnapshot();
    const lines = [
      `RT-84 DUMP // ${clk.day} ${clk.time}`,
      `AMOSTRAS: ${circularBuffer.length}`,
      `TRIG: ${armedTrigger ? `${armedTrigger.expr} [${armedTrigger.firedAt || 'ARMADO'}]` : 'NONE'}`,
      '---',
      ...circularBuffer.map((e, i) => `${String(i + 1).padStart(2, '0')} ${e.ts} ${e.source.padEnd(5, ' ')} SNR=${e.snr.toFixed(3)} CAR=${e.carrier ? 1 : 0}`)
    ];
    const content = lines.join('\n');
    const usage = calcDiskUsage(state.drives.B);
    const free = Math.max(0, FLOPPY_CAPACITY_BYTES - usage.bytes);
    if (content.length > free) {
      ctx.printLine(`Espaco insuficiente em B: (${content.length} B necessarios, ${free} B livres).`);
      return;
    }
    const fname = `RT84_${clk.timeShort.replace(':', '')}.LOG`;
    state.drives.B.children[fname] = {
      type: 'file',
      date: getDosDate(),
      readonly: false,
      hidden: false,
      content
    };
    saveAllStorage(state);
    ctx.printLine(`Buffer gravado em B:\\${fname} (${content.length} B | ${free - content.length} B livres).`);
    return;
  }

  ctx.printLine(`RT-84: comando '${cmd}' invalido. Digite HELP.`);
}
