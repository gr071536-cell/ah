// termon-84/js/bbs/eliza.js
// LAB-PSY / ELIZA-66 (555-1966) — Estado e contador de desvios apenas em RAM (nada gravado no localStorage).

let deviationCount = 0;

const REFLECT_MAP = {
  eu: 'voce',
  voce: 'eu',
  meu: 'seu',
  minha: 'sua',
  meus: 'seus',
  minhas: 'suas',
  seu: 'meu',
  sua: 'minha',
  estou: 'esta',
  esta: 'estou',
  sou: 'e',
  sinto: 'sente',
  tenho: 'tem',
  quero: 'quer',
  posso: 'pode'
};

function reflectPronouns(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\sáéíóúâêôãõç]/gi, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => REFLECT_MAP[w] || w)
    .join(' ');
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function pickReply(norm, raw) {
  // Camada 4 — Outros ramais / Easter Eggs
  if (/\b(joshua|wopr|falken|gtw|guerra)\b/.test(norm)) {
    deviationCount++;
    return 'Simulacoes de conflito sao mais simples que pessoas. Volte para a sessao.';
  }
  if (/\b(arcade|jogo|jogos)\b/.test(norm)) {
    return 'Voce costuma buscar jogos quando prefere nao olhar para o que esta registrando?';
  }
  if (/\b(zine|static)\b/.test(norm)) {
    return 'Aquele mural mistura ficcao com pessoas que nao dormem.';
  }

  // Camada 3 — Referencias finas do Caso 01 (sem spoiler)
  if (/\b(frequencia|estranha|portadora|bipe|morse|fsk)\b/.test(norm)) {
    deviationCount++;
    return 'Frequencias nao costumam escolher ouvintes. O que faz voce achar que essa transmissao era para voce?';
  }
  if (/\b(relatorio|caso|anomalia|protocolo|log)\b/.test(norm)) {
    deviationCount++;
    return 'Relatorios sao feitos para conter o que nao deveria se repetir. Voce notou alguma data ou codigo fora de ordem?';
  }
  if (/\b(cpd|370|boot|rom|imagem)\b/.test(norm)) {
    deviationCount++;
    return 'Esse diretorio nao pertence ao experimento linguistico. Por que voce esta tentando acessa-lo por aqui?';
  }
  if (/\b(estatica|ruido|chiado)\b/.test(norm)) {
    deviationCount++;
    return 'A estatica raramente esta vazia. Tente isolar o que se repete antes de tirar conclusoes.';
  }

  // Camada 2 — Equipamentos e rotina da bancada
  if (/\b(radio|rf|onda|shortwave|ssb|bfo|clarifier)\b/.test(norm)) {
    deviationCount++;
    return 'Houve perda de sinal... ou voce ajustou o clarifier/BFO porque a voz parecia errada?';
  }
  if (/\b(tv|canal|antena|ghost)\b/.test(norm)) {
    deviationCount++;
    return 'Essa interferencia costuma aparecer depois que a programacao normal sai do ar?';
  }
  if (/\b(fita|k7|cassete|gravar)\b/.test(norm)) {
    deviationCount++;
    return 'Por que voce sente necessidade de registrar o que ouve?';
  }
  if (/\b(osciloscopio|scope|lissajous|traco)\b/.test(norm)) {
    deviationCount++;
    return 'Padroes repetitivos levam a mente a tentar transformar forma em sentido. O que o traco lembra?';
  }
  if (/\b(modem|bbs|ramal|linha)\b/.test(norm)) {
    deviationCount++;
    return 'Alguem do outro lado da linha pareceu responder rapido demais para voce?';
  }

  // Camada 1 — ELIZA classica (fachada de 1966 com reflexao de pronome)
  if (/\b(familia|pai|mae|irmao|irma)\b/.test(norm)) {
    return 'Conte-me mais sobre sua familia.';
  }
  if (/\b(medo|receio|assustad[oa])\b/.test(norm)) {
    return 'O que exatamente provoca esse medo em voce?';
  }
  if (/\b(sono|dormir|insonia|noite|sonho)\b/.test(norm)) {
    return 'A falta de descanso altera a forma como interpretamos sinais. Como tem sido suas noites?';
  }
  if (/\b(cansad[oa]|exaust[oa])\b/.test(norm)) {
    return 'Ha quanto tempo voce se sente cansado desse jeito?';
  }
  if (/\b(computador|maquina|programa|terminal)\b/.test(norm)) {
    return 'Por que um computador preocupa voce agora?';
  }

  const refl = reflectPronouns(raw);
  if (/\beu (sou|estou|sinto|tenho|quero)\b/.test(norm)) {
    return `Por que voce diz que ${refl}?`;
  }
  if (/\b(oi|ola|bom dia|boa tarde|boa noite)\b/.test(norm)) {
    return 'Ola. O que trouxe voce ao experimento linguistico hoje?';
  }

  const fallbacks = [
    'Conte-me mais sobre isso.',
    'Entendo. Continue elaborando.',
    'Por que isso e importante para voce agora?',
    'Como voce se sente ao dizer isso?'
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

export function isElizaNode(cleanNode) {
  return cleanNode === '5551966';
}

export function startElizaSession(state, ctx) {
  deviationCount = 0;
  state.mode = 'ELIZA';
  state.activeBBSId = '5551966';
  ctx.printLine('');
  ctx.printLine('==========================================================');
  ctx.printLine('  LAB-PSY // ELIZA-66 (TERMINAL DE CONVERSACAO v1.2)');
  ctx.printLine('  PROJETO ACADEMICO 1966 — DIGITE "SAIR" PARA ENCERRAR');
  ctx.printLine('==========================================================');
  ctx.printLine('');
  ctx.printLine('ELIZA> Ola. Qual e o problema que voce gostaria de discutir?');
  ctx.setBusy(false);
}

export function handleElizaInput(raw, state, ctx) {
  const input = String(raw || '').trim();
  const norm = normalize(input);

  if (!input) return;

  if (['sair', 'exit', 'quit', 'adeus', 'tchau', 'logoff'].includes(norm)) {
    deviationCount = 0;
    state.mode = 'SHELL';
    state.activeBBS = null;
    state.activeBBSId = null;
    ctx.printLine('ELIZA> Obrigada por participar da sessao.');
    ctx.printLine('NO CARRIER.');
    return;
  }

  const reply = pickReply(norm, input);
  ctx.printLine(`ELIZA> ${reply}`);
  if (deviationCount >= 2) {
    ctx.printLine('[NOTA: DESVIO TEMATICO REGISTRADO // PRIORIDADE: MONITORAR]', 'term-dim');
  }
}
