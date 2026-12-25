import { lazy, Suspense, useEffect, useState } from "react";
import type { PlayerEditSetV1, StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import { IndexedDbPlayerEditSetKv, PlayerEditSetStore, WORLD_EDIT_SET_KEY_PREFIX } from "@lcxxvi/persistence";
import { stageEditSetForExhibition, type ExhibitionEditStaging } from "../world/player-edit-staging.js";
import type { NewGameWorldCopy } from "../world/new-game-world.js";
import "./player-editor.css";
import { WORLD_EDITOR_ROUTE } from "./editor-route.js";

const WorldSetPicker = lazy((): Promise<Pick<typeof import("./WorldSetPicker.js"), "default">> => import("./WorldSetPicker.js").catch(() => ({ default: () => <p role="alert">World edits could not be loaded.</p> })));

type PickerProps = {
  base: WorldPack;
  disabled: boolean;
  onStage: (copy: NewGameWorldCopy | null, note: string) => void;
  onStageRoster: (pack: StagedRosterPack, note: string) => void;
};

/** The two edit choices of the exhibition set-up: player edits, and (stage 10C) world edits when a world is saved. */
export default function EditSetPicker(props: PickerProps) {
  const [worlds, setWorlds] = useState(false);
  /** Using a world replaces any player edits in use, so the player choice starts again. */
  const [worldUses, setWorldUses] = useState(0);
  useEffect(() => {
    let live = true;
    new IndexedDbPlayerEditSetKv().listPrefix(WORLD_EDIT_SET_KEY_PREFIX).then(rows => { if (live) setWorlds(rows.length > 0); }).catch(() => { /* the player choice still works */ });
    return () => { live = false; };
  }, []);
  return <>
    <PlayerSetPicker key={worldUses} {...props} />
    {worlds
      ? <Suspense fallback={null}><WorldSetPicker {...props}
        onStage={(copy, note) => { setWorldUses(count => count + 1); props.onStage(copy, note); }}
        onStageRoster={(pack, note) => { setWorldUses(count => count + 1); props.onStageRoster(pack, note); }} /></Suspense>
      : <p className="muted pe-picker">No world edits yet. Change clubs and grounds in the <a href={WORLD_EDITOR_ROUTE}>World editor</a>.</p>}
  </>;
}

/**
 * The exhibition set-up's "Player edits" choice (stage E2a). Loaded on demand so the match screen's first load does not
 * carry the editor's code. An empty set starts the original world; a names-only set becomes an existing world copy;
 * a set with ability edits becomes an existing imported roster (owner item 182), with "Use its names only" beside it.
 */
function PlayerSetPicker({ base, disabled, onStage, onStageRoster }: PickerProps) {
  const [sets, setSets] = useState<PlayerEditSetV1[] | null>(null);
  const [chosen, setChosen] = useState("");
  const [result, setResult] = useState<{ staging: ExhibitionEditStaging; label: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    new PlayerEditSetStore().list()
      .then(listing => { if (live) setSets(listing.sets.filter(set => set.baseWorldCanonicalSha256 === FROZEN_WORLD_PINS.worldCanonicalSha256)); })
      .catch(() => { if (live) setSets([]); });
    return () => { live = false; };
  }, []);
  if (sets === null) return null;
  if (sets.length === 0) return <p className="muted pe-picker"><span>No player edit sets yet. Make one in the <a href="#player-editor">Player editor</a>.</span></p>;

  function use() {
    const set = sets!.find(candidate => candidate.editSetId === chosen);
    if (!set) return;
    try {
      const staging = stageEditSetForExhibition(set, base);
      setError("");
      setResult({ staging, label: set.label });
      if (staging.kind === "ORIGINAL") onStage(null, `"${set.label}" changes nothing a match uses, so the original world is used.`);
      if (staging.kind === "WORLD_COPY") onStage(staging.copy, `Names from "${set.label}" are ready for a new exhibition.`);
      if (staging.kind === "ROSTER") onStageRoster(staging.pack, `Edits from "${set.label}" are ready for a new exhibition, played as an imported roster.`);
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <div className="pe-picker" data-testid="edit-set-picker">
      <div className="action-row">
        <label>Player edits <select aria-label="Player edit set" value={chosen} disabled={disabled} onChange={event => { setChosen(event.currentTarget.value); setResult(null); }}>
          <option value="">Choose an edit set</option>
          {sets.map(set => <option key={set.editSetId} value={set.editSetId}>{set.label} ({set.mode === "NAME_CORRECTION" ? "names" : set.mode === "REALISM" ? "Realism" : "Unrestricted"})</option>)}
        </select></label>
        <button type="button" disabled={disabled || !chosen} onClick={use}>Use player edits</button>
      </div>
      {error && <p role="alert" className="career-error">{error}</p>}
      {result?.staging.kind === "ROSTER" && (
        <div role="status">
          <p>"{result.label}" changes ratings, roles or styles, or creates players, so it plays as an imported roster: its players are marked user supplied, and a T20 match uses the imported-roster engine. Saved matches remain unchanged.</p>
          {result.staging.namesOnly && <button type="button" disabled={disabled} onClick={() => onStage((result.staging as Extract<ExhibitionEditStaging, { kind: "ROSTER" }>).namesOnly, `Names from "${result.label}" are ready; its other edits are not used.`)}>Use its names only</button>}
        </div>
      )}
    </div>
  );
}
