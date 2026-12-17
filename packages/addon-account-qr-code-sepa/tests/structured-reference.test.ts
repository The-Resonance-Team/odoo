import { describe, expect, test } from 'bun:test';

import {
  isValidStructuredReference,
  isValidStructuredReferenceBe,
  isValidStructuredReferenceDk,
  isValidStructuredReferenceFi,
  isValidStructuredReferenceIso,
  isValidStructuredReferenceNl,
  isValidStructuredReferenceNoSe,
  isValidStructuredReferenceSi,
  sanitizeStructuredReference,
} from '@odoo/addon-account-qr-code-sepa';

// Ported from odoo-old/addons/account/tools/structured_reference.py (Odoo 20 @
// 67611077d3ee); account_qr_code_sepa calls it from _get_qr_vals.
describe('sanitize_structured_reference (:8-18)', () => {
  test('removes whitespace', () => {
    expect(sanitizeStructuredReference(' RF18 1234 5678 9 ')).toBe('RF18123456789');
  });

  test('unwraps a Belgian +++ or *** reference', () => {
    expect(sanitizeStructuredReference('+++020/3430/57642+++')).toBe('020343057642');
    expect(sanitizeStructuredReference('***020/3430/57642***')).toBe('020343057642');
  });

  test('keeps other references untouched', () => {
    expect(sanitizeStructuredReference('abc 123')).toBe('abc123');
    expect(sanitizeStructuredReference('+020/3430/57642+++')).toBe('+020/3430/57642+++');
  });
});

describe('country validators', () => {
  test('Belgium (:40-47)', () => {
    expect(isValidStructuredReferenceBe('+++020/3430/57642+++')).toBe(true);
    expect(isValidStructuredReferenceBe('020343057642')).toBe(true);
    expect(isValidStructuredReferenceBe('020343057643')).toBe(false);
    expect(isValidStructuredReferenceBe('123')).toBe(false);
  });

  test('Denmark (:50-62)', () => {
    expect(isValidStructuredReferenceDk('+71<022646321691226+88655702<')).toBe(true);
    expect(isValidStructuredReferenceDk('+71<022646321691225+88655702<')).toBe(false);
    expect(isValidStructuredReferenceDk('022646321691226')).toBe(false);
  });

  test('Finland (:64-75)', () => {
    expect(isValidStructuredReferenceFi('12345672')).toBe(true);
    expect(isValidStructuredReferenceFi('12345673')).toBe(false);
  });

  test('Norway and Sweden (:77-84)', () => {
    expect(isValidStructuredReferenceNoSe('12345678903')).toBe(true);
    expect(isValidStructuredReferenceNoSe('12345678904')).toBe(false);
    expect(isValidStructuredReferenceNoSe('12a')).toBe(false);
  });

  test('Slovenia (:126-168)', () => {
    expect(isValidStructuredReferenceSi('SI01123-456-789')).toBe(true);
    expect(isValidStructuredReferenceSi('SI01123-456-788')).toBe(false);
    expect(isValidStructuredReferenceSi('123456789')).toBe(false);
  });

  test('the Netherlands (:87-124)', () => {
    expect(isValidStructuredReferenceNl(' 5 000 0567 89012345 ')).toBe(true);
    expect(isValidStructuredReferenceNl('1234567')).toBe(true);
    expect(isValidStructuredReferenceNl('500005678901234')).toBe(false);
    expect(isValidStructuredReferenceNl('123456789')).toBe(false);
  });

  test('ISO 11649 (:32-38)', () => {
    expect(isValidStructuredReferenceIso('RF18 1234 5678 9')).toBe(true);
    expect(isValidStructuredReferenceIso('RF18123456780')).toBe(false);
    expect(isValidStructuredReferenceIso('XX18123456789')).toBe(false);
  });
});

describe('is_valid_structured_reference (:170-186)', () => {
  test('accepts any supported country format', () => {
    expect(isValidStructuredReference('+++020/3430/57642+++')).toBe(true);
    expect(isValidStructuredReference(' 5 000 0567 89012345 ')).toBe(true);
    expect(isValidStructuredReference('RF18 1234 5678 9')).toBe(true);
  });

  test('an empty or unparsable reference is invalid', () => {
    expect(isValidStructuredReference(null)).toBe(false);
    expect(isValidStructuredReference(undefined)).toBe(false);
    expect(isValidStructuredReference('')).toBe(false);
    expect(isValidStructuredReference('A free communication')).toBe(false);
  });
});
