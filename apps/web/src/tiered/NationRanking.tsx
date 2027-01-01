import type { NationLook, NationRankView } from "./tiered-views.js";

/**
 * World state V28 (owner decision 274): the ranking of the eight nations and their emblems. Each emblem is a simple drawing of
 * our own in the nation's two colours: no board's badge, flag or mark is copied.
 */
const DRAWINGS: Readonly<Record<string, string>> = {
  FEATHER: "M7 18C8 11 11 7 17 5C17 11 14 15 9 16M7 18L14 9",
  OAK: "M12 19V9M12 14L8 11M12 12L16 9M6 10A3 3 0 0 1 9 6A3.5 3.5 0 0 1 15 6A3 3 0 0 1 18 10",
  SUN: "M6 16A6 6 0 0 1 18 16ZM12 5V7.5M5.5 8.5L7.5 10.5M18.5 8.5L16.5 10.5M5 19H19",
  WAVE: "M4 16C8 16 8 8 13 8C16 8 17 11 15 12.5M4 19C8 19 9 16 12 16S16 19 20 19",
  BAOBAB: "M10 19L10.5 11M14 19L13.5 11M10.5 11L6 8M13.5 11L18 8M12 11V6M8 19H16",
  PEAK: "M4 18L10 7L13 12L15 9L20 18ZM8.3 10H11.8",
  SHELL: "M12 19L5 11A7 6 0 0 1 19 11ZM12 19V6M12 19L8.5 7M12 19L15.5 7",
  BOAT: "M5 15H19L16.5 19H7.5ZM12 15V5L18 13H12",
};

/** Decorative: the nation's name always stands beside it. */
export function NationEmblem({ look }: { look: NationLook }) {
  return (
    <svg style={{ verticalAlign: "middle", marginRight: "0.4em" }} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="11.5" fill={look.colours[0]} stroke={look.colours[1]} />
      <path d={DRAWINGS[look.emblem]} fill="none" stroke={look.colours[1]} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const movedText = (n: number) => (n === 0 ? "No change" : `${n > 0 ? "Up" : "Down"} ${Math.abs(n)}`);

export function NationRanking({ rows, played }: { rows: readonly NationRankView[]; played: number }) {
  return (
    <section className="career-panel" aria-labelledby="tiered-ranking-heading">
      <h3 id="tiered-ranking-heading">World ranking</h3>
      <div className="table-wrap">
        <table className="data-table" data-testid="tiered-nation-ranking">
          <caption>World ranking after {played} of this season&apos;s 24 internationals</caption>
          <thead><tr><th scope="col"><abbr title="Position">Pos</abbr></th><th scope="col">Nation</th><th scope="col" className="num">Points</th><th scope="col">This season</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.nation}>
                <td className="num">{r.place}</td>
                <th scope="row"><NationEmblem look={r.look} /> {r.nation}{r.hasUserPlayer ? ", with your players" : ""}</th>
                <td className="num">{r.points}</td><td>{movedText(r.moved)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>The order starts from the men&apos;s T20 ranking of May 2026. The points are this game&apos;s own: a win takes points from the loser, and more from a side ranked well above. The ranking as a season opens sets the second window&apos;s fixtures.</p>
    </section>
  );
}
