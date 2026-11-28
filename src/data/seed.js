// Realistic sample data: about six weeks of history and two weeks ahead,
// so the owner side never looks empty. Deterministic for a given day.

import { services, staff, serviceById, staffById, settings, salon, canDo } from './catalog.js';
import { planAt } from '../core/availability.js';
import { messageFor } from '../core/rules.js';
import { todayKey, addDays, toMin, nowMin, weekday } from '../core/time.js';

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const F_WOMEN = ['Nimali', 'Sanduni', 'Tharushi', 'Dilhani', 'Kaveesha', 'Hasini', 'Chamodi', 'Ruwani', 'Nethmi', 'Piumi', 'Sachini', 'Dinithi', 'Ishani', 'Madhavi', 'Anjali', 'Shehani', 'Upeksha', 'Gayani', 'Rashmi', 'Oshadi'];
const F_MEN = ['Kasun', 'Chathura', 'Ruwan', 'Dinesh', 'Lahiru', 'Isuru', 'Tharindu', 'Sahan', 'Pasindu', 'Nuwan', 'Janith', 'Malith', 'Supun', 'Ravindu', 'Dulaj', 'Kavindu', 'Asela', 'Gihan', 'Hasitha', 'Yasiru'];
const LAST = ['Perera', 'Silva', 'Fernando', 'Jayasinghe', 'Bandara', 'Wickramasinghe', 'Herath', 'Dissanayake', 'Rathnayake', 'Senanayake', 'Gunawardena', 'Karunaratne', 'Wijesinghe', 'Ekanayake', 'Kumara', 'Rajapaksha', 'Abeysekara', 'Weerasinghe', 'Samarasinghe', 'Liyanage'];
const NOTES = ['Sensitive scalp', 'Prefers Nadeesha', 'Allergic to ammonia dyes', 'Likes a quiet chair', 'Wedding on the 14th', 'Brings own products', ''];

const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeRef = r => 'VL-' + Array.from({ length: 4 }, () => REF_CHARS[Math.floor(r() * REF_CHARS.length)]).join('');

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

