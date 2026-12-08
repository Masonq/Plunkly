// GSAP layer: menu intro, modal springs, split-text titles, tactile buttons, staggered lists
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { CustomWiggle } from 'gsap/CustomWiggle';
gsap.registerPlugin(SplitText, CustomEase, CustomWiggle);
CustomEase.create('slam', 'M0,0 C0.1,0 0.15,1.25 0.3,1.12 0.42,1.02 0.5,0.97 0.62,1 0.8,1.01 1,1 1,1');
CustomWiggle.create('shiver', { wiggles: 6, type: 'easeOut' });
export { gsap };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function menuIntro(root) {
  if (reduce || !root) return;
  const title = root.querySelector('.title');
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.fromTo(root.querySelector('.crest'), { scale: .6, autoAlpha: 0, rotate: -20 }, { scale: 1, autoAlpha: 1, rotate: 0, duration: .9, ease: 'back.out(1.8)' }, 0);
  if (title && title.textContent) {
    const sp = SplitText.create(title, { type: 'chars', charsClass: 'ch' });
    tl.from(sp.chars, { y: 40, autoAlpha: 0, rotateX: -90, filter: 'blur(6px)', stagger: .035, duration: .7, onComplete: () => sp.revert() }, .1);
  }
  tl.from(root.querySelectorAll('.tagline, .ornament, .runinfo'), { y: 12, autoAlpha: 0, stagger: .08, duration: .5 }, .4)
    .from(root.querySelectorAll('.menu-main:not([hidden]), .menu-link'), { x: -26, autoAlpha: 0, stagger: .05, duration: .5, ease: 'back.out(1.6)', clearProps: 'all' }, .5)
    .from(root.querySelectorAll('.menu-foot, .best, .soul'), { y: 14, autoAlpha: 0, stagger: .07, duration: .5, clearProps: 'all' }, .8);
}

export function modalIn(box) {
  if (reduce || !box) return;
  gsap.killTweensOf(box);
  gsap.fromTo(box, { scale: .9, y: 26, autoAlpha: 0, rotateX: 8 }, { scale: 1, y: 0, autoAlpha: 1, rotateX: 0, duration: .55, ease: 'back.out(1.5)', clearProps: 'transform,opacity,visibility' });
  const kids = [...box.children].filter(c => !c.matches('.fc-row, .hall-det')).slice(0, 8);
  gsap.from(kids, { y: 14, autoAlpha: 0, stagger: .045, duration: .45, delay: .08, ease: 'power3.out', clearProps: 'all' });
  const h = box.querySelector('h2');
  if (h && h.textContent.length < 40) {
    const sp = SplitText.create(h, { type: 'chars' });
    gsap.from(sp.chars, { y: -18, autoAlpha: 0, scale: 1.6, stagger: .025, duration: .45, delay: .1, ease: 'back.out(2.2)', onComplete: () => sp.revert() });
  }
}

// move name in the middle of the screen: letters slam in, then drift up and fade
export function spellIn(el) {
  if (reduce) return false;
  gsap.killTweensOf(el);
  const sp = SplitText.create(el, { type: 'chars' });
  gsap.set(el, { autoAlpha: 1, y: 0 });
  const tl = gsap.timeline({ onComplete: () => { sp.revert(); gsap.set(el, { autoAlpha: 0 }); } });
  tl.from(sp.chars, { scale: 2.6, autoAlpha: 0, y: () => gsap.utils.random(-40, 40), rotate: () => gsap.utils.random(-30, 30), filter: 'blur(8px)', stagger: { each: .03, from: 'center' }, duration: .5, ease: 'slam' })
    .to(el, { y: -18, autoAlpha: 0, duration: .45, ease: 'power2.in' }, '+=.45');
  return true;
}

export function staggerIn(nodes, opt = {}) {
  if (reduce || !nodes.length) return;
  gsap.from(nodes, Object.assign({ y: 18, scale: .9, autoAlpha: 0, stagger: .05, duration: .5, ease: 'back.out(1.7)', clearProps: 'all' }, opt));
}

export function deny(el) { if (!reduce && el) gsap.fromTo(el, { x: 0 }, { x: 7, duration: .45, ease: 'shiver', clearProps: 'transform' }); }

// tactile press for every button: squash on down, elastic release
export function tactile(root) {
  root.addEventListener('pointerdown', e => {
    const b = e.target.closest('button'); if (!b || b.disabled || reduce || b.matches('.fc, .card')) return;
    gsap.to(b, { scale: .94, duration: .08, ease: 'power2.out', overwrite: 'auto' });
    const up = () => { gsap.to(b, { scale: 1, duration: .5, ease: 'elastic.out(1.1, .45)', clearProps: 'scale', overwrite: 'auto' }); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }, { passive: true });
}

// screen change: cross-fade + slight zoom
export function screenIn(el) {
  if (reduce || !el) return;
  gsap.fromTo(el, { scale: 1.04, filter: 'blur(6px)' }, { scale: 1, filter: 'blur(0px)', duration: .6, ease: 'power3.out', clearProps: 'transform,filter' });
}
