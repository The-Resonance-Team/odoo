import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';

import { createKeyring, decrypt, encrypt, redactEnvelope, SecretError } from '../index';
import type { Keyring, SecretErrorCode } from '../index';

const AAD = 'res_company.gelato_api_key';

function bytes(fill: number): Uint8Array {
  return new Uint8Array(32).fill(fill);
}

function keyring(activeKeyId = 'k2'): Keyring {
  return createKeyring({ activeKeyId, keys: { k1: bytes(1), k2: bytes(2) } });
}

function errorOf(run: () => unknown): SecretError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(SecretError);
    return error as SecretError;
  }
  throw new Error('expected the call to throw');
}

function expectCode(run: () => unknown, code: SecretErrorCode): void {
  expect(errorOf(run).code).toBe(code);
}

function bodyOf(envelope: string): string {
  return envelope.split(':')[3];
}

function withBody(envelope: string, body: string): string {
  const [version, scheme, keyId] = envelope.split(':');
  return `${version}:${scheme}:${keyId}:${body}`;
}

function flip(body: string, index: number): string {
  const raw = Buffer.from(body, 'base64url');
  raw[index] ^= 0x01;
  return raw.toString('base64url');
}

describe('round trip', () => {
  test('ASCII, unicode, empty and large values', () => {
    const ring = keyring();
    const values = ['ascii value', 'héllo 世界 🎉 ñ', '', 'x'.repeat(1024 * 1024)];
    for (const value of values) {
      const envelope = encrypt(value, { aad: AAD, keyring: ring });
      expect(decrypt(envelope, { aad: AAD, keyring: ring })).toBe(value);
    }
  });

  test('produces the database CHECK shape', () => {
    const envelope = encrypt('', { aad: AAD, keyring: keyring() });
    expect(envelope).toMatch(/^enc:v1:[A-Za-z0-9_-]{1,32}:[A-Za-z0-9_-]{38,}$/);
    expect(envelope.startsWith('enc:v1:k2:')).toBe(true);
  });

  test('fresh nonce: equal plaintexts differ but both decrypt', () => {
    const ring = keyring();
    const first = encrypt('same', { aad: AAD, keyring: ring });
    const second = encrypt('same', { aad: AAD, keyring: ring });
    expect(first).not.toBe(second);
    expect(decrypt(first, { aad: AAD, keyring: ring })).toBe('same');
    expect(decrypt(second, { aad: AAD, keyring: ring })).toBe('same');
  });
});

describe('authenticated data', () => {
  test('an envelope moved to another column fails', () => {
    const ring = keyring();
    const envelope = encrypt('value', { aad: 'res_company.gelato_api_key', keyring: ring });
    expectCode(
      () => decrypt(envelope, { aad: 'res_company.gelato_webhook_secret', keyring: ring }),
      'decryption-failed',
    );
  });

  test('empty AAD is rejected', () => {
    expectCode(() => encrypt('value', { aad: '', keyring: keyring() }), 'invalid-input');
    const envelope = encrypt('value', { aad: AAD, keyring: keyring() });
    expectCode(() => decrypt(envelope, { aad: '', keyring: keyring() }), 'invalid-input');
  });
});

