import { describe, expect, test } from 'bun:test';

import {
  displaySendButton,
  dropsMoveTypeConstraint,
  documentObligadoPartner,
  getMoveInfo,
  isEsVerifactuApplicable,
  moveSign,
  obligadoPartner,
  requiredInProd,
  reverseMoveInvoiceType,
  reverseWizardInvoiceType,
  taxApplicabilityForMove,
  verifactuMoveType,
} from '../index';

const COMPANY = { NombreRazon: 'company', NIF: 'A39200019' };
const VENDOR = { NombreRazon: 'vendor', NIF: 'F35999705' };

describe('verifactuMoveType (account_move.py:193-206)', () => {
  test('a substituted customer invoice is a substitution', () => {
    expect(
      verifactuMoveType({
        moveType: 'out_invoice',
        hasSubstitutedMove: true,
        reversedMoveHasSubstitutionDocuments: false,
      }),
    ).toBe('correction_substitution');
  });

  test('regular invoices and vendor bills are invoices', () => {
    expect(
      verifactuMoveType({
        moveType: 'out_invoice',
        hasSubstitutedMove: false,
        reversedMoveHasSubstitutionDocuments: false,
      }),
    ).toBe('invoice');
    expect(
      verifactuMoveType({
        moveType: 'in_invoice',
        hasSubstitutedMove: false,
        reversedMoveHasSubstitutionDocuments: false,
      }),
    ).toBe('invoice');
  });

  test('a refund of a substituted invoice is the intermediate reversal', () => {
    expect(
      verifactuMoveType({
        moveType: 'out_refund',
        hasSubstitutedMove: false,
        reversedMoveHasSubstitutionDocuments: true,
      }),
    ).toBe('reversal_for_substitution');
  });

  test('other refunds are incremental corrections', () => {
    expect(
      verifactuMoveType({
        moveType: 'out_refund',
        hasSubstitutedMove: false,
        reversedMoveHasSubstitutionDocuments: false,
      }),
    ).toBe('correction_incremental');
    expect(
      verifactuMoveType({
        moveType: 'in_refund',
        hasSubstitutedMove: false,
        reversedMoveHasSubstitutionDocuments: true,
      }),
    ).toBe('correction_incremental');
  });
});

describe('sign and obligado (account_move.py:213,275-283)', () => {
  test('refunds are negative', () => {
    expect(moveSign('out_refund')).toBe(-1);
    expect(moveSign('out_invoice')).toBe(1);
    expect(moveSign('in_invoice')).toBe(1);
  });

  test('self-billing uses the vendor as obligado', () => {
    expect(
      obligadoPartner({ isSelfBilling: true, companyPartner: COMPANY, commercialPartner: VENDOR }),
    ).toBe(VENDOR);
    expect(
      obligadoPartner({ isSelfBilling: false, companyPartner: COMPANY, commercialPartner: VENDOR }),
    ).toBe(COMPANY);
  });

  test('a document without a move falls back to the company partner', () => {
    expect(documentObligadoPartner({ moveObligadoPartner: null, companyPartner: COMPANY })).toBe(
      COMPANY,
    );
    expect(documentObligadoPartner({ moveObligadoPartner: VENDOR, companyPartner: COMPANY })).toBe(
      VENDOR,
    );
  });
});

describe('invoice types (account_move.py:285-295, wizard/account_move_reversal.py:7-14)', () => {
  test('the cancellation half keeps F1/F2', () => {
    expect(reverseMoveInvoiceType({ cancel: true, invoiceType: 'R4' })).toBe('F1');
    expect(reverseMoveInvoiceType({ cancel: true, invoiceType: 'R5' })).toBe('F2');
    expect(reverseMoveInvoiceType({ cancel: true, invoiceType: 'F2' })).toBe('F2');
    expect(reverseMoveInvoiceType({ cancel: false, invoiceType: 'R4' })).toBeNull();
  });

  test('the substitution wizard uses R4/R5', () => {
    expect(reverseWizardInvoiceType('F1')).toBe('R4');
    expect(reverseWizardInvoiceType('R4')).toBe('R4');
    expect(reverseWizardInvoiceType('F2')).toBe('R5');
    expect(reverseWizardInvoiceType('R5')).toBe('R5');
  });
});

