/** Plan-specific validation and deterministic replay hashing. */

import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import type {
  MigrationAccountBatch,
  MigrationAccountItem,
  MigrationBatch,
  MigrationCurrencyBatch,
  MigrationCurrencyItem,
  MigrationItem,
} from './contract';
import { MigrationValidationError } from './errors';

const SUPPORTED_MODEL = 'account.analytic.plan';

// Type-checked key records keep the runtime guards exhaustive without a new
// abstraction. Unknown input never reaches a completed checkpoint, and its
// name or value is never reflected into a diagnostic.
export const PLAN_ITEM_KEYS = {
  model: true,
  recordId: true,
  sourcePlanName: true,
  parentRef: true,
  expectedPlanId: true,
  unresolvedSourceValue: true,
} satisfies Record<keyof MigrationItem, true>;

const REQUIRED_PLAN_KEYS = [
  'model',
  'recordId',
  'sourcePlanName',
] as const satisfies readonly (keyof MigrationItem)[];
const REQUIRED_ACCOUNT_KEYS = [
  'model',
  'recordId',
  'sourceAccountName',
  'planRef',
  'companyRef',
] as const satisfies readonly (keyof MigrationAccountItem)[];

function isPlainItem(item: object): boolean {
  const prototype = Object.getPrototypeOf(item);
  return prototype === Object.prototype || prototype === null;
}

export function invalidText(value: string): boolean {
  return value.includes('\0') || Buffer.from(value, 'utf8').toString('utf8') !== value;
}

/** Shared internal text guard; the caller selects the fail-closed error type. */
export function requireText(
  value: string,
  label: string,
  ErrorType: new (message: string) => Error = MigrationValidationError,
): void {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ErrorType(`${label} is required`);
  }
  if (invalidText(value)) {
    throw new ErrorType(`${label} is invalid`);
  }
}

