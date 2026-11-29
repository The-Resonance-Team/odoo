/** Plan-specific validation and deterministic replay hashing. */

import { createHash } from 'node:crypto';
import type { MigrationBatch, MigrationItem } from './contract';
import { MigrationValidationError } from './errors';

const SUPPORTED_MODEL = 'account.analytic.plan';

function requireText(value: string, label: string): void {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new MigrationValidationError(`${label} is required`);
  }
}

/** Generic request shape is checked by preflight; these are plan-only rules. */
export function validateBatch(batch: MigrationBatch): void {
  if (batch.items.length === 0) {
    throw new MigrationValidationError('batch items are required');
  }
  batch.items.forEach((item: MigrationItem) => {
    requireText(item.sourcePlanName, 'source plan name');
    requireText(item.recordId, 'source record id');
    if (item.model !== SUPPORTED_MODEL) {
      throw new MigrationValidationError(`unsupported source model: ${item.model}`);
    }
    if (item.parentRef !== undefined && item.parentRef.trim() !== '') {
      throw new MigrationValidationError('plan hierarchy is not supported');
    }
    if (item.unresolvedSourceValue !== undefined) {
      requireText(item.unresolvedSourceValue, 'unresolved source value');
    }
  });
}

/** Code-unit ordering: no locale or ICU dependency in a replay fingerprint. */
export function canonicalHash(batch: MigrationBatch): string {
  const items = batch.items
    .map((item) =>
      JSON.stringify({
        model: item.model,
        recordId: item.recordId,
        sourcePlanName: item.sourcePlanName,
        parentRef: item.parentRef ?? null,
        expectedPlanId: item.expectedPlanId === undefined ? null : item.expectedPlanId.toString(),
        unresolvedSourceValue: item.unresolvedSourceValue ?? null,
      }),
    )
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  return createHash('sha256')
    .update(JSON.stringify({ scope: batch.scope, batchKey: batch.batchKey, items }))
    .digest('hex');
}
