import type { FormatSkills } from "@lcxxvi/contracts";
import { SKILL_LABELS, SKILL_SHORT, type SkillKey } from "./editor-fields.js";

const KEYS: SkillKey[] = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "stamina", "catching", "groundFielding", "throwing", "keeping"];

/**
 * The 14 ratings of one format on a 0 to 100 radar: the original as a dashed outline, the edited values filled. Drawn
 * by hand in SVG (no chart library). The numbers themselves are in the rating tabs and the comparison table beside it.
 */
export function RadarChart({ original, edited, caption }: { original: FormatSkills; edited: FormatSkills; caption: string }) {
  const size = 260;
  const centre = size / 2;
  const radius = 92;
  const point = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / KEYS.length - Math.PI / 2;
    const r = (radius * Math.max(0, Math.min(100, value))) / 100;
    return [centre + r * Math.cos(angle), centre + r * Math.sin(angle)] as const;
  };
  const polygon = (skills: FormatSkills) => KEYS.map((key, index) => point(index, skills[key]).map(n => n.toFixed(1)).join(",")).join(" ");
  const changed = KEYS.filter(key => original[key] !== edited[key]);
  const summary = changed.length === 0
    ? `${caption}: no ratings changed.`
    : `${caption}: ${changed.map(key => `${SKILL_LABELS[key]} ${original[key]} to ${edited[key]}`).join(", ")}.`;
  return (
    <figure className="pe-radar">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={summary}>
        {[25, 50, 75, 100].map(ring => (
          <polygon key={ring} className="pe-radar-ring" points={KEYS.map((_, index) => point(index, ring).map(n => n.toFixed(1)).join(",")).join(" ")} />
        ))}
        {KEYS.map((key, index) => {
          const [x, y] = point(index, 100);
          const [lx, ly] = point(index, 118);
          return (
            <g key={key}>
              <line className="pe-radar-axis" x1={centre} y1={centre} x2={x} y2={y} />
              <text className="pe-radar-label" x={lx} y={ly} textAnchor="middle" dominantBaseline="middle">{SKILL_SHORT[key]}</text>
            </g>
          );
        })}
        <polygon className="pe-radar-original" points={polygon(original)} />
        <polygon className="pe-radar-edited" points={polygon(edited)} />
      </svg>
      <figcaption>
        <span className="pe-key pe-key-edited" aria-hidden="true" /> Now{" "}
        <span className="pe-key pe-key-original" aria-hidden="true" /> Original
      </figcaption>
    </figure>
  );
}
