// ============================================================
// Rappels : un site sans serveur ne peut pas envoyer de notification fiable.
// On fabrique donc un fichier .ics que le calendrier du téléphone sait lire.
// ============================================================

import { L } from './i18n.js';
import { addDays, startOfWeek } from './lib.js';

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const p2 = (n) => String(n).padStart(2, '0');
const stamp = (d, hm) => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${hm.replace(':', '')}00`;
const esc = (s) => s.replace(/([\\;,])/g, '\\$1');
const plus = (hm, min) => { const [h, m] = hm.split(':').map(Number), t = Math.min(1439, h * 60 + m + min); return `${p2(Math.floor(t / 60))}:${p2(t % 60)}`; };

/** Premier jour de la liste (0 = lundi) à partir d'aujourd'hui. */
function first(days, from) {
  for (let i = 0; i < 7; i++) { const d = addDays(from, i); if (days.includes((d.getDay() + 6) % 7)) return d; }
  return startOfWeek(from);
}

/** plan : { train: [0, 2, 4], at: '18:30', min: 35, url }. Une alerte une demi-heure avant. */
export function buildIcs({ train, at, min = 35, url }, from = new Date()) {
  const now = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, days = [...train].sort(), day = first(days, from), title = L('Séance Cairn', 'Cairn session');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cairn//Cairn//FR', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', 'UID:train@cairn', `DTSTAMP:${now}`, `DTSTART:${stamp(day, at)}`, `DTEND:${stamp(day, plus(at, min))}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => DAYS[d]).join(',')}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(L('Ta séance est prête. Pas le temps ? Dix minutes à la maison comptent aussi.', 'Your session is ready. No time? Ten minutes at home count too.'))}`, ...(url ? [`URL:${url}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT30M', `DESCRIPTION:${esc(title)}`, 'END:VALARM', 'END:VEVENT',
    'END:VCALENDAR', ''
  ].join('\r\n');
}
