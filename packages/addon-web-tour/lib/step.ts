// Pure step decisions of the Odoo 20 web_tour client.
// Sources: odoo-old/addons/web_tour/static/src/tour_step.js (pinned
// 67611077d3ee): the active filter (:27-76), the run-string parser (:242-259),
// describeMe (:261-267) and stringify (:269-292); and
// static/src/tour_interactive/tour_step_interactive.js: actions (:19-61) and
// getStepContent (:63-76). DOM queries, event listeners and helpers are out
// of scope: selector presence is a caller predicate.

import type { TooltipPosition } from './defaults';

/** The keywords of `isActive` that are not selectors (`tour_step.js:36-44`). */
export const STANDARD_ACTIVE_KEYWORDS: readonly string[] = [
  'enterprise',
  'community',
  'mobile',
  'desktop',
  'auto',
  'manual',
  'robot',
];

export interface StepActiveInput {
  /** The step's `isActive`; anything but an array counts as absent. */
  readonly isActive?: readonly string[] | null;
  /** The tour mode, "auto" or "manual". */
  readonly mode: string;
  /** `utils.isSmall()`: a mobile-sized screen. */
  readonly isSmall: boolean;
  /** `session.server_version_info.at(-1) === "e"` resolved, or given directly. */
  readonly edition: 'enterprise' | 'community';
  /** `tour.config.robot`. */
  readonly robot: boolean;
  /** `hoot.queryFirst(selector)` reduced to a boolean; the DOM is the caller's. */
  readonly hasSelector: (selector: string) => boolean;
}

/**
 * `get active()` (`tour_step.js:27-76`): an absent or empty `isActive` keeps
 * the step active; otherwise every selector must be found and the mode,
 * robot, edition and device keywords must match. Selectors are checked
 * before the keyword checks, as in Odoo.
 */
export function isStepActive(input: StepActiveInput): boolean {
  const isActive = Array.isArray(input.isActive) ? input.isActive : [];
  if (isActive.length === 0) {
    return true;
  }
  const selectors = isActive.filter((key) => !STANDARD_ACTIVE_KEYWORDS.includes(key));
  if (selectors.length) {
    for (const selector of selectors) {
      if (!input.hasSelector(selector)) {
        return false;
      }
    }
  }
  const checkMode =
    isActive.includes(input.mode) || (!isActive.includes('manual') && !isActive.includes('auto'));
  const checkRobot = !isActive.includes('robot') || input.mode === 'auto' || Boolean(input.robot);
  const checkEdition =
    isActive.includes(input.edition) ||
    (!isActive.includes('enterprise') && !isActive.includes('community'));
  const onlyForMobile = isActive.includes('mobile') && input.isSmall;
  const onlyForDesktop = isActive.includes('desktop') && !input.isSmall;
  const checkDevice =
    onlyForMobile ||
    onlyForDesktop ||
    (!isActive.includes('mobile') && !isActive.includes('desktop'));
  return checkEdition && checkDevice && checkMode && checkRobot;
}

/**
 * `(session.server_version_info || "").at(-1) === "e"` (`tour_step.js:64-65`):
 * the last element of the version list (or last character of a string).
 */
export function editionFromServerVersion(
  serverVersionInfo: string | readonly (string | number)[] | null | undefined,
): 'enterprise' | 'community' {
  const info = serverVersionInfo ?? '';
  const last = Array.isArray(info) ? info.at(-1) : String(info).at(-1);
  return last === 'e' ? 'enterprise' : 'community';
}

/** One parsed part of a `run` string. */
export interface RunCommand {
  readonly action: string;
  readonly arguments: string;
}

/**
 * The parser shared by `doAction` (`tour_step.js:251-255`) and the interactive
 * actions (`tour_step_interactive.js:36-39`): split on `&&`, trim each part and
 * match `/^(?<action>\w*) *\(? *(?<arguments>.*?)\)?$/`.
 */
export function parseRunCommands(run: string): RunCommand[] {
  return run.split('&&').map((todo) => {
    const match = String(todo)
      .trim()
      .match(/^(?<action>\w*) *\(? *(?<arguments>.*?)\)?$/);
    return {
      action: match?.groups?.action ?? '',
      arguments: match?.groups?.arguments ?? '',
    };
  });
}

