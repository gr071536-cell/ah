// termon-84/js/bbs/arcade.js
// Door Games, Hall da Fama orgânico, SysOp vivo, Ratio/Upload, Anúncios e Mensagens da BBS ARCADE-84 (555-8421).
import { getClockSnapshot } from '../../../shared/bus.js';
import {
  FLOPPY_CAPACITY_BYTES,
  calcDiskUsage,
  checkDriveReady,
  getDosDate,
  saveAllStorage
} from '../fs.js';

const ARCADE_KEY = 'bancada84_arcade_v1';

const DEFAULT_RANKING = [
  { handle: 'CYBER_JOAO', score: 420, title: 'HIGH-ROLLER' },
  { handle: 'MODEM_KID',  score: 310, title: 'SYSOP FRIEND' },
  { handle: 'VALVULA84',  score: 265, title: 'SAPPER' },
  { handle: 'BBS_LUNA',   score: 190, title: 'ROOKIE' },
  { handle: 'BYTE_SUL',   score: 140, title: 'ROOKIE' }
];

const DEFAULT_MESSAGES = [
  { from: 'CYBER_JOAO', date: '11/10/84', text: 'Passei dos 400 pontos no 21 ontem antes da linha cair!' },
  { from: 'BBS_LUNA',   date: '12/10/84', text: 'Dica no SENHA: comecem testando 1234 e 5678.' },
  { from: 'VALVULA84',  date: '13/10/84', text: 'Alguem bateu o MINAS 5x5 sem estourar nenhuma?' },
  { from: 'MODEM_KID',  date: '13/10/84', text: 'Baixei o 21_DEMO.BAS pro B: e rodou liso no ROM-BASIC.' },
  { from: 'BYTE_SUL',   date: '14/10/84', text: 'Na FORCA cai bastante termo de eletronica e microcomputadores.' }
];

const CLASSIFIEDS = [
  { tag: 'CLUBE',   title: 'Encontro Micro-84 (SAB 15H)',      text: 'Troca de fitas K7 e disquetes 5.25" no centro.' },
  { tag: 'RADIO',   title: 'Rodada SW 7.040 kHz (LSB)',        text: 'Pessoal do clube chama em CW todo domingo 21:00.' },
  { tag: 'RAMAL',   title: 'Linha experimental 555-7120',      text: 'Em testes para jornal de bairro (sempre instavel).' },
  { tag: 'TECNICO', title: 'Ajuda: acoplador 1200 baud',       text: 'Alguem tem esquema de filtro anti-ruido pra linha ruim?' }
];

const ARCADE_FILES = {
  '1': {
    title: '21_DEMO.BAS',
    restricted: false,
    content: '10 PRINT "BLACKJACK ARCADE-84"\n20 LET C=INT(RND*10)+1\n30 PRINT "CARTA: ";C\n40 END'
  },
  '2': {
    title: 'ARCADE_CMD.TXT',
    restricted: false,
    content: 'ARCADE-84 (555-8421)\n[D] Door Games: MINAS | 21 | SENHA | FORCA\n[R] Ranking Geral\n[F] Arquivos / UPLOAD\n[M] Mensagens\n[A] Anuncios / Clubes\n[PAGE] Chamar SysOp\n[E] Aventura em Texto (em breve)\n[MENU] Voltar ao menu'
  },
  '3': {
    title: 'ESTRATEGIAS.TXT',
    restricted: false,
    content: '=== ESTRATEGIAS DO CLUB-84 ===\n- MINAS: marque F nos cantos suspeitos antes de abrir o centro.\n- 21: pare em 17+ se a banca mostrar 4, 5 ou 6.\n- FORCA: comece pelas vogais A, E, O e consoantes R, S, T.'
  },
  '4': {
    title: 'WALKTHROUGH.TXT',
    restricted: true,
    content: '=== GUIA RAPIDO (ARQUIVO DE RATIO) ===\n- SENHA: divida os digitos em pares (1122, 3344) para mapear rapido.\n- MINAS: conte vizinhos antes de arriscar o miolo do tabuleiro.\n- PAGE: o SysOp costuma atender entre 18:00 e 01:59.'
  },
  '5': {
    title: 'ASSINATURA_84.TXT',
    restricted: false,
    content: [
      '  ___________________________',
      ' |   ___   ___   ___  ___   |',
      ' |  / _ | | _ \\ / __|/ _ \\  |',
      ' | | __ | |   /| (__|  __/  |',
      ' | |_|__| |_|_\\ \\___|\\___|  |',
      ' |___ CLUB-84 // 1200 BPS __|',
      '     "NAO DESLIGUE A LINHA"'
    ].join('\n')
  }
};

