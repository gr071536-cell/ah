// rf-deck/js/schedule.js
// Grade de sinais MW/SW/PY2/Clima/Numbers/FSK dependente do relógio UTC do shared/bus.js.

export const RF_STATIONS = [
  // MW (530-1700 kHz)
  { id: 'mw_cal',    label: 'MW-680 CAL',    band: 'MW', freqKhz: 680,   bwKhz: 18, mode: 'AM',  power: 0.90, carrierType: 'none',    payloadId: null,             utcStart: 0,  utcEnd: 24, qsbDepth: 0.12 },
  { id: 'mw_beacon', label: 'PY2-B MW',      band: 'MW', freqKhz: 1120,  bwKhz: 12, mode: 'CW',  power: 0.82, carrierType: 'morse',   payloadId: 'RF_MW_MORSE_01', utcStart: 22, utcEnd: 9,  qsbDepth: 0.24 },
  { id: 'mw_clima',  label: 'CLIMA-MW',      band: 'MW', freqKhz: 1410,  bwKhz: 16, mode: 'AM',  power: 0.78, carrierType: 'none',    payloadId: null,             utcStart: 0,  utcEnd: 24, qsbDepth: 0.18 },

  // SW (3.0-18.0 MHz)
  { id: 'sw_num',    label: 'NUM-4920',      band: 'SW', freqKhz: 4920,  bwKhz: 12, mode: 'USB', power: 0.84, carrierType: 'numbers', payloadId: 'RF_SW_NUM_01',   utcStart: 21, utcEnd: 9,  qsbDepth: 0.30 },
  { id: 'sw_time',   label: 'HORA-5850',     band: 'SW', freqKhz: 5850,  bwKhz: 14, mode: 'AM',  power: 0.80, carrierType: 'morse',   payloadId: 'RF_SW_TIME_01',  utcStart: 20, utcEnd: 10, qsbDepth: 0.22 },
  { id: 'sw_py2',    label: 'PY2-40M CW',    band: 'SW', freqKhz: 7040,  bwKhz: 8,  mode: 'LSB', power: 0.86, carrierType: 'morse',   payloadId: 'RF_SW_CW_01',    utcStart: 21, utcEnd: 9,  qsbDepth: 0.26 },
  { id: 'sw_fsk',    label: 'PKT-10110 FSK', band: 'SW', freqKhz: 10110, bwKhz: 12, mode: 'USB', power: 0.88, carrierType: 'fsk',     payloadId: 'RF_SW_FSK_01',   utcStart: 0,  utcEnd: 24, qsbDepth: 0.20 },
  { id: 'sw_20m',    label: 'VOZ-20M AM',    band: 'SW', freqKhz: 14230, bwKhz: 16, mode: 'AM',  power: 0.82, carrierType: 'none',    payloadId: null,             utcStart: 10, utcEnd: 21, qsbDepth: 0.24 },
  { id: 'sw_wwv',    label: 'REF-15000',     band: 'SW', freqKhz: 15000, bwKhz: 14, mode: 'AM',  power: 0.84, carrierType: 'morse',   payloadId: 'RF_SW_REF_01',   utcStart: 9,  utcEnd: 22, qsbDepth: 0.16 }
];

// Birdies leves (espúrios internos do oscilador local em pontos fixos)
export const RF_BIRDIES = {
  MW: [950, 1295],
  SW: [6210, 11840, 16320]
};

export function isUtcWindowOpen(utcHour, start, end) {
  if (start === 0 && end === 24) return true;
  if (start <= end) return utcHour >= start && utcHour < end;
  return utcHour >= start || utcHour < end;
}

export function computeModeCompatibility(rxMode, txMode) {
  if (rxMode === txMode) return { gain: 1.0, penalty: 0 };
  // SSB cruzado (USB/LSB): inteligibilidade reduzida
  if ((rxMode === 'USB' || rxMode === 'LSB') && (txMode === 'USB' || txMode === 'LSB')) {
    return { gain: 0.58, penalty: 0.28 };
  }
  // CW ouvido em SSB funciona bem com BFO
  if (txMode === 'CW' && (rxMode === 'USB' || rxMode === 'LSB')) {
    return { gain: 0.88, penalty: 0.06 };
  }
  if ((txMode === 'USB' || txMode === 'LSB') && rxMode === 'CW') {
    return { gain: 0.62, penalty: 0.24 };
  }
  // FM contra AM/SSB/CW degrada bastante
  if (rxMode === 'FM' || txMode === 'FM') {
    return { gain: 0.34, penalty: 0.45 };
  }
  // AM vs SSB/CW
  return { gain: 0.52, penalty: 0.32 };
}

export function pickBestStation(band, freqKhz, rxMode, utcHour, minutesOfDay, nowSec) {
  let best = null;
  let bestScore = 0;

  for (const st of RF_STATIONS) {
    if (st.band !== band) continue;
    const diff = Math.abs(freqKhz - st.freqKhz);
    if (diff > st.bwKhz) continue;

    let spectral = Math.max(0, 1 - diff / st.bwKhz);
    spectral = spectral * spectral * (3 - 2 * spectral);

    const inWindow = isUtcWindowOpen(utcHour, st.utcStart, st.utcEnd);
    const propGain = inWindow ? 1.0 : 0.28; // fora da janela cai bastante (fading severo)
    const modeInfo = computeModeCompatibility(rxMode, st.mode);
    const qsb = (1 - st.qsbDepth * 0.5) + (st.qsbDepth * 0.5) * Math.sin(nowSec * 0.42 + st.freqKhz * 0.013 + minutesOfDay * 0.12);

    const score = Math.max(0, Math.min(1, st.power * spectral * propGain * modeInfo.gain * qsb));
    if (score > bestScore) {
      bestScore = score;
      best = {
        station: st,
        diffKhz: diff,
        spectral,
        inWindow,
        propGain,
        modeInfo,
        qsb,
        strength: score
      };
    }
  }

  return best;
}

export function getBirdieLevel(band, freqKhz) {
  const list = RF_BIRDIES[band] || [];
  let max = 0;
  for (const bf of list) {
    const d = Math.abs(freqKhz - bf);
    if (d < 4) max = Math.max(max, 1 - d / 4);
  }
  return max;
}
