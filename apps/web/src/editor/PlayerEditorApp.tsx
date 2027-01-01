import { PlayerScore } from "../world/ScoreBadge.js";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { FormatSkills, PlayerEditMode, PlayerEditSetV1, WorldPack } from "@lcxxvi/contracts";
import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import { PlayerEditSetStore } from "@lcxxvi/persistence";
import {
  applyPlayerEditSet, checkPlayerEditSet, clonePlayerIntoSquad, newPlayerEditSet, PLAYER_EDIT_FORMATS, PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR,
  PLAYER_EDIT_RULES, playerAgeInSeason, playerEditDerived, removeCreatedPlayer, restorePlayerEditAll, restorePlayerEditFields, scaleSkillGroup,
  setPlayerEditField, setPlayerEditIdentity, setPlayerEditLabel, setPlayerEditMode, setPlayerEditTraits, verifyPlayerEditSet, type PlayerEditDescriptiveField, type PlayerEditPath,
} from "@lcxxvi/simulation";
import type { TieredEditBase } from "./tiered-base.js";
import "../career/career.css";
import "./player-editor.css";
import { careerWorld } from "../career/world-state.js";
import { ModeMasthead } from "../ModeMasthead.js";
import { PlayerPortrait } from "../world/PlayerPortrait.js";
import { readReducedMotionSetting, reducedMotionClass } from "../motion-setting.js";
import { RadarChart } from "./RadarChart.js";
import { MODE_LABELS, PLAYER_EDITOR_FOCUS_KEY } from "./editor-route.js";
import {
  EDITOR_TRAIT_NAMES, EDITOR_TRAIT_WORDS, FORMAT_LABELS, IDENTITY_NUMBER_FIELDS, IDENTITY_TEXT_FIELDS, MODE_HELP, ROLE_LABELS, SECTOR_LABELS, SKILL_HELP, SKILL_LABELS, STYLE_LABELS,
  TAB_LABELS, TAB_SKILLS, type EditorTab, type SkillKey,
} from "./editor-fields.js";

/** Plan step 10, stage 10B: the strength and age report, loaded when it is first opened. */
const BalanceReport = lazy((): Promise<Pick<typeof import("./BalanceReport.js"), "default">> => import("./BalanceReport.js").catch(() => ({ default: () => <p role="alert">The strength and age report could not be loaded.</p> })));

type Player = WorldPack["players"][number];
type Format = (typeof PLAYER_EDIT_FORMATS)[number];

/**
 * A number typed freely: "1", "18", "185". Only a whole number in range (or an empty box) reaches the draft; the rest
 * stays in the box, with a note once the player leaves it, so a half-typed number is never thrown away.
 */
function NumberBox({ label, min, max, saved, save }: Readonly<{ label: string; min: number; max: number; saved: number | undefined; save: (value: number | undefined) => void }>) {
  const [typed, setTyped] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const wrong = typed !== null && left;
  return (
    <label>{label} <input aria-label={label} inputMode="numeric" maxLength={4} value={typed ?? saved ?? ""} aria-invalid={wrong} onFocus={() => setLeft(false)} onBlur={() => setLeft(true)} onChange={event => {
      const raw = event.currentTarget.value.trim();
      const value = Number(raw);
      const ok = raw === "" || (/^\d+$/.test(raw) && value >= min && value <= max);
      setTyped(ok ? null : raw);
      if (ok) save(raw === "" ? undefined : value);
    }} />{wrong && <span role="alert">Not saved: type a whole number from {min} to {max}.</span>}</label>
  );
}

const eightBase = careerWorld;
/** Stage E2b: a set on the three-tier world starts new three-tier careers; its base is loaded when first needed. */
const TIERS = "fictional-tiers-24-01";
type BaseKind = "EIGHT" | "TIERS";
const store = new PlayerEditSetStore();
let tieredLoad: Promise<TieredEditBase> | null = null;
const loadTiered = () => (tieredLoad ??= import("./tiered-base.js").then(m => m.loadTieredEditBase()).catch(reason => { tieredLoad = null; throw reason; }));

