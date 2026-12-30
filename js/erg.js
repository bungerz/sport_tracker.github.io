// ============================================================
// Rameur Concept2 (moniteur PM5) par Bluetooth : watts et cadence en direct.
// Web Bluetooth n'existe que dans Chrome et Edge (Android, ordinateur).
// Format des trames : spécification Bluetooth Smart du PM5, rév. 1.30.
// ============================================================

const U = (n) => `ce06${n}-43e5-11e4-916c-0800200c9a66`;
const ROWING = U('0030'), STATUS = U('0032'), STROKE = U('0036');

export const canLink = () => !!globalThis.navigator?.bluetooth?.requestDevice;
export const erg = { state: 'off', watts: 0, spm: 0, hr: 0, strokes: 0 };

/** Allure (secondes aux 500 m) → watts, formule Concept2. */
export const paceToWatts = (sec500) => (sec500 > 0 ? Math.round(2.8 / (sec500 / 500) ** 3) : 0);

/** Trame 0x0032 : cadence, cœur, allure. */
export function parseStatus(v) {
  const hr = v.getUint8(6);
  return { spm: v.getUint8(5), hr: hr === 255 ? 0 : hr, watts: paceToWatts(v.getUint16(7, true) / 100) };
}
/** Trame 0x0036 : puissance du dernier coup de rame. */
export const parseStroke = (v) => ({ watts: v.getUint16(3, true), strokes: v.getUint16(7, true) });

let device = null, onChange = () => {}, lastStroke = 0;

export async function linkErg(changed) {
  onChange = changed;
  Object.assign(erg, { state: 'linking' });
  onChange();
  try {
    device = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'PM5' }], optionalServices: [ROWING] });
    device.addEventListener('gattserverdisconnected', () => { Object.assign(erg, { state: 'lost', watts: 0, spm: 0 }); onChange(); });
    const service = await (await device.gatt.connect()).getPrimaryService(ROWING);
    const listen = async (uuid, fn) => {
      const c = await service.getCharacteristic(uuid);
      c.addEventListener('characteristicvaluechanged', (e) => { try { fn(e.target.value); } catch (err) { /* trame courte */ } });
      await c.startNotifications();
    };
    await listen(STATUS, (v) => { const s = parseStatus(v); erg.spm = s.spm; erg.hr = s.hr; if (Date.now() - lastStroke > 6000) erg.watts = s.watts; });
    await listen(STROKE, (v) => { lastStroke = Date.now(); Object.assign(erg, parseStroke(v)); });
    erg.state = 'on';
  } catch (e) {
    erg.state = e?.name === 'NotFoundError' ? 'off' : 'failed';
    try { device?.gatt?.disconnect(); } catch (err) { /* déjà coupé */ }
  }
  onChange();
}
export function unlinkErg() { try { device?.gatt?.disconnect(); } catch (e) { /* déjà coupé */ } device = null; erg.state = 'off'; }
