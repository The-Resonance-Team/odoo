import { describe, expect, test } from 'bun:test';
import { createCipheriv } from 'node:crypto';

import {
  KSEF_BATCH_ROLES,
  b64,
  decryptKsefBatchPart,
  formatKsefRequestDate,
  ksefBatchExportPayload,
  ksefBatchStatusValues,
  ksefPartAttachmentValues,
  mergeDecryptedParts,
  partAttachmentName,
  prettyJson,
  u64,
} from '../index';

describe('KSeF API values (ksef_api_service.py)', () => {
  test('the subject type per role', () => {
    expect(KSEF_BATCH_ROLES).toEqual({
      seller: 'Subject1',
      buyer: 'Subject2',
      third_party: 'Subject3',
      authorized: 'SubjectAuthorized',
    });
  });

  test('b64 encodes text and bytes, and maps empty to null', () => {
    expect(b64('KEY')).toBe('S0VZ');
    expect(b64(new TextEncoder().encode('KEY'))).toBe('S0VZ');
    expect(b64('')).toBeNull();
    expect(b64(new Uint8Array())).toBeNull();
    expect(b64(null)).toBeNull();
  });

  test('u64 decodes base64 to bytes, and maps empty to null', () => {
    expect(u64('S0VZ')).toEqual(new TextEncoder().encode('KEY'));
    expect(u64(b64('round trip'))).toEqual(new TextEncoder().encode('round trip'));
    expect(u64('')).toBeNull();
    expect(u64(null)).toBeNull();
  });

  test('prettyJson indents with 4 spaces', () => {
    expect(prettyJson({ a: 1 })).toBe('{\n    "a": 1\n}');
  });

  test('dates are formatted as Odoo naive datetimes', () => {
    expect(formatKsefRequestDate(new Date('2026-03-15T12:00:00Z'))).toBe(
      '2026-03-15T12:00:00.000Z',
    );
    expect(formatKsefRequestDate(new Date('2026-03-08T00:00:00Z'))).toBe(
      '2026-03-08T00:00:00.000Z',
    );
  });

  test('the export request payload, from test_request_date_types', () => {
    expect(
      ksefBatchExportPayload({
        dateFrom: new Date('2026-03-08T00:00:00Z'),
        dateTo: new Date('2026-03-15T12:00:00Z'),
        encryptedSymmetricKey: 'RU5D',
        initializationVector: 'SVY=',
      }),
    ).toEqual({
      encryption: { encryptedSymmetricKey: 'RU5D', initializationVector: 'SVY=' },
      filters: {
        dateRange: {
          dateType: 'PermanentStorage',
          from: '2026-03-08T00:00:00.000Z',
          to: '2026-03-15T12:00:00.000Z',
          restrictToPermanentStorageHwmDate: true,
        },
        subjectType: 'Subject2',
      },
    });
  });

  test('another subject type can be asked', () => {
    const payload = ksefBatchExportPayload({
      dateFrom: new Date('2026-03-08T00:00:00Z'),
      dateTo: new Date('2026-03-15T12:00:00Z'),
      encryptedSymmetricKey: 'RU5D',
      initializationVector: 'SVY=',
      subjectType: KSEF_BATCH_ROLES.seller,
    });
    expect(payload.filters.subjectType).toBe('Subject1');
  });

  test('the status answer becomes the batch content and its parts', () => {
    const answer = {
      status: { code: 200 },
      package: {
        parts: [
          {
            partName: 'part-001.zip.aes',
            ordinalNumber: 1,
            url: 'https://ksef/part-001',
            method: 'get',
          },
          {
            partName: 'part-002.zip.aes',
            ordinalNumber: 2,
            url: 'https://ksef/part-002',
            method: null,
          },
        ],
      },
    };
    expect(ksefBatchStatusValues('20260315-EX-1', answer)).toEqual({
      name: '20260315-EX-1',
      content: answer,
      part_ids: [
        {
          part_name: 'part-001.zip.aes',
          part_number: 1,
          download_url: 'https://ksef/part-001',
          download_method: 'GET',
        },
        {
          part_name: 'part-002.zip.aes',
          part_number: 2,
          download_url: 'https://ksef/part-002',
          download_method: 'GET',
        },
      ],
    });
  });

  test('a status answer without a package has no parts', () => {
    expect(ksefBatchStatusValues('x', { status: { code: 100 } }).part_ids).toEqual([]);
  });
});

describe('part decryption (batch_part.py)', () => {
  const key = new Uint8Array(32).fill(7);
  const iv = new Uint8Array(16).fill(3);
  const plaintext = new TextEncoder().encode('the decrypted ZIP slice');

  function encrypt(): Uint8Array {
    const cipher = createCipheriv('aes-256-cbc', key, iv);
    return new Uint8Array(Buffer.concat([cipher.update(plaintext), cipher.final()]));
  }

  test('decrypts AES-CBC and unpads PKCS7', () => {
    expect(decryptKsefBatchPart(key, iv, encrypt())).toEqual(plaintext);
  });

  test('merges the parts in part number order', () => {
    const first = new TextEncoder().encode('first-');
    const second = new TextEncoder().encode('second');
    expect(
      mergeDecryptedParts([
        { partNumber: 2, content: second },
        { partNumber: 1, content: first },
      ]),
    ).toEqual(new TextEncoder().encode('first-second'));
  });

  test('a missing part cannot be merged', () => {
    expect(() => mergeDecryptedParts([{ partNumber: 1, content: null }])).toThrow(
      'no decrypted file',
    );
  });

  test('the attachment is named after the part without .aes', () => {
    expect(partAttachmentName('batch-001.zip.aes')).toBe('batch-001.zip');
    expect(partAttachmentName('batch-001.zip')).toBe('batch-001.zip');
    expect(
      ksefPartAttachmentValues({ partName: 'batch-001.zip.aes', partId: 5, content: plaintext }),
    ).toEqual({
      name: 'batch-001.zip',
      res_model: 'l10n_pl_edi_batch.part',
      res_field: 'decrypted_file',
      res_id: 5,
      raw: plaintext,
    });
  });
});
