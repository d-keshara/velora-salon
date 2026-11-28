import { renderChrome, isOpenNow, arrow, img } from './layout.js';
import { initMotion, gsap, ScrollTrigger, reduced, finePointer } from './motion.js';
import looks from '../data/looks.json';
import { categories, services, staff, settings, canDo, serviceById, fmtLKR } from '../data/catalog.js';
import { store } from '../data/store.js';
import { daySlots } from '../core/availability.js';
import { todayKey, addDays, fmtTime, fmtDur, fmtDate } from '../core/time.js';

renderChrome('home');


/* ---------- the menu booklet: index tabs turn the page ---------- */
const CAT_PHOTO = { women: 'hair-02', men: 'men-03', colour: 'col-02', skin: 'skin-01', nails: 'nail-01', bridal: 'bri-06' };
const TAB_TONE = ['#EFE6DA', '#E7DCCC', '#DFD1BE', '#D7C6B0', '#CFBBA2', '#C7B094'];
const bk = { cur: 0, busy: false };
const bkLeft = document.getElementById('bkLeft'), bkRight = document.getElementById('bkRight');

const coverHTML = i => {
  const c = categories[i];
  return `<div class="pg-photo"><img src="${img(CAT_PHOTO[c.id], 1600)}" alt="" loading="lazy"></div>
    <div class="pg-cover"><span class="no">No. 0${i + 1}</span><h3>${c.name.replace(' — ', '<br>')}</h3><p>${c.note}</p></div>`;
};
const listHTML = i => {
  const c = categories[i];
  const list = services.filter(s => s.cat === c.id);
  return `<div class="pg-list"><h4><span>${c.name}</span><span>LKR</span></h4>
    ${list.map(s => `<a class="pg-item" href="/book.html?s=${s.id}"><span class="n">${s.name}</span><span class="dots"></span>
      <span class="p">${s.from ? '<small>from</small>' : ''}${fmtLKR(s.price)}</span>
      <span class="d"><span>${fmtDur(s.dur)}${s.desc ? ' · ' + s.desc : ''}</span><em>Book →</em></span></a>`).join('')}
    <div class="pg-foot"><span>“From” prices depend on hair length</span><span class="folio">${i + 1} / ${categories.length}</span></div></div>`;
};

document.getElementById('bkTabs').innerHTML = categories.map((c, i) =>
  `<button class="${i ? '' : 'on'}" style="--tab:${TAB_TONE[i]}" data-i="${i}">${c.name.replace(' — ', ' · ')}</button>`).join('');
bkLeft.innerHTML = coverHTML(0);
bkRight.innerHTML = listHTML(0);

function settleList() {
  if (!reduced) gsap.from(bkRight.querySelectorAll('.pg-item'), { opacity: 0, y: 8, duration: .5, stagger: .04, ease: 'power2.out' });
}

