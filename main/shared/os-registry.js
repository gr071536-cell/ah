// shared/os-registry.js
// Registro persistente de SOs (bancada84_os_registry_v1: locked | downloaded | installed + activeOsId).
import { emitBusEvent, onBusEvent } from './bus.js';

export const OS_REGISTRY_KEY = 'bancada84_os_registry_v1';

export const OS_CATALOG = [
  {
    id: 'CPD370',
    name: 'CPD-370 (TSO-CICS)',
    shortLabel: 'CPD-370',
    imageFile: 'CPD370.IMG',
    bootAddr: 'A000',
    version: '3.2',
    sizeBytes: 24576,
    checksum: 'C94F',
    source: 'modem',
    description: 'Terminal de bloco PF1-PF12, correio, fila de jobs e spool'
  },
  {
    id: 'RT84',
    name: 'RT-84 (Telemetria)',
    shortLabel: 'RT-84',
    imageFile: 'RT84.IMG',
    bootAddr: 'B000',
    version: '1.4',
    sizeBytes: 18432,
    checksum: '7E10',
    source: 'telemetry',
    description: 'Painel em tempo real, buffer circular, trigger e DUMP em B:'
  },
  {
    id: 'PKTNET',
    name: 'PKT-NET (Rádio-Pacote)',
    shortLabel: 'PKT-NET',
    imageFile: 'PKTNET.BIN',
    bootAddr: 'C000',
    version: '1.0',
    sizeBytes: 14336,
    checksum: '3D88',
    source: 'tape',
    description: 'Console de quadros RF/TX/K7 (LISTEN, BEACON, HEX, ROUTES)'
  }
];

export const OS_CATALOG_MAP = Object.fromEntries(OS_CATALOG.map((o) => [o.id, o]));
export const OS_BY_IMAGE = Object.fromEntries(OS_CATALOG.map((o) => [o.imageFile.toUpperCase(), o]));
export const OS_BY_ADDR = Object.fromEntries(OS_CATALOG.map((o) => [o.bootAddr.toUpperCase(), o]));

// Aliases de compatibilidade
OS_BY_IMAGE['TSO_370.IMG'] = OS_CATALOG_MAP.CPD370;
OS_BY_IMAGE['RT84_OS.IMG'] = OS_CATALOG_MAP.RT84;
OS_BY_IMAGE['PKTNET.IMG'] = OS_CATALOG_MAP.PKTNET;

function createDefaultRegistry() {
  const images = {};
  OS_CATALOG.forEach((os) => {
    images[os.id] = {
      state: 'locked', // locked | downloaded | installed
      drive: null,
      imageFile: os.imageFile,
      bootAddr: os.bootAddr,
      checksum: os.checksum,
      installedAt: null,
      source: os.source
    };
  });
  return {
    activeOsId: 'DOS',
    images
  };
}

export function loadOsRegistry() {
  try {
    const raw = localStorage.getItem(OS_REGISTRY_KEY);
    if (!raw) return createDefaultRegistry();
    const parsed = JSON.parse(raw);
    const base = createDefaultRegistry();
    if (typeof parsed?.activeOsId === 'string') {
      base.activeOsId = parsed.activeOsId.toUpperCase();
    }
    const srcImages = parsed?.images && typeof parsed.images === 'object' ? parsed.images : parsed;
    OS_CATALOG.forEach((os) => {
      const entry = srcImages?.[os.id];
      if (entry && ['locked', 'downloaded', 'installed'].includes(entry.state)) {
        base.images[os.id] = {
          state: entry.state,
          drive: entry.drive || null,
          imageFile: os.imageFile,
          bootAddr: os.bootAddr,
          checksum: os.checksum,
          installedAt: entry.installedAt || null,
          source: os.source
        };
      }
    });
    return base;
  } catch {
    return createDefaultRegistry();
  }
}

export function saveOsRegistry(reg) {
  try {
    localStorage.setItem(OS_REGISTRY_KEY, JSON.stringify(reg));
  } catch {}
  return reg;
}

export function getActiveOsId() {
  return loadOsRegistry().activeOsId || 'DOS';
}

export function setActiveOsId(id) {
  const reg = loadOsRegistry();
  reg.activeOsId = String(id || 'DOS').toUpperCase();
  saveOsRegistry(reg);
  return reg.activeOsId;
}

export function getOsEntry(id) {
  const reg = loadOsRegistry();
  return reg.images[String(id || '').toUpperCase()] || null;
}

