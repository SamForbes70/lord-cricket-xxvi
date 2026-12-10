import { useEffect, useRef, useState } from "react";
import type { TieredClubChoice, TieredProgress, TieredView } from "./tiered-runtime.js";
import type { TieredWorkerDone, TieredWorkerRequest, TieredWorkerResponse } from "./tiered-career.worker.js";

/**
 * Plan step 5, stage 4A: the three-tier career's screen. Plain and temporary: the styled tier tables, the international
 * page and the rest of the display are stage 4B. Everything runs in the worker; this screen only sends commands and
 * shows the view that comes back. Loaded only when the route is opened, so the eight-team career never loads it.
 */
type Pending = { resolve: (r: TieredWorkerDone) => void };
type Command = TieredWorkerRequest extends infer R ? (R extends TieredWorkerRequest ? Omit<R, "id"> : never) : never;

function writerOwner(): string {
  const key = "lcxxvi-writer-owner";
  let owner = sessionStorage.getItem(key);
  if (!owner) {
    owner = `tab-${crypto.randomUUID()}`;
    sessionStorage.setItem(key, owner);
  }
  return owner;
}

export function TieredCareerApp() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const nextId = useRef(1);
  const [view, setView] = useState<TieredView | null>(null);
  const [clubs, setClubs] = useState<TieredClubChoice[]>([]);
  const [opened, setOpened] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(true);
  const [progress, setProgress] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [download, setDownload] = useState<{ url: string; fileName: string } | null>(null);

  useEffect(() => {
    const w = new Worker(new URL("./tiered-career.worker.ts", import.meta.url), { type: "module", name: writerOwner() });
    worker.current = w;
    w.onmessage = (event: MessageEvent<TieredWorkerResponse>) => {
      const r = event.data;
      if (r.kind === "PROGRESS") {
        const p = r.progress;
        setProgress("date" in p ? `Playing ${(p as TieredProgress).date}: ${p.clubMatchesPlayed} club matches and ${p.internationalsPlayed} internationals played this season.` : `Checking match records: ${p.done} of ${p.total}.`);
        return;
      }
      pending.current.get(r.id)?.resolve(r);
      pending.current.delete(r.id);
    };
    void run({ type: "OPEN" }).then((r) => {
      if (r?.clubs) setClubs(r.clubs);
      setOpened(true);
    });
    return () => w.terminate();
  }, []);

  async function run(command: Command): Promise<TieredWorkerDone | null> {
    const w = worker.current;
    if (!w) return null;
    setBusy(true);
    setProblem(null);
    const id = nextId.current++;
    const reply = await new Promise<TieredWorkerDone>((resolve) => {
      pending.current.set(id, { resolve });
      w.postMessage({ ...command, id } as TieredWorkerRequest, command.type === "IMPORT" ? [command.bytes.buffer] : []);
    });
    setBusy(false);
    setProgress(null);
    if (reply.error !== null) {
      setProblem(reply.error);
      return null;
    }
    if (reply.view) setView(reply.view);
    return reply;
  }

  async function create(teamId: string) {
    const r = await run({ type: "CREATE", teamId });
    if (r) setChoosing(false);
  }

  async function exportCareer() {
    const r = await run({ type: "EXPORT" });
    if (r?.file) {
      if (download) URL.revokeObjectURL(download.url);
      setDownload({ url: URL.createObjectURL(new Blob([r.file.bytes as Uint8Array<ArrayBuffer>], { type: "application/zip" })), fileName: r.file.fileName });
    }
  }

  async function importCareer(file: File) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await run({ type: "IMPORT", bytes });
  }

  const showPicker = opened && (choosing || view === null);
  return (
    <main className="career-shell" data-testid="tiered-career">
      <h1>Three-tier career</h1>
      {!opened && <p role="status">Opening the three-tier world...</p>}
      {problem && <p role="alert" data-testid="tiered-problem">{problem}</p>}
      {progress && <p role="status" data-testid="tiered-progress">{progress}</p>}
      {showPicker && (
        <section className="panel">
          <h2>New three-tier career</h2>
          <p>Choose any of the 24 clubs. The top tier is tier 1. Two clubs go up and two go down between tiers each season.</p>
          {[1, 2, 3].map((tierNumber) => (
            <div key={tierNumber}>
              <h3>Tier {tierNumber}</h3>
              <div className="team-picker">
                {clubs.filter((c) => c.tierNumber === tierNumber).map((c) => (
                  <button key={c.teamId} type="button" className="team-card" disabled={busy} data-testid={`tiered-club-${c.teamId}`} onClick={() => void create(c.teamId)}>
                    <strong>{c.name}</strong>
                    <span>{c.nation}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {view && <button type="button" disabled={busy} onClick={() => setChoosing(false)}>Back to {view.clubName}</button>}
        </section>
      )}
      {view && !choosing && (
        <>
          <section className="panel">
            <h2>{view.clubName}</h2>
            <p data-testid="tiered-status">
              Season {view.seasonNumber} ({view.calendarYear}), tier {view.tierNumber}.{" "}
              {view.stage === "OPENING" ? `The season starts on ${view.date}.` : view.stage === "SEASON_FINISHED" ? `The season ended on ${view.date}.` : `Saved after the matches of ${view.date}.`}
            </p>
            <p>
              {view.clubMatchesPlayed} club matches and {view.internationalsPlayed} internationals played this season. Finished seasons: {view.completedSeasons}.
            </p>
            <div className="action-row">
              <button type="button" disabled={busy} data-testid="tiered-advance" onClick={() => void run({ type: "ADVANCE" })}>
                {view.stage === "SEASON_FINISHED" ? "Close the season and start the next" : "Play to the next match day"}
              </button>
              <button type="button" disabled={busy} onClick={() => setChoosing(true)}>Start another three-tier career</button>
            </div>
            <p>Your club's matches are played automatically in this version.</p>
          </section>
          <section className="panel">
            <h2>Next fixture</h2>
            <p data-testid="tiered-next-fixture">
              {view.nextFixture
                ? `Round ${view.nextFixture.roundNumber} on ${view.nextFixture.date}: ${view.nextFixture.home ? "home to" : "away to"} ${view.nextFixture.opponent}.`
                : "No club fixture left this season."}
            </p>
            {view.lastResults.length > 0 && (
              <>
                <h3>Recent results</h3>
                <ul>{view.lastResults.map((line) => <li key={line}>{line}</li>)}</ul>
              </>
            )}
          </section>
          <section className="panel">
            <h2>Tier {view.tierNumber} table</h2>
            <table data-testid="tiered-table">
              <thead><tr><th scope="col">Rank</th><th scope="col">Club</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Lost</th><th scope="col">Tied</th><th scope="col">No result</th><th scope="col">Points</th></tr></thead>
              <tbody>
                {view.table.map((row) => (
                  <tr key={row.teamId}>
                    <td>{row.rank}</td><td>{row.isUser ? <strong>{row.name}</strong> : row.name}</td><td>{row.played}</td><td>{row.wins}</td><td>{row.losses}</td><td>{row.ties}</td><td>{row.noResults}</td><td>{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel">
            <h2>Selection room</h2>
            <p>Availability for the next fixture. The XI is picked for you in this version.</p>
            <ul data-testid="tiered-squad">
              {view.squad.map((p) => <li key={p.playerId}>{p.name}: {p.status}</li>)}
            </ul>
          </section>
          <section className="panel">
            <h2>Export and import</h2>
            {view.canExport
              ? <button type="button" disabled={busy} data-testid="tiered-export" onClick={() => void exportCareer()}>Export this career</button>
              : <p>A career can be exported at the start of a season. This one can be exported when the next season starts.</p>}
            {download && <p><a href={download.url} download={download.fileName}>Download {download.fileName}</a></p>}
            <label>
              Import a three-tier career{" "}
              <input type="file" disabled={busy} data-testid="tiered-import" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void importCareer(f); }} />
            </label>
          </section>
        </>
      )}
    </main>
  );
}