function turnTo(i) {
  if (i === bk.cur || bk.busy) return;
  const from = bk.cur, fwd = i > from;
  bk.cur = i;
  document.querySelectorAll('#bkTabs button').forEach((b, k) => b.classList.toggle('on', k === i));
  const book = document.getElementById('booklet');
  // phones and reduced motion: a quick flip of the whole card instead of a page turn
  if (reduced || innerWidth <= 900) {
    if (reduced) { bkLeft.innerHTML = coverHTML(i); bkRight.innerHTML = listHTML(i); return; }
    bk.busy = true;
    gsap.to(book, { rotationY: fwd ? -8 : 8, opacity: .2, duration: .22, ease: 'power2.in', onComplete: () => {
      bkLeft.innerHTML = coverHTML(i); bkRight.innerHTML = listHTML(i);
      gsap.fromTo(book, { rotationY: fwd ? 8 : -8, opacity: .2 }, { rotationY: 0, opacity: 1, duration: .45, ease: 'expo.out', onComplete: () => { bk.busy = false; } });
      settleList();
    } });
    return;
  }
  bk.busy = true;
  const leaf = document.createElement('div');
  leaf.className = `leaf ${fwd ? 'fwd' : 'bwd'}`;
  // the leaf carries the old page on its front and the new facing page on its back
  leaf.innerHTML = fwd
    ? `<div class="page right front">${listHTML(from)}</div><div class="page photo back">${coverHTML(i)}</div>`
    : `<div class="page photo front">${coverHTML(from)}</div><div class="page right back">${listHTML(i)}</div>`;
  book.appendChild(leaf);
  if (fwd) bkRight.innerHTML = listHTML(i); else bkLeft.innerHTML = coverHTML(i);
  gsap.fromTo(leaf, { rotationY: 0 }, {
    rotationY: fwd ? -180 : 180, duration: 1, ease: 'power2.inOut',
    onComplete: () => {
      if (fwd) bkLeft.innerHTML = coverHTML(i); else bkRight.innerHTML = listHTML(i);
      leaf.remove(); bk.busy = false;
    },
  });
  if (fwd) settleList();
}
document.getElementById('bkTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) turnTo(+b.dataset.i); });

/* ---------- team ---------- */
const SKILL = { women: 'Women’s cuts', men: 'Men’s cuts & beards', colour: 'Colour & treatments', skin: 'Facials & threading', nails: 'Manicure & pedicure', bridal: 'Bridal dressing' };
document.getElementById('teamGrid').innerHTML = staff.map(p => `
  <div class="card3d" data-rise tabindex="0">
    <div class="inner">
      <div class="face front"><img src="${img(p.photo, 800)}" alt="" loading="lazy"><div class="nm"><b>${p.name}</b><span>${p.role}</span></div></div>
      <div class="face back">
        <div><span class="swatch" style="display:block;background:${p.tone}"></span><b style="display:block;margin-top:18px">${p.name}</b><p style="font-size:13px;color:var(--ink-2);margin-top:6px">${p.role}</p></div>
        <ul>${p.cats.map(c => `<li>${SKILL[c]}</li>`).join('')}</ul>
        <a class="btn ox" href="/book.html?p=${p.id}">Book with ${p.name} <span class="arr"></span></a>
      </div>
    </div>
  </div>`).join('');
document.querySelectorAll('.card3d').forEach(c => c.addEventListener('click', e => { if (!e.target.closest('a')) c.classList.toggle('flip'); }));

/* ---------- live slots ---------- */
const LIVE = [['w-cut', 'Women’s cut'], ['m-cut', 'Men’s cut'], ['s-glow', 'Facial'], ['n-gel', 'Gel nails']];
const chips = document.getElementById('liveChips');
chips.className = 'chips';
chips.style.marginBottom = '18px';
chips.innerHTML = LIVE.map(([id, t], i) => `<button class="chip${i ? '' : ' on'}" data-s="${id}">${t}</button>`).join('');
chips.addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
  renderLive(b.dataset.s);
});

async function renderLive(serviceId) {
  const data = await store.snapshot();
  const svc = serviceById[serviceId];
  const found = [];
  for (let d = 0; d < 7 && found.length < 6; d++) {
    const key = addDays(todayKey(), d);
    const slots = daySlots({ key, services: [svc], staffId: 'any', staff, canDo, settings, appointments: data.appointments });
    for (const s of slots) if (s.plan && found.length < 6) found.push({ key, ...s });
  }
  document.getElementById('liveFor').textContent = `${svc.name} · ${svc.dur} min`;
  const box = document.getElementById('liveSlots');
  box.innerHTML = found.map(s => `<a href="/book.html?s=${svc.id}&d=${s.key}&t=${s.min}">
      <b>${fmtTime(s.min).replace(' ', '')}</b><span>${s.key === todayKey() ? 'Today' : d1(s.key)} · ${s.plan[0] ? staff.find(p => p.id === s.plan[0].staffId).name : ''}</span></a>`).join('')
    || '<p>No free slots this week.</p>';
  if (!reduced) gsap.from(box.children, { opacity: 0, y: 14, rotationX: -40, transformOrigin: 'top', duration: .6, stagger: .05, ease: 'expo.out' });
}
const d1 = key => key === addDays(todayKey(), 1) ? 'Tomorrow' : fmtDate(key);
renderLive('w-cut');
store.subscribe(() => renderLive(chips.querySelector('.chip.on').dataset.s));

