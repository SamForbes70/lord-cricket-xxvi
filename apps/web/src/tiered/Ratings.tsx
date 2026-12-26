import type { CSSProperties } from "react";

/**
 * The career's ratings line ("Batting 45, bowling 22 to 30, ...") with a bar under each figure. The career's own
 * sentence stays on the page, whole, for a screen reader and a copy; the figures and bars are its picture, drawn by the style sheet. A scouted range is drawn as a range:
 * the bar shows what the club knows and no more.
 */
export function Ratings({ text, wide = false }: { text: string; wide?: boolean }) {
  const parts = text.split(", ").map((part) => /^(\D+) (\d+)(?: to (\d+))?$/.exec(part));
  if (parts.some((m) => !m)) return <>{text}</>;
  return (
    <span className="ratings" data-wide={wide || undefined} data-range={parts.some((m) => m![3]) || undefined}>
      <span className="ratings-words">{text}</span>
      {parts.map((m) => (
        <span key={m![1]} aria-hidden="true" className="rate" style={{ "--lo": m![3] ? m![2] : 0, "--hi": m![3] ?? m![2] } as CSSProperties}>
          <span className="rate-name" data-text={m![1]} /><b data-text={m![3] ? `${m![2]} to ${m![3]}` : m![2]} />
        </span>
      ))}
    </span>
  );
}
