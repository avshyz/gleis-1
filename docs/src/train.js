// The locomotive: a crimson-lake 4-6-0 with a brass dome, a tall stovepipe funnel,
// a tender and three maroon-and-cream carriages. Rods and wheels are driven from
// distance travelled, so they stay in step at any speed.
import { Group, Mesh, Object3D, Vector3, Color, InstancedMesh, DynamicDrawUsage, MeshBasicMaterial, AdditiveBlending, PlaneGeometry, BufferAttribute } from 'three';
import { PAL, pick } from './palette.js';
import { tint, faceJitter, gradeY, place, box, cyl, cone, ico, sph, merge, meshOf, noIdx } from './lowpoly.js';
import { makeRng, range, chance } from './rng.js';
import { WORLD } from './terrain.js';

const W = WORLD;
const _o2 = new Object3D();
const _c2 = new Color();

export const LOCO = {
  wheelR: 0.99,
  axleY: W.railTop + 0.99,
  bogieR: 0.52,
  len: 11.2,
  tenderLen: 7.4,
  coachLen: 19.2,
  gap: 0.9,
};

function wheel(rng, r, spokes, col = 0x4e5460, tyre = 0xdce3ec) {
  // Wheels turn about Z, so the disc lies in the XY plane: cylinders get rotated about X.
  const RX = Math.PI / 2;
  const parts = [];
  parts.push(tint(place(cyl(r, r, 0.17, 14), 0, 0, 0, RX), tyre, 0.05, rng));
  parts.push(tint(place(cyl(r * 0.9, r * 0.9, 0.21, 14), 0, 0, 0, RX), col, 0.06, rng));
  parts.push(tint(place(cyl(r * 0.24, r * 0.24, 0.32, 8), 0, 0, 0, RX), col, 0.08, rng));
  for (let i = 0; i < spokes; i++) {
    const sg = box(0.085, r * 0.8, 0.13);
    sg.translate(0, r * 0.4, 0);
    sg.rotateZ((i / spokes) * Math.PI * 2);
    parts.push(tint(sg, col, 0.07, rng));
  }
  parts.push(tint(place(cyl(0.1, 0.1, 0.44, 7), 0, r * 0.62, 0, RX), PAL.brass, 0.06, rng));
  return merge(parts, 'wheel');
}

