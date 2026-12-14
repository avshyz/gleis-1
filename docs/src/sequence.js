// The choreography. Before the moment: the town lives, the platform waits, the track is
// empty. After it: the engine runs in off the curve, brakes, stops at the platform, and
// the crowd boards. Timings are in seconds from the start of the arrival.
import { LOCO, coachDoorXs } from './train.js';
import { WORLD } from './terrain.js';
import { bendPoint, bendYaw } from './bend.js';
import { Vector3 } from 'three';

const _p = new Vector3();

const W = WORLD;

export const TIMING = {
  runIn: 6.0,        // constant speed, coming out of the curve
  brake: 7.2,        // decelerating into the platform
  settle: 1.6,       // a breath after the stop: steam, doors
  board: 9.5,        // the crowd walks on
  closeUp: 2.4,      // doors shut, guard's whistle
  v0: 20.0,          // m/s on the run in
};
TIMING.brakeDist = TIMING.v0 * TIMING.brake / 2;
TIMING.runDist = TIMING.v0 * TIMING.runIn;
TIMING.startX = W.stopX - TIMING.runDist - TIMING.brakeDist;
TIMING.arriveEnd = TIMING.runIn + TIMING.brake;
TIMING.boardStart = TIMING.arriveEnd + TIMING.settle;
TIMING.boardEnd = TIMING.boardStart + TIMING.board;
TIMING.total = TIMING.boardEnd + TIMING.closeUp;

/** Distance travelled at time t into the arrival, and the speed there. */
export function motion(t) {
  const T = TIMING;
  if (t <= 0) return { x: T.startX, v: T.v0 };
  if (t < T.runIn) return { x: T.startX + T.v0 * t, v: T.v0 };
  const tb = Math.min(T.brake, t - T.runIn);
  const v = T.v0 * (1 - tb / T.brake);
  const d = T.v0 * tb - (T.v0 * tb * tb) / (2 * T.brake);
  return { x: T.startX + T.runDist + d, v: Math.max(0, v) };
}

