import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { matchEngineHonesty, matchEngineName } from "../match/model-label.js";

/**
 * The one place for model names, record checks and diagnostics (owner's playability brief, task 4). Screens keep their
 * own technical notes as `SupportNotes`, which draw nothing until the About and support page is open; then they appear
 * on that page, still working, because the screen the player came from stays loaded behind it.
 */
export const ABOUT_ROUTE = "#about";

let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();
export function setSupportSlot(element: HTMLElement | null): void {
  slot = element;
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Technical notes that belong to a screen but are read on the About and support page. */
export function SupportNotes({ title, children }: { title: string; children: ReactNode }) {
  const target = useSyncExternalStore(subscribe, () => slot);
  return target && createPortal(<section className="career-panel" aria-label={title}><h3>{title}</h3>{children}</section>, target);
}

export function SupportLink() {
  return <a href={ABOUT_ROUTE}>About and support</a>;
}

/** Which engine plays the cricket and how far to trust it, in words, with the way to the full statement. */
export function EngineNote({ modelId, lead, testId, className }: { modelId: string | null | undefined; lead: string; testId: string; className?: string }) {
  return <p className={className} data-testid={testId} data-engine={modelId ?? ""}>{lead} {matchEngineName(modelId)}. {matchEngineHonesty(modelId)} <SupportLink /></p>;
}
