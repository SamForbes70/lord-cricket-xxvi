import { useEffect, useRef, useState } from "react";
import {
  bundledLocalStorageEntries,
  createSaveBundle,
  IndexedDbBundleBackend,
  removeStagedRestores,
  SAVE_BUNDLE_FILE_EXTENSION,
  SaveBundleError,
  SaveBundleReader,
  type SaveBundleManifestV1,
  type SaveBundleUnit,
  type SaveBundleUnitStatus,
} from "@lcxxvi/persistence/save-bundle";

/**
 * Settings, "Save safety" (stage 11A; docs/pavilion/step11/STAGE11A_SAVE_SAFETY.md). Shows which address the game is
 * running at (each address keeps its own saves), asks the browser to keep the game's storage, and backs up every save
 * to one file or restores such a file one save at a time. Loaded only when Settings opens.
 */

type UnitState =
  | { kind: "CHECKING" }
  | { kind: "STATUS"; status: SaveBundleUnitStatus }
  | { kind: "CONFIRM_REPLACE" }
  | { kind: "WORKING" }
  | { kind: "DONE"; text: string }
  | { kind: "FAILED"; text: string };

type PersistState = { persisted: boolean | null; supported: boolean; note: string; usage: string | null };

const STATUS_TEXT: Record<SaveBundleUnitStatus, string> = {
  NEW: "Not in this browser yet",
  ALREADY_HERE: "Already here, unchanged",
  DIFFERENT: "A different version is here",
};

