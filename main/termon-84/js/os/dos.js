// termon-84/js/os/dos.js
import { RetroAudio } from '../audio.js';
import {
  getClockSnapshot,
  advanceClockSeconds,
  setClockDateTime,
  setClockPaused,
  setClockRate,
  resetClock,
  getLatestTapePlayFrame,
  getLatestTapeRecFrame,
  emitBusEvent
} from '../../../shared/bus.js';
import {
  OS_CATALOG,
  loadOsRegistry,
  getUnlockedOsList,
  markOsDownloaded,
  markOsInstalled,
  findOsByImageName,
  findOsByAddrOrId,
  setActiveOsId
} from '../../../shared/os-registry.js';
import {
  cloneObj,
  getDosDate,
  checkDriveReady,
  getDirAtPath,
  resolvePath,
  saveAllStorage,
  calcDiskUsage,
  FLOPPY_CAPACITY_BYTES
} from '../fs.js';
import { handleAtCommand, runDialSequence, listPhonebook } from '../modem.js';
import { openEditor } from '../apps/edit.js';
import { SnakeGame } from '../apps/snake.js';

function printTree(dir, ctx, prefix = '') {
  const entries = Object.entries(dir.children).filter(([, item]) => !item.hidden);
  entries.forEach(([name, info], idx) => {
    const last = idx === entries.length - 1;
    ctx.printLine(`${prefix}${last ? '└── ' : '├── '}${name}${info.type === 'dir' ? '\\' : ''}`);
    if (info.type === 'dir') {
      printTree(info, ctx, prefix + (last ? '    ' : '│   '));
    }
  });
}

function printCalendar(month, year, ctx) {
  const names = [
    'JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO',
    'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
  ];
  const mIdx = Math.min(12, Math.max(1, Number(month) || 10)) - 1;
  const yr = Number(year) || 1984;
  const firstDay = new Date(yr, mIdx, 1).getDay();
  const daysInMonth = new Date(yr, mIdx + 1, 0).getDate();

  ctx.printLine(`     ${names[mIdx]} ${yr}\n DO SE TE QA QI SX SA`);
  let line = ' '.repeat(firstDay * 3);
  for (let d = 1; d <= daysInMonth; d++) {
    line += String(d).padStart(3, ' ');
    if ((firstDay + d) % 7 === 0 || d === daysInMonth) {
      ctx.printLine(line);
      line = '';
    }
  }
}

function printHexDump(text, fileName, ctx) {
  ctx.printLine(`=== HEXVIEW: ${fileName} (${text.length} BYTES) ===`);
  for (let offset = 0; offset < text.length; offset += 12) {
    const chunk = text.slice(offset, offset + 12);
    const hexCols = [];
    let asciiCol = '';
    for (let i = 0; i < 12; i++) {
      if (i < chunk.length) {
        const code = chunk.charCodeAt(i);
        hexCols.push(code.toString(16).toUpperCase().padStart(2, '0'));
        asciiCol += (code >= 32 && code <= 126) ? chunk[i] : '.';
      } else {
        hexCols.push('  ');
        asciiCol += ' ';
      }
    }
    ctx.printLine(`${offset.toString(16).toUpperCase().padStart(4, '0')}: ${hexCols.join(' ')}  |${asciiCol}|`);
  }
}

function safeCalc(expr) {
  const sanitized = expr.replace(/,/g, '.').replace(/\^/g, '**');
  if (!/^[0-9+\-*/().%\s*]+$/.test(sanitized)) return null;
  try {
    const result = Function(`"use strict"; return (${sanitized});`)();
    return Number.isFinite(result) ? result : null;
  } catch {
    return null;
  }
}

const TAPE_BUFFER_BYTES = 16384; // 16 KB buffer de entrada K7

const TAPE_PAYLOAD_TABLE = {
  TEST_TONE_01: {
    label: 'TESTE DE CALIBRACAO FSK',
    bytes: 128,
    text: 'TERMON-84 K7 OK // PORTADORA 2125/2295 Hz // CHECKSUM 0xA41C'
  },
  NOISY_SAMPLE_01: {
    label: 'AMOSTRA RF INSTAVEL',
    bytes: 196,
    text: 'CH04 .. 67.?? MHz .. PULSO ..'
  },
  CH04_ANOMALY_01: {
    label: 'CAPTURA CH 04 (67.25 MHz)',
    bytes: 256,
    text: 'TREM DE PULSOS DETECTADO // 67.25 MHz // ECO LATERAL // CHK 0x4F8A'
  },
  HIDDEN_MSG_112: {
    label: 'CAPTURA 112.80 MHz',
    bytes: 224,
    text: 'TRAMA ESTABILIZADA // CONFIRME COM H // CHK 0x1984'
  },
  RF_SW_FSK_01: {
    label: 'PACOTE FSK SW 10.110 MHz',
    bytes: 512,
    text: 'IMAGEM PKTNET.BIN v1.0 RECEBIDA // ADDR C000 // CHK 3D88 OK',
    unlockOsId: 'PKTNET',
    imageFile: 'PKTNET.BIN',
    bootAddr: 'C000',
    checksum: '3D88',
    imageContent: '{"format":"TERMON84_OS_IMG_V1","osId":"PKTNET","imageFile":"PKTNET.BIN","bootAddr":"C000","version":"1.0","checksum":"3D88","sizeBytes":14336,"label":"PKT-NET Radio-Pacote"}'
  }
};

