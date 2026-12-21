import { describe, expect, test } from 'bun:test';

import {
  DE_STNR_REGIONS,
  DeStnrError,
  compactDeStnr,
  deStnrRegions,
  isDeStnrValid,
  toDeCountryNumber,
  validateDeStnr,
} from '@odoo/addon-l10n-de';

const thrown = (run: () => unknown): DeStnrError => {
  try {
    run();
  } catch (error) {
    if (error instanceof DeStnrError) return error;
    throw error;
  }
  throw new Error('expected a DeStnrError');
};

describe('compactDeStnr (stdnum/de/stnr.py:124-127)', () => {
  test('strips spaces, dash, dot, slash and comma', () => {
    expect(compactDeStnr(' 181/815/0815 5')).toBe('18181508155');
    expect(compactDeStnr('18-1.8/1,5 08155')).toBe('18181508155');
    expect(compactDeStnr('1234567890')).toBe('1234567890');
  });
});

describe('validateDeStnr (stdnum/de/stnr.py:130-142)', () => {
  test('accepts the stdnum docstring vectors', () => {
    expect(validateDeStnr(' 181/815/0815 5')).toBe('18181508155');
    expect(validateDeStnr('201/123/12340', 'Sachsen')).toBe('20112312340');
    expect(validateDeStnr('4151081508156', 'Thuringen')).toBe('4151081508156');
  });

  test('rejects a bad format as invalid_format', () => {
    expect(thrown(() => validateDeStnr('4151181508156', 'Thuringen')).code).toBe('invalid_format');
    expect(thrown(() => validateDeStnr('not-a-number')).code).toBe('invalid_format');
  });

  test('rejects a bad length as invalid_length', () => {
    expect(thrown(() => validateDeStnr('136695978')).code).toBe('invalid_length');
  });

  test('rejects an unknown region as invalid_component', () => {
    expect(thrown(() => validateDeStnr('20112312340', 'Atlantis')).code).toBe('invalid_component');
  });

  test('checks digits before length (Python stdnum order)', () => {
    expect(thrown(() => validateDeStnr('abc')).code).toBe('invalid_format');
  });
});

describe('isDeStnrValid (stdnum/de/stnr.py:145-152)', () => {
  test('is validate as a boolean', () => {
    expect(isDeStnrValid(' 181/815/0815 5')).toBe(true);
    expect(isDeStnrValid('201/123/12340', 'Sachsen')).toBe(true);
    expect(isDeStnrValid('4151181508156', 'Thuringen')).toBe(false);
    expect(isDeStnrValid('136695978')).toBe(false);
    expect(isDeStnrValid('20112312340', 'Atlantis')).toBe(false);
  });
});

describe('deStnrRegions (stdnum/de/stnr.py:155-160)', () => {
  test('lists every matching region sorted by name', () => {
    const regions = deStnrRegions('20112312340');
    expect(regions).toContain('Sachsen');
    expect(regions).toContain('Nordrhein-Westfalen');
    expect(regions).toEqual([...regions].sort());
  });

  test('the 13-digit country number matches exactly its region', () => {
    expect(deStnrRegions('1118018150815')).toEqual(['Berlin']);
  });

  test('the module knows the 16 German states', () => {
    expect(DE_STNR_REGIONS).toHaveLength(16);
    expect(DE_STNR_REGIONS).toContain('Thüringen');
  });
});

describe('toDeCountryNumber (stdnum/de/stnr.py:173-189)', () => {
  test('converts a regional number with its region', () => {
    expect(toDeCountryNumber('20112312340', 'Sachsen')).toBe('3201012312340');
    expect(toDeCountryNumber(' 181/815/0815 5', 'Nordrhein-Westfalen')).toBe('5181081508155');
  });

  test('is ambiguous without a region', () => {
    expect(thrown(() => toDeCountryNumber('20112312340')).code).toBe('invalid_component');
  });

  test('a country-wide number has no regional match', () => {
    expect(thrown(() => toDeCountryNumber('4151081508156', 'Thüringen')).code).toBe(
      'invalid_format',
    );
  });

  test('rejects an unknown region', () => {
    expect(thrown(() => toDeCountryNumber('20112312340', 'Atlantis')).code).toBe(
      'invalid_component',
    );
  });
});
