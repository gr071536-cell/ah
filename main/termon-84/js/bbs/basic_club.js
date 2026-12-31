// termon-84/js/bbs/basic_club.js
// BBS CLUBE-BASIC :: BIT-GARAGEM 84 (555-0100) — Apostilas, Listagens .BAS, Desafios e SysOp BETO-84.
import { getClockSnapshot } from '../../../shared/bus.js';
import {
  FLOPPY_CAPACITY_BYTES,
  calcDiskUsage,
  checkDriveReady,
  getDosDate,
  saveAllStorage
} from '../fs.js';

const BASIC_CLUB_KEY = 'bancada84_basic_club_v1';

const APOSTILAS = {
  '1': {
    title: 'BASIC_01.TXT',
    content: [
      '================================================================',
      ' CLUBE-BASIC :: APOSTILA #01 :: BASIC_01.TXT',
      ' ASSUNTO: LINHAS, PRINT, INPUT, IF/THEN E GOSUB',
      '================================================================',
      '',
      '1. Numeracao de linhas (10, 20, 30...)',
      '   Sempre deixe espacos entre as linhas. Se esquecer um PRINT',
      '   no meio, voce encaixa em 15 sem reescrever o programa todo.',
      '',
      '2. PRINT e INPUT',
      '   - PRINT "OLA": imprime texto literal.',
      '   - PRINT X; Y: cola valores; virgula alinha em colunas.',
      '   - INPUT "NOME: "; N$: pausa e espera o usuario digitar.',
      '     Regra de ouro: strings levam $ no final (N$).',
      '',
      '3. IF / THEN',
      '   Desvia quando a condicao e verdadeira:',
      '   20 IF X > 10 THEN PRINT "ALTO"',
      '   40 IF A = 0 THEN GOTO 100',
      '',
      '4. GOTO vs GOSUB / RETURN',
      '   - GOTO pula seco (facil virar espaguete em codigo grande).',
      '   - GOSUB chama uma sub-rotina e o RETURN volta exatamente',
      '     para a linha seguinte. Use GOSUB para menus e validacao.',
      '',
      'Dica de bancada: sempre termine o fluxo principal com END',
      'antes das sub-rotinas, senao o programa "vaza" pra dentro',
      'delas sem ter sido chamado.'
    ].join('\n')
  },
  '2': {
    title: 'BASIC_02.TXT',
    content: [
      '================================================================',
      ' CLUBE-BASIC :: APOSTILA #02 :: BASIC_02.TXT',
      ' ASSUNTO: FOR/NEXT, ARRAYS E CACA A BUGS',
      '================================================================',
      '',
      '1. FOR / NEXT e STEP',
      '   10 FOR I = 1 TO 5',
      '   20   PRINT I',
      '   30 NEXT I',
      '   Com STEP -1 voce faz contagem regressiva.',
      '',
      '2. Arrays (DIM)',
      '   Se precisar de tabela/lista maior que o padrao, declare',
      '   antes de usar (ex.: DIM V(10)).',
      '',
      '3. Erros que todo mundo comete',
      '   - ?SYNTAX ERROR: aspas faltando, virgula trocada ou palavra',
      '     fora do dialeto do interpretador.',
      '   - ?NEXT WITHOUT FOR: fechou um laco que nunca abriu (ou',
      '     trocou a ordem de dois lacos aninhados).',
      '   - ?RETURN WITHOUT GOSUB: caiu numa sub-rotina via GOTO.',
      '   - Loop infinito: esqueceu de atualizar a variavel de parada',
      '     ou usou GOTO de volta pro INPUT errado.'
    ].join('\n')
  }
};

