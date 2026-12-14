// Geometry kit. Everything is built as a tinted BufferGeometry and merged, so a town of
// a few hundred buildings costs a handful of draw calls.
import {
  BoxGeometry, CylinderGeometry, ConeGeometry, IcosahedronGeometry, SphereGeometry,
  PlaneGeometry, BufferGeometry, BufferAttribute, Float32BufferAttribute, Matrix4,
  Euler, Vector3, Color, MeshStandardMaterial, MeshBasicMaterial, Mesh, DoubleSide,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C } from './palette.js';

const _m = new Matrix4();
const _e = new Euler();
const _c = new Color();

/** Give a geometry a per-vertex colour (linear space) so it can be merged. */
export function tint(geo, hex, jitter = 0, rng = null) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  _c.set(hex).convertSRGBToLinear();
  let r = _c.r, g = _c.g, b = _c.b;
  for (let i = 0; i < n; i++) {
    let j = 1;
    if (jitter && rng) j = 1 + (rng() - 0.5) * 2 * jitter;
    arr[i * 3] = r * j; arr[i * 3 + 1] = g * j; arr[i * 3 + 2] = b * j;
  }
  geo.setAttribute('color', new BufferAttribute(arr, 3));
  return geo;
}

/** Per-face colour variation: breaks the "one flat colour" plastic look. */
export function faceJitter(geo, amount = 0.06, rng = Math.random) {
  const col = geo.attributes.color;
  if (!col) return geo;
  const n = col.count;
  for (let i = 0; i < n; i += 3) {
    const j = 1 + (rng() - 0.5) * 2 * amount;
    for (let k = 0; k < 3 && i + k < n; k++) {
      col.setXYZ(i + k, col.getX(i + k) * j, col.getY(i + k) * j, col.getZ(i + k) * j);
    }
  }
  col.needsUpdate = true;
  return geo;
}

/** Vertical gradient baked into vertex colours: darker at the base, lighter up top. */
export function gradeY(geo, y0, y1, lowMul = 0.78, highMul = 1.06) {
  const pos = geo.attributes.position, col = geo.attributes.color;
  if (!col) return geo;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - y0) / Math.max(1e-6, y1 - y0)));
    const m = lowMul + (highMul - lowMul) * t;
    col.setXYZ(i, col.getX(i) * m, col.getY(i) * m, col.getZ(i) * m);
  }
  col.needsUpdate = true;
  return geo;
}

export function stripUV(geo) { geo.deleteAttribute('uv'); geo.deleteAttribute('uv1'); return geo; }

export function place(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz);
  _m.makeRotationFromEuler(_e);
  _m.scale(new Vector3(sx, sy, sz));
  _m.setPosition(x, y, z);
  geo.applyMatrix4(_m);
  return geo;
}

// Everything is kept non-indexed: flat shading, per-face colour jitter and merging all
// depend on each triangle owning its own three vertices.
export function noIdx(g) {
  if (!g.index) return g;
  const n = g.toNonIndexed();
  g.dispose();
  return n;
}
export const box = (w, h, d) => noIdx(new BoxGeometry(w, h, d));
export const cyl = (rt, rb, h, seg = 7) => noIdx(new CylinderGeometry(rt, rb, h, seg, 1, false));
export const cone = (r, h, seg = 6) => noIdx(new ConeGeometry(r, h, seg, 1));
export const ico = (r, det = 0) => noIdx(new IcosahedronGeometry(r, det));
export const sph = (r, w = 6, h = 4) => noIdx(new SphereGeometry(r, w, h));

