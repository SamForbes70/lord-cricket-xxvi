/**
 * Which yarns belong together (pool-yarns-*.ts): what may only be told after something else, and what is on one subject.
 * Names are the topics written in front of the lines; a running gag has one topic for all its chapters.
 */

/**
 * A yarn that leans on an earlier one, and the ones it leans on. It waits until all of them have been heard in an earlier
 * match, so a listener with no memory never hears it. A gag listed here waits before its first chapter.
 */
export const ONLY_AFTER: Readonly<Record<string, readonly string[]>> = {
  "burnt-toast-again": ["burnt-toast"],
  "sun-pitch-direction": ["sun-stopped-play"],
  "snow-bowling-green": ["snow-in-june"],
  "pig-worcester": ["pig-brisbane"],
  "dog-fielding": ["dog-semi-final"],
  "calamari-swing": ["calamari"],
  "floodlit-glare": ["sun-stopped-play", "snow-in-june", "delhi-smog", "ten-ball-test", "burnt-toast"],
  "court-case-spelling": ["court-case"],
  "wide-bat-gauge": ["wide-bat"],
  "ten-day-umpires": ["ten-day-test"],
  "ten-day-chase": ["ten-day-test"],
  "paris-twelve": ["paris-olympics"],
  "eighteen-sixty-eight-days": ["eighteen-sixty-eight"],
  "smokers-switch": ["smokers"],
  "seventeen-balls-vote": ["seventeen-balls"],
  "barrie-team-book": ["barrie-team"],
  "only-first-class-match": ["eight-hundred-fifty-one"],
  "first-womens-score": ["first-womens-match"],
  "lime-tree-fell": ["lime-tree"],
  "bramble-bank-boots": ["bramble-bank"],
  "fort-and-sea": ["bramble-bank"],
  "sheffield-ice": ["ice-cricket"],
  "adelaide-changeover": ["adelaide-scoreboard"],
  "no-sixes-barney": ["no-sixes"],
  "aluminium-throw": ["aluminium-bat"],
  "synthetic-pencil": ["synthetic"],
  "timed-out-flood": ["timed-out"],
  "argue-old-days-two": ["argue-old-days"],
  "argue-luck-rebuttal": ["argue-luck"],
  "argue-robots-commentary": ["argue-robots"],
  "argue-music-batter": ["argue-music"],
  "argue-score-reply": ["argue-score-settled"],
  "blooper-mum-again": ["blooper-wrong-name"],
  "letter-knit-pattern": ["letter-knitting"],
  "letter-correction-reply": ["letter-correction"],
  "letter-quiet-reply": ["letter-quiet-word"],
  "horrie-app-win": ["horrie-apprentice"],
  "horrie-fairy-ring": ["horrie-apprentice"],
  "barney-coaching-note": ["barney-coaching"],
  "tale-cora-party": ["tale-stranded"],
  "law-dog-boundary": ["law-dog"],
  "law-hat-falls": ["law-hat-field"],
  "law-winning-hit": ["law-no-appeal", "law-twelve-a-side", "law-one-bail"],
  // Doreen, who knits, turns up in the later chapters of these two.
  "saga-jumper": ["letter-knitting"],
  "saga-marrow": ["letter-knitting"],
  // The gag ends with Norris getting a game at last, which means nothing to anybody who has not heard that he never did.
  "saga-norris": ["tale-norris"],
};

/** The second half of something that has just happened in the box: only later in the same match, and then the next chat. */
export const SOON_AFTER: Readonly<Record<string, string>> = {
  "box-wasp-outcome": "box-wasp",
  "box-ink-face": "box-pen-ink",
  "box-pigeon-out": "box-pigeon-in",
  "blooper-giggle-over": "blooper-giggle",
  "law-quiz-fail": "law-",
};

