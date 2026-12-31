// termon-84/js/bbs/zine.js
// BBS de e-zine e cultura underground: ZINE-84 :: NOISE-LINE (555-1984).
import { getClockSnapshot } from '../../../shared/bus.js';
import {
  FLOPPY_CAPACITY_BYTES,
  calcDiskUsage,
  checkDriveReady,
  getDosDate,
  saveAllStorage
} from '../fs.js';

const ZINE_KEY = 'bancada84_zine_v1';

const BANNER_ART = [
  '================================================================',
  '   _______  ___  __   __ _______        ___  _  _',
  '  |___  / ||_ _| | \\ | ||  ____|       / _ \\| || |',
  '     / /  | | |  |  \\| || |__   _____ | (_) | || |_',
  '    / /   | | |  | . ` ||  __| |_____| \\__, |__   _|',
  '   / /__  | | |  | |\\  || |____          / /   | |',
  '  /_____||___|___|_| \\_||______|        /_/    |_|',
  '                :: NOISE-LINE :: EDICAO #07 ::',
  '================================================================'
];

const STATIC_QUOTES = [
  'se nao gostou da ortografia, reclame com a telebras.',
  'nao confie em nenhum relogio que brilha no escuro.',
  'se a linha cair, a culpa provavelmente e sua.',
  'edicao #07: mais ruido do que conteudo, como sempre.'
];

const ARTICLES = {
  '1': {
    title: 'A CONTA DE TELEFONE DE OUTUBRO',
    author: 'ANON-04',
    lines: [
      'Meus pais acharam que eu estava ligando pra fora do estado.',
      'Tentei explicar o que era um modem 1200 baud. Piorou.',
      'Agora so disco depois da meia-noite e rezo pro alto-falante',
      'estar em ATM0. Dica de ouro pra quem ainda mora em casa.'
    ]
  },
  '2': {
    title: 'O RELOGIO DA TV ATRASA DE PROPOSITO',
    author: 'VISITANTE',
    lines: [
      'Reparem no padrao de barras do CH 02 toda madrugada.',
      'Ele perde exatamente meio segundo quando a luz da rua pisca.',
      'Ninguem me convence que isso e so variacao de 60 Hz.',
      'Talvez estejam ganhando tempo pra alguma coisa. Ou so preguica.'
    ]
  },
  '3': {
    title: 'CONTO: ULTIMO DISQUETE DO ANDAR 9',
    author: 'K.S.',
    lines: [
      'Em 1997 nao havera mais papel, dizia o folheto da feira.',
      'O homem ligou o terminal e leu apenas uma frase na tela:',
      '  "DISCO NAO FORMATADO (A/R/I)?"',
      'Ele escolheu Ignorar. O monitor nunca mais desligou.'
    ]
  },
  '4': {
    title: 'CURIOSIDADE: POR QUE O MODEM GRITA?',
    author: 'STATIC',
    lines: [
      'Aquele chiado horrivel do handshake nao e defeito de linha.',
      'Sao dois computadores negociando quem vai falar mais rapido',
      'antes que a tia levante a extensao da cozinha e derrube tudo.',
      'Respeitem o protocolo. E mantenham o gancho no lugar.'
    ]
  }
};

const TEXTFILES = {
  '1': {
    title: 'CAFE_84.TXT',
    content: [
      '=== RECEITA: CAFE DE PROGRAMADOR (ED. #07) ===',
      '1. Passe o po pela segunda vez (economia).',
      '2. Esquente ate esquecer o gosto original.',
      '3. Tome olhando pro prompt piscando as 03:00.',
      'Efeito colateral: digitar DIR duas vezes seguidas.'
    ].join('\n')
  },
  '2': {
    title: 'NOISE07.TXT',
    content: [
      'NOISE-LINE // NOTAS DA EDICAO #07',
      '------------------------------------',
      'Recebemos 3 relatos de um bipe FSK estranho',
      'logo depois que o canal 4 sai do ar na madrugada.',
      'Ninguem mandou gravacao limpa ainda.',
      'Quem tiver fita K7 boa, confira o S-meter antes.'
    ].join('\n')
  },
  '3': {
    title: 'TV_GHOST.TXT',
    content: [
      'COMO DIFERENCIAR FANTASMA DE ECO REAL',
      '------------------------------------',
      '- Fantasma comum: some girando a antena poucos graus.',
      '- Eco lateral persistente: continua mesmo em angulo ruim.',
      '- Dica velha: anote sempre horario + azimute + canal.',
      '  (A memoria falha as 4 da manha.)'
    ].join('\n')
  }
};

