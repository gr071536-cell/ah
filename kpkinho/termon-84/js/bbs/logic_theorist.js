export const LT_NODE_ID = '555-1956';

const DOCS = {
  MANIFESTO: [
    'MANIFESTO_LT.TXT (ARQUIVO 1956)',
    'OBJETIVO: PROVAR TEOREMAS POR BUSCA HEURISTICA, NAO POR FORCA BRUTA.',
    'HEURISTICA: PODAR RAMOS QUE AUMENTAM A DISTANCIA DO OBJETIVO.',
    'AUTORES: NEWELL, SIMON E SHAW (RAND / JOHNNIAC).',
  ].join('\n'),

  AXIOMAS: [
    'AXIOMAS_BASE.TXT',
    'OPERADORES: -> (IMPLICACAO), & (E), | (OU), ~ (NEGACAO), VARIAVEIS A, B, C.',
    'AX1: (A | A) -> A',
    'AX2: B -> (A | B)',
    'AX3: (A | B) -> (B | A)',
    'REGRAS: SUBSTITUICAO, MODUS PONENS, ENCADEAMENTO.',
  ].join('\n'),

  FALHA: [
    'RELATORIO_FALHA.LOG',
    'STATUS: INTERROMPIDO POR LIMITE DE PROFUNDIDADE.',
    'NOTAS: ARVORE EXCEDEU JANELA DE IMPRESSAO.',
    'OBS: TESTES DE LINGUAGEM NATURAL FORAM REDIRECIONADOS PARA 555-1966.',
  ].join('\n'),
};

const PRESETS = {
  '1': { label: 'A -> A', steps: ['SUBSTITUICAO', 'MODUS PONENS', 'Q.E.D.'] },
  '2': { label: '(A -> B) & A -> B', steps: ['ELIMINACAO', 'MODUS PONENS', 'Q.E.D.'] },
  '3': { label: '(A -> B) & (B -> C) -> (A -> C)', steps: ['ENCADEAMENTO', 'Q.E.D.'] },
};

function isAbsurdInput(raw) {
  const s = raw.trim().toLowerCase();
  if (!s) return 'VAZIO';
  if (/(hack|senha|bomba|bitcoin|pix)/.test(s)) return 'ESCOPO';
  if (/^(oi|ola|tudo bem|como vai|me ajuda|amor)/.test(s)) return 'COLOQUIAL';
  if (/1\s*\+\s*1\s*=\s*3|a\s*&\s*~a/.test(s)) return 'CONTRADICAO';
  if (!/^[a-z0-9\s\-&|~>()=]+$/i.test(s)) return 'LEXICO';
  return null;
}

export function createLogicTheoristSession() {
  let mode = 'MENU'; // MENU | PROVA
  let absurdStreak = 0;

  const menuText = () => [
    'RAND-LT56 // LABORATORIO DE LOGICA SIMBOLICA (1956)',
    '[1] EXECUTAR PROVA   [2] MANIFESTO_LT.TXT',
    '[3] AXIOMAS_BASE.TXT [4] RELATORIO_FALHA.LOG',
    'DIGITE 1-4, UMA EXPRESSAO (EX: A -> A) OU SAIR.',
  ].join('\n');

  function handleInput(input = '') {
    const cmd = input.trim();
    const upper = cmd.toUpperCase();

    if (upper === 'SAIR' || upper === 'BYE' || upper === 'EXIT') {
      return { done: true, output: 'CONEXAO ENCERRADA // RAND-LT56.' };
    }

    if (cmd === '2') return { done: false, output: DOCS.MANIFESTO };
    if (cmd === '3') return { done: false, output: DOCS.AXIOMAS };
    if (cmd === '4') return { done: false, output: DOCS.FALHA };

    if (cmd === '1') {
      mode = 'PROVA';
      return {
        done: false,
        output: [
          'MODO PROVA ATIVO. ESCOLHA [1] A->A, [2] MODUS PONENS, [3] ENCADEAMENTO',
          'OU DIGITE UMA FORMULA CURTA COM A, B, C, ->, &, |, ~.',
        ].join('\n'),
      };
    }

    if (PRESETS[cmd]) {
      absurdStreak = 0;
      const p = PRESETS[cmd];
      return {
        done: false,
        output: [
          `ALVO: ${p.label}`,
          'BUSCA HEURISTICA: [RAMO DESCARTADO - BACKTRACK x1]',
          ...p.steps.map((step, i) => `PASSO ${i + 1}: ${step}`),
        ].join('\n'),
      };
    }

    const kind = isAbsurdInput(cmd);
    if (kind) {
      absurdStreak += 1;
      const msgs = {
        VAZIO: 'ENTRADA VAZIA. NENHUMA ARVORE GERADA.',
        LEXICO: 'ERRO LEXICO // CARACTERE NAO RECONHECIDO.',
        COLOQUIAL: 'FALHA DE CATEGORIA: ENTRADA NAO FORMALIZADA. TENTE 555-1966.',
        ESCOPO: 'REJEITADO: DOMINIO FORA DO ESCOPO DO PRINCIPIA.',
        CONTRADICAO: 'AVISO: FORMA INCONSISTENTE DETECTADA. BUSCA ABORTADA.',
      };
      const extra =
        absurdStreak >= 3
          ? '\n[CARRETEL DE PAPEL: 4% RESTANTES // OPERADOR AUSENTE]'
          : '';
      return { done: false, output: msgs[kind] + extra };
    }

    absurdStreak = 0;
    return {
      done: false,
      output: [
        `EXPRESSAO: ${upper}`,
        'HEURISTICA: SUBSTITUICAO TENTATIVA -> SEM UNIFICACAO DIRETA.',
        'STATUS: [BACKTRACK] // TENTE 1, 2, 3 OU REVISE OS AXIOMAS.',
      ].join('\n'),
    };
  }

  return {
    nodeId: LT_NODE_ID,
    welcome: menuText(),
    handleInput,
    reset() {
      mode = 'MENU';
      absurdStreak = 0;
    },
  };
}

const LT_CLEAN_ID = LT_NODE_ID.replace(/\D/g, '');
let activeSession = null;

export function isLogicTheoristNode(cleanNode) {
  return String(cleanNode || '').replace(/\D/g, '') === LT_CLEAN_ID;
}

export function getLogicTheoristNode() {
  return {
    id: 'RAND-LT56',
    name: 'RAND-LT56 // LAB. LOGICA SIMBOLICA',
    baud: 300,
    users: {},
    banner: [
      '==========================================================',
      '  LAB. LOGICA SIMBOLICA // RAND-LT56 (300 BAUD)',
      '  TERMINAL DE PESQUISA HEURISTICA - PROJETO 1956',
      '=========================================================='
    ],
    files: {}
  };
}

export function startLogicTheoristSession(state, ctx) {
  activeSession = createLogicTheoristSession();
  state.mode = 'BBS';
  state.activeBBSId = LT_CLEAN_ID;
  state.bbsPendingUser = null;
  state.bbsRole = 'guest';
  ctx.printLine('');
  activeSession.welcome.split('\n').forEach((line) => ctx.printLine(line));
  ctx.setBusy(false);
}

export async function handleLogicTheoristInput(raw, state, ctx) {
  if (!activeSession) {
    activeSession = createLogicTheoristSession();
  }
  const result = activeSession.handleInput(String(raw || ''));
  if (result.output) {
    result.output.split('\n').forEach((line) => ctx.printLine(line));
  }
  if (result.done) {
    activeSession = null;
    return 'DISCONNECT';
  }
  return true;
}
