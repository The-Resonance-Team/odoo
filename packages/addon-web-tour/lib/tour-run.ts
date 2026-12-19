// Pure run, resume and validation decisions of the Odoo 20 web_tour client.
// Sources: odoo-old/addons/web_tour/static/src/tour_plugin.js (pinned
// 67611077d3ee): bootstrap (:75-103), getTour (:128-163), startTour
// (:247-280) and validateStep (:286-304); and
// static/src/tour_automatic/tour_automatic.js: debugMode (:27-29), the macro
// steps (:31-37) and describeWhereIFailed (:109-127). Redirects, ORM calls and
// the tour registry are the caller's.

/** `startTour` config defaults (`tour_plugin.js:261-269`), before options. */
export const TOUR_CONFIG_DEFAULTS = {
  stepDelay: 0,
  mode: 'auto',
  showPointerDuration: 0,
  debug: false,
  redirect: true,
  robot: false,
} as const;

/** The options `startTour` accepts on top of the defaults. */
export interface TourConfigOptions {
  readonly stepDelay?: number;
  readonly mode?: string;
  readonly showPointerDuration?: number;
  readonly debug?: boolean;
  readonly redirect?: boolean;
  readonly robot?: boolean;
  readonly url?: string;
  readonly rainbowManMessage?: string;
  readonly fromDB?: boolean;
}

/** A resolved tour config. */
export interface TourConfig {
  readonly stepDelay: number;
  readonly mode: string;
  readonly showPointerDuration: number;
  readonly debug: boolean;
  readonly redirect: boolean;
  readonly robot: boolean;
  readonly url?: string;
  readonly rainbowManMessage?: string;
  readonly fromDB?: boolean;
}

/**
 * `{stepDelay: 0, mode: "auto", showPointerDuration: 0, debug: false,
 * redirect: true, robot: false, ...options}` (`tour_plugin.js:261-269`).
 * Object.assign keeps the spread behavior: an explicitly undefined option
 * overwrites the default, as in Odoo.
 */
export function resolveTourConfig(options: TourConfigOptions = {}): TourConfig {
  return Object.assign({ ...TOUR_CONFIG_DEFAULTS }, options);
}

/**
 * The resume decision of `bootstrap` (`tour_plugin.js:88-94`): resume when the
 * saved config is automatic or robot, or when onboarding tours are enabled;
 * otherwise the saved state is cleared.
 */
export function shouldResumeTour(input: {
  readonly config: { readonly mode?: string; readonly robot?: boolean };
  readonly toursEnabled: boolean | null | undefined;
}): boolean {
  return input.config.mode === 'auto' || Boolean(input.config.robot) || Boolean(input.toursEnabled);
}

/** A tour's `steps`: an array, a function returning one, or absent (`tour_plugin.js:139-147`). */
export type TourStepsInput<T> = readonly T[] | (() => readonly T[]) | null | undefined;

/** A present `steps` value: both an array and a function have `length`. */
export type TourStepsSource<T> = readonly T[] | (() => readonly T[]);

/**
 * The steps normalization of `getTour` (`tour_plugin.js:139-147`): call a
 * function, keep an array, otherwise an empty list. As in Odoo, only the
 * non-function branch checks for an array.
 */
export function normalizeTourSteps<T>(steps: TourStepsInput<T>): readonly T[] {
  if (typeof steps === 'function') {
    return steps();
  }
  return Array.isArray(steps) ? steps : [];
}

/**
 * The registry fallback of `getTour` (`tour_plugin.js:136-147`): when the
 * database tour has no step, use the registry tour's steps if one is passed.
 * Odoo tests `!tour.steps.length`, which for a function is its arity.
 */
export function resolveTourSteps<T>(
  tourSteps: TourStepsSource<T>,
  registrySteps?: TourStepsSource<T>,
): readonly T[] {
  const steps = tourSteps.length === 0 && registrySteps !== undefined ? registrySteps : tourSteps;
  return normalizeTourSteps(steps);
}

/**
 * The mode `validateStep` validates against (`tour_plugin.js:288-293`):
 * an `isActive` "auto" wins, then "manual", else the saved tour mode.
 */
