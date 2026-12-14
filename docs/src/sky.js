// Pre-dawn sky: a graded dome, a low sunrise band in the direction the train comes from,
// the last stars, and a thin crescent moon on the opposite side.
import {
  SphereGeometry, BufferAttribute, Mesh, MeshBasicMaterial, BackSide, Color,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, Group, AdditiveBlending,
  CircleGeometry,
} from 'three';
import { PAL } from './palette.js';
import { makeRng, range, chance } from './rng.js';

export function buildSky({ glowAzimuth = -Math.PI * 0.5, radius = 2100, fogColor = PAL.fogFar } = {}) {
  const group = new Group();
  const geo = new SphereGeometry(radius, 48, 32);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const zenith = new Color(PAL.skyZenith).convertSRGBToLinear();
  const horizon = new Color(PAL.skyHorizon).convertSRGBToLinear();
  const glow = new Color(PAL.skyGlow).convertSRGBToLinear();
  const haze = new Color(fogColor).convertSRGBToLinear();
  const gx = Math.cos(glowAzimuth), gz = Math.sin(glowAzimuth);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = Math.max(0, Math.min(1, y / radius));            // 0 horizon, 1 zenith
    const t = Math.pow(h, 0.52);
    let r = horizon.r + (zenith.r - horizon.r) * t;
    let g = horizon.g + (zenith.g - horizon.g) * t;
    let b = horizon.b + (zenith.b - horizon.b) * t;
    // sunrise band: strongest at the horizon, in one direction only
    const len = Math.hypot(x, z) || 1;
    const dir = (x / len) * gx + (z / len) * gz;               // -1..1
    const band = Math.pow(Math.max(0, dir), 3.2) * Math.pow(Math.max(0, 1 - h * 4.0), 2.4);
    r += glow.r * band * 0.46; g += glow.g * band * 0.44; b += glow.b * band * 0.34;
    // a touch of lift right at the horizon all round, which is what haze does
    // The last few degrees above the horizon are pulled to the fog colour, so the distant
    // ground and the sky meet without a seam and the sunrise reads as haze, not as a stripe.
    const hz = Math.pow(Math.max(0, 1 - h * 7.5), 2.0);
    r = r + (haze.r - r) * hz * 0.92;
    g = g + (haze.g - g) * hz * 0.92;
    b = b + (haze.b - b) * hz * 0.92;
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new BufferAttribute(col, 3));
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  const dome = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false, toneMapped: false }));
  dome.renderOrder = -1000;
  dome.frustumCulled = false;
  group.add(dome);

  // the last stars, thinning toward the brightening horizon
  const rng = makeRng(31);
  const sp = [], sc = [];
  for (let i = 0; i < 420; i++) {
    const u = rng() * Math.PI * 2;
    const v = Math.pow(rng(), 0.55);
    const y = v;
    const rr = Math.sqrt(1 - y * y);
    const x = Math.cos(u) * rr, z = Math.sin(u) * rr;
    const dir = x * gx + z * gz;
    if (rng() < Math.max(0, dir) * 0.8 + (1 - v) * 0.55) continue;   // washed out near the glow
    const R = radius * 0.94;
    sp.push(x * R, y * R, z * R);
    const b = range(rng, 0.25, 1.0);
    const warm = chance(rng, 0.2);
    sc.push(b * (warm ? 1.0 : 0.82), b * 0.9, b * (warm ? 0.82 : 1.0));
  }
  const sg = new BufferGeometry();
  sg.setAttribute('position', new Float32BufferAttribute(sp, 3));
  sg.setAttribute('color', new Float32BufferAttribute(sc, 3));
  const stars = new Points(sg, new PointsMaterial({
    size: radius * 0.0022, vertexColors: true, sizeAttenuation: true,
    transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false,
    blending: AdditiveBlending,
  }));
  stars.renderOrder = -999;
  stars.frustumCulled = false;
  group.add(stars);

  // waning crescent, low and opposite the glow
  const moonA = glowAzimuth + Math.PI * 0.72;
  const mR = radius * 0.9, mEl = 0.86;
  const disc = new Mesh(new CircleGeometry(radius * 0.0062, 20),
    new MeshBasicMaterial({ color: 0xdfe6f2, fog: false, toneMapped: false, depthWrite: false, transparent: true, opacity: 0.92 }));
  disc.position.set(Math.cos(moonA) * mR * Math.cos(mEl), mR * Math.sin(mEl), Math.sin(moonA) * mR * Math.cos(mEl));
  disc.lookAt(0, 0, 0);
  disc.renderOrder = -998;
  group.add(disc);
  const bite = new Mesh(new CircleGeometry(radius * 0.0056, 20),
    new MeshBasicMaterial({ color: new Color(PAL.skyZenith).multiplyScalar(1.1), fog: false, toneMapped: false, depthWrite: false, transparent: true, opacity: 0.98 }));
  bite.position.copy(disc.position).multiplyScalar(0.999);
  bite.lookAt(0, 0, 0);
  bite.translateX(radius * 0.0027); bite.translateY(radius * 0.0012);
  bite.renderOrder = -997;
  group.add(bite);

  group.frustumCulled = false;
  return { group, dome, stars };
}
