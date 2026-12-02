/** Data-only, time-stable snapshots of accepted migration requests. */

import { types } from 'node:util';
import type {
  MigrationAccountBatch,
  MigrationAccountItem,
  MigrationAccountRequest,
  MigrationBatch,
  MigrationCurrencyBatch,
  MigrationCurrencyItem,
  MigrationCurrencyRequest,
  MigrationItem,
  MigrationRequest,
  MigrationSource,
  MigrationTarget,
  MigrationTargetMode,
} from './contract';
import { MigrationPreflightError, MigrationValidationError } from './errors';
import { ACCOUNT_ITEM_KEYS, CURRENCY_ITEM_KEYS, PLAN_ITEM_KEYS } from './validation';

export const REQUEST_KEYS = {
  source: true,
  target: true,
  batch: true,
} as const satisfies Record<keyof MigrationRequest, true>;

const SOURCE_KEYS = {
  installation: true,
  version: true,
  addonProfile: true,
  scriptVersion: true,
} as const satisfies Record<keyof MigrationSource, true>;

const TARGET_KEYS = {
  mode: true,
  database: true,
  runLabel: true,
} as const satisfies Record<keyof MigrationTarget, true>;

export const BATCH_KEYS = {
  scope: true,
  batchKey: true,
  items: true,
} as const satisfies Record<keyof MigrationBatch, true>;

export function fail(message = 'unsupported input shape'): never {
  throw new MigrationValidationError(message);
}

export function asObject(value: unknown): object {
  if (typeof value !== 'object' || value === null) fail();
  // isProxy is a non-reflective intrinsic: it cannot invoke a caller trap.
  if (types.isProxy(value)) fail();
  return value;
}

/** Copy own data descriptors without invoking caller-controlled getters. */
export function plainData(
  value: object,
  keys: object,
  fieldError = 'unsupported input shape',
): Record<string, unknown> {
  if (types.isProxy(value)) fail(fieldError);
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail();
  const copy: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !Object.hasOwn(keys, key)) fail(fieldError);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !('value' in descriptor)) fail(fieldError);
    copy[key] = descriptor.value;
  }
  return copy;
}

export function stringField(value: unknown): string {
  if (typeof value !== 'string') fail();
  return value;
}

function optionalString(value: unknown): string | undefined {
  return value === undefined ? undefined : stringField(value);
}

export function itemsOf(value: unknown): unknown[] {
  if (types.isProxy(value)) fail();
  if (!Array.isArray(value)) fail();
  const descriptor = Object.getOwnPropertyDescriptor(value, 'length');
  if (!descriptor || !('value' in descriptor) || typeof descriptor.value !== 'number') fail();
  const length = descriptor.value;
  const allowed = new Set<string>(['length']);
  const copy: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    const key = String(index);
    allowed.add(key);
    const itemDescriptor = Object.getOwnPropertyDescriptor(value, index);
    if (!itemDescriptor || !('value' in itemDescriptor)) fail();
    copy.push(itemDescriptor.value);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !allowed.has(key)) fail();
  }
  return copy;
}

function planItemOf(value: unknown): MigrationItem {
  const item = plainData(asObject(value), PLAN_ITEM_KEYS, 'unsupported plan input field');
  const model = stringField(item.model);
  const recordId = stringField(item.recordId);
  const sourcePlanName = stringField(item.sourcePlanName);
  const parentRef = optionalString(item.parentRef);
  const unresolvedSourceValue = optionalString(item.unresolvedSourceValue);
  let expectedPlanId: bigint | undefined;
  if (item.expectedPlanId !== undefined) {
    if (typeof item.expectedPlanId !== 'bigint') fail();
    expectedPlanId = item.expectedPlanId;
  }
  return Object.freeze({
    model,
    recordId,
    sourcePlanName,
    ...(parentRef === undefined ? {} : { parentRef }),
    ...(expectedPlanId === undefined ? {} : { expectedPlanId }),
    ...(unresolvedSourceValue === undefined ? {} : { unresolvedSourceValue }),
  });
}

