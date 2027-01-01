/**
 * Plan step 5, stage 4A (docs/pavilion/step5/STAGE4A_PLAY_AND_SAVING.md): the three-tier career, run inside a worker.
 *
 * The runtime holds the 24-club world, the simulation and the save store. The page sends it one command at a time and
 * gets back a plain view. Every command that changes the career commits a save first: the season's opening, then a
 * match-day save after every day with a club fixture or an international (the owner's item 31), then the next season's
 * opening after the rollover. The export and import run here too, streamed (item 30), so their checks never hold up
 * the page.
 *
 * In stage 4A the user's club played its fixtures automatically. From stage 4C (docs/pavilion/step5/STAGE4C_PLAY_OWN_MATCHES.md)
 * a new career is a world state V9 career: the user picks the XI and plays the club's tier fixtures on the match screen,
 * or leaves a match day to the computer. A career saved before stage 4C stays on world state V8 and plays automatically.
 * From stage 5E (docs/pavilion/step5/STAGE5E_SAVE_SIZE.md) a new career is a world state V10 career: it plays exactly as
 * V9 and is stored smaller (a match day saves only that day's progress). A career saved before stage 5E stays on its
 * version. A world state V10 save exports as V11, any other as V10; an export V9, V10 or V11 imports.
 * From stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md) a new career is a world state V11 career, with
 * scouting: it exports as V12. A world state V10 career stays V10 unless the user upgrades it at a season opening.
 * From plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md) a new career is a world state V12 career: after each
 * season the unrenewed players and the free agents are auctioned in the auction room before the next season opens. It
 * exports as V13. A world state V11 career stays V11 (its rollover signs free agents as before).
 * From stage 7D (docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md) a new career is a world state V13 career, with
 * targeted scouting: it exports as V14. A world state V12 career stays V12 unless the user upgrades it at a season opening.
 * From stage 7F (docs/pavilion/step7/STAGE7F_RENEWALS.md) a new career is a world state V14 career: at each season end
 * the user decides the club's own expiring contracts on the renewal screen before the auction room. It exports as V15.
 * A world state V13 career stays V13 (the computer renews for the club) unless the user upgrades it at a season opening.
 * From stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md) a new career is a world state V15 career: every player has a
 * morale, each club a captain, and players name friends and rivals. It exports as V16. A world state V14 career stays
 * V14 (it plays exactly as before) unless the user upgrades it at a season opening.
 * The optional name layer (owner decisions of 17 December 2026): a new career may be started with the Australian domestic
 * names (`australian-domestic-names-24-01`), a world state V16 career that exports as V17. The layer changes only what
 * the screens show: the world, its hashes, the seeds and every result are those of the fictional world, and the save
 * keeps the fictional names. A career without the layer, and every earlier save, is unchanged.
 *
 * From stage 8B (docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md) a new career is a world state V17 career, with the name
 * layer or without it: every player has five personality traits. It exports as V18. A world state V15 or V16 career
 * stays as it is until the user adds traits at a season opening (`addTraits`, item 161).
 *
 * From stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md) a new career is a world state V18 career: after each of
 * the club's tier matches the press asks one or two questions (`answerPress`), and every club's answers move its players'
 * morale. It exports as V19. A world state V17 career stays as it is until the user adds press conferences at a season
 * opening (`addPress`); an earlier career takes the earlier upgrades first.
 *
 * From Player Editor stage E2b (docs/pavilion/editor/STAGE_E2B_BUILD.md; owner items 174, 175 and 188 to 197) a new
 * career is a world state V19 career, from the shipped world or from a saved three-tier player edit set (wrapped as an
 * `LC_WORLD_EDIT_SET_V1`). An unedited V19 career is the V18 career with a new label; one from a set starts from the
 * set's effective world, stores the set beside the save, verifies it again on every load and import, and exports as V20.
 * A world state V18 career stays as it is.
 *
 * From plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUTS.md; owner items 171 and 206) a new career is a world
 * state V20 career: each tier fixture has a fictional 5% chance of being abandoned without a ball, drawn from the
 * season's seed. The page gets a forecast band for each fixture of the next match day in the club's tier, never the
 * draw. It exports as V21. A world state V18 or V19 career stays as it is until the user adds wash-outs at a season
 * opening (`addWeather`); an earlier career takes the earlier upgrades first.
 *
 * With the remembered batting order (docs/pavilion/step5/TIER_SAVED_ORDER_STAGE2.md; owner items 235 to 239) a new career
 * is a world state V21 career: it keeps the order, keeper and stand-in captain the user last used, changed when their
 * match is over or rained off. It exports as V22. A V20 career stays as it is until the user adds this at a season
 * opening (`addOrder`).
 *
 * With the default names (docs/pavilion/step5/TIER_NAMES_V2_BUILD.md; owner items 242 to 248 and 269 to 273) a new career
 * is a world state V22 career that exports as V23: with the names box ticked, as it is at first, it shows the second name
 * layer and has six star players; unticked, invented names and neither. No earlier career is upgraded to it: each keeps
 * the names it was started with.
 *
 * With the better chasing captain in internationals (docs/pavilion/step12/T20_CAREER_TEMPO.md section 5; owner item 283)
 * a new career is a world state V24 career that exports as V25: V22's fields, with its internationals played by
 * `LC_FIXTURE_CAPTAIN_V3`. No earlier career is upgraded to it: each keeps the captain it was started with.
 *
 * With players whose abilities match their names (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md) a new career is a world
 * state V25 career that exports as V26: V24's fields and, with the default names, the abilities list, the star players in
 * their new places and three guests. No earlier career is upgraded to it: each keeps the players it was started with.
 *
 * With that captain in the club matches the computer plays alone too (docs/pavilion/step13/TIERED_CAPTAIN_SEASONS.md;
 * owner item 351) a new career is a world state V26 career that exports as V27: V25's fields. No earlier career is
 * upgraded to it: each keeps the captain it was started with.
 *
 * On the newest match engine, `calibrated-t20-06` (docs/decisions/ADR-054-CAREERS-ON-T20-05.md; owner items 390 to 407, 422 and 423), a new
 * career is a world state V27 career that exports as V28: V26's fields with umpires and reviews, unusual moments and
 * tiredness between matches in every match, and the thirteen named cricketers. No earlier career is upgraded to it.
 *
 * With internationals between real nations (docs/pavilion/step13/REAL_NATIONS.md; owner decisions 274 and 275) a new career with
 * the default names and no edit set is a world state V28 career that exports as V29: V27's fields with the nation pack and its
 * ranking. Any other new career is still V27's, and no earlier career is upgraded to it.
 */
