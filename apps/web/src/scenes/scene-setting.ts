import { useSyncExternalStore } from "react";

/** Which filmed scenes play. Kept in this browser beside the graphics quality, never in a save, and read by nothing but the scenes. */
export const SCENES_KEY = "lcxxvi-scenes";
export const SCENE_CHOICES = [["all", "Celebrations and replays"], ["parties", "Celebrations only"], ["off", "Off"]] as const;
export type SceneChoice = (typeof SCENE_CHOICES)[number][0];

let chosen: SceneChoice | null = null;
const listeners = new Set<() => void>();
export function readScenes(): SceneChoice {
  try { return SCENE_CHOICES.find(([id]) => id === localStorage.getItem(SCENES_KEY))?.[0] ?? "all"; } catch { return chosen ?? "all"; }
}
export function setScenes(v: SceneChoice): void {
  chosen = v;
  try { localStorage.setItem(SCENES_KEY, v); } catch { /* Storage refused: the choice lasts for this page only. */ }
  listeners.forEach((tell) => tell());
}
const subscribe = (tell: () => void) => { listeners.add(tell); return () => void listeners.delete(tell); };
export const useScenes = (): SceneChoice => useSyncExternalStore(subscribe, readScenes, readScenes);
