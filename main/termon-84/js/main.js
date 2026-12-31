// termon-84/js/main.js
import { mountModemDeck } from './modem-deck.js';
import { setModemHooks, triggerIncomingRing, markNodeDiscovered, dropModemDtr } from './modem.js';
import { createCase01Controller } from '../../shared/case01.js';
import { emitBusEvent, onBusEvent } from '../../shared/bus.js';
import {
  getInstalledOsList,
  attachOsRegistryListeners,
  setActiveOsId
} from '../../shared/os-registry.js';
import { startCpd370, handleCpd370Command, hideCpd370PfBar } from './os/cpd370.js';
import { startRt84, handleRt84Command } from './os/rt84.js';
import { startPktNet, handlePktNetCommand } from './os/pktnet.js';
import { isArcadeNode, handleArcadeAction, getArcadeExtraCommands, checkArcadeBusyLine } from './bbs/arcade.js';
import { isHamNode, handleHamAction, getHamExtraCommands } from './bbs/hamradio.js';
import { isZineNode, handleZineAction, getZineExtraCommands } from './bbs/zine.js';
import { isBasicClubNode, handleBasicClubAction, getBasicClubExtraCommands } from './bbs/basic_club.js';
import { isWoprNode, startWoprSession, handleWoprInput, getWoprPrompt } from './bbs/wopr.js';
import { isElizaNode, startElizaSession, handleElizaInput } from './bbs/eliza.js';

import { RetroAudio } from './audio.js';
import {
  DEFAULT_DRIVE_A,
  DEFAULT_DRIVE_B,
  DEFAULT_AGENDA,
  STORAGE_KEY_A,
  STORAGE_KEY_B,
  STORAGE_KEY_AGENDA,
  loadStorage,
  saveAllStorage,
  getDosDate,
  checkDriveReady,
  getDirAtPath,
  calcDiskUsage,
  FLOPPY_CAPACITY_BYTES
} from './fs.js';
import { handleDosCommand, executeBatchContent } from './os/dos.js';
import { handleXenixCommand } from './os/xenix.js';
import { handleBasicInput } from './os/basic.js';
import { GuiOS } from './os/gui.js';
import { bindEditor } from './apps/edit.js';
import { SnakeGame } from './apps/snake.js';
import { runBBSCommand } from './modem.js';

const state = {
  isOn: false,
  isBusy: false,
  osType: 'DOS', // 'DOS' | 'ROM_BASIC' | 'XENIX' | 'GUI'
  mode: 'BOOT_MENU',
  currentDrive: 'A',
  diskBInserted: true,
  currentPath: [],
  history: [],
  historyIndex: -1,
  activeBBS: null,
  activeBBSId: null,
  bbsPendingUser: null,
  bbsRole: null,
  bbsFailCount: 0,
  editingFile: null,
  basicProgram: {},
  pauseResolver: null,
  choiceHandler: null,
  drives: {
    A: loadStorage(STORAGE_KEY_A, DEFAULT_DRIVE_A),
    B: loadStorage(STORAGE_KEY_B, DEFAULT_DRIVE_B)
  },
  agenda: loadStorage(STORAGE_KEY_AGENDA, DEFAULT_AGENDA)
};

const dom = {
  crtScreen: document.getElementById('crt-screen'),
  crtContent: document.getElementById('crt-content'),
  outputLog: document.getElementById('output-log'),
  inputLine: document.getElementById('input-line'),
  promptLabel: document.getElementById('prompt-label'),
  termInput: document.getElementById('terminal-input'),
  editorOverlay: document.getElementById('editor-overlay'),
  editorTitle: document.getElementById('editor-title'),
  editorTextarea: document.getElementById('editor-textarea'),
  editorMsg: document.getElementById('editor-msg'),
  editorStats: document.getElementById('editor-stats'),
  snakeOverlay: document.getElementById('snake-overlay'),
  snakePre: document.getElementById('snake-pre'),
  snakeScore: document.getElementById('snake-score'),
  guiDesktop: document.getElementById('gui-desktop'),
  guiWorkspace: document.getElementById('gui-workspace')
};

