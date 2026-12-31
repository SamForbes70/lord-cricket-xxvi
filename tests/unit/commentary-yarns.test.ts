/**
 * The yarn pools (packages/projections/src/colour/pool-yarns-*.ts): how they are written, what they keep off, and that no
 * exchange repeats another, here or in the older pools. They are read from their own files because nothing uses them yet.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLOUR_POOL, SPOKEN_POOL } from "@lcxxvi/projections/colour";
import { YARN_CONDITIONS, yarnLines } from "../../packages/projections/src/colour/pool-yarns-format.js";

const FOLDER = new URL("../../packages/projections/src/colour/", import.meta.url);
const files = readdirSync(FOLDER).filter((name) => /^pool-yarns-.*\.ts$/.test(name) && name !== "pool-yarns-format.ts").sort();
const sections: Record<string, string> = {};
for (const name of files) {
  const pools = Object.values(await import(new URL(name, FOLDER).href) as Record<string, Record<string, string>>);
  for (const pool of pools) for (const [section, text] of Object.entries(pool)) {
    if (sections[section]) throw new Error(`${section} is in two files`);
    sections[section] = text;
  }
}
const yarns = Object.entries(sections).flatMap(([section, text]) => yarnLines(text).map((yarn) => ({ section, ...yarn })));
const sagas = Object.keys(sections).filter((section) => section.startsWith("yarn.saga."));
const old = [...new Set([...Object.values(COLOUR_POOL).flat(), ...Object.values(SPOKEN_POOL).flat().map(({ line }) => line)])].filter((line) => !yarns.some((yarn) => yarn.line === line));

const words = (line: string): string[] => line.replace(/(?:^| \| )[DBH]: /g, " ").toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean);
/** Every run of `size` words in a line, not crossing from one speech to the next. */
const runs = (line: string, size: number): Set<string> => new Set(line.split(" | ").flatMap((part) => {
  const said = words(part);
  return said.slice(size - 1).map((_, at) => said.slice(at, at + size).join(" "));
}));