/** A gabled roof: two slopes, open underneath. w across the ridge, d along it. */
export function gable(w, h, d, overhang = 0) {
  const W = w / 2 + overhang, D = d / 2 + overhang;
  const v = [
    -W, 0, -D,  W, 0, -D,  W, 0, D,  -W, 0, D, // eaves
    0, h, -D,   0, h, D,                        // ridge
  ];
  const f = [
    0, 4, 5, 0, 5, 3,   // left slope
    1, 2, 5, 1, 5, 4,   // right slope
    0, 1, 4,            // gable end (back)
    3, 5, 2,            // gable end (front)
  ];
  const g = new BufferGeometry();
  const pos = [];
  for (const i of f) pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A hip roof: four slopes meeting in a short ridge. */
export function hip(w, h, d, ridgeFrac = 0.4, overhang = 0) {
  const W = w / 2 + overhang, D = d / 2 + overhang, R = (d * ridgeFrac) / 2;
  const v = [-W, 0, -D, W, 0, -D, W, 0, D, -W, 0, D, 0, h, -R, 0, h, R];
  const f = [0, 4, 5, 0, 5, 3, 1, 2, 5, 1, 5, 4, 0, 1, 4, 3, 5, 2];
  const g = new BufferGeometry();
  const pos = [];
  for (const i of f) pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Slightly irregular prism: a low-poly rock / snow drift. */
export function lump(r, h, seg, rng, wob = 0.3) {
  const g = noIdx(new CylinderGeometry(r * 0.35, r, h, seg, 1, false));
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) * (1 + (rng() - 0.5) * wob));
    pos.setZ(i, pos.getZ(i) * (1 + (rng() - 0.5) * wob));
    pos.setY(i, pos.getY(i) * (1 + (rng() - 0.5) * wob * 0.5));
  }
  g.computeVertexNormals();
  return g;
}

export function merge(list, name = '') {
  const clean = list.filter(Boolean).map(noIdx);
  if (!clean.length) return null;
  for (const c of clean) { c.deleteAttribute('uv'); c.deleteAttribute('uv1'); if (!c.attributes.normal) c.computeVertexNormals(); }
  const g = mergeGeometries(clean, false);
  if (!g) { console.warn('merge failed', name, clean.length); return null; }
  for (const c of clean) c.dispose();
  g.computeBoundingSphere();
  return g;
}

// ---- shared materials -------------------------------------------------------

// Lit surfaces and emissive surfaces need separate exposures. Snow before sunrise is a mid
// blue-grey, not white; pulling every lit material down by this factor while leaving the
// lamps and the windows alone is what makes the lights the brightest thing in the frame.
export const LIT_GAIN = 0.68;

export function makeMaterials() {
  const solid = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0.0,
  });
  const metal = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.3, metalness: 0.92,
  });
  // The engine gets three materials, not one: lacquered crimson, satin-black
  // smokebox, polished brass. The smokebox being less glossy than the body is the
  // detail that stops a model locomotive reading as a toy.
  const gloss = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.3, metalness: 0.08,
  });
  const satin = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.12,
  });
  // Emissive surfaces bypass the scene's exposure, so they get their own trim or the
  // windows clip to flat yellow slabs.
  const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  glow.color.setScalar(0.56);
  const glowSoft = new MeshBasicMaterial({
    vertexColors: true, toneMapped: false, transparent: true, opacity: 0.5, depthWrite: false,
  });
  // Glazed canopy roof. A solid roof over the platform is a black lid from a bird-eye
  // camera and it hides the only thing the picture is about; a glass one is also what these
  // stations actually had.
  const glass = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.14, metalness: 0.0,
    transparent: true, opacity: 0.13, depthWrite: false,
  });
  const foliage = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 1.0, metalness: 0.0, side: DoubleSide,
  });
  // The engine is the hero object and it is lacquered, not matt snow: it keeps far more of
  // its own albedo than the landscape does, or the crimson reads as black at this light level.
  for (const m of [solid, foliage]) m.color.setScalar(LIT_GAIN);
  satin.color.setScalar(LIT_GAIN * 1.7);
  gloss.color.setScalar(LIT_GAIN * 2.3);
  metal.color.setScalar(LIT_GAIN * 2.3);
  glass.color.setScalar(LIT_GAIN * 2.2);
  return { solid, metal, gloss, satin, glass, glow, glowSoft, foliage };
}

export function meshOf(geo, mat, { shadow = true, receive = true } = {}) {
  if (!geo) return null;
  const m = new Mesh(geo, mat);
  m.castShadow = shadow; m.receiveShadow = receive;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  return m;
}