const DOS_COMMANDS = [
  'HELP', 'AJUDA', 'DIR', 'LS', 'TREE', 'CD', 'MD', 'MKDIR', 'RD', 'RMDIR',
  'EDIT', 'TYPE', 'CAT', 'MORE', 'DEL', 'RM', 'REN', 'COPY', 'MOVE',
  'ATTRIB', 'CHKDSK', 'FC', 'HEXVIEW', 'DUMP', 'FIND', 'ECHO',
  'BASIC', 'GUI', 'CAL', 'AGENDA', 'SNAKE', 'CALC', 'MEM', 'STATUS',
  'VER', 'DATE', 'TIME', 'WAIT', 'AVANCAR', 'PASSAR', 'TAPE', 'INSTALL', 'ROMMON', 'ROM-MON', 'OSLIST', 'COLOR', 'FORMAT', 'REBOOT', 'CLS', 'CLEAR',
  'PHONEBOOK', 'DIAL', 'DECODE', 'PLAY', 'MOUNT',
  'AT', 'ATZ', 'ATE0', 'ATE1', 'ATI', 'ATI4', 'ATDL', 'ATH', 'A:', 'B:',
  'AT&F', 'AT&V', 'ATQ0', 'ATQ1', 'ATV0', 'ATV1', 'ATM0', 'ATM1', 'ATM2', 'ATL0', 'ATL1', 'ATL2', 'ATL3', 'ATS0=0', 'ATS0=1', 'ATA', 'ATDT'
];