/** Generic request shape is checked by preflight; these are plan-only rules. */
export function validateBatch(batch: MigrationBatch): void {
  if (batch.items.length === 0) {
    throw new MigrationValidationError('batch items are required');
  }
  batch.items.forEach((item: MigrationItem) => {
    // Plain-data records only: inherited required fields or evidence cannot
    // stand in for supplied source data. Own-property reflection rejects
    // non-enumerable and symbol keys; diagnostics stay static.
    if (!isPlainItem(item)) {
      throw new MigrationValidationError('unsupported plan input shape');
    }
    if (Reflect.ownKeys(item).some((key) => !Object.hasOwn(PLAN_ITEM_KEYS, key))) {
      throw new MigrationValidationError('unsupported plan input field');
    }
    if (REQUIRED_PLAN_KEYS.some((key) => !Object.hasOwn(item, key))) {
      throw new MigrationValidationError('missing required plan input field');
    }
    requireText(item.sourcePlanName, 'source plan name');
    requireText(item.recordId, 'source record id');
    if (item.model !== SUPPORTED_MODEL) {
      throw new MigrationValidationError('unsupported source model');
    }
    if (item.parentRef !== undefined && invalidText(item.parentRef)) {
      throw new MigrationValidationError('invalid plan parent reference');
    }
    if (item.unresolvedSourceValue !== undefined && invalidText(item.unresolvedSourceValue)) {
      throw new MigrationValidationError('unresolved source value is invalid');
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

export const ACCOUNT_ITEM_KEYS = {
  model: true,
  recordId: true,
  sourceAccountName: true,
  planRef: true,
  companyRef: true,
  expectedAccountId: true,
  unresolvedSourceValue: true,
  parentRef: true,
} satisfies Record<keyof MigrationAccountItem, true>;

/** Account-specific validation. No company identity importer exists here. */
export function validateAccountBatch(batch: MigrationAccountBatch): void {
  if (batch.items.length === 0) {
    throw new MigrationValidationError('batch items are required');
  }
  batch.items.forEach((item) => {
    // Plain-data records only; required source fields must be explicit own
    // data, especially companyRef, whose null is not an inherited default.
    // Unsupported own keys, symbols and non-enumerable keys still fail closed,
    // and no caller-controlled name or value is echoed.
    if (!isPlainItem(item)) {
      throw new MigrationValidationError('unsupported account input shape');
    }
    if (Reflect.ownKeys(item).some((key) => !Object.hasOwn(ACCOUNT_ITEM_KEYS, key))) {
      throw new MigrationValidationError('unsupported account input field');
    }
    if (REQUIRED_ACCOUNT_KEYS.some((key) => !Object.hasOwn(item, key))) {
      throw new MigrationValidationError('missing required account input field');
    }
    requireText(item.sourceAccountName, 'source account name');
    requireText(item.recordId, 'source record id');
    requireText(item.planRef, 'source plan reference');
    if (item.model !== 'account.analytic.account') {
      throw new MigrationValidationError('unsupported source model');
    }
    if (item.parentRef !== undefined && item.parentRef.trim() !== '') {
      throw new MigrationValidationError('account hierarchy is not supported');
    }
    // An absent company field is not converted to null. A non-null legacy value
    // is preserved as unresolved evidence by the persistence operation.
    if (
      item.companyRef === undefined ||
      (typeof item.companyRef === 'string' &&
        (item.companyRef.trim() === '' || invalidText(item.companyRef))) ||
      (typeof item.companyRef !== 'string' && item.companyRef !== null)
    ) {
      throw new MigrationValidationError('company reference is absent or ambiguous');
    }
    if (item.unresolvedSourceValue !== undefined && invalidText(item.unresolvedSourceValue)) {
      throw new MigrationValidationError('unresolved source value is invalid');
    }
  });
}

/** Deterministic account replay fingerprint with code-unit ordering. */
export function canonicalAccountHash(batch: MigrationAccountBatch): string {
  const items = batch.items
    .map((item) =>
      JSON.stringify({
        model: item.model,
        recordId: item.recordId,
        sourceAccountName: item.sourceAccountName,
        planRef: item.planRef,
        companyRef: item.companyRef ?? null,
        parentRef: item.parentRef ?? null,
        expectedAccountId:
          item.expectedAccountId === undefined ? null : item.expectedAccountId.toString(),
        unresolvedSourceValue: item.unresolvedSourceValue ?? null,
      }),
    )
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  return createHash('sha256')
    .update(JSON.stringify({ scope: batch.scope, batchKey: batch.batchKey, items }))
    .digest('hex');
}

export const CURRENCY_ITEM_KEYS = {
  model: true,
  recordId: true,
  sourceCode: true,
  sourceSymbol: true,
  expectedCurrencyId: true,
  unresolvedSourceValue: true,
} satisfies Record<keyof MigrationCurrencyItem, true>;

const REQUIRED_CURRENCY_KEYS = [
  'model',
  'recordId',
  'sourceCode',
  'sourceSymbol',
] as const satisfies readonly (keyof MigrationCurrencyItem)[];

export function validateCurrencyBatch(batch: MigrationCurrencyBatch): void {
  if (batch.items.length === 0) {
    throw new MigrationValidationError('batch items are required');
  }
  batch.items.forEach((item: MigrationCurrencyItem) => {
    if (!isPlainItem(item)) {
      throw new MigrationValidationError('unsupported currency input shape');
    }
    if (Reflect.ownKeys(item).some((key) => !Object.hasOwn(CURRENCY_ITEM_KEYS, key))) {
      throw new MigrationValidationError('unsupported currency input field');
    }
    if (REQUIRED_CURRENCY_KEYS.some((key) => !Object.hasOwn(item, key))) {
      throw new MigrationValidationError('missing required currency input field');
    }
    // Exact source text is carried as supplied; only unrepresentable text is
    // refused. Whitespace is evidence, not a reason to trim or normalize.
    if (invalidText(item.sourceCode) || invalidText(item.sourceSymbol)) {
      throw new MigrationValidationError('source currency text is invalid');
    }
    requireText(item.recordId, 'source record id');
    if (item.model !== 'res.currency') {
      throw new MigrationValidationError('unsupported source model');
    }
    if (item.unresolvedSourceValue !== undefined && invalidText(item.unresolvedSourceValue)) {
      throw new MigrationValidationError('unresolved source value is invalid');
    }
  });
}

export function canonicalCurrencyHash(batch: MigrationCurrencyBatch): string {
  const items = batch.items
    .map((item) =>
      JSON.stringify({
        model: item.model,
        recordId: item.recordId,
        sourceCode: item.sourceCode,
        sourceSymbol: item.sourceSymbol,
        expectedCurrencyId:
          item.expectedCurrencyId === undefined ? null : item.expectedCurrencyId.toString(),
        unresolvedSourceValue: item.unresolvedSourceValue ?? null,
      }),
    )
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  return createHash('sha256')
    .update(JSON.stringify({ scope: batch.scope, batchKey: batch.batchKey, items }))
    .digest('hex');
}