function getLatestTapeFrame() {
  const play = getLatestTapePlayFrame();
  const rec = getLatestTapeRecFrame();
  if (play && rec) return (rec.updatedAt || 0) > (play.updatedAt || 0) ? rec : play;
  return play || rec || null;
}

function fmtTapeTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function runDecodeTool(input, ctx) {
  const compact = input.replace(/\s+/g, '');
  if (/^[0-9a-fA-F]+$/.test(compact) && compact.length >= 2 && compact.length % 2 === 0) {
    let ascii = '';
    for (let i = 0; i < compact.length; i += 2) {
      ascii += String.fromCharCode(parseInt(compact.substr(i, 2), 16));
    }
    ctx.printLine(`[HEX->ASCII] ${ascii}`);
    return;
  }
  const rot13 = input.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
  });
  ctx.printLine(`[ROT13] ${rot13}`);
}

function formatClockStatus(snap) {
  const tags = [];
  if (snap.paused) tags.push('PAUSADO');
  else if (snap.rate !== 1) tags.push(`x${snap.rate}`);
  return `${snap.day}  ${snap.time}${tags.length ? `  [${tags.join(' ')}]` : ''}`;
}

function parseWaitDurationSeconds(raw) {
  const str = raw.trim().toLowerCase();
  if (!str) return null;

  // Número puro -> minutos (ex.: 5, +10, -2)
  if (/^[+-]?\d+(?:\.\d+)?$/.test(str)) {
    return Number(str) * 60;
  }

  // Composto: ex. 1h30m, 2m15s, -10m, 1d
  const sign = str.startsWith('-') ? -1 : 1;
  const body = str.replace(/^[+-]/, '').replace(/\s+/g, '');
  const re = /(\d+(?:\.\d+)?)(dias?|d|hrs?|h|mins?|m|segs?|s)/g;
  let total = 0;
  let consumed = '';
  let match;
  while ((match = re.exec(body)) !== null) {
    const val = Number(match[1]);
    const unit = match[2];
    consumed += match[0];
    if (unit.startsWith('d')) total += val * 86400;
    else if (unit.startsWith('h')) total += val * 3600;
    else if (unit.startsWith('m')) total += val * 60;
    else if (unit.startsWith('s')) total += val;
  }
  if (!consumed || consumed !== body || !Number.isFinite(total)) return null;
  return sign * total;
}

function formatDeltaLabel(deltaSec) {
  const sign = deltaSec >= 0 ? '+' : '-';
  let rem = Math.round(Math.abs(deltaSec));
  const parts = [];
  const d = Math.floor(rem / 86400); rem %= 86400;
  const h = Math.floor(rem / 3600); rem %= 3600;
  const m = Math.floor(rem / 60); rem %= 60;
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (rem || !parts.length) parts.push(`${rem}s`);
  return `${sign}${parts.join('')}`;
}

function parseDateArg(raw) {
  const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  const date = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (year < 100) year += 1900;
  const probe = new Date(year, month - 1, date);
  if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== date) {
    return null;
  }
  return { date, month, year };
}

function parseTimeArg(raw) {
  const m = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  const seconds = m[3] !== undefined ? Number(m[3]) : 0;
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return { hours, minutes, seconds };
}

export async function executeBatchContent(content, state, ctx) {
  const lines = content.split('\n');
  let echoOn = true;

  for (const raw of lines) {
    if (!state.isOn) return;
    let line = raw.trim();
    if (!line || line.startsWith('REM ') || line.startsWith('::')) continue;

    let silent = false;
    if (line.startsWith('@')) {
      silent = true;
      line = line.slice(1).trim();
    }
    if (/^ECHO\s+OFF$/i.test(line)) { echoOn = false; continue; }
    if (/^ECHO\s+ON$/i.test(line)) { echoOn = true; continue; }

    if (/^PAUSE$/i.test(line)) {
      ctx.printLine('Pressione ENTER para continuar o script...');
      await new Promise((resolve) => {
        state.mode = 'PAUSE_WAIT';
        state.pauseResolver = resolve;
        ctx.setBusy(false);
      });
      state.mode = 'SHELL';
      continue;
    }

    if (echoOn && !silent) ctx.printLine(`${ctx.getPromptText()} ${line}`);
    await handleDosCommand(line, state, ctx, true);
  }
}

