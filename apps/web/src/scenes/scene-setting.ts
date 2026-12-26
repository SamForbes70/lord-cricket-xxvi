import { browserChoice } from "../browser-choice.js";

/** Which filmed scenes play. Kept in this browser beside the graphics quality, never in a save, and read by nothing but the scenes. */
export const SCENE_CHOICES = [["all", "All"], ["parties", "Celebrations only"], ["off", "Off"]] as const;
export type SceneChoice = (typeof SCENE_CHOICES)[number][0];
export const { use: useScenes, Select: ScenesSelect } = browserChoice<SceneChoice>("lcxxvi-scenes", "Filmed scenes", SCENE_CHOICES, "all");
