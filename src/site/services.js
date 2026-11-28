import { renderChrome, img } from './layout.js';
import { initMotion, gsap, ScrollTrigger, getLenis, reduced } from './motion.js';
import { categories, services, fmtLKR } from '../data/catalog.js';
import { fmtDur } from '../core/time.js';

renderChrome('services');

const PHOTO = { women: 'hair-03', men: 'men-06', colour: 'col-03', skin: 'skin-03', nails: 'nail-02', bridal: 'bri-05' };
const picked = new Set(JSON.parse(sessionStorage.getItem('velora-pick') || '[]'));

document.getElementById('tabs').innerHTML = categories.map((c, i) => `<a href="#${c.id}"${i ? '' : ' class="on"'}>${c.name}</a>`).join('');
document.getElementById('menu').innerHTML = categories.map((c, i) => `
  <section class="menu-cat" id="${c.id}">
    <div class="side">
      <span class="label">0${i + 1} · ${c.note}</span>
      <h2>${c.name}</h2>
      <div class="pic"><img src="${img(PHOTO[c.id], 800)}" alt="" loading="lazy" data-parallax="8"></div>
    </div>
    <div>${services.filter(s => s.cat === c.id).map(s => `
      <div class="svc" data-rise>
        <span class="n">${s.name}</span>
        <span class="d">${fmtDur(s.dur)}${s.desc ? ' · ' + s.desc : ''}</span>
        <span class="p num">${s.from ? '<small>from</small>' : ''}${fmtLKR(s.price)}</span>
        <button class="add${picked.has(s.id) ? ' on' : ''}" data-id="${s.id}" aria-pressed="${picked.has(s.id)}" aria-label="Add ${s.name}"></button>
      </div>`).join('')}
    </div>
  </section>`).join('');

const basket = document.getElementById('basket');
function syncBasket() {
  const list = [...picked].map(id => services.find(s => s.id === id));
  const total = list.reduce((t, s) => t + s.price, 0);
  document.getElementById('bCount').textContent = list.length;
  document.getElementById('bText').textContent = list.length === 1 ? `service · LKR ${fmtLKR(total)}` : `services · LKR ${fmtLKR(total)}`;
  document.getElementById('bGo').href = `/book.html?s=${[...picked].join(',')}`;
  basket.classList.toggle('show', list.length > 0);
  sessionStorage.setItem('velora-pick', JSON.stringify([...picked]));
}
syncBasket();

document.getElementById('menu').addEventListener('click', e => {
  const b = e.target.closest('.add'); if (!b) return;
  const id = b.dataset.id;
  picked.has(id) ? picked.delete(id) : picked.add(id);
  b.classList.toggle('on', picked.has(id));
  b.setAttribute('aria-pressed', picked.has(id));
  if (picked.has(id) && !reduced) {
    // a small dot flies from the + to the basket
    const r = b.getBoundingClientRect(), t = basket.getBoundingClientRect();
    const dot = Object.assign(document.createElement('i'), { style: `position:fixed;z-index:60;width:12px;height:12px;border-radius:50%;background:var(--oxblood);left:${r.left + r.width / 2 - 6}px;top:${r.top + r.height / 2 - 6}px` });
    document.body.appendChild(dot);
    const tx = (basket.classList.contains('show') ? t.left + 30 : innerWidth / 2) - r.left, ty = innerHeight - 50 - r.top;
    gsap.to(dot, { x: tx, duration: .7, ease: 'power1.in' });
    gsap.to(dot, { y: ty, duration: .7, ease: 'back.in(1.6)', onComplete: () => dot.remove() });
  }
  syncBasket();
});

// tabs follow the section in view, and scroll smoothly
const tabs = [...document.querySelectorAll('#tabs a')];
categories.forEach(c => ScrollTrigger.create({
  trigger: '#' + c.id, start: 'top 55%', end: 'bottom 55%',
  onToggle: s => s.isActive && tabs.forEach(t => t.classList.toggle('on', t.hash === '#' + c.id)),
}));
tabs.forEach(t => t.addEventListener('click', e => {
  const l = getLenis(); if (!l) return;
  e.preventDefault(); l.scrollTo(t.hash, { offset: -140 });
}));

initMotion();
if (location.hash) setTimeout(() => getLenis()?.scrollTo(location.hash, { offset: -140, immediate: true }), 50);
