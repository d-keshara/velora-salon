import { renderChrome, img } from './layout.js';
import { initMotion, gsap, reduced, getLenis } from './motion.js';
import { createTimePicker } from './timepicker.js';
import { categories, services, staff, serviceById, staffById, canDo, fmtLKR, salon } from '../data/catalog.js';
import { store } from '../data/store.js';
import { fmtDur, fmtDateLong, fmtTime, splitStamp } from '../core/time.js';

renderChrome('book');

const q = new URLSearchParams(location.search);
const state = {
  step: 0,
  picked: (q.get('s') || '').split(',').filter(id => serviceById[id]),
  staffId: staffById[q.get('p')] ? q.get('p') : 'any',
  slot: null,
};
const chosenServices = () => state.picked.map(id => serviceById[id]);

/* ---------- step 1: services ---------- */
const svcPick = document.getElementById('svcPick');
svcPick.innerHTML = categories.map(c => `
  <div class="grp"><span class="label">${c.name}</span>
  ${services.filter(s => s.cat === c.id).map(s => `
    <button class="opt" data-id="${s.id}" type="button">
      <span class="n">${s.name}</span><span class="d">${fmtDur(s.dur)}</span>
      <span class="p">${s.from ? '<small class="note">from </small>' : ''}${fmtLKR(s.price)}</span><span class="add"></span>
    </button>`).join('')}</div>`).join('');
function syncPicks() {
  svcPick.querySelectorAll('.opt').forEach(o => o.querySelector('.add').classList.toggle('on', state.picked.includes(o.dataset.id)));
}
svcPick.addEventListener('click', e => {
  const o = e.target.closest('.opt'); if (!o) return;
  const id = o.dataset.id;
  state.picked = state.picked.includes(id) ? state.picked.filter(x => x !== id) : [...state.picked, id];
  state.slot = null; picker.clear();
  syncPicks(); summary();
});

/* ---------- step 2: stylist ---------- */
function renderPeople() {
  const svcs = chosenServices();
  const able = p => svcs.some(s => canDo(p, s));
  if (state.staffId !== 'any' && !able(staffById[state.staffId])) state.staffId = 'any';
  document.getElementById('people').innerHTML =
    `<button class="person any${state.staffId === 'any' ? ' on' : ''}" data-id="any" type="button"><div class="ph">V</div><div class="tx"><b>Any stylist</b><span>Most free times</span></div></button>` +
    staff.map(p => `<button class="person${state.staffId === p.id ? ' on' : ''}" data-id="${p.id}" type="button" ${able(p) ? '' : 'disabled'}>
      <div class="ph"><img src="${img(p.photo, 800)}" alt="" loading="lazy"></div>
      <div class="tx"><b>${p.name}</b><span>${able(p) ? p.role : 'Doesn’t do these services'}</span></div></button>`).join('');
  const p = staffById[state.staffId];
  const others = p ? svcs.filter(s => !canDo(p, s)) : [];
  document.getElementById('staffNote').textContent = others.length
    ? `${others.map(s => s.name).join(', ')} will be with another team member, straight after.` : '';
}
document.getElementById('people').addEventListener('click', e => {
  const b = e.target.closest('.person'); if (!b || b.disabled) return;
  state.staffId = b.dataset.id; state.slot = null; picker.clear();
  renderPeople(); summary();
});

/* ---------- step 3: time ---------- */
const picker = createTimePicker({
  daysEl: document.getElementById('days'), slotsEl: document.getElementById('slots'),
  getServices: chosenServices, getStaffId: () => state.staffId,
  onPick: s => { state.slot = s; summary(); },
});