/** Topics on one subject, by how they begin. One of each at most in a match; a follow-up and what it follows count too. */
const SUBJECTS: readonly (readonly string[])[] = [
  ["burnt-toast", "floodlit-glare", "sun-", "snow-in", "snow-bowling", "delhi-smog", "ten-ball-test"],
  ["lords-", "father-time", "sparrow", "over-the-pavilion", "mouse", "lunch-dismissals"],
  ["bail-size", "heavy-bails", "law-no-bails", "law-one-bail", "flying-bail"],
  ["timed-out", "law-over-miscount", "five-ball-over", "four-ball-over", "eight-ball-over"],
  ["ice-cricket", "sheffield-ice", "antarctica"],
  ["pig-"], ["dog-", "law-dog", "letter-dog-name", "win-dog-walk"], ["horses-pitch", "horse-and-cart"], ["cow-", "bull-durham", "letter-cows"], ["black-cat", "lords-cat", "cat-name"],
  ["lime-tree", "mango-tree", "legend-tree", "law-tree"], ["bramble-bank", "fort-and-sea", "beach-pub"],
  ["letter-lighthouse", "saga-chess", "blooper-chess"], ["box-draught", "saga-clock"], ["saga-moustache", "saga-walrus", "box-ink-face", "box-pen-ink"],
  ["saga-chair", "box-chair", "five-year-plan"], ["letter-knit", "saga-jumper", "sledge-knit"], ["saga-norris", "tale-norris"],
  ["box-key", "saga-key"], ["saga-shed", "horrie-shed", "horrie-ghost"], ["box-pigeon", "argue-pigeon"], ["box-producer"], ["box-wasp"],
  ["barney-coaching", "saga-milly"], ["barney-team-talk", "wrong-hotel"], ["barney-toss", "barney-wrong-call", "barney-lost-coin", "law-toss", "lost-tosses"],
  ["nought-all-out", "three-all-out", "six-all-out", "ireland-twenty-five"], ["ten-day-"], ["paris-"], ["smokers"], ["court-case"], ["wide-bat", "curved-bats", "oldest-bat", "aluminium-"],
  ["eighteen-sixty-eight"], ["seventeen-balls", "declaration", "barney-declaration"], ["barrie-team"], ["eight-hundred-fifty-one", "only-first-class-match"], ["first-womens-", "legend-roundarm"],
  ["adelaide-"], ["no-sixes"], ["synthetic", "first-radio"], ["calamari"], ["nelson", "eighty-seven"], ["sleepless-marathon", "fifty-one-hours"], ["off-the-mark", "long-duck", "ducks-egg"],
  ["argue-old-days"], ["argue-luck"], ["argue-robots", "saga-vacuum"], ["argue-music"], ["argue-score"], ["compliment"], ["win-joke-fail"], ["blooper-wrong-name", "blooper-mum-again"], ["blooper-giggle"],
  ["letter-correction"], ["letter-quiet"], ["letter-school", "saga-hamster"], ["horrie-app", "horrie-fairy-ring"], ["tale-stranded", "tale-cora"], ["law-hat", "hat-ball", "barney-catch-hat", "law-caught-jumper"],
  ["saga-portrait", "win-old-photo", "saga-museum", "horrie-old-photo"], ["saga-radio", "father-radio"], ["saga-speech", "barney-speech", "tale-wedding"], ["saga-motorbike", "win-parking"], ["saga-kettle"],
  ["last-ball-retired", "saga-boot"], ["weather-rain", "weather-covers"], ["phone-battery", "new-phone"], ["gym"], ["quiz-night", "win-pub-quiz", "saga-quiz"], ["saga-panto"], ["saga-hedge", "saga-canoe"],
];

/** Whether two topics may not both be heard in one match. */
export function sameSubject(a: string, b: string): boolean {
  if (a === b || ONLY_AFTER[a]?.includes(b) || ONLY_AFTER[b]?.includes(a)) return true;
  return SUBJECTS.some((group) => group.some((start) => a.startsWith(start)) && group.some((start) => b.startsWith(start)));
}
/** Whether one topic is the second half of the other. */
export const linked = (a: string, b: string): boolean =>
  !!ONLY_AFTER[a]?.includes(b) || !!ONLY_AFTER[b]?.includes(a) || (SOON_AFTER[a] !== undefined && b.startsWith(SOON_AFTER[a])) || (SOON_AFTER[b] !== undefined && a.startsWith(SOON_AFTER[b]));
