import { describe, expect, test } from 'bun:test';

import { compareVersions, parseVersion, versionAtLeast } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/parse_version.py:25-79.
// The ordering chains are the assertions of that file's `__main__` block.

function isStrictlyIncreasing(versions: readonly string[]): boolean {
  return versions.every(
    (version, index) =>
      index === 0 || compareVersions(parseVersion(versions[index - 1]), parseVersion(version)) < 0,
  );
}

describe('parseVersion', () => {
  test('the setuptools ordering chain is strictly increasing', () => {
    expect(
      isStrictlyIncreasing([
        '0',
        '4.2',
        '4.2.3.4',
        '5.0.0-alpha',
        '5.0.0-rc1',
        '5.0.0-rc1.1',
        '5.0.0_rc2',
        '5.0.0_rc3',
        '5.0.0',
      ]),
    ).toBe(true);
  });

  test('the second ordering chain is strictly increasing', () => {
    expect(isStrictlyIncreasing(['5.0.0-0_rc3', '5.0.0-1dev', '5.0.0-1'])).toBe(true);
  });

  test('2.4.0 is the same key as 2.4', () => {
    expect(parseVersion('2.4.0')).toEqual(parseVersion('2.4'));
  });

  test('an empty version is 0.1', () => {
    expect(parseVersion('')).toEqual(parseVersion('0.1'));
    expect(parseVersion(null)).toEqual(parseVersion('0.1'));
  });

  test('numeric components are padded to eight digits', () => {
    expect(parseVersion('0.12.6')).toEqual(['00000000', '00000012', '00000006', '*final']);
  });
});

describe('compareVersions', () => {
  test('0.12.0 is below 0.12.2', () => {
    expect(compareVersions(parseVersion('0.12.0'), parseVersion('0.12.2'))).toBe(-1);
  });

  test('0.12.2 is above 0.12.0', () => {
    expect(compareVersions(parseVersion('0.12.2'), parseVersion('0.12.0'))).toBe(1);
  });

  test('equal keys compare equal', () => {
    expect(compareVersions(parseVersion('0.12.6'), parseVersion('0.12.6'))).toBe(0);
  });

  test('a shorter tuple sorts before its extension', () => {
    expect(compareVersions(['a'], ['a', 'b'])).toBe(-1);
    expect(compareVersions(['a', 'b'], ['a'])).toBe(1);
  });
});

describe('versionAtLeast', () => {
  test('0.12.6 is at least 0.12.0', () => {
    expect(versionAtLeast('0.12.6', '0.12.0')).toBe(true);
  });

  test('0.11.0 is not at least 0.12.0', () => {
    expect(versionAtLeast('0.11.0', '0.12.0')).toBe(false);
  });

  test('an equal version is at least itself', () => {
    expect(versionAtLeast('0.12.0', '0.12.0')).toBe(true);
  });
});
