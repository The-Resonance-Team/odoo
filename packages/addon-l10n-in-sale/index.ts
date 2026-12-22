// Public entry point: pure ports of Odoo 20's l10n_in_sale behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// addon's views, demo data, translations and ORM loading are out of scope.

export type { OdooDomain, OdooDomainLeaf } from './lib/domains';
export { resellerPartnerDomain } from './lib/domains';

export type {
  SaleFiscalContext,
  SaleFiscalPositionAssignment,
  SaleOrderFiscalInput,
  SalePartner,
  SaleState,
} from './lib/types';
export { fiscalStateForSaleOrder, partnerFiscalPositionId } from './lib/fiscal-state';
export { computeSaleOrderFiscalPositions } from './lib/fiscal-position-plan';

export type { SaleResellerInvoiceValues } from './lib/invoice-values';
export { prepareAdvanceInvoiceValues, prepareSaleInvoiceValues } from './lib/invoice-values';

export { affectsQtyInvoiced } from './lib/qty-invoiced';
