// The town: houses along the roads, a church, a market square, barns at the edge.
// Every house varies in footprint, height, roof pitch, colour and window pattern.
import { PAL, pick } from './palette.js';
import { tint, faceJitter, gradeY, place, box, cyl, cone, sph, gable, hip, merge } from './lowpoly.js';
import { makeRng, range, irange, chance } from './rng.js';
import { heightAt, ROADS, WORLD } from './terrain.js';

const SOLID = [], GLOW = [], METAL = [];
const push = (list, g) => { if (g) list.push(g); };

// --- windows -----------------------------------------------------------------
function windows(out, rng, w, d, floors, y0, floorH, litChance) {
  const cols = Math.max(1, Math.round(w / 2.1));
  const gapX = w / cols;
  for (let f = 0; f < floors; f++) {
    const yy = y0 + f * floorH + floorH * 0.56;
    for (let c = 0; c < cols; c++) {
      const xx = -w / 2 + gapX * (c + 0.5);
      const lit = chance(rng, litChance);
      // a lit window is never the same yellow twice: some are warm, some nearly white,
      // some are a cold screen-lit blue
      const col = lit ? (chance(rng, 0.12) ? 0xbcd2f0 : (chance(rng, 0.4) ? 0xf7cf95 : 0xeeb06a)) : PAL.windowDark;
      const target = lit ? out.glow : out.solid;
      const ww = Math.min(0.88, gapX * 0.42), hh = floorH * 0.34;
      // front and back
      push(target, tint(place(box(ww, hh, 0.12), xx, yy, d / 2 + 0.03), col, lit ? 0.14 : 0.2, rng));
      if (chance(rng, 0.7)) {
        const lit2 = chance(rng, litChance);
        push(lit2 ? out.glow : out.solid,
          tint(place(box(ww, hh, 0.12), xx, yy, -d / 2 - 0.03), lit2 ? (chance(rng, 0.4) ? 0xf7cf95 : 0xeeb06a) : PAL.windowDark, 0.16, rng));
      }
    }
    // side windows
    const rows = Math.max(1, Math.round(d / 2.6));
    for (let c = 0; c < rows; c++) {
      if (!chance(rng, 0.55)) continue;
      const zz = -d / 2 + (d / rows) * (c + 0.5);
      const lit = chance(rng, litChance * 0.8);
      const col = lit ? (chance(rng, 0.35) ? 0xf7cf95 : 0xeeb06a) : PAL.windowDark;
      push(lit ? out.glow : out.solid,
        tint(place(box(0.12, floorH * 0.33, Math.min(0.8, (d / rows) * 0.4)), w / 2 + 0.03, yy, zz), col, 0.16, rng));
    }
  }
}

// --- half-timbering -----------------------------------------------------------
function timberFrame(out, rng, w, h, d, y0) {
  const t = 0.15;
  const n = Math.max(2, Math.round(w / 1.6));
  for (let i = 0; i <= n; i++) {
    const xx = -w / 2 + (w / n) * i;
    push(out.solid, tint(place(box(0.22, h, t), xx, y0 + h / 2, d / 2 + 0.02), PAL.timber, 0.12, rng));
  }
  // horizontal band per floor
  const bands = Math.max(1, Math.round(h / 3));
  for (let i = 1; i <= bands; i++) {
    const yy = y0 + (h / bands) * i - 0.1;
    push(out.solid, tint(place(box(w + 0.1, 0.24, t), 0, yy, d / 2 + 0.02), PAL.timber, 0.1, rng));
  }
  // one diagonal brace per bay, the Fachwerk signature
  for (let i = 0; i < n; i++) {
    if (!chance(rng, 0.5)) continue;
    const xx = -w / 2 + (w / n) * (i + 0.5);
    const bh = h / bands * 0.82;
    push(out.solid, tint(place(box(0.2, bh, t), xx, y0 + bh / 2 + 0.1, d / 2 + 0.03, 0, 0, (chance(rng, 0.5) ? 1 : -1) * 0.55), PAL.timber, 0.1, rng));
  }
}

