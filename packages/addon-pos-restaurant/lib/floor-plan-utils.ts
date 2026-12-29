// Port of the generic floor-plan helpers
// (odoo-old/addons/pos_restaurant/static/src/app/services/floor_plan/utils/utils.js
// and floor_plan_service.js object helpers). They operate on plain objects.

/** Fill missing (null or undefined) keys of target from defaults, in place. */
export function applyDefaults<T extends object>(
  target: T,
  defaults: Readonly<Record<string, unknown>>,
): T {
  const record = target as Record<string, unknown>;
  for (const key in defaults) {
    if (record[key] == null) {
      // catches null AND undefined
      record[key] = defaults[key];
    }
  }
  return target;
}

/** Keep only keys whose value is neither nullish nor equal to its default. */
export function removeNullishAndDefault<T extends Record<string, unknown>>(
  object: T,
  defaults: Readonly<Record<string, unknown>> = {},
): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const key in object) {
    const value = object[key];
    if (value !== null && value !== undefined && defaults[key] !== value) {
      result[key] = value;
    }
  }
  return result as Partial<T>;
}

/** The keys of newData whose value differs from target, or null if none. */
export function getChangedProperties(
  target: object,
  newData: Readonly<Record<string, unknown>>,
): Record<string, unknown> | null {
  let changed: Record<string, unknown> | null = null;
  const targetRecord = target as Record<string, unknown>;
  for (const key in newData) {
    if (targetRecord[key] !== newData[key]) {
      if (!changed) {
        changed = {};
      }
      changed[key] = newData[key];
    }
  }
  return changed;
}

/** The current values of target for the given changed keys. */
export function getOldValues<T extends object>(
  target: T,
  changedKeys: readonly string[],
): Record<string, unknown> {
  const record = target as Record<string, unknown>;
  return changedKeys.reduce<Record<string, unknown>>((obj, key) => {
    obj[key] = record[key];
    return obj;
  }, {});
}

/** Transparency (0 = opaque, 100 = transparent) to opacity (0..1). */
export function transparencyToOpacity(transparency = 0): number {
  const t = Number(transparency);
  const clamped = Math.min(100, Math.max(0, t));
  return (100 - clamped) / 100;
}

/** Opacity (0..1) to transparency (0 = opaque, 100 = transparent). */
export function opacityToTransparency(opacity = 1): number {
  const o = Number(opacity);
  const clamped = Math.min(1, Math.max(0, o));
  return Math.round((1 - clamped) * 100);
}

export interface EventCoords {
  readonly clientX: number;
  readonly clientY: number;
}

/** Pointer coordinates of a mouse or touch event. */
export function eventCoords(event: {
  touches?: ArrayLike<EventCoords>;
  clientX?: number;
  clientY?: number;
}): EventCoords {
  if (event.touches && event.touches.length > 0) {
    return { clientX: event.touches[0].clientX, clientY: event.touches[0].clientY };
  }
  return { clientX: event.clientX ?? 0, clientY: event.clientY ?? 0 };
}

/** Canvas size CSS value: pixels when positive, 100% otherwise. */
export function formatCanvasSize(value: number): string {
  if (value > 0) {
    return `${value}px`;
  }
  return '100%';
}
