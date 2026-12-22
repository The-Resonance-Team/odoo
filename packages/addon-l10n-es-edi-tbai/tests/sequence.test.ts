import { describe, expect, test } from 'bun:test';
import {
  purchaseSequenceAndNumber,
  tbaiSeqFromName,
  tbaiSequenceAndNumber,
} from '@odoo/addon-l10n-es-edi-tbai';

// Expected values transcribed from the TicketBAI document samples:
// xml_post.xml (<SerieFactura>INVTEST</SerieFactura><NumFactura>01</NumFactura>)
// and xml_post_refund.xml (RINV/2020TEST / 00001).
describe('tbaiSeqFromName (l10n_es_edi_tbai_document.py:798-812)', () => {
  test('splits the last digit run and appends TEST in the test environment', () => {
    expect(tbaiSeqFromName({ name: 'INV/01', isTestEnv: true })).toEqual(['INVTEST', '01']);
    expect(tbaiSeqFromName({ name: 'RINV/2020/00001', isTestEnv: true })).toEqual([
      'RINV/2020TEST',
      '00001',
    ]);
  });

  test('keeps the sequence unchanged in production', () => {
    expect(tbaiSeqFromName({ name: 'INV/01' })).toEqual(['INV', '01']);
    expect(tbaiSeqFromName({ name: 'RINV/2020/00001' })).toEqual(['RINV/2020', '00001']);
  });

  test('pads the number to the sequence length', () => {
    expect(tbaiSeqFromName({ name: 'INV/1', seqLength: 4 })).toEqual(['INV', '0001']);
  });

  test('removes forbidden characters and truncates the sequence to 20 chars', () => {
    expect(tbaiSeqFromName({ name: 'INV/2020/12 & co/00001' })).toEqual(['INV/2020/12co', '00001']);
    expect(tbaiSeqFromName({ name: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ/00001', isTestEnv: true })).toEqual([
      'KLMNOPQRSTUVWXYZTEST',
      '00001',
    ]);
  });

  test('a name without digits raises', () => {
    expect(() => tbaiSeqFromName({ name: 'INV' })).toThrow();
  });
});

describe('tbaiSequenceAndNumber (l10n_es_edi_tbai_document.py:814-817)', () => {
  test('is the name-based helper', () => {
    expect(tbaiSequenceAndNumber('INV/01', { isTestEnv: true })).toEqual(['INVTEST', '01']);
  });
});

describe('purchaseSequenceAndNumber (l10n_es_edi_tbai_document.py:781-796)', () => {
  test('falls back to TEST + the last 20 chars of the name', () => {
    expect(purchaseSequenceAndNumber({ name: 'INV/5234', isTestEnv: true })).toEqual([
      'TEST',
      'INV/5234',
    ]);
    expect(purchaseSequenceAndNumber({ name: 'INV/5234' })).toEqual(['', 'INV/5234']);
    expect(purchaseSequenceAndNumber({ name: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' })).toEqual([
      '',
      'GHIJKLMNOPQRSTUVWXYZ',
    ]);
  });

  test('uses the original XML values when they can be read', () => {
    expect(
      purchaseSequenceAndNumber({
        name: 'INV/5234',
        isTestEnv: true,
        originalFromXml: { sequence: 'INVTEST', number: '01' },
      }),
    ).toEqual(['INVTEST', '01']);
    expect(
      purchaseSequenceAndNumber({
        name: 'INV/5234',
        originalFromXml: { sequence: null, number: '01' },
      }),
    ).toEqual(['', 'INV/5234']);
  });
});
