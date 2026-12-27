import type {
  InMatchTacticalAssistantView,
  PreMatchBriefing,
  TacticalPresetOption,
} from "@lcxxvi/contracts";
import { isCalledBall, standingOrderOf } from "@lcxxvi/contracts/ball-record";
import { PITCH_HEADLINE, PLAN_HELD_BACK } from "@lcxxvi/projections";
import type { Action } from "./protocol.js";
import { HIDDEN_PLAN, NOTHING_HIDDEN, type HiddenPlans } from "./other-side-plans.js";
import { OPPOSITION_CAPTAIN_NOTE } from "./side-control.js";
import { NoValue } from "../NoValue.js";
import { enumLabel, roleLabel } from "../display-labels.js";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

type SpellPlan = InMatchTacticalAssistantView["spellReviews"][number]["acceptedPlan"];
/** ADR 051: where the bowler chose the ball, the plan had no length: `primaryLength` is the length most of the spell was meant to be. */
const bowlerChose = (plan: SpellPlan) => plan.primaryVariationId === PLAN_HELD_BACK || standingOrderOf(plan.primaryVariationId) !== null
  || (isCalledBall(plan.primaryVariationId) && plan.primaryVariationId !== "stock");
function spellPlanText(plan: SpellPlan): string {
  const length = enumLabel(plan.primaryLength), rest = `${enumLabel(plan.primaryLine)} · ${enumLabel(plan.primaryEffort)} effort`;
  if (plan.primaryVariationId === PLAN_HELD_BACK) return `Mostly ${length.toLowerCase()} length. Their plan is not shown.`;
  if (!bowlerChose(plan)) return `${length} length · ${rest} (${plan.primaryVariationId})`;
  const order = standingOrderOf(plan.primaryVariationId);
  return `${order === null ? "Balls called" : order.order === "bowlers-choice" ? "Bowler's choice" : "Spell plan"}, mostly ${length.toLowerCase()} length · ${rest}`;
}

const CONDITION_LABEL: Record<string, string> = {
  FRESH: "Fresh",
  READY: "Ready",
  WORKED: "Tiring",
  TIRED: "Tired",
};

