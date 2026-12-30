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

/** plan : { breaks: ['10:30', …], train: [1, 4], at: '18:30', long: 5|null, url } */
export function buildIcs(plan, from = new Date()) {
  const now = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const event = (id, days, hm, min, title, text) => [
    'BEGIN:VEVENT', `UID:${id}@cairn`, `DTSTAMP:${now}`, `DTSTART:${stamp(first(days, from), hm)}`, `DTEND:${stamp(first(days, from), plus(hm, min))}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => DAYS[d]).join(',')}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(text)}`, ...(plan.url ? [`URL:${plan.url}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${esc(title)}`, 'END:VALARM', 'END:VEVENT'
  ];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cairn//Cairn//FR', 'CALSCALE:GREGORIAN'];
  plan.breaks.forEach((hm, i) => lines.push(...event(`break-${i + 1}`, [0, 1, 2, 3, 4], hm, 5, L('Debout une minute', 'Stand for a minute'), L('Lève-toi, penche-toi doucement en arrière six fois.', 'Stand up and lean back gently six times.'))));
  if (plan.train.length) lines.push(...event('train', [...plan.train].sort(), plan.at, 30, L('Renfo', 'Strength'), L('Ta séance est prête dans Cairn.', 'Your session is ready in Cairn.')));
  if (plan.long != null) lines.push(...event('long', [plan.long], '10:00', 60, L('Longue marche', 'Long walk'), L('La marche de la semaine, avec ou sans sac.', 'The walk of the week, with or without a pack.')));
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
