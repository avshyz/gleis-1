// Fixed shot presets. Every round renders the identical framing, so side-by-sides compare.
// Positions are given in modelled space and bent with the world.
import { Vector3, PerspectiveCamera } from 'three';
import { bendPoint } from './bend.js';
import { WORLD } from './terrain.js';

const _a = new Vector3(), _b = new Vector3();

// Elevation is about 27 degrees, not 50: high enough to read as a bird-eye diorama,
// low enough that the horizon and the sunrise band stay in the top of the frame, and
// close enough that a 1.2 m figure is ~35 px wide at 1080p. Focus bands sit on the Gleis.
// Every shot sits at about 45 degrees of elevation, which is what a tilt-shift miniature
// actually looks like, and is also the only angle that clears both the platform canopy and
// the carriage roofs once the train is in. The arrival shot drops lower on purpose.
// Framed so a passenger is 60 to 90 px tall at 1080p: close enough to read a coat, a hat,
// a scarf, a suitcase and which way someone is facing. S05 is the only wide shot and it is
// there to establish the town. Elevation stays near 45 degrees, which is what a tilt-shift
// miniature looks like and the only angle that clears both the canopy and the carriage roofs.
// The platform and the people are the subject; the town is a backdrop behind them. Every
// shot looks ALONG Gleis 1 rather than across it, so the crowd fills the frame and recedes,
// and a passenger stands 55-95 px tall at 1080p.
export const SHOTS = {
  // S01 hero: down the length of the platform, the Bahnhof a sliver on the left
  S01: { pos: [49, 38, -21], look: [-16, 1.9, 6.4], fov: 28, focus: 0.5, band: 0.27, fall: 0.26, skew: 0.015 },
  // S02 in among the waiting crowd
  S02: { pos: [34, 29, -16], look: [-20, 1.8, 6.2], fov: 30, focus: 0.5, band: 0.3, fall: 0.24, skew: 0.0 },
  // S03 the engine running in, seen from the platform end it is coming toward
  S03: { pos: [45, 19, -17], look: [6, 2.4, 1.5], fov: 34, focus: 0.53, band: 0.33, fall: 0.24, skew: 0.0 },
  // S04 boarding, looking down the line of open doors
  S04: { pos: [33, 31, -17], look: [-18, 1.7, 5.4], fov: 31, focus: 0.5, band: 0.3, fall: 0.24, skew: 0.0 },
  // S05 the one wide frame, kept for the establishing read
  S05: { pos: [128, 186, -152], look: [-18, 4, 40], fov: 30, focus: 0.56, band: 0.18, fall: 0.32, skew: 0.03 },
};

// Portrait: tighter again, and staged so the platform runs down the frame.
export const SHOTS_PORTRAIT = {
  S01: { pos: [35, 30, -13], look: [-16, 1.8, 5.2], fov: 32, focus: 0.5, band: 0.32, fall: 0.3, skew: 0.0 },
  S02: { pos: [24, 24, -10], look: [-20, 1.7, 5.0], fov: 33, focus: 0.5, band: 0.34, fall: 0.28, skew: 0.0 },
  S03: { pos: [38, 16, -14], look: [4, 2.3, 1.5], fov: 37, focus: 0.52, band: 0.36, fall: 0.28, skew: 0.0 },
  S04: { pos: [24, 26, -11], look: [-18, 1.6, 4.4], fov: 33, focus: 0.5, band: 0.34, fall: 0.28, skew: 0.0 },
  S05: { pos: [86, 128, -104], look: [-14, 4, 36], fov: 42, focus: 0.55, band: 0.26, fall: 0.32, skew: 0.0 },
};

export function applyShot(camera, postfx, name, aspect) {
  const s = SHOTS[name] ?? SHOTS.S01;
  bendPoint(s.pos[0], s.pos[1], s.pos[2], _a);
  bendPoint(s.look[0], s.look[1], s.look[2], _b);
  camera.position.copy(_a);
  camera.lookAt(_b);
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  if (postfx) {
    postfx.params.focus = s.focus;
    postfx.params.band = s.band;
    postfx.params.fall = s.fall;
    postfx.params.skew = s.skew;
  }
  return s;
}

export function shotTarget(name, out = new Vector3()) {
  const s = SHOTS[name] ?? SHOTS.S01;
  return bendPoint(s.look[0], s.look[1], s.look[2], out);
}
