// Velora owner dashboard. Reads and writes through the same store as the
// customer site, and re-renders live when a booking arrives from another tab.

import gsap from 'gsap';
import { store } from '../data/store.js';
import { staff, settings, serviceById, staffById, canDo, fmtLKR, categories } from '../data/catalog.js';
import { daySlots } from '../core/availability.js';
import { STATUS, nextActions, startOf, endOf } from '../core/rules.js';
import { todayKey, addDays, toMin, nowMin, splitStamp, fmtDate, fmtDateLong, fmtTime, fmtTimeShort, fmtDur, dayShort, parseKey, weekday } from '../core/time.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ICON = {
  today: '<path d="M3 5h14v12H3zM3 9h14M7 3v4M13 3v4"/>',
  calendar: '<path d="M3 4h14v13H3zM3 8h14M7 2v4M13 2v4M6 11h2M9 11h2M12 11h2M6 14h2M9 14h2"/>',
  bookings: '<path d="M4 3h12v14H4zM7 7h6M7 10h6M7 13h4"/>',
  customers: '<circle cx="8" cy="7" r="3"/><path d="M2 17c0-3 3-5 6-5s6 2 6 5M14 4a3 3 0 0 1 0 6M15 12c2 .5 3 2 3 5"/>',
  messages: '<path d="M3 4h14v10H8l-4 3v-3H3z"/>',
  reports: '<path d="M3 17V3M3 17h14M6 14V9M10 14V6M14 14v-3"/>',
  team: '<circle cx="10" cy="6" r="3"/><path d="M4 17c0-3.5 2.7-6 6-6s6 2.5 6 6"/>',
  settings: '<circle cx="10" cy="10" r="2.5"/><path d="M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8"/>',
  more: '<circle cx="4" cy="10" r="1.3"/><circle cx="10" cy="10" r="1.3"/><circle cx="16" cy="10" r="1.3"/>',
  left: '<path d="M12 4l-6 6 6 6"/>', right: '<path d="M8 4l6 6-6 6"/>', close: '<path d="M5 5l10 10M15 5L5 15"/>',
  search: '<circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/>', bell: '<path d="M5 14V9a5 5 0 0 1 10 0v5l1.5 2h-13zM8 18h4"/>',
};
const icon = (n, w = 18) => `<svg viewBox="0 0 20 20" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

const VIEWS = [
  ['today', 'Today'], ['calendar', 'Calendar'], ['bookings', 'Bookings'], ['customers', 'Customers'],
  ['messages', 'Messages'], ['reports', 'Reports'], ['team', 'Team & hours'], ['settings', 'Settings'],
];

const q = new URLSearchParams(location.search);
const ui = {
  view: 'today', day: todayKey(), weekStart: null,
  filter: 'upcoming', search: '', csearch: '', range: 30, openId: null, openCustomer: null,
};
let data = null;

/* ---------------- gate (one-tap demo login) ---------------- */
function gate() {
  let ok = false;
  try { ok = localStorage.getItem('velora-owner') === '1'; } catch {}
  if (ok) return Promise.resolve();
  document.body.insertAdjacentHTML('beforeend', `
    <div class="gate" id="gate">
      <div class="pic"><img src="/img/int-01-1600.webp" alt=""><p>Every chair, every booking and every rupee — on one screen, on your phone.</p></div>
      <div class="form">
        <div class="label">Velora · owner dashboard</div>
        <h1>Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, Shanika.</h1>
        <p style="color:var(--ink-2)">This is the salon owner’s side of the demo. In a real system you’d sign in with your PIN; here it fills itself in.</p>
        <div class="pin" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <button class="btn ox" id="enter" style="align-self:flex-start">Enter as owner <span class="arr"></span></button>
      </div>
    </div>`);
  return new Promise(res => {
    $('#enter').addEventListener('click', () => {
      const dots = [...document.querySelectorAll('.pin span')];
      dots.forEach((d, i) => setTimeout(() => (d.textContent = '•'), i * 110));
      setTimeout(() => {
        try { localStorage.setItem('velora-owner', '1'); } catch {}
        const g = $('#gate');
        if (reduced) { g.remove(); return res(); }
        gsap.to(g, { clipPath: 'inset(0 0 100% 0)', duration: .8, ease: 'expo.inOut', onComplete: () => { g.remove(); } });
        res();
      }, 560);
    });
  });
}

/* ---------------- helpers ---------------- */
const cust = id => data.customers.find(c => c.id === id);
const apptsOn = key => data.appointments.filter(a => a.items[0].start.startsWith(key));
const svcNames = a => a.items.map(i => serviceById[i.serviceId].name).join(' + ');
const staffNames = a => [...new Set(a.items.map(i => staffById[i.staffId].name))].join(' & ');
const pill = s => `<span class="pill ${s}">${STATUS[s]}</span>`;
const SRC = { online: 'Online', phone: 'Phone', walk_in: 'Walk-in' };
const OPEN = toMin(settings.open), CLOSE = toMin(settings.close);

function tile(label, value, sub = '') { return `<div class="tile"><span class="label">${label}</span><b>${value}</b><small>${sub}</small></div>`; }

/* ---------------- nav ---------------- */
function renderNav() {
  const newCount = data.appointments.filter(a => a.isNew).length;
  $('#sideNav').innerHTML = VIEWS.map(([id, t]) =>
    `<a href="#${id}" class="${ui.view === id ? 'on' : ''}">${icon(id)}${t}${id === 'bookings' && newCount ? `<span class="count">${newCount} new</span>` : ''}</a>`).join('');
  const tabs = ['today', 'calendar', 'bookings', 'customers'];
  $('#tabbar').innerHTML = tabs.map(id => `<a href="#${id}" class="${ui.view === id ? 'on' : ''}">${icon(id, 20)}${VIEWS.find(v => v[0] === id)[1]}</a>`).join('') +
    `<a href="#" id="moreBtn" class="${tabs.includes(ui.view) ? '' : 'on'}">${icon('more', 20)}More</a>`;
  $('#more').innerHTML = VIEWS.slice(4).map(([id, t]) => `<a href="#${id}">${icon(id, 20)}${t}</a>`).join('') + '<a href="/" target="_blank">↗ View website</a>';
}
document.addEventListener('click', e => {
  if (e.target.closest('#moreBtn')) { e.preventDefault(); $('#more').classList.toggle('on'); $('#scrim').classList.add('on'); }
  else if (e.target.closest('#more a')) $('#more').classList.remove('on'), $('#scrim').classList.remove('on');
});

/* ---------------- views ---------------- */
function viewToday() {
  const key = ui.day, isToday = key === todayKey();
  const list = apptsOn(key);
  const live = list.filter(a => a.status !== 'cancelled');
  const done = live.filter(a => a.status === 'completed');
  const income = done.reduce((t, a) => t + a.total, 0);
  const expected = live.filter(a => a.status !== 'no_show').reduce((t, a) => t + a.total, 0);
  const inChair = live.filter(a => a.status === 'checked_in');
  const upcoming = live.filter(a => a.status === 'confirmed').sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const working = staff.filter(p => p.week[weekday(key)]).length;

  return `
  <div class="top compact">
    <div><h1>${isToday ? 'Today' : fmtDateLong(key)}</h1><div class="sub">${isToday ? fmtDateLong(key) + ' · ' : ''}${live.length} appointments · ${working} of ${staff.length} team in · <span class="live-dot">Live</span></div></div>
    <div class="tools">
      <div class="datenav"><button class="ibtn" data-day="-1" aria-label="Previous day">${icon('left', 16)}</button><b>${isToday ? 'Today' : fmtDate(key)}</b><button class="ibtn" data-day="1" aria-label="Next day">${icon('right', 16)}</button></div>
      ${isToday ? '' : '<button class="chip" data-day="0">Back to today</button>'}
      <button class="btn sm ox" data-walkin>+ Walk-in</button>
    </div>
  </div>
  <div class="tiles slim">
    ${tile('Appointments', live.length, `${done.length} done · ${upcoming.length} to come`)}
    ${tile('Taken so far', `${fmtLKR(income)}`, `LKR · of ${fmtLKR(expected)} expected`)}
    ${tile('In the chair', inChair.length, inChair.length ? inChair.map(a => cust(a.customerId).name.split(' ')[0]).join(', ') : 'nobody right now')}
    ${tile('Booked online', live.filter(a => a.source === 'online').length, `${Math.round(100 * live.filter(a => a.source === 'online').length / (live.length || 1))}% of today’s bookings`)}
  </div>
  <section class="panel day-panel">
    <header><h2>Schedule</h2>
      <div class="legend"><span><i class="lg-c"></i>Booked</span><span><i class="lg-in"></i>In the chair</span><span><i class="lg-done"></i>Done</span><span><i class="lg-off"></i>Break / off</span><span class="lg-tip">Hover a booking for details · click to open</span></div></header>
    ${gantt(key, list)}
  </section>
  <section class="next-strip">
    <span class="label">Up next</span>
    ${upcoming.slice(0, 5).map(a => {
      const s = splitStamp(startOf(a)), c = cust(a.customerId), p = staffById[a.items[0].staffId];
      return `<button class="next-card" data-open="${a.id}" style="--c:${p.tone}"><b>${fmtTimeShort(s.min)}</b><span class="nm">${esc(c.name)}${a.isNew ? ' <span class="pill new">New</span>' : ''}</span><small>${svcNames(a)} · ${p.name}</small></button>`;
    }).join('') || '<span class="none">Nothing else booked for this day.</span>'}
    ${upcoming.length > 5 ? `<a class="more" href="#bookings" data-filter-go="today">+${upcoming.length - 5} more</a>` : ''}
  </section>`;
}

/* One row per stylist, time runs left to right, so the whole day fits on one screen. */
function gantt(key, list) {
  const span = CLOSE - OPEN;
  const pct = m => ((m - OPEN) / span) * 100;
  const hours = Array.from({ length: span / 60 + 1 }, (_, i) => OPEN + i * 60);
  const rows = staff.map(p => {
    const sh = p.week[weekday(key)];
    const shade = [];
    if (sh) {
      if (toMin(sh.start) > OPEN) shade.push([OPEN, toMin(sh.start), '']);
      if (toMin(sh.end) < CLOSE) shade.push([toMin(sh.end), CLOSE, '']);
      sh.breaks.forEach(b => shade.push([toMin(b.start), toMin(b.end), 'Break']));
    }
    const blocks = [];
    list.filter(a => a.status !== 'cancelled').forEach(a => a.items.forEach(it => {
      if (it.staffId !== p.id) return;
      const s = splitStamp(it.start).min, e = splitStamp(it.end).min;
      const c = cust(a.customerId);
      const svc = serviceById[it.serviceId].name;
      const mins = e - s;
      // longer bookings show more; short ones show initials, full details on hover
      const first = c.name.split(' ')[0], initials = c.name.split(' ').map(w => w[0]).join('');
      const body = mins >= 60 ? `<b>${esc(c.name)}</b><span>${svc}</span>` : mins >= 30 ? `<b>${esc(first)}</b><span>${fmtTimeShort(s)}</span>` : `<b>${esc(initials)}</b>`;
      blocks.push(`<button class="gb ${a.status}${a.isNew ? ' isnew' : ''}" data-open="${a.id}" style="--c:${p.tone};left:calc(${pct(s)}% + 1px);width:calc(${(mins / span) * 100}% - 2px)"
        data-tip="<b>${esc(c.name)}</b><br>${fmtTime(s)} – ${fmtTime(e)} · ${svc}<br>${p.name} · ${STATUS[a.status]}">${a.isNew ? '<i class="dotnew"></i>' : ''}${body}</button>`);
    }));
    const count = blocks.length;
    return `<div class="grow${sh ? '' : ' offday'}">
      <div class="gname"><span class="av" style="background:${p.tone}">${p.name[0]}</span><div><b>${p.name}</b><small>${sh ? `${hr(toMin(sh.start))}–${hr(toMin(sh.end))}` : 'Day off'}</small>${sh ? `<em class="gcount">${count}</em>` : ''}</div></div>
      <div class="glane">
        ${shade.map(([a, b, t]) => `<div class="goff${t ? ' brk' : ''}" style="left:${pct(a)}%;width:${pct(b) - pct(a)}%">${t ? '<span>Break</span>' : ''}</div>`).join('')}
        ${sh ? blocks.join('') : '<div class="goff full"><span>Day off</span></div>'}
      </div></div>`;
  }).join('');
  const now = nowMin();
  const nowLine = key === todayKey() && now >= OPEN && now <= CLOSE ? `<div class="gnow" style="left:${pct(now)}%"><span>${fmtTimeShort(now)}</span></div>` : '';
  return `<div class="gantt">
    <div class="gaxis"><div></div><div class="gticks">${hours.map(h => `<span style="left:${pct(h)}%">${fmtTimeShort(h).replace(':00', '')}</span>`).join('')}</div></div>
    <div class="gbody"><div class="ggrid">${hours.map(h => `<i style="left:${pct(h)}%"></i>`).join('')}${nowLine}</div>${rows}</div>
  </div>`;
}

function viewCalendar() {
  if (!ui.weekStart) { const t = todayKey(); ui.weekStart = addDays(t, -((weekday(t) + 6) % 7)); }
  const days = Array.from({ length: 7 }, (_, i) => addDays(ui.weekStart, i));
  const MAX = 13; // rows that fit one screen; the rest open on the day view
  const total = days.reduce((t, k) => t + apptsOn(k).filter(a => a.status !== 'cancelled').length, 0);
  const cols = days.map(k => {
    const list = apptsOn(k).filter(a => a.status !== 'cancelled').sort((a, b) => startOf(a).localeCompare(startOf(b)));
    const income = list.filter(a => a.status !== 'no_show').reduce((t, a) => t + a.total, 0);
    const rows = list.slice(0, MAX).map(a => {
      const s = splitStamp(startOf(a)), c = cust(a.customerId), p = staffById[a.items[0].staffId];
      const short = `${c.name.split(' ')[0]} ${c.name.split(' ')[1]?.[0] ?? ''}.`;
      return `<button class="ag ${a.status}${a.isNew ? ' isnew' : ''}" data-open="${a.id}" data-tip="<b>${esc(c.name)}</b><br>${fmtTime(s.min)} · ${svcNames(a)}<br>${staffNames(a)} · ${STATUS[a.status]}">
        <span class="t">${fmtTimeShort(s.min).replace('am', '').replace('pm', '')}</span><i style="background:${p.tone}"></i><span class="n">${esc(short)}</span></button>`;
    }).join('');
    return `<div class="wday${k === todayKey() ? ' today' : ''}">
      <button class="wd-head" data-goday="${k}"><span>${dayShort(k)}</span><b>${parseKey(k).getDate()}</b><small>${list.length} booked · LKR ${fmtLKR(income)}</small></button>
      <div class="wd-list">${rows || '<p class="wd-none">Nothing booked</p>'}${list.length > MAX ? `<button class="wd-more" data-goday="${k}">+${list.length - MAX} more · open day</button>` : ''}</div>
    </div>`;
  }).join('');
  return `
  <div class="top compact">
    <div><h1>Calendar</h1><div class="sub">${fmtDate(days[0])} – ${fmtDate(days[6])} · ${total} appointments</div></div>
    <div class="tools"><div class="datenav"><button class="ibtn" data-week="-7" aria-label="Previous week">${icon('left', 16)}</button><b>Week of ${fmtDate(days[0])}</b><button class="ibtn" data-week="7" aria-label="Next week">${icon('right', 16)}</button></div>
    <button class="chip" data-week="0">This week</button></div>
  </div>
  <div class="cal-legend">${staff.map(p => `<span><i style="background:${p.tone}"></i>${p.name}</span>`).join('')}<span class="lg-tip">Click a day for its full schedule</span></div>
  <section class="panel weekgrid">${cols}</section>`;
}

function viewBookings() {
  const t = todayKey();
  const all = [...data.appointments].reverse();
  const F = {
    upcoming: a => a.status === 'confirmed' && startOf(a) >= t,
    today: a => startOf(a).startsWith(t),
    new: a => a.isNew,
    past: a => startOf(a) < t && a.status === 'completed',
    cancelled: a => a.status === 'cancelled',
    no_show: a => a.status === 'no_show',
    online: a => a.source === 'online',
  };
  const labels = { upcoming: 'Upcoming', today: 'Today', new: 'New', past: 'Completed', cancelled: 'Cancelled', no_show: 'No-shows', online: 'Booked online' };
  const s = ui.search.toLowerCase();
  let list = all.filter(F[ui.filter]);
  if (ui.filter === 'upcoming') list.reverse();
  if (s) list = list.filter(a => { const c = cust(a.customerId); return (c.name + c.phone + a.ref + svcNames(a)).toLowerCase().includes(s); });
  return `
  <div class="top"><div><h1>Bookings</h1><div class="sub">${data.appointments.length} in the last six weeks and next two</div></div>
    <div class="tools"><button class="btn sm ox" data-walkin>+ Walk-in</button></div></div>
  <div class="toolbar">
    <div class="chips">${Object.keys(F).map(k => `<button class="chip${ui.filter === k ? ' on' : ''}" data-filter="${k}">${labels[k]}<i>${all.filter(F[k]).length}</i></button>`).join('')}</div>
    <label class="search">${icon('search')}<input id="bsearch" placeholder="Name, phone, ref or service" value="${esc(ui.search)}"></label>
  </div>
  <section class="panel"><table class="table">
    <thead><tr><th>When</th><th>Customer</th><th class="hide-m">Service</th><th class="hide-m">With</th><th class="hide-m">Source</th><th>Status</th><th class="r hide-m">LKR</th></tr></thead>
    <tbody>${list.slice(0, 120).map(a => {
      const st = splitStamp(startOf(a)), c = cust(a.customerId);
      return `<tr class="click" data-open="${a.id}"><td><b style="font-weight:500">${fmtDate(st.key)}</b><div class="muted">${fmtTime(st.min)} · ${a.ref}</div></td>
        <td>${esc(c.name)}<div class="muted">${esc(c.phone)}</div></td><td class="hide-m">${svcNames(a)}</td><td class="hide-m">${staffNames(a)}</td>
        <td class="hide-m muted">${SRC[a.source]}</td><td>${a.isNew ? '<span class="pill new">New</span>' : pill(a.status)}</td><td class="r hide-m">${fmtLKR(a.total)}</td></tr>`;
    }).join('') || '<tr><td colspan="7" class="muted" style="padding:30px 16px">No bookings match.</td></tr>'}</tbody>
  </table></section>`;
}

function customerStats(c) {
  const mine = data.appointments.filter(a => a.customerId === c.id);
  const done = mine.filter(a => a.status === 'completed');
  return {
    mine, visits: done.length, spent: done.reduce((t, a) => t + a.total, 0),
    noShows: mine.filter(a => a.status === 'no_show').length,
    last: done.length ? startOf(done.at(-1)).slice(0, 10) : null,
    next: mine.find(a => a.status === 'confirmed' && startOf(a) >= todayKey()),
  };
}

function viewCustomers() {
  const s = ui.csearch.toLowerCase();
  const rows = data.customers.map(c => ({ c, ...customerStats(c) })).filter(r => r.mine.length)
    .filter(r => !s || (r.c.name + r.c.phone).toLowerCase().includes(s))
    .sort((a, b) => b.spent - a.spent);
  return `
  <div class="top"><div><h1>Customers</h1><div class="sub">${rows.length} people · sorted by spend</div></div></div>
  <div class="toolbar"><span></span><label class="search">${icon('search')}<input id="csearch" placeholder="Name or phone" value="${esc(ui.csearch)}"></label></div>
  <section class="panel"><table class="table">
    <thead><tr><th>Customer</th><th class="r">Visits</th><th class="r hide-m">Spent (LKR)</th><th class="hide-m">Last visit</th><th class="hide-m">Next</th><th class="r">No-shows</th></tr></thead>
    <tbody>${rows.slice(0, 150).map(r => `<tr class="click" data-customer="${r.c.id}">
      <td>${esc(r.c.name)}${r.c.notes ? ` <span class="pill completed" style="margin-left:6px">Note</span>` : ''}<div class="muted">${esc(r.c.phone)}</div></td>
      <td class="r">${r.visits}</td><td class="r hide-m">${fmtLKR(r.spent)}</td><td class="hide-m">${r.last ? fmtDate(r.last) : '—'}</td>
      <td class="hide-m">${r.next ? fmtDate(startOf(r.next).slice(0, 10)) : '—'}</td><td class="r">${r.noShows ? `<span class="pill no_show">${r.noShows}</span>` : '0'}</td></tr>`).join('')}</tbody>
  </table></section>`;
}

const MSG_T = { confirm: 'Confirmation', reminder: 'Reminder', reschedule: 'Moved', cancel: 'Cancelled', thank_you: 'Thank you' };
function viewMessages() {
  const list = [...data.messages].reverse().slice(0, 60);
  return `
  <div class="top"><div><h1>Messages</h1><div class="sub">What the system sends automatically. In this demo nothing leaves the browser.</div></div></div>
  <div class="msgs">${list.map(m => {
    const a = data.appointments.find(x => x.id === m.appointmentId), c = a && cust(a.customerId);
    const st = splitStamp(m.sentAt);
    return `<div class="msg"><div class="meta"><span><b>${esc(c?.name)}</b> · ${m.channel === 'sms' ? 'SMS' : 'WhatsApp'}</span><span class="type">${MSG_T[m.type]}</span></div>
      <div class="bubble">${esc(m.body)}<small><span>${a?.ref ?? ''}</span><span>${fmtDate(st.key)} ${fmtTimeShort(st.min)} ✓✓</span></small></div></div>`;
  }).join('')}</div>`;
}

// Chart colours: a tested colour-blind-safe palette, used in a fixed order.
const VIZ = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'];
const OUTCOME = { completed: '#1baf7a', no_show: '#e34948', cancelled: '#9a948c' };

function viewReports() {
  const N = ui.range, t = todayKey();
  const keys = Array.from({ length: N }, (_, i) => addDays(t, i - N + 1));
  // only visits that have already happened (finished, missed or cancelled)
  const inRange = data.appointments.filter(a => { const k = startOf(a).slice(0, 10); return k >= keys[0] && k <= t && ['completed', 'no_show', 'cancelled'].includes(a.status); });
  const done = inRange.filter(a => a.status === 'completed');
  const income = done.reduce((s, a) => s + a.total, 0);
  const ns = inRange.filter(a => a.status === 'no_show').length;
  const cx = inRange.filter(a => a.status === 'cancelled').length;
  const perDay = keys.map(k => ({ k, v: done.filter(a => startOf(a).startsWith(k)).reduce((s, a) => s + a.total, 0) }));
  const avgDay = Math.round(perDay.reduce((s, r) => s + r.v, 0) / N);

  // income by category (each service in a visit counts at its own price)
  const byCat = Object.fromEntries(categories.map(c => [c.id, 0]));
  const bySvc = {};
  done.forEach(a => a.items.forEach(i => { const sv = serviceById[i.serviceId]; byCat[sv.cat] += sv.price; bySvc[i.serviceId] = (bySvc[i.serviceId] || 0) + 1; }));
  const catRows = categories.map((c, i) => ({ label: c.name.replace(' — ', ' · '), v: byCat[c.id], color: VIZ[i] }));
  const srcRows = [['online', 'Online'], ['phone', 'Phone'], ['walk_in', 'Walk-in']].map(([k, l], i) => ({ label: l, v: inRange.filter(a => a.source === k).length, color: VIZ[i] }));
  const outRows = [['completed', 'Completed'], ['no_show', 'No-show'], ['cancelled', 'Cancelled']].map(([k, l]) => ({ label: l, v: inRange.filter(a => a.status === k).length, color: OUTCOME[k] }));
  const top = Object.entries(bySvc).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const topMax = Math.max(1, ...top.map(x => x[1]));

  // per stylist: income and how full their working hours were
  const perStaff = staff.map(p => {
    let shiftMin = 0, booked = 0, earned = 0;
    keys.forEach(k => { const sh = p.week[weekday(k)]; if (sh) shiftMin += toMin(sh.end) - toMin(sh.start) - sh.breaks.reduce((x, b) => x + toMin(b.end) - toMin(b.start), 0); });
    done.forEach(a => a.items.forEach(i => { if (i.staffId === p.id) { booked += splitStamp(i.end).min - splitStamp(i.start).min; earned += serviceById[i.serviceId].price; } }));
    return { p, pct: shiftMin ? Math.round(100 * booked / shiftMin) : 0, earned };
  });
  const staffMax = Math.max(1, ...perStaff.map(x => x.earned));

  const heat = Array.from({ length: 7 }, () => Array(13).fill(0));
  inRange.filter(a => a.status !== 'cancelled').forEach(a => { const s = splitStamp(startOf(a)); heat[(weekday(s.key) + 6) % 7][Math.min(12, Math.floor((s.min - OPEN) / 60))]++; });
  const hmax = Math.max(1, ...heat.flat());
  const D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return `
  <div class="top compact"><div><h1>Reports</h1><div class="sub">${fmtDate(keys[0])} – ${fmtDate(t)} · completed visits only</div></div>
    <div class="tools chips">${[7, 30].map(n => `<button class="chip${N === n ? ' on' : ''}" data-range="${n}">Last ${n} days</button>`).join('')}</div></div>
  <div class="tiles slim rep-tiles">
    ${kpi('Income', 'LKR ' + fmtLKR(income), `about LKR ${fmtLKR(avgDay)} a day`, VIZ[0])}
    ${kpi('Visits', done.length, `${srcRows[0].v} booked online`, VIZ[2])}
    ${kpi('Average bill', 'LKR ' + fmtLKR(Math.round(income / (done.length || 1))), 'per visit', VIZ[3])}
    ${kpi('No-show rate', Math.round(100 * ns / ((done.length + ns) || 1)) + '%', `${ns} missed · ${cx} cancelled`, VIZ[7])}
  </div>
  <div class="rep-grid">
    <section class="panel rep-wide"><header><h2>Income per day</h2><span class="label">LKR · dashed line = daily average</span></header>${barChart(perDay, avgDay)}</section>
    <section class="panel"><header><h2>Where the money comes from</h2><span class="label">By service type</span></header>${donut(catRows, compact(income), 'LKR income', v => 'LKR ' + fmtLKR(v))}</section>
    <section class="panel"><header><h2>How people booked</h2><span class="label">Appointments</span></header>${donut(srcRows, srcRows.reduce((s, r) => s + r.v, 0), 'bookings', v => v + ' bookings')}</section>
    <section class="panel"><header><h2>How visits ended</h2><span class="label">Appointments</span></header>${donut(outRows, Math.round(100 * done.length / (inRange.length || 1)) + '%', 'completed', v => v + ' visits')}</section>
    <section class="panel"><header><h2>Team</h2><span class="label">Income · how full their hours were</span></header>
      <div class="staffbars">${perStaff.map((x, i) => `<div class="sb" data-tip="<b>${x.p.name}</b><br>LKR ${fmtLKR(x.earned)} · ${x.pct}% of working hours booked">
        <span class="sb-n"><i style="background:${x.p.tone}"></i>${x.p.name}</span>
        <span class="sb-track"><span class="sb-fill" style="width:${100 * x.earned / staffMax}%;background:${x.p.tone}"></span></span>
        <span class="sb-v">LKR ${fmtLKR(x.earned)}</span>
        <span class="sb-ring" style="--p:${x.pct};--c:${x.p.tone}"><b>${x.pct}%</b></span></div>`).join('')}</div></section>
    <section class="panel"><header><h2>Most booked services</h2><span class="label">Times booked</span></header>
      <div class="hbars">${top.map(([id, n], i) => `<div class="hbar" data-tip="<b>${serviceById[id].name}</b><br>${n} times"><span>${serviceById[id].name}</span><span class="track"><span class="fill" style="display:block;width:${100 * n / topMax}%;background:${VIZ[6]}"></span></span><span class="v">${n}</span></div>`).join('')}</div></section>
    <section class="panel rep-wide"><header><h2>Busiest times</h2><span class="label">Appointments starting, by day and hour — darker = busier</span></header>
      <div class="heat"><span></span>${Array.from({ length: 13 }, (_, i) => `<span class="h">${fmtTimeShort(OPEN + i * 60).replace(':00', '')}</span>`).join('')}
      ${heat.map((row, d) => `<span>${D[d]}</span>${row.map((v, h) => `<span class="c" data-tip="${D[d]} ${fmtTimeShort(OPEN + h * 60)} · <b>${v}</b> appointments" style="background:color-mix(in oklab, #2a78d6 ${Math.round(8 + 92 * v / hmax)}%, #f4f1ec)"></span>`).join('')}`).join('')}</div>
    </section>
  </div>`;
}

const compact = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1000 ? Math.round(v / 1000) + 'k' : String(v);
const hr = m => fmtTimeShort(m).replace(':00', '');

function kpi(label, value, sub, color) {
  return `<div class="tile kpi" style="--k:${color}"><span class="label">${label}</span><b>${value}</b><small>${sub}</small></div>`;
}

/* Donut with a legend that carries the numbers, so colour is never the only cue. */
function donut(rows, centre, centreLabel, fmt) {
  const total = rows.reduce((s, r) => s + r.v, 0) || 1;
  const R = 70, W = 26, C = 2 * Math.PI * R;
  let acc = 0;
  const arcs = rows.map(r => {
    const len = (r.v / total) * C;
    const gap = rows.filter(x => x.v).length > 1 ? Math.min(2, len) : 0;   // thin surface gap between slices
    const seg = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${r.color}" stroke-width="${W}" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 90 90)"
      class="arc" data-tip="<b>${r.label}</b><br>${fmt(r.v)} · ${Math.round(100 * r.v / total)}%"></circle>`;
    acc += len;
    return seg;
  }).join('');
  return `<div class="donut">
    <svg viewBox="0 0 180 180" role="img" aria-label="${rows.map(r => `${r.label} ${Math.round(100 * r.v / total)}%`).join(', ')}">
      <circle r="${R}" cx="90" cy="90" fill="none" stroke="#EEE9E1" stroke-width="${W}"></circle>${arcs}
      <text x="90" y="88" text-anchor="middle" class="dc-v">${centre}</text><text x="90" y="106" text-anchor="middle" class="dc-l">${centreLabel}</text>
    </svg>
    <ul class="dlegend">${rows.map(r => `<li><i style="background:${r.color}"></i><span>${r.label}</span><b>${Math.round(100 * r.v / total)}%</b><small>${fmt(r.v)}</small></li>`).join('')}</ul>
  </div>`;
}

