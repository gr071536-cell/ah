// patchbay/js/patchbay.js
// Painel de cabos/roteamento SVG com persistência em localStorage e publicação no shared/bus.js.
import { getPatchbayRoutes, publishPatchbayRoutes } from '../../shared/bus.js';

const OUT_JACKS = [
  { id: 'TV_RF',       label: 'TV RF/AUDIO', color: '#38bdf8', suggested: true },
  { id: 'RF_OUT',      label: 'RF DECK OUT', color: '#f59e0b', suggested: true },
  { id: 'TAPE_OUT',    label: 'TAPE OUT',    color: '#34d399', suggested: false },
  { id: 'TX_OUT',      label: 'TX OUT',      color: '#ef4444', suggested: false },
  { id: 'MODEM_LINE',  label: 'MODEM LINE',  color: '#a78bfa', suggested: false },
  { id: 'PC_DATA_OUT', label: 'PC DATA OUT', color: '#f472b6', suggested: false }
];

const IN_JACKS = [
  { id: 'TAPE_REC_IN', label: 'TAPE REC IN', suggested: true },
  { id: 'SCOPE_CH1',   label: 'SCOPE CH1',   suggested: true },
  { id: 'SCOPE_CH2',   label: 'SCOPE CH2',   suggested: false },
  { id: 'TX_AUX_IN',   label: 'TX AUX IN',   suggested: false },
  { id: 'PC_DATA_IN',  label: 'PC DATA IN',  suggested: false }
];

const DEFAULT_ROUTES = [
  { from: 'TV_RF',       to: 'TAPE_REC_IN', color: '#38bdf8' },
  { from: 'TV_RF',       to: 'SCOPE_CH1',   color: '#38bdf8' },
  { from: 'RF_OUT',      to: 'SCOPE_CH2',   color: '#f59e0b' },
  { from: 'TAPE_OUT',    to: 'PC_DATA_IN',  color: '#34d399' },
  { from: 'PC_DATA_OUT', to: 'TX_AUX_IN',   color: '#f472b6' }
];

const CABLE_COLORS = ['#f59e0b', '#38bdf8', '#34d399', '#ef4444', '#a78bfa', '#f472b6'];

const existing = getPatchbayRoutes();
// Primeira execução (sem chave salva): abre desconectado com conectores essenciais destacados
let routes = Array.isArray(existing) ? existing : [];
let selectedOut = null;
let dragging = false;
let pointerPos = { x: 0, y: 0 };

const board = document.getElementById('pb-board');
const svg = document.getElementById('cable-svg');
const outList = document.getElementById('out-list');
const inList = document.getElementById('in-list');
const routeCount = document.getElementById('route-count');
const pbStatus = document.getElementById('pb-status');
const pbActiveFrom = document.getElementById('pb-active-from');

const socketEls = {};

function colorForOut(outId) {
  const j = OUT_JACKS.find((o) => o.id === outId);
  return j?.color || CABLE_COLORS[0];
}

function saveAndPublish(statusText) {
  publishPatchbayRoutes(routes);
  if (statusText) pbStatus.textContent = statusText;
  renderAll();
}

function toggleConnection(fromId, toId) {
  const idx = routes.findIndex((r) => r.from === fromId && r.to === toId);
  if (idx >= 0) {
    routes.splice(idx, 1);
    saveAndPublish(`Desconectado: ${fromId} × ${toId}`);
    return;
  }
  routes.push({ from: fromId, to: toId, color: colorForOut(fromId) });
  saveAndPublish(`Conectado: ${fromId} → ${toId}`);
}

function buildJacks() {
  outList.innerHTML = '';
  OUT_JACKS.forEach((j) => {
    const row = document.createElement('div');
    row.className = 'jack-row';
    row.dataset.out = j.id;
    row.innerHTML = `<span class="jack-label">${j.label}</span><span class="jack-socket"></span>`;
    socketEls[j.id] = row.querySelector('.jack-socket');

    row.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      selectedOut = selectedOut === j.id && !dragging ? null : j.id;
      dragging = true;
      updatePointerPos(e);
      renderAll();
    });

    outList.appendChild(row);
  });

  inList.innerHTML = '';
  IN_JACKS.forEach((j) => {
    const row = document.createElement('div');
    row.className = 'jack-row';
    row.dataset.in = j.id;
    row.innerHTML = `<span class="jack-label">${j.label}</span><span class="jack-socket"></span>`;
    socketEls[j.id] = row.querySelector('.jack-socket');

    row.addEventListener('pointerup', (e) => {
      if (selectedOut) {
        e.stopPropagation();
        toggleConnection(selectedOut, j.id);
        selectedOut = null;
        dragging = false;
        renderAll();
      }
    });

    row.addEventListener('click', () => {
      if (selectedOut) {
        toggleConnection(selectedOut, j.id);
        selectedOut = null;
        renderAll();
      }
    });

    inList.appendChild(row);
  });
}