const XENIX_COMMANDS = [
  'help', 'ls', 'cd', 'pwd', 'cat', 'edit', 'vi', 'mkdir', 'rmdir', 'rm',
  'cp', 'mv', 'grep', 'xxd', 'df', 'ps', 'uname', 'whoami', 'date', 'time', 'wait', 'tape', 'cal',
  'basic', 'gui', 'snake', 'clear', 'reboot', 'dial', 'decode'
];

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const ctx = {
  dom,
  sleep,
  gui: GuiOS,
  _state: state,

  printLine(text = '', className = '') {
    const div = document.createElement('div');
    div.className = `term-line ${className}`.trim();
    div.textContent = text;
    dom.outputLog.appendChild(div);
    dom.crtContent.scrollTop = dom.crtContent.scrollHeight;
    return div;
  },

  getPromptText() {
    if (state.mode === 'BOOT_MENU') return 'BOOT [1-4]>';
    if (state.mode === 'PAUSE_WAIT') return 'PRESSIONE ENTER...';
    if (state.mode === 'CONFIRM_FORMAT') return 'CONFIRMA FORMATACAO (S/N)?';
    if (state.mode === 'CONFIRM_CHOICE') return 'OPCAO [A/B/N]>';
    if (state.mode === 'BBS_USER') return 'LOGIN:';
    if (state.mode === 'BBS_PASS') return 'SENHA:';
    if (state.mode === 'BBS') return 'BBS>';
    if (state.mode === 'BASIC') return 'OK >';
    if (state.mode === 'BASIC_INPUT') return state.basicInputPrompt || '? ';
    if (state.mode === 'OS_CPD370') return 'TSO>';
    if (state.mode === 'OS_RT84') return 'RT84>';
    if (state.mode === 'OS_PKTNET') return 'PKT>';
    if (state.mode === 'WOPR') return getWoprPrompt();
    if (state.mode === 'ELIZA') return 'VOCE>';
    if (state.osType === 'XENIX') {
      const p = state.currentPath.length ? '/' + state.currentPath.join('/').toLowerCase() : '~';
      return `root@termon84:${p}#`;
    }
    return `${state.currentDrive}:\\${state.currentPath.join('\\')}${state.currentPath.length ? '\\' : ''}>`;
  },

  updatePrompt() {
    dom.promptLabel.textContent = ctx.getPromptText();
    dom.termInput.type = state.mode === 'BBS_PASS' ? 'password' : 'text';
  },

  setBusy(busy) {
    state.isBusy = busy;
    const hideInput = busy || !state.isOn || ['EDIT', 'SNAKE', 'GUI'].includes(state.mode);
    dom.inputLine.style.display = hideInput ? 'none' : 'flex';
    if (!hideInput) {
      ctx.updatePrompt();
      dom.termInput.focus();
      dom.crtContent.scrollTop = dom.crtContent.scrollHeight;
    }
  },

  showBootMenu() {
    const installed = getInstalledOsList();
    state.bootDynamicMap = {};
    ctx.printLine('');
    ctx.printLine('=== SELETOR DE INICIALIZACAO (BIOS BOOT MENU) ===', 'term-inv');
    ctx.printLine('');
    ctx.printLine('  [1] T-DOS v2.3       (Disquete A: - Sistema Completo + AUTOEXEC)');
    ctx.printLine('  [2] TERMON ROM-BASIC (Boot direto na ROM sem disco)');
    ctx.printLine('  [3] XENIX-84         (Shell POSIX estilo UNIX root@termon84)');
    ctx.printLine('  [4] TERMON-OS GUI    (Interface Grafica com mouse e janelas)');
    installed.forEach((os, idx) => {
      const key = String(5 + idx);
      state.bootDynamicMap[key] = os.id;
      ctx.printLine(`  [${key}] ${os.name.padEnd(16, ' ')} (${os.description})`);
    });
    const maxKey = 4 + installed.length;
    ctx.printLine('');
    ctx.printLine(`Digite 1-${maxKey} e pressione ENTER:`);
    state.mode = 'BOOT_MENU';
    ctx.setBusy(false);
  },

  bootOsById(id) {
    const upper = String(id || '').toUpperCase();
    hideCpd370PfBar();
    setActiveOsId(upper);
    if (upper === 'DOS') return bootSelectedOS('1');
    if (upper === 'BASIC') return bootSelectedOS('2');
    if (upper === 'XENIX') return bootSelectedOS('3');
    if (upper === 'GUI') return bootSelectedOS('4');
    if (upper === 'CPD370') return startCpd370(state, ctx);
    if (upper === 'RT84') return startRt84(state, ctx);
    if (upper === 'PKTNET') return startPktNet(state, ctx);
  }
};
function powerOffTerminal() {
  hideCpd370PfBar();
  const led = document.getElementById('power-led');
  state.isOn = false;
  state.isBusy = false;
  state.activeBBS = null;
  state.activeBBSId = null;
  state.bbsPendingUser = null;
  state.bbsRole = null;
  state.choiceHandler = null;
  SnakeGame.stop(state, ctx);
  GuiOS.stop('BOOT_MENU', 'DOS');
  dom.inputLine.style.display = 'none';
  dom.editorOverlay.classList.remove('active');
  led?.classList.remove('on');
  dom.crtScreen.classList.add('turning-off');
  setTimeout(() => {
    if (!state.isOn) {
      dom.crtScreen.classList.remove('is-on', 'turning-off');
      dom.outputLog.innerHTML = '';
    }
  }, 380);
}

const case01 = createCase01Controller({
  triggerIncomingRing,
  markNodeDiscovered,
  emitBusEvent: (type, payload) => emitBusEvent(type, payload, 'TERMON-84'),
  getDosDate,
  saveAllStorage,
  checkDriveReady,
  dropModemDtr,
  powerOffTerminal
});

attachOsRegistryListeners({
  getState: () => state,
  saveAllStorage,
  getDosDate,
  checkDriveReady,
  calcDiskUsage,
  floppyCapacity: FLOPPY_CAPACITY_BYTES,
  onNotify: (line) => {
    if (state.isOn) ctx.printLine(line);
  }
});

