// Pure analytic-distribution parsing, normalization, and validation.
// Source: odoo-old/addons/analytic/models/analytic_mixin.py
//   :50-57   parse account ids out of distribution keys
//   :126-133 format constraint (every key part is a digit)
//   :188-221 stale-account cleanup and duplicate-key merge
//   :230-243 per-root-plan 100% validation (mandatory plans)
//   :246-253 percentage rounding at "Percentage Analytic" precision
// Odoo stores analytic_distribution as JSON keyed by comma-joined analytic
// account ids (analytic_mixin.py:17-21, analytic_line.py:68-69). A plan is
// implied by each account, never encoded in the key; plan hierarchy is not
// modelled here, so callers may pass rootPlanId when they have resolved it.

import { floatCompare, floatRound } from '@odoo/pkg-currency/float-round';

/** One `account.analytic.account` with the plan it belongs to. */
export interface AnalyticAccountRef {
  /** Canonical 64-bit identity of the analytic account. */
  readonly id: bigint;
  /** `plan_id`: an account belongs to exactly one plan (analytic_account.py:38-43). */
  readonly planId: bigint;
  /** `plan_id.root_id`; defaults to `planId` when the hierarchy is unresolved. */
  readonly rootPlanId?: bigint;
}

/** Odoo `analytic_distribution`: combination key -> percentage. */
export type AnalyticDistribution = Readonly<Record<string, number>>;

/** Why a distribution was rejected; each maps to one validation rule. */
export type AnalyticDistributionErrorCode =
  | 'bad-key'
  | 'non-numeric-percentage'
  | 'sum-not-100'
  | 'unknown-account'
  | 'cross-plan-account';

export class AnalyticDistributionError extends Error {
  readonly code: AnalyticDistributionErrorCode;

  constructor(code: AnalyticDistributionErrorCode, message: string) {
    super(message);
    this.name = 'AnalyticDistributionError';
    this.code = code;
  }
}

export interface NormalizeDistributionOptions {
  /**
   * Decimal digits for percentages. Odoo's "Percentage Analytic" precision is
   * 2 (addons/analytic/data/analytic_data.xml:5-6).
   */
  readonly percentageDigits?: number;
  /**
   * Root plans that must each total 100, like Odoo's mandatory plans
   * (analytic_mixin.py:230-243). When omitted, the whole distribution must
   * total 100; when given (even empty), only these plans are checked, exactly
   * like `_validate_distribution`.
   */
  readonly requiredRootPlanIds?: readonly bigint[];
}

function fail(code: AnalyticDistributionErrorCode, message: string): never {
  throw new AnalyticDistributionError(code, message);
}

// Python's str.isdigit() is Unicode-aware; Odoo keys are ASCII digits in
// practice, so this accepts [0-9] only. Python int() also accepts whitespace
// and signs, which are not valid persisted keys.
function splitKey(key: string): bigint[] {
  if (key === '') fail('bad-key', 'analytic distribution key is empty');
  const parts = key.split(',');
  return parts.map((part) => {
    if (!/^[0-9]+$/.test(part)) {
      fail(
        'bad-key',
        `analytic distribution key "${key}" is not a comma-separated list of account ids`,
      );
    }
    return BigInt(part);
  });
}

function compareIdLists(left: readonly bigint[], right: readonly bigint[]): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1;
  }
  return left.length - right.length;
}

/**
 * `_get_analytic_account_ids_from_distributions` (analytic_mixin.py:50-57):
 * accepts one distribution or a list of them (Odoo also accepts tuples and
 * sets) and returns every account id named by a key. Null and empty input
 * yield no ids. Unlike Odoo's `int()`, a malformed key raises the typed
 * `bad-key` error instead of `ValueError`.
 */
export function parseDistributionAccountIds(
  distributions:
    | AnalyticDistribution
    | readonly (AnalyticDistribution | null | undefined)[]
    | null
    | undefined,
): ReadonlySet<bigint> {
  const ids = new Set<bigint>();
  if (distributions == null) return ids;
  const list: readonly (AnalyticDistribution | null | undefined)[] = Array.isArray(distributions)
    ? distributions
    : [distributions];
  for (const distribution of list) {
    if (distribution == null) continue;
    if (typeof distribution !== 'object' || Array.isArray(distribution)) {
      fail('bad-key', 'analytic distribution must be a JSON object keyed by account ids');
    }
    for (const key of Object.keys(distribution)) {
      for (const id of splitKey(key)) ids.add(id);
    }
  }
  return ids;
}

interface CatalogEntry {
  readonly planId: bigint;
  readonly rootPlanId: bigint;
}

// An account belongs to one plan (analytic_account.py:38-43); a catalog that
// claims two plans for one id is contradictory.
function buildCatalog(accounts: readonly AnalyticAccountRef[]): ReadonlyMap<bigint, CatalogEntry> {
  const catalog = new Map<bigint, CatalogEntry>();
  for (const account of accounts) {
    const entry: CatalogEntry = {
      planId: account.planId,
      rootPlanId: account.rootPlanId ?? account.planId,
    };
    const existing = catalog.get(account.id);
    if (
      existing &&
      (existing.planId !== entry.planId || existing.rootPlanId !== entry.rootPlanId)
    ) {
      fail(
        'cross-plan-account',
        `analytic account ${account.id} is listed under plan ${existing.planId} (root ${existing.rootPlanId}) and plan ${entry.planId} (root ${entry.rootPlanId}); an account belongs to one plan`,
      );
    }
    catalog.set(account.id, entry);
  }
  return catalog;
}

