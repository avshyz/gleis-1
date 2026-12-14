// Steam and smoke, built from low-poly spheres. Diegetic: exhaust from the funnel,
// a drift from the cylinder cocks, chimney smoke over the town. No decorative puffs.
import { InstancedMesh, Object3D, Group, Color, DynamicDrawUsage, MeshBasicMaterial, NormalBlending } from 'three';
import { PAL } from './palette.js';
import { ico } from './lowpoly.js';
import { makeRng, range } from './rng.js';

const _o = new Object3D();
const _c = new Color();

export function makeSteamMaterial() {
  // Unlit on purpose. Steam lit by a Lambert term turns the colour of the sky, which at
  // blue hour means blue boulders; a basic material lets the per-instance colour carry
  // both the exhaust's own brightness and its fade into the air.
  return new MeshBasicMaterial({
    transparent: true, opacity: 0.22, depthWrite: false,
    blending: NormalBlending, toneMapped: true, fog: true,
  });
}

export function buildSteam(max = 320) {
  // more, smaller puffs read as a plume; a few big ones read as rocks
  const mat = makeSteamMaterial();
  const mesh = new InstancedMesh(ico(1, 1), mat, max);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  const group = new Group();
  group.add(mesh);

  const rng = makeRng(1212);
  const P = [];
  for (let i = 0; i < max; i++) P.push({ life: -1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r0: 1, r1: 2, ttl: 1, hot: 0, spin: 0 });
  let cursor = 0;

  function emit(x, y, z, opts = {}) {
    const p = P[cursor]; cursor = (cursor + 1) % max;
    p.life = 0;
    p.x = x + range(rng, -0.1, 0.1);
    p.y = y; p.z = z + range(rng, -0.1, 0.1);
    p.vx = (opts.vx ?? 0) + range(rng, -0.25, 0.25);
    p.vy = (opts.vy ?? 1.8) * range(rng, 0.78, 1.28);
    p.vz = (opts.vz ?? 0) + range(rng, -0.25, 0.25);
    const sv = range(rng, 0.72, 1.35);           // no two puffs the same size
    p.r0 = (opts.r0 ?? 0.22) * sv;
    p.r1 = (opts.r1 ?? 1.25) * sv;
    p.ttl = (opts.ttl ?? 2.1) * range(rng, 0.82, 1.2);
    p.hot = opts.hot ?? 1;     // 1 = white steam, 0 = dark smoke
    p.spin = range(rng, -1.2, 1.2);
  }

  const white = new Color(PAL.steam).convertSRGBToLinear();
  const dark = new Color(PAL.smoke).convertSRGBToLinear();
  const air = new Color(PAL.fogFar).convertSRGBToLinear().multiplyScalar(0.9);
  let colorDirty = true;

  function update(dt, wind = 0.5) {
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.life < 0) {
        _o.position.set(0, -999, 0); _o.scale.setScalar(0.0001); _o.updateMatrix();
        mesh.setMatrixAt(i, _o.matrix);
        continue;
      }
      p.life += dt;
      const t = p.life / p.ttl;
      if (t >= 1) { p.life = -1; continue; }
      p.vy += -1.25 * dt;              // cools and slows fast
      p.vy = Math.max(p.vy, 0.12);
      p.x += (p.vx + wind) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - 0.6 * dt; p.vz *= 1 - 0.6 * dt;
      const r = p.r0 + (p.r1 - p.r0) * Math.pow(t, 0.55);
      const fade = t < 0.1 ? t / 0.1 : 1 - Math.pow((t - 0.1) / 0.9, 1.25);
      _o.position.set(p.x, p.y, p.z);
      _o.rotation.set(p.spin * p.life, p.spin * p.life * 0.7, 0);
      _o.scale.setScalar(Math.max(0.0001, r));
      _o.updateMatrix();
      mesh.setMatrixAt(i, _o.matrix);
      // fade toward the air rather than toward black, so a thinning puff never looks sooty
      _c.copy(p.hot > 0.5 ? white : dark).lerp(air, 1 - fade * 0.92);
      mesh.setColorAt(i, _c);
      colorDirty = true;
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && mesh.instanceColor) { mesh.instanceColor.needsUpdate = true; colorDirty = false; }
  }

  return { group, mesh, emit, update };
}
