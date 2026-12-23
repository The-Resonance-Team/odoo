import { describe, expect, test } from 'bun:test';

import {
  existingImportedNumbers,
  halfFetchedBills,
  importRemaining,
  importTarget,
  importTimeBudgetReached,
  ksefNumbersFromZipNames,
  ksefXmlAttachmentValues,
  latestBatchByDateTo,
  newKsefNumbers,
  postImportDecision,
  truncatedRestRequest,
} from '../index';
import { batch, bill, utc } from './helpers';

describe('ksefNumbersFromZipNames (_cron_import)', () => {
  test('keeps the .xml entries without their suffix, first seen once', () => {
    expect(ksefNumbersFromZipNames(['a.xml', 'b.xml', '_metadata.json', 'a.xml', 'c.txt'])).toEqual(
      ['a', 'b'],
    );
  });

  test('a KSeF number may contain slashes', () => {
    expect(ksefNumbersFromZipNames(['5265877635-20260501-010080-DD2B5E-AA/1.xml'])).toEqual([
      '5265877635-20260501-010080-DD2B5E-AA/1',
    ]);
  });
});

describe('existingImportedNumbers and newKsefNumbers', () => {
  const bills = [
    bill({ ksefNumber: 'known', status: null }),
    bill({ ksefNumber: 'fetch-ready', status: 'fetch_ready' }),
    bill({ ksefNumber: 'fetch-failed', status: 'fetch_failed' }),
    bill({ ksefNumber: 'other-company', companyId: 2 }),
    bill({ ksefNumber: 'not-a-bill', moveType: 'out_invoice' }),
  ];

  test('a bill already imported is skipped, except half-fetched ones', () => {
    expect(existingImportedNumbers(['known', 'fetch-ready', 'fetch-failed'], bills, 1)).toEqual(
      new Set(['known']),
    );
  });

  test('the new numbers keep the ZIP order', () => {
    expect(newKsefNumbers(['new-1', 'known', 'new-2'], bills, 1)).toEqual(['new-1', 'new-2']);
  });
});

describe('halfFetchedBills and importTarget', () => {
  const bills = [
    bill({ id: 10, ksefNumber: 'half' }),
    bill({ id: 11, ksefNumber: 'half' }),
    bill({ id: 12, ksefNumber: 'other' }),
  ];

  test('groups the bills of the new numbers by KSeF number', () => {
    expect(halfFetchedBills(['half'], bills, 1)).toEqual(new Map([['half', [10, 11]]]));
  });

  test('fills a half-fetched bill, or creates a vendor bill', () => {
    const halfFetched = halfFetchedBills(['half'], bills, 1);
    expect(importTarget('half', halfFetched)).toEqual({ kind: 'fill', moveIds: [10, 11] });
    expect(importTarget('new', halfFetched)).toEqual({
      kind: 'create',
      values: { move_type: 'in_invoice', l10n_pl_edi_number: 'new' },
    });
  });
});

describe('ksefXmlAttachmentValues', () => {
  test('links the XML to the bill as the single download does', () => {
    const xml = new TextEncoder().encode('<Faktura/>');
    expect(
      ksefXmlAttachmentValues({ ksefNumber: '5265877635/2026/1', companyId: 3, moveId: 9, xml }),
    ).toEqual({
      name: 'KSeF-5265877635_2026_1.xml',
      description: 'KSeF Fetched Invoice XML',
      mimetype: 'application/xml',
      company_id: 3,
      res_model: 'account.move',
      res_id: 9,
      res_field: 'l10n_pl_edi_attachment_file',
      raw: xml,
    });
  });
});

describe('truncatedRestRequest and postImportDecision', () => {
  const batchDateTo = utc('2026-11-08T00:00:00Z');

  test('a truncated package requests the rest from where KSeF stopped', () => {
    const ksefPackage = {
      isTruncated: true,
      lastPermanentStorageDate: '2026-11-05T10:00:00+00:00',
    };
    expect(truncatedRestRequest(ksefPackage, batchDateTo)).toEqual({
      dateFrom: utc('2026-11-05T10:00:00Z'),
      dateTo: batchDateTo,
    });
    expect(postImportDecision({ ksefPackage, kind: 'historic', batchDateTo })).toEqual({
      kind: 'request-rest',
      dateFrom: utc('2026-11-05T10:00:00Z'),
      dateTo: batchDateTo,
    });
  });

  test('a truncated package without a storage date cannot be requested', () => {
    expect(() => truncatedRestRequest({ isTruncated: true }, batchDateTo)).toThrow(
      'lastPermanentStorageDate',
    );
  });

  test('a complete historic batch moves the history on; a today one does nothing', () => {
    expect(postImportDecision({ ksefPackage: {}, kind: 'historic', batchDateTo })).toEqual({
      kind: 'historic-next',
    });
    expect(postImportDecision({ ksefPackage: {}, kind: 'today', batchDateTo })).toEqual({
      kind: 'none',
    });
    expect(truncatedRestRequest({}, batchDateTo)).toBeNull();
  });
});

describe('import time budget and batch order', () => {
  test('the budget is reached only between two bills', () => {
    expect(importTimeBudgetReached(1, 3, 100, 100)).toBe(true);
    expect(importTimeBudgetReached(3, 3, 100, 100)).toBe(false);
    expect(importTimeBudgetReached(1, 3, 99, 100)).toBe(false);
  });

  test('the latest batch by date_to is imported first', () => {
    const older = batch({ dateTo: utc('2026-11-01T00:00:00Z') });
    const newer = batch({ dateTo: utc('2026-11-05T00:00:00Z') });
    expect(latestBatchByDateTo([older, newer])?.id).toBe(newer.id);
    expect(importRemaining([older, newer])).toBe(1);
  });
});