describe('getMoveInfo (account_move_send.py:9-25)', () => {
  const moves = [
    { id: 'a', required: true, waiting: true, registered: false },
    { id: 'b', required: true, waiting: false, registered: true },
    { id: 'c', required: true, waiting: false, registered: false },
    { id: 'd', required: false, waiting: false, registered: false },
  ];

  test('splits verifactu, waiting, registered and to send', () => {
    const info = getMoveInfo(moves);
    expect(info.verifactuMoves.map((move) => move.id)).toEqual(['a', 'b', 'c']);
    expect(info.waitingMoves.map((move) => move.id)).toEqual(['a']);
    expect(info.registeredMoves.map((move) => move.id)).toEqual(['b']);
    expect(info.movesToSend.map((move) => move.id)).toEqual(['c']);
  });

  test('is applicable only for verifactu moves', () => {
    expect(isEsVerifactuApplicable(moves[0]!)).toBe(true);
    expect(isEsVerifactuApplicable(moves[3]!)).toBe(false);
  });
});

describe('displaySendButton (account_move.py:263-273)', () => {
  const base = {
    superValue: false,
    moveType: 'in_invoice',
    state: 'posted',
    journalIsSelfBilling: true,
    companyFiscalCountryCode: 'ES',
    verifactuRequired: true,
  };

  test('a posted self-billing vendor bill on a Veri*Factu Spanish company shows it', () => {
    expect(displaySendButton(base)).toBe(true);
  });

  test('each condition can hide it', () => {
    expect(displaySendButton({ ...base, moveType: 'out_invoice' })).toBe(false);
    expect(displaySendButton({ ...base, state: 'draft' })).toBe(false);
    expect(displaySendButton({ ...base, journalIsSelfBilling: false })).toBe(false);
    expect(displaySendButton({ ...base, companyFiscalCountryCode: 'FR' })).toBe(false);
    expect(displaySendButton({ ...base, verifactuRequired: false })).toBe(false);
  });

  test('the super value is kept otherwise', () => {
    expect(displaySendButton({ ...base, moveType: 'out_invoice', superValue: true })).toBe(true);
  });
});

describe('taxApplicabilityForMove (account_move.py:69-81)', () => {
  test('false without Veri*Factu, the applicability otherwise', () => {
    expect(taxApplicabilityForMove({ verifactuRequired: false, applicability: '01' })).toBe(false);
    expect(taxApplicabilityForMove({ verifactuRequired: true, applicability: '01' })).toBe('01');
    expect(taxApplicabilityForMove({ verifactuRequired: true, applicability: null })).toBeNull();
  });
});

describe('requiredInProd (wizard/account_resequence.py:11-17)', () => {
  test('a Spanish Veri*Factu move with a non-test company', () => {
    expect(
      requiredInProd({
        moves: [{ countryCode: 'ES', verifactuRequired: true }],
        companies: [{ testEnvironment: false }],
      }),
    ).toBe(true);
  });

  test('all companies in test, or no Spanish move, hides the banner', () => {
    expect(
      requiredInProd({
        moves: [{ countryCode: 'ES', verifactuRequired: true }],
        companies: [{ testEnvironment: true }],
      }),
    ).toBe(false);
    expect(
      requiredInProd({
        moves: [{ countryCode: 'FR', verifactuRequired: true }],
        companies: [{ testEnvironment: false }],
      }),
    ).toBe(false);
  });
});

describe('dropsMoveTypeConstraint (account_move_send.py:125-137)', () => {
  const base = {
    journalIsSelfBilling: true,
    state: 'posted',
    companyFiscalCountryCode: 'ES',
    verifactuRequired: true,
  };

  test('only for posted self-billing vendor bills of Veri*Factu Spanish companies', () => {
    expect(dropsMoveTypeConstraint(base)).toBe(true);
    expect(dropsMoveTypeConstraint({ ...base, journalIsSelfBilling: false })).toBe(false);
    expect(dropsMoveTypeConstraint({ ...base, verifactuRequired: false })).toBe(false);
  });
});
