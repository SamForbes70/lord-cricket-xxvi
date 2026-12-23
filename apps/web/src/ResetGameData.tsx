import { useState, type FocusEvent } from "react";
import { downloadBrowserBackup, scheduleReset } from "./reset-game-data.js";

const CONFIRM_WORD = "RESET";

/**
 * Settings above this section arrives in pieces (chunks, the career, storage figures). A piece that arrived between
 * mouse down and mouse up moved the button away, so the press did nothing. While the focus is in this section, which
 * typing the word needs, everything before it keeps the height it had (career.css clips the rest).
 */
function holdAbove({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) {
  const above = currentTarget.parentElement!.previousElementSibling as HTMLElement;
  // ":active": some browsers do not focus a pressed button, so the word's focus is simply lost; that press still counts.
  const hold = currentTarget.contains(relatedTarget) || currentTarget.matches(":focus-within,:active");
  above.style.height = hold ? `${above.offsetHeight}px` : "";
}

/**
 * Settings: the last resort when "Leave and go to title" is not enough (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md).
 * Two deliberate steps: type the word, then press the button. A backup download comes first unless it is turned off.
 */
export function ResetGameData() {
  const [backup, setBackup] = useState(true);
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState("");
  const [working, setWorking] = useState(false);
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD && !working;
  async function reset() {
    if (!ready) return;
    setWorking(true);
    try {
      if (backup) {
        setStatus("Making the backup file…");
        const name = await downloadBrowserBackup();
        setStatus(`Backup downloaded as ${name}. Clearing game data…`);
      } else {
        setStatus("Clearing game data…");
      }
      scheduleReset();
    } catch (error) {
      setWorking(false);
      setStatus(`The backup could not be made, so nothing was cleared. ${error instanceof Error ? error.message : ""}`.trim());
    }
  }
  return (
    <section className="reset-game-data panel" aria-labelledby="reset-game-data-heading" data-testid="reset-game-data" onFocus={holdAbove} onBlur={holdAbove}>
      <h2 id="reset-game-data-heading">Reset game data</h2>
      <p>
        The last resort if the game will not start or stays stuck after Leave and go to title. This clears every match,
        career, tournament, scenario record and setting this game keeps in this browser, then starts again at the title
        screen. It cannot be undone, apart from the backup below.
      </p>
      <label className="reset-backup">
        <input type="checkbox" checked={backup} disabled={working} onChange={(event) => setBackup(event.currentTarget.checked)} />{" "}
        Download a backup of all game data first (recommended)
      </label>
      <p className="muted">
        The backup is a plain copy of what is stored, kept as a file for recovery by hand. The game does not import it; to
        keep a match or career you can play again, export it from its own screen first.
      </p>
      <label>
        Type {CONFIRM_WORD} to confirm{" "}
        <input type="text" value={typed} disabled={working} autoComplete="off" spellCheck={false} onChange={(event) => setTyped(event.currentTarget.value)} />
      </label>{" "}
      <button type="button" disabled={!ready} onClick={() => void reset()}>
        Reset game data
      </button>
      <p role="status" data-testid="reset-game-data-status">{status}</p>
    </section>
  );
}
