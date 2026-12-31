// termon-84/js/bbs/hamradio.js
// BBS de Radioamador e Packet Radio: PY2-BBS / REPETIDORA SUL (555-7073).
import {
  getClockSnapshot,
  getLatestRfAudioSnapshot,
  getLatestTxCarrierSnapshot,
  isRouteConnected,
  onBusEvent
} from '../../../shared/bus.js';
import {
  FLOPPY_CAPACITY_BYTES,
  calcDiskUsage,
  checkDriveReady,
  getDosDate,
  saveAllStorage
} from '../fs.js';
import { HAM_MANUAL_FILES } from './ham_docs.js';

const HAM_KEY = 'bancada84_hamradio_v1';
const HAM_DL_KEY = 'bancada84_hamradio_dl_v1';
const MAX_PACKET_LOG = 16;

const TECH_FILES = {
  '1': {
    title: 'QCODES.TXT',
    content: [
      '=== CODIGOS Q ESSENCIAIS (CW / SSB) ===',
      'QRM : Interferencia de outras estacoes',
      'QRN : Ruido atmosferico / estatica',
      'QSB : Variacao de sinal (fading)',
      'QSL : Confirmo recebimento / cartao QSL',
      'QSO : Conversacao / contato bilateral',
      'QTH : Localizacao da estacao',
      'QRP : Operacao em baixa potencia (<5W)',
      'QRT : Encerrando transmissoes'
    ].join('\n')
  },
  '2': {
    title: 'AFSK_12.TXT',
    content: [
      '=== NOTA TECNICA: AFSK 1200 BAUD (BELL 202) ===',
      'Mark  : 1200 Hz (ou 2125 Hz RTTY)',
      'Space : 2200 Hz (ou 2295 Hz RTTY)',
      'Dica  : Mantenha DRIVE abaixo de 70% no TX',
      '        para evitar clipping e harmonicos.',
      'Rota  : PC_DATA_OUT -> TX_AUX_IN no Patchbay.'
    ].join('\n')
  },
  '3': {
    title: 'ANT_84.TXT',
    content: [
      '=== DIPOLO DE MEIA ONDA (40m / 7040 kHz) ===',
      'Comprimento total : 142.5 / f(MHz) = 20.2 m',
      'Cada braco        : ~10.1 m de fio 14 AWG',
      'Impedancia        : ~50-72 ohm no centro',
      'Meta de SWR / ROE : <= 1.5:1 (ajuste TUNE/LOAD)'
    ].join('\n')
  },
  ...HAM_MANUAL_FILES
};

const FREQ_TABLE = [
  'BANDA  FREQ(kHz)  MODO  HORARIO     NOTA',
  '---------------------------------------------------------',
  'MW      680       AM    00:00-24:00 Emissora local / cal.',
  'MW     1120       AM    19:00-06:00 Beacon Morse / MW',
  'SW     4920       USB   18:00-06:00 Estacao de numeros',
  'SW     7040       LSB   20:00-05:00 Rodada CW 40m (QSO)',
  'SW     7050       AM    18:00-06:00 Teste TX-DECK bancada',
  'SW    10110       USB   00:00-24:00 Portadora FSK pacotes',
  'SW    14230       AM    08:00-18:00 Diurna 20m / voz',
  'VHF   98500       FM    00:00-24:00 Enlace local TX VHF'
];

const OPERATOR_MURAL = [
  { call: 'PY2KRL', date: '11/10/84', text: 'Banda de 40m (7040 LSB) abriu bem depois das 21h UTC.' },
  { call: 'PY2MTR', date: '12/10/84', text: 'Alguem copiando os pulsos em 4920 USB? QSB forte aqui.' },
  { call: 'PY2SUL', date: '13/10/84', text: 'Lembrete: baixar o DRIVE se passar de 70% pra nao clipar.' },
  { call: 'PY2VHF', date: '13/10/84', text: 'Quem quiser descansar do CW, a ARCADE-84 (555-8421) ta otima.' },
  { call: 'PY2NTE', date: '14/10/84', text: '10110 USB chegando limpo para gravar em fita K7.' }
];

