import { describe, expect, test } from 'bun:test';

import { CHORUS_PRO_SIRET } from '@odoo/addon-account-edi-ubl-cii';

import {
  CHORUS_PRO_CONSTRAINT_MESSAGES,
  type ChorusProPartnerRef,
  chorusProExportInvoiceConstraints,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:12-23
// and odoo-old/addons/l10n_fr_facturx_chorus_pro/tests/test_ubl_export_bis3_fr.py.

// Values of partner_fr_chorus_pro (tests/common.py): Chorus Pro - Commune de Nantes.
const chorusCustomer: ChorusProPartnerRef = {
  name: 'Chorus Pro - Commune de Nantes',
  countryCode: 'FR',
  vat: 'FR74214401093',
  additionalIdentifiers: { FR_SIRET: '21440109300015' },
  routingScheme: '0009',
  routingEndpoint: CHORUS_PRO_SIRET,
};

// The FR test suite points the company's routing at 40678483500521, not Chorus Pro.
const nonChorusCustomer: ChorusProPartnerRef = {
  countryCode: 'FR',
  routingScheme: '0009',
  routingEndpoint: '40678483500521',
};

const frenchSupplier: ChorusProPartnerRef = {
  countryCode: 'FR',
  vat: 'FR40303265045',
  additionalIdentifiers: { FR_SIRET: '40678483500521' },
};

describe('chorusProExportInvoiceConstraints (account_edi_xml_ubl_bis3.py:12-23)', () => {
  test('no Chorus constraint when the customer is not behind Chorus Pro', () => {
    expect(
      chorusProExportInvoiceConstraints(
        { ubl21_supplier_name_required: 'base constraint' },
        { customer: nonChorusCustomer, supplier: {} },
      ),
    ).toEqual({ ubl21_supplier_name_required: 'base constraint' });
  });

  test('the customer SIRET is mandatory (Odoo test_incomplete_siret_error)', () => {
    const result = chorusProExportInvoiceConstraints(
      {},
      {
        customer: { ...chorusCustomer, additionalIdentifiers: {} },
        supplier: frenchSupplier,
      },
    );
    expect(result).toEqual({
      chorus_customer:
        'The Company Registry (Siret) of the final recipient is mandatory for the customer when invoicing through Chorus Pro.',
    });
  });

  test('a French supplier needs a SIRET', () => {
    const result = chorusProExportInvoiceConstraints(
      {},
      { customer: chorusCustomer, supplier: { countryCode: 'FR', vat: 'FR40303265045' } },
    );
    expect(result).toEqual({
      chorus_supplier_fr:
        'The Company Registry (Siret) is mandatory for french suppliers when invoicing through Chorus Pro.',
    });
  });

  test('a DROM supplier counts as French because its country code is in the list', () => {
    const result = chorusProExportInvoiceConstraints(
      {},
      { customer: chorusCustomer, supplier: { countryCode: 'MQ', vat: 'FR19219722139' } },
    );
    expect(result).toEqual({
      chorus_supplier_fr:
        'The Company Registry (Siret) is mandatory for french suppliers when invoicing through Chorus Pro.',
    });
  });

  test('a non-French supplier needs a VAT', () => {
    const result = chorusProExportInvoiceConstraints(
      {},
      { customer: chorusCustomer, supplier: { countryCode: 'BE' } },
    );
    expect(result).toEqual({
      chorus_supplier_not_fr:
        'The VAT is mandatory for non-french suppliers when invoicing through Chorus Pro.',
    });
  });

  test('a missing supplier country takes the non-French branch', () => {
    expect(
      chorusProExportInvoiceConstraints({}, { customer: chorusCustomer, supplier: {} }),
    ).toEqual({
      chorus_supplier_not_fr:
        'The VAT is mandatory for non-french suppliers when invoicing through Chorus Pro.',
    });
  });

  test('no Chorus constraint when every required identifier is set', () => {
    expect(
      chorusProExportInvoiceConstraints(
        {},
        {
          customer: chorusCustomer,
          supplier: { countryCode: 'BE', vat: 'BE0477472701' },
        },
      ),
    ).toEqual({});
    expect(
      chorusProExportInvoiceConstraints({}, { customer: chorusCustomer, supplier: frenchSupplier }),
    ).toEqual({});
  });

  test('every missing identifier is reported at once', () => {
    const result = chorusProExportInvoiceConstraints(
      {},
      {
        customer: { ...chorusCustomer, additionalIdentifiers: {} },
        supplier: { countryCode: 'FR' },
      },
    );
    expect(result).toEqual({
      chorus_customer: CHORUS_PRO_CONSTRAINT_MESSAGES.chorus_customer,
      chorus_supplier_fr: CHORUS_PRO_CONSTRAINT_MESSAGES.chorus_supplier_fr,
    });
  });

  test('the base constraints are kept and the input is not mutated', () => {
    const base = { ubl21_supplier_name_required: 'base constraint' };
    const result = chorusProExportInvoiceConstraints(base, {
      customer: chorusCustomer,
      supplier: frenchSupplier,
    });
    expect(result).toEqual(base);
    expect(result).not.toBe(base);
    expect(base).toEqual({ ubl21_supplier_name_required: 'base constraint' });
  });
});
