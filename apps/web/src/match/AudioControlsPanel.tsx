import { useState, useSyncExternalStore } from "react";
import type { AudioPreferences } from "@lcxxvi/contracts";
import { SupportLink } from "../about/support.js";
import { setVoicesWanted, voicesWanted, watchVoices } from "./voices-setting.js";
import type { AmbienceRecord, AudioManagerSnapshot } from "./audio-manager.js";

export type AudioControlsPanelProps = {
  readonly preferences: AudioPreferences;
  readonly snapshot: AudioManagerSnapshot;
  readonly onChangePreferences: (next: AudioPreferences) => void;
  readonly onUnlockAudio: () => void;
  readonly onUiInteract?: (caption: string) => void;
  /** P1 item 4: the player's crowd bed switch (per browser, never in a save). */
  readonly ambienceEnabled?: boolean;
  readonly onChangeAmbience?: (on: boolean) => void;
  /** False where the screen shows the caption itself (the live match, beside the ground). */
  readonly showCaption?: boolean;
};

const PHASE_WORDS: Record<AmbienceRecord["phase"], string> = {
  OFF: "no live match",
  POWERPLAY: "powerplay",
  MIDDLE: "middle overs",
  DEATH: "death overs",
  TIGHT_CHASE: "close chase",
  SESSION: "steady session",
};

/** Plain words for the crowd bed's state, shown in the mixer. */
export function ambienceLabel(record: AmbienceRecord): string {
  switch (record.status) {
    case "PLAYING":
      return `Playing (${PHASE_WORDS[record.phase]})`;
    case "OFF":
      return record.enabled ? "Off (no live match)" : "Off (switched off)";
    case "MUTED_OR_ZERO_VOLUME":
      return "Silent (muted or crowd volume at zero)";
    case "AWAITING_GESTURE":
      return "Waiting for a click or key press";
    case "BACKGROUND_TAB_SUPPRESSED":
      return "Paused while this tab is in the background";
    case "UNAVAILABLE":
      return "Unavailable in this browser";
  }
}

function statusLabel(
  preferences: AudioPreferences,
  snapshot: AudioManagerSnapshot,
): string {
  if (preferences.muted) return "Muted, with captions";
  if (snapshot.degradedReason) return "No sound here, captions only";
  if (!snapshot.playbackArmed) return "Sound starts with your first click or key press";
  if (snapshot.lastStatus === "EXPIRED_FAST_FORWARD") return "Playing fast, so some sounds are skipped";
  if (snapshot.lastStatus === "BACKGROUND_TAB_SUPPRESSED") return "Paused while this tab is in the background";
  return "Sound is on";
}

/**
 * Shown, not announced: what a screen reader hears after each ball is the match screen's own sentence (match-announcer,
 * ball-announcement.ts), so the caption is not a live region and a ball is never said twice.
 */
export function AudioCaption({ caption }: { caption: AudioManagerSnapshot["lastCaption"] }) {
  return (
    <p className="audio-caption-banner" data-testid="audio-caption-banner">
      <strong>Caption:</strong>{" "}
      {caption ? caption : "What you would hear is written here, even with the sound off."}
    </p>
  );
}

