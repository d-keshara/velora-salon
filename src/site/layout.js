// Shared page chrome: nav, mobile drawer, curtain and footer.

import { salon, settings } from '../data/catalog.js';
import { toMin, nowMin } from '../core/time.js';

const LINKS = [
  ['Services', '/services.html'],
  ['Bridal', '/#bridal'],
  ['Team', '/#team'],
  ['Work', '/#work'],
  ['Visit', '/#visit'],
];

export const arrow = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M1 7h12M8 2l5 5-5 5"/></svg>';

export function isOpenNow() {
  const m = nowMin();
  return m >= toMin(settings.open) && m < toMin(settings.close);
}

export function renderChrome(page) {
  const here = location.pathname;
  const open = isOpenNow();
  const nav = `
  <div class="topstrip"><div class="wrap">
    <span><span class="dot${open ? '' : ' closed'}"></span><b>${open ? 'Open now' : 'Closed now'}</b> · every day 9 am – 10 pm</span>
    <span class="hide-m">No. 00, Demo Road, New Town, Anuradhapura</span>
    <span><a href="tel:0250000000">${salon.phone}</a><span class="hide-m"> · WhatsApp ${salon.whatsapp}</span></span>
  </div></div>
  <nav class="nav" aria-label="Main">
    <div class="wrap">
      <a class="logo" href="/" aria-label="Velora home">Vel<i>o</i>ra</a>
      <ul>${LINKS.map(([t, h]) => `<li><a href="${h}"${here === h ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}</ul>
      <div class="right">
        <a class="mine" href="/booking.html">My booking</a>
        ${page === 'book' ? '' : '<a class="btn" href="/book.html">Book a visit <span class="arr"></span></a>'}
        <button class="burger" aria-label="Menu" aria-expanded="false"><span></span><span></span></button>
      </div>
    </div>
  </nav>
  <div class="drawer" aria-hidden="true">
    <div>${LINKS.map(([t, h]) => `<a href="${h}">${t}</a>`).join('')}<a href="/booking.html">My booking</a></div>
    <div class="small">${salon.hoursLabel}<br>${salon.phone} · WhatsApp ${salon.whatsapp}</div>
  </div>`;

  const foot = `
  <footer class="foot">
    <div class="wrap">
      <div class="foot-top">
        <div class="big">Vel<i>o</i>ra</div>
        <a class="owner-btn" href="/admin/">
          <span class="ob-ic" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4h14v10H3zM7 17h6M10 14v3M6 10l2.5-2.5 2 2L14 6"/></svg></span>
          <span class="ob-t"><b>Open the owner dashboard</b><small>See today’s bookings, live — the salon’s side of this demo</small></span>
          <span class="ob-go" aria-hidden="true">→</span>
        </a>
      </div>
      <div class="g">
        <div><p style="max-width:300px">${salon.tagline}</p><p style="margin-top:18px"><a class="ulink" href="/book.html">Book an appointment</a></p></div>
        <div><h4>Visit</h4>${salon.address.join('<br>')}</div>
        <div><h4>Hours</h4>Every day<br>9.00 am – 10.00 pm</div>
        <div><h4>Contact</h4>${salon.phone}<br>WhatsApp ${salon.whatsapp}<br>${salon.email}</div>
      </div>
      <div class="demo">
        <span>Demo website by <a href="https://dkezara.com">D Kezara</a>. Velora is not a real business; names, numbers and address are samples.</span>
        <span>Photos: Pexels · Look models: AI-generated</span>
      </div>
    </div>
  </footer>`;

  document.body.insertAdjacentHTML('afterbegin',
    `<div class="curtain" aria-hidden="true">${'<i></i>'.repeat(9)}<div class="mark"><span>Vel<i>o</i>ra</span></div></div>
` + nav);
  document.body.insertAdjacentHTML('beforeend', foot);

  const burger = document.querySelector('.burger');
  burger.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
    document.querySelector('.drawer').setAttribute('aria-hidden', !open);
  });
  document.querySelectorAll('.drawer a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu-open')));
}

export const img = (name, w = 1600) => `/img/${name}-${w}.webp`;
export const srcset = name => `/img/${name}-800.webp 800w, /img/${name}-1600.webp 1600w`;
