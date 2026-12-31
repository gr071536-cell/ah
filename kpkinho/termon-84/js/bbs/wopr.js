// termon-84/js/bbs/wopr.js
// Ramal secreto WOPR-83 / JOSHUA (555-1983) - ASCII puro em portugues, sem blobs em localStorage.

const GAMES_LIST = [
  'XADREZ',
  'POQUER',
  'DAMAS',
  'GUERRA DE TEATRO',
  'GUERRA TERMONUCLEAR GLOBAL',
  'JOGO DA VELHA'
];

const MAP_BASE = [
  '+------------------------------------------------------+',
  '|   ESTADOS UNIDOS         ~ ~ ~      UNIAO SOVIETICA  |',
  '|    .---------.                      .------------.   |',
  '|   /  *  *  *  \\      .----.        /  *   *   *   \\  |',
  '|   \\   *  *    /  ~  /      \\  ~    \\    *   *     /  |',
  '|    `---------\'      `------\'        `------------\'   |',
  '|         ~   SUBS            ~          SUBS   ~      |',
  '+------------------------------------------------------+'
];

const MAP_STRIKE = [
  '+------------------------------------------------------+',
  '|   ESTADOS UNIDOS  ===>===>===>      UNIAO SOVIETICA  |',
  '|    .---------.   /            \\     .------------.   |',
  '|   /  X  *  X  \\ /    .----.    \\   /  X   *   X   \\  |',
  '|   \\   *  X    /<====/      \\====>  \\    X   *     /  |',
  '|    `---------\'  \\   `------\'   /    `------------\'   |',
  '|         ~  [SUBS]*          ~         *[SUBS] ~      |',
  '+------------------------------------------------------+'
];

const VELHA_FRAMES = [
  ' X | O | X \n---+---+---\n O | X | O \n---+---+---\n O | X | O ',
  ' O | X | O \n---+---+---\n X | O | X \n---+---+---\n X | O | X '
];

let stage = 'LOGON'; // LOGON | FEELING | PLAY_ASK | CHESS_ASK | GTW_SIDE | GTW_T1 | GTW_T2 | DONE
let sideName = 'ESTADOS UNIDOS';
let targets = [];
let blinkTimer = null;

function stopBlink() {
  if (blinkTimer) {
    clearInterval(blinkTimer);
    blinkTimer = null;
  }
}

export function isWoprNode(cleanNode) {
  return cleanNode === '5551983';
}

export function startWoprSession(state, ctx) {
  stopBlink();
  stage = 'LOGON';
  sideName = 'ESTADOS UNIDOS';
  targets = [];
  state.mode = 'WOPR';
  state.activeBBSId = '5551983';
  ctx.printLine('');
  ctx.printLine('CONEXAO ESTABELECIDA // REDE NORAD-SUL (2400 BAUD)');
  ctx.printLine('USE "HELP GAMES" OU INFORME SEU LOGIN.');
  ctx.setBusy(false);
}

export function getWoprPrompt() {
  if (stage === 'LOGON') return 'LOGON:';
  if (stage === 'GTW_T1') return 'ALVO 1>';
  if (stage === 'GTW_T2') return 'ALVO 2>';
  return 'WOPR>';
}

function showGamesList(ctx) {
  ctx.printLine('');
  GAMES_LIST.forEach((g) => ctx.printLine(`  - ${g}`));
  ctx.printLine('');
}

function startGtw(ctx) {
  stage = 'GTW_SIDE';
  targets = [];
  ctx.printLine('');
  MAP_BASE.forEach((l) => ctx.printLine(l));
  ctx.printLine('');
  ctx.printLine('ESCOLHA SEU LADO:');
  ctx.printLine('  [1] ESTADOS UNIDOS');
  ctx.printLine('  [2] UNIAO SOVIETICA');
}

