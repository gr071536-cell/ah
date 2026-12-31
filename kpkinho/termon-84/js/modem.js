// termon-84/js/modem.js
import { RetroAudio } from './audio.js';
import { getDosDate, saveAllStorage, checkDriveReady } from './fs.js';
import { EXTRA_SYSTEMS } from './systems.js';
import {
  LT_NODE_ID,
  isLogicTheoristNode,
  getLogicTheoristNode,
  startLogicTheoristSession,
  handleLogicTheoristInput
} from './bbs/logic_theorist.js';

const ROLE_LEVEL = {
  guest: 1,
  op: 2,
  root: 3
};

export const BBS_NODES = {
  '4048821': {
    name: 'ESTACAO-04 BBS',
    baud: 1200,
    users: {
      GUEST: { pass: 'PUBLICO', role: 'guest' },
      OPERADOR: { pass: 'CANAL4', role: 'op' }
    },
    banner: [
      '==============================================',
      '  CONECTADO A: ESTACAO-04 BBS (1200 BAUD)',
      '  ACESSO PUBLICO: GUEST / PUBLICO',
      '  AVISO: ACESSO RESTRITO A OPERADORES',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'ROTINA_TURNO.TXT',
        minRole: 'guest',
        content: 'TURNO 00H-06H // SETOR SUL\nCH 02: NORMAL | CH 06: NORMAL | CH 07: NORMAL\nCH 09: NORMAL | CH 11: NORMAL | CH 13: NORMAL\nNenhuma manutencao eletrica agendada.'
      },
      '2': {
        title: 'INTERFERENCIA.LOG',
        minRole: 'guest',
        content: 'LOG #01 - 13/10/1984 03:17\nCanal 4 VHF (67.25 MHz) apresentou trem de pulsos e eco lateral.\nSincronismo do monitor permaneceu estavel durante o evento.\nConsulta tecnica completa: usuario OPERADOR / senha CANAL4.'
      },
      '3': {
        title: 'NOTA_ANTIGA.TXT',
        minRole: 'guest',
        content: 'MEMO 08/09/1984\nTroca de cabo coaxial da torre norte concluida.\nTestes de impedancia dentro do padrao (50 ohm).'
      },
      '4': {
        title: 'MEMO_RH_1979.TXT',
        minRole: 'guest',
        content: 'ARQUIVO DE PESSOAL // REGISTRO 041/79\nEX-OPERADOR: M. ALVES (USUARIO: ALVES)\nADMISSAO: 1979  |  DESLIGAMENTO: 1982\nSETOR: ARQUIVO TECNICO / TORRE-SUL\nOBS: politica antiga da rede usava senha no padrao USUARIO+ANO.\nConta ainda consta em aberto na lista de auditoria.'
      },
      '5': {
        title: 'ESCALA_OUT84.TXT',
        minRole: 'guest',
        content: 'ESCALA OUTUBRO/1984\n00H-06H: P. SOUZA  | 06H-12H: R. LIMA\n12H-18H: C. DIAS   | 18H-00H: T. ROCHA'
      },
      '6': {
        title: 'REL_ANOMALIAS.TXT',
        minRole: 'op',
        content: 'RELATORIO INTERNO // REDE VHF-SUL\n1. Os pulsos no CH 04 (03:11-03:19) nao foram evento isolado.\n   Registros semelhantes foram arquivados em 777-0004 (TORRE-SUL).\n2. O mesmo acesso (OPERADOR / CANAL4) abre a consulta basica la.\n3. Lotes antigos (1979-1982) seguem restritos a contas legadas.'
      },
      '7': {
        title: 'CHECKLIST_VHF.TXT',
        minRole: 'op',
        content: 'CHECKLIST DIARIO\n[OK] Fonte 12V estavel\n[OK] Ventilacao do transmissor\n[OK] Nivel de modulacao PAL-M\n[OK] Aterramento da torre principal'
      },
      '8': {
        title: 'SCAN_R.BAT',
        minRole: 'op',
        content: '@ECHO OFF\nECHO VERIFICANDO PORTADORA...\nPAUSE\nPLAY C4:120 G4:120 C5:240'
      },
      '9': {
        title: 'BOOT_X2.IMG',
        minRole: 'op',
        content: '{"format":"TERMON84_DISK_V1","drive":"B","tree":{"type":"dir","date":"14/10/84","children":{"README.TXT":{"type":"file","date":"14/10/84","readonly":false,"hidden":false,"content":"Bootloader secundario desbloqueado via ESTACAO-04 / TORRE-SUL."},"TEMA.TXT":{"type":"file","date":"14/10/84","readonly":false,"hidden":false,"content":"E4:120 G4:120 B4:120 E5:260"}}}}'
      }
    }
  },
  '5550199': {
    name: 'REDE-METRO BBS',
    baud: 300,
    users: {
      GUEST: { pass: 'METRO84', role: 'guest' }
    },
    banner: [
      '==============================================',
      '  REDE-METRO BBS // ARQUIVO PUBLICO',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'LISTA_NOS.TXT',
        minRole: 'guest',
        content: '404-8821 : ESTACAO-04\n555-0199 : REDE-METRO\n777-0004 : TORRE-SUL\n909-1100 : COFRE-VHF'
      },
      '2': {
        title: 'ARPEGGIO.BAS',
        minRole: 'guest',
        content: '10 PRINT "ROM TRACKER"\n20 PLAY "C4:120 E4:120 G4:120 C5:240"\n30 END'
      }
    }
  },
  '7770004': {
    name: 'TORRE-SUL TELEMETRIA',
    baud: 1200,
    users: {
      OPERADOR: { pass: 'CANAL4', role: 'op' },
      ALVES: { pass: 'ALVES1979', role: 'root' },
      ROOT: { pass: 'SUL1984', role: 'root' }
    },
    banner: [
      '==============================================',
      '  TORRE-SUL // REPETIDORA VHF CANAL 04',
      '  NIVEL DE ACESSO VERIFICADO POR CREDENCIAL',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'BOLETIM_SUL.TXT',
        minRole: 'op',
        content: 'BOLETIM DE MONITORAMENTO // TORRE-SUL\nFora dos canais normais (2,4,6,7,9,11,13) ha portadoras breves\nsem identificacao de grade durante a madrugada e fim de noite.\nSem registros publicos de frequencia neste nivel de acesso.'
      },
      '2': {
        title: 'INVENTARIO.LOG',
        minRole: 'op',
        content: 'ARQUIVOS EM TORRE-SUL:\n- Consulta basica: BOLETIM_SUL.TXT / NOTA_TURNO_04.TXT\n- Nivel restrito: lotes 1979-1982 (varredura, ramais e pacotes).\nNOTA: apenas conta legada de ex-operador (ver RH em 404-8821)\nou administracao tem permissao para abrir o diretorio restrito.'
      },
      '3': {
        title: 'NOTA_TURNO_04.TXT',
        minRole: 'op',
        content: 'GERADOR: DIESEL 78% | BATERIA: 13.1V\nTEMPERATURA DA SALA: 21C | UMIDADE: 54%\nTroca de fusivel da fonte auxiliar concluida.'
      },
      '4': {
        title: 'MENSAGEM_79.TXT',
        minRole: 'root',
        content: 'ANOTACAO PRIVADA // M. ALVES (OUT/1981)\n----------------------------------------\nNAO PROCURE NO CANAL 04.\nO CANAL 04 SO REPETE O ECO DO TURNO.\nAS TRANSMISSOES REAIS ENTRAM ENTRE OS CANAIS,\nEM HORARIO FECHADO E FORA DE H-HOLD / V-HOLD PADRAO.\nSe conseguir ler a mensagem, responda no ramal ativo.'
      },
      '5': {
        title: 'OBS_ESTRUTURA.LOG',
        minRole: 'root',
        content: 'LOG RESTRITO #79-B\n01:42 - Eco curto fora da grade, sem cabecalho.\n04:23 - Portadora limpa por poucos segundos; some apos pulso.\n22:14 - Interferencia lateral curta, ruido de borda.\nDica: use WAIT para avancar o relogio ate cada janela.'
      },
      '6': {
        title: 'TABELA_VARR.DAT',
        minRole: 'root',
        content: 'TABELA DE VARREDURA MANUAL (NAO ESTA NO ESPECTRO)\n--------------------------------------------------\n[A] FREQ:  94.40 MHz | AZM: 140 deg | HORA: 01:40-01:55 | H:+4  V:-6\n[B] FREQ: 112.80 MHz | AZM: 285 deg | HORA: 04:20-04:35 | H:+18 V:-14\n[C] FREQ: 158.60 MHz | AZM:  60 deg | HORA: 22:10-22:25 | H:-8  V:+10\n\nOBS: Sintonize manualmente no dial da TV (nao use CH+/CH-).\n     Ajuste antena (Q/E ou Alt+setas), H-HOLD e V-HOLD.'
      },
      '7': {
        title: 'PACOTE.HEX',
        minRole: 'root',
        content: '31 31 32 2E 38 30 20 4D 48 7A 20 7C 20 41 5A 4D 20 32 38 35 20 64 65 67 20 7C 20 30 34 3A 32 30 2D 30 34 3A 33 35 20 7C 20 48 2D 48 4F 4C 44 20 2B 31 38 20 56 2D 48 4F 4C 44 20 2D 31 34'
      },
      '8': {
        title: 'AGENDA_RAMAIS.TXT',
        minRole: 'root',
        content: 'RAMAIS DE RETORNO ANOTADOS (TESTAR NO COM1):\n--------------------------------------------------\n318-4402  USER: TECNICO  SENHA: TORRE81  (BASE LESTE)\n442-0190  USER: OP       SENHA: SUL79    (ANTIGA)\n665-7721  USER: BASE     SENHA: REDE82   (COLETOR)\n909-1100  USER: SYSOP    SENHA: VHF67    (COFRE-VHF)\n712-9033  USER: ARCH     SENHA: BANC80   (BACKUP)\n821-0514  USER: SUP      SENHA: VHF83    (SUPERVISAO)\n\nOBS: A maioria foi desativada em 83. Tente ate conectar.'
      },
      '9': {
        title: 'PORTADORA.DAT',
        minRole: 'root',
        content: 'FREQ_BASE=67.25MHz\nCHAVE_COFRE=VHF67\nBOOT_EXTRA=BOOT_X2.IMG'
      },
      '10': {
        title: 'BOOT_X2.IMG',
        minRole: 'root',
        content: '{"format":"TERMON84_DISK_V1","drive":"B","tree":{"type":"dir","date":"14/10/84","children":{"README.TXT":{"type":"file","date":"14/10/84","readonly":false,"hidden":false,"content":"Bootloader secundario desbloqueado via TORRE-SUL."},"TEMA.TXT":{"type":"file","date":"14/10/84","readonly":false,"hidden":false,"content":"E4:120 G4:120 B4:120 E5:260"}}}}'
      }
    }
  },
  '9091100': {
    name: 'COFRE-VHF KERNEL',
    baud: 2400,
    users: {
      SYSOP: { pass: 'VHF67', role: 'root' }
    },
    banner: [
      '==============================================',
      '  COFRE-VHF // DEPOSITO DE IMAGENS',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'TRACKER_DEMO.TXT',
        minRole: 'root',
        content: 'C4:140 G4:140 A4:140 G4:280 R:120 E4:140 D4:140 C4:320'
      },
      '2': {
        title: 'ARCADE_PATCH.BAT',
        minRole: 'root',
        content: '@ECHO OFF\nECHO PATCH APLICADO COM SUCESSO\nPLAY G4:100 B4:100 D5:200'
      }
    }
  }
};

