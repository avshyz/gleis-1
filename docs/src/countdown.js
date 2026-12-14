// The clock. Target: Tuesday 22 December 2026, 07:36, Europe/Berlin.
// December is CET (UTC+1), so the instant is 2026-12-22T06:36:00Z. Fixed instant, no
// guessing from the visitor's own timezone: everyone counts down to the same moment.
export const TARGET = Date.UTC(2026, 11, 22, 6, 36, 0);

export function remaining(now = Date.now()) {
  return TARGET - now;
}

export function parts(ms) {
  const t = Math.max(0, ms);
  const s = Math.floor(t / 1000);
  return {
    d: Math.floor(s / 86400),
    h: Math.floor(s / 3600) % 24,
    m: Math.floor(s / 60) % 60,
    s: s % 60,
    total: t,
  };
}

const pad = (n, w = 2) => String(n).padStart(w, '0');

export function mountCountdown(onElapse) {
  const el = {
    d: document.getElementById('d'), h: document.getElementById('h'),
    m: document.getElementById('m'), s: document.getElementById('s'),
  };
  let fired = false;
  let last = -1;

  function tick() {
    const ms = remaining();
    if (ms <= 0) {
      if (!fired) { fired = true; document.body.classList.add('arrived'); onElapse?.(false); }
      return true;
    }
    const p = parts(ms);
    if (p.s !== last) {
      last = p.s;
      el.d.textContent = pad(p.d);
      el.h.textContent = pad(p.h);
      el.m.textContent = pad(p.m);
      el.s.textContent = pad(p.s);
    }
    return false;
  }

  const already = remaining() <= 0;
  if (already) { fired = true; document.body.classList.add('arrived'); }
  else { tick(); setInterval(tick, 250); }
  return { already, tick };
}