const HANGMAN_WORDS = [
  'MODEM', 'TRANSISTOR', 'OSCILOSCOPIO', 'CAPACITOR',
  'DISQUETE', 'FOSFORO', 'VARREDURA', 'ANTENA', 'VALVULA',
  'TELEGRAFO', 'TELEMETRIA', 'PORTADORA', 'FREQUENCIA', 'TERMINAL',
  'SINTONIA', 'CASSETE', 'RESISTOR', 'CIRCUITO'
];

const SYSOP_REPLIES = [
  'Fala rapido, estou rodando backup no B:.',
  'Tô aqui. Se for sobre ratio, sobe um .TXT.',
  'Opa. Linha ta meio ruidosa hoje, normal.',
  'Diga ai. Sem flood no mural por favor.'
];

function getClockDay() {
  return getClockSnapshot().day || '14/10/1984';
}

function getMotd(clk) {
  const h = clk.hours;
  if (h < 6)  return `MADRUGADA (${clk.timeShort}) — Silencio na linha. Otimos pings de 1200 baud.`;
  if (h < 12) return `BOM DIA (${clk.timeShort}) — SysOp offline, mural e arquivos liberados.`;
  if (h < 18) return `TARDE (${clk.timeShort}) — Pouco trafego. Aproveite seus turnos diarios.`;
  return `NOITE (${clk.timeShort}) — Horario de pico no CLUB-84. SysOp por perto.`;
}