function getSocketCenter(id) {
  const el = socketEls[id];
  if (!el) return null;
  const br = board.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    x: r.left - br.left + r.width / 2,
    y: r.top - br.top + r.height / 2
  };
}

function catenaryPath(p1, p2) {
  const dx = Math.abs(p2.x - p1.x);
  const sag = Math.min(72, 24 + dx * 0.14);
  const c1x = p1.x + dx * 0.32;
  const c2x = p2.x - dx * 0.32;
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${c1x.toFixed(1)} ${(p1.y + sag).toFixed(1)}, ${c2x.toFixed(1)} ${(p2.y + sag).toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

function updatePointerPos(e) {
  const br = board.getBoundingClientRect();
  pointerPos = { x: e.clientX - br.left, y: e.clientY - br.top };
}

function renderCables() {
  const br = board.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${Math.max(1, br.width)} ${Math.max(1, br.height)}`);
  svg.innerHTML = '';

  const ns = 'http://www.w3.org/2000/svg';
  routes.forEach((r, idx) => {
    const p1 = getSocketCenter(r.from);
    const p2 = getSocketCenter(r.to);
    if (!p1 || !p2) return;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', catenaryPath(p1, p2));
    path.setAttribute('stroke', r.color || colorForOut(r.from));
    path.setAttribute('class', 'cable-path');
    path.innerHTML = `<title>${r.from} → ${r.to} (clique para desconectar)</title>`;
    path.addEventListener('click', (e) => {
      e.stopPropagation();
      const removed = routes.splice(idx, 1)[0];
      saveAndPublish(`Desconectado: ${removed.from} × ${removed.to}`);
    });
    svg.appendChild(path);
  });

  if (selectedOut && dragging) {
    const p1 = getSocketCenter(selectedOut);
    if (p1) {
      const prev = document.createElementNS(ns, 'path');
      prev.setAttribute('d', catenaryPath(p1, pointerPos));
      prev.setAttribute('stroke', colorForOut(selectedOut));
      prev.setAttribute('class', 'cable-preview');
      svg.appendChild(prev);
    }
  }
}

function renderAll() {
  routeCount.textContent = `${routes.length} CABO${routes.length === 1 ? '' : 'S'}`;
  pbActiveFrom.textContent = selectedOut ? `SAÍDA: ${selectedOut}` : '';

  outList.querySelectorAll('.jack-row').forEach((row) => {
    const id = row.dataset.out;
    const def = OUT_JACKS.find((o) => o.id === id);
    row.classList.toggle('is-selected', selectedOut === id);
    row.classList.toggle('is-connected', routes.some((r) => r.from === id));
    row.classList.toggle('is-suggested', !routes.length && Boolean(def?.suggested));
  });

  inList.querySelectorAll('.jack-row').forEach((row) => {
    const id = row.dataset.in;
    const def = IN_JACKS.find((i) => i.id === id);
    row.classList.toggle('is-connected', routes.some((r) => r.to === id));
    row.classList.toggle('is-suggested', !routes.length && Boolean(def?.suggested));
  });

  renderCables();
}

window.addEventListener('pointermove', (e) => {
  if (!dragging || !selectedOut) return;
  updatePointerPos(e);
  renderCables();
});

window.addEventListener('pointerup', () => {
  if (dragging) {
    dragging = false;
    renderCables();
  }
});

window.addEventListener('resize', () => renderCables());

document.getElementById('btn-default').addEventListener('click', () => {
  routes = DEFAULT_ROUTES.map((r) => ({ ...r }));
  selectedOut = null;
  saveAndPublish('Cabeamento padrão aplicado.');
});

document.getElementById('btn-clear').addEventListener('click', () => {
  routes = [];
  selectedOut = null;
  saveAndPublish('Todos os cabos removidos.');
});

buildJacks();
renderAll();
