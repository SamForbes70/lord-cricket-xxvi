import type { PublicBall } from "@lcxxvi/contracts/ball-record";

/**
 * How one recorded ball travels from the hand to the bat (docs/pavilion/step13/BALL_CHOICE_DESIGN.md section 6). Pure
 * geometry, shared by the picture of the ground and the field map so the two cannot disagree. Display only.
 *
 * What is recorded: which way it went, whether in the air or off the pitch, whether it did what was meant, the length and
 * the speed. A ball that did not move is drawn dead straight. What is not recorded is drawn plainly, always by the same
 * rule: how far it moved is one amount for each kind of movement, made larger than life so it can be seen, and a ball
 * that swung is drawn swinging later the less the batter read it.
 *
 * Metres, as in camera.ts: z runs from the batter's end (minus) to the bowler, x to the right of the picture, y up.
 */
export type FlightBall = Pick<PublicBall, "kind" | "path" | "movesFrom" | "moved" | "length" | "read" | "speedTenths">;
type Spot = { readonly x: number; readonly z: number };
export type Flight = {
  /** From the hand to the bat, on the screen's clock. */
  readonly ms: number;
  /** The share of the way at which it pitches, or null for a full toss. */
  readonly pitchAt: number | null;
  /** The share of the way at which it starts to leave its first line, or null if it never does. */
  readonly bendsAt: number | null;
  readonly spin: boolean;
  /** Where the ball is, `u` of the way from the hand (0) to the bat (1). */
  at(u: number): readonly [x: number, y: number, z: number];
  /** Where it would have been had it kept its first line. The same as `at` when it did not move. */
  unmoved(u: number): readonly [x: number, y: number, z: number];
};

/** Release to bat for a ball of 140 km/h. Others in exact proportion, so a slower ball takes longer by just that much. */
export const MS_AT_140 = 600;
export const flightMs = (speedTenths: number): number => Math.round(Math.max(480, Math.min(1150, (MS_AT_140 * 1400) / speedTenths)));
/** Slower than this is a spinner's ball, which has time to loop. */
const SPIN_BELOW_TENTHS = 1080;
const SPIN_KINDS: readonly string[] = ["overspinner", "arm-ball", "quicker-one", "carrom-ball", "wrong-un", "flipper"];

/** Where each length pitches (z). The batter's crease is at -8.84 and the stumps at -10.06. */
const PITCHES: Readonly<Record<FlightBall["length"], number | null>> = { YORKER: -8.62, FULL: -6.1, GOOD: -3, SHORT: 0.9, FULL_TOSS: null };
/** How high it is when it reaches the bat. */
const HEIGHT: Readonly<Record<FlightBall["length"], number>> = { YORKER: 0.1, FULL: 0.46, GOOD: 0.86, SHORT: 1.3, FULL_TOSS: 0.78 };
const HAND = 2.45, LIFTED = 2.3;
/** Sideways, in metres. Real movement is smaller: this is a diagram. */
export const SWINGS = 1.6, SEAMS = 0.95, TURNS = 1.15, DRIFTS = 0.4, DIPS = 7.5;

export const isSpin = (b: Pick<FlightBall, "kind" | "speedTenths">): boolean => SPIN_KINDS.includes(b.kind) || b.speedTenths < SPIN_BELOW_TENTHS && b.kind !== "slower-ball";
/** Which way the ball went in the picture: +1 to the right, -1 to the left, 0 straight. A right-hander's off side is the right. */
export const sideOf = (b: Pick<FlightBall, "path" | "moved">, hand: "L" | "R"): -1 | 0 | 1 =>
  !b.moved || (b.path !== "AWAY" && b.path !== "IN") ? 0 : (b.path === "AWAY") === (hand === "R") ? 1 : -1;