const LISTAGENS = {
  '1': {
    title: 'CONTAGEM.BAS',
    desc: 'Contador simples com FOR/NEXT',
    content: [
      '10 REM CONTAGEM REGRESSIVA - BIT-GARAGEM 84',
      '20 PRINT "INICIANDO CONTAGEM..."',
      '30 FOR I = 10 TO 1 STEP -1',
      '40 PRINT I',
      '50 NEXT I',
      '60 PRINT "PRONTO!"',
      '70 END'
    ].join('\n')
  },
  '2': {
    title: 'ADIVINHA.BAS',
    desc: 'Jogo de adivinhar numero com tentativas',
    content: [
      '10 REM ADIVINHA O NUMERO (1-20)',
      '20 LET S = 13',
      '30 LET T = 0',
      '40 INPUT "PALPITE: "; P',
      '50 LET T = T + 1',
      '60 IF P = S THEN GOTO 100',
      '70 IF P < S THEN PRINT "MAIOR!"',
      '80 IF P > S THEN PRINT "MENOR!"',
      '90 GOTO 40',
      '100 PRINT "ACERTOU EM "; T; " TENTATIVA(S)!"',
      '110 END'
    ].join('\n')
  },
  '3': {
    title: 'TABUADA.BAS',
    desc: 'Tabuada de 1 a 10 com FOR aninhado',
    content: [
      '10 REM TABUADA 1 A 10 - CLUBE-BASIC',
      '20 FOR A = 1 TO 10',
      '30 PRINT "=== TABUADA DO "; A; " ==="',
      '40 FOR B = 1 TO 10',
      '50 PRINT A; " X "; B; " = "; A * B',
      '60 NEXT B',
      '70 NEXT A',
      '80 END'
    ].join('\n')
  },
  '4': {
    title: 'DOUTOR.BAS',
    desc: 'Mini conversa didatica estilo ELIZA',
    content: [
      '10 REM DOUTOR.BAS - CONVERSA SIMPLES (CLUBE-BASIC)',
      '20 PRINT "=== DOUTOR BASIC ==="',
      '30 PRINT "DIGITE OI, TRISTE, CANSADO, COMPUTADOR, SONHO OU SAIR."',
      '40 INPUT "VOCE: "; T$',
      '50 IF T$ = "SAIR" THEN GOTO 200',
      '60 IF T$ = "OI" THEN GOSUB 300',
      '70 IF T$ = "TRISTE" THEN GOSUB 320',
      '80 IF T$ = "CANSADO" THEN GOSUB 340',
      '90 IF T$ = "COMPUTADOR" THEN GOSUB 360',
      '100 IF T$ = "SONHO" THEN GOSUB 380',
      '110 IF T$ <> "OI" AND T$ <> "TRISTE" AND T$ <> "CANSADO" AND T$ <> "COMPUTADOR" AND T$ <> "SONHO" THEN PRINT "DOUTOR: CONTE-ME MAIS SOBRE ISSO."',
      '120 GOTO 40',
      '200 PRINT "DOUTOR: ATE A PROXIMA SESSAO."',
      '210 END',
      '300 REM SUB-ROTINAS DE RESPOSTA',
      '310 PRINT "DOUTOR: OLA! COMO ESTA HOJE?"',
      '315 RETURN',
      '320 PRINT "DOUTOR: POR QUE VOCE SE SENTE TRISTE?"',
      '330 RETURN',
      '340 PRINT "DOUTOR: HA QUANTO TEMPO ESTA CANSADO?"',
      '350 RETURN',
      '360 PRINT "DOUTOR: O QUE O COMPUTADOR LEMBRA A VOCE?"',
      '370 RETURN',
      '380 PRINT "DOUTOR: O QUE ACONTECEU NESSE SONHO?"',
      '390 RETURN'
    ].join('\n')
  }
};

const MURAL = [
  { from: 'LUIZ_84',  date: '11/10/84', text: 'Meu GOSUB repetia o menu sem parar... faltava um END antes da linha 100.' },
  { from: 'MARCIA',   date: '12/10/84', text: 'Confiram o espaco livre em B: com CHKDSK antes de baixar TABUADA.BAS.' },
  { from: 'GUTO',     date: '13/10/84', text: 'Tomei 4 ?SYNTAX ERROR seguidos por esquecer as aspas no PRINT.' },
  { from: 'PEDRO_B',  date: '13/10/84', text: 'Alguem mais usa GOTO com numero de linha de 10 em 10 e depois falta linha?' },
  { from: 'BETO-84',  date: '14/10/84', text: 'Calma, gurizada: o erro quase sempre ta entre a cadeira e o teclado. REM RISO.' },
  { from: 'MARCIA',   date: '14/10/84', text: 'Curiosidade historica: o ramal 555-1956 roda um simulador de logica simbolica dos anos 50 (RAND-LT56).' }
];

const CHALLENGES = {
  '1': {
    prompt: '10 LET X=2\n20 FOR I=1 TO 3\n30 LET X=X+I\n40 NEXT I\n50 PRINT X\nQual valor e impresso?',
    answer: '8'
  },
  '2': {
    prompt: '10 LET A=10\n20 IF A>5 THEN LET A=A-4\n30 PRINT A*2\nQual valor e impresso?',
    answer: '12'
  },
  '3': {
    prompt: '10 FOR I=6 TO 2 STEP -2\n20 NEXT I\nQuantas vezes o laco executa?',
    answer: '3'
  }
};

