import { describe, expect, test } from 'bun:test';

import {
  DO_DOCUMENT_TYPES,
  allowedDocumentTypeXmlids,
  l10nDoDocumentsDomain,
  type DoDocumentMove,
} from '@odoo/addon-l10n-do';

const move = (overrides: Partial<DoDocumentMove> = {}): DoDocumentMove => ({
  countryCode: 'DO',
  useDocuments: true,
  moveType: 'out_invoice',
  debitOriginId: null,
  partnerHasRnc: true,
  ...overrides,
});

describe('DO fiscal document types', () => {
  test('is the four e-CF types with their DGII codes and prefixes', () => {
    expect(DO_DOCUMENT_TYPES.map((t) => [t.xmlid, t.code, t.docCodePrefix])).toEqual([
      ['ecf_31', '31', 'E31'],
      ['ecf_32', '32', 'E32'],
      ['ecf_33', '33', 'E33'],
      ['ecf_34', '34', 'E34'],
    ]);
    expect(DO_DOCUMENT_TYPES.every((t) => t.countryCode === 'DO' && t.active)).toBe(true);
  });

  test('a type-31 credit invoice needs an RNC, otherwise only type 32', () => {
    expect(allowedDocumentTypeXmlids(move())).toEqual(['ecf_31', 'ecf_32']);
    expect(allowedDocumentTypeXmlids(move({ partnerHasRnc: false }))).toEqual(['ecf_32']);
  });

  test('no restriction outside a DO document move or for a debit origin', () => {
    expect(allowedDocumentTypeXmlids(move({ countryCode: 'US' }))).toBeNull();
    expect(allowedDocumentTypeXmlids(move({ useDocuments: false }))).toBeNull();
    expect(allowedDocumentTypeXmlids(move({ moveType: 'in_invoice' }))).toBeNull();
    expect(allowedDocumentTypeXmlids(move({ moveType: 'out_refund' }))).toBeNull();
    expect(allowedDocumentTypeXmlids(move({ debitOriginId: 7 }))).toBeNull();
  });
});

describe('l10nDoDocumentsDomain', () => {
  const ids: Record<string, number> = { ecf_31: 101, ecf_32: 102 };
  const resolveId = (xmlid: string): number => {
    const id = ids[xmlid];
    if (id === undefined) throw new Error('unknown ' + xmlid);
    return id;
  };
  const base = [['journal_id', '=', 3]] as const;

  test('appends the allowed id filter to the base domain', () => {
    expect(l10nDoDocumentsDomain(base, move(), resolveId)).toEqual([
      ['journal_id', '=', 3],
      ['id', 'in', [101, 102]],
    ]);
    expect(l10nDoDocumentsDomain(base, move({ partnerHasRnc: false }), resolveId)).toEqual([
      ['journal_id', '=', 3],
      ['id', 'in', [102]],
    ]);
  });

  test('returns the base domain unchanged when DO does not restrict it', () => {
    expect(l10nDoDocumentsDomain(base, move({ useDocuments: false }), resolveId)).toEqual([
      ['journal_id', '=', 3],
    ]);
  });

  test('a missing document type id is an error, like env.ref', () => {
    expect(() =>
      l10nDoDocumentsDomain(base, move(), (xmlid) =>
        resolveId(xmlid === 'ecf_31' ? 'nope' : xmlid),
      ),
    ).toThrow('unknown nope');
  });
});
