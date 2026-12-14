// Ground, roads, the frozen river. The rail corridor is flattened so track and
// platform sit dead level; everything else rolls gently.
import { PlaneGeometry, RingGeometry, BufferGeometry, Float32BufferAttribute, Color } from 'three';
import { PAL } from './palette.js';
import { tint, faceJitter, merge } from './lowpoly.js';
import { makeRng } from './rng.js';

export const WORLD = {
  size: 460,            // ground plane extent
  trackZ: 0,            // Gleis 1 centreline
  track2Z: -7.4,        // the far track
  platZ0: 1.68,         // platform edge, track side
  platZ1: 10.6,         // platform edge, building side
  platX0: -52,          // platform runs this far
  platX1: 44,
  stopX: 18,            // where the locomotive's smokebox comes to rest
  // rail corridor, absolute Y
  ballastTop: 0.0,
  sleeperH: 0.26,
  railTop: 0.42,        // wheels run on this
  platTop: 0.97,        // platform surface
  gauge: 1.435,
};

// --- value noise -------------------------------------------------------------
const P = new Uint8Array(512);
{
  const r = makeRng(9173);
  const perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < 512; i++) P[i] = perm[i & 255];
}
const fade = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function vnoise(x, y) {
  const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255;
  const xf = x - Math.floor(x), yf = y - Math.floor(y);
  const u = fade(xf), v = fade(yf);
  const h = (a, b) => (P[(P[a] + b) & 511] / 255) * 2 - 1;
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
function fbm(x, y, oct = 4, f = 1, a = 1) {
  let s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += vnoise(x * f, y * f) * a; n += a; f *= 2.03; a *= 0.48; }
  return s / n;
}

/** Smoothstep-ish corridor mask: 1 well away from the tracks, 0 on them. */
function corridor(z) {
  const d = Math.abs(z - 3.5);
  const inner = 17, outer = 52;
  if (d <= inner) return 0;
  if (d >= outer) return 1;
  const t = (d - inner) / (outer - inner);
  return t * t * (3 - 2 * t);
}

/** Town plateau: keeps the built-up area workably flat. */
function townMask(x, z) {
  const d = Math.max(Math.abs(x) / 118, Math.abs(z - 62) / 56);
  return Math.min(1, Math.max(0, (d - 0.82) / 0.4));
}

export function heightAt(x, z) {
  const base = fbm(x * 0.0062, z * 0.0062, 4) * 13.5
             + fbm(x * 0.021, z * 0.021, 3) * 2.4;
  // The camera sits on the far side of the tracks, so the hills belong BEHIND the town:
  // they close the composition above the roofs instead of sitting behind the lens.
  const back = Math.max(0, (z - 118) / 125);
  const ridge = back * back * 62 * (0.5 + 0.5 * fbm(x * 0.0085 + 11, z * 0.0085 - 4, 3));
  // a low swell on the near side, enough to keep the foreground from being a bare sheet
  const near = Math.max(0, (-z - 58) / 150);
  const nearRidge = near * near * 20 * (0.5 + 0.5 * fbm(x * 0.012 - 6, z * 0.012 + 9, 3));
  // valley the river sits in
  const riv = Math.exp(-Math.pow((z - riverZ(x)) / 13, 2)) * -3.6;
  return (base + ridge + nearRidge + riv) * corridor(z) * (0.35 + 0.65 * townMask(x, z));
}

export function riverZ(x) { return -42 + fbm(x * 0.012 + 3.3, 7.7, 3) * 22; }