function loadArcadeState() {
  const day = getClockDay();
  const base = {
    day,
    lastSimDay: day,
    turns: 12,
    chips: 100,
    score: 0,
    uploads: 0,
    minasWins: 0,
    bjWins: 0,
    pagedSysop: false,
    lastBusyKey: null,
    ranking: DEFAULT_RANKING.map((r) => ({ ...r })),
    messages: DEFAULT_MESSAGES.map((m) => ({ ...m }))
  };
  try {
    const raw = localStorage.getItem(ARCADE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const sameDay = parsed.day === day;
    return {
      ...base,
      ...parsed,
      day,
      turns: sameDay ? Number(parsed.turns ?? 12) : 12,
      chips: Math.max(20, Number(parsed.chips ?? 100)),
      score: Number(parsed.score ?? 0),
      uploads: Number(parsed.uploads ?? 0),
      minasWins: Number(parsed.minasWins ?? 0),
      bjWins: Number(parsed.bjWins ?? 0),
      pagedSysop: Boolean(parsed.pagedSysop),
      ranking: Array.isArray(parsed.ranking) && parsed.ranking.length ? parsed.ranking : base.ranking,
      messages: Array.isArray(parsed.messages) && parsed.messages.length ? parsed.messages : base.messages
    };
  } catch {
    return base;
  }
}

function saveArcadeState(s) {
  try {
    localStorage.setItem(ARCADE_KEY, JSON.stringify(s));
  } catch {}
}

function computePlayerTitle(st) {
  if (st.pagedSysop && st.uploads > 0) return 'SYSOP FRIEND';
  if (st.score >= 300) return 'SYSOP FRIEND';
  if (st.chips >= 160 || st.bjWins >= 2) return 'HIGH-ROLLER';
  if (st.minasWins >= 1) return 'SAPPER';
  return 'ROOKIE';
}

// Simulação orgânica de madrugada ao virar o dia no relógio do shared/bus.js
function simulateOvernightRanking(st) {
  const curDay = getClockDay();
  if (st.lastSimDay === curDay) return;

  const count = 1 + (Math.random() > 0.45 ? 1 : 0);
  const picks = [...st.ranking].sort(() => Math.random() - 0.5).slice(0, count);
  const prevScore = st.score;
  let overtookPlayer = null;

  picks.forEach((bot) => {
    const before = bot.score;
    const gain = 15 + Math.floor(Math.random() * 45);
    bot.score += gain;
    if (before <= prevScore && bot.score > prevScore) {
      overtookPlayer = bot;
    }
  });

  if (overtookPlayer) {
    st.messages.unshift({
      from: overtookPlayer.handle,
      date: curDay.slice(0, 5) + curDay.slice(-2),
      text: `Bati seu recorde agora (${overtookPlayer.score} pts)! Quero ver alcancar.`
    });
    if (st.messages.length > 12) st.messages.length = 12;
  }

  st.lastSimDay = curDay;
  saveArcadeState(st);
}

// Linha ocupada ocasional em janelas de pico (nunca bloqueia em tentativas seguidas)
export function checkArcadeBusyLine(ctx) {
  const clk = getClockSnapshot();
  const peak = (clk.hours >= 20 && clk.hours <= 22) || (clk.hours === 3 && clk.minutes <= 15);
  if (!peak) return false;

  const st = loadArcadeState();
  const attemptKey = `${clk.day}_${clk.hours}`;
  if (st.lastBusyKey === attemptKey) {
    return false; // já deu ocupado uma vez nessa faixa: garante conexão na próxima tentativa
  }
  if (Math.random() < 0.35) {
    st.lastBusyKey = attemptKey;
    saveArcadeState(st);
    ctx?.printLine?.('BUSY — Linha ocupada no pico de acessos. Tente discar novamente.');
    return true;
  }
  return false;
}

let activeGame = null; // null | 'MENU' | 'GAMES' | 'MINAS' | '21' | 'SENHA' | 'FORCA'
let gameData = null;

function showMainMenu(ctx) {
  const st = loadArcadeState();
  simulateOvernightRanking(st);
  const clk = getClockSnapshot();
  activeGame = 'MENU';
  gameData = null;
  ctx.printLine('');
  ctx.printLine('=== ARCADE-84 // MENU PRINCIPAL ===', 'term-inv');
  ctx.printLine(`  MOTD: ${getMotd(clk)}`);
  ctx.printLine(`  [${computePlayerTitle(st)}] FICHAS: ${st.chips} | TURNOS: ${st.turns} | PTS: ${st.score} | UL: ${st.uploads}`);
  ctx.printLine('  [D] Door Games (MINAS | 21 | SENHA | FORCA)');
  ctx.printLine('  [R] Ranking Geral (Hall da Fama)');
  ctx.printLine('  [F] Arquivos / Ratio (DL e UPLOAD)');
  ctx.printLine('  [M] Mensagens da Comunidade');
  ctx.printLine('  [A] Anuncios / Clubes');
  ctx.printLine('  [E] Em breve: Aventura em Texto');
  ctx.printLine('  [PAGE] Chamar SysOp   |   [EXIT] Desconectar');
}

function showGamesMenu(ctx) {
  const st = loadArcadeState();
  activeGame = 'GAMES';
  ctx.printLine('');
  ctx.printLine('=== DOOR GAMES ===', 'term-inv');
  ctx.printLine(`  Turnos restantes: ${st.turns} | Fichas: ${st.chips}`);
  ctx.printLine('  [1] MINAS  - Campo Minado 5x5 (ex.: B3 ou F B3)');
  ctx.printLine('  [2] 21     - Blackjack (aposte fichas)');
  ctx.printLine('  [3] SENHA  - Codigo de 4 digitos');
  ctx.printLine('  [4] FORCA  - Vocabulario de computacao/eletronica');
  ctx.printLine('  [5] VELHA  - Jogo da Velha (X vs O)');
  ctx.printLine('  [6] GTW    - Guerra Termonuclear');
  ctx.printLine('  [MENU] Voltar');
}

function addScoreAndSpendTurn(points, ctx, patch = {}) {
  const st = loadArcadeState();
  st.score += points;
  st.turns = Math.max(0, st.turns - 1);
  if (patch.minasWin) st.minasWins = (st.minasWins || 0) + 1;
  if (patch.bjWin) st.bjWins = (st.bjWins || 0) + 1;
  saveArcadeState(st);
  if (points > 0) ctx.printLine(`  +${points} pts! Total: ${st.score} (turnos: ${st.turns})`);
}

// --- 1. MINAS (5x5, 5 minas) ---
function startMinas(ctx) {
  const st = loadArcadeState();
  if (st.turns <= 0) {
    ctx.printLine('Sem turnos diarios restantes.');
    showGamesMenu(ctx);
    return;
  }
  const size = 5;
  const mines = new Set();
  while (mines.size < 5) {
    mines.add(`${Math.floor(Math.random() * size)},${Math.floor(Math.random() * size)}`);
  }
  gameData = { size, mines, revealed: new Set(), flags: new Set() };
  activeGame = 'MINAS';
  ctx.printLine('');
  ctx.printLine('=== MINAS 5x5 (5 MINAS) ===');
  ctx.printLine('Digite coordenada (ex.: B3) para abrir, F B3 para bandeira, ou MENU.');
  renderMinas(ctx);
}

function countAdjMines(r, c, data) {
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (data.mines.has(`${r + dr},${c + dc}`)) n++;
    }
  }
  return n;
}

