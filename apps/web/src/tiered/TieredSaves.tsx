import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { formatGameDate } from "../career/format.js";
import { careerPhaseLabel } from "../display-labels.js";
import { readTieredSaves, type TieredSaves } from "../tiered-saves.js";
import { CORRUPT_SAVE, type TieredProblem } from "./tiered-problem.js";
import type { CareerBackup } from "../career/AbandonCareer.js";
import type { TieredClubChoice } from "./tiered-runtime.js";

export function ProblemBanner({ problem }: { problem: TieredProblem }) {
  return (
    <div role="alert" className="career-error" data-testid="tiered-problem">
      <p>{problem.message}</p>
      {problem.code && <p style={{ fontSize: "0.85em" }}>Code to report: <code style={{ fontSize: "1em", overflowWrap: "anywhere" }}>{problem.code}</code></p>}
    </div>
  );
}

const abandonChunk = () => import("../career/AbandonCareer.js");
export const AbandonCareer = lazy(() => abandonChunk().then((m) => ({ default: m.AbandonCareer })));
const AbandonedNote = lazy(() => abandonChunk().then((m) => ({ default: m.AbandonedNote })));
const UNREADABLE = "This save is damaged, or was made by a newer version of the game. It is kept as it is until you abandon it.";

/** The saved three-tier careers, newest first, as the eight-team career lists its own. Only "Abandon career", after its warning, deletes one. */
export function SavedCareers({ clubs, openId, busy, problem, open, backup, abandoned }: {
  clubs: readonly TieredClubChoice[]; openId: string | null; busy: boolean; problem: TieredProblem | null; open: (saveId: string) => void;
  backup: (saveId: string) => Promise<CareerBackup>; abandoned: () => void;
}) {
  const [list, setList] = useState<TieredSaves | "FAILED" | null>(null);
  const [tried, setTried] = useState<string | null>(null);
  const [unread, setUnread] = useState<readonly string[]>([]);
  const [gone, setGone] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const read = () => void readTieredSaves().then(setList, () => setList("FAILED"));
  useEffect(() => {
    read();
    if (openId) heading.current?.focus();
  }, []);
  // The save that could not be read: the one just tried, or on arrival the career last open.
  const failed = problem?.code === CORRUPT_SAVE && list && list !== "FAILED" ? tried ?? list.activeId : null;
  useEffect(() => { if (failed) setUnread((ids) => [...ids, failed]); }, [failed]);

  const note = gone && <Suspense fallback={null}><AbandonedNote text={gone} /></Suspense>;
  const abandon = (saveId: string, title: string, club: string | null = null, season: string | null = null) => (
    <Suspense fallback={null}>
      <AbandonCareer row saveId={saveId} title={title} club={club} season={season} blocked={busy ? "BUSY" : null} isOpen={saveId === openId} backup={() => backup(saveId)}
        onGone={(message) => { setGone(message); setTried(null); abandoned(); read(); }} />
    </Suspense>
  );
  if (list === "FAILED") return <p className="career-warning">Your saved careers could not be listed. Reload this page to try again.</p>;
  if (!openId && !(list && list.saves.length + list.damaged.length > 0)) return note;
  return (
    <section className="career-panel" data-testid="tiered-saves">
      {note}
      <h2 ref={heading} tabIndex={-1}>Continue career</h2>
      <div className="save-list" style={{ alignItems: "start" }}>
        {list?.saves.map((s) => {
          const own = clubs.find((c) => c.teamId === s.teamId)?.name;
          const club = s.imported && own;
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
              {abandon(s.saveId, s.title, own ? (s.title.includes(own) ? own : `${own} (the game's own name)`) : null, `Season ${s.seasonNumber} (${s.calendarYear})`)}
            </div>
          );
        })}
        {list?.damaged.map((d) => (
          <div key={d.saveId} className="career-warning save-slot-row" role="group" aria-label={d.title ?? "Three-tier career"} data-testid={`tiered-save-${d.saveId}`}>
            <div><strong>{d.title ?? "Three-tier career"}</strong><p>{UNREADABLE} <small><code>{d.saveId}</code></small></p></div>
            {abandon(d.saveId, d.title ?? "Three-tier career")}
          </div>
        ))}
      </div>
    </section>
  );
}