function locoBody(rng) {
  const s = [], g = [], m = [], gl = [], sa = [];
  const L = LOCO.len;
  const frontX = L;        // body local space: 0 at the cab back, +X toward the front
  const bY = LOCO.axleY + 0.92;   // boiler centre

  // Frames sit INSIDE the wheels on a real engine. These were 2.5 m wide, which is wider
  // than the wheelsets, so they hid every wheel and the loco read as a box on the snow.
  s.push(tint(place(box(L + 0.6, 0.42, 1.2), L / 2, W.railTop + 0.6, 0), PAL.locoBlack, 0.07, rng));
  s.push(tint(place(box(L + 0.9, 0.15, 2.26), L / 2, W.railTop + 0.95, 0), PAL.locoBlack, 0.06, rng));
  // cream lining stripe along the running board edge
  for (const sz of [-1, 1])
    s.push(tint(place(box(L + 0.9, 0.07, 0.11), L / 2, W.railTop + 1.03, sz * 1.13), PAL.coachCream, 0.05, rng));
  // Splashers over the driving wheels, because 1.98 m wheels stand proud of the running
  // board and this is how the prototype covers them.
  for (const dx of [L - 3.7, L - 5.9, L - 8.1]) {
    for (const sz of [-1, 1]) {
      const spl = cyl(0.78, 0.78, 0.34, 10);
      spl.rotateX(Math.PI / 2);
      const g = place(spl, dx, W.railTop + 0.95, sz * 0.94);
      gl.push(tint(g, PAL.locoBody, 0.05, rng));
      m.push(tint(place(box(1.55, 0.07, 0.36), dx, W.railTop + 1.68, sz * 0.94), PAL.brass, 0.05, rng));
    }
  }

  // boiler: tapered, three segments
  const boil = tint(place(cyl(0.86, 0.96, 6.4, 14), L * 0.56, bY, 0, 0, 0, Math.PI / 2), PAL.locoBody, 0.05, rng);
  gradeY(boil, bY - 0.96, bY + 0.96, 0.7, 1.14);
  gl.push(boil);
  // boiler bands
  for (let i = 0; i < 4; i++)
    m.push(tint(place(cyl(0.95, 0.95, 0.1, 14), L * 0.56 - 2.6 + i * 1.7, bY, 0, 0, 0, Math.PI / 2), PAL.brass, 0.05, rng));

  // smokebox: black, slightly fatter
  sa.push(tint(place(cyl(0.94, 0.94, 2.3, 14), L - 1.25, bY, 0, 0, 0, Math.PI / 2), PAL.locoBlack, 0.05, rng));
  // smokebox door with brass ring and central handle
  m.push(tint(place(cyl(0.9, 0.9, 0.12, 14), L - 0.08, bY, 0, 0, 0, Math.PI / 2), PAL.brass, 0.05, rng));
  s.push(tint(place(cyl(0.82, 0.82, 0.16, 14), L - 0.02, bY, 0, 0, 0, Math.PI / 2), 0x1b1e24, 0.06, rng));
  m.push(tint(place(cyl(0.07, 0.07, 0.6, 6), L + 0.14, bY, 0, 0, 0, Math.PI / 2), PAL.gold, 0.05, rng));
  m.push(tint(place(box(0.5, 0.11, 0.11), L + 0.2, bY, 0, Math.PI / 4, 0, 0), PAL.gold, 0.05, rng));

  // funnel: tall stovepipe with a flared brass cap
  sa.push(tint(place(cyl(0.33, 0.38, 1.25, 10), L - 1.3, bY + 1.4, 0), PAL.locoBlack, 0.06, rng));
  m.push(tint(place(cyl(0.46, 0.36, 0.3, 10), L - 1.3, bY + 2.1, 0), PAL.brass, 0.05, rng));

  // steam dome + safety valves
  m.push(tint(place(sph(0.52, 10, 6), L * 0.56 + 0.6, bY + 0.78, 0), PAL.brass, 0.04, rng));
  m.push(tint(place(cyl(0.3, 0.34, 0.45, 8), L * 0.56 - 1.9, bY + 0.95, 0), PAL.brass, 0.05, rng));
  for (const sx of [-0.13, 0.13])
    m.push(tint(place(cyl(0.09, 0.09, 0.3, 6), L * 0.56 - 1.9 + sx, bY + 1.3, 0), PAL.gold, 0.05, rng));
  // whistle
  m.push(tint(place(cyl(0.07, 0.07, 0.42, 6), 1.5, bY + 1.1, 0.3), PAL.gold, 0.05, rng));

  // handrails
  for (const sz of [-1, 1])
    m.push(tint(place(box(6.6, 0.06, 0.06), L * 0.56, bY + 0.35, sz * 0.93), PAL.brass, 0.04, rng));

  // cab
  const cw = 2.7, cd = 2.9, ch = 2.5;
  const cabX = 1.35;
  gl.push(gradeY(tint(place(box(cd, ch, cw), cabX, LOCO.axleY + 1.3 + ch / 2, 0), PAL.locoBody, 0.05, rng), LOCO.axleY + 1.3, LOCO.axleY + 1.3 + ch, 0.82, 1.1));
  // cab roof, slightly arched
  sa.push(tint(place(box(cd + 0.5, 0.16, cw + 0.4), cabX, LOCO.axleY + 1.3 + ch + 0.08, 0), PAL.locoBlack, 0.05, rng));
  sa.push(tint(place(box(cd + 0.1, 0.1, cw + 0.3), cabX, LOCO.axleY + 1.3 + ch + 0.2, 0), PAL.locoBlack, 0.06, rng));
  // cab side windows + firebox glow in the doorway
  for (const sz of [-1, 1]) {
    g.push(tint(place(box(1.0, 0.95, 0.1), cabX + 0.5, LOCO.axleY + 2.95, sz * (cw / 2 + 0.03)), PAL.glassLit, 0.08, rng));
    s.push(tint(place(box(0.9, 1.3, 0.1), cabX - 0.85, LOCO.axleY + 2.4, sz * (cw / 2 + 0.03)), PAL.locoDark, 0.08, rng));
  }
  g.push(tint(place(box(0.1, 1.5, 1.9), cabX - 1.42, LOCO.axleY + 2.2, 0), 0xff8a3c, 0.1, rng));
  // front cab windows
  for (const sz of [-0.72, 0.72])
    g.push(tint(place(box(0.1, 0.8, 0.8), cabX + 1.46, LOCO.axleY + 3.0, sz), PAL.glassLit, 0.08, rng));

  // firebox between the frames
  s.push(tint(place(box(2.6, 1.5, 2.3), 2.6, LOCO.axleY + 0.5, 0), PAL.locoDark, 0.06, rng));

  // cylinders and valve chests at the front
  for (const sz of [-1, 1]) {
    sa.push(tint(place(cyl(0.47, 0.47, 1.9, 10), L - 2.0, W.railTop + 0.66, sz * 1.18, 0, 0, Math.PI / 2), PAL.locoBlack, 0.06, rng));
    sa.push(tint(place(box(1.5, 0.5, 0.56), L - 2.0, W.railTop + 1.32, sz * 1.18), PAL.locoBlack, 0.07, rng));
    // slide bars back to the crosshead
    m.push(tint(place(box(2.3, 0.08, 0.1), L - 4.2, LOCO.axleY - 0.02, sz * 1.25), 0x9aa5b4, 0.05, rng));
  }

  // buffer beam: vermilion, the bright note at the front
  gl.push(tint(place(box(0.3, 1.0, 3.1), L + 0.42, W.railTop + 0.78, 0), 0xa8352a, 0.06, rng));
  for (const sz of [-1, 1]) {
    s.push(tint(place(cyl(0.26, 0.21, 0.5, 8), L + 0.65, W.railTop + 0.78, sz * 1.05, 0, 0, Math.PI / 2), PAL.locoBlack, 0.07, rng));
  }
  // coupling hook
  m.push(tint(place(box(0.3, 0.3, 0.16), L + 0.6, W.railTop + 0.6, 0), 0x6f7785, 0.06, rng));

  // lamps: one on the beam, two brackets
  const lamps = [];
  for (const [lx, ly, lz] of [[L + 0.5, W.railTop + 1.45, 0], [L + 0.45, W.railTop + 1.3, 1.1], [L + 0.45, W.railTop + 1.3, -1.1]]) {
    s.push(tint(place(box(0.34, 0.42, 0.34), lx, ly, lz), PAL.locoBlack, 0.08, rng));
    g.push(tint(place(box(0.08, 0.3, 0.26), lx + 0.2, ly, lz), PAL.headlamp, 0.04, rng));
    lamps.push([lx + 0.2, ly, lz]);
  }

  // nameplate on the splasher
  for (const sz of [-1, 1])
    m.push(tint(place(box(1.9, 0.26, 0.07), L - 5.9, LOCO.axleY + 0.05, sz * 1.14), PAL.brass, 0.04, rng));

  return { solid: merge(s, 'loco'), satin: merge(sa, 'loco-satin'), gloss: merge(gl, 'loco-gloss'), glow: merge(g, 'loco-glow'), metal: merge(m, 'loco-metal'), lamps };
}