/* ---------- find your look: same model, new cut, new colour ---------- */
const SWATCH = {
  natural: 'radial-gradient(circle at 35% 30%, #4a3a32, #1c1513 70%)', espresso: 'radial-gradient(circle at 35% 30%, #5a3d2e, #24170f 70%)',
  mocha: 'radial-gradient(circle at 35% 30%, #8a6048, #43291d 70%)', burgundy: 'radial-gradient(circle at 35% 30%, #7d2a38, #3a0f17 70%)',
  copper: 'radial-gradient(circle at 35% 30%, #c27a47, #6e3218 70%)', ash: 'radial-gradient(circle at 35% 30%, #d2d2d2, #7d7d7d 70%)',
};
const NATURAL_LIGHT = { 'w-blowout': 'radial-gradient(circle at 35% 30%, #e2c08e, #9a7445 70%)' };
// which salon service each look books
const LOOK_SERVICE = { 'w-butterfly': 'w-cut', 'w-waves': 'w-cut', 'w-bob': 'w-cut', 'w-bun': 'w-blow', 'w-blowout': 'w-cut',
  'm-quiff': 'm-cut', 'm-curtain': 'm-cut', 'm-crop': 'm-fade', 'm-tousled': 'm-cut', 'm-buzz': 'm-fade' };
const lookState = { g: 'f', style: looks.f[0].id, colour: 'natural' };
const pics = document.getElementById('lookPics');
const src = (id, c) => `/tryon/${id}-${c}.webp`;
const preload = url => { const i = new Image(); i.src = url; return i.decode?.().catch(() => {}) ?? Promise.resolve(); };

function lookUI() {
  const list = looks[lookState.g];
  document.getElementById('styleList').innerHTML = list.map((st, i) =>
    `<li><button class="${st.id === lookState.style ? 'on' : ''}" data-id="${st.id}"><span class="i">0${i + 1}</span><b>${st.label}</b><small>${st.note}</small></button></li>`).join('');
  document.getElementById('swatches').innerHTML = looks.colours[lookState.g].map(c =>
    `<button class="swatch${c.id === lookState.colour ? ' on' : ''}" data-c="${c.id}"><i style="background:${c.id === 'natural' && NATURAL_LIGHT[lookState.style] || SWATCH[c.id]}"></i>${c.label}</button>`).join('');
  const st = list.find(x => x.id === lookState.style);
  document.getElementById('lookNo').textContent = String(list.indexOf(st) + 1).padStart(2, '0');
  document.getElementById('lookName').textContent = st.label;
  const colour = looks.colours[lookState.g].find(c => c.id === lookState.colour);
  document.getElementById('lookNote').textContent = `${st.note}${lookState.colour === 'natural' ? '' : ' · ' + colour.label}`;
  const svc = serviceById[LOOK_SERVICE[st.id]];
  const ids = [svc.id, ...(lookState.colour === 'natural' ? [] : ['c-global'])];
  const total = ids.reduce((t, id) => t + serviceById[id].price, 0);
  document.getElementById('lookBookText').innerHTML = `<b>${ids.map(id => serviceById[id].name).join(' + ')}</b><br>from LKR ${fmtLKR(total)}`;
  document.getElementById('lookBook').href = `/book.html?s=${ids.join(',')}`;
}

