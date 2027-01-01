import { ORIGINAL_AUDIO_PROVENANCE_MANIFEST } from "@lcxxvi/projections";
import { ModeMasthead } from "../ModeMasthead.js";
import { matchEngineLabel } from "../match/model-label.js";
import { setSupportSlot } from "./support.js";

const BACK: Readonly<Record<string, string>> = {
  "#exhibition": "Back to the match", "#scenarios": "Back to scenarios", "#tournaments": "Back to tournaments", "#rain": "Back to rain and reviews",
  "#settings": "Back to settings", "#title": "Title screen",
};

const ENGINES: readonly { id: string; used: string; check: string }[] = [
  {
    id: "calibrated-t20-06",
    used: "Three-tier careers with umpires who can be wrong and player reviews: every match, played or left to the computer. It is the engine below, with the three-tier world's own express bowler.",
    check: "Checked as the engine below is. Its bowling speeds and its swing, seam and spin are design choices, not measured from real cricket.",
  },
  {
    id: "calibrated-t20-05",
    used: "New T20 exhibitions between the world's clubs. Each bowler chooses the ball, bowls at their own speed and tires, and the batter may pick it or be fooled. In a few matches something unusual stops play, and it can count.",
    check: "Built on the engine below. Its bowling speeds and its swing, seam and spin are design choices, not measured from real cricket.",
  },
  {
    id: "calibrated-t20-04",
    used: "T20 exhibitions between the world's clubs started before the engine above. It adds fields set for the batter on strike, the bowler's line, and batters reading a yorker or bouncer repeated in a spell.",
    check: "Calibrated against real men's T20 international ball by ball records, but it does not pass every calibration check.",
  },
  {
    id: "calibrated-t20-03",
    used: "Careers without player reviews, T20 tournaments, tours, auctions and scenario challenges, T20 rain and player-review matches, and T20 exhibitions with an imported roster.",
    check: "Calibrated against real men's T20 international ball by ball records, but it does not pass every calibration check.",
  },
  {
    id: "calibrated-odi-01",
    used: "New one-day exhibitions, scenario challenges, tournaments, tours and auctions, and one-day rain and player-review matches. In a few exhibitions something unusual stops play, and it can count.",
    check: "Calibrated against real men's ODI ball by ball records, but it does not pass every calibration check.",
  },
  {
    id: "synthetic-alpha-01",
    used: "Five-day matches, careers copied from a finished single season, and anything started before the engines above. In a few new five-day matches something unusual stops play, and it can count.",
    check: "Not calibrated against real cricket.",
  },
];

/** About and support: what the game is, how far to trust its cricket, and the technical detail behind the last screen. */
export function AboutPage({ from }: { from: string }) {
  const manifest = ORIGINAL_AUDIO_PROVENANCE_MANIFEST;
  return (
    <main className="career-shell" data-testid="about-page">
      <ModeMasthead title="About and support" back={{ label: BACK[from] ?? "Back to the career", href: from }} />
      <section className="career-panel" data-testid="about-panel">
        <h2>About this game</h2>
        <p>
          Lord Penwright KC Cricket 2027 is fictional: 160 invented players in 8 squads, with a larger invented world of 24 clubs in the
          three-tier career. The one exception is the Australian domestic names you can choose for a three-tier career:
          they are altered names of real clubs and players. Matches use the game&apos;s own rules, which are not certified
          against ICC playing conditions and make no claim to match real cricket.
        </p>
        <p>
          The same match history always gives the same scorecard. An exported match carries that history and the names of
          the engine and rules it was played with, so it can be resumed and checked. Rain in a five-day match works the
          same way. The Duckworth-Lewis-Stern method is not used.
        </p>
      </section>
      <section className="career-panel" data-testid="about-match-engines">
        <h2>How true to life is the cricket?</h2>
        <p>
          <strong>The match engines are not fully calibrated.</strong> Read results, ratings and win chances as this
          game&apos;s own, not as a guide to real cricket. A match keeps the engine it started with, and each save,
          export and diagnostic names it.
        </p>
        <ul>
          {ENGINES.map((engine) => (
            <li key={engine.id}><strong>{matchEngineLabel(engine.id)}</strong>. {engine.used} {engine.check}</li>
          ))}
        </ul>
      </section>
      <section className="career-panel" aria-labelledby="about-support-heading" data-testid="about-support">
        <h2 id="about-support-heading">The match or career you came from</h2>
        <p>
          Its engine, record checks and diagnostic file are listed here. If nothing is listed, open a match or a career
          first and choose About and support from there.
        </p>
        <div ref={setSupportSlot} data-testid="support-slot" />
      </section>
      <details className="career-panel" data-testid="audio-provenance-details">
        <summary>Where the sounds come from ({manifest.assets.length} original sounds)</summary>
        <p>{manifest.attributionNotice}</p>
        <p>List version: {manifest.manifestVersion}</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Sound</th><th scope="col">Channel</th><th scope="col">Origin</th><th scope="col">Licence</th><th scope="col">SHA-256</th></tr></thead>
            <tbody>
              {manifest.assets.map((asset) => (
                <tr key={asset.assetId}>
                  <td>{asset.title}</td><td>{asset.channel}</td><td>{asset.origin}</td><td>{asset.license}</td>
                  <td><code>{asset.sha256.slice(0, 12)}…</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </main>
  );
}
