import { browserChoice } from "../browser-choice.js";

/** Graphics quality: how the match is drawn on this computer. Kept in this browser, never in a save, and read by nothing but the drawings. */
export const GRAPHICS_KEY = "lcxxvi-graphics-quality";
export const GRAPHICS_LEVELS = [["auto", "Automatic"], ["ultra", "Ultra"], ["high", "High"], ["medium", "Medium"], ["low", "Low"], ["map", "Field map only"]] as const;
export type GraphicsQuality = (typeof GRAPHICS_LEVELS)[number][0];
export type DrawLevel = Exclude<GraphicsQuality, "auto" | "map">;

export const { use: useGraphicsQuality, Select: GraphicsQualitySelect } = browserChoice<GraphicsQuality>(GRAPHICS_KEY, "Graphics quality", GRAPHICS_LEVELS, "auto");
/** The run-up shown before the ball is released. The field map waits for it, so both release together. */
export const STADIUM_LEAD_MS = 620;
/** When the big call and the key moment are seen: as the ball in the picture is decided. */
export const STADIUM_CALL_MS = 1250;
