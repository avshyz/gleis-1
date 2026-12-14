// Track, Gleis 1, the Bahnhof, canopy, lamps, signals, water tower, footbridge.
import { PAL, pick } from './palette.js';
import { tint, faceJitter, gradeY, place, box, cyl, cone, sph, ico, lump, gable, hip, merge } from './lowpoly.js';
import { makeRng, range, irange, chance } from './rng.js';
import { WORLD, heightAt, CROSSING } from './terrain.js';

const W = WORLD;
const TRACK_LEN = 460;

// Two continuous rails are the first thing the eye looks for on a track, and a run of
// evenly spaced bars without them is the loudest "generated" signal in the frame. The
// rails are built in segments so the chair/baseplate detail and the slight colour drift
// along the run survive at close range.
function railPair(parts, z, x0, x1, rng) {
  const g2 = W.gauge / 2;
  const SEG = 18;
  for (const s of [-1, 1]) {
    for (let x = x0; x < x1; x += SEG) {
      const len = Math.min(SEG, x1 - x) - 0.06;      // a hairline gap at each joint
      const cx = x + len / 2;
      // foot
      parts.push(tint(place(box(len, 0.035, 0.17), cx, W.sleeperH + 0.015, z + s * g2), 0x5d5a55, 0.07, rng));
      // web
      parts.push(tint(place(box(len, 0.11, 0.05), cx, W.sleeperH + 0.085, z + s * g2), 0x6b6b68, 0.06, rng));
      // head: the bright steel line, polished by wheels
      parts.push(tint(place(box(len, 0.05, 0.115), cx, W.railTop - 0.012, z + s * g2), 0xb9c6d6, 0.035, rng));
    }
  }
}

export function buildTrack() {
  const rng = makeRng(8811);
  const solid = [], glow = [], metal = [];
  const x0 = -TRACK_LEN / 2, x1 = TRACK_LEN / 2;

  for (const z of [W.trackZ, W.track2Z]) {
    // ballast shoulder, with drifted snow lying on it
    const bg = tint(place(box(x1 - x0, 0.5, 4.6), 0, -0.2, z), PAL.gravel, 0.14, rng);
    faceJitter(bg, 0.12, rng);
    solid.push(bg);
    // Drifted snow on the ballast shoulder, built as a low wedge rather than a flat plate:
    // a zero-thickness quad lying on the ground reads as a shadow with nothing above it.
    for (let x = x0; x < x1; x += range(rng, 5, 12)) {
      if (!chance(rng, 0.5)) continue;
      const w2 = range(rng, 2.0, 4.5), sgn = rng() < 0.5 ? -1 : 1;
      solid.push(tint(place(lump(range(rng, 0.5, 0.95), range(rng, 0.14, 0.26), 6, rng, 0.5), x, 0.02, z + sgn * range(rng, 1.8, 2.2), 0, rng() * 3, 0, w2 / 1.4, 1, 1), 0xb3c0d0, 0.12, rng));
    }
    // Sleepers sunk into the ballast with only their tops showing, spacing that wanders,
    // and a drift of snow over every third or fourth one.
    let x = x0;
    while (x < x1) {
      const jz = (rng() - 0.5) * 0.07;
      const show = range(rng, 0.085, 0.13);
      solid.push(tint(place(box(range(rng, 0.26, 0.31), 0.3, range(rng, 2.42, 2.56)), x, show - 0.15, z + jz, 0, range(rng, -0.012, 0.012)), PAL.sleeper, 0.2, rng));

      x += range(rng, 0.62, 0.78);
    }
    railPair(solid, z, x0, x1, rng);
  }

  // the four-foot and the six-foot: snow lying between and beside the rails
  solid.push(tint(place(box(x1 - x0, 0.09, 2.3), 0, 0.055, (W.trackZ + W.track2Z) / 2), PAL.snowShade, 0.1, rng));
  for (const z of [W.trackZ, W.track2Z])
    solid.push(tint(place(box(x1 - x0, 0.055, 1.05), 0, 0.085, z), 0x7d8694, 0.12, rng));

  return { solid: merge(solid, 'track'), glow: merge(glow, 'track-glow'), metal: merge(metal, 'track-metal') };
}

