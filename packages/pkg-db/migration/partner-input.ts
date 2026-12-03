import { createHash } from 'node:crypto';
import type { EvidenceRow } from './checkpoint';
import type { MigrationPartnerBatch, MigrationPartnerItem } from './contract';
import { MigrationValidationError } from './errors';
import { invalidText, requireText } from './validation';

function sourceFields(item: MigrationPartnerItem) {
  return {
    model: item.model,
    recordId: item.recordId,
    sourceName: item.sourceName,
    sourceType: item.sourceType,
    sourceIsCompany: item.sourceIsCompany,
    sourceActive: item.sourceActive,
    companyRef: item.companyRef,
    parentRef: item.parentRef,
    commercialRef: item.commercialRef,
    countryRef: item.countryRef,
    stateRef: item.stateRef,
    industryRef: item.industryRef,
    salespersonRef: item.salespersonRef,
    deferred: item.deferred,
  };
}

export function partnerSource(item: MigrationPartnerItem): string {
  return JSON.stringify(sourceFields(item));
}

function validBase64(raw: string): boolean {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(raw) || raw.length % 4 === 1) return false;
  const encoded = Buffer.from(raw, 'base64').toString('base64');
  return raw.includes('=') ? encoded === raw : encoded.replace(/=+$/, '') === raw;
}

export function validatePartnerBatch(batch: MigrationPartnerBatch): void {
  if (batch.items.length === 0) throw new MigrationValidationError('batch items are required');
  batch.items.forEach((item) => {
    requireText(item.model, 'source model');
    requireText(item.recordId, 'source record id');
    const texts = [
      item.sourceName,
      item.sourceType,
      item.companyRef,
      item.parentRef,
      item.commercialRef,
      item.countryRef,
      item.stateRef,
      item.industryRef,
      item.salespersonRef,
    ];
    if (texts.some((value) => value !== null && invalidText(value))) {
      throw new MigrationValidationError('source partner text is invalid');
    }
    item.deferred.forEach(({ field, encoding, raw }) => {
      requireText(field, 'deferred field');
      if (invalidText(raw)) throw new MigrationValidationError('deferred text is invalid');
      if (encoding === 'base64-bytes' && !validBase64(raw)) {
        throw new MigrationValidationError('deferred encoding is invalid');
      }
      if (encoding === 'json-text') {
        try {
          JSON.parse(raw);
        } catch {
          throw new MigrationValidationError('deferred encoding is invalid');
        }
      }
    });
  });
}

export function partnerHash(batch: MigrationPartnerBatch): string {
  const items = batch.items
    .map((item) =>
      JSON.stringify([partnerSource(item), item.expectedPartnerId?.toString() ?? null]),
    )
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return createHash('sha256')
    .update(JSON.stringify({ scope: batch.scope, batchKey: batch.batchKey, items }))
    .digest('hex');
}

export function isRootContact(item: MigrationPartnerItem): boolean {
  return (
    item.model === 'res.partner' &&
    item.sourceName !== null &&
    item.sourceName.trim() !== '' &&
    item.sourceType === 'contact' &&
    item.companyRef === null &&
    item.parentRef === null &&
    item.commercialRef === item.recordId &&
    item.countryRef === null &&
    item.stateRef === null &&
    item.industryRef === null &&
    item.salespersonRef === null &&
    item.deferred.length === 0
  );
}

/** Include the complete item as well as field- and encoding-specific evidence. */
export function addPartnerEvidence(
  rows: EvidenceRow[],
  scope: string,
  item: MigrationPartnerItem,
): void {
  const identity = { sourceModel: item.model, sourceRecordId: item.recordId, scope };
  const scalars = {
    sourceName: item.sourceName,
    sourceType: item.sourceType,
    sourceIsCompany: item.sourceIsCompany,
    sourceActive: item.sourceActive,
  };
  const references = {
    companyRef: item.companyRef,
    parentRef: item.parentRef,
    commercialRef: item.commercialRef,
    countryRef: item.countryRef,
    stateRef: item.stateRef,
    industryRef: item.industryRef,
    salespersonRef: item.salespersonRef,
  };
  Object.entries(scalars).forEach(([field, value]) =>
    rows.push({
      ...identity,
      sourceKind: 'partner-scalar',
      sourceValue: JSON.stringify([field, value]),
    }),
  );
  Object.entries(references).forEach(([field, value]) =>
    rows.push({
      ...identity,
      sourceKind: 'partner-reference',
      sourceValue: JSON.stringify([field, value]),
    }),
  );
  item.deferred.forEach(({ field, encoding, raw }) =>
    rows.push({
      ...identity,
      sourceKind: 'partner-deferred',
      sourceValue: JSON.stringify([field, encoding, raw]),
    }),
  );
  const wholeItem =
    item.expectedPartnerId === undefined
      ? sourceFields(item)
      : {
          ...sourceFields(item),
          expectedPartnerId: { type: 'bigint', value: item.expectedPartnerId.toString() },
        };
  rows.push({ ...identity, sourceKind: 'partner-item', sourceValue: JSON.stringify(wholeItem) });
}