function accountItemOf(value: unknown): MigrationAccountItem {
  const item = plainData(asObject(value), ACCOUNT_ITEM_KEYS, 'unsupported account input field');
  const model = stringField(item.model);
  const recordId = stringField(item.recordId);
  const sourceAccountName = stringField(item.sourceAccountName);
  const planRef = stringField(item.planRef);
  const company = item.companyRef;
  if (company === undefined || (typeof company !== 'string' && company !== null)) fail();
  const companyRef: string | null = company;
  const parentRef = optionalString(item.parentRef);
  const unresolvedSourceValue = optionalString(item.unresolvedSourceValue);
  let expectedAccountId: bigint | undefined;
  if (item.expectedAccountId !== undefined) {
    if (typeof item.expectedAccountId !== 'bigint') fail();
    expectedAccountId = item.expectedAccountId;
  }
  return Object.freeze({
    model,
    recordId,
    sourceAccountName,
    planRef,
    companyRef,
    ...(parentRef === undefined ? {} : { parentRef }),
    ...(expectedAccountId === undefined ? {} : { expectedAccountId }),
    ...(unresolvedSourceValue === undefined ? {} : { unresolvedSourceValue }),
  });
}

export function sourceOf(value: unknown): MigrationSource {
  const source = plainData(asObject(value), SOURCE_KEYS);
  return Object.freeze({
    installation: stringField(source.installation),
    version: stringField(source.version),
    addonProfile: stringField(source.addonProfile),
    scriptVersion: stringField(source.scriptVersion),
  });
}

export function targetOf(value: unknown): MigrationTarget {
  const target = plainData(asObject(value), TARGET_KEYS);
  const mode = stringField(target.mode);
  // Runtime mode is preflight policy, not input shape: refuse before any
  // grant lookup with a static diagnostic that never echoes the mode value.
  if (mode !== 'disposable-fixture' && mode !== 'real-cutover') {
    throw new MigrationPreflightError('only disposable-fixture execution is allowed');
  }
  const safeMode: MigrationTargetMode = mode;
  return Object.freeze({
    mode: safeMode,
    database: stringField(target.database),
    runLabel: stringField(target.runLabel),
  });
}

export function snapshotPlanRequest(submitted: MigrationRequest): MigrationRequest {
  const top = plainData(asObject(submitted), REQUEST_KEYS);
  const batch = plainData(asObject(top.batch), BATCH_KEYS);
  const items: readonly MigrationItem[] = Object.freeze(itemsOf(batch.items).map(planItemOf));
  return Object.freeze({
    source: sourceOf(top.source),
    target: targetOf(top.target),
    batch: Object.freeze({
      scope: stringField(batch.scope),
      batchKey: stringField(batch.batchKey),
      items,
    }),
  });
}

export function snapshotAccountRequest(
  submitted: MigrationAccountRequest,
): MigrationAccountRequest {
  const top = plainData(asObject(submitted), REQUEST_KEYS);
  const batch = plainData(asObject(top.batch), BATCH_KEYS);
  const items: readonly MigrationAccountItem[] = Object.freeze(
    itemsOf(batch.items).map(accountItemOf),
  );
  const accountBatch: MigrationAccountBatch = Object.freeze({
    scope: stringField(batch.scope),
    batchKey: stringField(batch.batchKey),
    items,
  });
  return Object.freeze({
    source: sourceOf(top.source),
    target: targetOf(top.target),
    batch: accountBatch,
  });
}

function currencyItemOf(value: unknown): MigrationCurrencyItem {
  const item = plainData(asObject(value), CURRENCY_ITEM_KEYS, 'unsupported currency input field');
  const model = stringField(item.model);
  const recordId = stringField(item.recordId);
  const sourceCode = stringField(item.sourceCode);
  const sourceSymbol = stringField(item.sourceSymbol);
  const unresolvedSourceValue = optionalString(item.unresolvedSourceValue);
  let expectedCurrencyId: bigint | undefined;
  if (item.expectedCurrencyId !== undefined) {
    if (typeof item.expectedCurrencyId !== 'bigint') fail();
    expectedCurrencyId = item.expectedCurrencyId;
  }
  return Object.freeze({
    model,
    recordId,
    sourceCode,
    sourceSymbol,
    ...(expectedCurrencyId === undefined ? {} : { expectedCurrencyId }),
    ...(unresolvedSourceValue === undefined ? {} : { unresolvedSourceValue }),
  });
}

export function snapshotCurrencyRequest(
  submitted: MigrationCurrencyRequest,
): MigrationCurrencyRequest {
  const top = plainData(asObject(submitted), REQUEST_KEYS);
  const batch = plainData(asObject(top.batch), BATCH_KEYS);
  const items: readonly MigrationCurrencyItem[] = Object.freeze(
    itemsOf(batch.items).map(currencyItemOf),
  );
  const currencyBatch: MigrationCurrencyBatch = Object.freeze({
    scope: stringField(batch.scope),
    batchKey: stringField(batch.batchKey),
    items,
  });
  return Object.freeze({
    source: sourceOf(top.source),
    target: targetOf(top.target),
    batch: currencyBatch,
  });
}
