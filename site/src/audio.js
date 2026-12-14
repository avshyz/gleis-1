// Everything is synthesised: no audio files. Off until the visitor asks for it.
export function makeAudio() {
  let ctx = null, master = null, on = false;
  let amb = null;
  let lastWhistle = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    // a low wind bed: filtered noise, barely there
    const n = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
    n.buffer = buf; n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0.1;
    n.connect(lp).connect(g).connect(master);
    n.start();
    amb = g;
    return ctx;
  }

  async function toggle() {
    ensure();
    if (!ctx) return false;
    if (ctx.state === 'suspended') await ctx.resume();
    on = !on;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(on ? 0.5 : 0, ctx.currentTime + 0.5);
    return on;
  }

  function whistle(strength = 1) {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    if (t - lastWhistle < 0.4) return;
    lastWhistle = t;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22 * strength, t + 0.12);
    g.gain.setValueAtTime(0.2 * strength, t + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.9);
    g.connect(master);
    // a chime whistle: three slightly detuned partials plus breath
    for (const [f, a] of [[523, 1], [659, 0.75], [784, 0.5], [1046, 0.22]]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * 0.985, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.18);
      o.frequency.linearRampToValueAtTime(f * 0.975, t + 1.8);
      const og = ctx.createGain(); og.gain.value = a * 0.3;
      o.connect(og).connect(g); o.start(t); o.stop(t + 2.0);
    }
    const nb = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const dd = buf.getChannelData(0);
    for (let i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1);
    nb.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.1;
    const ng = ctx.createGain(); ng.gain.value = 0.1 * strength;
    nb.connect(bp).connect(ng).connect(g); nb.start(t); nb.stop(t + 1.9);
  }

  let chuffT = 0, squealNode = null;
  function update(dt, st) {
    if (!on || !ctx) return;
    if (st.whistle > 0) whistle(st.whistle);
    if (amb) amb.gain.value = 0.08 + Math.min(0.1, st.speed * 0.004);
    // chuffs: a filtered noise burst per beat, four to a wheel revolution
    if (st.speed > 0.6) {
      chuffT -= dt;
      const period = Math.max(0.085, (2 * Math.PI * 0.99) / Math.max(0.6, st.speed) / 4);
      if (chuffT <= 0) {
        chuffT = period;
        const t = ctx.currentTime;
        const nb = ctx.createBufferSource();
        const buf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2);
        nb.buffer = buf;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.value = 180 + st.speed * 9; bp.Q.value = 0.8;
        const g = ctx.createGain(); g.gain.value = 0.16 * Math.min(1, 0.35 + st.speed / 20);
        nb.connect(bp).connect(g).connect(master);
        nb.start(t); nb.stop(t + 0.3);
      }
    }
  }

  return { toggle, update, whistle, get on() { return on; } };
}
