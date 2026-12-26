/**
 * ADR 051, one browser test only: a build in which a new T20 exhibition is played on the model that is not released yet,
 * calibrated-t20-05, and its saves reopen. `tests/helpers/unreleased-build.ts` makes that build in a temporary folder by
 * replacing the name below with `true`. `vite.config.ts`, which every normal build and the development server use, replaces it
 * with `false`, so the way in is not in the game at all: no address, setting, saved value or message can turn it on.
 */
declare const __LCXXVI_UNRELEASED_BUILD__: boolean | undefined;
export const UNRELEASED_BUILD: boolean = typeof __LCXXVI_UNRELEASED_BUILD__ !== "undefined" && __LCXXVI_UNRELEASED_BUILD__ === true;
