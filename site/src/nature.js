// Conifers, bare winter trees, hedges, drifts, haystacks. Dark conifer mass is graded
// toward blue-black rather than dark green, which is how it actually photographs.
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { PAL, pick } from './palette.js';
import { tint, faceJitter, gradeY, place, box, cyl, cone, ico, lump, gable, merge } from './lowpoly.js';
import { makeRng, range, irange, chance } from './rng.js';
import { heightAt, riverZ, WORLD } from './terrain.js';

function pine(rng, scale = 1) {
  const parts = [];
  const h = range(rng, 7, 14) * scale;
  const r = h * range(rng, 0.17, 0.25);
  parts.push(tint(place(cyl(0.16 * scale, 0.26 * scale, h * 0.3), 0, h * 0.15, 0), PAL.bareBranch, 0.12, rng));
  const tiers = irange(rng, 3, 5);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const ty = h * 0.24 + t * h * 0.72;
    const tr = r * (1 - t * 0.74);
    const th = (h * 0.76) / tiers * range(rng, 1.5, 1.9);
    const col = i === tiers - 1 ? PAL.pineMid : PAL.pineDark;
    const g = tint(place(cone(tr, th, irange(rng, 5, 7), 1), 0, ty + th * 0.2, 0, 0, rng() * 2), col, 0.09, rng);
    // snow caught on the upper faces
    gradeY(g, ty, ty + th, 0.74, 1.3);
    parts.push(g);
  }
  // snow cap
  parts.push(tint(place(cone(r * 0.3, h * 0.1, 5), 0, h * 0.97, 0), PAL.roofSnow, 0.08, rng));
  return merge(parts, 'pine');
}

function bareTree(rng, scale = 1) {
  const parts = [];
  const h = range(rng, 5.5, 9) * scale;
  parts.push(tint(place(cyl(0.13 * scale, 0.3 * scale, h * 0.5), 0, h * 0.25, 0), PAL.bareBranch, 0.12, rng));
  const n = irange(rng, 4, 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng();
    const lean = range(rng, 0.45, 0.95);
    const bl = h * range(rng, 0.35, 0.55);
    parts.push(tint(place(cyl(0.05 * scale, 0.11 * scale, bl),
      Math.cos(a) * bl * 0.3, h * 0.5 + bl * 0.36, Math.sin(a) * bl * 0.3,
      Math.sin(a) * lean, 0, -Math.cos(a) * lean), PAL.bareBranch, 0.14, rng));
    // a twig cluster at the end, so the crown reads as mass at distance
    parts.push(tint(place(ico(bl * 0.3, 0), Math.cos(a) * bl * 0.62, h * 0.5 + bl * 0.66, Math.sin(a) * bl * 0.62),
      0x4a4348, 0.16, rng));
  }
  return merge(parts, 'bare');
}

// a cheap 1-D wobble for the river's width
function fbm2(x) { return 0.5 + 0.5 * Math.sin(x * 0.031) * Math.cos(x * 0.0117 + 1.3); }