function barChart(rows, avg) {
  const W = 1500, H = 230, pl = 46, pb = 26, pt = 12;
  const max = Math.max(1, ...rows.map(r => r.v));
  const nice = Math.ceil(max / 10000) * 10000 || 10000;
  const bw = (W - pl) / rows.length;
  const y = v => pt + (H - pt - pb) * (1 - v / nice);
  const ticks = [0, .5, 1].map(f => f * nice);
  const step = rows.length > 14 ? 5 : 1;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Income per day">
    <g class="grid">${ticks.map(v => `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
    <g class="axis">${ticks.map(v => `<text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? v / 1000 + 'k' : v}</text>`).join('')}
    ${rows.map((r, i) => i % step === 0 || i === rows.length - 1 ? `<text x="${pl + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${parseKey(r.k).getDate()}</text>` : '').join('')}</g>
    ${rows.map((r, i) => {
      const x = pl + i * bw + Math.max(1, bw * .16), w = Math.max(2, bw * .68), top = y(r.v), h = H - pb - top;
      const rr = Math.min(4, w / 2, h);
      const wk = weekday(r.k), weekend = wk === 0 || wk === 6;
      const path = h > 0 ? `M${x},${H - pb} V${top + rr} Q${x},${top} ${x + rr},${top} H${x + w - rr} Q${x + w},${top} ${x + w},${top + rr} V${H - pb} Z` : '';
      return `<path class="bar" d="${path}" fill="${weekend ? '#4a3aa7' : '#2a78d6'}"/><rect class="hit" x="${pl + i * bw}" y="${pt}" width="${bw}" height="${H - pt - pb}" data-tip="${fmtDate(r.k)} · <b>LKR ${fmtLKR(r.v)}</b>" data-bar="${i}"/>`;
    }).join('')}
    <line x1="${pl}" x2="${W}" y1="${y(avg)}" y2="${y(avg)}" stroke="#eb6834" stroke-width="2" stroke-dasharray="6 5"/>
    <text x="${W}" y="${y(avg) - 6}" text-anchor="end" class="avg-l">avg LKR ${fmtLKR(avg)}</text>
  </svg>
  <div class="bar-key"><span><i style="background:#2a78d6"></i>Weekday</span><span><i style="background:#4a3aa7"></i>Weekend</span><span><i class="dash"></i>Daily average</span></div></div>`;
}

function viewTeam() {
  const D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return `
  <div class="top"><div><h1>Team & hours</h1><div class="sub">Shifts decide which times customers can book</div></div></div>
  <div class="team-grid">${staff.map(p => {
    const SK = { women: 'Women’s hair', men: 'Men’s hair', colour: 'Colour', skin: 'Skin', nails: 'Nails', bridal: 'Bridal' };
    return `<section class="panel member"><img src="/img/${p.photo}-800.webp" alt="">
      <div><h3>${p.name}</h3><p class="muted" style="font-size:13px;color:var(--ink-2)">${p.role}</p>
      <div class="chips" style="margin-top:8px">${p.cats.map(c => `<span class="chip" style="cursor:default;padding:3px 10px;font-size:12px">${SK[c]}</span>`).join('')}</div>
      <table class="hours-t">${D.map((d, i) => { const sh = p.week[(i + 1) % 7]; return `<tr><td>${d}</td><td>${sh ? `${fmtTimeShort(toMin(sh.start))} – ${fmtTimeShort(toMin(sh.end))}` : 'Off'}</td></tr>`; }).join('')}</table></div></section>`;
  }).join('')}</div>`;
}

function viewSettings() {
  return `
  <div class="top"><div><h1>Settings</h1><div class="sub">Booking rules the website follows</div></div></div>
  <div class="grid2 even">
    <section class="panel"><header><h2>Booking rules</h2></header><div class="body" style="padding:20px">
      <dl class="kv">
        <dt>Open</dt><dd>Every day, ${fmtTime(OPEN)} – ${fmtTime(CLOSE)}</dd>
        <dt>Time steps</dt><dd>Every 30 minutes on the website</dd>
        <dt>Notice</dt><dd>Bookings at least ${settings.minNoticeMin} minutes ahead</dd>
        <dt>Up to</dt><dd>${settings.maxAdvanceDays} days ahead</dd>
        <dt>Changes</dt><dd>Customers can move or cancel online up to ${settings.cancelNoticeHours} hours before</dd>
        <dt>Messages</dt><dd>WhatsApp confirmation on booking, SMS reminder the day before, thank-you after the visit</dd>
      </dl></div></section>
    <section class="panel"><header><h2>Demo data</h2></header><div style="padding:20px">
      <p style="color:var(--ink-2);font-size:14px">Sample bookings refresh every day. Reset now to clear your test bookings and start again.</p>
      <div class="acts" style="margin-top:16px"><button class="btn ox" id="reset">Reset demo data</button><a class="btn ghost" href="/book.html" target="_blank">Make a test booking ↗</a></div>
      <p style="color:var(--ink-2);font-size:13px">Tip: open the website in one window and this dashboard in another. Bookings appear here the moment they’re made.</p>
    </div></section>
  </div>`;
}

const RENDER = { today: viewToday, calendar: viewCalendar, bookings: viewBookings, customers: viewCustomers, messages: viewMessages, reports: viewReports, team: viewTeam, settings: viewSettings };

async function render(animate = false) {
  data = await store.snapshot();
  document.getElementById('tip')?.classList.remove('on');
  renderNav();
  const main = $('#main');
  const keepScroll = scrollY;
  main.innerHTML = RENDER[ui.view]();
  if (!animate) scrollTo(0, keepScroll);
  if (animate && !reduced) {
    gsap.from(main.querySelectorAll('.top, .tiles .tile, .panel, .toolbar, .msg, .next-card'), { y: 16, opacity: 0, duration: .6, stagger: .03, ease: 'expo.out', clearProps: 'transform,opacity' });
    gsap.from(main.querySelectorAll('.hbar .fill'), { scaleX: 0, duration: 1, ease: 'expo.out', stagger: .04 });
    gsap.from(main.querySelectorAll('.chart .bar'), { scaleY: 0, transformOrigin: '50% 100%', duration: .8, ease: 'expo.out', stagger: .01 });
    gsap.from(main.querySelectorAll('.sb-fill'), { scaleX: 0, transformOrigin: 'left', duration: 1, ease: 'expo.out', stagger: .05 });
    main.querySelectorAll('.donut .arc').forEach(c => { const d = c.getAttribute('stroke-dasharray'); gsap.from(c, { attr: { 'stroke-dasharray': `0 ${d.split(' ')[1]}` }, duration: 1.1, ease: 'expo.out' }); });
  }
  if (ui.openId) openAppt(ui.openId, true);
}

/* ---------------- drawer ---------------- */
function openDrawer(html) {
  $('#drawer').innerHTML = html;
  $('#drawer').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false');
  $('#scrim').classList.add('on');
}
function closeDrawer() {
  $('#drawer').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true');
  $('#scrim').classList.remove('on'); $('#more').classList.remove('on');
  ui.openId = null; ui.openCustomer = null;
}
$('#scrim').addEventListener('click', closeDrawer);
addEventListener('keydown', e => e.key === 'Escape' && closeDrawer());

const ACT = { checked_in: ['Check in', 'ox'], completed: ['Mark done', 'ox'], no_show: ['No-show', 'ghost'], cancelled: ['Cancel', 'ghost'] };

function openAppt(id, refresh = false) {
  const a = data.appointments.find(x => x.id === id); if (!a) return;
  ui.openId = id;
  const c = cust(a.customerId), s = splitStamp(startOf(a)), e = splitStamp(endOf(a));
  const msgs = data.messages.filter(m => m.appointmentId === a.id);
  const st = customerStats(c);
  const html = `
    <header><div><span class="label">${a.ref} · ${SRC[a.source]}</span><h2 style="margin-top:6px">${esc(c.name)}</h2><div style="margin-top:8px">${pill(a.status)}</div></div>
      <button class="ibtn" data-close aria-label="Close">${icon('close', 16)}</button></header>
    <div class="body">
      <dl class="kv">
        <dt>When</dt><dd>${fmtDateLong(s.key)}<br>${fmtTime(s.min)} – ${fmtTime(e.min)}</dd>
        <dt>Services</dt><dd>${a.items.map(i => `${serviceById[i.serviceId].name} <span style="color:var(--ink-2)">· ${staffById[i.staffId].name}</span>`).join('<br>')}</dd>
        <dt>Total</dt><dd>LKR ${fmtLKR(a.total)}</dd>
        <dt>Phone</dt><dd>${esc(c.phone) || '—'}</dd>
        ${a.notes ? `<dt>Their note</dt><dd>${esc(a.notes)}</dd>` : ''}
        <dt>History</dt><dd>${st.visits} visits · LKR ${fmtLKR(st.spent)}${st.noShows ? ` · <span style="color:var(--bad)">${st.noShows} no-show${st.noShows > 1 ? 's' : ''}</span>` : ''}</dd>
      </dl>
      <div class="acts">${nextActions(a).map(n => `<button class="btn ${ACT[n][1]}" data-act="${n}">${ACT[n][0]}</button>`).join('') || '<span class="note" style="color:var(--ink-2);font-size:13px">No actions for this booking.</span>'}</div>
      <div class="sec-t">Customer note (only staff see this)</div>
      <textarea class="notes" data-cnotes="${c.id}" placeholder="e.g. sensitive scalp, prefers Nadeesha">${esc(c.notes)}</textarea>
      <div class="sec-t">Messages sent</div>
      ${msgs.map(m => `<div class="bubble">${esc(m.body)}<small><span>${m.channel === 'sms' ? 'SMS' : 'WhatsApp'} · ${MSG_T[m.type]}</span><span>${fmtDate(m.sentAt.slice(0, 10))} ${m.sentAt.slice(11)}</span></small></div>`).join('') || '<p style="color:var(--ink-2);font-size:13px">None — walk-in.</p>'}
    </div>`;
  if (refresh && !$('#drawer').classList.contains('on')) return;
  openDrawer(html);
  if (a.isNew) store.markSeen(a.id);
}

function openCustomer(id) {
  const c = cust(id); const st = customerStats(c);
  ui.openCustomer = id;
  openDrawer(`
    <header><div><span class="label">Customer</span><h2 style="margin-top:6px">${esc(c.name)}</h2><div class="muted" style="color:var(--ink-2);font-size:14px;margin-top:4px">${esc(c.phone)}</div></div>
      <button class="ibtn" data-close aria-label="Close">${icon('close', 16)}</button></header>
    <div class="body">
      <div class="tiles" style="grid-template-columns:repeat(3,1fr);gap:8px">${tile('Visits', st.visits)}${tile('Spent', fmtLKR(st.spent), 'LKR')}${tile('No-shows', st.noShows)}</div>
      <div class="sec-t">Note</div>
      <textarea class="notes" data-cnotes="${c.id}" placeholder="Add a private note">${esc(c.notes)}</textarea>
      <div class="sec-t">Appointments</div>
      <ul class="list" style="margin:0 -24px">${[...st.mine].reverse().map(a => { const s = splitStamp(startOf(a)); return `<li data-open="${a.id}"><span class="t">${fmtDate(s.key).split(' ').slice(1).join(' ')}<small>${fmtTimeShort(s.min)}</small></span><span class="who"><b>${svcNames(a)}</b><span>${staffNames(a)} · LKR ${fmtLKR(a.total)}</span></span>${pill(a.status)}</li>`; }).join('')}</ul>
    </div>`);
}

/* walk-in: next free time today for a service */
function openWalkIn() {
  const popular = ['m-cut', 'm-fade', 'm-beard', 'w-cut', 'w-blow', 's-brow', 'n-mani', 's-clean'];
  let sel = 'm-cut', who = 'any';
  const draw = () => {
    const svc = serviceById[sel];
    const slots = daySlots({ key: todayKey(), services: [svc], staffId: who, staff, canDo, settings: { ...settings, minNoticeMin: 0 }, appointments: data.appointments, step: 15 });
    const first = slots.find(x => x.plan && !x.past);
    openDrawer(`
      <header><div><span class="label">Add a walk-in</span><h2 style="margin-top:6px">Who’s at the desk?</h2></div><button class="ibtn" data-close aria-label="Close">${icon('close', 16)}</button></header>
      <div class="body">
        <div class="sec-t" style="margin-top:0">Service</div>
        <div class="chips" id="wSvc">${popular.map(id => `<button class="chip${id === sel ? ' on' : ''}" data-v="${id}">${serviceById[id].name}</button>`).join('')}</div>
        <div class="sec-t">With</div>
        <div class="chips" id="wWho"><button class="chip${who === 'any' ? ' on' : ''}" data-v="any">First free</button>${staff.filter(p => canDo(p, svc)).map(p => `<button class="chip${who === p.id ? ' on' : ''}" data-v="${p.id}">${p.name}</button>`).join('')}</div>
        <div class="sec-t">Name (optional)</div>
        <input class="notes" id="wName" style="min-height:0" placeholder="Walk-in">
        <div class="sec-t">Next free</div>
        ${first ? `<p style="font-family:var(--serif);font-size:34px;line-height:1.1">${fmtTime(first.min)}</p><p style="color:var(--ink-2);font-size:14px">${svc.name} · ${fmtDur(svc.dur)} · with ${staffById[first.plan[0].staffId].name}</p>
          <div class="acts" style="margin-top:16px"><button class="btn ox" id="wGo">Add to schedule</button></div>` : '<p style="color:var(--ink-2)">No free chair for this today. Try another person or service.</p>'}
      </div>`);
    $('#wSvc').onclick = e => { const b = e.target.closest('.chip'); if (b) { sel = b.dataset.v; if (who !== 'any' && !canDo(staffById[who], serviceById[sel])) who = 'any'; draw(); } };
    $('#wWho').onclick = e => { const b = e.target.closest('.chip'); if (b) { who = b.dataset.v; draw(); } };
    $('#wGo') && ($('#wGo').onclick = async () => {
      await store.createBooking({ name: $('#wName').value.trim() || 'Walk-in', phone: '', plan: first.plan, source: 'walk_in' });
      closeDrawer(); ui.view = 'today'; ui.day = todayKey(); location.hash = 'today'; render(true);
    });
  };
  draw();
}

/* ---------------- events ---------------- */
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-close]')) return closeDrawer();
  const o = t.closest('[data-open]'); if (o) return openAppt(o.dataset.open);
  const cu = t.closest('[data-customer]'); if (cu) return openCustomer(cu.dataset.customer);
  if (t.closest('[data-walkin]')) return openWalkIn();
  const act = t.closest('[data-act]');
  if (act) {
    const id = ui.openId;
    await store.setStatus(id, act.dataset.act);
    data = await store.snapshot(); openAppt(id); render();
    return;
  }
  const d = t.closest('[data-day]');
  if (d) { const n = +d.dataset.day; ui.day = n === 0 ? todayKey() : addDays(ui.day, n); return render(true); }
  const w = t.closest('[data-week]');
  if (w) { const n = +w.dataset.week; ui.weekStart = n === 0 ? null : addDays(ui.weekStart, n); return render(true); }
  const gd = t.closest('[data-goday]');
  if (gd) { ui.day = gd.dataset.goday; location.hash = 'today'; return; }
  const fg = t.closest('[data-filter-go]'); if (fg) { ui.filter = fg.dataset.filterGo; return; }
  const f = t.closest('[data-filter]'); if (f) { ui.filter = f.dataset.filter; return render(); }
  const r = t.closest('[data-range]'); if (r) { ui.range = +r.dataset.range; return render(true); }
  if (t.closest('#reset')) { await store.reset(); toastMsg('Demo data reset'); return render(true); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'bsearch') { ui.search = e.target.value; const pos = e.target.selectionStart; render().then(() => { const i = $('#bsearch'); i.focus(); i.setSelectionRange(pos, pos); }); }
  if (e.target.id === 'csearch') { ui.csearch = e.target.value; const pos = e.target.selectionStart; render().then(() => { const i = $('#csearch'); i.focus(); i.setSelectionRange(pos, pos); }); }
});
document.addEventListener('change', e => { if (e.target.dataset.cnotes) store.updateCustomerNotes(e.target.dataset.cnotes, e.target.value); });

// chart tooltips
const tip = $('#tip');
document.addEventListener('pointermove', e => {
  const h = e.target.closest('[data-tip]');
  if (!h) { tip.classList.remove('on'); document.querySelectorAll('.bar.dim').forEach(b => b.classList.remove('dim')); return; }
  tip.innerHTML = h.dataset.tip; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.classList.add('on');
  if (h.dataset.bar != null) { const bars = document.querySelectorAll('.chart .bar'); bars.forEach((b, i) => b.classList.toggle('dim', i !== +h.dataset.bar)); }
});

function route() {
  const v = location.hash.slice(1);
  ui.view = RENDER[v] ? v : 'today';
  closeDrawer();
  render(true);
}
addEventListener('hashchange', route);

/* ---------------- live updates from the website ---------------- */
function toastMsg(html, action) {
  const el = $('#ntoast');
  el.innerHTML = `<span class="ic">${icon('bell', 18)}</span><div>${html}</div>${action ? '<button id="ntView">View on schedule →</button>' : ''}`;
  el.classList.add('on');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 7000);
  if (action) $('#ntView').onclick = () => { el.classList.remove('on'); action(); };
}

store.subscribe(async ev => {
  data = await store.snapshot();
  if (ev.type === 'created') {
    const a = data.appointments.find(x => x.id === ev.id);
    if (a && a.source !== 'walk_in') {
      const s = splitStamp(startOf(a));
      toastMsg(`<b>New booking · ${esc(cust(a.customerId).name)}</b><span>${svcNames(a)} · ${fmtDate(s.key)}, ${fmtTime(s.min)} · ${staffNames(a)}</span>`,
        () => { ui.day = s.key; location.hash === '#today' ? render(true) : (location.hash = 'today'); });
    }
  }
  render();
});

/* ---------------- start ---------------- */
await gate();
data = await store.snapshot();
const newId = q.get('new');
if (newId) {
  const a = data.appointments.find(x => x.id === newId);
  if (a) { ui.day = startOf(a).slice(0, 10); history.replaceState(null, '', '/admin/#today'); }
  ui.view = 'today';
  await render(true);
  if (a) {
    const blk = document.querySelector(`.blk[data-open="${newId}"]`);
    blk?.scrollIntoView({ block: 'center', inline: 'center', behavior: reduced ? 'auto' : 'smooth' });
    setTimeout(() => openAppt(newId), 900);
  }
} else route();

// keep the "now" line moving
setInterval(() => { if (ui.view === 'today' && !$('#drawer').classList.contains('on')) render(); }, 60000);
