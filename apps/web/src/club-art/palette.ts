/** Colour work for club art: everything is worked out from a club's two stored colours, so nothing new is saved. */
const HEX = /^#[0-9a-f]{6}$/i;
type Hsl = [number, number, number];

export function toHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
export function fromHsl([h, s, l]: Hsl): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** The same hue at another strength and lightness. */
const tone = (hex: string, s: (s: number) => number, l: (l: number) => number): string => {
  const [h, sat, light] = toHsl(hex);
  return fromHsl([h, clamp(s(sat), 0, 1), clamp(l(light), 0, 1)]);
};

export function luminance(colour: string): number {
  const channel = (i: number) => {
    const c = parseInt(colour.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
/** White or near-black, whichever reads better on the colour. */
export const inkOn = (colour: string) => (luminance(colour) > 0.179 ? "#101418" : "#ffffff");

/** Colour difference (CIE76), used to choose a second shirt. */
export function colourDistance(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * bl), z = f((0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const p = lab(a), q = lab(b);
  return Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
}

export type Metal = "gold" | "silver" | "bronze" | "rose";
/** Light, middle, dark and deepest tone of each metal. */
export const METALS: Record<Metal, readonly [string, string, string, string]> = {
  gold: ["#fff3c4", "#f0c04c", "#a86a12", "#5b3403"],
  silver: ["#ffffff", "#c8d3dc", "#74838f", "#36424c"],
  bronze: ["#ffe2c2", "#d8935a", "#8a4a1e", "#46210a"],
  rose: ["#ffe9e2", "#eab09c", "#a55f51", "#5a2b26"],
};

export type ClubPalette = {
  /** The club's own colour, richer: enamel and shirt cloth. */
  main: string; bright: string; deep: string; night: string;
  /** The club's second colour. */
  trim: string; trimDark: string;
  accent: string; accentDark: string;
  metal: readonly [string, string, string, string];
};

export function clubPalette(colours: readonly string[], accent: string, metal: Metal): ClubPalette {
  const primary = HEX.test(colours[0] ?? "") ? colours[0]! : "#2f4f4f";
  const second = HEX.test(colours[1] ?? "") ? colours[1]! : "#f0f0f0";
  const grey = toHsl(primary)[1] < 0.02;
  const rich = (s: number) => (grey ? s : Math.min(0.88, s * 1.45 + 0.12));
  return {
    main: tone(primary, rich, (l) => clamp(l * 0.98, 0.2, 0.86)),
    bright: tone(primary, (s) => rich(s) + (grey ? 0 : 0.06), (l) => clamp(l * 1.38, 0.34, 0.93)),
    deep: tone(primary, rich, (l) => clamp(l * 0.55, 0.12, 0.6)),
    night: tone(primary, rich, (l) => clamp(l * 0.26, 0.05, 0.12)),
    trim: tone(second, (s) => (s < 0.05 ? s : Math.min(0.95, s * 1.15)), (l) => l),
    trimDark: tone(second, (s) => s * 0.85, (l) => l * 0.62),
    accent, accentDark: tone(accent, (s) => s, (l) => l * 0.62),
    metal: METALS[metal],
  };
}