function tenderBody(rng) {
  const s = [], g = [], m = [], gl = [], sa = [];
  const L = LOCO.tenderLen, hgt = 2.3;
  s.push(tint(place(box(L, 0.34, 1.3), L / 2, W.railTop + 0.62, 0), PAL.locoBlack, 0.07, rng));
  const b = tint(place(box(L - 0.4, hgt, 2.9), L / 2, W.railTop + 0.72 + hgt / 2, 0), PAL.locoBody, 0.05, rng);
  gradeY(b, W.railTop + 0.72, W.railTop + 0.72 + hgt, 0.8, 1.1);
  gl.push(b);
  // coal, heaped and uneven
  for (let i = 0; i < 16; i++)
    s.push(tint(place(ico(range(rng, 0.2, 0.42), 0), range(rng, 1.1, L - 1.1), W.railTop + 0.72 + hgt + range(rng, -0.12, 0.3), range(rng, -1.1, 1.1)), 0x1a1a1e, 0.2, rng));
  // cream lining panel
  for (const sz of [-1, 1]) {
    m.push(tint(place(box(L - 1.6, 0.08, 0.06), L / 2, W.railTop + 0.95, sz * 1.48), PAL.coachCream, 0.04, rng));
    m.push(tint(place(box(L - 1.6, 0.08, 0.06), L / 2, W.railTop + 2.65, sz * 1.48), PAL.coachCream, 0.04, rng));
  }
  gl.push(tint(place(box(0.3, 1.0, 3.0), -0.1, W.railTop + 0.78, 0), 0xa8352a, 0.06, rng));
  return { solid: merge(s, 'tender'), satin: merge(sa, 'tender-sa'), gloss: merge(gl, 'tender-gl'), glow: merge(g, 'tender-g'), metal: merge(m, 'tender-m') };
}