let activeChallengeId = null;

function loadClubState() {
  try {
    const raw = localStorage.getItem(BASIC_CLUB_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      downloaded: Array.isArray(parsed?.downloaded) ? parsed.downloaded : [],
      solved: Array.isArray(parsed?.solved) ? parsed.solved : []
    };
  } catch {
    return { downloaded: [], solved: [] };
  }
}

function saveClubState(st) {
  try {
    localStorage.setItem(BASIC_CLUB_KEY, JSON.stringify(st));
  } catch {}
}

function saveFileToDisk(fileDef, driveArg, state, ctx) {
  const drive = (driveArg || state.currentDrive || 'A').replace(':', '').toUpperCase();
  if (!['A', 'B'].includes(drive) || !checkDriveReady(drive, state, ctx)) return;
  const usage = calcDiskUsage(state.drives[drive]);
  const free = Math.max(0, FLOPPY_CAPACITY_BYTES - usage.bytes);
  if (fileDef.content.length > free) {
    ctx.printLine(`Espaco insuficiente em ${drive}: (${free} B livres).`);
    return;
  }
  state.drives[drive].children[fileDef.title] = {
    type: 'file',
    date: getDosDate(),
    readonly: false,
    hidden: false,
    content: fileDef.content
  };
  saveAllStorage(state);
  const st = loadClubState();
  if (!st.downloaded.includes(fileDef.title)) {
    st.downloaded.push(fileDef.title);
    saveClubState(st);
  }
  ctx.printLine(`Salvo em ${drive}:\\${fileDef.title} (${fileDef.content.length} B).`);
}

function showMenu(state, ctx) {
  const drive = state.currentDrive || 'A';
  const used = state.drives?.[drive] ? calcDiskUsage(state.drives[drive]).bytes : 0;
  const free = Math.max(0, FLOPPY_CAPACITY_BYTES - used);
  activeChallengeId = null;
  ctx.printLine('');
  ctx.printLine('================================================================');
  ctx.printLine('   CLUBE-BASIC :: BIT-GARAGEM 84 (LISTAGENS & APOSTILAS)');
  ctx.printLine('   DIALECTO: BASIC-84   |   MODO: 40/80 COL   |   SYSOP: BETO-84');
  ctx.printLine(`   EDICAO: #04   |   MEM LIVRE (${drive}:): ${free} B`);
  ctx.printLine('================================================================');
  ctx.printLine(' [A] Apostilas & Comandos (.TXT para ler/baixar)');
  ctx.printLine(' [L] Biblioteca de Listagens (.BAS para baixar em A:/B:)');
  ctx.printLine(' [M] Mural da Gurizada (Duvidas, Bugs e Treta de GOTO)');
  ctx.printLine(' [D] Desafios Rapidos (Mini-problemas de logica em BASIC)');
  ctx.printLine(' [P] Chamar SysOp (BETO-84)');
  ctx.printLine(' [Q] Desconectar');
  ctx.printLine('----------------------------------------------------------------');
}

export function isBasicClubNode(cleanNode) {
  return cleanNode === '5550100';
}

export function getBasicClubExtraCommands() {
  return ['MENU', 'A', 'L', 'M', 'D', 'P', 'VIEW <id>', 'DL <id>', 'DLB <id>', 'DESAFIO <id>', 'Q'];
}

