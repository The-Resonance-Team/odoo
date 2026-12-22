// Shared plain-value fixtures for the package tests: the Odoo XML sample
// (l10n_id_efaktur_coretax/tests/results/sample.xml) as its input values.

import type {
  EfakturInvoiceHeaderInput,
  EfakturLineInput,
} from '@odoo/addon-l10n-id-efaktur-coretax';

export const sampleHeader: EfakturInvoiceHeaderInput = {
  companyVat: '1234567890123456',
  invoiceDate: '2019-05-01',
  trxCode: '04',
  name: 'INV/2019/00001',
  sellerTku: '000000',
  buyerDocumentType: 'TIN',
  buyerVat: '1234567890123457',
  buyerCountryCode: 'ID',
  buyerName: 'partner_a',
  buyerAddress: 'Indonesia',
  buyerTku: '000000',
};

export const sampleLine: EfakturLineInput = {
  productType: 'consu',
  productCode: '000000',
  label: 'product_a',
  uomCode: 'UM.0018',
  quantity: 1,
  taxes: [{ amount: 11, taxGroupId: 'l10n_id_tax_group_non_luxury_goods' }],
  taxDetails: { rawGrossPriceUnit: 100000, discountAmount: 0, totalExcluded: 100000 },
  decimalPlaces: 2,
};
