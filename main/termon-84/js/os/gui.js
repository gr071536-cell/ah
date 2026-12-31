// termon-84/js/os/gui.js
import { RetroAudio } from '../audio.js';
import { getDosDate, checkDriveReady, getDirAtPath, saveAllStorage } from '../fs.js';
import { getClockSnapshot, onBusEvent } from '../../../shared/bus.js';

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

export const GuiOS = {
  zIndex: 20,
  winOffset: 0,
  clockTimer: null,
  unsubClock: null,
  state: null,
  ctx: null,

  init(state, ctx) {
    this.state = state;
    this.ctx = ctx;

    document.querySelectorAll('.gui-menu-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = item.classList.contains('open');
        document.querySelectorAll('.gui-menu-item.open').forEach((m) => m.classList.remove('open'));
        if (!wasOpen) item.classList.add('open');
      });
    });

    document.querySelectorAll('.gui-drop-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.gui-menu-item.open').forEach((m) => m.classList.remove('open'));
        this.handleAction(btn.dataset.action);
      });
    });

    ctx.dom.guiDesktop.addEventListener('click', () => {
      document.querySelectorAll('.gui-menu-item.open').forEach((m) => m.classList.remove('open'));
    });

    document.querySelectorAll('.gui-icon').forEach((icon) => {
      icon.addEventListener('dblclick', () => this.handleAction(icon.dataset.dbl));
    });
  },

  start() {
    this.state.osType = 'GUI';
    this.state.mode = 'GUI';
    this.ctx.dom.inputLine.style.display = 'none';
    this.ctx.dom.editorOverlay.classList.remove('active');
    this.ctx.dom.snakeOverlay.classList.remove('active');
    this.ctx.dom.guiDesktop.classList.add('active');

    this.updateClock();
    if (this.clockTimer) clearInterval(this.clockTimer);
    this.clockTimer = setInterval(() => this.updateClock(), 1000);
    if (!this.unsubClock) {
      this.unsubClock = onBusEvent((msg) => {
        if (msg?.type === 'clock_sync') this.updateClock();
      });
    }

    RetroAudio.playBeep(660, 0.08, 0.06);
    if (!this.ctx.dom.guiWorkspace.querySelector('.gui-window')) {
      this.openExplorer('A', []);
    }
  },

  stop(toMode = 'SHELL', toOs = 'DOS') {
    if (this.clockTimer) clearInterval(this.clockTimer);
    this.clockTimer = null;
    if (this.unsubClock) {
      this.unsubClock();
      this.unsubClock = null;
    }
    this.ctx.dom.guiDesktop.classList.remove('active');
    document.querySelectorAll('.gui-menu-item.open').forEach((m) => m.classList.remove('open'));
    this.state.osType = toOs;
    this.state.mode = toMode;
    this.ctx.setBusy(false);
  },

  updateClock() {
    const el = document.getElementById('gui-clock');
    if (el) {
      const snap = getClockSnapshot();
      el.textContent = `${snap.dateShort}  ${snap.timeShort}`;
    }
  },

  createWindow(title, width = 360, height = 250) {
    const workspace = this.ctx.dom.guiWorkspace;
    const win = document.createElement('div');
    win.className = 'gui-window';
    this.winOffset = (this.winOffset + 22) % 90;

    const maxLeft = Math.max(20, workspace.clientWidth - width - 100);
    const maxTop = Math.max(10, workspace.clientHeight - height - 20);
    win.style.width = `${Math.min(width, workspace.clientWidth - 20)}px`;
    win.style.height = `${Math.min(height, workspace.clientHeight - 20)}px`;
    win.style.left = `${Math.min(18 + this.winOffset, maxLeft)}px`;
    win.style.top = `${Math.min(14 + this.winOffset, maxTop)}px`;
    win.style.zIndex = ++this.zIndex;

    win.innerHTML = `
      <div class="gui-titlebar">
        <button class="gui-close-btn" type="button" title="Fechar">×</button>
        <span class="gui-title-text">${title}</span>
        <span style="width:15px;"></span>
      </div>
      <div class="gui-win-body"></div>
    `;

    win.addEventListener('mousedown', () => {
      win.style.zIndex = ++this.zIndex;
    });

    win.querySelector('.gui-close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      RetroAudio.playKeyClick();
      win.remove();
    });

    const bar = win.querySelector('.gui-titlebar');
    let dragging = false, startX = 0, startY = 0, origL = 0, origT = 0;

    bar.addEventListener('mousedown', (e) => {
      if (e.target.classList.contains('gui-close-btn')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origL = parseInt(win.style.left, 10) || 0;
      origT = parseInt(win.style.top, 10) || 0;
      win.style.zIndex = ++this.zIndex;
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      win.style.left = `${Math.max(0, Math.min(workspace.clientWidth - 60, origL + dx))}px`;
      win.style.top = `${Math.max(0, Math.min(workspace.clientHeight - 30, origT + dy))}px`;
    });

    window.addEventListener('mouseup', () => { dragging = false; });

    workspace.appendChild(win);
    return {
      win,
      body: win.querySelector('.gui-win-body'),
      titleEl: win.querySelector('.gui-title-text')
    };
  },

  openAbout() {
    const { body } = this.createWindow('SOBRE TERMON-OS', 320, 190);
    body.innerHTML = `
      <div style="text-align:center; padding:8px 0;">
        <div style="font-size:24px;">TERMON-OS GUI v1.0</div>
        <div class="term-dim">(C) 1984 MicroSistemas BR</div>
        <hr style="border:1px dashed var(--phosphor-dim); margin:10px 0;">
        <div>Memoria RAM: 640 KB OK</div>
        <div>Video: CRT Monocromatico 1-Bit</div>
        <div style="margin-top:10px;"><button class="gui-btn" type="button">OK</button></div>
      </div>
    `;
    body.querySelector('button').addEventListener('click', () => body.closest('.gui-window').remove());
  },

  openExplorer(drive = 'A', pathArr = []) {
    if (!checkDriveReady(drive, this.state, this.ctx, true)) {
      const { body } = this.createWindow(`DISCO ${drive}:`, 280, 150);
      body.innerHTML = `<div>Disquete ${drive}: nao inserido.<br>Clique no botao fisico DISK B: abaixo do monitor.</div>`;
      return;
    }

    const { body, titleEl } = this.createWindow(`${drive}:\\${pathArr.join('\\')}`, 390, 260);

    const render = (curPath) => {
      const dir = getDirAtPath(drive, curPath, this.state, this.ctx, true);
      if (!dir) return;
      titleEl.textContent = `${drive}:\\${curPath.join('\\') || ''}`;
      body.innerHTML = '';

      const toolbar = document.createElement('div');
      toolbar.style.cssText = 'display:flex; gap:6px; border-bottom:1px dashed var(--phosphor-dim); padding-bottom:6px; flex-wrap:wrap;';

      const upBtn = document.createElement('button');
      upBtn.className = 'gui-btn';
      upBtn.textContent = '[..] VOLTAR';
      upBtn.disabled = curPath.length === 0;
      upBtn.addEventListener('click', () => {
        RetroAudio.playKeyClick();
        if (curPath.length) render(curPath.slice(0, -1));
      });

      const newBtn = document.createElement('button');
      newBtn.className = 'gui-btn';
      newBtn.textContent = '+ ARQUIVO';
      newBtn.addEventListener('click', () => this.openNotepad(drive, curPath, 'NOVO.TXT'));

      toolbar.append(upBtn, newBtn);
      body.appendChild(toolbar);

      const grid = document.createElement('div');
      grid.className = 'gui-file-grid';

      for (const [name, info] of Object.entries(dir.children)) {
        if (info.hidden) continue;
        const item = document.createElement('div');
        item.className = 'gui-file-item';
        const badge = info.type === 'dir' ? 'DIR' : (name.split('.')[1] || 'ARQ');
        item.innerHTML = `<div class="gui-file-badge">${badge}</div><div>${name}</div>`;
        item.addEventListener('dblclick', () => {
          RetroAudio.playFloppyRead(2);
          if (info.type === 'dir') render([...curPath, name]);
          else this.openNotepad(drive, curPath, name);
        });
        grid.appendChild(item);
      }

      body.appendChild(grid);
    };

    render(pathArr);
  },

  openNotepad(drive = 'A', pathArr = [], fileName = 'NOTA.TXT') {
    const dir = getDirAtPath(drive, pathArr, this.state, this.ctx, true);
    const existing = dir && dir.children[fileName];
    const { body, titleEl } = this.createWindow(`NOTAS - ${fileName}`, 390, 290);

    const top = document.createElement('div');
    top.style.cssText = 'display:flex; gap:6px; align-items:center;';

    const nameInput = document.createElement('input');
    nameInput.value = fileName;
    nameInput.style.cssText = 'flex:1; background:transparent; border:1px solid var(--phosphor); color:var(--phosphor); font-family:inherit; font-size:17px; padding:2px 6px; outline:none; user-select:text;';

    const saveBtn = document.createElement('button');
    saveBtn.className = 'gui-btn';
    saveBtn.textContent = 'SALVAR';
    top.append(nameInput, saveBtn);

    const area = document.createElement('textarea');
    area.className = 'gui-notepad-area';
    area.value = existing ? existing.content : '';
    area.spellcheck = false;

    const status = document.createElement('div');
    status.className = 'term-dim';
    status.style.fontSize = '15px';
    status.textContent = existing ? `${drive}:\\${[...pathArr, fileName].join('\\')} carregado` : 'Novo arquivo';

    saveBtn.addEventListener('click', () => {
      const cleanName = (nameInput.value.trim() || 'NOTA.TXT').toUpperCase();
      const targetDir = getDirAtPath(drive, pathArr, this.state, this.ctx, true);
      if (!targetDir) { status.textContent = 'Erro: drive indisponivel.'; return; }
      if (targetDir.children[cleanName]?.readonly) { status.textContent = 'Somente leitura (+R)!'; return; }

      targetDir.children[cleanName] = {
        type: 'file',
        date: getDosDate(),
        readonly: false,
        hidden: false,
        content: area.value
      };
      saveAllStorage(this.state);
      titleEl.textContent = `NOTAS - ${cleanName}`;
      RetroAudio.playFloppyRead(2);
      status.textContent = `Salvo (${area.value.length} B) em ${drive}:`;
    });

    body.append(top, area, status);
    setTimeout(() => area.focus(), 20);
  },

  openCalc() {
    const { body } = this.createWindow('CALCULADORA', 240, 270);
    const disp = document.createElement('div');
    disp.className = 'gui-calc-display';
    disp.textContent = '0';
    let expr = '';

    const grid = document.createElement('div');
    grid.className = 'gui-calc-grid';
    const keys = ['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '=', '+', 'C', '(', ')', '<-'];

    keys.forEach((k) => {
      const b = document.createElement('button');
      b.className = 'gui-btn';
      b.textContent = k;
      b.addEventListener('click', () => {
        RetroAudio.playKeyClick();
        if (k === 'C') { expr = ''; disp.textContent = '0'; }
        else if (k === '<-') { expr = expr.slice(0, -1); disp.textContent = expr || '0'; }
        else if (k === '=') {
          const val = safeCalc(expr);
          expr = val !== null ? String(val) : '';
          disp.textContent = val !== null ? expr : 'ERRO';
        } else {
          expr += k;
          disp.textContent = expr;
        }
      });
      grid.appendChild(b);
    });

    body.append(disp, grid);
  },

  openPaint() {
    const { body } = this.createWindow('PAINT 1-BIT', 360, 280);
    const tools = document.createElement('div');
    tools.style.cssText = 'display:flex; gap:6px;';

    const clearBtn = document.createElement('button');
    clearBtn.className = 'gui-btn';
    clearBtn.textContent = 'LIMPAR';

    let brush = 4;
    const sizeBtn = document.createElement('button');
    sizeBtn.className = 'gui-btn';
    sizeBtn.textContent = 'PINCEL: 4px';
    sizeBtn.addEventListener('click', () => {
      brush = brush === 4 ? 10 : (brush === 10 ? 2 : 4);
      sizeBtn.textContent = `PINCEL: ${brush}px`;
    });

    tools.append(clearBtn, sizeBtn);

    const canvas = document.createElement('canvas');
    canvas.className = 'gui-paint-canvas';
    canvas.width = 320;
    canvas.height = 195;
    const ctx2d = canvas.getContext('2d');

    const drawDot = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      ctx2d.fillStyle = getComputedStyle(document.body).getPropertyValue('--phosphor').trim();
      ctx2d.fillRect(Math.floor(x / brush) * brush, Math.floor(y / brush) * brush, brush, brush);
    };

    let painting = false;
    canvas.addEventListener('mousedown', (e) => { painting = true; drawDot(e); });
    canvas.addEventListener('mousemove', (e) => { if (painting) drawDot(e); });
    window.addEventListener('mouseup', () => { painting = false; });
    clearBtn.addEventListener('click', () => ctx2d.clearRect(0, 0, canvas.width, canvas.height));

    body.append(tools, canvas);
  },

  handleAction(action) {
    RetroAudio.playKeyClick();
    if (action === 'about') this.openAbout();
    else if (action === 'open-a') this.openExplorer('A', []);
    else if (action === 'open-b') this.openExplorer('B', []);
    else if (action === 'new-note') this.openNotepad('A', [], 'NOTA.TXT');
    else if (action === 'open-calc') this.openCalc();
    else if (action === 'open-paint') this.openPaint();
    else if (action === 'toggle-phosphor') document.getElementById('btn-phosphor')?.click();
    else if (action === 'open-term') this.stop('SHELL', 'DOS');
    else if (action === 'reboot') {
      this.stop('BOOT_MENU', 'DOS');
      this.ctx.showBootMenu();
    }
  }
};