setModemHooks({
  onAnswer: (c, info) => case01.onModemAnswer(c, info),
  onConnect: (clean) => {
    case01.onModemConnected(clean);
    if (isWoprNode(clean)) {
      startWoprSession(state, ctx);
      return;
    }
    if (isElizaNode(clean)) {
      startElizaSession(state, ctx);
      return;
    }
    if (clean === '5558421' && checkArcadeBusyLine(ctx)) {
      state.mode = 'SHELL';
      state.activeBBS = null;
      state.activeBBSId = null;
      return;
    }
    if (clean === '3700370') {
      emitBusEvent('os_package_received', { osId: 'CPD370', source: 'modem' }, 'MODEM');
    } else if (clean === '8081984') {
      emitBusEvent('os_package_received', { osId: 'RT84', source: 'telemetry' }, 'MODEM');
    }
  },
  onBBSFileRead: (clean, file, c) => case01.onBBSFileRead(clean, file, c),
  onBBSAction: async (clean, cmd, args, s, c) => {
    if (isArcadeNode(clean)) {
      return await handleArcadeAction(cmd, args, s, c);
    }
    if (isHamNode(clean)) {
      return await handleHamAction(cmd, args, s, c);
    }
    if (isZineNode(clean)) {
      return await handleZineAction(cmd, args, s, c);
    }
    if (isBasicClubNode(clean)) {
      return await handleBasicClubAction(cmd, args, s, c);
    }
    return await case01.onBBSAction(clean, cmd, args, s, c);
  },
  getExtraBBSCommands: (clean) => (
    isArcadeNode(clean)
      ? getArcadeExtraCommands()
      : (isHamNode(clean)
        ? getHamExtraCommands()
        : (isZineNode(clean)
          ? getZineExtraCommands()
          : (isBasicClubNode(clean) ? getBasicClubExtraCommands() : case01.getExtraBBSCommands(clean))))
  )
});

onBusEvent((msg) => {
  if (msg?.type === 'anomaly_locked' && state.isOn) {
    case01.onAnomalyLocked(ctx, msg.payload || {});
  }
});

window.__case01 = {
  ring: () => case01.scheduleInitialRing(ctx, { delayMs: 0, force: true }),
  reset: () => case01.reset(),
  state: () => case01.getState()
};


GuiOS.init(state, ctx);
bindEditor(state, ctx);

async function runPowerOnPOST() {
  dom.outputLog.innerHTML = '';
  dom.editorOverlay.classList.remove('active');
  dom.snakeOverlay.classList.remove('active');
  dom.guiDesktop.classList.remove('active');
  ctx.setBusy(true);
  state.activeBBS = null;
  state.bbsPendingUser = null;
  state.bbsRole = null;
  state.editingFile = null;

  await sleep(180);
  mountModemDeck(ctx);
  ctx.printLine('TERMON-84 BIOS v2.1 (C) 1984 MicroSistemas BR');
  ctx.printLine('--------------------------------------------------', 'term-dim');

  const ramLine = ctx.printLine('TESTANDO MEMORIA RAM: 0 KB');
  for (const kb of [64, 128, 256, 384, 512, 640]) {
    if (!state.isOn) return;
    ramLine.textContent = `TESTANDO MEMORIA RAM: ${kb} KB OK`;
    await sleep(75);
  }

  ctx.printLine(`UNIDADE A.: DISQUETE 5.25" 360KB [OK]`);
  ctx.printLine(`UNIDADE B.: DISQUETE 5.25" 360KB [${state.diskBInserted ? 'MONTADO' : 'VAZIO'}]`);
  RetroAudio.playBeep(880, 0.12, 0.08);
  await sleep(160);
  if (!state.isOn) return;
  ctx.showBootMenu();
}

