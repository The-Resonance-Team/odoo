import { describe, expect, it } from 'bun:test';

import {
  BE_INVOICE_REQUIRED_BODY,
  BE_INVOICE_REQUIRED_TITLE,
  bePosDataReadRecords,
  checkIsToInvoice,
  paymentScreenMountedPlan,
  toggleIsToInvoicePlan,
} from '../index';
import type { BeInvoiceCheckInput, PosOrderLine } from '../index';

/** The 21% intracom tax created by tests/test_l10n_be_pos_sale.py:22-37; only its id matters. */
const intracomTax = { id: 42 };

function line(overrides: Partial<PosOrderLine> = {}): PosOrderLine {
  return { ...overrides };
}

function input(overrides: Partial<BeInvoiceCheckInput> = {}): BeInvoiceCheckInput {
  return {
    companyCountryCode: 'BE',
    orderLines: [line({ saleOrderOriginId: 7, taxIds: [intracomTax] })],
    intracomTaxIds: [42],
    ...overrides,
  };
}

describe('constants', () => {
  it('transcribes the Odoo source strings', () => {
    expect(BE_INVOICE_REQUIRED_TITLE).toBe('This order needs to be invoiced');
    expect(BE_INVOICE_REQUIRED_BODY).toBe(
      'If you do not invoice imported orders containing intra-community taxes you will encounter issues in your accounting. Especially in the EC Sales List report',
    );
  });
});

describe('checkIsToInvoice', () => {
  // tests/test_l10n_be_pos_sale.py:18-71, tour PosSettleOrderIsInvoice: the
  // confirmed sale order carrying the intracom tax needs an invoice.
  it('needs an invoice for a Belgian settled order with an intracom tax', () => {
    expect(checkIsToInvoice(input())).toBe(true);
  });

  // Same tour: the second sale order has no tax, so the invoice button is not checked.
  it('does not need an invoice for a settled order without taxes', () => {
    expect(
      checkIsToInvoice(input({ orderLines: [line({ saleOrderOriginId: 8, taxIds: [] })] })),
    ).toBe(false);
  });

  // tests/test_l10n_be_pos_sale.py:104-126, tour PosSettleOrderTryInvoice: a
  // company outside Belgium can invoice a settled order without the alert.
  it('does not need an invoice outside Belgium', () => {
    for (const companyCountryCode of ['FR', 'US', 'be', '', undefined, null]) {
      expect(checkIsToInvoice(input({ companyCountryCode }))).toBe(false);
    }
  });

  it('requires at least one line from a sale order', () => {
    expect(checkIsToInvoice(input({ orderLines: [line({ taxIds: [intracomTax] })] }))).toBe(false);
    for (const saleOrderOriginId of [false, null, undefined]) {
      expect(
        checkIsToInvoice(
          input({ orderLines: [line({ saleOrderOriginId, taxIds: [intracomTax] })] }),
        ),
      ).toBe(false);
    }
  });

  it('requires at least one line with a tax of the intracom fiscal position', () => {
    expect(
      checkIsToInvoice(
        input({ orderLines: [line({ saleOrderOriginId: 7, taxIds: [{ id: 1 }] })] }),
      ),
    ).toBe(false);
    expect(
      checkIsToInvoice(input({ orderLines: [line({ saleOrderOriginId: 7, taxIds: null })] })),
    ).toBe(false);
    expect(checkIsToInvoice(input({ orderLines: [line({ saleOrderOriginId: 7 })] }))).toBe(false);
  });

  it('requires the intracom tax ids on the POS config', () => {
    for (const intracomTaxIds of [undefined, null, []]) {
      expect(checkIsToInvoice(input({ intracomTaxIds }))).toBe(false);
    }
  });

  it('accepts the origin order and the intracom tax on different lines', () => {
    const orderLines = [
      line({ saleOrderOriginId: 7, taxIds: [{ id: 1 }] }),
      line({ taxIds: [intracomTax] }),
    ];
    expect(checkIsToInvoice(input({ orderLines }))).toBe(true);
  });

  it('matches tax ids exactly', () => {
    expect(
      checkIsToInvoice(
        input({ orderLines: [line({ saleOrderOriginId: 7, taxIds: [{ id: 43 }] })] }),
      ),
    ).toBe(false);
  });

  it('reads the ids injected by bePosDataReadRecords', () => {
    const [record] = bePosDataReadRecords([{ id: 1 }], {
      countryCode: 'BE',
      intracomFiscalPosition: { taxIds: [42] },
    });
    expect(
      checkIsToInvoice({
        companyCountryCode: 'BE',
        orderLines: [line({ saleOrderOriginId: 7, taxIds: [intracomTax] })],
        intracomTaxIds: record._intracom_tax_ids,
      }),
    ).toBe(true);
  });
});

describe('toggleIsToInvoicePlan', () => {
  it('shows the alert with the Odoo title and body when an invoice is needed', () => {
    expect(toggleIsToInvoicePlan(input())).toEqual({
      action: 'showAlert',
      title: 'This order needs to be invoiced',
      body: BE_INVOICE_REQUIRED_BODY,
    });
  });

  it('falls through to super.toggleIsToInvoice otherwise', () => {
    expect(toggleIsToInvoicePlan(input({ companyCountryCode: 'FR' }))).toEqual({
      action: 'toggle',
    });
  });
});

describe('paymentScreenMountedPlan', () => {
  it('marks the order to invoice only when an invoice is needed', () => {
    expect(paymentScreenMountedPlan(input())).toEqual({ setToInvoice: true });
    expect(paymentScreenMountedPlan(input({ intracomTaxIds: [] }))).toEqual({
      setToInvoice: false,
    });
  });
});