export function PreMatchBriefingPanel({
  briefing,
  defaultOpen = false,
  focusTeamId = null,
}: {
  briefing: PreMatchBriefing;
  defaultOpen?: boolean;
  focusTeamId?: string | null;
}) {
  const orderedTeams =
    focusTeamId && briefing.teams[1].teamId === focusTeamId
      ? [briefing.teams[1], briefing.teams[0]]
      : [briefing.teams[0], briefing.teams[1]];
  const orderedObservations =
    focusTeamId && briefing.teams[1].teamId === focusTeamId
      ? [briefing.opponentObservations[1], briefing.opponentObservations[0]]
      : [briefing.opponentObservations[0], briefing.opponentObservations[1]];

  return (
    <details
      className="tactical-disclosure"
      data-testid="prematch-briefing-panel"
      open={defaultOpen || undefined}
    >
      <summary>
        Pre-match briefing (optional): {briefing.ground.groundName} ·{" "}
        {PITCH_HEADLINE[briefing.ground.pitchTendency]}
      </summary>
      <div className="tactical-disclosure-body">
        <div className="tactical-briefing-grid">
          <div className="tactical-card" data-testid="prematch-pitch-card">
            <h3>The pitch and the rules</h3>
            <p>
              <strong>{PITCH_HEADLINE[briefing.ground.pitchTendency]}.</strong> {briefing.ground.pitchSummary}
            </p>
            <p>{briefing.ground.formatRulesSummary}</p>
            <details className="technical-details">
              <summary>The numbers behind this</summary>
              <p>
                Help for seam {Math.round(briefing.ground.seamBp / 100)} and for spin{" "}
                {Math.round(briefing.ground.turnBp / 100)} out of 100, where 50 is neutral.
              </p>
              <p>{briefing.ground.modelLimitsDisclosure}</p>
            </details>
          </div>

          {orderedTeams.map((team, idx) => {
            const opp = orderedObservations[idx]!;
            return (
              <div
                key={team.teamId}
                className="tactical-card"
                data-testid={`prematch-team-card-${team.teamId}`}
              >
                <h3>{team.teamName}: the side and the opposition</h3>
                <p>{team.balanceSummary}</p>
                <p>
                  <strong>Opposition ({opp.opponentTeamName}):</strong>
                </p>
                <ul className="tactical-bullet-list">
                  {opp.observations.map((obs, obsIdx) => (
                    <li key={obsIdx}>{obs}</li>
                  ))}
                </ul>
                <details className="tactical-subdisclosure">
                  <summary>
                    Who is available and how fresh they are ({team.players.length} players)
                  </summary>
                  <div className="table-wrap">
                    <table className="tactical-table">
                      <thead>
                        <tr>
                          <th>Player</th>
                          <th>XI</th>
                          <th>Role</th>
                          <th>Bat</th>
                          <th>Bowl</th>
                          <th>Fatigue</th>
                          <th>Condition</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.players.map((p) => (
                          <tr key={p.playerId}>
                            <td>{p.name}</td>
                            <td>{p.selectedInXI ? "XI" : <NoValue />}</td>
                            <td>{roleLabel(p.role)}</td>
                            <td>{p.batHand === "L" ? "Left" : "Right"}</td>
                            <td>{p.bowlingStyle ? enumLabel(p.bowlingStyle) : <NoValue />}</td>
                            <td>{Math.round(p.fatigueBp / 100)}%</td>
                            <td>
                              {CONDITION_LABEL[p.conditionBand] ?? p.conditionBand}
                              {p.readinessDelta !== 0
                                ? ` (${p.readinessDelta > 0 ? `+${p.readinessDelta}` : p.readinessDelta})`
                                : ""}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
}

export function InMatchTacticalAssistantPanel({
  assistant,
  phase,
  busy,
  strikerId,
  activeBowlerId,
  bowlingTeamId,
  ownSide = { batting: true, bowling: true },
  hidden = NOTHING_HIDDEN,
  onApplyAction,
}: {
  assistant: InMatchTacticalAssistantView;
  phase: string;
  busy: boolean;
  strikerId: string | null;
  activeBowlerId: string | null;
  bowlingTeamId: string | null;
  /** Which sides' plans the person may set; the computer captain sets the other side's (own-side controls). */
  ownSide?: { batting: boolean; bowling: boolean };
  /** The other captain's plans, which are never marked as in use or named. */
  hidden?: HiddenPlans;
  onApplyAction: (action: Action) => void;
}) {
  const battingPresets = assistant.presets.filter(
    (p) => p.commandKind === "SET_BATTING_PLAN",
  );
  const bowlingPresets = assistant.presets.filter(
    (p) => p.commandKind === "SET_BOWLING_PLAN",
  );
  const fieldPresets = assistant.presets.filter(
    (p) => p.commandKind === "SET_FIELD",
  );

  const inUse = (preset: TacticalPresetOption) =>
    preset.activeNow && !(preset.commandKind === "SET_BATTING_PLAN" ? hidden.batting : preset.commandKind === "SET_BOWLING_PLAN" && hidden.bowling);
  const presetAllowed = (preset: TacticalPresetOption) =>
    preset.commandKind === "SET_BATTING_PLAN" ? ownSide.batting : ownSide.bowling;
  function triggerPreset(preset: TacticalPresetOption) {
    if (busy || phase !== "READY" || !presetAllowed(preset)) return;
    if (preset.commandKind === "SET_BATTING_PLAN" && preset.battingPatch && strikerId) {
      onApplyAction({
        kind: "SET_BATTING_PLAN",
        payload: {
          playerId: strikerId,
          aggression: preset.battingPatch.aggression,
          intent: preset.battingPatch.intent,
        },
      });
      return;
    }
    if (
      preset.commandKind === "SET_BOWLING_PLAN" &&
      preset.bowlingPatch &&
      activeBowlerId
    ) {
      onApplyAction({
        kind: "SET_BOWLING_PLAN",
        payload: {
          bowlerId: activeBowlerId,
          line: preset.bowlingPatch.line,
          length: preset.bowlingPatch.length,
          effort: preset.bowlingPatch.effort,
          variationId: preset.bowlingPatch.variationId,
        },
      });
      return;
    }
    if (preset.commandKind === "SET_FIELD" && preset.fieldSlots && bowlingTeamId) {
      onApplyAction({
        kind: "SET_FIELD",
        payload: {
          teamId: bowlingTeamId,
          fieldSlots: preset.fieldSlots,
        },
      });
      return;
    }
    void preset;
  }

  return (
    <section
      className="panel tactical-assistant"
      aria-labelledby="tactical-assistant-heading"
      data-testid="inmatch-tactical-assistant"
    >
      <h2 id="tactical-assistant-heading">Tactics briefing</h2>

      <div className="tactical-situation-bar" data-testid="tactical-situation-bar">
        <div>
          <strong>{assistant.situation.phaseLabel}</strong> ·{" "}
          {assistant.situation.fieldRestrictionLabel}
        </div>
        <div>{assistant.situation.scoreContextLabel}</div>
        <div>
          {assistant.situation.pitchSummaryLabel} ·{" "}
          {assistant.situation.activeBowlerWorkloadLabel}
        </div>
      </div>

      {phase === "READY" && assistant.presets.length > 0 && (
        <details className="tactical-disclosure" data-testid="tactical-presets">
          <summary>
            Ready-made plans ({assistant.presets.filter((p) => p.contextualMatch).length} suit this moment)
          </summary>
          <div className="tactical-disclosure-body">
            <small>
              Each one sets a plan you could set yourself, with no hidden bonus. The separate
              controls are in this tab. To let the computer captain help, use the Settings tab.
            </small>
            {[
              { title: "Batting plans for the batter on strike", list: battingPresets },
              { title: "Bowling plans", list: bowlingPresets },
              { title: "Fields allowed in these overs", list: fieldPresets },
            ]
              .filter((group) => group.list.length > 0)
              .map((group) => (
                <div key={group.title} className="tactical-preset-group">
                  <h3>{group.title}</h3>
                  <div className="tactical-preset-grid">
                    {group.list.map((preset) => (
                      <div
                        key={preset.presetId}
                        className={`tactical-preset-card${preset.contextualMatch ? " contextual" : ""}${inUse(preset) ? " active" : ""}`}
                        data-testid={`preset-card-${preset.presetId}`}
                      >
                        <div className="tactical-preset-header">
                          <strong>{preset.label}</strong>
                          <span className="tactical-badges">
                            {preset.contextualMatch && (
                              <span className="tactical-badge fit">Suits now</span>
                            )}
                            {inUse(preset) && (
                              <span className="tactical-badge active">In use</span>
                            )}
                          </span>
                        </div>
                        {preset.contextualReason && (
                          <small className="tactical-context-reason">
                            {preset.contextualReason}
                          </small>
                        )}
                        <p>
                          <strong>When:</strong> {preset.whenToUse}
                        </p>
                        <p>
                          <strong>The cost:</strong> {preset.tradeOff}
                        </p>
                        <button
                          type="button"
                          disabled={busy || inUse(preset) || !presetAllowed(preset)}
                          data-testid={`apply-preset-${preset.presetId}`}
                          onClick={() => triggerPreset(preset)}
                        >
                          {inUse(preset) ? `In use: ${preset.label}` : `Apply: ${preset.label}`}
                        </button>
                        {!presetAllowed(preset) && (
                          <small className="control-owner-note">{OPPOSITION_CAPTAIN_NOTE}.</small>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </details>
      )}

      <details className="tactical-disclosure" data-testid="tactical-control-guide">
        <summary>What each control does</summary>
        <div className="tactical-disclosure-body">
          <div className="table-wrap">
            <table className="tactical-table">
              <thead>
                <tr>
                  <th>Control</th>
                  <th>Now</th>
                  <th>What it gives you</th>
                  <th>What it costs</th>
                </tr>
              </thead>
              <tbody>
                {assistant.controlGuide.map((item) => (
                  <tr key={item.controlId} data-testid={`control-guide-${item.controlId}`}>
                    <td>
                      <strong>{item.label}</strong>
                    </td>
                    <td>{(item.side === "BATTING" && hidden.batting) || (item.side === "BOWLING" && hidden.bowling) ? HIDDEN_PLAN : item.currentSetting}</td>
                    <td>{item.upside}</td>
                    <td>{item.tradeOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>

      <div className="tactical-spell-section" data-testid="spell-outcome-reviews">
        <h3>Each spell: the plan and what happened</h3>
        {assistant.spellReviews.length === 0 ? (
          <p className="tactical-empty">
            Once a ball is bowled, each spell is listed here with its plan beside what happened.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="tactical-table">
              <thead>
                <tr>
                  <th>Spell</th>
                  <th>Plan</th>
                  <th>Figures</th>
                  <th>Length and contact</th>
                  <th>In short</th>
                </tr>
              </thead>
              <tbody>
                {assistant.spellReviews.slice(0, 8).map((sp) => (
                  <tr key={sp.spellId} data-testid={`spell-review-${sp.spellId}`}>
                    <td>
                      <strong>{sp.bowlerName}</strong>
                      <small>
                        Innings {sp.inningsIndex + 1}, spell {sp.spellNumberInInnings},{" "}
                        {sp.startOver === sp.endOver ? `over ${sp.startOver}` : `overs ${sp.startOver} to ${sp.endOver}`} ·{" "}
                        {sp.status === "COMPLETED"
                          ? "Finished"
                          : sp.status === "BETWEEN_OVERS"
                            ? "Between overs"
                            : "Bowling now"}
                      </small>
                    </td>
                    <td>
                      {spellPlanText(sp.acceptedPlan)}
                      {/* No field was kept for a spell that shows none anywhere, so nothing is said about it. */}
                      {sp.acceptedPlan.latestRingFielders + sp.acceptedPlan.latestBoundaryFielders + sp.acceptedPlan.latestCloseCatchers > 0 && <small>
                        Field: {sp.acceptedPlan.latestRingFielders} in the ring,{" "}
                        {sp.acceptedPlan.latestBoundaryFielders} out,{" "}
                        {sp.acceptedPlan.latestCloseCatchers} slip
                        {sp.acceptedPlan.latestCloseCatchers === 1 ? "" : "s"}
                      </small>}
                    </td>
                    <td>
                      <strong>
                        {sp.outcomes.wickets}/{sp.outcomes.runsConceded} from {sp.outcomes.oversDisplay}{" "}
                        {sp.outcomes.legalBalls === 6 ? "over" : "overs"}
                      </strong>
                      <small>
                        {sp.outcomes.economyX100 !== null && `${(sp.outcomes.economyX100 / 100).toFixed(2)} an over · `}
                        {plural(sp.outcomes.dots, "dot")} · {plural(sp.outcomes.singles, "single")} ·{" "}
                        {plural(sp.outcomes.fours, "four")} · {plural(sp.outcomes.sixes, "six", "sixes")}
                      </small>
                    </td>
                    <td>
                      {sp.outcomes.intendedLengthMatches} of {sp.outcomes.intendedLengthEvaluatedBalls} on the length {bowlerChose(sp.acceptedPlan) ? "meant" : "you wanted"}
                      <small>
                        Along the ground {sp.outcomes.trajectories.GROUND}, in the air{" "}
                        {sp.outcomes.trajectories.AERIAL}, edged {sp.outcomes.trajectories.EDGE}, no contact{" "}
                        {sp.outcomes.trajectories.NO_CONTACT}. Fielders: {plural(sp.outcomes.fieldOutcomes.STOP, "stop")},{" "}
                        {plural(sp.outcomes.fieldOutcomes.CATCH, "catch", "catches")},{" "}
                        {plural(sp.outcomes.fieldOutcomes.DROP, "drop")}.
                      </small>
                    </td>
                    <td>{sp.factualSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {assistant.battingStintReviews.length > 0 && (
          <details className="tactical-subdisclosure" data-testid="batting-stint-reviews">
            <summary>
              Each batter: the plan and what happened ({assistant.battingStintReviews.length})
            </summary>
            <div className="table-wrap">
              <table className="tactical-table">
                <thead>
                  <tr>
                    <th>Batter</th>
                    <th>Plan</th>
                    <th>Innings</th>
                    <th>In short</th>
                  </tr>
                </thead>
                <tbody>
                  {assistant.battingStintReviews.slice(0, 12).map((st) => (
                    <tr key={st.stintId} data-testid={`batting-stint-${st.stintId}`}>
                      <td>
                        <strong>
                          {st.playerName}
                          {st.dismissed ? "" : "*"}
                        </strong>
                        <small>Innings {st.inningsIndex + 1}</small>
                      </td>
                      <td>
                        Aggression {st.acceptedPlan.primaryAggression} of 4 ·{" "}
                        {enumLabel(st.acceptedPlan.primaryIntent)}
                      </td>
                      <td>
                        {st.outcomes.runs} from {plural(st.outcomes.ballsFaced, "ball")}
                        <small>
                          {plural(st.outcomes.dots, "dot")} · {plural(st.outcomes.singles, "single")} ·{" "}
                          {plural(st.outcomes.boundaries, "boundary", "boundaries")}
                        </small>
                      </td>
                      <td>{st.factualSummary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