async function bootSelectedOS(choice) {
  ctx.setBusy(true);
  state.currentDrive = 'A';
  state.currentPath = [];

  if (choice === '2') {
    state.osType = 'ROM_BASIC';
    ctx.printLine('\nIniciando TERMON ROM-BASIC v1.1...');
    RetroAudio.playBeep(1040, 0.09, 0.07);
    await sleep(220);
    state.mode = 'BASIC';
    ctx.setBusy(false);
    return;
  }

  if (choice === '3') {
    state.osType = 'XENIX';
    ctx.printLine('\nCarregando XENIX-84...');
    RetroAudio.playFloppyRead(4);
    await sleep(420);
    state.mode = 'SHELL';
    ctx.setBusy(false);
    return;
  }

  if (choice === '4') {
    ctx.printLine('\nIniciando TERMON-OS GUI v1.0...');
    RetroAudio.playFloppyRead(4);
    await sleep(360);
    GuiOS.start();
    return;
  }

  const dynId = state.bootDynamicMap?.[choice];
  if (dynId) {
    ctx.printLine(`\nCarregando ${dynId} via ROM-MON...`);
    RetroAudio.playFloppyRead(4);
    await sleep(360);
    ctx.bootOsById(dynId);
    return;
  }

  state.osType = 'DOS';
  ctx.printLine('\nCarregando T-DOS v2.3 a partir de A:\\...');
  RetroAudio.playFloppyRead(4);
  await sleep(420);
  state.mode = 'SHELL';
  ctx.setBusy(false);

  const autoexec = state.drives.A.children['AUTOEXEC.BAT'];
  if (autoexec?.type === 'file') {
    await executeBatchContent(autoexec.content, state, ctx);
  }
  ctx.printLine('');
  ctx.updatePrompt();

  case01.scheduleInitialRing(ctx);
}

async function handleCommand(rawInput) {
  const trimmed = rawInput.trim();
  ctx.printLine(`${ctx.getPromptText()} ${state.mode === 'BBS_PASS' ? '*'.repeat(trimmed.length) : rawInput}`);

  if (trimmed && state.mode !== 'BBS_PASS' && state.mode !== 'PAUSE_WAIT') {
    state.history.push(trimmed);
    state.historyIndex = state.history.length;
  }

  if (state.mode === 'BOOT_MENU') {
    if (['1', '2', '3', '4'].includes(trimmed) || state.bootDynamicMap?.[trimmed]) {
      await bootSelectedOS(trimmed);
    } else {
      ctx.printLine('Opcao invalida.');
    }
    return;
  }

  if (state.mode === 'CONFIRM_CHOICE' && typeof state.choiceHandler === 'function') {
    const handler = state.choiceHandler;
    handler(trimmed);
    return;
  }

  if (state.mode === 'CONFIRM_FORMAT') {
    if (/^(S|SIM|Y)$/i.test(trimmed)) {
      ctx.setBusy(true);
      ctx.printLine('Formatando A:\\ e B:\\...');
      RetroAudio.playFloppyRead(6);
      await sleep(600);
      state.drives = {
        A: JSON.parse(JSON.stringify(DEFAULT_DRIVE_A)),
        B: JSON.parse(JSON.stringify(DEFAULT_DRIVE_B))
      };
      localStorage.setItem(STORAGE_KEY_A, JSON.stringify(state.drives.A));
      localStorage.setItem(STORAGE_KEY_B, JSON.stringify(state.drives.B));
      state.currentDrive = 'A';
      state.currentPath = [];
      ctx.printLine('Formatacao concluida.');
      state.mode = 'SHELL';
      ctx.setBusy(false);
    } else {
      ctx.printLine('Cancelado.');
      state.mode = 'SHELL';
    }
    return;
  }

  if (state.mode === 'BBS_USER') {
    const u = trimmed.toUpperCase();
    if (state.activeBBS.users?.[u]) {
      state.bbsPendingUser = u;
      state.mode = 'BBS_PASS';
    } else {
      ctx.printLine('Usuario desconhecido.');
    }
    return;
  }

  if (state.mode === 'BBS_PASS') {
    const acct = state.activeBBS.users?.[state.bbsPendingUser];
    if (acct && trimmed.toUpperCase() === acct.pass) {
      state.bbsRole = acct.role;
      state.bbsPendingUser = null;
      state.mode = 'BBS';
      RetroAudio.playBeep(1040, 0.09, 0.07);
      ctx.printLine('\n>>> ACESSO CONCEDIDO. Comandos: LIST | READ <id> | DOWNLOAD <id> | EXIT\n');
    } else {
      state.bbsFailCount = (state.bbsFailCount || 0) + 1;
      ctx.printLine(`Senha incorreta (tentativa ${state.bbsFailCount}).`);
      state.mode = 'BBS_USER';
    }
    return;
  }

  if (state.mode === 'BASIC') {
    handleBasicInput(trimmed, state, ctx);
    return;
  }

  if (state.mode === 'OS_CPD370') {
    handleCpd370Command(trimmed, state, ctx);
    return;
  }

  if (state.mode === 'OS_RT84') {
    handleRt84Command(trimmed, state, ctx);
    return;
  }

  if (state.mode === 'OS_PKTNET') {
    handlePktNetCommand(trimmed, state, ctx);
    return;
  }

  if (state.mode === 'WOPR') {
    await handleWoprInput(trimmed, state, ctx);
    return;
  }

  if (state.mode === 'ELIZA') {
    handleElizaInput(trimmed, state, ctx);
    return;
  }

  if (!trimmed) return;

  if (state.mode === 'BBS') {
    const [cmd, ...args] = trimmed.split(/\s+/);
    await runBBSCommand(cmd.toUpperCase(), args, state, ctx);
    return;
  }

  if (state.osType === 'XENIX') await handleXenixCommand(trimmed, state, ctx);
  else await handleDosCommand(trimmed, state, ctx);
}

