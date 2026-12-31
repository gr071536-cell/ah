// termon-84/js/apps/edit.js
import { RetroAudio } from '../audio.js';
import { getDosDate, resolvePath, saveAllStorage } from '../fs.js';

export function openEditor(rawName, state, ctx) {
  const res = resolvePath(rawName, state, ctx);
  if (res.driveError) return;
  if (!res.parent) {
    ctx.printLine(`Caminho invalido: ${rawName}`);
    return;
  }
  if (res.node && res.node.type === 'dir') {
    ctx.printLine(`${res.name} e um diretorio.`);
    return;
  }
  if (res.node && res.node.readonly) {
    ctx.printLine(`Acesso negado: ${res.name} (+R).`);
    return;
  }

  state.mode = 'EDIT';
  state.editingFile = res;

  ctx.dom.inputLine.style.display = 'none';
  ctx.dom.editorOverlay.classList.add('active');
  ctx.dom.editorTitle.textContent = `T-EDIT v1.1 // ${res.drive}:\\${res.fullPath.join('\\')}`;
  ctx.dom.editorTextarea.value = res.node ? res.node.content : '';
  ctx.dom.editorMsg.textContent = res.node ? 'ARQUIVO CARREGADO' : 'NOVO ARQUIVO';

  updateEditorStats(ctx);
  RetroAudio.playFloppyRead(2);
  setTimeout(() => ctx.dom.editorTextarea.focus(), 40);
}

export function updateEditorStats(ctx) {
  const area = ctx.dom.editorTextarea;
  const val = area.value;
  const before = val.slice(0, area.selectionStart || 0).split('\n');
  const lin = before.length;
  const col = before[before.length - 1].length + 1;
  if (ctx.dom.editorStats) {
    ctx.dom.editorStats.textContent = `LIN: ${lin}  COL: ${col}  |  ${val.length} B`;
  }
}

export function saveEditorFile(state, ctx) {
  if (!state.editingFile) return;
  const content = ctx.dom.editorTextarea.value;
  const { parent, name } = state.editingFile;
  const prev = parent.children[name] || {};

  parent.children[name] = {
    type: 'file',
    date: getDosDate(),
    readonly: Boolean(prev.readonly),
    hidden: Boolean(prev.hidden),
    content
  };

  saveAllStorage(state);
  RetroAudio.playFloppyRead(3);
  ctx.dom.editorMsg.textContent = `SALVO (${content.length} BYTES)`;
}

export function closeEditor(state, ctx) {
  ctx.dom.editorOverlay.classList.remove('active');
  const name = state.editingFile ? state.editingFile.name : '';
  state.editingFile = null;
  state.mode = 'SHELL';
  ctx.dom.inputLine.style.display = 'flex';
  ctx.printLine(`[T-EDIT] Fechado: ${name}`);
  ctx.updatePrompt();
  ctx.dom.termInput.focus();
  ctx.dom.crtContent.scrollTop = ctx.dom.crtContent.scrollHeight;
}

export function bindEditor(state, ctx) {
  const area = ctx.dom.editorTextarea;

  area.addEventListener('keydown', (e) => {
    if (state.mode !== 'EDIT') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveEditorFile(state, ctx);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeEditor(state, ctx);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const s = area.selectionStart;
      const end = area.selectionEnd;
      area.value = area.value.substring(0, s) + '  ' + area.value.substring(end);
      area.selectionStart = area.selectionEnd = s + 2;
      RetroAudio.playKeyClick();
      updateEditorStats(ctx);
    } else if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') {
      RetroAudio.playKeyClick();
    }
  });

  area.addEventListener('keyup', () => updateEditorStats(ctx));
  area.addEventListener('click', () => updateEditorStats(ctx));
}
