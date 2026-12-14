// The cast.
//
// The crowd used to be 240 copies of one rig, varied only by colour and width. At this
// camera distance that reads as wallpaper, not as people. This is the replacement: a small
// cast — about seventy on the platform instead of two hundred and forty — where each figure
// is built from a choice of body, hat and a prop, and holds a pose of its own.
//
// Everything is still instanced: one InstancedMesh per part variant, with capacities worked
// out after the cast is cast. Seventy characters cost about thirty draw calls.
import { InstancedMesh, Object3D, Group, Color, Vector3, DynamicDrawUsage } from 'three';
import { PAL, pick } from './palette.js';
import { tint, place, box, cyl, cone, ico, sph, merge } from './lowpoly.js';
import { makeRng, range, irange, chance } from './rng.js';
import { WORLD, heightAt, ROADS, roadPoint } from './terrain.js';
import { bendPoint, bendYaw } from './bend.js';

const W = WORLD;
const _o = new Object3D();
const _c = new Color();
const _v = new Vector3();
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => t * t * (3 - 2 * t);

// proportions, metres, for a figure of scale 1
const LEG_H = 0.80;
const HIP = 0.78;
const SHOULDER = 1.42;
const NECK = 1.50;
const HEAD_R = 0.118;
const HEAD_Y = NECK + HEAD_R * 0.95;
const CHILD_SCALE = 0.62;

// ---------------------------------------------------------------- bodies
// Five silhouettes plus a child. From a bird-eye camera the outline is nearly all you get,
// so these differ in hem, shoulder and bulk rather than in surface detail.
const BODIES = {
  overcoat: () => merge([
    place(cyl(0.2, 0.31, 0.82, 8), 0, 1.09, 0),
    place(cyl(0.215, 0.2, 0.17, 8), 0, 1.44, 0),
    place(box(0.1, 0.5, 0.02), 0, 1.22, 0.2),
  ], 'overcoat'),
  jacket: () => merge([
    place(cyl(0.205, 0.235, 0.54, 8), 0, 1.23, 0),
    place(cyl(0.22, 0.205, 0.14, 8), 0, 1.45, 0),
    place(box(0.44, 0.08, 0.3), 0, 0.98, 0),
  ], 'jacket'),
  puffer: () => merge([
    place(cyl(0.25, 0.26, 0.26, 9), 0, 0.92, 0),
    place(cyl(0.265, 0.25, 0.26, 9), 0, 1.17, 0),
    place(cyl(0.245, 0.265, 0.24, 9), 0, 1.41, 0),
  ], 'puffer'),
  cloak: () => merge([
    place(cone(0.42, 0.9, 9), 0, 1.04, 0),
    place(cyl(0.17, 0.19, 0.16, 8), 0, 1.45, 0),
  ], 'cloak'),
  uniform: () => merge([
    place(cyl(0.19, 0.215, 0.78, 8), 0, 1.11, 0),
    place(cyl(0.225, 0.225, 0.09, 9), 0, 1.0, 0),
    place(cyl(0.2, 0.185, 0.15, 8), 0, 1.45, 0),
  ], 'uniform'),
  child: () => merge([
    place(cyl(0.155, 0.2, 0.46, 8), 0, 0.72, 0),
    place(cyl(0.165, 0.155, 0.12, 8), 0, 0.99, 0),
  ], 'child'),
};
const BODY_KEYS = Object.keys(BODIES);