export function planFlight(b: FlightBall, hand: "L" | "R", from: Spot, bat: Spot): Flight {
  const side = sideOf(b, hand), spin = isSpin(b), length = from.z - bat.z;
  const pitchZ = PITCHES[b.length], pitch = pitchZ === null ? null : Math.min(0.97, (from.z - pitchZ) / length);
  const swings = side !== 0 && b.movesFrom === "AIR";
  // A ball that moves off the pitch needs a pitch: a full toss that is recorded as moving is drawn moving in the air.
  const kinks = side !== 0 && !swings && pitch !== null;
  // Off the pitch it turns by one angle, so a ball that lands at the toes has less room to go sideways before the bat.
  const far = side === 0 ? 0 : side * (kinks ? (spin ? TURNS : SEAMS) * Math.min(1, (1 - pitch!) / 0.25) : SWINGS);
  const last = pitch ?? 1, power = b.read === "PICKED" ? 2.2 : b.read === "FOOLED" ? 3.6 : 2.8;
  // How much of the movement has happened by `u`. Swing grows in the air; off the pitch the ball keeps a little of it.
  const rise = (u: number) => u <= last ? u ** power : last ** power + 0.45 * power * last ** (power - 1) * (u - last), whole = rise(1);
  const moved = (u: number) => side === 0 ? 0 : kinks ? Math.max(0, (u - pitch!) / (1 - pitch!)) : rise(u) / whole;
  const drift = kinks && spin ? -side * DRIFTS : 0;
  const first = bat.x - far;
  const sideways = (u: number) => from.x + (first - from.x) * u + (drift && u < last ? drift * Math.sin(Math.PI * (u / last)) * (u / last) : 0);

  const dips = b.path === "DIP", lifts = b.path === "LIFT", skids = b.path === "SKID";
  const end = lifts ? LIFTED : HEIGHT[b.length] * (skids ? 0.5 : 1);
  const ms = flightMs(b.speedTenths);
  // The loop in the air is gravity's own for the time the ball is up; a ball that dips hangs, then drops late.
  const seconds = (length / (b.speedTenths / 36)) * last, loop = 4.9 * seconds * seconds * (spin ? 1.25 : 1);
  const y = (u: number) => {
    if (u < last) {
      const v = u / last, floor = pitch === null ? end : 0.05;
      return HAND + (floor - HAND) * v + loop * v * (1 - v) * 1 + (dips ? DIPS * v ** 1.4 * (1 - v) : 0);
    }
    if (pitch === null) return end;
    const v = (u - last) / (1 - last);
    // Off the pitch it climbs quickly and flattens; a lifting ball is still climbing at the batter.
    return 0.05 + (end - 0.05) * (lifts ? Math.sin((v * Math.PI) / 2.3) / Math.sin(Math.PI / 2.3) : Math.sin((v * Math.PI) / 2));
  };
  const z = (u: number) => from.z - length * u;
  // The first line of a ball that dipped, climbed or skidded is a plain ball's height: it pitches further up, or comes on normally.
  const normal = HEIGHT[b.length], later = Math.min(0.98, last + 0.1);
  const plainY = (u: number) => !dips && !lifts && !skids ? y(u)
    : dips && u < later ? HAND + (0.05 - HAND) * (u / later) + loop * (u / later) * (1 - u / later)
      : dips ? 0.05 + (normal - 0.05) * Math.sin(((u - later) / (1 - later)) * (Math.PI / 2)) * 0.5
        : u < last || pitch === null ? y(u) : 0.05 + (normal - 0.05) * Math.sin(((u - last) / (1 - last)) * (Math.PI / 2));
  return {
    ms, pitchAt: pitch, spin,
    bendsAt: dips ? last * 0.5 : lifts || skids ? pitch : side === 0 ? null : kinks ? pitch : [...Array(100).keys()].map((i) => i / 100).find((u) => moved(u) > 0.06) ?? 0.5,
    at: (u) => [sideways(u) + far * moved(u), y(u), z(u)],
    unmoved: (u) => [sideways(u), plainY(u), z(u)],
  };
}

/**
 * The rest of the picture (figures, shot, umpire) runs on the field map's own clock, on which every delivery takes
 * `plain` milliseconds. These two turn the screen's clock into that one and back, so a slower ball is a longer wait and
 * nothing else changes. With no recorded ball they do nothing.
 */
export const toSceneMs = (t: number, flight: Pick<Flight, "ms"> | null, plain: number): number =>
  !flight || t <= 0 || !Number.isFinite(t) ? t : t < flight.ms ? (t * plain) / flight.ms : t - flight.ms + plain;
export const extraMs = (flight: Pick<Flight, "ms"> | null, plain: number): number => (flight ? flight.ms - plain : 0);
