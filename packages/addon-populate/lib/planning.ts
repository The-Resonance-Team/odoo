// Pure ports of populate planning/selection helpers.
// Sources: odoo-old/addons/populate/generators/generator.py (pinned 67611077d3ee)
//   DEFAULT_GENERATORS / DEFAULT_WEIGHT / MAX_RETRY :68-98
//   round_robin_subset                              :554-564
//   seen_entry                                      :567-580
//   job._create_subjobs split math                  :models/job.py:159-218
//   session._instantiate count scaling              :models/session.py:214-304

export const MAX_RETRY = 10;
export const DEFAULT_WEIGHT = 1;
export const MAX_RECORD_COMMIT_SIZE = 1000;
export const POPULATE_SESSION_LOCK_NAMESPACE = 'odoo.populate.session.running';

/** Odoo's default generator name per ORM field type (generator.py:73-97). */
export const DEFAULT_GENERATORS: Readonly<Record<string, string>> = Object.freeze({
  boolean: 'scalar.boolean',
  integer: 'scalar.integer',
  float: 'scalar.float',
  monetary: 'scalar.monetary',
  char: 'textual.char',
  text: 'textual.text',
  html: 'textual.text',
  date: 'temporal.date',
  datetime: 'temporal.datetime',
  selection: 'choice.selection',
  binary: 'binary.binary',
  many2one: 'relation.one',
  one2many: 'relation.many',
  many2many: 'relation.many',
  many2one_reference: 'reference.one',
  reference: 'reference.raw',
  properties: 'properties.value',
  properties_definition: 'properties.definition',
});

/**
 * Round-robin subset of `values` (generator.py:554-564). Returns items at
 * positions `index, index+count, ...` preserving original order.
 */
export function roundRobinSubset<T>(values: readonly T[], count: number, index: number): T[] {
  const out: T[] = [];
  for (let i = index; i < values.length; i += count) {
    out.push(values[i]);
  }
  return out;
}

export type SeenEntry =
  | null
  | boolean
  | number
  | string
  | SeenEntry[]
  | { readonly k: string; readonly v: SeenEntry }[];

/**
 * Convert a generated value into a stable, comparable uniqueness key
 * (generator.py:567-580). Lists/tuples become arrays; dicts become sorted
 * key/value pairs; sets become sorted arrays of keys.
 */
export function seenEntry(value: unknown): SeenEntry {
  if (Array.isArray(value)) {
    return value.map((v) => seenEntry(v));
  }
  if (value instanceof Set) {
    return [...value].map((v) => seenEntry(v)).sort(compareSeen);
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([k, v]) => ({
      k,
      v: seenEntry(v),
    }));
    entries.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
    return entries;
  }
  if (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'string'
  ) {
    return value;
  }
  // Unsupported (functions/symbols/undefined) have no Odoo equivalent in
  // generated values; keep a deterministic string marker.
  return String(value);
}

function compareSeen(a: SeenEntry, b: SeenEntry): number {
  return JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0;
}

/**
 * Serialize a seen-entry key for set membership. Odoo uses Python's hashable
 * tuple/frozenset equality; JSON is a deterministic equivalent for the value
 * shapes produced by generators.
 */
export function seenEntryKey(value: unknown): string {
  return JSON.stringify(seenEntry(value));
}

export interface SubjobPlan {
  readonly recordCount: number;
  readonly seedIndex: number;
}

/**
 * Plan subjob batch sizes for a create/write job (job.py:159-218).
 * Returns [] when the job must not be split (already small, or non-positive).
 */
export function planSubjobBatches(recordCount: number, workerCount: number): SubjobPlan[] {
  if (!(recordCount > MAX_RECORD_COMMIT_SIZE) || workerCount <= 0) {
    return [];
  }
  const maxRecordsPerWorker = Math.min(
    Math.ceil(recordCount / workerCount),
    MAX_RECORD_COMMIT_SIZE,
  );
  const out: SubjobPlan[] = [];
  let remaining = recordCount;
  let seedIndex = 0;
  while (remaining > 0) {
    const batchSize = Math.min(remaining, maxRecordsPerWorker);
    out.push({ recordCount: batchSize, seedIndex });
    seedIndex += 1;
    remaining -= batchSize;
  }
  return out;
}

/**
 * Scale a blueprint block count (session.py:262-269): floor(count * factor),
 * minimum 1, and no scaling when scale is disabled.
 */
export function scaleBlockCount(count: number, scalingFactor: number, scale: boolean): number {
  const factor = scale ? scalingFactor || 1 : 1;
  return Math.max(Math.floor(count * factor), 1);
}

/**
 * The `is_executable` job property (job.py:99-104): a subjob, or a root job
 * with no children.
 */
export function isExecutableJob(hasParent: boolean, childCount: number): boolean {
  return hasParent || childCount === 0;
}

/**
 * Progress ratio in [0, 1] for a job (job.py:110-133). Unknown total counts
 * (0) use binary progress.
 */
export function jobProgress(input: {
  readonly recordCount: number;
  readonly isDone: boolean;
  readonly hasParent: boolean;
  readonly isExecutable: boolean;
  readonly parentRecordCount?: number;
  readonly doneSiblingRecordCount?: number;
  readonly doneChildRecordCount?: number;
}): number {
  const total = input.recordCount;
  if (!total) {
    return input.isDone ? 1 : 0;
  }
  if (input.hasParent) {
    const done = input.doneSiblingRecordCount ?? 0;
    const parentTotal = input.parentRecordCount ?? 0;
    return parentTotal === 0 ? 0 : done / parentTotal;
  }
  if (input.isExecutable) {
    return input.isDone ? 1 : 0;
  }
  const done = input.doneChildRecordCount ?? 0;
  return done / total;
}

/**
 * Session progress (session.py:124-132): average of root job progress values,
 * 0 for an empty session.
 */
export function sessionProgress(jobProgresses: readonly number[]): number {
  if (jobProgresses.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const p of jobProgresses) sum += p;
  return sum / jobProgresses.length;
}

/**
 * Resolve the env flag used by the CLI/runtime (session.py:52-55). Odoo treats
 * the feature as opt-in by default and uses `str2bool`.
 */
export function isMultiprocessingEnabledEnv(value: string | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  const normalized = value.trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(normalized);
}

/** Format duration like the CLI (cli/populate.py:236-246). */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const remainder = seconds - hours * 3600;
  const minutes = Math.floor(remainder / 60);
  const secs = remainder - minutes * 60;
  const secStr = secs.toFixed(3);
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secStr}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secStr}s`;
  }
  return `${secStr}s`;
}
