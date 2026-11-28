// Day strip + slot grid, shared by booking and rescheduling.

import { staff, settings, canDo } from '../data/catalog.js';
import { store } from '../data/store.js';
import { daySlots } from '../core/availability.js';
import { todayKey, addDays, dayShort, parseKey, monthShort, fmtTime } from '../core/time.js';
import { gsap, reduced } from './motion.js';

export function createTimePicker({ daysEl, slotsEl, getServices, getStaffId, excludeId = null, onPick }) {
  let day = null, chosen = null, data = null;

  const appts = () => data.appointments.filter(a => a.id !== excludeId);
  const slotsFor = key => daySlots({ key, services: getServices(), staffId: getStaffId(), staff, canDo, settings, appointments: appts() });

  async function render(keepDay = true) {
    data = await store.snapshot();
    const keys = Array.from({ length: settings.maxAdvanceDays }, (_, i) => addDays(todayKey(), i));
    const counts = keys.map(k => slotsFor(k).filter(s => s.plan).length);
    if (!keepDay || !day || !keys.includes(day)) day = keys[counts.findIndex(c => c > 0)] ?? keys[0];
    daysEl.innerHTML = keys.map((k, i) => {
      const d = parseKey(k);
      return `<button class="day${k === day ? ' on' : ''}${counts[i] ? '' : ' full'}" data-k="${k}">${i === 0 ? 'Today' : i === 1 ? 'Tmrw' : dayShort(k)}<b>${d.getDate()}</b><small>${counts[i] ? counts[i] + ' free' : 'Full'}</small></button>`;
    }).join('');
    daysEl.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    renderSlots();
  }

  function renderSlots(animate = false) {
    const list = slotsFor(day);
    const groups = [['Morning', 0, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1440]];
    const html = groups.map(([name, a, b]) => {
      const g = list.filter(s => s.min >= a && s.min < b && !s.past);
      if (!g.length) return '';
      return `<div class="slot-grp"><span class="label">${name}</span><div class="slots">${g.map(s =>
        `<button class="slot${chosen && chosen.key === day && chosen.min === s.min ? ' on' : ''}" data-m="${s.min}" ${s.plan ? '' : 'disabled'}>${fmtTime(s.min).replace(' ', '')}</button>`).join('')}</div></div>`;
    }).join('');
    slotsEl.innerHTML = list.some(s => s.plan) ? html : `<div class="empty">No free times on ${dayShort(day)} ${parseKey(day).getDate()} ${monthShort(day)} for this choice. Try another day${getStaffId() !== 'any' ? ' or “Any stylist”' : ''}.</div>`;
    if (animate && !reduced) gsap.from(slotsEl.querySelectorAll('.slot'), { opacity: 0, y: 10, rotationX: -50, transformOrigin: 'top', duration: .5, stagger: .012, ease: 'expo.out' });
  }

  daysEl.addEventListener('click', e => {
    const b = e.target.closest('.day'); if (!b) return;
    day = b.dataset.k;
    daysEl.querySelectorAll('.day').forEach(x => x.classList.toggle('on', x === b));
    renderSlots(true);
  });
  slotsEl.addEventListener('click', e => {
    const b = e.target.closest('.slot'); if (!b || b.disabled) return;
    const min = +b.dataset.m;
    const s = slotsFor(day).find(x => x.min === min);
    chosen = { key: day, min, plan: s.plan };
    slotsEl.querySelectorAll('.slot').forEach(x => x.classList.toggle('on', x === b));
    onPick(chosen);
  });

  return {
    render,
    preset(key, min) {
      day = key;
      const s = slotsFor(key).find(x => x.min === min);
      if (s?.plan) { chosen = { key, min, plan: s.plan }; onPick(chosen); return true; }
      return false;
    },
    clear() { chosen = null; },
    get chosen() { return chosen; },
    async ready() { data = await store.snapshot(); },
  };
}
