import { useEffect, useId, useRef, useState } from "react";
import { describeOpenMatch, leaveToTitle, type LeaveChoice, type OpenMatch } from "./break-glass.js";
import "./leave-to-title.css";

/**
 * The break-glass control (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md): on every screen but the title, a small
 * "Leave and go to title" button. It opens a short panel that says what will happen, so a stray click changes nothing;
 * the panel's own button then stops any match in progress, keeps it in Saved games and goes to the title screen.
 * `variant="strip"` is the career screens' version, a slim bar above the screen (they have their own masthead).
 */
export function LeaveToTitle({ variant = "masthead" }: { variant?: "masthead" | "strip" }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [match, setMatch] = useState<OpenMatch | null>(null);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      opener.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const leave = (choice: LeaveChoice) => {
    if (leaving) return;
    setLeaving(true);
    void leaveToTitle(choice).finally(() => setLeaving(false));
  };
  const body = (
    <div className={`leave-title leave-title-${variant}`} data-testid="leave-to-title">
      <button
        ref={opener}
        type="button"
        className="leave-title-open"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setMatch(describeOpenMatch());
          setOpen((now) => !now);
        }}
      >
        Leave and go to title
      </button>
      {open && (
        <div ref={panel} id={panelId} className="leave-title-panel" role="group" aria-label="Leave and go to title">
          {match?.kind === "CAREER" ? (
            <>
              <p>
                This stops the match here and takes you to the title screen. Your career match is kept and nothing is
                deleted. If the match is stuck, you can abandon it instead: it is kept in Saved games as an exhibition and
                the career fixture stays unplayed.
              </p>
              <div className="leave-title-actions">
                <button type="button" className="primary" disabled={leaving} onClick={() => leave("KEEP")}>Leave and keep the career match</button>
                <button type="button" disabled={leaving} onClick={() => leave("ABANDON_CAREER")}>Abandon the career match</button>
                <button type="button" disabled={leaving} onClick={() => { setOpen(false); opener.current?.focus(); }}>Stay here</button>
              </div>
            </>
          ) : (
            <>
              <p>
                {match
                  ? "This stops the match here and takes you to the title screen. The match is kept in Saved games, and Continue will not reopen it. Nothing is deleted."
                  : "This takes you to the title screen. Nothing is changed or deleted."}
              </p>
              <div className="leave-title-actions">
                <button type="button" className="primary" disabled={leaving} onClick={() => leave("KEEP")}>Leave now</button>
                <button type="button" disabled={leaving} onClick={() => { setOpen(false); opener.current?.focus(); }}>Stay here</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
  return variant === "strip" ? <nav className="leave-title-strip" aria-label="Way out">{body}</nav> : body;
}