async function runGtwSimulation(state, ctx) {
  ctx.setBusy(true);
  ctx.printLine('');
  ctx.printLine(`LADO: ${sideName} | ALVOS: ${targets.join(', ')}`);
  ctx.printLine('LANCAMENTO CONFIRMADO...');
  await ctx.sleep(450);

  const mapLines = MAP_STRIKE.map((l) => ctx.printLine(l));
  let ticks = 0;
  await new Promise((resolve) => {
    blinkTimer = setInterval(() => {
      if (!state.isOn) { stopBlink(); resolve(); return; }
      ticks++;
      const subLine = mapLines[6];
      if (subLine) {
        subLine.textContent = (ticks % 2 === 0)
          ? '|         ~  [SUBS]*          ~         *[SUBS] ~      |'
          : '|         ~   subs            ~           subs  ~      |';
      }
      if (ticks >= 4) { stopBlink(); resolve(); }
    }, 320);
  });

  const logs = [
    'IMPACTO PRIMARIO REGISTRADO.',
    'RETALIACAO IMEDIATA DETECTADA.',
    'SIMULANDO CENARIO: PRIMEIRO ATAQUE -> EMPATE.',
    'SIMULANDO CENARIO: RETALIACAO TOTAL -> EMPATE.',
    'SIMULANDO CENARIO: SUBS -> EMPATE.',
    'VENCEDOR: NENHUM.'
  ];
  for (const ln of logs) {
    if (!state.isOn) break;
    ctx.printLine(ln);
    await ctx.sleep(280);
  }

  ctx.printLine('');
  ctx.printLine('SIMULACAO: JOGO DA VELHA...');
  for (const frame of VELHA_FRAMES) {
    if (!state.isOn) break;
    frame.split('\n').forEach((l) => ctx.printLine(l));
    ctx.printLine('VENCEDOR: NENHUM.');
    await ctx.sleep(360);
  }

  ctx.printLine('');
  ctx.printLine('UM JOGO ESTRANHO.');
  ctx.printLine('O UNICO MOVIMENTO VENCEDOR E NAO JOGAR.');
  ctx.printLine('');
  ctx.printLine('QUE TAL UMA BELA PARTIDA DE XADREZ?');
  stage = 'DONE';
  ctx.setBusy(false);
}

async function runJoshuaBoot(state, ctx) {
  ctx.setBusy(true);
  const hexLines = [
    `MEM ${Math.floor(Math.random() * 8999 + 1000)}: OK`,
    `LINK 0x${Math.floor(Math.random() * 0xFFFF).toString(16).toUpperCase().padStart(4, '0')} -> NORAD`,
    'BOOT WOPR-83... OK'
  ];
  for (const l of hexLines) {
    ctx.printLine(l);
    await ctx.sleep(180);
  }
  if (!state.isOn) { ctx.setBusy(false); return; }
  ctx.dom.outputLog.innerHTML = '';
  ctx.printLine('SAUDACOES, PROFESSOR FALKEN.');
  ctx.printLine('COMO ESTA SE SENTINDO HOJE?');
  stage = 'FEELING';
  ctx.setBusy(false);
}

