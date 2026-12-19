import type { FormatSkills } from "@lcxxvi/contracts";

/**
 * The Player Editor's labels and help (docs/pavilion/editor/PLAYER_EDITOR_E1_DESIGN.md sections 1.2 and 2). One control
 * a stored rating: the catalogue names that are the same number are listed in its help, so one edit never looks like
 * several (design section 2, double counting).
 */
export type SkillKey = keyof FormatSkills;
export type EditorTab = "identity" | "batting" | "bowling" | "fielding" | "style";

export const TAB_LABELS: Record<EditorTab, string> = {
  identity: "Identity",
  batting: "Batting",
  bowling: "Bowling",
  fielding: "Fielding",
  style: "Roles and style",
};

export const TAB_SKILLS: Record<"batting" | "bowling" | "fielding", SkillKey[]> = {
  batting: ["defence", "timing", "power", "rotation", "vsPace", "vsSpin"],
  bowling: ["control", "movement", "variation", "stamina"],
  fielding: ["catching", "groundFielding", "throwing", "keeping"],
};

export const SKILL_LABELS: Record<SkillKey, string> = {
  defence: "Defence",
  timing: "Timing",
  power: "Power",
  rotation: "Strike rotation",
  vsPace: "Against pace",
  vsSpin: "Against spin",
  control: "Control",
  movement: "Movement",
  variation: "Variation",
  stamina: "Stamina",
  catching: "Catching",
  groundFielding: "Ground fielding",
  throwing: "Throwing",
  keeping: "Keeping",
};

/** Short axis labels for the radar chart. */
export const SKILL_SHORT: Record<SkillKey, string> = {
  defence: "Def", timing: "Tim", power: "Pow", rotation: "Rot", vsPace: "vPace", vsSpin: "vSpin", control: "Ctl",
  movement: "Mov", variation: "Var", stamina: "Sta", catching: "Ctch", groundFielding: "Grnd", throwing: "Thr", keeping: "Keep",
};

export const SKILL_HELP: Record<SkillKey, string> = {
  defence: "Defensive technique. In a match: fewer misses and pad hits, so fewer bowled and lbw. Also counts in the batting selection score.",
  timing: "Timing (attacking technique and shot selection overlap it). In a match: more ground strokes, fewer edges, more fours and sixes.",
  power: "Power hitting. In a match: more aerial shots and more fours and sixes. Ages faster from 33 in careers.",
  rotation: "Strike rotation, and running between wickets (the same number). In a match: fewer dot balls.",
  vsPace: "Against pace, swing and seam (one number). In a match: fewer misses and edges, more ground strokes against pace bowlers.",
  vsSpin: "Against spin. In a match: fewer misses and edges, more ground strokes against spin bowlers.",
  control: "Accuracy, control and consistency (one number). In a match: hits the planned length, fewer wides and no-balls.",
  movement: "Swing, seam, spin and turn (one number). In a match: beats the bat more, helped by the pitch.",
  variation: "Variation and the slower ball. Read by the calibrated T20 and one-day engines only, not by red-ball matches.",
  stamina: "Stamina and endurance. Not read in a match: computer captains choose bowlers with it, and careers use it for development and wages.",
  catching: "Catching, slip catching too. In a match: more chances held, the keeper's included.",
  groundFielding: "Ground fielding. Not read in a match: selection, scouting and wages use it.",
  throwing: "Throwing accuracy and power (one number). In a match: more run-outs.",
  keeping: "Keeping and stumping. In a match: stumpings off spin bowling.",
};

export const FORMAT_LABELS = { T20: "T20", ODI: "One-day", RED_BALL: "Red ball" } as const;

export const ROLE_LABELS = { BATTER: "Batter", BOWLER: "Bowler", ALLROUNDER: "All-rounder", KEEPER: "Keeper" } as const;

export const STYLE_LABELS = {
  FAST: "Fast",
  MEDIUM: "Medium",
  OFF_SPIN: "Off-spin",
  LEG_SPIN: "Leg-spin",
  SLOW_LEFT_ARM: "Slow left-arm",
  LEFT_ARM_WRIST: "Left-arm wrist spin",
} as const;

/** Shot directions 0 to 2 off side, 3 and 4 straight, 5 to 7 leg side (generator.ts). */
export const SECTOR_LABELS = ["Off side, wide", "Off side", "Off side, fine", "Straight, off", "Straight, leg", "Leg side, fine", "Leg side", "Leg side, wide"];

export const IDENTITY_TEXT_FIELDS = [
  { field: "firstName", label: "First name" },
  { field: "surname", label: "Surname" },
  { field: "nickname", label: "Nickname" },
] as const;
export const IDENTITY_NUMBER_FIELDS = [
  { field: "heightCm", label: "Height (cm)", min: 120, max: 230 },
  { field: "weightKg", label: "Weight (kg)", min: 35, max: 180 },
  { field: "shirtNumber", label: "Shirt number", min: 0, max: 999 },
] as const;

export const MODE_LABELS = { NAME_CORRECTION: "Name Correction", REALISM: "Realism", UNRESTRICTED: "Unrestricted" } as const;
export const MODE_HELP = {
  NAME_CORRECTION: "Names and identity text only. Ratings, roles and styles stay as they are.",
  REALISM: "Every rating 10 to 95, a rating's three formats within 37 of each other, a T20 total of at most 810, keepers' keeping at least 55, shot directions 200 to 1000.",
  UNRESTRICTED: "Any rating 0 to 100. Games that use this set are marked Unrestricted for good.",
} as const;

/**
 * Stage E2b (owner item 175, Q11): the five stage 8B traits a three-tier set may fix, with each level's word, in the
 * order of the traits string. The same names and words as the career's (apps/web/src/tiered/tiered-traits-view.ts),
 * copied so the editor does not load the career's code; a unit test keeps the two the same.
 */
export const EDITOR_TRAIT_NAMES = ["Temperament", "Ambition", "Loyalty", "Leadership", "Sociability"] as const;
export const EDITOR_TRAIT_WORDS = [
  ["Fiery", "Even-tempered", "Calm"],
  ["Content", "Keen", "Ambitious"],
  ["Itchy feet", "Steady", "Loyal"],
  ["Quiet presence", "Team player", "Natural leader"],
  ["Private", "Easy-going", "Sociable"],
] as const;
