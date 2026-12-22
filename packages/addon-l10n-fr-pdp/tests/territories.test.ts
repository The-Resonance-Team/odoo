import { describe, expect, test } from 'bun:test';

import {
  ALL_DROM_COM,
  ALL_FRANCE_TERRITORIES,
  isFranceTerritory,
  getTerritoryType,
  shouldUseEinvoicing,
  mapCountryCodeForPpf,
  getSpecificIdentifierScheme,
  usesFrenchTerminology,
} from '../index';

describe('DROM-COM territories (drom_com_territories.py:103-148)', () => {
  test('isFranceTerritory covers metropolitan France and every DROM-COM code', () => {
    expect(isFranceTerritory('FR')).toBe(true);
    expect(isFranceTerritory('GP')).toBe(true);
    expect(isFranceTerritory('GF')).toBe(true);
    expect(isFranceTerritory('NC')).toBe(true);
    expect(isFranceTerritory('pf')).toBe(true);
    expect(isFranceTerritory('BE')).toBe(false);
    expect(isFranceTerritory('')).toBe(false);
    expect(isFranceTerritory(null)).toBe(false);
    expect(ALL_DROM_COM.size).toBe(12);
    expect(ALL_FRANCE_TERRITORIES.size).toBe(13);
  });

  test('getTerritoryType classifies each group', () => {
    expect(getTerritoryType('FR')).toBe('metro');
    expect(getTerritoryType('gp')).toBe('drom_einvoicing');
    expect(getTerritoryType('GF')).toBe('drom_ereporting');
    expect(getTerritoryType('PF')).toBe('com');
    expect(getTerritoryType('BE')).toBeNull();
    expect(getTerritoryType(undefined)).toBeNull();
  });

  test('shouldUseEinvoicing requires both parties in an e-invoicing zone', () => {
    expect(shouldUseEinvoicing('FR', 'FR')).toBe(true);
    expect(shouldUseEinvoicing('FR', 'GP')).toBe(true);
    expect(shouldUseEinvoicing('GP', 'MQ')).toBe(true);
    expect(shouldUseEinvoicing('FR', 'GF')).toBe(false);
    expect(shouldUseEinvoicing('FR', 'NC')).toBe(false);
    expect(shouldUseEinvoicing('FR', 'BE')).toBe(false);
    expect(shouldUseEinvoicing(null, 'FR')).toBe(false);
  });

  test('mapCountryCodeForPpf maps the listed territories to FR only', () => {
    expect(mapCountryCodeForPpf('GP')).toBe('FR');
    expect(mapCountryCodeForPpf('wf')).toBe('FR');
    expect(mapCountryCodeForPpf('pf')).toBe('pf');
    expect(mapCountryCodeForPpf('TF')).toBe('FR');
    expect(mapCountryCodeForPpf('NC')).toBe('NC');
    expect(mapCountryCodeForPpf('BE')).toBe('BE');
    expect(mapCountryCodeForPpf(null)).toBeNull();
    expect(mapCountryCodeForPpf(undefined)).toBeUndefined();
  });

  test('getSpecificIdentifierScheme knows NC, PF and WF', () => {
    expect(getSpecificIdentifierScheme('NC')).toEqual({
      qualifier: '0228',
      name: 'RIDET',
      description: 'New Caledonia business identifier',
    });
    expect(getSpecificIdentifierScheme('pf')?.qualifier).toBe('0229');
    expect(getSpecificIdentifierScheme('WF')?.qualifier).toBe('0227');
    expect(getSpecificIdentifierScheme('FR')).toBeUndefined();
    expect(getSpecificIdentifierScheme(null)).toBeUndefined();
  });

  test('usesFrenchTerminology follows the FR/GP/MQ/RE set', () => {
    for (const code of ['FR', 'GP', 'MQ', 'RE']) {
      expect(usesFrenchTerminology(code)).toBe(true);
    }
    for (const code of ['GF', 'NC', 'BE', '', null]) {
      expect(usesFrenchTerminology(code)).toBe(false);
    }
  });
});
