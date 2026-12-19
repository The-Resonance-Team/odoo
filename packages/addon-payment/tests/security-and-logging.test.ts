import { describe, expect, test } from 'bun:test';
import { createHash, createHmac } from 'node:crypto';

import {
  checkAccessToken,
  constantTimeEquals,
  generateAccessToken,
  generateIdempotencyKey,
  maskSensitiveData,
  maskSensitiveString,
  verifySignature,
} from '../index';

// Expected token vectors are computed from Odoo's documented algorithm:
// HMAC-SHA256 over repr((scope, "|".join(str(val)))).
const EXPECTED_MESSAGE = "('generate_access_token', '1|1111.11|2')";

describe('access tokens (utils.py:24-62)', () => {
  const secret = 'test-secret';

  test('a generated token verifies against the same values', () => {
    const token = generateAccessToken(secret, [1, 1111.11, 2]);
    expect(token).toBe(createHmac('sha256', secret).update(EXPECTED_MESSAGE).digest('hex'));
    expect(checkAccessToken(token, secret, [1, 1111.11, 2])).toBe(true);
    expect(checkAccessToken(token, secret, [1, 1111.12, 2])).toBe(false);
  });

  test('generation is deterministic', () => {
    expect(generateAccessToken(secret, ['a'])).toBe(generateAccessToken(secret, ['a']));
  });

  test('an empty token never verifies', () => {
    expect(checkAccessToken('', secret, [1])).toBe(false);
    expect(checkAccessToken(null, secret, [1])).toBe(false);
    expect(checkAccessToken(undefined, secret, [1])).toBe(false);
  });

  test('values use Python str semantics', () => {
    const token = generateAccessToken(secret, [true, false, null]);
    expect(token).toBe(
      createHmac('sha256', secret)
        .update("('generate_access_token', 'True|False|None')")
        .digest('hex'),
    );
  });

  test('a value with a single quote is repr-ed with double quotes', () => {
    const token = generateAccessToken(secret, ["it's"]);
    expect(token).toBe(
      createHmac('sha256', secret).update("('generate_access_token', \"it's\")").digest('hex'),
    );
  });
});

describe('idempotency keys (utils.py:282-309)', () => {
  test('SHA-1 of database uuid, reference and scope', () => {
    expect(generateIdempotencyKey('uuid', 'REF')).toBe(
      createHash('sha1').update('uuidREF').digest('hex'),
    );
    expect(generateIdempotencyKey('uuid', 'REF', 'pay')).toBe(
      createHash('sha1').update('uuidREFpay').digest('hex'),
    );
    expect(generateIdempotencyKey('uuid', 'REF', null)).toBe(generateIdempotencyKey('uuid', 'REF'));
  });
});

describe('signature verification (utils.py:253-278)', () => {
  test('identical signatures pass', () => {
    expect(verifySignature('valid_signature', 'valid_signature')).toBe(true);
    expect(constantTimeEquals('abc', 'abc')).toBe(true);
  });

  test('a different signature fails', () => {
    expect(verifySignature('invalid_signature', 'valid_signature')).toBe(false);
    expect(constantTimeEquals('abc', 'abd')).toBe(false);
    expect(constantTimeEquals('abc', 'abcd')).toBe(false);
  });

  test('a missing received or expected signature fails', () => {
    expect(verifySignature(null, 'valid_signature')).toBe(false);
    expect(verifySignature('valid_signature', null)).toBe(false);
    expect(verifySignature('', 'valid_signature')).toBe(false);
  });
});

describe('sensitive data masking (logging.py:9-91)', () => {
  const keys = new Set(['card_number']);

  test('string values of sensitive keys are redacted', () => {
    expect(maskSensitiveString('{"card_number": "1234"}', keys)).toBe(
      '{"card_number": "[REDACTED]"}',
    );
    expect(maskSensitiveString("{'card_number': '1234'}", keys)).toBe(
      "{'card_number': '[REDACTED]'}",
    );
    expect(maskSensitiveString('{"other": "1234"}', keys)).toBe('{"other": "1234"}');
  });

  test('objects are masked recursively', () => {
    expect(
      maskSensitiveData(
        { card_number: '1234', nested: { card_number: '5678' }, list: [{ card_number: '9' }] },
        keys,
      ),
    ).toEqual({
      card_number: '[REDACTED]',
      nested: { card_number: '[REDACTED]' },
      list: [{ card_number: '[REDACTED]' }],
    });
  });

  test('arrays and sets keep their type and strings are masked', () => {
    expect(maskSensitiveData(['{"card_number": "1"}', 2], keys)).toEqual([
      '{"card_number": "[REDACTED]"}',
      2,
    ]);
    const maskedSet = maskSensitiveData(new Set(['{"card_number": "1"}']), keys) as Set<string>;
    expect(maskedSet instanceof Set).toBe(true);
    expect([...maskedSet]).toEqual(['{"card_number": "[REDACTED]"}']);
  });

  test('scalars are returned unchanged', () => {
    expect(maskSensitiveData(42, keys)).toBe(42);
    expect(maskSensitiveData(null, keys)).toBeNull();
  });
});
