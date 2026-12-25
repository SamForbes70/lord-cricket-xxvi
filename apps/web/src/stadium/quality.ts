import { useSyncExternalStore } from "react";

/** Graphics quality: how the match is drawn on this computer. Kept in this browser, never in a save, and read by nothing but the drawings. */
export const GRAPHICS_KEY = "lcxxvi-graphics-quality";
export const GRAPHICS_LEVELS = [["auto", "Automatic"], ["ultra", "Ultra"], ["high", "High"], ["medium", "Medium"], ["low", "Low"], ["map", "Field map only"]] as const;
export type GraphicsQuality = (typeof GRAPHICS_LEVELS)[number][0];
export type DrawLevel = Exclude<GraphicsQuality, "auto" | "map">;

let chosen: GraphicsQuality | null = null;
const listeners = new Set<() => void>();
function read(): GraphicsQuality {
  try {
    const v = localStorage.getItem(GRAPHICS_KEY);
    return GRAPHICS_LEVELS.find(([id]) => id === v)?.[0] ?? "auto";
  } catch { return chosen ?? "auto"; }
}
export function setGraphicsQuality(v: GraphicsQuality): void {
  chosen = v;
  try { localStorage.setItem(GRAPHICS_KEY, v); } catch { /* Storage refused: the choice lasts for this page only. */ }
  listeners.forEach((tell) => tell());
}
const subscribe = (tell: () => void) => { listeners.add(tell); return () => void listeners.delete(tell); };
export const useGraphicsQuality = (): GraphicsQuality => useSyncExternalStore(subscribe, read, read);
/** The run-up shown before the ball is released. The field map waits for it, so both release together. */
export const STADIUM_LEAD_MS = 620;
/** When the big call and the key moment are seen: as the ball in the picture is decided. */
export const STADIUM_CALL_MS = 1250;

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
