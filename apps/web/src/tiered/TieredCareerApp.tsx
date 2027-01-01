import { GAME_NAME } from "../game-name.js";
import { NationEmblem, NationRanking } from "./NationRanking.js";
import { Ratings } from "./Ratings.js";
import { PlayerRates, ScoreBadge, ScoreHelp } from "../world/ScoreBadge.js";
import { scoreOfLine } from "../world/player-score.js";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { TieredClubChoice, TieredOrderView, TieredProgress, TieredView, TieredWorldChoice } from "./tiered-runtime.js";
import type { TieredWorkerDone, TieredWorkerRequest, TieredWorkerResponse } from "./tiered-career.worker.js";
import type { DutyView, HistoryRowView, PlayerProfileView, ReplayView, StatLineView, TierTableView } from "./tiered-views.js";
import { DELIVERY_INSPECTOR_VERSION } from "@lcxxvi/simulation/inspector";
import { DeliveryInspector } from "../match/DeliveryInspector.js";
import type { ShownInspection } from "../match/scouted-inspection.js";
import { describeTieredProblem, errorText, type TieredProblem } from "./tiered-problem.js";
import { AbandonCareer, ProblemBanner, SavedCareers } from "./TieredSaves.js";
import { Forecast } from "./TieredForecast.js";
import { RecoveredNote, RecoveryOffer } from "./TieredRecovery.js";
import { ClubBanner, ClubKit, MatchUp, PlayerShirt } from "../world/ClubArt.js";
import { PlayerPortrait } from "../world/PlayerPortrait.js";
import { setRedheads } from "../world/player-visuals.js";
import { TeamCrest } from "../world/TeamCrest.js";
import { SupportNotes } from "../about/support.js";
import { takeFinishedMatch } from "./tiered-link.js";
import { formatGameDate as day } from "../career/format.js";

/**
 * Plan step 5, stages 4A and 4B: the three-tier career's screens (docs/pavilion/step5/STAGE4B_SCREENS.md). Everything
 * runs in the worker; this page only sends commands and lays out the view that comes back. Loaded only when its route
 * is opened, so the eight-team career never loads it. It uses the career screens' classes and the design tokens and
 * adds no stylesheet of its own.
 */
type Pending = { resolve: (r: TieredWorkerDone) => void };
type Command = TieredWorkerRequest extends infer R ? (R extends TieredWorkerRequest ? Omit<R, "id"> : never) : never;
type Screen = "HOME" | "TABLES" | "RESULTS" | "INTERNATIONALS" | "SQUAD" | "CONTRACTS" | "SCOUTING" | "HISTORY" | "HALL";
const SCREENS: [Screen, string][] = [
  ["HOME", "Home"], ["TABLES", "Tables"], ["RESULTS", "Results"], ["INTERNATIONALS", "Internationals"], ["SQUAD", "Squad"], ["CONTRACTS", "Contracts"], ["SCOUTING", "Scouting"], ["HISTORY", "History"], ["HALL", "Hall of Fame"],
];
const SCREEN_LABEL = Object.fromEntries(SCREENS) as Record<Screen, string>;
const NOT_KEPT = "Ball-by-ball not kept for this match";
const managed = () => import("../career/managed-match.js");
/** Step 6: the auction room, its own chunk. */
const AuctionRoom = lazy(() => import("./TieredAuctionRoom.js"));
/** Stage 7F: the renewal screen, its own chunk, before the auction room. */
const Renewals = lazy(() => import("./TieredRenewals.js"));
/** Stage 8A: the morale parts of the pages, their own chunk. */
const morale = () => import("./TieredMorale.js");
const MoraleOffer = lazy(() => morale().then((m) => ({ default: m.MoraleOffer })));
const SquadMorale = lazy(() => morale().then((m) => ({ default: m.SquadMorale })));
const PlayerMorale = lazy(() => morale().then((m) => ({ default: m.PlayerMorale })));
/** The selection room's squad list with the facts for each pick, its own chunk. */
const SquadPicker = lazy(() => import("./TieredSquad.js").then((m) => ({ default: m.SquadPicker })));
/** Stage 9A: the pitch report, selection advice and home grounds, their own chunk. */
const pitchChunk = () => import("../match/PitchPanels.js");
const NextPitch = lazy(() => pitchChunk().then((m) => ({ default: m.NextPitch })));
const GroundGuide = lazy(() => pitchChunk().then((m) => ({ default: m.GroundGuide })));
const TraitsOffer = lazy(() => morale().then((m) => ({ default: m.TraitsOffer })));
const PlayerTraits = lazy(() => morale().then((m) => ({ default: m.PlayerTraits })));
/** Stage 8C: the press conference panel, the season's press and the upgrade offer, their own chunk. */
const press = () => import("./TieredPress.js");
const PressPanel = lazy(() => press().then((m) => ({ default: m.PressPanel })));
const PressSeason = lazy(() => press().then((m) => ({ default: m.PressSeason })));
const PressOffer = lazy(() => press().then((m) => ({ default: m.PressOffer })));
const WeatherOffer = lazy(() => press().then((m) => ({ default: m.WeatherOffer })));
const OrderOffer = lazy(() => press().then((m) => ({ default: m.OrderOffer })));
/** The Hall of Fame (item 294, phase 2), its own chunk. */
const Hall = lazy(() => import("./TieredHall.js"));
/** The report of the day (playability brief, task 5), its own chunk. */
const DayReport = lazy(() => import("./TieredDayReport.js").then((m) => ({ default: m.DayReport })));
/** Items 230 to 234: the batting order, keeper and captain, their own chunk. */
const BattingOrder = lazy(() => import("./TieredBattingOrder.js").then((m) => ({ default: m.BattingOrder })));

function writerOwner(): string {
  const key = "lcxxvi-writer-owner";
  let owner = sessionStorage.getItem(key);
  if (!owner) {
    owner = `tab-${crypto.randomUUID()}`;
    sessionStorage.setItem(key, owner);
  }
  return owner;
}

/** Money in the economy's thousands, as the contracts screen writes it. */
const money = (k: number) => `$${k.toLocaleString("en-AU")}k`;

/** The design system's pill, with the words that say what it means (never colour alone). */
function Duty({ duty }: { duty: DutyView | null }) {
  return duty
    ? <span className="badge" data-testid="international-duty" style={{ padding: "0.15em 0.6em", whiteSpace: "normal" }}>On international duty ({duty.nation}), back for round {duty.returnRound}</span>
    : <>Available</>;
}

/** Owner item 406: the score beside a name, worked out from the ratings line the page shows, so never more than the club knows. */
const Scored = ({ role, line, children }: { role: string; line: string | null | undefined; children: ReactNode }) => <span className="score-name"><ScoreBadge size="small" score={scoreOfLine(role, line)} /><span>{children}</span></span>;

const YourClub = () => <> <span className="badge" style={{ padding: "0.1em 0.5em", fontSize: "var(--type-xs)" }}>Your club</span></>;

function Num({ children }: { children: ReactNode }) {
  return <td className="num">{children}</td>;
}

const PLACE = { PROMOTION: ["Promotion place", "var(--colour-positive)"], RELEGATION: ["Relegation place", "var(--colour-negative)"] } as const;