const ASCII_GALLERY = {
  '1': {
    title: 'MONITOR CRT',
    lines: [
      '  .-------------------------.',
      '  | .---------------------. |',
      '  | | > _                 | |',
      '  | |                     | |',
      '  | |  NOISE-LINE #07     | |',
      '  | `---------------------\' |',
      '  |  [====]        (o) (o)  |',
      '  `-------------------------`',
      '       \\_______________/'
    ]
  },
  '2': {
    title: 'TORRE DE RADIO',
    lines: [
      '             ( * )',
      '            (( | ))',
      '               |',
      '              /|\\',
      '             / | \\',
      '            /__|__\\',
      '           /   |   \\',
      '          /____|____\\',
      '         |  TX 7050  |'
    ]
  },
  '3': {
    title: 'FITA CASSETE K7',
    lines: [
      '  +-----------------------------+',
      '  | [A]  NOISE-LINE MIX #07     |',
      '  |  ( (O) )  [|||||]  ( (O) )  |',
      '  |  \\_______________________/  |',
      '  +------o---o-------o---o------+'
    ]
  }
};

const ANON_WALL = [
  { tag: 'ANON-01', text: 'Ouvi um bipe FSK estranho em onda curta depois que a TV fechou.' },
  { tag: 'VISITANTE', text: 'Alguem bateu o recorde da ARCADE-84 hoje? Meu 21 ta triste.' },
  { tag: 'ANON-07', text: 'Recebi ocupado no 555-8421 as 21h. Na segunda tentativa foi.' },
  { tag: 'ANON-12', text: 'Alguem conhece o ramal CPD-370? Dizem que e coisa de gente grande.' },
  { tag: 'VISITANTE', text: 'Minha fita C-10 mascou ontem bem no meio da gravacao. Odio.' },
  { tag: 'ANON-03', text: 'Se o STATIC responder seu PAGE, tira foto da tela que e milagre.' }
];

const RUMORS = [
  'ARCADE-84  (555-8421) : Jogos e mural cheio. Evite ligar as 21h.',
  'PY2-BBS    (555-7073) : Pessoal de radioamador. So papo de antena e SFI.',
  'CPD-370    (370-0370) : Dizem que ainda roda mainframe velho com teclas PF.',
  'SW ??? MHz            : Depois das 00h UTC aparecem uns bipes sem dono.',
  'CH 04 VHF             : De vez em quando aparece um eco fora do normal.',
  'RAND-LT56 (555-1956)  : Terminal velho de logica. Dizem que migraram parte dos testes pro 555-1966.'
];

function loadZineState() {
  try {
    const raw = localStorage.getItem(ZINE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      readArticles: Array.isArray(parsed?.readArticles) ? parsed.readArticles : [],
      downloaded: Array.isArray(parsed?.downloaded) ? parsed.downloaded : []
    };
  } catch {
    return { readArticles: [], downloaded: [] };
  }
}

function saveZineState(st) {
  try {
    localStorage.setItem(ZINE_KEY, JSON.stringify(st));
  } catch {}
}

function printTopHeader(ctx) {
  const clk = getClockSnapshot();
  const quote = STATIC_QUOTES[clk.date % STATIC_QUOTES.length];
  BANNER_ART.forEach((l) => ctx.printLine(l));
  ctx.printLine(` ULTIMA ATUALIZACAO: ${clk.day} ${clk.timeShort} | MODO: SOMENTE LEITURA / ANONIMO`);
  ctx.printLine(` STATIC: "${quote}"`);
  ctx.printLine('----------------------------------------------------------------');
}

function showMenu(ctx) {
  ctx.printLine('');
  printTopHeader(ctx);
  ctx.printLine(' [Z] E-Zines & Edicoes (Artigos, Contos, Teorias)');
  ctx.printLine(' [T] Textfiles & Curiosidades (.TXT para ler/baixar)');
  ctx.printLine(' [G] Galeria ASCII (Arte e Banners de Epoca)');
  ctx.printLine(' [M] Mural Anonimo (Boatos, Relatos e Recados)');
  ctx.printLine(' [R] Ramais & Rumores (Outros nos / Frequencias)');
  ctx.printLine(' [P] Chamar SysOp (STATIC)');
  ctx.printLine(' [Q] Desconectar');
  ctx.printLine('----------------------------------------------------------------');
}

export function isZineNode(cleanNode) {
  return cleanNode === '5551984';
}

export function getZineExtraCommands() {
  return ['MENU', 'Z', 'T', 'G', 'M', 'R', 'P', 'READZ <id>', 'VIEW <id>', 'DL <id>', 'ART <id>', 'Q'];
}