export function validateStepMode(input: {
  readonly isActive?: readonly string[] | null;
  readonly tourMode: string;
}): string {
  const isActive = Array.isArray(input.isActive) ? input.isActive : [];
  if (isActive.includes('auto')) {
    return 'auto';
  }
  return isActive.includes('manual') ? 'manual' : input.tourMode;
}

/** The three step schemas of `validateStep` (`tour_plugin.js:294-298`). */
export type StepSchemaKind = 'debug' | 'auto' | 'onboarding';

/** The schema `validateStep` picks: debug first, then the mode (`tour_plugin.js:286-304`). */
export function stepSchemaKind(input: {
  readonly debug: boolean;
  readonly mode: string;
}): StepSchemaKind {
  if (input.debug) {
    return 'debug';
  }
  return input.mode === 'auto' ? 'auto' : 'onboarding';
}

/** `this.config.debug !== false` (`tour_automatic.js:27-29`): debug unless explicitly disabled. */
export function automaticDebugMode(config: { readonly debug?: boolean }): boolean {
  return config.debug !== false;
}

/** The state `startTour` writes before resuming (`tour_plugin.js:271-279`). */
export interface TourStartPlan {
  readonly config: TourConfig;
  readonly tourName: string;
  readonly index: 0;
  /** Whether the caller redirects to the tour URL instead of resuming. */
  readonly redirect: boolean;
}

/** `startTour`: resolve the config, save config/name/index, then redirect or resume (`tour_plugin.js:247-280`). */
export function planTourStart(name: string, options: TourConfigOptions = {}): TourStartPlan {
  const config = resolveTourConfig(options);
  return {
    config,
    tourName: name,
    index: 0,
    redirect: Boolean(config.url && config.redirect),
  };
}

/**
 * Whether `startTour` first switches onboarding on
 * (`tour_plugin.js:250-259`): not public, tours disabled, a manual start
 * without robot. It reads the raw options, so an omitted mode does not count.
 */
export function shouldEnableToursOnStart(input: {
  readonly isPublic: boolean;
  readonly toursEnabled: boolean | null | undefined;
  readonly mode?: string;
  readonly robot?: boolean;
}): boolean {
  return !input.isPublic && !input.toursEnabled && input.mode === 'manual' && !input.robot;
}

/**
 * The macro steps of an automatic tour (`tour_automatic.js:35-37`): the steps
 * from the current index on, flattened to their actions.
 */
export function remainingMacroSteps<S extends { readonly index: number }, A>(
  steps: readonly S[],
  currentIndex: number,
  actionsOf: (step: S) => readonly A[],
): A[] {
  return steps.filter((step) => step.index >= currentIndex).flatMap((step) => actionsOf(step));
}

/** The range of steps shown around a failure (`tour_automatic.js:110-112`). */
export function failureWindow(input: {
  readonly currentIndex: number;
  readonly stepCount: number;
  readonly offset?: number;
}): { readonly start: number; readonly end: number } {
  const offset = input.offset ?? 3;
  return {
    start: Math.max(input.currentIndex - offset, 0),
    end: Math.min(input.currentIndex + offset, input.stepCount - 1),
  };
}

/** The step text `describeWhereIFailed` needs. */
export interface FailureStep {
  readonly stringify: string;
  readonly describeMe: string;
}

/**
 * `describeWhereIFailed` (`tour_automatic.js:109-127`): the steps within the
 * offset window, each as its stringified form, with the failing step framed by
 * a FAILED line and a matching dash underline.
 */
export function describeWhereIFailed(input: {
  readonly currentIndex: number;
  readonly steps: readonly FailureStep[];
  readonly offset?: number;
}): string {
  const { start, end } = failureWindow({
    currentIndex: input.currentIndex,
    stepCount: input.steps.length,
    offset: input.offset,
  });
  const result: string[] = [];
  for (let index = start; index <= end; index += 1) {
    const step = input.steps[index]!;
    const text = [step.stringify];
    if (index === input.currentIndex) {
      const line = '-'.repeat(10);
      const failingStep = `${line} FAILED: ${step.describeMe} ${line}`;
      text.unshift(failingStep);
      text.push('-'.repeat(failingStep.length));
    }
    result.push(...text);
  }
  return result.join('\n');
}