/* ---------- summary + next ---------- */
const nextBtn = document.getElementById('next');
function summary() {
  const svcs = chosenServices();
  document.getElementById('sumList').innerHTML = svcs.length
    ? svcs.map(s => `<div class="li"><span>${s.name}<small>${fmtDur(s.dur)}</small></span><span class="num">${s.from ? 'from ' : ''}${fmtLKR(s.price)}</span></div>`).join('')
    : '<p class="nil">Nothing yet — add a service.</p>';
  document.getElementById('sumTot').textContent = `LKR ${fmtLKR(svcs.reduce((t, s) => t + s.price, 0))}`;
  const when = document.getElementById('sumWhen');
  if (state.slot) {
    const names = [...new Set(state.slot.plan.map(i => staffById[i.staffId].name))].join(' & ');
    when.innerHTML = `<b>${fmtDateLong(state.slot.key)}</b><br>${fmtTime(state.slot.min)} · with ${names}`;
  }
  when.classList.toggle('on', !!state.slot);
  const labels = ['Choose a stylist', 'Choose a time', 'Add your details', 'Confirm booking'];
  const ok = [svcs.length > 0, true, !!state.slot, true][state.step];
  nextBtn.disabled = !ok;
  document.getElementById('nextText').textContent = !svcs.length ? 'Choose a service' : state.step === 2 && !state.slot ? 'Pick a time' : labels[state.step];
  nextBtn.classList.toggle('ox', state.step === 3);
  stepper();
}

function stepper() {
  const reach = [true, state.picked.length > 0, state.picked.length > 0, !!state.slot];
  document.querySelectorAll('#stepper button').forEach((b, i) => {
    b.classList.toggle('on', i === state.step);
    b.classList.toggle('done', i < state.step);
    b.disabled = !reach[i];
  });
}
document.getElementById('stepper').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  go(+b.dataset.step);
});

/* 3D turn between steps, like a card being flipped over */
async function go(n, instant = false) {
  if (n === state.step && !instant) return;
  const from = document.querySelector(`.step[data-step="${state.step}"]`);
  const to = document.querySelector(`.step[data-step="${n}"]`);
  const dir = n > state.step ? 1 : -1;
  if (n === 1) renderPeople();
  if (n === 2) await picker.render();
  state.step = n;
  summary();
  const swap = () => { document.querySelectorAll('.step').forEach(s => (s.hidden = s !== to)); };
  if (reduced || instant) { swap(); return; }
  await gsap.to(from, { rotationY: -35 * dir, opacity: 0, x: -40 * dir, duration: .35, ease: 'power2.in' });
  gsap.set(from, { clearProps: 'all' });
  swap();
  gsap.fromTo(to, { rotationY: 35 * dir, opacity: 0, x: 40 * dir }, { rotationY: 0, opacity: 1, x: 0, duration: .7, ease: 'expo.out', clearProps: 'transform' });
  const top = document.querySelector('.stepper').getBoundingClientRect().top + scrollY - 110;
  if (scrollY > top) (getLenis()?.scrollTo(top) ?? scrollTo({ top, behavior: 'smooth' }));
}

nextBtn.addEventListener('click', () => {
  if (state.step < 3) return go(state.step + 1);
  confirm();
});

/* ---------- confirm ---------- */
const form = document.getElementById('form');
const phoneOk = v => /^(?:\+?94|0)?7\d{8}$/.test(v.replace(/[\s-]/g, ''));
async function confirm() {
  const name = form.name.value.trim(), phone = form.phone.value.trim();
  document.getElementById('fName').classList.toggle('bad', !name);
  document.getElementById('fPhone').classList.toggle('bad', !phoneOk(phone));
  if (!name || !phoneOk(phone)) return;
  nextBtn.disabled = true;
  try {
    const res = await store.createBooking({ name, phone, notes: form.notes.value.trim(), plan: state.slot.plan });
    sessionStorage.removeItem('velora-pick');
    showDone(res);
  } catch {
    toast('Sorry — that time was just taken. Please pick another.');
    state.slot = null; picker.clear();
    go(2);
  }
}

function toast(t) {
  const el = document.getElementById('toast');
  el.textContent = t; el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3600);
}

function icsFor(appt) {
  const s = splitStamp(appt.items[0].start), e = splitStamp(appt.items.at(-1).end);
  const dt = (k, m) => `${k.replaceAll('-', '')}T${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Velora demo//EN', 'BEGIN:VEVENT', `UID:${appt.ref}@velora.demo`,
    `DTSTART:${dt(s.key, s.min)}`, `DTEND:${dt(e.key, e.min)}`, `SUMMARY:Velora — ${appt.items.map(i => serviceById[i.serviceId].name).join(' + ')}`,
    `LOCATION:${salon.address.join(', ')}`, `DESCRIPTION:Booking ref ${appt.ref}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
}

