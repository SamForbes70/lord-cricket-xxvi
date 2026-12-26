/** Small painting tools for the filmed scenes. Display only: no state, and every "random" choice comes from a seed. */
export type Ctx = CanvasRenderingContext2D;
export type P = readonly [x: number, y: number];

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { const v = clamp(t); return v * v * (3 - 2 * v); };
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
export const easeIn = (t: number): number => clamp(t) ** 2.4;
/** 0 before `from`, 1 after `to`, eased between. */
export const ramp = (t: number, from: number, to: number): number => smooth((t - from) / (to - from));
/** Past the mark a little, then settles: for things that land. */
export const settle = (t: number): number => { const v = clamp(t); return 1 - Math.cos(v * 7.6) * (1 - v) ** 2.2; };

const cache = new Map<string, string>();
const part = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
/** `t` of the way from one #rrggbb colour to another. Remembered, because the same few are asked for on every frame. */
export function mix(a: string, b: string, t: number): string {
  const k = Math.round(clamp(t) * 50), key = a + b + k, known = cache.get(key);
  if (known) return known;
  if (cache.size > 6000) cache.clear();
  let out = "#";
  for (const i of [1, 3, 5]) out += Math.round(part(a, i) + ((part(b, i) - part(a, i)) * k) / 50).toString(16).padStart(2, "0");
  cache.set(key, out);
  return out;
}
export const rgba = (hex: string, alpha: number): string => `rgba(${part(hex, 1)},${part(hex, 3)},${part(hex, 5)},${alpha})`;

export function glow(g: Ctx, x: number, y: number, r: number, hex: string, alpha: number): void {
  if (alpha <= 0.004 || r <= 0) return;
  const c = g.createRadialGradient(x, y, 0, x, y, r);
  c.addColorStop(0, rgba(hex, alpha)); c.addColorStop(0.25, rgba(hex, alpha * 0.4)); c.addColorStop(1, rgba(hex, 0));
  g.fillStyle = c;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d")!];
}

/** A soft copy of a picture, made by shrinking it: the out-of-focus background behind a close-up. */
export function blurred(from: HTMLCanvasElement, strength: number, crop?: readonly [number, number, number, number]): HTMLCanvasElement {
  const [sx, sy, sw, sh] = crop ?? [0, 0, from.width, from.height];
  const [small, s] = sheet(sw / strength, sh / strength);
  s.imageSmoothingQuality = "high";
  let last: HTMLCanvasElement = from, box: readonly [number, number, number, number] = [sx, sy, sw, sh];
  for (let k = 2; k < strength; k *= 2) {
    const [half, h] = sheet(sw / k, sh / k);
    h.imageSmoothingQuality = "high";
    h.drawImage(last, box[0], box[1], box[2], box[3], 0, 0, half.width, half.height);
    last = half; box = [0, 0, half.width, half.height];
  }
  s.drawImage(last, box[0], box[1], box[2], box[3], 0, 0, small.width, small.height);
  // Two light passes round the corners off the pixels before it is drawn large again.
  s.globalAlpha = 0.5;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) s.drawImage(small, dx, dy);
  return small;
}

/** Text that never runs past `max`: it gets smaller instead. */
export function words(g: Ctx, text: string, x: number, y: number, size: number, max: number, font: string, weight = 700): void {
  g.font = `${weight} ${size}px ${font}`;
  const w = g.measureText(text).width;
  if (w > max) g.font = `${weight} ${(size * max) / w}px ${font}`;
  g.fillText(text, x, y);
}