function handleTabAutocomplete() {
  const parts = dom.termInput.value.split(/\s+/);
  const list = state.osType === 'XENIX' ? XENIX_COMMANDS : DOS_COMMANDS;
  if (parts.length === 1) {
    const match = list.find(c => c.toUpperCase().startsWith(parts[0].toUpperCase()));
    if (match) dom.termInput.value = match;
  } else {
    const dir = getDirAtPath(state.currentDrive, state.currentPath, state, ctx, true);
    if (!dir) return;
    const match = Object.keys(dir.children).find(n => n.startsWith(parts[parts.length - 1].toUpperCase()));
    if (match) {
      parts[parts.length - 1] = state.osType === 'XENIX' ? match.toLowerCase() : match;
      dom.termInput.value = parts.join(' ');
    }
  }
}

document.getElementById('btn-power').addEventListener('click', () => {
  const led = document.getElementById('power-led');
  if (!state.isOn) {
    state.isOn = true;
    dom.crtScreen.classList.remove('turning-off');
    dom.crtScreen.classList.add('is-on');
    led.classList.add('on');
    RetroAudio.playPowerOn();
    runPowerOnPOST();
  } else {
    powerOffTerminal();
  }
});

document.getElementById('btn-disk-b').addEventListener('click', () => {
  state.diskBInserted = !state.diskBInserted;
  document.getElementById('disk-b-led').classList.toggle('inserted', state.diskBInserted);
  document.getElementById('disk-b-label').textContent = state.diskBInserted ? 'DISK B: IN' : 'DISK B: OUT';
  RetroAudio.playFloppyRead(2);
  if (!state.diskBInserted && state.currentDrive === 'B') {
    state.currentDrive = 'A';
    state.currentPath = [];
    if (state.isOn && state.mode === 'SHELL') {
      ctx.printLine('Unidade B: ejetada. Retornando para A:\\');
      ctx.updatePrompt();
    }
  }
  if (state.isOn && !['EDIT', 'SNAKE', 'GUI'].includes(state.mode)) dom.termInput.focus();
});

document.getElementById('btn-phosphor').addEventListener('click', () => {
  const isAmber = document.body.classList.toggle('theme-amber');
  document.body.classList.toggle('theme-green', !isAmber);
  document.getElementById('phosphor-label').textContent = isAmber ? 'P39 ÂMBAR' : 'P31 VERDE';
  if (state.isOn && !['GUI', 'SNAKE'].includes(state.mode)) {
    (state.mode === 'EDIT' ? dom.editorTextarea : dom.termInput).focus();
  }
});

