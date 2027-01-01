import { useEffect, useState } from "react";

/**
 * The career screen's loading screen (docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md). Opening the career waits on this
 * browser's own storage, and a browser can hold that storage for many seconds while it clears or writes other site
 * data. Rather than "Loading" with nothing else, the screen says which step it is waiting for and for how long, and
 * after a while what may be holding it, and offers a reload. It changes nothing itself.
 */
export type CareerBootPhase = "STORAGE" | "CAREER" | "SAVES";

/** Seconds before the step and the time waited are shown, and before the possible cause and Reload are shown. */
export const BOOT_PROGRESS_AFTER_MS = 3_000;
export const BOOT_SLOW_AFTER_MS = 15_000;

const PHASE_TEXT: Record<CareerBootPhase, string> = {
  STORAGE: "Waiting for this browser's saved game storage to open",
  CAREER: "Loading your career from this browser's storage",
  SAVES: "Reading the list of saved careers",
};

/** When this page started opening the career screen; one clock for the storage check and the career's own loading. */
let bootStartedAt: number | null = null;
function bootStart(): number {
  if (bootStartedAt === null) bootStartedAt = performance.now();
  return bootStartedAt;
}

/** Restarts the clock, for a later visit to the career screen in the same page. */
export function resetCareerBootClock(): void {
  bootStartedAt = null;
}

function useElapsedMs(): number {
  const [now, setNow] = useState(() => performance.now());
  const startedAt = bootStart();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(performance.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, now - startedAt);
}

export function CareerBootStatus({ phase }: { phase: CareerBootPhase }) {
  const elapsedMs = useElapsedMs();
  const seconds = Math.floor(elapsedMs / 1_000);
  const showProgress = elapsedMs >= BOOT_PROGRESS_AFTER_MS;
  const slow = elapsedMs >= BOOT_SLOW_AFTER_MS;
  return (
    <main className="career-shell" data-testid="career-boot-status" data-boot-phase={phase}>
      <p>Loading Lord Penwright KC Cricket 2027…</p>
      <div role="status">
        {showProgress && (
          <p data-testid="career-boot-step">
            {PHASE_TEXT[phase]}. <span aria-hidden="true">{seconds} seconds so far.</span>
          </p>
        )}
        {slow && (
          <p data-testid="career-boot-slow">
            This is taking longer than it should. A browser can hold its storage while it
            clears or writes other site data, and a long career takes longer to load. This screen changes nothing itself. You
            can keep waiting, or reload the page.
          </p>
        )}
      </div>
      {slow && (
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      )}
    </main>
  );
}
