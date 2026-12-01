export function displaySector(sector: number, hand: "L" | "R"): number {
  if (!Number.isInteger(sector) || sector < 0 || sector > 7) throw new Error("INVALID_SHOT_SECTOR");
  return hand === "L" ? 7 - sector : sector;
}

/**
 * The end of a spoke for a display sector on a 200 by 200 drawing, bowler at the top. ADR-041: display sector 0 is
 * behind square on the right (a right-hander's third man, ADR 013), the same angle as the wagon wheel's `wheelAngle`
 * and the live field's `shotSectorDrawingAngle`.
 */
export function sectorEndpoint(sector: number, magnitude: number): { x: number; y: number } {
  if (!Number.isInteger(sector) || sector < 0 || sector > 7 || !Number.isFinite(magnitude) || magnitude < 0 || magnitude > 1) throw new Error("INVALID_SECTOR_GEOMETRY");
  const angle = (3.5 - sector) * Math.PI / 4;
  return { x: 100 + Math.sin(angle) * magnitude * 80, y: 100 - Math.cos(angle) * magnitude * 80 };
}
