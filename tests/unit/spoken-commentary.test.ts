/**
 * Spoken commentary (docs/pavilion/step13/SPOKEN_COMMENTARY.md): what is said aloud was recorded, word for word, and
 * hearing it changes only which lines the commentators choose.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Format } from "@lcxxvi/contracts";
import { SPOKEN_POOL, continueLivelyCommentary, projectLivelyCommentary, renderColourLine, voiceKey } from "@lcxxvi/projections/colour";
import { contextFor, feedFor, playMatch } from "../helpers/lively-matches.js";

const FOLDER = "apps/web/src/voices/";
const index = JSON.parse(readFileSync(`${FOLDER}index.json`, "utf8")) as Record<string, [number, number, number]>;
const lines = Object.entries(SPOKEN_POOL).flatMap(([kind, entries]) => entries.map((entry) => ({ kind, ...entry })));
const speeches = lines.flatMap(({ line }) => renderColourLine(line, {}));

describe("the recordings", () => {
  it("has one for every speech that can be recorded, and no others", () => {
    const wanted = new Map<string, string>();
    for (const speech of speeches) {
      const said = `${speech.speaker}:${speech.text}`, key = voiceKey(speech);
      expect(wanted.get(key) ?? said, "two speeches share a key").toBe(said);
      wanted.set(key, said);
    }
    expect(Object.keys(index).sort()).toEqual([...wanted.keys()].sort());
  });

  it("finds each clip whole inside its file, one straight after another", () => {
    const source = readFileSync(`${FOLDER}packs.ts`, "utf8"), listed = source.match(/voices-(?:more-)?\d+\.bin/g)!;
    expect([...listed].sort()).toEqual(readdirSync(FOLDER).filter((name) => name.endsWith(".bin")).sort());
    // Those stored with the game come first; the offline copy tells them from the rest by name (apps/web/vite.config.ts).
    const stored = Number(/STORED_PACKS = (\d+)/.exec(source)![1]);
    expect(listed).toEqual(listed.map((_, at) => (at < stored ? `voices-${at}.bin` : `voices-more-${at - stored}.bin`)));
    const bytes = listed.map((name) => readFileSync(FOLDER + name)), ends = bytes.map(() => 0);
    for (const [pack, from, length] of Object.values(index).sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      expect(from).toBe(ends[pack]);
      expect(bytes[pack]!.subarray(from, from + 4).toString("latin1")).toBe("OggS");
      ends[pack] = from + length;
    }
    expect(ends).toEqual(bytes.map(({ length }) => length));
  });
});

describe("the lines written to be heard", () => {
  it("have no name or figure to go wrong, and no dashes", () => {
    for (const { id, line } of lines) {
      expect(line, id).toMatch(/^[DBH]: \S/);
      expect(line, id).not.toMatch(/[{}\u2013\u2014]/);
      if (/\.s\d+$/.test(id)) expect(line, id).not.toMatch(/\d/);
    }
  });
});

describe.each([["T20", 6], ["ODI", 2], ["RED_BALL", 1]] as [Format, number][])("a %s match with the voices on", (format, count) => {
  it("is mostly heard, says the same thing every time, and leaves the written choice alone", () => {
    for (let i = 0; i < count; i += 1) {
      const match = playMatch(format, i), feed = feedFor(match), context = contextFor(match);
      const read = projectLivelyCommentary(feed, context), heard = projectLivelyCommentary(feed, { ...context, spoken: true });
      expect(projectLivelyCommentary(feed, { ...context, spoken: true })).toEqual(heard);
      expect(projectLivelyCommentary(feed, { ...context, spoken: false })).toEqual(read);
      const all = [...heard.values()], recorded = all.filter((x) => x.speeches.every((speech) => index[voiceKey(speech)]));
      for (const x of recorded) expect(x.facts, x.lineId).toEqual({});
      expect(recorded.length / all.length).toBeGreaterThan(0.6);
      // Switched on or off part way through, the talk starts again from the whole feed.
      const half = continueLivelyCommentary(null, feed.slice(0, 80), context);
      expect(new Map(continueLivelyCommentary(half, feed, { ...context, spoken: true }).exchanges)).toEqual(new Map(heard));
    }
  }, 60_000);
});
