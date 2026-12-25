import type { CSSProperties } from "react";

/**
 * The career's ratings line ("Batting 45, bowling 22 to 30, ...") with a bar under each figure. The words are the career's own,
 * character for character, so a screen reader and a copy read the same sentence. A scouted range is drawn as a range:
 * the bar shows what the club knows and no more.
 */
export function Ratings({ text, wide = false }: { text: string; wide?: boolean }) {
  const parts = text.split(", ").map((part) => /^(\D+) (\d+)(?: to (\d+))?$/.exec(part));
  if (parts.some((m) => !m)) return <>{text}</>;
  return (
    <span className="ratings" data-wide={wide || undefined}>
      {parts.map((m, i) => (
        <span key={m![1]} className="rate" style={{ "--lo": m![3] ? m![2] : 0, "--hi": m![3] ?? m![2] } as CSSProperties}>
          <span className="rate-name">{m![1]} </span><b>{m![3] ? `${m![2]} to ${m![3]}` : m![2]}</b>{i < parts.length - 1 && <span className="rate-stop">, </span>}
        </span>
      ))}
    </span>
  );
}