function coachBody(rng, idx) {
  const s = [], g = [], m = [], gl = [], sa = [];
  const L = LOCO.coachLen, hgt = 2.75, bw = 2.9;
  const y0 = W.railTop + 0.95;
  // underframe
  s.push(tint(place(box(L, 0.3, 1.5), L / 2, y0 - 0.12, 0), PAL.locoBlack, 0.07, rng));
  for (const sz of [-1, 1])
    s.push(tint(place(box(L, 0.16, 0.2), L / 2, y0 - 0.02, sz * (bw / 2 - 0.08)), PAL.locoBlack, 0.08, rng));
  // lower body: maroon
  const lower = tint(place(box(L, hgt * 0.58, bw), L / 2, y0 + hgt * 0.29, 0), PAL.coachBody, 0.045, rng);
  gradeY(lower, y0, y0 + hgt * 0.58, 0.8, 1.08);
  gl.push(lower);
  // upper body: cream panelling
  const upper = tint(place(box(L, hgt * 0.42, bw), L / 2, y0 + hgt * 0.58 + hgt * 0.21, 0), PAL.coachCream, 0.035, rng);
  gradeY(upper, y0 + hgt * 0.58, y0 + hgt, 0.86, 1.06);
  gl.push(upper);
  // waist beading
  for (const sz of [-1, 1])
    m.push(tint(place(box(L, 0.09, 0.05), L / 2, y0 + hgt * 0.58, sz * (bw / 2 + 0.01)), PAL.gold, 0.04, rng));
  // roof: clerestory-less arc
  sa.push(tint(place(box(L, 0.42, bw - 0.24), L / 2, y0 + hgt + 0.18, 0), PAL.coachRoof, 0.05, rng));
  s.push(tint(place(box(L - 2.2, 0.1, bw - 1.5), L / 2, y0 + hgt + 0.42, 0), 0xa8b4c4, 0.08, rng));
  // roof vents
  for (let i = 0; i < 6; i++)
    s.push(tint(place(cyl(0.14, 0.14, 0.24, 6), 1.6 + i * (L - 3.2) / 5, y0 + hgt + 0.5, 0), PAL.coachRoof, 0.08, rng));

  // compartment windows and doors
  const nComp = 7;
  for (let i = 0; i < nComp; i++) {
    const cx = 1.3 + i * (L - 2.6) / (nComp - 1);
    const lit = chance(rng, 0.84);
    for (const sz of [-1, 1]) {
      (lit ? g : s).push(tint(place(box(1.35, 1.2, 0.1), cx, y0 + 1.55, sz * (bw / 2 + 0.03)), lit ? PAL.glassLit : 0x1a2030, 0.1, rng));
      // droplight above the door
      (lit ? g : s).push(tint(place(box(0.8, 0.5, 0.1), cx, y0 + 2.45, sz * (bw / 2 + 0.03)), lit ? PAL.glassLit : 0x1a2030, 0.12, rng));
      // door edges
      s.push(tint(place(box(0.08, hgt * 0.56, 0.06), cx - 0.95, y0 + hgt * 0.29, sz * (bw / 2 + 0.03)), PAL.locoDark, 0.1, rng));
      s.push(tint(place(box(0.08, hgt * 0.56, 0.06), cx + 0.95, y0 + hgt * 0.29, sz * (bw / 2 + 0.03)), PAL.locoDark, 0.1, rng));
      m.push(tint(place(box(0.2, 0.08, 0.1), cx + 0.78, y0 + 0.95, sz * (bw / 2 + 0.06)), PAL.brass, 0.05, rng));
    }
  }
  // end gangways
  for (const ex of [0.1, L - 0.1])
    s.push(tint(place(box(0.3, 2.2, 1.5), ex, y0 + 1.2, 0), PAL.locoDark, 0.08, rng));
  for (const ex of [-0.06, L + 0.06])
    gl.push(tint(place(box(0.24, 0.9, 2.95), ex, y0 - 0.05, 0), 0xa8352a, 0.07, rng));

  return { solid: merge(s, 'coach'), satin: merge(sa, 'coach-sa'), gloss: merge(gl, 'coach-gl'), glow: merge(g, 'coach-g'), metal: merge(m, 'coach-m') };
}

