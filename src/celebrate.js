// Lottie celebrations (confetti in temple colours), lazy-loaded so the player wasm never blocks start-up
let mod = null, busy = new Set();
async function lib() {
  if (!mod) { mod = await import('@lottiefiles/dotlottie-web'); mod.DotLottie.setWasmUrl('/lib/dotlottie-player.wasm'); }
  return mod;
}
export function preloadCelebrate() { lib().catch(() => { }); fetch('/anim/confetti.json'); fetch('/anim/burst.json'); }
export async function celebrate(kind = 'confetti', host = document.getElementById('stage')) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || busy.has(kind)) return;
  busy.add(kind);
  try {
    const { DotLottie } = await lib();
    const c = document.createElement('canvas'); c.className = 'lottie-layer';
    const r = host.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    host.appendChild(c);
    const a = new DotLottie({ canvas: c, src: `/anim/${kind}.json`, autoplay: true, loop: false, layout: { fit: kind === 'burst' || r.width > r.height ? 'contain' : 'cover', align: [0.5, 0.5] } });
    const done = () => { c.classList.add('out'); setTimeout(() => { try { a.destroy(); } catch (e) { } c.remove(); busy.delete(kind); }, 400); };
    a.addEventListener('complete', done); a.addEventListener('loadError', done);
    setTimeout(() => busy.has(kind) && c.isConnected && done(), 6000);
  } catch (e) { busy.delete(kind); }
}
