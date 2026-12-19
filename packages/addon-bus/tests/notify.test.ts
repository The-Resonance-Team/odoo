import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH,
  getNotifyPayloads,
  jsonDump,
  parseNotifyPayloadMaxLength,
  utf8ByteLength,
} from '../index';

// Odoo 20 source: odoo-old/addons/bus/models/bus.py:21-28, 51-68 (pinned
// 67611077d3ee) and the Odoo test
// odoo-old/addons/bus/tests/test_notify.py::test_get_notify_payloads.

const channel = ['dummy_db', 'dummy_model', 12345] as const;
const maxLength = DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH;

function checkPayloadSizes(payloads: readonly string[]): void {
  for (const payload of payloads) {
    expect(utf8ByteLength(payload)).toBeLessThan(maxLength);
  }
}

describe('parseNotifyPayloadMaxLength (bus.py:21-28)', () => {
  test('an unset value uses the default', () => {
    expect(parseNotifyPayloadMaxLength(undefined)).toBe(8000);
  });

  test('an integer is parsed, whitespace and sign included', () => {
    expect(parseNotifyPayloadMaxLength('12000')).toBe(12000);
    expect(parseNotifyPayloadMaxLength(' 42 ')).toBe(42);
    expect(parseNotifyPayloadMaxLength('-5')).toBe(-5);
  });

  test('a non-integer falls back to the default', () => {
    expect(parseNotifyPayloadMaxLength('12.5')).toBe(8000);
    expect(parseNotifyPayloadMaxLength('')).toBe(8000);
    expect(parseNotifyPayloadMaxLength('abc')).toBe(8000);
  });
});

describe('getNotifyPayloads (bus.py:51-68)', () => {
  test('no channel, no payload', () => {
    expect(getNotifyPayloads([])).toEqual([]);
  });

  test('a small payload is not split', () => {
    const channels = [channel];
    expect(utf8ByteLength(jsonDump(channels))).toBeLessThan(maxLength);
    const payloads = getNotifyPayloads(channels);
    expect(payloads).toHaveLength(1);
  });

  test('a payload below the threshold is not split, however many channels', () => {
    const channels = Array.from({ length: 100 }, () => channel);
    expect(utf8ByteLength(jsonDump(channels))).toBeLessThan(maxLength);
    const payloads = getNotifyPayloads(channels);
    expect(payloads).toHaveLength(1);
    checkPayloadSizes(payloads);
  });

  test('a payload at or above the threshold is split recursively', () => {
    const channels = Array.from({ length: 1000 }, () => channel);
    expect(utf8ByteLength(jsonDump(channels))).toBeGreaterThanOrEqual(maxLength);
    const payloads = getNotifyPayloads(channels);
    expect(payloads.length).toBeGreaterThan(1);
    checkPayloadSizes(payloads);
  });

  test('a single fat channel is never split even above the threshold', () => {
    const fatChannel = ['dummy_db'.repeat(1000), 'dummy_model'.repeat(1000), 12345 * 1000];
    const channels = [fatChannel];
    expect(utf8ByteLength(jsonDump(channels))).toBeGreaterThanOrEqual(maxLength);
    const payloads = getNotifyPayloads(channels);
    expect(payloads).toHaveLength(1);
    expect(() => checkPayloadSizes(payloads)).toThrow();
  });
});
