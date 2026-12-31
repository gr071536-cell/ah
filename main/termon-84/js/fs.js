// termon-84/js/fs.js
// termon-84/js/fs.js
import { RetroAudio } from './audio.js';
import { getClockSnapshot } from '../../shared/bus.js';

export const STORAGE_KEY_A = 'termon84_driveA_v3';
export const STORAGE_KEY_B = 'termon84_driveB_v3';
export const STORAGE_KEY_AGENDA = 'termon84_agenda_v3';
export const FLOPPY_CAPACITY_BYTES = 368640; // 360 KB por disquete

export const cloneObj = (o) => JSON.parse(JSON.stringify(o));

export function getDosDate() {
  return getClockSnapshot().dateShort;
}

export const DEFAULT_DRIVE_A = {
  type: 'dir',
  children: {
    'AUTOEXEC.BAT': {
      type: 'file', date: '14/10/84', readonly: false, hidden: false,
      content: [
        '@ECHO OFF',
        'ECHO [AUTOEXEC.BAT] Ambiente T-DOS v2.3 inicializado.',
        'ECHO Digite HELP para comandos ou REBOOT para trocar de SO.'
      ].join('\n')
    },
    'LEIAME.TXT': {
      type: 'file', date: '14/10/84', readonly: false, hidden: false,
      content: [
        '=== ESTACAO DE ANALISE TERMON-84 (MULTI-OS) ===',
        '  [1] T-DOS v2.3       - Sistema operacional em disquete',
        '  [2] TERMON ROM-BASIC - Interpretador BASIC na ROM',
        '  [3] XENIX-84         - Shell estilo UNIX (root@termon84)',
        '  [4] TERMON-OS GUI    - Interface grafica com mouse e janelas'
      ].join('\n')
    },
    'SISTEMA': {
      type: 'dir', date: '02/09/84',
      children: {
        'KERNEL.SYS': {
          type: 'file', date: '14/10/84', readonly: true, hidden: true,
          content: 'TERMON-84 KERNEL v2.3 // PROTEGIDO CONTRA GRAVACAO'
        },
        'MODEM.CFG': {
          type: 'file', date: '12/10/84', readonly: false, hidden: false,
          content: 'BAUD_RATE=1200\nMODO_DISCAGEM=DTMF\nULTIMO_SINAL=ESTACAO-04'
        }
      }
    },
    'NOTAS': {
      type: 'dir', date: '14/10/84',
      children: {
        'DIARIO_84.TXT': {
          type: 'file', date: '14/10/84', readonly: false, hidden: false,
          content: [
            'REGISTRO - 14/10/1984',
            'TELEFONE DO BBS: 404-8821',
            'USUARIO: OPERADOR',
            'SENHA..: CANAL4'
          ].join('\n')
        }
      }
    }
  }
};

export const DEFAULT_DRIVE_B = {
  type: 'dir',
  children: {
    'DEMO.BAS': {
      type: 'file', date: '14/10/84', readonly: false, hidden: false,
      content: '10 PRINT "TESTE TERMON-84"\n20 SOUND 440, 120\n30 SOUND 880, 120'
    },
    'FREQS.DAT': {
      type: 'file', date: '13/10/84', readonly: true, hidden: false,
      content: 'CANAL 02 VHF : 55.25 MHz\nCANAL 04 VHF : 67.25 MHz [ANOMALIA]'
    }
  }
};

export const DEFAULT_AGENDA = {
  '14/10/1984': ['03:17 - Interferencia no Canal 4 VHF', 'Revisar BBS 404-8821'],
  '15/10/1984': ['Calibrar acoplador acustico do modem 1200 baud']
};

export function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {}
  return cloneObj(fallback);
}

export function saveAllStorage(state) {
  try {
    localStorage.setItem(STORAGE_KEY_A, JSON.stringify(state.drives.A));
    localStorage.setItem(STORAGE_KEY_B, JSON.stringify(state.drives.B));
    localStorage.setItem(STORAGE_KEY_AGENDA, JSON.stringify(state.agenda));
  } catch {}
}

export function checkDriveReady(driveLetter, state, ctx, silent = false) {
  if (driveLetter === 'B' && !state.diskBInserted) {
    if (!silent) ctx.printLine('Nao pronto lendo unidade B: (Disquete ejetado)');
    return false;
  }
  return true;
}

export function getDirAtPath(driveLetter, pathArr, state, ctx, silent = false) {
  if (!checkDriveReady(driveLetter, state, ctx, silent)) return null;
  let node = state.drives[driveLetter];
  for (const part of pathArr) {
    if (node.children && node.children[part] && node.children[part].type === 'dir') {
      node = node.children[part];
    } else {
      return null;
    }
  }
  return node;
}

export function resolvePath(rawPath, state, ctx) {
  let cleaned = rawPath.replace(/\//g, '\\').toUpperCase();
  let drive = state.currentDrive;
  if (/^[AB]:/.test(cleaned)) {
    drive = cleaned[0];
    cleaned = cleaned.slice(2);
  }
  if (!checkDriveReady(drive, state, ctx)) {
    return { drive, parentPath: [], parent: null, name: '', node: null, fullPath: [], driveError: true };
  }
  const parts = cleaned.startsWith('\\')
    ? cleaned.slice(1).split('\\')
    : (drive === state.currentDrive ? [...state.currentPath, ...cleaned.split('\\')] : cleaned.split('\\'));
  const resolved = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') resolved.pop();
    else resolved.push(p);
  }
  if (!resolved.length) {
    return { drive, parentPath: [], parent: null, name: '', node: state.drives[drive], fullPath: [] };
  }
  const name = resolved[resolved.length - 1];
  const parentPath = resolved.slice(0, -1);
  const parent = getDirAtPath(drive, parentPath, state, ctx);
  const node = parent && parent.children ? parent.children[name] : null;
  return { drive, parentPath, parent, name, node, fullPath: resolved };
}

export function calcDiskUsage(dir) {
  let bytes = 0, files = 0, dirs = 0, hidden = 0;
  for (const item of Object.values(dir.children)) {
    if (item.type === 'dir') {
      dirs++;
      const sub = calcDiskUsage(item);
      bytes += sub.bytes; files += sub.files; dirs += sub.dirs; hidden += sub.hidden;
    } else {
      files++;
      if (item.hidden) hidden++;
      bytes += item.content ? item.content.length : 0;
    }
  }
  return { bytes, files, dirs, hidden };
}
export function exportDriveImage(driveLetter, state) {
  const letter = String(driveLetter || 'A').toUpperCase();
  if (!['A', 'B'].includes(letter)) return null;
  const payload = {
    format: 'TERMON84_DISK_V1',
    drive: letter,
    exportedAt: new Date().toISOString(),
    tree: state.drives[letter]
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `TERMON84_DISK_${letter}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return a.download;
}

export async function importDriveImageFromFile(file, driveLetter, state, ctx) {
  const letter = String(driveLetter || 'B').toUpperCase();
  if (!['A', 'B'].includes(letter)) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const tree = parsed?.tree?.type === 'dir' ? parsed.tree : parsed;
    if (!tree || tree.type !== 'dir' || !tree.children) {
      ctx.printLine('Imagem de disquete invalida.');
      return;
    }
    state.drives[letter] = cloneObj(tree);
    saveAllStorage(state);
    RetroAudio.playFloppyRead(4);
    ctx.printLine(`Imagem montada em ${letter}:\\ (${file.name})`);
  } catch {
    ctx.printLine('Erro ao ler arquivo JSON de disquete.');
  }
}