export const ALL_NODES = {
  ...BBS_NODES,
  ...EXTRA_SYSTEMS,
  [LT_NODE_ID.replace(/\D/g, '')]: getLogicTheoristNode()
};

const modemListeners = new Set();
const modemHooks = {
  onAnswer: null,
  onConnect: null,
  onBBSFileRead: null,
  onBBSAction: null,
  getExtraBBSCommands: null
};

export function setModemHooks(hooks = {}) {
  if (typeof hooks.onAnswer === 'function') modemHooks.onAnswer = hooks.onAnswer;
  if (typeof hooks.onConnect === 'function') modemHooks.onConnect = hooks.onConnect;
  if (typeof hooks.onBBSFileRead === 'function') modemHooks.onBBSFileRead = hooks.onBBSFileRead;
  if (typeof hooks.onBBSAction === 'function') modemHooks.onBBSAction = hooks.onBBSAction;
  if (typeof hooks.getExtraBBSCommands === 'function') modemHooks.getExtraBBSCommands = hooks.getExtraBBSCommands;
}

export function dropModemDtr(ctx) {
  setModemPower(false, ctx);
}

export async function triggerIncomingRing(ctx, { rings = 2, hint = '' } = {}) {
  if (!modemConfig.power || !ctx?._state?.isOn) return false;
  modemConfig.ringing = true;
  modemConfig.statusText = 'RING';
  notifyModem();

  for (let i = 0; i < rings; i++) {
    if (!modemConfig.power || !ctx._state.isOn) return false;
    modemBeep(620, 0.12, 0.05);
    await ctx.sleep(260);
    ctx.printLine('RING');
    await ctx.sleep(900);
  }
  if (hint) ctx.printLine(`DICA: ${hint}`);
  return true;
}

