import { describe, expect, test } from 'bun:test';

import {
  SEVEN_DAYS_IN_SECONDS,
  generateSignedUrlV4,
  getCanonicalHeaders,
  getExpirationSecondsV4,
  getV4NowDtstamps,
  type SignedUrlSigner,
} from '../index';

// Expected values produced by running the Odoo 20 source
// cloud_storage_google/utils/cloud_storage_google_utils.py with a fixed clock
// (2026-12-19T12:34:56.789Z) and a fake signing credential that returns the
// bytes deadbeef.

const NOW = new Date('2026-12-19T12:34:56.789Z');
const SIGNER_EMAIL = 'account@project.iam.gserviceaccount.com';

function createSigner(): { signer: SignedUrlSigner; signed: string[] } {
  const signed: string[] = [];
  return {
    signed,
    signer: {
      signerEmail: SIGNER_EMAIL,
      signBytes(data) {
        signed.push(new TextDecoder().decode(data));
        return Uint8Array.from([0xde, 0xad, 0xbe, 0xef]);
      },
    },
  };
}

describe('getExpirationSecondsV4 (cloud_storage_google_utils.py:24-60)', () => {
  test('a number is used as seconds', () => {
    expect(getExpirationSecondsV4(300, NOW)).toBe(300);
    expect(getExpirationSecondsV4(90.5, NOW)).toBe(90);
  });

  test('a Date is the truncated difference from now', () => {
    expect(getExpirationSecondsV4(new Date(NOW.getTime() + 120_900), NOW)).toBe(120);
    expect(getExpirationSecondsV4(new Date(NOW.getTime() - 1_900), NOW)).toBe(-1);
  });

  test('more than seven days raises like ValueError', () => {
    expect(SEVEN_DAYS_IN_SECONDS).toBe(604800);
    expect(() => getExpirationSecondsV4(604_801, NOW)).toThrow(
      'Max allowed expiration interval is seven days 604800',
    );
    expect(getExpirationSecondsV4(604_800, NOW)).toBe(604_800);
  });

  test('an unsupported type raises like TypeError', () => {
    expect(() => getExpirationSecondsV4('x' as unknown as number, NOW)).toThrow(TypeError);
  });
});

describe('getV4NowDtstamps (cloud_storage_google_utils.py:63-72)', () => {
  test('formats the UTC timestamp and datestamp', () => {
    expect(getV4NowDtstamps(NOW)).toEqual({
      timestamp: '20261219T123456Z',
      datestamp: '20261219',
    });
  });
});

describe('getCanonicalHeaders (cloud_storage_google_utils.py:75-109)', () => {
  test('lowercases, strips, collapses whitespace and sorts', () => {
    expect(
      getCanonicalHeaders({
        'Content-Type': '  text/plain  ',
        'X-Goog-Meta': 'a   b',
        host: 'storage.googleapis.com',
      }),
    ).toEqual({
      canonicalHeaders: [
        'content-type:text/plain',
        'host:storage.googleapis.com',
        'x-goog-meta:a b',
      ],
      orderedHeaders: [
        ['content-type', 'text/plain'],
        ['host', 'storage.googleapis.com'],
        ['x-goog-meta', 'a b'],
      ],
    });
  });

  test('repeated names are joined with commas', () => {
    expect(
      getCanonicalHeaders([
        ['X-B', 'two'],
        ['x-b', ' one '],
        ['A', 'z'],
      ]),
    ).toEqual({
      canonicalHeaders: ['a:z', 'x-b:two,one'],
      orderedHeaders: [
        ['a', 'z'],
        ['x-b', 'two,one'],
      ],
    });
  });

  test('no headers is empty', () => {
    expect(getCanonicalHeaders(null)).toEqual({ canonicalHeaders: [], orderedHeaders: [] });
  });
});

