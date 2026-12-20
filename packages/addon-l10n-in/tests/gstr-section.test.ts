import { describe, expect, test } from 'bun:test';

import {
  gstrSections,
  purchaseGstrSection,
  saleGstrSection,
  type GstrLine,
  type GstrMove,
  type GstrTax,
  type GstrTaxTags,
} from '@odoo/addon-l10n-in';

const tags: GstrTaxTags = { sgst: [11], cgst: [12], igst: [13], cess: [14], eco_9_5: [15] };

const tax = (id: number, overrides: Partial<GstrTax> = {}): GstrTax => ({
  id,
  taxType: 'gst',
  reverseCharge: false,
  isLut: false,
  taxScope: 'consu',
  ...overrides,
});

const move = (overrides: Partial<GstrMove> = {}): GstrMove => ({
  id: 1,
  countryCode: 'IN',
  isSaleDocument: true,
  isPurchaseDocument: false,
  isInbound: true,
  isOutbound: false,
  debitOriginId: null,
  reversedEntryId: null,
  amountTotal: 1000,
  gstTreatment: 'regular',
  registrationType: 'regular',
  placeOfSupplyStateId: 24,
  companyStateId: 24,
  commercialPartnerStateId: 27,
  ...overrides,
});

const line = (overrides: Partial<GstrLine> = {}): GstrLine => ({
  id: 1,
  move: move(),
  taxes: [tax(1)],
  taxLine: null,
  taxTagIds: [13],
  displayType: 'product',
  invoiceDate: '2025-06-08',
  ...overrides,
});

describe('sale GSTR sections (test_gstr_section.py scenarios)', () => {
  test('SEZ with and without LUT, and its credit note', () => {
    const sezLut = line({
      move: move({ gstTreatment: 'special_economic_zone' }),
      taxes: [tax(1, { isLut: true })],
    });
    expect(saleGstrSection(sezLut, tags)).toBe('sale_sez_wop');
    const sezPaid = line({ move: move({ gstTreatment: 'special_economic_zone' }) });
    expect(saleGstrSection(sezPaid, tags)).toBe('sale_sez_wp');
    const creditNote = line({
      move: move({ gstTreatment: 'special_economic_zone', isInbound: false, isOutbound: true }),
      taxes: [tax(1, { isLut: true })],
    });
    expect(saleGstrSection(creditNote, tags)).toBe('sale_cdnr_sez_wop');
  });

  test('nil rated and untagged lines', () => {
    expect(
      saleGstrSection(line({ taxes: [tax(1, { taxType: 'nil_rated' })], taxTagIds: [] }), tags),
    ).toBe('sale_nil_rated');
    expect(
      saleGstrSection(line({ taxes: [tax(1, { taxType: 'exempt' })], taxTagIds: [] }), tags),
    ).toBe('sale_exempt');
    expect(
      saleGstrSection(line({ taxes: [tax(1, { taxType: 'non_gst' })], taxTagIds: [] }), tags),
    ).toBe('sale_non_gst_supplies');
    expect(saleGstrSection(line({ taxTagIds: [] }), tags)).toBe('sale_out_of_scope');
  });

  test('exports with and without LUT, and the credit note', () => {
    const overseas = move({ gstTreatment: 'overseas' });
    expect(saleGstrSection(line({ move: overseas }), tags)).toBe('sale_exp_wp');
    expect(saleGstrSection(line({ move: overseas, taxes: [tax(1, { isLut: true })] }), tags)).toBe(
      'sale_exp_wop',
    );
    const creditNote = line({ move: { ...overseas, isInbound: false, isOutbound: true } });
    expect(saleGstrSection(creditNote, tags)).toBe('sale_cdnur_exp_wp');
  });

  test('B2B reverse charge and its credit note', () => {
    const rcm = line({ taxes: [tax(1, { reverseCharge: true })] });
    expect(saleGstrSection(rcm, tags)).toBe('sale_b2b_rcm');
    expect(
      saleGstrSection({ ...rcm, move: { ...rcm.move, isInbound: false, isOutbound: true } }, tags),
    ).toBe('sale_cdnr_rcm');
  });

  test('B2CL above the threshold and its credit note', () => {
    const b2cl = line({
      move: move({ gstTreatment: 'unregistered', amountTotal: 220000, placeOfSupplyStateId: 27 }),
    });
    expect(saleGstrSection(b2cl, tags)).toBe('sale_b2cl');
    const creditNote = line({
      move: move({
        gstTreatment: 'unregistered',
        amountTotal: 110000,
        placeOfSupplyStateId: 27,
        isInbound: false,
        isOutbound: true,
        reversedEntryId: 1,
        reversedEntryAmountTotal: 220000,
      }),
    });
    expect(saleGstrSection(creditNote, tags)).toBe('sale_cdnur_b2cl');
  });

  test('B2CS below the threshold, and the 1 lakh limit from 2024-11-01', () => {
    const b2cs = line({
      move: move({ gstTreatment: 'consumer', amountTotal: 50000 }),
      taxTagIds: [11],
    });
    expect(saleGstrSection(b2cs, tags)).toBe('sale_b2cs');
    const before = line({
      move: move({ gstTreatment: 'unregistered', amountTotal: 150000, placeOfSupplyStateId: 27 }),
      invoiceDate: '2024-10-31',
    });
    expect(saleGstrSection(before, tags)).toBe('sale_b2cs');
    const after = line({
      move: move({ gstTreatment: 'unregistered', amountTotal: 150000, placeOfSupplyStateId: 27 }),
      invoiceDate: '2024-11-01',
    });
    expect(saleGstrSection(after, tags)).toBe('sale_b2cl');
    expect(saleGstrSection({ ...before, invoiceDate: null }, tags)).toBe('sale_b2cl');
  });

  test('composition supplies', () => {
    const composition = move({ registrationType: 'composition' });
    expect(
      saleGstrSection(
        line({ move: composition, taxes: [tax(1, { taxType: null })], taxTagIds: [] }),
        tags,
      ),
    ).toBe('sale_composition_supplies');
    expect(saleGstrSection(line({ move: composition }), tags)).toBe('sale_out_of_scope');
  });

  test('ECO 9(5) tag wins first', () => {
    expect(saleGstrSection(line({ taxTagIds: [15] }), tags)).toBe('sale_eco_9_5');
  });

  test('deemed export and regular UIN holders', () => {
    expect(saleGstrSection(line({ move: move({ gstTreatment: 'deemed_export' }) }), tags)).toBe(
      'sale_deemed_export',
    );
    expect(saleGstrSection(line({ move: move({ gstTreatment: 'uin_holders' }) }), tags)).toBe(
      'sale_b2b_regular',
    );
  });
});

