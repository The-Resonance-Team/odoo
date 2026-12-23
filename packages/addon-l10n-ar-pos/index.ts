/**
 * Public entry point: pure ports of Odoo 20 l10n_ar_pos (POS data mapping,
 * anonymous final consumer defaults and protection, AFIP responsibility
 * default, frontend partner and invoicing decisions, ticket layout).
 * Implementation lives in lib/ and is private (packages/README.md). The ORM
 * wiring, XML data, views, assets, tours and translations are out of scope.
 */

export type { Id, PosDataRecord } from './lib/types';

export { isArgentineanCompany } from './lib/company';

export { AFIP_RESPONSIBILITY_MODEL, posDataModels } from './lib/pos-session';

export { defaultPartnerId, limitedPartnerRows, posDataRead } from './lib/pos-config';
export type { DefaultPartnerInput } from './lib/pos-config';

export {
  AR_MASTER_DATA_UNLINK_ERROR,
  arUnlinkErrorMessage,
  posDataFields,
  showAfipResponsibilityField,
} from './lib/partner';

export { afipResponsibilityFields, defaultAfipResponsibility } from './lib/afip-responsibility';

export { orderPartnerId, refundOrderPartnerId, shouldSetToInvoice } from './lib/pos-order';
export type { OrderPartnerInput, RefundOrderPartnerInput } from './lib/pos-order';

export {
  INVOICE_UNAVAILABLE_MESSAGE,
  SIGN_IN_HINT_MESSAGE,
  ticketValidationLayout,
} from './lib/ticket';
export type { TicketValidationInput, TicketValidationLayout } from './lib/ticket';