function loadPacketLog() {
  try {
    const raw = localStorage.getItem(HAM_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let packetLog = loadPacketLog();
let unsubBus = null;

function savePacketLog() {
  try {
    localStorage.setItem(HAM_KEY, JSON.stringify(packetLog.slice(0, MAX_PACKET_LOG)));
  } catch {}
}

function getUtcTimeInfo() {
  const clk = getClockSnapshot();
  // Relógio interno local está em BRT (-03:00); soma 3h para UTC
  const utcH = (clk.hours + 3) % 24;
  const utcStr = `${String(utcH).padStart(2, '0')}:${String(clk.minutes).padStart(2, '0')} UTC`;
  const isNightLocal = clk.hours >= 18 || clk.hours < 6;
  const sfi = 76 + ((clk.date * 7 + utcH) % 29); // SFI plausível para mínimo solar de 1984 (76-104)
  const kIdx = 1 + ((clk.date + clk.hours) % 4);
  const propLabel = isNightLocal ? 'SW BAIXA ABERTA' : 'DIURNA / 20m FAVORAVEL';
  return { clk, utcH, utcStr, isNightLocal, sfi, kIdx, propLabel };
}

function recordPacket(entry) {
  const last = packetLog[0];
  if (last && last.src === entry.src && last.freq === entry.freq && last.mode === entry.mode && (Date.now() - (last.ts || 0) < 3000)) {
    return;
  }
  packetLog.unshift({ ...entry, ts: Date.now() });
  if (packetLog.length > MAX_PACKET_LOG) packetLog.length = MAX_PACKET_LOG;
  savePacketLog();
}

function ensureBusTap() {
  if (unsubBus) return;
  unsubBus = onBusEvent((msg) => {
    const info = getUtcTimeInfo();
    if (msg?.type === 'tx_carrier_snapshot' && msg.payload?.onAir) {
      const t = msg.payload;
      recordPacket({
        time: info.utcStr.slice(0, 5),
        src: 'TX',
        freq: `${t.freqKhz}kHz`,
        mode: t.mode,
        swr: Number(t.swr || 1).toFixed(1),
        snr: '-',
        clip: Boolean(t.clipping),
        payload: t.payloadId || '-'
      });
    } else if (msg?.type === 'rf_audio_snapshot' && msg.payload?.isOn && msg.payload?.hasDataCarrier) {
      const r = msg.payload;
      recordPacket({
        time: info.utcStr.slice(0, 5),
        src: 'RF',
        freq: `${r.freqKhz}kHz`,
        mode: r.mode,
        swr: '-',
        snr: `${r.snr}dB`,
        clip: false,
        payload: r.payloadId || '-'
      });
    }
  });
}

function printHeader(ctx) {
  const info = getUtcTimeInfo();
  ctx.printLine('+--------------------------------------------------------+');
  ctx.printLine(`| PY2-BBS // REPETIDORA SUL   ${info.utcStr}   SFI:${info.sfi}  K:${info.kIdx} |`);
  ctx.printLine(`| PROP: ${info.propLabel.padEnd(48, ' ')} |`);
  ctx.printLine('+--------------------------------------------------------+');
}

function showMenu(ctx) {
  ensureBusTap();
  ctx.printLine('');
  printHeader(ctx);
  ctx.printLine('  [B] Boletins de Propagacao (MW / SW / VHF)');
  ctx.printLine('  [F] Tabela de Frequencias (rf-deck / tx-deck)');
  ctx.printLine('  [P] Packet Log (ultimos quadros RF/TX)');
  ctx.printLine('  [S] Status do Sinal (TX, Patchbay, SWR)');
  ctx.printLine('  [A] Arquivos Tecnicos (DL para A:/B:)');
  ctx.printLine('  [M] Mural dos Operadores (PY2...)');
  ctx.printLine('  [EXIT] Desconectar');
}

export function isHamNode(cleanNode) {
  return cleanNode === '5557073';
}

function loadDownloadedList() {
  try {
    const raw = localStorage.getItem(HAM_DL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordDownloadedFile(fileName) {
  const list = new Set(loadDownloadedList());
  list.add(fileName);
  try {
    localStorage.setItem(HAM_DL_KEY, JSON.stringify([...list]));
  } catch {}
}

export function getHamExtraCommands() {
  return ['MENU', 'B', 'F', 'P', 'S', 'A', 'M', 'VIEW <id>', 'DL <id>'];
}

export async function handleHamAction(cmd, args, state, ctx) {
  ensureBusTap();
  const upper = String(cmd || '').toUpperCase();

  if (upper === 'MENU' || upper === 'HAM' || upper === 'PY2') {
    showMenu(ctx);
    return true;
  }

  if (upper === 'B') {
    const info = getUtcTimeInfo();
    ctx.printLine('');
    printHeader(ctx);
    ctx.printLine(`  DATA LOCAL: ${info.clk.day} ${info.clk.timeShort} | FLUXO SOLAR: ${info.sfi} SFU`);
    ctx.printLine(`  MW (530-1700 kHz) : ${info.isNightLocal ? 'Alcance regional forte (onda ionosferica).' : 'Alcance local estavel.'}`);
    ctx.printLine(`  SW (3.0-18.0 MHz) : ${info.isNightLocal ? 'FAVORAVEL 40m/60m (4920/7040 kHz). 20m fechando.' : 'FAVORAVEL 20m (14230 kHz). Faixas baixas atenuadas.'}`);
    ctx.printLine(`  VHF (54-216 MHz)  : Propagacao normal de visada direta. Sem duto.`);
    return true;
  }

  if (upper === 'F') {
    ctx.printLine('');
    ctx.printLine('=== [F] TABELA DE FREQUENCIAS (COMPATIVEL RF/TX) ===', 'term-inv');
    FREQ_TABLE.forEach((l) => ctx.printLine(`  ${l}`));
    return true;
  }

  if (upper === 'P') {
    const rf = getLatestRfAudioSnapshot();
    const tx = getLatestTxCarrierSnapshot();
    if (tx.onAir) {
      recordPacket({
        time: getUtcTimeInfo().utcStr.slice(0, 5),
        src: 'TX',
        freq: `${tx.freqKhz}kHz`,
        mode: tx.mode,
        swr: Number(tx.swr || 1).toFixed(1),
        snr: '-',
        clip: Boolean(tx.clipping),
        payload: tx.payloadId || '-'
      });
    }
    if (rf.isOn && rf.hasDataCarrier) {
      recordPacket({
        time: getUtcTimeInfo().utcStr.slice(0, 5),
        src: 'RF',
        freq: `${rf.freqKhz}kHz`,
        mode: rf.mode,
        swr: '-',
        snr: `${rf.snr}dB`,
        clip: false,
        payload: rf.payloadId || '-'
      });
    }

    ctx.printLine('');
    ctx.printLine('=== [P] PACKET LOG (ULTIMOS QUADROS) ===', 'term-inv');
    if (!packetLog.length) {
      ctx.printLine('  (nenhum quadro registrado ainda — ative RF ou TX)');
      return true;
    }
    packetLog.slice(0, 10).forEach((p) => {
      const alert = p.clip ? ' [ALERTA: CLIPPING!]' : '';
      ctx.printLine(`  ${p.time} ${p.src} ${p.freq.padEnd(9, ' ')} ${String(p.mode).padEnd(5, ' ')} SWR=${p.swr} SNR=${p.snr} ${p.payload}${alert}`);
    });
    return true;
  }

  if (upper === 'S') {
    const tx = getLatestTxCarrierSnapshot();
    const rf = getLatestRfAudioSnapshot();
    const routePcTx = isRouteConnected('PC_DATA_OUT', 'TX_AUX_IN');
    const routeTvTape = isRouteConnected('TV_RF', 'TAPE_REC_IN');
    const swrOk = Number(tx.swr || 1) <= 2.0;

    ctx.printLine('');
    printHeader(ctx);
    ctx.printLine(`  TX-DECK   : ${tx.onAir ? `ON AIR (${tx.band} ${tx.freqKhz}kHz ${tx.mode} ${tx.power}W)` : `STANDBY / ${tx.state || 'OFF'}`}`);
    ctx.printLine(`  SWR / ROE : ${Number(tx.swr || 1).toFixed(1)}:1  [${swrOk ? 'ACEITAVEL' : 'ALTO - AJUSTE TUNE/LOAD'}]${tx.clipping ? '  [CLIPPING!]' : ''}`);
    ctx.printLine(`  RF-DECK   : ${rf.isOn ? `${rf.band} ${rf.freqKhz}kHz (${rf.mode}) SNR=${rf.snr}dB` : 'OFF'}`);
    ctx.printLine(`  PATCHBAY  : PC->TX=${routePcTx ? 'OK' : 'ABERTO'} | TV->K7=${routeTvTape ? 'OK' : 'ABERTO'}`);
    return true;
  }

  if (upper === 'A') {
    const dlSet = new Set(loadDownloadedList());
    ctx.printLine('');
    ctx.printLine('=== [A] ARQUIVOS TECNICOS ===', 'term-inv');
    Object.entries(TECH_FILES).forEach(([id, f]) => {
      const mark = dlSet.has(f.title) ? ' [DL]' : '';
      ctx.printLine(`  [${id}] ${f.title.padEnd(14, ' ')} (${f.content.length} B)${mark}`);
    });
    ctx.printLine('  Use: VIEW <1..7>  |  DL <1..7> [A:|B:]');
    return true;
  }

  if (upper === 'VIEW') {
    const f = TECH_FILES[args[0]];
    if (!f) {
      ctx.printLine('Uso: VIEW <1..7>');
      return true;
    }
    ctx.printLine('');
    ctx.printLine(f.content);
    return true;
  }

  if (upper === 'DL' || upper === 'DOWNLOAD') {
    const f = TECH_FILES[args[0]];
    if (!f) {
      ctx.printLine('Uso: DL <1..7> [A:|B:]');
      return true;
    }
    const drive = (args[1] || state.currentDrive || 'A').replace(':', '').toUpperCase();
    if (!['A', 'B'].includes(drive) || !checkDriveReady(drive, state, ctx)) return true;
    const usage = calcDiskUsage(state.drives[drive]);
    const free = Math.max(0, FLOPPY_CAPACITY_BYTES - usage.bytes);
    if (f.content.length > free) {
      ctx.printLine(`Espaco insuficiente em ${drive}: (${free} B livres).`);
      return true;
    }
    state.drives[drive].children[f.title] = {
      type: 'file',
      date: getDosDate(),
      readonly: false,
      hidden: false,
      content: f.content
    };
    saveAllStorage(state);
    recordDownloadedFile(f.title);
    ctx.printLine(`Arquivo salvo: ${drive}:\\${f.title} (${f.content.length} B).`);
    return true;
  }

  if (upper === 'M') {
    ctx.printLine('');
    ctx.printLine('=== [M] MURAL DOS OPERADORES ===', 'term-inv');
    OPERATOR_MURAL.forEach((m) => {
      ctx.printLine(`  [${m.date}] ${m.call}: ${m.text}`);
    });
    return true;
  }

  return false;
}
