/**
 * Progress for work that goes through many records quickly. The page draws itself again for every message, and drawing
 * it once a record held about 130 MiB more while a long career was read (docs/pavilion/step13/IMPORT_MEMORY.md). So the
 * first is shown, then at most one each half second, and always the last.
 */
export const spacedProgress = (show: (done: number, total: number) => void) => {
  let next = 0;
  return (done: number, total: number): void => {
    const at = Date.now();
    if (done < total && at < next) return;
    next = at + 500;
    show(done, total);
  };
};