export async function handleDosCommand(trimmed, state, ctx, fromInternal = false) {
  if (handleAtCommand(trimmed, ctx)) return;

  if (/^[AB]:$/i.test(trimmed)) {
    const drive = trimmed[0].toUpperCase();
    if (checkDriveReady(drive, state, ctx)) {
      state.currentDrive = drive;
      state.currentPath = [];
      RetroAudio.playFloppyRead(2);
    }
    return;
  }

  const echoMatch = trimmed.match(/^ECHO\s+(.+?)\s*(>>|>)\s*(\S+)$/i);
  if (echoMatch) {
    const res = resolvePath(echoMatch[3], state, ctx);
    if (res.driveError) return;
    if (!res.parent) { ctx.printLine(`Caminho invalido: ${echoMatch[3]}`); return; }
    if (res.node && (res.node.type === 'dir' || res.node.readonly)) { ctx.printLine('Acesso negado.'); return; }
    const content = ((echoMatch[2] === '>>' && res.node) ? res.node.content + '\n' : '') + echoMatch[1];
    res.parent.children[res.name] = {
      type: 'file', date: getDosDate(), readonly: false, hidden: false, content
    };
    saveAllStorage(state);
    RetroAudio.playFloppyRead(2);
    ctx.printLine(`Gravado em ${res.drive}:\\${res.fullPath.join('\\')}`);
    return;
  }

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toUpperCase();
  const args = parts.slice(1);

  switch (cmd) {
    case 'HELP':
    case 'AJUDA':
      ctx.printLine('=== COMANDOS T-DOS v2.3 ===');
      ctx.printLine('  A: / B: / DIR [/A] / TREE / CD / MD / RD');
      ctx.printLine('  EDIT <arq> / TYPE <arq> / ECHO txt > <arq>');
      ctx.printLine('  COPY / MOVE / REN / DEL / ATTRIB [+R|-R|+H|-H]');
      ctx.printLine('  CHKDSK / FC / HEXVIEW / FIND / CALC / MEM / VER / DATE / TIME / WAIT');
      ctx.printLine('  BASIC / GUI / CAL / AGENDA / SNAKE / COLOR <G|A> / TAPE [STATUS|LOAD]');
      ctx.printLine('  FORMAT / REBOOT / CLS / PHONEBOOK / DIAL <num> / DECODE <cod>');
      ctx.printLine('  PLAY <notas> / MOUNT <arq.img> [A:|B:] / INSTALL <arq.img> / ROMMON / OSLIST');
      break;

    case 'PHONEBOOK':
      listPhonebook(ctx);
      break;

    case 'PLAY': {
      const seq = args.join(' ') || 'C4 E4 G4 C5';
      ctx.setBusy(true);
      ctx.printLine(`PC-SPEAKER: ${seq}`);
      await RetroAudio.playSequence(seq);
      ctx.setBusy(false);
      break;
    }

    case 'MOUNT': {
      const res = resolvePath(args[0] || '', state, ctx);
      if (res.driveError || !res.node || res.node.type !== 'file') {
        ctx.printLine('Uso: MOUNT <arquivo.img> [A:|B:]');
        break;
      }
      const targetDrive = (args[1] || 'B').replace(':', '').toUpperCase();
      if (!['A', 'B'].includes(targetDrive) || !checkDriveReady(targetDrive, state, ctx)) break;
      try {
        const parsed = JSON.parse(res.node.content);
        const tree = parsed?.tree?.type === 'dir' ? parsed.tree : parsed;
        if (!tree || tree.type !== 'dir' || !tree.children) {
          ctx.printLine('Imagem invalida.');
          break;
        }
        state.drives[targetDrive] = cloneObj(tree);
        saveAllStorage(state);
        RetroAudio.playFloppyRead(4);
        ctx.printLine(`Imagem ${res.name} montada em ${targetDrive}:\\`);
      } catch {
        ctx.printLine('Falha ao interpretar imagem JSON.');
      }
      break;
    }

    case 'GUI':
      ctx.gui.start();
      break;

    case 'CLS':
    case 'CLEAR':
      ctx.dom.outputLog.innerHTML = '';
      break;

    case 'REBOOT':
      ctx.showBootMenu();
      break;

    case 'VER':
      ctx.printLine('T-DOS Versao 2.3 (C) 1984 MicroSistemas BR\nTERMON-84 MULTI-OS BIOS v2.1');
      break;

    case 'DIR':
    case 'LS': {
      const dir = getDirAtPath(state.currentDrive, state.currentPath, state, ctx);
      if (!dir) break;
      const showHidden = args.some(a => a.toUpperCase() === '/A');
      ctx.printLine(` Diretorio de ${state.currentDrive}:\\${state.currentPath.join('\\')}\n`);
      const entries = Object.entries(dir.children).filter(([, i]) => showHidden || !i.hidden);
      let totalBytes = 0;
      for (const [name, info] of entries) {
        const flags = `${info.readonly ? 'R' : '-'}${info.hidden ? 'H' : '-'}`;
        if (info.type === 'dir') {
          ctx.printLine(` ${name.padEnd(16, ' ')} <DIR>      ${flags}  ${info.date || '14/10/84'}`);
        } else {
          totalBytes += info.content.length;
          ctx.printLine(` ${name.padEnd(16, ' ')} ${String(info.content.length).padStart(6, ' ')} B   ${flags}  ${info.date || '14/10/84'}`);
        }
      }
      const diskUsage = calcDiskUsage(state.drives[state.currentDrive]);
      const freeBytes = Math.max(0, FLOPPY_CAPACITY_BYTES - diskUsage.bytes);
      ctx.printLine(`\n ${entries.length} item(ns)   ${totalBytes} bytes na pasta`);
      ctx.printLine(` ${state.currentDrive}: ${diskUsage.bytes} B usados | ${freeBytes} B livres (total ${FLOPPY_CAPACITY_BYTES} B)`);
      break;
    }

    case 'TREE':
      if (checkDriveReady(state.currentDrive, state, ctx)) {
        ctx.printLine(`${state.currentDrive}:\\`);
        printTree(state.drives[state.currentDrive], ctx);
      }
      break;

    case 'CD': {
      if (!args.length) {
        ctx.printLine(`${state.currentDrive}:\\${state.currentPath.join('\\')}`);
        break;
      }
      const res = resolvePath(args[0], state, ctx);
      if (res.driveError) break;
      if (res.node && res.node.type === 'dir') {
        state.currentDrive = res.drive;
        state.currentPath = res.fullPath;
      } else {
        ctx.printLine(`Diretorio nao encontrado: ${args[0]}`);
      }
      break;
    }

    case 'MD':
    case 'MKDIR': {
      if (!args.length) { ctx.printLine('Uso: MD <pasta>'); break; }
      const res = resolvePath(args[0], state, ctx);
      if (res.driveError || !res.parent || res.node) { ctx.printLine('Erro ao criar pasta.'); break; }
      res.parent.children[res.name] = { type: 'dir', date: getDosDate(), children: {} };
      saveAllStorage(state);
      RetroAudio.playFloppyRead(2);
      ctx.printLine(`Pasta criada: ${res.name}`);
      break;
    }

    case 'RD':
    case 'RMDIR': {
      const res = resolvePath(args[0] || '', state, ctx);
      if (res.driveError || !res.parent || !res.node || res.node.type !== 'dir' || Object.keys(res.node.children).length) {
        ctx.printLine('Erro ao remover pasta.');
        break;
      }
      delete res.parent.children[res.name];
      saveAllStorage(state);
      ctx.printLine(`Pasta removida: ${res.name}`);
      break;
    }

    case 'EDIT':
      if (args.length) openEditor(args[0], state, ctx);
      else ctx.printLine('Uso: EDIT <arquivo>');
      break;

    case 'TYPE':
    case 'CAT':
    case 'MORE': {
      const res = resolvePath(args[0] || '', state, ctx);
      if (res.driveError || !res.node || res.node.type !== 'file') {
        ctx.printLine(`Arquivo nao encontrado: ${args[0] || ''}`);
        break;
      }
      ctx.setBusy(true);
      RetroAudio.playFloppyRead(2);
      await ctx.sleep(120);
      ctx.printLine(res.node.content);
      ctx.setBusy(false);
      break;
    }

    case 'HEXVIEW':
    case 'DUMP': {
      const res = resolvePath(args[0] || '', state, ctx);
      if (res.driveError || !res.node || res.node.type !== 'file') { ctx.printLine('Arquivo nao encontrado.'); break; }
      printHexDump(res.node.content, res.name, ctx);
      break;
    }

    case 'ATTRIB': {
      if (!args.length) { ctx.printLine('Uso: ATTRIB [+R|-R|+H|-H] <arquivo>'); break; }
      const res = resolvePath(args[args.length - 1], state, ctx);
      if (res.driveError || !res.node || res.node.type !== 'file') { ctx.printLine('Arquivo nao encontrado.'); break; }
      for (const f of args.slice(0, -1)) {
        const u = f.toUpperCase();
        if (u === '+R') res.node.readonly = true;
        if (u === '-R') res.node.readonly = false;
        if (u === '+H') res.node.hidden = true;
        if (u === '-H') res.node.hidden = false;
      }
      saveAllStorage(state);
      ctx.printLine(`Atributos: ${res.name} [R=${res.node.readonly}, H=${res.node.hidden}]`);
      break;
    }

    case 'CHKDSK': {
      const targetDrive = (args[0] || state.currentDrive).replace(':', '').toUpperCase();
      if (!['A', 'B'].includes(targetDrive) || !checkDriveReady(targetDrive, state, ctx)) break;
      ctx.setBusy(true);
      ctx.printLine(`Verificando ${targetDrive}:...`);
      RetroAudio.playFloppyRead(4);
      await ctx.sleep(350);
      const u = calcDiskUsage(state.drives[targetDrive]);
      const free = Math.max(0, FLOPPY_CAPACITY_BYTES - u.bytes);
      ctx.printLine(`Unidade ${targetDrive}: (360 KB / ${FLOPPY_CAPACITY_BYTES} B)`);
      ctx.printLine(`  Arquivos : ${u.files} (${u.hidden} oculto(s)) | Pastas: ${u.dirs}`);
      ctx.printLine(`  Usados   : ${u.bytes} B`);
      ctx.printLine(`  Livres   : ${free} B`);
      ctx.setBusy(false);
      break;
    }

    case 'FC': {
      const f1 = resolvePath(args[0] || '', state, ctx);
      const f2 = resolvePath(args[1] || '', state, ctx);
      if (!f1.node || !f2.node || f1.node.type !== 'file' || f2.node.type !== 'file') {
        ctx.printLine('Uso: FC <arq1> <arq2>');
        break;
      }
      const l1 = f1.node.content.split('\n');
      const l2 = f2.node.content.split('\n');
      let diffs = 0;
      for (let i = 0; i < Math.max(l1.length, l2.length); i++) {
        if ((l1[i] || '') !== (l2[i] || '')) {
          diffs++;
          ctx.printLine(`L${i + 1}: < ${l1[i] ?? '(EOF)'} | > ${l2[i] ?? '(EOF)'}`);
        }
      }
      if (!diffs) ctx.printLine('Nenhuma diferenca.');
      break;
    }

    case 'DEL':
    case 'RM': {
      const res = resolvePath(args[0] || '', state, ctx);
      if (res.driveError || !res.parent || !res.node || res.node.type !== 'file') { ctx.printLine('Arquivo nao encontrado.'); break; }
      if (res.node.readonly) { ctx.printLine('Protegido (+R).'); break; }
      delete res.parent.children[res.name];
      saveAllStorage(state);
      RetroAudio.playFloppyRead(2);
      ctx.printLine(`Apagado: ${res.name}`);
      break;
    }

    case 'REN': {
      const src = resolvePath(args[0] || '', state, ctx);
      const nextName = (args[1] || '').toUpperCase();
      if (!nextName || src.driveError || !src.parent || !src.node || src.node.readonly || src.parent.children[nextName]) {
        ctx.printLine('Erro ao renomear.');
        break;
      }
      src.parent.children[nextName] = src.node;
      delete src.parent.children[src.name];
      saveAllStorage(state);
      ctx.printLine(`${src.name} -> ${nextName}`);
      break;
    }

    case 'COPY':
    case 'MOVE': {
      const src = resolvePath(args[0] || '', state, ctx);
      const dst = resolvePath(args[1] || '', state, ctx);
      if (src.driveError || dst.driveError || !src.parent || !src.node || src.node.type !== 'file' || (cmd === 'MOVE' && src.node.readonly)) {
        ctx.printLine('Erro na operacao.');
        break;
      }
      if (dst.node && dst.node.type === 'dir') dst.node.children[src.name] = cloneObj(src.node);
      else if (dst.parent) dst.parent.children[dst.name] = cloneObj(src.node);
      else { ctx.printLine('Destino invalido.'); break; }
      if (cmd === 'MOVE') delete src.parent.children[src.name];
      saveAllStorage(state);
      RetroAudio.playFloppyRead(2);
      ctx.printLine(cmd === 'MOVE' ? '1 movido.' : '1 copiado.');
      break;
    }

    case 'FIND': {
      const q = (args[0] || '').toLowerCase();
      const res = resolvePath(args[1] || '', state, ctx);
      if (!q || res.driveError || !res.node || res.node.type !== 'file') { ctx.printLine('Uso: FIND <txt> <arq>'); break; }
      res.node.content.split('\n').forEach((line, idx) => {
        if (line.toLowerCase().includes(q)) ctx.printLine(`[${idx + 1}] ${line}`);
      });
      break;
    }

    case 'ECHO':
      ctx.printLine(args.join(' '));
      break;

    case 'BASIC':
      state.mode = 'BASIC';
      ctx.printLine('TERMON-BASIC v1.1 (Digite HELP ou SYSTEM)');
      break;

    case 'CAL': {
      const snap = getClockSnapshot();
      printCalendar(args[0] || snap.month, args[1] || snap.year, ctx);
      break;
    }

    case 'AGENDA': {
      const sub = (args[0] || 'LIST').toUpperCase();
      if (sub === 'ADD' && args.length >= 3) {
        if (!state.agenda[args[1]]) state.agenda[args[1]] = [];
        state.agenda[args[1]].push(args.slice(2).join(' '));
        saveAllStorage(state);
        ctx.printLine('Salvo.');
      } else {
        for (const [dt, items] of Object.entries(state.agenda)) {
          ctx.printLine(`[${dt}]`);
          items.forEach(item => ctx.printLine(`  - ${item}`));
        }
      }
      break;
    }

    case 'SNAKE':
      SnakeGame.start(state, ctx);
      break;

    case 'CALC': {
      const val = safeCalc(args.join(''));
      ctx.printLine(val === null ? 'Invalido.' : `= ${val}`);
      break;
    }

    case 'COLOR': {
      const mode = (args[0] || '').toUpperCase();
      const label = document.getElementById('phosphor-label');
      if (mode === 'AMBER' || mode === 'AMBAR' || mode === 'A') {
        document.body.classList.add('theme-amber');
        document.body.classList.remove('theme-green');
        if (label) label.textContent = 'P39 ÂMBAR';
      } else if (mode === 'GREEN' || mode === 'VERDE' || mode === 'G') {
        document.body.classList.remove('theme-amber');
        document.body.classList.add('theme-green');
        if (label) label.textContent = 'P31 VERDE';
      } else {
        ctx.printLine('Uso: COLOR GREEN | AMBER');
      }
      break;
    }

    case 'DATE': {
      if (!args.length) {
        ctx.printLine(formatClockStatus(getClockSnapshot()));
        break;
      }
      if (args[0].toUpperCase() === 'RESET') {
        const snap = resetClock('TERMON-84');
        ctx.printLine(`[RELOGIO] Reiniciado: ${formatClockStatus(snap)}`);
        break;
      }
      const dPart = parseDateArg(args[0]);
      if (!dPart) {
        ctx.printLine('Uso: DATE [DD/MM/AAAA [HH:MM[:SS]] | RESET]');
        break;
      }
      const patch = { ...dPart };
      if (args[1]) {
        const tPart = parseTimeArg(args[1]);
        if (!tPart) {
          ctx.printLine('Hora invalida. Use HH:MM ou HH:MM:SS.');
          break;
        }
        Object.assign(patch, tPart);
      }
      const snap = setClockDateTime(patch, 'TERMON-84');
      ctx.printLine(`[RELOGIO] Ajustado: ${formatClockStatus(snap)}`);
      break;
    }

    case 'TIME': {
      if (!args.length) {
        ctx.printLine(formatClockStatus(getClockSnapshot()));
        break;
      }
      if (args[0].toUpperCase() === 'RESET') {
        const snap = resetClock('TERMON-84');
        ctx.printLine(`[RELOGIO] Reiniciado: ${formatClockStatus(snap)}`);
        break;
      }
      const tPart = parseTimeArg(args[0]);
      if (!tPart) {
        ctx.printLine('Uso: TIME [HH:MM[:SS] | RESET]');
        break;
      }
      const snap = setClockDateTime(tPart, 'TERMON-84');
      ctx.printLine(`[RELOGIO] Hora ajustada: ${formatClockStatus(snap)}`);
      break;
    }

    case 'WAIT':
    case 'AVANCAR':
    case 'PASSAR': {
      if (!args.length) {
        const snap = getClockSnapshot();
        ctx.printLine(`Hora atual: ${formatClockStatus(snap)}`);
        ctx.printLine('Uso: WAIT <min> | <Ns|Nm|Nh|Nd> | <HH:MM[:SS]> | PAUSE | RESUME | RATE <n> | RESET');
        ctx.printLine('Ex.: WAIT 5   | WAIT 1h30m   | WAIT 30s   | WAIT 03:15');
        break;
      }

      const sub = args[0].toUpperCase();
      if (sub === 'RESET') {
        const snap = resetClock('TERMON-84');
        ctx.printLine(`[RELOGIO] Reiniciado: ${formatClockStatus(snap)}`);
        break;
      }
      if (sub === 'PAUSE' || sub === 'PAUSAR') {
        const snap = setClockPaused(true, 'TERMON-84');
        ctx.printLine(`[RELOGIO] Pausado em ${snap.day}  ${snap.time}`);
        break;
      }
      if (sub === 'RESUME' || sub === 'PLAY' || sub === 'RETOMAR') {
        const snap = setClockPaused(false, 'TERMON-84');
        ctx.printLine(`[RELOGIO] Retomado: ${formatClockStatus(snap)}`);
        break;
      }
      if (sub === 'RATE' || sub === 'VEL') {
        const num = Number(String(args[1] || '').replace(',', '.'));
        if (!args[1] || !Number.isFinite(num) || num < 0) {
          ctx.printLine('Uso: WAIT RATE <multiplicador>  (ex.: 1=real, 60=1min/s, 0=pausa)');
          break;
        }
        const snap = setClockRate(num, 'TERMON-84');
        ctx.printLine(`[RELOGIO] Velocidade: ${formatClockStatus(snap)}`);
        break;
      }

      const timeTarget = parseTimeArg(args[0]);
      if (timeTarget) {
        const before = getClockSnapshot();
        const curSecOfDay = before.hours * 3600 + before.minutes * 60 + before.seconds;
        const tgtSecOfDay = timeTarget.hours * 3600 + timeTarget.minutes * 60 + timeTarget.seconds;
        let deltaSec = tgtSecOfDay - curSecOfDay;
        if (deltaSec <= 0) deltaSec += 86400; // avança para o dia seguinte
        const after = advanceClockSeconds(deltaSec, 'TERMON-84');
        ctx.printLine(`[RELOGIO] ${before.day} ${before.time} -> ${after.day} ${after.time} (${formatDeltaLabel(deltaSec)})`);
        break;
      }

      const deltaSec = parseWaitDurationSeconds(args.join(''));
      if (deltaSec === null) {
        ctx.printLine('Formato invalido. Use ex.: WAIT 5 | WAIT 30s | WAIT 1h30m | WAIT 03:15');
        break;
      }
      const before = getClockSnapshot();
      const after = advanceClockSeconds(deltaSec, 'TERMON-84');
      ctx.printLine(`[RELOGIO] ${before.day} ${before.time} -> ${after.day} ${after.time} (${formatDeltaLabel(deltaSec)})`);
      break;
    }

    case 'TAPE': {
      const sub = (args[0] || 'STATUS').toUpperCase();
      const frame = getLatestTapeFrame();

      if (sub === 'STATUS') {
        ctx.printLine('=== K7-DECK 84 // STATUS ===');
        if (!frame || !frame.tapeId) {
          ctx.printLine('  Fita     : (nenhuma fita inserida / deck offline)');
          ctx.printLine(`  Buffer   : ${TAPE_BUFFER_BYTES} B livres (RAM: 640 KB)`);
          break;
        }
        ctx.printLine(`  Fita     : ${frame.tapeLabel || frame.tapeId} (${frame.tapeId})  Lado: ${frame.side || 'A'}`);
        ctx.printLine(`  Modo     : ${frame.mode || 'STOP'}  Contador: ${frame.counter || '000'} (${fmtTapeTime(frame.positionSec)} / ${fmtTapeTime(frame.maxDurationSec)})`);
        ctx.printLine(`  Ocupado  : ${Math.round(frame.durationSec || 0)} s (${frame.blocksUsed || 0} blk)`);
        ctx.printLine(`  Livre    : ${Math.round(frame.freeSec ?? 0)} s (${Math.max(0, (frame.blocksTotal || 75) - (frame.blocksUsed || 0))} blk)`);
        ctx.printLine(`  Rota     : ORIGEM=${frame.source || '-'} | SAIDA=${frame.output || '-'}`);
        const usedBuf = frame.segment ? (TAPE_PAYLOAD_TABLE[frame.payloadId]?.bytes || 64) : 0;
        ctx.printLine(`  RAM/Buf  : 640 KB | Buffer K7: ${usedBuf} B usados / ${TAPE_BUFFER_BYTES - usedBuf} B livres`);
        break;
      }

      if (sub === 'LOAD') {
        if (!frame || !frame.tapeId) {
          ctx.printLine('TAPE LOAD: Nenhuma fita detectada no barramento.');
          break;
        }
        const seg = frame.segment;
        if (!seg) {
          ctx.printLine(`TAPE LOAD: Trecho vazio na posicao ${frame.counter || '000'} (${fmtTapeTime(frame.positionSec)}).`);
          ctx.printLine(`  Buffer K7: 0 B usados / ${TAPE_BUFFER_BYTES} B livres`);
          break;
        }
        ctx.setBusy(true);
        ctx.printLine(`TAPE LOAD [${frame.tapeLabel || frame.tapeId} Lado ${frame.side} @ ${frame.counter}]...`);
        await ctx.sleep(380);

        const snr = seg.snr ?? Math.round((seg.quality || 0) * 40);
        const info = seg.payloadId ? TAPE_PAYLOAD_TABLE[seg.payloadId] : null;
        const bufUsed = info ? info.bytes : 128;
        ctx.printLine(`  Origem: ${seg.source} | SNR: ${snr} dB | Buffer: ${bufUsed} B / ${TAPE_BUFFER_BYTES} B`);

        if (seg.corrupted || (seg.quality ?? 0) < 0.55 || snr < 20) {
          ctx.printLine('  ERRO DE CHECKSUM // SINAL FRACO (perda/corrupcao parcial).');
          if (info) ctx.printLine(`  Fragmento: ${info.text.replace(/[AEIOU0-9]/g, '?')}`);
          ctx.setBusy(false);
          break;
        }

        if (info) {
          ctx.printLine(`  [${info.label}]`);
          ctx.printLine(`  ${info.text}`);
          if (info.unlockOsId && info.imageFile && info.imageContent) {
            const drive = checkDriveReady(state.currentDrive, state, ctx, true) ? state.currentDrive : 'A';
            emitBusEvent('tape_os_decoded', {
              osId: info.unlockOsId,
              imageFile: info.imageFile,
              bootAddr: info.bootAddr,
              checksum: info.checksum,
              source: 'tape',
              drive,
              content: info.imageContent
            }, 'TERMON-84');
          }
        } else {
          ctx.printLine(`  Audio limpo (${fmtTapeTime(seg.start)}-${fmtTapeTime(seg.end)}), sem portadora de dados FSK.`);
        }
        ctx.setBusy(false);
        break;
      }

      ctx.printLine('Uso: TAPE [STATUS | LOAD]');
      break;
    }

    case 'INSTALL': {
      const target = args[0] || '';
      if (!target) {
        ctx.printLine('Uso: INSTALL <imagem.img>');
        break;
      }
      const res = resolvePath(target, state, ctx);
      if (res.driveError || !res.node || res.node.type !== 'file') {
        ctx.printLine(`Imagem nao encontrada: ${target}`);
        break;
      }
      const osDef = findOsByImageName(res.name);
      let parsed = null;
      try { parsed = JSON.parse(res.node.content); } catch {}
      const resolvedDef = osDef || (parsed?.osId ? OS_CATALOG.find((o) => o.id === String(parsed.osId).toUpperCase()) : null);
      if (!resolvedDef) {
        ctx.printLine('Arquivo nao e uma imagem de SO valida.');
        break;
      }
      const usage = calcDiskUsage(state.drives[res.drive]);
      const free = Math.max(0, FLOPPY_CAPACITY_BYTES - usage.bytes);
      if (free < resolvedDef.sizeBytes) {
        ctx.printLine(`Espaco insuficiente em ${res.drive}: (precisa ${resolvedDef.sizeBytes} B, livre ${free} B).`);
        break;
      }
      ctx.setBusy(true);
      ctx.printLine(`ROM-MON: Validando ${res.name} (CHK ${resolvedDef.checksum})...`);
      RetroAudio.playFloppyRead(4);
      await ctx.sleep(420);
      markOsInstalled(resolvedDef.id, res.drive);
      ctx.printLine(`[OK] ${resolvedDef.name} v${resolvedDef.version} instalado (${resolvedDef.sizeBytes} B).`);
      ctx.printLine('Disponivel no menu de inicializacao (REBOOT) ou via ROMMON BOOT.');
      ctx.setBusy(false);
      break;
    }

    case 'OSLIST': {
      // Detecta imagens já baixadas em A: ou B:
      ['A', 'B'].forEach((d) => {
        const rootChildren = state.drives[d]?.children || {};
        Object.keys(rootChildren).forEach((fname) => {
          const def = findOsByImageName(fname);
          if (def) markOsDownloaded(def.id, d);
        });
      });
      const reg = loadOsRegistry();
      ctx.printLine(`=== SISTEMAS (ATIVO: ${reg.activeOsId}) ===`);
      ctx.printLine('  [ROM] T-DOS v2.3 / ROM-BASIC / XENIX-84 / TERMON-OS GUI');
      const unlocked = getUnlockedOsList();
      if (!unlocked.length) {
        ctx.printLine('  (nenhum SO adicional baixado ou instalado ainda)');
      } else {
        unlocked.forEach((os) => {
          const entry = reg.images[os.id];
          ctx.printLine(`  [${entry.state.toUpperCase()}] ${os.name} | ${os.imageFile} | ADDR ${os.bootAddr} | CHK ${os.checksum}`);
        });
      }
      break;
    }

    case 'ROMMON':
    case 'ROM-MON': {
      const sub = (args[0] || 'LIST').toUpperCase();
      const sub2 = (args[1] || '').toUpperCase();
      const reg = loadOsRegistry();

      if (sub === 'LIST' || (sub === 'DIR' && sub2 === 'IMG')) {
        ctx.printLine('=== ROM-MON v2.1 // IMAGENS DESBLOQUEADAS ===');
        ctx.printLine('  ROM: DOS | BASIC | XENIX | GUI');
        const unlocked = getUnlockedOsList();
        if (!unlocked.length) {
          ctx.printLine('  (nenhuma imagem nao-locked registrada)');
        } else {
          unlocked.forEach((os) => {
            const entry = reg.images[os.id];
            ctx.printLine(`  ${os.bootAddr}  ${os.id.padEnd(7, ' ')}  ${os.imageFile.padEnd(11, ' ')}  [${entry.state.toUpperCase()}]  CHK=${os.checksum}`);
          });
        }
        ctx.printLine('  Uso: ROMMON LIST | DIR IMG | VERIFY <img|bin> | BOOT <addr|id>');
        break;
      }

      if (sub === 'VERIFY' || sub === 'VALIDATE') {
        const target = args[1] || '';
        if (!target) {
          ctx.printLine('Uso: ROMMON VERIFY <imagem.img|bin>');
          break;
        }
        const res = resolvePath(target, state, ctx);
        const osDef = findOsByImageName(res.name || target);
        if (res.driveError || !res.node || res.node.type !== 'file') {
          ctx.printLine(`ROM-MON: arquivo nao encontrado: ${target}`);
          break;
        }
        if (!osDef) {
          ctx.printLine(`ROM-MON: cabecalho desconhecido em ${res.name}.`);
          break;
        }
        let parsed = null;
        try { parsed = JSON.parse(res.node.content); } catch {}
        const imgChk = String(parsed?.checksum || osDef.checksum).toUpperCase().replace(/^0X/, '');
        if (imgChk !== osDef.checksum) {
          ctx.printLine(`ROM-MON: CHECKSUM INVALIDO em ${res.name} (${imgChk} != ${osDef.checksum}).`);
          break;
        }
        markOsInstalled(osDef.id, res.drive);
        ctx.printLine(`ROM-MON: ${res.name} [ADDR ${osDef.bootAddr} | CHK ${osDef.checksum}] -> VERIFICADO E INSTALADO!`);
        ctx.printLine(`Execute: ROMMON BOOT ${osDef.bootAddr}  (ou REBOOT)`);
        break;
      }

      if (sub === 'INSTALL') {
        await handleDosCommand(`INSTALL ${args[1] || ''}`, state, ctx, true);
        break;
      }

      if (sub === 'BOOT') {
        const token = args[1] || '';
        const upper = token.toUpperCase();
        if (['DOS', 'BASIC', 'XENIX', 'GUI'].includes(upper)) {
          setActiveOsId(upper);
          ctx.bootOsById?.(upper);
          break;
        }
        const osDef = findOsByAddrOrId(token);
        if (!osDef) {
          ctx.printLine('Uso: ROMMON BOOT <A000|B000|C000|CPD370|RT84|PKTNET|DOS|BASIC|XENIX|GUI>');
          break;
        }
        if (reg.images[osDef.id]?.state !== 'installed') {
          ctx.printLine(`ROM-MON: ${osDef.id} (${osDef.imageFile}) ainda nao foi verificado/instalado.`);
          break;
        }
        setActiveOsId(osDef.id);
        ctx.bootOsById?.(osDef.id);
        break;
      }

      ctx.printLine('Uso: ROMMON [LIST | DIR IMG | VERIFY <img|bin> | INSTALL <img|bin> | BOOT <addr|id>]');
      break;
    }

    case 'MEM':
    case 'STATUS': {
      const uA = calcDiskUsage(state.drives.A);
      const uB = calcDiskUsage(state.drives.B);
      ctx.printLine(`CPU: 8088 4.77MHz | RAM: 640KB | A: ${uA.bytes}B/${FLOPPY_CAPACITY_BYTES}B | B: ${state.diskBInserted ? `${uB.bytes}B/${FLOPPY_CAPACITY_BYTES}B` : 'OUT'} | COM1: OK`);
      break;
    }

    case 'FORMAT':
      ctx.printLine('Restaurar A: e B: de fabrica? (S/N)');
      state.mode = 'CONFIRM_FORMAT';
      break;

    case 'DIAL':
      if (args.length) await runDialSequence(args.join(''), state, ctx);
      else ctx.printLine('Uso: DIAL 404-8821');
      break;

    case 'DECODE':
      if (args.length) runDecodeTool(args.join(' '), ctx);
      else ctx.printLine('Uso: DECODE <hex/rot13>');
      break;

    default: {
      if (!fromInternal) {
        const dir = getDirAtPath(state.currentDrive, state.currentPath, state, ctx);
        const bat = cmd.endsWith('.BAT') ? cmd : `${cmd}.BAT`;
        if (dir && dir.children[bat] && dir.children[bat].type === 'file') {
          await executeBatchContent(dir.children[bat].content, state, ctx);
          return;
        }
      }
      ctx.printLine(`Comando invalido: ${cmd}. Digite HELP.`);
    }
  }
}