// ---------------------------------------------------------------- heads and hats
const headGeo = () => merge([place(ico(HEAD_R, 0), 0, HEAD_Y, 0)], 'head');
const HATS = {
  beanie: () => merge([
    place(cyl(0.142, 0.152, 0.15, 9), 0, HEAD_Y + 0.08, 0),
    place(sph(0.055, 6, 5), 0, HEAD_Y + 0.19, 0),
  ], 'beanie'),
  earflap: () => merge([
    place(cyl(0.145, 0.155, 0.14, 9), 0, HEAD_Y + 0.08, 0),
    place(box(0.07, 0.17, 0.11), 0.15, HEAD_Y, 0),
    place(box(0.07, 0.17, 0.11), -0.15, HEAD_Y, 0),
  ], 'earflap'),
  wideBrim: () => merge([
    place(cyl(0.125, 0.135, 0.17, 9), 0, HEAD_Y + 0.1, 0),
    place(cyl(0.29, 0.29, 0.03, 12), 0, HEAD_Y + 0.03, 0),
  ], 'wideBrim'),
  flatCap: () => merge([
    place(cyl(0.145, 0.15, 0.08, 9), 0, HEAD_Y + 0.06, 0),
    place(box(0.22, 0.03, 0.17), 0, HEAD_Y + 0.04, 0.16),
  ], 'flatCap'),
  bowler: () => merge([
    place(sph(0.13, 9, 6), 0, HEAD_Y + 0.08, 0),
    place(cyl(0.2, 0.2, 0.03, 12), 0, HEAD_Y + 0.03, 0),
  ], 'bowler'),
  hood: () => merge([
    place(sph(0.185, 9, 7), 0, HEAD_Y + 0.02, -0.03),
  ], 'hood'),
  santa: () => merge([
    place(cone(0.15, 0.3, 9), 0, HEAD_Y + 0.17, -0.02),
    place(cyl(0.16, 0.16, 0.055, 10), 0, HEAD_Y + 0.04, 0),
    place(sph(0.05, 6, 5), 0, HEAD_Y + 0.3, -0.06),
  ], 'santa'),
  peaked: () => merge([
    place(cyl(0.145, 0.15, 0.1, 9), 0, HEAD_Y + 0.07, 0),
    place(box(0.25, 0.03, 0.14), 0, HEAD_Y + 0.03, 0.16),
    place(box(0.26, 0.045, 0.02), 0, HEAD_Y + 0.055, 0.1),
  ], 'peaked'),
};
const HAT_KEYS = Object.keys(HATS);
const CIVILIAN_HATS = HAT_KEYS.filter(k => k !== 'peaked');

const scarfGeo = () => merge([
  place(cyl(0.16, 0.16, 0.14, 9), 0, NECK - 0.03, 0),
  place(box(0.11, 0.36, 0.07), 0, NECK - 0.26, 0.14),
], 'scarf');

const armGeo = () => merge([
  place(cyl(0.057, 0.051, 0.5, 6), 0, -0.25, 0),
  place(sph(0.06, 6, 5), 0, -0.52, 0),
], 'arm');                                        // pivot at the shoulder

const legGeo = () => merge([
  place(cyl(0.063, 0.056, LEG_H, 6), 0, -LEG_H / 2, 0),
  place(box(0.1, 0.07, 0.22), 0, -LEG_H + 0.035, 0.045),
], 'leg');                                        // pivot at the hip