export function markOsDownloaded(id, drive = 'A') {
  const key = String(id || '').toUpperCase();
  if (!OS_CATALOG_MAP[key]) return null;
  const reg = loadOsRegistry();
  if (reg.images[key].state === 'installed') return reg.images[key];
  reg.images[key] = {
    ...reg.images[key],
    state: 'downloaded',
    drive: String(drive || 'A').replace(':', '').toUpperCase()
  };
  saveOsRegistry(reg);
  emitBusEvent('os_downloaded', { id: key, drive: reg.images[key].drive }, 'TERMON-84');
  return reg.images[key];
}

export function markOsInstalled(id, drive = 'A') {
  const key = String(id || '').toUpperCase();
  if (!OS_CATALOG_MAP[key]) return null;
  const reg = loadOsRegistry();
  reg.images[key] = {
    ...reg.images[key],
    state: 'installed',
    drive: String(drive || 'A').replace(':', '').toUpperCase(),
    installedAt: new Date().toISOString()
  };
  saveOsRegistry(reg);
  emitBusEvent('os_installed', { id: key, drive: reg.images[key].drive }, 'TERMON-84');
  return reg.images[key];
}

export function getInstalledOsList() {
  const reg = loadOsRegistry();
  return OS_CATALOG.filter((os) => reg.images[os.id]?.state === 'installed');
}

export function getUnlockedOsList() {
  const reg = loadOsRegistry();
  return OS_CATALOG.filter((os) => reg.images[os.id]?.state !== 'locked');
}

export function findOsByImageName(fileName) {
  const upper = String(fileName || '').trim().toUpperCase();
  return OS_BY_IMAGE[upper] || null;
}

export function findOsByAddrOrId(token) {
  const upper = String(token || '').trim().toUpperCase().replace(/^0X/, '');
  return OS_CATALOG_MAP[upper] || OS_BY_ADDR[upper] || OS_BY_IMAGE[upper] || null;
}

export function buildOsImageContent(osDef) {
  return JSON.stringify({
    format: 'TERMON84_OS_IMG_V1',
    osId: osDef.id,
    imageFile: osDef.imageFile,
    bootAddr: osDef.bootAddr,
    version: osDef.version,
    checksum: osDef.checksum,
    sizeBytes: osDef.sizeBytes,
    label: osDef.name
  });
}

// Escuta os_package_received e tape_os_decoded, checa espaço em A:/B:, grava o arquivo e promove para downloaded.
export function attachOsRegistryListeners({
  getState,
  saveAllStorage,
  getDosDate,
  checkDriveReady,
  calcDiskUsage,
  floppyCapacity = 368640,
  onNotify
}) {
  const handlePackage = (payload) => {
    const osDef = findOsByAddrOrId(payload?.osId || payload?.id) || findOsByImageName(payload?.imageFile);
    if (!osDef) return;

    const currentEntry = getOsEntry(osDef.id);
    if (currentEntry?.state === 'installed') return;

    const state = getState?.();
    if (!state?.drives) return;

    const preferredDrive = String(payload?.drive || (state.diskBInserted ? 'B' : 'A')).replace(':', '').toUpperCase();
    const fallbackDrive = preferredDrive === 'B' ? 'A' : 'B';
    const candidates = [preferredDrive, fallbackDrive].filter((d) => checkDriveReady ? checkDriveReady(d, state, null, true) : Boolean(state.drives[d]));

    let chosen = null;
    for (const d of candidates) {
      const used = calcDiskUsage ? calcDiskUsage(state.drives[d]).bytes : 0;
      const free = Math.max(0, floppyCapacity - used);
      if (free >= (osDef.imageFile.length + 256)) {
        chosen = d;
        break;
      }
    }

    if (!chosen) {
      onNotify?.(`[ROM-MON] Sem espaco em A:/B: para gravar ${osDef.imageFile}.`);
      return;
    }

    const content = payload?.content || buildOsImageContent(osDef);
    state.drives[chosen].children[osDef.imageFile] = {
      type: 'file',
      date: getDosDate ? getDosDate() : '14/10/84',
      readonly: false,
      hidden: false,
      content
    };
    saveAllStorage?.(state);
    markOsDownloaded(osDef.id, chosen);
    onNotify?.(`[ROM-MON] Pacote ${osDef.imageFile} (${osDef.bootAddr}) salvo em ${chosen}:\\ — use ROMMON VERIFY ${osDef.imageFile}.`);
  };

  return onBusEvent((msg) => {
    if (!msg?.type) return;
    if (msg.type === 'os_package_received' || msg.type === 'tape_os_decoded') {
      handlePackage(msg.payload || {});
    }
  });
}
