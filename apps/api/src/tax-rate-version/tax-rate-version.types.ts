import type { TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';

/**
 * Internal transactional rate-split service types (ADR 0011).
 *
 * SECURITY ASSUMPTION: this module has no HTTP route and is not registered
 * in AppModule in this slice. The only intended caller is trusted internal
 * code that is already authorized for the tax/company through a future
 * authorization seam. `companyId` below is a scope consistency check (the
 * tax must belong to that company), never proof of tenant authorization,
 * and `confirmed: true` is an explicit-intent gate, never an authorization
 * claim. Role/tenant enforcement and public exposure remain unimplemented.
 */

/**
 * Proposed finite version at the service seam. The amount is exact decimal
 * TEXT, never a JS number: TaxRateVersionInput (amount: number) is only an
 * internal shape built for the pure pkg-tax preview's date/structure
 * validation and is never the source of a persisted amount. The text must
 * be plain decimal text that the DECIMAL column stores byte-for-byte and
 * that round-trips exactly through a JS number; anything else is rejected
 * as unrepresentable_amount instead of being silently rounded.
 */
export interface TaxRateVersionSplitProposedVersion {
  readonly amountDecimal: string;
  readonly amountType: TaxRateVersionInput['amountType'];
  /** Inclusive first day. Must be finite (non-null) for this split case. */
  readonly effectiveFrom: string | null;
  /** Inclusive last day. Must be finite (non-null) for this split case. */
  readonly effectiveTo: string | null;
}

/** Request to preview splitting one all-time tax rate version around a finite proposed period. */
export interface TaxRateVersionSplitPreviewRequest {
  readonly taxId: bigint;
  readonly companyId: bigint;
  readonly proposed: TaxRateVersionSplitProposedVersion;
}

/**
 * One exact proposed segment. `amountDecimal` is decimal text, never a
 * rounded JS number: before/after segments carry the stored numeric amount
 * exactly as PostgreSQL returns it (`amount::text`), and the proposed
 * segment carries the caller's amountDecimal text exactly as given.
 */
export interface TaxRateVersionSplitSegment {
  readonly amountType: TaxRateVersionInput['amountType'];
  readonly amountDecimal: string;
  /** Inclusive first day, or null when unbounded. */
  readonly effectiveFrom: string | null;
  /** Inclusive last day, or null when unbounded. */
  readonly effectiveTo: string | null;
}

/** Exact original state captured at preview time, revalidated under lock at confirmation. */
export interface TaxRateVersionSplitOriginal {
  readonly versionId: bigint;
  readonly amountType: TaxRateVersionInput['amountType'];
  readonly amountDecimal: string;
  readonly effectiveFrom: null;
  readonly effectiveTo: null;
}

/**
 * Read-only preview result: the exact three segments an accountant confirms
 * before anything is written, plus the original state to revalidate. A
 * preview writes nothing and records no confirmation.
 */
export interface TaxRateVersionSplitPreview {
  readonly taxId: bigint;
  readonly companyId: bigint;
  readonly original: TaxRateVersionSplitOriginal;
  /** [before, proposed, after] in chronological order, inclusive bounds. */
  readonly segments: readonly [
    TaxRateVersionSplitSegment,
    TaxRateVersionSplitSegment,
    TaxRateVersionSplitSegment,
  ];
}

/** Explicit confirmation intent at the service seam. Not authorization (see header). */
export interface TaxRateVersionSplitConfirmation {
  readonly confirmed: true;
}

/** One applied segment with its persisted version row identity. */
export interface TaxRateVersionSplitAppliedSegment extends TaxRateVersionSplitSegment {
  readonly versionId: bigint;
}

/** Result of a confirmed, atomically applied split. */
export interface TaxRateVersionSplitResult {
  readonly taxId: bigint;
  readonly companyId: bigint;
  readonly segments: readonly [
    TaxRateVersionSplitAppliedSegment,
    TaxRateVersionSplitAppliedSegment,
    TaxRateVersionSplitAppliedSegment,
  ];
}
