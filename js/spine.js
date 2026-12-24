// ============================================================
// La colonne : une vertèbre par jour, aujourd'hui à la base.
// Largeur = minutes d'entraînement. Couleur = réponse du lendemain matin.
// ============================================================

import { L } from './i18n.js';
import { raw, dayKey, fromKey, addDays, fmtShort } from './lib.js';
import { answerAfter } from './brain.js';
import { familyOf } from './moves.js';

// Une seule échelle de couleur dans toute l'app : elle ne parle que du dos.
const STOPS = [[0, [111, 211, 190]], [3, [186, 214, 128]], [5, [242, 190, 84]], [7, [240, 122, 72]], [10, [226, 66, 66]]];
export function backColor(score) {
  if (score == null) return 'var(--bone-off)';
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i], [a, ca] = STOPS[i - 1];
    if (score <= b) {
      const t = (score - a) / (b - a);
      return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * t)).join(',')})`;
    }
  }
  return 'rgb(226,66,66)';
}

export function backWord(s) {
  if (s === 0) return L('rien du tout', 'nothing at all');
  if (s <= 3) return L('léger', 'mild');
  if (s <= 5) return L('gênant', 'bothersome');
  if (s <= 7) return L('fort', 'strong');
  return L('très fort', 'severe');
}

/** Jours affichés, du plus ancien au plus récent. */
export function spineDays(db, today, n) {
  const map = new Map();
  for (const w of db.workouts) {
    const k = dayKey(w.date);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(w);
  }
  return Array.from({ length: n }, (_, i) => {
    const key = dayKey(addDays(fromKey(today), i - n + 1));
    const ws = map.get(key) || [];
    const minutes = ws.filter((w) => familyOf(w) !== 'care').reduce((a, w) => a + (Number(w.durationMin) || 0), 0);
    return { key, ws, minutes, care: ws.length > 0 && !minutes, own: db.back[key], after: key === today ? null : answerAfter(db, key, map), isToday: key === today };
  });
}

const H = 23; // hauteur d'un étage
const widthOf = (min) => 20 + Math.min(60, min) * 0.55;

/** Corps vertébral vu de côté (légèrement cintré) + apophyse épineuse. */
function vertebra(d, y, x, H) {
  const w = widthOf(d.minutes) * (H > 30 ? 1.15 : 1), h = H - 6, l = x - w / 2, r = x + w / 2, k = Math.min(3, w / 8);
  const body = `M${l} ${y + 2}Q${x} ${y - 1} ${r} ${y + 2}Q${r - k} ${y + h / 2} ${r} ${y + h - 2}Q${x} ${y + h + 1} ${l} ${y + h - 2}Q${l + k} ${y + h / 2} ${l} ${y + 2}Z`;
  const proc = `M${r + 2} ${y + 5}L${r + 10} ${y + 7}L${r + 17} ${y + h}L${r + 12} ${y + h + 1}L${r + 2} ${y + h - 4}Z`;
  // Ce jour a-t-il eu sa réponse ? Sinon : simple contour.
  const known = d.after != null;
  const cls = `v ${d.isToday ? 'v-today' : ''} ${known ? '' : 'v-open'}`;
  const color = d.isToday ? (d.own == null ? 'var(--bone)' : backColor(d.own)) : backColor(d.after);
  return `<g class="${cls}" style="--v:${color}"><path d="${body}"/><path class="v-proc" d="${proc}"/>${d.care ? `<circle class="v-care" cx="${x}" cy="${y + h / 2}" r="1.8"/>` : ''}</g>`;
}

export function spineSvg(days, { width = 92, rowH = H } = {}) {
  const n = days.length, height = n * rowH + 4;
  const cx = width / 2 - 7;
  let out = '';
  days.forEach((d, i) => {
    // Courbure naturelle : dos arrondi en haut, creux lombaire vers la base
    const fromBase = n - 1 - i;
    const x = cx + 6 * Math.sin((fromBase / 13) * Math.PI * 1.6);
    out += vertebra(d, i * rowH + 3, x, rowH);
  });
  return raw(`<svg class="spine" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">${out}</svg>`);
}

export function spineSummary(days) {
  const trained = days.filter((d) => d.minutes).length;
  const known = days.filter((d) => d.after != null).length;
  return L(`${days.length} derniers jours : ${trained} avec entraînement, ${known} suivis d’une réponse. Ouvrir le détail.`,
    `Last ${days.length} days: ${trained} with training, ${known} with a next-morning answer. Open details.`);
}
export const spineLabel = (d) => (d.isToday ? L('Auj.', 'Today') : fmtShort(fromKey(d.key)));
