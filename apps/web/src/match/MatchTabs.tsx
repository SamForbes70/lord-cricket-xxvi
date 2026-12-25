import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * The one-screen match's tabs. The ground is the first tab and the screen's resting place; every other tab takes the
 * same region, so the score and the controls never move. Every panel stays mounted (hidden), so a half-made plan or an
 * open disclosure survives a look at the scorecard.
 */
export type MatchTab = "ground" | "report" | "tactics" | "field" | "scorecard" | "commentary" | "analysis" | "settings" | "saves";

const TABS: readonly { id: MatchTab; label: string; key?: string }[] = [
  { id: "ground", label: "Ground" },
  { id: "report", label: "Report" },
  { id: "tactics", label: "Tactics" },
  { id: "field", label: "Field", key: "F" },
  { id: "scorecard", label: "Scorecard", key: "S" },
  { id: "commentary", label: "Commentary" },
  { id: "analysis", label: "Analysis" },
  { id: "settings", label: "Settings" },
  { id: "saves", label: "Saves" },
];

/**
 * Shows a button's key beside it. The hint is drawn by the stylesheet from `data-key`, so the button's name stays the
 * words on it; `aria-keyshortcuts` on the button carries the key to assistive technology.
 */
export function Keyed({ hint, children }: { hint?: string | undefined; children: ReactNode }) {
  return <span className="keyed" data-key={hint}>{children}</span>;
}

export function MatchTabList({ tab, onSelect, report, keys }: { tab: MatchTab; onSelect: (tab: MatchTab) => void; report: boolean; keys: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const shown = TABS.filter((item) => item.id !== "report" || report);
  // On a phone the row of tabs scrolls sideways: keep the chosen one in sight, without moving the page.
  useEffect(() => {
    const row = list.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row || !chosen || row.scrollWidth <= row.clientWidth) return;
    const box = chosen.getBoundingClientRect();
    const frame = row.getBoundingClientRect();
    if (box.left < frame.left) row.scrollLeft -= frame.left - box.left + 16;
    else if (box.right > frame.right) row.scrollLeft += box.right - frame.right + 16;
  }, [tab]);
  function onKeyDown(event: KeyboardEvent) {
    const at = shown.findIndex((item) => item.id === tab);
    const next = event.key === "ArrowRight" ? at + 1 : event.key === "ArrowLeft" ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? shown.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const item = shown[(next + shown.length) % shown.length]!;
    onSelect(item.id);
    document.getElementById(`match-tab-${item.id}`)?.focus({ preventScroll: true });
  }
  return (
    <div ref={list} className="match-tabs" role="tablist" aria-label="Match sections" data-testid="match-tabs" onKeyDown={onKeyDown}>
      {shown.map((item) => (
        <Keyed key={item.id} hint={keys ? item.key : undefined}>
          <button type="button" role="tab" id={`match-tab-${item.id}`} aria-controls={`match-panel-${item.id}`} aria-selected={tab === item.id}
            aria-keyshortcuts={keys ? item.key : undefined} tabIndex={tab === item.id ? 0 : -1} onClick={() => onSelect(item.id)}>{item.label}</button>
        </Keyed>
      ))}
    </div>
  );
}

export function MatchTabPanel({ id, tab, children }: { id: MatchTab; tab: MatchTab; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`match-panel-${id}`} className={`match-panel match-panel-${id}`} aria-label={`${TABS.find((item) => item.id === id)!.label} section`} tabIndex={0} hidden={tab !== id}>
      {children}
    </div>
  );
}

/** True on a phone or a narrow window, where the controls sit under the ground instead of beside it. */
export function useNarrowMatch(): boolean {
  const query = "(max-width: 899px)";
  const [narrow, setNarrow] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return undefined;
    const media = matchMedia(query);
    const onChange = () => setNarrow(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return narrow;
}
