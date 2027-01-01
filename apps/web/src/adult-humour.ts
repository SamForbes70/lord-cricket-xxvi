/**
 * Owner request 23: the game is for adults. "Adult humour" on the Settings page, and whether the notice on the title screen
 * has been read. Both are kept in this browser, in no save, and neither changes a match (docs/pavilion/step13/ADULT_TUNING.md).
 */
const KEY = "lcxxvi-adult-humour";
const NOTICE_KEY = "lcxxvi-adult-notice-read";
const watchers = new Set<() => void>();
const read = (key: string, blocked: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return blocked;
  }
};
const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* a preference only; the default applies next time */
  }
};
/** On unless it has been switched off. */
export const adultHumour = (): boolean => read(KEY, "on") !== "off";
export function setAdultHumour(on: boolean): void {
  write(KEY, on ? "on" : "off");
  for (const watcher of watchers) watcher();
}
export function watchAdultHumour(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
}
/** With storage blocked it counts as read, like the sound question: the game does not keep asking. */
export const adultNoticeRead = (): boolean => read(NOTICE_KEY, "1") === "1";
export const markAdultNoticeRead = (): void => write(NOTICE_KEY, "1");
