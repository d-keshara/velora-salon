import { renderChrome } from './layout.js';
import { initMotion, gsap, reduced } from './motion.js';
import { createTimePicker } from './timepicker.js';
import { serviceById, staffById, settings, fmtLKR } from '../data/catalog.js';
import { store } from '../data/store.js';
import { STATUS, customerCanChange } from '../core/rules.js';
import { fmtDateLong, fmtTime, splitStamp } from '../core/time.js';

renderChrome('booking');
initMotion();

const view = document.getElementById('view');
const form = document.getElementById('find');
const q = new URLSearchParams(location.search);
let found = null; // when the visitor arrives from the confirmation page we trust the ref alone

form.addEventListener('submit', async e => {
  e.preventDefault();
  const res = await store.findBooking(form.ref.value, form.phone.value);
  document.getElementById('findErr').hidden = !!res;
  if (res) show(res);
});

if (q.get('ref')) {
  const res = await store.findBooking(q.get('ref'));
  if (res) show(res);
}

function toast(t) {
  const el = document.getElementById('toast');
  el.textContent = t; el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3400);
}

function show({ appt, customer }) {
  found = { appt, customer };
  const s = splitStamp(appt.items[0].start);
  const names = [...new Set(appt.items.map(i => staffById[i.staffId].name))].join(' & ');
  const can = customerCanChange(appt, settings);
  view.innerHTML = `
  <div class="ticket" style="max-width:720px">
    <div class="top"><b>${appt.ref}</b><span class="label">${STATUS[appt.status]}</span></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px 30px">
      <div><span class="label">Date</span><p class="serif" style="font-size:26px">${fmtDateLong(s.key)}</p></div>
      <div><span class="label">Time</span><p class="serif" style="font-size:26px">${fmtTime(s.min)}</p></div>
      <div><span class="label">Services</span><p>${appt.items.map(i => serviceById[i.serviceId].name).join(', ')}</p></div>
      <div><span class="label">With</span><p>${names}</p></div>
      <div><span class="label">Name</span><p>${customer.name}</p></div>
      <div><span class="label">Total</span><p>LKR ${fmtLKR(appt.total)}</p></div>
    </div>
    <div class="actions" style="border-top:1px dashed var(--line);padding-top:20px">
      ${can ? `<button class="btn" id="move">Choose a new time <span class="arr"></span></button><button class="btn ghost" id="cancel">Cancel booking</button>`
            : `<p class="note">${appt.status === 'confirmed' ? 'It’s less than 3 hours to go — please call 025 000 0000 to change this booking.' : 'This booking can’t be changed online.'}</p>`}
    </div>
  </div>
  <div id="resched" hidden style="max-width:900px;margin-top:40px">
    <h2 class="serif" style="font-size:36px;margin-bottom:18px">Pick a new time</h2>
    <div class="days" id="days"></div><div id="slots"></div>
    <button class="btn ox" id="saveMove" disabled style="margin-top:10px">Move my booking <span class="arr"></span></button>
  </div>`;
  if (!reduced) gsap.from(view.firstElementChild, { y: 40, opacity: 0, rotationX: 12, transformPerspective: 1200, duration: .9, ease: 'expo.out' });

  document.getElementById('cancel')?.addEventListener('click', async e => {
    const b = e.currentTarget;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to cancel'; return; }
    await store.setStatus(appt.id, 'cancelled');
    toast('Booking cancelled. The salon has been told.');
    show(await store.findBooking(appt.ref));
  });

  document.getElementById('move')?.addEventListener('click', async () => {
    const box = document.getElementById('resched');
    box.hidden = false;
    const svcs = appt.items.map(i => serviceById[i.serviceId]);
    const keep = appt.items[0].staffId;
    let pick = null;
    const picker = createTimePicker({
      daysEl: document.getElementById('days'), slotsEl: document.getElementById('slots'),
      getServices: () => svcs, getStaffId: () => keep, excludeId: appt.id,
      onPick: p => { pick = p; document.getElementById('saveMove').disabled = false; },
    });
    await picker.render(false);
    document.getElementById('saveMove').onclick = async () => {
      try {
        await store.reschedule(appt.id, pick.plan);
        toast(`Moved to ${fmtDateLong(pick.key)}, ${fmtTime(pick.min)}.`);
        show(await store.findBooking(appt.ref));
      } catch { toast('That time was just taken — please pick another.'); picker.render(); }
    };
    box.scrollIntoView({ behavior: 'smooth' });
  });
}