describe('generateSignedUrlV4 (cloud_storage_google_utils.py:112-290)', () => {
  test('GET with a response type and disposition', () => {
    const { signer, signed } = createSigner();
    const url = generateSignedUrlV4({
      signer,
      resource: '/bucket_name/0/uuid/file%20name.txt',
      expiration: 300,
      now: NOW,
      method: 'GET',
      responseType: 'text/plain',
      responseDisposition: 'inline; filename="file name.txt"',
      headers: { 'Content-Type': 'text/plain' },
    });
    expect(url).toBe(
      'https://storage.googleapis.com/bucket_name/0/uuid/file%20name.txt?X-Goog-Algorithm=GOOG4-RSA-SHA256&X-Goog-Credential=account%40project.iam.gserviceaccount.com%2F20261219%2Fauto%2Fstorage%2Fgoog4_request&X-Goog-Date=20261219T123456Z&X-Goog-Expires=300&X-Goog-SignedHeaders=content-type%3Bhost&response-content-disposition=inline%3B%20filename%3D%22file%20name.txt%22&response-content-type=text%2Fplain&X-Goog-Signature=deadbeef',
    );
    expect(signed).toEqual([
      'GOOG4-RSA-SHA256\n20261219T123456Z\n20261219/auto/storage/goog4_request\n728fb6d53f9d5866202de4906a237e101f0404a40f12ef89d0378e377582154f',
    ]);
  });

  test('PUT without headers signs only the host', () => {
    const { signer, signed } = createSigner();
    const url = generateSignedUrlV4({
      signer,
      resource: '/bucket_name/0/uuid/file.txt',
      expiration: 300,
      now: NOW,
      method: 'PUT',
    });
    expect(url).toBe(
      'https://storage.googleapis.com/bucket_name/0/uuid/file.txt?X-Goog-Algorithm=GOOG4-RSA-SHA256&X-Goog-Credential=account%40project.iam.gserviceaccount.com%2F20261219%2Fauto%2Fstorage%2Fgoog4_request&X-Goog-Date=20261219T123456Z&X-Goog-Expires=300&X-Goog-SignedHeaders=host&X-Goog-Signature=deadbeef',
    );
    expect(signed).toEqual([
      'GOOG4-RSA-SHA256\n20261219T123456Z\n20261219/auto/storage/goog4_request\n2d922e8401cff7bda915b5bb05a772d4daf5ab56fc4c589b6d6bb003c6a580dd',
    ]);
  });

  test('RESUMABLE becomes POST with the resumable header and extra query parameters', () => {
    const { signer, signed } = createSigner();
    const url = generateSignedUrlV4({
      signer,
      resource: '/b/x.txt',
      expiration: 10,
      now: NOW,
      method: 'RESUMABLE',
      queryParameters: { foo: null, bar: 'a b' },
      generation: '5',
    });
    expect(url).toBe(
      'https://storage.googleapis.com/b/x.txt?X-Goog-Algorithm=GOOG4-RSA-SHA256&X-Goog-Credential=account%40project.iam.gserviceaccount.com%2F20261219%2Fauto%2Fstorage%2Fgoog4_request&X-Goog-Date=20261219T123456Z&X-Goog-Expires=10&X-Goog-SignedHeaders=host%3Bx-goog-resumable&bar=a%20b&foo=&generation=5&X-Goog-Signature=deadbeef',
    );
    expect(signed).toEqual([
      'GOOG4-RSA-SHA256\n20261219T123456Z\n20261219/auto/storage/goog4_request\n408c14e71b6d0ed31243ae3bcba5040b160caf932d664b000ab07cc11f5dfe48',
    ]);
  });

  test('does not mutate the headers or query parameters it receives', () => {
    const { signer } = createSigner();
    const headers = { 'Content-Type': 'text/plain' };
    const queryParameters = { bar: 'a b' };
    generateSignedUrlV4({
      signer,
      resource: '/b/x.txt',
      expiration: 10,
      now: NOW,
      headers,
      queryParameters,
    });
    expect(headers).toEqual({ 'Content-Type': 'text/plain' });
    expect(queryParameters).toEqual({ bar: 'a b' });
  });
});
