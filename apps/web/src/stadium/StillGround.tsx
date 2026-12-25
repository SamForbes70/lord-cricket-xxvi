import { lazy, Suspense, type ReactNode } from "react";

type Club = { teamId: string; name: string; colours?: readonly string[] | undefined };
export type GroundPictureProps = {
  ground: string; format: "T20" | "ODI" | "RED_BALL"; innings?: number; clubs: readonly Club[];
  /** "title" is the set field behind the game's name; "empty" is the ground before play, with nobody on it. */
  scene: "title" | "empty"; className?: string;
};

const GroundPicture = lazy((): Promise<{ default: (props: GroundPictureProps) => ReactNode }> => import("./GroundPicture.js").catch(() => ({ default: () => null })));

/** A still of the ground from the match view's own painter. Decoration behind words: without it they stand on plain navy. */
export const StillGround = (props: GroundPictureProps) => <Suspense fallback={null}><GroundPicture {...props} /></Suspense>;
