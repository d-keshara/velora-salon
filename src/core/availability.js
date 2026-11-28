// Booking engine: works out which start times are really free and who does what.
// Pure functions — no storage or DOM — so the same engine can run other demos.

import { toMin, weekday, stamp, splitStamp, todayKey, nowMin } from './time.js';

const ACTIVE = new Set(['confirmed', 'checked_in', 'completed', 'no_show']);

/** Busy intervals [start, end) in minutes for one staff member on one day. */
export function busyFor(staffId, key, appointments) {
  const out = [];
  for (const a of appointments) {
    if (!ACTIVE.has(a.status)) continue;
    for (const it of a.items) {
      if (it.staffId !== staffId) continue;
      const s = splitStamp(it.start), e = splitStamp(it.end);
      if (s.key === key) out.push([s.min, e.min]);
    }
  }
  return out;
}

export function shiftFor(staffMember, key, settings) {
  if (settings.holidays.includes(key)) return null;
  if (staffMember.daysOff?.includes(key)) return null;
  return staffMember.week[weekday(key)] || null;
}

const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

export function isFree(staffMember, key, start, end, ctx) {
  const sh = shiftFor(staffMember, key, ctx.settings);
  if (!sh) return false;
  if (start < toMin(sh.start) || end > toMin(sh.end)) return false;
  for (const b of sh.breaks) if (overlaps(start, end, toMin(b.start), toMin(b.end))) return false;
  const busy = ctx.busy[staffMember.id] ??= busyFor(staffMember.id, key, ctx.appointments);
  for (const [b0, b1] of busy) if (overlaps(start, end, b0, b1)) return false;
  return true;
}

/** Minutes already booked for a person that day (used to share work fairly). */
function load(staffId, ctx) {
  const busy = ctx.busy[staffId] ??= busyFor(staffId, ctx.key, ctx.appointments);
  return busy.reduce((t, [a, b]) => t + (b - a), 0);
}

/**
 * Try to place the services back to back from `start`.
 * staffId: a person's id, or 'any'. A chosen person does every service they can;
 * anything outside their skills goes to whoever is free.
 */
export function planAt(start, { key, services, staffId, staff, canDo, ctx }) {
  const plan = [];
  let t = start, prev = staffId === 'any' ? null : staffId;
  for (const svc of services) {
    const end = t + svc.dur;
    const able = staff.filter(p => canDo(p, svc));
    const order = [...able].sort((a, b) => {
      // keep the same person where possible, then the least busy
      const pa = a.id === prev ? -1 : 0, pb = b.id === prev ? -1 : 0;
      return pa - pb || load(a.id, ctx) - load(b.id, ctx);
    });
    const who = order.find(p => isFree(p, key, t, end, ctx));
    if (!who) return null;
    if (staffId !== 'any' && canDo(staff.find(p => p.id === staffId), svc) && who.id !== staffId) return null;
    plan.push({ serviceId: svc.id, staffId: who.id, start: stamp(key, t), end: stamp(key, end) });
    prev = who.id;
    t = end;
  }
  return plan;
}

/** All candidate start times for a day, each marked free or taken. */
export function daySlots({ key, services, staffId, staff, canDo, settings, appointments, step = 30 }) {
  const total = services.reduce((t, s) => t + s.dur, 0);
  const open = toMin(settings.open), close = toMin(settings.close);
  const ctx = { key, settings, appointments, busy: {} };
  const earliest = key === todayKey() ? nowMin() + settings.minNoticeMin : -1;
  const out = [];
  for (let m = open; m + total <= close; m += step) {
    if (m < earliest) { out.push({ min: m, plan: null, past: true }); continue; }
    out.push({ min: m, plan: planAt(m, { key, services, staffId, staff, canDo, ctx }) });
  }
  return out;
}

/** Re-check a plan just before saving, so two tabs can't take the same slot. */
export function stillFree(plan, { staff, settings, appointments }) {
  for (const it of plan) {
    const s = splitStamp(it.start), e = splitStamp(it.end);
    const ctx = { key: s.key, settings, appointments, busy: {} };
    const p = staff.find(x => x.id === it.staffId);
    if (!p || !isFree(p, s.key, s.min, e.min, ctx)) return false;
  }
  return true;
}