// --- ground mesh -------------------------------------------------------------
export function buildGround(lamps = []) {
  const N = 112, S = WORLD.size;
  const indexed = new PlaneGeometry(S, S, N, N);
  indexed.rotateX(-Math.PI / 2);
  {
    const p = indexed.attributes.position;
    const half = S / 2, fadeW = 80;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      // flatten toward the plate's edge so the far-ground skirt can meet it without a step
      const e = Math.min(1, Math.max(0, (half - Math.max(Math.abs(x), Math.abs(z))) / fadeW));
      const f = e * e * (3 - 2 * e);
      p.setY(i, heightAt(x, z) * f);
    }
  }
  // non-indexed so the terrain reads faceted rather than smoothed
  const g = indexed.toNonIndexed();
  indexed.dispose();
  g.deleteAttribute('uv');
  g.deleteAttribute('uv1');
  g.computeVertexNormals();
  const pos = g.attributes.position;

  // vertex colours: snow, shaded by slope, warmed near lamps, darker in the river bed
  const lit = new Color(PAL.snowLit).convertSRGBToLinear();
  const shade = new Color(PAL.snowShade).convertSRGBToLinear();
  const warm = new Color(PAL.snowWarm).convertSRGBToLinear();
  const ice = new Color(PAL.ice).convertSRGBToLinear();
  const nor = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const r = makeRng(555);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const slope = 1 - nor.getY(i);
    let cr = lerp(lit.r, shade.r, Math.min(1, slope * 3.2));
    let cg = lerp(lit.g, shade.g, Math.min(1, slope * 3.2));
    let cb = lerp(lit.b, shade.b, Math.min(1, slope * 3.2));
    // frozen river
    const dr = Math.abs(z - riverZ(x));
    if (dr < 11) {
      const t = 1 - dr / 11;
      cr = lerp(cr, ice.r, t * 0.8); cg = lerp(cg, ice.g, t * 0.8); cb = lerp(cb, ice.b, t * 0.8);
    }
    // warm pools under the platform lamps
    for (const L of lamps) {
      const d2 = (x - L[0]) * (x - L[0]) + (z - L[2]) * (z - L[2]);
      if (d2 < 121) {
        const t = Math.pow(1 - Math.sqrt(d2) / 11, 1.9) * 0.34;
        cr = lerp(cr, warm.r, t); cg = lerp(cg, warm.g, t); cb = lerp(cb, warm.b * 0.82, t);
      }
    }
    // snow in open shadow is distinctly bluer than snow that sees the sky
    const openness = Math.min(1, Math.max(0, nor.getY(i)));
    cb *= 1 + (1 - openness) * 0.18;
    const j = 1 + (r() - 0.5) * 0.07;
    // darken with distance so the horizon sinks into the fog band
    const far = Math.min(1, Math.max(0, (Math.hypot(x, z) - 150) / 190));
    const fm = 1 - far * 0.16;
    col[i * 3] = cr * j * fm; col[i * 3 + 1] = cg * j * fm; col[i * 3 + 2] = cb * j * fm;
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

/**
 * Beyond the detailed ground the world would simply stop and show sky through the gap.
 * This is the skirt that carries it to the horizon: coarse, fogged, and warming toward
 * the sunrise band so the far distance has a direction.
 */
export function buildFarGround(glowAzimuth = Math.PI) {
  const g = new RingGeometry(WORLD.size * 0.34, 1450, 84, 12);
  g.rotateX(-Math.PI / 2);
  const nonIdx = g.toNonIndexed();
  g.dispose();
  nonIdx.deleteAttribute('uv'); nonIdx.deleteAttribute('uv1');
  const pos = nonIdx.attributes.position;
  const r = makeRng(77);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.hypot(x, z);
    // held flat under the detailed plate, then allowed to roll once it is clear of it
    const ramp = Math.min(1, Math.max(0, (d - 250) / 160));
    const roll = fbm(x * 0.0018, z * 0.0018, 3) * Math.min(48, (d - 250) * 0.11) * ramp;
    pos.setY(i, roll - 2.0 * ramp);
  }
  nonIdx.computeVertexNormals();
  const col = new Float32Array(pos.count * 3);
  const base = new Color(PAL.fogFar).convertSRGBToLinear();
  const snow = new Color(PAL.snowShade).convertSRGBToLinear();
  const glow = new Color(PAL.skyGlow).convertSRGBToLinear();
  const gx = Math.cos(glowAzimuth), gz = Math.sin(glowAzimuth);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.max(1, Math.hypot(x, z));
    const t = Math.min(1, Math.max(0, (d - 230) / 430));
    const dir = Math.max(0, (x / d) * gx + (z / d) * gz);
    const warm = Math.pow(dir, 2.0) * t * 0.5;
    const cr = snow.r + (base.r - snow.r) * t, cg = snow.g + (base.g - snow.g) * t, cb = snow.b + (base.b - snow.b) * t;
    const j = 1 + (r() - 0.5) * 0.05;
    col[i * 3] = (cr + glow.r * warm) * j;
    col[i * 3 + 1] = (cg + glow.g * warm * 0.72) * j;
    col[i * 3 + 2] = (cb + glow.b * warm * 0.45) * j;
  }
  nonIdx.setAttribute('color', new Float32BufferAttribute(col, 3));
  return nonIdx;
}

