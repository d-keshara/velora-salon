// Data layer. Screens only talk to this async interface, so the localStorage
// adapter below can later be swapped for a real API without touching the UI.
// Tabs in the same browser stay in sync through BroadcastChannel.

import { staff, settings, salon, serviceById, staffById, canDo } from './catalog.js';
import { buildSeed, makeRef } from './seed.js';
import { stillFree } from '../core/availability.js';
import { messageFor } from '../core/rules.js';
import { todayKey } from '../core/time.js';

const KEY = 'velora.demo.v1';
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('velora') : null;
const listeners = new Set();
let memory = null; // fallback when storage is blocked

function read() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch { data = memory; }
  data ??= memory;
  // fresh sample data every day keeps the demo clean
  if (!data || data.version !== 2 || data.seededOn !== todayKey()) {
    data = buildSeed();
    write(data, null);
  }
  return data;
}

function write(data, event) {
  memory = data;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode: keep in memory */ }
  if (event) {
    channel?.postMessage(event);
    listeners.forEach(fn => fn(event));
  }
}

channel?.addEventListener('message', e => listeners.forEach(fn => fn(e.data)));
window.addEventListener('storage', e => { if (e.key === KEY && !channel) listeners.forEach(fn => fn({ type: 'sync' })); });

const rand = () => Math.random();

function log(data, type, appt, channelName = 'whatsapp') {
  const customer = data.customers.find(c => c.id === appt.customerId);
  const body = messageFor(type, appt, { customer, serviceById, staffById, salon });
  const msg = { id: 'm' + Date.now().toString(36) + Math.floor(rand() * 1e4), appointmentId: appt.id, type, channel: channelName, body, sentAt: nowStamp() };
  data.messages.push(msg);
  return msg;
}

function nowStamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${todayKey()}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const normPhone = p => p.replace(/\D/g, '').replace(/^94/, '0');

export const store = {
  async snapshot() { return read(); },

  async createBooking({ name, phone, notes = '', plan, source = 'online' }) {
    const data = read();
    if (!stillFree(plan, { staff, settings, appointments: data.appointments })) {
      throw new Error('taken');
    }
    let customer = phone.trim() ? data.customers.find(c => normPhone(c.phone) === normPhone(phone)) : null;
    if (!customer) {
      customer = { id: 'c' + Date.now().toString(36), name: name.trim(), phone: phone.trim(), gender: '', notes: '', createdAt: todayKey() };
      data.customers.push(customer);
    }
    let ref; do ref = makeRef(rand); while (data.appointments.some(a => a.ref === ref));
    const appt = {
      id: 'a' + Date.now().toString(36), ref, customerId: customer.id, items: plan, status: 'confirmed', source,
      total: plan.reduce((t, i) => t + serviceById[i.serviceId].price, 0), notes, createdAt: nowStamp(), isNew: true,
    };
    data.appointments.push(appt);
    data.appointments.sort((a, b) => a.items[0].start.localeCompare(b.items[0].start));
    const msg = source === 'walk_in' ? null : log(data, 'confirm', appt);
    write(data, { type: 'created', id: appt.id, ref, msg });
    return { appt, customer, msg };
  },

  async findBooking(ref, phone) {
    const data = read();
    const a = data.appointments.find(x => x.ref.toUpperCase() === ref.trim().toUpperCase());
    if (!a) return null;
    const c = data.customers.find(x => x.id === a.customerId);
    if (phone && normPhone(c.phone) !== normPhone(phone)) return null;
    return { appt: a, customer: c };
  },

  async setStatus(id, status) {
    const data = read();
    const a = data.appointments.find(x => x.id === id);
    if (!a) return;
    a.status = status;
    a.isNew = false;
    let msg = null;
    if (status === 'cancelled') msg = log(data, 'cancel', a);
    if (status === 'completed') msg = log(data, 'thank_you', a);
    write(data, { type: 'status', id, status, msg });
    return a;
  },

  async reschedule(id, plan) {
    const data = read();
    const a = data.appointments.find(x => x.id === id);
    const others = data.appointments.filter(x => x.id !== id);
    if (!stillFree(plan, { staff, settings, appointments: others })) throw new Error('taken');
    a.items = plan;
    data.appointments.sort((x, y) => x.items[0].start.localeCompare(y.items[0].start));
    const msg = log(data, 'reschedule', a);
    write(data, { type: 'rescheduled', id, msg });
    return a;
  },

  async markSeen(id) {
    const data = read();
    const a = data.appointments.find(x => x.id === id);
    if (a?.isNew) { a.isNew = false; write(data, { type: 'seen', id }); }
  },

  async updateCustomerNotes(id, notes) {
    const data = read();
    const c = data.customers.find(x => x.id === id);
    if (c) { c.notes = notes; write(data, { type: 'customer', id }); }
  },

  async reset() {
    const data = buildSeed();
    write(data, { type: 'reset' });
  },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

export { staff, settings, salon, serviceById, staffById, canDo };