export function buildPlatform() {
  const rng = makeRng(4711);
  const solid = [], glow = [], metal = [];
  const px0 = W.platX0, px1 = W.platX1, len = px1 - px0, cx = (px0 + px1) / 2;
  const pz0 = W.platZ0, pz1 = W.platZ1, wdt = pz1 - pz0, cz = (pz0 + pz1) / 2;

  // slab
  const slab = tint(place(box(len, W.platTop, wdt), cx, W.platTop / 2, cz), PAL.platform, 0.05, rng);
  gradeY(slab, 0, W.platTop, 0.7, 1.0);
  solid.push(slab);
  // swept, slightly snowy surface
  solid.push(tint(place(box(len, 0.06, wdt - 0.9), cx, W.platTop + 0.02, cz + 0.4), 0x8e877c, 0.07, rng));
  // the white safety strip along the edge
  solid.push(tint(place(box(len, 0.07, 0.7), cx, W.platTop + 0.035, pz0 + 0.4), PAL.platformEdge, 0.05, rng));
  // ramps at both ends
  for (const [sx, dir] of [[px0, -1], [px1, 1]]) {
    const rl = 7;
    const g = box(rl, W.platTop, wdt);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const isOuter = Math.sign(pos.getX(i)) === dir;
      if (isOuter && pos.getY(i) > 0) pos.setY(i, -W.platTop / 2);
    }
    g.computeVertexNormals();
    solid.push(tint(place(g, sx + dir * rl / 2, W.platTop / 2, cz), PAL.platform, 0.06, rng));
  }

  // Lamp posts stand on the open strip at the platform edge, not under the canopy:
  // from a bird-eye camera anything under that roof is simply gone, and these lanterns
  // are the only warm light in the frame.
  const lamps = [];
  for (let x = px0 + 6; x <= px1 - 4; x += 9.5) {
    const lz = pz0 + 1.15;
    const baseY = W.platTop;
    solid.push(tint(place(cyl(0.11, 0.16, 4.3, 6), x, baseY + 2.15, lz), PAL.locoBlack, 0.1, rng));
    solid.push(tint(place(cyl(0.34, 0.42, 0.3, 8), x, baseY + 0.15, lz), PAL.locoBlack, 0.1, rng));
    // swan-neck bracket curving out over the platform edge
    for (let k = 0; k < 4; k++) {
      const a = (k / 3) * Math.PI * 0.5;
      solid.push(tint(place(box(0.1, 0.1, 0.42), x, baseY + 4.28 + Math.sin(a) * 0.2, lz + 0.18 + k * 0.33, 0, 0, 0), PAL.locoBlack, 0.1, rng));
    }
    metal.push(tint(place(cone(0.4, 0.34, 7), x, baseY + 4.46, lz + 1.5), PAL.brass, 0.07, rng));
    glow.push(tint(place(cyl(0.3, 0.19, 0.56, 7), x, baseY + 4.0, lz + 1.5), PAL.lampWarm, 0.05, rng));
    lamps.push([x, baseY + 4.0, lz + 1.5]);
  }

  // benches
  for (let x = px0 + 13; x <= px1 - 9; x += 19) {
    const bz = pz1 - 2.6;
    for (let i = 0; i < 2; i++) {
      solid.push(tint(place(box(0.14, 0.42, 0.5), x - 0.8 + i * 1.6, W.platTop + 0.21, bz), PAL.locoBlack, 0.1, rng));
    }
    solid.push(tint(place(box(2.2, 0.1, 0.55), x, W.platTop + 0.44, bz), PAL.timber, 0.12, rng));
    solid.push(tint(place(box(2.2, 0.42, 0.1), x, W.platTop + 0.66, bz + 0.24), PAL.timber, 0.12, rng));
  }

  // luggage: trolleys, trunks, milk churns
  for (let i = 0; i < 9; i++) {
    const x = range(rng, px0 + 6, px1 - 6), z = range(rng, pz0 + 1.6, pz1 - 1.2);
    if (chance(rng, 0.45)) {
      solid.push(tint(place(box(1.9, 0.14, 1.0), x, W.platTop + 0.46, z), PAL.timber, 0.12, rng));
      for (const s of [-0.8, 0.8]) for (const t of [-0.4, 0.4])
        metal.push(tint(place(cyl(0.2, 0.2, 0.1, 8), x + s, W.platTop + 0.2, z + t, 0, 0, Math.PI / 2), PAL.locoBlack, 0.1, rng));
      solid.push(tint(place(box(0.9, 0.6, 0.7), x + range(rng, -0.4, 0.4), W.platTop + 0.83, z), pick(PAL.plaster, rng), 0.1, rng));
    } else {
      const n = irange(rng, 1, 3);
      for (let k = 0; k < n; k++)
        metal.push(tint(place(cyl(0.23, 0.3, 0.72, 8), x + k * 0.62, W.platTop + 0.36, z), 0x8b949f, 0.1, rng));
    }
  }

  // The platform has been stood on. Trodden, scuffed patches where the knots of people
  // wait, and bags that have been PUT DOWN, which is what standing for an hour looks like.
  for (let i = 0; i < 46; i++) {
    const tx = range(rng, px0 + 5, px1 - 5);
    const tz = pz0 + 0.8 + Math.pow(rng(), 1.5) * (pz1 - pz0 - 2.4);
    solid.push(tint(place(box(range(rng, 1.4, 3.6), 0.02, range(rng, 0.9, 2.2)), tx, W.platTop + 0.07, tz, 0, range(rng, -0.4, 0.4)), 0x7d766c, 0.1, rng));
  }
  for (let i = 0; i < 22; i++) {
    const bx2 = range(rng, px0 + 7, px1 - 7);
    const bz2 = pz0 + 1.0 + Math.pow(rng(), 1.7) * (pz1 - pz0 - 3.0);
    if (chance(rng, 0.55)) {
      solid.push(tint(place(box(range(rng, 0.42, 0.62), range(rng, 0.26, 0.4), range(rng, 0.2, 0.3)), bx2, W.platTop + 0.17, bz2, 0, rng() * 3), pick([0x4a3a2e, 0x5c4636, 0x3a3f4a, 0x6b5a3c], rng), 0.16, rng));
    } else {
      solid.push(tint(place(sph(range(rng, 0.2, 0.3), 7, 5), bx2, W.platTop + 0.2, bz2), pick([0x6a5f4e, 0x55504a, 0x4a4a52], rng), 0.18, rng));
    }
  }

  // a stack of mail sacks and a hand barrow mid-platform
  for (let i = 0; i < 7; i++) {
    const mx = -22 + i * 1.3 + range(rng, -0.4, 0.4);
    solid.push(tint(place(sph(range(rng, 0.34, 0.5), 7, 5), mx, W.platTop + 0.36, pz1 - 3.4 + range(rng, -0.5, 0.5)), 0x6a5f4e, 0.14, rng));
  }
  solid.push(tint(place(box(2.4, 0.12, 1.1), 8, W.platTop + 0.52, pz1 - 3.0), PAL.timber, 0.1, rng));
  solid.push(tint(place(box(0.1, 0.9, 0.1), 9.1, W.platTop + 0.95, pz1 - 3.0, 0, 0, 0.5), PAL.timber, 0.1, rng));
  for (const o of [-0.42, 0.42])
    metal.push(tint(place(cyl(0.26, 0.26, 0.09, 9), 6.9, W.platTop + 0.26, pz1 - 3.0 + o, 0, 0, Math.PI / 2), 0x4a4f59, 0.1, rng));

  // Gleis number board on a post, and a clock
  solid.push(tint(place(cyl(0.08, 0.08, 3.1, 5), px1 - 16, W.platTop + 1.55, pz1 - 1.1), PAL.locoBlack, 0.1, rng));
  glow.push(tint(place(box(0.08, 0.72, 1.5), px1 - 16, W.platTop + 2.9, pz1 - 1.1), 0xe8eef7, 0.04, rng));
  // a "1" on the board, so the platform number exists in the world and not only in the HTML
  for (const [dy, dz, hh, ww] of [[0.0, 0.0, 0.46, 0.07], [0.17, -0.1, 0.16, 0.07], [-0.26, 0.0, 0.07, 0.3]])
    solid.push(tint(place(box(0.05, hh, ww), px1 - 16.06, W.platTop + 2.9 + dy, pz1 - 1.1 + dz, 0, 0, dz ? 0.6 : 0), 0x1b2029, 0.05, rng));
  solid.push(tint(place(cyl(0.1, 0.1, 3.6, 5), -6, W.platTop + 1.8, pz1 - 1.1), PAL.locoBlack, 0.1, rng));
  for (const s of [-1, 1])
    glow.push(tint(place(cyl(0.62, 0.62, 0.1, 12), -6, W.platTop + 3.8, pz1 - 1.1 + s * 0.12, Math.PI / 2, 0, 0), 0xf2e8d2, 0.03, rng));

  // ---- 22 December on the platform -------------------------------------------------
  // It is two days before Christmas, the platform is the subject of the whole picture, and
  // it was a grey slab with lamps on it. Everything here exists to give the frame colour
  // and to make the place look like somewhere people actually stand and wait.

  // A Christmas tree at the station end, strung with coloured bulbs
  {
    const tx = -26, tz = pz1 - 2.2, ty = W.platTop;
    solid.push(tint(place(cyl(0.3, 0.42, 0.5, 8), tx, ty + 0.25, tz), 0x4a3a2c, 0.1, rng));
    const th = 5.4;
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      const r2 = 1.75 * (1 - t * 0.76);
      solid.push(tint(place(cone(r2, th * 0.3, 7), tx, ty + 0.5 + t * th * 0.74 + th * 0.12, tz, 0, rng() * 6), i > 2 ? 0x2a6b46 : 0x1d5536, 0.1, rng));
    }
    glow.push(tint(place(ico(0.26, 0), tx, ty + 0.5 + th * 0.93, tz), PAL.xmasGold, 0.05, rng));
    const BULB = [PAL.bulbWarm, PAL.bulbRed, PAL.bulbGreen, PAL.bulbBlue, PAL.xmasGold];
    for (let i = 0; i < 54; i++) {
      const t = Math.pow(rng(), 0.7);
      const r2 = 1.72 * (1 - t * 0.78) + 0.12;
      const a = rng() * Math.PI * 2;
      glow.push(tint(place(ico(range(rng, 0.075, 0.115), 0), tx + Math.cos(a) * r2, ty + 0.6 + t * th * 0.86, tz + Math.sin(a) * r2), BULB[(i * 3) % BULB.length], 0.08, rng));
    }
  }

  // A Glühwein stand, because a December platform at 07:36 has one and because it is the
  // warmest, reddest thing in the frame
  {
    const kx = 18, kz = pz1 - 2.6, ky = W.platTop;
    solid.push(gradeY(tint(place(box(4.2, 2.3, 2.2), kx, ky + 1.15, kz), 0x8a5a3c, 0.06, rng), ky, ky + 2.3, 0.78, 1.08));
    solid.push(tint(place(box(4.6, 0.16, 2.5), kx, ky + 2.35, kz), 0x4a3528, 0.08, rng));
    // striped awning over the counter
    for (let i = 0; i < 7; i++)
      solid.push(tint(place(box(0.62, 0.1, 1.5), kx - 1.86 + i * 0.62, ky + 2.5, kz - 1.5, -0.3), i % 2 ? PAL.awning : 0xf0e6d4, 0.05, rng));
    glow.push(tint(place(box(3.4, 1.0, 0.1), kx, ky + 1.5, kz - 1.12), 0xffc078, 0.08, rng));
    solid.push(tint(place(box(4.0, 0.12, 0.7), kx, ky + 1.0, kz - 1.45), 0x6a4733, 0.08, rng));
    // bulbs along the awning edge
    for (let i = 0; i < 9; i++)
      glow.push(tint(place(ico(0.085, 0), kx - 1.9 + i * 0.48, ky + 2.42, kz - 2.08), i % 2 ? PAL.bulbWarm : PAL.bulbRed, 0.06, rng));
    // mugs and a steaming urn
    for (let i = 0; i < 6; i++)
      solid.push(tint(place(cyl(0.085, 0.085, 0.13, 7), kx - 1.4 + i * 0.4, ky + 1.1, kz - 1.5), 0xe8e2d4, 0.1, rng));
    metal.push(tint(place(cyl(0.3, 0.32, 0.56, 9), kx + 1.5, ky + 1.3, kz - 1.3), 0xb9a06a, 0.07, rng));
  }

  // Garlands of bulbs strung between the lamp posts, the length of the platform
  {
    const BULB = [PAL.bulbWarm, PAL.bulbRed, PAL.bulbGreen, PAL.bulbWarm, PAL.xmasGold, PAL.bulbBlue];
    for (let x = px0 + 6; x < px1 - 10; x += 9.5) {
      const z = pz0 + 1.15;
      const y0 = W.platTop + 4.0;
      const sagAt = (t) => Math.sin(t * Math.PI) * 0.85;
      // the cord first, in short straight pieces following the catenary
      for (let i = 0; i < 14; i++) {
        const t0 = i / 14, t1 = (i + 1) / 14;
        const ax = x + t0 * 9.5, ay = y0 - sagAt(t0);
        const bx4 = x + t1 * 9.5, by4 = y0 - sagAt(t1);
        const len = Math.hypot(bx4 - ax, by4 - ay);
        solid.push(tint(place(box(len, 0.035, 0.035), (ax + bx4) / 2, (ay + by4) / 2, z, 0, 0, Math.atan2(by4 - ay, bx4 - ax)), 0x2a2620, 0.1, rng));
      }
      for (let i = 1; i < 11; i++) {
        const t = i / 11;
        glow.push(tint(place(ico(range(rng, 0.075, 0.1), 0), x + t * 9.5, y0 - sagAt(t) - 0.09, z), BULB[(i + (x | 0)) % BULB.length], 0.07, rng));
      }
    }
  }

  // A departure board and a timetable case, lit
  {
    const bx3 = -30, bz3 = pz1 - 1.3, by = W.platTop;
    solid.push(tint(place(cyl(0.1, 0.1, 3.0, 6), bx3, by + 1.5, bz3), 0x2a2d35, 0.1, rng));
    solid.push(tint(place(box(2.6, 1.5, 0.14), bx3, by + 3.0, bz3), 0x1d2129, 0.07, rng));
    for (let r2 = 0; r2 < 4; r2++)
      glow.push(tint(place(box(2.2, 0.17, 0.08), bx3, by + 3.5 - r2 * 0.33, bz3 - 0.08), r2 === 0 ? PAL.bulbWarm : 0xbfcad8, 0.1, rng));
  }

  // A flower and newspaper stall near the booking hall
  {
    const sx = -24, sz = pz1 - 2.6, sy = W.platTop;
    solid.push(tint(place(box(2.6, 1.0, 1.5), sx, sy + 0.5, sz), 0x5a4636, 0.07, rng));
    for (let i = 0; i < 16; i++) {
      const fx = sx + range(rng, -1.1, 1.1), fz = sz + range(rng, -0.55, 0.55);
      solid.push(tint(place(cyl(0.14, 0.16, 0.3, 7), fx, sy + 1.15, fz), 0x3f6b48, 0.1, rng));
      glow.push(tint(place(ico(range(rng, 0.1, 0.15), 0), fx, sy + 1.4, fz), pick([0xe8463c, 0xf0c441, 0xe8e2d4, 0xd4556a], rng), 0.1, rng));
    }
    for (let i = 0; i < 5; i++)
      solid.push(tint(place(box(0.42, 0.06, 0.3), sx + 1.6, sy + 1.03 + i * 0.07, sz + range(rng, -0.4, 0.4), 0, range(rng, -0.3, 0.3)), 0xd8d2c2, 0.08, rng));
  }

  return { solid: merge(solid, 'plat'), glow: merge(glow, 'plat-glow'), metal: merge(metal, 'plat-metal'), lamps };
}