export const modemConfig = {
  power: true,
  echo: true,
  quiet: false,
  verbose: true,
  speaker: 1, // 0=off, 1=no connect, 2=always
  volume: 2,  // 0..3
  autoAnswer: 0,
  baud: 1200,
  lastNumber: '404-8821',
  online: false,
  ringing: false,
  statusText: 'READY'
};

function notifyModem() {
  const snap = { ...modemConfig };
  modemListeners.forEach((fn) => fn(snap));
}

export function subscribeModem(fn) {
  modemListeners.add(fn);
  fn({ ...modemConfig });
  return () => modemListeners.delete(fn);
}

function shouldPlayModemAudio(isConnected = false) {
  if (!modemConfig.power || modemConfig.volume === 0) return false;
  if (modemConfig.speaker === 0) return false;
  if (modemConfig.speaker === 1 && isConnected) return false;
  return true;
}

function modemBeep(freq, dur, baseVol, isConnected = false) {
  if (!shouldPlayModemAudio(isConnected)) return;
  RetroAudio.playBeep(freq, dur, baseVol * (modemConfig.volume / 2));
}

function modemDTMF(digit, dur, baseVol) {
  if (!shouldPlayModemAudio(false)) return;
  RetroAudio.playDTMF(digit, 0, baseVol * (modemConfig.volume / 2));
}