// --- one house ----------------------------------------------------------------
export function house(rng, opts = {}) {
  const out = { solid: [], glow: [], metal: [] };
  const w = opts.w ?? range(rng, 6, 11);
  const d = opts.d ?? range(rng, 6, 10);
  const floors = opts.floors ?? irange(rng, 2, 3);
  const floorH = range(rng, 2.7, 3.1);
  const h = floors * floorH;
  const wall = opts.wall ?? pick(PAL.plaster, rng);
  const roofCol = opts.roof ?? (chance(rng, 0.38) ? PAL.roofSlate
    : chance(rng, 0.55) ? PAL.roofTile
    : chance(rng, 0.5) ? 0x8a4a38 : 0x5c4a42);
  const litChance = opts.litChance ?? 0.52;

  // body
  const body = tint(place(box(w, h, d), 0, h / 2, 0), wall, 0.05, rng);
  gradeY(body, 0, h, 0.82, 1.05);
  faceJitter(body, 0.045, rng);
  push(out.solid, body);

  // plinth
  push(out.solid, tint(place(box(w + 0.18, 0.5, d + 0.18), 0, 0.25, 0), PAL.gravel, 0.14, rng));

  if (chance(rng, 0.42)) timberFrame(out, rng, w, h, d, 0);

  // roof: tile/slate with snow sitting on it, eaves left exposed
  const rh = range(rng, 0.46, 0.68) * Math.min(w, d) + 1.1;
  const hipped = chance(rng, 0.26);
  const mk = (ov, hh) => (hipped ? hip(w, hh, d, 0.42, ov) : gable(w, hh, d, ov));
  const roof = tint(place(mk(0.42, rh), 0, h, 0), roofCol, 0.07, rng);
  faceJitter(roof, 0.06, rng);
  push(out.solid, roof);
  push(out.solid, tint(place(mk(0.12, rh + 0.16), 0, h + 0.1, 0), PAL.roofSnow, 0.05, rng));

  // chimney
  const cx = range(rng, -w * 0.3, w * 0.3);
  const ch = range(rng, 1.3, 2.2);
  push(out.solid, tint(place(box(0.7, ch + rh * 0.5, 0.7), cx, h + rh * 0.35 + ch / 2, range(rng, -d * 0.2, d * 0.2)), PAL.brick, 0.1, rng));

  // dormer
  if (chance(rng, 0.3) && !hipped) {
    const dw = range(rng, 1.4, 2.1);
    const dy = h + rh * 0.34;
    push(out.solid, tint(place(box(dw, 1.5, 1.5), range(rng, -w * 0.25, w * 0.25), dy, d * 0.22), wall, 0.06, rng));
    const lit = chance(rng, litChance);
    push(lit ? out.glow : out.solid, tint(place(box(dw * 0.55, 0.8, 0.1), 0, dy + 0.1, d * 0.22 + 0.8), lit ? PAL.windowLit : PAL.windowDark, 0.14, rng));
  }

  windows(out, rng, w, d, floors, 0, floorH, litChance);

  // door
  push(out.solid, tint(place(box(1.1, 2.05, 0.12), range(rng, -w * 0.25, w * 0.25), 1.28, d / 2 + 0.04), PAL.timber, 0.12, rng));

  return { out, w, d, h: h + rh, chimney: [cx, h + rh * 0.35 + ch, 0] };
}

export function church(rng) {
  const out = { solid: [], glow: [], metal: [] };
  const w = 13, d = 26, h = 11;
  push(out.solid, gradeY(tint(place(box(w, h, d), 0, h / 2, 0), PAL.churchStone, 0.04, rng), 0, h, 0.78, 1.06));
  push(out.solid, tint(place(gable(w, 5.2, d, 0.5), 0, h, 0), PAL.roofSlate, 0.06, rng));
  push(out.solid, tint(place(gable(w, 5.4, d, 0.16), 0, h + 0.12, 0), PAL.roofSnow, 0.04, rng));
  // tower
  const tw = 7.4, th = 26;
  push(out.solid, gradeY(tint(place(box(tw, th, tw), 0, th / 2, -d / 2 - tw / 2 + 1.2), PAL.churchStone, 0.04, rng), 0, th, 0.74, 1.08));
  // belfry openings
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    push(out.glow, tint(place(box(1.0, 1.9, 0.14), Math.sin(a) * (tw / 2 + 0.04), th - 4.2, -d / 2 - tw / 2 + 1.2 + Math.cos(a) * (tw / 2 + 0.04), 0, a), PAL.windowLit, 0.1, rng));
  }
  // spire
  push(out.solid, tint(place(cone(tw * 0.78, 15, 4), 0, th + 7.5, -d / 2 - tw / 2 + 1.2, 0, Math.PI / 4), PAL.roofSlate, 0.05, rng));
  push(out.metal, tint(place(cyl(0.06, 0.06, 2.4, 5), 0, th + 16, -d / 2 - tw / 2 + 1.2), PAL.gold, 0, rng));
  // clock face
  push(out.glow, tint(place(cyl(1.25, 1.25, 0.16, 12), 0, th - 9.5, -d / 2 - tw / 2 + 1.2 + tw / 2 + 0.02, Math.PI / 2, 0, 0), 0xf4e6c8, 0.04, rng));
  // nave windows
  for (let i = 0; i < 7; i++) {
    const zz = -d / 2 + 3 + i * (d - 6) / 6;
    for (const s of [-1, 1]) {
      push(out.glow, tint(place(box(0.14, 2.4, 0.72), s * (w / 2 + 0.03), 6.6, zz), 0xe8b878, 0.2, rng));
    }
  }
  return { out, w: tw + w, d: d + tw, h: th + 18 };
}

