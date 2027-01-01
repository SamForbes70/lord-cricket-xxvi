import { useEffect, useRef, useState } from "react";
import { StillGround } from "./stadium/StillGround.js";
import { TeamCrest } from "./world/TeamCrest.js";
import { adultNoticeRead, markAdultNoticeRead } from "./adult-humour.js";
import { markSoundQuestionAnswered, playUiClick, setSoundOn, soundOn, soundQuestionAnswered } from "./ui-sound.js";
import { careerWorld } from "./career/world-state.js";
import { readContinueTarget, type ContinueTarget } from "./title-continue.js";
import { takeLeaveNotice } from "./break-glass.js";
import "./leave-to-title.css";
import { requestNewMatch } from "./new-match-request.js";
import { readReducedMotionSetting, reducedMotionClass } from "./motion-setting.js";

/** Session flag read by the exhibition setup: start a T20 with the suggested XIs straight away (valid for a minute). */
export const QUICK_MATCH_KEY = "lcxxvi-quick-match";
/** Persistent flag for the guided first match: the match screen shows the coach until the player ends it. */
export const GUIDED_MATCH_KEY = "lcxxvi-guided-match";

function launchQuickMatch(guided: boolean) {
  playUiClick();
  // CP12B: a new match, not the unfinished one (Continue resumes that); the match screen sets the old one aside.
  requestNewMatch();
  try {
    sessionStorage.setItem(QUICK_MATCH_KEY, String(Date.now()));
    if (guided) localStorage.setItem(GUIDED_MATCH_KEY, "1");
    else localStorage.removeItem(GUIDED_MATCH_KEY);
  } catch {
    /* Storage blocked: the setup screen still opens and the player starts by hand. */
  }
  window.location.hash = "#exhibition";
}

const MODES: { href: string; title: string; text: string; icon: string }[] = [
  { href: "#career", title: "Career", text: "Manage a club through seasons, contracts and a growing record.", icon: "M4 20 V9 L12 4 L20 9 V20 Z M9 20 V14 H15 V20" },
  { href: "#tournaments", title: "Tournaments", text: "Cups, series, tours and auctions.", icon: "M7 4 H17 V8 A5 5 0 0 1 7 8 Z M12 13 V17 M8 20 H16 M7 6 H4 A3 3 0 0 0 7 10 M17 6 H20 A3 3 0 0 1 17 10" },
  { href: "#scenarios", title: "Scenarios", text: "Take over a match at the crunch.", icon: "M12 3 A9 9 0 1 0 12.01 3 Z M12 7 V12 L15 14" },
  { href: "#rain", title: "Rain and reviews", text: "Weather stoppages and player reviews.", icon: "M6 14 A4 4 0 0 1 7 6 A6 6 0 0 1 18 8 A3.5 3.5 0 0 1 18 15 Z M8 18 L7 21 M12 18 L11 21 M16 18 L15 21" },
  { href: "#exhibition", title: "Custom match", text: "Pick the format, ground and both XIs.", icon: "M5 19 L15 9 M15 9 L17 7 L19 9 L17 11 Z M6 6 A2 2 0 1 0 6.01 6" },
  { href: "#player-editor", title: "Player editor", text: "Change the world's players: names, ratings and styles.", icon: "M4 20 L5 15 L15 5 L19 9 L9 19 Z M13 7 L17 11 M4 20 H20" },
  { href: "#world-editor", title: "World editor", text: "Change the clubs, their colours, grounds and pitches.", icon: "M12 3 A9 9 0 1 0 12.01 3 Z M3 12 H21 M12 3 A14 14 0 0 1 12 21 A14 14 0 0 1 12 3" },
];

const ADULT_NOTICE = (
  <div className="title-adult-notice">
    <h2 id="adult-notice-heading">Adults only, 18+</h2>
    <p>Swearing and pub humour. Turn it off in Settings.</p>
  </div>
);

/**
 * The title screen (owner order of 20 November 2026, step 2): the game's front door, in the night-match style the
 * owner set as the bar for menus. Quick match starts a T20 with the suggested XIs in one click; the guided first
 * match is the same with a coach explaining each decision. Opened by the launchers at `#title`, and since CP12
 * (CD-046) also at the bare address. Continue resumes the most recent active match or career, read from what the game
 * already stores (`title-continue.ts`); Settings opens the shared settings (`#settings`).
 */
