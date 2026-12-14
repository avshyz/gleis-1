import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Vector3, Color,
  HemisphereLight, DirectionalLight, PointLight, SpotLight, Object3D,
  FogExp2, ACESFilmicToneMapping, SRGBColorSpace, PCFShadowMap, MathUtils,
} from 'three';
import { PAL } from './palette.js';
import { makeMaterials, meshOf, tint, place, box, cyl, merge } from './lowpoly.js';
import { makeRng } from './rng.js';
import { WORLD, buildGround, buildFarGround, buildRoads, heightAt } from './terrain.js';
import { bendGeometry, bendPoint, bendYaw, BEND_R } from './bend.js';
import { buildTown } from './town.js';
import { buildNature } from './nature.js';
import { buildTrack, buildPlatform, buildStationBuilding, buildRailFurniture } from './station.js';
import { buildTrain, LOCO } from './train.js';
import { buildPeople } from './people.js';
import { buildTraffic } from './vehicles.js';
import { buildSteam } from './steam.js';
import { buildSky } from './sky.js';
import { makePostFX } from './postfx.js';
import { mountCountdown, remaining } from './countdown.js';
import { makeSequence, TIMING } from './sequence.js';
import { SHOTS, SHOTS_PORTRAIT } from './camera.js';
import { makeAudio } from './audio.js';

const GLOW_AZ = Math.PI;        // the sunrise band sits where the track vanishes

// ---------------------------------------------------------------- device tier
const ua = navigator.userAgent;
const coarse = matchMedia('(pointer: coarse)').matches;
const small = Math.min(innerWidth, innerHeight) < 560;
const mem = navigator.deviceMemory ?? 4;
const MOBILE = coarse || small || /Android|iPhone|iPad|iPod/i.test(ua);
const LOW = MOBILE && (mem <= 3 || /Android/i.test(ua));

// The cost here is fill rate, not geometry, so what matters is the total pixel count rather
// than the device pixel ratio on its own: a 2x ratio on a large window is four times the work
// of the same ratio on a small one. Budget the pixels and derive the ratio from the window.
const PIXEL_BUDGET = LOW ? 1.25e6 : (MOBILE ? 1.9e6 : 2.6e6);
function ratioFor(w, h) {
  const cap = MOBILE ? (LOW ? 1.4 : 2) : 2;
  return Math.max(0.85, Math.min(devicePixelRatio, cap, Math.sqrt(PIXEL_BUDGET / Math.max(1, w * h))));
}

const TIER = {
  // lamps are the only warm light in the scene, so there are more of them and each is weaker
  dpr: ratioFor(innerWidth, innerHeight),
  shadow: LOW ? 1024 : (MOBILE ? 1536 : 2048),
  people: LOW ? 120 : (MOBILE ? 170 : 240),
  townFolk: LOW ? 14 : (MOBILE ? 22 : 36),
  cars: LOW ? 8 : (MOBILE ? 12 : 18),
  steam: LOW ? 150 : (MOBILE ? 230 : 340),
  lamps: LOW ? 4 : (MOBILE ? 7 : 11),
  dofDiv: LOW ? 4 : 2,
  bloomDiv: LOW ? 8 : 4,
  dofIter: LOW ? 2 : 3,
  msaa: LOW ? 0 : 4,
  nature: LOW ? 0.55 : (MOBILE ? 0.75 : 1),
};

