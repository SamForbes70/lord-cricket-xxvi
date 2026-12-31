/**
 * How the yarn pools (pool-yarns-*.ts) are written, and what each section may be used for. They are not wired in here.
 *
 * One exchange per line, as in the other pools, with a topic in front: "#burnt-toast D: ... | B: ...". The topic is for
 * whoever chooses the lines, so that two on one subject can be kept apart. It is never shown or spoken: read a pool with
 * yarnLines(), which takes it off. A true story's topic is also its row in docs/pavilion/step13/COMMENTARY_STORIES.md.
 *
 * No line has a slot, a figure or a name from the match, so all of them can be recorded.
 */
export interface YarnLine {
  readonly topic: string;
  /** The exchange in the form renderColourLine() takes. */
  readonly line: string;
}

const TOPIC = /^#([a-z0-9-]+) (.+)$/;

/** Splits one section into its exchanges. Throws on a line with no topic, so that a topic can never be read out. */
export function yarnLines(section: string): readonly YarnLine[] {
  return section.trim().split("\n").map((raw) => {
    const found = TOPIC.exec(raw);
    if (!found) throw new Error(`A yarn needs a topic: ${raw}`);
    return { topic: found[1]!, line: found[2]! };
  });
}

/**
 * Sections that are true only some of the time, and when. Every other section may be used in any quiet moment of any
 * match. A saga (YARN_SAGAS) is a running gag: its chapters go in order, one at a time, well apart.
 */
export const YARN_CONDITIONS: Readonly<Record<string, string>> = {
  "yarn.if.redball": "The match is a red-ball match of more than one day.",
  "yarn.if.limited": "The match has limited overs (T20 or ODI).",
  "yarn.if.wicket": "A wicket has just fallen, by any means, and the innings goes on.",
  "yarn.if.quiet": "Several balls in a row have gone by without a run.",
  "yarn.if.break": "One innings has ended and another is still to start.",
  "yarn.if.early": "The first innings of the match has only just begun.",
  "yarn.if.over": "The match is finished. Says nothing about who won.",
};
