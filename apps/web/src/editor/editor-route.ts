/** The Player Editor's route and the session key the exhibition's pencil icon uses to open one player there. */
export const PLAYER_EDITOR_ROUTE = "#player-editor";
/** Plan step 10, stage 10C: the world editor (clubs, grounds and tier swaps). */
export const WORLD_EDITOR_ROUTE = "#world-editor";
export const PLAYER_EDITOR_FOCUS_KEY = "lcxxvi-player-editor-focus";

export function openPlayerInEditor(playerId: string): void {
  try { sessionStorage.setItem(PLAYER_EDITOR_FOCUS_KEY, playerId); } catch { /* storage unavailable: the editor opens on its first player */ }
}

/** The edit modes' names, here so every editor screen shares them without loading another one's chunk. */
export const MODE_LABELS = { NAME_CORRECTION: "Name Correction", REALISM: "Realism", UNRESTRICTED: "Unrestricted" } as const;
