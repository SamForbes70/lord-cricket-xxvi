import React from "react";
import type { WorldPack } from "@lcxxvi/contracts";
import { pitchVerdict } from "@lcxxvi/projections";
import "./pitch-inspection.css";

export type PitchInspectionProps = {
  ground: WorldPack["grounds"][number] | undefined;
  format: "T20" | "ODI" | "RED_BALL";
  /** Stage 9A: where the panel is shown, for the weather line (exhibition set-up by default). */
  setting?: "EXHIBITION" | "CAREER";
};

/**
 * Stage 9A (A2): the weather line. Limited-overs rain exists since Stage 14 as its own opt-in exhibitions, and a
 * red-ball match shows an uncertain forecast and offers the weather check during play, so the old "disabled" and
 * "no forecast" words were out of date.
 */
export function weatherLine(format: PitchInspectionProps["format"], setting: PitchInspectionProps["setting"] = "EXHIBITION"): string {
  if (setting === "CAREER") return "Career matches are played without rain.";
  if (format === "RED_BALL") return "It stays dry unless you check the weather during play. The match screen gives a rough forecast, and a check between overs can bring a rain delay.";
  return "This match is played without rain. Rain-shortened T20 and one-day matches are played from Rain and reviews on the title screen.";
}

export function PitchInspection({ ground, format, setting = "EXHIBITION" }: PitchInspectionProps) {
  return <section className="pitch-inspection" aria-label="Pitch and conditions" aria-live="polite">
    <h3>Pitch and conditions</h3>
    {ground ? <>
      <p><strong>{ground.name}</strong> · fictional ground</p>
      {(() => {
        const verdict = pitchVerdict(ground.pitchPrior.seamBp, ground.pitchPrior.turnBp);
        return <p className="pitch-verdict" data-testid="pitch-verdict" data-tendency={verdict.tendency}><strong>{verdict.headline}.</strong> {verdict.detail}</p>;
      })()}
      {/* Pavilion B5: model limits are for the curious, not part of reading the pitch. */}
      <details className="technical-details">
        <summary>The numbers behind this</summary>
        <dl className="pitch-inspection-values">
          <div><dt>Help for seam</dt><dd>{Math.round(ground.pitchPrior.seamBp / 100)} out of 100</dd></div>
          <div><dt>Help for spin</dt><dd>{Math.round(ground.pitchPrior.turnBp / 100)} out of 100</dd></div>
        </dl>
        <p>50 is neutral; higher numbers give bowlers more help. Both can change as the pitch wears.</p>
        <p>A damp pitch, uneven bounce or a slow outfield make no difference in this game yet.</p>
      </details>
      <p data-testid="pitch-weather-line">{weatherLine(format, setting)}</p>
    </> : <p>Pitch details are unavailable for this ground.</p>}
  </section>;
}
