import { formatGameDate as day } from "../career/format.js";
import type { TieredView } from "./tiered-runtime.js";

/** Shown over every screen of a career opened at an earlier save because its newest one is damaged. */
export function RecoveryOffer({ view, busy, recover }: { view: TieredView; busy: boolean; recover: () => void }) {
  return (
    <section className="career-warning" role="alert" data-testid="tiered-recovery">
      <p>
        <strong>The newest save of this career is damaged.</strong> This page shows an earlier save, from{" "}
        {view.stage === "OPENING" ? `the start of season ${view.seasonNumber}` : `after the matches of ${day(view.date)}`}. You can look around, but nothing more can be saved to this career.
      </p>
      <p>To play on, continue from the earlier save. That makes a new career with &quot;(Recovered)&quot; in its name. The damaged one is kept as it is.</p>
      <button type="button" className="primary" disabled={busy} data-testid="tiered-recover" onClick={recover}>Continue from the earlier save in a new copy</button>
    </section>
  );
}

export const RecoveredNote = () => (
  <p className="career-warning" role="status" data-testid="tiered-recovered">
    This is the new copy, made from the earlier save. The damaged career was not changed and is still in Saved careers.
  </p>
);