// ---------------------------------------------------------------- props
// Props are most of what personality is at this distance: you cannot see a face, but you
// can absolutely see that someone is carrying a Christmas tree.
const PROPS = {
  case: {
    geo: () => merge([
      place(box(0.34, 0.26, 0.15), 0, 0, 0),
      place(box(0.1, 0.05, 0.03), 0, 0.15, 0),
    ], 'case'), at: 'handLow', colors: [0x8a4a30, 0x3f5f8a, 0x5c4636, 0x2f6b4c],
  },
  parcels: {
    geo: () => merge([
      place(box(0.38, 0.22, 0.3), 0, 0, 0),
      place(box(0.3, 0.2, 0.25), 0.02, 0.21, 0),
      place(box(0.22, 0.16, 0.2), -0.03, 0.39, 0),
    ], 'parcels'), at: 'front', colors: [0xd4453a, 0x2f7a52, 0xe0b23a, 0x3f6fb0],
  },
  bag: {
    geo: () => merge([
      place(box(0.26, 0.3, 0.16), 0, 0, 0),
      place(box(0.03, 0.14, 0.03), -0.08, 0.2, 0),
      place(box(0.03, 0.14, 0.03), 0.08, 0.2, 0),
    ], 'bag'), at: 'handLow', colors: [0xc45040, 0x2f6b4c, 0xb8863c, 0x6b4a8a],
  },
  tree: {
    geo: () => merge([
      place(cyl(0.035, 0.045, 0.3, 6), 0, -0.15, 0),
      place(cone(0.21, 0.42, 7), 0, 0.14, 0),
      place(cone(0.15, 0.3, 7), 0, 0.38, 0),
    ], 'tree'), at: 'shoulder', colors: [0x2a6b46],
  },
  skis: {
    geo: () => merge([
      place(box(0.07, 1.5, 0.03), -0.05, 0, 0),
      place(box(0.07, 1.5, 0.03), 0.05, 0, 0.04),
    ], 'skis'), at: 'shoulderUp', colors: [0xd4453a, 0x2f6fb0, 0xe0b23a],
  },
  paper: {
    geo: () => merge([
      place(box(0.34, 0.26, 0.015), 0, 0, 0),
      place(box(0.012, 0.26, 0.03), 0, 0, 0),
    ], 'paper'), at: 'read', colors: [0xd8d2c2],
  },
  accordion: {
    geo: () => merge([
      place(box(0.2, 0.26, 0.17), -0.13, 0, 0),
      place(box(0.2, 0.26, 0.17), 0.13, 0, 0),
      place(box(0.1, 0.22, 0.15), 0, 0, 0),
    ], 'accordion'), at: 'front', colors: [0x8a2a26, 0x2f3f6b],
  },
  pram: {
    geo: () => merge([
      place(box(0.5, 0.3, 0.34), 0, 0.42, 0),
      place(cone(0.26, 0.26, 8), -0.1, 0.62, 0, Math.PI, 0, 0),
      place(box(0.04, 0.3, 0.04), 0.26, 0.5, 0),
      place(cyl(0.11, 0.11, 0.04, 9), -0.18, 0.13, 0.17, 0, 0, Math.PI / 2),
      place(cyl(0.11, 0.11, 0.04, 9), -0.18, 0.13, -0.17, 0, 0, Math.PI / 2),
      place(cyl(0.09, 0.09, 0.04, 9), 0.18, 0.11, 0.17, 0, 0, Math.PI / 2),
      place(cyl(0.09, 0.09, 0.04, 9), 0.18, 0.11, -0.17, 0, 0, Math.PI / 2),
    ], 'pram'), at: 'push', colors: [0x33405a, 0x6b2f4a, 0x2f5a4a],
  },
  dog: {
    geo: () => merge([
      place(box(0.34, 0.17, 0.14), 0, 0.3, 0),
      place(box(0.15, 0.14, 0.12), 0.22, 0.38, 0),
      place(box(0.07, 0.08, 0.05), 0.3, 0.33, 0),
      place(cyl(0.035, 0.03, 0.22, 5), 0.11, 0.12, 0.06),
      place(cyl(0.035, 0.03, 0.22, 5), 0.11, 0.12, -0.06),
      place(cyl(0.035, 0.03, 0.22, 5), -0.11, 0.12, 0.06),
      place(cyl(0.035, 0.03, 0.22, 5), -0.11, 0.12, -0.06),
      place(cyl(0.025, 0.02, 0.2, 5), -0.21, 0.42, 0, 0, 0, -0.9),
    ], 'dog'), at: 'ground', colors: [0x4a3a2e, 0xb8a080, 0x2a2622, 0xc4a05a],
  },
  broom: {
    geo: () => merge([
      place(cyl(0.025, 0.025, 1.3, 5), 0, 0, 0),
      place(box(0.3, 0.22, 0.1), 0, -0.68, 0),
    ], 'broom'), at: 'lean', colors: [0x8a6a44],
  },
};
const PROP_KEYS = Object.keys(PROPS);
const CARRY_PROPS = PROP_KEYS.filter(k => k !== 'pram' && k !== 'broom' && k !== 'dog');

const lanternGeo = () => merge([place(cyl(0.085, 0.105, 0.17, 7), 0, 0, 0)], 'lantern');

