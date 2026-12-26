import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { ClubRef } from "../club-art/kit.js";
import { sheet } from "./paint.js";

/** The club's own crest as a picture that a canvas can draw, or null if this browser will not make one. */
export async function crestPicture(club: ClubRef, size = 300): Promise<HTMLCanvasElement | null> {
  const holder = document.createElement("div"), root = createRoot(holder);
  try {
    // The same file the crests on the pages come from.
    const { CrestArt } = await import("../club-art/club-art.js");
    flushSync(() => root.render(<svg xmlns="http://www.w3.org/2000/svg" viewBox="-68 -70 136 140" width={size} height={Math.round((size * 140) / 136)}><CrestArt teamId={club.teamId} name={club.name} colours={club.colours ?? []} size={size} ribbon={false} /></svg>));
    const image = new Image(), [canvas, g] = sheet(size, (size * 140) / 136);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(holder.firstChild!))}`;
    await image.decode();
    g.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch { return null; } finally { root.unmount(); }
}