export function buildStationBuilding() {
  const rng = makeRng(2211);
  const solid = [], glow = [], metal = [], glassPanes = [];
  const bx = -4, bz = W.platZ1 + 7.5;     // centre of the Bahnhof
  const w = 34, d = 13, h = 9.2;
  const y = 0;

  const body = gradeY(tint(place(box(w, h, d), bx, y + h / 2, bz), PAL.stationWall, 0.04, rng), 0, h, 0.8, 1.06);
  faceJitter(body, 0.035, rng);
  solid.push(body);
  solid.push(tint(place(box(w + 0.4, 0.7, d + 0.4), bx, y + 0.35, bz), PAL.gravel, 0.1, rng));
  // taller centre block with a clock gable
  solid.push(gradeY(tint(place(box(11, h + 3.4, d + 1.2), bx, y + (h + 3.4) / 2, bz), PAL.stationWall, 0.04, rng), 0, h + 3.4, 0.8, 1.06));
  solid.push(tint(place(hip(w + 1.4, 3.6, d + 1.4, 0.6, 0.6), bx, y + h, bz), PAL.stationRoof, 0.06, rng));
  solid.push(tint(place(hip(w + 1.4, 3.7, d + 1.4, 0.6, 0.18), bx, y + h + 0.12, bz), PAL.roofSnow, 0.04, rng));
  solid.push(tint(place(hip(12.4, 3.2, d + 2.6, 0.5, 0.6), bx, y + h + 3.4, bz), PAL.stationRoof, 0.06, rng));
  solid.push(tint(place(hip(12.4, 3.3, d + 2.6, 0.5, 0.18), bx, y + h + 3.52, bz), PAL.roofSnow, 0.04, rng));
  // clock in the centre gable
  for (const s of [-1, 1]) {
    solid.push(tint(place(cyl(1.02, 1.02, 0.1, 16), bx, y + h + 1.2, bz + s * (d / 2 + 0.66), Math.PI / 2, 0, 0), 0x2b2f38, 0.04, rng));
    glow.push(tint(place(cyl(0.88, 0.88, 0.12, 16), bx, y + h + 1.2, bz + s * (d / 2 + 0.72), Math.PI / 2, 0, 0), 0xa8977a, 0.03, rng));
    // Hands set to 07:36, which is the moment the whole page counts down to. A clock in
    // frame that reads some other time is the one detail a viewer will actually check.
    // Minute hand: 36/60 of a turn. Hour hand: (7 + 36/60)/12 of a turn.
    const dial = { x: bx, y: y + h + 1.2, z: bz + s * (d / 2 + 0.78) };
    const hand = (lenH, frac, w2, col) => {
      const a = frac * Math.PI * 2;              // 0 = twelve o'clock, clockwise
      const g = box(w2, lenH, 0.05);
      g.translate(0, lenH / 2, 0);               // pivot at the centre of the dial
      g.rotateZ(-a);
      return tint(place(g, dial.x, dial.y, dial.z), col, 0.05, rng);
    };
    solid.push(hand(0.64, 36 / 60, 0.055, 0x20242c));
    solid.push(hand(0.42, (7 + 36 / 60) / 12, 0.075, 0x20242c));
    solid.push(tint(place(cyl(0.055, 0.055, 0.07, 8), dial.x, dial.y, dial.z + 0.02, Math.PI / 2), 0x20242c, 0.05, rng));
    // four tick marks, so it reads as a dial
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const r2 = 0.74, len2 = k % 3 === 0 ? 0.13 : 0.075;
      const g = box(k % 3 === 0 ? 0.06 : 0.035, len2, 0.04);
      g.translate(0, r2 - len2 / 2, 0);
      g.rotateZ(-a);
      solid.push(tint(place(g, dial.x, dial.y, dial.z + 0.005), 0x3a3f49, 0.06, rng));
    }
  }
  // ridge, roof lights and chimneys: a bird-eye camera sees mostly roof, so the roof
  // cannot be one unbroken plane
  solid.push(tint(place(box(w - 10, 0.3, 0.5), bx, y + h + 3.52, bz), 0x454d5c, 0.07, rng));
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const rx = bx - 13 + i * 9 + (i > 1 ? 10 : 0);
      if (Math.abs(rx - bx) < 7) continue;
      glow.push(tint(place(box(2.0, 0.1, 1.5), rx, y + h + 1.5, bz + sgn * 3.6), 0xcf9a5e, 0.1, rng));
      solid.push(tint(place(box(2.2, 0.16, 1.7), rx, y + h + 1.42, bz + sgn * 3.6), 0x3a4150, 0.08, rng));
    }
  }
  for (const cx of [bx - 14, bx - 6, bx + 7, bx + 14]) {
    solid.push(tint(place(box(1.1, 3.6, 1.1), cx, y + h + 1.5, bz + range(rng, -2, 2)), PAL.brick, 0.1, rng));
    solid.push(tint(place(box(1.3, 0.24, 1.3), cx, y + h + 3.4, bz), 0x3c3a3c, 0.1, rng));
  }

  // arched windows and doors, platform side and street side
  for (let i = 0; i < 9; i++) {
    const wx = bx - w / 2 + 2.6 + i * (w - 5.2) / 8;
    if (Math.abs(wx - bx) < 5.4) continue;
    for (const s of [-1, 1]) {
      const lit = chance(rng, 0.78);
      (lit ? glow : solid).push(tint(place(box(1.3, 2.1, 0.14), wx, y + 2.4, bz + s * (d / 2 + 0.04)), lit ? 0xeeb472 : PAL.windowDark, 0.12, rng));
      (lit ? glow : solid).push(tint(place(cyl(0.65, 0.65, 0.14, 10), wx, y + 3.6, bz + s * (d / 2 + 0.04), Math.PI / 2, 0, 0), lit ? 0xeeb472 : PAL.windowDark, 0.12, rng));
      const lit2 = chance(rng, 0.5);
      (lit2 ? glow : solid).push(tint(place(box(1.0, 1.15, 0.14), wx, y + 6.8, bz + s * (d / 2 + 0.04)), lit2 ? 0xeeb472 : PAL.windowDark, 0.14, rng));
    }
  }
  // the big booking-hall doorway, both sides, warm light spilling out
  for (const s of [-1, 1]) {
    glow.push(tint(place(box(3.4, 3.2, 0.16), bx, y + 1.75, bz + s * (d / 2 + 0.05)), 0xe8a765, 0.07, rng));
    solid.push(tint(place(box(5.6, 0.5, 1.8), bx, y + 4.8, bz + s * (d / 2 + 0.7)), PAL.stationRoof, 0.08, rng));
  }

  // platform canopy: iron columns carrying open lattice trusses, the signature
  // railway-station read. Ironwork takes the station maroon so it rhymes with the engine.
  const cz = (W.platZ0 + 3.3 + W.platZ1 + 0.4) / 2;
  const cx0 = -17, cx1 = -1;
  // the canopy stops short of the platform edge, so the queue and the doors stay
  // open to the camera from above
  const spanZ0 = W.platZ0 + 3.3, spanZ1 = W.platZ1 + 0.4;
  for (let x = cx0; x <= cx1; x += 7) {
    solid.push(tint(place(cyl(0.13, 0.2, 4.6, 8), x, W.platTop + 2.3, W.platZ0 + 4.4), PAL.canopyIron, 0.08, rng));
    // capital
    metal.push(tint(place(cyl(0.3, 0.19, 0.3, 8), x, W.platTop + 4.72, W.platZ0 + 4.4), PAL.brass, 0.08, rng));
    // a plain bracket plate each side of the column head, which reads from above as a
    // bracket rather than as a spider
    for (const dz of [-1, 1])
      solid.push(tint(place(box(0.08, 0.5, 1.0), x, W.platTop + 4.3, W.platZ0 + 4.4 + dz * 0.75, dz * 0.5, 0, 0), PAL.canopyIron, 0.1, rng));
    // truss: top chord, bottom chord, zig-zag web
    const trussY = W.platTop + 4.78, depth = 0.62, span = spanZ1 - spanZ0;
    solid.push(tint(place(box(0.14, 0.12, span), x, trussY + depth, (spanZ0 + spanZ1) / 2), PAL.canopyIron, 0.08, rng));
    solid.push(tint(place(box(0.13, 0.11, span), x, trussY, (spanZ0 + spanZ1) / 2), PAL.canopyIron, 0.08, rng));
    const bays = 7;
    for (let k = 0; k < bays; k++) {
      const z = spanZ0 + (span / bays) * (k + 0.5);
      const lean = (k % 2 ? 1 : -1) * Math.atan2(span / bays, depth);
      solid.push(tint(place(box(0.1, Math.hypot(depth, span / bays), 0.09), x, trussY + depth / 2, z, lean, 0, 0), PAL.canopyIron, 0.1, rng));
    }
  }
  // Glazed roof: panes between the trusses, with glazing bars and a snow ridge, so the
  // crowd underneath stays visible from above.
  {
    const W2 = cx1 - cx0 + 4, D2 = spanZ1 - spanZ0 + 0.8;
    for (let i = 0; i < 9; i++) {
      const zz = spanZ0 - 0.4 + (D2 / 9) * (i + 0.5);
      glassPanes.push(tint(place(box(W2 - 0.3, 0.04, D2 / 9 - 0.14), (cx0 + cx1) / 2, W.platTop + 5.5, zz), 0x9fbcd8, 0.05, rng));
      solid.push(tint(place(box(W2, 0.055, 0.055), (cx0 + cx1) / 2, W.platTop + 5.53, zz - D2 / 18), 0x9a6a56, 0.1, rng));
    }
    // purlins the other way, and a run of snow along the ridge
    for (let x = cx0 - 2; x <= cx1 + 2; x += 3.5)
      solid.push(tint(place(box(0.055, 0.055, D2), x, W.platTop + 5.53, cz), 0x9a6a56, 0.1, rng));
    solid.push(tint(place(box(W2, 0.1, 0.5), (cx0 + cx1) / 2, W.platTop + 5.58, spanZ1 + 0.1), PAL.roofSnow, 0.06, rng));
    solid.push(tint(place(box(W2, 0.09, 0.4), (cx0 + cx1) / 2, W.platTop + 5.57, spanZ0 - 0.2), PAL.roofSnow, 0.06, rng));
    for (let i = 0; i < 16; i++)
      solid.push(tint(place(box(range(rng, 0.5, 1.6), 0.045, range(rng, 0.25, 0.7)), range(rng, cx0 - 1, cx1 + 1), W.platTop + 5.57, range(rng, spanZ0, spanZ1)), 0x9fb2c8, 0.1, rng));
  }
  for (let x = cx0 + 2; x <= cx1 - 1; x += 4.6)
    glow.push(tint(place(box(2.9, 0.07, 0.26), x, W.platTop + 5.3, spanZ0 + 0.5), 0xcf9a62, 0.09, rng));
  // valance along the canopy edge, the little scalloped board
  solid.push(tint(place(box(cx1 - cx0 + 4, 0.44, 0.1), (cx0 + cx1) / 2, W.platTop + 5.3, spanZ0 - 0.3), PAL.canopyIron, 0.08, rng));
  for (let x = cx0 - 1.6; x <= cx1 + 1.6; x += 0.85)
    solid.push(tint(place(cyl(0.21, 0.21, 0.09, 7), x, W.platTop + 5.08, spanZ0 - 0.3, Math.PI / 2, 0, 0), PAL.canopyIron, 0.1, rng));
  // lamps hung under the canopy
  const lamps = [];
  for (let x = cx0 + 3.5; x <= cx1 - 3; x += 9) {
    solid.push(tint(place(cyl(0.05, 0.05, 0.55, 5), x, W.platTop + 4.5, cz - 0.6), PAL.canopyIron, 0.1, rng));
    metal.push(tint(place(cone(0.42, 0.3, 8), x, W.platTop + 4.3, cz - 0.6), PAL.brass, 0.06, rng));
    glow.push(tint(place(cyl(0.24, 0.34, 0.34, 7), x, W.platTop + 4.02, cz - 0.6), PAL.lampWarm, 0.05, rng));
    lamps.push([x, W.platTop + 4.02, cz - 0.6]);
  }

  return {
    solid: merge(solid, 'bhf'), glow: merge(glow, 'bhf-glow'), metal: merge(metal, 'bhf-metal'),
    glass: merge(glassPanes, 'bhf-glass'), lamps, bx, bz, w, d,
  };
}