function nowIso(): string {
  return new Date().toISOString();
}
function newEditSetId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `es-${Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("")}`;
}
function freshSet(label: string, tiered: TieredEditBase | null = null): PlayerEditSetV1 {
  return tiered
    ? newPlayerEditSet({ editSetId: newEditSetId(), label, base: tiered.world, baseWorldCanonicalSha256: tiered.baseWorldCanonicalSha256, mode: "REALISM", now: nowIso() })
    : newPlayerEditSet({ editSetId: newEditSetId(), label, base: eightBase, baseWorldCanonicalSha256: FROZEN_WORLD_PINS.worldCanonicalSha256, mode: "REALISM", now: nowIso() });
}
const baseKindOf = (set: PlayerEditSetV1): BaseKind => (set.baseWorldPackId === TIERS ? "TIERS" : "EIGHT");
const teamOf = (world: WorldPack, playerId: string) => world.teams.find(team => team.squadIds.includes(playerId));
const ageOf = (player: Player) => playerAgeInSeason(player.birthDate, PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR);

/**
 * Player Editor stage E2a (docs/pavilion/editor/STAGE_E2A_BUILD.md): edit sets over the eight-team world used by
 * exhibitions. Every change is an override beside the untouched base world, so any field, player or the whole set can
 * be restored. Undo and redo are for this visit; the saved set keeps its own change log. Stage E2b
 * (docs/pavilion/editor/STAGE_E2B_BUILD.md): a set may instead be made on the three-tier world, to start new three-tier
 * careers; it can also fix players' five traits, and is checked as the world edit set a career wraps it in.
 */
