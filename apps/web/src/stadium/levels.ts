import type { DrawLevel } from "./quality.js";

/** Sharpness (canvas pixels per screen pixel, and in all), how full the stands are, and whether the crowd moves. */
export const LEVELS: Record<DrawLevel, { dpr: number; pixels: number; detail: number; lively: boolean }> = {
  low: { dpr: 0.66, pixels: 0.5e6, detail: 0.7, lively: false },
  medium: { dpr: 1, pixels: 1.1e6, detail: 1, lively: true },
  high: { dpr: 2, pixels: 2.4e6, detail: 1, lively: true },
  ultra: { dpr: 3, pixels: 5e6, detail: 1.25, lively: true },
};

/** Canvas pixels per screen pixel for a picture of this size. */
export const sharpness = (level: DrawLevel, w: number, h: number, screen: number): number => Math.min(LEVELS[level].dpr, screen || 1, Math.sqrt(LEVELS[level].pixels / Math.max(1, w * h)));
/** The next simpler level that draws at least a tenth fewer pixels along each side here, so a step down is never a step in name only. */
export function simpler(level: DrawLevel, w: number, h: number, screen: number): DrawLevel {
  const order: DrawLevel[] = ["ultra", "high", "medium", "low"], now = sharpness(level, w, h, screen);
  return order.slice(order.indexOf(level) + 1).find((next) => sharpness(next, w, h, screen) <= now * 0.9) ?? "low";
}
