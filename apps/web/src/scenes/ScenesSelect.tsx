import { SCENE_CHOICES, setScenes, useScenes, type SceneChoice } from "./scene-setting.js";

/** Which filmed scenes play, the same wherever settings are shown. It changes nothing in the game. */
export function ScenesSelect() {
  const value = useScenes();
  return (
    <select aria-label="Filmed scenes" value={value} onChange={(event) => setScenes(event.currentTarget.value as SceneChoice)}>
      {SCENE_CHOICES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  );
}