function showDone({ appt, customer, msg }) {
  const s = splitStamp(appt.items[0].start);
  const names = [...new Set(appt.items.map(i => staffById[i.staffId].name))].join(' & ');
  const app = document.getElementById('app');
  app.innerHTML = `
  <div class="done-wrap">
    <div class="appt-card" data-tilt-zone>
      <div class="inner" data-tilt="6">
        <div class="face front">
          <span class="label" style="color:var(--sand)">Appointment card</span>
          <div class="logo">Vel<i>o</i>ra</div>
          <span style="font-size:13px;color:#CFC4B8">${salon.address.join(' · ')}</span>
        </div>
        <div class="face back">
          <div><span class="label">Booking reference</span><div class="ref" style="margin-top:8px">${appt.ref}</div></div>
          <div class="stamp">Con&shy;firmed</div>
          <div class="row2">
            <div><span class="label">Date</span><b>${fmtDateLong(s.key)}</b></div>
            <div><span class="label">Time</span><b>${fmtTime(s.min)}</b></div>
            <div><span class="label">With</span><b>${names}</b></div>
            <div><span class="label">Total</span><b>LKR ${fmtLKR(appt.total)}</b></div>
          </div>
          <div style="font-size:13.5px;color:var(--ink-2);border-top:1px dashed var(--line);padding-top:12px">${appt.items.map(i => serviceById[i.serviceId].name).join(' · ')}</div>
        </div>
      </div>
    </div>
    <div>
      <div class="label">All set, ${customer.name.split(' ')[0]}</div>
      <h1 class="serif" style="font-size:clamp(44px,5vw,72px);line-height:.95;margin-top:14px">See you on<br><em style="color:var(--oxblood)">${fmtDateLong(s.key).split(',')[0]}.</em></h1>
      <div class="wa"><div class="from">WhatsApp from Velora · to ${customer.phone}</div><div class="bubble"><span id="waText"></span><small>${new Date().toTimeString().slice(0, 5)} ✓✓</small></div></div>
      <div class="owner-cta">
        <p><b>See what the salon owner sees</b>Your booking just landed in Velora’s dashboard, on ${names}’s schedule.</p>
        <a class="btn ox" href="/admin/?new=${appt.id}" target="_blank" rel="noopener">Open owner dashboard <span class="arr"></span></a>
      </div>
      <div class="actions">
        <a class="btn ghost" href="${icsFor(appt)}" download="velora-${appt.ref}.ics">Add to calendar</a>
        <a class="ulink" href="/booking.html?ref=${appt.ref}" style="align-self:center">Change or cancel</a>
      </div>
    </div>
  </div>`;
  scrollTo(0, 0); getLenis()?.scrollTo(0, { immediate: true });
  import('./motion.js').then(m => m.tilts(app));
  const text = msg?.body || '';
  const waEl = document.getElementById('waText');
  if (reduced) { gsap.set('.appt-card .inner', { rotationY: 180 }); waEl.textContent = text; return; }
  gsap.timeline()
    .from('.appt-card', { y: 120, opacity: 0, duration: 1, ease: 'expo.out' })
    .to('.appt-card .inner', { rotationY: 180, duration: 1.4, ease: 'expo.inOut' }, '-=.3')
    .from('.stamp', { scale: 2.4, opacity: 0, rotation: -40, duration: .5, ease: 'back.out(2)' }, '-=.25')
    .from('.done-wrap > div:last-child > *', { y: 30, opacity: 0, stagger: .08, duration: .8, ease: 'expo.out' }, '-=1.4');
  // the message "types" in
  let i = 0;
  const tick = () => { waEl.textContent = text.slice(0, i += 3); if (i < text.length) requestAnimationFrame(tick); };
  setTimeout(tick, 1100);
}

/* ---------- start ---------- */
initMotion();
syncPicks();
await picker.ready();
let start = 0;
if (state.picked.length) start = 1;
if (state.picked.length && q.get('p')) start = 2;
if (state.picked.length && q.get('d') && q.get('t') && picker.preset(q.get('d'), +q.get('t'))) start = 3;
if (start >= 1) renderPeople();
if (start === 2) await picker.render();
document.querySelectorAll('.step').forEach(s => (s.hidden = +s.dataset.step !== start));
state.step = start;
summary();
