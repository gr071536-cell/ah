// shared/case01.js
// Concentra estado, narrativa, pistas, anomalias ocultas e encerramento do Caso 01.
export const CASE01_KEY = 'bancada84_case01_state_v1';

export const CASE01_HEX_MESSAGE =
  '112.80 MHz | AZM 285 deg | 04:20-04:35 | H-HOLD +18 V-HOLD -14';

export const CASE01_HEX_PAYLOAD =
  '31 31 32 2E 38 30 20 4D 48 7A 20 7C 20 41 5A 4D 20 32 38 35 20 64 65 67 20 7C 20 30 34 3A 32 30 2D 30 34 3A 33 35 20 7C 20 48 2D 48 4F 4C 44 20 2B 31 38 20 56 2D 48 4F 4C 44 20 2D 31 34';

export const CASE01_FINAL_NODE = '9091100';
export const CASE01_CONFIRM_TOKEN = 'H';

// Sinais fora do Canal 4 que o jogador descobre nos arquivos restritos e sintoniza manualmente
export const CASE01_HIDDEN_ANOMALIES = [
  {
    id: 'anom_a',
    freq: 94.40,
    bw: 1.8,
    angle: 140,
    startMin: 1 * 60 + 40,  // 01:40
    endMin: 1 * 60 + 55,    // 01:55
    targetHHold: 4,
    targetVHold: -6,
    isPrimary: false,
    lines: ['REPETIDOR SILENCIADO', 'SEM RETORNO NESTA JANELA', 'VERIFICAR 112.80 MHz']
  },
  {
    id: 'anom_b',
    freq: 112.80,
    bw: 1.8,
    angle: 285,
    startMin: 4 * 60 + 20,  // 04:20
    endMin: 4 * 60 + 35,    // 04:35
    targetHHold: 18,
    targetVHold: -14,
    isPrimary: true,
    lines: ['CONFIRME COM H']
  },
  {
    id: 'anom_c',
    freq: 158.60,
    bw: 1.8,
    angle: 60,
    startMin: 22 * 60 + 10, // 22:10
    endMin: 22 * 60 + 25,   // 22:25
    targetHHold: -8,
    targetVHold: 10,
    isPrimary: false,
    lines: ['SINAL DE BORDA', 'SEM CABECALHO VALIDO', 'ECO DESCARTADO']
  }
];

export const CASE01_DISPATCH_LINES = [
  '------------------------------------------------------------',
  'DESPACHO DE ROTINA // REDE DE MONITORAMENTO VHF-SUL',
  'REF: RLT-1014-04          DATA: 14/10/1984     HORA: 03:10',
  'DE:  SETOR-04 (TELEMETRIA)  PARA: TERMINAL BANCADA-84 [COM1]',
  '------------------------------------------------------------',
  'ASSUNTO: VARREDURA NOTURNA E ANOMALIA DE PORTADORA',
  '',
  '1. Canal 4 (67.25 MHz) registrou trem de pulsos fora do padrao',
  '   entre 03:11 e 03:19. Sem queda de sincronismo no monitor.',
  '2. Equipe de campo relatou eco lateral em azimute nao padrao',
  '   durante troca de turno; aguarda confirmacao do supervisor.',
  '3. Triagem e registro de ocorrencias: ramal 404-8821.',
  '   Acesso publico: GUEST / PUBLICO',
  '------------------------------------------------------------',
  'FIM DA TRANSMISSAO // CHECKSUM 0x4F8A OK'
];

const DEFAULT_STATE = {
  ringTriggered: false,
  faxReceived: false,
  faxSavedTo: null,
  discoveredTriagem: false,
  operatorUnlocked: false,
  oldOpHintSeen: false,
  torreSulHintSeen: false,
  restrictedRead: false,
  hexSeen: false,
  anomalyLocked: false,
  msgSeen: false,
  completed: false,
  completedAt: null
};

