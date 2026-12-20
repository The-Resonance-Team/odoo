import { describe, expect, test } from 'bun:test';

import {
  NorwayIdentifierError,
  bronnoysundNumber,
  deduceCountryCode,
  setBronnoysundNumber,
} from '@odoo/addon-l10n-no';

describe('bronnoysundNumber (_compute_l10n_no_bronnoysund_number)', () => {
  test('returns the NO_EN additional identifier or null', () => {
    expect(bronnoysundNumber({ NO_EN: '974760673' })).toBe('974760673');
    expect(bronnoysundNumber({})).toBeNull();
    expect(bronnoysundNumber({ OTHER: 'x' })).toBeNull();
  });
});

describe('setBronnoysundNumber (_inverse_l10n_no_bronnoysund_number)', () => {
  test('normalizes and stores a valid value', () => {
    expect(setBronnoysundNumber({}, '974 760 673')).toEqual({ NO_EN: '974760673' });
    expect(setBronnoysundNumber({ OTHER: 'x' }, '123456785')).toEqual({
      OTHER: 'x',
      NO_EN: '123456785',
    });
  });

  test('removes NO_EN for an empty value and keeps the other identifiers', () => {
    expect(setBronnoysundNumber({ NO_EN: '974760673', OTHER: 'x' }, '')).toEqual({ OTHER: 'x' });
    expect(setBronnoysundNumber({ NO_EN: '974760673' }, null)).toEqual({});
  });

  test('rejects an invalid organisation number', () => {
    expect(() => setBronnoysundNumber({}, '974760674')).toThrow(NorwayIdentifierError);
  });
});

describe('deduceCountryCode (_deduce_country_code)', () => {
  test('a NO_EN identifier forces Norway', () => {
    expect(deduceCountryCode({ NO_EN: '974760673' }, 'SE')).toBe('NO');
    expect(deduceCountryCode({ NO_EN: '974760673' }, null)).toBe('NO');
  });

  test('otherwise keeps the base result', () => {
    expect(deduceCountryCode({}, 'SE')).toBe('SE');
    expect(deduceCountryCode({}, null)).toBeNull();
  });
});