export function buildRailFurniture() {
  const rng = makeRng(3131);
  const solid = [], glow = [], metal = [];

  // water tower: a steam-era signature
  {
    const x = 44, z = -26, y = heightAt(x, z);
    for (const [ox, oz] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]])
      solid.push(tint(place(box(0.55, 9, 0.55), x + ox, y + 4.5, z + oz), PAL.timber, 0.1, rng));
    for (let i = 1; i <= 2; i++)
      solid.push(tint(place(box(5.6, 0.22, 0.22), x, y + i * 3, z - 2.4), PAL.timber, 0.1, rng));
    solid.push(tint(place(cyl(3.3, 3.3, 4.4, 10), x, y + 11.2, z), PAL.brick, 0.07, rng));
    solid.push(tint(place(cone(3.6, 1.5, 10), x, y + 14.1, z), PAL.stationRoof, 0.06, rng));
    solid.push(tint(place(cone(3.7, 1.6, 10), x, y + 14.25, z), PAL.roofSnow, 0.04, rng));
    metal.push(tint(place(cyl(0.22, 0.22, 4.2, 6), x - 3.2, y + 8.6, z, 0, 0, 0.5), PAL.brass, 0.1, rng));
  }

  // semaphore signals, arms down at first
  const signals = [];
  for (const [x, z, dir] of [[-68, 4.6, 1], [52, -12.2, -1]]) {
    const y = 0;
    solid.push(tint(place(cyl(0.14, 0.2, 8.2, 6), x, y + 4.1, z), PAL.locoBlack, 0.1, rng));
    solid.push(tint(place(box(1.2, 1.2, 0.2), x, y + 0.6, z), PAL.locoBlack, 0.1, rng));
    signals.push({ x, y: y + 6.9, z, dir });
  }

  // footbridge over the tracks
  {
    const x = -40;
    const z0 = W.platZ1 + 1.5, z1 = W.track2Z - 6;
    const topY = 7.6;
    for (const zz of [z0, z1]) {
      for (const ox of [-1.6, 1.6]) {
        solid.push(tint(place(cyl(0.16, 0.22, topY, 6), x + ox, topY / 2, zz), PAL.locoBlack, 0.1, rng));
      }
      // stair
      const n = 11;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        solid.push(tint(place(box(3.4, 0.12, 0.5), x, 0.4 + t * (topY - 0.6), zz + (zz > 0 ? 1 : -1) * (0.6 + t * 4.4)), PAL.timber, 0.1, rng));
      }
    }
    solid.push(tint(place(box(3.6, 0.3, z0 - z1), x, topY, (z0 + z1) / 2), PAL.timber, 0.08, rng));
    for (const ox of [-1.75, 1.75])
      solid.push(tint(place(box(0.14, 1.1, z0 - z1), x + ox, topY + 0.6, (z0 + z1) / 2), PAL.locoBlack, 0.1, rng));
  }

  // A short carriage siding close to the running lines. The quarter of the frame on this
  // side of the tracks was bare snow in every shot, and a station this size would have one.
  {
    const sz = -13.6;
    solid.push(tint(place(box(118, 0.42, 4.0), 36, 0.04, sz), PAL.gravel, 0.13, rng));
    for (let x = -22; x < 96; x += range(rng, 0.64, 0.8))
      solid.push(tint(place(box(0.29, 0.3, 2.42), x, range(rng, 0.085, 0.12) - 0.15, sz + (rng() - 0.5) * 0.07), PAL.sleeper, 0.2, rng));
    railPair(solid, sz, -21, 95, rng);
    for (const [wx, kind] of [[8, 0], [22, 1], [33, 1], [58, 0], [70, 0]]) {
      if (kind === 0) {
        solid.push(tint(place(box(8.4, 0.34, 2.9), wx, W.railTop + 0.5, sz), PAL.locoBlack, 0.08, rng));
        const b = tint(place(box(8.0, 1.9, 2.8), wx, W.railTop + 1.62, sz), chance(rng, 0.5) ? 0x5c4433 : 0x6a4038, 0.07, rng);
        gradeY(b, W.railTop + 0.67, W.railTop + 2.57, 0.74, 1.08); solid.push(b);
        solid.push(tint(place(box(7.4, 0.26, 2.3), wx, W.railTop + 2.48, sz), PAL.roofSnow, 0.07, rng));
      } else {
        // an out-of-service coach, dark windows, snow on the roof
        solid.push(tint(place(box(12.0, 0.3, 2.8), wx, W.railTop + 0.6, sz), PAL.locoBlack, 0.08, rng));
        const b = tint(place(box(11.6, 2.5, 2.85), wx, W.railTop + 2.0, sz), 0x4e2a28, 0.06, rng);
        gradeY(b, W.railTop + 0.75, W.railTop + 3.25, 0.7, 1.1); solid.push(b);
        solid.push(tint(place(box(11.8, 0.34, 2.75), wx, W.railTop + 3.4, sz), PAL.coachRoof, 0.06, rng));
        solid.push(tint(place(box(11.0, 0.14, 2.1), wx, W.railTop + 3.6, sz), PAL.roofSnow, 0.06, rng));
        for (let k = 0; k < 6; k++)
          solid.push(tint(place(box(1.1, 0.95, 0.1), wx - 4.6 + k * 1.84, W.railTop + 2.3, sz + 1.44), 0x1a2030, 0.14, rng));
      }
      for (const dx of [-2.8, 2.8]) for (const o of [-0.78, 0.78])
        solid.push(tint(place(cyl(0.44, 0.44, 0.16, 10), wx + dx, W.railTop + 0.44, sz + o, Math.PI / 2), 0x2a2d34, 0.08, rng));
    }
  }

  // Lineside clutter on the open side: a permanent-way hut, a water column, stacked
  // sleepers and a snow plough. It is the side the camera looks across, and it was blank.
  {
    for (const [hx, hz] of [[-6, -11.5], [34, -11.8], [72, -12.2]]) {
      const hy = heightAt(hx, hz);
      solid.push(gradeY(tint(place(box(3.2, 2.5, 2.6), hx, hy + 1.25, hz), 0x6a5742, 0.07, rng), hy, hy + 2.5, 0.78, 1.06));
      solid.push(tint(place(gable(3.6, 1.2, 3.0, 0.3), hx, hy + 2.5, hz), PAL.roofTile, 0.08, rng));
      solid.push(tint(place(gable(3.6, 1.3, 3.0, 0.1), hx, hy + 2.58, hz), PAL.roofSnow, 0.05, rng));
      glow.push(tint(place(box(0.7, 0.7, 0.1), hx, hy + 1.5, hz + 1.35), 0xd89a5c, 0.12, rng));
      // a brazier beside it, the warmest point on this side of the track
      glow.push(tint(place(cyl(0.3, 0.26, 0.2, 8), hx + 2.6, hy + 0.5, hz + 1.2), 0xff7a2a, 0.1, rng));
      solid.push(tint(place(cyl(0.34, 0.3, 0.5, 8), hx + 2.6, hy + 0.25, hz + 1.2), 0x2a2622, 0.12, rng));
    }
    // water column for the engines
    const wx2 = 26, wz2 = -10.4, wy2 = heightAt(wx2, wz2);
    solid.push(tint(place(cyl(0.2, 0.28, 4.6, 8), wx2, wy2 + 2.3, wz2), 0x2e3138, 0.08, rng));
    solid.push(tint(place(box(2.6, 0.26, 0.26), wx2 - 1.1, wy2 + 4.5, wz2), 0x2e3138, 0.08, rng));
    solid.push(tint(place(cyl(0.16, 0.2, 1.3, 7), wx2 - 2.2, wy2 + 3.9, wz2), 0x3a3f48, 0.08, rng));
    // stacked sleepers and a plough blade
    for (let i = 0; i < 12; i++)
      solid.push(tint(place(box(2.6, 0.24, 0.42), 52 + (i % 2) * 0.25, 0.14 + i * 0.24, -11.0 + (i % 3) * 0.5), PAL.sleeper, 0.16, rng));
    solid.push(tint(place(box(3.0, 1.1, 0.5), 88, 0.7, -11.4, 0, 0, 0.25), 0xb4442f, 0.09, rng));
    solid.push(tint(place(box(2.8, 0.2, 1.6), 88, 0.25, -11.9), 0x3a3f48, 0.1, rng));
  }

  // level crossing: timber gates, a warning cross and a lamp
  {
    const cx = CROSSING.x;
    for (const gz of [W.platZ0 - 1.2, W.track2Z - 4.2]) {
      for (const sx of [-1, 1]) {
        const px = cx + sx * 3.6;
        solid.push(tint(place(cyl(0.14, 0.18, 2.3, 6), px, heightAt(px, gz) + 1.15, gz), PAL.timber, 0.08, rng));
        // the gate itself, swung across the lane
        solid.push(tint(place(box(3.4, 0.16, 0.14), px - sx * 1.7, heightAt(px, gz) + 1.5, gz), 0xd8d2c2, 0.05, rng));
        solid.push(tint(place(box(3.4, 0.14, 0.12), px - sx * 1.7, heightAt(px, gz) + 0.95, gz), 0xd8d2c2, 0.05, rng));
        for (let k = 0; k < 4; k++)
          solid.push(tint(place(box(0.12, 0.62, 0.11), px - sx * (0.5 + k * 0.85), heightAt(px, gz) + 1.22, gz), 0xd8d2c2, 0.07, rng));
      }
    }
    // Andreaskreuz on a post
    const wx = cx + 5.4, wz = W.platZ0 - 1.0;
    solid.push(tint(place(cyl(0.1, 0.13, 3.2, 6), wx, heightAt(wx, wz) + 1.6, wz), PAL.locoBlack, 0.1, rng));
    for (const r of [0.75, -0.75])
      solid.push(tint(place(box(1.9, 0.26, 0.08), wx, heightAt(wx, wz) + 3.2, wz, 0, 0, r), 0xe6e1d6, 0.05, rng));
    glow.push(tint(place(cyl(0.16, 0.16, 0.1, 8), wx, heightAt(wx, wz) + 2.5, wz + 0.1, Math.PI / 2), PAL.signalRed, 0.08, rng));
  }

  // fencing along the far side of the corridor
  for (let x = -150; x < 150; x += 2.4) {
    solid.push(tint(place(box(0.1, 1.15, 0.1), x, heightAt(x, W.track2Z - 5) + 0.6, W.track2Z - 5), PAL.timber, 0.14, rng));
  }

  // Goods yard east of the station: a siding, a shed, two wagons, a crane and stacked
  // crates. Without it that half of every wide shot is a blank sheet of snow.
  {
    const sz = -17.5;
    // two sidings running east, because that corner of every wide shot is otherwise snow
    for (const [sgz, x0, x1] of [[sz, 6, 168], [sz - 6.4, 44, 168]]) {
      solid.push(tint(place(box(x1 - x0, 0.36, 4.2), (x0 + x1) / 2, 0.08, sgz), PAL.gravel, 0.12, rng));
      for (let x = x0; x < x1; x += range(rng, 0.64, 0.8))
        solid.push(tint(place(box(0.29, 0.3, 2.45), x, range(rng, 0.085, 0.125) - 0.15, sgz + (rng() - 0.5) * 0.07), PAL.sleeper, 0.2, rng));
      railPair(solid, sgz, x0 + 1, x1 - 1, rng);
    }
    // goods shed with a loading dock
    const gx = 74, gz = -26.5, gw = 22, gd = 11, gh = 6.4;
    solid.push(gradeY(tint(place(box(gw, gh, gd), gx, gh / 2, gz), 0x8c7a66, 0.05, rng), 0, gh, 0.76, 1.06));
    solid.push(tint(place(gable(gw + 1, 3.4, gd + 1, 0.5), gx, gh, gz), PAL.roofTile, 0.07, rng));
    solid.push(tint(place(gable(gw + 1, 3.5, gd + 1, 0.16), gx, gh + 0.11, gz), PAL.roofSnow, 0.04, rng));
    solid.push(tint(place(box(gw + 2, 1.05, 3.4), gx, 0.52, gz + gd / 2 + 1.7), PAL.timber, 0.09, rng));
    for (let i = 0; i < 3; i++)
      solid.push(tint(place(box(3.4, 4.0, 0.14), gx - 7 + i * 7, 2.1, gz + gd / 2 + 0.05), 0x463a30, 0.09, rng));
    glow.push(tint(place(box(0.9, 0.9, 0.12), gx + 9.6, 4.3, gz + gd / 2 + 0.06), 0xe8a765, 0.1, rng));
    // crates and barrels on the dock
    for (let i = 0; i < 16; i++) {
      const cw = range(rng, 0.7, 1.5);
      solid.push(tint(place(box(cw, cw * 0.8, cw * 0.9), gx + range(rng, -10, 10), 1.05 + (i % 3) * 0.75, gz + gd / 2 + range(rng, 0.5, 2.8), 0, range(rng, -0.4, 0.4)), 0x6d5a44, 0.14, rng));
    }
    // open wagons and vans strung along both sidings
    const wagonSpots = [[38, sz], [54, sz], [96, sz], [107, sz], [118, sz], [62, sz - 6.4], [73, sz - 6.4], [140, sz]];
    for (const [wx, wz] of wagonSpots) {
      if (chance(rng, 0.38)) {
        // a covered van
        solid.push(tint(place(box(8.6, 0.34, 2.9), wx, W.railTop + 0.5, wz), PAL.locoBlack, 0.08, rng));
        const vb = tint(place(box(8.2, 3.0, 2.85), wx, W.railTop + 2.17, wz), chance(rng, 0.5) ? 0x5a4a3a : 0x4a3c38, 0.07, rng);
        gradeY(vb, W.railTop + 0.67, W.railTop + 3.67, 0.72, 1.1); solid.push(vb);
        solid.push(tint(place(box(8.4, 0.3, 2.95), wx, W.railTop + 3.8, wz), PAL.roofSnow, 0.06, rng));
        for (const dx of [-2.8, 2.8]) for (const o of [-0.78, 0.78])
          solid.push(tint(place(cyl(0.44, 0.44, 0.16, 10), wx + dx, W.railTop + 0.44, wz + o, Math.PI / 2), 0x2a2d34, 0.08, rng));
        continue;
      }
      const sz2 = wz;
      void sz2;
      solid.push(tint(place(box(8.4, 0.34, 2.9), wx, W.railTop + 0.5, wz), PAL.locoBlack, 0.08, rng));
      const b = tint(place(box(8.0, 1.9, 2.8), wx, W.railTop + 1.62, wz), chance(rng, 0.5) ? 0x5c4433 : 0x6a4038, 0.07, rng);
      gradeY(b, W.railTop + 0.67, W.railTop + 2.57, 0.74, 1.08); solid.push(b);
      solid.push(tint(place(box(7.4, 0.3, 2.3), wx, W.railTop + 2.5, wz), PAL.roofSnow, 0.07, rng));
      for (const dx of [-2.6, 2.6]) for (const o of [-0.78, 0.78])
        solid.push(tint(place(cyl(0.44, 0.44, 0.16, 10), wx + dx, W.railTop + 0.44, wz + o, Math.PI / 2), 0x2a2d34, 0.08, rng));
    }
    // coal stage, water crane and a stack of sleepers
    for (let i = 0; i < 26; i++)
      solid.push(tint(place(ico(range(rng, 0.3, 0.7), 0), 128 + range(rng, -6, 6), 0.4 + rng() * 1.3, sz + 7 + range(rng, -2.5, 2.5)), 0x1b1b1f, 0.22, rng));
    solid.push(tint(place(box(16, 0.7, 7), 128, 0.35, sz + 7), PAL.gravel, 0.1, rng));
    for (let i = 0; i < 9; i++)
      solid.push(tint(place(box(2.6, 0.26, 0.4), 150 + (i % 2) * 0.2, 0.2 + i * 0.26, sz + 5 + (i % 3) * 0.5), PAL.sleeper, 0.14, rng));
    solid.push(tint(place(cyl(0.16, 0.2, 5.4, 7), 112, 2.7, sz + 3.6), PAL.locoBlack, 0.09, rng));
    solid.push(tint(place(box(3.2, 0.22, 0.22), 113.4, 5.2, sz + 3.6), PAL.locoBlack, 0.09, rng));
    // railway cottages along the yard road
    for (let i = 0; i < 5; i++) {
      const hx = 104 + i * 13, hz = sz - 20;
      const hy = heightAt(hx, hz);
      solid.push(gradeY(tint(place(box(9, 6.2, 7.4), hx, hy + 3.1, hz), 0xb0987e, 0.05, rng), hy, hy + 6.2, 0.78, 1.06));
      solid.push(tint(place(gable(9.6, 3.0, 8.0, 0.4), hx, hy + 6.2, hz), PAL.roofTile, 0.07, rng));
      solid.push(tint(place(gable(9.6, 3.1, 8.0, 0.14), hx, hy + 6.3, hz), PAL.roofSnow, 0.04, rng));
      solid.push(tint(place(box(0.8, 2.6, 0.8), hx + 3, hy + 7.6, hz), PAL.brick, 0.1, rng));
      for (let k = 0; k < 2; k++)
        glow.push(tint(place(box(0.95, 1.05, 0.12), hx - 2.4 + k * 4.8, hy + 2.2, hz + 3.75), chance(rng, 0.6) ? 0xeeb06a : 0x1a2030, 0.12, rng));
    }
    // a tree line along the lineside fence, so the fence is not a lone row of sticks
    for (let x = -140; x < 180; x += range(rng, 7, 16)) {
      const tz = W.track2Z - 7.5 + range(rng, -1.6, 1.6);
      const h = range(rng, 3.2, 6.0);
      solid.push(tint(place(cyl(0.12, 0.26, h * 0.5), x, heightAt(x, tz) + h * 0.25, tz), PAL.bareBranch, 0.12, rng));
      solid.push(tint(place(ico(h * 0.32, 0), x, heightAt(x, tz) + h * 0.72, tz), 0x46404a, 0.16, rng));
    }
    // a yard crane
    solid.push(tint(place(cyl(0.9, 1.1, 1.0, 8), 24, 0.5, sz + 4.4), PAL.gravel, 0.1, rng));
    solid.push(tint(place(cyl(0.28, 0.34, 7.0, 7), 24, 4.4, sz + 4.4), PAL.timber, 0.08, rng));
    solid.push(tint(place(box(7.0, 0.3, 0.3), 26.2, 7.8, sz + 4.4, 0, 0, 0.22), PAL.timber, 0.08, rng));
    solid.push(tint(place(box(0.07, 3.2, 0.07), 29.4, 6.0, sz + 4.4), 0x8d96a4, 0.06, rng));
    solid.push(tint(place(box(0.7, 0.5, 0.7), 29.4, 4.2, sz + 4.4), 0x4a4f59, 0.1, rng));
    // a lamp over the yard
    solid.push(tint(place(cyl(0.11, 0.16, 5.2, 6), 46, 2.6, sz + 5.2), PAL.locoBlack, 0.1, rng));
    glow.push(tint(place(cyl(0.3, 0.2, 0.5, 7), 46, 5.1, sz + 5.2), PAL.lampWarm, 0.06, rng));
    // a signal box watching the yard
    const bx2 = 96, bz2 = -8;
    solid.push(gradeY(tint(place(box(5.2, 3.0, 4.4), bx2, 1.5, bz2), PAL.timber, 0.06, rng), 0, 3, 0.78, 1.04));
    solid.push(gradeY(tint(place(box(5.6, 2.6, 4.8), bx2, 4.3, bz2), 0xb0a28c, 0.05, rng), 3, 5.6, 0.82, 1.06));
    solid.push(tint(place(gable(6.0, 1.5, 5.2, 0.5), bx2, 5.6, bz2), PAL.roofSlate, 0.07, rng));
    solid.push(tint(place(gable(6.0, 1.6, 5.2, 0.16), bx2, 5.7, bz2), PAL.roofSnow, 0.04, rng));
    for (const o of [-1, 1])
      glow.push(tint(place(box(0.12, 1.7, 4.0), bx2 + o * 2.82, 4.3, bz2), 0xe8b377, 0.08, rng));
  }

  return { solid: merge(solid, 'furn'), glow: merge(glow, 'furn-glow'), metal: merge(metal, 'furn-metal'), signals };
}
