import { describe, expect, test } from 'bun:test';

import {
  EU_VAT_COUNTRY_GROUP_XML_ID,
  bumpedSequence,
  isEuB2bFiscalPosition,
  isEuB2cFiscalPosition,
  isOssFiscalPosition,
  ossFiscalPositionName,
  ossFiscalPositionSequence,
} from '../index';

// Odoo source: odoo-old/addons/l10n_eu_oss/models/res_company.py:48-101.
const FLAGS = {
  autoApply: true,
  vatRequired: false,
  foreignVat: null,
  countryGroupXmlId: EU_VAT_COUNTRY_GROUP_XML_ID,
};

describe('fiscal position predicates', () => {
  test('EU B2C: auto apply, VAT not required, EU VAT group', () => {
    expect(isEuB2cFiscalPosition(FLAGS)).toBe(true);
    expect(isEuB2cFiscalPosition({ ...FLAGS, vatRequired: true })).toBe(false);
    expect(isEuB2cFiscalPosition({ ...FLAGS, autoApply: false })).toBe(false);
    expect(isEuB2cFiscalPosition({ ...FLAGS, countryGroupXmlId: 'other' })).toBe(false);
  });

  test('EU B2B: auto apply, VAT required, EU VAT group', () => {
    expect(isEuB2bFiscalPosition({ ...FLAGS, vatRequired: true })).toBe(true);
    expect(isEuB2bFiscalPosition(FLAGS)).toBe(false);
    expect(isEuB2bFiscalPosition({ ...FLAGS, vatRequired: true, autoApply: false })).toBe(false);
    expect(isEuB2bFiscalPosition({ ...FLAGS, vatRequired: true, countryGroupXmlId: null })).toBe(
      false,
    );
  });

  test('OSS: auto apply, VAT not required, no foreign VAT', () => {
    expect(isOssFiscalPosition(FLAGS)).toBe(true);
    expect(isOssFiscalPosition({ ...FLAGS, foreignVat: 'BE01' })).toBe(false);
    expect(isOssFiscalPosition({ ...FLAGS, vatRequired: true })).toBe(false);
    expect(isOssFiscalPosition({ ...FLAGS, autoApply: false })).toBe(false);
  });
});

describe('ossFiscalPositionSequence', () => {
  test('takes the EU B2C sequence and bumps it and everything above', () => {
    expect(ossFiscalPositionSequence({ euB2cSequence: 10 })).toEqual({
      ossSequence: 10,
      offset: 1,
      bump: { from: 10, inclusive: true },
    });
  });

  test('goes right after the EU B2B position with a bigger offset', () => {
    expect(ossFiscalPositionSequence({ euB2cSequence: null, euB2bSequence: 10 })).toEqual({
      ossSequence: 11,
      offset: 2,
      bump: { from: 10, inclusive: false },
    });
  });

  test('goes one after the highest position otherwise, or at 1', () => {
    expect(ossFiscalPositionSequence({ maxSequence: 7 })).toEqual({
      ossSequence: 8,
      offset: 1,
      bump: null,
    });
    expect(ossFiscalPositionSequence({})).toEqual({ ossSequence: 1, offset: 1, bump: null });
    expect(ossFiscalPositionSequence({ euB2bSequence: null, maxSequence: null })).toEqual({
      ossSequence: 1,
      offset: 1,
      bump: null,
    });
  });

  test('B2C wins over B2B', () => {
    expect(ossFiscalPositionSequence({ euB2cSequence: 3, euB2bSequence: 10 }).ossSequence).toBe(3);
  });
});

describe('bumpedSequence', () => {
  test('B2C bump includes the B2C position itself', () => {
    const decision = ossFiscalPositionSequence({ euB2cSequence: 10 });
    expect(bumpedSequence(9, decision)).toBe(9);
    expect(bumpedSequence(10, decision)).toBe(11);
    expect(bumpedSequence(11, decision)).toBe(12);
  });

  test('B2B bump excludes the B2B position and adds two', () => {
    const decision = ossFiscalPositionSequence({ euB2bSequence: 10 });
    expect(bumpedSequence(10, decision)).toBe(10);
    expect(bumpedSequence(11, decision)).toBe(13);
    expect(bumpedSequence(12, decision)).toBe(14);
  });

  test('no bump without a B2C or B2B position', () => {
    expect(bumpedSequence(10, ossFiscalPositionSequence({ maxSequence: 5 }))).toBe(10);
  });
});

describe('ossFiscalPositionName', () => {
  test('names the position after the destination country', () => {
    expect(ossFiscalPositionName('Belgium')).toBe('OSS B2C Belgium');
  });
});
