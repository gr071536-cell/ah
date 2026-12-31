export const LOG_KEY = 'quasrium21_discovered_signals_v2';
export const BLOCK_DURATION_SEC = 30;

export const STATIONS = [
  // Canais VHF normais (visíveis no seletor e no espectro)
  { id: 'ch2',      label: 'CH 02',        category: 'TV',          freq: 55.25,  bw: 3.4, power: 1.00, angle: 20,  fading: 0.00, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(65,145,220,0.16)' },
  { id: 'ch4',      label: 'CH 04',        category: 'TV',          freq: 67.25,  bw: 3.2, power: 0.94, angle: 110, fading: 0.03, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(180,185,200,0.13)' },
  { id: 'ch6',      label: 'CH 06',        category: 'TV',          freq: 83.25,  bw: 3.2, power: 0.93, angle: 335, fading: 0.03, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(245,158,11,0.14)' },
  { id: 'ch7',      label: 'CH 07',        category: 'TV',          freq: 175.25, bw: 3.0, power: 0.92, angle: 45,  fading: 0.03, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(34,197,94,0.16)' },
  { id: 'ch9',      label: 'CH 09',        category: 'TV',          freq: 187.25, bw: 3.2, power: 0.94, angle: 10,  fading: 0.03, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(6,182,212,0.16)' },
  { id: 'ch11',     label: 'CH 11',        category: 'TV',          freq: 199.25, bw: 3.2, power: 0.92, angle: 290, fading: 0.03, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(139,92,246,0.15)' },
  { id: 'ch12',     label: 'CH 12',        category: 'SERVIÇO',     freq: 205.25, bw: 2.6, power: 0.95, angle: 75,  fading: 0.01, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(56,189,248,0.14)' },
  { id: 'ch13',     label: 'CH 13',        category: 'TV',          freq: 211.25, bw: 3.2, power: 0.91, angle: 155, fading: 0.03, secret: false, hidden: false, hasSchedule: true,  ambient: 'rgba(56,189,248,0.14)' },

  // Canais não normais / secretos (ocultos até serem liberados)
  { id: 'ch5',      label: 'CH 05',        category: 'ARCADE',      freq: 77.25,  bw: 3.2, power: 0.95, angle: 310, fading: 0.03, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(200,215,255,0.12)' },
  { id: 'beacon',   label: 'BEACON MORSE', category: 'RÁDIO/MORSE', freq: 61.80,  bw: 1.6, power: 0.76, angle: 330, fading: 0.09, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(56,189,248,0.14)',  linkNote: 'Morse aponta para 143.15 MHz @ 85°' },
  { id: 'carrier',  label: 'CARRIER',      category: 'ANOMALIA',    freq: 92.50,  bw: 1.5, power: 0.85, angle: 65,  fading: 0.08, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(245,158,11,0.14)', linkNote: 'Portadora de referência do Setor 4' },
  { id: 'data_fsk', label: 'DATA-FSK',     category: 'DADOS',       freq: 105.70, bw: 2.0, power: 0.80, angle: 240, fading: 0.11, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(16,185,129,0.15)', linkNote: 'Pacotes FSK citam 187.25 e 208.60' },
  { id: 'sstv',     label: 'SSTV FAX',     category: 'DADOS',       freq: 118.40, bw: 2.2, power: 0.82, angle: 215, fading: 0.14, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(16,185,129,0.15)', linkNote: 'Mapa concêntrico de calibração RF' },
  { id: 'numbers',  label: 'NUMBERS',      category: 'ANOMALIA',    freq: 136.80, bw: 2.0, power: 0.78, angle: 145, fading: 0.18, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(239,68,68,0.15)',  linkNote: 'Códigos interceptados pelo Pager 169.90' },
  { id: 'pirate',   label: 'TV PIRATA',    category: 'PIRATA',      freq: 143.15, bw: 2.2, power: 0.80, angle: 85,  fading: 0.12, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(244,63,94,0.16)',  linkNote: 'Cita 136.80 e o co-canal 187.25 @ 190°' },
  { id: 'motor',    label: 'EMI-50',       category: 'ANOMALIA',    freq: 152.00, bw: 4.0, power: 0.75, angle: 280, fading: 0.06, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(250,204,21,0.12)', linkNote: 'Ruído industrial próximo à torre' },
  { id: 'harmonic', label: 'HARMÔNICO',    category: 'ANOMALIA',    freq: 164.30, bw: 2.4, power: 0.64, angle: 35,  fading: 0.22, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(148,163,184,0.11)',linkNote: 'Eco fraco de transmissão VHF baixa' },
  { id: 'pager',    label: 'PAGER POCSAG', category: 'DADOS',       freq: 169.90, bw: 1.8, power: 0.74, angle: 260, fading: 0.10, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(163,230,53,0.14)', linkNote: 'Menciona Setor 4, 208.60 e 136.80' },
  { id: 'hidden',   label: 'UNK-187',      category: 'ANOMALIA',    freq: 187.25, bw: 3.0, power: 0.88, angle: 190, fading: 0.10, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(168,85,247,0.18)', linkNote: 'Co-canal oculto nas costas do CH 09' },
  { id: 'subframe', label: 'CCTV SETOR 4', category: 'CCTV',        freq: 208.60, bw: 2.0, power: 0.82, angle: 125, fading: 0.09, secret: true,  hidden: true,  hasSchedule: false, ambient: 'rgba(217,70,239,0.17)', linkNote: 'Conexão: 105.70 + 187.25 + 208.60' }
];

export const SIGNAL_LINKS = [
  ['beacon', 'pirate'],
  ['pirate', 'numbers'],
  ['pirate', 'hidden'],
  ['pager', 'numbers'],
  ['pager', 'subframe'],
  ['data_fsk', 'hidden'],
  ['data_fsk', 'subframe'],
  ['hidden', 'subframe']
];

export const SECRET_STATIONS = STATIONS.filter(s => s.secret);