/**
 * A pool of light on the ground, with its falloff baked into vertex colours and drawn
 * additively, so it has no edge. A plain lit quad reads as a painted rectangle.
 */
function lightPool(cx, y, cz, w, d, hex, gain = 1) {
  const g = noIdx(new PlaneGeometry(w, d, 6, 6));
  g.rotateX(-Math.PI / 2);
  g.translate(cx, y, cz);
  g.deleteAttribute('uv'); g.deleteAttribute('uv1');
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new Color(hex).convertSRGBToLinear();
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - cx) / (w / 2);
    const v = (pos.getZ(i) - cz) / (d / 2);
    const r = Math.min(1, Math.hypot(u, v * 0.85));
    const f = Math.pow(1 - r, 2.1) * gain;
    col[i * 3] = c.r * f; col[i * 3 + 1] = c.g * f; col[i * 3 + 2] = c.b * f;
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

/**
 * Doorways. Until these existed the crowd was lined up against a sealed wall of carriage:
 * there was nowhere to board. Each door is a recess, a light that comes on when the train
 * stops, and a rectangle of that light thrown onto the platform, which from a bird-eye
 * camera is the strongest possible "the way in is here" signal.
 */
function coachDoors(rng) {
  const L = LOCO.coachLen, hgt = 2.75, bw = 2.9;
  const y0 = W.railTop + 0.95;
  const recess = [], light = [], spill = [];
  for (const cx of coachDoorXs()) {
    // Doors on both sides, as compartment stock has. The camera sits on the far side of the
    // track from the platform, so without the near-side doors the open train reads as a
    // sealed wall from exactly the angle the arrival is watched from.
    for (const sz of [1, -1]) {
      const zf = sz * (bw / 2 + 0.02);
      recess.push(tint(place(box(1.1, 2.05, 0.14), cx, y0 + 1.02, zf - sz * 0.07), 0x140d0c, 0.1, rng));
      light.push(tint(place(box(1.02, 1.92, 0.08), cx, y0 + 1.02, zf), 0xffc07a, 0.05, rng));
      recess.push(tint(place(box(1.3, 0.08, 0.34), cx, y0 - 0.34, zf + sz * 0.12), 0x1b1f26, 0.1, rng));
      // a grab handle beside each door
      recess.push(tint(place(box(0.05, 0.9, 0.05), cx + 0.62, y0 + 1.3, zf + sz * 0.05), 0x8e7a44, 0.1, rng));
    }
    // the light landing on the platform, and a weaker wash on the ballast opposite
    spill.push(lightPool(cx, W.platTop + 0.05, (bw / 2 + 0.02) + 1.35, 3.3, 3.1, 0xffb268, 0.62));
    spill.push(lightPool(cx, W.railTop + 0.09, -((bw / 2 + 0.02) + 1.0), 2.4, 2.2, 0xffa65c, 0.2));
  }
  return { recess: merge(recess, 'door-recess'), light: merge(light, 'door-light'), spill: merge(spill, 'door-spill') };
}

