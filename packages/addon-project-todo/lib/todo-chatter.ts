// Pure ports of the project_todo chatter toggling.
// Source: odoo-old/addons/project_todo/static/src/
// (pinned 67611077d3ee):
//   components/todo_chatter_panel/todo_chatter_panel.js :14-31
//   views/todo_form/todo_form_control_panel.js :9-39
//   views/todo_form/todo_form_renderer.js :5-18.

export interface ActionStackEntry {
  readonly view_type?: string;
  readonly [key: string]: unknown;
}

/** todo_form_control_panel.js:18-20: the last action stack entry is an activity view. */
export function isFromActivityView(
  actionStack: readonly ActionStackEntry[] | null | undefined,
): boolean {
  const last = actionStack?.[actionStack.length - 1];
  return last?.view_type === 'activity';
}

/**
 * todo_form_control_panel.js:11-15: on small screens the chatter opens
 * whenever it is not already displayed.
 */
export function shouldToggleChatterOnEffect(input: {
  readonly isSmall: boolean;
  readonly displayChatter: boolean;
}): boolean {
  return input.isSmall && !input.displayChatter;
}

/**
 * todo_form_control_panel.js:24: JSON.parse(localStorage.getItem(...)).
 * A stored "true"/"false" parses to its boolean; null parses as null. Like
 * Odoo, an invalid stored value throws.
 */
export function parseChatterOpenedStorage(value: string | null): unknown {
  return JSON.parse(value ?? 'null');
}

/**
 * todo_form_control_panel.js:21-27: on a large screen the chatter opens on
 * mount when coming from the activity view or when it was stored as opened.
 */
export function shouldToggleChatterOnMount(input: {
  readonly isSmall: boolean;
  readonly displayChatter: boolean;
  readonly actionStack?: readonly ActionStackEntry[] | null;
  readonly storedChatterOpened: string | null;
}): boolean {
  if (input.isSmall || input.displayChatter) {
    return false;
  }
  return (
    isFromActivityView(input.actionStack) ||
    Boolean(parseChatterOpenedStorage(input.storedChatterOpened))
  );
}

export interface ChatterToggleResult {
  readonly displayChatter: boolean;
  /** The value to store, or null when there is no event to persist. */
  readonly persistedValue: boolean | null;
}

/**
 * todo_form_control_panel.js:31-38: flip the display flag; only a user event
 * persists the new value (localStorage stringifies the boolean).
 */
export function computeChatterToggle(
  displayChatter: boolean,
  persist: boolean,
): ChatterToggleResult {
  const next = !displayChatter;
  return { displayChatter: next, persistedValue: persist ? next : null };
}

/** SIZES from web ui_utils.js: { XS: 0, SM: 1, MD: 2, LG: 3, XL: 4, XXL: 5 }. */
export const TODO_HTML_EXPAND_SIZES = { SM: 1, XXL: 5 } as const;

/** todo_form_renderer.js:12-14: an open chatter expands the HTML field at XXL. */
export function computeSizeToExpandHtmlField(displayChatter: boolean): number {
  return displayChatter ? TODO_HTML_EXPAND_SIZES.XXL : TODO_HTML_EXPAND_SIZES.SM;
}

/** todo_form_renderer.js:16-18: a field expands when its size reaches the threshold. */
export function canExpandHtmlField(size: number, sizeToExpand: number): boolean {
  return size >= sizeToExpand;
}

/** todo_chatter_panel.js:22-25: mirror the bus detail and hide the panel when closed. */
export function applyChatterPanelToggle(displayChatter: boolean): {
  readonly displayChatter: boolean;
  readonly hidden: boolean;
} {
  return { displayChatter, hidden: !displayChatter };
}

/** todo_chatter_panel.js:28-31: the widget registration metadata. */
export const TODO_CHATTER_PANEL = {
  name: 'todo_chatter_panel',
  additionalClasses: ['o_todo_chatter', 'd-none', 'position-relative', 'p-0', 'overflow-y-auto'],
} as const;
