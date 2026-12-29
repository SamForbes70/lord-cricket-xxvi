import { useEffect, useRef, useState } from "react";
import { matchKits, type ClubRef } from "../club-art/kit.js";
import { useSystemReducedMotion } from "../match/MatchCanvas.js";
import { umpiresOf } from "../match/umpire-choice.js";
import { checks, given, KEPT, reviewMade, reviewsLeft, speech } from "../scenes/review-words.js";
import { ScenesSelect, useScenes } from "../scenes/scene-setting.js";
import { crestPicture } from "../scenes/crest.js";
import { makeReview, type Review, type Side } from "../scenes/third-umpire.js";
import { makeArena } from "../scenes/set.js";
import { lightFor } from "../stadium/venue.js";
import type { AppealView, DecidedView, RainOpenMatch } from "./rain-runtime.js";
import { ReviewShow } from "./ReviewShow.js";
import { ReviewTimeSelect } from "./ReviewPrompt.js";
import "../scenes/scenes.css";
import "./review.css";

type Club = ClubRef & { colours: string[] };
type Now = { appeal: AppealView; key: string; mine: boolean; review: Promise<Review> | null };
const pause = () => new Promise<void>((done) => { setTimeout(done, 0); });

/** The ground and the two crests, made once for a match and an innings, so that an appeal never waits for them. */
async function makeSet(clubs: readonly [Club, Club], format: "T20" | "ODI", innings: number, tick: () => Promise<void>) {
  const [a, b] = clubs, kits = matchKits(a, b), hour = lightFor(format, innings, null), home = kits[0];
  const crests = await Promise.all([crestPicture(a, 200), crestPicture(b, 200)]);
  const arena = await makeArena({ club: [home.palette.main, home.palette.trim], ink: home.ink, hour, seed: `${a.teamId}|${b.teamId}`, big: true, words: [a.name.toUpperCase(), b.name.toUpperCase()] }, tick);
  return { hour, arena, sides: [0, 1].map((i): Side => ({ club: clubs[i]!, kit: kits[i]!, crest: crests[i]! })) };
}

/** Everything about the television review on the rain screen: the show, the plain lines when scenes are off, and the settings. */
export default function ReviewDesk({ match, name, colours, reduced: asked, choose, onWait, onTold }: { match: RainOpenMatch; name: (teamId: string) => string; colours: (teamId: string) => string[]; reduced: boolean; choose: (review: boolean) => void; onWait: (waiting: boolean) => void; onTold: () => void }) {
  const clubs = match.record.selectedTeams.map(({ teamId }) => ({ teamId, name: name(teamId), colours: colours(teamId) })) as [Club, Club];
  const scenes = useScenes() === "all", system = useSystemReducedMotion(), { view, record, decided } = match, appeal = view.reviews!.appeal, innings = Math.max(0, view.innings.length - 1);
  const [now, setNow] = useState<Now | null>(null), [answer, setAnswer] = useState<{ appeal: AppealView; key: string; decided: DecidedView } | null>(null);
  const key = appeal ? String(record.commands.length) : null, sets = useRef(new Map<number, ReturnType<typeof makeSet>>());
  const set = (n: number) => { let made = sets.current.get(n); if (!made) { made = makeSet(clubs, view.format, n, pause); sets.current.set(n, made); made.catch(() => sets.current.delete(n)); } return made; };
  // The ground is made ahead of time, so an appeal never waits for it.
  useEffect(() => { if (scenes && view.phase !== "COMPLETE") set(innings).catch(() => undefined); }, [scenes, innings, view.phase]);

  useEffect(() => {
    if (!appeal || !key || now?.key === key) return;
    const mine = appeal.teamId === clubs[0].teamId, at = clubs.findIndex((c) => c.teamId === view.innings[innings]!.battingTeamId);
    // The first review of a match is told at full length and the rest are shorter. The match's own public log says which this is.
    const short = view.reviews!.log.some(reviewMade);
    const review = scenes ? set(innings).then((s) => makeReview({ ...appeal, striker: { ...appeal.striker, role: "" }, bowler: { ...appeal.bowler, role: "" }, keeper: { ...appeal.keeper, role: "" }, captain: { ...appeal.captain, role: "" }, bat: s.sides[at]!, field: s.sides[1 - at]!, hour: s.hour, matchId: record.matchId, umpires: umpiresOf(record.matchId) }, s.arena, short)) : null;
    setAnswer(null); setNow({ appeal, key, mine, review });
  }, [appeal, key]);
  useEffect(() => { if (decided && now && answer?.key !== now.key) setAnswer({ appeal: now.appeal, key: now.key, decided }); }, [decided, now]);
  const plain = now !== null && !now.review && !now.mine, mineNow = answer?.key === now?.key ? answer : null;
  // With scenes off, somebody else's review is told at once in words.
  useEffect(() => { if (plain && mineNow) { onTold(); onWait(false); setNow(null); } }, [plain, mineNow]);
  const done = () => {
    onWait(false); setNow(null);
    // The keyboard goes to the next ball, or to the section itself, never to a choice that a stray key could make.
    setTimeout(() => { const box = document.querySelector<HTMLElement>('[data-testid="rain-controls"]'), ball = box?.querySelector<HTMLElement>("[data-next-ball]:enabled"); (ball ?? box ?? document.querySelector<HTMLElement>("#rain-title"))?.focus({ preventScroll: true }); }, 0);
  };
  const d = answer?.decided, seen = !now && d && (d.outcome === "OVERTURNED" || d.outcome === "STRUCK_DOWN" || d.outcome === "UMPIRES_CALL") && record.commands.slice(Number(answer.key)).every((c) => c.kind !== "BOWL") ? { ...d, outcome: d.outcome } : null;
  return (
    <>
      {now && !plain && <ReviewShow key={now.key} appeal={now.appeal} mine={now.mine} decided={mineNow?.decided ?? null} review={now.review} reduced={asked || system} choose={choose} onWait={onWait} onTold={onTold} onDone={done} onFail={() => setNow({ ...now, review: null })} />}
      {seen && !scenes && (
        <div role="status" data-testid="review-lines">
          <ul>{checks(answer!.appeal.kind, seen).map((line) => <li key={line}>{line}</li>)}</ul>
          <p><strong>{speech(seen)} {given(seen.out)}.</strong> {seen.outcome === "UMPIRES_CALL" ? `${KEPT} ` : ""}{reviewsLeft(seen.left)}</p>
        </div>
      )}
      <p className="review-settings"><ScenesSelect /> <ReviewTimeSelect /></p>
    </>
  );
}
