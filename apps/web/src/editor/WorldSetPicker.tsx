import { useEffect, useState } from "react";
import type { StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import type { WorldEditSetV1 } from "@lcxxvi/contracts/tiered";
import type { NewGameWorldCopy } from "../world/new-game-world.js";
import { stageWorldEditSetForExhibition } from "../world/world-edit-staging.js";
import { MODE_LABELS, WORLD_EDITOR_ROUTE } from "./editor-route.js";
import { loadTieredEditBase, WorldEditSetStore } from "./tiered-base.js";

/**
 * Plan step 10, stage 10C: the exhibition set-up's "World edits" choice, loaded only when a world has been saved. The
 * chosen world becomes a world copy or an imported roster (world/world-edit-staging.ts); its note says which.
 */
export default function WorldSetPicker({ base, disabled, onStage, onStageRoster }: {
  base: WorldPack;
  disabled: boolean;
  onStage: (copy: NewGameWorldCopy | null, note: string) => void;
  onStageRoster: (pack: StagedRosterPack, note: string) => void;
}) {
  const [sets, setSets] = useState<WorldEditSetV1[]>([]);
  const [damaged, setDamaged] = useState(0);
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    new WorldEditSetStore().list()
      .then((listing) => { if (live) { setSets(listing.sets); setDamaged(listing.damaged.length); } })
      .catch((reason: unknown) => { if (live) setError(`Saved worlds could not be read: ${reason instanceof Error ? reason.message : String(reason)}`); });
    return () => { live = false; };
  }, []);

  async function use() {
    const set = sets.find((candidate) => candidate.worldEditSetId === chosen);
    if (!set) return;
    setBusy(true);
    setError("");
    try {
      const tiers = set.baseWorldPackId === "fictional-tiers-24-01" ? await loadTieredEditBase() : null;
      const staging = stageWorldEditSetForExhibition(set, tiers?.world ?? base, tiers?.nationPack ?? null);
      const swaps = set.tierSwaps.length > 0 ? " Its tier swaps are not used in exhibitions." : "";
      if (staging.kind === "ORIGINAL") onStage(null, `"${set.label}" changes nothing a match uses, so the original world is used.`);
      else if (staging.kind === "WORLD_COPY") onStage(staging.copy, `The world "${set.label}" is ready for a new exhibition.`);
      else onStageRoster(staging.pack, `The world "${set.label}" is ready for a new exhibition. It plays as an imported roster: its players are marked user supplied, and a T20 match uses the imported-roster engine.${swaps}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally { setBusy(false); }
  }

  return (
    <div className="pe-picker" data-testid="world-set-picker">
      <div className="action-row">
        <label>World edits <select aria-label="World edits" value={chosen} disabled={disabled || busy} onChange={(event) => setChosen(event.currentTarget.value)}>
          <option value="">Choose a world</option>
          {sets.map((set) => <option key={set.worldEditSetId} value={set.worldEditSetId}>{set.label} ({set.baseWorldPackId === "fictional-tiers-24-01" ? "24" : "8"} clubs, {MODE_LABELS[set.mode]})</option>)}
        </select></label>
        <button type="button" disabled={disabled || busy || !chosen} onClick={() => void use()}>Use world edits</button>
        <a href={WORLD_EDITOR_ROUTE}>World editor</a>
      </div>
      {damaged > 0 && <p className="muted">{damaged} saved world{damaged === 1 ? " is" : "s are"} damaged and not shown.</p>}
      {error && <p role="alert" className="career-error">{error}</p>}
    </div>
  );
}