export function barn(rng) {
  const out = { solid: [], glow: [], metal: [] };
  const w = range(rng, 9, 14), d = range(rng, 7, 11), h = range(rng, 4.4, 5.6);
  push(out.solid, gradeY(tint(place(box(w, h, d), 0, h / 2, 0), PAL.timber, 0.09, rng), 0, h, 0.8, 1.05));
  const rh = range(rng, 3.4, 4.6);
  push(out.solid, tint(place(gable(w, rh, d, 0.5), 0, h, 0), PAL.roofTile, 0.08, rng));
  push(out.solid, tint(place(gable(w, rh + 0.14, d, 0.14), 0, h + 0.1, 0), PAL.roofSnow, 0.05, rng));
  if (chance(rng, 0.5)) push(out.glow, tint(place(box(1.3, 1.0, 0.12), 0, h * 0.6, d / 2 + 0.04), PAL.windowLit, 0.2, rng));
  return { out, w, d, h: h + rh };
}

// --- placement ------------------------------------------------------------------
function footprintFree(taken, x, z, r) {
  for (const t of taken) {
    const dx = x - t[0], dz = z - t[1];
    if (dx * dx + dz * dz < (r + t[2]) * (r + t[2])) return false;
  }
  return true;
}

export function buildTown(seed = 4242) {
  const rng = makeRng(seed);
  const solid = [], glow = [], metal = [];
  const taken = [];
  const landmarks = [];
  const lamps = [];        // warm pools the ground bakes in
  const chimneys = [];     // smoking chimneys, so the town breathes

  const add = (res, x, z, rotY) => {
    const y = heightAt(x, z);
    for (const g of res.out.solid) solid.push(place(g, x, y, z, 0, rotY, 0));
    for (const g of res.out.glow) glow.push(place(g, x, y, z, 0, rotY, 0));
    for (const g of res.out.metal) metal.push(place(g, x, y, z, 0, rotY, 0));
    if (res.chimney) {
      const cxw = x + Math.cos(rotY) * res.chimney[0] + Math.sin(rotY) * res.chimney[2];
      const czw = z - Math.sin(rotY) * res.chimney[0] + Math.cos(rotY) * res.chimney[2];
      chimneys.push([cxw, y + res.chimney[1], czw]);
    }
  };

  // church on the rise, north-west of the station
  {
    const x = -42, z = 68;
    const c = church(rng);
    add(c, x, z, 0.16);
    taken.push([x, z, 20]);
    landmarks.push({ type: 'church', x, z, y: heightAt(x, z) });
  }

  // houses facing each road
  for (const road of ROADS) {
    if (road.name === 'vorplatz') continue;
    for (let i = 0; i < road.pts.length - 1; i++) {
      const [x0, z0] = road.pts[i], [x1, z1] = road.pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      const ang = Math.atan2(ux, uz);
      const step = range(rng, 11, 14);
      for (let s = step * 0.5; s < len - 4; s += step + range(rng, -1.6, 3.2)) {
        for (const side of [-1, 1]) {
          if (!chance(rng, 0.84)) continue;
          const setback = road.w / 2 + range(rng, 4.2, 7.0);
          const px = x0 + ux * s - uz * side * setback;
          const pz = z0 + uz * s + ux * side * setback;
          if (pz < 26) continue;                      // keep the forecourt clear
          if (Math.hypot(px, pz - 62) > 125) continue; // town limit
          const rad = 7.5;
          if (!footprintFree(taken, px, pz, rad)) continue;
          taken.push([px, pz, rad]);
          const faceRoad = ang + (side > 0 ? Math.PI : 0) + range(rng, -0.05, 0.05);
          const near = road.name === 'markt' || road.name === 'bahnhofstrasse';
          const res = chance(rng, near ? 0.04 : 0.14)
            ? barn(rng)
            : house(rng, {
                floors: near ? irange(rng, 2, 4) : irange(rng, 1, 3),
                w: range(rng, near ? 7 : 6, near ? 12 : 10),
                litChance: range(rng, 0.42, 0.66),
              });
          add(res, px, pz, faceRoad);
        }
      }
    }
  }

  // the far bank: a mill by the river, a handful of farms along the Bachweg, a wayside
  // chapel. This side is nearer the camera than the town, so it carries the foreground.
  {
    const far = ROADS.find(r => r.name === 'bachweg');
    for (let i = 0; i < far.pts.length - 1; i++) {
      const [x0, z0] = far.pts[i], [x1, z1] = far.pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len, ang = Math.atan2(ux, uz);
      for (let t = range(rng, 8, 18); t < len - 8; t += range(rng, 24, 46)) {
        for (const side of [-1, 1]) {
          if (!chance(rng, 0.6)) continue;
          const setback = far.w / 2 + range(rng, 5, 12);
          const px = x0 + ux * t - uz * side * setback;
          const pz = z0 + uz * t + ux * side * setback;
          if (pz > -24) continue;                       // keep clear of the rail corridor
          if (!footprintFree(taken, px, pz, 9)) continue;
          taken.push([px, pz, 9]);
          add(chance(rng, 0.52) ? barn(rng) : house(rng, { floors: irange(rng, 1, 2), litChance: range(rng, 0.3, 0.55) }),
            px, pz, ang + (side > 0 ? Math.PI : 0) + range(rng, -0.12, 0.12));
        }
      }
    }
    // the mill, sitting on the river with a wheel
    const mx = -18, mz = -44;
    if (footprintFree(taken, mx, mz, 14)) {
      taken.push([mx, mz, 14]);
      const m = house(rng, { w: 13, d: 10, floors: 3, wall: 0xcfc3ad, litChance: 0.7 });
      add(m, mx, mz, 0.4);
      landmarks.push({ type: 'mill', x: mx, z: mz, y: heightAt(mx, mz) });
    }
    // a wayside chapel, small and white, catching the lamplight
    const cx2 = 52, cz2 = -62;
    if (footprintFree(taken, cx2, cz2, 9)) {
      taken.push([cx2, cz2, 9]);
      const y = heightAt(cx2, cz2);
      const sol = [], glo = [];
      sol.push(gradeY(tint(place(box(4.4, 5.0, 7.0), 0, 2.5, 0), 0xdcd4c4, 0.04, rng), 0, 5, 0.78, 1.06));
      sol.push(tint(place(gable(4.8, 2.4, 7.4, 0.35), 0, 5.0, 0), PAL.roofSlate, 0.06, rng));
      sol.push(tint(place(gable(4.8, 2.5, 7.4, 0.12), 0, 5.1, 0), PAL.roofSnow, 0.04, rng));
      sol.push(tint(place(cone(1.1, 3.6, 4), 0, 8.4, -3.0, 0, Math.PI / 4), PAL.roofSlate, 0.05, rng));
      glo.push(tint(place(box(0.9, 1.5, 0.12), 0, 3.0, 3.55), 0xe8b377, 0.12, rng));
      for (const g of sol) solid.push(place(g, cx2, y, cz2, 0, -0.3, 0));
      for (const g of glo) glow.push(place(g, cx2, y, cz2, 0, -0.3, 0));
    }
  }

  // outlying farms, so the town does not end with a hard edge
  for (let i = 0; i < 34; i++) {
    const a = rng() * Math.PI * 2, rr = range(rng, 128, 210);
    const px = Math.cos(a) * rr, pz = 46 + Math.sin(a) * rr * 0.78;
    if (pz > -26 && pz < 32) continue;
    if (!footprintFree(taken, px, pz, 12)) continue;
    taken.push([px, pz, 12]);
    add(chance(rng, 0.45) ? barn(rng) : house(rng, { floors: irange(rng, 1, 2), litChance: 0.3 }), px, pz, rng() * Math.PI * 2);
  }

  // Street lamps. The town was a field of blue roofs with yellow dots in it; a run of warm
  // lanterns along each street is what gives a night town its colour and its direction.
  for (const road of ROADS) {
    const n = road.pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = road.pts[i], [x1, z1] = road.pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      let side = chance(rng, 0.5) ? 1 : -1;
      for (let t = range(rng, 4, 11); t < len - 3; t += range(rng, 21, 30)) {
        const px = x0 + ux * t - uz * side * (road.w / 2 + 1.0);
        const pz = z0 + uz * t + ux * side * (road.w / 2 + 1.0);
        const y = heightAt(px, pz);
        solid.push(tint(place(cyl(0.09, 0.14, 4.2, 6), px, y + 2.1, pz), 0x2a2d35, 0.1, rng));
        solid.push(tint(place(cyl(0.26, 0.32, 0.22, 8), px, y + 0.11, pz), 0x2a2d35, 0.1, rng));
        glow.push(tint(place(cone(0.3, 0.42, 7), px, y + 4.3, pz), PAL.lampWarm, 0.06, rng));
        lamps.push([px, y + 4.25, pz]);
        side *= -1;
      }
    }
  }

  return {
    solid: merge(solid, 'town-solid'),
    glow: merge(glow, 'town-glow'),
    metal: merge(metal, 'town-metal'),
    taken, landmarks, lamps, chimneys,
  };
}