const bootbar = document.getElementById('bootbar');
const bootEl = document.getElementById('boot');
let bootStep = 0;
const BOOT_STEPS = 9;
const progress = () => { bootStep++; if (bootbar) bootbar.style.width = `${(bootStep / BOOT_STEPS) * 100}%`; };

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('gl');
const renderer = new WebGLRenderer({
  canvas, antialias: false, alpha: false, powerPreference: 'high-performance',
  stencil: false, depth: true,
});
renderer.setPixelRatio(TIER.dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setClearColor(new Color(PAL.skyZenith).convertSRGBToLinear(), 1);

const scene = new Scene();
scene.fog = new FogExp2(new Color(PAL.fogFar).convertSRGBToLinear(), 0.00105);

const camera = new PerspectiveCamera(27, innerWidth / innerHeight, 1.2, 4200);

const mats = makeMaterials();

// ---------------------------------------------------------------- world
const staticRoot = new Group();
scene.add(staticRoot);

function addStatic(res, { shadow = true, receive = true } = {}) {
  for (const [key, mat, cast] of [
    ['solid', mats.solid, shadow], ['satin', mats.satin, shadow], ['gloss', mats.gloss, shadow],
    ['metal', mats.metal, shadow], ['foliage', mats.foliage, shadow],
    ['glass', mats.glass, false], ['glow', mats.glow, false],
  ]) {
    const geo = res[key];
    if (!geo) continue;
    bendGeometry(geo);
    const m = meshOf(geo, mat, { shadow: cast, receive: cast ? receive : false });
    if (m) staticRoot.add(m);
  }
}

const sky = buildSky({ glowAzimuth: GLOW_AZ });
scene.add(sky.group);
progress();

const platform = buildPlatform();
const station = buildStationBuilding();
const town = buildTown(4242);
const allLamps = [...platform.lamps, ...station.lamps];

const groundGeo = bendGeometry(buildGround([...allLamps, ...town.lamps]));
const ground = meshOf(groundGeo, mats.solid, { shadow: false, receive: true });
ground.castShadow = false;
staticRoot.add(ground);
progress();

addStatic({ solid: buildRoads() }, { shadow: false });
// the skirt is unbent on purpose: it is the horizon, and bending it would curl it into view
const farGround = meshOf(buildFarGround(GLOW_AZ), mats.solid, { shadow: false, receive: false });
farGround.castShadow = false; farGround.receiveShadow = false;
farGround.position.y = -0.35;
scene.add(farGround);
progress();

const track = buildTrack();
addStatic(track);
addStatic(platform);
addStatic(station);
progress();

const furniture = buildRailFurniture();
addStatic(furniture);
progress();

addStatic(town);
progress();

const nature = buildNature(town.taken, 9090);
addStatic(nature);
progress();

// semaphore arms, pivoting from danger to clear
const signalArms = [];
for (const s of furniture.signals) {
  const g = new Group();
  const wp = bendPoint(s.x, s.y, s.z, new Vector3());
  g.position.copy(wp);
  g.rotation.y = bendYaw(s.x);
  const arm = new Group();
  const armGeo = merge([
    tint(place(box(2.5, 0.42, 0.1), 1.05, 0, 0), 0xcf3a2c, 0.05, Math.random),
    tint(place(box(0.5, 0.42, 0.12), 0.35, 0, 0.02), 0xf2f2f0, 0.04, Math.random),
  ], 'arm');
  const armMesh = new Mesh(armGeo, mats.solid);
  armMesh.castShadow = true;
  arm.add(armMesh);
  g.add(arm);
  // lamp lens
  const lens = new Mesh(merge([tint(place(cyl(0.2, 0.2, 0.12, 10), 0, 0, 0, Math.PI / 2), 0xffffff, 0, Math.random)], 'lens'), mats.glow.clone());
  lens.position.set(0.1, -0.1, 0.22);
  g.add(lens);
  scene.add(g);
  const red = new Color(PAL.signalRed).convertSRGBToLinear();
  const green = new Color(PAL.signalGreen).convertSRGBToLinear();
  const c = new Color();
  signalArms.push({
    setClear(v) {
      arm.rotation.z = -v * 0.62;                 // lower quadrant: the arm drops to clear
      c.copy(red).lerp(green, v);
      lens.material.color.copy(c);
    },
  });
  signalArms[signalArms.length - 1].setClear(0);
}
progress();

const train = buildTrain(mats, MOBILE ? 3 : 3);
train.root.position.x = TIMING.startX;
// the train is rigid, so it rides the arc rather than being bent
const trainCarrier = new Group();
scene.add(trainCarrier);
trainCarrier.add(train.root);

const people = buildPeople(mats, { platform: TIER.people, town: TIER.townFolk });
scene.add(people.group);

const traffic = buildTraffic(mats, TIER.cars);
scene.add(traffic.group);

const steam = buildSteam(TIER.steam);
steam.group.renderOrder = 3;
scene.add(steam.group);

// Chimney smoke. A town with still chimneys on a December morning is a model, not a town.
const smokeStacks = [];
{
  const pick = town.chimneys.filter((_, i) => i % 3 === 0).slice(0, LOW ? 6 : (MOBILE ? 10 : 16));
  for (const c of pick) {
    const w = bendPoint(c[0], c[1], c[2], new Vector3());
    smokeStacks.push({ x: w.x, y: w.y, z: w.z, t: Math.random() * 3, rate: 1.1 + Math.random() * 1.6 });
  }
}
const chimneySmoke = buildSteam(LOW ? 60 : (MOBILE ? 90 : 140));
chimneySmoke.group.renderOrder = 2;
scene.add(chimneySmoke.group);

// Breath. At this camera distance it is the detail that says the air is below freezing and
// that these are people rather than markers.
const breath = buildSteam(LOW ? 40 : (MOBILE ? 70 : 110));
breath.group.renderOrder = 4;
scene.add(breath.group);
people.setBreath((x, y, z, yaw) => {
  breath.emit(x + Math.sin(yaw) * 0.16, y - 0.04, z + Math.cos(yaw) * 0.16, {
    vy: 0.34, vx: Math.sin(yaw) * 0.5, vz: Math.cos(yaw) * 0.5,
    r0: 0.022, r1: 0.14, ttl: 0.85, hot: 1,
  });
});
progress();

// ---------------------------------------------------------------- lights
const hemi = new HemisphereLight(
  new Color(0x7e97bd).convertSRGBToLinear(),
  new Color(0x47566b).convertSRGBToLinear(), 0.95);
scene.add(hemi);

const key = new DirectionalLight(0xcdd8ea, 3.0);
key.position.set(-260, 150, -90);
key.castShadow = true;
key.shadow.mapSize.set(TIER.shadow, TIER.shadow);
key.shadow.camera.near = 40;
key.shadow.camera.far = 720;
const SH = MOBILE ? 185 : 235;
key.shadow.camera.left = -SH; key.shadow.camera.right = SH;
key.shadow.camera.top = SH; key.shadow.camera.bottom = -SH;
key.shadow.bias = -0.00035;
key.shadow.normalBias = 0.06;
key.shadow.radius = 2.2;
const keyTarget = new Object3D();
keyTarget.position.copy(bendPoint(0, 0, 4, new Vector3()));
scene.add(keyTarget);
key.target = keyTarget;
scene.add(key);

// a cold bounce from the snow, opposite the key, so shadow sides are not dead
const fill = new DirectionalLight(0x7592c4, 0.46);
fill.position.set(170, 70, 190);
scene.add(fill);

// warm pools on the platform
const lampLights = [];
const chosen = allLamps
  .map((l, i) => ({ l, i }))
  .filter(({ l }) => l[0] > -46 && l[0] < 42)
  .filter((_, i, arr) => i % Math.max(1, Math.round(arr.length / TIER.lamps)) === 0)
  .slice(0, TIER.lamps);
for (const { l } of chosen) {
  const p = new PointLight(new Color(0xffd3a0).convertSRGBToLinear(), 11, 24, 1.6);
  p.position.copy(bendPoint(l[0], l[1], l[2], new Vector3()));
  scene.add(p);
  lampLights.push(p);
}
// the canopy is a dark lid over the platform unless it is lit from underneath
for (const lx of [-18, -8, 2, 9]) {
  const u = new PointLight(new Color(0xffc98a).convertSRGBToLinear(), 8, 18, 1.6);
  u.position.copy(bendPoint(lx, WORLD.platTop + 4.0, (WORLD.platZ0 + 3.3 + WORLD.platZ1 + 0.4) / 2 - 0.6, new Vector3()));
  scene.add(u);
  lampLights.push(u);
}
// the booking hall throws light out of both doorways
for (const sgn of [-1, 1]) {
  const d = new PointLight(new Color(0xffb878).convertSRGBToLinear(), 9, 22, 1.7);
  d.position.copy(bendPoint(station.bx, 2.4, station.bz + sgn * (station.d / 2 + 1.6), new Vector3()));
  scene.add(d);
  lampLights.push(d);
}

// the engine's own headlamp, pointing down the track
const head = new SpotLight(new Color(PAL.headlamp).convertSRGBToLinear(), 0, 150, 0.3, 0.45, 1.3);
head.castShadow = false;
const headTarget = new Object3D();
scene.add(head, headTarget);
head.target = headTarget;
// glow in the firebox, visible through the cab
const fire = new PointLight(0xff7a2a, 9, 16, 2);
scene.add(fire);
progress();

// ---------------------------------------------------------------- post
const postfx = makePostFX(renderer);
function sizePost() {
  const w = Math.floor(innerWidth * TIER.dpr), h = Math.floor(innerHeight * TIER.dpr);
  postfx.setSize(w, h, { dofDivisor: TIER.dofDiv, bloomDivisor: TIER.bloomDiv, samples: TIER.msaa });
}
postfx.params.dofIterations = TIER.dofIter;
postfx.params.dofRadius = 2.6;
postfx.params.bloom = MOBILE ? 0.4 : 0.46;
postfx.params.grain = 0.015;
postfx.params.vignette = 0.42;
postfx.params.sat = 1.14;
postfx.params.warm = 1.0;
postfx.params.exposure = 1.48;
sizePost();

// ---------------------------------------------------------------- camera rig
const rig = {
  shot: 'S01',
  yaw: 0, pitch: 0, zoom: 1,
  tYaw: 0, tPitch: 0, tZoom: 1,
  base: new Vector3(), target: new Vector3(),
  radius: 1, baseYaw: 0, basePitch: 0,
};

// Window aspect is a continuum, not two cases: a 3:4 pane is neither a 16:9 monitor nor a
// phone. The landscape and portrait stagings are blended by aspect so every window in
// between gets a framing that was actually composed for it.
const lerpN = (a, b, t) => a + (b - a) * t;
const _shot = { pos: [0, 0, 0], look: [0, 0, 0], fov: 32, focus: 0.5, band: 0.3, fall: 0.26, skew: 0 };
function shotDef(name) {
  const L = SHOTS[name], P = SHOTS_PORTRAIT[name] ?? L;
  const a = innerWidth / innerHeight;
  const t = Math.min(1, Math.max(0, (1.45 - a) / (1.45 - 0.55)));
  if (t <= 0) return L;
  if (t >= 1) return P;
  for (let i = 0; i < 3; i++) {
    _shot.pos[i] = lerpN(L.pos[i], P.pos[i], t);
    _shot.look[i] = lerpN(L.look[i], P.look[i], t);
  }
  _shot.fov = lerpN(L.fov, P.fov, t);
  _shot.focus = lerpN(L.focus, P.focus, t);
  _shot.band = lerpN(L.band, P.band, t);
  _shot.fall = lerpN(L.fall, P.fall, t);
  _shot.skew = lerpN(L.skew, P.skew, t);
  return _shot;
}

function setShot(name) {
  rig.shot = name;
  const s = shotDef(name);
  bendPoint(s.pos[0], s.pos[1], s.pos[2], rig.base);
  bendPoint(s.look[0], s.look[1], s.look[2], rig.target);
  const d = rig.base.clone().sub(rig.target);
  rig.radius = d.length();
  rig.baseYaw = Math.atan2(d.x, d.z);
  rig.basePitch = Math.asin(MathUtils.clamp(d.y / rig.radius, -1, 1));
  camera.fov = s.fov;
  postfx.params.focus = s.focus;
  postfx.params.band = s.band;
  postfx.params.fall = s.fall;
  postfx.params.skew = s.skew;
  camera.updateProjectionMatrix();
}
setShot('S01');

function applyPortrait() {
  // the portrait staging is already in SHOTS_PORTRAIT; this only trims for the in-between
  // aspects, tablets and split windows, where neither staging is a clean fit
  // the staging is already blended by aspect; this only widens for a very tall window
  const a = innerWidth / innerHeight;
  const s = shotDef(rig.shot);
  camera.fov = a < 0.52 ? Math.min(62, s.fov * (0.52 / a)) : s.fov;
  postfx.params.band = s.band;
  postfx.params.fall = s.fall;
  camera.updateProjectionMatrix();
}
applyPortrait();

const _cp = new Vector3();
function updateCamera(time) {
  rig.yaw += (rig.tYaw - rig.yaw) * 0.065;
  rig.pitch += (rig.tPitch - rig.pitch) * 0.065;
  rig.zoom += (rig.tZoom - rig.zoom) * 0.075;
  // a slow breath, so a still frame never looks frozen
  const drift = Math.sin(time * 0.055) * 0.016 + Math.sin(time * 0.021) * 0.01;
  const bob = Math.sin(time * 0.043) * 0.006;
  const yaw = rig.baseYaw + rig.yaw + drift;
  const pitch = MathUtils.clamp(rig.basePitch + rig.pitch + bob, 0.16, 1.17);
  const r = rig.radius * rig.zoom;
  _cp.set(
    rig.target.x + Math.sin(yaw) * Math.cos(pitch) * r,
    rig.target.y + Math.sin(pitch) * r,
    rig.target.z + Math.cos(yaw) * Math.cos(pitch) * r,
  );
  camera.position.copy(_cp);
  camera.lookAt(rig.target);
}

// pointer orbit, deliberately narrow so the tilt-shift framing survives
let dragging = false, lastP = null, pinch = 0;
const LIM_Y = 0.30, LIM_P = 0.16;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastP = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || !lastP) return;
  const dx = (e.clientX - lastP.x) / innerWidth, dy = (e.clientY - lastP.y) / innerHeight;
  lastP = { x: e.clientX, y: e.clientY };
  rig.tYaw = MathUtils.clamp(rig.tYaw - dx * 1.5, -LIM_Y, LIM_Y);
  rig.tPitch = MathUtils.clamp(rig.tPitch + dy * 1.0, -LIM_P, LIM_P);
});
const endDrag = () => { dragging = false; lastP = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', endDrag);
addEventListener('wheel', (e) => {
  rig.tZoom = MathUtils.clamp(rig.tZoom + Math.sign(e.deltaY) * 0.05, 0.62, 1.3);
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length !== 2) return;
  const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  if (pinch) rig.tZoom = MathUtils.clamp(rig.tZoom * (pinch / d), 0.62, 1.3);
  pinch = d;
}, { passive: true });
canvas.addEventListener('touchend', () => { pinch = 0; });

