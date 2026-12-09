import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';
import { previewTaxRateVersions } from '@odoo/pkg-tax/rate-version';

import type { TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';
import { mapDatabaseError } from './tax-rate-version.database-error';
import {
  assertId,
  errorMessage,
  isRecord,
  toVersionInput,
  validateProposedAmountDecimal,
} from './tax-rate-version.decimal';
import { fail, TaxRateVersionSplitError } from './tax-rate-version.errors';
import {
  buildExactSegments,
  runPurePreview,
  segmentsEqual,
  validatePreview,
} from './tax-rate-version.preview-validation';

import type { VersionRowLike } from './tax-rate-version.decimal';
import type {
  TaxRateVersionSplitConfirmation,
  TaxRateVersionSplitPreview,
  TaxRateVersionSplitPreviewRequest,
  TaxRateVersionSplitResult,
  TaxRateVersionSplitSegment,
} from './tax-rate-version.types';

export { TaxRateVersionSplitError } from './tax-rate-version.errors';
export type { TaxRateVersionSplitErrorCode } from './tax-rate-version.errors';
/**
 * Internal transactional adapter for the ADR 0011 confirmed split case:
 * one existing all-time tax rate version plus one finite proposed period,
 * yielding before / proposed / after segments with inclusive bounds.
 * Intentional new behavior of this rewrite, not Odoo parity.
 *
 * This class is the only public seam. It exposes no HTTP route, is not
 * registered in AppModule in this slice, and contains no authorization:
 * the caller must already be trusted internal code, authorized through a
 * future seam, before calling either method. Company scope and the
 * confirmed flag are consistency/intent checks only. See types header.
 *
 * Decimal handling: the pure pkg-tax preview works on JS numbers, so an
 * existing stored amount is converted to a finite JS number only to run
 * that structural validation. Persisted before/after amounts always use
 * the exact stored amount::text and are never rebuilt from the number,
 * so high-precision stored amounts survive without rounding. A stored
 * amount that is not finite as a JS number (for example 1e400, or NaN)
 * fails closed as unrepresentable_amount instead of being previewed.
 * The proposed amount arrives as exact decimal text and is validated
 * against DECIMAL column storage plus exact JS-number round-trip (see
 * validateProposedAmountDecimal); anything that would be rounded or
 * normalized is rejected unrepresentable_amount, never persisted. The
 * number built from validated text is internal pure-preview input only.
 */
@Injectable()
export class TaxRateVersionSplitService {
  constructor(private readonly prisma: PrismaService) {}

  /** Read-only: returns the exact proposed three segments; writes nothing. */
  async previewTaxRateVersionSplit(
    request: TaxRateVersionSplitPreviewRequest,
  ): Promise<TaxRateVersionSplitPreview> {
    if (!isRecord(request)) fail('invalid_request', 'preview request must be an object');
    const taxId = assertId(request.taxId, 'taxId');
    const companyId = assertId(request.companyId, 'companyId');
    if (!isRecord(request.proposed)) {
      fail('invalid_version', 'proposed tax rate version must be an object');
    }
    // Exact decimal text at the seam: validate before any database access.
    // The resulting number is internal only, for the pure preview.
    const proposedAmountDecimal = request.proposed.amountDecimal;
    const proposed: TaxRateVersionInput = {
      amount: validateProposedAmountDecimal(proposedAmountDecimal, 'proposed amount'),
      amountType: request.proposed.amountType as TaxRateVersionInput['amountType'],
      effectiveFrom: request.proposed.effectiveFrom as string | null,
      effectiveTo: request.proposed.effectiveTo as string | null,
    };

    const rows = await this.selectTaxWithVersions(taxId);
    if (rows.length === 0) fail('tax_not_found', `tax ${taxId} was not found`);
    const first = rows[0] as JoinRow;
    if (first.company_id !== companyId.toString()) {
      fail('company_scope_mismatch', `tax ${taxId} does not belong to company ${companyId}`);
    }
    const versionRows: VersionRow[] = [];
    for (const row of rows) {
      if (row.version_id !== null) {
        versionRows.push({
          id: row.version_id,
          amount_type: row.amount_type as string,
          amount: row.amount as string,
          effective_from: row.effective_from,
          effective_to: row.effective_to,
        });
      }
    }
    if (versionRows.length === 0) {
      fail('no_versions', `tax ${taxId} has no tax rate versions`);
    }
    const pureSegments = runPurePreview(versionRows.map(toVersionInput), proposed);
    const firstVersion = versionRows[0] as VersionRow;
    const originalRow: VersionRowLike = {
      id: firstVersion.id,
      amountType: firstVersion.amount_type as TaxRateVersionInput['amountType'],
      amountDecimal: firstVersion.amount,
    };
    return {
      taxId,
      companyId,
      original: {
        versionId: BigInt(originalRow.id),
        amountType: originalRow.amountType,
        amountDecimal: originalRow.amountDecimal,
        effectiveFrom: null,
        effectiveTo: null,
      },
      segments: buildExactSegments(originalRow, proposed, proposedAmountDecimal, pureSegments),
    };
  }

  /**
   * Explicitly confirms a preview. Revalidates the exact preview and the
   * original stored state under a tax-row lock inside one transaction and
   * atomically applies the three segments. Stale, replayed, tampered, or
   * concurrently superseded previews are rejected and write nothing.
   */
  async confirmTaxRateVersionSplit(
    preview: TaxRateVersionSplitPreview,
    confirmation: TaxRateVersionSplitConfirmation,
  ): Promise<TaxRateVersionSplitResult> {
    if (!isRecord(confirmation) || confirmation.confirmed !== true) {
      fail('confirmation_required', 'confirmation requires { confirmed: true }');
    }
    const validated = validatePreview(preview);
    const middle = validated.segments[1] as TaxRateVersionSplitSegment;
    const proposed: TaxRateVersionInput = {
      amount: validateProposedAmountDecimal(middle.amountDecimal, 'proposed amount'),
      amountType: middle.amountType,
      effectiveFrom: middle.effectiveFrom,
      effectiveTo: middle.effectiveTo,
    };

    try {
      return await this.prisma.client.$transaction(
        async (tx) => {
          const taxRows = await tx.$queryRaw<{ tax_id: string; company_id: string }[]>`
            SELECT id::text AS tax_id, company_id::text AS company_id
            FROM account_tax WHERE id = ${validated.taxId.toString()}::bigint FOR UPDATE`;
          if (taxRows.length === 0) {
            fail('tax_not_found', `tax ${validated.taxId} was not found`);
          }
          if (
            (taxRows[0] as { company_id: string }).company_id !== validated.companyId.toString()
          ) {
            fail(
              'company_scope_mismatch',
              `tax ${validated.taxId} does not belong to company ${validated.companyId}`,
            );
          }

          const versionRows = await tx.$queryRaw<VersionRow[]>`
            SELECT id::text AS id, amount_type, amount::text AS amount,
                   effective_from::text AS effective_from, effective_to::text AS effective_to
            FROM account_tax_rate_version
            WHERE tax_id = ${validated.taxId.toString()}::bigint
            ORDER BY id FOR UPDATE`;
          const original = validated.original;
          const row = versionRows[0] as VersionRow | undefined;
          if (
            versionRows.length !== 1 ||
            row === undefined ||
            row.id !== original.versionId.toString() ||
            row.amount_type !== original.amountType ||
            row.amount !== original.amountDecimal ||
            row.effective_from !== null ||
            row.effective_to !== null
          ) {
            fail(
              'stale_preview',
              'preview no longer matches the stored tax rate versions (stale, replayed, or concurrently changed)',
            );
          }
          const lockedRow: VersionRowLike = {
            id: row.id,
            amountType: row.amount_type as TaxRateVersionInput['amountType'],
            amountDecimal: row.amount,
          };
          let pureSegments: TaxRateVersionInput[];
          try {
            pureSegments = previewTaxRateVersions([toVersionInput(row)], proposed);
          } catch (error) {
            throw new TaxRateVersionSplitError(
              'stale_preview',
              `preview no longer matches the stored tax rate versions: ${errorMessage(error)}`,
              error,
            );
          }
          const expected = buildExactSegments(
            lockedRow,
            proposed,
            middle.amountDecimal,
            pureSegments,
          );
          if (!segmentsEqual(expected, validated.segments)) {
            fail(
              'stale_preview',
              'preview segments do not match the recomputed split for the current stored state',
            );
          }

          const before = expected[0] as TaxRateVersionSplitSegment;
          const middleSegment = expected[1] as TaxRateVersionSplitSegment;
          const after = expected[2] as TaxRateVersionSplitSegment;
          const updated = await tx.$executeRaw`
            UPDATE account_tax_rate_version
            SET effective_to = ${before.effectiveTo}::date, updated_at = now()
            WHERE id = ${original.versionId.toString()}::bigint
              AND tax_id = ${validated.taxId.toString()}::bigint
              AND amount_type = ${original.amountType}
              AND amount = ${original.amountDecimal}::numeric
              AND effective_from IS NULL AND effective_to IS NULL`;
          if (updated !== 1) {
            fail('stale_preview', 'original tax rate version changed during confirmation');
          }
          const insertedMiddle = await tx.$queryRaw<{ id: string }[]>`
            INSERT INTO account_tax_rate_version
              (tax_id, amount_type, amount, effective_from, effective_to, created_at, updated_at)
            VALUES (
              ${validated.taxId.toString()}::bigint, ${middleSegment.amountType},
              ${middleSegment.amountDecimal}::numeric, ${middleSegment.effectiveFrom}::date,
              ${middleSegment.effectiveTo}::date, now(), now())
            RETURNING id::text AS id`;
          const insertedAfter = await tx.$queryRaw<{ id: string }[]>`
            INSERT INTO account_tax_rate_version
              (tax_id, amount_type, amount, effective_from, effective_to, created_at, updated_at)
            VALUES (
              ${validated.taxId.toString()}::bigint, ${after.amountType},
              ${after.amountDecimal}::numeric, ${after.effectiveFrom}::date,
              ${after.effectiveTo}::date, now(), now())
            RETURNING id::text AS id`;
          // AC4: keep the Odoo-compatible current column on today's version.
          const synced =
            await tx.$executeRaw`UPDATE account_tax t SET amount = v.amount, updated_at = now() FROM account_tax_rate_version v WHERE t.id = ${validated.taxId.toString()}::bigint AND v.tax_id = t.id AND v.period @> CURRENT_DATE`;
          if (synced !== 1) fail('constraint_violation', 'no rate version is effective today');
          return {
            taxId: validated.taxId,
            companyId: validated.companyId,
            segments: [
              { ...before, versionId: original.versionId },
              { ...middleSegment, versionId: BigInt((insertedMiddle[0] as { id: string }).id) },
              { ...after, versionId: BigInt((insertedAfter[0] as { id: string }).id) },
            ] as TaxRateVersionSplitResult['segments'],
          };
        },
        { maxWait: 30_000, timeout: 30_000 },
      );
    } catch (error) {
      if (error instanceof TaxRateVersionSplitError) throw error;
      throw mapDatabaseError(error);
    }
  }

  private async selectTaxWithVersions(taxId: bigint): Promise<JoinRow[]> {
    try {
      return await this.prisma.client.$queryRaw<JoinRow[]>`
        SELECT t.company_id::text AS company_id,
               v.id::text AS version_id, v.amount_type,
               v.amount::text AS amount,
               v.effective_from::text AS effective_from,
               v.effective_to::text AS effective_to
        FROM account_tax t
        LEFT JOIN account_tax_rate_version v ON v.tax_id = t.id
        WHERE t.id = ${taxId.toString()}::bigint
        ORDER BY v.id NULLS LAST`;
    } catch (error) {
      if (error instanceof TaxRateVersionSplitError) throw error;
      throw mapDatabaseError(error);
    }
  }
}

interface JoinRow {
  company_id: string;
  version_id: string | null;
  amount_type: string | null;
  amount: string | null;
  effective_from: string | null;
  effective_to: string | null;
}

interface VersionRow {
  id: string;
  amount_type: string;
  amount: string;
  effective_from: string | null;
  effective_to: string | null;
}