function TierTable({ tier, testId, finished }: { tier: TierTableView; testId?: string; finished: boolean }) {
  const up = tier.tierNumber > 1 ? `Places 1 and 2 go up to tier ${tier.tierNumber - 1}.` : "";
  const down = tier.tierNumber < 3 ? ` Places 7 and 8 go down to tier ${tier.tierNumber + 1}.` : "";
  return (
    <div className="table-wrap">
      <table className="data-table" data-testid={testId ?? `tier-table-${tier.tierNumber}`}>
        <caption>Tier {tier.tierNumber} table{finished ? ", final" : ""}. {up}{down}</caption>
        <thead>
          <tr>
            <th scope="col"><abbr title="Position">Pos</abbr></th><th scope="col">Club</th><th scope="col" className="num"><abbr title="Played">P</abbr></th>
            <th scope="col" className="num"><abbr title="Won">W</abbr></th><th scope="col" className="num"><abbr title="Lost">L</abbr></th>
            <th scope="col" className="num"><abbr title="Tied">T</abbr></th><th scope="col" className="num"><abbr title="No result">NR</abbr></th>
            <th scope="col" className="num"><abbr title="Points">Pts</abbr></th><th scope="col" className="num"><abbr title="Net run rate">NRR</abbr></th><th scope="col">Place</th>
          </tr>
        </thead>
        <tbody>
          {tier.rows.map((row) => {
            const place = row.place ? PLACE[row.place] : null;
            const label = [row.isChampion ? "Champions" : null, place?.[0]].filter(Boolean).join(", ");
            return (
              <tr key={row.teamId} className={row.isUser ? "managed-fixture" : undefined} data-place={row.place ?? undefined} data-user={row.isUser || undefined}>
                <Num>{row.rank}</Num>
                <th scope="row"><TeamCrest teamId={row.teamId} name={row.name} colours={NO_COLOURS} size={26} decorative />{row.name}{row.isUser && <YourClub />}</th>
                <Num>{row.played}</Num><Num>{row.wins}</Num><Num>{row.losses}</Num><Num>{row.ties}</Num><Num>{row.noResults}</Num><Num>{row.points}</Num><Num>{row.nrr}</Num>
                <td style={place ? { borderLeft: `4px solid ${place[1]}` } : undefined}>{label}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** The view names clubs but does not carry their colours, so the art falls back to the first world's colours by id. */
const NO_COLOURS: readonly string[] = [];
const TieredParty = lazy(() => import("../scenes/TieredParty.js").catch(() => ({ default: () => null })));
const clubOf = (v: TieredView, name: string) => ({ teamId: v.tiers.flatMap((t) => t.rows).find((row) => row.name === name)?.teamId ?? "", name, colours: NO_COLOURS });

function StatTable({ caption, lines, testId }: { caption: string; lines: StatLineView[]; testId: string }) {
  return (
    <div className="table-wrap">
      <table className="data-table lead-1" data-testid={testId}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Span</th><th scope="col"><abbr title="Matches">M</abbr></th><th scope="col">Runs</th><th scope="col"><abbr title="Batting average">Ave</abbr></th>
            <th scope="col"><abbr title="Strike rate">SR</abbr></th><th scope="col"><abbr title="Wickets">Wkts</abbr></th>
            <th scope="col"><abbr title="Bowling average">Bowl ave</abbr></th><th scope="col"><abbr title="Economy rate">Econ</abbr></th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.label}>
              <th scope="row">{l.label}</th><td>{l.matches}</td><td>{l.runs}</td><td>{l.average}</td><td>{l.strikeRate}</td><td>{l.wickets}</td><td>{l.bowlingAverage}</td><td>{l.economy}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ADDING = "Adding your match result...";
/** What the page says as soon as a press that takes time is made, until the worker reports its progress. */
const WAITING: Partial<Record<Command["type"], string>> = {
  CREATE: "Starting your career...", OPEN_SAVE: "Opening the career...", ADVANCE: "Playing the next match day...", PREPARE: "Getting the match ready...",
  APPLY: ADDING, RECOVER: "Making the new copy...", EXPORT: "Preparing the export...", IMPORT: "Reading the file...",
};

export function TieredCareerApp() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const nextId = useRef(1);
  const running = useRef<Command["type"] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const restoreFocus = useRef<string | null>(null);
  const toTop = useRef(false);
  const [view, setView] = useState<TieredView | null>(null);
  useEffect(() => () => setRedheads("career", null), []);
  const [clubs, setClubs] = useState<TieredClubChoice[]>([]);
  // Owner item 272: whether a new career starts with the altered names of real clubs and players (the default) or invented ones.
  const [realNames, setRealNames] = useState(true);
  const [layerClubs, setLayerClubs] = useState<TieredClubChoice[]>([]);
  // Stage E2b: the world a new career starts from: the shipped world ("") or a saved three-tier player edit set.
  const [worlds, setWorlds] = useState<TieredWorldChoice[] | null>(null);
  const [worldId, setWorldId] = useState("");
  const [worldClubs, setWorldClubs] = useState<TieredClubChoice[]>([]);
  const [opened, setOpened] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [working, setWorking] = useState(true);
  /** Set while finished matches are looked for and added: "" while looking, then what the page says. The ref stops a press made before the redraw. */
  const [settling, setSettling] = useState<string | null>(null);
  const settlingNow = useRef(false);
  const busy = working || settling !== null;
  const [progress, setProgress] = useState<string | null>(null);
  const [problem, setProblem] = useState<TieredProblem | null>(null);
  const [download, setDownload] = useState<{ url: string; fileName: string } | null>(null);
  const [screen, setScreen] = useState<Screen>("HOME");
  const [profile, setProfile] = useState<PlayerProfileView | null>(null);
  // Stage 5A: a kept match opened from Results in the replay viewer, and the ball its inspector explains.
  /** Stage 9B: the result line of the club's fixture just washed out, until the next command. */
  const [abandoned, setAbandoned] = useState<string | null>(null);
  const [replay, setReplay] = useState<ReplayView | null>(null);
  const [why, setWhy] = useState<{ sequence: number; inspection: ShownInspection | null } | null>(null);
  const [history, setHistory] = useState<HistoryRowView[] | null>(null);
  const [resultsTier, setResultsTier] = useState<number | null>(null);
  const [moved, setMoved] = useState(0);
  /** The new copy a damaged career was continued in on this page. */
  const [copyId, setCopyId] = useState<string | null>(null);
  const [inRoom, setInRoom] = useState(false);
  const [inRenewals, setInRenewals] = useState(false);
  // Open squads stay open when the page comes back from a player, so the link that was used can take the focus again.
  const [openSquads, setOpenSquads] = useState<ReadonlySet<string>>(new Set());
  // Stage 4C: the XI being picked for the club's next tier fixture, the policy's XI until the user changes it.
  const [xi, setXi] = useState<string[]>([]);
  // Stage 7D: the targets being picked at a season opening, and the group (free agents or a club) on show.
  const [pick, setPick] = useState<string[]>([]);
  const [group, setGroup] = useState(0);
  // Items 230 to 239: the user's order for those 11 (null: the one the worker fills in), or the eleven a match under way started with.
  const [own, setOwn] = useState<TieredOrderView | null>(null);
  const [started, setStarted] = useState<TieredOrderView["eleven"] | null>(null);
  function pickXi(ids: string[]) {
    setXi(ids);
    setOwn(null);
  }
  useEffect(() => {
    pickXi(view?.userMatch?.suggested ?? []);
    setStarted(null);
  }, [view?.saveId, view?.userMatch?.fixtureId]);
  // A new club captain changes the suggestion.
  useEffect(() => setOwn(null), [view?.morale?.captainId]);
  useEffect(() => {
    const um = view?.userMatch;
    if (busy || !um) return;
    let live = true;
    void managed().then((m) => m.startedEleven(view.saveId, um.fixtureId)).then(async (eleven) => {
      if (!live) return;
      setStarted(eleven);
      if (!eleven) return;
      setXi(eleven.playerIds);
      const order = await suggest(eleven.playerIds);
      if (live && order) setOwn({ ...order, eleven, notes: [] });
    }).catch(() => undefined);
    return () => { live = false; };
  }, [view, busy]);
  // Another career on the page: nothing picked, opened or exported for the last one stays with it.
  useEffect(() => {
    setPick([]);
    setGroup(0);
    setResultsTier(null);
    setOpenSquads(new Set());
    if (download) URL.revokeObjectURL(download.url);
    setDownload(null);
  }, [view?.saveId]);

  useEffect(() => {
    const w = new Worker(new URL("./tiered-career.worker.ts", import.meta.url), { type: "module", name: writerOwner() });
    worker.current = w;
    w.onmessage = (event: MessageEvent<TieredWorkerResponse>) => {
      const r = event.data;
      if (r.kind === "PROGRESS") {
        const p = r.progress;
        const reading = running.current === "PLAYER" || running.current === "HISTORY";
        setProgress("date" in p
          ? `Playing ${day((p as TieredProgress).date)}: ${p.clubMatchesPlayed} club matches and ${p.internationalsPlayed} internationals played this season.`
          : reading ? `Reading finished seasons: ${p.done} of ${p.total}.` : `Checking match records: ${p.done} of ${p.total}.`);
        return;
      }
      pending.current.get(r.id)?.resolve(r);
      pending.current.delete(r.id);
    };
    void run({ type: "OPEN" }).then(async (r) => {
      if (r?.clubs) setClubs(r.clubs);
      setOpened(true);
      await settle(r?.view);
    });
    return () => w.terminate();
  }, []);

  // A screen or player page the user opened takes the focus at its heading; going back returns it to the link used.
  useEffect(() => {
    if (moved === 0) return;
    if (restoreFocus.current && !profile && !replay) {
      document.getElementById(restoreFocus.current)?.focus();
      restoreFocus.current = null;
    } else heading.current?.focus();
    if (toTop.current) window.scrollTo(0, 0);
    toTop.current = false;
  }, [moved]);

  function ask(command: Command): Promise<TieredWorkerDone> {
    const id = nextId.current++;
    return new Promise((resolve) => {
      pending.current.set(id, { resolve });
      worker.current!.postMessage({ ...command, id } as TieredWorkerRequest, "ports" in command ? command.ports : []);
    });
  }

  /** The order 11 players start from. The page stays usable, so the control just used keeps the focus. */
  async function suggest(playerIds: string[], quiet = false) {
    // The computer's pick for the day came with its order: asking again would read the whole save a second time.
    const um = view?.userMatch;
    if (um?.order && playerIds.length === 11 && um.suggested.every((id) => playerIds.includes(id))) return um.order;
    const reply = await ask({ type: "ORDER", playerIds });
    if (reply.error !== null && !quiet) setProblem(describeTieredProblem(reply.error, "ORDER"));
    return reply.order ?? null;
  }

  const waitingFor = (type: Command["type"]) => (type === "ADVANCE" && finished ? "Closing the season..." : WAITING[type] ?? null);

  async function run(command: Command): Promise<TieredWorkerDone | null> {
    if (!worker.current) return null;
    setWorking(true);
    setProblem(null);
    setAbandoned(null);
    setProgress(waitingFor(command.type));
    running.current = command.type;
    const reply = await ask(command);
    running.current = null;
    setWorking(false);
    setProgress(null);
    if (reply.error !== null) {
      // The clubs still come when the career last open cannot be read, so another can be opened or started.
      if (reply.clubs) setClubs(reply.clubs);
      setProblem(describeTieredProblem(reply.error, command.type));
      return null;
    }
    if (reply.view) {
      setRedheads("career", reply.view.redheads ?? []);
      setView(reply.view);
      setHistory(null);
    }
    return reply;
  }

  function go(next: Screen) {
    setInRoom(false);
    setInRenewals(false);
    setProfile(null);
    setReplay(null);
    restoreFocus.current = null;
    setScreen(next);
    setMoved((n) => n + 1);
    if (next === "HISTORY") void run({ type: "HISTORY" }).then((r) => { if (r?.history) setHistory(r.history); });
  }

  async function openPlayer(playerId: string, linkId: string) {
    const r = await run({ type: "PLAYER", playerId });
    if (r?.player) {
      restoreFocus.current = linkId;
      setProfile(r.player);
      setMoved((n) => n + 1);
    }
  }

  async function openReplay(fixtureId: string, linkId: string) {
    const r = await run({ type: "REPLAY", fixtureId });
    if (r?.replay) {
      restoreFocus.current = linkId;
      setReplay(r.replay);
      setMoved((n) => n + 1);
    }
  }

  /**
   * The eight-team viewer's "Why?": the dialog opens first, then the worker works the ball out from the verified replay
   * it holds (stage 7A, owner item 65: the page never holds the session, and the answer carries no true rating of a
   * player outside the user's squad).
   */
  async function explain(r: ReplayView, sequence: number) {
    setWhy({ sequence, inspection: null });
    const reply = await run({ type: "WHY", fixtureId: r.fixtureId, sequence });
    const answer: ShownInspection = reply?.inspection
      ?? { version: DELIVERY_INSPECTOR_VERSION, status: "UNAVAILABLE", sequence, reason: "This ball could not be explained from the save." };
    setWhy((w) => (w?.sequence === sequence ? { sequence, inspection: answer } : w));
  }

  function closePlayer() {
    setProfile(null);
    setReplay(null);
    setMoved((n) => n + 1);
  }

  /** A player's name as a link to the profile (a function, not a component, so a redraw keeps the focus on it). */
  function playerLink(id: string, name: string, origin: string) {
    const linkId = `tiered-player-link-${origin}-${id}`;
    return <button type="button" id={linkId} className="player-link" disabled={busy} onClick={() => void openPlayer(id, linkId)}>{name}</button>;
  }

  /** Stage 4C: applies a match finished on the match screen, and sets aside one whose fixture was played without it. */
  async function settle(v: TieredView | null | undefined): Promise<TieredView | null | undefined> {
    // A career at an earlier save takes no match: its links wait for the copy.
    if (!v?.userMatches || v.recovered) return v;
    let latest = v;
    settlingNow.current = true;
    setSettling("");
    let errors: string[];
    try {
      errors = await (await managed()).settleTieredMatches(v.saveId, v.userMatch?.fixtureId ?? null, async (launch, ports) => {
        const r = await run({ type: "APPLY", launch, ports });
        if (!r) throw new Error("The finished match could not be added to the career.");
        latest = r.view ?? latest;
        return r.applied === true;
      }, () => setSettling(ADDING));
    } finally {
      settlingNow.current = false;
      setSettling(null);
    }
    if (errors.length) setProblem((p) => p ? { ...p, message: `The finished match could not be added to the career. ${p.message}` } : describeTieredProblem(errors.join(" "), "APPLY"));
    return latest;
  }

  /** Plays on. A finished match added first is all this press does: the day after it is the user's to play or leave. */
  async function advance() {
    if (settlingNow.current) return;
    setProgress(waitingFor("ADVANCE"));
    const settled = await settle(view);
    if (settled?.revision !== view?.revision) {
      setAbandoned("Your match result is in. Nothing else was played.");
      heading.current?.focus();
      return;
    }
    await settle((await run({ type: "ADVANCE" }))?.view);
  }

  /** Stage 4C: the picked XI goes to the match screen through the eight-team career's durable match link (stage 7B: its page copy). */
  async function play() {
    const { port1, port2 } = new MessageChannel();
    const r = await run({ type: "PREPARE", ...(own ? { playerIds: own.eleven.playerIds, order: own.eleven } : { playerIds: xi }), ports: [port1] });
    if (r?.abandoned) {
      setAbandoned(r.abandoned);
      heading.current?.focus();
    }
    if (!r?.launch) return;
    // Stage 9B: busy until the link is saved, so nothing changes the career (wash-outs added) between the two.
    setWorking(true);
    try {
      const { launchTieredMatch, managedBindings } = await managed();
      // A copy whose page closed before its links moved: the finished match is added instead of being played again.
      const taken = await takeFinishedMatch(managedBindings, r.launch as Parameters<typeof takeFinishedMatch>[1], async (saveId) => {
        const copied = (await run({ type: "COPIED_FROM", saveId }))?.applied === true;
        setWorking(true);
        return copied;
      });
      if (taken) return void await settle(view);
      await launchTieredMatch(r.launch, [port2, r.port!], r.scouted, r.displayNames, r.orders,
        Object.fromEntries((view?.players ?? []).flatMap((p) => (p.facts ? [[p.playerId, { batting: p.facts.days.batting.slice(-3).map((d) => d.text), bowling: p.facts.days.bowling.slice(-3).map((d) => d.text) }]] : []))));
      window.location.hash = "#exhibition";
    } catch (error) {
      setProblem(describeTieredProblem(errorText(error), "PREPARE"));
    } finally {
      setWorking(false);
    }
  }

  /** Stage 9B: not while a started match waits for its result, which a wash-out could not take. Dry or not, the words are the same. */
  async function addWeather(command: Command) {
    if (view!.recovered) return run(command); // Refused by the worker: nothing can be saved to a damaged career.
    setWorking(true);
    const waiting = await managed().then((m) => m.tieredMatchWaiting(view!.saveId, view!.userMatch?.fixtureId)).catch(errorText);
    setWorking(false);
    if (waiting === false) return run(command);
    setProblem(typeof waiting === "string" ? describeTieredProblem(waiting, "OPEN") : { message: "Your club's next match has already been started, so wash-outs cannot be added now. Finish that match or play the day first. Wash-outs can then be added at the next season opening.", code: null });
    return null;
  }

  /** The club choice with the default names. Without them (their file could not be read) the box is unticked, and the page says why. */
  async function readLayerClubs() {
    const r = await run({ type: "LAYER_CLUBS" });
    if (r?.clubs) setLayerClubs(r.clubs);
    else setRealNames(false);
  }

  async function chooseNames(on: boolean) {
    setRealNames(on);
    if (on && layerClubs.length === 0) await readLayerClubs();
    if (worldId !== "") await chooseWorld(worldId, on);
  }

  /** Stage E2b: the world for the new career; a saved edit set's club names come from the worker. */
  async function chooseWorld(editSetId: string, withNames = realNames) {
    setWorldId(editSetId);
    if (editSetId === "") return;
    const r = await run({ type: "WORLD_CLUBS", editSetId, ...(withNames ? { names: "DEFAULT" } : {}) });
    if (r?.clubs) setWorldClubs(r.clubs);
    else setWorldId("");
  }

  const pickerOpen = opened && (choosing || view === null);
  useEffect(() => {
    if (!pickerOpen || worlds !== null) return;
    void (async () => {
      const choices = await run({ type: "WORLD_CHOICES" });
      setWorlds(choices?.worlds ?? []);
      // Last, so that what the page says when the names cannot be read stays on it.
      if (realNames && layerClubs.length === 0) await readLayerClubs();
    })();
  }, [pickerOpen, worlds]);

  async function create(teamId: string) {
    const r = await run({ type: "CREATE", teamId, ...(realNames ? { names: "DEFAULT" } : {}), ...(worldId !== "" ? { editSetId: worldId } : {}) });
    if (r) {
      setChoosing(false);
      toTop.current = true;
      go("HOME");
    }
  }

  async function openCareer(saveId: string) {
    const r = await run({ type: "OPEN_SAVE", saveId });
    if (!r) return;
    setChoosing(false);
    toTop.current = true;
    go("HOME");
    await settle(r.view);
  }

  /** Continues a damaged career in a new copy. Its match links follow: first the ones it had finished, then the one under way. */
  async function recover(from: string) {
    let v = (await run({ type: "RECOVER" }))?.view;
    if (!v) return;
    const { saveId } = v;
    setCopyId(saveId);
    go("HOME");
    try {
      const { managedBindings } = await managed();
      for (let before = ""; v?.userMatch && v.userMatch.fixtureId !== before && await managedBindings.reopenApplied(from, saveId, v.userMatch.fixtureId);) {
        before = v.userMatch.fixtureId;
        v = await settle(v);
      }
      await managedBindings.rekeyCareer(from, saveId);
      await settle(v);
    } catch {
      setProblem({ message: "The new copy was made and saved, but the link to a match of this career could not be moved to it. Press Play match to try again, or Let the computer play your match to leave the fixture to the computer.", code: null });
    }
  }

  async function exportCareer() {
    const r = await run({ type: "EXPORT" });
    if (r?.file) {
      if (download) URL.revokeObjectURL(download.url);
      setDownload({ url: URL.createObjectURL(new Blob([r.file.bytes as Uint8Array<ArrayBuffer>], { type: "application/zip" })), fileName: r.file.fileName });
    }
  }

  /** A saved career as a file, for the warning before it is abandoned, which says itself what went wrong. */
  async function backup(saveId: string) {
    setWorking(true);
    const { file, error } = await ask({ type: "EXPORT", saveId });
    setWorking(false);
    setProgress(null);
    if (!file) throw new Error(describeTieredProblem(error ?? "", "EXPORT").message);
    return file;
  }

  async function importCareer(file: File) {
    if (await run({ type: "IMPORT", file })) setChoosing(false);
  }

  const showPicker = pickerOpen;
  const chosenWorld = worlds?.find((w) => w.editSetId === worldId) ?? null;
  // Stage 4C: an export can be imported from the club picker too, so a fresh profile can take a career in.
  const importer = (
    <label>
      Import a three-tier career{" "}
      <input type="file" disabled={busy} data-testid="tiered-import" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void importCareer(f); }} />
    </label>
  );
  const finished = view?.stage === "SEASON_FINISHED";
  const h2 = (text: string) => <h2 ref={heading} tabIndex={-1}>{text}</h2>;

  function home(v: TieredView) {
    const m = v.money;
    const um = v.userMatch;
    return (
      <>
        {h2("Home")}
        {abandoned && <p role="status" data-testid="tiered-abandoned">{abandoned}</p>}
        <section className="career-panel emphasis" aria-labelledby="tiered-season-heading">
          <h3 id="tiered-season-heading">Season {v.seasonNumber}</h3>
          <p data-testid="tiered-status">
            Season {v.seasonNumber} ({v.calendarYear}), tier {v.tierNumber}.{" "}
            {v.stage === "OPENING" ? `The season starts on ${day(v.date)}.` : finished ? `The season ended on ${day(v.date)}.` : `Saved after the matches of ${day(v.date)}.`}
          </p>
          <p>{v.clubMatchesPlayed} club matches and {v.internationalsPlayed} internationals played this season. Finished seasons: {v.finishedSeasons}.</p>
          {finished && <p data-testid="tiered-champions">Champions: tier 1 {v.tiers[0]!.champion}, tier 2 {v.tiers[1]!.champion}, tier 3 {v.tiers[2]!.champion}.</p>}
          {finished && <Suspense fallback={null}><TieredParty v={v} /></Suspense>}
          <div className="action-row">
            <button type="button" className={um ? undefined : "primary"} disabled={busy} data-testid="tiered-advance" onClick={() => (v.renewals ? setInRenewals(true) : v.auction ? setInRoom(true) : void advance())}>
              {v.renewals ? "Review renewals" : v.auction ? "Open the auction room" : finished ? "Close the season and start the next" : um ? "Let the computer play your match" : "Play to the next match day"}
            </button>
            <button type="button" disabled={busy} onClick={() => setChoosing(true)}>Start another three-tier career</button>
            <button type="button" disabled={busy} data-testid="tiered-open-saves" onClick={() => setChoosing(true)}>Saved careers</button>
          </div>
          <p>{v.notes[0]}</p>
          {v.canAddAuction && <p data-testid="tiered-auction-offer">Add the pre-season auction? From this season's end, unrenewed players and free agents are auctioned, fees paid from club cash. This cannot be undone.{" "}
            <button type="button" disabled={busy} data-testid="tiered-add-auction" onClick={() => void run({ type: "ADD_AUCTION" }).then((r) => r && heading.current?.focus())}>Add the auction</button></p>}
          {v.canAddRenewals && <p data-testid="tiered-renewals-offer">Decide your club's own renewals? From this season's end you choose which expiring players to keep, for 1, 2 or 3 seasons at their asking wage, before the auction room. This cannot be undone.{" "}
            <button type="button" disabled={busy} data-testid="tiered-add-renewals" onClick={() => void run({ type: "ADD_RENEWALS" }).then((r) => r && heading.current?.focus())}>Add the renewal screen</button></p>}
          {v.canAddMorale && <Suspense fallback={null}><MoraleOffer run={run} busy={busy} done={() => heading.current?.focus()} /></Suspense>}
          {v.canAddTraits && <Suspense fallback={null}><TraitsOffer run={run} busy={busy} done={() => heading.current?.focus()} /></Suspense>}
          {v.canAddPress && <Suspense fallback={null}><PressOffer run={run} busy={busy} done={() => heading.current?.focus()} /></Suspense>}
          {v.canAddWeather && <Suspense fallback={null}><WeatherOffer run={addWeather} busy={busy} done={() => heading.current?.focus()} /></Suspense>}
          {v.canAddOrder && <Suspense fallback={null}><OrderOffer run={run} busy={busy} done={() => heading.current?.focus()} /></Suspense>}
        </section>
        {v.dayReport && <Suspense fallback={<p role="status">Loading the match report...</p>}><DayReport report={v.dayReport} art={v.dayReport.innings.length === 2 && <MatchUp height={150} clubs={v.dayReport.innings.map((i) => clubOf(v, i.team))} />} /></Suspense>}
        {v.press && <Suspense fallback={<p role="status">Loading the press...</p>}><PressPanel key={v.press.season.at(-1)?.fixtureId ?? ""} run={run} busy={busy} v={v} /></Suspense>}
        <div className="dashboard-grid">
          <section className="career-panel" aria-labelledby="tiered-next-heading">
            <h3 id="tiered-next-heading">Next fixture</h3>
            {v.nextFixture && <MatchUp height={130} clubs={(v.nextFixture.home ? [v.clubName, v.nextFixture.opponent] : [v.nextFixture.opponent, v.clubName]).map((name) => clubOf(v, name))} />}
            <p data-testid="tiered-next-fixture">
              {v.nextFixture
                ? `Round ${v.nextFixture.roundNumber} on ${day(v.nextFixture.date)}: ${v.nextFixture.home ? "home to" : "away to"} ${v.nextFixture.opponent}.`
                : "No club fixture left this season."}
            </p>
            {um && <button type="button" className="primary" disabled={busy} data-testid="tiered-play-next" onClick={() => void play()}>Play match</button>}
            {v.lastResults.length > 0 && (
              <>
                <h4>Recent results</h4>
                <ul>{v.lastResults.map((line) => <li key={line}>{line}</li>)}</ul>
              </>
            )}
          </section>
          <section className="career-panel" aria-labelledby="tiered-home-money-heading" data-testid="tiered-home-money">
            <h3 id="tiered-home-money-heading">Wage budget</h3>
            <p className="big-stat">{money(m.budgetK)}</p>
            <p>Tier {m.tierNumber} wage budget: {money(m.tierBudgetK)}.{m.cushionK > 0 && ` Relegation cushion: ${money(m.cushionK)}, for one season.`}{m.cashTopUpK > 0 && ` Cash top-up: ${money(m.cashTopUpK)}.`}</p>
            {m.basis === "HELD_AT_WAGES_OWED" && <p data-testid="tiered-held">{v.words[5]}</p>}
            <p>Committed: {money(m.committedK)}. Club cash: {money(m.balanceK)}. Wage top-up limit: {money(m.topUpLimitK)} a season.</p>
            <button type="button" onClick={() => go("CONTRACTS")}>Contracts and money</button>
          </section>
        </div>
        {v.pitch?.next && <Suspense fallback={null}><NextPitch pitch={v.pitch} xi={um ? xi : null} unavailable={um?.unavailable ?? []} note={v.weather && v.weather.forecasts.length > 0 && <Forecast weather={v.weather} />} /></Suspense>}
        <section className="career-panel" aria-labelledby="tiered-selection-heading">
          <h3 id="tiered-selection-heading">Selection room{v.nextFixture ? `, round ${v.nextFixture.roundNumber}` : ""}</h3>
          <p data-testid="tiered-xi-count">
            {v.notes[1]}{um && ` ${xi.length} of 11 picked.`}
          </p>
          <Suspense fallback={<p role="status">Loading the squad...</p>}>
            <SquadPicker players={v.players} xi={xi} picking={um !== null} order={started ?? own?.eleven ?? null} fixtureId={um?.fixtureId ?? null} disabled={busy || started !== null} unavailable={um?.unavailable ?? []}
              toggle={(id) => pickXi(xi.includes(id) ? xi.filter((x) => x !== id) : [...xi, id])} 
              // The computer's pick is already in its batting order, so nothing is asked for it.
              suggest={async (ids) => (!um?.order && um?.suggested.every((id) => ids.includes(id)) ? um.suggested : (await suggest(ids, true))?.eleven.playerIds ?? null)}
              pitch={v.pitch} modelId={v.modelId} name={(p) => playerLink(p.playerId, p.name, "home")} duty={(d) => <Duty duty={d} />} />
          </Suspense>
          {um && (
            <>
              {v.press?.promise && <p data-testid="tiered-press-promise">{v.press.promise}</p>}
              <Suspense fallback={null}><BattingOrder xi={xi} own={own} setOwn={setOwn} started={started} players={v.players} fixtureId={um.fixtureId} remembers={v.remembersOrder} busy={busy} suggest={suggest} /></Suspense>
              <div className="action-row">
                <button type="button" className="primary" disabled={busy} data-testid="tiered-play-match" onClick={() => void play()}>Play match</button>
                <button type="button" disabled={busy || started !== null} data-testid="tiered-pick-for-me" onClick={() => pickXi(um.suggested)}>Pick for me</button>
              </div>
              <fieldset data-testid="tiered-match-settings">
                <legend>Match settings</legend>
                {v.matchSettings.map(([key, label, values, names]) => (
                  <label key={key}>
                    {label}{" "}
                    <select defaultValue={localStorage.getItem(key) ?? values[0]} onChange={(e) => localStorage.setItem(key, e.currentTarget.value)}>
                      {values.map((value, i) => <option key={value} value={value}>{names[i]}</option>)}
                    </select>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </section>
        <section className="career-panel" aria-labelledby="tiered-your-tier-heading">
          <h3 id="tiered-your-tier-heading">Tier {v.tierNumber}</h3>
          <TierTable tier={v.tiers[v.tierNumber - 1]!} testId="tiered-table" finished={finished} />
        </section>
        <section className="career-panel" aria-labelledby="tiered-export-heading">
          <h3 id="tiered-export-heading">Export and import</h3>
          <button type="button" disabled={busy} data-testid="tiered-export" onClick={() => void exportCareer()}>Export this career</button>
          {download && <p><a href={download.url} download={download.fileName}>Download {download.fileName}</a></p>}
          {importer}
        </section>
        <Suspense fallback={null}>
          <AbandonCareer saveId={v.saveId} club={v.clubName} season={`Season ${v.seasonNumber} (${v.calendarYear})`} blocked={busy ? "BUSY" : null} isOpen backup={() => backup(v.saveId)} />
        </Suspense>
      </>
    );
  }

  function tables(v: TieredView) {
    const order = [v.tierNumber, ...[1, 2, 3].filter((n) => n !== v.tierNumber)];
    return (
      <>
        {h2("Tables")}
        <p>{v.words[0]}</p>
        {finished && <p data-testid="tiered-champions-tables">This season's champions: tier 1 {v.tiers[0]!.champion}, tier 2 {v.tiers[1]!.champion}, tier 3 {v.tiers[2]!.champion}.</p>}
          {finished && <Suspense fallback={null}><TieredParty v={v} /></Suspense>}
        {v.lastChampions && v.stage === "OPENING" && (
          <p data-testid="tiered-last-champions">Season {v.lastChampions.seasonNumber} champions: tier 1 {v.lastChampions.champions[0]}, tier 2 {v.lastChampions.champions[1]}, tier 3 {v.lastChampions.champions[2]}.</p>
        )}
        {order.map((n) => (
          <section key={n} className="career-panel" aria-labelledby={`tiered-tier-${n}-heading`}>
            <h3 id={`tiered-tier-${n}-heading`}>Tier {n}{n === v.tierNumber ? ", your tier" : ""}</h3>
            <TierTable tier={v.tiers[n - 1]!} finished={finished} />
          </section>
        ))}
        {v.pitch && <Suspense fallback={<p role="status">Loading the home grounds...</p>}><GroundGuide pitch={v.pitch} /></Suspense>}
      </>
    );
  }

  function results(v: TieredView) {
    const tier = resultsTier ?? v.tierNumber;
    const lines = v.results[tier - 1]!;
    return (
      <>
        {h2("Results")}
        <p>{v.words[1]}</p>
        <div className="action-row" role="group" aria-label="Tier">
          {[1, 2, 3].map((n) => (
            <button key={n} type="button" aria-pressed={n === tier} onClick={() => setResultsTier(n)}>Tier {n}{n === v.tierNumber ? " (yours)" : ""}</button>
          ))}
        </div>
        {lines.length === 0
          ? <p>No tier {tier} matches played yet this season.</p>
          : (
            <div className="table-wrap">
              <table className="data-table" data-testid="tiered-results">
                <caption>Tier {tier} results this season, {lines.length} of 56 played</caption>
                <thead><tr><th scope="col">Round</th><th scope="col">Date</th><th scope="col">Result</th><th scope="col">Replay</th><th scope="col">Ball-by-ball</th></tr></thead>
                <tbody>
                  {lines.map((r) => (
                    <tr key={r.fixtureId} className={r.involvesUser ? "managed-fixture" : undefined}>
                      <td className="num">{r.round}</td><td>{day(r.date)}</td><td>{r.text}</td>
                      <td>{r.kept ? <button type="button" style={{ whiteSpace: "nowrap" }} id={`tiered-replay-${r.fixtureId}`} disabled={busy} aria-label={`View replay, round ${r.round}: ${r.text}`} onClick={() => void openReplay(r.fixtureId, `tiered-replay-${r.fixtureId}`)}>View replay</button> : "Not kept"}</td>
                      <td>{r.kept ? "Kept in this save" : r.washedOut ? "No ball bowled" : NOT_KEPT}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </>
    );
  }

  function internationals(v: TieredView) {
    const i = v.internationals;
    return (
      <>
        {h2("Internationals")}
        <p>{v.words[2]}</p>
        {i.ranking && <NationRanking rows={i.ranking} played={i.played} />}
        {i.windows.map((w) => (
          <section key={w.windowIndex} className="career-panel" aria-labelledby={`tiered-window-${w.windowIndex}-heading`} data-testid={`tiered-window-${w.windowIndex}`}>
            <h3 id={`tiered-window-${w.windowIndex}-heading`}>Window {w.windowIndex}</h3>
            <p>{w.note}</p>
            <div className="table-wrap">
              <table className="data-table">
                <caption>Window {w.windowIndex} matches</caption>
                <thead><tr><th scope="col">Series</th><th scope="col">Date</th><th scope="col">Ground</th><th scope="col">Result</th><th scope="col">Ball-by-ball</th></tr></thead>
                <tbody>
                  {w.series.flatMap((s) => s.matches.map((m) => (
                    <tr key={m.fixtureId}>
                      <th scope="row">{s.host} v {s.away}, match {m.matchNumber}</th><td>{day(m.date)}</td><td>{m.venue}</td>
                      <td>{m.result ?? "To be played"}</td><td>{m.kept === null ? "" : m.kept ? "Kept in this save" : NOT_KEPT}</td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
            {w.series.some((s) => s.score) && (
              <ul>{w.series.filter((s) => s.score).map((s) => <li key={s.seriesIndex}>Series {s.seriesIndex}: {s.score}</li>)}</ul>
            )}
          </section>
        ))}
        <section className="career-panel" aria-labelledby="tiered-squads-heading" data-testid="tiered-squads">
          <h3 id="tiered-squads-heading">Named squads</h3>
          {i.squads.length === 0
            ? <p>No squads named yet. Window 1 squads are named on {day(i.windows[0]!.namingDate)}.</p>
            : (
              <>
                <p>{v.words[3]}</p>
                <ScoreHelp scouted />
                {i.squads.map((sq) => {
                  const key = `${sq.windowIndex}-${sq.nation}`;
                  return (
                  <details key={key} data-testid="tiered-squad-nation" open={openSquads.has(key)} onToggle={(e) => {
                    const isOpen = e.currentTarget.open;
                    setOpenSquads((prev) => { const next = new Set(prev); if (isOpen) next.add(key); else next.delete(key); return next; });
                  }}>
                    <summary>{sq.look && <NationEmblem look={sq.look} />}{sq.nation}, window {sq.windowIndex}: {sq.players.length} players{sq.short ? " (short squad)" : ""}{sq.players.some((p) => p.isUserClub) ? ", with your players" : ""}</summary>
                    <ul>
                      {sq.players.map((p) => (
                        <li key={p.playerId}>
                          <ScoreBadge size="small" score={scoreOfLine(p.role, p.ratings)} />{" "}{p.homeBased ? p.name : playerLink(p.playerId, p.name, `squad-${sq.windowIndex}`)} ({p.club}){p.junior ? ", junior place" : ""}{p.cover ? `, ${p.cover.toLowerCase()}` : ""}{p.isUserClub && <YourClub />}
                        </li>
                      ))}
                    </ul>
                  </details>
                  );
                })}
              </>
            )}
        </section>
        <section className="career-panel" aria-labelledby="tiered-nations-heading">
          <h3 id="tiered-nations-heading">Nations table</h3>
          <div className="table-wrap">
            <table className="data-table" data-testid="tiered-nations-table">
              <caption>Nations table this season, {i.played} of 24 internationals played. For display only.</caption>
              <thead>
                <tr>
                  <th scope="col"><abbr title="Position">Pos</abbr></th><th scope="col">Nation</th><th scope="col" className="num"><abbr title="Played">P</abbr></th>
                  <th scope="col" className="num"><abbr title="Won">W</abbr></th><th scope="col" className="num"><abbr title="Lost">L</abbr></th>
                  <th scope="col" className="num"><abbr title="Tied">T</abbr></th><th scope="col" className="num"><abbr title="No result">NR</abbr></th>
                  <th scope="col" className="num"><abbr title="Net run rate">NRR</abbr></th>
                </tr>
              </thead>
              <tbody>
                {i.table.map((r) => (
                  <tr key={r.nation}>
                    <Num>{r.rank}</Num><th scope="row">{r.nation}{r.hasUserPlayer ? ", with your players" : ""}</th><Num>{r.played}</Num><Num>{r.won}</Num><Num>{r.lost}</Num>
                    <Num>{r.tied}</Num><Num>{r.noResults}</Num><Num>{r.nrr}</Num>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  function squad(v: TieredView) {
    return (
      <>
        {h2("Squad")}
        <ClubBanner {...clubOf(v, v.clubName)} />
        <ScoreHelp />
        <div className="table-wrap">
          <table className="data-table" data-testid="tiered-squad-table">
            <caption>{v.clubName} squad, {v.players.length} players. Availability is for today and the next fixture.</caption>
            <thead><tr><th scope="col">Player</th><th scope="col">Averages and rates</th><th scope="col">Role</th><th scope="col">Nationality</th><th scope="col" className="num">Age</th><th scope="col">Ratings</th><th scope="col">Availability</th><th scope="col">Usually bats</th><th scope="col">Bowling</th></tr></thead>
            <tbody>
              {v.players.map((p) => (
                <tr key={p.playerId}>
                  <th scope="row"><Scored role={p.role} line={p.ratings}>{playerLink(p.playerId, p.name, "squad")}</Scored></th>
                  <td><PlayerRates sums={p.facts?.figures?.sums} label={p.facts?.figures?.label ?? "Club"} bowler={p.role === "Bowler"} /></td><td>{p.role}</td><td>{p.nation}</td><td className="num">{p.age}</td><td><Ratings text={p.ratings} /></td><td><Duty duty={p.away} /></td><td>{p.position === null ? "Not set" : `At ${p.position}`}</td><td>{p.bowling}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {v.nameLayer && (
          <section className="career-panel" aria-labelledby="tiered-listed-heading" data-testid="tiered-name-layer">
            <h3 id="tiered-listed-heading">Club list details</h3>
            <p>{v.nameLayer.note}</p>
            <dl className="player-details" style={{ maxWidth: "520px" }}>
              <dt>Listed club</dt><dd>{v.nameLayer.club.listedClubId}, {v.nameLayer.club.competition}, {v.nameLayer.club.gender}</dd>
              <dt>Home ground</dt><dd>{v.nameLayer.club.groundName}</dd>
              <dt>Listed captain (club list only)</dt>
              <dd data-testid="tiered-listed-captain">{v.nameLayer.club.listedCaptain}. For information only: this is not the game's captain{v.nameLayer.club.listedCaptainInSquad ? "" : ", and is not in this squad"}.{v.morale ? " The game's captain is shown under Morale." : ""}</dd>
            </dl>
            {v.nameLayer.history && <div data-testid="tiered-club-history"><h4>Club history</h4><ul>{v.nameLayer.history.map((line) => <li key={line}>{line}</li>)}</ul></div>}
            <div className="table-wrap">
              <table className="data-table" data-testid="tiered-listed-players">
                <caption>Starting players' list details</caption>
                <thead><tr><th scope="col">Player</th><th scope="col">Listed id</th><th scope="col">Competition</th><th scope="col">Contract status</th></tr></thead>
                <tbody>
                  {v.nameLayer.players.map((p) => (
                    <tr key={p.playerId}><th scope="row">{v.players.find((x) => x.playerId === p.playerId)?.name ?? p.playerId}</th><td>{p.listedPlayerId}</td><td>{p.competition}, {p.gender}</td><td>{p.contractStatus}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {v.morale && <Suspense fallback={<p role="status">Loading morale...</p>}>
          <SquadMorale morale={v.morale} names={new Map(v.players.map((p) => [p.playerId, p.name]))} run={run} busy={busy} link={(id, name) => { const p = v.players.find((x) => x.playerId === id); return <Scored role={p?.role ?? ""} line={p?.ratings}>{playerLink(id, name, "squad-morale")}</Scored>; }} />
        </Suspense>}
        {v.press && <Suspense fallback={null}><PressSeason press={v.press} /></Suspense>}
      </>
    );
  }

  function contracts(v: TieredView) {
    const m = v.money;
    return (
      <>
        {h2("Contracts and money")}
        <div className="dashboard-grid">
          <section className="career-panel emphasis" aria-labelledby="tiered-budget-heading" data-testid="tiered-money">
            <h3 id="tiered-budget-heading">{v.clubName} wage budget</h3>
            <p className="big-stat">{money(m.spaceK)} available</p>
            <dl className="player-details">
              <dt>Tier {m.tierNumber} wage budget</dt><dd>{money(m.tierBudgetK)}</dd>
              {m.cushionK > 0 && <><dt>Relegation cushion, for one season</dt><dd>{money(m.cushionK)}</dd></>}
              {m.cashTopUpK > 0 && <><dt>Cash top-up this season</dt><dd>{money(m.cashTopUpK)}</dd></>}
              {m.cashChargedK > 0 && <><dt>Wages owed paid from cash</dt><dd>{money(m.cashChargedK)}</dd></>}
              <dt>Budget this season</dt><dd>{money(m.budgetK)}</dd>
              <dt>Committed wages</dt><dd>{money(m.committedK)}</dd>
              <dt>Owed to released players</dt><dd>{money(m.deadCapK)}</dd>
            </dl>
            {m.cushionK > 0 && <p data-testid="tiered-cushion">{v.words[4]}</p>}
            {m.basis === "HELD_AT_WAGES_OWED" && <p data-testid="tiered-held-contracts">{v.words[5]} {v.words[8]}</p>}
          </section>
          <section className="career-panel" aria-labelledby="tiered-cash-heading" data-testid="tiered-cash">
            <h3 id="tiered-cash-heading">Club cash</h3>
            <p className="big-stat">{money(m.balanceK)}</p>
            <p data-testid="tiered-top-up-limit">Wage top-up limit: {money(m.topUpLimitK)} a season ({m.topUpLimitPercent}% of the tier {m.tierNumber} figure). Cash moves into the wage budget only at a season rollover.</p>
            <p>Your setting: {m.topUpSetting}. It applies at each rollover.</p>
            <p>Title bonus: {money(m.titleBonusK)} to the winner of each tier. Assisting fee: {money(m.assistingFeeK)} to each promoted or relegated club.</p>
          </section>
        </div>
        <section className="career-panel" aria-labelledby="tiered-cash-lines-heading">
          <h3 id="tiered-cash-lines-heading">Cash entries</h3>
          {m.cashLines.length === 0
            ? <p data-testid="tiered-cash-lines">{v.words[6]}</p>
            : (
              <div className="table-wrap">
                <table className="data-table" data-testid="tiered-cash-lines">
                  <caption>{v.clubName} cash entries</caption>
                  <thead><tr><th scope="col">Season</th><th scope="col">Date</th><th scope="col">Entry</th><th scope="col" className="num">In</th><th scope="col" className="num">Out</th><th scope="col" className="num">Balance</th></tr></thead>
                  <tbody>
                    {m.cashLines.map((l, n) => (
                      <tr key={n}><td className="num">{l.seasonNumber}</td><td>{day(l.date)}</td><td>{l.label}</td><Num>{l.creditK ? money(l.creditK) : ""}</Num><Num>{l.debitK ? money(l.debitK) : ""}</Num><Num>{money(l.balanceAfterK)}</Num></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>
        <section className="career-panel" aria-labelledby="tiered-contracts-heading">
          <h3 id="tiered-contracts-heading">Contracts</h3>
          <div className="table-wrap">
            <table className="data-table" data-testid="tiered-contracts">
              <caption>{v.clubName} contracts, {v.contracts.length} players</caption>
              <thead><tr><th scope="col">Player</th><th scope="col" className="num">Wage a season</th><th scope="col" className="num">Ends after season</th><th scope="col">Averages and rates</th></tr></thead>
              <tbody>
                {v.contracts.map((c) => {
                  const p = v.players.find((x) => x.playerId === c.playerId);
                  return (
                    <tr key={c.playerId}><th scope="row"><Scored role={p?.role ?? ""} line={p?.ratings}>{playerLink(c.playerId, c.name, "contracts")}</Scored></th><Num>{money(c.wageK)}</Num><Num>{c.expiresAfterSeason}</Num>
                      <td><PlayerRates sums={p?.facts?.figures?.sums} label={p?.facts?.figures?.label ?? "Club"} /></td></tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="career-panel" aria-labelledby="tiered-budgets-heading">
          <h3 id="tiered-budgets-heading">Every club's budget</h3>
          <div className="table-wrap">
            <table className="data-table" data-testid="tiered-club-budgets">
              <caption>Wage budgets by tier this season</caption>
              <thead><tr><th scope="col">Club</th><th scope="col" className="num">Tier</th><th scope="col" className="num">Budget</th><th scope="col">Basis</th><th scope="col" className="num">Committed</th><th scope="col" className="num">Cash</th></tr></thead>
              <tbody>
                {v.clubBudgets.map((b) => (
                  <tr key={b.teamId} className={b.isUser ? "managed-fixture" : undefined}>
                    <th scope="row">{b.name}{b.isUser && <YourClub />}</th><Num>{b.tierNumber}</Num><Num>{money(b.budgetK)}</Num><td>{b.basis}</td><Num>{money(b.committedK)}</Num><Num>{money(b.balanceK)}</Num>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  /** Stage 7A: the user's scouting. The worker sends ranges only; this page never sees another club's true ratings. */
  function scouting(v: TieredView) {
    const s = v.scouting;
    return (
      <>
        {h2("Scouting")}
        {!s
          ? <section className="career-panel" data-testid="tiered-scouting">
              <p>This career was saved before scouting. Other clubs' ratings are not shown.</p>
              {v.canAddScouting && <button type="button" disabled={busy} data-testid="tiered-add-scouting" onClick={() => void run({ type: "ADD_SCOUTING" })}>Add scouting to this career</button>}
            </section>
          : <>
              <section className="career-panel" data-testid="tiered-scouting">
                <p>This season: {s.level} scouting ({money(s.feeK)}). Your own players are known exactly; anyone else is a range, narrower with better scouting and with each match of theirs seen in your tier.</p>
                <label>Next season <select value={s.settingLevel} disabled={busy} data-testid="tiered-scouting-setting" onChange={(e) => void run({ type: "SCOUTING", level: e.target.value })}>
                  {s.levels.map((l) => <option key={l.level} value={l.level}>{l.label}, {money(l.feeK)}, {l.widths}</option>)}
                </select></label>
                <p>Paid from club cash at the next rollover, if the cash covers it.</p>
              </section>
              <ScoreHelp scouted />
              {targets(v, s.targeting)}
              <div className="table-wrap">
                <table className="data-table" data-testid="tiered-free-agents">
                  <caption>Free agents, {s.freeAgents.length}, as your scouts see them</caption>
                  <thead><tr><th scope="col">Player</th><th scope="col">Role</th><th scope="col" className="num">Age</th><th scope="col" className="num">Seen</th><th scope="col">Ratings</th>{s.freeAgents[0]?.character && <th scope="col">Character</th>}<th scope="col">Averages and rates</th></tr></thead>
                  <tbody>{s.freeAgents.map((f) => <tr key={f.playerId}><th scope="row"><Scored role={f.role} line={f.ratings}>{f.name}</Scored></th><td>{f.role}</td><Num>{f.age}</Num><Num>{f.seen}</Num><td><Ratings text={f.ratings} /></td>{f.character && <td>{f.character}</td>}<td><PlayerRates sums={f.figures?.sums} label={f.figures?.label ?? "Club"} /></td></tr>)}</tbody>
                </table>
              </div>
            </>}
      </>
    );
  }

  /** Stage 7D (items 93 to 96): the user's scouting targets, and buying more at a season opening. Ranges only. */
  function targets(v: TieredView, t: NonNullable<TieredView["scouting"]>["targeting"]) {
    if (!t) return v.canAddTargets && (
      <p className="career-panel" data-testid="tiered-targets-offer">Add targeted scouting? Each season your scouts can follow chosen players outside your squad, {money(50)} each, narrowing their ranges at the season's end. This cannot be undone.{" "}
        <button type="button" disabled={busy} data-testid="tiered-add-targets" onClick={() => void run({ type: "ADD_TARGETS" })}>Add targeted scouting</button></p>);
    const g = t.groups[Math.min(group, t.groups.length - 1)];
    const full = pick.length >= t.slotsLeft;
    return (
      <section className="career-panel" data-testid="tiered-targets" aria-labelledby="tiered-targets-title">
        <h3 id="tiered-targets-title">Targeted scouting</h3>
        <p>{t.note}</p>
        {t.targets.length === 0 ? <p>No targets this season.</p> : (
          <ul data-testid="tiered-target-list">{t.targets.map((p) => <li key={p.playerId}><ScoreBadge size="small" score={scoreOfLine(p.role, p.ratings)} />{" "}{p.name} ({p.club}): {p.ratings}{p.character && `. Character: ${p.character}`}</li>)}</ul>)}
        {g && (
          <fieldset>
            <legend>Pick up to {t.slotsLeft} more ({pick.length} picked)</legend>
            <label>Players from <select value={Math.min(group, t.groups.length - 1)} disabled={busy} data-testid="tiered-target-group" onChange={(e) => setGroup(Number(e.target.value))}>
              {t.groups.map((x, i) => <option key={x.label} value={i}>{x.label}</option>)}
            </select></label>
            <ul data-testid="tiered-target-players">{g.players.map((p) => {
              const on = pick.includes(p.playerId);
              return <li key={p.playerId}><label><input type="checkbox" checked={on} disabled={busy || (!on && full)}
                onChange={() => setPick(on ? pick.filter((x) => x !== p.playerId) : [...pick, p.playerId])} /> <ScoreBadge size="small" score={scoreOfLine(p.role, p.ratings)} /> {p.name}: {p.ratings}</label></li>;
            })}</ul>
            <button type="button" disabled={busy || pick.length === 0} data-testid="tiered-buy-targets"
              onClick={() => void run({ type: "TARGETS", playerIds: pick }).then((r) => r && setPick([]))}>Buy {pick.length} {pick.length === 1 ? "target" : "targets"} for {money(pick.length * t.feeK)}</button>
          </fieldset>)}
      </section>
    );
  }

  function historyScreen(v: TieredView) {
    return (
      <>
        {h2("History")}
        {history === null
          ? <p>Reading finished seasons.</p>
          : history.length === 0
            ? <p data-testid="tiered-history-empty">{v.words[7]}</p>
            : (
              <div className="table-wrap">
                <table className="data-table" data-testid="tiered-history">
                  <caption>Finished seasons</caption>
                  <thead>
                    <tr>
                      <th scope="col">Season</th><th scope="col">Your tier</th><th scope="col" className="num">Final position</th><th scope="col">Movement</th>
                      <th scope="col">Tier 1 champion</th><th scope="col">Tier 2 champion</th><th scope="col">Tier 3 champion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((r) => (
                      <tr key={r.seasonNumber}>
                        <th scope="row">{r.seasonNumber} ({r.calendarYear})</th><td>{r.tierNumber ?? "none"}</td><Num>{r.position ?? "none"}</Num>
                        <td>{r.movement}{r.userWonTier ? ", tier winners" : ""}</td><td>{r.champions[0]}</td><td>{r.champions[1]}</td><td>{r.champions[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </>
    );
  }

  function player(p: PlayerProfileView) {
    return (
      <section aria-labelledby="tiered-player-heading" data-testid="tiered-player">
        <button type="button" onClick={closePlayer}>Back to {SCREEN_LABEL[screen]}</button>
        <h2 id="tiered-player-heading" ref={heading} tabIndex={-1}>Player: {p.name}</h2>
        {view && <div className="tier-player-hero"><PlayerPortrait playerId={p.playerId} role={/keeper/i.test(p.role) ? "KEEPER" : /bowler/i.test(p.role) ? "BOWLER" : "BATTER"} kit={NO_COLOURS} club={clubOf(view, p.club)} size={148} /><PlayerShirt {...clubOf(view, p.club)} playerId={p.playerId} height={148} /><ScoreBadge size="large" score={scoreOfLine(p.role, p.ratings)} /></div>}
        <p>{p.role}. {p.batting}{p.position !== null && `, usually bats at ${p.position}`}. {p.bowling}. Age {p.age}.</p>
        <ScoreHelp scouted />
        <section className="career-panel" aria-labelledby="tiered-player-details">
          <h3 id="tiered-player-details">Details</h3>
          <dl className="player-details" data-testid="tiered-player-details">
            <dt>Club</dt><dd>{p.club}</dd>
            <dt>Nationality</dt><dd>{p.nation}</dd>
            <dt>International caps</dt><dd>{p.caps}</dd>
            <dt>Availability</dt><dd><Duty duty={p.duty} /></dd>
            {p.ratings && <><dt>Ratings</dt><dd data-testid="tiered-player-ratings"><Ratings text={p.ratings} wide /></dd></>}
            {p.listed && <><dt>Club list entry</dt><dd data-testid="tiered-player-listed">{p.listed.listedPlayerId}, {p.listed.competition}, {p.listed.gender}, {p.listed.contractStatus}{p.listed.nameModified ? " (name changed slightly to keep names unique)" : ""}</dd></>}
          </dl>
        </section>
        {p.morale && <Suspense fallback={null}><PlayerMorale morale={p.morale} /></Suspense>}
        {p.quirk && (
          <section className="career-panel" aria-labelledby="tiered-player-quirk-heading" data-testid="tiered-player-quirk">
            <h3 id="tiered-player-quirk-heading">Quirk</h3>
            <p>{p.quirk.quirk}</p>
            {p.quirk.freak && <p data-testid="tiered-player-freak">{p.quirk.freak}</p>}
          </section>
        )}
        {p.traits && <Suspense fallback={null}><PlayerTraits traits={p.traits} /></Suspense>}
        <section className="career-panel" aria-labelledby="tiered-player-club">
          <h3 id="tiered-player-club">Club statistics</h3>
          <StatTable caption="Club matches only" lines={p.club_lines} testId="tiered-player-club-stats" />
        </section>
        <section className="career-panel" aria-labelledby="tiered-player-international">
          <h3 id="tiered-player-international">International statistics</h3>
          <StatTable caption={`International matches only, ${p.caps} caps`} lines={p.international_lines} testId="tiered-player-international-stats" />
        </section>
      </section>
    );
  }

  /** Stage 5A: the replay viewer, read only, opened from Results; Back returns there. */
  function replayPage(r: ReplayView) {
    return (
      <section aria-labelledby="tiered-player-heading" data-testid="tiered-replay">
        <button type="button" onClick={closePlayer}>Back to {SCREEN_LABEL[screen]}</button>
        <h2 id="tiered-player-heading" ref={heading} tabIndex={-1}>{r.title}</h2>
        {r.lines.map((l) => <p key={l}>{l}</p>)}
        <SupportNotes title="This replay"><p data-testid="tiered-replay-record">{r.record}</p></SupportNotes>
        {r.innings.map((inn) => (
          <div key={inn.caption} className="table-wrap">
            <table className="data-table" data-testid="tiered-replay-innings">
              <caption>{inn.caption}</caption>
              <thead><tr>{["Ball", "Striker", "Bowler", "Runs", "Wicket", "Explain"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {inn.balls.map(([seq, ...cells]) => (
                  <tr key={seq}>
                    {cells.map((c, n) => <td key={n}>{c}</td>)}
                    <td><button type="button" className="secondary" data-testid="tiered-replay-why" aria-label={`Why? Explain ball ${cells[0]}, ${inn.caption}`} onClick={() => void explain(r, seq)}>Why?</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        <DeliveryInspector open={why !== null} inspection={why?.inspection ?? null} names={(id) => r.names[id] ?? id} scoutedText={(id) => r.scouted[id] ?? null} onClose={() => setWhy(null)} />
      </section>
    );
  }

  const screens: Record<Screen, (v: TieredView) => ReactNode> = {
    HOME: home, TABLES: tables, RESULTS: results, INTERNATIONALS: internationals, SQUAD: squad, CONTRACTS: contracts, SCOUTING: scouting, HISTORY: historyScreen,
    HALL: (v) => <>{h2("Hall of Fame")}<Suspense><Hall at={`${v.saveId}:${v.revision}`} run={run} openPlayer={openPlayer} /></Suspense></>,
  };
  return (
    <main className="career-shell" data-testid="tiered-career" aria-busy={busy}>
      <header className="career-masthead">
        <div>
          <p className="eyebrow">{GAME_NAME} · Three-tier career</p>
          <h1>{view && !showPicker && <TeamCrest {...clubOf(view, view.clubName)} size={48} decorative />}{view && !showPicker ? view.clubName : "Three-tier career"}</h1>
          {view && !showPicker && <p data-testid="tiered-masthead">Season {view.seasonNumber} ({view.calendarYear}) · Tier {view.tierNumber}</p>}
          {view && !showPicker && view.worldEdit && <p data-testid="tiered-world-edit"><strong>{view.worldEdit.marking}</strong>: {view.worldEdit.label}.{view.worldEdit.development ? ` ${view.worldEdit.development}` : ""}</p>}
        </div>
      </header>
      {!opened && <p role="status">Opening the three-tier world...</p>}
      {problem && <ProblemBanner problem={problem} />}
      {(settling || progress) && <p role="status" className="career-wait" data-testid="tiered-progress">{settling || progress}</p>}
      {showPicker && <SavedCareers clubs={clubs} openId={view?.saveId ?? null} busy={busy} problem={problem} open={(id) => void openCareer(id)} backup={backup} abandoned={() => setProblem(null)} />}
      {showPicker && (
        <section className="career-panel">
          <h2>New three-tier career</h2>
          <p>Choose any of the 24 clubs. The top tier is tier 1. Two clubs go up and two go down between tiers each season.</p>
          <fieldset data-testid="tiered-names">
            <legend>Names</legend>
            <label><input type="checkbox" checked={realNames} disabled={busy} data-testid="tiered-names-default" onChange={(e) => void chooseNames(e.target.checked)} /> Use altered names of real clubs and players</label>
            <p data-testid="tiered-names-note">{realNames
              ? "Big Bash League, Indian Premier League and state clubs, with club and player names changed a little, so not fictional. Brighton Dads and Lads, in tier 3, have their own names. The names change nothing in a match. Six star players also start: Paul Bracewell (Adelaide), Sam Forbes (Brisbane), Alex Forbes (Melbourne Starrs), Lachlan Stuart (Perth) and Wade Taylor (Sydney Sixors) in tier 1, and Julian Penwright at Brighton."
              : "Every club and player has an invented name, and there are no star players."} Saved careers keep the names they were started with.</p>
          </fieldset>
          <fieldset data-testid="tiered-world">
            <legend>World</legend>
            <label><input type="radio" name="tiered-world" checked={worldId === ""} disabled={busy} data-testid="tiered-world-shipped" onChange={() => void chooseWorld("")} /> The game's world (default)</label>
            {(worlds ?? []).map((w) => (
              <label key={w.editSetId}>
                <input type="radio" name="tiered-world" checked={worldId === w.editSetId} disabled={busy || w.problems.length > 0} data-testid={`tiered-world-${w.editSetId}`} onChange={() => void chooseWorld(w.editSetId)} />{" "}
                Edit set: {w.label} ({w.mode === "UNRESTRICTED" ? "Unrestricted" : w.mode === "REALISM" ? "Realism" : "Name Correction"})
                {w.problems.length > 0 && <span> (cannot start a career: {w.problems.join(" ")})</span>}
              </label>
            ))}
            {worlds !== null && worlds.length === 0 && <p>Edit sets made on the three-tier world in the player editor are offered here.</p>}
            {chosenWorld && <p data-testid="tiered-world-note">{chosenWorld.development}{chosenWorld.mode === "UNRESTRICTED" ? " This career will be marked Unrestricted for good." : " A career with changed ratings or created players is marked as a custom world."} The set is saved with the career; later changes to the set do not change it.</p>}
          </fieldset>
          {[1, 2, 3].map((tierNumber) => (
            <div key={tierNumber} role="group" aria-labelledby={`tiered-pick-${tierNumber}`}>
              <h3 id={`tiered-pick-${tierNumber}`}>Tier {tierNumber}</h3>
              <div className="team-picker">
                {(worldId !== "" ? worldClubs : realNames ? layerClubs : clubs).filter((c) => c.tierNumber === tierNumber).map((c) => (
                  <button key={c.teamId} type="button" className="team-card" disabled={busy} data-testid={`tiered-club-${c.teamId}`} onClick={() => void create(c.teamId)}>
                    <TeamCrest teamId={c.teamId} name={c.name} colours={c.colours} size={112} decorative ribbon={false} />
                    <ClubKit teamId={c.teamId} name={c.name} colours={c.colours} view="shirt" height={112} />
                    <strong>{c.name}</strong>
                    <span>{c.listed ? c.listed.competition : c.nation}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {view && <button type="button" disabled={busy} onClick={() => setChoosing(false)}>Back to {view.clubName}</button>}
          <p>{importer}</p>
        </section>
      )}
      {view && !showPicker && (
        <>
          <nav className="career-nav" aria-label="Three-tier career navigation">
            {SCREENS.map(([id, label]) => (
              <button key={id} type="button" aria-current={screen === id && !profile ? "page" : undefined} data-testid={`tiered-nav-${id.toLowerCase()}`} onClick={() => go(id)}>{label}</button>
            ))}
            <a href="#title">Title screen</a>
            <a href="#about">About and support</a>
          </nav>
          {view.recovered && <RecoveryOffer view={view} busy={busy} recover={() => void recover(view.saveId)} />}
          {view.saveId === copyId && <RecoveredNote />}
          {inRenewals ? <Suspense fallback={<p role="status">Opening the renewals...</p>}><Renewals run={run} openAuction={() => { setInRenewals(false); setInRoom(true); }} /></Suspense>
            : inRoom ? <Suspense fallback={<p role="status">Opening the auction room...</p>}><AuctionRoom run={run} done={() => setInRoom(false)} /></Suspense> : profile ? player(profile) : replay ? replayPage(replay) : screens[screen](view)}
        </>
      )}
    </main>
  );
}
