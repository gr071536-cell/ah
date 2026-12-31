// termon-84/js/os/cpd370.js
// Mainframe / TSO-CICS (CPD370.IMG, ADDR A000, CHK C94F)
// Terminal de bloco com formulários e barra inferior clicável PF1–PF12 (além das teclas F1–F12).

const PF_LABELS = [
  { key: 'PF1',  label: 'AJUDA' },
  { key: 'PF2',  label: 'FORM' },
  { key: 'PF3',  label: 'VOLTAR' },
  { key: 'PF4',  label: 'E-MAIL' },
  { key: 'PF5',  label: 'JOBS/SPOOL' },
  { key: 'PF6',  label: 'REF DOCS' },
  { key: 'PF7',  label: 'PG UP' },
  { key: 'PF8',  label: 'PG DN' },
  { key: 'PF9',  label: 'SUBMIT' },
  { key: 'PF10', label: 'VALID' },
  { key: 'PF11', label: 'CLS' },
  { key: 'PF12', label: 'ROM-MON' }
];

const MAIL = [
  { id: 'M01', from: 'OPER-02', date: '12/10/84', subj: 'Lote noturno / fita 04', body: 'Fita de backup montada no drive 2. Checar spool J044 apos 03:00.' },
  { id: 'M02', from: 'CPD-SUP', date: '13/10/84', subj: 'ABEND S0C7 no batch',   body: 'Job FOLHA_84 caiu em S0C7 (dados nao numericos). Corrigir cartao 14.' },
  { id: 'M03', from: 'ENG-RF',  date: '14/10/84', subj: 'Manutencao SW / K7',    body: 'Portadora de pacotes ativa em SW 10.110 MHz para carga via fita K7.' }
];

const JOBS = [
  { id: 'J041', name: 'CHK_REDE',  owner: 'SYSOP', status: 'OK',    code: 'RC=0000', log: 'ENLACE COM1 OK // 0 ERROS DE PARIDADE // 0.08s CPU' },
  { id: 'J042', name: 'SPOOL_ARC', owner: 'BATCH', status: 'OK',    code: 'RC=0000', log: 'SYSOUT-A ARQUIVADO EM FITA LTO-84 (18 BLOCOS)' },
  { id: 'J043', name: 'FOLHA_84',  owner: 'CONTB', status: 'ABEND', code: 'S0C7',    log: 'ABEND S0C7: DATA EXCEPTION EM REGISTRO 00414 / CARTAO 14 INVALIDO' },
  { id: 'J044', name: 'VHF_INDEX', owner: 'OPER4', status: 'ABEND', code: 'S806',    log: 'ABEND S806: MODULO MOD_IDX NAO ENCONTRADO NA BIBLIOTECA SYS1.LINKLIB' }
];

const REF_TABLES = [
  {
    name: 'TAB_ABEND.REF',
    lines: [
      'S0C1 : OPERATION EXCEPTION (instrucao invalida)',
      'S0C4 : PROTECTION EXCEPTION (acesso fora de particao)',
      'S0C7 : DATA EXCEPTION (campo numerico corrompido)',
      'S806 : MODULE NOT FOUND (biblioteca ausente)',
      'U100 : ERRO DE CHECKSUM EM FITA DE ENTRADA'
    ]
  },
  {
    name: 'PARTICOES.TBL',
    lines: [
      'A000 : CPD-370 (TSO-CICS)    CHK C94F',
      'B000 : RT-84 (TELEMETRIA)    CHK 7E10',
      'C000 : PKT-NET (PACOTES)     CHK 3D88',
      'F000 : ROM-MON v2.1          INTERNO'
    ]
  }
];

let currentView = 'HOME';
let jobSeq = 45;
let pfBarEl = null;