/** Plain words for a refusal. */
export function saveSafetyErrorText(error: unknown): string {
  const code = error instanceof SaveBundleError ? error.code : null;
  switch (code) {
    case "NOTHING_TO_BACK_UP":
      return "There is nothing to back up yet: this browser has no saves or settings for the game at this address.";
    case "BACKUP_SAVE_CHANGED":
      return "A save kept changing while it was being backed up. Close the game's other windows and try again.";
    case "BACKUP_VALUE_UNSUPPORTED":
      return "A save holds data this backup cannot copy exactly, so no file was made. Export that save from its own screen instead.";
    case "BUNDLE_NOT_RECOGNISED":
      return `This is not a Lord Cricket XXVI backup file (${SAVE_BUNDLE_FILE_EXTENSION}). Single saves (.lcxxvi) are imported from their own screens.`;
    case "BUNDLE_VERSION_UNSUPPORTED":
      return "This backup was made by a newer version of the game. Restore it with that version or a later one.";
    case "BUNDLE_MANIFEST_INVALID":
    case "BUNDLE_SIZE_MISMATCH":
      return "This backup file is damaged or incomplete, so nothing was read from it.";
    case "BUNDLE_UNIT_DAMAGED":
    case "BUNDLE_ROW_INVALID":
    case "BUNDLE_ROW_OUTSIDE_UNIT":
      return "This part of the backup is damaged, so it was not restored. Nothing of it was kept, and the save here, if any, is unchanged.";
    case "RESTORE_STAGING_MISMATCH":
      return "The restored copy did not match the backup when it was checked, so it was not used. The save here, if any, is unchanged.";
    case "BUNDLE_UNIT_UNKNOWN":
      return "That save is not in this backup.";
    default:
      return `Something went wrong: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function megabytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function when(text: string | null): string {
  if (!text) return "";
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 16).replace("T", " ");
}

async function readPersistState(): Promise<PersistState> {
  const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
  let usage: string | null = null;
  try {
    const estimate = await storage?.estimate?.();
    if (estimate && typeof estimate.usage === "number" && typeof estimate.quota === "number")
      usage = `The game uses about ${megabytes(estimate.usage)} here, of about ${megabytes(estimate.quota)} the browser allows.`;
  } catch {
    /* no estimate */
  }
  if (!storage?.persisted || !storage.persist) return { persisted: null, supported: false, note: "This browser cannot be asked to keep the game's saves. Back up regularly.", usage };
  try {
    return { persisted: await storage.persisted(), supported: true, note: "", usage };
  } catch {
    return { persisted: null, supported: true, note: "", usage };
  }
}

function persistText(state: PersistState | null): string {
  if (!state) return "Checking…";
  if (!state.supported) return state.note;
  if (state.persisted)
    return "Kept: the browser has agreed not to clear the game's saves on its own to free space. Clearing browsing data by hand still deletes them.";
  if (state.persisted === false)
    return "Not yet: the browser may clear the game's saves on its own when the disk is nearly full. Ask below; Chrome and Edge decide without a question, often agreeing once a site is used often or installed.";
  return "The browser did not say whether it keeps the game's saves.";
}

export default function SaveSafety() {
  const origin = typeof location === "undefined" ? "" : location.origin;
  const [persist, setPersist] = useState<PersistState | null>(null);
  const [persistNote, setPersistNote] = useState("");
  const [backupStatus, setBackupStatus] = useState("");
  const [download, setDownload] = useState<{ url: string; fileName: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState("");
  const [manifest, setManifest] = useState<SaveBundleManifestV1 | null>(null);
  const [units, setUnits] = useState<Record<string, UnitState>>({});
  const reader = useRef<SaveBundleReader | null>(null);
  const downloadUrl = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    void readPersistState().then((state) => live && setPersist(state));
    return () => {
      live = false;
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
    };
  }, []);

  /** Asks the browser to keep the game's storage; called by the button and on each back up or restore. */
  async function askPersist(quiet: boolean) {
    try {
      const granted = navigator.storage?.persist ? await navigator.storage.persist() : null;
      if (!quiet)
        setPersistNote(
          granted === null
            ? "This browser cannot be asked."
            : granted
              ? "The browser agreed to keep the game's saves."
              : "The browser said no for now. It may agree later, for example once the game is used more often or installed. Keep backing up.",
        );
    } catch {
      if (!quiet) setPersistNote("The browser could not be asked just now.");
    }
    setPersist(await readPersistState());
  }

  async function backUp() {
    setBusy(true);
    setBackupStatus("Making the backup file…");
    void askPersist(true);
    let backend: IndexedDbBundleBackend | null = null;
    try {
      backend = await IndexedDbBundleBackend.open(false);
      const built = await createSaveBundle(backend, {
        createdAt: new Date().toISOString(),
        origin: origin || null,
        localStorageEntries: bundledLocalStorageEntries(typeof localStorage === "undefined" ? undefined : localStorage),
        onProgress: ({ done, total, label }) => setBackupStatus(done < total ? `Backing up ${done + 1} of ${total}: ${label}` : "Finishing the file…"),
      });
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      const url = URL.createObjectURL(built.blob);
      downloadUrl.current = url;
      setDownload({ url, fileName: built.fileName });
      const saves = built.manifest.units.filter((unit) => unit.kind === "SAVE").length;
      const records = built.manifest.units.filter((unit) => unit.kind === "RECORD").length;
      setBackupStatus(
        `Backup ready: ${saves} ${saves === 1 ? "save" : "saves"} and ${records} ${records === 1 ? "record" : "records"}, ${megabytes(built.blob.size)}. Your browser saves ${built.fileName} to your downloads; keep a copy somewhere safe.`,
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = built.fileName;
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      setBackupStatus(saveSafetyErrorText(error));
    } finally {
      backend?.close();
      setBusy(false);
    }
  }

  async function withBackend<T>(work: (backend: IndexedDbBundleBackend) => Promise<T>): Promise<T> {
    const backend = await IndexedDbBundleBackend.open(true);
    if (!backend) throw new Error("The game's storage could not be opened.");
    try {
      return await work(backend);
    } finally {
      backend.close();
    }
  }
  const local = () => (typeof localStorage === "undefined" ? null : localStorage);

  async function chooseFile(file: File | null) {
    reader.current = null;
    setManifest(null);
    setUnits({});
    if (!file) return;
    setBusy(true);
    setRestoreStatus("Reading the backup file…");
    try {
      const opened = await SaveBundleReader.open(file);
      reader.current = opened;
      setManifest(opened.manifest);
      setUnits(Object.fromEntries(opened.manifest.units.map((unit) => [unit.unitId, { kind: "CHECKING" } as UnitState])));
      setRestoreStatus("Checking which saves are already here…");
      await withBackend(async (backend) => {
        // Rows staged by a restore that never finished (a closed tab) are removed; the game never reads them.
        await removeStagedRestores(backend);
        for (const unit of opened.manifest.units) {
          let next: UnitState;
          try {
            next = { kind: "STATUS", status: await opened.status(backend, local(), unit.unitId) };
          } catch (error) {
            next = { kind: "FAILED", text: saveSafetyErrorText(error) };
          }
          setUnits((current) => ({ ...current, [unit.unitId]: next }));
        }
      });
      setRestoreStatus("Choose what to restore. Saves are restored one at a time.");
    } catch (error) {
      setRestoreStatus(saveSafetyErrorText(error));
    } finally {
      setBusy(false);
    }
  }

  /** Restores one unit; `replace` only after the player confirmed replacing the version here. */
  async function restoreOne(unit: SaveBundleUnit, replace: boolean): Promise<void> {
    const opened = reader.current;
    if (!opened) return;
    setUnits((current) => ({ ...current, [unit.unitId]: { kind: "WORKING" } }));
    let next: UnitState;
    try {
      const result = await withBackend((backend) => opened.restore(backend, local(), unit.unitId, { replace }));
      next =
        result.outcome === "RESTORED"
          ? { kind: "DONE", text: replace ? "Replaced with the backup's version" : "Restored" }
          : result.outcome === "ALREADY_HERE"
            ? { kind: "STATUS", status: "ALREADY_HERE" }
            : { kind: "STATUS", status: "DIFFERENT" };
    } catch (error) {
      next = { kind: "FAILED", text: saveSafetyErrorText(error) };
    }
    setUnits((current) => ({ ...current, [unit.unitId]: next }));
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    void askPersist(true);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  }

  async function restoreAllNew() {
    if (!manifest) return;
    const pending = manifest.units.filter((unit) => {
      const state = units[unit.unitId];
      return state?.kind === "STATUS" && state.status === "NEW";
    });
    for (const [index, unit] of pending.entries()) {
      setRestoreStatus(`Restoring ${index + 1} of ${pending.length}: ${unit.label}`);
      await restoreOne(unit, false);
    }
    setRestoreStatus(pending.length === 0 ? "Nothing new to restore." : "Finished. Saves with a different version here were left alone.");
  }

  const newCount = manifest
    ? manifest.units.filter((unit) => {
        const state = units[unit.unitId];
        return state?.kind === "STATUS" && state.status === "NEW";
      }).length
    : 0;

  function unitControls(unit: SaveBundleUnit, state: UnitState | undefined) {
    if (!state) return null;
    switch (state.kind) {
      case "CHECKING":
        return <span>Checking…</span>;
      case "WORKING":
        return <span>Restoring…</span>;
      case "DONE":
        return <strong>{state.text}</strong>;
      case "FAILED":
        return <span role="alert">{state.text}</span>;
      case "CONFIRM_REPLACE":
        return (
          <span>
            Replace the version here with the backup&apos;s? The one here stays until the backup&apos;s copy has been written and checked, then the two are
            swapped in one step. Close the game&apos;s other windows before you do.{" "}
            <button type="button" disabled={busy} onClick={() => void run(() => restoreOne(unit, true))}>
              Replace it
            </button>{" "}
            <button type="button" disabled={busy} onClick={() => setUnits((current) => ({ ...current, [unit.unitId]: { kind: "STATUS", status: "DIFFERENT" } }))}>
              Cancel
            </button>
          </span>
        );
      case "STATUS":
        return (
          <span>
            {STATUS_TEXT[state.status]}{" "}
            {state.status === "NEW" && (
              <button type="button" disabled={busy} onClick={() => void run(() => restoreOne(unit, false))}>
                Restore
              </button>
            )}
            {state.status === "DIFFERENT" && (
              <>
                <button type="button" disabled={busy} onClick={() => setUnits((current) => ({ ...current, [unit.unitId]: { kind: "CONFIRM_REPLACE" } }))}>
                  Replace the one here…
                </button>{" "}
                <button type="button" disabled={busy} onClick={() => setUnits((current) => ({ ...current, [unit.unitId]: { kind: "DONE", text: "Kept the one here" } }))}>
                  Keep the one here
                </button>
              </>
            )}
          </span>
        );
    }
  }

  return (
    <section className="save-safety panel" aria-labelledby="save-safety-heading" data-testid="save-safety">
      <h2 id="save-safety-heading">Save safety</h2>

      <h3>Where your saves are</h3>
      <p data-testid="save-safety-origin">
        The game is running at <code>{origin}</code>.
      </p>
      <p className="muted">
        The browser keeps saves for each address separately: <code>http://127.0.0.1:4180</code> and <code>http://localhost:4180</code> each have their own
        saves, even on the same computer. If careers seem to be missing, open the other address and look there.
      </p>

      <h3>Keep saves when the browser tidies up</h3>
      <p role="status" data-testid="save-safety-persist">
        {persistText(persist)}
      </p>
      {persist?.usage && <p className="muted">{persist.usage}</p>}
      <button type="button" disabled={busy || persist?.supported === false || persist?.persisted === true} onClick={() => void askPersist(false)}>
        Ask the browser to keep the game&apos;s saves
      </button>
      {persistNote && <p data-testid="save-safety-persist-answer">{persistNote}</p>}

      <h3>Back up all saves</h3>
      <p>
        One file with every match, career, tournament, scenario record and setting the game keeps at this address. Restore it here, at another address or
        in another browser.
      </p>
      <button type="button" disabled={busy} data-testid="save-safety-backup" onClick={() => void backUp()}>
        Back up all saves
      </button>
      <p role="status" data-testid="save-safety-backup-status">
        {backupStatus}
      </p>
      {download && (
        <p>
          <a href={download.url} download={download.fileName}>
            Download {download.fileName} again
          </a>
        </p>
      )}

      <h3>Restore from a backup</h3>
      <p className="muted">
        Saves are restored one at a time. A save that is already here is never replaced unless you choose to replace it.
      </p>
      <label className="file-import-label">
        Backup file ({SAVE_BUNDLE_FILE_EXTENSION}){" "}
        <input
          type="file"
          accept={SAVE_BUNDLE_FILE_EXTENSION}
          data-testid="save-safety-restore-file"
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0] ?? null;
            event.currentTarget.value = "";
            void chooseFile(file);
          }}
        />
      </label>
      <p role="status" data-testid="save-safety-restore-status">
        {restoreStatus}
      </p>
      {manifest && (
        <>
          <p data-testid="save-safety-bundle-info">
            Backup made {when(manifest.createdAt)} UTC at <code>{manifest.origin ?? "an unknown address"}</code>
            {manifest.origin && manifest.origin !== origin ? `, not at this address (${origin}).` : "."}
          </p>
          <button type="button" disabled={busy || newCount === 0} data-testid="save-safety-restore-all" onClick={() => void run(restoreAllNew)}>
            Restore everything not here yet ({newCount})
          </button>
          <ul className="save-safety-units">
            {manifest.units.map((unit) => (
              <li key={unit.unitId} data-testid="save-safety-unit" data-unit-kind={unit.kind}>
                <strong>{unit.label}</strong>
                {unit.detail && <> · {unit.detail}</>}
                {unit.updatedAt && when(unit.updatedAt) && <> · saved {when(unit.updatedAt)} UTC</>}
                <br />
                {unitControls(unit, units[unit.unitId])}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
