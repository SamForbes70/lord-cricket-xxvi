import { useEffect, useId, useRef, useState } from "react";
import { CAREER_RECORD_TYPES, AbandonCareerError, abandonCareer, savedCareerRows, type CareerRecordType, type SavedCareerRow } from "@lcxxvi/persistence/abandon-career";
import { setLeaveNotice } from "../break-glass.js";
import { forgetAbandonedCareer, tabWriterNames } from "./abandon-page-notes.js";
import "./abandon-career.css";

/**
 * "Abandon career" (owner request 14 of 26 December 2026), for all three kinds of career: the button, the warning and
 * the deletion. One chunk, loaded after the career screen that shows it. The deletion itself is one storage transaction
 * (packages/persistence/src/abandon-career.ts); this page only asks, backs up when told to, and says what happened.
 */
export type CareerBackup = { fileName: string; bytes: Uint8Array };
export type AbandonProps = {
  saveId: string;
  /** The career's own name (read from its stored row when the screen does not hold it), and its club and season in words. */
  title?: string;
  club?: string | null;
  season?: string | null;
  blocked: AbandonBlocked | null;
  /** The kind of career's own export. It changes nothing; when the career cannot be read it says so by throwing. */
  backup: () => Promise<CareerBackup>;
  /** A career list's row, or (default) the section inside the open career. */
  row?: boolean;
  /** The career is the one open on this page: afterwards the page goes to the title screen. */
  isOpen?: boolean;
  /** Lets go of the open career in the page's memory, once it is deleted. */
  leave?: () => Promise<void> | void;
  /** A career not open here is gone: what the list should say. */
  onGone?: (message: string) => void;
};

/** Why a career cannot be abandoned just now: the page is saving, exporting or playing, or its match is waiting. */
export type AbandonBlocked = "BUSY" | "MATCH";
const BLOCKED: Record<AbandonBlocked, string> = {
  BUSY: "Wait until the game has finished saving, exporting or playing, then try again.",
  MATCH: "Go back to your match first. The career can be abandoned once you have left the match.",
};
const REFUSED = {
  NOT_A_CAREER: "This save is not a career, so it was left alone.",
  OPEN_ELSEWHERE: "This career is open in another tab or window, or was a moment ago. Close it there, wait about 12 seconds and try again. Nothing was deleted.",
  MATCH_OPEN_ELSEWHERE: "A match of this career is open in another tab or window, or was a moment ago. Close it there, wait about 12 seconds and try again. Nothing was deleted.",
} as const;
const messageOf = (error: unknown) => (error instanceof Error && error.message ? error.message : "Saved games could not be read.");

function download({ fileName, bytes }: CareerBackup) {
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Left a while: some browsers read the file only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

type Note = { kind: "status" | "alert"; text: string };

function AbandonDialog({ career, close }: { career: AbandonProps; close: () => void }) {
  const { saveId, title = "This career", club, season, blocked } = career;
  const reason = blocked && BLOCKED[blocked];
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [note, setNote] = useState<Note | null>(null);
  const [work, setWork] = useState<"BACKUP" | "DELETE" | null>(null);
  // The guard against a second press is a ref: it holds before the page has been drawn again.
  const working = useRef(false);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // The choices are always in view, so the warning is read from its top.
    keep.current?.focus({ preventScroll: true });
    element.scrollTop = 0;
    return () => element.close();
  }, []);

  const shut = () => { if (!working.current) close(); };

  async function saveBackup() {
    if (working.current || reason) return;
    working.current = true;
    setWork("BACKUP");
    setNote({ kind: "status", text: "Making the backup file..." });
    try {
      const file = await career.backup();
      download(file);
      setNote({ kind: "status", text: `Backup made: ${file.fileName}. Check that it is in your downloads before you abandon the career. To bring the career back, import that file.` });
    } catch (error) {
      setNote({ kind: "alert", text: `No backup was made. ${messageOf(error)} The career is as it was. You can still abandon it, but then it cannot be brought back.` });
    } finally {
      working.current = false;
      setWork(null);
    }
  }

  async function abandon() {
    if (working.current || reason) return;
    working.current = true;
    setWork("DELETE");
    setNote({ kind: "status", text: "Deleting the career..." });
    try {
      const { matchGameIds } = await abandonCareer({ saveId, ownerIds: tabWriterNames(), now: Date.now() });
      forgetAbandonedCareer(saveId, matchGameIds);
    } catch (error) {
      working.current = false;
      setWork(null);
      setNote({ kind: "alert", text: error instanceof AbandonCareerError ? REFUSED[error.code] : `The career could not be deleted, so it is still here as it was. ${messageOf(error)}` });
      return;
    }
    const message = `You abandoned the career "${title}". It has been deleted from this device. Nothing else was changed.`;
    if (!career.isOpen) {
      close();
      career.onGone?.(message);
      return;
    }
    // The career is gone whatever happens to the page's memory of it, which ends with the page.
    try { await career.leave?.(); } catch { /* nothing left to give back */ }
    setLeaveNotice(message);
    window.location.hash = "#title";
  }

  return (
    <dialog
      ref={dialog} className="abandon-dialog" aria-labelledby={`${id}-heading`} aria-describedby={`${id}-warning`} data-testid="abandon-dialog"
      onCancel={(event) => { event.preventDefault(); shut(); }}
      onClick={(event) => { if (event.target === dialog.current) shut(); }}
    >
      <div className="abandon-dialog-body">
        <h2 id={`${id}-heading`}>Abandon this career?</h2>
        <div id={`${id}-warning`}>
          <p data-testid="abandon-career-name"><strong>{title}</strong>{club && <><br />Club: {club}</>}{season && <><br />{season}</>}</p>
          <p><strong>This deletes the career from this device for good. It cannot be undone.</strong></p>
          <p>A match of this career that is under way no longer counts. It stays in Saved games as an exhibition, and is not in the backup. Your other careers, matches and settings are not touched.</p>
        </div>
        <button type="button" aria-disabled={work !== null || reason !== null} onClick={() => void saveBackup()}>Save a backup first</button>
        <p className="abandon-reason">The backup is a file you can import later to carry on with this career.</p>
        <div role="status">{note?.kind === "status" && <p className="abandon-reason" data-testid="abandon-status">{note.text}</p>}</div>
        {note?.kind === "alert" && <p role="alert" className="career-error abandon-reason" data-testid="abandon-problem">{note.text}</p>}
        {reason && !work && <p className="abandon-reason">{reason}</p>}
        <div className="action-row abandon-choices">
          <button type="button" ref={keep} className="primary" aria-disabled={work !== null} onClick={shut}>Keep playing</button>
          <button type="button" className="abandon-danger" aria-disabled={work !== null || reason !== null} data-testid="abandon-confirm" onClick={() => void abandon()}>Abandon career</button>
        </div>
      </div>
    </dialog>
  );
}