describe("how a yarn is written", () => {
  it("has a topic, then two to five speeches or one, each a whole sentence", () => {
    expect(yarns.length).toBeGreaterThan(0);
    for (const { line } of yarns) {
      const parts = line.split(" | ");
      expect(parts.length, line).toBeLessThanOrEqual(5);
      for (const part of parts) expect(part, line).toMatch(/^[DBH]: [A-Z].*[.!?]$/);
      for (let at = 1; at < parts.length; at += 1) expect(parts[at]![0], line).not.toBe(parts[at - 1]![0]);
      expect(line.length, line).toBeLessThanOrEqual(420);
    }
  });

  it("can be read aloud: no figures, slots, symbols, dashes or short forms", () => {
    for (const { line } of yarns) {
      expect(line).toMatch(/^[A-Za-z .,:;!?'|-]+$/);
      expect(line).not.toMatch(/ - |--|\.\.|\b(?:Mrs|Mr|Dr|St|lbw|TV|ODI|OK|etc|vs|MCC|[A-Z]{3,})\b/);
    }
  });

  it("is spelt the Australian way", () => {
    for (const { line } of yarns) expect(line).not.toMatch(/\b(?:(?:color|favor|honor|humor|neighbor|center|gray|realize|apologize|organize|recognize|jewelry|defense)\w*|moms?)\b/i);
  });

  it("keeps off the subjects it must keep off", () => {
    // The same list as the older pools (lively-commentary.test.ts), and the subjects this brief added.
    const off = /\b(?:damn\w*|bloody|bugger\w*|hell|crap\w*|arse\w*|ass|bastard\w*|shit\w*|fuck\w*|piss\w*|sod|sodding|bollocks|wank\w*|tosser|twat|slut\w*|whore\w*|poof\w*|sex\w*|nude\w*|naked|breast\w*|boob\w*|bum|willy|penis|erect\w*|orgasm\w*|randy|horny|shag\w*|stripper\w*|god|jesus|christ\w*|allah|muslim\w*|jew\w*|hindu\w*|sikh\w*|pope|priest\w*|vicar\w*|church\w*|pray\w*|heaven|saint\w*|native\w*|aborig\w*|foreign\w*|immigrant\w*|poms?|pommie\w*|kiwi\w*|yank\w*|indian\w*|english\w*|pakistan\w*|african\w*|asian\w*|irish|scottish|welsh|french\w*|german\w*|gay\w*|lesbian\w*|trans|queer\w*|girly|sissy|ladylike|spinster\w*|retard\w*|spaz\w*|cripple\w*|lame|blind|deaf|dumb|mad|insane|psycho\w*|fat|fatty|obese|skinny|chubby|tubby|lard\w*|suicid\w*|murder(?:ed|er|ers)|kill\w*|cancer\w*|bomb\w*|terror\w*|war|funeral\w*|died|dead(?! (?:pan|bat))|earthquake\w*|massacre\w*|slaughter\w*|drown\w*|betting|bookies?|bookmaker\w*|drugs?|drunk\w*|marvellous|corridor of uncertainty|ball of the century|remember the name|tracer bullet|oh,? i say|dear old thing|leg over|stick of rhubarb|absolute scenes|say good ?night)\b/i;
    for (const { line } of yarns) expect(line).not.toMatch(off);
  });

  it("says nothing about the match being played unless its section makes it true", () => {
    const now = /\b(?:that (?:wicket|catch|shot|over|boundary|dismissal)|this (?:batter|bowler|over|pitch|crowd|wicket|match|session|partnership|morning|afternoon|evening)|(?:nice|big|good) crowd in|out there today|this afternoon's|tonight)\b/i;
    for (const { section, line } of yarns) if (!section.startsWith("yarn.if.")) expect(line).not.toMatch(now);
    for (const section of Object.keys(sections).filter((name) => name.startsWith("yarn.if."))) expect(YARN_CONDITIONS[section], section).toBeTruthy();
    for (const section of Object.keys(YARN_CONDITIONS)) expect(Object.keys(sections)).toContain(section);
  });
});

describe("nothing is said twice", () => {
  it("has no two exchanges, and no two speeches of any length, the same", () => {
    expect(new Set(yarns.map(({ line }) => line)).size).toBe(yarns.length);
    const said = new Map<string, string>();
    for (const line of [...old, ...yarns.map((yarn) => yarn.line)]) for (const part of new Set(line.split(" | ").map((x) => x.slice(3)))) {
      if (words(part).length < 5) continue;
      if (yarns.some((yarn) => yarn.line === line)) expect(said.get(part.toLowerCase()), part).toBeUndefined();
      said.set(part.toLowerCase(), line);
    }
  });

  it("shares no long run of words with another exchange, new or old", () => {
    const seen = new Map<string, string>();
    for (const line of old) for (const run of runs(line, 7)) seen.set(run, line);
    const shared: string[] = [];
    for (const { line } of yarns) {
      const mine = runs(line, 7);
      for (const run of mine) if (seen.has(run)) shared.push(`"${run}"\n  ${seen.get(run)}\n  ${line}`);
      for (const run of mine) seen.set(run, line);
    }
    expect(shared).toEqual([]);
  });

  it("tells no joke again in slightly different words", () => {
    const common = new Set("a an and the of to in it is was i you that he she they we for on at with had have has be been are were as but not no so if my your his her their one do did does what who how when where there then than all out up down from by or me him them it's that's i'd i've i'm you've you'd they'd there's didn't don't wasn't can't couldn't never ever just very said say says barney dot horrie cricket ball bat got get know about would could into after before because only like more once every".split(" "));
    const keyed = [...old.map((line) => ({ line, mine: false })), ...yarns.map(({ line }) => ({ line, mine: true }))].map((x) => ({ ...x, set: new Set(words(x.line).filter((word) => !common.has(word))) }));
    const close: string[] = [];
    keyed.forEach((a, i) => {
      if (!a.mine || a.set.size < 8) return;
      for (const b of keyed.slice(0, i)) {
        if (b.set.size < 8) continue;
        let both = 0;
        for (const word of a.set) if (b.set.has(word)) both += 1;
        if (both / Math.min(a.set.size, b.set.size) > 0.5) close.push(`${a.line}\n  ${b.line}`);
      }
    });
    expect(close).toEqual([]);
  });
});

describe("the true stories and the sagas", () => {
  it("has a row in the record of sources for every true story, and calls every legend a tall story", () => {
    const record = readFileSync(new URL("../../docs/pavilion/step13/COMMENTARY_STORIES.md", import.meta.url), "utf8");
    for (const { section, topic, line } of yarns) {
      if (section.startsWith("yarn.true.")) expect(record, topic).toContain(`\`${topic}\``);
      if (section === "yarn.true.legend") expect(line).toMatch(/tall story/);
    }
  });

  it("has five to seven chapters in every saga, all on the saga's own topic", () => {
    for (const saga of sagas) {
      const chapters = yarnLines(sections[saga]!);
      expect(chapters.length, saga).toBeGreaterThanOrEqual(5);
      expect(chapters.length, saga).toBeLessThanOrEqual(7);
      expect(new Set(chapters.map(({ topic }) => topic)), saga).toEqual(new Set([`saga-${saga.slice("yarn.saga.".length)}`]));
    }
  });

  it("uses a topic in one place, so it can be used to keep like away from like", () => {
    const home = new Map<string, string>();
    for (const { topic, section } of yarns) {
      expect(home.get(topic) ?? section, topic).toBe(section);
      home.set(topic, section);
    }
  });
});