// Odoo's JSON field may be false/null; `analytic_distribution or {}` treats it
// as empty everywhere (analytic_mixin.py:61,131,237).
function readDistribution(input: unknown): [string, unknown][] {
  if (input == null) return [];
  if (typeof input !== 'object' || Array.isArray(input)) {
    fail('bad-key', 'analytic distribution must be a JSON object keyed by account ids');
  }
  return Object.entries(input);
}

function totalsByRootPlan(
  distribution: AnalyticDistribution,
  catalog: ReadonlyMap<bigint, CatalogEntry>,
): ReadonlyMap<bigint, number> {
  const totals = new Map<bigint, number>();
  for (const [key, percentage] of Object.entries(distribution)) {
    for (const id of splitKey(key)) {
      const entry = catalog.get(id);
      if (!entry) continue;
      totals.set(entry.rootPlanId, (totals.get(entry.rootPlanId) ?? 0) + percentage);
    }
  }
  return totals;
}

/**
 * Normalize a JSON distribution to its canonical form and validate it.
 *
 * Canonical form sorts the account ids inside each key, merges keys that name
 * the same combination (Odoo does this when cleaning stale accounts,
 * analytic_mixin.py:205-215), rounds every percentage at the "Percentage
 * Analytic" precision (analytic_mixin.py:246-253) and orders keys by id.
 *
 * Validation rejects, with a typed error: malformed keys (bad-key, including
 * a key that repeats an account or a plan), non-finite/non-numeric
 * percentages, unknown accounts, a catalog that puts one account in two plans
 * and a distribution whose total (or required root-plan total) is not 100.
 *
 * Differences from Odoo, recorded in docs/diff/base-analytic.md: Odoo drops
 * stale account ids instead of rejecting them, preserves key insertion order,
 * and validates only mandatory plans; this function fails closed and can sort
 * keys. Zero and negative percentages pass the format constraint in Odoo and
 * are accepted here; their downstream meaning is unverified.
 *
 * An empty distribution stays `{}`: Odoo's format constraint accepts it and
 * only the mandatory-plan check rejects it.
 */
export function normalizeDistribution(
  input: unknown,
  accounts: readonly AnalyticAccountRef[],
  options: NormalizeDistributionOptions = {},
): AnalyticDistribution {
  const digits = options.percentageDigits ?? 2;
  const catalog = buildCatalog(accounts);
  const merged = new Map<string, { ids: bigint[]; percentage: number }>();
  for (const [key, percentage] of readDistribution(input)) {
    if (typeof percentage !== 'number' || !Number.isFinite(percentage)) {
      fail(
        'non-numeric-percentage',
        `analytic distribution key "${key}" has a non-numeric percentage: ${String(percentage)}`,
      );
    }
    const ids = splitKey(key);
    if (new Set(ids).size !== ids.length) {
      fail('bad-key', `analytic distribution key "${key}" repeats an account id`);
    }
    const plans = new Set<bigint>();
    for (const id of ids) {
      const entry = catalog.get(id);
      if (!entry) {
        fail('unknown-account', `analytic account ${id} is not known`);
      }
      if (plans.has(entry.rootPlanId)) {
        fail(
          'cross-plan-account',
          `analytic distribution key "${key}" names two accounts of plan ${entry.rootPlanId}; a key must reference at most one account per plan`,
        );
      }
      plans.add(entry.rootPlanId);
    }
    const sorted = [...ids].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
    const canonical = sorted.join(',');
    const existing = merged.get(canonical);
    if (existing) {
      existing.percentage += percentage;
    } else {
      merged.set(canonical, { ids: sorted, percentage });
    }
  }

  const entries = [...merged.values()].sort((left, right) => compareIdLists(left.ids, right.ids));
  const distribution: Record<string, number> = {};
  for (const entry of entries) {
    distribution[entry.ids.join(',')] = floatRound(entry.percentage, { precisionDigits: digits });
  }

  if (entries.length === 0) return distribution;

  if (options.requiredRootPlanIds !== undefined) {
    // Odoo returns early when no plan is mandatory (_validate_distribution).
    if (options.requiredRootPlanIds.length === 0) return distribution;
    const totals = totalsByRootPlan(distribution, catalog);
    for (const planId of options.requiredRootPlanIds) {
      const total = totals.get(planId) ?? 0;
      if (floatCompare(total, 100, { precisionDigits: digits }) !== 0) {
        fail(
          'sum-not-100',
          `analytic distribution for plan ${planId} totals ${total}, expected 100`,
        );
      }
    }
    return distribution;
  }

  const total = Object.values(distribution).reduce((sum, percentage) => sum + percentage, 0);
  if (floatCompare(total, 100, { precisionDigits: digits }) !== 0) {
    fail('sum-not-100', `analytic distribution totals ${total}, expected 100`);
  }
  return distribution;
}
