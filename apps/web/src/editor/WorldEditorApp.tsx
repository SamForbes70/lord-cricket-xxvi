import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import type { PlayerEditMode, PlayerEditSetV1, WorldPack } from "@lcxxvi/contracts";
import { WORLD_EDIT_REALISM_PITCH_RANGE_V1, type NationId, type NationPack, type WorldEditSetV1 } from "@lcxxvi/contracts/tiered";
import { PlayerEditSetStore } from "@lcxxvi/persistence";
import { pitchVerdict } from "@lcxxvi/projections";
import {
  applyWorldEditSet, checkWorldEditSet, fitWorldEditSet, newWorldEditSet, ratingEditedPlayerIds, setWorldEditClub, setWorldEditGround, setWorldEditLabel,
  setWorldEditMode, setWorldEditPlayers, setWorldEditTierSwap, verifyWorldEditSet, WORLD_EDIT_PITCH_KEYS, worldEditSeasonCloseCeiling, type WorldEditIssue,
} from "@lcxxvi/simulation/tiered";
import "../career/career.css";
import "./player-editor.css";
import { careerWorld } from "../career/world-state.js";
import { ModeMasthead } from "../ModeMasthead.js";
import { readReducedMotionSetting, reducedMotionClass } from "../motion-setting.js";
import { TeamCrest } from "../world/TeamCrest.js";
import { MODE_LABELS, PLAYER_EDITOR_ROUTE } from "./editor-route.js";
import { loadTieredEditBase, WorldEditSetStore } from "./tiered-base.js";

const BalanceReport = lazy((): Promise<Pick<typeof import("./BalanceReport.js"), "default">> => import("./BalanceReport.js").catch(() => ({ default: () => <p role="alert">The strength and age report could not be loaded.</p> })));

type Base = Readonly<{ world: WorldPack; nationPack: NationPack | null; tiers: readonly (readonly string[])[] | null }>;
type PitchKey = (typeof WORLD_EDIT_PITCH_KEYS)[number];
const MODES: readonly PlayerEditMode[] = ["NAME_CORRECTION", "REALISM", "UNRESTRICTED"];
const MODE_HELP: Record<PlayerEditMode, string> = {
  NAME_CORRECTION: "Club and ground names and club colours only.",
  REALISM: "Names, colours, tier swaps, and pitches inside the range of the original grounds.",
  UNRESTRICTED: "Any pitch from 0 to 100. Outside the original range the match engine has not been checked.",
};
const PITCH_LABELS: Record<PitchKey, string> = { seamBp: "Seam assistance", turnBp: "Spin assistance", variabilityBp: "Bounce variability", moistureBp: "Moisture" };
const EIGHT: Base = { world: careerWorld, nationPack: null, tiers: null };
const NEW_EIGHT = "new-eight", NEW_TIERS = "new-tiers";
const store = new WorldEditSetStore();
let tieredLoad: Promise<Base> | null = null;
const loadTiered = () => (tieredLoad ??= loadTieredEditBase().catch((reason) => { tieredLoad = null; throw reason; }));

const nowIso = () => new Date().toISOString();
const words = (reason: unknown) => (reason instanceof Error ? reason.message : String(reason));
const isTiers = (set: WorldEditSetV1) => set.baseWorldPackId === "fictional-tiers-24-01";
const baseOf = (set: WorldEditSetV1): Base | Promise<Base> => (isTiers(set) ? loadTiered() : EIGHT);
const groundOf = (teamId: string) => teamId.replace("team-", "ground-");
const ofHundred = (bp: number) => String(bp / 100);
function fresh(base: Base, label: string): WorldEditSetV1 {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return newWorldEditSet({ worldEditSetId: `ws-${id}`, label, base: base.world, mode: "REALISM", now: nowIso() });
}

