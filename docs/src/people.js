// The crowd. Seven instanced meshes carry every figure, so a platform of two hundred people
// still costs seven draw calls. The camera is close enough to read a coat, a scarf, a hat and
// a suitcase, so the figures are built to be read at that distance: legs that swing when they
// walk, arms that go up, a scarf for a note of colour, and breath in the cold air.
//
// Anxiety and relief are carried by posture and timing, never by faces. Before: knots of
// people pressed to the platform edge, craning down the line, pacing a short beat, checking
// watches, shoulders up. After: they bounce, turn to each other, raise an arm, and stream
// to the doors.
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
const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// proportions, in metres, for a figure of scale 1
const LEG_H = 0.80;
const COAT_BOT = 0.70;
const COAT_TOP = 1.50;
const COAT_H = COAT_TOP - COAT_BOT;
const SHOULDER = 1.42;
const NECK = 1.50;
const HEAD_R = 0.118;
const HEAD_Y = NECK + HEAD_R * 0.95;

function coatGeo() {
  // squarer shoulders, flared hem: a winter overcoat, not a cone
  const parts = [];
  parts.push(place(cyl(0.195, 0.255, COAT_H, 8), 0, COAT_BOT + COAT_H / 2, 0));
  parts.push(place(cyl(0.21, 0.195, 0.16, 8), 0, COAT_TOP - 0.05, 0));   // shoulder yoke
  return tint(merge(parts, 'coat'), 0xffffff);
}
const headGeo = () => tint(place(ico(HEAD_R, 0), 0, HEAD_Y, 0), 0xffffff);
function hatGeo() {
  const parts = [];
  parts.push(place(cyl(0.155, 0.175, 0.14, 9), 0, HEAD_Y + HEAD_R * 0.85, 0));
  parts.push(place(cyl(0.1, 0.14, 0.1, 9), 0, HEAD_Y + HEAD_R * 0.85 + 0.11, 0));
  return tint(merge(parts, 'hat'), 0xffffff);
}
const scarfGeo = () => tint(merge([
  place(cyl(0.155, 0.155, 0.13, 9), 0, NECK - 0.03, 0),
  place(box(0.11, 0.34, 0.07), 0.0, NECK - 0.24, 0.13),
], 'scarf'), 0xffffff);
function armGeo() {
  const g = merge([
    place(cyl(0.056, 0.05, 0.52, 6), 0, -0.26, 0),
    place(sph(0.058, 6, 4), 0, -0.53, 0),           // mitten
  ], 'arm');
  return tint(g, 0xffffff);                          // pivot at the shoulder
}
function legGeo() {
  const g = merge([
    place(cyl(0.062, 0.055, LEG_H, 6), 0, -LEG_H / 2, 0),
    place(box(0.1, 0.07, 0.21), 0, -LEG_H + 0.035, 0.04),   // boot
  ], 'leg');
  return tint(g, 0xffffff);                          // pivot at the hip
}
function umbrellaGeo() {
  const parts = [];
  const R = 0.56, H = 0.2;
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
    const g = box(0.02, 0.02, 0.02);
    parts.push(g);   // placeholder, replaced below
  }
  parts.length = 0;
  parts.push(place(cone(R, H, 8), 0, 1.98, 0));
  parts.push(place(cyl(0.022, 0.022, 0.75, 5), 0, 1.6, 0));
  return tint(merge(parts, 'umb'), 0xffffff);
}

const bagGeo = () => tint(merge([
  place(box(0.3, 0.24, 0.14), 0, 0, 0),
  place(box(0.09, 0.05, 0.03), 0, 0.14, 0),
], 'bag'), 0xffffff);

function instanced(geo, n, mat, shadow = true) {
  const m = new InstancedMesh(geo, mat, n);
  m.castShadow = shadow; m.receiveShadow = shadow;
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.frustumCulled = false;
  return m;
}

