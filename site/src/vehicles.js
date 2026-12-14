// Cars and a bus on the town roads, plus chimney smoke. The world has to look lived in.
import { InstancedMesh, Object3D, Group, Color, Vector3, DynamicDrawUsage } from 'three';
import { PAL, pick } from './palette.js';
import { tint, place, box, cyl, merge } from './lowpoly.js';
import { makeRng, range, irange, chance } from './rng.js';
import { heightAt, ROADS, roadPoint } from './terrain.js';
import { bendPoint, bendYaw } from './bend.js';

const _o = new Object3D();
const _c = new Color();
const _v = new Vector3();

function carGeo(rng) {
  const parts = [];
  const L = 4.1, Wd = 1.74, H = 0.72;
  parts.push(tint(place(box(L, H, Wd), 0, H / 2 + 0.26, 0), 0xffffff, 0, rng));
  parts.push(tint(place(box(L * 0.52, 0.56, Wd * 0.9), -0.15, H + 0.52, 0), 0xffffff, 0, rng));
  for (const sx of [-1.3, 1.3]) for (const sz of [-1, 1])
    parts.push(tint(place(cyl(0.3, 0.3, 0.2, 8), sx, 0.3, sz * (Wd / 2 - 0.08), Math.PI / 2), 0x16181c, 0, rng));
  return merge(parts, 'car');
}
function carLightGeo() {
  const parts = [];
  for (const sz of [-1, 1]) {
    parts.push(tint(place(box(0.12, 0.17, 0.3), 2.0, 0.62, sz * 0.58), PAL.headlight));
    parts.push(tint(place(box(0.1, 0.14, 0.26), -2.05, 0.66, sz * 0.58), PAL.taillight));
  }
  return merge(parts, 'carlight');
}

export function buildTraffic(mats, count = 16) {
  const rng = makeRng(606);
  const group = new Group();
  const bodies = new InstancedMesh(carGeo(rng), mats.gloss, count);
  const lights = new InstancedMesh(carLightGeo(), mats.glow, count);
  for (const m of [bodies, lights]) {
    m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false;
  }
  bodies.castShadow = true; bodies.receiveShadow = true;
  group.add(bodies, lights);

  const cars = [];
  const drivable = ROADS.filter(r => r.name !== 'vorplatz');
  for (let i = 0; i < count; i++) {
    const road = drivable[i % drivable.length];
    cars.push({
      road, t: rng(), dir: chance(rng, 0.5) ? 1 : -1,
      speed: range(rng, 0.00055, 0.0013),
      lane: chance(rng, 0.5) ? 1 : -1,
      col: pick(PAL.carBody, rng),
    });
    _c.set(cars[i].col).convertSRGBToLinear();
    bodies.setColorAt(i, _c);
  }
  bodies.instanceColor.needsUpdate = true;

  const tmp = { x: 0, z: 0, a: 0 };
  function update(dt) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.t += c.speed * c.dir * dt * 60;
      if (c.t > 1) { c.t = 1; c.dir = -1; c.lane *= -1; }
      if (c.t < 0) { c.t = 0; c.dir = 1; c.lane *= -1; }
      roadPoint(c.road, c.t, tmp);
      const off = c.road.w * 0.24 * c.lane;
      const mx = tmp.x + Math.cos(tmp.a) * off;
      const mz = tmp.z - Math.sin(tmp.a) * off;
      bendPoint(mx, heightAt(mx, mz) + 0.04, mz, _v);
      _o.position.copy(_v);
      _o.rotation.set(0, tmp.a + (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) + bendYaw(mx), 0);
      _o.scale.setScalar(1);
      _o.updateMatrix();
      bodies.setMatrixAt(i, _o.matrix);
      lights.setMatrixAt(i, _o.matrix);
    }
    bodies.instanceMatrix.needsUpdate = true;
    lights.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group, update };
}
