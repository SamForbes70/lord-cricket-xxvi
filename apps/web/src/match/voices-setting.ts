/** Whether Dot and Barney are heard as well as read. Kept in the browser, on unless switched off; it changes no match. */
const KEY = "lcxxvi-commentators-voices";
const watchers = new Set<() => void>();
export const voicesWanted = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};
export function setVoicesWanted(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* a preference only; the default applies next time */
  }
  for (const watcher of watchers) watcher();
}
export function watchVoices(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
}
