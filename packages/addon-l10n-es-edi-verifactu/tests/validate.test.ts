import { describe, expect, test } from 'bun:test';

import { checkRecordValues } from '../index';
import type { CheckRecordValuesInput } from '../index';
import { detail, taxKey } from './fixtures';

const validDetail = detail(taxKey(), 100, 21);

function validInput(overrides: Partial<CheckRecordValuesInput> = {}): CheckRecordValuesInput {
  return {
    companyNif: 'A39200019',
    name: 'INV/2019/00001',
    hasWaitingDocuments: false,
    verifactuState: null,
    cancellation: false,
    hasCertificate: true,
    invoiceDate: '2019-01-30',
    verifactuMoveType: 'invoice',
    hasSubstitutedDocument: false,
    hasSubstitutedDocumentReversal: false,
    hasRefundedDocument: false,
    invoiceType: 'F1',
    isSimplified: false,
    partnerIsSpecified: true,
    l10nEsApplicability: '01',
    taxDetails: [validDetail],
    taxDetailsPerRecord: [[validDetail]],
    ...overrides,
  };
}

const codes = (input: CheckRecordValuesInput) =>
  checkRecordValues(input).map((error) => error.code);

describe('checkRecordValues (verifactu_document.py:344-451)', () => {
  test('a valid invoice has no error', () => {
    expect(checkRecordValues(validInput())).toEqual([]);
  });

  test('company NIF must be 9 characters', () => {
    const errors = checkRecordValues(validInput({ companyNif: 'A3920001' }));
    expect(errors).toEqual([
      {
        code: 'company_nif_length',
        message: "The NIF 'A3920001' of the company is not exactly 9 characters long.",
      },
    ]);
  });

  test('the record name is between 1 and 60 characters', () => {
    expect(codes(validInput({ name: '' }))).toEqual(['record_name_length']);
    expect(codes(validInput({ name: 'x'.repeat(61) }))).toEqual(['record_name_length']);
    expect(codes(validInput({ name: 'x'.repeat(60) }))).toEqual([]);
  });

  test('a waiting document blocks a new one', () => {
    expect(codes(validInput({ hasWaitingDocuments: true }))).toEqual(['waiting_document']);
  });

  test('registered records cannot be sent again; unregistered ones cannot be cancelled', () => {
    expect(codes(validInput({ verifactuState: 'accepted' }))).toEqual(['already_registered']);
    expect(codes(validInput({ cancellation: true, verifactuState: null }))).toEqual([
      'not_registered',
    ]);
    expect(
      codes(validInput({ cancellation: true, verifactuState: 'registered_with_errors' })),
    ).toEqual([]);
  });

  test('a certificate and the invoice date are required', () => {
    expect(codes(validInput({ hasCertificate: false, invoiceDate: null }))).toEqual([
      'no_certificate',
      'missing_invoice_date',
    ]);
  });

  test('substitution needs the substituted document and its reversal', () => {
    expect(
      codes(validInput({ verifactuMoveType: 'correction_substitution', invoiceType: 'R4' })),
    ).toEqual(['missing_substituted_document', 'missing_substituted_reversal']);
    expect(
      codes(
        validInput({
          verifactuMoveType: 'correction_substitution',
          invoiceType: 'R4',
          hasSubstitutedDocument: true,
          hasSubstitutedDocumentReversal: true,
        }),
      ),
    ).toEqual([]);
  });

  test('corrections and reversals need the refunded document', () => {
    expect(
      codes(validInput({ verifactuMoveType: 'correction_incremental', invoiceType: 'R1' })),
    ).toEqual(['missing_refunded_document']);
    expect(codes(validInput({ verifactuMoveType: 'reversal_for_substitution' }))).toEqual([
      'missing_refunded_document',
    ]);
    expect(
      codes(
        validInput({
          verifactuMoveType: 'correction_incremental',
          invoiceType: 'R1',
          hasRefundedDocument: true,
        }),
      ),
    ).toEqual([]);
  });

  test('a correction needs a refund reason', () => {
    expect(
      codes(
        validInput({
          verifactuMoveType: 'correction_incremental',
          invoiceType: null,
          hasRefundedDocument: true,
        }),
      ),
    ).toEqual(['missing_refund_reason']);
  });

  test('a simplified refund other than R5 is refused', () => {
    const errors = checkRecordValues(
      validInput({
        verifactuMoveType: 'correction_incremental',
        invoiceType: 'R4',
        hasRefundedDocument: true,
        isSimplified: true,
        partnerIsSpecified: false,
      }),
    );
    expect(errors).toEqual([
      {
        code: 'simplified_refund',
        message: 'A refund with Refund Reason R4 is not simplified (it needs a partner).',
      },
    ]);
    expect(
      codes(
        validInput({
          verifactuMoveType: 'correction_incremental',
          invoiceType: 'R5',
          hasRefundedDocument: true,
          isSimplified: true,
          partnerIsSpecified: false,
        }),
      ),
    ).toEqual([]);
  });

  test('a non-simplified invoice needs a partner', () => {
    expect(codes(validInput({ partnerIsSpecified: false }))).toEqual(['missing_partner']);
    expect(
      codes(validInput({ partnerIsSpecified: false, isSimplified: true, invoiceType: 'F2' })),
    ).toEqual([]);
  });

  test('the applicability is required', () => {
    expect(codes(validInput({ l10nEsApplicability: null }))).toEqual(['missing_applicability']);
  });

  test('there must be taxes', () => {
    expect(codes(validInput({ taxDetails: [], taxDetailsPerRecord: [] }))).toEqual(['no_taxes']);
  });

  test('unsupported tax types are reported with their label', () => {
    const dua = detail(taxKey({ l10nEsType: 'dua' }), 10, 1);
    const errors = checkRecordValues(
      validInput({
        taxDetails: [dua],
        taxDetailsPerRecord: [[dua]],
        taxTypeFieldLabel: 'l10n_es Type',
        taxTypeLabels: { dua: 'DUA' },
      }),
    );
    expect(errors).toEqual([
      {
        code: 'unsupported_tax_type',
        message: "A tax with value 'DUA' as l10n_es Type is not supported.",
      },
    ]);
  });

  test('no-sujeto taxes must have a zero amount', () => {
    // A non-zero CuotaRepercutida on a no_sujeto tax.
    const noSujeto = detail(taxKey({ amount: 0, l10nEsType: 'no_sujeto' }), 10, 1);
    expect(
      codes(validInput({ taxDetails: [noSujeto], taxDetailsPerRecord: [[noSujeto]] })),
    ).toEqual(['no_sujeto_nonzero']);
    const zeroAmount = detail(taxKey({ amount: 0, l10nEsType: 'no_sujeto' }), 10, 0);
    expect(
      codes(validInput({ taxDetails: [zeroAmount], taxDetailsPerRecord: [[zeroAmount]] })),
    ).toEqual([]);
  });

  test('a single recargo tax per main tax', () => {
    const twoRecargos = detail(taxKey({ recargoTaxes: ['r1', 'r2'] }), 100, 21);
    expect(
      codes(validInput({ taxDetails: [twoRecargos], taxDetailsPerRecord: [[twoRecargos]] })),
    ).toEqual(['multiple_recargo_taxes']);
  });

  test('ClaveRegimen is required for IVA/IGIC and must be valid', () => {
    const noRegime = detail(taxKey({ claveRegimen: null }), 100, 21);
    expect(
      codes(validInput({ taxDetails: [noRegime], taxDetailsPerRecord: [[noRegime]] })),
    ).toEqual(['missing_clave_regimen']);
    const badRegime = detail(taxKey({ claveRegimen: '99' }), 100, 21);
    expect(
      checkRecordValues(
        validInput({ taxDetails: [badRegime], taxDetailsPerRecord: [[badRegime]] }),
      ).map((error) => error.message),
    ).toEqual(["'99' is not a valid Veri*Factu Regime Key (ClaveRegimen)."]);
    // Not required for IPSI ('02').
    expect(
      codes(
        validInput({
          l10nEsApplicability: '02',
          taxDetails: [noRegime],
          taxDetailsPerRecord: [[noRegime]],
        }),
      ),
    ).toEqual([]);
  });

  test('one applicability per document', () => {
    const igic = detail(taxKey({ l10nEsApplicability: '03', claveRegimen: '01' }), 10, 1);
    const errors = checkRecordValues(
      validInput({
        taxDetails: [validDetail, igic],
        taxDetailsPerRecord: [[validDetail], [igic]],
        applicabilityNameMap: { '01': 'IVA', '03': 'IGIC' },
      }),
    );
    expect(errors).toEqual([
      {
        code: 'multiple_applicabilities',
        message:
          'We only allow a single Veri*Factu Tax Applicability (Impuesto) per document: IVA, IGIC.',
      },
    ]);
  });

  test('one main tax per line', () => {
    const other = detail(taxKey({ amount: 10 }), 100, 10);
    expect(
      codes(
        validInput({
          taxDetails: [validDetail, other],
          taxDetailsPerRecord: [[validDetail, other]],
        }),
      ),
    ).toContain('multiple_main_taxes_per_line');
  });

  test('errors keep Odoo source order', () => {
    expect(
      codes(
        validInput({
          companyNif: null,
          name: null,
          hasCertificate: false,
          verifactuState: 'accepted',
        }),
      ),
    ).toEqual(['company_nif_length', 'record_name_length', 'already_registered', 'no_certificate']);
  });
});
