// Date/time helpers. Appointments store local salon time as 'YYYY-MM-DDTHH:mm'
// strings, so the demo reads the same wherever it is opened.

export const pad = n => String(n).padStart(2, '0');
export const toMin = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fromMin = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (key, n) => { const d = parseKey(key); d.setDate(d.getDate() + n); return dateKey(d); };
export const todayKey = () => dateKey(new Date());
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

export const stamp = (key, min) => `${key}T${fromMin(min)}`;
export const splitStamp = s => ({ key: s.slice(0, 10), min: toMin(s.slice(11, 16)) });

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayShort = key => DAYS[parseKey(key).getDay()];
export const dayLong = key => DAYS_LONG[parseKey(key).getDay()];
export const weekday = key => parseKey(key).getDay();
export const fmtDate = key => { const d = parseKey(key); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const fmtDateLong = key => { const d = parseKey(key); return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const monthShort = key => MONTHS[parseKey(key).getMonth()];

export function fmtTime(min) {
  const h = Math.floor(min / 60), m = min % 60;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
}
export const fmtTimeShort = min => fmtTime(min).replace(' ', '');
export function fmtDur(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr${h > 1 ? 's' : ''}`;
}
