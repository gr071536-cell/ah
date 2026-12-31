// termon-84/js/systems.js
export const EXTRA_SYSTEMS = {
  '8081984': {
    id: 'SAT-84',
    name: 'SATELITE BRASILSAT-01 // TELEMETRIA',
    baud: 1200,
    prompt: 'SAT-84>',
    users: {
      TELEMETRIA: { pass: 'ORBITA1', role: 'op' },
      ROOT: { pass: 'SOLAR84', role: 'root' }
    },
    banner: [
      '**********************************************',
      '  SAT-84 // ENLACE ASCENDENTE (1200 BAUD)',
      '  COMANDOS: LIST | READ <id> | DOWNLOAD <id> | TELEM | EXIT',
      '**********************************************'
    ],
    files: {
      '1': {
        title: 'TRANSPONDER.LOG',
        minRole: 'op',
        content: 'AZIMUTE 142.8 | SINAL -68dBm\nNota: ferroviaria 612-0090 usa senha RAIL+04.'
      },
      '2': {
        title: 'PULSO_SAT.TXT',
        minRole: 'root',
        content: 'C4:110 D4:110 F4:110 A4:180 G4:220 R:90 C5:300'
      },
      '3': {
        title: 'RT84.IMG',
        minRole: 'op',
        content: '{"format":"TERMON84_OS_IMG_V1","osId":"RT84","imageFile":"RT84.IMG","bootAddr":"B000","version":"1.4","checksum":"7E10","sizeBytes":18432,"label":"RT-84 Telemetria"}'
      }
    },
    extraCmds: {
      TELEM: 'TRANSPONDER OK | BATERIA 84% | QUEDA DE PACOTE: 0.02%'
    }
  },
  '6120090': {
    id: 'RAIL-NET',
    name: 'FERROVIA-SUL // CONTROLE DE PATIO',
    baud: 300,
    prompt: 'RAIL>',
    users: {
      DESPACHO: { pass: 'RAIL04', role: 'root' }
    },
    banner: [
      '==============================================',
      '  RAIL-NET // SINALIZACAO E BLOCOS',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'BOOT_RAIL.IMG',
        minRole: 'root',
        content: '{"format":"TERMON84_DISK_V1","drive":"B","tree":{"type":"dir","date":"14/10/84","children":{"ROTA.TXT":{"type":"file","date":"14/10/84","readonly":false,"hidden":false,"content":"SETOR 09 LIBERADO."},"SIRENE.TXT":{"type":"file","date":"14/10/84","readonly":false,"hidden":false,"content":"G4:160 G4:160 D5:280"}}}}'
      }
    },
    extraCmds: {
      BLOCOS: 'L1: LIVRE | L2: OCUPADO | L3: MANUTENCAO'
    }
  },
  '3037712': {
    id: 'FIN-1984',
    name: 'CAIXA-CENTRAL // COFRE DE AUDITORIA',
    baud: 2400,
    prompt: 'AUD>',
    users: {
      AUDITOR: { pass: 'CONTA84', role: 'op' }
    },
    banner: [
      '----------------------------------------------',
      '  FIN-1984 // ACESSO AUDITADO',
      '----------------------------------------------'
    ],
    files: {
      '1': {
        title: 'EXTRATOS.HEX',
        minRole: 'op',
        content: '43 48 41 56 45 20 44 45 20 52 45 44 45 20 4F 4B'
      },
      '2': {
        title: 'LIMPA_LOG.BAT',
        minRole: 'op',
        content: '@ECHO OFF\nECHO VERIFICANDO INTEGRIDADE...\nPLAY E4:100 G4:100 B4:180'
      }
    },
    extraCmds: {
      STATUS: 'COFRE SELADO | ULTIMO LOTE: 14/10/1984'
    }
  },
  '9194400': {
    id: 'DSP-01',
    name: 'LABORATORIO-DSP // SINTESE E SINAIS',
    baud: 1200,
    prompt: 'DSP>',
    users: {
      TECNICO: { pass: 'ONDA84', role: 'guest' }
    },
    banner: [
      '==============================================',
      '  DSP-01 // BANCO DE SEQUENCIAS',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'ARPEGGIO2.BAS',
        minRole: 'guest',
        content: '10 PRINT "DSP-01"\n20 PLAY "C4:90 E4:90 G4:90 B4:90 C5:240"\n30 END'
      },
      // Exemplo de entrada extra dentro de DSP-01 em systems.js
'2': {
  title: 'LOGBOOK_84.TXT',
  minRole: 'guest',
  content: 'REGISTRO ANTIGO (NAO ATUALIZADO)\nCH04: QUEDA ESPORADICA\nNOTA: VERIFICAR RETRANSMISSAO EM SETOR-B'
}

    },
    extraCmds: {
      CAL: 'TOM DE REFERENCIA: 440Hz (A4)'
    }
  },
  '3700370': {
    id: 'CPD-370',
    name: 'CPD-370 // MAINFRAME TSO-CICS',
    baud: 2400,
    prompt: 'TSO>',
    users: {
      GUEST: { pass: 'TSO84', role: 'guest' },
      OPERADOR: { pass: 'CANAL4', role: 'op' },
      SYSOP: { pass: 'CPD370', role: 'root' }
    },
    banner: [
      '==============================================',
      '  CPD-370 // AMBIENTE TSO-CICS (2400 BAUD)',
      '  ACESSO COMUNIDADE: GUEST / TSO84',
      '=============================================='
    ],
    files: {
      '1': {
        title: 'CORREIO_01.MSG',
        minRole: 'guest',
        content: 'DE: M.COSTA  PARA: TODOS\nASSUNTO: NOVO PACOTE TSO-CICS\nLiberada a imagem CPD370.IMG (ADDR A000 / CHK C94F).\nUse ROMMON VERIFY CPD370.IMG e ROMMON BOOT A000.'
      },
      '2': {
        title: 'CORREIO_02.MSG',
        minRole: 'guest',
        content: 'DE: L.FERREIRA  PARA: BANCADA\nASSUNTO: TELEMETRIA & RADIO\nSAT-84 (808-1984) disponibilizou RT84.IMG (ADDR B000 / CHK 7E10).\nNa faixa SW 10.110 MHz circula pacote FSK (PKTNET.BIN) gravavel em K7.'
      },
      '3': {
        title: 'REF_PFKEYS.DOC',
        minRole: 'guest',
        content: 'TECLAS PF DO CPD-370:\nPF1 AJUDA | PF3 VOLTAR | PF4 CORREIO | PF5 JOBS/SPOOL\nPF6 ARQUIVOS REF | PF12 SAIR PARA ROM-MON'
      },
      '4': {
        title: 'CPD370.IMG',
        minRole: 'guest',
        content: '{"format":"TERMON84_OS_IMG_V1","osId":"CPD370","imageFile":"CPD370.IMG","bootAddr":"A000","version":"3.2","checksum":"C94F","sizeBytes":24576,"label":"CPD-370 TSO-CICS"}'
      }
    },
    extraCmds: {
      JOBS: 'FILA CPD-370: J041 [OK] | J042 [EXECUTANDO] | J043 [AGUARDANDO]',
      SPOOL: 'SPOOL DISPONIVEL: 412 KB (SYSOUT A/B)'
    }
  },
  '5558421': {
    id: 'ARCADE-84',
    name: 'ARCADE-84 // CLUB-84 DOOR GAMES',
    baud: 1200,
    prompt: 'ARCADE>',
    users: {
      GUEST: { pass: 'JOGAR', role: 'guest' },
      SYSOP: { pass: 'ARCADE84', role: 'root' }
    },
    banner: [
      '**********************************************',
      '  ARCADE-84 // CLUB-84 BBS (1200 BAUD)',
      '  ACESSO: GUEST / JOGAR',
      '  DIGITE [MENU], [D] JOGOS, [R] RANKING,',
      '  [F] ARQUIVOS OU [M] MENSAGENS.',
      '**********************************************'
    ],
    files: {
      '1': {
        title: '21_DEMO.BAS',
        minRole: 'guest',
        content: '10 PRINT "BLACKJACK ARCADE-84"\n20 LET C=INT(RND*10)+1\n30 PRINT "CARTA: ";C\n40 END'
      },
      '2': {
        title: 'ARCADE_CMD.TXT',
        minRole: 'guest',
        content: 'ARCADE-84 (555-8421)\n[D] Door Games: MINAS | 21 | SENHA | FORCA\n[R] Ranking Geral\n[F] Arquivos\n[M] Mensagens'
      }
    }
  },
  '5557073': {
    id: 'PY2-BBS',
    name: 'PY2-BBS // REPETIDORA SUL',
    baud: 1200,
    prompt: 'PY2>',
    users: {
      GUEST: { pass: 'QSO84', role: 'guest' },
      PY2SUL: { pass: 'HAM84', role: 'root' }
    },
    banner: [
      '+----------------------------------------------+',
      '|  PY2-BBS // REPETIDORA SUL (1200 BAUD)       |',
      '|  ACESSO: GUEST / QSO84                       |',
      '|  DIGITE [MENU], [B], [F], [P], [S], [A], [M] |',
      '+----------------------------------------------+'
    ],
    files: {
      '1': {
        title: 'QCODES.TXT',
        minRole: 'guest',
        content: 'QRM=Interferencia | QRN=Estatica | QSB=Fading | QSL=Confirmacao | QSO=Contato | QTH=Local'
      }
    }
  },
  '5551984': {
    id: 'ZINE-84',
    name: 'ZINE-84 :: NOISE-LINE (EDICAO #07)',
    baud: 1200,
    prompt: 'NOISE>',
    users: {
      ANON: { pass: 'NOISE', role: 'guest' },
      GUEST: { pass: 'NOISE84', role: 'guest' },
      STATIC: { pass: 'ZINE84', role: 'root' }
    },
    banner: [
      '================================================================',
      '  ZINE-84 :: NOISE-LINE :: EDICAO #07',
      '  ACESSO: ANON / NOISE  (ou GUEST / NOISE84)',
      '  DIGITE [MENU], [Z], [T], [G], [M], [R], [P] OU [Q].',
      '================================================================'
    ],
    files: {
      '1': {
        title: 'NOISE07.TXT',
        minRole: 'guest',
        content: 'NOISE-LINE #07 — Relatos de bipe FSK estranho apos o CH 04 sair do ar.'
      }
    }
  },
  '5550100': {
    id: 'CLUBE-BASIC',
    name: 'CLUBE-BASIC :: BIT-GARAGEM 84',
    baud: 1200,
    prompt: 'BASIC>',
    users: {
      GUEST: { pass: 'BASIC84', role: 'guest' },
      BETO: { pass: 'GOSUB84', role: 'root' }
    },
    banner: [
      '================================================================',
      '  CLUBE-BASIC :: BIT-GARAGEM 84 (1200 BAUD)',
      '  ACESSO: GUEST / BASIC84   |   SYSOP: BETO-84',
      '  DIGITE [MENU], [A], [L], [M], [D], [P] OU [Q].',
      '================================================================'
    ],
    files: {
      '1': {
        title: 'CONTAGEM.BAS',
        minRole: 'guest',
        content: '10 FOR I=10 TO 1 STEP -1\n20 PRINT I\n30 NEXT I\n40 END'
      }
    }
  },
  '5551983': {
    id: 'WOPR-83',
    name: 'WOPR-83',
    baud: 2400,
    prompt: 'LOGON:',
    users: {},
    banner: [
      '--------------------------------------------------',
      '  WOPR-83 // SISTEMA DE SIMULACAO',
      '--------------------------------------------------'
    ],
    files: {}
  },
  '5551966': {
    id: 'LAB-PSY',
    name: 'LAB-PSY // ELIZA-66',
    baud: 300,
    prompt: 'VOCE>',
    users: {},
    banner: [
      '--------------------------------------------------',
      '  LAB-PSY // ELIZA-66 (300 BAUD)',
      '--------------------------------------------------'
    ],
    files: {}
  }
};
