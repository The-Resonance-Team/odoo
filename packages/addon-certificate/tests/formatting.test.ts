import { describe, expect, test } from 'bun:test';

import { encodebytes, getFormattedValue, intToBytes } from '../index';
import { text } from './fixtures';

describe('formatting', () => {
  test('encodebytes folds base64 at 76 characters with a trailing newline', () => {
    const data = new Uint8Array(57).fill(0x61);
    const base64 = Buffer.from(data).toString('base64');
    expect(base64).toHaveLength(76);
    expect(text(encodebytes(data))).toBe(`${base64}\n`);

    const longer = new Uint8Array(58).fill(0x61);
    const lines = text(encodebytes(longer)).split('\n');
    expect(lines.at(-1)).toBe('');
    expect(lines.slice(0, -1).every((line) => line.length <= 76)).toBe(true);
    expect(lines.join('')).toBe(Buffer.from(longer).toString('base64'));
  });

  test('encodebytes of empty data is empty', () => {
    expect(text(encodebytes(new Uint8Array()))).toBe('');
  });

  test('getFormattedValue selects encodebytes, base64 or raw', () => {
    const data = Uint8Array.of(1, 2, 3, 4);
    expect(text(getFormattedValue(data))).toBe('AQIDBA==\n');
    expect(text(getFormattedValue(data, 'base64'))).toBe('AQIDBA==');
    expect(getFormattedValue(data, 'other')).toBe(data);
  });

  test('intToBytes is minimal big-endian, so zero is empty', () => {
    expect(intToBytes(0n)).toEqual(new Uint8Array());
    expect(intToBytes(1n)).toEqual(Uint8Array.of(1));
    expect(intToBytes(255n)).toEqual(Uint8Array.of(255));
    expect(intToBytes(256n)).toEqual(Uint8Array.of(1, 0));
    expect(intToBytes(65537n)).toEqual(Uint8Array.of(1, 0, 1));
  });

  test('intToBytes supports little endian', () => {
    expect(intToBytes(256n, 'little')).toEqual(Uint8Array.of(0, 1));
  });
});
