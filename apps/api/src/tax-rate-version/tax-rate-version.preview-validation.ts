import { previewTaxRateVersions, TaxRateVersionError } from '@odoo/pkg-tax/rate-version';

import type { TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';
import {
  AMOUNT_TYPES,
  assertId,
  DECIMAL_PATTERN,
  isRecord,
  validateProposedAmountDecimal,
} from './tax-rate-version.decimal';
import { fail } from './tax-rate-version.errors';

import type { VersionRowLike } from './tax-rate-version.decimal';
import type { TaxRateVersionSplitErrorCode } from './tax-rate-version.errors';
import type {
  TaxRateVersionSplitPreview,
  TaxRateVersionSplitSegment,
} from './tax-rate-version.types';

export function runPurePreview(
  existing: readonly TaxRateVersionInput[],
  proposed: TaxRateVersionInput,
): TaxRateVersionInput[] {
  try {
    return previewTaxRateVersions(existing, proposed);
  } catch (error) {
    if (error instanceof TaxRateVersionError) {
      const mapped: TaxRateVersionSplitErrorCode = (
        [
          'no_versions',
          'unsupported_preview',
          'preview_out_of_domain',
          'invalid_date',
          'invalid_version',
        ] as const
      ).includes(error.code as never)
        ? (error.code as TaxRateVersionSplitErrorCode)
        : 'unsupported_preview';
      fail(mapped, error.message, error);
    }
    throw error;
  }
}

/**
 * Exact segments: bounds/types come from the pure preview, before/after
 * amounts come from the exact stored decimal text, and the proposed amount
 * is the caller's amountDecimal text exactly as given (already validated
 * to store byte-for-byte). The internal TaxRateVersionInput number is
 * used only for pure-preview validation and never persisted.
 */
export function buildExactSegments(
  original: Pick<VersionRowLike, 'amountType' | 'amountDecimal'>,
  proposed: TaxRateVersionInput,
  proposedAmountDecimal: string,
  pureSegments: readonly TaxRateVersionInput[],
): TaxRateVersionSplitPreview['segments'] {
  const before = pureSegments[0] as TaxRateVersionInput;
  const middle = pureSegments[1] as TaxRateVersionInput;
  const after = pureSegments[2] as TaxRateVersionInput;
  return [
    {
      amountType: original.amountType,
      amountDecimal: original.amountDecimal,
      effectiveFrom: before.effectiveFrom,
      effectiveTo: before.effectiveTo,
    },
    {
      amountType: proposed.amountType,
      amountDecimal: proposedAmountDecimal,
      effectiveFrom: middle.effectiveFrom,
      effectiveTo: middle.effectiveTo,
    },
    {
      amountType: original.amountType,
      amountDecimal: original.amountDecimal,
      effectiveFrom: after.effectiveFrom,
      effectiveTo: after.effectiveTo,
    },
  ];
}

export function segmentsEqual(
  a: readonly TaxRateVersionSplitSegment[],
  b: readonly TaxRateVersionSplitSegment[],
): boolean {
  return (
    a.length === b.length &&
    a.every((segment, index) => {
      const other = b[index] as TaxRateVersionSplitSegment;
      return (
        segment.amountType === other.amountType &&
        segment.amountDecimal === other.amountDecimal &&
        segment.effectiveFrom === other.effectiveFrom &&
        segment.effectiveTo === other.effectiveTo
      );
    })
  );
}

export function validatePreview(preview: TaxRateVersionSplitPreview): TaxRateVersionSplitPreview {
  if (!isRecord(preview)) fail('invalid_request', 'preview must be an object');
  const taxId = assertId(preview.taxId, 'preview.taxId');
  const companyId = assertId(preview.companyId, 'preview.companyId');
  const original = preview.original as unknown;
  if (!isRecord(original)) fail('invalid_request', 'preview.original must be an object');
  const versionId = assertId(original.versionId, 'preview.original.versionId');
  if (
    typeof original.amountType !== 'string' ||
    !AMOUNT_TYPES.has(original.amountType) ||
    typeof original.amountDecimal !== 'string' ||
    !DECIMAL_PATTERN.test(original.amountDecimal) ||
    original.effectiveFrom !== null ||
    original.effectiveTo !== null
  ) {
    fail('invalid_request', 'preview.original is malformed');
  }
  const rawSegments = preview.segments as unknown;
  if (!Array.isArray(rawSegments) || rawSegments.length !== 3) {
    fail('invalid_request', 'preview.segments must contain exactly three segments');
  }
  const segments = rawSegments.map((segment, index) => {
    if (
      !isRecord(segment) ||
      typeof segment.amountType !== 'string' ||
      !AMOUNT_TYPES.has(segment.amountType) ||
      typeof segment.amountDecimal !== 'string' ||
      !DECIMAL_PATTERN.test(segment.amountDecimal) ||
      !(segment.effectiveFrom === null || typeof segment.effectiveFrom === 'string') ||
      !(segment.effectiveTo === null || typeof segment.effectiveTo === 'string')
    ) {
      fail('invalid_request', `preview.segments[${index}] is malformed`);
    }
    return segment as unknown as TaxRateVersionSplitSegment;
  }) as unknown as TaxRateVersionSplitPreview['segments'];
  const middle = segments[1] as TaxRateVersionSplitSegment;
  if (middle.effectiveFrom === null || middle.effectiveTo === null) {
    fail('invalid_request', 'preview proposed segment must have finite bounds');
  }
  const before = segments[0] as TaxRateVersionSplitSegment;
  const after = segments[2] as TaxRateVersionSplitSegment;
  if (before.effectiveFrom !== null || after.effectiveTo !== null) {
    fail('invalid_request', 'preview before/after segments must be unbounded on the outer side');
  }
  // The proposed segment must carry exact text the DECIMAL column stores
  // byte-for-byte and that round-trips through a JS number without rounding.
  validateProposedAmountDecimal(middle.amountDecimal, 'proposed amount');
  return {
    taxId,
    companyId,
    original: {
      versionId,
      amountType: original.amountType as TaxRateVersionInput['amountType'],
      amountDecimal: original.amountDecimal as string,
      effectiveFrom: null,
      effectiveTo: null,
    },
    segments,
  };
}
