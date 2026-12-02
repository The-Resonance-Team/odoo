import type {
  MigrationPartnerDeferred,
  MigrationPartnerItem,
  MigrationPartnerRequest,
} from './contract';
import {
  BATCH_KEYS,
  REQUEST_KEYS,
  asObject,
  fail,
  itemsOf,
  plainData,
  sourceOf,
  stringField,
  targetOf,
} from './snapshot';

const ITEM_KEYS = {
  model: true,
  recordId: true,
  sourceName: true,
  sourceType: true,
  sourceIsCompany: true,
  sourceActive: true,
  companyRef: true,
  parentRef: true,
  commercialRef: true,
  countryRef: true,
  stateRef: true,
  industryRef: true,
  salespersonRef: true,
  deferred: true,
  expectedPartnerId: true,
} satisfies Record<keyof MigrationPartnerItem, true>;

const DEFERRED_KEYS = {
  field: true,
  encoding: true,
  raw: true,
} satisfies Record<keyof MigrationPartnerDeferred, true>;

function nullableString(value: unknown): string | null {
  return value === null ? null : stringField(value);
}

function nullableBoolean(value: unknown): boolean | null {
  if (value !== null && typeof value !== 'boolean') fail();
  return value;
}

function deferredOf(value: unknown): MigrationPartnerDeferred {
  const input = plainData(asObject(value), DEFERRED_KEYS);
  const encoding = stringField(input.encoding);
  if (encoding !== 'json-text' && encoding !== 'base64-bytes') fail();
  return Object.freeze({
    field: stringField(input.field),
    encoding,
    raw: stringField(input.raw),
  });
}

function itemOf(value: unknown): MigrationPartnerItem {
  const input = plainData(asObject(value), ITEM_KEYS, 'unsupported partner input field');
  if (Object.hasOwn(input, 'expectedPartnerId') && typeof input.expectedPartnerId !== 'bigint') {
    fail();
  }
  const expected = input.expectedPartnerId;
  return Object.freeze({
    model: stringField(input.model),
    recordId: stringField(input.recordId),
    sourceName: nullableString(input.sourceName),
    sourceType: nullableString(input.sourceType),
    sourceIsCompany: nullableBoolean(input.sourceIsCompany),
    sourceActive: nullableBoolean(input.sourceActive),
    companyRef: nullableString(input.companyRef),
    parentRef: nullableString(input.parentRef),
    commercialRef: nullableString(input.commercialRef),
    countryRef: nullableString(input.countryRef),
    stateRef: nullableString(input.stateRef),
    industryRef: nullableString(input.industryRef),
    salespersonRef: nullableString(input.salespersonRef),
    deferred: Object.freeze(itemsOf(input.deferred).map(deferredOf)),
    ...(typeof expected === 'bigint' ? { expectedPartnerId: expected } : {}),
  });
}

/** Snapshot all nested data before the first asynchronous preflight. */
export function snapshotPartnerRequest(
  submitted: MigrationPartnerRequest,
): MigrationPartnerRequest {
  const top = plainData(asObject(submitted), REQUEST_KEYS);
  const batch = plainData(asObject(top.batch), BATCH_KEYS);
  return Object.freeze({
    source: sourceOf(top.source),
    target: targetOf(top.target),
    batch: Object.freeze({
      scope: stringField(batch.scope),
      batchKey: stringField(batch.batchKey),
      items: Object.freeze(itemsOf(batch.items).map(itemOf)),
    }),
  });
}
