import { createManagedMatchBindings, IndexedDbSaveRepository } from "@lcxxvi/persistence";

/**
 * "Leave and go to title": the way out of any stuck screen (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md).
 *
 * It never deletes a save, a career or a binding. On the match screen it stops the match worker at once (terminating
 * it, so a worker that has stopped answering cannot hold the match), gives back this tab's writer lease and moves the
 * active match pointer off the unfinished match, which is what "New exhibition" (BOOT fresh) and the title screen's new
 * match (CP12B) already do: the match stays in Saved games and the title's Continue no longer reopens it.
 *
 * A career match keeps the career rules. "Keep" leaves it exactly as it is (still the active match, still pending in
 * the career). "Abandon" takes the existing Abandon career match path: the binding is resolved as abandoned by the
 * player, the match is kept as a plain exhibition in Saved games and the career fixture stays unplayed.
 *
 * Every storage step is done from the page after the worker has stopped, so it works when the worker never answers.
 * Nothing new is stored: the notice for the title screen lives in this page's memory only.
 */

/** What the match screen has open, as it reports it. */
export type OpenMatch = { kind: "MATCH" | "CAREER"; title: string };
export type LeaveChoice = "KEEP" | "ABANDON_CAREER";

type OpenMatchProvider = { describe(): OpenMatch | null; stop(): void };
let provider: OpenMatchProvider | null = null;

/** The match screen registers itself while it is mounted. Returns the unregister function. */
export function registerOpenMatch(next: OpenMatchProvider): () => void {
  provider = next;
  return () => {
    if (provider === next) provider = null;
  };
}

/** The unfinished match open on this page, if any. */
export function describeOpenMatch(): OpenMatch | null {
  try {
    return provider?.describe() ?? null;
  } catch {
    return null;
  }
}

let notice: string | null = null;
/** The title screen takes the notice once, as it mounts. */
export function takeLeaveNotice(): string | null {
  const taken = notice;
  notice = null;
  return taken;
}
export function setLeaveNotice(text: string | null): void {
  notice = text;
}

export const LEFT_TO_TITLE_EVENT = "lcxxvi-left-to-title";
const WRITER_OWNER_KEY = "lcxxvi-writer-owner";
const CAREER_LAUNCH_KEY = "lcxxvi-career-match-launch";
const INSPECTING_KEY = "lcxxvi-inspecting-match";

/** Gives up on a storage step that does not finish, so this way out can never hang itself. */
function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Saved games did not answer in time.")), ms);
    work.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

function sessionGet(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function sessionRemove(key: string): void {
  try { sessionStorage.removeItem(key); } catch { /* nothing to tidy */ }
}

/** Sets the open match aside (or abandons a career match on request) and says what happened, in plain words. */
export async function setAsideOpenMatch(choice: LeaveChoice, storageTimeoutMs = 8_000): Promise<string | null> {
  const open = describeOpenMatch();
  // Stop the worker first: nothing it was doing can then write after the steps below.
  try { provider?.stop(); } catch { /* already stopped */ }
  sessionRemove(INSPECTING_KEY);
  if (!open) return null;
  const owner = sessionGet(WRITER_OWNER_KEY);
  try {
    const repository = new IndexedDbSaveRepository();
    const result = await withTimeout((async () => {
      const activeId = await repository.activeSaveId();
      if (!activeId) return "NONE" as const;
      if (owner) {
        try { await repository.releaseLease(activeId, owner); } catch { /* the lease expires on its own in 12 seconds */ }
      }
      if (open.kind === "CAREER" && choice === "KEEP") return "KEPT" as const;
      if (open.kind === "CAREER") {
        const save = (await repository.list()).find((row) => row.saveId === activeId);
        const gameId = save?.matchGameId;
        // The binding belongs to the career's own save lineage only, as in the match worker (bindableSave).
        if (gameId && (activeId === `auto:${gameId}` || activeId.startsWith("recovered-"))) {
          const bindings = createManagedMatchBindings(() => new Date().toISOString());
          const binding = await bindings.get(gameId);
          if (binding && binding.status === "PENDING") await bindings.resolve(gameId, "ABANDONED", "ABANDONED_BY_PLAYER");
        }
        sessionRemove(CAREER_LAUNCH_KEY);
      }
      await repository.setActiveSaveId(null);
      return open.kind === "CAREER" ? ("ABANDONED" as const) : ("SET_ASIDE" as const);
    })(), storageTimeoutMs);
    if (result === "NONE") return null;
    if (result === "KEPT")
      return "You left your career match. It is kept and still in progress, so Continue and your career take you back to it. If it is still stuck there, choose Leave and go to title again and pick Abandon the career match.";
    if (result === "ABANDONED")
      return "You abandoned the career match. The match is kept in Saved games as an exhibition, and the career fixture stays unplayed.";
    return `You left the match${open.title ? ` (${open.title})` : ""}. It is kept in Saved games on the match screen, and Continue no longer reopens it.`;
  } catch (error) {
    return `You left the match, but it could not be set aside: ${error instanceof Error ? error.message : "saved games could not be read"}. Nothing was deleted. If Continue takes you back to it, close every other window of the game and try again.`;
  }
}

/** The whole way out: stop, set aside, then the title screen with a note of what happened. */
export async function leaveToTitle(choice: LeaveChoice = "KEEP"): Promise<void> {
  const text = await setAsideOpenMatch(choice);
  setLeaveNotice(text ?? "You are back at the title screen. Nothing was changed or deleted.");
  try { window.dispatchEvent(new Event(LEFT_TO_TITLE_EVENT)); } catch { /* the hash change below still moves on */ }
  if (window.location.hash === "#title") window.dispatchEvent(new HashChangeEvent("hashchange"));
  else window.location.hash = "#title";
}
