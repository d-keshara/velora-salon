// Shared motion: smooth scroll, page curtain,
// "cut" headline reveals, rises, parallax and pointer tilt.

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(pointer: fine)').matches;
export { gsap, ScrollTrigger };

let lenis = null;
export const getLenis = () => lenis;

export function initMotion() {
  document.documentElement.classList.add('js');
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  navState();
  curtain();
  cuts();
  rises();
  parallax();
  tilts();
  // fonts change line heights; re-measure once they're in
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

function navState() {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  const set = () => nav.classList.toggle('scrolled', scrollY > 20);
  set();
  addEventListener('scroll', set, { passive: true });
}

/* Nine ink bars drop like a blind between pages, then lift from the centre. */
function curtain() {
  const el = document.querySelector('.curtain');
  if (!el) return;
  const bars = el.querySelectorAll(':scope > i');
  const mark = el.querySelector('.mark');
  let entering = false;
  try { entering = sessionStorage.getItem('velora-curtain') === '1'; sessionStorage.removeItem('velora-curtain'); } catch {}

  if (entering && !reduced) {
    gsap.set(bars, { scaleY: 1, transformOrigin: 'bottom' });
    gsap.set(mark, { opacity: 1 });
    gsap.timeline()
      .to(mark, { opacity: 0, duration: .3, delay: .1 })
      .to(bars, { scaleY: 0, duration: .75, ease: 'expo.inOut', stagger: { each: .045, from: 'center' } }, '<.05');
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || reduced || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return; // same-page anchor
    e.preventDefault();
    try { sessionStorage.setItem('velora-curtain', '1'); } catch {}
    gsap.set(bars, { transformOrigin: 'top' });
    gsap.timeline({ onComplete: () => { location.href = url.href; } })
      .to(bars, { scaleY: 1, duration: .6, ease: 'expo.inOut', stagger: { each: .04, from: 'edges' } })
      .to(mark, { opacity: 1, duration: .25 }, '-=.2');
  });
  // back/forward cache: make sure the curtain isn't left down
  addEventListener('pageshow', e => { if (e.persisted) gsap.set(bars, { scaleY: 0 }), gsap.set(mark, { opacity: 0 }); });
}

/* Headlines are "cut": a fine blade slides across each line, the words open behind it. */
function cuts() {
  document.querySelectorAll('.cut').forEach(h => {
    const lines = h.querySelectorAll('.ln');
    if (reduced) { h.classList.add('done'); return; }
    lines.forEach(l => { const b = document.createElement('i'); b.className = 'blade'; l.appendChild(b); });
    const tl = gsap.timeline({ paused: true, onComplete: () => h.classList.add('done') });
    lines.forEach((l, i) => {
      const words = l.querySelector(':scope > span');
      const blade = l.querySelector('.blade');
      const at = i * 0.14;
      tl.fromTo(blade, { scaleX: 0, transformOrigin: 'left', opacity: 1 }, { scaleX: 1, duration: .55, ease: 'power3.inOut' }, at)
        .fromTo(words, { clipPath: 'inset(0 100% 0 0)', x: -14 }, { clipPath: 'inset(0 0% 0 0)', x: 0, duration: .9, ease: 'expo.out' }, at + .3)
        .to(blade, { scaleX: 0, transformOrigin: 'right', duration: .5, ease: 'power2.in' }, at + .45);
    });
    ScrollTrigger.create({ trigger: h, start: 'top 88%', once: true, onEnter: () => tl.play() });
  });
}

function rises() {
  const els = gsap.utils.toArray('[data-rise]');
  if (reduced) { gsap.set(els, { opacity: 1, y: 0 }); return; }
  ScrollTrigger.batch(els, {
    start: 'top 90%', once: true,
    onEnter: batch => gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: .08 }),
  });
}

function parallax() {
  if (reduced) return;
  gsap.utils.toArray('[data-parallax]').forEach(el => {
    const amt = parseFloat(el.dataset.parallax) || 10;
    gsap.fromTo(el, { yPercent: -amt }, {
      yPercent: amt, ease: 'none',
      scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
}

/* Pointer tilt in 3D. data-tilt="12" = max degrees. */
export function tilts(root = document) {
  if (reduced || !finePointer) return;
  root.querySelectorAll('[data-tilt]').forEach(el => {
    const max = parseFloat(el.dataset.tilt) || 8;
    const rx = gsap.quickTo(el, 'rotationX', { duration: .8, ease: 'power3' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: .8, ease: 'power3' });
    const zone = el.closest('[data-tilt-zone]') || el;
    zone.addEventListener('pointermove', e => {
      const r = zone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      rx(-y * max); ry(x * max);
    });
    zone.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}