describe('keys', () => {
  test('an envelope naming a key outside the ring is rejected', () => {
    const ring = keyring();
    const envelope = encrypt('value', { aad: AAD, keyring: ring }).replace(':k2:', ':k9:');
    expectCode(() => decrypt(envelope, { aad: AAD, keyring: ring }), 'unknown-key');
  });

  test('a different key under the same key id is rejected', () => {
    const envelope = encrypt('value', { aad: AAD, keyring: keyring() });
    const other = createKeyring({ activeKeyId: 'k2', keys: { k2: bytes(9) } });
    expectCode(() => decrypt(envelope, { aad: AAD, keyring: other }), 'decryption-failed');
  });

  test('rotation decrypts old keys and encrypts with the active one', () => {
    const oldRing = createKeyring({ activeKeyId: 'k1', keys: { k1: bytes(1) } });
    const oldEnvelope = encrypt('rotate me', { aad: AAD, keyring: oldRing });
    const rotated = keyring('k2');
    expect(decrypt(oldEnvelope, { aad: AAD, keyring: rotated })).toBe('rotate me');
    const newEnvelope = encrypt('rotate me', { aad: AAD, keyring: rotated });
    expect(newEnvelope.startsWith('enc:v1:k2:')).toBe(true);
    expect(decrypt(newEnvelope, { aad: AAD, keyring: rotated })).toBe('rotate me');
    const explicit = encrypt('rotate me', { aad: AAD, keyring: rotated, keyId: 'k1' });
    expect(explicit.startsWith('enc:v1:k1:')).toBe(true);
  });

  test('encrypting with a key id outside the ring is rejected', () => {
    expectCode(
      () => encrypt('value', { aad: AAD, keyring: keyring(), keyId: 'k9' }),
      'unknown-key',
    );
  });
});

describe('keyring', () => {
  test('rejects an empty ring, a missing active key and bad key ids', () => {
    expectCode(() => createKeyring({ activeKeyId: 'k1', keys: {} }), 'invalid-keyring');
    expectCode(
      () => createKeyring({ activeKeyId: 'k9', keys: { k1: bytes(1) } }),
      'invalid-keyring',
    );
    expectCode(
      () => createKeyring({ activeKeyId: 'bad id', keys: { 'bad id': bytes(1) } }),
      'invalid-keyring',
    );
    const long = 'k'.repeat(33);
    expectCode(
      () => createKeyring({ activeKeyId: long, keys: { [long]: bytes(1) } }),
      'invalid-keyring',
    );
  });

  test('rejects keys that are not 32 bytes', () => {
    expectCode(
      () => createKeyring({ activeKeyId: 'k1', keys: { k1: new Uint8Array(31) } }),
      'invalid-keyring',
    );
    expectCode(
      () => createKeyring({ activeKeyId: 'k1', keys: { k1: new Uint8Array(33) } }),
      'invalid-keyring',
    );
  });

  test('copies key material and accepts a Map', () => {
    const key = bytes(7);
    const ring = createKeyring({ activeKeyId: 'k1', keys: { k1: key } });
    key.fill(0);
    expect(
      decrypt(encrypt('value', { aad: AAD, keyring: ring }), { aad: AAD, keyring: ring }),
    ).toBe('value');
    const fromMap = createKeyring({
      activeKeyId: 'k1',
      keys: new Map([['k1', bytes(1)]]),
    });
    expect(
      decrypt(encrypt('value', { aad: AAD, keyring: fromMap }), { aad: AAD, keyring: fromMap }),
    ).toBe('value');
  });
});

describe('tampering', () => {
  const ring = keyring();
  const envelope = encrypt('top secret', { aad: AAD, keyring: ring });

  test('a flipped ciphertext byte fails', () => {
    const tampered = withBody(envelope, flip(bodyOf(envelope), 12));
    expectCode(() => decrypt(tampered, { aad: AAD, keyring: ring }), 'decryption-failed');
  });

  test('a flipped tag byte fails', () => {
    const body = bodyOf(envelope);
    const tampered = withBody(envelope, flip(body, Buffer.from(body, 'base64url').length - 1));
    expectCode(() => decrypt(tampered, { aad: AAD, keyring: ring }), 'decryption-failed');
  });

  test('a truncated body fails', () => {
    // 50-byte plaintext: the body is a multiple of 3 bytes, so dropping one
    // base64url group stays canonical and the tag is simply wrong.
    const longEnvelope = encrypt('y'.repeat(50), { aad: AAD, keyring: ring });
    const tampered = withBody(longEnvelope, bodyOf(longEnvelope).slice(0, -4));
    expectCode(() => decrypt(tampered, { aad: AAD, keyring: ring }), 'decryption-failed');
  });
});