function ensurePfBar(state, ctx) {
  if (pfBarEl && pfBarEl.isConnected) return pfBarEl;
  const host = ctx.dom?.crtScreen || document.body;
  const bar = document.createElement('div');
  bar.id = 'cpd370-pfbar';
  bar.style.cssText = [
    'position:absolute',
    'left:0',
    'right:0',
    'bottom:0',
    'z-index:25',
    'display:grid',
    'grid-template-columns:repeat(6, minmax(0, 1fr))',
    'gap:3px',
    'padding:5px 8px',
    'background:rgba(0,0,0,0.92)',
    'border-top:1px solid var(--phosphor-dim, #1a6629)',
    'font-family:inherit'
  ].join(';');

  PF_LABELS.forEach(({ key, label }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `${key} ${label}`;
    btn.style.cssText = [
      'background:transparent',
      'color:var(--phosphor, #33ff66)',
      'border:1px solid var(--phosphor-dim, #1a6629)',
      'font-family:inherit',
      'font-size:13px',
      'padding:2px 4px',
      'cursor:pointer',
      'text-align:center',
      'white-space:nowrap',
      'overflow:hidden',
      'text-overflow:ellipsis'
    ].join(';');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleCpd370Command(key, state, ctx);
    });
    bar.appendChild(btn);
  });

  host.appendChild(bar);
  pfBarEl = bar;
  return bar;
}

export function hideCpd370PfBar() {
  if (pfBarEl) pfBarEl.style.display = 'none';
}

function renderHome(ctx) {
  currentView = 'HOME';
  ctx.dom.outputLog.innerHTML = '';
  ctx.printLine('╔════════════════════════════════════════════════════════╗', 'term-inv');
  ctx.printLine('║  CPD-370 // TSO-CICS MAINFRAME  [ADDR A000 | CHK C94F] ║', 'term-inv');
  ctx.printLine('╚════════════════════════════════════════════════════════╝', 'term-inv');
  ctx.printLine('  PARTICAO: SYSCICS-A    TERMINAL: 3270-BLK    MODO: BLOCO');
  ctx.printLine('  --------------------------------------------------------');
  ctx.printLine('  [PF1]  AJUDA / MAPA DE CAMPOS');
  ctx.printLine('  [PF4]  E-MAILS DA COMUNIDADE / CPD');
  ctx.printLine('  [PF5]  FILA DE JOBS / SPOOL (LOGS E CODIGOS ABEND)');
  ctx.printLine('  [PF6]  ARQUIVOS DE REFERENCIA (TABELAS FIXAS)');
  ctx.printLine('  [PF9]  SUBMETER NOVO JOB BATCH');
  ctx.printLine('  [PF12] SAIR PARA O ROM-MON');
  ctx.printLine('');
  ctx.printLine('  Use as teclas F1-F12 ou clique na barra PF abaixo.');
  ctx.printLine('');
}

export function startCpd370(state, ctx) {
  state.osType = 'CPD370';
  state.mode = 'OS_CPD370';
  const bar = ensurePfBar(state, ctx);
  bar.style.display = 'grid';
  renderHome(ctx);
  ctx.setBusy(false);
}

