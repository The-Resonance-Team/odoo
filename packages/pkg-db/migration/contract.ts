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

/**
 * One synthetic `account.analytic.account` source row. `planRef` is a source
 * identity resolved through the existing plan mapping for the same
 * installation and model, never a canonical id. `companyRef` must be present:
 * only an explicit null is supported here; a non-null legacy value stays
 * unresolved evidence and blocks its scope. There is no field for inventing
 * evidence about a different plan: genuine plan evidence comes only from the
 * plan entrypoint.
 */
export interface MigrationAccountItem {
  readonly model: string;
  readonly recordId: string;
  readonly sourceAccountName: string;
  readonly planRef: string;
  readonly companyRef: string | null;
  readonly expectedAccountId?: bigint;
  readonly unresolvedSourceValue?: string;
  readonly parentRef?: string;
}

export interface MigrationAccountBatch {
  readonly scope: string;
  readonly batchKey: string;
  readonly items: readonly MigrationAccountItem[];
}

export interface MigrationAccountRequest {
  readonly source: MigrationSource;
  readonly target: MigrationTarget;
  readonly batch: MigrationAccountBatch;
}

export interface MigrationAccountMapping {
  readonly model: string;
  readonly recordId: string;
  readonly accountId: bigint;
  readonly planId: bigint;
  readonly created: boolean;
}

export interface MigrationAccountResult {
  readonly mappings: readonly MigrationAccountMapping[];
  readonly checkpoint: {
    readonly scope: string;
    readonly batchKey: string;
  } | null;
  readonly blockedScopes: readonly string[];
}
