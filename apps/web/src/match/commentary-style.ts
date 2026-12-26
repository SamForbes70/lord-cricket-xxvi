/**
 * Lively or Classic commentary (docs/pavilion/step13/LIVELY_COMMENTARY.md), kept in this browser beside the verbosity
 * setting. Lively is the default; Classic is the ball-by-ball text on its own.
 */
export type CommentaryStyle = "lively" | "classic";
const KEY = "lcxxvi-match-commentary-style";
export const readCommentaryStyle = (): CommentaryStyle => {
  try {
    return localStorage.getItem(KEY) === "classic" ? "classic" : "lively";
  } catch {
    return "lively";
  }
};
export const writeCommentaryStyle = (style: CommentaryStyle): void => {
  try {
    localStorage.setItem(KEY, style);
  } catch {
    /* a preference only; the default applies next time */
  }
};