describe('malformed envelopes', () => {
  const ring = keyring();
  const valid = encrypt('value', { aad: AAD, keyring: ring });
  const body = bodyOf(valid);
  const cases: [string, unknown][] = [
    ['empty string', ''],
    ['not a string', 42],
    ['missing body', `${valid.slice(0, valid.lastIndexOf(':'))}:`],
    ['wrong version', valid.replace('enc:v1:', 'enc:v2:')],
    ['no version prefix', body],
    ['empty key id', `enc:v1::${body}`],
    ['long key id', `enc:v1:${'k'.repeat(33)}:${body}`],
    ['key id with a dot', `enc:v1:k.1:${body}`],
    ['short body', `enc:v1:k2:${'A'.repeat(37)}`],
    ['padded body', `enc:v1:k2:${body}=`],
    ['non URL-safe body', `enc:v1:k2:${'A'.repeat(37)}!`],
    ['non-canonical body', `enc:v1:k2:${'A'.repeat(37)}B`],
    ['trailing colon', `${valid}:`],
  ];
  for (const [name, value] of cases) {
    test(name, () => {
      expectCode(() => decrypt(value as string, { aad: AAD, keyring: ring }), 'invalid-envelope');
    });
  }
});

describe('redaction', () => {
  test('keeps version and key id but hides the sealed bytes', () => {
    const envelope = encrypt('value', { aad: AAD, keyring: keyring() });
    const redacted = redactEnvelope(envelope);
    expect(redacted).toBe('enc:v1:k2:[redacted]');
    expect(redacted).not.toContain(bodyOf(envelope));
  });

  test('hides anything that is not an envelope', () => {
    expect(redactEnvelope('plain text')).toBe('[redacted]');
    expect(redactEnvelope(undefined)).toBe('[redacted]');
  });
});

describe('errors never carry keys or plaintext', () => {
  test('failure messages name no value and no key material', () => {
    const ring = keyring();
    const plaintext = 'do-not-leak-this-plaintext';
    const envelope = encrypt(plaintext, { aad: AAD, keyring: ring });
    const key = ring.keys.get('k2') as Uint8Array;
    const attempts: (() => unknown)[] = [
      () => decrypt(envelope, { aad: 'other.column', keyring: ring }),
      () => decrypt(envelope.replace(':k2:', ':k9:'), { aad: AAD, keyring: ring }),
      () => decrypt(withBody(envelope, flip(bodyOf(envelope), 12)), { aad: AAD, keyring: ring }),
      () => decrypt('enc:v1:k2:short', { aad: AAD, keyring: ring }),
      () => encrypt(plaintext, { aad: '', keyring: ring }),
      () => createKeyring({ activeKeyId: 'k1', keys: { k1: new Uint8Array(3) } }),
    ];
    for (const attempt of attempts) {
      const error = errorOf(attempt);
      const text = `${error.name}: ${error.message}\n${error.stack ?? ''}\n${JSON.stringify(error)}`;
      expect(text).not.toContain(plaintext);
      expect(text).not.toContain(Buffer.from(key).toString('hex'));
      expect(text).not.toContain(Buffer.from(key).toString('base64'));
      expect(text).not.toContain(Buffer.from(key).toString('base64url'));
    }
  });
});

describe('boundaries', () => {
  test('the package has no dependency on pkg-db', () => {
    const root = new URL('..', import.meta.url);
    const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies'] as const) {
      expect(manifest[field] ?? {}).not.toHaveProperty('@odoo/pkg-db');
    }
    const files = ['index.ts', ...readdirSync(new URL('lib/', root)).map((name) => `lib/${name}`)];
    for (const file of files) {
      expect(readFileSync(new URL(file, root), 'utf8')).not.toContain('pkg-db');
    }
  });
});
