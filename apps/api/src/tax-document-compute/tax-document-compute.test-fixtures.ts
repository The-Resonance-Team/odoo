// Shared fixtures of the tax document compute unit spec.

const utc = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day));

const taxGroup = {
  id: 1n,
  name: { en_US: 'VAT' },
  sequence: 10,
  companyId: 1n,
  countryId: 1n,
  precedingSubtotal: null,
  posReceiptLabel: null,
};
// Prisma returns every scalar; the service reads a subset.

function taxRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 100n,
    name: { en_US: 'VAT 10' },
    typeTaxUse: 'sale',
    taxScope: null,
    amountType: 'percent',
    isDomestic: true,
    active: true,
    companyId: 1n,
    sequence: 1,
    amount: '10',
    description: null,
    invoiceLabel: null,
    priceIncludeOverride: null,
    includeBaseAmount: false,
    isBaseAffected: true,
    analytic: false,
    taxGroupId: 1n,
    taxGroup,
    taxExigibility: 'on_invoice',
    cashBasisTransitionAccountId: null,
    countryId: 1n,
    invoiceLegalNotes: null,
    pythonFormula: null,
    repartitionLines: [
      {
        id: 11n,
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'invoice',
        accountId: null,
        taxId: 100n,
        companyId: 1n,
        sequence: 1,
        useInTaxClosing: false,
        tags: [],
      },
      {
        id: 12n,
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'invoice',
        accountId: 900n,
        taxId: 100n,
        companyId: 1n,
        sequence: 1,
        useInTaxClosing: true,
        tags: [{ accountAccountTagId: 5n }],
      },
    ],
    rateVersions: [
      {
        id: 21n,
        taxId: 100n,
        amountType: 'percent',
        amount: '10',
        effectiveFrom: null,
        effectiveTo: null,
      },
    ],
    ...overrides,
  };
}

const version = (
  amount: string,
  amountType: string,
  from: Date | null = null,
  to: Date | null = null,
): Record<string, unknown> => ({
  id: 21n,
  taxId: 100n,
  amountType,
  amount,
  effectiveFrom: from,
  effectiveTo: to,
});

export { taxGroup, taxRow, utc, version };