// --- roads -------------------------------------------------------------------
// Polylines in town space. Built as flat ribbons laid just above the ground.
export const ROADS = [
  { name: 'bahnhofstrasse', w: 7.0, pts: [[2, 24], [2, 46], [0, 64], [-4, 86], [-6, 112]] },
  { name: 'markt',          w: 6.2, pts: [[-56, 40], [-26, 38], [2, 40], [34, 42], [64, 46], [92, 52]] },
  { name: 'oberdorf',       w: 5.4, pts: [[-62, 76], [-34, 72], [-6, 74], [26, 78], [58, 84]] },
  { name: 'ostgasse',       w: 4.6, pts: [[40, 40], [44, 62], [48, 88], [52, 112]] },
  { name: 'westgasse',      w: 4.6, pts: [[-34, 38], [-38, 60], [-42, 84], [-44, 108]] },
  { name: 'vorplatz',       w: 9.5, pts: [[-30, 22], [-8, 21], [14, 21], [38, 23]] },
  { name: 'landstrasse',    w: 6.0, pts: [[92, 52], [112, 72], [124, 98]] },
  // across the tracks: the lane to the mill and the farms, and the level crossing that
  // reaches it. Without these the whole far side of every shot is bare snow.
  { name: 'bachweg',        w: 5.0, pts: [[-168, -46], [-96, -41], [-26, -45], [44, -53], [116, -62], [182, -74]] },
  { name: 'feldweg',        w: 4.6, pts: [[62, 32], [63, 14], [64, -6], [66, -30], [70, -72], [76, -126]] },
];

export function buildRoads() {
  const parts = [];
  for (const road of ROADS) {
    for (let i = 0; i < road.pts.length - 1; i++) {
      const [x0, z0] = road.pts[i], [x1, z1] = road.pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      const nx = -dz / len * road.w / 2, nz = dx / len * road.w / 2;
      const quad = [
        [x0 - nx, z0 - nz], [x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz],
      ];
      void 0;
      const v = [];
      const tri = [0, 1, 2, 0, 2, 3];
      for (const k of tri) {
        const [px, pz] = quad[k];
        v.push(px, heightAt(px, pz) + 0.07, pz);
      }
      const gg = new BufferGeometry();
      gg.setAttribute('position', new Float32BufferAttribute(v, 3));
      gg.computeVertexNormals();
      parts.push(tint(gg, PAL.asphalt, 0.1, makeRng(i * 31 + 7)));
    }
  }
  return merge(parts, 'roads');
}

export const CROSSING = { x: 64.2, z: -3.6 };

/** Point along a road, 0..1, for driving cars. */
export function roadPoint(road, t, out = { x: 0, z: 0, a: 0 }) {
  const segs = road.pts.length - 1;
  const ft = Math.min(0.99999, Math.max(0, t)) * segs;
  const i = Math.floor(ft), f = ft - i;
  const [x0, z0] = road.pts[i], [x1, z1] = road.pts[i + 1];
  out.x = x0 + (x1 - x0) * f; out.z = z0 + (z1 - z0) * f;
  out.a = Math.atan2(x1 - x0, z1 - z0);
  return out;
}