function renderMinas(ctx) {
  ctx.printLine('    A B C D E');
  for (let r = 0; r < gameData.size; r++) {
    let line = ` ${r + 1}  `;
    for (let c = 0; c < gameData.size; c++) {
      const k = `${r},${c}`;
      if (gameData.flags.has(k)) line += 'F ';
      else if (!gameData.revealed.has(k)) line += '. ';
      else if (gameData.mines.has(k)) line += '* ';
      else line += `${countAdjMines(r, c, gameData)} `;
    }
    ctx.printLine(line);
  }
}

function handleMinas(input, ctx) {
  const upper = input.toUpperCase();
  if (upper === 'MENU') { showGamesMenu(ctx); return; }
  const isFlag = upper.startsWith('F ');
  const coord = (isFlag ? upper.slice(2) : upper).trim();
  const m = coord.match(/^([A-E])([1-5])$/);
  if (!m) {
    ctx.printLine('Coordenada invalida. Use A1..E5 (ou F A1).');
    return;
  }
  const c = m[1].charCodeAt(0) - 65;
  const r = Number(m[2]) - 1;
  const key = `${r},${c}`;

  if (isFlag) {
    if (gameData.flags.has(key)) gameData.flags.delete(key);
    else gameData.flags.add(key);
    renderMinas(ctx);
    return;
  }

  if (gameData.mines.has(key)) {
    gameData.mines.forEach((mk) => gameData.revealed.add(mk));
    renderMinas(ctx);
    ctx.printLine('BOOM! Voce acertou uma mina.');
    addScoreAndSpendTurn(0, ctx);
    showGamesMenu(ctx);
    return;
  }

  gameData.revealed.add(key);
  renderMinas(ctx);

  const safeCells = gameData.size * gameData.size - gameData.mines.size;
  if (gameData.revealed.size >= safeCells) {
    ctx.printLine('VITORIA! Campo limpo!');
    addScoreAndSpendTurn(80, ctx, { minasWin: true });
    showGamesMenu(ctx);
  }
}

// --- 2. BLACKJACK (21) ---
function drawCard() {
  return Math.min(10, Math.floor(Math.random() * 13) + 1);
}

function handSum(hand) {
  let sum = hand.reduce((a, b) => a + b, 0);
  const aces = hand.filter((c) => c === 1).length;
  for (let i = 0; i < aces; i++) {
    if (sum + 10 <= 21) sum += 10;
  }
  return sum;
}

function startBlackjack(ctx) {
  const st = loadArcadeState();
  if (st.turns <= 0) {
    ctx.printLine('Sem turnos diarios restantes.');
    showGamesMenu(ctx);
    return;
  }
  activeGame = '21';
  gameData = { stage: 'BET', bet: 10, player: [], dealer: [] };
  ctx.printLine('');
  ctx.printLine(`=== BLACKJACK (21) ===  Fichas: ${st.chips}`);
  ctx.printLine('Digite aposta (ex.: 20) ou MENU:');
}

