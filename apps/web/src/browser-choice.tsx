import { useSyncExternalStore } from "react";

/** A choice about how things are shown, kept in this browser and never in a save. */
export function browserChoice<T extends string>(key: string, label: string, choices: readonly (readonly [T, string])[], usual: T) {
  let chosen = usual;
  const read = (): T => {
    try { const v = localStorage.getItem(key); return choices.find(([id]) => id === v)?.[0] ?? usual; } catch { return chosen; }
  };
  const subscribe = (tell: () => void) => { window.addEventListener(key, tell); return () => window.removeEventListener(key, tell); };
  const use = (): T => useSyncExternalStore(subscribe, read, read);
  /** The choice as a list, the same wherever settings are shown. */
  const Select = () => <select aria-label={label} value={use()} onChange={(event) => {
      chosen = event.currentTarget.value as T;
      try { localStorage.setItem(key, chosen); } catch { /* Storage refused: the choice lasts for this page only. */ }
      window.dispatchEvent(new Event(key));
    }}>{choices.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>;
  return { use, Select };
}