let swapping = Promise.resolve();
function showLook(kind) {
  // queue changes so fast clicks never tangle the animation
  swapping = swapping.then(async () => {
    const url = src(lookState.style, lookState.colour);
    await preload(url);
    const old = [...pics.children];
    const img = new Image(); img.src = url; img.alt = `${lookState.g === 'f' ? 'Woman' : 'Man'}: ${looks[lookState.g].find(x => x.id === lookState.style).label}, ${lookState.colour} colour`;
    pics.appendChild(img);
    const done = () => old.forEach(o => o.remove());
    if (reduced || !old.length) return done();
    if (kind === 'colour') {
      // new colour washes in softly
      await gsap.fromTo(img, { opacity: 0 }, { opacity: 1, duration: .7, ease: 'power2.inOut' });
    } else if (kind === 'style') {
      // a fine blade runs down the portrait and the new cut appears behind it
      const blade = document.querySelector('.look-blade');
      gsap.set(blade, { opacity: 1, top: 0 });
      gsap.to(blade, { top: '100%', duration: .85, ease: 'power2.inOut', onComplete: () => gsap.to(blade, { opacity: 0, duration: .2 }) });
      await gsap.fromTo(img, { clipPath: 'inset(0 0 100% 0)', scale: 1.04 }, { clipPath: 'inset(0 0 0% 0)', scale: 1, duration: .85, ease: 'power2.inOut' });
    } else {
      // a different person: the print turns over
      const frame = document.getElementById('lookFrame');
      img.style.visibility = 'hidden';
      await gsap.to(frame, { rotationY: 90, duration: .38, ease: 'power2.in' });
      img.style.visibility = '';
      done();
      await gsap.fromTo(frame, { rotationY: -90 }, { rotationY: 0, duration: .6, ease: 'expo.out' });
      return;
    }
    done();
  });
}

document.querySelector('.who-toggle').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.dataset.g === lookState.g) return;
  lookState.g = b.dataset.g; lookState.style = looks[b.dataset.g][0].id; lookState.colour = 'natural';
  e.currentTarget.classList.toggle('m', lookState.g === 'm');
  e.currentTarget.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
  lookUI(); showLook('person');
  looks[lookState.g].forEach(st => preload(src(st.id, 'natural')));
});
document.getElementById('styleList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.dataset.id === lookState.style) return;
  lookState.style = b.dataset.id; lookUI(); showLook('style');
});
document.getElementById('swatches').addEventListener('click', e => {
  const b = e.target.closest('.swatch'); if (!b || b.dataset.c === lookState.colour) return;
  lookState.colour = b.dataset.c; lookUI(); showLook('colour');
});
// warm the cache for the next likely clicks
document.getElementById('styleList').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b) preload(src(b.dataset.id, lookState.colour)); });
document.getElementById('swatches').addEventListener('pointerover', e => { const b = e.target.closest('.swatch'); if (b) preload(src(lookState.style, b.dataset.c)); });
lookUI(); showLook('style');
ScrollTrigger.create({ trigger: '#work', start: 'top 120%', once: true, onEnter: () => looks.f.forEach(st => preload(src(st.id, 'natural'))) });

/* ---------- statement: words ink in as you scroll ---------- */
const st = document.getElementById('statement');
const wrapWords = node => {
  [...node.childNodes].forEach(n => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(w => {
        if (!w.trim()) return frag.append(w);
        const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.append(s);
      });
      n.replaceWith(frag);
    } else wrapWords(n);
  });
};
wrapWords(st);
const words = st.querySelectorAll('.w');
if (reduced) words.forEach(w => (w.style.color = 'var(--ink)'));
else ScrollTrigger.create({
  trigger: st, start: 'top 80%', end: 'bottom 45%', scrub: true,
  onUpdate: s => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => (w.style.color = i < n ? (w.closest('em') ? 'var(--oxblood)' : 'var(--ink)') : '')); },
});