/** A field that keeps what is being typed, passes on each usable value, and goes back to the set's value when left. */
function Field({ label, value, help, problem, disabled, number, read, onValue }: Readonly<{ label: string; value: string; help?: string; problem: string; disabled?: boolean; number?: boolean; read: (text: string) => boolean; onValue: (text: string) => void }>) {
  const [typed, setTyped] = useState<string | null>(null);
  const id = useId();
  const wrong = typed !== null && !read(typed);
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} style={{ minHeight: "2.4rem" }} {...(number ? { type: "number", min: 0, max: 100, step: 0.01, inputMode: "decimal" as const } : { maxLength: 80 })} value={typed ?? value} disabled={disabled} aria-invalid={wrong} aria-describedby={`${id}-help`}
        onChange={(event) => { const text = event.currentTarget.value; setTyped(text); if (read(text)) onValue(text); }} onBlur={() => setTyped(null)} />
      <p id={`${id}-help`} className={wrong ? "pe-help pe-issue-error" : "pe-help"}>{wrong ? problem : help}</p>
    </div>
  );
}
const usableName = (text: string) => text.trim().length > 0;
const usablePitch = (text: string) => text.trim() !== "" && Number(text) >= 0 && Number(text) <= 100;

/**
 * Plan step 10, stage 10C (docs/pavilion/step10/STAGE10C_WORLD_EDITOR_EXHIBITIONS.md): clubs, grounds and same-nation
 * tier swaps over either shipped world, kept as `LC_WORLD_EDIT_SET_V1`. Player edits come from the Player editor and are
 * carried unchanged. A saved set plays in exhibitions; careers from one are stage 10D, and the page says so.
 */
