/**
 * The stadium view's cameras and ground plan. Display only: nothing here is read by a rule, an engine or a save.
 *
 * World units are metres. The middle of the pitch is (0, 0, 0), z runs from the batter's end towards the bowler and x to
 * the right of the picture, the same way round as the field diagram (bowler at the top), so left and right always agree
 * with the field map, the wagon wheel and the commentary (ADR-041).
 */
export type Vec = readonly [x: number, y: number, z: number];
export type Screen = readonly [x: number, y: number, depth: number];

export type Camera = {
  readonly w: number; readonly h: number; readonly f: number; readonly horizon: number; readonly at: Vec;
  p(x: number, y: number, z: number): Screen;
  /** The point on the grass behind a pixel, or null above the horizon. */
  ground(sx: number, sy: number): readonly [x: number, z: number, distance: number] | null;
};

export function camera(o: { w: number; h: number; f: number; at: Vec; pitch: number; oy?: number; ox?: number }): Camera {
  const { w, h, f, at, pitch } = o;
  const [cx, cy, cz] = at, s = Math.sin(pitch), c = Math.cos(pitch), ox = o.ox ?? w / 2, oy = o.oy ?? h / 2;
  return {
    w, h, f, at, horizon: oy - f * Math.tan(pitch),
    p(x, y, z) {
      const dy = y - cy, dz = z - cz, d = dz * c - dy * s;
      const k = f / Math.max(0.05, d);
      return [ox + (x - cx) * k, oy - (dz * s + dy * c) * k, d];
    },
    ground(sx, sy) {
      const u = (sx - ox) / f, v = (oy - sy) / f, down = s - v * c;
      if (down <= 1e-4) return null;
      const t = cy / down;
      return [cx + u * t, cz + (c + v * s) * t, t];
    },
  };
}

export type ShotName = "close" | "wide";

/** `middle` slides the picture sideways, as a lens shift does. The two cameras: low behind the batter, and high in the stand with the whole ground in the picture. */
export function stadiumCamera(shot: ShotName, w: number, h: number, middle = 0.5): Camera {
  const aspect = w / h;
  if (shot === "close") return camera({ w, h, f: h * (aspect < 1.2 ? 1.4 : 1.78), at: [1.9, 4.9, -26.6], pitch: 0.098, oy: h * 0.5, ox: w * middle });
  // Wide enough for both square boundaries, whichever way the box is shaped.
  const f = Math.min(w / 1.5, h * 1.2);
  return camera({ w, h, f, at: [0, 36, -110], pitch: 0.32, oy: h * 0.5 });
}

/** The rope, a circle as the field diagram draws it. */
export const ROPE = 68;
/** Half the distance between the two sets of stumps. */
export const HALF_PITCH = 10.06;

/**
 * A field diagram point (200 by 200, creases at y 76 and 116) as a point on the ground. The diagram draws the pitch
 * about twice its true length, so distances are eased from the pitch out to the rope while every direction from the
 * middle of the pitch is kept.
 */
export function toWorld(p: { readonly x: number; readonly y: number }): { x: number; z: number } {
  const dx = p.x - 100, dy = 96 - p.y, r = Math.hypot(dx, dy);
  if (r < 0.01) return { x: 0, z: 0 };
  const ux = dx / r, uy = dy / r;
  // From (100, 96) to the diagram's rope, a circle of 84 about (100, 100), along this direction.
  const b = 4 * uy, edge = -b + Math.sqrt(b * b + 84 * 84 - 16);
  const out = r <= 20 ? (r / 20) * HALF_PITCH : HALF_PITCH + ((r - 20) / (edge - 20)) * (ROPE - HALF_PITCH);
  return { x: ux * out, z: uy * out };
}