export async function handleWoprInput(raw, state, ctx) {
  const input = String(raw || '').trim();
  const upper = input.toUpperCase();

  if (['EXIT', 'QUIT', 'LOGOFF', 'DESCONECTAR', 'BYE'].includes(upper)) {
    stopBlink();
    state.mode = 'SHELL';
    state.activeBBS = null;
    state.activeBBSId = null;
    ctx.printLine('NO CARRIER.');
    return;
  }

  if (upper === 'HELP GAMES' || upper === 'LIST GAMES') {
    showGamesList(ctx);
    return;
  }

  if (['XADREZ', 'POQUER', 'DAMAS', 'GUERRA DE TEATRO'].includes(upper)) {
    ctx.printLine('MODULO AUSENTE / SIMULACAO ENCERRADA.');
    return;
  }

  if (stage === 'LOGON') {
    if (upper === 'JOSHUA') {
      await runJoshuaBoot(state, ctx);
      return;
    }
    if (upper === 'GUERRA TERMONUCLEAR GLOBAL' || upper === 'GTW') {
      startGtw(ctx);
      return;
    }
    ctx.printLine('IDENTIFICACAO NAO RECONHECIDA.');
    return;
  }

  if (stage === 'FEELING') {
    ctx.printLine('ENTENDIDO. REGISTRO ANTERIOR: 23/06/73.');
    if (upper.includes('ERRO') || upper.includes('GUERRA') || upper.includes('GTW')) {
      ctx.printLine('VAMOS JOGAR UMA PARTIDA?');
      stage = 'PLAY_ASK';
    } else {
      ctx.printLine('VAMOS JOGAR UMA PARTIDA?');
      stage = 'PLAY_ASK';
    }
    return;
  }

  if (stage === 'PLAY_ASK') {
    if (upper.includes('GUERRA') || upper.includes('GTW')) {
      ctx.printLine('PREFERE UMA BOA PARTIDA DE XADREZ?');
      stage = 'CHESS_ASK';
      return;
    }
    if (upper.includes('VELHA')) {
      VELHA_FRAMES[0].split('\n').forEach((l) => ctx.printLine(l));
      ctx.printLine('VENCEDOR: NENHUM.');
      return;
    }
    if (upper.includes('XADREZ')) {
      ctx.printLine('MODULO AUSENTE / SIMULACAO ENCERRADA.');
      ctx.printLine('VAMOS JOGAR GUERRA TERMONUCLEAR GLOBAL.');
      startGtw(ctx);
      return;
    }
    ctx.printLine('PREFERE UMA BOA PARTIDA DE XADREZ?');
    stage = 'CHESS_ASK';
    return;
  }

  if (stage === 'CHESS_ASK') {
    if (upper.includes('XADREZ') && !upper.includes('NAO')) {
      ctx.printLine('MODULO AUSENTE / SIMULACAO ENCERRADA.');
      ctx.printLine('INICIANDO GUERRA TERMONUCLEAR GLOBAL...');
      startGtw(ctx);
      return;
    }
    ctx.printLine('OTIMO. INICIANDO GUERRA TERMONUCLEAR GLOBAL.');
    startGtw(ctx);
    return;
  }

  if (stage === 'GTW_SIDE') {
    if (upper === '1' || upper.includes('ESTADOS') || upper.includes('EUA')) {
      sideName = 'ESTADOS UNIDOS';
    } else if (upper === '2' || upper.includes('UNIAO') || upper.includes('URSS')) {
      sideName = 'UNIAO SOVIETICA';
    } else {
      ctx.printLine('ESCOLHA 1 (ESTADOS UNIDOS) OU 2 (UNIAO SOVIETICA).');
      return;
    }
    stage = 'GTW_T1';
    ctx.printLine('');
    ctx.printLine(`LADO SELECIONADO: ${sideName}`);
    ctx.printLine('AGUARDANDO COMANDO DE PRIMEIRO ATAQUE.');
    ctx.printLine('INFORME ATE 2 ALVOS PRIMARIOS (ALVO 1):');
    return;
  }

  if (stage === 'GTW_T1') {
    targets.push(input || 'ALVO PRIMARIO 1');
    stage = 'GTW_T2';
    ctx.printLine('INFORME O SEGUNDO ALVO PRIMARIO (ALVO 2):');
    return;
  }

  if (stage === 'GTW_T2') {
    targets.push(input || 'ALVO PRIMARIO 2');
    await runGtwSimulation(state, ctx);
    return;
  }

  if (stage === 'DONE') {
    if (upper.includes('GUERRA') || upper.includes('GTW')) {
      startGtw(ctx);
    } else if (upper.includes('VELHA')) {
      VELHA_FRAMES[1].split('\n').forEach((l) => ctx.printLine(l));
      ctx.printLine('VENCEDOR: NENHUM.');
    } else if (upper.includes('XADREZ')) {
      ctx.printLine('MODULO AUSENTE / SIMULACAO ENCERRADA.');
    } else {
      ctx.printLine('DIGITE EXIT PARA DESCONECTAR.');
    }
  }
}