function modemHandshake() {
  if (!shouldPlayModemAudio(false)) return;
  RetroAudio.playModemHandshake();
}

function modemReply(okText, numCode, ctx) {
  if (modemConfig.quiet) return;
  ctx?.printLine?.(modemConfig.verbose ? okText : String(numCode));
}

export function setModemPower(isOn, ctx) {
  modemConfig.power = Boolean(isOn);
  if (!modemConfig.power) {
    modemConfig.online = false;
    modemConfig.ringing = false;
    modemConfig.statusText = 'OFF';
    if (ctx?._state?.mode?.startsWith?.('BBS')) {
      ctx._state.mode = 'SHELL';
      ctx._state.activeBBS = null;
      ctx._state.bbsPendingUser = null;
      ctx._state.bbsRole = null;
    }
    notifyModem();
    ctx?.printLine?.('MODEM DESLIGADO (DTR DROP).');
  } else {
    modemConfig.statusText = 'READY';
    notifyModem();
    modemBeep(920, 0.06, 0.05);
    ctx?.printLine?.('MODEM LIGADO.');
  }
}

export function setModemVolume(level, ctx) {
  modemConfig.volume = Math.max(0, Math.min(3, Number(level) || 0));
  notifyModem();
  if (modemConfig.power && modemConfig.speaker > 0 && modemConfig.volume > 0) {
    RetroAudio.playBeep(720 + modemConfig.volume * 110, 0.04, 0.04 * (modemConfig.volume / 2));
  }
  ctx?.printLine?.(`MODEM VOL: ATL${modemConfig.volume}`);
}

export function toggleAutoAnswer(ctx) {
  modemConfig.autoAnswer = modemConfig.autoAnswer > 0 ? 0 : 1;
  notifyModem();
  modemBeep(modemConfig.autoAnswer > 0 ? 980 : 520, 0.05, 0.04);
  ctx?.printLine?.(`AUTO-ANSWER: S0=${modemConfig.autoAnswer}`);
}