function handleBlackjack(input, ctx) {
  const upper = input.toUpperCase();
  if (upper === 'MENU') { showGamesMenu(ctx); return; }
  const st = loadArcadeState();

  if (gameData.stage === 'BET') {
    const bet = Math.floor(Number(upper));
    if (!Number.isFinite(bet) || bet < 1 || bet > st.chips) {
      ctx.printLine(`Aposta invalida (1..${st.chips}).`);
      return;
    }
    gameData.bet = bet;
    gameData.player = [drawCard(), drawCard()];
    gameData.dealer = [drawCard(), drawCard()];
    gameData.stage = 'PLAY';
    ctx.printLine(`Suas cartas: [${gameData.player.join(', ')}] = ${handSum(gameData.player)}`);
    ctx.printLine(`Banca mostra: [${gameData.dealer[0]}, ?]`);
    ctx.printLine('Digite [H] Comprar ou [S] Parar:');
    return;
  }

  if (upper === 'H') {
    gameData.player.push(drawCard());
    const pSum = handSum(gameData.player);
    ctx.printLine(`Suas cartas: [${gameData.player.join(', ')}] = ${pSum}`);
    if (pSum > 21) {
      st.chips = Math.max(20, st.chips - gameData.bet);
      saveArcadeState(st);
      ctx.printLine(`ESTOUROU! Perdeu ${gameData.bet} fichas. Saldo: ${st.chips}`);
      addScoreAndSpendTurn(0, ctx);
      showGamesMenu(ctx);
    }
    return;
  }

  if (upper === 'S') {
    while (handSum(gameData.dealer) < 17) gameData.dealer.push(drawCard());
    const pSum = handSum(gameData.player);
    const dSum = handSum(gameData.dealer);
    ctx.printLine(`Banca: [${gameData.dealer.join(', ')}] = ${dSum}`);
    if (dSum > 21 || pSum > dSum) {
      st.chips += gameData.bet;
      saveArcadeState(st);
      ctx.printLine(`VITORIA! +${gameData.bet} fichas. Saldo: ${st.chips}`);
      addScoreAndSpendTurn(35 + gameData.bet, ctx, { bjWin: true });
    } else if (pSum === dSum) {
      ctx.printLine('EMPATE! Fichas devolvidas.');
      addScoreAndSpendTurn(5, ctx);
    } else {
      st.chips = Math.max(20, st.chips - gameData.bet);
      saveArcadeState(st);
      ctx.printLine(`DERROTA! -${gameData.bet} fichas. Saldo: ${st.chips}`);
      addScoreAndSpendTurn(0, ctx);
    }
    showGamesMenu(ctx);
    return;
  }

  ctx.printLine('Digite H (comprar), S (parar) ou MENU.');
}

// --- 3. SENHA (Codigo de 4 digitos) ---
function startSenha(ctx) {
  const st = loadArcadeState();
  if (st.turns <= 0) {
    ctx.printLine('Sem turnos diarios restantes.');
    showGamesMenu(ctx);
    return;
  }
  const secret = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  gameData = { secret, tries: 0, maxTries: 8 };
  activeGame = 'SENHA';
  ctx.printLine('');
  ctx.printLine('=== SENHA (4 DIGITOS) ===');
  ctx.printLine('Adivinhe o codigo de 4 digitos (8 tentativas). Ex.: 1234 ou MENU.');
}

function handleSenha(input, ctx) {
  const upper = input.toUpperCase();
  if (upper === 'MENU') { showGamesMenu(ctx); return; }
  if (!/^\d{4}$/.test(upper)) {
    ctx.printLine('Digite exatamente 4 digitos (ex.: 4821).');
    return;
  }
  gameData.tries++;
  const sec = gameData.secret;
  let exact = 0;
  const sRest = [];
  const gRest = [];
  for (let i = 0; i < 4; i++) {
    if (upper[i] === sec[i]) exact++;
    else { sRest.push(sec[i]); gRest.push(upper[i]); }
  }
  let partial = 0;
  gRest.forEach((ch) => {
    const idx = sRest.indexOf(ch);
    if (idx >= 0) { partial++; sRest.splice(idx, 1); }
  });

  ctx.printLine(`  [${gameData.tries}/${gameData.maxTries}] ${upper} -> EXATO: ${exact} | LUGAR ERRADO: ${partial}`);
  if (exact === 4) {
    const pts = Math.max(20, 100 - gameData.tries * 10);
    ctx.printLine(`SENHA DESCOBERTA: ${sec}!`);
    addScoreAndSpendTurn(pts, ctx);
    showGamesMenu(ctx);
  } else if (gameData.tries >= gameData.maxTries) {
    ctx.printLine(`FIM DE JOGO. A senha era ${sec}.`);
    addScoreAndSpendTurn(0, ctx);
    showGamesMenu(ctx);
  }
}

// --- 4. FORCA ---
function startForca(ctx) {
  const st = loadArcadeState();
  if (st.turns <= 0) {
    ctx.printLine('Sem turnos diarios restantes.');
    showGamesMenu(ctx);
    return;
  }
  const word = HANGMAN_WORDS[Math.floor(Math.random() * HANGMAN_WORDS.length)];
  gameData = { word, guessed: new Set(), misses: 0, maxMisses: 6 };
  activeGame = 'FORCA';
  ctx.printLine('');
  ctx.printLine('=== FORCA (COMPUTACAO / ELETRONICA) ===');
  renderForca(ctx);
}

function renderForca(ctx) {
  const masked = gameData.word.split('').map((ch) => (gameData.guessed.has(ch) ? ch : '_')).join(' ');
  ctx.printLine(`  PALAVRA: ${masked}   |   ERROS: ${gameData.misses}/${gameData.maxMisses}`);
  ctx.printLine(`  LETRAS : ${[...gameData.guessed].join(', ') || '-'}`);
}