document.getElementById('btn-mute').addEventListener('click', () => {
  const muted = RetroAudio.toggleMute();
  document.getElementById('mute-label').textContent = muted ? 'SOM: MUDO' : 'SOM: ON';
  if (state.isOn && !['GUI', 'SNAKE'].includes(state.mode)) {
    (state.mode === 'EDIT' ? dom.editorTextarea : dom.termInput).focus();
  }
});

dom.crtScreen.addEventListener('click', () => {
  if (!state.isOn || state.isBusy || ['GUI', 'SNAKE'].includes(state.mode)) return;
  (state.mode === 'EDIT' ? dom.editorTextarea : dom.termInput).focus();
});

dom.termInput.addEventListener('keydown', async (e) => {
  if (!state.isOn || state.isBusy || ['EDIT', 'SNAKE', 'GUI'].includes(state.mode)) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    RetroAudio.playKeyClick();
    if (state.mode === 'PAUSE_WAIT' && state.pauseResolver) {
      dom.termInput.value = '';
      const resolve = state.pauseResolver;
      state.pauseResolver = null;
      resolve();
      return;
    }
    if (state.mode === 'BASIC_INPUT' && state.basicInputResolver) {
      const val = dom.termInput.value;
      dom.termInput.value = '';
      const resolve = state.basicInputResolver;
      state.basicInputResolver = null;
      resolve(val);
      return;
    }
    const val = dom.termInput.value;
    dom.termInput.value = '';
    await handleCommand(val);
    ctx.updatePrompt();
    dom.crtContent.scrollTop = dom.crtContent.scrollHeight;
  } else if (e.key === 'Tab') {
    e.preventDefault();
    RetroAudio.playKeyClick();
    handleTabAutocomplete();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (state.historyIndex > 0) {
      state.historyIndex--;
      dom.termInput.value = state.history[state.historyIndex] || '';
    }
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (state.historyIndex < state.history.length - 1) {
      state.historyIndex++;
      dom.termInput.value = state.history[state.historyIndex] || '';
    } else {
      state.historyIndex = state.history.length;
      dom.termInput.value = '';
    }
  } else if (e.key.length === 1 || e.key === 'Backspace') {
    RetroAudio.playKeyClick();
  }
});

window.addEventListener('keydown', (e) => {
  if (state.basicRunning && state.isOn && (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'c'))) {
    e.preventDefault();
    state.basicBreakRequested = true;
    return;
  }
  if (state.mode === 'OS_CPD370' && state.isOn && /^F([1-9]|1[0-2])$/.test(e.key)) {
    e.preventDefault();
    RetroAudio.playKeyClick();
    handleCpd370Command(`P${e.key}`, state, ctx);
    return;
  }
  if (state.mode !== 'SNAKE' || !state.isOn) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { e.preventDefault(); SnakeGame.stop(state, ctx); }
  else if (k === 'r') { e.preventDefault(); SnakeGame.reset(state, ctx); }
  else if ((e.key === 'ArrowUp' || k === 'w') && SnakeGame.dir.y !== 1) { e.preventDefault(); SnakeGame.nextDir = { x: 0, y: -1 }; }
  else if ((e.key === 'ArrowDown' || k === 's') && SnakeGame.dir.y !== -1) { e.preventDefault(); SnakeGame.nextDir = { x: 0, y: 1 }; }
  else if ((e.key === 'ArrowLeft' || k === 'a') && SnakeGame.dir.x !== 1) { e.preventDefault(); SnakeGame.nextDir = { x: -1, y: 0 }; }
  else if ((e.key === 'ArrowRight' || k === 'd') && SnakeGame.dir.x !== -1) { e.preventDefault(); SnakeGame.nextDir = { x: 1, y: 0 }; }
});
