/**
 * `real-cutover` is named so callers are refused explicitly. Only
 * `disposable-fixture` is implemented; runtime validation rejects every other
 * value, including values outside this union that arrive over a wire.
 */
export type MigrationTargetMode = 'disposable-fixture' | 'real-cutover';

/** Explicit source identity and the versions that fix a migration run. */
export interface MigrationSource {
  readonly installation: string;
  readonly version: string;
  readonly addonProfile: string;
  readonly scriptVersion: string;
}

/** Explicit target identity, validated against the owned fixture grant. */
export interface MigrationTarget {
  readonly mode: MigrationTargetMode;
  readonly database: string;
  readonly runLabel: string;
}

/**
 * One source record. Only `account.analytic.plan` root rows are supported.
 * `sourcePlanName` is carried from the source and persisted; it is never
 * invented from the model or record id. `parentRef` is retained so that a
 * hierarchy claim fails closed instead of being silently dropped.
 */
export interface MigrationItem {
  readonly model: string;
  readonly recordId: string;
  readonly sourcePlanName: string;
  readonly parentRef?: string;
  readonly expectedPlanId?: bigint;
  readonly unresolvedSourceValue?: string;
}

export interface MigrationBatch {
  readonly scope: string;
  readonly batchKey: string;
  readonly items: readonly MigrationItem[];
}

export interface MigrationRequest {
  readonly source: MigrationSource;
  readonly target: MigrationTarget;
  readonly batch: MigrationBatch;
}

export interface MigrationMapping {
  readonly model: string;
  readonly recordId: string;
  /** Generated BigInt identity of the real analytic plan row. */
  readonly planId: bigint;
  readonly created: boolean;
}

export interface MigrationResult {
  readonly mappings: readonly MigrationMapping[];
  readonly checkpoint: {
    readonly scope: string;
    readonly batchKey: string;
  } | null;
  readonly blockedScopes: readonly string[];
}
