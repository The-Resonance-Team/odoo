import type { OpaqueId } from '@odoo/pkg-tax';
import type { SaleInvoiceDraft } from './invoice-lines';

export interface SaleInvoiceTransaction {
  readonly id: OpaqueId;
  readonly state: string;
  readonly paymentMoveState: string | false;
  readonly paymentReconciled: boolean;
}

export interface SaleInvoiceHeaderInput {
  readonly name: string;
  readonly clientOrderRef: string | false;
  readonly note: string | false;
  readonly reference: string | false;
  readonly incotermLocation: string | false;
  readonly partnerInvoiceId: OpaqueId;
  readonly partnerShippingId: OpaqueId;
  readonly companyId: OpaqueId;
  readonly currencyId: OpaqueId | false;
  readonly campaignId: OpaqueId | false;
  readonly mediumId: OpaqueId | false;
  readonly sourceId: OpaqueId | false;
  readonly teamId: OpaqueId | false;
  readonly fiscalPositionId: OpaqueId | false;
  /** Resolved for the invoice partner. */
  readonly fallbackFiscalPositionId: OpaqueId | false;
  readonly paymentTermId: OpaqueId | false;
  readonly preferredPaymentMethodLineId: OpaqueId | false;
  readonly userId: OpaqueId | false;
  readonly incotermId: OpaqueId | false;
  readonly journalId: OpaqueId | false;
  readonly documentTaxMode: 'tax_included' | 'tax_excluded';
  readonly utmReference: false | { readonly model: string; readonly id: OpaqueId };
  /** Unique transactions in relation order. */
  readonly transactions: readonly SaleInvoiceTransaction[];
}

export interface SaleInvoiceHeader {
  ref: string;
  moveType: 'out_invoice';
  narration: string | false;
  currencyId: OpaqueId | false;
  campaignId: OpaqueId | false;
  mediumId: OpaqueId | false;
  sourceId: OpaqueId | false;
  utmReference: string | false;
  teamId: OpaqueId | false;
  partnerId: OpaqueId;
  partnerShippingId: OpaqueId;
  fiscalPositionId: OpaqueId | false;
  invoiceOrigin: string;
  invoicePaymentTermId: OpaqueId | false;
  preferredPaymentMethodLineId: OpaqueId | false;
  invoiceUserId: OpaqueId | false;
  paymentReference: string | false;
  transactionIds: OpaqueId[];
  companyId: OpaqueId;
  lines: SaleInvoiceDraft['lines'];
  userId: OpaqueId | false;
  invoiceIncotermId: OpaqueId | false;
  incotermLocation: string | false;
  documentTaxMode: SaleInvoiceHeaderInput['documentTaxMode'];
  journalId?: OpaqueId;
}

/** Base sale.order._prepare_invoice for one caller-resolved order. */
export function prepareSaleInvoiceHeader(input: SaleInvoiceHeaderInput): SaleInvoiceHeader {
  const { utmReference, journalId } = input;
  const transactionIds = input.transactions
    .filter(
      (tx) =>
        tx.state === 'pending' ||
        tx.state === 'authorized' ||
        (tx.state === 'done' && tx.paymentMoveState === 'posted' && !tx.paymentReconciled),
    )
    .map((tx) => tx.id);

  return {
    ref: input.clientOrderRef || input.name,
    moveType: 'out_invoice',
    narration: input.note,
    currencyId: input.currencyId,
    campaignId: input.campaignId,
    mediumId: input.mediumId,
    sourceId: input.sourceId,
    utmReference: utmReference ? `${utmReference.model},${utmReference.id}` : false,
    teamId: input.teamId,
    partnerId: input.partnerInvoiceId,
    partnerShippingId: input.partnerShippingId,
    fiscalPositionId:
      input.fiscalPositionId === false ? input.fallbackFiscalPositionId : input.fiscalPositionId,
    invoiceOrigin: input.name,
    invoicePaymentTermId: input.paymentTermId,
    preferredPaymentMethodLineId: input.preferredPaymentMethodLineId,
    invoiceUserId: input.userId,
    paymentReference: input.reference,
    transactionIds,
    companyId: input.companyId,
    lines: [],
    userId: input.userId,
    invoiceIncotermId: input.incotermId,
    incotermLocation: input.incotermLocation,
    documentTaxMode: input.documentTaxMode,
    ...(journalId === false ? {} : { journalId }),
  };
}
