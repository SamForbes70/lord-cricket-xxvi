import { GAME_NAME } from "./game-name.js";
import { createContext, useContext, type ReactNode } from "react";
import { LeaveToTitle } from "./LeaveToTitle.js";
import "./masthead.css";

/** True where the screen's break-glass control is already shown elsewhere (the career screens' strip). */
export const LeaveControlElsewhere = createContext(false);

/** Where the masthead's back control goes: a route (`href`) or an in-screen step back (`onClick`). */
export type MastheadBack = { label: string; href: string } | { label: string; onClick: () => void; disabled?: boolean };

/**
 * CP02B (CD-026, CD-027): one masthead for the screens outside the career (match setup and the live match,
 * tournaments, scenarios, rain and player reviews). The same order everywhere: an optional back control, the game's
 * name as the eyebrow, then the screen's own title as the page's one `h1`. `compact` is the match screen's single
 * broadcast line. At the end sits "Leave and go to title", the way out of a stuck screen (LeaveToTitle.tsx), unless the
 * screen shows it elsewhere. The masthead itself reads nothing and changes nothing.
 */
export function ModeMasthead({
  title,
  eyebrow = GAME_NAME,
  back,
  titleId,
  compact = false,
  children,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  back?: MastheadBack | undefined;
  titleId?: string | undefined;
  compact?: boolean;
  /** Extra controls at the end of the bar (a status, a save badge). */
  children?: ReactNode;
}) {
  const leaveElsewhere = useContext(LeaveControlElsewhere);
  return (
    <header className={`masthead mode-masthead${compact ? " mode-masthead-compact" : ""}`} data-testid="mode-masthead">
      {back &&
        ("href" in back ? (
          <a className="mode-masthead-back" href={back.href}>
            <span aria-hidden="true">‹</span>
            {back.label}
          </a>
        ) : (
          <button type="button" className="mode-masthead-back" onClick={back.onClick} disabled={back.disabled}>
            <span aria-hidden="true">‹</span>
            {back.label}
          </button>
        ))}
      <div className="mode-masthead-text">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id={titleId} tabIndex={-1}>{title}</h1>
      </div>
      {(children || !leaveElsewhere) && (
        <div className="mode-masthead-end">
          {children}
          {/* The way out of any stuck state (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md). */}
          {!leaveElsewhere && <LeaveToTitle />}
        </div>
      )}
    </header>
  );
}
