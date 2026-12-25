import type { ReactNode } from "react";

export type DuelSide = { name: string; line: string; portrait: ReactNode };

/**
 * The batter on strike against the bowler, in the control panel's spare room. A picture of what the score bar beside it
 * already says, so it is hidden from screen readers and its words are drawn by the style sheet, not repeated on the page.
 */
export function DuelCard({ batter, bowler }: { batter: DuelSide; bowler: DuelSide }) {
  return (
    <div className="duel" aria-hidden="true">
      <div className="duel-card">
        {[batter, bowler].map((side, n) => (
          <div key={n} className="duel-side">
            {side.portrait}
            <span className="duel-name" data-text={side.name} />
            <span className="duel-line" data-text={side.line} />
          </div>
        ))}
      </div>
    </div>
  );
}
