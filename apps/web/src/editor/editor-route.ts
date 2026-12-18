/** The Player Editor's route and the session key the exhibition's pencil icon uses to open one player there. */
export const PLAYER_EDITOR_ROUTE = "#player-editor";
export const PLAYER_EDITOR_FOCUS_KEY = "lcxxvi-player-editor-focus";

export function openPlayerInEditor(playerId: string): void {
  try { sessionStorage.setItem(PLAYER_EDITOR_FOCUS_KEY, playerId); } catch { /* storage unavailable: the editor opens on its first player */ }
}