/* ---------- visit: open status + how busy the salon usually is today ---------- */
async function visitDay() {
  const data = await store.snapshot();
  const wd = new Date().getDay();
  const counts = Array(13).fill(0);
  let days = 0;
  for (let d = 7; d <= 42; d += 7) {
    days++;
    const key = addDays(todayKey(), -d);
    data.appointments.filter(a => a.status !== 'cancelled' && a.items[0].start.startsWith(key))
      .forEach(a => { const h = Math.floor(+a.items[0].start.slice(11, 13)) - 9; if (h >= 0 && h < 13) counts[h]++; });
  }
  const avg = counts.map(c => c / days);
  const max = Math.max(...avg, 1);
  const hourNow = new Date().getHours() - 9;
  const bars = document.getElementById('vBars');
  bars.innerHTML = avg.map((v, i) => `<i class="${i === hourNow ? 'now' : ''}" style="height:${8 + 92 * v / max}%" title="${fmtTime((9 + i) * 60)}"></i>`).join('');
  const lo = avg.indexOf(Math.min(...avg.slice(0, 11))), hi = avg.indexOf(Math.max(...avg));
  const dayName = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][wd];
  document.getElementById('vHint').textContent = `On ${dayName} we're usually quietest around ${fmtTime((9 + lo) * 60)} and busiest around ${fmtTime((9 + hi) * 60)}.`;
  const open = isOpenNow();
  const st = document.getElementById('vStatus');
  st.classList.toggle('closed', !open);
  st.innerHTML = `<span class="dot"></span><span><b>${open ? 'Open now' : 'Closed now'}</b> · ${open ? 'until 10.00 pm tonight' : 'opens at 9.00 am'} · every day</span>`;
  if (!reduced) ScrollTrigger.create({ trigger: bars, start: 'top 90%', once: true,
    onEnter: () => gsap.from(bars.children, { scaleY: 0, duration: 1, ease: 'expo.out', stagger: .04 }) });
}
visitDay();

/* ---------- hero: three pictures change on their own, wiping in from the side ---------- */
function heroSlides() {
  const imgs = [...document.querySelectorAll('.hp-stage img')];
  const bar = document.getElementById('hpBar');
  const no = document.getElementById('hpNo'), text = document.getElementById('hpText');
  let i = 0, timer = null;
  const DWELL = 3.2;
  gsap.set(imgs[0], { scale: 1 });
  if (reduced) return;
  const show = n => {
    const prev = imgs[i], next = imgs[n];
    i = n;
    no.textContent = String(n + 1).padStart(2, '0');
    gsap.to(text, { opacity: 0, y: -6, duration: .25, onComplete: () => { text.textContent = next.dataset.cap; gsap.fromTo(text, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .4 }); } });
    gsap.set(next, { zIndex: 2, opacity: 1 }); gsap.set(prev, { zIndex: 1 });
    gsap.fromTo(next, { clipPath: 'inset(0 0 0 100%)', scale: 1.08 }, { clipPath: 'inset(0 0 0 0%)', scale: 1, duration: .9, ease: 'expo.inOut',
      onComplete: () => { prev.classList.remove('on'); gsap.set(prev, { opacity: 0, zIndex: 0 }); next.classList.add('on'); } });
    run();
  };
  const run = () => {
    timer?.kill();
    timer = gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: DWELL, ease: 'none', onComplete: () => show((i + 1) % imgs.length) });
  };
  const pic = document.getElementById('heroPic');
  pic.addEventListener('pointerenter', () => timer?.pause());
  pic.addEventListener('pointerleave', () => timer?.resume());
  pic.addEventListener('click', () => show((i + 1) % imgs.length));
  run();
}

/* ---------- nav: highlight the section you're reading ---------- */
function navSpy() {
  const map = [['#bridal', '/#bridal'], ['#team', '/#team'], ['#work', '/#work'], ['#visit', '/#visit']];
  const links = Object.fromEntries(map.map(([, h]) => [h, document.querySelector(`.nav ul a[href="${h}"]`)]));
  map.forEach(([sel, h]) => {
    const el = document.querySelector(sel); if (!el || !links[h]) return;
    ScrollTrigger.create({ trigger: el, start: 'top 45%', end: 'bottom 45%',
      onToggle: s => links[h].classList.toggle('active', s.isActive) });
  });
}

/* ---------- intro ---------- */
initMotion();
heroSlides();
navSpy();
if (!reduced) {
  gsap.timeline({ delay: .2 })
    .from('.hp-stage', { clipPath: 'inset(0 0 0 100%)', duration: 1.4, ease: 'expo.inOut' })
    .from('.hp-stage img.on', { scale: 1.25, duration: 1.8, ease: 'expo.out' }, '<.2')
    .from('.hp-cap > *', { opacity: 0, y: 10, duration: .7, stagger: .08 }, '<.6');
}