/** Door positions, in coach-local X, used by the boarding choreography. */
export function coachDoorXs() {
  const L = LOCO.coachLen, n = 7;
  const out = [];
  for (let i = 0; i < n; i++) out.push(1.3 + i * (L - 2.6) / (n - 1));
  return out;
}

export function buildTrain(mats, nCoaches = 3) {
  const rng = makeRng(777);
  const root = new Group();
  root.name = 'train';
  const spinners = [];     // wheels: rotate with distance
  const rods = [];         // coupling rods: translate on the crank circle
  const doors = [];        // world-space door anchors, filled each frame

  const addPart = (parent, res, x) => {
    const g = new Group();
    g.position.x = x;
    for (const [geo, mat, shadow] of [
      [res.solid, mats.solid, true], [res.satin, mats.satin, true], [res.gloss, mats.gloss, true],
      [res.metal, mats.metal, true], [res.glow, mats.glow, false],
    ]) {
      const m = meshOf(geo, mat, { shadow, receive: shadow });
      if (m) { m.matrixAutoUpdate = false; g.add(m); }
    }
    parent.add(g);
    return g;
  };

  // --- locomotive -----------------------------------------------------------
  const locoG = new Group();
  const lb = locoBody(rng);
  addPart(locoG, lb, 0);
  // driving wheels: three axles
  const drvX = [LOCO.len - 3.7, LOCO.len - 5.9, LOCO.len - 8.1];
  for (const dx of drvX) {
    for (const sz of [-1, 1]) {
      const wgeo = wheel(rng, LOCO.wheelR, 16);
      const m = new Mesh(wgeo, mats.satin);
      m.castShadow = true; m.receiveShadow = true;
      m.position.set(dx, LOCO.axleY, sz * 0.86);
      locoG.add(m);
      spinners.push({ mesh: m, r: LOCO.wheelR });
    }
  }
  // leading bogie
  for (const dx of [LOCO.len - 1.4, LOCO.len - 0.1]) {
    for (const sz of [-1, 1]) {
      const m = new Mesh(wheel(rng, LOCO.bogieR, 10), mats.satin);
      m.castShadow = true;
      m.position.set(dx - 1.6, W.railTop + LOCO.bogieR, sz * 0.86);
      locoG.add(m);
      spinners.push({ mesh: m, r: LOCO.bogieR });
    }
  }
  // coupling rods, one per side
  for (const sz of [-1, 1]) {
    const rodGeo = merge([
      tint(place(box(drvX[0] - drvX[2] + 0.5, 0.17, 0.1), (drvX[0] + drvX[2]) / 2, 0, 0), 0xb9c2cf, 0.05, rng),
      tint(place(cyl(0.16, 0.16, 0.16, 8), drvX[0], 0, 0, 0, 0, Math.PI / 2), PAL.brass, 0.05, rng),
      tint(place(cyl(0.16, 0.16, 0.16, 8), drvX[2], 0, 0, 0, 0, Math.PI / 2), PAL.brass, 0.05, rng),
    ], 'rod');
    const m = new Mesh(rodGeo, mats.metal);
    m.castShadow = true;
    m.position.set(0, LOCO.axleY, sz * 1.04);
    locoG.add(m);
    rods.push({ mesh: m, baseZ: sz * 1.04, phase: sz > 0 ? 0 : Math.PI / 2 });
  }
  // connecting rod + crosshead
  for (const sz of [-1, 1]) {
    const m = new Mesh(merge([
      tint(place(box(3.4, 0.15, 0.09), 0, 0, 0), 0xaab4c2, 0.05, rng),
    ], 'conrod'), mats.metal);
    m.castShadow = true;
    locoG.add(m);
    rods.push({ mesh: m, conrod: true, baseZ: sz * 1.22, phase: sz > 0 ? 0 : Math.PI / 2, pinX: drvX[1] });
  }
  locoG.position.x = -LOCO.len;
  root.add(locoG);

  // --- tender ---------------------------------------------------------------
  let cursor = -LOCO.len - LOCO.gap - LOCO.tenderLen;
  const tenderG = new Group();
  addPart(tenderG, tenderBody(rng), 0);
  for (const dx of [1.3, 3.7, 6.1]) {
    for (const sz of [-1, 1]) {
      const m = new Mesh(wheel(rng, 0.62, 12), mats.satin);
      m.castShadow = true;
      m.position.set(dx, W.railTop + 0.62, sz * 0.84);
      tenderG.add(m);
      spinners.push({ mesh: m, r: 0.62 });
    }
  }
  tenderG.position.x = cursor;
  root.add(tenderG);

  // --- coaches --------------------------------------------------------------
  const doorLightMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  doorLightMat.color.setScalar(0.46);
  const spillMat = new MeshBasicMaterial({
    vertexColors: true, toneMapped: false, transparent: true, opacity: 0,
    depthWrite: false, blending: AdditiveBlending,
  });
  const occupantMat = mats.solid.clone();
  const doorLights = [], spills = [], occupants = [];
  const OCC_PER_COACH = 16;

  const coaches = [];
  for (let i = 0; i < nCoaches; i++) {
    cursor -= LOCO.gap + LOCO.coachLen;
    const cg = new Group();
    addPart(cg, coachBody(rng, i), 0);
    {
      const d = coachDoors(rng);
      const rec = meshOf(d.recess, mats.satin, { shadow: false, receive: false });
      if (rec) cg.add(rec);
      const dl = new Mesh(d.light, doorLightMat);
      dl.matrixAutoUpdate = false; dl.updateMatrix();
      cg.add(dl); doorLights.push(dl);
      const sp = new Mesh(d.spill, spillMat);
      sp.matrixAutoUpdate = false; sp.updateMatrix();
      sp.renderOrder = 1;
      cg.add(sp); spills.push(sp);
      // passengers filling the windows as they board: by the end the train is visibly full
      const occ = new InstancedMesh(
        merge([
          place(cyl(0.17, 0.2, 0.42, 7), 0, 0, 0),
          place(ico(0.115, 0), 0, 0.3, 0),
        ], 'occ'), occupantMat, OCC_PER_COACH);
      occ.instanceMatrix.setUsage(DynamicDrawUsage);
      occ.frustumCulled = false;
      occ.castShadow = false; occ.receiveShadow = false;
      const xs = coachDoorXs();
      for (let k = 0; k < OCC_PER_COACH; k++) {
        const slot = xs[k % xs.length] + (k % 2 ? 0.34 : -0.34);
        _o2.position.set(slot, W.railTop + 0.95 + 1.38, (k % 2 ? 1 : -1) * 1.16);
        _o2.rotation.set(0, (rng() - 0.5) * 1.6, 0);
        _o2.scale.setScalar(1e-4);
        _o2.updateMatrix();
        occ.setMatrixAt(k, _o2.matrix);
        _c2.set(pick(PAL.coats, rng)).convertSRGBToLinear();
        occ.setColorAt(k, _c2);
      }
      occ.instanceColor.needsUpdate = true;
      cg.add(occ);
      occupants.push({ mesh: occ, shown: 0 });
    }
    for (const bx of [2.6, LOCO.coachLen - 2.6]) {
      for (const dx of [-1.1, 1.1]) {
        for (const sz of [-1, 1]) {
          const m = new Mesh(wheel(rng, 0.52, 10), mats.satin);
          m.castShadow = true;
          m.position.set(bx + dx, W.railTop + 0.52, sz * 0.86);
          cg.add(m);
          spinners.push({ mesh: m, r: 0.52 });
        }
      }
      // bogie frame
      const bf = new Mesh(merge([
        tint(place(box(3.4, 0.4, 1.1), bx, W.railTop + 0.82, 0), PAL.locoBlack, 0.08, rng),
        tint(place(box(3.6, 0.14, 2.0), bx, W.railTop + 1.12, 0), PAL.locoBlack, 0.08, rng),
      ], 'bog'), mats.satin);
      bf.castShadow = true; cg.add(bf);
    }
    cg.position.x = cursor;
    root.add(cg);
    coaches.push(cg);
  }

  const length = LOCO.len + LOCO.gap + LOCO.tenderLen + nCoaches * (LOCO.gap + LOCO.coachLen);
  root.position.set(0, 0, W.trackZ);

  let dist = 0;
  const _v = new Vector3();
  const OCC_SEEDS = occupants.map(() => Array.from({ length: OCC_PER_COACH }, (_, k) => k));
  const _lit = new Color(), _dark = new Color(0x120b08).convertSRGBToLinear();
  const _warm = new Color(0xffc07a).convertSRGBToLinear();

  /**
   * @param open  0..1 the doors coming open and their light coming up
   * @param fill  0..1 how full the train is
   */
  function setBoarding(open, fill) {
    _lit.copy(_dark).lerp(_warm, open);
    doorLightMat.color.copy(_lit);
    spillMat.opacity = open * 0.6;
    for (let c = 0; c < occupants.length; c++) {
      const o = occupants[c];
      // coaches fill front to back, as a crowd actually boards
      const bias = 1 - c / Math.max(1, occupants.length);
      const want = Math.round(OCC_PER_COACH * Math.min(1, Math.max(0, fill * (0.7 + bias * 0.6))));
      if (want === o.shown) continue;
      for (let k = 0; k < OCC_PER_COACH; k++) {
        const on = k < want;
        o.mesh.getMatrixAt(k, _o2.matrix);
        _o2.matrix.decompose(_o2.position, _o2.quaternion, _o2.scale);
        _o2.scale.setScalar(on ? 1 : 1e-4);
        _o2.updateMatrix();
        o.mesh.setMatrixAt(k, _o2.matrix);
      }
      o.mesh.instanceMatrix.needsUpdate = true;
      o.shown = want;
    }
  }
  setBoarding(0, 0);

  function update(deltaX) {
    dist += deltaX;
    const a = dist / LOCO.wheelR;
    for (const s of spinners) s.mesh.rotation.z = -dist / s.r;
    for (const r of rods) {
      const ang = -dist / LOCO.wheelR + r.phase;
      const cr = LOCO.wheelR * 0.62;
      const px = Math.cos(ang) * cr, py = Math.sin(ang) * cr;
      if (r.conrod) {
        const pinX = r.pinX + px, pinY = LOCO.axleY + py;
        const crossX = LOCO.len - 4.2 + 1.9, crossY = LOCO.axleY;
        const mx = (pinX + crossX) / 2, my = (pinY + crossY) / 2;
        r.mesh.position.set(mx, my, r.baseZ);
        r.mesh.rotation.z = Math.atan2(pinY - crossY, pinX - crossX);
        const L = Math.hypot(pinX - crossX, pinY - crossY);
        r.mesh.scale.x = L / 3.4;
      } else {
        r.mesh.position.set(px, LOCO.axleY + py, r.baseZ);
      }
    }
  }
  update(0);

  return {
    root, locoG, tenderG, coaches, update, length, setBoarding,
    funnelWorld: () => {
      _v.set(LOCO.len - 1.3, LOCO.axleY + 0.92 + 2.25, 0);
      locoG.localToWorld(_v);
      return _v;
    },
    cylinderWorld: (side) => {
      _v.set(LOCO.len - 2.6, W.railTop + 0.5, side * 1.6);
      locoG.localToWorld(_v);
      return _v;
    },
    domeWorld: () => {
      _v.set(LOCO.len * 0.56 - 1.9, LOCO.axleY + 0.92 + 1.45, 0);
      locoG.localToWorld(_v);
      return _v;
    },
    fireboxWorld: () => {
      _v.set(2.6, LOCO.axleY + 0.5, 0);
      locoG.localToWorld(_v);
      return _v;
    },
    headlampWorld: () => {
      _v.set(LOCO.len + 0.7, W.railTop + 1.45, 0);
      locoG.localToWorld(_v);
      return _v;
    },
  };
}
