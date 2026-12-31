// termon-84/js/modem-deck.js
import {
  modemConfig,
  subscribeModem,
  setModemPower,
  setModemVolume,
  toggleAutoAnswer,
  resetModemDefaults,
  handleAtCommand
} from './modem.js';

let mounted = false;
let unsubscribe = null;
let deckVisible = false;

export function setModemDeckVisible(visible, ctx) {
  const deck = document.getElementById('modem-deck');
  const label = document.getElementById('modem-deck-label');
  const btn = document.getElementById('btn-modem-deck');
  if (!deck) return;

  deckVisible = Boolean(visible);
  deck.hidden = !deckVisible;
  if (label) label.textContent = deckVisible ? 'MODEM: ON' : 'MODEM: OFF';
  if (btn) btn.classList.toggle('is-active', deckVisible);

  if (deckVisible) {
    if (!mounted) mountControls(ctx);
    if (!unsubscribe) {
      unsubscribe = subscribeModem((cfg) => renderDeckState(cfg));
    }
  } else if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

function renderDeckState(cfg) {
  const elStatus = document.getElementById('md-status');
  const elVolVal = document.getElementById('md-vol-val');
  const ledPwr = document.getElementById('md-led-pwr');
  const ledOh = document.getElementById('md-led-oh');
  const ledCd = document.getElementById('md-led-cd');
  const ledAa = document.getElementById('md-led-aa');
  const elAa = document.getElementById('md-aa');
  const elPwr = document.getElementById('md-pwr');
  const elAta = document.getElementById('md-ata');

  if (elStatus) elStatus.textContent = cfg.statusText;
  if (elVolVal) elVolVal.textContent = `L${cfg.volume}`;
  ledPwr?.classList.toggle('on', cfg.power);
  ledOh?.classList.toggle('warn', cfg.ringing || cfg.online);
  ledCd?.classList.toggle('on', cfg.online);
  ledAa?.classList.toggle('on', cfg.autoAnswer > 0);
  elAa?.classList.toggle('active', cfg.autoAnswer > 0);
  elPwr?.classList.toggle('active', cfg.power);
  elAta?.classList.toggle('active', cfg.ringing);
}

function mountControls(ctx) {
  const elPwr = document.getElementById('md-pwr');
  const elAta = document.getElementById('md-ata');
  const elAth = document.getElementById('md-ath');
  const elAa = document.getElementById('md-aa');
  const elAtz = document.getElementById('md-atz');
  const elDial = document.getElementById('md-dial');
  const elRing = document.getElementById('md-ring');
  const elVolDown = document.getElementById('md-vol-down');
  const elVolUp = document.getElementById('md-vol-up');

  if (!elPwr) return;
  mounted = true;

  elPwr.addEventListener('click', () => setModemPower(!modemConfig.power, ctx));
  elAta?.addEventListener('click', () => handleAtCommand('ATA', ctx));
  elAth?.addEventListener('click', () => handleAtCommand('ATH', ctx));
  elAa?.addEventListener('click', () => toggleAutoAnswer(ctx));
  elAtz?.addEventListener('click', () => resetModemDefaults(ctx));

  elDial?.addEventListener('click', () => {
    if (!modemConfig.power) {
      ctx?.printLine?.('MODEM DESLIGADO. Ligue o PWR primeiro.');
      return;
    }
    handleAtCommand('ATDL', ctx);
  });

  elRing?.addEventListener('click', () => {
    if (!modemConfig.power) return;
    modemConfig.ringing = true;
    modemConfig.statusText = 'RING';
    ctx?.printLine?.('RING');
    renderDeckState({ ...modemConfig });
    if (modemConfig.autoAnswer > 0) {
      handleAtCommand('ATA', ctx);
    }
  });

  elVolDown?.addEventListener('click', () => setModemVolume(modemConfig.volume - 1, ctx));
  elVolUp?.addEventListener('click', () => setModemVolume(modemConfig.volume + 1, ctx));
}

export function mountModemDeck(ctx) {
  const toggleBtn = document.getElementById('btn-modem-deck');
  if (toggleBtn && !toggleBtn.dataset.bound) {
    toggleBtn.dataset.bound = '1';
    toggleBtn.addEventListener('click', () => {
      setModemDeckVisible(!deckVisible, ctx);
    });
  }
  // Começa fechado para manter o CRT limpo e sem custo extra no boot
  setModemDeckVisible(false, ctx);
}
