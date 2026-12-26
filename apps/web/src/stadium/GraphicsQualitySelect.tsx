import { GRAPHICS_LEVELS, setGraphicsQuality, useGraphicsQuality, type GraphicsQuality } from "./quality.js";

/** The Graphics quality choice, the same wherever settings are shown. It changes how a match is drawn and nothing else. */
export function GraphicsQualitySelect() {
  const value = useGraphicsQuality();
  return (
    <select aria-label="Graphics quality" value={value} onChange={(event) => setGraphicsQuality(event.currentTarget.value as GraphicsQuality)}>
      {GRAPHICS_LEVELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  );
}