/** The button, on a career list's row or as the last section inside the open career. */
export function AbandonCareer(career: AbandonProps) {
  const { row, blocked } = career;
  const reason = blocked && BLOCKED[blocked];
  const [asking, setAsking] = useState(false);
  const [stored, setStored] = useState<string>();
  const title = career.title ?? stored;
  useEffect(() => {
    if (career.title === undefined) void savedCareerRows(CAREER_RECORD_TYPES).then((rows) => setStored(rows.find((r) => r.saveId === career.saveId)?.title ?? undefined), () => undefined);
  }, [career.saveId, career.title]);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const open = (
    <button
      type="button" ref={button} className={row ? "abandon-row" : "abandon-danger"} disabled={reason !== null} {...(row && reason ? { title: reason } : {})}
      aria-describedby={reason ? `${id}-reason` : undefined} data-testid={row ? `abandon-${career.saveId}` : "abandon-career"} onClick={() => setAsking(true)}
    >
      Abandon career
    </button>
  );
  const dialog = asking && (
    <AbandonDialog career={{ ...career, ...(title && { title }) }} close={() => { setAsking(false); setTimeout(() => button.current?.focus(), 0); }} />
  );
  if (row) return <>{open}{reason && <span id={`${id}-reason`} className="sr-only">{reason}</span>}{dialog}</>;
  return (
    <section className="career-panel abandon-panel" aria-labelledby={`${id}-heading`}>
      <h3 id={`${id}-heading`}>Abandon this career</h3>
      <p>If you do not want to go on with this career, you can delete it from this device. You are asked first, and can save a backup.</p>
      {open}
      {reason && <p id={`${id}-reason`} className="abandon-reason">{reason}</p>}
      {dialog}
    </section>
  );
}

/** What a list says after one of its careers was abandoned. It takes the focus, since the button used is gone. */
export function AbandonedNote({ text }: { text: string }) {
  const note = useRef<HTMLParagraphElement>(null);
  // After the dialog has closed, which gives the focus back to a button that is no longer there.
  useEffect(() => { const timer = setTimeout(() => note.current?.focus(), 50); return () => clearTimeout(timer); }, [text]);
  return <p ref={note} tabIndex={-1} role="status" className="career-warning abandoned-note" data-testid="abandoned-note">{text}</p>;
}

const UNREADABLE = "This save is damaged, or was made by a newer version of the game. It is kept as it is until you abandon it.";

/**
 * The careers of these kinds that the page's own list cannot show, because their details cannot be read. They can still
 * be abandoned. `known` holds the readable ones, or null while the page has not listed them yet.
 */
export function UnreadableCareers({ kinds, known, blocked, backup, onGone }: {
  kinds: readonly CareerRecordType[]; known: readonly string[] | null; blocked: AbandonBlocked | null;
  backup: (saveId: string) => Promise<CareerBackup>; onGone: (message: string) => void;
}) {
  const [rows, setRows] = useState<SavedCareerRow[]>([]);
  const [round, setRound] = useState(0);
  const listed = known?.join("\n");
  useEffect(() => {
    if (!known) return;
    let live = true;
    void savedCareerRows(kinds).then((all) => { if (live) setRows(all.filter((r) => !known.includes(r.saveId))); }, () => undefined);
    return () => { live = false; };
    // `blocked` too: whatever the page was doing may have changed what is stored.
  }, [listed, round, blocked]);
  if (rows.length === 0) return null;
  return (
    <section className="career-panel" data-testid="unreadable-careers">
      <h2>Careers that cannot be read</h2>
      {rows.map((r) => (
        <div key={r.saveId} className="career-warning save-slot-row" role="group" aria-label={r.title ?? "Unnamed career"}>
          <div><strong>{r.title ?? "Unnamed career"}</strong><p>{UNREADABLE} <small><code>{r.saveId}</code></small></p></div>
          <AbandonCareer row saveId={r.saveId} title={r.title ?? "Unnamed career"} blocked={blocked} backup={() => backup(r.saveId)} onGone={(message) => { setRound((n) => n + 1); onGone(message); }} />
        </div>
      ))}
    </section>
  );
}