function handleForca(input, ctx) {
  const upper = input.toUpperCase().trim();
  if (upper === 'MENU') { showGamesMenu(ctx); return; }
  if (!/^[A-Z]$/.test(upper)) {
    ctx.printLine('Digite uma unica letra (A-Z) ou MENU.');
    return;
  }
  if (gameData.guessed.has(upper)) {
    ctx.printLine('Letra ja tentada.');
    return;
  }
  gameData.guessed.add(upper);
  if (!gameData.word.includes(upper)) gameData.misses++;
  renderForca(ctx);

  const won = gameData.word.split('').every((ch) => gameData.guessed.has(ch));
  if (won) {
    ctx.printLine(`ACERTOU! "${gameData.word}"`);
    addScoreAndSpendTurn(65, ctx);
    showGamesMenu(ctx);
  } else if (gameData.misses >= gameData.maxMisses) {
    ctx.printLine(`ENFORCADO! A palavra era: ${gameData.word}`);
    addScoreAndSpendTurn(0, ctx);
    showGamesMenu(ctx);
  }
}

// --- 5. JOGO DA VELHA (3x3 ASCII) ---
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function checkVelhaWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] !== ' ' && board[a] === board[b] && board[b] === board[c]) {
      return board[a];
    }
  }
  return board.includes(' ') ? null : 'EMPATE';
}

function pickVelhaAiMove(board) {
  // 1. Vencer se possível
  for (let i = 0; i < 9; i++) {
    if (board[i] === ' ') {
      board[i] = 'O';
      if (checkVelhaWinner(board) === 'O') { board[i] = ' '; return i; }
      board[i] = ' ';
    }
  }
  // 2. Bloquear jogador
  for (let i = 0; i < 9; i++) {
    if (board[i] === ' ') {
      board[i] = 'X';
      if (checkVelhaWinner(board) === 'X') { board[i] = ' '; return i; }
      board[i] = ' ';
    }
  }
  // 3. Centro, cantos ou livre
  const pref = [4, 0, 2, 6, 8, 1, 3, 5, 7];
  return pref.find((i) => board[i] === ' ') ?? -1;
}

function renderVelha(ctx) {
  const b = gameData.board;
  const cell = (i) => (b[i] === ' ' ? String(i + 1) : b[i]);
  ctx.printLine(`   ${cell(0)} | ${cell(1)} | ${cell(2)}`);
  ctx.printLine('  ---+---+---');
  ctx.printLine(`   ${cell(3)} | ${cell(4)} | ${cell(5)}`);
  ctx.printLine('  ---+---+---');
  ctx.printLine(`   ${cell(6)} | ${cell(7)} | ${cell(8)}`);
}

function startVelha(ctx) {
  gameData = { board: Array(9).fill(' ') };
  activeGame = 'VELHA';
  ctx.printLine('');
  ctx.printLine('=== JOGO DA VELHA (VOCE = X | ARCADE-84 = O) ===');
  ctx.printLine('Digite 1..9 para marcar ou MENU:');
  renderVelha(ctx);
}

function handleVelha(input, ctx) {
  const upper = input.toUpperCase().trim();
  if (upper === 'MENU') { showGamesMenu(ctx); return; }
  const pos = Number(upper) - 1;
  if (!/^[1-9]$/.test(upper) || gameData.board[pos] !== ' ') {
    ctx.printLine('Jogada invalida. Escolha uma casa livre (1..9) ou MENU.');
    return;
  }
  gameData.board[pos] = 'X';
  let res = checkVelhaWinner(gameData.board);
  if (!res) {
    const ai = pickVelhaAiMove(gameData.board);
    if (ai >= 0) gameData.board[ai] = 'O';
    res = checkVelhaWinner(gameData.board);
  }
  renderVelha(ctx);
  if (res === 'X') {
    ctx.printLine('VITORIA! Voce venceu o computador!');
    addScoreAndSpendTurn(50, ctx);
    showGamesMenu(ctx);
  } else if (res === 'O') {
    ctx.printLine('DERROTA! A maquina venceu desta vez.');
    addScoreAndSpendTurn(0, ctx);
    showGamesMenu(ctx);
  } else if (res === 'EMPATE') {
    ctx.printLine('EMPATE! Velha.');
    addScoreAndSpendTurn(15, ctx);
    showGamesMenu(ctx);
  }
}

