/**
 * The jokes for adults (owner request 23, docs/pavilion/step13/ADULT_TUNING.md): what they may say and about whom, how often
 * they come, and that they change nothing but words.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Format } from "@lcxxvi/contracts";
import {
  ADULT_GAP, ADULT_POOL, COLOUR_POOL, SPOKEN_POOL, adultLine, continueLivelyCommentary, lineKey, projectLivelyCommentary, renderColourLine, voiceKey, type ColourExchange, type LivelyCommentary,
} from "@lcxxvi/projections/colour";
import { GOSSIP, dayNumber, gossipFor } from "../../apps/web/src/career/clubhouse-gossip.js";
import { sameJokes } from "../../packages/projections/src/colour/variety.js";
import { ADULT_SWAPS, ADULT_UNTOLD } from "../../packages/projections/src/colour/pool-adult.js";
import { contextFor, feedFor, playMatch, type PlayedMatch } from "../helpers/lively-matches.js";

const lines = Object.values(ADULT_POOL).flat().map(({ line }) => line);
const older = [...new Set([...Object.values(COLOUR_POOL).flat(), ...Object.values(SPOKEN_POOL).flat().map(({ line }) => line)])];
const swapped = ADULT_SWAPS.map(([, newer]) => newer);
const everything = [...lines, ...swapped, ...GOSSIP];

describe("what the jokes for adults say", () => {
  it("are sixty exchanges, each well formed and ready to be recorded", () => {
    expect(lines.length).toBe(60);
    expect(new Set(lines).size).toBe(60);
    for (const line of lines) {
      const parts = line.split(" | ");
      expect(parts.length, line).toBeLessThanOrEqual(5);
      for (const part of parts) expect(part, line).toMatch(/^[DBH]: [A-Z].*[.!?]$/);
      for (let at = 1; at < parts.length; at += 1) expect(parts[at]![0], line).not.toBe(parts[at - 1]![0]);
      expect(line.length, line).toBeLessThanOrEqual(420);
      // No slot, so no player, side or figure from a match can be in one; no dash used as punctuation, no odd characters.
      expect(line).toMatch(/^[A-Za-z .,:;!?'|-]+$/);
      expect(line).not.toMatch(/ - |--|\.\./);
    }
  });

  it("swear as far as the owner agreed and no further", () => {
    const allowed = /^(?:bloody|bugger|bastards?|shit|arse|pissed|piss|bollocks)$/i;
    const strong = /\b(?:\w*f[u*]ck\w*|cunt\w*|twat\w*|wank\w*|tosser\w*|prick\w*|cocks?(?:sucker\w*)?|dick\w*|slut\w*|whore\w*|slag\w*|bitch\w*|tits?|penis|vagina|bugger\w*|bastard\w*|\w*shit\w*|arse\w*|piss\w*|bollock\w*|bloody)\b/gi;
    for (const line of everything) for (const word of line.match(strong) ?? []) expect(word, line).toMatch(allowed);
    // Agreed in this one expression and nowhere else.
    for (const line of everything) expect(line.replace(/\bBloody hell\b/g, "")).not.toMatch(/\bhell\b/i);
    expect(everything.some((line) => /\bbollocks\b/.test(line))).toBe(true);
  });

  it("have no child in them, describe no sex, and are hateful about nobody", () => {
    const child = /\b(?:child\w*|kids?|bab(?:y|ies)|boys?|girls?|lads?|lass(?:es)?|teen\w*|juniors?|schools?|schoolboy\w*|pupils?|youths?|young\w*|sons?|daughters?|niece\w*|nephew\w*|grand(?:child|son|daughter)\w*|underage|under-\w+|little one|colts?|apprentice\w*)\b/i;
    const sex = /\b(?:sex\w*|naked|nude\w*|breast\w*|boob\w*|orgasm\w*|erect\w*|horny|randy|shag\w*|bonk\w*|stripper\w*|porn\w*|rape\w*|grope\w*|molest\w*)\b/i;
    const hate = /\b(?:god|jesus|christ\w*|allah|muslim\w*|jew\w*|hindu\w*|sikh\w*|priest\w*|vicar\w*|nuns?|aborig\w*|foreign\w*|immigrant\w*|poms?|pommie\w*|yank\w*|indian\w*|english\w*|pakistan\w*|african\w*|asian\w*|irish|scottish|welsh|french\w*|german\w*|gay\w*|lesbian\w*|trans|queer\w*|poof\w*|sissy|spinster\w*|retard\w*|spaz\w*|cripple\w*|lame|blind|deaf|dumb|mad|insane|fat|obese|skinny|tubby|suicid\w*|murder\w*|cancer\w*|terror\w*|killed|dead|died)\b/i;
    for (const line of everything) for (const off of [child, sex, hate]) expect(line).not.toMatch(off);
  });

  it("name nobody but the three in the box: no player, real person or club of the game", () => {
    const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8")) as { players: { name: string }[]; teams: { name: string }[] };
    const names = new Set([...world.players, ...world.teams].flatMap(({ name }) => name.split(/\s+/)));
    // A capital anywhere but at the start of a sentence or after a comma's quotation is a name, or one of these.
    const plain = new Set(["I", "Dot", "Barney", "Horrie", "Hathersedge", "February", "March", "November", "Tuesday", "Sunday", "Friday", "Dog", "Duck"]);
    for (const line of everything) {
      const said = line.replace(/(?:^| \| )[DBH]: /g, ". ").replace(/^/, ". ");
      for (const [, word] of said.matchAll(/(?<![.!?] )(?<=[ ,'])([A-Z][A-Za-z]*)/g)) expect([...plain], `${word}: ${line}`).toContain(word);
      for (const word of line.match(/\b[A-Z][a-z]+\b/g) ?? []) if (!plain.has(word) && names.has(word)) expect(said, `${word}: ${line}`).toMatch(new RegExp(`[.!?] ${word}\\b`));
    }
  });

  it("have no dashes and are spelt the Australian way", () => {
    for (const line of everything) {
      expect(line).toMatch(/^[\x20-\x7e]+$/);
      expect(line).not.toMatch(/\b(?:(?:color|favor|honor(?!e)|humor|neighbor|center|gray|realize|apologize|organize|recognize|jewelry|defense)\w*|moms?)\b/i);
    }
  });

  it("repeat no joke, by the rule the other lines are held to", () => {
    const alike = sameJokes([...older, ...lines]);
    const found = lines.flatMap((line) => (alike.get(line) ?? []).map((other) => `${line}\n  = ${other}`));
    expect(found).toEqual([]);
  });
});

const PLAN: [Format, number][] = [["T20", 12], ["ODI", 3], ["RED_BALL", 2]];
interface Run { format: Format; match: PlayedMatch; feed: ReturnType<typeof feedFor>; on: ColourExchange[]; off: ColourExchange[] }
const runs: Run[] = [];
const isAdult = (x: ColourExchange) => x.kind.startsWith("adult.");
beforeAll(async () => {
  for (const [format, count] of PLAN) for (let i = 0; i < count; i += 1) {
    await new Promise((next) => setImmediate(next));
    const match = playMatch(format, i), feed = feedFor(match), context = contextFor(match);
    runs.push({ format, match, feed, on: [...projectLivelyCommentary(feed, { ...context, adult: true }).values()], off: [...projectLivelyCommentary(feed, context).values()] });
  }
}, 600_000);

describe("how the jokes for adults are used", () => {
  it("come now and then: never two within five overs, and no joke twice in a match", () => {
    for (const { format, feed, on } of runs) {
      const ballAt = new Map<number, number>();
      let balls = 0;
      for (const entry of feed) ballAt.set(entry.sequence, entry.eventType === "DELIVERY_RECORDED" ? (balls += 1) : balls);
      const told = on.filter(isAdult), at = told.map((x) => ballAt.get(x.sequence)!);
      expect(ADULT_GAP[format]).toBeGreaterThanOrEqual(30);
      for (let i = 1; i < at.length; i += 1) expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(ADULT_GAP[format]);
      expect(told.length).toBeLessThanOrEqual(Math.ceil(balls / 30));
      expect(new Set(told.map((x) => x.lineId)).size).toBe(told.length);
    }
    const all = runs.flatMap(({ on }) => on.filter(isAdult));
    expect(all.length).toBeGreaterThan(runs.length * 2);
    console.info(PLAN.map(([format]) => `${format}: ${runs.filter((r) => r.format === format).map(({ on }) => on.filter(isAdult).length).join(", ")}`).join("; "));
  });

  it("stay out of a close finish", () => {
    for (const { on, feed } of runs) for (const x of on.filter(isAdult)) {
      const upTo = feed.filter((e) => e.sequence <= x.sequence), slot = (name: string) => upTo.map((e) => e.factSlots.find((f) => f.slot === name)?.value).filter((v) => v !== undefined).at(-1);
      const target = slot("targetToWin"), [runsMade, wickets] = (slot("teamRuns") ?? "0/0").split("/").map(Number);
      if (target === undefined) continue;
      expect(Number(target) - runsMade!, x.lineId).toBeGreaterThan(30);
      expect(wickets, x.lineId).toBeLessThan(8);
    }
  });

  it("are on the quiet balls only, and say what the pool says", () => {
    for (const { on } of runs) for (const x of on.filter(isAdult)) {
      expect(x.weight).toBe("CHAT");
      expect(x.facts).toEqual({});
      const line = Object.values(ADULT_POOL).flat().find(({ id }) => id === x.lineId)!.line;
      expect(x.lineKey).toBe(lineKey(line));
      expect(x.speeches).toEqual(renderColourLine(line, {}));
    }
  });

  it("are gone when switched off, which leaves the commentary as it was before there were any", () => {
    for (const { off } of runs) expect(off.some(isAdult)).toBe(false);
    // The words of one match of each kind, switched off, as the code before this request said them.
    const words = PLAN.map(([format]) => createHash("sha256").update(JSON.stringify(runs.find((r) => r.format === format)!.off)).digest("hex").slice(0, 16));
    expect(words).toEqual(BEFORE);
  });

  it("choose others for a listener who has heard some", () => {
    const { match, feed, on } = runs[0]!, heard = new Map(on.filter(isAdult).map((x) => [x.lineKey, 1]));
    const again = [...projectLivelyCommentary(feed, { ...contextFor(match), adult: true, heard }).values()].filter(isAdult);
    expect(again.length).toBeGreaterThan(0);
    for (const x of again) expect(heard.has(x.lineKey)).toBe(false);
  });

  it("are recorded, and so are the older lines said another way, in the older words and the newer", () => {
    const clips = JSON.parse(readFileSync("apps/web/src/voices/index.json", "utf8")) as Record<string, unknown>;
    const silent = (line: string) => renderColourLine(line, {}).filter((speech) => clips[voiceKey(speech)] === undefined);
    for (const line of lines) expect(silent(line), line).toEqual([]);
    const changed = Object.values(SPOKEN_POOL).flat().map(({ line }) => line).filter((line) => adultLine(line) !== line);
    for (const line of changed) expect([...silent(line), ...silent(adultLine(line))], line).toEqual([]);
    // So with the voices on they are heard.
    const { match, feed } = runs[0]!;
    const told = [...projectLivelyCommentary(feed, { ...contextFor(match), adult: true, spoken: true }).values()].filter(isAdult);
    expect(told.length).toBeGreaterThan(0);
    for (const { speeches } of told) for (const speech of speeches) expect(clips[voiceKey(speech)], speech.text).toBeDefined();
  });
});

describe("the older lines said another way", () => {
  const spoken = Object.values(SPOKEN_POOL).flat();

  it("are five, each found in one line, and the two untold yarns are there to be left out", () => {
    expect(ADULT_SWAPS.length).toBe(5);
    for (const [older, newer] of ADULT_SWAPS) {
      const found = spoken.filter(({ line }) => line.includes(older));
      expect(found.length, older).toBe(1);
      const said = adultLine(found[0]!.line);
      expect(said).toBe(found[0]!.line.replace(older, newer));
      expect(said).not.toContain(older);
      for (const part of said.split(" | ")) expect(part).toMatch(/^[DBH]: [A-Z].*[.!?]$/);
      // No slot and no word for anybody on the ground.
      expect(newer).toMatch(/^[A-Za-z .,:!'|]+$/);
      expect(newer.replace("a bloke who's heard his wife's car", "")).not.toMatch(/\b(?:you|your|he|she|his|her|him|they|them|batters?|bowlers?|keeper|fielders?|captain|players?|umpires?)\b/i);
    }
    expect(spoken.filter(({ line }) => adultLine(line) !== line).length).toBe(5);
    for (const topic of ADULT_UNTOLD) expect(spoken.filter((x) => x.topic === topic).length, topic).toBe(1);
  });

  it("are said the new way with the switch on and the old way with it off, and two yarns are told only with it off", () => {
    const targets = spoken.filter(({ line, topic }) => adultLine(line) !== line || ADULT_UNTOLD.includes(topic ?? ""));
    expect(targets.length).toBe(7);
    const t20s = runs.filter(({ format }) => format === "T20");
    const seen = { on: new Set<string>(), off: new Set<string>() };
    for (const { id, line, topic } of targets) {
      // A listener who has heard everything else is told this one as soon as it fits.
      const heard = new Map(older.filter((other) => other !== line).map((other) => [lineKey(other), 1]));
      for (const { match, feed } of t20s) for (const adult of [true, false]) {
        const x = [...projectLivelyCommentary(feed, { ...contextFor(match), heard, adult }).values()].find(({ lineId }) => lineId === id);
        if (!x) continue;
        seen[adult ? "on" : "off"].add(id);
        expect(x.speeches).toEqual(renderColourLine(adult ? adultLine(line) : line, {}));
        expect(x.lineKey).toBe(lineKey(line));
        if (adult) expect(ADULT_UNTOLD).not.toContain(topic);
      }
    }
    expect([...seen.off].sort()).toEqual(targets.map(({ id }) => id).sort());
    expect([...seen.on].sort()).toEqual(targets.filter(({ topic }) => !ADULT_UNTOLD.includes(topic ?? "")).map(({ id }) => id).sort());
  }, 600_000);

  it("are not counted as at hand when recordings cannot be fetched: those at hand are of the older words", () => {
    const { match, feed } = runs[0]!, atHand = { lines: new Set(spoken.map(({ line }) => lineKey(line))), turns: [feed[0]!.sequence] };
    const on = [...projectLivelyCommentary(feed, { ...contextFor(match), adult: true, spoken: true, atHand }).values()];
    expect(on.some(isAdult)).toBe(false);
  });
});

describe("the jokes change nothing but words", () => {
  it("leave the match, its events and its feed as they were, and come out the same every time", () => {
    const { match, feed, on } = runs[0]!, before = JSON.stringify([match.events, match.result, feed]);
    expect([...projectLivelyCommentary(feed, { ...contextFor(match), adult: true }).values()]).toEqual(on);
    expect(JSON.stringify([match.events, match.result, feed])).toBe(before);
    const again = playMatch("T20", 0);
    expect(again.events).toEqual(match.events);
    expect(again.result).toEqual(match.result);
  });

  it("read the same a ball at a time, and start again when the switch is moved", () => {
    const { match, feed, on, off } = runs[0]!, context = contextFor(match);
    let lively: LivelyCommentary | null = null;
    for (let n = 1; n <= feed.length; n += 1) lively = continueLivelyCommentary(lively, feed.slice(0, n), { ...context, adult: true });
    expect([...lively!.exchanges.values()]).toEqual(on);
    expect([...continueLivelyCommentary(lively, feed, context).exchanges.values()]).toEqual(off);
  });

  it("use no random number, no clock and nothing that is saved", () => {
    for (const file of ["packages/projections/src/colour/pool-adult.ts", "packages/projections/src/colour/projector.ts", "apps/web/src/career/ClubhouseGossip.tsx", "apps/web/src/career/clubhouse-gossip.ts"])
      expect(readFileSync(file, "utf8"), file).not.toMatch(/Math\.random|Date\.now|new Date\(|performance\.now|getRandomValues|indexedDB/);
  });
});

describe("gossip in the clubhouse", () => {
  it("is a different line each round of a season and each match day, the same one each time it is read", () => {
    const season = Array.from({ length: 14 }, (_, round) => gossipFor(14 + round + 1));
    expect(new Set(season).size).toBe(14);
    for (const days of [1, 2, 3, 4, 7, 14]) expect(new Set(Array.from({ length: GOSSIP.length }, (_, n) => gossipFor(dayNumber("2027-05-14") + n * days))).size).toBe(GOSSIP.length);
    expect(gossipFor(dayNumber("not a date"))).toBe(GOSSIP[0]);
    expect(new Set(GOSSIP).size).toBe(GOSSIP.length);
  });
  it("is about nobody who plays", () => {
    for (const line of GOSSIP) expect(line).not.toMatch(/\b(?:players?|batters?|bowlers?|keeper|captain|squad|team-?mate\w*|twelfth)\b/i);
  });
});

const BEFORE = ["74e7c3c21b9bdbea", "5fda2d741314227b", "a0354bab37f75459"];