export function buildPeople(mats, opts = {}) {
  const rng = makeRng(opts.seed ?? 31337);
  const nPlat = opts.platform ?? 70;
  const nTown = opts.town ?? 18;
  const group = new Group();
  const cast = [];

  function makeChar(o) {
    const isChild = o.child === true;
    const bodyKey = o.body ?? (isChild ? 'child'
      : pick(['overcoat', 'overcoat', 'jacket', 'puffer', 'cloak'], rng));
    const hatKey = o.hat ?? (isChild
      ? pick(['beanie', 'earflap', 'hood', 'santa'], rng)
      : (chance(rng, 0.8) ? pick(CIVILIAN_HATS, rng) : 'none'));
    return {
      body: bodyKey,
      hat: hatKey,
      scarf: chance(rng, isChild ? 0.85 : 0.55),
      prop: o.prop === null ? null : (o.prop ?? (chance(rng, 0.55) ? pick(CARRY_PROPS, rng) : null)),
      lantern: o.lantern === true,
      pose: o.pose ?? 'stand',
      coat: o.coat ?? pick(PAL.coats, rng),
      hatCol: pick(PAL.hats, rng),
      scarfCol: pick(PAL.hats, rng),
      skin: pick(PAL.skin, rng),
      scale: (isChild ? CHILD_SCALE : 1) * range(rng, 0.95, 1.08),
      child: isChild,
      x: o.x, z: o.z, y: o.y, face: o.face,
      hx: o.x, hz: o.z,
      phase: rng() * Math.PI * 2,
      rate: range(rng, 0.75, 1.35),
      cheer: rng(),
      onPlat: o.onPlat !== false,
      road: o.road ?? null,
      walkT: rng(), walkDir: chance(rng, 0.5) ? 1 : -1,
      strollFrom: 0, strollTo: 0, strollT: rng(), strollDir: 1, strollV: range(rng, 0.2, 0.4),
      breath: chance(rng, 0.7) ? range(rng, 2.2, 5.5) : 0,
      breathT: rng() * 4,
      doorIdx: -1, queue: 0,
      stance: chance(rng, 0.5) ? 1 : -1,
      peerPhase: rng(),
      slot: {},
    };
  }

  // ------------------------------------------------------------ cast the platform
  // People arrive with the people they came with. Small groups of two to four facing each
  // other read as company in a way that a scatter never does, and real gaps between the
  // groups are what makes it a crowd rather than a fence.
  const SCENES = ['solo', 'pair', 'solo', 'ring', 'family', 'solo', 'pair', 'ring', 'solo', 'family'];
  {
    const X0 = -34, X1 = 30;              // the stretch the carriages come to rest along
    let x = X0;
    let si = 0;
    while (cast.length < nPlat && x < X1) {
      const kind = SCENES[si++ % SCENES.length];
      const edge = Math.pow(rng(), 1.25);
      const cz = W.platZ0 + 0.95 + edge * (W.platZ1 - W.platZ0 - 2.9);
      const faceLine = -Math.PI / 2 + range(rng, -0.35, 0.35);

      if (kind === 'ring') {
        const n = irange(rng, 3, 4);
        const r = 0.5 + n * 0.16;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + rng() * 0.6;
          cast.push(makeChar({
            x: x + Math.cos(a) * r, z: cz + Math.sin(a) * r * 0.8, y: W.platTop,
            face: a + Math.PI, pose: 'talk',
          }));
        }
      } else if (kind === 'family') {
        cast.push(makeChar({
          x, z: cz, y: W.platTop, face: faceLine,
          pose: chance(rng, 0.45) ? 'crouch' : 'standCold',
        }));
        const kids = irange(rng, 1, 2);
        for (let k = 0; k < kids; k++) {
          cast.push(makeChar({
            child: true, x: x + range(rng, 0.42, 0.68) * (k % 2 ? 1 : -1),
            z: cz + range(rng, -0.3, 0.3), y: W.platTop,
            face: faceLine + range(rng, -0.6, 0.6), pose: 'stand',
          }));
        }
        if (chance(rng, 0.45)) {
          cast.push(makeChar({
            x: x + 1.0, z: cz + 0.35, y: W.platTop, face: faceLine,
            pose: 'push', prop: 'pram',
          }));
        }
      } else if (kind === 'pair') {
        const a = chance(rng, 0.5) ? 0.55 : -0.55;
        cast.push(makeChar({ x: x - 0.34, z: cz, y: W.platTop, face: faceLine + a, pose: 'talk' }));
        cast.push(makeChar({ x: x + 0.34, z: cz + 0.2, y: W.platTop, face: faceLine - a, pose: 'talk' }));
      } else {
        const pose = pick([
          'peer', 'peer', 'watch', 'standCold', 'standCold', 'lean',
          'read', 'pace', 'stroll', 'carry', 'walkDog', 'stand',
        ], rng);
        cast.push(makeChar({
          x,
          z: pose === 'peer' ? W.platZ0 + range(rng, 0.8, 1.4) : cz,
          y: W.platTop, face: faceLine, pose,
          prop: pose === 'read' ? 'paper'
            : pose === 'walkDog' ? 'dog'
            : pose === 'carry' ? pick(['parcels', 'tree', 'skis', 'accordion'], rng)
            : undefined,
        }));
      }
      x += range(rng, 1.9, 4.4);
    }
    // the station staff, in uniform: one walking the platform with a lantern, one sweeping
    cast.push(makeChar({
      x: range(rng, -20, 4), z: W.platZ0 + 1.6, y: W.platTop, face: -Math.PI / 2,
      body: 'uniform', hat: 'peaked', pose: 'stroll', prop: null, lantern: true, coat: 0x23324a,
    }));
    cast.push(makeChar({
      x: range(rng, 24, 38), z: W.platZ1 - 2.0, y: W.platTop, face: Math.PI,
      body: 'uniform', hat: 'peaked', pose: 'sweep', prop: 'broom', coat: 0x2b3a4e,
    }));
  }

  // a handful of townsfolk, so the backdrop is not frozen
  for (let i = 0; i < nTown; i++) {
    const road = ROADS[irange(rng, 0, ROADS.length - 1)];
    const p = roadPoint(road, rng());
    const side = chance(rng, 0.5) ? 1 : -1;
    const px = p.x + Math.cos(p.a) * side * (road.w / 2 + 1.1);
    const pz = p.z - Math.sin(p.a) * side * (road.w / 2 + 1.1);
    cast.push(makeChar({
      x: px, z: pz, y: heightAt(px, pz), face: rng() * 6.283,
      pose: 'stroll', onPlat: false, road,
    }));
  }

  // strollers need their beat, now that everyone is placed
  for (const c of cast) {
    if (c.onPlat && (c.pose === 'stroll' || c.pose === 'push' || c.pose === 'walkDog')) {
      c.strollFrom = Math.max(W.platX0 + 4, c.x - range(rng, 5, 13));
      c.strollTo = Math.min(W.platX1 - 4, c.x + range(rng, 5, 13));
    }
  }

  // ------------------------------------------------------------ allocate the banks
  const N = cast.length;
  const banks = new Map();
  const tally = (fn) => cast.reduce((a, c) => a + (fn(c) ? 1 : 0), 0);
  const bank = (key, geoFn, mat, cap, shadow = true) => {
    if (!cap) return;
    const m = new InstancedMesh(tint(geoFn(), 0xffffff), mat, cap);
    m.castShadow = shadow; m.receiveShadow = shadow;
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
    group.add(m);
    banks.set(key, { mesh: m, next: 0 });
  };

  for (const k of BODY_KEYS) bank(`body:${k}`, BODIES[k], mats.solid, tally(c => c.body === k));
  bank('head', headGeo, mats.solid, N);
  for (const k of HAT_KEYS) bank(`hat:${k}`, HATS[k], mats.solid, tally(c => c.hat === k));
  bank('scarf', scarfGeo, mats.solid, tally(c => c.scarf));
  bank('armL', armGeo, mats.solid, N);
  bank('armR', armGeo, mats.solid, N);
  bank('legL', legGeo, mats.solid, N);
  bank('legR', legGeo, mats.solid, N);
  for (const k of PROP_KEYS) bank(`prop:${k}`, PROPS[k].geo, mats.solid, tally(c => c.prop === k));
  bank('lantern', lanternGeo, mats.glow, tally(c => c.lantern), false);

  for (const c of cast) {
    const take = (key, col) => {
      const b = banks.get(key);
      if (!b) return;
      const i = b.next++;
      c.slot[key] = i;
      _c.set(col).convertSRGBToLinear();
      b.mesh.setColorAt(i, _c);
    };
    take(`body:${c.body}`, c.coat);
    take('head', c.skin);
    if (c.hat !== 'none') take(`hat:${c.hat}`, c.hatCol);
    if (c.scarf) take('scarf', c.scarfCol);
    const sleeve = new Color(c.coat).multiplyScalar(0.88).getHex();
    take('armL', sleeve);
    take('armR', sleeve);
    take('legL', c.child ? 0x2e3340 : 0x23262e);
    take('legR', c.child ? 0x2e3340 : 0x23262e);
    if (c.prop) take(`prop:${c.prop}`, pick(PROPS[c.prop].colors, rng));
    if (c.lantern) take('lantern', PAL.lampWarm);
  }
  for (const b of banks.values()) if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;

  const HIDE = 1e-4;
  let doorXs = [];
  let breathSink = null;
  const setBreath = (fn) => { breathSink = fn; };

  function assignDoors(xs) {
    doorXs = xs.slice();
    if (!doorXs.length) return;
    const counts = new Array(doorXs.length).fill(0);
    const plat = cast.filter(c => c.onPlat).sort((a, b) => a.x - b.x);
    for (const c of plat) {
      let best = 0, bd = 1e9;
      for (let d = 0; d < doorXs.length; d++) {
        const dd = Math.abs(doorXs[d] - c.x) + counts[d] * 1.5;
        if (dd < bd) { bd = dd; best = d; }
      }
      c.doorIdx = best; c.queue = counts[best]++;
    }
  }

  const K = {};
  const tmp = { x: 0, z: 0, a: 0 };

  function setM(key, c) {
    const b = banks.get(key);
    if (!b) return;
    const i = c.slot[key];
    if (i === undefined) return;
    b.mesh.setMatrixAt(i, _o.matrix);
  }

  function hideAll(c) {
    _o.position.set(0, -999, 0);
    _o.scale.setScalar(HIDE);
    _o.rotation.set(0, 0, 0);
    _o.updateMatrix();
    for (const key of Object.keys(c.slot)) setM(key, c);
  }

  // Each character holds one pose for the whole scene, so you can recognise them frame to
  // frame. The behaviour state only modulates it.
  function poseKin(c, t, mood, approach, dt) {
    const g = t * c.rate + c.phase;
    const anx = 1 - mood;
    K.lean = 0; K.armL = 0; K.armR = 0; K.legL = 0; K.legR = 0;
    K.bob = 0; K.drop = 0; K.yaw = 0; K.px = c.hx; K.pz = c.hz; K.walking = 0;

    switch (c.pose) {
      case 'peer': {
        const p = 0.45 + 0.55 * Math.max(0, Math.sin(t * 0.4 * c.rate + c.peerPhase * 6.283));
        K.lean = 0.2 * p * anx + 0.05;
        K.pz = c.hz - 0.3 * p * anx;
        K.legL = 0.34 * p; K.legR = -0.14 * p;
        K.armL = -0.22 * p; K.armR = -0.18 * p;
        break;
      }
      case 'watch': {
        const wv = Math.max(0, Math.sin(t * 0.3 * c.rate + c.phase) - 0.6) / 0.4;
        K.armR = -1.55 * wv; K.armL = -0.45 * wv;
        K.lean = 0.14 * wv;
        break;
      }
      case 'standCold':
        K.armL = -0.95; K.armR = -0.95;
        K.drop = 0.045;
        K.bob = Math.sin(g * 1.5) * 0.012;
        K.legL = Math.sin(g * 0.7) * 0.07 * c.stance;
        break;
      case 'lean':
        K.lean = -0.17;
        K.legL = 0.3; K.legR = -0.1;
        K.armL = -0.3; K.armR = 0.1;
        K.drop = 0.03;
        break;
      case 'crouch':
        K.drop = 0.36;
        K.legL = 1.3; K.legR = 1.2;
        K.lean = 0.22;
        K.armL = -1.0; K.armR = -0.2;
        break;
      case 'talk': {
        const gesture = Math.max(0, Math.sin(g * 1.9)) * 0.9;
        K.armR = -gesture;
        K.lean = 0.05 + Math.sin(g * 0.8) * 0.03;
        K.bob = Math.sin(g * 1.3) * 0.01;
        break;
      }
      case 'read':
        K.armL = -1.15; K.armR = -1.15;
        K.lean = 0.13;
        break;
      case 'carry':
        K.armL = -0.95; K.armR = -0.95;
        K.lean = -0.09;
        K.bob = Math.sin(g * 1.1) * 0.012;
        break;
      case 'sweep': {
        const sw = Math.sin(g * 2.2);
        K.armL = -0.55 - sw * 0.3; K.armR = -0.3 + sw * 0.2;
        K.lean = 0.2;
        K.yaw = sw * 0.18;
        break;
      }
      case 'pace': {
        const ph = t * 0.46 * c.rate + c.phase;
        const pv = Math.sin(ph), dir = Math.cos(ph);
        K.px = c.hx + pv * 2.2 * anx;
        K.yaw = dir > 0 ? 0 : Math.PI;
        K.walking = Math.abs(dir) * anx;
        break;
      }
      case 'push':
      case 'walkDog':
      case 'stroll': {
        if (c.onPlat) {
          c.strollT += dt * c.strollV * c.strollDir * 0.1;
          if (c.strollT > 1) { c.strollT = 1; c.strollDir = -1; }
          if (c.strollT < 0) { c.strollT = 0; c.strollDir = 1; }
          K.px = c.strollFrom + (c.strollTo - c.strollFrom) * c.strollT;
          K.yaw = (c.strollDir > 0 ? 1 : -1) * Math.PI / 2 - c.face;
          K.walking = 1;
        } else {
          c.walkT += 0.0019 * c.rate * c.walkDir;
          if (c.walkT > 1) { c.walkT = 1; c.walkDir = -1; }
          if (c.walkT < 0) { c.walkT = 0; c.walkDir = 1; }
          roadPoint(c.road, c.walkT, tmp);
          K.px = tmp.x + Math.cos(tmp.a) * c.stance * (c.road.w / 2 + 1.0);
          K.pz = tmp.z - Math.sin(tmp.a) * c.stance * (c.road.w / 2 + 1.0);
          K.yaw = tmp.a + (c.walkDir > 0 ? 0 : Math.PI) - c.face;
          K.walking = 1;
        }
        if (c.pose === 'push') { K.armL = -1.0; K.armR = -1.0; K.lean = 0.1; }
        break;
      }
      default:
        K.bob = Math.sin(g * 1.2) * 0.012;
        K.legL = Math.sin(g * 0.65) * 0.08 * c.stance;
        K.armL = Math.sin(g * 0.9) * 0.06;
        break;
    }

    if (K.walking > 0.01) {
      const wg = t * 4.6 * c.rate + c.phase;
      K.bob += Math.abs(Math.sin(wg)) * 0.035 * K.walking;
      K.legL = Math.sin(wg) * 0.5 * K.walking;
      K.legR = -K.legL;
      if (c.pose !== 'push') { K.armL = -K.legL * 0.6; K.armR = -K.armL; }
    }

    if (approach > 0 && c.onPlat) {
      K.pz += approach * 0.95;
      K.lean *= 1 - approach * 0.6;
      K.yaw += approach * 0.5;
    }
    if (mood > 0 && c.onPlat) {
      const g3 = t * 3.8 * c.rate + c.phase;
      const hop = Math.max(0, Math.sin(g3));
      K.bob += hop * 0.08 * mood * (0.4 + c.cheer);
      if (c.cheer > 0.45) K.armL = -1.7 * mood + Math.sin(g3) * 0.25 * mood;
      if (c.cheer > 0.78) K.armR = -1.6 * mood - Math.sin(g3) * 0.25 * mood;
      K.drop *= 1 - mood;
    }
    return K;
  }

  function update(t, mood, board, approach, dt = 0.016) {
    for (const c of cast) {
      let sc = c.scale;
      let px, pz, py = c.y, yaw, lean, armL, armR, legL, legR, bob, drop;

      if (c.onPlat && board > 0 && c.doorIdx >= 0) {
        const start = c.queue * 0.055;
        const tt = clamp01((board - start) / 0.4);
        const dx = doorXs[c.doorIdx];
        const qz = W.platZ0 + 1.1;
        const tgtX = dx + (c.queue % 3 - 1) * 0.42;
        const walk = Math.min(1, tt * 1.7);
        px = c.hx + (tgtX - c.hx) * ease(walk);
        pz = c.hz + (qz - c.hz) * ease(walk);
        const moving = walk > 0.02 && walk < 0.985;
        yaw = moving ? Math.atan2(tgtX - px, qz - pz) : Math.PI;
        lean = 0; drop = 0;
        if (moving) {
          const wg = t * 6.0 * c.rate + c.phase;
          bob = Math.abs(Math.sin(wg)) * 0.045;
          legL = Math.sin(wg) * 0.6; legR = -legL;
          armL = -legL * 0.7; armR = -armL;
        } else {
          const wg = t * 2.6 * c.rate + c.phase;
          bob = Math.max(0, Math.sin(wg * 2)) * 0.04 * c.cheer;
          legL = 0; legR = 0;
          armL = c.cheer > 0.6 ? -1.8 : -0.2; armR = -0.2;
        }
        if (tt >= 1) {
          const climb = clamp01((board - start - 0.4) / 0.08);
          if (climb > 0) {
            py = W.platTop + climb * 0.55;
            pz = qz - climb * 1.5;
            legL = 0.8 * climb; legR = -0.2 * climb;
            armL = -1.0 * climb;
            sc = c.scale * (1 - climb * 0.85);
            if (climb >= 0.999) { hideAll(c); continue; }
          }
        }
      } else {
        const k = poseKin(c, t, mood, approach, dt);
        px = k.px; pz = k.pz;
        if (!c.onPlat) py = heightAt(px, pz);
        yaw = c.face + k.yaw;
        lean = k.lean; armL = k.armL; armR = k.armR;
        legL = k.legL; legR = k.legR; bob = k.bob; drop = k.drop;

        if (c.breath && breathSink && c.onPlat) {
          c.breathT -= dt * (0.8 + (1 - mood) * 0.5 + mood * 0.5);
          if (c.breathT <= 0) {
            c.breathT = c.breath;
            bendPoint(px, py + HEAD_Y * sc, pz, _v);
            breathSink(_v.x, _v.y, _v.z, yaw + bendYaw(px));
          }
        }
      }

      const wp = bendPoint(px, py, pz, _v);
      const wy = yaw + bendYaw(px);
      const sx = Math.cos(wy), sz = -Math.sin(wy);        // the figure's own right
      const fx = Math.sin(wy), fz = Math.cos(wy);         // the figure's own forward
      const baseY = wp.y + bob - drop;

      const hipY = baseY + HIP * sc;
      for (const [key, ang, side] of [['legL', legL, -1], ['legR', legR, 1]]) {
        _o.position.set(wp.x + sx * 0.085 * side * sc, hipY, wp.z + sz * 0.085 * side * sc);
        _o.rotation.set(ang, wy, 0);
        _o.scale.setScalar(sc);
        _o.updateMatrix(); setM(key, c);
      }

      _o.position.set(wp.x, baseY, wp.z);
      _o.rotation.set(lean, wy, 0);
      _o.scale.setScalar(sc);
      _o.updateMatrix();
      setM(`body:${c.body}`, c);
      setM('head', c);
      if (c.hat !== 'none') setM(`hat:${c.hat}`, c);
      if (c.scarf) setM('scarf', c);

      const shY = baseY + SHOULDER * sc;
      for (const [key, ang, side] of [['armL', armL, -1], ['armR', armR, 1]]) {
        _o.position.set(wp.x + sx * 0.225 * side * sc, shY, wp.z + sz * 0.225 * side * sc);
        _o.rotation.set(ang, wy, 0);
        _o.scale.setScalar(sc);
        _o.updateMatrix(); setM(key, c);
      }

      if (c.prop) {
        const at = PROPS[c.prop].at;
        let ox = 0, oy = 0, oz = 0, roll = 0;
        if (at === 'handLow') { ox = 0.31; oy = 0.6; }
        else if (at === 'front') { oz = 0.34; oy = 1.02; }
        else if (at === 'shoulder') { ox = -0.22; oy = 1.56; roll = 0.65; }
        else if (at === 'shoulderUp') { ox = -0.2; oy = 1.5; roll = 0.35; }
        else if (at === 'read') { oz = 0.36; oy = 1.3; }
        else if (at === 'push') { oz = 0.62; }
        else if (at === 'lean') { ox = 0.22; oy = 0.88; roll = 0.45; }
        else if (at === 'ground') { ox = 0.62; }
        _o.position.set(
          wp.x + sx * ox * sc + fx * oz * sc,
          baseY + oy * sc,
          wp.z + sz * ox * sc + fz * oz * sc,
        );
        _o.rotation.set(0, wy, roll);
        _o.scale.setScalar(sc);
        _o.updateMatrix();
        setM(`prop:${c.prop}`, c);
      }
      if (c.lantern) {
        _o.position.set(
          wp.x + sx * 0.3 * sc + fx * 0.12 * sc,
          baseY + 0.62 * sc,
          wp.z + sz * 0.3 * sc + fz * 0.12 * sc,
        );
        _o.rotation.set(0, wy, 0);
        _o.scale.setScalar(sc);
        _o.updateMatrix(); setM('lantern', c);
      }
    }
    for (const b of banks.values()) b.mesh.instanceMatrix.needsUpdate = true;
  }

  return { group, update, assignDoors, setBreath, people: cast, count: cast.length };
}