export function AudioControlsPanel({
  preferences,
  snapshot,
  onChangePreferences,
  onUnlockAudio,
  onUiInteract,
  ambienceEnabled = true,
  onChangeAmbience,
  showCaption = true,
}: AudioControlsPanelProps) {
  const [controlsOpen, setControlsOpen] = useState(false);
  const voices = useSyncExternalStore(watchVoices, voicesWanted, voicesWanted);

  function update(patch: Partial<AudioPreferences>, feedbackCaption: string) {
    onUnlockAudio();
    onChangePreferences({
      ...preferences,
      ...patch,
    });
    onUiInteract?.(feedbackCaption);
  }

  return (
    <section
      className="audio-presentation-bar"
      aria-label="Audio and captions"
      data-testid="match-audio-panel"
      data-moment-sting={
        snapshot.lastMomentSting
          ? `${snapshot.lastMomentSting.kind}:${snapshot.lastMomentSting.mode}:${snapshot.lastMomentSting.status}`
          : undefined
      }
      data-last-sound={
        snapshot.lastSound
          ? `${snapshot.lastSound.cueKind}:${snapshot.lastSound.variant}:${snapshot.lastSound.status}`
          : undefined
      }
      data-last-sound-bell={snapshot.lastSound?.withOverBell ? "true" : undefined}
      data-ambience={`${snapshot.ambience.status}:${snapshot.ambience.phase}`}
    >
      <div className="audio-bar-top">
        <div className="audio-bar-actions">
          <button
            type="button"
            className={preferences.muted ? "secondary" : "primary"}
            aria-pressed={preferences.muted}
            onClick={() =>
              update(
                { muted: !preferences.muted },
                preferences.muted ? "Audio unmuted" : "Audio muted",
              )
            }
          >
            {preferences.muted ? "Sound: Muted" : "Sound: On"}
          </button>
          <button
            type="button"
            className="secondary"
            aria-expanded={controlsOpen}
            onClick={() => {
              onUnlockAudio();
              setControlsOpen((open) => !open);
            }}
          >
            {controlsOpen ? "Hide sound controls" : "Sound controls"}
          </button>
          <span className="audio-status-pill" data-testid="audio-status-pill">
            {statusLabel(preferences, snapshot)}
          </span>
        </div>
      </div>

      {showCaption && preferences.captionsEnabled && <AudioCaption caption={snapshot.lastCaption} />}

      {snapshot.degradedReason && (
        <p className="audio-fallback-note" role="status" data-testid="audio-fallback-note">
          {snapshot.degradedReason}
        </p>
      )}

      {controlsOpen && (
        <div className="audio-mixer-drawer" data-testid="audio-mixer-drawer">
          <div className="audio-sliders-grid">
            <label>
              Crowd volume ({preferences.crowdVolume}%)
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="Crowd volume"
                value={preferences.crowdVolume}
                onChange={(e) =>
                  update({ crowdVolume: Number(e.target.value) }, "Crowd volume updated")
                }
              />
            </label>
            <label>
              Effects volume ({preferences.effectsVolume}%)
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="Effects volume"
                value={preferences.effectsVolume}
                onChange={(e) =>
                  update({ effectsVolume: Number(e.target.value) }, "Effects volume updated")
                }
              />
            </label>
            <label>
              Commentary narration volume ({preferences.commentaryVolume}%)
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="Commentary narration volume"
                value={preferences.commentaryVolume}
                onChange={(e) =>
                  update(
                    { commentaryVolume: Number(e.target.value) },
                    "Commentary narration volume updated",
                  )
                }
              />
            </label>
            <label>
              Interface volume ({preferences.interfaceVolume}%)
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="Interface volume"
                value={preferences.interfaceVolume}
                onChange={(e) =>
                  update({ interfaceVolume: Number(e.target.value) }, "Interface volume updated")
                }
              />
            </label>
          </div>
          <div className="audio-toggles-row">
            <label className="check-label">
              <input
                type="checkbox"
                aria-label="Mute all audio"
                checked={preferences.muted}
                onChange={(e) =>
                  update(
                    { muted: e.target.checked },
                    e.target.checked ? "All audio muted" : "All audio unmuted",
                  )
                }
              />{" "}
              Mute all audio (silent mode)
            </label>
            <label className="check-label">
              <input type="checkbox" aria-label="Commentators' voices" checked={voices} onChange={(e) => setVoicesWanted(e.target.checked)} />{" "}
              Dot and Barney speak (Lively commentators)
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                aria-label="Speech narration"
                checked={preferences.narrationEnabled}
                onChange={(e) =>
                  update(
                    { narrationEnabled: e.target.checked },
                    e.target.checked ? "Speech narration enabled" : "Speech narration disabled",
                  )
                }
              />{" "}
              Read each ball aloud when Dot and Barney are off (your computer's voice)
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                aria-label="Show audio captions"
                checked={preferences.captionsEnabled}
                onChange={(e) =>
                  update(
                    { captionsEnabled: e.target.checked },
                    e.target.checked ? "Audio captions shown" : "Audio captions hidden",
                  )
                }
              />{" "}
              Show audio captions
            </label>
            {onChangeAmbience && (
              <label className="check-label">
                <input
                  type="checkbox"
                  aria-label="Crowd ambience"
                  checked={ambienceEnabled}
                  onChange={(e) => {
                    onUnlockAudio();
                    onChangeAmbience(e.target.checked);
                    onUiInteract?.(e.target.checked ? "Crowd ambience on" : "Crowd ambience off");
                  }}
                />{" "}
                Crowd ambience under live play (follows crowd volume)
              </label>
            )}
          </div>
          <p className="meta" data-testid="audio-ambience-status">
            Crowd ambience: {ambienceLabel(snapshot.ambience)}
          </p>
          <p className="meta">Where the sounds come from: <SupportLink /></p>
        </div>
      )}
    </section>
  );
}