export function loadCase01State() {
  try {
    const raw = localStorage.getItem(CASE01_KEY);
    return raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : { ...DEFAULT_STATE };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveCase01State(patch) {
  const next = { ...loadCase01State(), ...patch };
  try {
    localStorage.setItem(CASE01_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function resetCase01State() {
  try {
    localStorage.removeItem(CASE01_KEY);
  } catch {}
  return { ...DEFAULT_STATE };
}

export function createCase01Controller({
  triggerIncomingRing,
  markNodeDiscovered,
  emitBusEvent,
  getDosDate,
  saveAllStorage,
  checkDriveReady,
  dropModemDtr,
  powerOffTerminal
}) {
  let scheduled = false;

  function saveDispatchToDrive(driveLetter, state, ctx) {
    const drive = String(driveLetter || '').replace(':', '').toUpperCase();
    if (!['A', 'B'].includes(drive)) return false;
    if (checkDriveReady && !checkDriveReady(drive, state, ctx)) return false;
    const target = state?.drives?.[drive];
    if (!target?.children) return false;

    target.children['RELATORIO.TXT'] = {
      type: 'file',
      date: getDosDate ? getDosDate() : '14/10/84',
      readonly: false,
      hidden: false,
      content: CASE01_DISPATCH_LINES.join('\n')
    };
    saveAllStorage?.(state);
    saveCase01State({ faxSavedTo: `${drive}:\\RELATORIO.TXT` });
    ctx?.printLine?.(`Despacho salvo em ${drive}:\\RELATORIO.TXT`);
    emitBusEvent?.('case01_fax_saved', { drive, file: 'RELATORIO.TXT' });
    return true;
  }

  function promptSaveDispatch(ctx) {
    const state = ctx?._state;
    if (!state) return;
    ctx.printLine('');
    ctx.printLine('Deseja salvar o despacho em RELATORIO.TXT? (A/B/N)');
    state.mode = 'CONFIRM_CHOICE';
    state.choiceHandler = (rawInput) => {
      const ans = String(rawInput || '').trim().toUpperCase();
      if (ans === 'A' || ans === 'S' || ans === 'SIM' || ans === 'Y') {
        saveDispatchToDrive('A', state, ctx);
        state.mode = 'SHELL';
        state.choiceHandler = null;
        return;
      }
      if (ans === 'B') {
        if (!saveDispatchToDrive('B', state, ctx)) {
          ctx.printLine('Tente novamente: A (disquete A:), B (disquete B:) ou N (ignorar).');
          return;
        }
        state.mode = 'SHELL';
        state.choiceHandler = null;
        return;
      }
      if (ans === 'N' || ans === 'NAO' || ans === 'NÃO') {
        ctx.printLine('Despacho nao salvo.');
        state.mode = 'SHELL';
        state.choiceHandler = null;
        return;
      }
      ctx.printLine('Opcao invalida. Digite A, B ou N.');
    };
  }

  async function scheduleInitialRing(ctx, { delayMs = 4500, force = false } = {}) {
    if (scheduled && !force) return false;
    const state = loadCase01State();
    if (!force && (state.completed || state.ringTriggered)) return false;

    scheduled = true;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    if (!ctx?._state?.isOn) return false;
    if (!force && loadCase01State().completed) return false;

    saveCase01State({ ringTriggered: true });
    emitBusEvent?.('case01_ring', { at: Date.now() });
    await triggerIncomingRing?.(ctx, { rings: 2, hint: 'ATA para atender ou ATH para ignorar.' });
    return true;
  }

  async function onModemAnswer(ctx, { wasRinging }) {
    if (!wasRinging) return;
    const state = loadCase01State();
    if (state.completed || state.faxReceived) return;

    const sleep = ctx?.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
    ctx?.setBusy?.(true);
    ctx?.printLine?.('RECEBENDO TRAMA XMODEM...');
    await sleep(650);

    ctx?.printLine?.('');
    for (const line of CASE01_DISPATCH_LINES) {
      if (!ctx?._state?.isOn) {
        ctx?.setBusy?.(false);
        return;
      }
      ctx?.printLine?.(line);
      await sleep(line ? 130 : 220);
    }

    saveCase01State({ faxReceived: true, discoveredTriagem: true });
    markNodeDiscovered?.('4048821');
    emitBusEvent?.('case01_fax_received', { node: '4048821', at: Date.now() });

    promptSaveDispatch(ctx);
    ctx?.setBusy?.(false);
  }

  function onModemConnected(cleanNumber) {
    markNodeDiscovered?.(cleanNumber);
    emitBusEvent?.('case01_node_connected', { node: cleanNumber, at: Date.now() });
  }

  function onBBSFileRead(cleanNode, file, ctx) {
    if (!file?.title) return;
    const title = file.title.toUpperCase();

    if (cleanNode === '4048821') {
      if (title === 'INTERFERENCIA.LOG') {
        saveCase01State({ operatorUnlocked: true });
        emitBusEvent?.('case01_operator_unlocked', { node: cleanNode });
      }
      if (title === 'MEMO_RH_1979.TXT') {
        saveCase01State({ oldOpHintSeen: true });
        emitBusEvent?.('case01_old_op_hint', { node: cleanNode });
      }
      if (title === 'REL_ANOMALIAS.TXT') {
        saveCase01State({ torreSulHintSeen: true });
        markNodeDiscovered?.('7770004');
        emitBusEvent?.('case01_torre_sul_hint', { node: '7770004' });
      }
    }

    if (cleanNode === '7770004') {
      if (title === 'TABELA_VARR.DAT' || title === 'MENSAGEM_79.TXT') {
        saveCase01State({ restrictedRead: true });
        emitBusEvent?.('case01_restricted_read', { node: cleanNode, file: title });
      }
      if (title === 'PACOTE.HEX') {
        saveCase01State({ hexSeen: true });
        emitBusEvent?.('case01_hex_seen', { node: cleanNode });
      }
      if (title === 'AGENDA_RAMAIS.TXT') {
        emitBusEvent?.('case01_ramais_seen', { node: cleanNode });
      }
    }
  }

  async function onBBSAction(cleanNode, cmd, args, state, ctx) {
    if (cleanNode !== CASE01_FINAL_NODE) return false;

    const upper = String(cmd || '').toUpperCase();
    const arg0 = String(args?.[0] || '').trim().toUpperCase();
    const isDirectToken = upper === CASE01_CONFIRM_TOKEN && !arg0;
    const isVerbToken = ['SEND', 'ENVIAR', 'MSG', 'CONFIRMAR', 'CONFIRM'].includes(upper);

    if (!isDirectToken && !isVerbToken) return false;

    const current = loadCase01State();
    if (current.completed) {
      ctx?.printLine?.('Caso 01 ja foi encerrado anteriormente.');
      return true;
    }

    const token = isDirectToken ? upper : arg0;
    if (!token) {
      ctx?.printLine?.('Uso: CONFIRMAR <mensagem>  (ou SEND <mensagem>)');
      return true;
    }

    if (token !== CASE01_CONFIRM_TOKEN) {
      ctx?.printLine?.('RETORNO: MENSAGEM NAO RECONHECIDA.');
      return true;
    }

    const closedAt = new Date().toISOString();
    saveCase01State({ completed: true, completedAt: closedAt, msgSeen: true });
    markNodeDiscovered?.(CASE01_FINAL_NODE);

    ctx?.setBusy?.(true);
    ctx?.printLine?.('');
    ctx?.printLine?.('============================================================');
    ctx?.printLine?.('  [H] RECEBIDO.');
    ctx?.printLine?.('  CONFIRMACAO REGISTRADA — PROTOCOLO ENCERRADO.');
    ctx?.printLine?.('  DERRUBANDO LINHA (DTR DROP) E DESLIGANDO ESTACAO...');
    ctx?.printLine?.('============================================================');

    emitBusEvent?.('case01_completed', {
      node: CASE01_FINAL_NODE,
      token: CASE01_CONFIRM_TOKEN,
      completedAt: closedAt
    });

    await (ctx?.sleep ? ctx.sleep(900) : new Promise((r) => setTimeout(r, 900)));
    dropModemDtr?.(ctx);
    powerOffTerminal?.();
    return true;
  }

  function onAnomalyLocked(ctx, info = {}) {
    const state = loadCase01State();
    if (state.completed) return;
    if (info?.isHiddenMsg && !state.msgSeen) {
      saveCase01State({ msgSeen: true });
      emitBusEvent?.('case01_msg_seen', info);
      return;
    }
    if (!state.anomalyLocked && info?.channel === 4) {
      saveCase01State({ anomalyLocked: true });
      emitBusEvent?.('case01_anomaly_locked', info);
    }
  }

  function getExtraBBSCommands(cleanNode) {
    if (cleanNode === CASE01_FINAL_NODE && !loadCase01State().completed) {
      return ['SEND <msg>'];
    }
    return [];
  }

  return {
    scheduleInitialRing,
    onModemAnswer,
    onModemConnected,
    onBBSFileRead,
    onBBSAction,
    onAnomalyLocked,
    saveDispatchToDrive,
    getExtraBBSCommands,
    getState: loadCase01State,
    reset: resetCase01State
  };
}