import type { TieredHallReader, TieredHallView } from "./tiered-hall.js";
import { canonicalJson, type PlayerEditSetV1 } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_STATE_V16_VERSION, type TieredNameLayerV1, type TieredNameLayerV2, type TieredNameLayerV3, type TieredV27NameLayerRef, TIERED_NAME_LAYER_ID, TIERED_NAME_LAYER_V3_ID, PERSISTENT_WORLD_STATE_V27_VERSION, PERSISTENT_WORLD_STATE_V28_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION, type PersistentWorldStateV15, type PersistentWorldStateV16,
  PERSISTENT_WORLD_STATE_V18_VERSION, type PersistentWorldStateV17, PERSISTENT_WORLD_STATE_V19_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION, type PersistentWorldStateV20, tierFixturePlayed, type PersistentWorldStateV18, type PersistentWorldStateV19, type TieredSeasonCompletion, PERSISTENT_WORLD_IDENTITY_V3_VERSION, type WorldEditSetV1,
  PERSISTENT_WORLD_STATE_V10_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, PERSISTENT_WORLD_STATE_V13_VERSION, PERSISTENT_WORLD_STATE_V14_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, ScoutingLevelSchema, TIERED_AUCTION_PROGRESS_VERSION,
  TIERED_RENEWAL_PROGRESS_VERSION, TieredAuctionProgressV1Schema, TieredRenewalProgressV1Schema, type PersistentWorldStateV10, type PersistentWorldStateV11, type PersistentWorldStateV12,
  type PersistentWorldStateV13, type PersistentWorldStateV14, type TieredAuctionDecision, type TieredAuctionProgressV1, type TieredRenewalDecision, type TieredRenewalProgressV1,
} from "@lcxxvi/contracts/tiered";
import type { AnyNationPack, CompletedTieredSeasonRecord, NationPackV2, T20TierMatchCompletionV4, TieredMatchDayState, TieredOpeningState, TieredWorldSaveSummary } from "@lcxxvi/contracts/tiered";
import { BRIGHTON_HISTORY, BRIGHTON_NAME, T20_TIERED_LEAGUE_COMPETITION, TIERED_WORLD_PINS, adultOn, isBrightonRedhead } from "@lcxxvi/data/tiered";
import {
  TieredWorldRepository, isTieredMatchDaySave, tieredSaveOpening, type TieredCareerSaveState, type TieredWorldStore,
} from "@lcxxvi/persistence/tiered";
import {
  appliedTierMatch, closeTieredWorldSeason, createNewTieredWorldState, isTieredSeasonFinished, migrateTieredWorldStateV10ToV11, migrateTieredWorldStateV11ToV12, migrateTieredWorldStateV12ToV13, migrateTieredWorldStateV13ToV14, buyTieredUserScoutingTargets, playTieredWorldToNextMatchDayAsync,
  prepareTieredUserMatch, previewTieredAuction, previewTieredRenewals, tierTable, tieredRenewalLimitBreach, tieredSaveAllowsUserMatches, tieredSaveFreshness, tieredSaveHasAuction, tieredSaveHasRenewals,
  verifyTieredWorldBytes, withTieredUserScoutingSetting, exactScoutedPlayer, type TieredRenewalSetup, type TieredUserOrder,
  migrateTieredWorldStateV14ToV15, nameTieredUserClubCaptain, tieredMoraleBand, type TieredMoraleUpgradeSource,
  tieredCreatedPlayerNames, realFreeAgentNames, tieredSaveNations, verifyRealNationPackBytes, tieredFeaturedIds, tieredSaveOwnNames, tieredSavePositions, verifyTieredAbilitiesBytes, tieredNameLayerRefOf, verifyAnyTieredNameLayerBytes, type TieredUserMatchSetup,
  tieredSaveNameLayer, migrateTieredWorldStateV15OrV16ToV17,
  answerTieredPress, migrateTieredWorldStateV17ToV18,
  assertTieredRecordWashouts, assertTieredSaveWashouts, migrateTieredWorldStateV18ToV19, migrateTieredWorldStateV19ToV20, tieredUserMatchWashedOut,
  fillTieredUserOrder, prepareTieredUserLineUp, migrateTieredWorldStateV20ToV21, tieredSaveClubCaptain, tieredSaveHasMorale, tieredSaveHasTargets, tieredSaveHasUserOrder, tieredSaveUserOrder, type TieredWashedOutStart,
  isTieredReviewsArchive, replayTieredReviewsMatchEventArchive, applyWorldEditSet, checkWorldEditSet, ratingEditedPlayerIds, verifyWorldEditCareer, worldEditDevelopmentNote, wrapPlayerEditSet,
} from "@lcxxvi/simulation/tiered";
import { RECOVERY_READ_ONLY, isRecoveredCopyOf } from "./tiered-recovery.js";
import { pressView, type PressView } from "./tiered-press-view.js";
import { tieredDayReport, type TieredDayReportView } from "./tiered-day-report.js";
import { listCharacterText, loyaltyNote, profileTraitsView, type ProfileTraitsView } from "./tiered-traits-view.js";
import { displayNameSwapper, type DisplayNames } from "./display-names.js";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { PRESS_OFFICER, clubMoraleView, moraleReasonText, profileMoraleView, type ClubMoraleView, type ProfileMoraleView } from "./tiered-morale-view.js";
import type { TieredAuctionSetup } from "@lcxxvi/simulation/auction";
import type { AuctionRoomView } from "./tiered-auction.js";
import type { SeasonPlayerStats, StagedRosterPack, T20TeamSelection } from "@lcxxvi/contracts";
import { replayCompletedLifecycleMatchEventArchive, type T20Session } from "@lcxxvi/simulation";
import type { RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import { replayReviews } from "./replay-reviews.js";
import type { ShownInspection } from "../match/scouted-inspection.js";
import { tieredPitchView, type TieredPitchView } from "./tiered-pitch-view.js";
import { tieredWeatherView, type TieredWeatherView } from "./tiered-weather-view.js";
import {
  clubBudgetsView, clubPlayersView, contractsView, finishedSeasonInternationals, historyRow, internationalsView, lastChampionsView, moneyView, playerProfileView,
  resultsView, tierTablesView, type ClubBudgetRowView, type ClubPlayerView, type ContractView, type HistoryRowView, type InternationalsView, type LastChampionsView,
  type MoneyView, type PlayerProfileView, type ReplayView, type ResultLineView, type ScoutingView, type TierTableView, type ViewContext, type ClubFigures, clubFigures, replayView, tierResultText, scoutedRatingsText, scoutingView,
  ROLE_LABEL, ratingsText,
} from "./tiered-views.js";

export const TIERED_ACTIVE_SAVE_KEY = "activeTieredWorldSaveId";
const GONE = "This career is no longer saved in this browser.";
/** Step 6: the settings row that keeps an auction under way (`LC_TIERED_AUCTION_PROGRESS_V1`), one per save. */
export const tieredAuctionProgressKey = (saveId: string) => `tieredAuctionProgress:${saveId}`;
/** Stage 7F: the settings row that keeps the renewal screen's choices (`LC_TIERED_RENEWAL_PROGRESS_V1`), one per save. */
export const tieredRenewalProgressKey = (saveId: string) => `tieredRenewalProgress:${saveId}`;

/** The name layers a career may name. */
export type TieredNameLayerId = TieredV27NameLayerRef["nameLayerId"];
const NAMES_NOT_LOADED = "The names of real clubs and players could not be loaded.";

/**
 * Stage 7F (items 107 to 112): the renewal screen. Only the user's own club's expiring players are listed, with exact
 * ratings as text (item 61: a club knows its own squad); nothing of another club's players leaves the worker.
 */
export type RenewalPlayerView = {
  playerId: string; name: string; role: string; age: number; ratings: string; currentWageK: number; askingWageK: number; preferredTerm: number;
  matches: number; runs: number; wickets: number; suggestedKeep: boolean;
  /** The season's club figures, for the averages, strike rate and economy rate; null when he has none. */
  figures: ClubFigures | null;
  /** The user's choice: null undecided, 0 let go, 1 to 3 keep for that many seasons. */
  decision: number | null;
  /** Whether he refused a renewal (item 112); null until the renewals are confirmed, or when he was not kept. */
  refused: boolean | null;
  /** Stage 8A (items 133 and 136): his morale, its band and reason, and his chance of refusing; null before morale. */
  morale: {
    value: number; band: string; reason: string; refusalPercent: number;
    /** Stage 8B (item 155): loyalty's part of the chance ("itchy feet +4", "loyal -4"), or null. */
    loyalty?: string | null;
  } | null;
};
export type RenewalsView = {
  seasonNumber: number; calendarYear: number; clubName: string; budgetK: number; ceilingPercent: number; ceilingK: number; committedK: number;
  squadCount: number; squadMax: number; refusalPercent: number; confirmed: boolean; players: RenewalPlayerView[];
};
/** Every three-tier career starts on this date, as the stage 3 runs do; each later season a year on. */
export const TIERED_CAREER_START_DATE = "2027-03-01";

/**
 * Stage 4C: the eight-team career's match settings, stored in the browser where the match screen reads them. Each list
 * starts with its default. Sent with the view so the page stays small.
 */
export const TIERED_MATCH_SETTINGS: [string, string, string[], string[]][] = [
  ["lcxxvi-match-commentary", "Match commentary", ["full", "detailed", "brief", "off"], ["Standard", "Detailed", "Brief", "Off"]],
  ["lcxxvi-match-moments", "Match moments", ["full", "brief", "off"], ["Full", "Brief", "Off"]],
  ["lcxxvi-highlight-pacing", "Highlight pacing", ["KEY_MOMENT", "EVERY_BALL", "FAST"], ["Key moments", "Every ball", "Fast"]],
  ["lcxxvi-graphics-quality", "Graphics quality", ["auto", "ultra", "high", "medium", "low", "map"], ["Automatic", "Ultra", "High", "Medium", "Low", "Field map only"]],
  ["lcxxvi-highlight-motion", "Highlight motion", ["AUTO", "REDUCED"], ["System default", "Reduced motion"]],
  ["lcxxvi-tactical-briefings", "Tactical briefings and assistant", ["shown", "hidden"], ["Shown", "Hidden"]],
];

/**
 * Stage 5A: the screens' fixed prose, sent with the view (as stage 4C sends the match settings) so the page chunk stays
 * within its budget. The page reads each by its index.
 */
export const TIERED_WORDS = [
  "Two clubs go up and two go down at each boundary, with no play-off. The tier 1 winner is the champion. Your tier is first.", // 0 tables
  "Every match keeps its scorecard. Full ball-by-ball records are kept for your tier and for internationals with your players. A kept match of your tier can be opened in the replay viewer.", // 1 results
  "The computer plays every international. There are two windows a season. In each window the eight nations play four series of three T20 matches. A called-up player misses two club rounds.", // 2 internationals
  "Each nation names 13 players: an eleven, a spare keeper and a spare bowler. A nation that cannot name 13 without leaving a club short names a short squad.", // 3 squads
  "Relegated last season: the budget is the tier figure plus half the gap to the tier above, for one season.", // 4 cushion
  "Budget held at wages owed until contracts end.", // 5 held
  "No cash entries yet. Payments are made at the end of a season.", // 6 noCash
  "No past seasons yet. A season is added here once the next one starts.", // 7 noHistory
  "Contracts are honoured in full, so the club cannot add wages until some end.", // 8 held, on Contracts
] as const;

/**
 * Stage E2b: a saved three-tier player edit set a new career can start from. `problems` lists why it cannot (the
 * stage 10A refusals, in words); a set with problems is shown but cannot be chosen.
 */
export type TieredWorldChoice = { editSetId: string; label: string; mode: PlayerEditSetV1["mode"]; development: string; problems: string[] };
/** Stage E2b: how a career from an edit set is marked (owner items 174, 175 and 195). Null for the shipped world. */
export type WorldEditView = { label: string; mode: PlayerEditSetV1["mode"]; ratingEdited: boolean; marking: string; development: string | null };

export type TieredClubChoice = {
  teamId: string; name: string; tierNumber: number; colours: readonly string[]; nation: string;
  /** The name layer only: the list's club id, competition and gender. */
  listed?: { clubId: string; competition: string; gender: string };
};

/** The name layer's list details of a player: display data only, never used by the game. */
export type ListedPlayerView = { playerId: string; listedPlayerId: string; competition: string; gender: string; contractStatus: string; nameModified: boolean };
/**
 * The name layer's details of the user's club and its starting players (null without the layer). The listed captain is
 * the list's own entry, shown as information only; the game's captain is the one on the morale screen.
 */
export type NameLayerView = {
  note: string;
  club: { listedClubId: string; competition: string; gender: string; groundName: string; listedCaptain: string; listedCaptainInSquad: boolean };
  players: ListedPlayerView[];
  /** Owner request 22: a few lines of the real club's history, for Brighton Dads and Lads. */
  history?: readonly string[];
};

export type TieredView = {
  saveId: string;
  /** The newest save is damaged and this is an earlier one: nothing can be saved until it is continued in a new copy. */
  recovered?: boolean;
  clubId: string;
  clubName: string;
  tierNumber: number;
  seasonNumber: number;
  calendarYear: number;
  /** OPENING: the season has not started. MATCH_DAY: saved after a match day. SEASON_FINISHED: the rollover is next. */
  stage: "OPENING" | "MATCH_DAY" | "SEASON_FINISHED";
  date: string;
  revision: number;
  clubMatchesPlayed: number;
  internationalsPlayed: number;
  completedSeasons: number;
  /** The completed seasons and, once its last match is played, the one on show: what Home counts. */
  finishedSeasons: number;
  table: { rank: number; teamId: string; name: string; played: number; wins: number; losses: number; ties: number; noResults: number; points: number; isUser: boolean }[];
  lastResults: string[];
  nextFixture: { date: string; roundNumber: number; opponent: string; home: boolean } | null;
  squad: { playerId: string; name: string; status: string }[];
  canExport: boolean;
  /** Stage 4C: false for a career saved before stage 4C (world state V8), whose matches are played automatically. */
  userMatches: boolean;
  /** Stage 4C: the club's tier fixture of the next match day, which the user can play, with the policy's XI and who cannot play. */
  /** `order`: for a career that remembers one (V21), the order `suggested` starts from, so the page need not ask. */
  userMatch: { fixtureId: string; suggested: string[]; unavailable: string[]; order: TieredOrderView | null } | null;
  /** Stage 4C: the match settings to offer with the XI (empty when there is no match to play). */
  matchSettings: typeof TIERED_MATCH_SETTINGS;
  /** Stage 4C: the home screen's note on who plays the club's matches, and the selection room's note. */
  notes: [string, string];
  /** Stage 5A: the screens' fixed prose, `TIERED_WORDS`. */
  words: typeof TIERED_WORDS;
  /** Stage 4B: the display screens' data, all read from the save. */
  tiers: TierTableView[];
  results: ResultLineView[][];
  internationals: InternationalsView;
  players: ClubPlayerView[];
  /** The engine the career's matches are played on, for whether stamina is worth showing. */
  modelId: string;
  money: MoneyView;
  contracts: ContractView[];
  clubBudgets: ClubBudgetRowView[];
  lastChampions: LastChampionsView;
  /** Stage 7A: the user's scouting, with ranges only; null for a career saved before scouting. */
  scouting: ScoutingView | null;
  /** Stage 7A: a career saved before scouting, at a season opening, which the user may upgrade to scouting. */
  canAddScouting: boolean;
  /** Step 6: the season is finished and the pre-season auction comes next (a world state V12 career). */
  auction: boolean;
  /** Step 6 (owner decision 78): a career saved before the auction (world state V11), at a season opening, which the user may upgrade. */
  canAddAuction: boolean;
  /** Stage 7D (item 93): a career saved before targeted scouting (world state V12), at a season opening, which the user may upgrade. */
  canAddTargets: boolean;
  /** Stage 7F: the season is finished and the club's own renewals come before the auction room (a world state V14 career). */
  renewals: boolean;
  /** Stage 7F (item 113): a career saved before the renewal screen (world state V13), at a season opening, which the user may upgrade. */
  canAddRenewals: boolean;
  /** Stage 8A (item 136): the club's own players' morale and its captain; null for a career saved before morale. */
  morale: ClubMoraleView | null;
  /** Stage 8A (item 135): a career saved before morale (world state V14), at a season opening, which the user may upgrade. */
  canAddMorale: boolean;
  /** The name layer's list details (world state V16 only); null for a career with the fictional names. */
  nameLayer: NameLayerView | null;
  /** Owner request 22: the ids of Brighton's two redheads, whichever club they are at; left out when the career has neither. */
  redheads?: readonly string[];
  /** Stage 9A: the next fixture's ground, every club's home ground and the own squad's pace or spin (never saved). */
  pitch: TieredPitchView;
  /** Stage 8B (item 161): a career saved before traits (world state V15 or V16), at a season opening, which the user may upgrade. */
  canAddTraits: boolean;
  /** Stage 8C: the club's press conferences this season; null for a career saved before press. */
  press: PressView | null;
  /** Stage 8C (item 173, Q10): a career saved before press (world state V17), at a season opening, which the user may upgrade. */
  canAddPress: boolean;
  /** Stage E2b: the edit set this career was started from, and how it is marked; null for the shipped world. */
  worldEdit: WorldEditView | null;
  /** Stage 9B: the forecast bands of the next match day in the club's tier; null for a career saved before wash-outs. */
  weather: TieredWeatherView | null;
  /** Stage 9B (item 206, Q9): a career saved before wash-outs (world state V18 or V19), at a season opening, which the user may upgrade. */
  canAddWeather: boolean;
  /** What happened on the last match day and what it means for the club; null before a season's first. */
  dayReport: TieredDayReportView | null;
  /** Whether the career remembers the user's batting order, keeper and stand-in captain (world state V21). */
  remembersOrder: boolean;
  /** A career saved before that (world state V20), at a season opening, which the user may upgrade. */
  canAddOrder: boolean;
};

/** The starting order for a picked XI: what the career remembers, filled in, beside the computer's own. */
export type TieredOrderView = {
  eleven: T20TeamSelection;
  suggested: T20TeamSelection;
  /** Whether a remembered order was filled in: such an order counts as set by the user (item 232). */
  remembered: boolean;
  /** Whether playing the computer's order instead would forget the remembered one: the two differ for this XI. */
  forgets: boolean;
  /** Plain words for each player who is new to the order, and for a keeper or captain who is not picked. */
  notes: string[];
};

/**
 * Stage 7F: the renewal screen's view of a set-up and the user's choices. Only the managed club's expiring players,
 * each with his exact ratings as one line of text; no skills object and no other club's player.
 */
export function renewalsView(
  setup: TieredRenewalSetup, decisions: readonly TieredRenewalDecision[], confirmed: boolean, clubName: string, calendarYear: number, nameOf: (playerId: string) => string = (id) => id,
  figuresOf: (playerId: string) => ClubFigures | null = () => null,
): RenewalsView {
  const decided = new Map(decisions);
  return {
    seasonNumber: setup.seasonNumber, calendarYear, clubName, budgetK: setup.budgetK, ceilingPercent: setup.ceilingPercent, ceilingK: setup.ceilingK,
    committedK: setup.committedK, squadCount: setup.squadCount, squadMax: setup.squadMax, refusalPercent: setup.refusalPercent, confirmed,
    players: setup.candidates.map((c) => {
      const decision = decided.get(c.player.playerId) ?? null;
      return {
        playerId: c.player.playerId, name: c.player.name, role: ROLE_LABEL[c.player.role] ?? c.player.role, age: c.ageYears,
        ratings: ratingsText(exactScoutedPlayer(c.player)), currentWageK: c.currentWageK, askingWageK: c.askingWageK, preferredTerm: c.preferredTermSeasons,
        matches: c.matches, runs: c.runs, wickets: c.wickets, suggestedKeep: c.suggestedKeep, figures: figuresOf(c.player.playerId), decision,
        refused: confirmed && decision !== null && decision > 0 ? c.refuses : null,
        morale: c.morale !== undefined && c.refusalPercent !== undefined
          ? {
            value: c.morale, band: tieredMoraleBand(c.morale), reason: c.moraleReason ? moraleReasonText(c.moraleReason, nameOf) : "", refusalPercent: c.refusalPercent,
            ...(c.loyalty !== undefined ? { loyalty: loyaltyNote(c.loyalty) } : {}),
          } : null,
      };
    }),
  };
}

export type TieredProgress = { date: string; clubMatchesPlayed: number; internationalsPlayed: number };

export type TieredRuntime = ReturnType<typeof createTieredRuntime>;

export function createTieredRuntime(input: {
  worldBytes: Uint8Array; manifest: unknown; nationBytes: Uint8Array; store: TieredWorldStore; ownerId: string;
  now: () => number; isoNow: () => string; newId: () => string; turn: () => Promise<void>;
  /** The name layer's bytes, read the first time a career with it is started or opened; absent, such a career is refused. */
  nameLayerBytes?: (id: TieredNameLayerId) => Promise<Uint8Array>;
  /** The abilities list's bytes, read only when a career with the default names is started; absent, that is refused. */
  abilitiesBytes?: () => Promise<Uint8Array>;
  /** The real nations' bytes (world state V28), read the first time a career between them is started or opened; absent, that is refused. */
  realNationBytes?: () => Promise<Uint8Array>;
  /** Stage E2b: the saved player edit sets (any base; only three-tier ones are offered). Absent, only the shipped world. */
  editSets?: () => Promise<PlayerEditSetV1[]>;
}) {
  const { world, nationPack } = verifyTieredWorldBytes(input.worldBytes, input.manifest, input.nationBytes);
  const repo = new TieredWorldRepository(input.store);

  /** World state V28's nations, verified against their pins once. */
  let realNations: NationPackV2 | null = null;
  async function loadRealNations(): Promise<NationPackV2> {
    if (!realNations && !input.realNationBytes) throw new Error("The nations could not be loaded.");
    return realNations ??= verifyRealNationPackBytes(await input.realNationBytes!(), world);
  }
  /** The nations a career plays between: the real ones in world state V28, which `ready` or `create` has loaded, or the invented ones. */
  function packOf(saved: TieredCareerSaveState): AnyNationPack {
    if (tieredSaveNations(saved) === null) return nationPack;
    if (!realNations) throw new Error("The nations could not be loaded.");
    return realNations;
  }

  /**
   * The name layer a career names (world states V16 to V21: the first; V22 and later: either), verified against its pins and the
   * world the first time it is needed. Names are swapped only in copies made for the screens (`shown`); the saved state,
   * the simulation and every hash keep the generated names. The first layer names only the starting players. With the
   * others, a player made during the career has an ordinary name too (`tieredCreatedPlayerNames`).
   */
  type LayerData = TieredNameLayerV1 | TieredNameLayerV2 | TieredNameLayerV3;
  type Layer = {
    data: LayerData; players: ReadonlyMap<string, string>; teams: ReadonlyMap<string, string>; grounds: ReadonlyMap<string, string>;
    /** Names the career's edit set gives, which no player made later may repeat. */
    reserved: readonly string[];
    /** The star players: they are not the listed players whose places they took. */
    stars: ReadonlySet<string>;
  };
  /** The layers as shipped, the open career's (with its edit set's names and swaps, stage E2b), and that with the names of its created players. */
  const shippedLayers = new Map<string, Layer>();
  let careerLayer: Layer | null = null;
  let layer: Layer | null = null;
  let layerKey = "";
  async function loadLayer(id: TieredNameLayerId = TIERED_NAME_LAYER_V3_ID): Promise<Layer> {
    const held = shippedLayers.get(id);
    if (held) return held;
    if (!input.nameLayerBytes) throw new Error(NAMES_NOT_LOADED);
    const bytes = await input.nameLayerBytes(id);
    const data: LayerData = verifyAnyTieredNameLayerBytes(id, bytes, world);
    const loaded: Layer = {
      data, players: new Map(data.players.map((p) => [p.playerId, p.name])), teams: new Map(data.clubs.map((c) => [c.teamId, c.name])),
      grounds: new Map(data.clubs.map((c) => [c.groundId, c.groundName])), reserved: [], stars: new Set(),
    };
    shippedLayers.set(id, loaded);
    return loaded;
  }
  /**
   * Stage E2b (owner item 175 Q13 and item 197): the layer with an edit set. A name the set gives (a player's, a club's
   * or a ground's) wins over the layer's; then each tier swap moves the two clubs' layer entries, with their home
   * grounds, as it moves the clubs. Players keep their ids, so their layer names follow them.
   */
  function layerWith(from: Layer, set: WorldEditSetV1 | null): Layer {
    if (!set) return from;
    const players = new Map(from.players);
    const teams = new Map(from.teams);
    const grounds = new Map(from.grounds);
    for (const o of set.players.overrides) if (o.name !== undefined) players.delete(o.playerId);
    for (const c of set.clubs) if (c.name !== undefined) teams.delete(c.teamId);
    for (const g of set.grounds) if (g.name !== undefined) grounds.delete(g.groundId);
    const ground = (teamId: string) => `ground-${teamId.slice("team-".length)}`;
    const exchange = (map: Map<string, string>, a: string, b: string) => {
      const [va, vb] = [map.get(a), map.get(b)];
      map.delete(a); map.delete(b);
      if (vb !== undefined) map.set(a, vb);
      if (va !== undefined) map.set(b, va);
    };
    const moved = new Map<string, string>();
    for (const swap of set.tierSwaps) {
      exchange(teams, swap.teamIdA, swap.teamIdB);
      exchange(grounds, ground(swap.teamIdA), ground(swap.teamIdB));
      moved.set(swap.teamIdA, swap.teamIdB).set(swap.teamIdB, swap.teamIdA);
    }
    const clubs = from.data.clubs.map((c) => {
      const to = moved.get(c.teamId);
      return to ? { ...c, teamId: to, groundId: ground(to) } : c;
    });
    const reserved = [...set.players.overrides.map((o) => o.name), ...set.players.created.map((c) => c.player.name)].filter((n) => n !== undefined);
    return { data: { ...from.data, clubs } as LayerData, players, teams, grounds, reserved, stars: from.stars };
  }
  /** Whether the save shows a name layer. If so, `layer` now holds the names for it: its star players' and its created players' too. */
  function usesLayer(saved: TieredCareerSaveState): boolean {
    if (tieredSaveNameLayer(saved) === null) return false;
    const opening = tieredSaveOpening(saved);
    const from = careerLayer!;
    const key = `${opening.careerId}:${opening.nationalityLedger.length}`;
    if (layer !== null && layerKey === key) return true;
    const own = tieredSaveOwnNames(saved);
    // World state V28: a new free agent has a name from his own country, from the nation pack, which shares none with the layer.
    const real = tieredSaveNations(saved) ? packOf(saved) as NationPackV2 : null;
    const taken = [...from.reserved, ...own.values()];
    const created = from.data.nameLayerId !== TIERED_NAME_LAYER_ID
      ? [...tieredCreatedPlayerNames(from.data, real ? opening.nationalityLedger.filter((e) => e.reason === "YOUTH_PROSPECT") : opening.nationalityLedger, opening.worldIdentity.baseSeed, taken),
        ...(real ? realFreeAgentNames(real, opening.nationalityLedger, opening.worldIdentity.baseSeed, [...from.players.values(), ...taken]) : [])] : [];
    layer = { ...from, players: new Map([...from.players, ...own, ...created]), stars: new Set(tieredFeaturedIds("featuredPlayers" in opening ? opening.featuredPlayers : null)) };
    layerKey = key;
    return true;
  }
  function openLayer(from: Layer, set: WorldEditSetV1 | null): void {
    careerLayer = layerWith(from, set);
    layer = null;
  }

  /** Stage E2b: each career's verified edit set, by save id and set hash, so a set is re-applied once a session. */
  const verifiedEdits = new Map<string, WorldEditSetV1>();
  const editKey = (saveId: string, saved: TieredCareerSaveState) => {
    const identity = tieredSaveOpening(saved).worldIdentity;
    return identity.worldIdentityVersion === PERSISTENT_WORLD_IDENTITY_V3_VERSION ? `${saveId}:${identity.worldEdit.worldEditSetSha256}` : null;
  };
  /** Stage 10A section 3.7: the stored set's hash, its effective world and the identity and lifecycle that name it. */
  function verifyEdit(saved: TieredCareerSaveState, set: WorldEditSetV1 | null): WorldEditSetV1 {
    const opening = tieredSaveOpening(saved);
    try {
      return verifyWorldEditCareer(opening.worldIdentity, opening.lifecycle, set, world, nationPack);
    } catch (reason) {
      // A code, so tiered-problem.ts gives the plain words for opening or importing and keeps the code to report.
      throw new Error(`WORLD_EDIT_CAREER_MISMATCH: ${reason instanceof Error ? reason.message.slice(0, 200) : String(reason)}`);
    }
  }
  /**
   * Before a save is shown: a career from an edit set has its stored set verified again (stage E2b); a save with the
   * layer loads the layer, and a save whose layer is not the pinned one is refused.
   */
  async function ready(saveId: string, saved: TieredCareerSaveState): Promise<void> {
    if (tieredSaveNations(saved)) await loadRealNations();
    const key = editKey(saveId, saved);
    let set: WorldEditSetV1 | null = null;
    if (key) {
      set = verifiedEdits.get(key) ?? null;
      if (!set) {
        set = verifyEdit(saved, await repo.loadWorldEditSet(saveId, saved).catch(() => null));
        verifiedEdits.set(key, set);
      }
    }
    const ref = tieredSaveNameLayer(saved);
    if (!ref) return;
    const pinned = tieredNameLayerRefOf(ref.nameLayerId);
    if (ref.nameLayerCanonicalSha256 !== pinned.nameLayerCanonicalSha256) throw new Error("This career's names are not the ones this game holds.");
    openLayer(await loadLayer(ref.nameLayerId), set);
  }
  /** Stage E2b: the marking of a career from an edit set (items 174, 175 and 195). */
  function worldEditView(saveId: string, saved: TieredCareerSaveState): WorldEditView | null {
    const key = editKey(saveId, saved);
    const set = key ? verifiedEdits.get(key) : undefined;
    const identity = tieredSaveOpening(saved).worldIdentity;
    if (!set || identity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) return null;
    const { mode, ratingEdited } = identity.worldEdit;
    const marking = mode === "UNRESTRICTED" ? "Custom world, Unrestricted" : ratingEdited ? "Custom world" : mode === "NAME_CORRECTION" ? "Custom names" : "Custom world (no ratings changed)";
    return { label: set.label, mode, ratingEdited, marking, development: mode === "NAME_CORRECTION" ? null : worldEditDevelopmentNote(identity.worldEdit) };
  }

  /** Stage E2b: the saved three-tier player edit sets, each wrapped and checked as a new career would check it. */
  async function tieredEditSets(): Promise<PlayerEditSetV1[]> {
    const sets = input.editSets ? await input.editSets() : [];
    return sets.filter((s) => s.baseWorldPackId === TIERED_WORLD_PINS.worldPackId && s.baseWorldCanonicalSha256 === TIERED_WORLD_PINS.worldCanonicalSha256);
  }
  async function chosenSet(editSetId: string): Promise<WorldEditSetV1> {
    const players = (await tieredEditSets()).find((s) => s.editSetId === editSetId);
    if (!players) throw new Error("That edit set could not be found. It may have been deleted in the player editor.");
    const set = wrapPlayerEditSet(players);
    const problems = checkWorldEditSet(world, set, nationPack).errors;
    if (problems.length > 0) throw new Error(`That edit set cannot start a career: ${problems.slice(0, 3).map((p) => p.message).join(" ")}`);
    return set;
  }
  /** A copy of `value` with the layer's name on every club, ground and starting player in it; an auction lot keeps its player's name in `shown`, away from the id. */
  function renamed<T>(value: T): T {
    const l = layer!;
    const walk = (v: unknown, lotPlayerId?: unknown): unknown => {
      if (Array.isArray(v)) return v.map((item) => walk(item));
      if (v === null || typeof v !== "object") return v;
      const o = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(o)) out[k] = walk(o[k], k === "shown" ? o.playerId : undefined);
      if (typeof o.name === "string") {
        const playerId = o.playerId ?? lotPlayerId;
        const name = typeof playerId === "string" ? l.players.get(playerId)
          : typeof o.teamId === "string" ? l.teams.get(o.teamId) : typeof o.groundId === "string" ? l.grounds.get(o.groundId) : undefined;
        if (name !== undefined) out.name = name;
      }
      return out;
    };
    return walk(value) as T;
  }
  /** The save as the screens show it: with the layer, its world and free agents carry the layer's names. */
  function shown(saved: TieredCareerSaveState): TieredCareerSaveState {
    if (!usesLayer(saved)) return saved;
    const opening = tieredSaveOpening(saved);
    const named = {
      ...opening, lifecycle: { ...opening.lifecycle, activeWorld: renamed(opening.lifecycle.activeWorld) },
      economy: { ...opening.economy, freeAgents: renamed(opening.economy.freeAgents) },
    } as TieredOpeningState;
    return (isTieredMatchDaySave(saved) ? { ...saved, opening: named } : named) as TieredCareerSaveState;
  }
  /**
   * The display names of a roster pack's world (or part of it): by id for the layer's clubs, grounds and players, and as
   * text from each generated name to the layer's. A generated name that two of the players asked for share is left out of
   * the text, since text cannot tell them apart: what names players in a match (the match worker and the replay) is
   * given the names by id, so nothing there rests on the text.
   */
  function displayNamesOf(packWorld: { players: readonly { playerId: string; name: string }[]; teams: readonly { teamId: string; name: string }[]; grounds: readonly { groundId: string; name: string }[] }, playerIds?: ReadonlySet<string>): DisplayNames {
    const l = layer!;
    const ids: Record<string, string> = {};
    const text: Record<string, string> = {};
    const count = new Map<string, number>();
    for (const p of packWorld.players) if (!playerIds || playerIds.has(p.playerId)) count.set(p.name, (count.get(p.name) ?? 0) + 1);
    const add = (id: string, from: string, to: string | undefined, unique: boolean) => {
      if (to === undefined) return;
      ids[id] = to;
      if (unique) text[from] = to;
    };
    for (const p of packWorld.players) if (!playerIds || playerIds.has(p.playerId)) add(p.playerId, p.name, l.players.get(p.playerId), count.get(p.name) === 1);
    for (const t of packWorld.teams) add(t.teamId, t.name, l.teams.get(t.teamId), true);
    for (const g of packWorld.grounds) add(g.groundId, g.name, l.grounds.get(g.groundId), true);
    return { ids, text };
  }

  /** Owner request 22: what the lively commentary may say of Brighton in this match, by the names shown, the birth dates and the day. */
  function brightonIn(setup: TieredUserMatchSetup): Pick<DisplayNames, "brighton"> {
    if (layer?.data.nameLayerId !== TIERED_NAME_LAYER_V3_ID) return {};
    const birthDates = new Map(setup.rosterPack.world.players.map((p) => [p.playerId, p.birthDate]));
    const redheads = setup.selections.flatMap((s) => s.playerIds).flatMap((id) => {
      const name = layer!.players.get(id), birthDate = birthDates.get(id);
      return name !== undefined && birthDate !== undefined && isBrightonRedhead(name, birthDate) ? [{ id, name, adult: adultOn(birthDate, setup.matchDayDate) }] : [];
    });
    const club = setup.selections.some((s) => layer!.teams.get(s.teamId) === BRIGHTON_NAME);
    return club || redheads.length > 0 ? { brighton: { club, redheads } } : {};
  }

  function nameLayerView(saved: TieredCareerSaveState, clubId: string): NameLayerView | null {
    if (!usesLayer(saved) || !layer) return null;
    const club = layer.data.clubs.find((c) => c.teamId === clubId)!;
    const squadIds = tieredSaveOpening(saved).lifecycle.activeWorld.teams.find((t) => t.teamId === clubId)?.squadIds ?? [];
    const stars = layer.stars;
    const byId = new Map(layer.data.players.filter((p) => !stars.has(p.playerId)).map((p) => [p.playerId, p]));
    return {
      ...(layer.teams.get(clubId) === BRIGHTON_NAME ? { history: BRIGHTON_HISTORY } : {}),
      note: layer.data.nameLayerId !== TIERED_NAME_LAYER_ID
        ? `Altered names of real Australian and Indian Premier League clubs and players, not fictional. ${layer.data.nameLayerId === TIERED_NAME_LAYER_V3_ID ? `${BRIGHTON_NAME} and its players have their own names. ` : ""}${tieredSavePositions(saved) ? "Roles, bowling types and ratings are chosen to suit each name. They and the results" : "Ratings, roles and results"} are the game's own.`
        : "Australian domestic names: altered names of real clubs and players, not fictional. Ratings, roles and results are the game's own.",
      club: {
        listedClubId: club.listedClubId, competition: club.competition, gender: club.gender, groundName: club.groundName, listedCaptain: club.listedCaptain,
        listedCaptainInSquad: club.listedCaptainPlayerId !== null && squadIds.includes(club.listedCaptainPlayerId),
      },
      players: squadIds.flatMap((id) => {
        const p = byId.get(id);
        return p ? [{ playerId: id, listedPlayerId: p.listedPlayerId, competition: p.competition, gender: p.gender, contractStatus: p.contractStatus, nameModified: p.nameModified }] : [];
      }),
    };
  }

  const nationName = (pack: AnyNationPack, nationId: string) => pack.nations.find((n) => n.nationId === nationId)?.name ?? nationId;

  function clubs(): TieredClubChoice[] {
    return T20_TIERED_LEAGUE_COMPETITION.initialTiers.flatMap((tier) =>
      tier.teamIds.map((teamId) => {
        const team = world.teams.find((t) => t.teamId === teamId)!;
        return { teamId, name: team.name, tierNumber: tier.tierNumber, colours: team.colours, nation: nationName(nationPack, nationPack.clubHomeNation[teamId]!) };
      }),
    );
  }

  /** The new-career choice with the name layer: the same clubs and tiers, with the layer's names and list details. */
  async function layerClubs(): Promise<TieredClubChoice[]> {
    const l = await loadLayer();
    return clubs().map((c) => {
      const club = l.data.clubs.find((x) => x.teamId === c.teamId)!;
      return { ...c, name: club.name, listed: { clubId: club.listedClubId, competition: club.competition, gender: club.gender } };
    });
  }

  /**
   * Stage E2b: the new-career choice from an edit set: the same club ids and tiers, with the set's effective names and
   * colours (tier swaps included), and with the layer when asked (the set's names win).
   */
  async function worldClubs(editSetId: string, names?: "DEFAULT"): Promise<TieredClubChoice[]> {
    const set = await chosenSet(editSetId);
    const effective = applyWorldEditSet(world, set);
    const l = names === "DEFAULT" ? layerWith(await loadLayer(), set) : null;
    return clubs().map((c) => {
      const team = effective.teams.find((t) => t.teamId === c.teamId)!;
      const club = l?.data.clubs.find((x) => x.teamId === c.teamId);
      return {
        ...c, name: l?.teams.get(c.teamId) ?? team.name, colours: team.colours,
        ...(club ? { listed: { clubId: club.listedClubId, competition: club.competition, gender: club.gender } } : {}),
      };
    });
  }

  // The career this page has open. The stored setting is shared by every tab, so another tab opening or starting a
  // career must not change which one this page plays.
  let openId: string | null = null;
  /** Careers opened at an earlier save because their newest one is damaged. */
  const damaged = new Set<string>();
  async function loadSave(saveId: string) {
    const loaded = await repo.load(saveId);
    damaged[loaded?.recovered ? "add" : "delete"](saveId);
    return loaded;
  }

  async function activeSaveId(): Promise<string | null> {
    if (openId !== null) return openId;
    const row = await input.store.readOnly(["settings"], (tx) => tx.get("settings", TIERED_ACTIVE_SAVE_KEY)) as { value?: unknown } | undefined;
    return (openId = typeof row?.value === "string" ? row.value : null);
  }

  function viewOf(saveId: string, saved: TieredCareerSaveState, summary: TieredWorldSaveSummary): TieredView {
    const display = shown(saved);
    const ctx = contextOf(display);
    const opening: TieredOpeningState = ctx.opening;
    const season = opening.currentSeason;
    const clubId = opening.controlledTeamId!;
    const activeWorld = opening.lifecycle.activeWorld;
    const teamName = (id: string) => activeWorld.teams.find((t) => t.teamId === id)?.name ?? id;
    const redheads = usesLayer(saved) && layer?.data.nameLayerId === TIERED_NAME_LAYER_V3_ID
      ? activeWorld.players.filter((p) => isBrightonRedhead(p.name, p.birthDate)).map((p) => p.playerId) : [];
    const tierIndex = season.tiers.findIndex((t) => t.teamIds.includes(clubId));
    const tier = season.tiers[tierIndex]!;
    const progress = isTieredMatchDaySave(saved) ? saved.progress : null;
    const completions: readonly TieredSeasonCompletion[] = progress ? progress.tierCompletions[tierIndex]! : [];
    const lastPlayed = progress?.lastPlayedDate ?? null;
    const table = tierTable(tier.teamIds, completions).map((row) => ({
      rank: row.rank, teamId: row.teamId, name: teamName(row.teamId), played: row.played, wins: row.wins, losses: row.losses, ties: row.ties,
      noResults: row.noResults, points: row.points, isUser: row.teamId === clubId,
    }));
    const lastResults = completions.filter((c) => c.homeTeamId === clubId || c.awayTeamId === clubId).slice(-3).reverse().map((c) => {
      if (!tierFixturePlayed(c)) return `Round ${c.roundNumber}: ${tierResultText(c, teamName)}`;
      const applied = appliedTierMatch(c);
      const opponent = teamName(c.homeTeamId === clubId ? c.awayTeamId : c.homeTeamId);
      const outcome = applied.resultKind === "TIE" ? "tied with" : applied.resultKind === "NO_RESULT" ? "no result against" : applied.winnerTeamId === clubId ? "beat" : "lost to";
      return `Round ${c.roundNumber}: ${teamName(clubId)} ${outcome} ${opponent}`;
    });
    const next = tier.schedule.fixtures
      .filter((f) => (f.homeTeamId === clubId || f.awayTeamId === clubId) && (lastPlayed === null || f.matchDayDate > lastPlayed))
      .sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : a.matchDayDate > b.matchDayDate ? 1 : 0))[0] ?? null;
    const callUps = progress?.callUps.entries ?? [];
    const squadIds = activeWorld.teams.find((t) => t.teamId === clubId)?.squadIds ?? [];
    const squad = squadIds.map((playerId) => {
      const name = activeWorld.players.find((p) => p.playerId === playerId)?.name ?? playerId;
      const duty = next ? callUps.find((e) => e.playerId === playerId && e.startDate <= next.matchDayDate && next.matchDayDate <= e.endDate) : undefined;
      const status = duty
        ? `On international duty (${nationName(packOf(saved), duty.nationId)}), back for round ${season.calendar.windows.find((w) => w.windowIndex === duty.windowIndex)!.returnRound}`
        : "Available";
      return { playerId, name, status };
    });
    const finished = isTieredSeasonFinished(saved);
    const userMatches = tieredSaveAllowsUserMatches(saved);
    const userMatch = userMatchOf(saved);
    return {
      saveId, clubId, clubName: teamName(clubId), tierNumber: tierIndex + 1, seasonNumber: opening.currentSeasonNumber, calendarYear: opening.currentCalendarYear,
      stage: finished ? "SEASON_FINISHED" : progress ? "MATCH_DAY" : "OPENING", date: lastPlayed ?? season.careerState.startDate, revision: saved.revision,
      clubMatchesPlayed: summary.completedFixtures, internationalsPlayed: summary.completedInternationals, completedSeasons: opening.completedSeasons.length, finishedSeasons: opening.completedSeasons.length + (finished ? 1 : 0),
      table, lastResults,
      nextFixture: next ? { date: next.matchDayDate, roundNumber: next.roundNumber, opponent: teamName(next.homeTeamId === clubId ? next.awayTeamId : next.homeTeamId), home: next.homeTeamId === clubId } : null,
      squad, canExport: true, userMatches, userMatch, matchSettings: userMatch ? TIERED_MATCH_SETTINGS : [],
      notes: [
        finished ? tieredSaveHasRenewals(saved) ? "The season is over. Next come the renewals, where you choose which expiring players to keep, then the pre-season auction. After that the next season starts."
          : tieredSaveHasAuction(saved) ? "The season is over. Next comes the pre-season auction. After that the next season starts." : "The season is over. Closing it moves clubs between the tiers and starts the next season."
          : !userMatches ? "This career was saved before you could play your own matches, so they are played automatically."
            : userMatch ? "Press Play match to play your club's next match yourself. If the computer plays it, the computer also picks the XI." : "Your club has no match on the next match day, so the computer plays that day.",
        userMatch ? "Pick 11 for the next match: a wicketkeeper and at least five others who can bowl." : "Availability for the next fixture.",
      ],
      words: TIERED_WORDS, tiers: tierTablesView(ctx, clubId), results: resultsView(ctx, clubId), internationals: internationalsView(ctx, clubId),
      players: clubPlayersView(ctx, clubId, next?.matchDayDate ?? null, tieredSaveFreshness(saved, squadIds)), modelId: season.modelId, money: moneyView(ctx, clubId), contracts: contractsView(ctx, clubId),
      clubBudgets: clubBudgetsView(ctx, clubId), lastChampions: lastChampionsView(ctx),
      scouting: withCharacters(scoutingView(ctx), opening, clubId), canAddScouting: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V10_VERSION,
      auction: finished && tieredSaveHasAuction(saved),
      canAddAuction: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V11_VERSION,
      canAddTargets: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V12_VERSION,
      renewals: finished && tieredSaveHasRenewals(saved),
      canAddRenewals: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V13_VERSION,
      morale: clubMoraleView(display, clubId),
      canAddMorale: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION,
      nameLayer: nameLayerView(saved, clubId), ...(redheads.length > 0 ? { redheads } : {}),
      pitch: tieredPitchView(opening, lastPlayed),
      canAddTraits: !progress && (opening.worldStateVersion === PERSISTENT_WORLD_STATE_V15_VERSION || opening.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION),
      press: pressView(display), canAddPress: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V17_VERSION,
      worldEdit: worldEditView(saveId, saved),
      weather: tieredWeatherView(display),
      canAddWeather: !progress && (opening.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION || opening.worldStateVersion === PERSISTENT_WORLD_STATE_V19_VERSION),
      dayReport: tieredDayReport(ctx),
      remembersOrder: tieredSaveHasUserOrder(saved), canAddOrder: !progress && opening.worldStateVersion === PERSISTENT_WORLD_STATE_V20_VERSION,
    };
  }

  /** Stage 8B (items 160 and 162): the Scouting lists with what the club knows of each player's character. */
  function withCharacters(view: ScoutingView | null, opening: TieredOpeningState, clubId: string): ScoutingView | null {
    if (!view || !("morale" in opening) || !("traitChanges" in opening.morale)) return view;
    const of = (playerId: string) => listCharacterText(opening, clubId, playerId) ?? undefined;
    return {
      ...view, freeAgents: view.freeAgents.map((f) => ({ ...f, character: of(f.playerId)! })),
      targeting: view.targeting && { ...view.targeting, targets: view.targeting.targets.map((t) => ({ ...t, character: of(t.playerId)! })) },
    };
  }

  /**
   * Stage 8A (item 135): the last finished season's saved record and the squads it was played with (the roster pack
   * of one of its kept matches), or null when either cannot be read.
   */
  async function lastSeasonSource(saveId: string, opening: TieredOpeningState): Promise<TieredMoraleUpgradeSource | null> {
    const ref = opening.completedSeasons.at(-1);
    if (!ref) return null;
    const record = await finishedRecord(saveId, ref).catch(() => null);
    const entry = opening.seasonArchiveIndex.find((e) => e.seasonId === ref.seasonId);
    if (!record || !entry) return null;
    const completions = new Map(record.tiers.flatMap((t) => t.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed).map((c) => [c.fixtureId, c]));
    for (const fixtureId of entry.keptFixtureIds) {
      const completion = completions.get(fixtureId);
      if (!completion) continue;
      const archive = await repo.loadMatchEventArchive(saveId, fixtureId, completion, opening.currentSeason.modelHash).catch(() => null);
      const pack = archive && "rosterPackSha256" in archive ? await repo.loadRosterPack(saveId, archive.rosterPackSha256).catch(() => null) : null;
      if (pack) return { record, seasonPack: pack };
    }
    return null;
  }

  /** A one-way upgrade of a career at a season opening (stage 7A and step 6), committed as the next save. */
  async function upgrade(from: string, migrate: (state: TieredCareerSaveState) => TieredCareerSaveState, refusal: string): Promise<TieredView> {
    const { saveId, saved } = await openSave();
    if (isTieredMatchDaySave(saved) || saved.worldStateVersion !== from) throw new Error(refusal);
    await lease(saveId);
    const loaded = (await repo.load(saveId))!;
    const state = migrate(saved);
    const { summary } = await repo.commit({
      saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(),
    });
    return viewOf(saveId, state, summary);
  }

  /** Plays the next match day with the computer's elevens and saves it; `washedOut` is the eleven a rained-off match was started with. */
  async function playDay(saveId: string, saved: TieredCareerSaveState, title: string, onProgress: (progress: TieredProgress) => void, washedOut?: TieredWashedOutStart): Promise<TieredView> {
    const step = await playTieredWorldToNextMatchDayAsync({ state: saved, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER, reviewCaptain: captainReviews, ...(washedOut ? { washedOut } : {}) }, async (p) => {
      onProgress({ date: p.date, clubMatchesPlayed: p.clubMatchesPlayed, internationalsPlayed: p.internationalsPlayed });
      await input.turn();
    });
    await lease(saveId);
    const { summary } = await repo.commit({
      saveId, kind: "AUTO", title, expectedRevision: saved.revision, state: step.state, ownerId: input.ownerId, now: input.now(),
      updatedAt: input.isoNow(), archives: step.archives, rosterPacks: step.rosterPacks,
    });
    return viewOf(saveId, step.state, summary);
  }

  function userMatchOf(saved: TieredCareerSaveState): TieredView["userMatch"] {
    const setup = prepareTieredUserMatch({ state: saved, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER });
    return setup && { fixtureId: setup.fixtureId, suggested: [...setup.suggested.playerIds], unavailable: [...setup.unavailableIds], order: tieredSaveHasUserOrder(saved) ? orderFor(saved, setup.suggested) : null };
  }

  /** Plain words for the simulation's refusal of a picked XI. */
  function xiProblem(error: unknown): Error {
    const code = error instanceof Error ? error.message : "";
    const words = code.includes("NO_KEEPER") ? "Your XI needs a wicketkeeper."
      : code.includes("TOO_FEW_BOWLERS") ? "Your XI needs at least five players who can bowl, besides the keeper."
      : code.includes("NOT_ELEVEN") ? "Pick exactly 11 players."
      : code.includes("XI_ORDER") ? "The keeper must be a wicketkeeper in your XI, and the captain must be in your XI."
      : code.includes("UNAVAILABLE") ? "A player on international duty cannot be picked."
      : null;
    return words ? new Error(words) : error instanceof Error ? error : new Error("The XI could not be picked.");
  }

  /** The club's next match with the picked XI, in the policy's order or (with `order`) the user's. */
  function setupOf(saved: TieredCareerSaveState, playerIds: readonly string[], order?: TieredUserOrder) {
    let setup;
    try {
      setup = prepareTieredUserLineUp({ state: saved, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER, playerIds, order });
    } catch (error) {
      throw xiProblem(error);
    }
    if (!setup) throw new Error("The next match day has no fixture for your club to play.");
    return setup;
  }

  /** The remembered order filled in for an XI (the computer's own when nothing is remembered), with the words for the page. */
  function orderFor(saved: TieredCareerSaveState, computer: T20TeamSelection): TieredOrderView {
    const remembered = tieredSaveUserOrder(saved);
    const clubCaptainId = tieredSaveClubCaptain(saved);
    const eleven = { ...computer, ...fillTieredUserOrder({ remembered, computer, clubCaptainId }) };
    const picked = new Set(computer.playerIds);
    const names = new Map(tieredSaveOpening(shown(saved)).lifecycle.activeWorld.players.map((p) => [p.playerId, p.name]));
    const name = (id: string) => names.get(id) ?? id;
    const known = new Set(remembered?.battingOrder ?? []);
    const used = computer.playerIds.some((id) => known.has(id));
    const notes = used ? eleven.playerIds.flatMap((id, i) => (known.has(id) ? [] : [`${name(id)} is not in your remembered order and bats ${i + 1}.`])) : [];
    const keeper = remembered?.keeperId ?? null;
    if (keeper !== null && picked.has(keeper) && keeper !== computer.keeperId) notes.push(`${name(keeper)} keeps, as you last chose.`);
    if (keeper !== null && !picked.has(keeper)) notes.push(`Your keeper, ${name(keeper)}, is not in this eleven, so ${name(eleven.keeperId)} keeps.`);
    if (clubCaptainId !== null && !picked.has(clubCaptainId)) {
      notes.push(`Your club captain, ${name(clubCaptainId)}, is not in this eleven, so ${name(eleven.captainId)} ${eleven.captainId === remembered?.standInCaptainId ? "stands in" : "is suggested"} as captain.`);
    }
    return { eleven, suggested: computer, remembered: used, forgets: used && eleven.playerIds.join() !== computer.playerIds.join(), notes };
  }

  function contextOf(saved: TieredCareerSaveState): ViewContext {
    return { opening: tieredSaveOpening(saved), progress: isTieredMatchDaySave(saved) ? saved.progress : null, nationPack: packOf(saved), finished: isTieredSeasonFinished(saved) };
  }

  function nextClubDate(ctx: ViewContext): string | null {
    const clubId = ctx.opening.controlledTeamId;
    const last = ctx.progress?.lastPlayedDate ?? null;
    const dates = ctx.opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures)
      .filter((f) => (f.homeTeamId === clubId || f.awayTeamId === clubId) && (last === null || f.matchDayDate > last)).map((f) => f.matchDayDate).sort();
    return dates[0] ?? null;
  }

  /**
   * Finished seasons are read from their rows only when a screen asks (stage 3C keeps them out of the loaded state).
   * Only what a screen shows from them is kept, not the records, so memory does not grow with the career.
   */
  const internationalCache = new Map<string, SeasonPlayerStats[]>();
  const historyCache = new Map<string, HistoryRowView>();
  let hallReader: TieredHallReader | null = null;
  const finishedRecord = (saveId: string, ref: { seasonId: string; recordSha256: string }): Promise<CompletedTieredSeasonRecord> =>
    repo.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256);
  async function openSave(): Promise<{ saveId: string; saved: TieredCareerSaveState }> {
    const saveId = await activeSaveId();
    if (saveId === null) throw new Error("No three-tier career is open.");
    const loaded = await loadSave(saveId);
    if (!loaded) throw new Error("The three-tier career could not be found.");
    await ready(saveId, loaded.state);
    return { saveId, saved: loaded.state };
  }

  /**
   * Stage 5A: a kept tier match of the current season, replayed from its archive row with the eight-team career's
   * checked replay. Read only: no lease is taken and nothing is written. Stage 7A (owner item 65): the verified session
   * stays here, in the worker; the page gets the replay as text and asks `why` for each ball it wants explained.
   */
  let lastReplay: { saveId: string; stateSha256: string; fixtureId: string; session: T20Session; umpired: { session: RosterT20SessionV4; pack: StagedRosterPack } | null; hidden: ReadonlySet<string>; swap: (<T>(value: T) => T) | null } | null = null;

  async function replayedMatch(fixtureId: string) {
    const { saveId, saved } = await openSave();
    const ctx = contextOf(saved);
    const completion = ((ctx.progress?.tierCompletions.flat() ?? []) as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed).find((c) => c.fixtureId === fixtureId);
    if (!completion || !ctx.progress!.keepRecords.some((r) => r.fixtureId === fixtureId && r.keepsArchive)) {
      throw new Error("The ball-by-ball record of this match was not kept in this save.");
    }
    const archive = await repo.loadMatchEventArchive(saveId, fixtureId, completion, ctx.opening.currentSeason.modelHash);
    const pack = archive && "rosterPackSha256" in archive ? await repo.loadRosterPack(saveId, archive.rosterPackSha256) : null;
    if (!archive || !pack) throw new Error("The ball-by-ball record of this match could not be read from the save.");
    // ADR 054: a V27 career's matches have umpires and reviews, and so a replay of their own.
    const umpired = isTieredReviewsArchive(archive) ? replayTieredReviewsMatchEventArchive(archive, pack, completion as T20TierMatchCompletionV4) : null;
    const summary = umpired ?? replayCompletedLifecycleMatchEventArchive(archive, pack, completion as unknown as Parameters<typeof replayCompletedLifecycleMatchEventArchive>[2]);
    const names: Record<string, string> = {};
    const packWorld = usesLayer(saved) ? renamed(pack.world) : pack.world;
    for (const p of [...packWorld.players, ...packWorld.teams]) names["playerId" in p ? p.playerId : p.teamId] = p.name;
    const inMatch = new Set(summary.session.setup.teams.flatMap((t) => t.xi.map((p) => p.playerId)));
    const scouted = scoutedRatingsText(ctx, pack.world.players.filter((p) => inMatch.has(p.playerId)));
    const swap = usesLayer(saved) ? displayNameSwapper(displayNamesOf(pack.world, inMatch), new Set(["scouted", "fixtureId"])) : null;
    lastReplay = { saveId, stateSha256: saved.stateSha256, fixtureId, session: summary.session, umpired: umpired && { session: umpired.umpired, pack: umpired.pack }, hidden: new Set(Object.keys(scouted)), swap };
    const view = replayView(completion, summary, names, scouted, umpired && replayReviews(umpired.umpired));
    return { view: swap ? swap(view) : view, replayed: lastReplay };
  }

  async function replay(fixtureId: string): Promise<ReplayView> {
    return (await replayedMatch(fixtureId)).view;
  }

  /**
   * Stage 7A (owner item 65): explains one ball of a replayed match, as the eight-team viewer's "Why?" does, with the
   * true ratings of every player outside the user's squad removed before the answer leaves the worker.
   */
  async function why(fixtureId: string, sequence: number): Promise<ShownInspection> {
    const { saveId, saved } = await openSave();
    const replayed = lastReplay && lastReplay.saveId === saveId && lastReplay.stateSha256 === saved.stateSha256 && lastReplay.fixtureId === fixtureId
      ? lastReplay : (await replayedMatch(fixtureId)).replayed;
    // Owner item 67: the explainer is its own chunk, loaded the first time a player opens "Why?". It runs here, in the
    // worker, so the ratings are removed before the answer leaves it.
    const { explainTieredDelivery } = await import("./tiered-explainer.js");
    const inspection = explainTieredDelivery(replayed.umpired ?? replayed.session, sequence, (id) => replayed.hidden.has(id));
    return replayed.swap ? replayed.swap(inspection) : inspection;
  }

  /**
   * Step 6: the auction of a finished world state V12 season. Its set-up comes from running the rollover up to the
   * auction (about a second and a half), once per finished save; each decision then replays the auction from the
   * set-up and the decisions so far, which takes milliseconds. The decisions are kept in a settings row bound to the
   * save's hash and revision, so a reload resumes the auction at the same lot; the clock is the page's alone and never
   * reaches the engine (item 53).
   */
  let auctionCache: { saveId: string; stateSha256: string; setup: TieredAuctionSetup } | null = null;

  async function readAuctionProgress(saveId: string, saved: TieredCareerSaveState): Promise<TieredAuctionDecision[]> {
    const row = await input.store.readOnly(["settings"], (tx) => tx.get("settings", tieredAuctionProgressKey(saveId))) as { value?: unknown } | undefined;
    const parsed = TieredAuctionProgressV1Schema.safeParse(row?.value);
    return parsed.success && parsed.data.saveId === saveId && parsed.data.stateSha256 === saved.stateSha256 && parsed.data.revision === saved.revision
      ? [...parsed.data.decisions] : [];
  }

  /** Writes a settings row of the career, unless the career is gone (abandoned in another tab): then nothing is written. */
  const writeOwnSetting = (saveId: string, key: string, value: unknown): Promise<void> => input.store.readWrite(["games", "settings"], async (tx) => {
    if (value === null) tx.delete("settings", key);
    else if (await tx.get("games", saveId) !== undefined) tx.put("settings", { key, value });
    else throw new Error(GONE);
  });

  async function writeAuctionProgress(saveId: string, saved: TieredCareerSaveState, decisions: readonly TieredAuctionDecision[] | null): Promise<void> {
    const value: TieredAuctionProgressV1 | null = decisions && TieredAuctionProgressV1Schema.parse({
      progressVersion: TIERED_AUCTION_PROGRESS_VERSION, saveId, stateSha256: saved.stateSha256, revision: saved.revision, decisions: [...decisions],
    });
    await writeOwnSetting(saveId, tieredAuctionProgressKey(saveId), value);
  }

  /** The auction room after an optional decision; when the last decision ends the auction, the rollover is saved. */
  async function auctionStep(decision: TieredAuctionDecision | null): Promise<{ room: AuctionRoomView; view: TieredView | null }> {
    const { saveId, saved } = await openSave();
    if (!isTieredSeasonFinished(saved) || !isTieredMatchDaySave(saved) || !tieredSaveHasAuction(saved)) throw new Error("There is no auction to run now.");
    await lease(saveId);
    // Stage 7F: a world state V14 season reaches the auction only once the club's renewals are confirmed.
    let renewals: { decisions: readonly TieredRenewalDecision[] } | undefined;
    if (tieredSaveHasRenewals(saved)) {
      const chosen = await readRenewalProgress(saveId, saved);
      if (!chosen.confirmed) throw new Error("Confirm your club's renewals first. The auction room opens after them.");
      renewals = { decisions: chosen.decisions };
    }
    const engine = await import("./tiered-auction.js");
    if (!auctionCache || auctionCache.saveId !== saveId || auctionCache.stateSha256 !== saved.stateSha256) {
      const seen = previewTieredAuction({ state: saved as TieredMatchDayState, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER, auction: { run: engine.runTieredAuction, decisions: [] }, ...(renewals ? { renewals } : {}) });
      auctionCache = { saveId, stateSha256: saved.stateSha256, setup: seen.setup };
    }
    const setup = auctionCache.setup;
    let decisions = await readAuctionProgress(saveId, saved);
    let run = engine.runTieredAuction(setup, decisions);
    if (decision !== null) {
      if (!run.live) throw new Error("The auction is not waiting for a decision.");
      decisions = [...decisions, decision];
      run = engine.runTieredAuction(setup, decisions);
      await writeAuctionProgress(saveId, saved, decisions);
    }
    const opening = tieredSaveOpening(shown(saved));
    const teamName = (id: string) => opening.lifecycle.activeWorld.teams.find((t) => t.teamId === id)?.name ?? id;
    // Stage 8B (item 162): each lot shows only the traits the club knows (item 160), worked out here.
    const characterOf = "morale" in opening && "traitChanges" in opening.morale ? (id: string) => listCharacterText(opening, opening.controlledTeamId ?? "", id) ?? "" : undefined;
    const room = engine.auctionRoomView(usesLayer(saved) ? renamed(setup) : setup, run, decisions, opening.currentCalendarYear + 1, teamName, characterOf, clubFigures(contextOf(saved)));
    if (!run.complete) return { room, view: null };
    const loaded = (await repo.load(saveId))!;
    const closed = closeTieredWorldSeason({ state: saved as TieredMatchDayState, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER, auction: { run: engine.runTieredAuction, decisions }, ...(renewals ? { renewals } : {}) });
    await lease(saveId);
    const { summary } = await repo.commit({
      saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state: closed.state, ownerId: input.ownerId, now: input.now(),
      updatedAt: input.isoNow(), completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
    });
    await writeAuctionProgress(saveId, saved, null);
    if (renewals) await writeRenewalProgress(saveId, null);
    auctionCache = null;
    renewalCache = null;
    return { room, view: viewOf(saveId, closed.state, summary) };
  }

  /**
   * Stage 7F (items 107 to 112): the renewal screen of a finished world state V14 season. Its set-up (the limits and the
   * expiring players after the season's development) comes from running the rollover up to the renewals, once per
   * finished save. The user's choices are kept in a settings row bound to the save's hash and revision, saved on every
   * change, so a reload keeps them; the season is closed only by the auction room. Once confirmed they cannot change,
   * and only then is it shown who refused.
   */
  let renewalCache: { saveId: string; stateSha256: string; setup: TieredRenewalSetup } | null = null;

  async function readRenewalProgress(saveId: string, saved: TieredCareerSaveState): Promise<{ decisions: TieredRenewalDecision[]; confirmed: boolean }> {
    const row = await input.store.readOnly(["settings"], (tx) => tx.get("settings", tieredRenewalProgressKey(saveId))) as { value?: unknown } | undefined;
    const parsed = TieredRenewalProgressV1Schema.safeParse(row?.value);
    return parsed.success && parsed.data.saveId === saveId && parsed.data.stateSha256 === saved.stateSha256 && parsed.data.revision === saved.revision
      ? { decisions: parsed.data.decisions.map(([id, term]) => [id, term] as TieredRenewalDecision), confirmed: parsed.data.confirmed } : { decisions: [], confirmed: false };
  }

  async function writeRenewalProgress(saveId: string, value: TieredRenewalProgressV1 | null): Promise<void> {
    await writeOwnSetting(saveId, tieredRenewalProgressKey(saveId), value && TieredRenewalProgressV1Schema.parse(value));
  }

  /** Plain words for a set of choices that breaks a limit (item 111), or null. */
  function renewalProblem(setup: TieredRenewalSetup, decisions: readonly TieredRenewalDecision[]): string | null {
    const breach = tieredRenewalLimitBreach(setup, decisions);
    return breach === "CEILING" ? `Those renewals take next season's wages over ${setup.ceilingPercent}% of the wage budget ($${setup.ceilingK.toLocaleString("en-AU")}k). Let someone go or keep fewer.`
      : breach === "SQUAD" ? `Those renewals take the squad over ${setup.squadMax} players under contract. Let someone go.`
      : breach === "PLAYER" ? "Those choices do not match the club's expiring contracts." : null;
  }

  /** The renewal screen after an optional change: the choices so far (saved), and with `confirm` the final ones. */
  async function renewalsStep(change: { decisions: TieredRenewalDecision[]; confirm: boolean } | null): Promise<{ renewals: RenewalsView }> {
    const { saveId, saved } = await openSave();
    if (!isTieredSeasonFinished(saved) || !isTieredMatchDaySave(saved) || !tieredSaveHasRenewals(saved)) throw new Error("There are no renewals to decide now.");
    await lease(saveId);
    if (!renewalCache || renewalCache.saveId !== saveId || renewalCache.stateSha256 !== saved.stateSha256) {
      renewalCache = { saveId, stateSha256: saved.stateSha256, setup: previewTieredRenewals({ state: saved as TieredMatchDayState, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER }) };
    }
    const setup = renewalCache.setup;
    let chosen = await readRenewalProgress(saveId, saved);
    if (change !== null) {
      if (chosen.confirmed) throw new Error("Your renewals are already confirmed.");
      const decisions = [...change.decisions].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      const problem = renewalProblem(setup, decisions);
      if (problem) throw new Error(problem);
      chosen = { decisions, confirmed: change.confirm };
      await writeRenewalProgress(saveId, {
        progressVersion: TIERED_RENEWAL_PROGRESS_VERSION, saveId, stateSha256: saved.stateSha256, revision: saved.revision, decisions, confirmed: change.confirm,
      });
    }
    const opening = tieredSaveOpening(shown(saved));
    const clubName = opening.lifecycle.activeWorld.teams.find((t) => t.teamId === setup.managedTeamId)?.name ?? setup.managedTeamId;
    const names = new Map(opening.lifecycle.activeWorld.players.map((p) => [p.playerId, p.name]));
    return { renewals: renewalsView(usesLayer(saved) ? renamed(setup) : setup, chosen.decisions, chosen.confirmed, clubName, opening.currentCalendarYear + 1, (id) => names.get(id) ?? id, clubFigures(contextOf(saved))) };
  }

  async function lease(saveId: string) {
    if (damaged.has(saveId)) throw new Error(RECOVERY_READ_ONLY);
    if (!(await repo.acquireLease(saveId, input.ownerId, input.now()))) throw new Error("This career is open in another tab. Close it there to continue here.");
  }

  async function current(): Promise<TieredView | null> {
    const saveId = await activeSaveId();
    if (saveId === null) return null;
    const loaded = await loadSave(saveId);
    if (loaded) await ready(saveId, loaded.state);
    return loaded ? { ...viewOf(saveId, loaded.state, loaded.summary), ...(loaded.recovered && { recovered: true }) } : null;
  }

  /** Opens another saved career and makes it the one Continue resumes. One that cannot be read changes nothing. */
  async function openCareer(saveId: string): Promise<TieredView> {
    const loaded = await loadSave(saveId);
    if (!loaded) throw new Error(GONE);
    await ready(saveId, loaded.state);
    const view = { ...viewOf(saveId, loaded.state, loaded.summary), ...(loaded.recovered && { recovered: true }) };
    await writeOwnSetting(saveId, TIERED_ACTIVE_SAVE_KEY, saveId);
    openId = saveId;
    return view;
  }

  return {
    clubs,
    layerClubs,
    worldClubs,
    current,
    openCareer,

    /** Stage E2b: the saved three-tier player edit sets a new career can start from, with any reason one cannot. */
    async worldChoices(): Promise<TieredWorldChoice[]> {
      return (await tieredEditSets()).map((players) => {
        const set = wrapPlayerEditSet(players);
        const errors = checkWorldEditSet(world, set, nationPack).errors;
        return {
          editSetId: players.editSetId, label: players.label, mode: players.mode,
          development: worldEditDevelopmentNote({ mode: players.mode, ratingEdited: ratingEditedPlayerIds(world, players).length > 0 }),
          problems: errors.slice(0, 5).map((e) => e.message),
        };
      });
    },

    /**
     * Starts a new career with the club: a world state V28 career with the default names and no edit set (V27's with internationals between the eight real nations, owner decision 274), and otherwise a world state V27 career (the newest match engine with reviews, moments and tiredness; the better chasing captain in internationals and in the club matches the computer plays; the default names; the remembered batting order; stage 9B, wash-outs; stage E2b; stage 8C,
     * press; stage 8B, traits). With `names` "DEFAULT" it keeps the third name layer's reference, is shown with it, and
     * has the abilities list, the six star players, the three guests and the thirteen named cricketers (owner items 242 to 248, 272, 310, 311 and 423); otherwise it has the invented names and no star player. With `editSetId` it starts from that saved three-tier
     * player edit set (owner items 174 to 197), which is stored with the career.
     */
    async create(teamId: string, names?: "DEFAULT", editSetId?: string): Promise<TieredView> {
      const id = input.newId();
      const saveId = `tiered-${id}`;
      const withLayer = names === "DEFAULT";
      const worldEditSet = editSetId ? await chosenSet(editSetId) : null;
      if (withLayer) openLayer(await loadLayer(), worldEditSet);
      if (withLayer && !input.abilitiesBytes) throw new Error("The players' abilities could not be loaded.");
      const abilities = withLayer ? verifyTieredAbilitiesBytes(await input.abilitiesBytes!(), world) : null;
      // Owner decision 274: the default career plays its internationals between the eight real nations.
      const real = abilities && !worldEditSet ? await loadRealNations() : null;
      const created = createNewTieredWorldState({
        worldId: `world-${id}`, careerId: `career-${id}`, baseSeed: `lcxxvi-tiered-${id}`, startDate: TIERED_CAREER_START_DATE, world, nationPack: real ?? nationPack, controlledTeamId: teamId,
        worldStateVersion: real ? PERSISTENT_WORLD_STATE_V28_VERSION : PERSISTENT_WORLD_STATE_V27_VERSION, ...(abilities ? { nameLayer: "V3", abilities } : {}), ...(worldEditSet ? { worldEditSet } : {}),
      });
      const effective = worldEditSet ? applyWorldEditSet(world, worldEditSet) : world;
      const clubName = (withLayer ? careerLayer!.teams.get(teamId) : undefined) ?? effective.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
      await lease(saveId);
      const { summary } = await repo.commit({
        saveId, kind: "AUTO", title: `Three-tier career: ${clubName}`, expectedRevision: null,
        state: created.state, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(), rosterPacks: [created.seasonPack],
        ...(worldEditSet ? { worldEditSet } : {}),
      });
      if (worldEditSet) verifiedEdits.set(`${saveId}:${worldEditSet.worldEditSetSha256}`, worldEditSet);
      openId = saveId;
      return viewOf(saveId, created.state, summary);
    },

    /** Plays to the next match day and saves it, or, after the season's last day, runs the rollover and saves the next opening. */
    async advance(onProgress: (progress: TieredProgress) => void): Promise<TieredView> {
      const saveId = await activeSaveId();
      if (saveId === null) throw new Error("No three-tier career is open.");
      await lease(saveId);
      const loaded = await repo.load(saveId);
      if (!loaded) throw new Error("The three-tier career could not be found.");
      const saved = loaded.state;
      if (isTieredSeasonFinished(saved) && isTieredMatchDaySave(saved)) {
        // Step 6: a world state V12 season closes only through its auction (the auction room's last decision).
        if (tieredSaveHasRenewals(saved)) throw new Error("Your club's renewals come first. Review them, then open the auction room.");
        if (tieredSaveHasAuction(saved)) throw new Error("The pre-season auction comes first. Open the auction room.");
        const closed = closeTieredWorldSeason({ state: saved, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER });
        const { summary } = await repo.commit({
          saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state: closed.state, ownerId: input.ownerId, now: input.now(),
          updatedAt: input.isoNow(), completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
        });
        return viewOf(saveId, closed.state, summary);
      }
      return playDay(saveId, saved, loaded.summary.title, onProgress);
    },

    /** The batting order, keeper and captain the picked XI starts from, and the computer's own. Nothing is saved. */
    async suggestOrder(playerIds: readonly string[]): Promise<TieredOrderView> {
      const { saved } = await openSave();
      return orderFor(saved, setupOf(saved, playerIds).computer);
    },

    /**
     * Stage 4C: the launch of the club's next tier fixture with the picked XI, for the match screen (the eight-team
     * career's launch V5 fields with the tier, `LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED`). Nothing is saved.
     *
     * Stage 9B (plan section 6.6): when the fixture is a wash-out there is no match to launch. The day is played and
     * saved as `advance` does, and the answer is the abandonment and the new view. The eleven is checked first either
     * way, so nothing before the start tells a wash-out from a match.
     *
     * Without `order` the XI plays in the order the career remembers, as `suggestOrder` fills it in (the computer's when
     * nothing is remembered). `orders` in the answer are the computer's order for the XI and the remembered one, if any.
     */
    async prepareMatch(playerIds: readonly string[], onProgress: (progress: TieredProgress) => void = () => undefined, order?: TieredUserOrder): Promise<
      { launch: Record<string, unknown>; scouted: Record<string, string>; displayNames: DisplayNames | null; orders: { suggested: string[]; remembered: string[] | null } } | { abandoned: string; view: TieredView }
    > {
      const { saveId, saved } = await openSave();
      if (damaged.has(saveId)) throw new Error(RECOVERY_READ_ONLY);
      const { computer, setup } = setupOf(saved, playerIds, order);
      const start = orderFor(saved, computer);
      const mine = order ? setup.selections.find((s) => s.teamId === computer.teamId)! : start.eleven;
      if (tieredUserMatchWashedOut(saved)) {
        await lease(saveId);
        const view = await playDay(saveId, saved, (await repo.load(saveId))!.summary.title, onProgress, { playerIds: mine.playerIds, order: mine });
        return { abandoned: view.results.flat().find((line) => line.fixtureId === setup.fixtureId)!.text, view };
      }
      const { tierId, suggested: _s, unavailableIds: _u, gameId, ...rest } = setup;
      void _s; void _u;
      const launch = {
        // ADR 054: a world state V27 career's launch also names the moment and the starting tiredness the career gave the match (`rest`).
        launchVersion: setup.moment ? "LC_CAREER_USER_MATCH_LAUNCH_V8_TIERED_REVIEWS" : "LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED", ...rest, saveId, matchGameId: gameId, selections: setup.selections.map((s) => (s.teamId === mine.teamId ? mine : s)),
        managedTeamId: tieredSaveOpening(saved).controlledTeamId, tierId,
      };
      // Stage 7A (owner item 65): the user's club's ranges for the other eleven, for the match screen's "Why?".
      const otherIds = new Set(setup.selections.filter((s) => s.teamId !== launch.managedTeamId).flatMap((s) => s.playerIds));
      const scouted = scoutedRatingsText(contextOf(saved), setup.rosterPack.world.players.filter((p) => otherIds.has(p.playerId)));
      // The name layer: the names the match screen shows for this match's two clubs, swapped on the page (the launch,
      // its roster pack and the match worker keep the fictional names, so no hash changes).
      const sides = new Set(setup.selections.map((s) => s.teamId));
      const inMatch = new Set(setup.rosterPack.world.teams.filter((t) => sides.has(t.teamId)).flatMap((t) => t.squadIds));
      for (const s of setup.selections) for (const id of s.playerIds) inMatch.add(id);
      const displayNames = usesLayer(saved) ? { ...displayNamesOf(setup.rosterPack.world, inMatch), ...brightonIn(setup) } : null;
      return { launch, scouted, displayNames, orders: { suggested: computer.playerIds, remembered: start.remembered ? start.eleven.playerIds : null } };
    },

    /**
     * Stage 4C: applies a match the user finished on the match screen and saves the match day. If the fixture was
     * already played (left to the computer, or the season moved on), nothing changes and the answer says so.
     */
    async applyMatch(launch: { saveId: string; fixtureId: string }, session: unknown, onProgress: (progress: TieredProgress) => void): Promise<{ applied: boolean; view: TieredView }> {
      const { saveId, saved } = await openSave();
      if (launch.saveId !== saveId) throw new Error("The finished match belongs to another career.");
      const loaded = (await repo.load(saveId))!;
      const progress = isTieredMatchDaySave(saved) ? saved.progress : null;
      const done = ((progress?.tierCompletions.flat() ?? []) as readonly TieredSeasonCompletion[]).find((c) => c.fixtureId === launch.fixtureId);
      const playable = prepareTieredUserMatch({ state: saved, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER });
      if (done || playable?.fixtureId !== launch.fixtureId) {
        return { applied: done?.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V2" || (done?.completionVersion === "LC_T20_TIER_MATCH_COMPLETION_V4" && done.source === "USER_MATCH"), view: viewOf(saveId, saved, loaded.summary) };
      }
      await lease(saveId);
      const step = await playTieredWorldToNextMatchDayAsync({ state: saved, nationPack: packOf(saved), pressOfficer: PRESS_OFFICER, reviewCaptain: captainReviews, userMatch: { fixtureId: launch.fixtureId, session } }, async (p) => {
        onProgress({ date: p.date, clubMatchesPlayed: p.clubMatchesPlayed, internationalsPlayed: p.internationalsPlayed });
        await input.turn();
      });
      await lease(saveId);
      const { summary } = await repo.commit({
        saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state: step.state, ownerId: input.ownerId, now: input.now(),
        updatedAt: input.isoNow(), archives: step.archives, rosterPacks: step.rosterPacks,
      });
      return { applied: true, view: viewOf(saveId, step.state, summary) };
    },

    /**
     * Stage 7A: the user's standing scouting order (item 58), bought at the next pre-season if the cash covers it. Saved
     * at once, at the same revision, as the cash top-up setting is.
     */
    async setScouting(level: string): Promise<TieredView> {
      const { saveId, saved } = await openSave();
      const parsed = ScoutingLevelSchema.safeParse(level);
      if (!parsed.success) throw new Error("That is not a scouting level.");
      if (!("scouting" in tieredSaveOpening(saved))) throw new Error("This career was saved before scouting.");
      await lease(saveId);
      const loaded = (await repo.load(saveId))!;
      const state = withTieredUserScoutingSetting(saved, parsed.data);
      const { summary } = await repo.commit({
        saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(),
      });
      return viewOf(saveId, state, summary);
    },

    /**
     * Stage 7D (items 93 to 95): buys scouting targets for the user's club at a season opening, 50k each from club cash,
     * within the slots of this season's level. Saved at once, at the same revision, as the scouting order is.
     */
    async setTargets(playerIds: string[]): Promise<TieredView> {
      const { saveId, saved } = await openSave();
      if (isTieredMatchDaySave(saved) || !tieredSaveHasTargets(saved)) throw new Error("Targets can be bought only at a season opening, in a career with targeted scouting.");
      let state: TieredCareerSaveState;
      try {
        state = buyTieredUserScoutingTargets(saved, playerIds);
      } catch (error) {
        const code = error instanceof Error ? error.message : "";
        throw new Error(code.includes("CASH") ? "The club's cash does not cover those targets."
          : code.includes("SLOTS") ? "That is more targets than this season's scouting level allows."
          : "Those players cannot be targeted.");
      }
      await lease(saveId);
      const loaded = (await repo.load(saveId))!;
      const { summary } = await repo.commit({
        saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(),
      });
      return viewOf(saveId, state, summary);
    },

    /**
     * Stage 7D: upgrades a career saved before targeted scouting (world state V12) to V13, at a season opening, when the
     * user asks (as item 78). Everything else is kept; no club holds a target until one is bought. There is no way back.
     */
    /**
     * Stage 7F (item 113): upgrades a career saved before the renewal screen (world state V13) to V14, at a season
     * opening, when the user asks. From this season's end the user decides the club's own expiring contracts; until
     * then nothing changes. Never done without the user asking; there is no way back.
     */
    addRenewals: (): Promise<TieredView> => upgrade(PERSISTENT_WORLD_STATE_V13_VERSION, (s) => migrateTieredWorldStateV13ToV14(s as PersistentWorldStateV13),
      "The renewal screen can be added only to a career saved before it, at a season opening."),

    /**
     * Stage 8A (item 135): upgrades a career saved before morale (world state V14) to V15, at a season opening, when the
     * user asks. Morale is worked out from last season's saved record and squads; without them the upgrade is refused
     * with the reason and the career stays as it is. Never done without the user asking; there is no way back.
     */
    async addMorale(): Promise<TieredView> {
      const refusal = "Morale can be added only to a career saved before it, at a season opening.";
      const { saveId, saved } = await openSave();
      if (isTieredMatchDaySave(saved) || saved.worldStateVersion !== PERSISTENT_WORLD_STATE_V14_VERSION) throw new Error(refusal);
      const source = saved.currentSeasonNumber > 1 ? await lastSeasonSource(saveId, saved) : null;
      const unread = "Morale cannot be added to this career: last season's saved results or squads could not be read. The career is unchanged and can be played as before.";
      if (saved.currentSeasonNumber > 1 && !source) throw new Error(unread);
      return upgrade(PERSISTENT_WORLD_STATE_V14_VERSION, (s) => {
        try { return migrateTieredWorldStateV14ToV15(s as PersistentWorldStateV14, nationPack, source); } catch { throw new Error(unread); }
      }, refusal);
    },

    /**
     * Stage 8B (item 161): upgrades a career saved before traits (world state V15 or V16) to V17, at a season opening,
     * when the user asks. Every player gets five traits, drawn as at a career's start; morale, captains, friends and
     * rivals stay as they are, and the name layer is kept. Never done without the user asking; there is no way back.
     */
    async addTraits(): Promise<TieredView> {
      const refusal = "Personality traits can be added only to a career saved before them, at a season opening.";
      const { saved } = await openSave();
      const from = saved.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION ? PERSISTENT_WORLD_STATE_V16_VERSION : PERSISTENT_WORLD_STATE_V15_VERSION;
      return upgrade(from, (s) => migrateTieredWorldStateV15OrV16ToV17(s as PersistentWorldStateV15 | PersistentWorldStateV16), refusal);
    },

    /**
     * Stage 8C (item 173, Q10): upgrades a career saved before press conferences (world state V17) to V18, at a season
     * opening, when the user asks. Morale, traits, captains, friends and rivals are unchanged. No way back.
     */
    addPress: (): Promise<TieredView> => upgrade(PERSISTENT_WORLD_STATE_V17_VERSION, (s) => migrateTieredWorldStateV17ToV18(s as PersistentWorldStateV17),
      "Press conferences can be added only to a career saved before them, at a season opening."),

    /**
     * Stage 9B (item 206, Q9): upgrades a career saved before wash-outs (world state V18 or V19) to V20, at a season
     * opening, when the user asks. V18 to V19 is a label only, so a V18 career takes both steps at once. Nothing else
     * changes, and there is no way back.
     */
    async addWeather(): Promise<TieredView> {
      const { saved } = await openSave();
      const from = saved.worldStateVersion === PERSISTENT_WORLD_STATE_V18_VERSION ? PERSISTENT_WORLD_STATE_V18_VERSION : PERSISTENT_WORLD_STATE_V19_VERSION;
      return upgrade(from, (s) => migrateTieredWorldStateV19ToV20(from === PERSISTENT_WORLD_STATE_V18_VERSION ? migrateTieredWorldStateV18ToV19(s as PersistentWorldStateV18) : s as PersistentWorldStateV19),
        "Wash-outs can be added only to a career saved before them, at a season opening.");
    },

    /**
     * Owner item 239: upgrades a career saved before the remembered batting order (world state V20) to V21, at a season
     * opening, when the user asks. Nothing is remembered yet and nothing else changes. No way back.
     */
    addOrder: (): Promise<TieredView> => upgrade(PERSISTENT_WORLD_STATE_V20_VERSION, (s) => migrateTieredWorldStateV20ToV21(s as PersistentWorldStateV20),
      "The remembered batting order can be added only to a career with wash-outs saved before it, at a season opening."),

    /**
     * Stage 8C: the user's answers to the club's open press conference (one per question, 0 to 2), or the assistant's
     * when `answers` is null. Saved at once as the next revision; nothing is played.
     */
    async answerPress(answers: number[] | null): Promise<TieredView> {
      const { saveId, saved } = await openSave();
      const open = pressView(saved)?.open ?? null;
      if (!open) throw new Error("There is no press conference to answer now.");
      let state: TieredCareerSaveState;
      try {
        state = answerTieredPress(saved, answers, PRESS_OFFICER);
      } catch {
        throw new Error("Choose one answer for each question.");
      }
      await lease(saveId);
      const loaded = (await repo.load(saveId))!;
      const { summary } = await repo.commit({
        saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(),
      });
      return viewOf(saveId, state, summary);
    },

    /** Stage 8A (item 130): names the club's captain, at a season opening. */
    async nameCaptain(playerId: string): Promise<TieredView> {
      const { saveId, saved } = await openSave();
      if (isTieredMatchDaySave(saved) || !tieredSaveHasMorale(saved)) throw new Error("The captain can be named only at a season opening.");
      let state: TieredCareerSaveState;
      try {
        state = nameTieredUserClubCaptain(saved, playerId);
      } catch {
        throw new Error("Only a player in your squad can be captain.");
      }
      await lease(saveId);
      const loaded = (await repo.load(saveId))!;
      const { summary } = await repo.commit({
        saveId, kind: "AUTO", title: loaded.summary.title, expectedRevision: saved.revision, state, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(),
      });
      return viewOf(saveId, state, summary);
    },

    addTargets: (): Promise<TieredView> => upgrade(PERSISTENT_WORLD_STATE_V12_VERSION, (s) => migrateTieredWorldStateV12ToV13(s as PersistentWorldStateV12),
      "Targeted scouting can be added only to a career saved before it, at a season opening."),

    /**
     * Stage 7A: upgrades a career saved before scouting (world state V10) to scouting (V11), at a season opening, when
     * the user asks. Every club starts at the cheapest level with nothing seen. Never done without the user asking.
     */
    addScouting: (): Promise<TieredView> => upgrade(PERSISTENT_WORLD_STATE_V10_VERSION, (s) => migrateTieredWorldStateV10ToV11(s as PersistentWorldStateV10),
      "Scouting can be added only to a career saved before it, at a season opening."),

    /**
     * Step 6 (owner decision 78): upgrades a career saved before the auction (world state V11) to V12, at a season
     * opening, when the user asks. The scouting, balances and ledgers are kept as they are; the first auction is at the
     * end of this season. Never done without the user asking; there is no way back.
     */
    addAuction: (): Promise<TieredView> => upgrade(PERSISTENT_WORLD_STATE_V11_VERSION, (s) => migrateTieredWorldStateV11ToV12(s as PersistentWorldStateV11),
      "The pre-season auction can be added only to a career saved before it, at a season opening."),

    /** The open career as a file, or with `which` that saved career, which is only read. */
    async exportCareer(onProgress: (done: number, total: number) => void, which?: string): Promise<{ fileName: string; bytes: Uint8Array }> {
      const saveId = which ?? await activeSaveId();
      if (saveId === null) throw new Error("No three-tier career is open.");
      // Stage 7A.0 (owner decision 62): the export and import code is its own chunk, loaded the first time it is needed.
      const { exportPortableCurrentStreamed } = await import("@lcxxvi/persistence/tiered-portable");
      const bytes = await exportPortableCurrentStreamed(repo, saveId, input.isoNow(), { onArchive: async (done, total) => { onProgress(done, total); if (done % 25 === 0) await input.turn(); } });
      return { fileName: `${saveId}.lcxxvi-world`, bytes };
    },

    async importCareer(bytes: Uint8Array | Blob, onProgress: (done: number, total: number) => void): Promise<TieredView> {
      const id = input.newId();
      const saveId = `tiered-${id}`;
      const { importPortableStreamed } = await import("@lcxxvi/persistence/tiered-portable");
      // Stage E2b: a career from an edit set is refused before it is stored unless its set re-applies to this build's world.
      const checkWorldEdit = (state: TieredCareerSaveState, set: WorldEditSetV1 | null) => {
        if (tieredSaveOpening(state).worldIdentity.worldIdentityVersion === PERSISTENT_WORLD_IDENTITY_V3_VERSION) verifiedEdits.set(`${saveId}:${verifyEdit(state, set).worldEditSetSha256}`, set!);
      };
      const { summary, state } = await importPortableStreamed(repo, bytes, { saveId, title: "Imported three-tier career", ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow(), checkWorldEdit,
        // Stage 9B: every finished season and the save's own matches are checked against their wash-out draws.
        checkWashouts: { record: assertTieredRecordWashouts, state: assertTieredSaveWashouts },
      }, {
        onArchive: async (done, total) => { onProgress(done, total); if (done % 25 === 0) await input.turn(); },
      });
      openId = saveId;
      // Stage 5F: the view is of the state the import checked and stored; loading it straight back would only add a
      // second copy of the career while the import's own memory is still being freed.
      await ready(saveId, state);
      return viewOf(saveId, state, summary);
    },

    /** Continues the open career, whose newest save is damaged, from its earlier save in a new copy. The original is only read. */
    async recoverCopy(onProgress: (done: number, total: number) => void): Promise<TieredView> {
      const from = await activeSaveId();
      if (from === null) throw new Error("No three-tier career is open.");
      const { copyRecoveredSave } = await import("@lcxxvi/persistence/tiered-portable");
      const { summary, state } = await copyRecoveredSave(repo, from, { saveId: `tiered-${input.newId()}`, ownerId: input.ownerId, now: input.now(), updatedAt: input.isoNow() }, {
        onArchive: async (done, total) => { onProgress(done, total); if (done % 25 === 0) await input.turn(); },
      });
      openId = summary.saveId;
      await ready(summary.saveId, state);
      return viewOf(summary.saveId, state, summary);
    },

    /** Whether the open career is the copy recovered from that one, which is still damaged. */
    copiedFrom: async (sourceId: string): Promise<boolean> => isRecoveredCopyOf(repo, (await activeSaveId()) ?? "", sourceId),

    /** Stage 4B: a player's profile. Each finished season's internationals are read from its record, once a session. */
    async player(playerId: string, onProgress: (done: number, total: number) => void): Promise<PlayerProfileView> {
      const { saveId, saved } = await openSave();
      const ctx = contextOf(shown(saved));
      const refs = ctx.opening.completedSeasons;
      const finished: SeasonPlayerStats[][] = [];
      for (const [i, ref] of refs.entries()) {
        const key = `${saveId}:${ref.recordSha256}`;
        let stats = internationalCache.get(key);
        if (!stats) {
          onProgress(i, refs.length);
          stats = finishedSeasonInternationals(await finishedRecord(saveId, ref));
          internationalCache.set(key, stats);
          await input.turn();
        }
        finished.push(stats);
      }
      // Stage 8A (items 136 and 137): morale only for the club's own player; a friend elsewhere by band only.
      const morale: ProfileMoraleView | null = profileMoraleView(shown(saved), ctx.opening.controlledTeamId ?? "", playerId);
      const entry = usesLayer(saved) && !layer!.stars.has(playerId) ? layer!.data.players.find((p) => p.playerId === playerId) : undefined;
      const listed: ListedPlayerView | null = entry
        ? { playerId, listedPlayerId: entry.listedPlayerId, competition: entry.competition, gender: entry.gender, contractStatus: entry.contractStatus, nameModified: entry.nameModified } : null;
      // Stage 8B (item 162): the own player's traits; another club's player's known traits only (item 160).
      const traits: ProfileTraitsView | null = profileTraitsView(ctx.opening, ctx.opening.controlledTeamId ?? "", playerId);
      return { ...playerProfileView(ctx, playerId, finished, nextClubDate(ctx)), morale, listed, traits };
    },

    /** Stage 4B: the finished seasons, each read from its record when the history screen opens. */
    async history(onProgress: (done: number, total: number) => void): Promise<HistoryRowView[]> {
      const { saveId, saved } = await openSave();
      const ctx = contextOf(shown(saved));
      const rows: HistoryRowView[] = [];
      for (const [i, ref] of ctx.opening.completedSeasons.entries()) {
        const key = `${saveId}:${ref.recordSha256}`;
        let row = historyCache.get(key);
        if (!row) {
          onProgress(i, ctx.opening.completedSeasons.length);
          row = historyRow(ctx, await finishedRecord(saveId, ref), ctx.opening.controlledTeamId);
          historyCache.set(key, row);
          await input.turn();
        }
        rows.push(row);
      }
      return rows;
    },

    /** Item 294, phase 2: the Hall of Fame. Its code is its own chunk, and its sums are held for the session. */
    async hall(onProgress: (done: number, total: number) => void): Promise<TieredHallView> {
      const { saveId, saved } = await openSave();
      hallReader ??= (await import("./tiered-hall.js")).createTieredHall(repo, nationPack, input.turn);
      return hallReader.read(saveId, saved, tieredSaveOpening(shown(saved)), usesLayer(saved) ? layer!.players : new Map(), onProgress);
    },

    replay,
    why,

    /** Step 6: the auction room as it stands (`decision` null), or after the user's bid (B) or drop-out (D). */
    auction: auctionStep,

    /** Stage 7F: the renewal screen as it stands (`change` null), or after the user's choices (saved; final with `confirm`). */
    renewals: renewalsStep,

    /** A stable fingerprint of the open save, for the browser tests' reload check. */
    async fingerprint(): Promise<string | null> {
      const saveId = await activeSaveId();
      if (saveId === null) return null;
      const loaded = await repo.load(saveId);
      return loaded ? canonicalJson([loaded.summary.stateSha256, loaded.summary.revision]) : null;
    },
  };
}