export function buildSeed() {
  const today = todayKey();
  const r = rng(Number(today.replaceAll('-', '')));

  const customers = [];
  const seen = new Set();
  while (customers.length < 140) {
    const female = r() < 0.55;
    const name = `${pick(r, female ? F_WOMEN : F_MEN)} ${pick(r, LAST)}`;
    if (seen.has(name)) continue;
    seen.add(name);
    customers.push({
      id: 'c' + customers.length,
      name,
      phone: `07${Math.floor(r() * 8)} ${String(Math.floor(r() * 900) + 100)} ${String(Math.floor(r() * 9000) + 1000)}`,
      gender: female ? 'f' : 'm',
      notes: r() < 0.12 ? pick(r, NOTES) : '',
      createdAt: addDays(today, -Math.floor(r() * 300) - 50),
    });
  }

  const byCat = cat => services.filter(s => s.cat === cat);
  const menu = {
    f: [['women', 5], ['colour', 3], ['skin', 3], ['nails', 3], ['bridal', 0.4]],
    m: [['men', 8], ['skin', 1.2], ['colour', 0.6]],
  };
  const weighted = (r, list) => {
    const total = list.reduce((t, [, w]) => t + w, 0);
    let x = r() * total;
    for (const [v, w] of list) if ((x -= w) <= 0) return v;
    return list[0][0];
  };
  function pickServices(c) {
    const cat = weighted(r, menu[c.gender]);
    const list = byCat(cat).filter(s => cat !== 'bridal' || s.id !== 'b-groom' || c.gender === 'm');
    const first = pick(r, list);
    const out = [first];
    if (r() < 0.22) {
      const extra = c.gender === 'm' ? serviceById['m-beard'] : pick(r, [serviceById['s-brow'], serviceById['n-mani'], serviceById['c-spa']]);
      if (extra && extra.id !== first.id && first.dur < 150) out.push(extra);
    }
    return out;
  }

  const appointments = [];
  const messages = [];
  const usedRefs = new Set();
  const now = nowMin();

  for (let d = -42; d <= 14; d++) {
    const key = addDays(today, d);
    const wd = weekday(key);
    const busyDay = wd === 0 || wd === 6 || wd === 5;
    const target = Math.round((busyDay ? 17 : 11) * (d > 0 ? Math.max(0.25, 1 - d / 16) : 1) + r() * 4);
    const ctx = { key, settings, appointments, busy: {} };
    let made = 0, tries = 0;
    while (made < target && tries < target * 6) {
      tries++;
      const c = pick(r, customers);
      const svcs = pickServices(c);
      // evenings are busier: bias toward 4–9 pm
      const base = r() < 0.55 ? toMin('16:00') + r() * 300 : toMin('09:00') + r() * 420;
      const start = Math.round(base / 15) * 15;
      const total = svcs.reduce((t, s) => t + s.dur, 0);
      if (start + total > toMin(settings.close)) continue;
      const plan = planAt(start, { key, services: svcs, staffId: 'any', staff, canDo, ctx });
      if (!plan) continue;
      ctx.busy = {};
      let ref; do ref = makeRef(r); while (usedRefs.has(ref)); usedRefs.add(ref);

      const endMin = start + total;
      let status = 'confirmed';
      if (d < 0 || (d === 0 && endMin <= now)) {
        const x = r(); status = x < 0.86 ? 'completed' : x < 0.93 ? 'no_show' : 'cancelled';
      } else if (d === 0 && start <= now) status = 'checked_in';
      else if (r() < 0.05) status = 'cancelled';

      // walk-ins only happen once the time has come; everything else was booked earlier
      const started = d < 0 || (d === 0 && start <= now);
      const x = r();
      const source = x < 0.58 ? 'online' : x < 0.8 || !started ? 'phone' : 'walk_in';
      let createdAt;
      if (source === 'walk_in') createdAt = plan[0].start;
      else {
        const back = Math.floor(r() * 9) + (d > 0 ? 0 : 1);
        const ck = addDays(key, -back) < today ? addDays(key, -back) : addDays(today, -Math.floor(r() * 3));
        const cm = ck === today ? Math.min(now - 5, toMin('08:00') + Math.floor(r() * 720)) : toMin('08:00') + Math.floor(r() * 780);
        createdAt = `${ck}T${String(Math.floor(Math.max(0, cm) / 60)).padStart(2, '0')}:${String(Math.max(0, cm) % 60).padStart(2, '0')}`;
      }
      const a = {
        id: 'a' + appointments.length,
        ref, customerId: c.id, items: plan, status, source,
        total: svcs.reduce((t, s) => t + s.price, 0),
        notes: '',
        createdAt,
      };
      appointments.push(a);
      made++;

      if (d >= -3) {
        const helpers = { customer: c, serviceById, staffById, salon };
        if (source !== 'walk_in') messages.push({ id: 'm' + messages.length, appointmentId: a.id, type: 'confirm', channel: 'whatsapp', body: messageFor('confirm', a, helpers), sentAt: a.createdAt });
        if (status === 'completed') messages.push({ id: 'm' + messages.length, appointmentId: a.id, type: 'thank_you', channel: 'whatsapp', body: messageFor('thank_you', a, helpers), sentAt: a.items.at(-1).end });
      }
      if (d === 1 && status === 'confirmed' && now >= toMin('09:00')) {
        messages.push({ id: 'm' + messages.length, appointmentId: a.id, type: 'reminder', channel: 'sms', body: messageFor('reminder', a, { customer: c, serviceById, staffById, salon }), sentAt: `${today}T09:00` });
      }
    }
  }

  appointments.sort((a, b) => a.items[0].start.localeCompare(b.items[0].start));
  const nowStamp = `${today}T${String(Math.floor(now / 60)).padStart(2, '0')}:${String(now % 60).padStart(2, '0')}`;
  const sent = messages.filter(m => m.sentAt <= nowStamp);
  sent.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  return { version: 2, seededOn: today, customers, appointments, messages: sent, highlight: null };
}

