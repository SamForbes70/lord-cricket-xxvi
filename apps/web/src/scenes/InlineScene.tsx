import { lazy, Suspense, type ReactNode } from "react";
import { useSystemReducedMotion } from "../match/MatchCanvas.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import type { ScenePlayerProps } from "./ScenePlayer.js";
import "./scenes.css";

const ScenePlayer = lazy((): Promise<{ default: (props: ScenePlayerProps) => ReactNode }> => import("./ScenePlayer.js").catch(() => ({ default: () => null })));

/** A scene inside a page. Its place is kept from the start, so nothing beside it moves when the picture arrives or ends. */
export function InlineScene({ make, label, auto, onStart }: { make: ScenePlayerProps["make"]; label: string; auto: boolean; onStart?: () => void }) {
  const system = useSystemReducedMotion();
  return <div className="scene-inline"><Suspense fallback={null}><ScenePlayer make={make} label={label} reduced={system || readReducedMotionSetting()} modal={false} inline={{ auto }} {...(onStart ? { onStart } : {})} /></Suspense></div>;
}