export function makeSequence({ train, carrier, people, steam, signals }) {
  let t = -1;              // seconds into the arrival; negative means not started
  let running = false;
  let lastX = TIMING.startX;
  let chuff = 0;
  let doorsAssigned = false;
  const state = {
    phase: 'waiting', mood: 0, board: 0, approach: 0, speed: 0,
    trainX: TIMING.startX, signal: 0, whistle: 0, brakeSqueal: 0, doorSlam: 0, elapsed: 0, yaw: 0,
  };

  // The train is rigid, so it rides the arc instead of being bent: the carrier carries the
  // position and heading, and the train sits at the carrier's origin. Matrices are flushed
  // here so steam is emitted from where the funnel actually is this frame, not last frame.
  function placeTrain(x) {
    const yaw = bendYaw(x);
    bendPoint(x, 0, W.trackZ, _p);
    carrier.position.set(_p.x, 0, _p.z);
    carrier.rotation.y = yaw;
    train.root.position.x = 0;
    carrier.updateMatrixWorld(true);
    state.yaw = yaw;
  }

  function start(atTime = 0) { running = true; t = atTime; lastX = motion(atTime).x; }
  /** Jump straight to the end state: the page was opened long after the moment. */
  function skipToArrived() { start(TIMING.boardEnd + TIMING.closeUp * 0.6); }

  function update(dt, time) {
    if (!running) {
      // the empty platform, the empty track
      placeTrain(TIMING.startX);
      train.root.visible = false;
      state.phase = 'waiting';
      state.mood = 0; state.board = 0; state.approach = 0; state.speed = 0;
      state.trainX = TIMING.startX;
      people.update(time, 0, 0, 0, dt);
      return state;
    }
    const prevT = t;
    t += dt;
    state.elapsed = t;
    train.root.visible = true;

    const m = motion(t);
    state.trainX = m.x;
    state.speed = m.v;
    const dx = m.x - lastX;
    lastX = m.x;
    train.update(dx);
    placeTrain(m.x);

    // signal clears ahead of the train, then goes back to danger behind it
    const T = TIMING;
    state.signal = t < T.arriveEnd + 0.5 ? Math.min(1, t / 1.2) : Math.max(0, 1 - (t - T.arriveEnd - 0.5) / 1.4);

    // whistle on the approach, again before the doors close
    state.whistle = 0;
    if (prevT < 0.35 && t >= 0.35) state.whistle = 1;
    if (prevT < T.runIn * 0.72 && t >= T.runIn * 0.72) state.whistle = 0.7;
    if (prevT < T.boardEnd + 0.4 && t >= T.boardEnd + 0.4) state.whistle = 0.5;
    state.brakeSqueal = (t > T.runIn + 0.6 && t < T.arriveEnd - 0.4) ? 1 : 0;

    // phases
    if (t < T.arriveEnd) state.phase = 'arriving';
    else if (t < T.boardStart) state.phase = 'settling';
    else if (t < T.boardEnd) state.phase = 'boarding';
    else state.phase = 'aboard';

    // the crowd: step back as it comes in, then relief, then board
    const toStop = Math.max(0, T.arriveEnd - t);
    state.approach = Math.min(1, Math.max(0, 1 - toStop / 3.4)) * (t < T.arriveEnd + 1.2 ? 1 : Math.max(0, 1 - (t - T.arriveEnd - 1.2) / 1.2));
    state.mood = Math.min(1, Math.max(0, (t - (T.arriveEnd - 1.0)) / 1.8));
    state.board = Math.min(1, Math.max(0, (t - T.boardStart) / T.board));

    if (!doorsAssigned && t > T.arriveEnd - 2.5) {
      // door positions in modelled space, now that the stop is known
      const xs = [];
      const doorsLocal = coachDoorXs();
      for (let i = 0; i < train.coaches.length; i++) {
        const base = train.coaches[i].position.x + W.stopX;
        for (const d of doorsLocal) xs.push(base + d);
      }
      people.assignDoors(xs.filter(x => x > W.platX0 + 2 && x < W.platX1 - 2));
      doorsAssigned = true;
    }

    people.update(time, state.mood, state.board, state.approach, dt);
    // doors come open as the train settles, then the train fills as the platform drains
    const open = Math.min(1, Math.max(0, (t - (T.arriveEnd - 0.3)) / 1.5))
      * (t > T.boardEnd + T.closeUp * 0.5 ? Math.max(0, 1 - (t - T.boardEnd - T.closeUp * 0.5) / 1.2) : 1);
    train.setBoarding(open, state.board);

    // --- steam ---------------------------------------------------------------
    // Chuffs are driven by wheel revolutions: four beats per turn, like a two-cylinder engine.
    if (dx > 0) {
      chuff += (dx / (2 * Math.PI * LOCO.wheelR)) * 4;
      while (chuff >= 1) {
        chuff -= 1;
        const f = train.funnelWorld();
        const hard = state.speed / T.v0;
        // three small puffs per beat read as a plume; one big one reads as a boulder
        for (let k = 0; k < 8; k++) {
          steam.emit(f.x + (Math.random() - 0.5) * 0.3, f.y + k * 0.07, f.z + (Math.random() - 0.5) * 0.3, {
            vy: 3.0 + hard * 3.2, vx: -state.speed * 0.3, r0: 0.13 + hard * 0.07,
            r1: 0.45 + hard * 0.72, ttl: 1.5 + hard * 0.9, hot: 1,
          });
        }
        if (state.speed > 3) {
          steam.emit(f.x, f.y - 0.1, f.z, {
            vy: 2.0 + hard * 2.0, vx: -state.speed * 0.34, r0: 0.12, r1: 0.6,
            ttl: 1.4, hot: 0.2,
          });
        }
      }
    }
    // cylinder cocks: a low drift of steam at crawl and at rest
    if (state.speed < 7) {
      const q = 1 - state.speed / 7;
      if (Math.random() < q * dt * 26) {
        for (const side of [-1, 1]) {
          const c = train.cylinderWorld(side);
          steam.emit(c.x, c.y, c.z, {
            vy: 0.3, vx: 0, vz: side * 1.4, r0: 0.14, r1: 0.95, ttl: 1.9, hot: 1,
          });
        }
      }
    }
    // safety valve feathering while standing
    if (state.phase !== 'arriving' && Math.random() < dt * 5.5) {
      const d = train.domeWorld();
      steam.emit(d.x, d.y, d.z, { vy: 2.2, r0: 0.08, r1: 0.6, ttl: 1.8, hot: 1 });
    }

    if (signals) for (const s of signals) s.setClear?.(state.signal);
    return state;
  }

  return { start, skipToArrived, update, state, get running() { return running; }, TIMING };
}