export function PlayerEditorApp() {
  const [sets, setSets] = useState<PlayerEditSetV1[]>([]);
  const [damaged, setDamaged] = useState(0);
  const [saved, setSaved] = useState<PlayerEditSetV1 | null>(null);
  const [draft, setDraft] = useState<PlayerEditSetV1 | null>(null);
  const [undo, setUndo] = useState<PlayerEditSetV1[]>([]);
  const [redo, setRedo] = useState<PlayerEditSetV1[]>([]);
  const [selectedId, setSelectedId] = useState<string>(eightBase.players[0]!.playerId);
  const [tiered, setTiered] = useState<TieredEditBase | null>(null);
  const [tab, setTab] = useState<EditorTab>("batting");
  const [format, setFormat] = useState<Format>("T20");
  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [ageFilter, setAgeFilter] = useState("");
  const [editedOnly, setEditedOnly] = useState(false);
  const [message, setMessage] = useState<{ kind: "status" | "alert"; text: string } | null>(null);
  const [replaceId, setReplaceId] = useState("");
  const [showBalance, setShowBalance] = useState(false);
  const [reducedMotion] = useState(readReducedMotionSetting);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      let focus: string | null = null;
      try { focus = sessionStorage.getItem(PLAYER_EDITOR_FOCUS_KEY); sessionStorage.removeItem(PLAYER_EDITOR_FOCUS_KEY); } catch { /* storage unavailable */ }
      try {
        const listing = await store.list();
        if (!live) return;
        const usable = listing.sets.filter(set => set.baseWorldCanonicalSha256 === FROZEN_WORLD_PINS.worldCanonicalSha256 || set.baseWorldPackId === TIERS);
        setSets(usable);
        setDamaged(listing.damaged.length);
        const first = usable[0] ?? null;
        if (first && baseKindOf(first) === "TIERS") { const loaded = await loadTiered(); if (!live) return; setTiered(loaded); }
        setSaved(first);
        setDraft(first ?? freshSet("My players"));
      } catch (reason) {
        if (!live) return;
        setMessage({ kind: "alert", text: `Saved edit sets could not be read: ${reason instanceof Error ? reason.message : String(reason)}` });
        setDraft(freshSet("My players"));
      }
      if (focus && eightBase.players.some(player => player.playerId === focus)) setSelectedId(focus);
    })();
    return () => { live = false; };
  }, []);

  // At phone width the list comes first, so choosing a player takes focus (and the view) to his details.
  const chosenByHand = useRef(false);
  useEffect(() => {
    if (!chosenByHand.current) return;
    chosenByHand.current = false;
    heading.current?.focus();
  }, [selectedId]);

  const kind: BaseKind = draft ? baseKindOf(draft) : "EIGHT";
  const base: WorldPack = kind === "TIERS" && tiered ? tiered.world : eightBase;
  const ready = draft !== null && (kind === "EIGHT" || tiered !== null);
  const check = useMemo(() => {
    if (!draft || !ready) return null;
    const own = checkPlayerEditSet(base, draft);
    if (kind === "EIGHT" || !tiered) return own;
    // Stage E2b: the three-tier checks of the wrapped set, beside E2a's own (whose codes R13, W2 and W3 repeat them).
    const extra = tiered.check(draft).filter(issue => !["R13", "W2", "W3", "W7"].includes(issue.code))
      .map(issue => ({ severity: issue.severity, playerId: issue.targetId, field: issue.field, message: issue.message }));
    return { ...own, issues: [...own.issues, ...extra], errors: [...own.errors, ...extra.filter(issue => issue.severity === "error")] };
  }, [draft, ready, kind, tiered, base]);
  const world = useMemo(() => {
    if (!draft || !ready) return base;
    try { return applyPlayerEditSet(base, draft); } catch { return base; }
  }, [draft, ready, base]);
  const dirty = draft !== null && (saved === null ? draft.overrides.length + draft.created.length + draft.descriptive.length > 0 || draft.label !== "My players" : draft.editSetSha256 !== saved.editSetSha256);

  if (!draft || !check || !ready) {
    return <main className="career-shell player-editor" aria-labelledby="player-editor-title" data-testid="player-editor"><ModeMasthead titleId="player-editor-title" title="Player editor" back={{ label: "Title screen", href: "#title" }} /><p role="status">Loading edit sets…</p></main>;
  }

  const editedIds = new Set([...draft.overrides.map(o => o.playerId), ...draft.created.map(c => c.player.playerId), ...draft.descriptive.map(d => d.playerId)]);
  const createdIds = new Set(draft.created.map(c => c.player.playerId));
  const player = world.players.find(p => p.playerId === selectedId) ?? world.players[0]!;
  const original = base.players.find(p => p.playerId === player.playerId) ?? (() => {
    const created = draft.created.find(c => c.player.playerId === player.playerId);
    return base.players.find(p => p.playerId === created?.clonedFrom) ?? player;
  })();
  const isCreated = createdIds.has(player.playerId);
  const identity = draft.descriptive.find(d => d.playerId === player.playerId);
  const team = teamOf(world, player.playerId);
  const nameOnly = draft.mode === "NAME_CORRECTION";
  const rules = draft.mode === "UNRESTRICTED" ? PLAYER_EDIT_RULES.UNRESTRICTED : PLAYER_EDIT_RULES.REALISM;
  const playerIssues = check.issues.filter(issue => issue.playerId === player.playerId || issue.playerId === team?.teamId);

  function commit(next: PlayerEditSetV1) {
    if (!draft || next.editSetSha256 === draft.editSetSha256) return;
    setUndo(stack => [...stack.slice(-199), draft]);
    setRedo([]);
    setDraft(next);
    setMessage(null);
  }
  function attempt(edit: () => PlayerEditSetV1) {
    try { commit(edit()); } catch (reason) { setMessage({ kind: "alert", text: reason instanceof Error ? reason.message : String(reason) }); }
  }
  const setField = (path: PlayerEditPath, value: string | number | null) => attempt(() => setPlayerEditField(draft, base, player.playerId, path, value, nowIso()));

  function undoOne() {
    const previous = undo.at(-1);
    if (!previous) return;
    setRedo(stack => [...stack, draft!]);
    setUndo(stack => stack.slice(0, -1));
    setDraft(previous);
  }
  function redoOne() {
    const next = redo.at(-1);
    if (!next) return;
    setUndo(stack => [...stack, draft!]);
    setRedo(stack => stack.slice(0, -1));
    setDraft(next);
  }
  async function save() {
    try {
      verifyPlayerEditSet(draft, base);
      if (kind === "TIERS") tiered!.verify(draft!);
      await store.put(draft!);
      setSaved(draft);
      setSets(list => [draft!, ...list.filter(set => set.editSetId !== draft!.editSetId)]);
      setMessage({ kind: "status", text: `Saved "${draft!.label}".` });
    } catch (reason) {
      const text = reason instanceof Error ? reason.message : String(reason);
      setMessage({ kind: "alert", text: check!.requiredMode !== draft!.mode && check!.errors.length > 0
        ? `This set needs ${MODE_LABELS[check!.requiredMode]} mode. Switch mode or change the values marked below. (${text.slice(0, 300)})`
        : `Not saved: ${text.slice(0, 400)}` });
    }
  }
  function cancel() {
    setUndo([]);
    setRedo([]);
    setDraft(saved ?? freshSet("My players", kind === "TIERS" ? tiered : null));
    setMessage({ kind: "status", text: "Unsaved changes discarded." });
  }
  async function openSet(editSetId: string) {
    if (dirty && !window.confirm("Discard unsaved changes to this edit set?")) return;
    const next = editSetId === "" || editSetId === "new-tiers" ? null : sets.find(set => set.editSetId === editSetId) ?? null;
    let three = tiered;
    if (editSetId === "new-tiers" || (next && baseKindOf(next) === "TIERS")) {
      try {
        setMessage({ kind: "status", text: "Loading the three-tier world…" });
        three = await loadTiered();
        setTiered(three);
      } catch (reason) {
        setMessage({ kind: "alert", text: reason instanceof Error ? reason.message : String(reason) });
        return;
      }
    }
    setSaved(next);
    setDraft(next ?? freshSet(`My players ${sets.length + 1}`, editSetId === "new-tiers" ? three : null));
    setUndo([]);
    setRedo([]);
    setMessage(null);
  }
  async function deleteSet() {
    if (!saved || !window.confirm(`Delete the edit set "${saved.label}" and its backups? Games already started from it are not changed.`)) return;
    await store.remove(saved.editSetId);
    const rest = sets.filter(set => set.editSetId !== saved.editSetId);
    setSets(rest);
    setSaved(rest[0] ?? null);
    setDraft(rest[0] && (baseKindOf(rest[0]) === "EIGHT" || tiered) ? rest[0] : freshSet("My players"));
    if (rest[0] && baseKindOf(rest[0]) === "TIERS" && !tiered) setSaved(null);
    setUndo([]);
    setRedo([]);
    setMessage({ kind: "status", text: "Edit set deleted." });
  }

  const teamNames = new Map(world.teams.map(t => [t.teamId, t.name]));
  const query = search.trim().toLowerCase();
  const list = world.players.filter(p => {
    if (query && !p.name.toLowerCase().includes(query) && !p.playerId.includes(query)) return false;
    if (teamFilter && teamOf(world, p.playerId)?.teamId !== teamFilter) return false;
    if (roleFilter && p.role !== roleFilter) return false;
    if (ageFilter) {
      const age = ageOf(p);
      if (ageFilter === "young" && age > 22) return false;
      if (ageFilter === "prime" && (age < 23 || age > 29)) return false;
      if (ageFilter === "senior" && age < 30) return false;
    }
    if (editedOnly && !editedIds.has(p.playerId)) return false;
    return true;
  });

  const derived = playerEditDerived(player);
  const originalDerived = playerEditDerived(original);
  const skills = player.skills[format]!;
  const originalSkills = original.skills[format]!;

  function ratingRow(key: SkillKey) {
    const value = skills[key];
    const was = originalSkills[key];
    const id = `pe-${format}-${key}`;
    const out = value < rules.ratingMin || value > rules.ratingMax;
    return (
      <div className={`pe-rating${value !== was ? " pe-changed" : ""}`} key={key}>
        <label htmlFor={id}>{SKILL_LABELS[key]} <span className="pe-was">{value !== was ? `was ${was}` : ""}</span></label>
        <input type="range" min={0} max={100} value={value} disabled={nameOnly} aria-label={`${SKILL_LABELS[key]} slider (${FORMAT_LABELS[format]})`}
          onChange={event => setField(`skills.${format}.${key}`, Number(event.currentTarget.value))} />
        <input id={id} type="number" inputMode="numeric" min={0} max={100} value={value} disabled={nameOnly} aria-invalid={out}
          onChange={event => { const next = Number(event.currentTarget.value); if (Number.isInteger(next) && next >= 0 && next <= 100) setField(`skills.${format}.${key}`, next); }} />
        {value !== was && !isCreated && <button type="button" className="pe-restore" disabled={nameOnly} onClick={() => attempt(() => restorePlayerEditFields(draft!, base, player.playerId, [`skills.${format}.${key}`], nowIso()))}>Restore</button>}
        <p className="pe-help">{SKILL_HELP[key]}</p>
      </div>
    );
  }

  function proportional(label: string, keys: SkillKey[], current: number) {
    if (draft!.mode !== "UNRESTRICTED") return null;
    const max = keys.length * 100;
    return (
      <label className="pe-proportional">{label} (moves its {keys.length} ratings in proportion)
        <input type="range" min={0} max={max} value={current} onChange={event => {
          const target = Number(event.currentTarget.value);
          const scaled = scaleSkillGroup(skills, keys, target);
          attempt(() => {
            let next = draft!;
            for (const key of keys) if (scaled[key] !== skills[key]) next = setPlayerEditField(next, base, player.playerId, `skills.${format}.${key}`, scaled[key], nowIso());
            return next;
          });
        }} />
      </label>
    );
  }

  /** Stage E2b (owner item 175, Q11): the five traits a new three-tier career gives this player, or the career's own draw. */
  function traitsControl() {
    const traits = draft!.traits?.find(entry => entry.playerId === player.playerId)?.traits ?? null;
    const setTraits = (next: string | null) => attempt(() => setPlayerEditTraits(draft!, player.playerId, next, nowIso()));
    return (
      <fieldset className="pe-traits" data-testid="player-editor-traits">
        <legend>Personality traits in a new career</legend>
        <label className="pe-check"><input type="checkbox" checked={traits !== null} onChange={event => setTraits(event.currentTarget.checked ? "11111" : null)} /> Set this player's traits (otherwise each career draws them)</label>
        {traits !== null && EDITOR_TRAIT_NAMES.map((name, index) => (
          <label key={name}>{name} <select aria-label={name} value={traits[index]} onChange={event => setTraits(traits.slice(0, index) + event.currentTarget.value + traits.slice(index + 1))}>
            {EDITOR_TRAIT_WORDS[index]!.map((word, level) => <option key={word} value={String(level)}>{word}</option>)}
          </select></label>
        ))}
      </fieldset>
    );
  }

  const changes: { label: string; was: string; now: string }[] = [];
  if (player.name !== original.name) changes.push({ label: "Name", was: original.name, now: player.name });
  for (const field of ["role", "bowlingStyle", "batHand", "bowlHand"] as const) if (player[field] !== original[field]) changes.push({ label: field, was: String(original[field] ?? "none"), now: String(player[field] ?? "none") });
  for (const f of PLAYER_EDIT_FORMATS) for (const key of Object.keys(SKILL_LABELS) as SkillKey[]) {
    if (player.skills[f]![key] !== original.skills[f]![key]) changes.push({ label: `${FORMAT_LABELS[f]} ${SKILL_LABELS[key]}`, was: String(original.skills[f]![key]), now: String(player.skills[f]![key]) });
  }
  player.shotSectorWeights.forEach((weight, index) => { if (weight !== original.shotSectorWeights[index]) changes.push({ label: SECTOR_LABELS[index]!, was: String(original.shotSectorWeights[index]), now: String(weight) }); });

  return (
    <main className={`career-shell player-editor ${reducedMotionClass(reducedMotion)}`} aria-labelledby="player-editor-title" data-testid="player-editor">
      <ModeMasthead titleId="player-editor-title" title="Player editor" back={{ label: "Title screen", href: "#title" }} />
      <section className="career-panel pe-setbar" aria-label="Edit set controls">
        <div className="pe-setbar-row">
          <label>Edit set <select aria-label="Edit set" value={saved?.editSetId ?? (kind === "TIERS" ? "new-tiers" : "")} onChange={event => void openSet(event.currentTarget.value)}>
            {saved === null && <option value={kind === "TIERS" ? "new-tiers" : ""}>{draft.label} (not saved yet)</option>}
            {sets.map(set => <option key={set.editSetId} value={set.editSetId}>{set.label}{baseKindOf(set) === "TIERS" ? " (three-tier world)" : ""}</option>)}
            {(saved !== null || kind === "TIERS") && <option value="">New edit set (exhibition world)</option>}
            {(saved !== null || kind === "EIGHT") && <option value="new-tiers">New edit set (three-tier world)</option>}
          </select></label>
          <label>Name of this set <input aria-label="Name of this set" maxLength={80} value={draft.label} onChange={event => { const value = event.currentTarget.value; if (value.trim().length > 0) attempt(() => setPlayerEditLabel(draft, value, nowIso())); }} /></label>
          <fieldset className="pe-modes">
            <legend>Mode</legend>
            {(["NAME_CORRECTION", "REALISM", "UNRESTRICTED"] as PlayerEditMode[]).map(mode => (
              <label key={mode}><input type="radio" name="pe-mode" checked={draft.mode === mode} onChange={() => attempt(() => setPlayerEditMode(draft, mode, nowIso()))} /> {MODE_LABELS[mode]}</label>
            ))}
          </fieldset>
        </div>
        <p className={`pe-mode-banner pe-mode-${draft.mode.toLowerCase()}`} data-testid="player-editor-mode" role="note">
          <strong>Mode: {MODE_LABELS[draft.mode]}.</strong> {MODE_HELP[draft.mode]}
          {check.requiredMode !== draft.mode && check.errors.length > 0 && <> These values need <strong>{MODE_LABELS[check.requiredMode]}</strong>.</>}
        </p>
        {kind === "TIERS" && draft.mode !== "NAME_CORRECTION" && <p className="pe-development" data-testid="player-editor-development" role="note">{tiered!.developmentLine(draft)}</p>}
        {kind === "TIERS"
          ? <p className="muted">This set is on the three-tier world. Choose it when starting a new three-tier career; the career keeps a copy, so later changes here do not change it. The original world is never changed. Player names must all be different, and each club keeps 14 players of its home nation and 6 from 6 other nations. A created player takes the nation of the player replaced.</p>
          : <p className="muted">Edits apply to new exhibitions with the world's clubs. The original world is never changed. A set that changes ratings, roles or styles, or creates players, plays as an imported roster. Careers and scenarios are not affected.</p>}
        {damaged > 0 && <p role="alert">{damaged} saved edit set{damaged === 1 ? " is" : "s are"} damaged and not shown. They are kept as stored.</p>}
        {message && <p role={message.kind} className={message.kind === "alert" ? "career-error" : undefined} data-testid="player-editor-message">{message.text}</p>}
        <div className="action-row pe-actions">
          <button type="button" onClick={undoOne} disabled={undo.length === 0}>Undo</button>
          <button type="button" onClick={redoOne} disabled={redo.length === 0}>Redo</button>
          <button type="button" className="primary" onClick={() => void save()} disabled={!dirty}>Save</button>
          <button type="button" onClick={cancel} disabled={!dirty}>Cancel</button>
          <button type="button" onClick={() => { if (window.confirm("Restore every player in this set to the original world? Identity text is kept.")) attempt(() => restorePlayerEditAll(draft, nowIso())); }} disabled={draft.overrides.length + draft.created.length === 0}>Reset all players</button>
          {saved && <button type="button" onClick={() => void deleteSet()}>Delete set</button>}
          <span className="pe-dirty" aria-live="polite">{dirty ? "Unsaved changes" : "All changes saved"}</span>
        </div>
      </section>

      <section className="career-panel" aria-labelledby="pe-balance-heading">
        <h2 id="pe-balance-heading">Strength and age report</h2>
        <button type="button" aria-expanded={showBalance} onClick={() => setShowBalance(open => !open)}>{showBalance ? "Hide the report" : "Show the report"}</button>
        {showBalance && <Suspense fallback={<p role="status">Loading the report…</p>}><BalanceReport base={base} world={world} tiers={kind === "TIERS" ? tiered!.tiers : null} ratingCeiling={kind === "TIERS" ? tiered!.ratingCeiling(draft) : null} problems={check.errors.length > 0} /></Suspense>}
      </section>

      <div className="pe-layout">
        <section className="career-panel pe-list" aria-labelledby="pe-list-heading">
          <h2 id="pe-list-heading">Players <span className="muted">{list.length} of {world.players.length}</span></h2>
          <div className="pe-filters">
            <label>Search <input type="search" aria-label="Search players" value={search} onChange={event => setSearch(event.currentTarget.value)} placeholder="Name or id" /></label>
            <label>Team <select aria-label="Filter by team" value={teamFilter} onChange={event => setTeamFilter(event.currentTarget.value)}>
              <option value="">All teams</option>
              {world.teams.map(t => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}
            </select></label>
            <label>Role <select aria-label="Filter by role" value={roleFilter} onChange={event => setRoleFilter(event.currentTarget.value)}>
              <option value="">All roles</option>
              {Object.entries(ROLE_LABELS).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
            </select></label>
            <label>Age in {PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR} <select aria-label="Filter by age" value={ageFilter} onChange={event => setAgeFilter(event.currentTarget.value)}>
              <option value="">Any age</option>
              <option value="young">22 or under</option>
              <option value="prime">23 to 29</option>
              <option value="senior">30 or over</option>
            </select></label>
            <label className="pe-check"><input type="checkbox" checked={editedOnly} onChange={event => setEditedOnly(event.currentTarget.checked)} /> Edited only</label>
          </div>
          <ul className="pe-players">
            {list.map(p => (
              <li key={p.playerId}>
                <button type="button" aria-current={p.playerId === player.playerId ? "true" : undefined} onClick={() => { chosenByHand.current = true; setSelectedId(p.playerId); setReplaceId(""); }}>
                  <PlayerScore player={p} />
                  <span className="pe-player-name">{p.name}</span>
                  <small>{teamNames.get(teamOf(world, p.playerId)?.teamId ?? "") ?? "No squad"} · {ROLE_LABELS[p.role]} · {ageOf(p)}</small>
                  {editedIds.has(p.playerId) && <span className="pe-marker" title="Edited in this set">{createdIds.has(p.playerId) ? "Created" : "Edited"}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="career-panel pe-detail" aria-labelledby="pe-player-heading">
          <div className="pe-player-head">
            <PlayerPortrait playerId={player.playerId} role={player.role} kit={team?.colours ?? []} club={team} size={72} />
            <div>
              <h2 id="pe-player-heading" ref={heading} tabIndex={-1}>{player.name} {editedIds.has(player.playerId) && <span className="pe-marker">{isCreated ? "Created" : "Edited"}</span>}</h2>
              <p className="muted">Player id <code>{player.playerId}</code> (never changes) · {team?.name ?? "No squad"} · {ROLE_LABELS[player.role]} · age {ageOf(player)} in {PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR}</p>
              <p className="score-name">{(["T20", "ODI", "RED_BALL"] as const).map((f) => <PlayerScore key={f} player={player} format={f} />)}</p>
            </div>
          </div>
          <div className="action-row">
            {!isCreated && <button type="button" disabled={!draft.overrides.some(o => o.playerId === player.playerId)} onClick={() => attempt(() => restorePlayerEditFields(draft, base, player.playerId, null, nowIso()))}>Restore this player</button>}
            {isCreated && <button type="button" onClick={() => { attempt(() => removeCreatedPlayer(draft, player.playerId, nowIso())); setSelectedId(draft.created.find(c => c.player.playerId === player.playerId)!.replacesPlayerId); }}>Remove created player</button>}
          </div>
          {!nameOnly && team && (
            <div className="pe-clone">
              <label>Create a player from this one, replacing <select aria-label="Player to replace" value={replaceId} onChange={event => setReplaceId(event.currentTarget.value)}>
                <option value="">Choose a squad player</option>
                {team.squadIds.filter(id => !createdIds.has(id) && id !== player.playerId).map(id => <option key={id} value={id}>{world.players.find(p => p.playerId === id)?.name ?? id}</option>)}
              </select></label>
              <button type="button" disabled={!replaceId} onClick={() => {
                try {
                  const next = clonePlayerIntoSquad(draft, base, player.playerId, replaceId, nowIso());
                  commit(next);
                  setSelectedId(next.created.at(-1)!.player.playerId);
                  setReplaceId("");
                } catch (reason) { setMessage({ kind: "alert", text: reason instanceof Error ? reason.message : String(reason) }); }
              }}>Create player</button>
            </div>
          )}

          <div className="pe-tabs" role="tablist" aria-label="Attributes">
            {(Object.keys(TAB_LABELS) as EditorTab[]).map(name => (
              <button key={name} type="button" role="tab" id={`pe-tab-${name}`} aria-selected={tab === name} aria-controls="pe-tabpanel" onClick={() => setTab(name)}>{TAB_LABELS[name]}</button>
            ))}
          </div>
          <div id="pe-tabpanel" role="tabpanel" aria-labelledby={`pe-tab-${tab}`} className="pe-tabpanel">
            {(tab === "batting" || tab === "bowling" || tab === "fielding") && (
              <>
                <fieldset className="pe-formats">
                  <legend>Format</legend>
                  {PLAYER_EDIT_FORMATS.map(f => <label key={f}><input type="radio" name="pe-format" checked={format === f} onChange={() => setFormat(f)} /> {FORMAT_LABELS[f]}</label>)}
                </fieldset>
                {nameOnly && <p className="muted">Name Correction mode: ratings are shown but cannot change.</p>}
                {TAB_SKILLS[tab].map(ratingRow)}
                {tab === "batting" && proportional("Selection batting", ["timing", "power", "defence", "rotation"], derived.selection[format].batting)}
                {tab === "bowling" && proportional("Selection bowling", ["control", "movement", "variation"], derived.selection[format].bowling)}
              </>
            )}
            {tab === "identity" && (
              <div className="pe-identity">
                <label>Display name <input aria-label="Display name" maxLength={80} value={player.name} onChange={event => setField("name", event.currentTarget.value)} /></label>
                {player.name !== original.name && !isCreated && <button type="button" className="pe-restore" onClick={() => attempt(() => restorePlayerEditFields(draft, base, player.playerId, ["name"], nowIso()))}>Restore name</button>}
                <p className="pe-help">Shown everywhere the game names this player. Records and statistics follow the player id, so a new name never breaks them.</p>
                {IDENTITY_TEXT_FIELDS.map(({ field, label }) => (
                  <label key={field}>{label} <input aria-label={label} maxLength={40} value={(identity?.[field] as string | undefined) ?? ""} onChange={event => { const value = event.currentTarget.value; attempt(() => setPlayerEditIdentity(draft, player.playerId, field as PlayerEditDescriptiveField, value.trim() === "" ? undefined : value, nowIso())); }} /></label>
                ))}
                {IDENTITY_NUMBER_FIELDS.map(({ field, label, min, max }) => (
                  <NumberBox key={`${player.playerId}-${field}`} label={label} min={min} max={max} saved={identity?.[field]} save={value => attempt(() => setPlayerEditIdentity(draft, player.playerId, field, value, nowIso()))} />
                ))}
                <p className="pe-help">Identity text is kept with the edit set and shown here only; nothing in a match reads it.</p>
                {kind === "TIERS" && traitsControl()}
              </div>
            )}
            {tab === "style" && (
              <div className="pe-style">
                <label>Role <select aria-label="Role" value={player.role} disabled={nameOnly} onChange={event => setField("role", event.currentTarget.value)}>
                  {Object.entries(ROLE_LABELS).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                </select></label>
                <label>Bowling style <select aria-label="Bowling style" value={player.bowlingStyle ?? ""} disabled={nameOnly} onChange={event => setField("bowlingStyle", event.currentTarget.value === "" ? null : event.currentTarget.value)}>
                  <option value="">Does not bowl</option>
                  {Object.entries(STYLE_LABELS).map(([style, label]) => <option key={style} value={style}>{label}</option>)}
                </select></label>
                <p className="pe-help">Matches read pace (fast, medium) against spin (the other four). A bowler or all-rounder needs a style; a batter or keeper has none.</p>
                <label>Batting hand <select aria-label="Batting hand" value={player.batHand} disabled={nameOnly} onChange={event => setField("batHand", event.currentTarget.value)}><option value="R">Right</option><option value="L">Left</option></select></label>
                <label>Bowling arm <select aria-label="Bowling arm" value={player.bowlHand} disabled={nameOnly} onChange={event => setField("bowlHand", event.currentTarget.value)}><option value="R">Right</option><option value="L">Left</option></select></label>
                <fieldset className="pe-sectors">
                  <legend>Shot directions ({rules.sectorMin} to {rules.sectorMax})</legend>
                  {player.shotSectorWeights.map((weight, index) => (
                    <label key={index}>{SECTOR_LABELS[index]} <input type="number" inputMode="numeric" min={0} max={1000} value={weight} disabled={nameOnly} aria-label={SECTOR_LABELS[index]} onChange={event => { const value = Number(event.currentTarget.value); if (Number.isInteger(value) && value >= 0 && value <= 1000) setField(`shotSectorWeights.${index}` as PlayerEditPath, value); }} /></label>
                  ))}
                </fieldset>
                <p className="pe-help">How often a shot goes to each part of the ground; the bowled line adds to it in a match.</p>
              </div>
            )}
          </div>

          {playerIssues.length > 0 && (
            <ul className="pe-issues" aria-label="Problems with this player">
              {playerIssues.map((issue, index) => <li key={index} className={`pe-issue-${issue.severity}`}><strong>{issue.severity === "error" ? "Not allowed" : "Note"}:</strong> {issue.field} {issue.message}</li>)}
            </ul>
          )}

          <div className="pe-compare">
            <RadarChart original={originalSkills as FormatSkills} edited={skills} caption={`${FORMAT_LABELS[format]} ratings`} />
            <div>
              <h3>Overall (worked out, read-only)</h3>
              <dl className="pe-derived">
                <dt>Role rating (what wages use, from T20)</dt><dd data-testid="pe-role-rating">{derived.roleRating}{derived.roleRating !== originalDerived.roleRating && <span className="pe-was"> was {originalDerived.roleRating}</span>}</dd>
                <dt>{FORMAT_LABELS[format]} selection batting (timing, power, defence, rotation)</dt><dd>{derived.selection[format].batting}{derived.selection[format].batting !== originalDerived.selection[format].batting && <span className="pe-was"> was {originalDerived.selection[format].batting}</span>}</dd>
                <dt>{FORMAT_LABELS[format]} selection bowling (control, movement, variation)</dt><dd>{derived.selection[format].bowling}{derived.selection[format].bowling !== originalDerived.selection[format].bowling && <span className="pe-was"> was {originalDerived.selection[format].bowling}</span>}</dd>
              </dl>
              <h3>Original and now</h3>
              {changes.length === 0 ? <p className="muted">{isCreated ? "A created player, copied from " + original.name + "." : "No changes to this player."}</p> : (
                <table className="pe-changes">
                  <thead><tr><th scope="col">Attribute</th><th scope="col">Original</th><th scope="col">Now</th></tr></thead>
                  <tbody>{changes.map(change => <tr key={change.label}><th scope="row">{change.label}</th><td>{change.was}</td><td>{change.now}</td></tr>)}</tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
