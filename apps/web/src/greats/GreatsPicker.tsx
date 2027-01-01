import { PlayerScore, ScoreHelp } from "../world/ScoreBadge.js";
import { useEffect, useMemo, useState } from "react";
import type { StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import greatsUrl from "../../../../packages/data/worlds/all-time-greats-01.json?url";
import { enumLabel, roleLabel } from "../display-labels.js";
import { PlayerPortrait } from "../world/PlayerPortrait.js";
import { greatsMatch, OWN_GREATS, ownElevenNeeds, readGreats, type Eleven, type Great, type GreatSide, type GreatsFile } from "./greats.js";
import "./greats.css";

/** How much the clubs' players are lifted for the day, with how often the greats won in the balance test (T20, both sides on the computer). */
const LIFTS = [
  { lift: 8, label: "Inspired: the greats win about 3 in 4" },
  { lift: 12, label: "The day of their lives: about even" },
  { lift: 0, label: "As they are: the greats nearly always win" },
] as const;

/** Play the greats: pick your side and theirs, and the match set-up opens with both. Loaded when it is asked for. */
export default function GreatsPicker({ world, disabled, onStage }: {
  world: WorldPack; disabled: boolean; onStage: (pack: StagedRosterPack, elevens: Record<string, Eleven>, opponentId: string, note: string) => void;
}) {
  const [file, setFile] = useState<GreatsFile | null>(null);
  const [error, setError] = useState("");
  const [mine, setMine] = useState(world.teams[0]!.teamId);
  const [theirs, setTheirs] = useState("greats-golden");
  const [own, setOwn] = useState<string[]>([]);
  const [lift, setLift] = useState<number>(LIFTS[0].lift);
  useEffect(() => {
    let live = true;
    fetch(greatsUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error()))).then((f: GreatsFile) => { if (live) setFile(f); }).catch(() => { if (live) setError("The greats could not be loaded. Close this and try again."); });
    return () => { live = false; };
  }, []);
  const greats = useMemo(() => (file ? readGreats(file) : []), [file]);
  if (error && !file) return <p role="alert">{error}</p>;
  if (!file) return <p role="status">Calling up the greats…</p>;
  const side = file.sides.find((s) => s.teamId === theirs)!;
  const needs = mine === OWN_GREATS ? ownElevenNeeds(own.map((id) => greats.find((g) => g.player.playerId === id)!.player)) : "";
  const club = world.teams.some((t) => t.teamId === mine);

  function meet() {
    try {
      const { pack, elevens } = greatsMatch(world, file!, [mine, theirs], club ? lift : 0, own);
      setError("");
      onStage(pack, elevens, theirs, `The ${side.name} are padded up. Check both elevens below, then start the match.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <section className="greats" aria-label="Play the greats" data-testid="greats">
      <h3>Play the greats</h3>
      <p>Sixty-six great cricketers up to 1990, in six elevens. Who do you fancy?</p>
      <fieldset disabled={disabled}>
        <legend>Their side</legend>
        <div className="greats-sides">
          {file.sides.map((s) => (
            <label key={s.teamId} style={{ "--side": s.colours[0], "--trim": s.colours[1] } as React.CSSProperties}>
              <input type="radio" name="greats-side" value={s.teamId} checked={s.teamId === theirs} onChange={() => { setTheirs(s.teamId); setOwn(own.filter((id) => greats.find((g) => g.player.playerId === id)!.teamId !== s.teamId)); if (mine === s.teamId) setMine(world.teams[0]!.teamId); }} />
              <strong>{s.name}</strong><small>{s.years}</small><span>{s.line}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <ScoreHelp />
      <ol className="greats-eleven" aria-label={`${side.name}, in batting order`}>
        {greats.filter((g) => g.teamId === theirs).map((g) => <li key={g.player.playerId}><Bust great={g} side={side} /></li>)}
      </ol>
      <div className="action-row">
        <label>Your side{" "}
          <select value={mine} disabled={disabled} onChange={(e) => setMine(e.currentTarget.value)}>
            <optgroup label="Clubs">{world.teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}</optgroup>
            <optgroup label="Greats">
              <option value={OWN_GREATS}>Pick my own eleven from the other greats</option>
              {file.sides.filter((s) => s.teamId !== theirs).map((s) => <option key={s.teamId} value={s.teamId}>{s.name}</option>)}
            </optgroup>
          </select>
        </label>
        {club && <label>Your club today{" "}
          <select value={lift} disabled={disabled} onChange={(e) => setLift(Number(e.currentTarget.value))}>
            {LIFTS.map((l) => <option key={l.lift} value={l.lift}>{l.label}</option>)}
          </select>
        </label>}
        <button type="button" className="primary" disabled={disabled || needs !== ""} onClick={meet}>Meet the {side.name}</button>
      </div>
      {mine === OWN_GREATS && (
        <fieldset disabled={disabled} data-testid="greats-own">
          <legend>Your eleven, in the order you want them to bat. The first is captain.</legend>
          <p role="status">{needs || "Eleven picked. Bring them on."}</p>
          <ul className="greats-eleven">
            {greats.filter((g) => g.teamId !== theirs).map((g) => {
              const id = g.player.playerId, place = own.indexOf(id) + 1;
              return <li key={id}><label>
                <input type="checkbox" checked={place > 0} disabled={!place && own.length === 11} onChange={() => setOwn(place ? own.filter((x) => x !== id) : [...own, id])} />
                <Bust great={g} side={file.sides.find((s) => s.teamId === g.teamId)!} place={place} />
              </label></li>;
            })}
          </ul>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
      <p className="muted"><small>The ratings are our opinion, so argue away. The chances above are for T20; over 50 overs the greats win more often. A one-off match: nothing here counts towards a career. Not endorsed by any player, family, club or board.</small></p>
    </section>
  );
}

/** One great: a bronze bust in the side's colours, the country and Test years, and what they do. */
function Bust({ great: { player: p, country, firstTest, lastTest }, side, place }: { great: Great; side: GreatSide; place?: number }) {
  return <>
    <PlayerPortrait playerId={p.playerId} role={p.role} kit={side.colours} club={side} size={64} />
    <span>
      <strong>{place ? `${place}. ` : ""}{p.name}{place === undefined && p.playerId === side.captainId && " (captain)"}</strong>
      <PlayerScore player={p} />
      <small>{country}, {firstTest === lastTest ? firstTest : `${firstTest} to ${lastTest}`}</small>
      <small>{roleLabel(p.role)}{p.bowlingStyle && `, ${enumLabel(p.bowlingStyle).toLowerCase()}`}</small>
    </span>
  </>;
}