describe('purchase GSTR sections', () => {
  const bill = (overrides: Partial<GstrMove> = {}): GstrMove =>
    move({
      isSaleDocument: false,
      isPurchaseDocument: true,
      isInbound: false,
      isOutbound: true,
      ...overrides,
    });

  test('regular and reverse-charge bills', () => {
    expect(purchaseGstrSection(line({ move: bill() }), tags)).toBe('purchase_b2b_regular');
    expect(
      purchaseGstrSection(line({ move: bill(), taxes: [tax(1, { reverseCharge: true })] }), tags),
    ).toBe('purchase_b2b_rcm');
  });

  test('unregistered reverse-charge bill and credit note', () => {
    const unregistered = bill({ gstTreatment: 'unregistered' });
    expect(
      purchaseGstrSection(
        line({ move: unregistered, taxes: [tax(1, { reverseCharge: true })] }),
        tags,
      ),
    ).toBe('purchase_b2c_rcm');
    const creditNote = { ...unregistered, isInbound: true, isOutbound: false };
    expect(
      purchaseGstrSection(
        line({ move: creditNote, taxes: [tax(1, { reverseCharge: true })] }),
        tags,
      ),
    ).toBe('purchase_cdnur_rcm');
    expect(purchaseGstrSection(line({ move: creditNote }), tags)).toBe('purchase_out_of_scope');
    expect(
      purchaseGstrSection(
        line({
          move: { ...bill({ gstTreatment: 'regular' }), isInbound: true, isOutbound: false },
        }),
        tags,
      ),
    ).toBe('purchase_cdnr_regular');
  });

  test('imports of goods and services', () => {
    const overseas = bill({ gstTreatment: 'overseas' });
    expect(purchaseGstrSection(line({ move: overseas }), tags)).toBe('purchase_imp_goods');
    expect(
      purchaseGstrSection(
        line({ move: overseas, taxes: [tax(1, { taxScope: 'service', reverseCharge: true })] }),
        tags,
      ),
    ).toBe('purchase_imp_services');
  });

  test('zero-rated lines and composition purchases without taxes', () => {
    expect(
      purchaseGstrSection(
        line({ move: bill(), taxes: [tax(1, { taxType: 'nil_rated' })], taxTagIds: [] }),
        tags,
      ),
    ).toBe('purchase_nil_rated');
    expect(
      purchaseGstrSection(
        line({
          move: bill({ gstTreatment: 'composition', placeOfSupplyStateId: 27 }),
          taxes: [],
          taxTagIds: [],
        }),
        tags,
      ),
    ).toBe('purchase_composition_supplies');
    expect(purchaseGstrSection(line({ move: bill(), taxTagIds: [] }), tags)).toBe(
      'purchase_out_of_scope',
    );
  });
});

describe('GSTR grouping', () => {
  test('sale lines are grouped in first-appearance order and purchases merged over them', () => {
    const lines: GstrLine[] = [
      line({ id: 1, move: move({ id: 1 }) }),
      line({ id: 2, move: move({ id: 2 }), taxes: [tax(1, { reverseCharge: true })] }),
      line({ id: 3, move: move({ id: 3 }) }),
      line({ id: 4, move: move({ id: 4, countryCode: 'US' }) }),
      line({
        id: 5,
        move: move({
          id: 5,
          isSaleDocument: false,
          isPurchaseDocument: true,
          isInbound: false,
          isOutbound: true,
        }),
      }),
      line({ id: 6, displayType: 'rounding' }),
    ];
    const sections = gstrSections(lines, tags);
    expect([...sections.entries()]).toEqual([
      ['sale_b2b_regular', [1, 3]],
      ['sale_b2b_rcm', [2]],
      ['purchase_b2b_regular', [5]],
    ]);
  });

  test('no Indian sale or purchase line returns an empty map', () => {
    expect(gstrSections([line({ move: move({ countryCode: 'US' }) })], tags).size).toBe(0);
    expect(gstrSections([], tags).size).toBe(0);
  });
});