export async function handleZineAction(cmd, args, state, ctx) {
  const upper = String(cmd || '').toUpperCase();

  if (upper === 'MENU' || upper === 'ZINE') {
    showMenu(ctx);
    return true;
  }

  if (upper === 'Z') {
    const st = loadZineState();
    ctx.printLine('');
    ctx.printLine('=== [Z] E-ZINES & EDICOES (#07) ===', 'term-inv');
    Object.entries(ARTICLES).forEach(([id, a]) => {
      const seen = st.readArticles.includes(id) ? '[LIDO]' : '      ';
      ctx.printLine(`  [${id}] ${seen} ${a.title}  (${a.author})`);
    });
    ctx.printLine('  Use: READZ <1..4>');
    return true;
  }

  if (upper === 'READZ') {
    const id = args[0];
    const art = ARTICLES[id];
    if (!art) { ctx.printLine('Uso: READZ <1..4>'); return true; }
    const st = loadZineState();
    if (!st.readArticles.includes(id)) {
      st.readArticles.push(id);
      saveZineState(st);
    }
    ctx.printLine('');
    ctx.printLine(`--- ${art.title} // POR ${art.author} ---`, 'term-inv');
    art.lines.forEach((l) => ctx.printLine(`  ${l}`));
    return true;
  }

  if (upper === 'T') {
    ctx.printLine('');
    ctx.printLine('=== [T] TEXTFILES (.TXT) ===', 'term-inv');
    Object.entries(TEXTFILES).forEach(([id, f]) => {
      ctx.printLine(`  [${id}] ${f.title.padEnd(14, ' ')} (${f.content.length} B)`);
    });
    ctx.printLine('  Use: VIEW <1..3>  |  DL <1..3> [A:|B:]');
    return true;
  }

  if (upper === 'VIEW') {
    const f = TEXTFILES[args[0]];
    if (!f) { ctx.printLine('Uso: VIEW <1..3>'); return true; }
    ctx.printLine('');
    ctx.printLine(`--- ${f.title} ---`, 'term-inv');
    ctx.printLine(f.content);
    return true;
  }

  if (upper === 'DL' || upper === 'DOWNLOAD') {
    const f = TEXTFILES[args[0]];
    if (!f) { ctx.printLine('Uso: DL <1..3> [A:|B:]'); return true; }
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
    const st = loadZineState();
    if (!st.downloaded.includes(f.title)) {
      st.downloaded.push(f.title);
      saveZineState(st);
    }
    ctx.printLine(`Salvo em ${drive}:\\${f.title} (${f.content.length} B).`);
    return true;
  }

  if (upper === 'G') {
    ctx.printLine('');
    ctx.printLine('=== [G] GALERIA ASCII ===', 'term-inv');
    Object.entries(ASCII_GALLERY).forEach(([id, g]) => {
      ctx.printLine(`  [${id}] ${g.title}`);
    });
    ctx.printLine('  Use: ART <1..3>');
    return true;
  }

  if (upper === 'ART') {
    const g = ASCII_GALLERY[args[0]];
    if (!g) { ctx.printLine('Uso: ART <1..3>'); return true; }
    ctx.printLine('');
    ctx.printLine(`--- ${g.title} ---`);
    g.lines.forEach((l) => ctx.printLine(l));
    return true;
  }

  if (upper === 'M') {
    const clk = getClockSnapshot();
    const offset = clk.date % ANON_WALL.length;
    ctx.printLine('');
    ctx.printLine('=== [M] MURAL ANONIMO (DESTAQUE DO DIA) ===', 'term-inv');
    for (let i = 0; i < ANON_WALL.length; i++) {
      const m = ANON_WALL[(offset + i) % ANON_WALL.length];
      const mark = i === 0 ? '*' : ' ';
      ctx.printLine(` ${mark}[${m.tag}] ${m.text}`);
    }
    return true;
  }

  if (upper === 'R') {
    ctx.printLine('');
    ctx.printLine('=== [R] RAMAIS & RUMORES ===', 'term-inv');
    RUMORS.forEach((r) => ctx.printLine(`  - ${r}`));
    return true;
  }

  if (upper === 'P' || upper === 'PAGE') {
    const clk = getClockSnapshot();
    if (clk.hours >= 1 && clk.hours <= 4) {
      ctx.printLine('[STATIC]: ainda acordado? ja leu o [T] ou vai ficar so piscando o cursor?');
    } else if (clk.hours >= 20 || clk.hours === 0) {
      ctx.printLine('[STATIC]: estou ocupado. se achou algo util, nao espalha muito.');
    } else {
      ctx.printLine('[STATIC]: sem resposta. (raramente atende antes das 20:00).');
    }
    return true;
  }

  if (upper === 'Q') {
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