/** `["string", "function"].includes(typeof run) && !skipped` (`tour_step.js:194-196`). */
export function hasAction(
  run: string | ((...args: never[]) => unknown) | null | undefined,
  skipped = false,
): boolean {
  return (typeof run === 'string' || typeof run === 'function') && !skipped;
}

/**
 * The default tooltip content of an interactive action
 * (`tour_step_interactive.js:63-76`).
 */
export function getStepContent(action: string, anchor: string): string {
  if (action === 'click') {
    return 'Click on element';
  } else if (action === 'edit') {
    return 'Edit element';
  } else if (action === 'drag_and_drop') {
    return 'Drag element';
  } else if (action === 'press') {
    return `Press ${anchor}`;
  } else if (action === 'hover') {
    return 'Hover element';
  }
  return '';
}

/** A step as the interactive action planner reads it. */
export interface StepActionInput {
  readonly trigger: string;
  readonly run?: string | ((...args: never[]) => unknown) | null;
  readonly content?: string | null;
  readonly tooltipPosition?: TooltipPosition | null;
}

/** One DOM event the interactive tour plays for a step. */
export interface StepAction {
  readonly event: string;
  readonly anchor: string;
  readonly content?: string;
  readonly tooltipPosition?: TooltipPosition | null;
}

/**
 * `get actions()` of TourStepInteractive (`tour_step_interactive.js:19-61`):
 * a missing or functional run yields one "warn" action; otherwise each run
 * command yields an action, `drag_and_drop` expands to "drag" then "drop",
 * and `edit`/`editor` listen on the step trigger instead of the argument.
 * `findTrigger` and the DOM stay with the caller.
 */
export function stepActions(step: StepActionInput): StepAction[] {
  const actions: StepAction[] = [];
  if (!step.run || typeof step.run === 'function') {
    actions.push({ event: 'warn', anchor: step.trigger });
    return actions;
  }
  for (const command of parseRunCommands(step.run)) {
    let action = command.action;
    const anchor = command.arguments || step.trigger;
    const pointerInfo = {
      content: step.content || getStepContent(action, anchor),
      tooltipPosition: step.tooltipPosition,
    };
    if (action === 'drag_and_drop') {
      actions.push({ event: 'drag', anchor: step.trigger, ...pointerInfo });
      action = 'drop';
    }
    actions.push({
      event: action,
      anchor: ['edit', 'editor'].includes(action) ? step.trigger : anchor,
      ...pointerInfo,
    });
  }
  return actions;
}

/** `[index + 1]/[steps.length] Tour [name] → Step [content (trigger)]` (`tour_step.js:261-267`). */
export function describeStep(input: {
  readonly index: number;
  readonly total: number;
  readonly tourName: string;
  readonly content?: string | null;
  readonly trigger: string;
}): string {
  const step = input.content ? `${input.content} (trigger: ${input.trigger})` : input.trigger;
  return `[${input.index + 1}/${input.total}] Tour ${input.tourName} → Step ${step}`;
}

/** The fields `stringify` picks, in Odoo's order (`tour_step.js:272-281`). */
export const STEP_STRINGIFY_FIELDS = [
  'isActive',
  'content',
  'trigger',
  'run',
  'tooltipPosition',
  'timeout',
  'expectUnloadPage',
] as const;

/** The step properties `stringify` can pick. */
export interface StepStringifyData {
  readonly isActive?: readonly string[];
  readonly content?: string;
  readonly trigger?: string;
  readonly run?: string | ((...args: never[]) => unknown);
  readonly tooltipPosition?: TooltipPosition;
  readonly timeout?: number;
  readonly expectUnloadPage?: boolean;
}

/**
 * `get stringify()` (`tour_step.js:269-292`): pick the known fields that are
 * present, replace functions with "[function]" and JSON-print with two
 * spaces plus a trailing comma.
 */
export function stringifyStep(step: StepStringifyData): string {
  const picked: Record<string, unknown> = {};
  for (const field of STEP_STRINGIFY_FIELDS) {
    if (field in step) {
      picked[field] = step[field];
    }
  }
  return (
    JSON.stringify(
      picked,
      (_key, value) => (typeof value === 'function' ? '[function]' : value),
      2,
    ) + ','
  );
}