function showGtwRedirect(ctx) {
  ctx.printLine('');
  ctx.printLine('> ERRO: MODULO GTW NAO DISPONIVEL NESTE TERMINAL.');
  ctx.printLine('>');
  ctx.printLine('> O SysOp diz que da ultima vez que tentaram rodar isso aqui,');
  ctx.printLine('> o telefone da sala comecou a discar sozinho pro Pentagono.');
  ctx.printLine('>');
  ctx.printLine('> Se voce quer mesmo jogar, tenta ligar para:');
  ctx.printLine('> 555-???? (acho que o ano em que quase comecaram a Terceira Guerra Mundial)');
  ctx.printLine('> Ah, e se pedir login... tenta o nome do filho do professor.');
}

export function isArcadeNode(cleanNode) {
  return cleanNode === '5558421';
}

export function getArcadeExtraCommands() {
  return ['MENU', 'D', 'R', 'F', 'M', 'A', 'E', 'PAGE', 'DL <id>', 'UPLOAD <arq|SCORE>'];
}

export async function handleArcadeAction(cmd, args, state, ctx) {
  const full = [cmd, ...args].join(' ').trim();
  const upper = String(cmd || '').toUpperCase();

  // Dentro de um jogo ativo
  if (activeGame === 'MINAS') { handleMinas(full, ctx); return true; }
  if (activeGame === '21') { handleBlackjack(full, ctx); return true; }
  if (activeGame === 'SENHA') { handleSenha(full, ctx); return true; }
  if (activeGame === 'FORCA') { handleForca(full, ctx); return true; }
  if (activeGame === 'VELHA') { handleVelha(full, ctx); return true; }

  const fullUp = full.toUpperCase();
  if (fullUp === 'GLOBAL THERMONUCLEAR WAR' || fullUp === 'GUERRA TERMONUCLEAR' || fullUp === 'GUERRA TERMONUCLEAR GLOBAL' || upper === 'GTW') {
    showGtwRedirect(ctx);
    return true;
  }

  if (fullUp === 'JOGO DA VELHA' || upper === 'VELHA') {
    startVelha(ctx);
    return true;
  }

  if (activeGame === 'GAMES') {
    if (upper === '1' || upper === 'MINAS') { startMinas(ctx); return true; }
    if (upper === '2' || upper === '21' || upper === 'BLACKJACK' || upper === 'VINTEUM') { startBlackjack(ctx); return true; }
    if (upper === '3' || upper === 'SENHA') { startSenha(ctx); return true; }
    if (upper === '4' || upper === 'FORCA') { startForca(ctx); return true; }
    if (upper === '5' || upper === 'VELHA') { startVelha(ctx); return true; }
    if (upper === '6' || upper === 'GTW') { showGtwRedirect(ctx); return true; }
    if (upper === 'MENU') { showMainMenu(ctx); return true; }
    showGamesMenu(ctx);
    return true;
  }

  if (upper === 'MENU' || upper === 'ARCADE') {
    showMainMenu(ctx);
    return true;
  }

  if (upper === 'D') {
    showGamesMenu(ctx);
    return true;
  }

  if (upper === 'E') {
    ctx.printLine('');
    ctx.printLine('=== [E] AVENTURA EM TEXTO (EM BREVE) ===', 'term-inv');
    ctx.printLine('  "Voce acorda numa sala escura. Um modem pisca a leste."');
    ctx.printLine('  Modulo em preparacao pelo SysOp. Use MENU para voltar.');
    return true;
  }

  if (upper === 'PAGE') {
    const clk = getClockSnapshot();
    const online = clk.hours >= 18 || clk.hours <= 1;
    if (!online) {
      ctx.printLine(`SYSOP OFFLINE (${clk.timeShort}). Atendimento das 18:00 as 01:59.`);
      ctx.printLine('Deixe um recado no mural [M].');
      return true;
    }
    const st = loadArcadeState();
    st.pagedSysop = true;
    saveArcadeState(st);
    const reply = SYSOP_REPLIES[Math.floor(Math.random() * SYSOP_REPLIES.length)];
    ctx.printLine(`[SYSOP @ ${clk.timeShort}]: ${reply}`);
    return true;
  }

  if (upper === 'R') {
    const st = loadArcadeState();
    simulateOvernightRanking(st);
    const list = [
      ...st.ranking.map((r) => ({ ...r })),
      { handle: 'VOCE (TERM84)', score: st.score, title: computePlayerTitle(st) }
    ].sort((a, b) => b.score - a.score);
    ctx.printLine('=== HALL DA FAMA // ARCADE-84 ===', 'term-inv');
    list.forEach((r, i) => {
      const ttl = r.title || 'ROOKIE';
      ctx.printLine(`  #${i + 1}  ${r.handle.padEnd(14, ' ')}  ${String(r.score).padStart(4, ' ')} pts  [${ttl}]`);
    });
    return true;
  }

  if (upper === 'M') {
    const st = loadArcadeState();
    simulateOvernightRanking(st);
    ctx.printLine('=== MURAL DE MENSAGENS ===', 'term-inv');
    st.messages.forEach((m) => {
      ctx.printLine(`  [${m.date}] ${m.from}: ${m.text}`);
    });
    return true;
  }

  if (upper === 'A') {
    ctx.printLine('=== ANUNCIOS / CLUBES ===', 'term-inv');
    CLASSIFIEDS.forEach((c) => {
      ctx.printLine(`  [${c.tag}] ${c.title}`);
      ctx.printLine(`        ${c.text}`);
    });
    return true;
  }

  if (upper === 'F') {
    const st = loadArcadeState();
    ctx.printLine(`=== ARQUIVOS ARCADE-84 (RATIO UL: ${st.uploads}) ===`, 'term-inv');
    Object.entries(ARCADE_FILES).forEach(([id, f]) => {
      const lockTag = f.restricted && st.uploads < 1 ? ' [RATIO: ENVIE 1 UPLOAD]' : '';
      ctx.printLine(`  [${id}] ${f.title.padEnd(18, ' ')} (${f.content.length} B)${lockTag}`);
    });
    ctx.printLine('  Use: DL <id> [A:|B:]  |  UPLOAD <arq.txt|SCORE>');
    return true;
  }

  if (upper === 'UPLOAD' || upper === 'UL') {
    const target = (args[0] || '').trim();
    if (!target) {
      ctx.printLine('Uso: UPLOAD <arquivo.txt>  ou  UPLOAD SCORE');
      return true;
    }
    const st = loadArcadeState();
    if (target.toUpperCase() === 'SCORE') {
      if (st.score < 30) {
        ctx.printLine(`Score minimo para ratio: 30 pts (atual: ${st.score}).`);
        return true;
      }
      st.uploads = (st.uploads || 0) + 1;
      saveArcadeState(st);
      ctx.printLine(`Ratio atualizado via score! (UL: ${st.uploads}). Arquivos restritos liberados.`);
      return true;
    }
    const fname = target.toUpperCase();
    const found = state.drives[state.currentDrive]?.children?.[fname]
      || state.drives.A?.children?.[fname]
      || state.drives.B?.children?.[fname];
    if (!found || found.type !== 'file') {
      ctx.printLine(`Arquivo nao encontrado em A:/B: (${fname}).`);
      return true;
    }
    st.uploads = (st.uploads || 0) + 1;
    saveArcadeState(st);
    ctx.printLine(`Upload recebido: ${fname} (${(found.content || '').length} B). Ratio atualizado (UL: ${st.uploads}).`);
    return true;
  }

  if (upper === 'DL' || upper === 'DOWNLOAD') {
    const f = ARCADE_FILES[args[0]];
    if (!f) { ctx.printLine('Uso: DL <1..5> [A:|B:]'); return true; }
    const st = loadArcadeState();
    if (f.restricted && st.uploads < 1) {
      ctx.printLine('RATIO INSUFICIENTE. Envie um arquivo com UPLOAD <arq.txt> ou UPLOAD SCORE.');
      return true;
    }
    const drive = (args[1] || state.currentDrive || 'A').replace(':', '').toUpperCase();
    if (!['A', 'B'].includes(drive) || !checkDriveReady(drive, state, ctx)) return true;
    const usage = calcDiskUsage(state.drives[drive]);
    const free = Math.max(0, FLOPPY_CAPACITY_BYTES - usage.bytes);
    if (f.content.length > free) {
      ctx.printLine(`Espaco insuficiente em ${drive}: (${free} B livres).`);
      return true;
    }
    state.drives[drive].children[f.title] = {
      type: 'file',
      date: getDosDate(),
      readonly: false,
      hidden: false,
      content: f.content
    };
    saveAllStorage(state);
    ctx.printLine(`Arquivo salvo: ${drive}:\\${f.title} (${f.content.length} B).`);
    return true;
  }

  return false;
}