export function TitleScreen() {
  // The Settings page's Reduced motion setting stops this screen's fade and transitions (motion-setting.ts).
  const [reducedMotion] = useState(readReducedMotionSetting);
  const teams = careerWorld.teams;
  const [sound, setSound] = useState(() => soundOn());
  const [asked, setAsked] = useState(() => soundQuestionAnswered());
  const [warned, setWarned] = useState(adultNoticeRead);
  const [resume, setResume] = useState<ContinueTarget | null>(null);
  // What "Leave and go to title" did, said once (break-glass.ts); nothing is stored.
  const [leaveNotice] = useState(() => takeLeaveNotice());
  const firstAction = useRef<HTMLElement | null>(null);
  const answeredByQuestion = useRef(false);
  useEffect(() => {
    let alive = true;
    void readContinueTarget().then((target) => {
      if (alive) setResume(target);
    });
    return () => {
      alive = false;
    };
  }, []);
  // CP12: once the first-run question is answered it leaves the page, so focus moves on to the first action instead
  // of falling back to the top of the document.
  useEffect(() => {
    if (asked && warned && answeredByQuestion.current) {
      answeredByQuestion.current = false;
      firstAction.current?.focus();
    }
  }, [asked, warned]);
  const chooseSound = (on: boolean) => {
    setSound(!setSoundOn(on).muted);
    markSoundQuestionAnswered();
    setAsked(true);
  };
  const readNotice = () => {
    answeredByQuestion.current = true;
    markAdultNoticeRead();
    setWarned(true);
  };
  const answerQuestion = (on: boolean) => {
    readNotice();
    chooseSound(on);
  };
  return (
    <main className={`title-screen ${reducedMotionClass(reducedMotion)}`} data-testid="title-screen">
      <div className="title-hero">
        {teams[0] && teams[4] && <StillGround scene="title" className="title-ground" ground="Aster Quay" format="T20" clubs={[teams[0], teams[4]]} />}
        <div className="title-crests" aria-hidden="true">
          {teams.map((team) => (
            <TeamCrest key={team.teamId} teamId={team.teamId} name={team.name} colours={team.colours ?? []} size={76} decorative />
          ))}
        </div>
        <p className="title-eyebrow">Fictional cricket management</p>
        <h1 className="title-wordmark" tabIndex={-1}>
          <span className="title-lord">Lord <span className="title-penwright">Penwright KC</span></span>{" "}
          <span className="title-cricket">Cricket <b>2027</b></span>
        </h1>
        <p className="title-tagline">Eight clubs, eight grounds, every ball decided by you or your captain.</p>
        {leaveNotice && <p role="status" className="leave-notice" data-testid="leave-notice">{leaveNotice}</p>}
        {/* CP09 (CD-028) put the first-run sound question in view on first launch; CP12 keeps it in view but places it
            after the wordmark, so the page's one h1 comes before this h2 and the question sits just above the actions. */}
        {/* Owner request 23: the 18+ notice shares the question's box, so first launch has one thing to answer and the main
            buttons stay on the first screen. Someone who answered the question before there was a notice gets it alone. */}
        {asked && !warned && (
          <section className="title-sound-question" aria-labelledby="adult-notice-heading" data-testid="adult-notice">
            <div className="title-sound-question-text">{ADULT_NOTICE}</div>
            <button type="button" className="primary" onClick={readNotice}>
              Got it
            </button>
          </section>
        )}
        {!asked && (
          <section className="title-sound-question" aria-labelledby={warned ? "sound-question-heading" : "adult-notice-heading sound-question-heading"} data-testid="sound-question">
            <div className="title-sound-question-text">
              {!warned && ADULT_NOTICE}
              <h2 id="sound-question-heading">Play with sound?</h2>
              <p>Crowd, bat and ball, and menu sounds. You can change this at any time.</p>
            </div>
            <div className="title-sound-question-actions">
              <button type="button" className="primary" onClick={() => answerQuestion(true)}>
                Turn sound on
              </button>
              <button type="button" onClick={() => answerQuestion(false)}>
                Keep sound off
              </button>
            </div>
          </section>
        )}
        {resume && (
          <a
            ref={(el) => {
              firstAction.current = el;
            }}
            className="title-continue"
            href={resume.href}
            data-testid="title-continue"
            data-kind={resume.kind}
            onClick={() => playUiClick()}
          >
            <span className="title-continue-action">{resume.action}</span>
            <strong>{resume.title}</strong>
            <small>{resume.detail}</small>
          </a>
        )}
        <div className="title-actions">
          <button
            type="button"
            ref={(el) => {
              if (!resume) firstAction.current = el;
            }}
            className={resume ? "title-play" : "primary title-play"}
            onClick={() => launchQuickMatch(false)}
          >
            Quick match
            <small>T20 · suggested XIs · one click</small>
          </button>
          <button type="button" className="title-guided" onClick={() => launchQuickMatch(true)}>
            Guided first match
            <small>Learn each decision as it comes</small>
          </button>
        </div>
        {resume?.kind === "MATCH" && (
          <p className="title-new-match-note" data-testid="title-new-match-note">
            Quick match and Custom match start a new match. Your unfinished match stays in Saved games.
          </p>
        )}
      </div>
      <nav className="title-modes" aria-label="Game modes">
        {MODES.map((mode) => (
          <a
            key={mode.href}
            className="title-mode"
            href={mode.href}
            onClick={() => {
              playUiClick();
              // CP12B: Custom match opens a new match's setup; the career's Exhibition link still resumes.
              if (mode.title === "Custom match") requestNewMatch();
            }}
          >
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d={mode.icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <strong>{mode.title}</strong>
            <span>{mode.text}</span>
          </a>
        ))}
      </nav>
      <div className="title-sound">
        {/* CP12 (CD-046): the shared settings, with or without a career. */}
        <a className="button-link" href="#settings" onClick={() => playUiClick()}>
          Settings
        </a>
        <a className="button-link" href="#about" onClick={() => playUiClick()}>
          About and support
        </a>
        <button type="button" aria-pressed={sound} onClick={() => chooseSound(!sound)}>
          Sound: {sound ? "on" : "off"}
        </button>
      </div>
      <p className="title-footer">Plays offline. Saves stay in this browser; use Export in the game to keep a copy.</p>
    </main>
  );
}
