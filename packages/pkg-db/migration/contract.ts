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
 * One synthetic `account.analytic.plan` source row. `sourcePlanName` is
 * persisted as supplied. `parentRef`, when nonempty, is resolved only through
 * an existing root-plan source mapping in the same installation. Reparenting
 * and deeper hierarchy remain unresolved rather than being silently dropped.
 * An omitted or blank `parentRef` asserts a root; callers must not omit an
 * unknown source parent. No production extractor is implemented here.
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

/**
 * One synthetic `res.currency` source row. `sourceCode` and `sourceSymbol` are
 * carried to the target exactly as supplied: no normalization, default, or
 * inferred source field. The only dependency-free canonical owner created here
 * is the generated `BigInt` currency identity. No company, partner, rate,
 * resolver, or Odoo business behavior is included.
 */
export interface MigrationCurrencyItem {
  readonly model: string;
  readonly recordId: string;
  readonly sourceCode: string;
  readonly sourceSymbol: string;
  readonly expectedCurrencyId?: bigint;
  readonly unresolvedSourceValue?: string;
}

export interface MigrationCurrencyBatch {
  readonly scope: string;
  readonly batchKey: string;
  readonly items: readonly MigrationCurrencyItem[];
}

export interface MigrationCurrencyRequest {
  readonly source: MigrationSource;
  readonly target: MigrationTarget;
  readonly batch: MigrationCurrencyBatch;
}

export interface MigrationCurrencyMapping {
  readonly model: string;
  readonly recordId: string;
  readonly currencyId: bigint;
  readonly created: boolean;
}

export interface MigrationCurrencyResult {
  readonly mappings: readonly MigrationCurrencyMapping[];
  readonly checkpoint: {
    readonly scope: string;
    readonly batchKey: string;
  } | null;
  readonly blockedScopes: readonly string[];
}

/** Exact source representation for a field outside the synthetic projection. */
export interface MigrationPartnerDeferred {
  readonly field: string;
  readonly encoding: 'json-text' | 'base64-bytes';
  readonly raw: string;
}

/** No field may be omitted or inferred from a target default. */
export interface MigrationPartnerItem {
  readonly model: string;
  readonly recordId: string;
  readonly sourceName: string | null;
  readonly sourceType: string | null;
  readonly sourceIsCompany: boolean | null;
  readonly sourceActive: boolean | null;
  readonly companyRef: string | null;
  readonly parentRef: string | null;
  readonly commercialRef: string | null;
  readonly countryRef: string | null;
  readonly stateRef: string | null;
  readonly industryRef: string | null;
  readonly salespersonRef: string | null;
  readonly deferred: readonly MigrationPartnerDeferred[];
  readonly expectedPartnerId?: bigint;
}

export interface MigrationPartnerBatch {
  readonly scope: string;
  readonly batchKey: string;
  readonly items: readonly MigrationPartnerItem[];
}

export interface MigrationPartnerRequest {
  readonly source: MigrationSource;
  readonly target: MigrationTarget;
  readonly batch: MigrationPartnerBatch;
}

export interface MigrationPartnerMapping {
  readonly model: string;
  readonly recordId: string;
  readonly partnerId: bigint;
  readonly created: boolean;
}

export interface MigrationPartnerResult {
  readonly mappings: readonly MigrationPartnerMapping[];
  readonly checkpoint: { readonly scope: string; readonly batchKey: string } | null;
  readonly blockedScopes: readonly string[];
}
