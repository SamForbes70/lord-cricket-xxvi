import { useEffect, useRef, useState } from "react";
import { formatGameDate } from "../career/format.js";
import { careerPhaseLabel } from "../display-labels.js";
import { readTieredSaves, type TieredSaves } from "../tiered-saves.js";
import { CORRUPT_SAVE, type TieredProblem } from "./tiered-problem.js";
import type { TieredClubChoice } from "./tiered-runtime.js";

export function ProblemBanner({ problem }: { problem: TieredProblem }) {
  return (
    <div role="alert" className="career-error" data-testid="tiered-problem">
      <p>{problem.message}</p>
      {problem.code && <p style={{ fontSize: "0.85em" }}>Code to report: <code style={{ fontSize: "1em", overflowWrap: "anywhere" }}>{problem.code}</code></p>}
    </div>
  );
}

const UNREADABLE = "This save is damaged, or was made by a newer version of the game. It is kept as it is.";

/** The saved three-tier careers, newest first, as the eight-team career lists its own. Nothing here deletes a save. */
export function SavedCareers({ clubs, openId, busy, problem, open }: {
  clubs: readonly TieredClubChoice[]; openId: string | null; busy: boolean; problem: TieredProblem | null; open: (saveId: string) => void;
}) {
  const [list, setList] = useState<TieredSaves | "FAILED" | null>(null);
  const [tried, setTried] = useState<string | null>(null);
  const [unread, setUnread] = useState<readonly string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    void readTieredSaves().then(setList, () => setList("FAILED"));
    if (openId) heading.current?.focus();
  }, []);
  // The save that could not be read: the one just tried, or on arrival the career last open.
  const failed = problem?.code === CORRUPT_SAVE && list && list !== "FAILED" ? tried ?? list.activeId : null;
  useEffect(() => { if (failed) setUnread((ids) => [...ids, failed]); }, [failed]);

  if (list === "FAILED") return <p className="career-warning">Your saved careers could not be listed. Reload this page to try again.</p>;
  if (!openId && !(list && list.saves.length + list.damaged.length > 0)) return null;
  return (
    <section className="career-panel" data-testid="tiered-saves">
      <h2 ref={heading} tabIndex={-1}>Continue career</h2>
      <div className="save-list" style={{ alignItems: "start" }}>
        {list?.saves.map((s) => {
          const club = s.imported && clubs.find((c) => c.teamId === s.teamId)?.name;
          return (
            <div key={s.saveId} className="save-slot-row" role="group" aria-label={s.title}>
              <button type="button" className="save-continue-btn" disabled={busy} data-testid={`tiered-save-${s.saveId}`} onClick={() => { setTried(s.saveId); open(s.saveId); }}>
                {s.title} · {s.completedFixtures}/168 club matches · {careerPhaseLabel(s.phase)}{s.saveId === openId && " · Open now"}
                <small>
                  {club && `${club} (the game's own name) · `}Season {s.seasonNumber} ({s.calendarYear}){s.tierNumber && ` · Tier ${s.tierNumber}`} · {s.completedSeasons} closed · {formatGameDate(s.currentDate)} · Last saved{" "}
                  {new Date(s.updatedAt).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}
                </small>
              </button>
              {unread.includes(s.saveId) && <p className="career-warning" style={{ gridColumn: "1 / -1", margin: 0 }}>{UNREADABLE}</p>}
            </div>
          );
        })}
        {list?.damaged.map((d) => (
          <div key={d.saveId} className="career-warning" data-testid={`tiered-save-${d.saveId}`}>
            <strong>{d.title ?? "Three-tier career"}</strong>
            <p>{UNREADABLE} <small><code>{d.saveId}</code></small></p>
          </div>
        ))}
      </div>
    </section>
  );
}
