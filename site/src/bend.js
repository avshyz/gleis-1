// One global space warp. Everything is modelled along a straight X axis and then bent
// onto a very large arc, so the track sweeps through the frame instead of ruling a
// straight line across it. Static geometry is bent vertex by vertex; the train is
// rigid and is placed on the arc instead.
import { Vector3 } from 'three';

export const BEND_R = 760;     // metres. Large enough that nothing looks like a toy loop.

/** Map a modelled point to the bent world. */
export function bendPoint(x, y, z, out = new Vector3()) {
  const r = BEND_R - z;
  const t = x / BEND_R;
  out.set(r * Math.sin(t), y, BEND_R - r * Math.cos(t));
  return out;
}

/** Heading of the arc at modelled x, in radians about Y. */
export function bendYaw(x) { return -x / BEND_R; }

/** Bend a BufferGeometry in place. */
export function bendGeometry(geo) {
  if (!geo) return geo;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = BEND_R - z, t = x / BEND_R;
    pos.setXYZ(i, r * Math.sin(t), y, BEND_R - r * Math.cos(t));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
