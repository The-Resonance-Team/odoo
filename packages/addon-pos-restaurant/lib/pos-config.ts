// Port of the POS config floor-plan behavior
// (odoo-old/addons/pos_restaurant/models/pos_config.py, pos_restaurant.py,
// pos_course.py). Recordsets and the ORM writes stay with the caller: the
// functions take plain values and return data or decisions.

export interface FloorPlanTableSource {
  id: number;
  active: boolean;
  layout?: Record<string, unknown> | null;
}

export interface FloorPlanFloorSource {
  id: number;
  active: boolean;
  layout?: Record<string, unknown> | null;
  tables: readonly FloorPlanTableSource[];
}

export interface FloorPlanData {
  settings: Record<string, unknown>;
  floors: Array<Record<string, unknown>>;
}

/**
 * The floor plan sent to the POS: settings, active floors with their layout and
 * active tables with theirs; null when the config is not a restaurant
 * (pos_config._compute_floor_plan).
 */
export function computeFloorPlan(input: {
  isRestaurant: boolean;
  settings: Record<string, unknown> | null | undefined;
  floors: readonly FloorPlanFloorSource[];
}): FloorPlanData | null {
  const { isRestaurant, settings, floors } = input;
  if (!isRestaurant) {
    return null;
  }
  return {
    settings: settings ?? {},
    floors: floors
      .filter((floor) => floor.active)
      .map((floor) => ({
        id: floor.id,
        ...(floor.layout ?? {}),
        tables: floor.tables
          .filter((table) => table.active)
          .map((table) => ({ id: table.id, ...(table.layout ?? {}) })),
      })),
  };
}

export interface SplitLayoutData<T> {
  /** Keys stored on the model. */
  modelData: Partial<T>;
  /** Everything else, stored as the floor plan layout. */
  layoutData: Partial<T>;
}

/**
 * Split floor/table data between model fields and floor-plan layout fields
 * (pos_config._split_layout_server_data).
 */
export function splitLayoutServerData<T extends Record<string, unknown>>(
  data: T,
  modelKeys: readonly string[],
  layoutExcludeKeys: readonly string[],
): SplitLayoutData<T> {
  const layoutExclude = new Set<string>([...layoutExcludeKeys, ...modelKeys]);
  const modelData: Record<string, unknown> = {};
  for (const key of modelKeys) {
    if (key in data) {
      modelData[key] = data[key];
    }
  }
  const layoutData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!layoutExclude.has(key)) {
      layoutData[key] = value;
    }
  }
  return { modelData: modelData as Partial<T>, layoutData: layoutData as Partial<T> };
}

/** Fields the config refuses to change once it has data (floor_ids appended). */
export function forbiddenChangeFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'floor_ids'];
}

/** A new restaurant config defaults iface_printbill to true. */
export function shouldDefaultIfacePrintbill(
  isRestaurant: boolean,
  hasIfacePrintbill: boolean,
): boolean {
  return isRestaurant && !hasIfacePrintbill;
}

/** Disabling the restaurant module clears the config's floors (a (5, 0, 0) command). */
export function shouldClearFloorIds(modulePosRestaurant: boolean | undefined): boolean {
  return modulePosRestaurant === false;
}

/** Default floor-plan layout of the table created with a new restaurant floor. */
export const DEFAULT_FLOOR_PLAN_TABLE_LAYOUT = {
  top: 100,
  left: 100,
  width: 130,
  height: 130,
  color: 'green',
  shape: 'square',
} as const;

/** Values of the main floor created for a new restaurant config. */
export function defaultFloorValues(companyName: string): { name: string } {
  return { name: companyName };
}

/** Values of the first table of the main floor. */
export function defaultTableValues(): {
  table_number: number;
  seats: number;
  floor_plan_layout: typeof DEFAULT_FLOOR_PLAN_TABLE_LAYOUT;
} {
  return {
    table_number: 1,
    seats: 1,
    floor_plan_layout: DEFAULT_FLOOR_PLAN_TABLE_LAYOUT,
  };
}

/** Next pos.course sequence: highest existing sequence plus one, 1 when empty. */
export function nextCourseSequence(existingSequences: readonly number[]): number {
  const max = existingSequences.reduce((acc, value) => Math.max(acc, value), 0);
  return max + 1;
}

/** Supported floor-plan image types and the extension used for an unnamed upload. */
export const FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES: Readonly<Record<string, string>> = {
  'image/gif': '.gif',
  'image/jpe': '.jpe',
  'image/jpeg': '.jpeg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/svg+xml': '.svg',
  'image/webp': '.webp',
};

export interface FloorPlanImageCheck {
  valid: boolean;
  extension?: string;
}

/** Whether an uploaded floor-plan image type is supported. */
export function checkFloorPlanImageMimetype(mimetype: string): FloorPlanImageCheck {
  const extension = FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES[mimetype];
  return extension ? { valid: true, extension } : { valid: false };
}

/** The error listing every supported extension, in mapping order. */
export function floorPlanImageError(): string {
  return (
    "Uploaded image's format is not supported. Try with: " +
    Object.values(FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES).join(', ')
  );
}

/** Name of an uploaded image: the given one, or 6 uuid characters + extension. */
export function floorPlanImageName(
  name: string | null | undefined,
  mimetype: string,
  uuid: string,
): string {
  if (name) {
    return name;
  }
  return `${uuid.slice(0, 6)}${FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES[mimetype] ?? ''}`;
}

/** Search domain deduplicating an uploaded floor-plan image by checksum. */
export function floorPlanImageDomain(input: {
  name: string;
  resModel: string;
  resId: number;
  checksum: string;
}): Domain {
  const attachmentData: Array<[string, unknown]> = [
    ['name', input.name],
    ['res_model', input.resModel],
    ['res_id', input.resId],
  ];
  return [
    ...attachmentData.map(([field, value]): DomainLeaf => [field, '=', value]),
    ['checksum', '=', input.checksum],
  ];
}

type Domain = Array<[string, string, unknown] | string>;
type DomainLeaf = [string, string, unknown];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Cutoff of the floor-plan image garbage collection: one day ago. */
export function floorPlanImageGcCutoff(nowMs: number): number {
  return nowMs - DAY_MS;
}

/** Writing floors or toggling a floor is refused while a session is open. */
export function floorWriteBlockedByOpenSession(
  configHasCurrentSession: boolean,
  writesPosConfigIdsOrActive: boolean,
): boolean {
  return configHasCurrentSession && writesPosConfigIdsOrActive;
}