export function buildNature(taken = [], seed = 9090) {
  const rng = makeRng(seed);
  const solid = [], foliage = [];
  const blocked = (x, z, r) => taken.some(t => {
    const dx = x - t[0], dz = z - t[1];
    return dx * dx + dz * dz < (r + t[2] * 0.75) * (r + t[2] * 0.75);
  });
  const nearTrack = (z) => z > WORLD.track2Z - 12 && z < WORLD.platZ1 + 4;

  // woods climbing the hills behind the town: this is the back wall of every shot,
  // so it is the densest planting in the scene and runs all the way to the horizon
  for (let i = 0; i < 900; i++) {
    const x = range(rng, -250, 250);
    const z = range(rng, 96, 250);
    if (blocked(x, z, 5)) continue;
    const y = heightAt(x, z);
    const dens = Math.min(1, Math.max(0, (z - 100) / 95));
    if (!chance(rng, 0.2 + dens * 0.78)) continue;
    const s = range(rng, 0.7, 1.3);
    if (chance(rng, 0.82)) solid.push(place(pine(rng, s), x, y, z, 0, rng() * 6.28, 0));
    else solid.push(place(bareTree(rng, s), x, y, z, 0, rng() * 6.28, 0));
  }
  // the near foreground, across the tracks from the station: scattered and open,
  // because it sits under the focus band and must not become a wall
  for (let i = 0; i < 260; i++) {
    const x = range(rng, -230, 230);
    const z = range(rng, -230, -18);
    if (Math.abs(z - riverZ(x)) < 11) continue;
    if (nearTrack(z)) continue;
    const y = heightAt(x, z);
    const open = Math.min(1, Math.max(0, (-z - 24) / 70));
    if (!chance(rng, 0.18 + open * 0.55)) continue;
    const s = range(rng, 0.6, 1.2);
    if (chance(rng, 0.6)) solid.push(place(pine(rng, s), x, y, z, 0, rng() * 6.28, 0));
    else solid.push(place(bareTree(rng, s), x, y, z, 0, rng() * 6.28, 0));
  }
  // garden trees among the houses
  for (let i = 0; i < 170; i++) {
    const x = range(rng, -140, 140);
    const z = range(rng, 26, 128);
    if (blocked(x, z, 4.5)) continue;
    const y = heightAt(x, z);
    const s = range(rng, 0.55, 1.0);
    if (chance(rng, 0.4)) solid.push(place(pine(rng, s * 0.85), x, y, z, 0, rng() * 6.28, 0));
    else solid.push(place(bareTree(rng, s), x, y, z, 0, rng() * 6.28, 0));
  }
  // street trees along the main roads, bare and pruned
  for (let i = 0; i < 46; i++) {
    const t = rng();
    const x = range(rng, -60, 70), z = 24 + t * 30;
    if (blocked(x, z, 4)) continue;
    solid.push(place(bareTree(rng, range(rng, 0.55, 0.8)), x, heightAt(x, z), z, 0, rng() * 6.28, 0));
  }
  // hedges and garden walls
  for (let i = 0; i < 120; i++) {
    const x = range(rng, -110, 110), z = range(rng, 26, 120);
    if (blocked(x, z, 2)) continue;
    const len = range(rng, 3, 9), a = chance(rng, 0.5) ? 0 : Math.PI / 2;
    const g = tint(place(box(len, range(rng, 0.9, 1.5), 0.8), x, heightAt(x, z) + 0.6, z, 0, a + range(rng, -0.2, 0.2)), PAL.hedge, 0.12, rng);
    faceJitter(g, 0.1, rng);
    solid.push(g);
    solid.push(tint(place(box(len * 0.98, 0.14, 0.84), x, heightAt(x, z) + 1.3, z, 0, a), PAL.roofSnow, 0.07, rng));
  }
  // snow drifts and rocks, so the ground is not a bare sheet
  for (let i = 0; i < 300; i++) {
    const x = range(rng, -200, 200), z = range(rng, -200, 200);
    if (nearTrack(z) && Math.abs(x) < 70) continue;
    if (blocked(x, z, 2)) continue;
    const y = heightAt(x, z);
    const r = range(rng, 0.7, 2.6);
    const g = lump(r, range(rng, 0.3, 0.9), irange(rng, 5, 7), rng, 0.45);
    solid.push(tint(place(g, x, y + 0.1, z, 0, rng() * 6.28), chance(rng, 0.78) ? PAL.roofSnow : PAL.gravel, 0.1, rng));
  }
  // haystacks, wrapped and snow-topped
  for (let i = 0; i < 18; i++) {
    const x = range(rng, -170, 170), z = chance(rng, 0.5) ? range(rng, 60, 130) : range(rng, -150, -30);
    if (blocked(x, z, 4)) continue;
    const y = heightAt(x, z);
    for (let k = 0; k < irange(rng, 1, 3); k++) {
      const r = range(rng, 0.9, 1.3);
      solid.push(tint(place(cyl(r, r, r * 1.5, 9), x + k * r * 2.3, y + r * 0.75, z, 0, 0, Math.PI / 2), 0x6f6450, 0.1, rng));
      solid.push(tint(place(cyl(r * 0.6, r * 0.6, r * 1.52, 9), x + k * r * 2.3, y + r * 1.25, z, 0, 0, Math.PI / 2), PAL.roofSnow, 0.07, rng));
    }
  }
  // The frozen river: one continuous ribbon sunk into its channel, its surface cut into
  // quantised plates the way a diorama would cut it, with snow drifted along both banks.
  {
    const STEP = 7;
    const ICE = [0x3f5f7e, PAL.ice, 0x6d8aa4, 0x8aa6bd];
    for (let x = -236; x < 236; x += STEP) {
      const z0 = riverZ(x), z1 = riverZ(x + STEP);
      const halfA = 6.5 + fbm2(x) * 3.4, halfB = 6.5 + fbm2(x + STEP) * 3.4;
      const yA = heightAt(x, z0) - 1.05, yB = heightAt(x + STEP, z1) - 1.05;
      const plate = ICE[(Math.abs(Math.round(x / STEP)) % ICE.length)];
      const lift = ((Math.abs(Math.round(x / STEP)) % 3) - 1) * 0.07;
      const g = new BufferGeometry();
      const v = [
        x, yA + lift, z0 - halfA, x + STEP, yB + lift, z1 - halfB, x + STEP, yB + lift, z1 + halfB,
        x, yA + lift, z0 - halfA, x + STEP, yB + lift, z1 + halfB, x, yA + lift, z0 + halfA,
      ];
      g.setAttribute('position', new Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      solid.push(tint(g, plate, 0.07, rng));
      // banks: snow pushed up on both sides
      for (const sgn of [-1, 1]) {
        const b = new BufferGeometry();
        const oA = halfA, oB = halfB;
        const bv = [
          x, yA + lift, z0 + sgn * oA, x + STEP, yB + lift, z1 + sgn * oB, x + STEP, heightAt(x + STEP, z1 + sgn * (oB + 3)) + 0.1, z1 + sgn * (oB + 3),
          x, yA + lift, z0 + sgn * oA, x + STEP, heightAt(x + STEP, z1 + sgn * (oB + 3)) + 0.1, z1 + sgn * (oB + 3), x, heightAt(x, z0 + sgn * (oA + 3)) + 0.1, z0 + sgn * (oA + 3),
        ];
        b.setAttribute('position', new Float32BufferAttribute(bv, 3));
        b.computeVertexNormals();
        solid.push(tint(b, PAL.roofSnow, 0.06, rng));
      }
      // a reed clump or a rock on the bank now and then
      if (chance(rng, 0.3)) {
        const sgn = chance(rng, 0.5) ? 1 : -1;
        const bz = z0 + sgn * (halfA + range(rng, 1.5, 4));
        solid.push(tint(place(lump(range(rng, 0.6, 1.5), range(rng, 0.4, 1.0), 6, rng, 0.5), x, heightAt(x, bz), bz), chance(rng, 0.5) ? PAL.gravel : PAL.roofSnow, 0.12, rng));
      }
    }
  }

  // Field boundaries. Open snow with nothing on it reads as a blank sheet from a bird-eye
  // camera; real winter country is cut into fields by hedges, walls and tracks, and that
  // pattern is what gives the ground scale and direction.
  {
    const CELL = 34;
    const edge = (x0, z0, x1, z1, kind) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ang = -Math.atan2(z1 - z0, x1 - x0);   // a box is long in X; align it to the edge
      const n = Math.max(2, Math.round(len / 2.75));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = x0 + (x1 - x0) * t + (rng() - 0.5) * 0.4;
        const pz = z0 + (z1 - z0) * t + (rng() - 0.5) * 0.4;
        if (pz > -14 && pz < 24) continue;                // never inside the rail corridor
        if (blocked(px, pz, 2)) continue;
        const y = heightAt(px, pz);
        if (kind === 0) {
          // snow-topped hedge
          const h = range(rng, 0.8, 1.45);
          solid.push(tint(place(box(3.0, h, 0.95), px, y + h / 2, pz, 0, ang), PAL.hedge, 0.14, rng));
          solid.push(tint(place(box(2.95, 0.17, 1.08), px, y + h, pz, 0, ang), PAL.roofSnow, 0.07, rng));
        } else if (kind === 1) {
          // dry stone wall
          solid.push(tint(place(box(2.95, 0.58, 0.46), px, y + 0.29, pz, 0, ang), 0x6f6e68, 0.16, rng));
          solid.push(tint(place(box(2.9, 0.12, 0.56), px, y + 0.62, pz, 0, ang), PAL.roofSnow, 0.07, rng));
        } else {
          // a line of fence posts with the odd bare tree
          if (i % 2) solid.push(tint(place(box(0.12, 1.05, 0.12), px, y + 0.52, pz), PAL.timber, 0.16, rng));
          if (i % 9 === 4) solid.push(place(bareTree(rng, range(rng, 0.45, 0.8)), px, y, pz, 0, rng() * 6.28, 0));
        }
      }
    };
    for (let gx = -6; gx <= 6; gx++) {
      for (let gz = -7; gz <= 6; gz++) {
        const x0 = gx * CELL + (rng() - 0.5) * 9, z0 = gz * CELL + (rng() - 0.5) * 9;
        const x1 = (gx + 1) * CELL + (rng() - 0.5) * 9, z1 = (gz + 1) * CELL + (rng() - 0.5) * 9;
        if (Math.hypot((x0 + x1) / 2, (z0 + z1) / 2 - 40) > 215) continue;
        const kind = (Math.abs(gx * 7 + gz * 3)) % 3;
        if (chance(rng, 0.76)) edge(x0, z0, x1, z0, kind);
        if (chance(rng, 0.76)) edge(x0, z0, x0, z1, (kind + 1) % 3);
      }
    }
    // a few field shelters and animal sheds dotted about
    for (let i = 0; i < 20; i++) {
      const x = range(rng, -190, 190);
      const z = chance(rng, 0.5) ? range(rng, -190, -26) : range(rng, 120, 200);
      if (blocked(x, z, 6)) continue;
      const y = heightAt(x, z);
      const w = range(rng, 3.4, 6), d = range(rng, 3, 5), h = range(rng, 2.2, 3.2);
      solid.push(tint(place(box(w, h, d), x, y + h / 2, z, 0, rng() * 6.28), PAL.timber, 0.1, rng));
      solid.push(tint(place(gable(w + 0.5, 1.5, d + 0.5, 0.3), x, y + h, z, 0, rng() * 6.28), PAL.roofSnow, 0.06, rng));
    }
  }

  return { solid: merge(solid, 'nature'), foliage: merge(foliage, 'foliage') };
}