export async function handleBasicClubAction(cmd, args, state, ctx) {
  const upper = String(cmd || '').toUpperCase();

  // Resposta direta de desafio ativo
  if (activeChallengeId && upper !== 'MENU' && upper !== 'Q') {
    const ch = CHALLENGES[activeChallengeId];
    if (upper === ch.answer) {
      const st = loadClubState();
      if (!st.solved.includes(activeChallengeId)) {
        st.solved.push(activeChallengeId);
        saveClubState(st);
      }
      ctx.printLine(`CORRETO! Resposta: ${ch.answer}.  REM MANDOU BEM!`);
    } else {
      ctx.printLine(`Ops, deu diferente. Dica: rastreie a variavel linha a linha.  REM TENTA DE NOVO!`);
    }
    activeChallengeId = null;
    return true;
  }

  if (upper === 'MENU' || upper === 'BASIC') {
    showMenu(state, ctx);
    return true;
  }

  if (upper === 'A') {
    const st = loadClubState();
    ctx.printLine('');
    ctx.printLine('=== [A] APOSTILAS & COMANDOS ===', 'term-inv');
    Object.entries(APOSTILAS).forEach(([id, f]) => {
      const tag = st.downloaded.includes(f.title) ? ' [DL]' : '';
      ctx.printLine(`  [${id}] ${f.title.padEnd(14, ' ')} (${f.content.length} B)${tag}`);
    });
    ctx.printLine('  Use: VIEW <1|2>  |  DL <1|2> [A:|B:]');
    return true;
  }

  if (upper === 'VIEW') {
    const f = APOSTILAS[args[0]];
    if (!f) { ctx.printLine('Uso: VIEW <1|2>'); return true; }
    ctx.printLine('');
    ctx.printLine(f.content);
    return true;
  }

  if (upper === 'DL' || upper === 'DOWNLOAD') {
    const f = APOSTILAS[args[0]];
    if (!f) { ctx.printLine('Uso: DL <1|2> [A:|B:]'); return true; }
    saveFileToDisk(f, args[1], state, ctx);
    return true;
  }

  if (upper === 'L') {
    const st = loadClubState();
    ctx.printLine('');
    ctx.printLine('=== [L] BIBLIOTECA DE LISTAGENS (.BAS) ===', 'term-inv');
    Object.entries(LISTAGENS).forEach(([id, f]) => {
      const tag = st.downloaded.includes(f.title) ? ' [DL]' : '';
      ctx.printLine(`  [${id}] ${f.title.padEnd(14, ' ')} (${f.content.length} B) - ${f.desc}${tag}`);
    });
    ctx.printLine('  Use: VIEWB <1..4>  |  DLB <1..4> [A:|B:]');
    return true;
  }

  if (upper === 'VIEWB') {
    const f = LISTAGENS[args[0]];
    if (!f) { ctx.printLine('Uso: VIEWB <1..4>'); return true; }
    ctx.printLine('');
    ctx.printLine(`--- ${f.title} ---`, 'term-inv');
    ctx.printLine(f.content);
    return true;
  }

  if (upper === 'DLB') {
    const f = LISTAGENS[args[0]];
    if (!f) { ctx.printLine('Uso: DLB <1..4> [A:|B:]'); return true; }
    saveFileToDisk(f, args[1], state, ctx);
    return true;
  }

  if (upper === 'M') {
    ctx.printLine('');
    ctx.printLine('=== [M] MURAL DA GURIZADA ===', 'term-inv');
    MURAL.forEach((m) => {
      ctx.printLine(`  [${m.date}] ${m.from}: ${m.text}`);
    });
    return true;
  }

  if (upper === 'D') {
    const st = loadClubState();
    ctx.printLine('');
    ctx.printLine('=== [D] DESAFIOS RAPIDOS BASIC ===', 'term-inv');
    Object.keys(CHALLENGES).forEach((id) => {
      const ok = st.solved.includes(id) ? '[OK]' : '[  ]';
      ctx.printLine(`  ${ok} Desafio ${id}`);
    });
    ctx.printLine('  Use: DESAFIO <1..3>');
    return true;
  }

  if (upper === 'DESAFIO') {
    const id = args[0];
    const ch = CHALLENGES[id];
    if (!ch) { ctx.printLine('Uso: DESAFIO <1..3>'); return true; }
    activeChallengeId = id;
    ctx.printLine('');
    ctx.printLine(`--- DESAFIO #${id} ---`);
    ctx.printLine(ch.prompt);
    ctx.printLine('Digite sua resposta (numero):');
    return true;
  }

  if (upper === 'P' || upper === 'PAGE') {
    const clk = getClockSnapshot();
    if (clk.hours >= 14 && clk.hours <= 23) {
      ctx.printLine(`[BETO-84 @ ${clk.timeShort}]: Fala! Qualquer duvida de FOR/NEXT ou GOSUB, baixa a Apostila 1 e 2!  REM BONS CODIGOS!`);
    } else if (clk.hours < 6) {
      ctx.printLine(`[BETO-84 @ ${clk.timeShort}]: Ei, corujao! Deixa um recado no [M] que eu vejo de tarde.  REM VAI DORMIR!`);
    } else {
      ctx.printLine(`[BETO-84 @ ${clk.timeShort}]: To fora agora (trabalhando), mas o acervo .BAS ta todo liberado!  REM VOLTO JA!`);
    }
    return true;
  }

  if (upper === 'Q') {
    activeChallengeId = null;
    state.mode = 'SHELL';
    state.activeBBS = null;
    state.activeBBSId = null;
    state.bbsPendingUser = null;
    state.bbsRole = null;
    ctx.printLine('NO CARRIER.');
    return true;
  }

  return false;
}