export function resetModemDefaults(ctx) {
  modemConfig.power = true;
  modemConfig.echo = true;
  modemConfig.quiet = false;
  modemConfig.verbose = true;
  modemConfig.speaker = 1;
  modemConfig.volume = 2;
  modemConfig.autoAnswer = 0;
  modemConfig.baud = 1200;
  modemConfig.online = false;
  modemConfig.ringing = false;
  modemConfig.statusText = 'RESET OK';
  notifyModem();
  modemBeep(920, 0.06, 0.05);
  modemReply('OK (ATZ / &F PADROES RESTAURADOS)', 0, ctx);
}

function hashNumber(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hasRole(currentRole, minRole = 'guest') {
  return (ROLE_LEVEL[currentRole] || 0) >= (ROLE_LEVEL[minRole] || 1);
}

export function handleAtCommand(trimmed, ctx) {
  const upper = String(trimmed || '').trim().toUpperCase();
  if (!upper.startsWith('AT') && upper !== '+++') return false;

  if (upper === '+++') {
    modemConfig.online = false;
    modemConfig.statusText = 'CMD MODE';
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }

  if (!modemConfig.power && upper !== 'ATZ') {
    ctx?.printLine?.('MODEM DESLIGADO. Ligue o painel ou use ATZ.');
    return true;
  }

  if (upper === 'AT') {
    modemReply('OK', 0, ctx);
    return true;
  }
  if (upper === 'ATZ' || upper === 'AT&F') {
    resetModemDefaults(ctx);
    return true;
  }
  if (upper === 'ATE0') {
    modemConfig.echo = false;
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }
  if (upper === 'ATE1') {
    modemConfig.echo = true;
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }
  if (upper === 'ATQ0') {
    modemConfig.quiet = false;
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }
  if (upper === 'ATQ1') {
    modemConfig.quiet = true;
    notifyModem();
    return true;
  }
  if (upper === 'ATV0') {
    modemConfig.verbose = false;
    notifyModem();
    ctx?.printLine?.('0');
    return true;
  }
  if (upper === 'ATV1') {
    modemConfig.verbose = true;
    notifyModem();
    ctx?.printLine?.('OK');
    return true;
  }

  const mMatch = upper.match(/^ATM([0-2])$/);
  if (mMatch) {
    modemConfig.speaker = Number(mMatch[1]);
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }

  const lMatch = upper.match(/^ATL([0-3])$/);
  if (lMatch) {
    modemConfig.volume = Number(lMatch[1]);
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }

  const s0Match = upper.match(/^ATS0=(\d+)$/);
  if (s0Match) {
    modemConfig.autoAnswer = Math.min(9, Number(s0Match[1]));
    notifyModem();
    modemReply('OK', 0, ctx);
    return true;
  }

    if (upper === 'ATA') {
    const wasRinging = modemConfig.ringing;
    modemConfig.ringing = false;
    modemConfig.online = true;
    modemConfig.statusText = 'ANSWER';
    notifyModem();
    modemHandshake();
    modemReply(`CONNECT ${modemConfig.baud}`, 5, ctx);
     Promise.resolve(modemHooks.onAnswer?.(ctx, { wasRinging })).catch(() => {});
    return true;
  }


  if (upper === 'ATI' || upper === 'ATI4' || upper === 'AT&V') {
    ctx?.printLine?.(
      `TERMON-MODEM ${modemConfig.baud} // E${modemConfig.echo ? 1 : 0} Q${modemConfig.quiet ? 1 : 0} ` +
      `V${modemConfig.verbose ? 1 : 0} M${modemConfig.speaker} L${modemConfig.volume} S0=${modemConfig.autoAnswer} ` +
      `// ULTIMO=${modemConfig.lastNumber}`
    );
    return true;
  }

  if (upper === 'ATDL') {
    runDialSequence(modemConfig.lastNumber, ctx?._state, ctx);
    return true;
  }

  if (upper === 'ATH' || upper === 'ATH0') {
    modemConfig.online = false;
    modemConfig.ringing = false;
    modemConfig.statusText = 'ON HOOK';
    if (ctx?._state?.mode?.startsWith?.('BBS')) {
      ctx._state.mode = 'SHELL';
      ctx._state.activeBBS = null;
      ctx._state.bbsPendingUser = null;
      ctx._state.bbsRole = null;
    }
    notifyModem();
    modemReply('NO CARRIER', 3, ctx);
    return true;
  }

  const dialMatch = upper.match(/^ATD[TP]?\s*(.+)$/);
  if (dialMatch) {
    runDialSequence(dialMatch[1].trim(), ctx?._state, ctx);
    return true;
  }

  modemReply('ERROR', 4, ctx);
  return true;
}

const DISCOVERED_KEY = 'bancada84_discovered_nodes_v1';

export function getDiscoveredNodes() {
  try {
    const raw = localStorage.getItem(DISCOVERED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function markNodeDiscovered(num) {
  const clean = String(num || '').replace(/\D/g, '');
  if (!clean) return;
  const list = new Set(getDiscoveredNodes());
  list.add(clean);
  try {
    localStorage.setItem(DISCOVERED_KEY, JSON.stringify([...list]));
  } catch {}
}

export function listPhonebook(ctx) {
  const discovered = new Set(getDiscoveredNodes());
  const entries = Object.entries(ALL_NODES).filter(([num]) => discovered.has(num));

  ctx.printLine('=== LISTA TELEFONICA (COM1) ===');
  if (!entries.length) {
    ctx.printLine('  (NENHUM RAMAL REGISTRADO)');
    return;
  }
  entries.forEach(([num, node]) => {
    const fmt = `${num.slice(0, 3)}-${num.slice(3)}`;
    ctx.printLine(`  ${fmt}  ${node.baud} bps  ${node.name}`);
  });
}

async function playLineFailure(clean, state, ctx) {
  const bucket = hashNumber(clean) % 3;

  if (bucket === 0) {
    for (let i = 0; i < 3; i++) {
      if (!state.isOn || !modemConfig.power) return;
      modemBeep(480, 0.14, 0.06);
      await ctx.sleep(240);
    }
    modemConfig.statusText = 'BUSY';
    notifyModem();
    ctx.printLine('BUSY.');
    return;
  }

  if (bucket === 1) {
    for (let i = 0; i < 2; i++) {
      if (!state.isOn || !modemConfig.power) return;
      modemBeep(440, 0.25, 0.05);
      await ctx.sleep(650);
    }
    modemConfig.statusText = 'NO ANSWER';
    notifyModem();
    ctx.printLine('NO ANSWER.');
    return;
  }

  modemBeep(380, 0.3, 0.06);
  await ctx.sleep(350);
  modemConfig.statusText = 'NO CARRIER';
  notifyModem();
  ctx.printLine('NO CARRIER.');
}

export async function runDialSequence(rawNumber, state, ctx) {
  if (!modemConfig.power) {
    ctx.printLine('MODEM DESLIGADO. Ligue o painel ou use ATZ.');
    return;
  }

  const clean = rawNumber.replace(/\D/g, '');
  if (!clean) {
    ctx.printLine('Numero invalido. Ex: DIAL 404-8821');
    return;
  }

  modemConfig.lastNumber = rawNumber;
  modemConfig.online = false;
  modemConfig.ringing = false;
  modemConfig.statusText = `DIALING ${clean}`;
  notifyModem();

  ctx.setBusy(true);
  ctx.printLine(`ATDT ${rawNumber}\nDiscando...`);

  for (let i = 0; i < clean.length; i++) {
    if (!state.isOn || !modemConfig.power) {
      ctx.setBusy(false);
      return;
    }
    modemDTMF(clean[i], 0.09, 0.09);
    await ctx.sleep(130);
  }

  await ctx.sleep(300);
  const node = ALL_NODES[clean];
  if (!node) {
    await playLineFailure(clean, state, ctx);
    ctx.setBusy(false);
    return;
  }

  modemConfig.statusText = 'HANDSHAKE';
  notifyModem();
  modemHandshake();
  await ctx.sleep(1450);
  if (!state.isOn || !modemConfig.power) {
    ctx.setBusy(false);
    return;
  }

  modemConfig.baud = node.baud;
  modemConfig.online = true;
  modemConfig.statusText = `CONNECT ${node.baud}`;
  notifyModem();

  ctx.printLine(`CONNECT ${node.baud}\n`);
  node.banner.forEach(line => ctx.printLine(line));
  ctx.printLine('');

  state.activeBBS = node;
  state.activeBBSId = clean;
  state.bbsPendingUser = null;
  state.bbsRole = null;
  state.mode = 'BBS_USER';
  modemHooks.onConnect?.(clean, node);
  if (isLogicTheoristNode(clean)) {
    startLogicTheoristSession(state, ctx);
  }

  ctx.setBusy(false);
}

export async function runBBSCommand(cmd, args, state, ctx) {
  const role = state.bbsRole || 'guest';
  const nodeId = state.activeBBSId || '';

  if (isLogicTheoristNode(nodeId)) {
    const res = await handleLogicTheoristInput([cmd, ...args].filter(Boolean).join(' '), state, ctx);
    if (res === 'DISCONNECT') {
      modemBeep(440, 0.14, 0.06);
      modemConfig.online = false;
      modemConfig.ringing = false;
      modemConfig.statusText = 'READY';
      notifyModem();
      state.mode = 'SHELL';
      state.activeBBS = null;
      state.activeBBSId = null;
      state.bbsPendingUser = null;
      state.bbsRole = null;
      ctx.printLine('NO CARRIER.');
    }
    return;
  }

  if (cmd === 'HELP') {
    ctx.printLine('BBS: LIST | READ <id> | DOWNLOAD <id> [A:|B:] | EXIT');
    const extras = [
      ...Object.keys(state.activeBBS?.extraCmds || {}),
      ...(modemHooks.getExtraBBSCommands?.(nodeId) || [])
    ];
    if (extras.length) ctx.printLine(`SISTEMA: ${extras.join(' | ')}`);
    return;
  }
  if (cmd === 'LIST') {
    Object.entries(state.activeBBS.files).forEach(([id, f]) => {
      if (!hasRole(role, f.minRole)) {
        ctx.printLine(`  [${id}] [RESTRITO:${(f.minRole || 'root').toUpperCase()}]`);
        return;
      }
      ctx.printLine(`  [${id}] ${f.title} (${f.content.length} B)`);
    });
    return;
  }
  if (cmd === 'READ') {
    const f = state.activeBBS.files[args[0]];
    if (!f) { ctx.printLine('ID invalido.'); return; }
    if (!hasRole(role, f.minRole)) { ctx.printLine('Acesso negado para este usuario.'); return; }
    ctx.setBusy(true);
    ctx.printLine(`>>> LENDO ${f.title}...`);
    await ctx.sleep(180);
    ctx.printLine(f.content);
    modemHooks.onBBSFileRead?.(nodeId, f, ctx);
    ctx.setBusy(false);
    return;
  }
  if (cmd === 'DOWNLOAD' || cmd === 'DL') {
    const f = state.activeBBS.files[args[0]];
    if (!f) { ctx.printLine('Uso: DOWNLOAD <id> [A:|B:]'); return; }
    if (!hasRole(role, f.minRole)) { ctx.printLine('Acesso negado para este usuario.'); return; }
    const drive = (args[1] || state.currentDrive).replace(':', '').toUpperCase();
    if (!['A', 'B'].includes(drive) || !checkDriveReady(drive, state, ctx)) return;

    ctx.setBusy(true);
    ctx.printLine(`XMODEM: Baixando ${f.title} para ${drive}:\\...`);
    RetroAudio.playFloppyRead(4);
    await ctx.sleep(450);

    state.drives[drive].children[f.title] = {
      type: 'file',
      date: getDosDate(),
      readonly: false,
      hidden: false,
      content: f.content
    };
    saveAllStorage(state);
    ctx.printLine(`Concluido: ${drive}:\\${f.title} salvo.`);
    ctx.setBusy(false);
    return;
  }
  if (['EXIT', 'DISCONNECT', 'LOGOUT'].includes(cmd)) {
    modemBeep(440, 0.14, 0.06);
    modemConfig.online = false;
    modemConfig.ringing = false;
    modemConfig.statusText = 'READY';
    notifyModem();
    state.mode = 'SHELL';
    state.activeBBS = null;
    state.activeBBSId = null;
    state.bbsPendingUser = null;
    state.bbsRole = null;
    ctx.printLine('NO CARRIER.');
    return;
  }

  if (modemHooks.onBBSAction) {
    const handled = await modemHooks.onBBSAction(nodeId, cmd, args, state, ctx);
    if (handled) return;
  }

  const extraReply = state.activeBBS?.extraCmds?.[cmd];
  if (extraReply) {
    ctx.printLine(extraReply);
    return;
  }

  ctx.printLine('Comando BBS invalido. Digite HELP.');
}
