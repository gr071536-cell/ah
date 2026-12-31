import { onSignal, sendSignal } from '../../shared/bus.js';

export function attachQuasriumBus(stations, { onRfPacket, onRemoteTune } = {}) {
  let ttlTimer = null;

  function removeRemoteStation() {
    for (let i = stations.length - 1; i >= 0; i--) {
      if (stations[i].id === 'termon_rf') stations.splice(i, 1);
    }
  }

  onSignal((msg) => {
    if (!msg || msg.source === 'QUASRIUM_TV') return;

    if (msg.type === 'RF_SIGNAL') {
      const freq = Number(msg.payload?.freq);
      if (Number.isNaN(freq)) return;

      removeRemoteStation();
      stations.push({
        id: 'termon_rf',
        label: msg.payload?.label || 'TERMON-84 RF',
        category: msg.payload?.mod || 'DATA/RF',
        freq,
        bw: Number(msg.payload?.bw) || 2.0,
        power: Number(msg.payload?.power) || 0.92,
        angle: Number(msg.payload?.angle) ?? 20,
        fading: 0.02,
        secret: false,
        hasSchedule: false,
        ambient: 'rgba(52,211,153,0.18)',
        remoteText: String(msg.payload?.data || 'PORTADORA TERMON-84')
      });

      clearTimeout(ttlTimer);
      ttlTimer = setTimeout(removeRemoteStation, 12000);
      if (onRfPacket) onRfPacket(msg.payload);
    }

    if (msg.type === 'TV_TUNE' && onRemoteTune) {
      onRemoteTune(msg.payload || {});
    }
  });

   return {
    notifyPower(isOn) {
      sendSignal('QUASRIUM_TV', 'TV_POWER', { isOn });
    },
    notifyTx(isLive, txState) {
      sendSignal('QUASRIUM_TV', 'TV_TX', {
        isLive,
        freq: txState.freq,
        mod: txState.mod,
        powerW: txState.powerW
      });
    },
    // <-- entra aqui no final desse objeto
    notifyCase01Closed(freq) {
      sendSignal('QUASRIUM_TV', 'CASE01_CLOSED', { freq });
    }
  };
}