export function WorldEditorApp() {
  const [sets, setSets] = useState<WorldEditSetV1[]>([]);
  const [playerSets, setPlayerSets] = useState<PlayerEditSetV1[]>([]);
  const [damaged, setDamaged] = useState(0);
  const [saved, setSaved] = useState<WorldEditSetV1 | null>(null);
  /** The set as opened or first made: what "unsaved" is measured against, and what Cancel goes back to. */
  const [opened, setOpened] = useState<WorldEditSetV1 | null>(null);
  const [draft, setDraft] = useState<WorldEditSetV1 | null>(null);
  const [base, setBase] = useState<Base>(EIGHT);
  const [undo, setUndo] = useState<WorldEditSetV1[]>([]);
  const [redo, setRedo] = useState<WorldEditSetV1[]>([]);
  const [teamId, setTeamId] = useState("team-01");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "status" | "alert"; text: string } | null>(null);
  const [showBalance, setShowBalance] = useState(false);
  const [reducedMotion] = useState(readReducedMotionSetting);
  /** The field last changed: more typing in it is one step of Undo. */
  const lastField = useRef("");

  function show(set: WorldEditSetV1, from: Base, isSaved: boolean) {
    setBase(from);
    setSaved(isSaved ? set : null);
    setOpened(set);
    setDraft(set);
    setUndo([]);
    setRedo([]);
    setTeamId("team-01");
    lastField.current = "";
  }
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const [listing, players] = await Promise.all([store.list(), new PlayerEditSetStore().list()]);
        const first = listing.sets[0];
        const from = first ? await baseOf(first) : EIGHT;
        if (!live) return;
        setSets(listing.sets);
        setDamaged(listing.damaged.length);
        setPlayerSets(players.sets);
        show(first ?? fresh(EIGHT, "My world"), from, first !== undefined);
      } catch (reason) {
        if (!live) return;
        setMessage({ kind: "alert", text: `Saved worlds could not be read: ${words(reason)}` });
        show(fresh(EIGHT, "My world"), EIGHT, false);
      }
    })();
    return () => { live = false; };
  }, []);

  const check = useMemo(() => (draft ? checkWorldEditSet(base.world, draft, base.nationPack) : null), [draft, base]);
  const world = useMemo(() => {
    try { return draft ? applyWorldEditSet(base.world, draft) : base.world; } catch { return base.world; }
  }, [draft, base]);

  if (!draft || !check || !opened) {
    return <main className="career-shell player-editor" aria-labelledby="world-editor-title" data-testid="world-editor"><ModeMasthead titleId="world-editor-title" title="World editor" back={{ label: "Title screen", href: "#title" }} /><p role="status">Loading your worlds…</p></main>;
  }

  const tiers = isTiers(draft);
  const { nationPack } = base;
  const dirty = draft.worldEditSetSha256 !== opened.worldEditSetSha256;
  const nameOnly = draft.mode === "NAME_CORRECTION";
  const shippedTeam = new Map(base.world.teams.map((team) => [team.teamId, team]));
  const shippedGround = new Map(base.world.grounds.map((ground) => [ground.groundId, ground]));
  // Every id in the set is the shipped world's, so a club keeps its id here whatever tier it is swapped to.
  const clubNow = (id: string) => {
    const shipped = shippedTeam.get(id)!;
    const edit = draft.clubs.find((entry) => entry.teamId === id);
    return { name: edit?.name ?? shipped.name, colours: edit?.colours ?? shipped.colours };
  };
  const groundNow = (id: string) => {
    const shipped = shippedGround.get(id)!;
    const edit = draft.grounds.find((entry) => entry.groundId === id);
    const pitchPrior = Object.fromEntries(WORLD_EDIT_PITCH_KEYS.map((key) => [key, edit?.pitchPrior?.[key] ?? shipped.pitchPrior[key]])) as Record<PitchKey, number>;
    return { name: edit?.name ?? shipped.name, pitchPrior };
  };
  const shippedTier = (id: string) => (base.tiers?.findIndex((tier) => tier.includes(id)) ?? 0) + 1;
  const partnerOf = (id: string) => { const swap = draft.tierSwaps.find((entry) => entry.teamIdA === id || entry.teamIdB === id); return swap && (swap.teamIdA === id ? swap.teamIdB : swap.teamIdA); };
  const startingTier = (id: string) => shippedTier(partnerOf(id) ?? id);
  const club = clubNow(teamId);
  const ground = groundNow(groundOf(teamId));
  const clubEdited = draft.clubs.some((entry) => entry.teamId === teamId);
  const groundEdited = draft.grounds.some((entry) => entry.groundId === groundOf(teamId));
  const verdict = pitchVerdict(ground.pitchPrior.seamBp, ground.pitchPrior.turnBp);
  const carried = draft.players.editSetId === `es-${draft.worldEditSetId.slice(3)}` ? null : draft.players;
  // The wording of W5 and W7 is about careers, which a world set cannot start yet; the page says that itself.
  const issues = check.issues.filter((issue) => issue.code !== "W5" && issue.code !== "W7");

  function commit(edit: () => WorldEditSetV1, field = "") {
    try {
      const next = edit();
      if (next.worldEditSetSha256 === draft!.worldEditSetSha256) return;
      if (field === "" || field !== lastField.current) setUndo((stack) => [...stack.slice(-199), draft!]);
      lastField.current = field;
      setRedo([]);
      setDraft(next);
      setMessage(null);
    } catch (reason) { setMessage({ kind: "alert", text: words(reason) }); }
  }
  function step(from: WorldEditSetV1[], setFrom: typeof setUndo, setTo: typeof setUndo) {
    const next = from.at(-1);
    if (!next) return;
    lastField.current = "";
    setTo((stack) => [...stack, draft!]);
    setFrom((stack) => stack.slice(0, -1));
    setDraft(next);
  }
  const changeClub = (change: Parameters<typeof setWorldEditClub>[3], field = "") => commit(() => setWorldEditClub(draft, base.world, teamId, change, nowIso()), field && `${teamId}.${field}`);
  const changeGround = (change: Parameters<typeof setWorldEditGround>[3], field = "") => commit(() => setWorldEditGround(draft, base.world, groundOf(teamId), change, nowIso()), field && `${groundOf(teamId)}.${field}`);

  async function save() {
    setBusy(true);
    try {
      const set = fitWorldEditSet(draft!);
      verifyWorldEditSet(set, base.world, base.nationPack);
      await store.put(set);
      setSaved(set);
      setOpened(set);
      setDraft(set);
      lastField.current = "";
      setSets((list) => [set, ...list.filter((entry) => entry.worldEditSetId !== set.worldEditSetId)]);
      setMessage({ kind: "status", text: `Saved "${set.label}". Choose it under World edits when you set up a custom match.` });
    } catch (reason) {
      setMessage({ kind: "alert", text: check!.errors.length > 0 ? "Not saved. Fix the problems listed below first." : `Not saved: ${words(reason).slice(0, 300)}` });
    } finally { setBusy(false); }
  }
  async function open(id: string) {
    if (dirty && !window.confirm("Discard unsaved changes to this world?")) return;
    setBusy(true);
    setMessage({ kind: "status", text: "Loading the world…" });
    try {
      const stored = sets.find((set) => set.worldEditSetId === id);
      const from = stored ? await baseOf(stored) : id === NEW_TIERS ? await loadTiered() : EIGHT;
      show(stored ?? fresh(from, `My world ${sets.length + 1}`), from, stored !== undefined);
      setMessage(null);
    } catch (reason) {
      setMessage({ kind: "alert", text: words(reason) });
    } finally { setBusy(false); }
  }
  async function remove() {
    if (!saved || !window.confirm(`Delete the world "${saved.label}" and its backups? Matches already started from it are not changed.`)) return;
    setBusy(true);
    try {
      await store.remove(saved.worldEditSetId);
      setSets((list) => list.filter((set) => set.worldEditSetId !== saved.worldEditSetId));
      show(fresh(base, "My world"), base, false);
      setMessage({ kind: "status", text: "World deleted." });
    } catch (reason) {
      setMessage({ kind: "alert", text: `Not deleted: ${words(reason)}` });
    } finally { setBusy(false); }
  }

  function issueText({ code, targetId, field, message: text }: WorldEditIssue): string {
    // R7, R16 and R17 are found on the world with its swaps made, whose names are the ones on that id there.
    const swapped = ["R7", "R16", "R17"].includes(code);
    const name = shippedTeam.has(targetId) ? (swapped ? world.teams.find((team) => team.teamId === targetId)!.name : clubNow(targetId).name)
      : shippedGround.has(targetId) ? (swapped ? world.grounds.find((entry) => entry.groundId === targetId)!.name : groundNow(targetId).name)
        : world.players.find((player) => player.playerId === targetId)?.name;
    const key = field.split(".")[1] as PitchKey;
    const range = field.startsWith("pitchPrior.") && (code === "R10" || code === "W1") ? WORLD_EDIT_REALISM_PITCH_RANGE_V1[key] : null;
    const body = range ? `${PITCH_LABELS[key]} is outside the original grounds' range, ${ofHundred(range[0])} to ${ofHundred(range[1])}.${code === "R10" ? " Realism does not allow it." : ""}` : text;
    return name && !body.startsWith(name) ? `${name}: ${body}` : body;
  }

  return (
    <main className={`career-shell player-editor ${reducedMotionClass(reducedMotion)}`} aria-labelledby="world-editor-title" data-testid="world-editor">
      <ModeMasthead titleId="world-editor-title" title="World editor" back={{ label: "Title screen", href: "#title" }} />
      <section className="career-panel pe-setbar" aria-label="World controls">
        <div className="pe-setbar-row">
          <label>World <select aria-label="World" disabled={busy} value={saved?.worldEditSetId ?? (tiers ? NEW_TIERS : NEW_EIGHT)} onChange={(event) => void open(event.currentTarget.value)}>
            {saved === null && <option value={tiers ? NEW_TIERS : NEW_EIGHT}>{draft.label} (not saved yet)</option>}
            {sets.map((set) => <option key={set.worldEditSetId} value={set.worldEditSetId}>{set.label}{isTiers(set) ? " (24 clubs)" : " (8 clubs)"}</option>)}
            {(saved !== null || tiers) && <option value={NEW_EIGHT}>New world (8 clubs)</option>}
            {(saved !== null || !tiers) && <option value={NEW_TIERS}>New world (24 clubs, three tiers)</option>}
          </select></label>
          <Field label="Name of this world" value={draft.label} read={usableName} problem="Enter a name." onValue={(text) => commit(() => setWorldEditLabel(draft, text, nowIso()), "label")} />
          <fieldset className="pe-modes">
            <legend>Mode</legend>
            {MODES.map((mode) => <label key={mode}><input type="radio" name="we-mode" checked={draft.mode === mode} onChange={() => commit(() => setWorldEditMode(draft, mode, nowIso()))} /> {MODE_LABELS[mode]}</label>)}
          </fieldset>
        </div>
        <p className={`pe-mode-banner pe-mode-${draft.mode.toLowerCase()}`} role="note" data-testid="world-editor-mode"><strong>Mode: {MODE_LABELS[draft.mode]}.</strong> {MODE_HELP[draft.mode]}</p>
        <p className="muted">A saved world can be used in new exhibitions: choose it under World edits when you set up a <a href="#exhibition">custom match</a>. Careers, tournaments and scenarios do not use it yet. The original world is never changed.</p>
        {damaged > 0 && <p role="alert">{damaged} saved world{damaged === 1 ? " is" : "s are"} damaged and not shown. They are kept as stored.</p>}
        {message && <p role={message.kind} className={message.kind === "alert" ? "career-error" : undefined} data-testid="world-editor-message">{message.text}</p>}
        <div className="action-row pe-actions">
          <button type="button" onClick={() => step(undo, setUndo, setRedo)} disabled={busy || undo.length === 0}>Undo</button>
          <button type="button" onClick={() => step(redo, setRedo, setUndo)} disabled={busy || redo.length === 0}>Redo</button>
          <button type="button" className="primary" onClick={() => void save()} disabled={busy || (!dirty && saved !== null)}>Save</button>
          <button type="button" onClick={() => { show(opened, base, saved !== null); setMessage({ kind: "status", text: "Unsaved changes discarded." }); }} disabled={busy || !dirty}>Cancel</button>
          {saved && <button type="button" disabled={busy} onClick={() => void remove()}>Delete world</button>}
          <span className="pe-dirty" aria-live="polite">{dirty ? "Unsaved changes" : saved ? "All changes saved" : "Not saved yet"}</span>
        </div>
        {issues.length > 0 && (
          <ul className="pe-issues" aria-label="Problems with this world">
            {issues.map((issue, index) => <li key={index} className={`pe-issue-${issue.severity}`}><strong>{issue.severity === "error" ? "Not allowed" : "Note"}:</strong> {issueText(issue)}</li>)}
          </ul>
        )}
      </section>

      <section className="career-panel" aria-labelledby="we-club-heading">
        <h2 id="we-club-heading"><TeamCrest teamId={teamId} name={club.name} colours={club.colours} size={32} decorative />Club and ground</h2>
        <div className="pe-style">
          <label>Club to edit <select aria-label="Club to edit" value={teamId} onChange={(event) => setTeamId(event.currentTarget.value)}>
            {(base.tiers ?? [base.world.teams.map((team) => team.teamId)]).map((_, index) => {
              const options = base.world.teams.filter((team) => !tiers || startingTier(team.teamId) === index + 1)
                .map((team) => <option key={team.teamId} value={team.teamId}>{clubNow(team.teamId).name}{draft.clubs.some((entry) => entry.teamId === team.teamId) || draft.grounds.some((entry) => entry.groundId === groundOf(team.teamId)) ? " (edited)" : ""}</option>);
              return tiers ? <optgroup key={index} label={`Tier ${index + 1}`}>{options}</optgroup> : options;
            })}
          </select></label>
        </div>
        <div className="pe-filters" key={teamId}>
          <Field label="Club name" value={club.name} read={usableName} problem="Enter a name." help={`Originally ${shippedTeam.get(teamId)!.name}.`} onValue={(name) => changeClub({ name }, "name")} />
          {["Main colour", "Second colour"].map((label, index) => (
            <label key={label}>{label} <input type="color" value={club.colours[index]!.toLowerCase()} onChange={(event) => { const colours: [string, string] = [club.colours[0]!, club.colours[1]!]; colours[index] = event.currentTarget.value; changeClub({ colours }, `colour${index}`); }} /></label>
          ))}
          <Field label="Home ground name" value={ground.name} read={usableName} problem="Enter a name." help={`Originally ${shippedGround.get(groundOf(teamId))!.name}.`} onValue={(name) => changeGround({ name }, "name")} />
        </div>
        <fieldset className="pe-sectors" key={`${teamId}-pitch`}>
          <legend>Pitch at {ground.name}, out of 100</legend>
          {WORLD_EDIT_PITCH_KEYS.map((key) => {
            const [min, max] = WORLD_EDIT_REALISM_PITCH_RANGE_V1[key];
            return <Field key={key} number label={PITCH_LABELS[key]} value={ofHundred(ground.pitchPrior[key])} disabled={nameOnly} read={usablePitch} problem="Enter a number from 0 to 100."
              help={`Originally ${ofHundred(shippedGround.get(groundOf(teamId))!.pitchPrior[key])}. Original grounds: ${ofHundred(min)} to ${ofHundred(max)}.`} onValue={(text) => changeGround({ [key]: Math.round(Number(text) * 100) }, key)} />;
          })}
        </fieldset>
        <p data-testid="world-editor-pitch"><strong>{verdict.headline}.</strong> {verdict.detail}</p>
        <p className="pe-help">{nameOnly ? "Name Correction mode: pitches are shown but cannot change. " : ""}50 is neutral; higher numbers give bowlers more help. Bounce variability and moisture are kept with the world, but matches do not use them yet.</p>
        <div className="action-row">
          <button type="button" disabled={!clubEdited} onClick={() => { const { name, colours } = shippedTeam.get(teamId)!; changeClub({ name, colours: [colours[0]!, colours[1]!] }); }}>Restore this club</button>
          <button type="button" disabled={!groundEdited} onClick={() => { const { name, pitchPrior: { seamBp, turnBp, variabilityBp, moistureBp } } = shippedGround.get(groundOf(teamId))!; changeGround({ name, seamBp, turnBp, variabilityBp, moistureBp }); }}>Restore this ground</button>
        </div>
      </section>

      {tiers && nationPack && (
        <section className="career-panel" aria-labelledby="we-swap-heading">
          <h2 id="we-swap-heading">Starting tiers</h2>
          <p data-testid="world-editor-swap-note" role="note"><strong>Swaps do nothing yet.</strong> Each nation has one club in each tier. A swap makes two of them trade starting tiers, with their squads and home grounds. It is saved with this world for three-tier careers, which cannot start from an edited world yet. Exhibitions have no tiers and ignore it. The report below shows its effect.</p>
          <div className="pe-filters">
            {nationPack.nations.map((nation) => {
              const clubs = base.world.teams.map((team) => team.teamId).filter((id) => nationPack.clubHomeNation[id] === nation.nationId).sort((a, b) => shippedTier(a) - shippedTier(b));
              const current = draft.tierSwaps.find((swap) => clubs.includes(swap.teamIdA));
              const pairs = clubs.flatMap((a, index) => clubs.slice(index + 1).map((b): [string, string] => [a, b]));
              return <label key={nation.nationId}>{nation.name} <select aria-label={`Tier swap for ${nation.name}`} disabled={nameOnly && !current} value={current ? pairs.findIndex((pair) => pair.includes(current.teamIdA) && pair.includes(current.teamIdB)) : -1}
                onChange={(event) => { const pair = pairs[Number(event.currentTarget.value)] ?? null; commit(() => setWorldEditTierSwap(draft, nationPack, nation.nationId as NationId, pair, nowIso())); }}>
                <option value={-1}>No swap</option>
                {pairs.map((pair, index) => <option key={pair.join()} value={index}>{pair.map((id) => `${clubNow(id).name} (tier ${shippedTier(id)})`).join(" with ")}</option>)}
              </select></label>;
            })}
          </div>
          {nameOnly && <p className="pe-help">Name Correction mode does not allow tier swaps.</p>}
        </section>
      )}

      <section className="career-panel" aria-labelledby="we-players-heading">
        <h2 id="we-players-heading">Players</h2>
        <p>Edit players in the <a href={PLAYER_EDITOR_ROUTE}>Player editor</a>, then add that edit set here. This world keeps its own copy: later changes there do not reach it until you choose the set again.</p>
        <div className="pe-style">
          <label>Player edits in this world <select aria-label="Player edits in this world" value={carried ? carried.editSetSha256 : ""} onChange={(event) => { const next = playerSets.find((set) => set.editSetSha256 === event.currentTarget.value) ?? null; commit(() => setWorldEditPlayers(draft, next, nowIso())); }}>
            <option value="">None</option>
            {carried && !playerSets.some((set) => set.editSetSha256 === carried.editSetSha256) && <option value={carried.editSetSha256}>{carried.label} (this world's copy)</option>}
            {playerSets.filter((set) => set.baseWorldCanonicalSha256 === draft.baseWorldCanonicalSha256).map((set) => <option key={set.editSetId} value={set.editSetSha256}>{set.label} ({MODE_LABELS[set.mode]}{carried?.editSetId === set.editSetId && carried.editSetSha256 !== set.editSetSha256 ? ", newer version" : ""})</option>)}
          </select></label>
        </div>
      </section>

      <section className="career-panel" aria-labelledby="we-balance-heading">
        <h2 id="we-balance-heading">Strength and age report</h2>
        <button type="button" aria-expanded={showBalance} onClick={() => setShowBalance((shown) => !shown)}>{showBalance ? "Hide the report" : "Show the report"}</button>
        {showBalance && <Suspense fallback={<p role="status">Loading the report…</p>}><BalanceReport base={base.world} world={world} tiers={base.tiers} ratingCeiling={tiers ? worldEditSeasonCloseCeiling({ mode: draft.mode, ratingEdited: ratingEditedPlayerIds(base.world, draft.players).length > 0 }) : null} problems={check.errors.length > 0} /></Suspense>}
      </section>
    </main>
  );
}
