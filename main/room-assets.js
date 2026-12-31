import * as THREE from 'three';

// Gerador pseudo-aleatório determinístico para texturas consistentes
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

function makeCanvas(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

// Cache de geometrias para reaproveitar instâncias em peças repetidas (knobs, teclas, fitas, pés)
const boxGeoCache = new Map();
const cylGeoCache = new Map();

function getBoxGeo(w, h, d) {
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}`;
  let geo = boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    boxGeoCache.set(key, geo);
  }
  return geo;
}

function getCylinderGeo(rt, rb, h, seg = 8) {
  const key = `${rt.toFixed(4)}|${rb.toFixed(4)}|${h.toFixed(4)}|${seg}`;
  let geo = cylGeoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, seg);
    cylGeoCache.set(key, geo);
  }
  return geo;
}

// ---------- Texturas procedurais pixeladas (estética PS1 / 1984) ----------

export function createWoodTexture({
  size = 64,
  base = '#5c3f28',
  grainDark = '#3f2818',
  grainLight = '#735135',
  repeatX = 1,
  repeatY = 1,
  seed = 1984,
} = {}) {
  const { canvas, ctx } = makeCanvas(size);
  const rand = createRng(seed);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Veios horizontais e desgaste sutil
  for (let y = 0; y < size; y++) {
    const r = rand();
    if (r < 0.28) {
      ctx.fillStyle = grainDark;
      ctx.globalAlpha = 0.25 + rand() * 0.35;
      ctx.fillRect(0, y, size, 1);
    } else if (r > 0.78) {
      ctx.fillStyle = grainLight;
      ctx.globalAlpha = 0.16 + rand() * 0.2;
      ctx.fillRect(0, y, size, 1);
    }
  }

  // Riscos e nós de madeira gasta
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = 4 + Math.floor(rand() * 14);
    ctx.fillStyle = rand() > 0.5 ? grainDark : grainLight;
    ctx.globalAlpha = 0.2 + rand() * 0.25;
    ctx.fillRect(x, y, w, 1);
  }

  // Ruído fino pixelado
  for (let i = 0; i < size * 4; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    ctx.fillStyle = rand() > 0.5 ? '#26170e' : '#8a6646';
    ctx.globalAlpha = 0.12;
    ctx.fillRect(x, y, 1, 1);
  }

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { repeatX, repeatY });
}

export function createWallpaperTexture({
  size = 64,
  repeatX = 4,
  repeatY = 2,
  seed = 198401,
} = {}) {
  const { canvas, ctx } = makeCanvas(size);
  const rand = createRng(seed);

  // Reboco/papel bege-esverdeado envelhecido
  ctx.fillStyle = '#756c58';
  ctx.fillRect(0, 0, size, size);

  // Listras verticais sutis de papel de parede antigo
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = '#685f4c';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = '#857b65';
    ctx.globalAlpha = 0.2;
    ctx.fillRect(x + 4, 0, 1, size);
  }

  // Manchas de umidade e reboco gasto
  for (let i = 0; i < 180; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const s = 1 + Math.floor(rand() * 3);
    ctx.fillStyle = rand() > 0.45 ? '#58503e' : '#8d836b';
    ctx.globalAlpha = 0.14 + rand() * 0.14;
    ctx.fillRect(x, y, s, s);
  }

  // Escurecimento leve perto do rodapé/emenda
  ctx.fillStyle = '#3f382c';
  ctx.globalAlpha = 0.22;
  ctx.fillRect(0, size - 4, size, 4);

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { repeatX, repeatY });
}

export function createFloorTexture({
  size = 64,
  repeatX = 6,
  repeatY = 6,
  seed = 198402,
} = {}) {
  const { canvas, ctx } = makeCanvas(size);
  const rand = createRng(seed);

  // Piso/carpete escuro texturizado estilo escritório 1984
  ctx.fillStyle = '#332920';
  ctx.fillRect(0, 0, size, size);

  // Grade discreta de placas de piso
  ctx.fillStyle = '#241c15';
  ctx.globalAlpha = 0.65;
  ctx.fillRect(0, 0, size, 1);
  ctx.fillRect(0, 0, 1, size);
  ctx.fillRect(0, size / 2, size, 1);
  ctx.fillRect(size / 2, 0, 1, size);

  // Trama granulada
  for (let i = 0; i < 360; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    ctx.fillStyle = rand() > 0.5 ? '#43362a' : '#261e17';
    ctx.globalAlpha = 0.35 + rand() * 0.25;
    ctx.fillRect(x, y, 1, 1);
  }

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { repeatX, repeatY });
}

export function createElectronicsPlasticTexture({
  size = 64,
  base = '#9a937d',
  speckDark = '#78715e',
  speckLight = '#b3ab93',
  withVents = false,
  seed = 198403,
} = {}) {
  const { canvas, ctx } = makeCanvas(size);
  const rand = createRng(seed);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Textura fosca micro-granulada do plástico dos anos 80
  for (let i = 0; i < 280; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    ctx.fillStyle = rand() > 0.45 ? speckDark : speckLight;
    ctx.globalAlpha = 0.16 + rand() * 0.16;
    ctx.fillRect(x, y, 1, 1);
  }

  // Grade de ventilação opcional
  if (withVents) {
    ctx.globalAlpha = 0.9;
    for (let y = 10; y < size - 10; y += 5) {
      ctx.fillStyle = '#26231d';
      ctx.fillRect(10, y, size - 20, 2);
      ctx.fillStyle = speckLight;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(10, y + 2, size - 20, 1);
      ctx.globalAlpha = 0.9;
    }
  }

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas);
}

export function createVentGrilleTexture({ size = 64, bg = '#3a4046' } = {}) {
  const { canvas, ctx } = makeCanvas(size);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  for (let y = 6; y < size - 6; y += 4) {
    ctx.fillStyle = '#181c1f';
    ctx.fillRect(6, y, size - 12, 2);
    ctx.fillStyle = '#565e66';
    ctx.fillRect(6, y + 2, size - 12, 1);
  }

  return finalizeTexture(canvas);
}

function createLiveTerminalScreen() {
  const { canvas, ctx } = makeCanvas(128, 64);
  const texture = finalizeTexture(canvas);
  let lastStateKey = '';
  let alertPulse = false;
  let echoText = null;

  function update(timeSec = 0) {
    const blinkRate = alertPulse ? 5.2 : 1.8;
    const cursorOn = Math.floor(timeSec * blinkRate) % 2 === 0;
    const key = `${cursorOn ? 1 : 0}:${alertPulse ? 1 : 0}:${echoText || ''}`;
    if (key === lastStateKey) return;
    lastStateKey = key;

    ctx.fillStyle = '#07140b';
    ctx.fillRect(0, 0, 128, 64);

    if (echoText) {
      ctx.fillStyle = '#8cffaa';
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(echoText, 12, 30);
      if (cursorOn) {
        ctx.fillRect(102, 22, 8, 16);
      }
    } else {
      // Linhas simples de terminal retrô
      ctx.fillStyle = '#4ad973';
      ctx.fillRect(8, 8, 52, 3);
      ctx.fillStyle = '#238240';
      ctx.fillRect(8, 17, 78, 3);
      ctx.fillRect(8, 25, 62, 3);
      ctx.fillRect(8, 33, 88, 3);
      ctx.fillStyle = alertPulse ? '#9effb5' : '#38b55d';
      ctx.fillRect(8, 44, alertPulse ? 34 : 18, 3);

      // Cursor piscando
      if (cursorOn) {
        ctx.fillStyle = alertPulse ? '#c4ffd2' : '#7dff9e';
        ctx.fillRect(alertPulse ? 46 : 30, 42, 7, 7);
      }
    }

    // Scanlines sutis
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let y = 0; y < 64; y += 2) {
      ctx.fillRect(0, y, 128, 1);
    }

    texture.needsUpdate = true;
  }

  update(0);
  return {
    texture,
    update,
    setAlertPulse(on) {
      alertPulse = Boolean(on);
      lastStateKey = '';
    },
    setEchoText(text) {
      echoText = text || null;
      lastStateKey = '';
      update(performance.now() * 0.001);
    },
  };
}

function createLiveTvScreen() {
  const { canvas, ctx } = makeCanvas(64, 48);
  const texture = finalizeTexture(canvas);
  let powered = true;
  let lastOffDrawn = false;

  function drawOff() {
    ctx.fillStyle = '#090c0f';
    ctx.fillRect(0, 0, 64, 48);
    ctx.fillStyle = 'rgba(110, 130, 150, 0.14)';
    ctx.fillRect(6, 6, 18, 2);
    texture.needsUpdate = true;
    lastOffDrawn = true;
  }

  function update(timeSec = 0) {
    if (!powered) {
      if (!lastOffDrawn) drawOff();
      return;
    }
    lastOffDrawn = false;

    ctx.fillStyle = '#0f1419';
    ctx.fillRect(0, 0, 64, 48);

    // Estática/chiado leve retrô
    for (let y = 0; y < 48; y += 2) {
      for (let x = 0; x < 64; x += 4) {
        const n = (Math.random() * 68) | 0;
        const v = 20 + n;
        ctx.fillStyle = `rgb(${v},${v + 5},${v + 10})`;
        ctx.fillRect(x, y, 4, 2);
      }
    }

    // Faixa horizontal de sincronismo subindo devagar
    const barY = Math.floor((timeSec * 14) % 48);
    ctx.fillStyle = 'rgba(130, 165, 190, 0.24)';
    ctx.fillRect(0, barY, 64, 5);

    texture.needsUpdate = true;
  }

  update(0);
  return {
    texture,
    update,
    setPowered(on) {
      powered = Boolean(on);
      if (!powered) drawOff();
      else update(performance.now() * 0.001);
    },
    isPowered: () => powered,
  };
}

function createRfDisplayTexture() {
  const { canvas, ctx } = makeCanvas(64);
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = '#ff9d3b';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 14, 56, 36);

  // Escala de frequência retrô
  ctx.fillStyle = '#ffbe66';
  for (let x = 8; x <= 54; x += 4) {
    const h = x % 8 === 0 ? 12 : 7;
    ctx.fillRect(x, 22, 1, h);
  }
  ctx.fillStyle = '#ff4433';
  ctx.fillRect(30, 18, 2, 28);

  return finalizeTexture(canvas);
}

function createKeyboardTexture() {
  const { canvas, ctx } = makeCanvas(64);
  ctx.fillStyle = '#6f6958';
  ctx.fillRect(0, 0, 64, 64);

  for (let row = 0; row < 4; row++) {
    const y = 6 + row * 13;
    for (let col = 0; col < 10; col++) {
      const x = 4 + col * 5.6;
      ctx.fillStyle = col === 9 || row === 3 ? '#595344' : '#b2aa92';
      ctx.fillRect(Math.floor(x), y, 4, 9);
    }
  }
  // Barra de espaço
  ctx.fillStyle = '#a8a089';
  ctx.fillRect(16, 45, 28, 9);

  return finalizeTexture(canvas);
}

// Marca recursivamente o grupo e todas as peças filhas com deviceId
function tagDeviceHierarchy(group, deviceId, deviceName, highlightColor, focusTarget, focusDistance) {
  group.userData.deviceId = deviceId;
  group.userData.deviceName = deviceName;
  group.userData.highlightColor = new THREE.Color(highlightColor);
  group.userData.focusTarget = focusTarget;
  group.userData.focusDistance = focusDistance;

  group.traverse((child) => {
    child.userData.deviceId = deviceId;
    if (child.isMesh) {
      child.userData.baseEmissive = child.material.emissive
        ? child.material.emissive.clone()
        : new THREE.Color(0x000000);
      child.userData.baseEmissiveIntensity = child.material.emissiveIntensity ?? 0;
    }
  });
}

function makeMat(params = {}) {
  const { roughness, metalness, flatShading, ...lambertParams } = params;
  return new THREE.MeshLambertMaterial(lambertParams);
}

function addBox(parent, w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(getBoxGeo(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

// ---------- Aparelho 1: Terminal CRT bege ----------
export function createTerminalDevice() {
  const group = new THREE.Group();

  const plasticTex = createElectronicsPlasticTexture({
    base: '#9b947c',
    speckDark: '#756e59',
    speckLight: '#b5ae96',
  });
  const ventTex = createElectronicsPlasticTexture({
    base: '#8d8670',
    speckDark: '#69624f',
    speckLight: '#a69f88',
    withVents: true,
    seed: 198410,
  });
  const liveScreen = createLiveTerminalScreen();
  const screenTex = liveScreen.texture;
  const keysTex = createKeyboardTexture();

  const beigeMat = makeMat({ map: plasticTex, color: 0xe6dfd0, roughness: 0.82 });
  const beigeDarkMat = makeMat({ map: ventTex, color: 0xcbc4b3, roughness: 0.86 });
  const bezelInnerMat = makeMat({ color: 0x3b3830, roughness: 0.9 });
  const screenMat = makeMat({
    map: screenTex,
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.1,
    emissive: new THREE.Color(0x1f8a42),
    emissiveMap: screenTex,
    emissiveIntensity: 0.85,
  });
  const keysMat = makeMat({ map: keysTex, color: 0xf0eadc, roughness: 0.78 });

  // Gabinete/base horizontal
  addBox(group, 0.56, 0.11, 0.44, beigeMat, 0, 0.055, -0.06);
  // Detalhe frontal (slot de disquete)
  addBox(group, 0.16, 0.018, 0.015, bezelInnerMat, 0.14, 0.06, 0.162);

  // Monitor CRT (corpo principal + traseira afunilada)
  const crtY = 0.31;
  addBox(group, 0.5, 0.38, 0.32, beigeMat, 0, crtY, -0.08);
  addBox(group, 0.38, 0.28, 0.14, beigeDarkMat, 0, crtY, -0.29);

  // Moldura recuada (4 bordas em volta da tela)
  const frameZ = 0.085;
  addBox(group, 0.46, 0.045, 0.03, beigeDarkMat, 0, crtY + 0.15, frameZ); // topo
  addBox(group, 0.46, 0.05, 0.03, beigeDarkMat, 0, crtY - 0.145, frameZ); // base
  addBox(group, 0.045, 0.26, 0.03, beigeDarkMat, -0.207, crtY + 0.005, frameZ); // esq
  addBox(group, 0.045, 0.26, 0.03, beigeDarkMat, 0.207, crtY + 0.005, frameZ); // dir

  // Tela escura recuada com brilho verde sutil
  addBox(group, 0.37, 0.25, 0.016, screenMat, 0, crtY + 0.005, 0.072);

  // Teclado inclinado com bloco de teclas (alinhado com base em y = 0)
  const kbGroup = new THREE.Group();
  kbGroup.position.set(0, 0.037, 0.24);
  kbGroup.rotation.x = 0.18;
  addBox(kbGroup, 0.52, 0.038, 0.2, beigeMat, 0, 0, 0);
  addBox(kbGroup, 0.45, 0.018, 0.145, keysMat, 0, 0.025, 0.004);
  group.add(kbGroup);

  tagDeviceHierarchy(
    group,
    'terminal',
    'Terminal',
    0x45c466,
    new THREE.Vector3(0, 0.29, 0.06),
    0.92
  );
  group.userData.updateScreen = liveScreen.update;
  group.userData.setAlertPulse = liveScreen.setAlertPulse;
  group.userData.setEchoText = liveScreen.setEchoText;
  return group;
}


// ---------- Aparelho 2: TV de tubo em madeira escura ----------
export function createTvDevice() {
  const group = new THREE.Group();

  const woodTex = createWoodTexture({
    size: 64,
    base: '#4a2f1e',
    grainDark: '#2f1b10',
    grainLight: '#634029',
    seed: 198420,
  });
  const ventTex = createVentGrilleTexture({ bg: '#2c241d' });
  const liveScreen = createLiveTvScreen();
  const screenTex = liveScreen.texture;

  const woodMat = makeMat({ map: woodTex, color: 0xe8d8c8, roughness: 0.85 });
  const darkTrimMat = makeMat({ color: 0x26221f, roughness: 0.72, metalness: 0.15 });
  const speakerMat = makeMat({ map: ventTex, color: 0xc2b6a8, roughness: 0.9 });
  const screenMat = makeMat({
    map: screenTex,
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.18,
    emissive: new THREE.Color(0x3a566b),
    emissiveMap: screenTex,
    emissiveIntensity: 0.78,
  });
  const knobMat = makeMat({ color: 0x5c534a, roughness: 0.55, metalness: 0.35 });
  const metalMat = makeMat({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.75 });

  // Carcaça principal de madeira
  const bodyY = 0.26;
  addBox(group, 0.68, 0.48, 0.42, woodMat, 0, bodyY, 0);
  // Traseira menor (estilo CRT)
  addBox(group, 0.5, 0.34, 0.14, darkTrimMat, 0, bodyY - 0.02, -0.25);

  // Pezinhos baixos
  addBox(group, 0.07, 0.025, 0.07, darkTrimMat, -0.26, 0.0125, 0.14);
  addBox(group, 0.07, 0.025, 0.07, darkTrimMat, 0.26, 0.0125, 0.14);
  addBox(group, 0.07, 0.025, 0.07, darkTrimMat, -0.26, 0.0125, -0.14);
  addBox(group, 0.07, 0.025, 0.07, darkTrimMat, 0.26, 0.0125, -0.14);

  // Moldura frontal escura em volta da tela recuada
  const fz = 0.215;
  addBox(group, 0.46, 0.036, 0.03, darkTrimMat, -0.07, bodyY + 0.175, fz); // topo
  addBox(group, 0.46, 0.036, 0.03, darkTrimMat, -0.07, bodyY - 0.175, fz); // base
  addBox(group, 0.036, 0.32, 0.03, darkTrimMat, -0.282, bodyY, fz); // esq
  addBox(group, 0.036, 0.32, 0.03, darkTrimMat, 0.142, bodyY, fz); // dir

  // Tela de tubo levemente recuada
  addBox(group, 0.39, 0.32, 0.016, screenMat, -0.07, bodyY, 0.204);

  // Painel lateral de controles + grade de alto-falante
  addBox(group, 0.13, 0.39, 0.024, darkTrimMat, 0.23, bodyY, 0.208);
  addBox(group, 0.105, 0.16, 0.012, speakerMat, 0.23, bodyY - 0.095, 0.22);

  // 2 botões giratórios de sintonia (cilindros low-poly)
  const knobGeo = new THREE.CylinderGeometry(0.032, 0.035, 0.028, 8);
  const knobTop = new THREE.Mesh(knobGeo, knobMat);
  knobTop.rotation.x = Math.PI / 2;
  knobTop.position.set(0.23, bodyY + 0.115, 0.228);
  group.add(knobTop);

  const knobBottom = new THREE.Mesh(knobGeo, knobMat);
  knobBottom.rotation.x = Math.PI / 2;
  knobBottom.position.set(0.23, bodyY + 0.035, 0.228);
  group.add(knobBottom);

  // Antena de vareta em "V" no topo
  const antBaseGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.028, 8);
  const antBase = new THREE.Mesh(antBaseGeo, darkTrimMat);
  antBase.position.set(0, 0.514, -0.04);
  group.add(antBase);

  const rodGeo = new THREE.CylinderGeometry(0.005, 0.007, 0.38, 6);
  const rodLeft = new THREE.Mesh(rodGeo, metalMat);
  rodLeft.position.set(-0.11, 0.67, -0.04);
  rodLeft.rotation.z = 0.52;
  group.add(rodLeft);

  const rodRight = new THREE.Mesh(rodGeo, metalMat);
  rodRight.position.set(0.11, 0.67, -0.04);
  rodRight.rotation.z = -0.52;
  group.add(rodRight);

  // Botão físico discreto de ligar/desligar TV na lateral do painel
  const powerBtnMat = makeMat({
    color: 0xcc3a2e,
    emissive: new THREE.Color(0x991e14),
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  const powerBtn = addBox(group, 0.03, 0.022, 0.022, powerBtnMat, 0.23, bodyY - 0.005, 0.228);

  tagDeviceHierarchy(
    group,
    'tv',
    'TV',
    0xffa63d,
    new THREE.Vector3(-0.04, 0.27, 0.18),
    1.0
  );
  powerBtn.userData.tvPowerButton = true;
  group.userData.updateScreen = liveScreen.update;
  group.userData.isPowered = liveScreen.isPowered;
  group.userData.setPowered = (on) => {
    liveScreen.setPowered(on);
    screenMat.emissiveIntensity = on ? 0.78 : 0.08;
    screenMat.userData = screenMat.userData || {};
    powerBtnMat.emissiveIntensity = on ? 0.75 : 0.08;
    // Atualiza baseEmissiveIntensity para o destaque do Raycaster respeitar o estado desligado
    group.traverse((child) => {
      if (!child.isMesh) return;
      if (child.material === screenMat) {
        child.userData.baseEmissiveIntensity = on ? 0.78 : 0.08;
      } else if (child.material === powerBtnMat) {
        child.userData.baseEmissiveIntensity = on ? 0.75 : 0.08;
      }
    });
  };
  return group;
}


// ---------- Aparelho 3: RF-Deck metálico baixo ----------
export function createRfDeckDevice() {
  const group = new THREE.Group();

  const ventTex = createVentGrilleTexture({ bg: '#383f45' });
  const displayTex = createRfDisplayTexture();

  const metalBodyMat = makeMat({
    color: 0x3b434b,
    roughness: 0.62,
    metalness: 0.55,
  });
  const frontPanelMat = makeMat({
    color: 0x262c32,
    roughness: 0.55,
    metalness: 0.5,
  });
  const topVentMat = makeMat({
    map: ventTex,
    color: 0xc2cbd1,
    roughness: 0.72,
    metalness: 0.45,
  });
  const displayMat = makeMat({
    map: displayTex,
    color: 0xffffff,
    roughness: 0.35,
    emissive: new THREE.Color(0xc46d1d),
    emissiveMap: displayTex,
    emissiveIntensity: 0.75,
  });
  const ledMat = makeMat({
    color: 0xff3b2f,
    emissive: new THREE.Color(0xff2e1f),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const knobMat = makeMat({ color: 0x858d94, roughness: 0.42, metalness: 0.65 });

  // Chassi metálico baixo
  addBox(group, 0.62, 0.19, 0.38, metalBodyMat, 0, 0.11, 0);
  // Painel frontal
  addBox(group, 0.58, 0.15, 0.02, frontPanelMat, 0, 0.11, 0.19);
  // Grade de ventilação superior
  addBox(group, 0.46, 0.008, 0.2, topVentMat, 0, 0.207, -0.02);

  // Pezinhos
  addBox(group, 0.055, 0.02, 0.055, frontPanelMat, -0.25, 0.01, 0.13);
  addBox(group, 0.055, 0.02, 0.055, frontPanelMat, 0.25, 0.01, 0.13);
  addBox(group, 0.055, 0.02, 0.055, frontPanelMat, -0.25, 0.01, -0.13);
  addBox(group, 0.055, 0.02, 0.055, frontPanelMat, 0.25, 0.01, -0.13);

  // Visor retangular iluminado
  addBox(group, 0.26, 0.075, 0.014, displayMat, -0.12, 0.125, 0.2);

  // LED indicador vermelho/âmbar (com piscada sutil)
  const rfLed = addBox(group, 0.022, 0.022, 0.016, ledMat, -0.24, 0.068, 0.204);

  // Knobs cilíndricos
  const knobGeo = getCylinderGeo(0.024, 0.026, 0.032, 8);
  const knobPositions = [0.08, 0.16, 0.24];
  for (const kx of knobPositions) {
    const knob = new THREE.Mesh(knobGeo, knobMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 0.115, 0.208);
    group.add(knob);
  }

  tagDeviceHierarchy(
    group,
    'rf-deck',
    'RF-Deck',
    0x4db8ff,
    new THREE.Vector3(0, 0.12, 0.16),
    0.85
  );
  group.userData.leds = [
    { mesh: rfLed, speed: 2.2, phase: 0.4, baseIntensity: 1.4, minFactor: 0.25 },
  ];
  return group;
}


// ---------- Aparelho 4: Osciloscópio (scope) ----------
function createLiveScopeScreen() {
  const { canvas, ctx } = makeCanvas(64, 48);
  const texture = finalizeTexture(canvas);

  function update(timeSec = 0) {
    ctx.fillStyle = '#04140c';
    ctx.fillRect(0, 0, 64, 48);

    // Grade sutil do tubo CRT
    ctx.strokeStyle = '#0f3d23';
    ctx.lineWidth = 1;
    for (let x = 8; x < 64; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, 2);
      ctx.lineTo(x, 46);
      ctx.stroke();
    }
    for (let y = 8; y < 48; y += 8) {
      ctx.beginPath();
      ctx.moveTo(2, y);
      ctx.lineTo(62, y);
      ctx.stroke();
    }

    // Linha de onda senoidal verde animada
    const phase = timeSec * 4.2;
    ctx.strokeStyle = '#52ff8b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 2; x <= 62; x += 2) {
      const y = 24 - Math.sin(x * 0.22 + phase) * 12;
      if (x === 2) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    texture.needsUpdate = true;
  }

  update(0);
  return { texture, update };
}

export function createScopeDevice() {
  const group = new THREE.Group();

  const bodyTex = createElectronicsPlasticTexture({
    base: '#7a8084',
    speckDark: '#5b6166',
    speckLight: '#969da2',
    seed: 198430,
  });
  const ventTex = createVentGrilleTexture({ bg: '#62686d' });
  const liveScreen = createLiveScopeScreen();
  const screenTex = liveScreen.texture;

  const bodyMat = makeMat({ map: bodyTex, color: 0xe6ebee, roughness: 0.72, metalness: 0.32 });
  const bezelMat = makeMat({ color: 0x2a2f33, roughness: 0.85, metalness: 0.2 });
  const ventMat = makeMat({ map: ventTex, color: 0xd0d6da, roughness: 0.8, metalness: 0.3 });
  const screenMat = makeMat({
    map: screenTex,
    color: 0xffffff,
    roughness: 0.3,
    emissive: new THREE.Color(0x28c765),
    emissiveMap: screenTex,
    emissiveIntensity: 0.9,
  });
  const knobMat = makeMat({ color: 0x3b4147, roughness: 0.55, metalness: 0.4 });
  const knobCapMat = makeMat({ color: 0xb6bec4, roughness: 0.45, metalness: 0.5 });

  // Gabinete metálico cinza
  addBox(group, 0.42, 0.26, 0.38, bodyMat, 0, 0.145, 0);
  // Pezinhos
  addBox(group, 0.05, 0.015, 0.05, bezelMat, -0.16, 0.0075, 0.13);
  addBox(group, 0.05, 0.015, 0.05, bezelMat, 0.16, 0.0075, 0.13);
  addBox(group, 0.05, 0.015, 0.05, bezelMat, -0.16, 0.0075, -0.13);
  addBox(group, 0.05, 0.015, 0.05, bezelMat, 0.16, 0.0075, -0.13);

  // Grade lateral/superior
  addBox(group, 0.28, 0.008, 0.2, ventMat, 0, 0.278, -0.02);

  // Moldura frontal escura
  addBox(group, 0.4, 0.24, 0.018, bezelMat, 0, 0.145, 0.192);

  // Tela CRT verde pequena à esquerda (recuada com aro)
  addBox(group, 0.19, 0.16, 0.012, screenMat, -0.085, 0.15, 0.203);
  // Aro da tela
  addBox(group, 0.21, 0.014, 0.018, bezelMat, -0.085, 0.232, 0.206);
  addBox(group, 0.21, 0.014, 0.018, bezelMat, -0.085, 0.068, 0.206);
  addBox(group, 0.014, 0.17, 0.018, bezelMat, -0.184, 0.15, 0.206);
  addBox(group, 0.014, 0.17, 0.018, bezelMat, 0.014, 0.15, 0.206);

  // Fileira de knobs cilíndricos ao lado direito
  const knobGeo = getCylinderGeo(0.018, 0.02, 0.026, 8);
  const smallKnobGeo = getCylinderGeo(0.011, 0.013, 0.022, 8);
  const cols = [0.065, 0.135];
  const rows = [0.205, 0.145, 0.088];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < cols.length; c++) {
      const geo = r === 2 ? smallKnobGeo : knobGeo;
      const mat = (r + c) % 2 === 0 ? knobMat : knobCapMat;
      const knob = new THREE.Mesh(geo, mat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(cols[c], rows[r], 0.212);
      group.add(knob);
    }
  }

  // Alça simples no topo
  addBox(group, 0.18, 0.014, 0.022, bezelMat, 0, 0.295, 0.08);

  tagDeviceHierarchy(
    group,
    'scope',
    'Osciloscópio',
    0x45e084,
    new THREE.Vector3(-0.02, 0.15, 0.18),
    0.72
  );
  group.userData.updateScreen = liveScreen.update;
  return group;
}


// ---------- Aparelho 5: Transmissor (tx-deck) ----------
function createVuMeterTexture() {
  const { canvas, ctx } = makeCanvas(64);
  ctx.fillStyle = '#f2deb3';
  ctx.fillRect(0, 0, 64, 64);

  // Borda interna escura
  ctx.strokeStyle = '#3b2b18';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 10, 60, 44);

  // Arco da escala VU (preto + zona vermelha)
  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(32, 54, 28, Math.PI * 1.18, Math.PI * 1.62);
  ctx.stroke();

  ctx.strokeStyle = '#c92a22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(32, 54, 28, Math.PI * 1.62, Math.PI * 1.82);
  ctx.stroke();

  // Ponteiro
  ctx.strokeStyle = '#1b140d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 52);
  ctx.lineTo(44, 24);
  ctx.stroke();

  return finalizeTexture(canvas);
}

export function createTxDeckDevice() {
  const group = new THREE.Group();

  const ventTex = createVentGrilleTexture({ bg: '#3e444a' });
  const vuTex = createVuMeterTexture();

  const bodyMat = makeMat({ color: 0x454d54, roughness: 0.6, metalness: 0.52 });
  const frontMat = makeMat({ color: 0x2a3036, roughness: 0.52, metalness: 0.48 });
  const ventMat = makeMat({ map: ventTex, color: 0xc8d0d6, roughness: 0.72, metalness: 0.4 });
  const vuMat = makeMat({
    map: vuTex,
    color: 0xffffff,
    roughness: 0.35,
    emissive: new THREE.Color(0xffb554),
    emissiveMap: vuTex,
    emissiveIntensity: 0.65,
  });
  const redLedMat = makeMat({
    color: 0xff3b2f,
    emissive: new THREE.Color(0xff2a1d),
    emissiveIntensity: 1.4,
  });
  const amberLedMat = makeMat({
    color: 0xffb336,
    emissive: new THREE.Color(0xff9914),
    emissiveIntensity: 1.25,
  });
  const knobMat = makeMat({ color: 0x9aa2a8, roughness: 0.4, metalness: 0.68 });

  // Chassi alinhado ao rf-deck (um pouco mais compacto para ficar bonito empilhado)
  addBox(group, 0.6, 0.17, 0.36, bodyMat, 0, 0.1, 0);
  addBox(group, 0.56, 0.135, 0.02, frontMat, 0, 0.1, 0.18);
  addBox(group, 0.42, 0.008, 0.18, ventMat, 0, 0.188, -0.02);

  // Pezinhos baixos para apoiar exatamente sobre o rf-deck
  addBox(group, 0.05, 0.015, 0.05, frontMat, -0.24, 0.0075, 0.12);
  addBox(group, 0.05, 0.015, 0.05, frontMat, 0.24, 0.0075, 0.12);
  addBox(group, 0.05, 0.015, 0.05, frontMat, -0.24, 0.0075, -0.12);
  addBox(group, 0.05, 0.015, 0.05, frontMat, 0.24, 0.0075, -0.12);

  // Visor VU retangular âmbar/branco
  addBox(group, 0.19, 0.082, 0.014, vuMat, -0.145, 0.108, 0.19);

  // LEDs indicadores (com piscada sutil fora de fase)
  const txRedLed = addBox(group, 0.02, 0.02, 0.014, redLedMat, -0.015, 0.132, 0.192);
  const txAmberLed = addBox(group, 0.02, 0.02, 0.014, amberLedMat, -0.015, 0.09, 0.192);

  // Chave alavanca simples
  addBox(group, 0.014, 0.04, 0.028, knobMat, 0.045, 0.105, 0.198, -0.35, 0, 0);

  // Knobs cilíndricos de ajuste
  const knobGeo = getCylinderGeo(0.025, 0.028, 0.032, 8);
  const knobA = new THREE.Mesh(knobGeo, knobMat);
  knobA.rotation.x = Math.PI / 2;
  knobA.position.set(0.135, 0.105, 0.198);
  group.add(knobA);

  const knobB = new THREE.Mesh(knobGeo, knobMat);
  knobB.rotation.x = Math.PI / 2;
  knobB.position.set(0.225, 0.105, 0.198);
  group.add(knobB);

  tagDeviceHierarchy(
    group,
    'tx-deck',
    'Transmissor',
    0xff9e3d,
    new THREE.Vector3(0, 0.1, 0.16),
    0.82
  );
  group.userData.leds = [
    { mesh: txRedLed, speed: 3.1, phase: 0.0, baseIntensity: 1.4, minFactor: 0.2 },
    { mesh: txAmberLed, speed: 1.7, phase: 1.9, baseIntensity: 1.25, minFactor: 0.3 },
  ];
  return group;
}


// ---------- Aparelho 6: Deck Cassete K7 (k7-deck) ----------
function createLiveCassetteWindow() {
  const { canvas, ctx } = makeCanvas(64, 64);
  const texture = finalizeTexture(canvas);
  let lastAngleStep = -1;

  function draw(angle = 0) {
    ctx.fillStyle = '#181614';
    ctx.fillRect(0, 0, 64, 64);

    // Corpo interno da fita
    ctx.fillStyle = '#332f2b';
    ctx.fillRect(4, 8, 56, 48);

    // Etiqueta creme retrô
    ctx.fillStyle = '#c9be9e';
    ctx.fillRect(8, 12, 48, 16);
    ctx.fillStyle = '#b8422b';
    ctx.fillRect(8, 24, 48, 4);

    // 2 carretéis com dentes girando quando tocando
    for (const cx of [22, 42]) {
      ctx.fillStyle = '#12100e';
      ctx.beginPath();
      ctx.arc(cx, 40, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d9d2c2';
      ctx.beginPath();
      ctx.arc(cx, 40, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b1815';
      for (let s = 0; s < 3; s++) {
        const a = angle + (s * Math.PI * 2) / 3;
        const sx = Math.round(cx + Math.cos(a) * 3.5);
        const sy = Math.round(40 + Math.sin(a) * 3.5);
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
      ctx.beginPath();
      ctx.arc(cx, 40, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    texture.needsUpdate = true;
  }

  draw(0);

  return {
    texture,
    update(timeSec = 0, playing = false) {
      if (!playing && lastAngleStep !== -1) return;
      const angle = playing ? timeSec * 4.2 : 0;
      const step = playing ? Math.floor(angle * 4) : 0;
      if (step === lastAngleStep) return;
      lastAngleStep = step;
      draw(angle);
    },
  };
}

export function createK7DeckDevice() {
  const group = new THREE.Group();

  const bodyTex = createElectronicsPlasticTexture({
    base: '#3a3a3d',
    speckDark: '#262629',
    speckLight: '#505055',
    seed: 198440,
  });
  const liveWin = createLiveCassetteWindow();
  const winTex = liveWin.texture;

  const bodyMat = makeMat({ map: bodyTex, color: 0xdedee2, roughness: 0.7, metalness: 0.35 });
  const trimMat = makeMat({ color: 0x202024, roughness: 0.6, metalness: 0.45 });
  const windowMat = makeMat({
    map: winTex,
    color: 0xffffff,
    roughness: 0.32,
    emissive: new THREE.Color(0x28241c),
    emissiveIntensity: 0.25,
  });
  const btnMat = makeMat({ color: 0x9b9ba0, roughness: 0.5, metalness: 0.4 });
  const recBtnMat = makeMat({ color: 0xb8382c, roughness: 0.48, metalness: 0.2 });

  // Deck horizontal compacto
  addBox(group, 0.46, 0.13, 0.26, bodyMat, 0, 0.075, 0);
  // Pezinhos
  addBox(group, 0.045, 0.01, 0.045, trimMat, -0.18, 0.005, 0.09);
  addBox(group, 0.045, 0.01, 0.045, trimMat, 0.18, 0.005, 0.09);
  addBox(group, 0.045, 0.01, 0.045, trimMat, -0.18, 0.005, -0.09);
  addBox(group, 0.045, 0.01, 0.045, trimMat, 0.18, 0.005, -0.09);

  // Painel frontal escuro
  addBox(group, 0.43, 0.108, 0.016, trimMat, 0, 0.076, 0.13);

  // Compartimento da fita K7 (mostrando os 2 carretéis)
  addBox(group, 0.18, 0.082, 0.014, windowMat, -0.1, 0.078, 0.138);

  // Botões mecânicos retangulares na frente
  const btnColors = [recBtnMat, btnMat, btnMat, btnMat, btnMat];
  for (let i = 0; i < 5; i++) {
    addBox(group, 0.026, 0.032, 0.022, btnColors[i], 0.035 + i * 0.034, 0.056, 0.144);
  }
  // Pequeno contador de fita
  addBox(group, 0.06, 0.018, 0.01, makeMat({ color: 0x101010 }), 0.075, 0.1, 0.138);

  tagDeviceHierarchy(
    group,
    'k7-deck',
    'Deck K7',
    0xf2c14e,
    new THREE.Vector3(-0.02, 0.08, 0.12),
    0.66
  );
  group.userData.updateReels = liveWin.update;
  return group;
}


// Pilha interativa de 3 fitas K7 na mesa (deviceId: 'k7-tape', tapeIndex: 0..2)
export function createCassetteStack() {
  const group = new THREE.Group();
  const colors = [0xb8a98a, 0x3b4d5c, 0x8a3a2f];
  const defaultNames = ['Fita A (01)', 'Fita B (02)', 'Fita C (03)'];
  const tapes = [];

  for (let i = 0; i < 3; i++) {
    const tapeMat = makeMat({ color: colors[i], roughness: 0.72, metalness: 0.1 });
    const labelMat = makeMat({ color: 0xe6dec8, roughness: 0.8 });
    const y = 0.01 + i * 0.022;
    const rotY = (i - 1) * 0.14;
    const tape = new THREE.Group();
    tape.position.set(i === 1 ? 0.008 : 0, y, i === 2 ? -0.005 : 0);
    tape.rotation.y = rotY;
    addBox(tape, 0.13, 0.02, 0.082, tapeMat, 0, 0, 0);
    addBox(tape, 0.1, 0.004, 0.048, labelMat, 0, 0.011, 0);

    tagDeviceHierarchy(
      tape,
      'k7-tape',
      defaultNames[i],
      0xffd27a,
      new THREE.Vector3(0, 0.01, 0),
      0.55
    );
    tape.userData.tapeIndex = i;
    tape.traverse((child) => {
      child.userData.tapeIndex = i;
    });

    group.add(tape);
    tapes.push(tape);
  }

  group.userData.tapes = tapes;
  return group;
}


// ---------- Aparelho 7: Modem ----------
export function createModemDevice() {
  const group = new THREE.Group();

  const bodyTex = createElectronicsPlasticTexture({
    base: '#8a8576',
    speckDark: '#696457',
    speckLight: '#a6a08f',
    seed: 198450,
  });

  const bodyMat = makeMat({ map: bodyTex, color: 0xe8e2d5, roughness: 0.8, metalness: 0.12 });
  const frontMat = makeMat({ color: 0x262420, roughness: 0.72 });

  // Caixa baixa e discreta
  addBox(group, 0.28, 0.055, 0.2, bodyMat, 0, 0.0275, 0);
  // Painel frontal escuro
  addBox(group, 0.24, 0.036, 0.014, frontMat, 0, 0.028, 0.102);

  // 4 pequenos LEDs emissivos (vermelho/verde) com ritmos distintos
  const ledSpecs = [
    { x: -0.07, color: 0x45ff6b, emissive: 0x26e04b, speed: 0, phase: 0 }, // PWR fixo
    { x: -0.035, color: 0x45ff6b, emissive: 0x26e04b, speed: 5.5, phase: 0.2 }, // RX
    { x: 0.0, color: 0xff3b2f, emissive: 0xff2214, speed: 3.4, phase: 1.5 }, // TX
    { x: 0.035, color: 0x45ff6b, emissive: 0x26e04b, speed: 1.9, phase: 2.7 }, // CD
  ];
  const leds = [];
  for (const spec of ledSpecs) {
    const ledMat = makeMat({
      color: spec.color,
      emissive: new THREE.Color(spec.emissive),
      emissiveIntensity: 1.4,
      roughness: 0.3,
    });
    const mesh = addBox(group, 0.016, 0.014, 0.012, ledMat, spec.x, 0.028, 0.11);
    if (spec.speed > 0) {
      leds.push({ mesh, speed: spec.speed, phase: spec.phase, baseIntensity: 1.4, minFactor: 0.18 });
    }
  }

  tagDeviceHierarchy(
    group,
    'modem',
    'Modem',
    0x5ee079,
    new THREE.Vector3(0, 0.04, 0.08),
    0.58
  );
  group.userData.leds = leds;
  return group;
}


// ---------- Aparelho 8: Rádio de mesa retrô ----------
function createRadioDialTexture() {
  const { canvas, ctx } = makeCanvas(64);
  ctx.fillStyle = '#24180b';
  ctx.fillRect(0, 0, 64, 64);

  // Fundo âmbar iluminado
  ctx.fillStyle = '#c47b24';
  ctx.fillRect(2, 16, 60, 32);

  // Marcas de sintonia
  ctx.fillStyle = '#2b1b0a';
  for (let x = 6; x <= 58; x += 4) {
    const h = x % 8 === 0 ? 12 : 7;
    ctx.fillRect(x, 22, 1, h);
  }

  // Ponteiro vermelho de estação
  ctx.fillStyle = '#d92b1e';
  ctx.fillRect(36, 16, 2, 32);

  return finalizeTexture(canvas);
}

export function createRadioDevice() {
  const group = new THREE.Group();

  const woodTex = createWoodTexture({
    size: 64,
    base: '#614129',
    grainDark: '#3f2716',
    grainLight: '#7a5436',
    seed: 198460,
  });
  const speakerTex = createVentGrilleTexture({ bg: '#2f2820' });
  const dialTex = createRadioDialTexture();

  const woodMat = makeMat({ map: woodTex, color: 0xe6d6c3, roughness: 0.84 });
  const trimMat = makeMat({ color: 0x26211c, roughness: 0.72, metalness: 0.2 });
  const speakerMat = makeMat({ map: speakerTex, color: 0xd0c2ae, roughness: 0.9 });
  const dialMat = makeMat({
    map: dialTex,
    color: 0xffffff,
    roughness: 0.3,
    emissive: new THREE.Color(0xff9f38),
    emissiveMap: dialTex,
    emissiveIntensity: 0.8,
  });
  const metalMat = makeMat({ color: 0xa2a8ae, roughness: 0.35, metalness: 0.75 });

  // Gabinete retrô
  addBox(group, 0.42, 0.21, 0.19, woodMat, 0, 0.115, 0);
  // Pezinhos
  addBox(group, 0.045, 0.01, 0.045, trimMat, -0.16, 0.005, 0.06);
  addBox(group, 0.045, 0.01, 0.045, trimMat, 0.16, 0.005, 0.06);
  addBox(group, 0.045, 0.01, 0.045, trimMat, -0.16, 0.005, -0.06);
  addBox(group, 0.045, 0.01, 0.045, trimMat, 0.16, 0.005, -0.06);

  // Moldura frontal escura
  addBox(group, 0.38, 0.17, 0.014, trimMat, 0, 0.115, 0.095);

  // Dial horizontal âmbar iluminado
  addBox(group, 0.22, 0.06, 0.012, dialMat, 0.06, 0.15, 0.104);

  // Grade de alto-falante à esquerda
  addBox(group, 0.125, 0.13, 0.012, speakerMat, -0.115, 0.115, 0.104);

  // 2 botões giratórios abaixo do dial
  const knobGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.022, 8);
  const volKnob = new THREE.Mesh(knobGeo, metalMat);
  volKnob.rotation.x = Math.PI / 2;
  volKnob.position.set(0.01, 0.072, 0.112);
  group.add(volKnob);

  const tuneKnob = new THREE.Mesh(knobGeo, metalMat);
  tuneKnob.rotation.x = Math.PI / 2;
  tuneKnob.position.set(0.11, 0.072, 0.112);
  group.add(tuneKnob);

  // Antena telescópica curta
  const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.02, 6), trimMat);
  antBase.position.set(0.14, 0.23, -0.05);
  group.add(antBase);

  const antRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.24, 6), metalMat);
  antRod.position.set(0.16, 0.34, -0.06);
  antRod.rotation.z = -0.18;
  group.add(antRod);

  tagDeviceHierarchy(
    group,
    'radio',
    'Rádio',
    0xffaa44,
    new THREE.Vector3(0, 0.12, 0.09),
    0.72
  );
  return group;
}


// ---------- Luminária de mesa simples com PointLight quente ----------
export function createDeskLamp() {
  const group = new THREE.Group();

  const metalMat = makeMat({ color: 0x2c302e, roughness: 0.55, metalness: 0.6 });
  const shadeMat = makeMat({ color: 0x3b4d3e, roughness: 0.68, metalness: 0.35 });
  const bulbMat = makeMat({
    color: 0xffe6b3,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.032, 8), metalMat);
  base.position.set(0, 0.016, 0);
  group.add(base);

  // Haste articulada simples
  const lowerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.34, 6), metalMat);
  lowerArm.position.set(0.02, 0.18, -0.02);
  lowerArm.rotation.z = -0.18;
  group.add(lowerArm);

  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.28, 6), metalMat);
  upperArm.position.set(-0.07, 0.39, 0.04);
  upperArm.rotation.z = 0.78;
  upperArm.rotation.x = 0.28;
  group.add(upperArm);

  // Cúpula da luminária
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.12, 0.11, 8), shadeMat);
  shade.position.set(-0.18, 0.44, 0.09);
  shade.rotation.z = 0.52;
  shade.rotation.x = 0.22;
  group.add(shade);

  // Lâmpada quente
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.055), bulbMat);
  bulb.position.set(-0.2, 0.4, 0.1);
  group.add(bulb);

  // PointLight quente focada na bancada
  const lampLight = new THREE.PointLight(0xffb463, 6.5, 6.5, 1.8);
  lampLight.position.set(-0.22, 0.37, 0.12);
  group.add(lampLight);

  group.userData.lampLight = lampLight;
  group.userData.bulbMat = bulbMat;
  return group;
}


// ---------- Bancada técnica robusta em dois níveis ----------
export function createWorkbench({
  width = 4.6,
  depth = 1.24,
  height = 0.85,
  topThickness = 0.09,
  shelfY = 1.48,
  shelfDepth = 0.62,
  shelfThickness = 0.055,
  x = 0,
  z = -2.33,
} = {}) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const woodTex = createWoodTexture({
    size: 64,
    base: '#5c3f28',
    grainDark: '#3d2717',
    grainLight: '#765235',
    repeatX: 4,
    repeatY: 1,
    seed: 198470,
  });
  const shelfTex = createWoodTexture({
    size: 64,
    base: '#543924',
    grainDark: '#362214',
    grainLight: '#6b4a30',
    repeatX: 4,
    repeatY: 1,
    seed: 198471,
  });

  const topMat = makeMat({ map: woodTex, color: 0xf0e4d5, roughness: 0.88 });
  const shelfMat = makeMat({ map: shelfTex, color: 0xe8d9c8, roughness: 0.88 });
  const frameMat = makeMat({ color: 0x26292c, roughness: 0.62, metalness: 0.55 });
  const drawerBodyMat = makeMat({ color: 0x3b2c20, roughness: 0.86 });
  const drawerFrontMat = makeMat({ color: 0x4d3828, roughness: 0.82 });
  const handleMat = makeMat({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.72 });

  // Tampo principal reforçado + borda metálica frontal/lateral
  addBox(group, width, topThickness, depth, topMat, 0, height - topThickness / 2, 0);
  addBox(group, width + 0.02, 0.045, depth + 0.02, frameMat, 0, height - topThickness - 0.02, 0);

  // Pernas técnicas grossas em aço escuro
  const legW = 0.11;
  const legH = height - topThickness;
  const lx = width / 2 - legW / 2 - 0.06;
  const lz = depth / 2 - legW / 2 - 0.06;

  addBox(group, legW, legH, legW, frameMat, -lx, legH / 2, -lz);
  addBox(group, legW, legH, legW, frameMat, -lx, legH / 2, lz);
  addBox(group, legW, legH, legW, frameMat, lx, legH / 2, -lz);
  addBox(group, legW, legH, legW, frameMat, lx, legH / 2, lz);

  // Travessas de reforço (esquerda, traseira inferior)
  addBox(group, 0.06, 0.06, depth - 0.24, frameMat, -lx, 0.18, 0);
  addBox(group, width - 0.24, 0.06, 0.06, frameMat, 0, 0.18, -lz);

  // Gaveteiro robusto no lado direito embaixo do tampo
  const cabW = 0.76;
  const cabH = legH - 0.08;
  const cabD = depth - 0.18;
  const cabX = width / 2 - cabW / 2 - 0.18;
  addBox(group, cabW, cabH, cabD, drawerBodyMat, cabX, cabH / 2 + 0.02, 0.02);

  // 3 frentes de gaveta com puxadores metálicos
  const drawerCount = 3;
  const dH = (cabH - 0.1) / drawerCount;
  for (let i = 0; i < drawerCount; i++) {
    const dy = 0.08 + dH * i + dH / 2;
    addBox(group, cabW - 0.06, dH - 0.03, 0.025, drawerFrontMat, cabX, dy, cabD / 2 + 0.03);
    addBox(group, 0.16, 0.022, 0.03, handleMat, cabX, dy, cabD / 2 + 0.052);
  }

  // Prateleira elevada / rack traseiro
  const shelfLocalZ = -depth / 2 + shelfDepth / 2;
  const postH = shelfY - height;
  const postY = height + postH / 2;
  const postXPositions = [-width / 2 + 0.08, -0.02, width / 2 - 0.08];

  for (const px of postXPositions) {
    // Coluna traseira e suporte frontal curto
    addBox(group, 0.06, postH, 0.06, frameMat, px, postY, -depth / 2 + 0.05);
    addBox(group, 0.05, 0.05, shelfDepth - 0.06, frameMat, px, shelfY - shelfThickness - 0.025, shelfLocalZ);
  }

  // Tampo da prateleira elevada
  addBox(group, width, shelfThickness, shelfDepth, shelfMat, 0, shelfY - shelfThickness / 2, shelfLocalZ);
  // Batente traseiro discreto do rack
  addBox(group, width, 0.06, 0.03, frameMat, 0, shelfY + 0.03, -depth / 2 + 0.02);

  group.userData.shelfWorldZ = z + shelfLocalZ;
  group.userData.shelfTopY = shelfY;
  return group;
}


// ---------- Cadeira giratória retrô anos 80 ----------
export function createRetroChair() {
  const group = new THREE.Group();

  const metalMat = makeMat({ color: 0x2a2d30, roughness: 0.55, metalness: 0.6 });
  const fabricTex = createElectronicsPlasticTexture({
    base: '#4f3a2e',
    speckDark: '#38271e',
    speckLight: '#664c3d',
    seed: 198480,
  });
  const fabricMat = makeMat({ map: fabricTex, color: 0xe6dcd0, roughness: 0.94 });

  // Base estrela de 5 pontas + rodízios simples
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = angle;
    addBox(arm, 0.05, 0.035, 0.3, metalMat, 0, 0.075, 0.14);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.032, 6), metalMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.028, 0.27);
    arm.add(wheel);
    group.add(arm);
  }

  // Pistão central
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.38, 8), metalMat);
  stem.position.set(0, 0.27, 0);
  group.add(stem);

  // Assento acolchoado
  addBox(group, 0.46, 0.085, 0.44, fabricMat, 0, 0.49, 0);

  // Suporte do encosto
  addBox(group, 0.07, 0.32, 0.035, metalMat, 0, 0.62, 0.22, -0.15, 0, 0);
  addBox(group, 0.07, 0.035, 0.16, metalMat, 0, 0.46, 0.15);

  // Encosto acolchoado (voltado para -Z, olhando para a bancada)
  addBox(group, 0.42, 0.28, 0.075, fabricMat, 0, 0.78, 0.23, -0.1, 0, 0);

  return group;
}


// ---------- Cama low-poly interativa (deviceId: 'bed') ----------
export function createBed() {
  const group = new THREE.Group();

  const woodTex = createWoodTexture({
    size: 64,
    base: '#4a311f',
    grainDark: '#2f1e12',
    grainLight: '#63432b',
    seed: 198490,
  });
  const blanketTex = createElectronicsPlasticTexture({
    base: '#3b4a3e',
    speckDark: '#29352b',
    speckLight: '#4f6253',
    seed: 198491,
  });

  const woodMat = makeMat({ map: woodTex, color: 0xe8d9c8, roughness: 0.86 });
  const mattressMat = makeMat({ color: 0xd9d2c3, roughness: 0.94 });
  const pillowMat = makeMat({ color: 0xe8e2d5, roughness: 0.92 });
  const blanketMat = makeMat({ map: blanketTex, color: 0xe6eae5, roughness: 0.95 });

  // Estrutura de madeira (pés + estrado + cabeceira)
  const w = 1.02;
  const len = 1.96;
  addBox(group, w, 0.14, len, woodMat, 0, 0.25, 0); // estrado/lateral
  addBox(group, 0.09, 0.22, 0.09, woodMat, -w / 2 + 0.05, 0.11, -len / 2 + 0.05);
  addBox(group, 0.09, 0.22, 0.09, woodMat, w / 2 - 0.05, 0.11, -len / 2 + 0.05);
  addBox(group, 0.09, 0.22, 0.09, woodMat, -w / 2 + 0.05, 0.11, len / 2 - 0.05);
  addBox(group, 0.09, 0.22, 0.09, woodMat, w / 2 - 0.05, 0.11, len / 2 - 0.05);

  // Cabeceira baixa (lado +Z, perto da parede sul)
  addBox(group, w, 0.62, 0.08, woodMat, 0, 0.56, len / 2 - 0.04);

  // Colchão
  addBox(group, w - 0.06, 0.2, len - 0.1, mattressMat, 0, 0.42, -0.02);

  // Travesseiro
  addBox(group, 0.62, 0.12, 0.34, pillowMat, 0, 0.56, len / 2 - 0.32);

  // Cobertor dobrado sobre a maior parte da cama
  addBox(group, w - 0.02, 0.09, 1.32, blanketMat, 0, 0.51, -0.32);
  addBox(group, w - 0.02, 0.05, 0.18, mattressMat, 0, 0.535, 0.28);

  tagDeviceHierarchy(
    group,
    'bed',
    'Cama',
    0x88b4ff,
    new THREE.Vector3(0, 0.5, 0),
    1.2
  );
  return group;
}


// ---------- Janela low-poly com moldura, persiana e vidro emissivo ----------
export function createWindow() {
  const group = new THREE.Group();

  const frameWoodTex = createWoodTexture({
    size: 64,
    base: '#4a3829',
    grainDark: '#2e2218',
    grainLight: '#634c38',
    seed: 198495,
  });
  const frameMat = makeMat({ map: frameWoodTex, color: 0xe6dac9, roughness: 0.86 });
  const blindMat = makeMat({ color: 0x9b927f, roughness: 0.78, metalness: 0.1 });
  // Vidro emissivo com CanvasTexture para chuva animada
  const { canvas: winCanvas, ctx: winCtx } = makeCanvas(64, 64);
  const winTex = finalizeTexture(winCanvas);
  const drops = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 19 + 7) % 62,
    y: (i * 23) % 64,
    speed: 22 + (i % 5) * 9,
    len: 5 + (i % 3) * 3,
  }));

  function updateWeather(timeSec = 0, raining = false, skyColorHex = '#162a4a', headlightPos = -1) {
    winCtx.fillStyle = skyColorHex;
    winCtx.fillRect(0, 0, 64, 64);

    // Farol de carro cruzando suavemente da esquerda para a direita
    if (headlightPos >= 0 && headlightPos <= 1) {
      const cx = headlightPos * 88 - 12;
      winCtx.fillStyle = 'rgba(255, 232, 165, 0.28)';
      winCtx.fillRect(cx - 10, 22, 20, 32);
      winCtx.fillStyle = 'rgba(255, 245, 200, 0.52)';
      winCtx.fillRect(cx - 4, 28, 8, 20);
    }

    if (raining) {
      winCtx.fillStyle = 'rgba(180, 215, 250, 0.55)';
      for (const d of drops) {
        const y = (d.y + timeSec * d.speed) % 64;
        winCtx.fillRect(d.x, Math.floor(y), 1, d.len);
        winCtx.fillRect(d.x - 1, Math.floor(y + d.len * 0.4), 1, Math.max(2, d.len - 3));
      }
    }
    winTex.needsUpdate = true;
  }
  updateWeather(0, false, '#162a4a');

  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: winTex,
    emissive: new THREE.Color(0x162a4a),
    emissiveMap: winTex,
    emissiveIntensity: 0.7,
  });

  const w = 1.5;
  const h = 1.2;

  // Vidro emissivo (reage ao ciclo de luz Noite / Madrugada / Manhã)
  addBox(group, w - 0.12, h - 0.12, 0.02, glassMat, 0, 0, 0.01);

  // Moldura externa (topo, base, esq, dir)
  addBox(group, w, 0.09, 0.09, frameMat, 0, h / 2 - 0.045, 0.04);
  addBox(group, w, 0.09, 0.09, frameMat, 0, -h / 2 + 0.045, 0.04);
  addBox(group, 0.09, h - 0.18, 0.09, frameMat, -w / 2 + 0.045, 0, 0.04);
  addBox(group, 0.09, h - 0.18, 0.09, frameMat, w / 2 - 0.045, 0, 0.04);

  // Peitoril saliente
  addBox(group, w + 0.14, 0.055, 0.16, frameMat, 0, -h / 2 - 0.015, 0.07);

  // Divisórias internas (cruzeta simples)
  addBox(group, 0.045, h - 0.18, 0.05, frameMat, 0, 0, 0.032);
  addBox(group, w - 0.18, 0.045, 0.05, frameMat, 0, 0.08, 0.032);

  // Persiana horizontal semiaberta na parte superior
  addBox(group, w - 0.12, 0.05, 0.055, blindMat, 0, h / 2 - 0.11, 0.065);
  const slatCount = 5;
  for (let i = 0; i < slatCount; i++) {
    const sy = h / 2 - 0.19 - i * 0.075;
    addBox(group, w - 0.16, 0.012, 0.048, blindMat, 0, sy, 0.062, 0.35, 0, 0);
  }

  // Luz suave vinda da janela para reforçar o clima do período
  const windowLight = new THREE.PointLight(0x3b588c, 0.8, 6.5, 1.6);
  windowLight.position.set(0, 0.05, 0.48);
  group.add(windowLight);

  group.userData.glassMat = glassMat;
  group.userData.windowLight = windowLight;
  group.userData.updateWeather = updateWeather;
  return group;
}


// ---------- Detalhes na parede acima da bancada ----------
function createFrequencyPosterTexture() {
  const { canvas, ctx } = makeCanvas(128);
  ctx.fillStyle = '#182226';
  ctx.fillRect(0, 0, 128, 128);

  // Borda de mapa técnico
  ctx.strokeStyle = '#6c8b85';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, 118, 118);

  // Título retrô em blocos
  ctx.fillStyle = '#d9c8a2';
  ctx.fillRect(12, 12, 58, 6);
  ctx.fillStyle = '#d45a38';
  ctx.fillRect(78, 12, 36, 6);

  // Grade de faixas de frequência (MW / SW / VHF)
  ctx.strokeStyle = '#2d4447';
  ctx.lineWidth = 1;
  for (let x = 14; x <= 114; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x, 108);
    ctx.stroke();
  }
  for (let y = 26; y <= 108; y += 16) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(114, y);
    ctx.stroke();
  }

  // Bandas coloridas horizontais
  ctx.fillStyle = '#c4862f';
  ctx.fillRect(16, 32, 38, 8);
  ctx.fillStyle = '#3f9968';
  ctx.fillRect(36, 52, 52, 8);
  ctx.fillStyle = '#4a85b8';
  ctx.fillRect(62, 72, 46, 8);
  ctx.fillStyle = '#b84232';
  ctx.fillRect(22, 92, 66, 8);

  // Marcadores de estação
  ctx.fillStyle = '#ffdf85';
  ctx.fillRect(42, 31, 3, 10);
  ctx.fillRect(70, 51, 3, 10);
  ctx.fillRect(88, 71, 3, 10);
  ctx.fillRect(54, 91, 3, 10);

  return finalizeTexture(canvas);
}

export function createFrequencyPoster() {
  const group = new THREE.Group();
  const posterTex = createFrequencyPosterTexture();
  const posterMat = makeMat({ map: posterTex, color: 0xffffff, roughness: 0.9 });
  const tapeMat = makeMat({ color: 0xc9b98f, roughness: 0.85 });

  addBox(group, 1.02, 0.72, 0.015, posterMat, 0, 0, 0);
  // Fitas adesivas nos cantos
  addBox(group, 0.12, 0.035, 0.02, tapeMat, -0.46, 0.33, 0.004, 0, 0, 0.35);
  addBox(group, 0.12, 0.035, 0.02, tapeMat, 0.46, 0.33, 0.004, 0, 0, -0.35);
  return group;
}


function createRetroPosterTexture() {
  const { canvas, ctx } = makeCanvas(64);
  ctx.fillStyle = '#c9be9e';
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = '#362d20';
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, 58, 58);

  // Ilustração geométrica retrô (torre/onda de rádio 1984)
  ctx.fillStyle = '#241f18';
  ctx.fillRect(8, 8, 48, 8);
  ctx.fillStyle = '#a83c2b';
  ctx.fillRect(10, 22, 44, 18);

  ctx.strokeStyle = '#f2e6c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(32, 34, 6, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 34, 11, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Texto esquemático pixelado
  ctx.fillStyle = '#362d20';
  ctx.fillRect(10, 45, 36, 3);
  ctx.fillRect(10, 51, 28, 3);
  ctx.fillRect(10, 56, 42, 2);

  return finalizeTexture(canvas);
}

export function createRetroPoster() {
  const group = new THREE.Group();
  const tex = createRetroPosterTexture();
  const mat = makeMat({ map: tex, color: 0xffffff, roughness: 0.92 });
  const tapeMat = makeMat({ color: 0xc9b98f, roughness: 0.85 });

  addBox(group, 0.56, 0.72, 0.015, mat, 0, 0, 0);
  addBox(group, 0.11, 0.032, 0.02, tapeMat, 0, 0.34, 0.004, 0, 0, 0.06);
  return group;
}


export function createWallClock() {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;

  function drawTime(text) {
    ctx.fillStyle = '#0f0d0c';
    ctx.fillRect(0, 0, 128, 64);

    ctx.strokeStyle = '#2a221c';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 60);

    ctx.fillStyle = '#ff4d2e';
    ctx.font = 'bold 34px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 34);

    tex.needsUpdate = true;
  }

  drawTime('23:40');

  const caseMat = makeMat({ color: 0x262421, roughness: 0.75, metalness: 0.2 });
  const screenMat = makeMat({
    map: tex,
    color: 0xffffff,
    emissive: new THREE.Color(0xff4426),
    emissiveMap: tex,
    emissiveIntensity: 0.95,
    roughness: 0.35,
  });

  addBox(group, 0.62, 0.28, 0.08, caseMat, 0, 0, 0);
  addBox(group, 0.54, 0.21, 0.015, screenMat, 0, 0, 0.042);

  group.userData.setTimeText = drawTime;
  return group;
}


// ---------- Caderno aberto e pilha de disquetes na mesa principal ----------
function createNotebookPageTexture() {
  const { canvas, ctx } = makeCanvas(64);
  ctx.fillStyle = '#e6dec6';
  ctx.fillRect(0, 0, 64, 64);

  // Pautas
  ctx.fillStyle = '#9aaeb8';
  for (let y = 10; y < 60; y += 7) {
    ctx.fillRect(4, y, 56, 1);
  }
  // Margem vermelha
  ctx.fillStyle = '#c47b70';
  ctx.fillRect(10, 4, 1, 56);

  // Anotações pixeladas
  ctx.fillStyle = '#2d3540';
  ctx.fillRect(14, 14, 30, 2);
  ctx.fillRect(14, 21, 40, 2);
  ctx.fillRect(14, 28, 22, 2);
  ctx.fillRect(14, 42, 34, 2);

  return finalizeTexture(canvas);
}

export function createOpenNotebook() {
  const group = new THREE.Group();
  const pageTex = createNotebookPageTexture();

  const coverMat = makeMat({ color: 0x3b2c22, roughness: 0.9 });
  const pageMat = makeMat({ map: pageTex, color: 0xffffff, roughness: 0.92 });
  const pencilMat = makeMat({ color: 0xd4a438, roughness: 0.7 });
  const tipMat = makeMat({ color: 0x26201a, roughness: 0.85 });

  // Capa + páginas abertas
  addBox(group, 0.34, 0.012, 0.24, coverMat, 0, 0.006, 0);
  addBox(group, 0.155, 0.014, 0.22, pageMat, -0.08, 0.016, 0, 0, 0, 0.04);
  addBox(group, 0.155, 0.014, 0.22, pageMat, 0.08, 0.016, 0, 0, 0, -0.04);

  // Lápis apoiado sobre o caderno
  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), pencilMat);
  pencil.rotation.z = Math.PI / 2;
  pencil.rotation.y = 0.38;
  pencil.position.set(0.06, 0.028, 0.02);
  group.add(pencil);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.022, 6), tipMat);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(0.148, 0.028, -0.014);
  tip.rotation.y = 0.38;
  group.add(tip);

  tagDeviceHierarchy(
    group,
    'notebook',
    'Caderno',
    0xffe099,
    new THREE.Vector3(0, 0.03, 0),
    0.55
  );
  return group;
}


export function createFloppyStack() {
  const group = new THREE.Group();
  const colors = [0x26292e, 0x30363d, 0x24282c, 0x3a4047];
  const labelMat = makeMat({ color: 0xe3dac2, roughness: 0.85 });

  for (let i = 0; i < 4; i++) {
    const diskMat = makeMat({ color: colors[i], roughness: 0.72, metalness: 0.15 });
    const y = 0.006 + i * 0.011;
    const disk = new THREE.Group();
    disk.position.set(i % 2 === 0 ? 0 : 0.008, y, i === 2 ? -0.006 : 0);
    disk.rotation.y = (i - 1.5) * 0.08;
    addBox(disk, 0.18, 0.009, 0.18, diskMat, 0, 0, 0);
    addBox(disk, 0.12, 0.003, 0.045, labelMat, 0, 0.006, 0.055);
    group.add(disk);
  }

  return group;
}

// ---------- Criado-mudo baixo simples ----------
export function createNightstand() {
  const group = new THREE.Group();

  const woodTex = createWoodTexture({
    size: 64,
    base: '#4e3522',
    grainDark: '#311f13',
    grainLight: '#69482e',
    seed: 198501,
  });
  const woodMat = makeMat({ map: woodTex, color: 0xe6d6c3, roughness: 0.86 });
  const frontMat = makeMat({ color: 0x3b291b, roughness: 0.85 });
  const handleMat = makeMat({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.72 });

  // Corpo + tampo
  addBox(group, 0.48, 0.44, 0.46, woodMat, 0, 0.28, 0);
  addBox(group, 0.52, 0.04, 0.5, woodMat, 0, 0.52, 0);
  // Pezinhos curtos
  addBox(group, 0.055, 0.06, 0.055, frontMat, -0.18, 0.03, -0.17);
  addBox(group, 0.055, 0.06, 0.055, frontMat, 0.18, 0.03, -0.17);
  addBox(group, 0.055, 0.06, 0.055, frontMat, -0.18, 0.03, 0.17);
  addBox(group, 0.055, 0.06, 0.055, frontMat, 0.18, 0.03, 0.17);

  // 2 gavetas voltadas para +X
  addBox(group, 0.025, 0.16, 0.4, frontMat, 0.245, 0.37, 0);
  addBox(group, 0.02, 0.022, 0.11, handleMat, 0.262, 0.37, 0);
  addBox(group, 0.025, 0.16, 0.4, frontMat, 0.245, 0.18, 0);
  addBox(group, 0.02, 0.022, 0.11, handleMat, 0.262, 0.18, 0);

  return group;
}

// ---------- Porta low-poly fechada ----------
export function createDoor() {
  const group = new THREE.Group();

  const woodTex = createWoodTexture({
    size: 64,
    base: '#4a3220',
    grainDark: '#2e1d12',
    grainLight: '#61432b',
    repeatX: 1,
    repeatY: 2,
    seed: 198502,
  });
  const doorMat = makeMat({ map: woodTex, color: 0xe2d2bf, roughness: 0.88 });
  const frameMat = makeMat({ color: 0x312319, roughness: 0.9 });
  const panelMat = makeMat({ color: 0x3c281a, roughness: 0.88 });
  const brassMat = makeMat({ color: 0xc29b48, roughness: 0.38, metalness: 0.72 });

  const w = 0.94;
  const h = 2.15;

  // Folha da porta
  addBox(group, w - 0.12, h - 0.06, 0.05, doorMat, 0, (h - 0.06) / 2, 0.025);

  // Batente / moldura
  addBox(group, w, 0.08, 0.08, frameMat, 0, h - 0.04, 0.04);
  addBox(group, 0.08, h, 0.08, frameMat, -w / 2 + 0.04, h / 2, 0.04);
  addBox(group, 0.08, h, 0.08, frameMat, w / 2 - 0.04, h / 2, 0.04);

  // Almofadas rebaixadas simples
  addBox(group, 0.56, 0.68, 0.014, panelMat, 0, 1.54, 0.052);
  addBox(group, 0.56, 0.62, 0.014, panelMat, 0, 0.62, 0.052);

  // Maçaneta metálica
  addBox(group, 0.05, 0.12, 0.016, brassMat, w / 2 - 0.19, 1.0, 0.056);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 8), brassMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(w / 2 - 0.19, 1.0, 0.08);
  group.add(knob);

  return group;
}

// ---------- Tapete retangular pixelado (NearestFilter) ----------
function createRugTexture() {
  const { canvas, ctx } = makeCanvas(64);
  const rand = createRng(198503);

  // Base bordô/terracota anos 80
  ctx.fillStyle = '#5c2f29';
  ctx.fillRect(0, 0, 64, 64);

  // Moldura geométrica retrô
  ctx.strokeStyle = '#9e7a4f';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 56, 56);

  ctx.strokeStyle = '#381b17';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, 46, 46);

  // Losango discreto no centro
  ctx.fillStyle = '#47231e';
  ctx.fillRect(18, 18, 28, 28);
  ctx.fillStyle = '#754136';
  ctx.fillRect(24, 24, 16, 16);

  // Trama granulada
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    ctx.fillStyle = rand() > 0.5 ? '#6e3a32' : '#401f1b';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x, y, 1, 1);
  }

  ctx.globalAlpha = 1;
  return finalizeTexture(canvas);
}

export function createRug({ width = 3.2, depth = 2.6 } = {}) {
  const tex = createRugTexture();
  const mat = makeMat({ map: tex, color: 0xffffff, roughness: 0.96 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.014, depth), mat);
  mesh.position.set(0, 0.007, 0);
  return mesh;
}

// ---------- Lixeira metálica/plástica baixa ----------
export function createTrashBin() {
  const group = new THREE.Group();

  const binMat = makeMat({ color: 0x3b4045, roughness: 0.68, metalness: 0.42 });
  const rimMat = makeMat({ color: 0x262a2e, roughness: 0.6, metalness: 0.5 });
  const paperMat = makeMat({ color: 0xd9d1be, roughness: 0.95 });

  // Corpo levemente cônico
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.115, 0.34, 8), binMat);
  body.position.set(0, 0.17, 0);
  group.add(body);

  // Borda superior
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.032, 8), rimMat);
  rim.position.set(0, 0.335, 0);
  group.add(rim);

  // Fundo escuro + 2 bolinhas de papel
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 8), rimMat);
  inner.position.set(0, 0.31, 0);
  group.add(inner);

  addBox(group, 0.075, 0.055, 0.075, paperMat, -0.03, 0.33, 0.02, 0.4, 0.3, 0.2);
  addBox(group, 0.06, 0.048, 0.06, paperMat, 0.045, 0.32, -0.03, -0.3, 0.5, 0.1);

  return group;
}

// ---------- Caixote/estante baixa de fitas K7 ----------
export function createTapeCrate() {
  const group = new THREE.Group();

  const woodTex = createWoodTexture({
    size: 64,
    base: '#6b4d32',
    grainDark: '#47311e',
    grainLight: '#856241',
    seed: 198504,
  });
  const woodMat = makeMat({ map: woodTex, color: 0xebdcca, roughness: 0.9 });

  const w = 0.54;
  const h = 0.32;
  const d = 0.36;

  // Fundo + 4 ripas laterais formando o caixote
  addBox(group, w, 0.028, d, woodMat, 0, 0.014, 0);
  addBox(group, w, h, 0.028, woodMat, 0, h / 2, -d / 2 + 0.014);
  addBox(group, w, h, 0.028, woodMat, 0, h / 2, d / 2 - 0.014);
  addBox(group, 0.028, h, d - 0.056, woodMat, -w / 2 + 0.014, h / 2, 0);
  addBox(group, 0.028, h, d - 0.056, woodMat, w / 2 - 0.014, h / 2, 0);

  // Prateleira/divisória central
  addBox(group, 0.02, h - 0.04, d - 0.06, woodMat, 0, h / 2, 0);

  // Fileiras de fitas K7 dentro do caixote
  const tapeColors = [0xb8a98a, 0x3b4d5c, 0x8a3a2f, 0x4b5c3b, 0x2f2d2b, 0xc29b48];
  for (let i = 0; i < 8; i++) {
    const color = tapeColors[i % tapeColors.length];
    const mat = makeMat({ color, roughness: 0.72 });
    const tx = -0.19 + (i < 4 ? i * 0.042 : (i - 4) * 0.042 + 0.24);
    addBox(group, 0.028, 0.14, 0.2, mat, tx, 0.1, -0.02, 0, 0, i % 3 === 0 ? 0.08 : -0.04);
  }

  return group;
}

// ---------- Interruptor de luz na parede (deviceId: 'light-switch') ----------
export function createLightSwitch() {
  const group = new THREE.Group();

  const plateMat = makeMat({ color: 0xc9c0ab, roughness: 0.78 });
  const rockerMat = makeMat({ color: 0x9c927d, roughness: 0.65 });

  addBox(group, 0.1, 0.16, 0.018, plateMat, 0, 0, 0.009);
  const rocker = addBox(group, 0.036, 0.068, 0.022, rockerMat, 0, 0, 0.02, -0.22, 0, 0);

  tagDeviceHierarchy(
    group,
    'light-switch',
    'Interruptor',
    0xffd97d,
    new THREE.Vector3(0, 0, 0.02),
    0.6
  );
  group.userData.setOn = (on) => {
    rocker.rotation.x = on ? -0.22 : 0.22;
  };
  return group;
}

// ---------- Ventilador de mesa retrô com hélice girando ----------
export function createDeskFan() {
  const group = new THREE.Group();

  const metalMat = makeMat({ color: 0x4b5c58, roughness: 0.58, metalness: 0.45 });
  const darkMat = makeMat({ color: 0x262d2b, roughness: 0.62, metalness: 0.4 });
  const bladeMat = makeMat({ color: 0x8ea6a0, roughness: 0.5, metalness: 0.35 });

  // Base e haste
  const base = new THREE.Mesh(getCylinderGeo(0.085, 0.095, 0.028, 8), darkMat);
  base.position.set(0, 0.014, 0);
  group.add(base);
  const stem = new THREE.Mesh(getCylinderGeo(0.016, 0.02, 0.16, 6), metalMat);
  stem.position.set(0, 0.1, -0.01);
  group.add(stem);

  // Motor traseiro
  const motor = new THREE.Mesh(getCylinderGeo(0.042, 0.036, 0.09, 8), metalMat);
  motor.rotation.x = Math.PI / 2;
  motor.position.set(0, 0.2, -0.025);
  group.add(motor);

  // Aro protetor simples (anel octogonal)
  const cageGeo = new THREE.TorusGeometry(0.115, 0.008, 6, 12);
  const cage = new THREE.Mesh(cageGeo, darkMat);
  cage.position.set(0, 0.2, 0.035);
  group.add(cage);

  // Hélice (4 pás)
  const blades = new THREE.Group();
  blades.position.set(0, 0.2, 0.035);
  const hub = new THREE.Mesh(getCylinderGeo(0.02, 0.022, 0.022, 6), darkMat);
  hub.rotation.x = Math.PI / 2;
  blades.add(hub);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    addBox(arm, 0.034, 0.095, 0.008, bladeMat, 0, 0.055, 0, 0, 0.32, 0);
    blades.add(arm);
  }
  group.add(blades);

  group.userData.blades = blades;
  return group;
}

// ---------- Abajur de cabeceira retrô (deviceId: 'night-lamp') ----------
export function createNightLamp() {
  const group = new THREE.Group();

  const baseMat = makeMat({ color: 0x3b2f24, roughness: 0.72, metalness: 0.25 });
  const shadeMat = makeMat({
    color: 0xd9bf8c,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.65,
    roughness: 0.85,
  });

  // Base + haste
  const base = new THREE.Mesh(getCylinderGeo(0.052, 0.068, 0.032, 8), baseMat);
  base.position.set(0, 0.016, 0);
  group.add(base);

  const stem = new THREE.Mesh(getCylinderGeo(0.014, 0.018, 0.14, 6), baseMat);
  stem.position.set(0, 0.095, 0);
  group.add(stem);

  // Cúpula cônica quente
  const shade = new THREE.Mesh(getCylinderGeo(0.058, 0.095, 0.125, 8), shadeMat);
  shade.position.set(0, 0.19, 0);
  group.add(shade);

  // Luz âmbar de alcance curto independente do interruptor principal
  const light = new THREE.PointLight(0xffb25e, 3.2, 3.4, 1.8);
  light.position.set(0, 0.18, 0);
  group.add(light);

  tagDeviceHierarchy(
    group,
    'night-lamp',
    'Abajur',
    0xffc870,
    new THREE.Vector3(0, 0.16, 0),
    0.6
  );

  group.userData.setOn = (on) => {
    const active = Boolean(on);
    light.intensity = active ? 3.2 : 0;
    shadeMat.emissiveIntensity = active ? 0.65 : 0.02;
    group.traverse((child) => {
      if (child.isMesh && child.material === shadeMat) {
        child.userData.baseEmissiveIntensity = shadeMat.emissiveIntensity;
      }
    });
  };

  return group;
}

// ---------- Régua de tomadas + cabos simples (estático, sem luz extra) ----------
export function createPowerStripAndCables() {
  const group = new THREE.Group();

  const bodyMat = makeMat({ color: 0x383632, roughness: 0.78, metalness: 0.15 });
  const slotMat = makeMat({ color: 0x161614, roughness: 0.9 });
  const cableMat = makeMat({ color: 0x1d1f21, roughness: 0.88 });
  const ledMat = makeMat({
    color: 0xff3b2f,
    emissive: new THREE.Color(0xff2a1d),
    emissiveIntensity: 1.1,
    roughness: 0.35,
  });

  // Régua horizontal no chão embaixo da bancada
  addBox(group, 0.56, 0.042, 0.11, bodyMat, 0, 0.021, 0);
  // 1 LED vermelho minúsculo
  addBox(group, 0.018, 0.012, 0.018, ledMat, -0.22, 0.044, 0.02);

  // 5 tomadas escuras
  for (let i = 0; i < 5; i++) {
    addBox(group, 0.055, 0.008, 0.055, slotMat, -0.14 + i * 0.082, 0.044, -0.005);
  }

  // Cabos simples (cilindros de 5 lados) subindo até a traseira da bancada
  const cableGeo = getCylinderGeo(0.008, 0.008, 0.82, 5);
  const cableOffsets = [
    { x: -0.14, z: -0.1, rx: 0.14, rz: 0.28 },
    { x: -0.04, z: -0.12, rx: 0.16, rz: -0.08 },
    { x: 0.12, z: -0.11, rx: 0.15, rz: -0.32 },
  ];
  for (const c of cableOffsets) {
    const cable = new THREE.Mesh(cableGeo, cableMat);
    cable.position.set(c.x, 0.42, c.z);
    cable.rotation.set(c.rx, 0, c.rz);
    group.add(cable);
  }

  // Cabo grosso indo até a parede norte
  const wallCable = new THREE.Mesh(getCylinderGeo(0.01, 0.01, 0.48, 5), cableMat);
  wallCable.rotation.x = Math.PI / 2;
  wallCable.position.set(-0.32, 0.02, -0.18);
  wallCable.rotation.z = 0.4;
  group.add(wallCable);

  return group;
}

// ---------- Caneca de café e porta-lápis (estáticos e leves) ----------
export function createMug() {
  const group = new THREE.Group();

  const ceramicMat = makeMat({ color: 0xc9be9e, roughness: 0.65 });
  const coffeeMat = makeMat({ color: 0x26160e, roughness: 0.3 });

  const body = new THREE.Mesh(getCylinderGeo(0.036, 0.033, 0.085, 8), ceramicMat);
  body.position.set(0, 0.0425, 0);
  group.add(body);

  const coffee = new THREE.Mesh(getCylinderGeo(0.03, 0.03, 0.006, 8), coffeeMat);
  coffee.position.set(0, 0.082, 0);
  group.add(coffee);

  // Alça simples
  addBox(group, 0.014, 0.048, 0.01, ceramicMat, 0.042, 0.045, 0);
  addBox(group, 0.016, 0.01, 0.01, ceramicMat, 0.036, 0.064, 0);
  addBox(group, 0.016, 0.01, 0.01, ceramicMat, 0.036, 0.026, 0);

  return group;
}

export function createPencilCup() {
  const group = new THREE.Group();

  const cupMat = makeMat({ color: 0x3b454d, roughness: 0.62, metalness: 0.35 });
  const pencilGeo = getCylinderGeo(0.005, 0.005, 0.145, 5);
  const yellowMat = makeMat({ color: 0xd4a438, roughness: 0.7 });
  const blueMat = makeMat({ color: 0x3b668f, roughness: 0.7 });
  const redMat = makeMat({ color: 0xa83b2e, roughness: 0.7 });

  const cup = new THREE.Mesh(getCylinderGeo(0.034, 0.03, 0.095, 7), cupMat);
  cup.position.set(0, 0.0475, 0);
  group.add(cup);

  const pens = [
    { mat: yellowMat, x: -0.01, z: 0.006, rx: 0.18, rz: 0.16 },
    { mat: blueMat, x: 0.008, z: -0.008, rx: -0.2, rz: -0.14 },
    { mat: redMat, x: 0.004, z: 0.01, rx: 0.12, rz: -0.22 },
  ];
  for (const p of pens) {
    const pen = new THREE.Mesh(pencilGeo, p.mat);
    pen.position.set(p.x, 0.088, p.z);
    pen.rotation.set(p.rx, 0, p.rz);
    group.add(pen);
  }

  return group;
}

// ---------- Acabamento do cômodo: rodapés e calha fluorescente (sem PointLight) ----------
export function createBaseboards(roomWidth = 6, roomDepth = 6) {
  const group = new THREE.Group();
  const baseboardMat = makeMat({ color: 0x26201a, roughness: 0.92 });
  const h = 0.09;
  const t = 0.026;
  const hw = roomWidth / 2;
  const hd = roomDepth / 2;

  addBox(group, roomWidth, h, t, baseboardMat, 0, h / 2, -hd + t / 2);
  addBox(group, roomWidth, h, t, baseboardMat, 0, h / 2, hd - t / 2);
  addBox(group, t, h, roomDepth, baseboardMat, -hw + t / 2, h / 2, 0);
  addBox(group, t, h, roomDepth, baseboardMat, hw - t / 2, h / 2, 0);

  return group;
}

export function createCeilingFixture(roomHeight = 3) {
  const group = new THREE.Group();
  const housingMat = makeMat({ color: 0x454745, roughness: 0.72, metalness: 0.4 });
  const tubeMat = makeMat({
    color: 0xe6eae2,
    emissive: new THREE.Color(0xcfd6c8),
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  // Calha metálica simples no teto (sem PointLight extra)
  addBox(group, 1.35, 0.045, 0.24, housingMat, 0, roomHeight - 0.0225, 0);
  const tubeGeo = getCylinderGeo(0.018, 0.018, 1.24, 6);

  const tubeA = new THREE.Mesh(tubeGeo, tubeMat);
  tubeA.rotation.z = Math.PI / 2;
  tubeA.position.set(0, roomHeight - 0.056, -0.055);
  group.add(tubeA);

  const tubeB = new THREE.Mesh(tubeGeo, tubeMat);
  tubeB.rotation.z = Math.PI / 2;
  tubeB.position.set(0, roomHeight - 0.056, 0.055);
  group.add(tubeB);

  return group;
}

// ---------- Telefone de mesa retrô 1984 (deviceId: 'phone') ----------
function createPhoneKeypadTexture() {
  const { canvas, ctx } = makeCanvas(64, 64);
  ctx.fillStyle = '#2c2924';
  ctx.fillRect(0, 0, 64, 64);

  const keys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['*', '0', '#'],
  ];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      const x = 10 + c * 16;
      const y = 6 + r * 14;
      ctx.fillStyle = '#dfd7c3';
      ctx.fillRect(x, y, 12, 10);
      ctx.fillStyle = '#241f18';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(keys[r][c], x + 6, y + 5.5);
    }
  }
  return finalizeTexture(canvas);
}

export function createDeskPhone() {
  const group = new THREE.Group();

  const bodyTex = createElectronicsPlasticTexture({
    base: '#99907a',
    speckDark: '#756e5c',
    speckLight: '#b3aa92',
    seed: 198520,
  });
  const bodyMat = makeMat({ map: bodyTex, color: 0xe6dfd0, roughness: 0.78 });
  const darkMat = makeMat({ color: 0x26231e, roughness: 0.72 });
  const keypadMat = makeMat({ map: createPhoneKeypadTexture(), color: 0xffffff, roughness: 0.65 });

  // Base inclinada retrô
  addBox(group, 0.21, 0.052, 0.22, bodyMat, 0, 0.026, 0);
  addBox(group, 0.195, 0.05, 0.15, bodyMat, 0, 0.06, -0.025, 0.28, 0, 0);

  // Teclado numérico inclinado na frente
  addBox(group, 0.115, 0.012, 0.11, keypadMat, 0, 0.058, 0.048, 0.34, 0, 0);

  // Ganchos + monofone apoiado no topo
  addBox(group, 0.032, 0.025, 0.024, darkMat, -0.055, 0.092, -0.045);
  addBox(group, 0.032, 0.025, 0.024, darkMat, 0.055, 0.092, -0.045);

  // Monofone
  addBox(group, 0.19, 0.032, 0.046, bodyMat, 0, 0.112, -0.045);
  addBox(group, 0.052, 0.044, 0.056, darkMat, -0.085, 0.104, -0.045);
  addBox(group, 0.052, 0.044, 0.056, darkMat, 0.085, 0.104, -0.045);

  tagDeviceHierarchy(
    group,
    'phone',
    'Telefone',
    0xffd08a,
    new THREE.Vector3(0, 0.08, 0),
    0.55
  );
  return group;
}