// ---------------------------------------------------------------- sequence
const audio = makeAudio();
const seq = makeSequence({ train, carrier: trainCarrier, people, steam, signals: signalArms });

// Opened before the moment: the platform waits. Opened after it, whether by a second or by
// a month, the arrival plays from the top once, because the arrival is the point of the page.
const cd = mountCountdown(() => { if (!seq.running) seq.start(0); });
if (cd.already) seq.start(0);
progress();

// ---------------------------------------------------------------- loop
const _v = new Vector3();
let last = performance.now();
let time = 0;
let frames = 0, fpsAcc = 0, fpsTimer = 0, measuredFps = 0;
let degraded = 0;
let revealed = false;

function frame(now) {
  const dtRaw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0.0005, dtRaw));
  time += dt;

  const st = seq.update(dt, time);
  const yaw = st.yaw;

  if (st.phase !== 'waiting') {
    const hp = train.headlampWorld();
    head.position.copy(hp);
    headTarget.position.set(hp.x - Math.cos(yaw) * 60, hp.y - 7, hp.z + Math.sin(yaw) * 60);
    head.intensity = st.phase === 'arriving' ? 430 : 230;
    fire.position.copy(train.fireboxWorld());
    fire.intensity = 11 + Math.sin(time * 7.3) * 2.4 + Math.sin(time * 3.1) * 1.6;
  } else {
    head.intensity = 0; fire.intensity = 0;
  }

  traffic.update(dt);
  steam.update(dt, 0.55);
  for (const st2 of smokeStacks) {
    st2.t -= dt * st2.rate;
    if (st2.t <= 0) {
      st2.t = 0.34 + Math.random() * 0.4;
      chimneySmoke.emit(st2.x, st2.y + 0.8, st2.z, {
        vy: 1.35 + Math.random() * 0.7, vx: 0.2, r0: 0.1, r1: 0.85,
        ttl: 3.0 + Math.random() * 1.4, hot: Math.random() < 0.4 ? 1 : 0,
      });
    }
  }
  chimneySmoke.update(dt, 0.75);
  breath.update(dt, 0.12);
  audio.update(dt, st);

  // the shot follows the action: wide while waiting, closer as the engine arrives
  const want = st.phase === 'waiting' ? 'S01'
    : st.phase === 'arriving' ? (st.elapsed > TIMING.runIn * 0.55 ? 'S03' : 'S01')
    : st.phase === 'boarding' ? 'S04'
    : 'S02';
  if (want !== rig.shot && !window.__gleis?.lockShot) { setShot(want); applyPortrait(); }

  updateCamera(time);

  if (!revealed) {
    revealed = true;
    bootEl?.classList.add('gone');
    document.getElementById('ui')?.classList.add('ready');
    document.getElementById('sound')?.classList.add('ready');
    setTimeout(() => bootEl?.remove(), 900);
  }

  postfx.render(scene, camera, time);

  // adaptive quality: if the device cannot hold the frame rate, shed the expensive bits
  frames++; fpsAcc += dtRaw; fpsTimer += dtRaw;
  if (fpsTimer > 1.4) {
    measuredFps = frames / fpsAcc;
    frames = 0; fpsAcc = 0; fpsTimer = 0;
    if (measuredFps < 30 && degraded < 3) {
      degraded++;
      if (degraded === 1) { postfx.params.dofIterations = Math.max(1, TIER.dofIter - 1); postfx.params.bloom *= 0.7; TIER.msaa = 0; sizePost(); }
      if (degraded === 2) { TIER.dpr = Math.max(0.8, TIER.dpr * 0.78); renderer.setPixelRatio(TIER.dpr); sizePost(); }
      if (degraded === 3) { key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; }
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- plumbing
let resizeT = 0;
addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    TIER.dpr = ratioFor(innerWidth, innerHeight) * (degraded >= 2 ? 0.78 : 1);
    renderer.setPixelRatio(TIER.dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    applyPortrait();
    sizePost();
  }, 120);
});

document.addEventListener('visibilitychange', () => { last = performance.now(); });

const soundBtn = document.getElementById('sound');
soundBtn?.addEventListener('click', async () => {
  const on = await audio.toggle();
  soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
});

// a debug hook for the render harness: window.__gleis.shot('S03')
window.__gleis = {
  // lockShot pins the camera for the render harness so the sequence cannot steal it back
  lockShot: false,
  shot: (n) => { setShot(n); applyPortrait(); },
  seq, postfx, renderer, TIER,
  jump: (t) => { seq.start(t); document.body.classList.add('arrived'); },
  fps: () => measuredFps,
  // real frame cost, not the vsync-capped rate: render n frames back to back and time them
  bench: (n = 90) => {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      seq.update(1 / 60, time + i / 60);
      traffic.update(1 / 60);
      steam.update(1 / 60, 0.55);
      postfx.render(scene, camera, time + i / 60);
    }
    renderer.getContext().finish?.();
    return { ms: (performance.now() - t0) / n, frames: n };
  },
  stats: () => ({
    calls: postfx.stats.calls, tris: postfx.stats.triangles,
    geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
    fps: measuredFps, tier: TIER,
  }),
};