export function handleCpd370Command(raw, state, ctx) {
  const parts = String(raw || '').trim().split(/\s+/);
  const cmd = (parts[0] || '').toUpperCase();
  const args = parts.slice(1);

  if (cmd === 'PF1' || cmd === 'HELP') {
    currentView = 'HELP';
    ctx.printLine('');
    ctx.printLine('=== [PF1] MAPA DE CAMPOS / TECLAS DE FUNCAO ===', 'term-inv');
    ctx.printLine('  PF1  AJUDA / MAPA DE CAMPOS    PF7  PAGINA ANTERIOR');
    ctx.printLine('  PF2  FORMULARIO CICS REG-84    PF8  PROXIMA PAGINA');
    ctx.printLine('  PF3  VOLTAR / MENU PRINCIPAL   PF9  SUBMETER JOB');
    ctx.printLine('  PF4  E-MAILS DO CPD            PF10 VALIDAR SESSAO');
    ctx.printLine('  PF5  FILA DE JOBS / SPOOL      PF11 LIMPAR TELA');
    ctx.printLine('  PF6  ARQUIVOS DE REFERENCIA    PF12 SAIR -> ROM-MON');
    return;
  }

  if (cmd === 'PF2' || cmd === 'FORM') {
    currentView = 'FORM';
    ctx.printLine('');
    ctx.printLine('┌─ FORMULARIO CICS: REG-84 ────────────────────────────┐');
    ctx.printLine('│ ESTACAO : TERMON-84      CLASSE : A                  │');
    ctx.printLine(`│ JOBS    : ${String(JOBS.length).padEnd(2, ' ')} registrado(s)  SPOOL  : 412 KB LIVRE      │`);
    ctx.printLine('│ UNIDADE : SYSCICS-A      STATUS : OPERACIONAL        │');
    ctx.printLine('└──────────────────────────────────────────────────────┘');
    return;
  }

  if (cmd === 'PF3' || cmd === 'LOGOFF' || cmd === 'VOLTAR') {
    renderHome(ctx);
    return;
  }

  if (cmd === 'PF4' || cmd === 'MAIL') {
    currentView = 'MAIL';
    ctx.printLine('');
    ctx.printLine('=== [PF4] E-MAILS DA COMUNIDADE / CPD ===', 'term-inv');
    MAIL.forEach((m) => {
      ctx.printLine(`  [${m.id}] ${m.date}  DE:${m.from.padEnd(8, ' ')}  ${m.subj}`);
      ctx.printLine(`        ${m.body}`);
    });
    return;
  }

  if (cmd === 'PF5' || cmd === 'JOBS' || cmd === 'SPOOL') {
    currentView = 'SPOOL';
    ctx.printLine('');
    if (args[0]) {
      const target = args[0].toUpperCase();
      const job = JOBS.find((j) => j.id === target);
      if (!job) {
        ctx.printLine(`SPOOL: job '${target}' nao encontrado.`);
        return;
      }
      ctx.printLine(`=== SPOOL SYSOUT: ${job.id} (${job.name}) [${job.code}] ===`, 'term-inv');
      ctx.printLine(`  ${job.log}`);
      return;
    }
    ctx.printLine('=== [PF5] FILA DE JOBS / SPOOL ===', 'term-inv');
    JOBS.forEach((j) => {
      ctx.printLine(`  ${j.id}  ${j.name.padEnd(10, ' ')}  ${j.owner.padEnd(6, ' ')}  ${j.status.padEnd(6, ' ')}  ${j.code}`);
      ctx.printLine(`        LOG: ${j.log}`);
    });
    return;
  }

  if (cmd === 'PF6' || cmd === 'REF') {
    currentView = 'REF';
    ctx.printLine('');
    ctx.printLine('=== [PF6] ARQUIVOS DE REFERENCIA ===', 'term-inv');
    REF_TABLES.forEach((tbl) => {
      ctx.printLine(`  --- ${tbl.name} ---`);
      tbl.lines.forEach((l) => ctx.printLine(`    ${l}`));
    });
    return;
  }

  if (cmd === 'PF7' || cmd === 'PF8') {
    ctx.printLine(`[${cmd}] Vista atual: ${currentView} (fim do bloco).`);
    return;
  }

  if (cmd === 'PF9' || cmd === 'SUBMIT') {
    const jname = (args[0] || `BATCH_${jobSeq}`).toUpperCase().slice(0, 10);
    const id = `J0${jobSeq++}`;
    JOBS.push({
      id,
      name: jname,
      owner: 'TERM84',
      status: 'OK',
      code: 'RC=0000',
      log: `EXEC ${jname} // SYSOUT OK // 0.11s CPU`
    });
    ctx.printLine(`JOB ${id} (${jname}) SUBMETIDO -> RC=0000 [CONCLUIDO]`);
    return;
  }

  if (cmd === 'PF10' || cmd === 'VALID') {
    ctx.printLine('VALIDACAO 3270: PARTICAO A000 OK | CHECKSUM C94F OK');
    return;
  }

  if (cmd === 'PF11' || cmd === 'CLS' || cmd === 'CLEAR') {
    ctx.dom.outputLog.innerHTML = '';
    return;
  }

  if (cmd === 'PF12' || cmd === 'ROM' || cmd === 'EXIT' || cmd === 'REBOOT') {
    hideCpd370PfBar();
    state.osType = 'DOS';
    state.mode = 'SHELL';
    ctx.printLine('CPD-370: Sessao encerrada. Retornando ao ROM-MON...');
    ctx.printLine('=== ROM-MON v2.1 === (Use ROMMON LIST | VERIFY <img|bin> | BOOT <addr|id>)');
    ctx.setBusy(false);
    return;
  }

  ctx.printLine(`CPD-370: use PF1..PF12 (ou clique na barra PF inferior).`);
}