export function buildPeople(mats, opts = {}) {
  const rng = makeRng(opts.seed ?? 31337);
  const nPlat = opts.platform ?? 150;
  const nTown = opts.town ?? 54;
  const N = nPlat + nTown;

  const group = new Group();
  const coat = instanced(coatGeo(), N, mats.solid);
  const head = instanced(headGeo(), N, mats.solid);
  const hat = instanced(hatGeo(), N, mats.solid);
  const scarf = instanced(scarfGeo(), N, mats.solid);
  const arms = instanced(armGeo(), N * 2, mats.solid);
  const legs = instanced(legGeo(), N * 2, mats.solid);
  const bags = instanced(bagGeo(), N, mats.solid);
  const umbrellas = instanced(umbrellaGeo(), N, mats.solid);
  group.add(coat, head, hat, scarf, arms, legs, bags, umbrellas);

  // Cluster seeds. A crowd is knots of two to six people with real gaps between them, some
  // pressed to the edge and some hanging back by the doors. The gaps make it read as a crowd.
  const clusters = [];
  {
    const SPAN = W.platX1 - 8 - (W.platX0 + 8);
    let cx = W.platX0 + 8 + rng() * 6;
    while (cx < W.platX1 - 8) {
      const edge = Math.pow(rng(), 1.05);
      clusters.push({
        x: cx,
        z: W.platZ0 + 0.8 + edge * (W.platZ1 - W.platZ0 - 2.2),
        r: range(rng, 1.0, 3.0),
        weight: 0.4 + clamp01(1 - Math.abs(cx + 4) / (SPAN * 0.6)) * 0.9,
      });
      cx += range(rng, 2.6, 8.0);
    }
  }
  const totalW = clusters.reduce((a, c) => a + Math.max(0.15, c.weight), 0);

  const people = [];
  for (let i = 0; i < N; i++) {
    const onPlat = i < nPlat;
    let x, z, y, face;
    if (onPlat) {
      let pickv = rng() * totalW, c = clusters[0];
      for (const cc of clusters) { pickv -= Math.max(0.15, cc.weight); if (pickv <= 0) { c = cc; break; } }
      x = c.x + (rng() + rng() - 1) * c.r;
      z = c.z + (rng() + rng() - 1) * c.r * 0.9;
      z = Math.min(W.platZ1 - 1.0, Math.max(W.platZ0 + 0.7, z));
      x = Math.min(W.platX1 - 4, Math.max(W.platX0 + 4, x));
      y = W.platTop;
      face = -Math.PI / 2 + range(rng, -0.45, 0.45);
      if (chance(rng, 0.2)) face += Math.PI * range(rng, 0.55, 1.45);   // turned inward, talking
    } else {
      const road = ROADS[irange(rng, 0, ROADS.length - 1)];
      const p = roadPoint(road, rng());
      const side = chance(rng, 0.5) ? 1 : -1;
      x = p.x + Math.cos(p.a) * side * (road.w / 2 + 1.1);
      z = p.z - Math.sin(p.a) * side * (road.w / 2 + 1.1);
      y = heightAt(x, z);
      face = rng() * Math.PI * 2;
    }
    const child = chance(rng, 0.13);
    people.push({
      onPlat, x, z, y, face,
      scale: range(rng, 0.96, 1.07) * (child ? 0.72 : 1),
      hx: x, hz: z,
      coat: pick(PAL.coats, rng),
      skin: pick(PAL.skin, rng),
      hat: chance(rng, 0.66) ? pick(PAL.hats, rng) : null,
      scarf: chance(rng, 0.58) ? pick(PAL.hats, rng) : null,
      bag: chance(rng, 0.46),
      umbrella: chance(rng, 0.1),
      stroll: chance(rng, 0.14) ? { from: x - range(rng, 6, 16), to: x + range(rng, 6, 16), t: rng(), dir: chance(rng, 0.5) ? 1 : -1, v: range(rng, 0.16, 0.34) } : null,
      girth: range(rng, 0.86, 1.2),          // not everyone is the same width
      hunch: range(rng, 0.0, 0.055),         // shoulders up against the cold
      phase: rng() * Math.PI * 2,
      rate: range(rng, 0.72, 1.4),
      pace: chance(rng, 0.26) ? range(rng, 1.2, 3.0) : 0,
      peek: rng(),
      watch: chance(rng, 0.3),
      breath: chance(rng, 0.55) ? range(rng, 2.4, 6.5) : 0,
      breathT: rng() * 5,
      doorIdx: -1, queue: 0,
      walkT: rng(), walkDir: chance(rng, 0.5) ? 1 : -1,
      road: !onPlat ? ROADS[irange(rng, 0, ROADS.length - 1)] : null,
      cheer: rng(),
      stance: chance(rng, 0.5) ? 1 : -1,
    });
  }

  for (let i = 0; i < N; i++) {
    const p = people[i];
    _c.set(p.coat).convertSRGBToLinear(); coat.setColorAt(i, _c);
    _c.set(p.skin).convertSRGBToLinear(); head.setColorAt(i, _c);
    _c.set(p.coat).convertSRGBToLinear().multiplyScalar(0.88);
    arms.setColorAt(i * 2, _c); arms.setColorAt(i * 2 + 1, _c);
    _c.set(0x23262e).convertSRGBToLinear();
    legs.setColorAt(i * 2, _c); legs.setColorAt(i * 2 + 1, _c);
    _c.set(p.hat ?? 0x000000).convertSRGBToLinear(); hat.setColorAt(i, _c);
    _c.set(p.scarf ?? 0x000000).convertSRGBToLinear(); scarf.setColorAt(i, _c);
    _c.set(p.bag ? pick([0x8a4a30, 0x3f5f8a, 0x2f6b4c, 0xb8863c, 0x6b4a8a, 0xc45040, 0x4a4a52], rng) : 0x000000).convertSRGBToLinear();
    bags.setColorAt(i, _c);
    _c.set(p.umbrella ? pick(PAL.umbrella, rng) : 0x000000).convertSRGBToLinear();
    umbrellas.setColorAt(i, _c);
  }
  for (const m of [coat, head, hat, scarf, arms, legs, bags, umbrellas]) m.instanceColor.needsUpdate = true;

  const HIDE = 1e-4;
  let doorXs = [];

  function assignDoors(xs) {
    doorXs = xs.slice();
    if (!doorXs.length) return;
    const counts = new Array(doorXs.length).fill(0);
    const plat = people.filter(p => p.onPlat);
    plat.sort((a, b) => a.x - b.x);
    for (const p of plat) {
      let best = 0, bd = 1e9;
      for (let d = 0; d < doorXs.length; d++) {
        const dd = Math.abs(doorXs[d] - p.x) + counts[d] * 1.4;
        if (dd < bd) { bd = dd; best = d; }
      }
      p.doorIdx = best; p.queue = counts[best]++;
    }
  }

  const tmp = { x: 0, z: 0, a: 0 };
  let breathSink = null;
  const setBreath = (fn) => { breathSink = fn; };

  function hideInstance(i) {
    _o.position.set(0, -999, 0); _o.scale.setScalar(HIDE); _o.rotation.set(0, 0, 0);
    _o.updateMatrix();
    coat.setMatrixAt(i, _o.matrix); head.setMatrixAt(i, _o.matrix); hat.setMatrixAt(i, _o.matrix);
    scarf.setMatrixAt(i, _o.matrix); bags.setMatrixAt(i, _o.matrix); umbrellas.setMatrixAt(i, _o.matrix);
    arms.setMatrixAt(i * 2, _o.matrix); arms.setMatrixAt(i * 2 + 1, _o.matrix);
    legs.setMatrixAt(i * 2, _o.matrix); legs.setMatrixAt(i * 2 + 1, _o.matrix);
  }

  /**
   * @param mood     0 anxious waiting, 1 the train is here and they are happy
   * @param board    0..1 boarding progress
   * @param approach 0..1 how close the train is
   */
  function update(t, mood, board, approach, dt = 0.016) {
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      let px = p.x, pz = p.z, py = p.y, yaw = p.face;
      let lean = 0, bob = 0, armL = 0, armR = 0, legL = 0, legR = 0;
      let sc = p.scale, crouch = 0, stepOut = 0;

      if (!p.onPlat) {
        p.walkT += 0.0019 * p.rate * p.walkDir;
        if (p.walkT > 1) { p.walkT = 1; p.walkDir = -1; }
        if (p.walkT < 0) { p.walkT = 0; p.walkDir = 1; }
        roadPoint(p.road, p.walkT, tmp);
        const side = (i % 2 ? 1 : -1);
        px = tmp.x + Math.cos(tmp.a) * side * (p.road.w / 2 + 1.0);
        pz = tmp.z - Math.sin(tmp.a) * side * (p.road.w / 2 + 1.0);
        py = heightAt(px, pz);
        yaw = tmp.a + (p.walkDir > 0 ? 0 : Math.PI);
        const g = t * 4.6 * p.rate + p.phase;
        bob = Math.abs(Math.sin(g)) * 0.035;
        legL = Math.sin(g) * 0.46; legR = -legL;
        armL = -legL * 0.6; armR = -armL;
      } else if (board > 0 && p.doorIdx >= 0) {
        const slot = p.queue;
        const start = slot * 0.05;
        const tt = clamp01((board - start) / 0.4);
        const dx = doorXs[p.doorIdx];
        const qz = W.platZ0 + 1.15;
        const tgtX = dx + (slot % 3 - 1) * 0.4;
        const walk = Math.min(1, tt * 1.7);
        px = p.hx + (tgtX - p.hx) * ease(walk);
        pz = p.hz + (qz - p.hz) * ease(walk);
        const moving = walk > 0.02 && walk < 0.985;
        if (moving) {
          const g = t * 6.2 * p.rate + p.phase;
          bob = Math.abs(Math.sin(g)) * 0.045;
          legL = Math.sin(g) * 0.62; legR = -legL;
          armL = -legL * 0.7; armR = -armL;
          yaw = Math.atan2(tgtX - px, qz - pz);
        } else {
          yaw = Math.PI;                       // squared up to the carriage
          const g = t * 2.6 * p.rate + p.phase;
          bob = Math.max(0, Math.sin(g * 2)) * 0.04 * p.cheer;
          if (p.cheer > 0.62) armL = -1.85 + Math.sin(g * 2) * 0.22;
        }
        if (tt >= 1) {
          // step up into the carriage, then gone
          const climb = clamp01((board - start - 0.4) / 0.075);
          if (climb > 0) {
            py = W.platTop + climb * 0.55;
            pz = qz - climb * 1.5;
            legL = 0.75 * climb; legR = -0.2 * climb;
            armL = -0.9 * climb;
            sc = p.scale * (1 - climb * 0.85);
            if (climb >= 0.999) { hideInstance(i); continue; }
          }
        }
      } else if (p.stroll && board <= 0) {
        // walking the length of the platform, turning at each end
        const st = p.stroll;
        st.t += dt * st.v * st.dir * 0.1;
        if (st.t > 1) { st.t = 1; st.dir = -1; }
        if (st.t < 0) { st.t = 0; st.dir = 1; }
        px = st.from + (st.to - st.from) * st.t;
        pz = p.hz;
        yaw = st.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        const g = t * 4.2 * p.rate + p.phase;
        bob = Math.abs(Math.sin(g)) * 0.035;
        legL = Math.sin(g) * 0.5; legR = -legL;
        armL = -legL * 0.62; armR = -armL;
        if (mood > 0) {
          const g3 = t * 4.0 * p.rate + p.phase;
          bob += Math.max(0, Math.sin(g3)) * 0.06 * mood;
          if (p.cheer > 0.5) armL = -1.6 * mood;
        }
      } else {
        const g = t * 1.4 * p.rate + p.phase;
        const anx = 1 - mood;

        // weight on one leg, then the other: the standing-too-long shuffle
        const shift = Math.sin(g * 0.8) * p.stance;
        legL = shift * 0.09; legR = -shift * 0.05;
        crouch = (1 - Math.abs(shift)) * 0.012;

        if (p.pace > 0) {
          const ph = t * 0.5 * p.rate + p.phase;
          const pv = Math.sin(ph);
          px = p.hx + pv * p.pace * anx;
          const dirSign = Math.cos(ph);
          yaw = p.face + (dirSign > 0 ? 0 : Math.PI);
          const g2 = t * 4.4 * p.rate + p.phase;
          const speed = Math.abs(dirSign) * anx;
          bob = Math.abs(Math.sin(g2)) * 0.03 * speed;
          legL = Math.sin(g2) * 0.5 * speed; legR = -legL;
          armL = -legL * 0.6; armR = -armL;
        }

        // craning down the line: lean out over the edge, shift a foot forward, then back
        const peek = Math.max(0, Math.sin(t * 0.34 * p.rate + p.peek * 6.283));
        lean = peek * 0.19 * anx;
        pz = p.hz - peek * 0.3 * anx;
        stepOut = peek * anx;
        if (!p.pace) { legL += stepOut * 0.3; legR -= stepOut * 0.12; }

        // checking a watch: the arm comes up and the head goes down with it
        if (p.watch) {
          const wv = Math.max(0, Math.sin(t * 0.27 * p.rate + p.phase * 1.7) - 0.74) / 0.26;
          armR = -wv * 1.5;
          armL = -wv * 0.5;
          lean += wv * 0.13;
        }

        // the train is close: a step back from the edge and a turn toward it
        if (approach > 0) {
          pz += approach * 1.05;
          yaw = p.face + approach * 0.62;
          legL *= 1 - approach * 0.5; legR *= 1 - approach * 0.5;
        }

        // relief
        if (mood > 0) {
          const g3 = t * 4.0 * p.rate + p.phase;
          const hop = Math.max(0, Math.sin(g3));
          bob += hop * 0.085 * mood * (0.5 + p.cheer);
          legL += hop * 0.3 * mood; legR += hop * 0.3 * mood;
          if (p.cheer > 0.46) armL = -1.75 * mood + Math.sin(g3) * 0.28 * mood;
          if (p.cheer > 0.8) armR = -1.68 * mood - Math.sin(g3) * 0.28 * mood;
          lean *= 0.25;
        }
        yaw += Math.sin(g) * 0.05 * (0.4 + anx);

        // breath in the cold: a small puff every few seconds, more often when anxious
        if (p.breath && breathSink) {
          p.breathT -= dt * (0.85 + anx * 0.55 + mood * 0.5);
          if (p.breathT <= 0) {
            p.breathT = p.breath;
            bendPoint(px, py + HEAD_Y * sc, pz, _v);
            breathSink(_v.x, _v.y, _v.z, yaw + bendYaw(px));
          }
        }
      }

      const wp = bendPoint(px, py, pz, _v);
      const wy = yaw + bendYaw(px);
      const sx = Math.cos(wy), sz = -Math.sin(wy);      // the figure's own right
      const fx = Math.sin(wy), fz = Math.cos(wy);       // the figure's own forward
      const baseY = wp.y + bob - crouch;

      // legs: pivot at the hip
      const hipY = baseY + (COAT_BOT + 0.06) * sc;
      for (const [k, ang] of [[0, legL], [1, legR]]) {
        const off = (k ? 0.085 : -0.085) * sc;
        _o.position.set(wp.x + sx * off, hipY, wp.z + sz * off);
        _o.rotation.set(ang, wy, 0);
        _o.scale.setScalar(sc);
        _o.updateMatrix(); legs.setMatrixAt(i * 2 + k, _o.matrix);
      }
      // coat, head, hat, scarf share the body transform; girth widens the body only
      _o.position.set(wp.x, baseY - p.hunch * sc, wp.z);
      _o.rotation.set(lean, wy, 0);
      _o.scale.set(sc * p.girth, sc, sc * p.girth);
      _o.updateMatrix();
      coat.setMatrixAt(i, _o.matrix);
      _o.scale.setScalar(sc);
      _o.position.set(wp.x, baseY, wp.z);
      _o.updateMatrix();
      head.setMatrixAt(i, _o.matrix);
      if (p.scarf) scarf.setMatrixAt(i, _o.matrix);
      else { _o.scale.setScalar(HIDE); _o.updateMatrix(); scarf.setMatrixAt(i, _o.matrix); _o.scale.setScalar(sc); _o.updateMatrix(); }
      if (p.hat) hat.setMatrixAt(i, _o.matrix);
      else { _o.scale.setScalar(HIDE); _o.updateMatrix(); hat.setMatrixAt(i, _o.matrix); }
      // arms: pivot at the shoulder
      const shY = baseY + SHOULDER * sc;
      for (const [k, ang] of [[0, armL], [1, armR]]) {
        const off = (k ? 0.225 : -0.225) * sc;
        _o.position.set(wp.x + sx * off, shY, wp.z + sz * off);
        _o.rotation.set(ang, wy, 0);
        _o.scale.setScalar(sc);
        _o.updateMatrix(); arms.setMatrixAt(i * 2 + k, _o.matrix);
      }
      // a case or a bundle, carried low on one side
      if (p.bag) {
        const drop = baseY + (0.62 + Math.max(0, armR) * 0.1) * sc;
        _o.position.set(wp.x + sx * 0.3 * sc + fx * 0.04, drop, wp.z + sz * 0.3 * sc + fz * 0.04);
        _o.rotation.set(0, wy, 0); _o.scale.setScalar(sc);
        _o.updateMatrix(); bags.setMatrixAt(i, _o.matrix);
      } else {
        _o.scale.setScalar(HIDE); _o.updateMatrix(); bags.setMatrixAt(i, _o.matrix);
      }
      if (p.umbrella) {
        _o.position.set(wp.x + sx * 0.1 * sc, baseY, wp.z + sz * 0.1 * sc);
        _o.rotation.set(lean * 0.6, wy, Math.sin(p.phase) * 0.12);
        _o.scale.setScalar(sc);
        _o.updateMatrix(); umbrellas.setMatrixAt(i, _o.matrix);
      } else {
        _o.scale.setScalar(HIDE); _o.updateMatrix(); umbrellas.setMatrixAt(i, _o.matrix);
      }
    }
    for (const m of [coat, head, hat, scarf, arms, legs, bags, umbrellas]) m.instanceMatrix.needsUpdate = true;
  }

  return { group, update, assignDoors, setBreath, people, count: N };
}
