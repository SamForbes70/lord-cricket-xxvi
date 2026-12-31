/**
 * How the yarns are used (docs/pavilion/step13/COMMENTARY_VARIETY.md): running gags go on from match to match, a story that
 * leans on another waits for it, one subject a match, and nothing said that is only true some of the time when it is not.
 * What the matches were like is read here straight from their recorded events.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { DeliveryRecorded, Format } from "@lcxxvi/contracts";
import { lineKey, projectLivelyCommentary, SPOKEN_POOL, type ColourExchange } from "@lcxxvi/projections/colour";
import { contextFor, feedFor, playMatch, type PlayedMatch } from "../helpers/lively-matches.js";
import { ONLY_AFTER, SOON_AFTER, sameSubject } from "../../packages/projections/src/colour/yarn-links.js";

const PLAN: [Format, number][] = [["T20", 24], ["ODI", 5], ["RED_BALL", 2]];
interface Run { format: Format; match: PlayedMatch; feed: ReturnType<typeof feedFor>; talk: ColourExchange[]; before: ReadonlyMap<string, number> }
const runs: Run[] = [];
const topicOf = new Map(Object.values(SPOKEN_POOL).flat().map(({ id, topic }) => [id, topic]));
const topics = new Set([...topicOf.values()].filter((topic) => topic !== undefined));
const keysOn = (topic: string) => Object.values(SPOKEN_POOL).flat().filter((x) => x.topic === topic).map(({ line }) => lineKey(line));
const topicsOf = (talk: readonly ColourExchange[]) => talk.map((x) => topicOf.get(x.lineId)).filter((topic) => topic !== undefined);
const OLD_LONG = ["choir", "book", "auntie"].map((name) => `saga.${name}`);
const LONG = [...Object.keys(SPOKEN_POOL).filter((kind) => kind.startsWith("yarn.saga.")), ...OLD_LONG];
const chapterOf = (x: ColourExchange) => SPOKEN_POOL[x.kind]!.findIndex(({ id }) => id === x.lineId);

beforeAll(async () => {
  // One listener, voices on, who hears the matches of each format one after another.
  for (const [format, count] of PLAN) {
    const heard = new Map<string, number>();
    for (let i = 0; i < count; i += 1) {
      await new Promise((next) => setImmediate(next));
      const match = playMatch(format, i), feed = feedFor(match), before = new Map(heard);
      const talk = [...projectLivelyCommentary(feed, { ...contextFor(match), spoken: true, heard: before }).values()];
      runs.push({ format, match, feed, talk, before });
      for (const x of talk) heard.set(x.lineKey, i + 1);
    }
  }
}, 600_000);

describe("running gags", () => {
  it("tell one chapter a match at most, and the chapters in order over the matches", () => {
    for (const [format] of PLAN) {
      const at = new Map<string, number>();
      let most = 0;
      for (const { talk } of runs.filter((r) => r.format === format)) {
        const gags = talk.filter((x) => LONG.includes(x.kind));
        expect(new Set(gags.map(({ kind }) => kind)).size).toBe(gags.length);
        for (const x of gags) {
          const length = SPOKEN_POOL[x.kind]!.length;
          expect(chapterOf(x), x.lineId).toBe(((at.get(x.kind) ?? -1) + 1) % length);
          at.set(x.kind, chapterOf(x));
        }
        most = Math.max(most, [...at].filter(([kind, chapter]) => chapter < SPOKEN_POOL[kind]!.length - 1).length);
      }
      expect(most, "gags part way through at a time").toBeLessThanOrEqual(6);
      if (format === "T20") expect([...at.values()].some((chapter) => chapter >= 3)).toBe(true);
    }
  });

  it("tell only a first chapter to a listener with no memory", () => {
    for (const { match, feed } of runs.filter((r) => r.format === "T20").slice(0, 6)) {
      const talk = [...projectLivelyCommentary(feed, contextFor(match)).values()];
      for (const x of talk.filter(({ kind }) => LONG.includes(kind))) expect(chapterOf(x)).toBe(0);
      for (const topic of topicsOf(talk)) expect(ONLY_AFTER[topic], topic).toBeUndefined();
    }
  });
});

describe("stories that belong together", () => {
  it("names only topics that exist", () => {
    for (const [later, first] of Object.entries(ONLY_AFTER)) for (const topic of [later, ...first]) expect(topics, topic).toContain(topic);
    for (const [later, first] of Object.entries(SOON_AFTER)) {
      expect(topics, later).toContain(later);
      expect([...topics].some((topic) => topic.startsWith(first)), first).toBe(true);
    }
  });

  it("never gives the second half before the first", () => {
    let followed = 0;
    for (const { talk, before } of runs) {
      const said: string[] = [];
      for (const topic of topicsOf(talk)) {
        for (const first of ONLY_AFTER[topic] ?? []) {
          followed += 1;
          expect(before.has(keysOn(first)[0]!), `${topic} before ${first}`).toBe(true);
        }
        if (SOON_AFTER[topic]) expect(said.some((t) => t.startsWith(SOON_AFTER[topic]!)), topic).toBe(true);
        said.push(topic);
      }
    }
    expect(followed).toBeGreaterThan(0);
  });

  it("keeps to one story on a subject in a match, but for a quick second half", () => {
    for (const { talk } of runs) {
      const said = topicsOf(talk).filter((topic) => !SOON_AFTER[topic]);
      for (const [i, a] of said.entries()) for (const b of said.slice(i + 1)) expect(sameSubject(a, b), `${a} and ${b}`).toBe(false);
    }
  });

  it("does not follow a true story with a true story, or one riddle of the laws with another", () => {
    const sort = (kind: string) => kind.startsWith("yarn.true.") ? "true" : kind === "yarn.laws" ? "laws" : kind;
    for (const { talk } of runs) {
      const chat = talk.map((x) => sort(x.kind)).filter((kind) => /^(?:tale|joke|wise|slip|banter|horrie|saga\..*|yarn\.(?!if\.).*|true|laws)$/.test(kind));
      for (const [i, kind] of chat.entries()) if (kind === "true" || kind === "laws") expect(chat[i + 1], kind).not.toBe(kind);
    }
  });

  it("lets the groundsman talk only once he has been introduced, and never says a topic aloud", () => {
    const intro = lineKey(SPOKEN_POOL.horrie![0]!.line);
    for (const { talk, before } of runs) {
      let met = before.has(intro);
      for (const x of talk) {
        met ||= x.lineKey === intro;
        if (x.kind.startsWith("yarn.") && x.speeches.some((s) => s.speaker === "HORRIE")) expect(met, x.lineId).toBe(true);
        for (const { text } of x.speeches) expect(text).not.toMatch(/#|\b[a-z]+(?:-[a-z]+)* [DBH]:/);
      }
    }
  });
});

describe("yarns that are true only some of the time", () => {
  it("are said only then", () => {
    const seen = new Set<string>();
    for (const { format, match, feed, talk } of runs) {
      const bySequence = new Map(match.events.map((event, at) => [event.sequence, at]));
      for (const x of talk.filter(({ kind }) => kind.startsWith("yarn.if."))) {
        seen.add(x.kind);
        const at = bySequence.get(x.sequence)!;
        expect(at, x.lineId).toBeDefined();
        const past = match.events.slice(0, at + 1), balls = past.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as unknown as { event: DeliveryRecorded }).event);
        const runsOff = (b: DeliveryRecorded) => b.batRuns + Object.values(b.extras).reduce((n, extra) => n + extra, 0);
        const type = match.events[at]!.type, ended = past.filter((e) => e.type === "INNINGS_COMPLETED").length;
        const where = `${format} ${x.lineId} at ${type}`;
        if (x.kind === "yarn.if.redball") expect(format, where).toBe("RED_BALL");
        if (x.kind === "yarn.if.limited") expect(format, where).not.toBe("RED_BALL");
        if (x.kind === "yarn.if.wicket") {
          expect(type, where).toBe("BATTER_SELECTED");
          expect(balls.at(-1)!.dismissal, where).toBeTruthy();
        }
        if (x.kind === "yarn.if.quiet") expect(balls.slice(-6).every((b) => runsOff(b) === 0 && !b.dismissal), where).toBe(true);
        if (x.kind === "yarn.if.early") {
          expect(ended, where).toBe(0);
          expect(balls.length, where).toBeLessThanOrEqual(20);
          if (topicOf.get(x.lineId) === "early-hope") {
            expect(balls.every((b) => b.legalBall && !b.dismissal), where).toBe(true);
            const said = feed.filter((entry) => entry.sequence <= x.sequence).map((entry) => entry.text).join(" ");
            expect(said, where).not.toMatch(/dropped|put down|goes down|misfield|fumbled/i);
          }
        }
        const next = match.events.slice(at + 1).find((e) => e.type === "DELIVERY_RECORDED" || e.type === "INNINGS_COMPLETED")?.type;
        if (x.kind === "yarn.if.break") {
          expect(next, where).toBe("INNINGS_COMPLETED");
          expect(ended, where).toBe(0);
          expect(match.events.slice(at + 1).some((e) => e.type === "DELIVERY_RECORDED"), where).toBe(true);
        }
      }
    }
    // The last entry of a match holds the result, so there is nowhere to say what is only true after it.
    expect(Object.keys(SPOKEN_POOL)).not.toContain("yarn.if.over");
    for (const kind of Object.keys(SPOKEN_POOL).filter((k) => k.startsWith("yarn.if."))) expect(seen, kind).toContain(kind);
  });
});
