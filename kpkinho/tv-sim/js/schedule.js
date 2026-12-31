import { hashString, mulberry32, pick } from './rng.js';
import { getClockDate } from '../../shared/bus.js';

export function getBlockIndexAndRemaining(blockOffset, blockDurationSec = 30) {
  const nowSec = Math.floor(getClockDate().getTime() / 1000);
  const idx = Math.floor(nowSec / blockDurationSec) + blockOffset;
  const rem = blockDurationSec - (nowSec % blockDurationSec);
  return { idx, rem };
}

export function buildProgramForStation(stationId, blockOffset, blockDurationSec = 30) {
  const now = getClockDate();
  const dayStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const { idx } = getBlockIndexAndRemaining(blockOffset, blockDurationSec);
  const key = `${dayStr}|${idx}|${stationId}`;
  const rng = mulberry32(hashString(key));
  const hour = now.getHours();
  const mood = hour < 6 ? 'MADRUGADA' : hour < 12 ? 'MANHÃ' : hour < 18 ? 'TARDE' : 'NOITE';

  if (stationId === 'ch2') {
    const tpl = pick(rng, ['smpte', 'aviso', 'vinheta', 'comercial']);
    const slogans = [
      'FITAS VHS QUASRIUM — GRAVE O AMANHÃ!',
      'ANTENA PARABÓLICA BANCADA 84',
      'COMUNIDADE CPD-370 — DISQUE 370-0370',
      'SW 10.110 MHz — PACOTE PKT-NET NO AR'
    ];
    if (hour >= 22 || hour < 5) {
      slogans.push('LAB-PSY (555-1966) — SESSAO NOTURNA');
    }
    const titles = {
      smpte: 'Padrão SMPTE / PAL-M',
      aviso: 'Aviso de Manutenção',
      vinheta: 'Vinheta Rede 02',
      comercial: 'Intervalo Comercial'
    };
    return {
      key, stationId, tpl, mood,
      title: titles[tpl],
      slogan: pick(rng, slogans),
      accent: pick(rng, ['#facc15', '#38bdf8', '#4ade80', '#f472b6'])
    };
  }

  if (stationId === 'ch4') {
    const tpl = pick(rng, ['grid', 'crosshatch', 'freqtable', 'clock']);
    const titles = {
      grid: 'Calibração Geométrica',
      crosshatch: 'Padrão Crosshatch',
      freqtable: 'Tabela de Bandas VHF',
      clock: 'Relógio de Estúdio'
    };
    return { key, stationId, tpl, mood, title: titles[tpl], color: pick(rng, ['#ef4444', '#22d3ee', '#facc15', '#e5e7eb']) };
  }

  if (stationId === 'ch6') {
    const tpl = pick(rng, ['manchetes', 'economia', 'plantao', 'horacerta']);
    const headlines = [
      ['CHUVA MODERADA NO LITORAL', 'TEMPERATURAS EM QUEDA NO SUL'],
      ['NOVA LINHA DE ONIBUS NORTE', 'OBRAS NO VIADUTO AVANCAM'],
      ['SELECAO TREINA PARA AMISTOSO', 'INGRESSOS ESGOTAM EM 2 HORAS'],
      ['FEIRA DE ELETRONICA EM OUTUBRO', 'PAVILHAO ABRE AS 09:00']
    ];
    const titles = {
      manchetes: 'Jornal 06 — Manchetes',
      economia: 'Boletim Econômico',
      plantao: 'Resumo da Rodada',
      horacerta: 'Hora Certa VHF'
    };
    return {
      key, stationId, tpl, mood,
      title: titles[tpl],
      headlines: pick(rng, headlines),
      ticker: pick(rng, [
        'BR-116 SEM INTERDICOES • TRANSITO NORMAL NO CENTRO •',
        'RAMAIS LOCAIS: 555-0100 CLUBE-BASIC • 555-8421 ARCADE-84 • 555-7073 PY2-BBS • 555-1984 ZINE-84 •',
        'PREVISAO PARA AMANHA: SOL COM NUVENS • MIN 15 MAX 24 •'
      ]),
      accent: pick(rng, ['#f59e0b', '#38bdf8', '#e5e7eb'])
    };
  }

  if (stationId === 'ch7') {
    const tpl = pick(rng, ['boletim', 'esportes', 'sessao', 'comercial']);
    const slogans = [
      'JORNAL DA NOITE — EDICAO REGIONAL',
      'SESSAO CLASSICA — EM BREVE',
      'REDE VHF 07 — ESTUDIO NO AR',
      'CAMPEONATO LOCAL — MELHORES LANCES'
    ];
    const titles = {
      boletim: 'Boletim Local CH 07',
      esportes: 'Esportes VHF',
      sessao: 'Sessão da Emissora',
      comercial: 'Chamada de Programação'
    };
    const scoreA = Math.floor(rng() * 4);
    const scoreB = Math.floor(rng() * 4);
    return {
      key,
      stationId,
      tpl,
      mood,
      title: titles[tpl],
      slogan: pick(rng, slogans),
      match: pick(rng, ['ATLETICO', 'NACIONAL', 'FERROVIARIO', 'UNIAO']) + ` ${scoreA} x ${scoreB} ` + pick(rng, ['PORTUGUESA', 'AMERICA', 'BOTAFOGO', 'GUARANI']),
      accent: pick(rng, ['#22c55e', '#38bdf8', '#facc15', '#e5e7eb'])
    };
  }

  if (stationId === 'ch9') {
    const tpl = pick(rng, ['cine', 'doc', 'musica', 'agenda']);
    const movies = [
      'NOITE DE CINEMA NACIONAL',
      'CLASSICOS DA DECADA DE 60',
      'CURTAS E ANIMACOES BR',
      'MOSTRA DE FOTOGRAFIA'
    ];
    const docs = [
      'CIENCIA EM CASA: ONDAS DE RADIO',
      'ARQUITETURA MODERNA NO BRASIL',
      'OS SEGREDOS DO OCEANO SUL',
      'ASTRONOMIA: O CEU DE OUTUBRO'
    ];
    const titles = {
      cine: 'Cine Clube 09',
      doc: 'Documentário Cultural',
      musica: 'Recital / Concerto',
      agenda: 'Agenda Cultural'
    };
    return {
      key,
      stationId,
      tpl,
      mood,
      title: titles[tpl],
      feature: tpl === 'doc' ? pick(rng, docs) : pick(rng, movies),
      accent: pick(rng, ['#22d3ee', '#a78bfa', '#f472b6', '#34d399'])
    };
  }

  if (stationId === 'ch11') {
    const cities = ['SP', 'RJ', 'PR', 'DF', 'MG', 'BA', 'RS', 'AM'];
    const states = ['LIMPO', 'SOL', 'NUBL.', 'CHUVA', 'VENTO', 'SECO'];
    const rows = [];
    for (let i = 0; i < 4; i++) {
      const c = cities[(i + Math.floor(rng() * cities.length)) % cities.length];
      const t = 14 + Math.floor(rng() * 21);
      rows.push([c, `${t}°C ${pick(rng, states)}`]);
    }
    return { key, stationId, tpl: 'weather', mood, title: `Rede Clima (${mood})`, rows, radarSpeed: 1.2 + rng() * 1.4 };
  }

  if (stationId === 'ch12') {
    const pages = [
      {
        page: 101,
        tpl: 'servico',
        title: 'Avisos ao Operador',
        heading: 'UTILITARIOS DA ESTACAO',
        lines: [
          'DIR / CHKDSK : CONFERIR ESPACO A:/B:',
          'TAPE STATUS  : LER CONTADOR DO K7',
          'ROMMON LIST  : VERIFICAR IMAGENS',
          'WAIT 5       : AVANCAR RELOGIO'
        ]
      },
      {
        page: 102,
        tpl: 'servico',
        title: 'Mesa & Controles',
        heading: 'ATALHOS DE BANCADA',
        lines: [
          'Alt+1 / Alt+2 : FOCAR OU RESTAURAR',
          'Alt+M         : ABRIR PASTA DE PAPEIS',
          'Q / E         : GIRAR ANTENA VHF',
          'Shift+SETAS   : SINTONIA FINA'
        ]
      },
      {
        page: 103,
        tpl: 'servico',
        title: 'Equipamentos',
        heading: 'NOTAS TECNICAS VHF/SW',
        lines: [
          'GRAVADOR K7  : REGISTRO DE PORTADORA',
          'RECEPTOR SSB : AJUSTE FINO VIA BFO',
          'OSCILOSCOPIO : MODO XY P/ FASE/ECO',
          'PATCHBAY     : CONFERIR ROTAS OUT->IN'
        ]
      },
      {
        page: 104,
        tpl: 'servico',
        title: 'Ramais Locais',
        heading: 'LISTA DE ASSINANTES',
        lines: [
          '555-0100 : CLUBE-BASIC (BASIC84)',
          '555-8421 : ARCADE-84 (GUEST/JOGAR)',
          '555-7073 : PY2-BBS (GUEST/QSO84)',
          '555-1984 : ZINE-84 (ANON/NOISE)'
        ]
      }
    ];
    const picked = pages[Math.abs(idx) % pages.length];
    return { key, stationId, mood, ...picked };
  }

  if (stationId === 'ch13') {
    const tpl = pick(rng, ['aula', 'grade', 'institucional']);
    const lessons = [
      ['TELEAULA 14: CIRCUITOS RLC', 'RESSONANCIA: f = 1 / (2pi*sqrt(LC))', 'SINTONIA EM VHF: 54 - 216 MHz'],
      ['TELEAULA 08: HISTORIA DO BRASIL', 'EXPANSAO FERROVIARIA NO SEC. XIX', 'EXERCICIOS NA PAGINA 42'],
      ['TELEAULA 22: MATEMATICA APLICADA', 'SENOS, COSSENOS E ONDAS PERIODICAS', 'REVISAO GERAL DO MODULO II']
    ];
    const institutionalNotice = [
      'LAB. LOGICA SIMBOLICA // RAND-LT56',
      'DEMONSTRADOR HEURISTICO (1956)',
      'ACESSO PUBLICO: DISQUE 555-1956'
    ];
    const titles = {
      aula: 'Teleaula Educativa',
      grade: 'Grade de Horários 13',
      institucional: 'TV Educativa 13'
    };
    return {
      key,
      stationId,
      tpl,
      mood,
      title: titles[tpl],
      lesson: tpl === 'institucional' ? institutionalNotice : pick(rng, lessons),
      accent: pick(rng, ['#38bdf8', '#fde047', '#4ade80'])
    };
  }

  return { key, stationId, tpl: stationId, mood, title: stationId.toUpperCase() };
}
