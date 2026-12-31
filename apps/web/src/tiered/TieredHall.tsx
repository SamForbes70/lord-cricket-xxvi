import { useState } from "react";
import { HallPage } from "../hall/HallPage.js";
import type { TieredHallView } from "./tiered-hall.js";

const LEVELS: Readonly<Record<string, string>> = { "tier-1": "Tier 1", "tier-2": "Tier 2", "tier-3": "Tier 3" };
const GONE = { RETIRED: "retired", LEFT: "left the game" } as const;
/** The competition last looked at, so coming back from a player's page finds it again. */
let last: "club" | "international" = "club";

/** The three-tier career's Hall of Fame: the clubs' Twenty20 and the internationals', each with its own boards. */
export default function TieredHall({ view, openPlayer }: { view: TieredHallView; openPlayer: (playerId: string, linkId: string) => void }) {
  const [which, setWhich] = useState(last);
  last = which;
  const club = which === "club", linkId = (id: string) => `tiered-player-link-hall-${id}`;
  return (
    <HallPage
      key={which} hall={view[which]} ready untitled
      intro={club ? "The best Twenty20 players of all 24 clubs, rated out of 1,000. Every point is earned on the field." : "The best of the eight nations, rated out of 1,000 on international Twenty20 alone."}
      person={(id) => view.people[id] ?? null}
      gone={(id) => { const gone = view.people[id]?.gone; return gone ? GONE[gone] : null; }}
      now={(id) => view.people[id]?.now ?? null}
      hasPage={(id) => view.people[id]?.hasPage ?? false}
      club={(id) => view.teams[id] ?? { teamId: id, name: "Former club", colours: [] }}
      own={(p) => view.people[p.playerId]?.own ?? false}
      {...(club ? { level: (level: string) => LEVELS[level] ?? level } : {})}
      openPlayer={(id) => openPlayer(id, linkId(id))}
      linkId={linkId}
      choice={(
        <div className="hall-choice" role="group" aria-label="Competition">
          <button type="button" aria-pressed={club} onClick={() => setWhich("club")}>Club Twenty20</button>
          <button type="button" aria-pressed={!club} onClick={() => setWhich("international")}>International Twenty20</button>
        </div>
      )}
      how={club
        ? <li>Each tier has its own average player. A good day in tier 2 or tier 3 is then worth a little less than the same day in tier 1.</li>
        : <li>Only internationals count here, measured against the average international player.</li>}
    />
  );
}
