import type { ReactNode } from "react";
import type { TieredWorkerDone } from "./tiered-career.worker.js";
import type { ClubMoraleView, ProfileMoraleView } from "./tiered-morale-view.js";
import type { ProfileTraitsView } from "./tiered-traits-view.js";

/**
 * Plan step 8, stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md; owner items 130, 135 to 137): the morale parts of the
 * three-tier career's pages, their own page chunk. The worker sends only the managed club's own players' morale, and a
 * friend at another club by name, club and band; this page lays them out.
 */
type Send = (command: { type: "CAPTAIN"; playerId: string } | { type: "ADD_MORALE" } | { type: "ADD_TRAITS" }) => Promise<TieredWorkerDone | null>;

/** Item 135 (C.4): the offer to add morale to a career saved before it. */
export const MORALE_OFFER =
  "Add morale, captains and team-mates. Your players' morale is worked out from last season's results, selections, contracts and promotions. Two things were not saved and count as neutral: international call-up squads and pay at the start of last season. Captains and friendships start this season. This cannot be undone.";

export function MoraleOffer({ run, busy, done }: { run: Send; busy: boolean; done: () => void }) {
  return (
    <p data-testid="tiered-morale-offer">{MORALE_OFFER}{" "}
      <button type="button" disabled={busy} data-testid="tiered-add-morale" onClick={() => void run({ type: "ADD_MORALE" }).then((r) => r && done())}>Add morale</button>
    </p>
  );
}

/** Stage 8B (item 161): the offer to add personality traits to a career saved before them. */
export function TraitsOffer({ run, busy, done }: { run: Send; busy: boolean; done: () => void }) {
  return (
    <p data-testid="tiered-traits-offer">Add personality traits. Every player gets five traits, drawn as at the start of a career. Morale, captains, friends and rivals stay as they are. This cannot be undone.{" "}
      <button type="button" disabled={busy} data-testid="tiered-add-traits" onClick={() => void run({ type: "ADD_TRAITS" }).then((r) => r && done())}>Add traits</button>
    </p>
  );
}

/** Item 136: the squad's morale, its captain and, at a season opening, naming a new one (item 130). */
export function SquadMorale({ morale, names, run, busy, link }: {
  morale: ClubMoraleView; names: ReadonlyMap<string, string>; run: Send; busy: boolean; link: (playerId: string, name: string) => ReactNode;
}) {
  // Stage 8B (item 162): the character column and each player's leadership beside "Make captain".
  const traits = morale.players.some((p) => p.character);
  return (
    <section className="career-panel" aria-labelledby="tiered-morale-heading" data-testid="tiered-morale">
      <h3 id="tiered-morale-heading">Morale</h3>
      <p data-testid="tiered-captain">Captain: {morale.captainName}. The captain leads the side when picked; otherwise the wicketkeeper does.{morale.canNameCaptain ? " You can name a new captain before the season starts." : ""}</p>
      <div className="table-wrap">
        <table className="data-table" data-testid="tiered-morale-table">
          <caption>Morale of your players, 0 to 100</caption>
          <thead><tr><th scope="col">Player</th><th scope="col" className="num">Morale</th><th scope="col">Mood</th><th scope="col">Main reason</th>{traits && <th scope="col">Character</th>}{morale.canNameCaptain && <th scope="col">Captain</th>}</tr></thead>
          <tbody>
            {morale.players.map((p) => (
              <tr key={p.playerId} data-testid={`tiered-morale-${p.playerId}`}>
                <th scope="row">{link(p.playerId, names.get(p.playerId) ?? p.playerId)}{p.captain ? " (captain)" : ""}</th>
                <td className="num">{p.morale}</td><td>{p.band}</td><td>{p.reason}</td>{traits && <td>{p.character}</td>}
                {morale.canNameCaptain && <td>{p.captain ? "Captain" : (
                  <button type="button" disabled={busy} data-testid={`tiered-make-captain-${p.playerId}`} onClick={() => void run({ type: "CAPTAIN", playerId: p.playerId })}>Make captain</button>
                )}{p.leadership && <> {p.leadership}</>}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Items 136 and 137: a player's morale on his page, with his friends and rival (elsewhere: name, club and mood only). */
export function PlayerMorale({ morale }: { morale: ProfileMoraleView }) {
  return (
    <section className="career-panel" aria-labelledby="tiered-player-morale" data-testid="tiered-player-morale">
      <h3 id="tiered-player-morale">Morale</h3>
      <p data-testid="tiered-player-morale-line">{morale.morale}, {morale.band}{morale.captain ? ", club captain" : ""}. {morale.reason}.</p>
      {morale.bonds.length === 0 ? <p>No close friend or rival named.</p> : (
        <ul data-testid="tiered-player-bonds">
          {morale.bonds.map((b) => (
            <li key={b.playerId} data-testid="tiered-player-bond">{b.kind}: {b.name}, {b.club}, {b.morale === null ? b.band : `${b.morale}, ${b.band}`}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Stage 8B (items 160 and 162): a player's traits on his page; another club's player shows only the known ones. */
export function PlayerTraits({ traits }: { traits: ProfileTraitsView }) {
  return (
    <section className="career-panel" aria-labelledby="tiered-player-traits" data-testid="tiered-player-traits">
      <h3 id="tiered-player-traits">Character</h3>
      <p data-testid="tiered-player-character">Character: {traits.summary}{traits.insight ? ` (${traits.insight})` : ""}</p>
      <ul>{traits.rows.map((r) => <li key={r.trait}>{r.trait}: {r.word === null ? "Not yet known" : `${r.word}. ${r.line}`}</li>)}</ul>
      {traits.change && <p data-testid="tiered-player-trait-change">{traits.change}</p>}
    </section>
  );
}
