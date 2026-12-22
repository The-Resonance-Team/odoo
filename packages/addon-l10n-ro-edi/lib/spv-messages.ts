// Pure SPV message handling of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/utils.py
//   NS_STATUS, NS_HEADER, NS_DOWNLOAD, NS_SIGNATURE :10-17
//   _request_ciusro_synchronize_invoices classification :271-287
//
// The XML and ZIP parsing of the SPV responses is a gap: no XML parser is
// part of this port (docs/diff/l10n-ro-edi.md). These are the namespaces that
// parsing needs and the classification of already-parsed messages.

export const SPV_STATUS_NAMESPACE = 'mfp:anaf:dgti:efactura:stareMesajFactura:v1';
export const SPV_HEADER_NAMESPACE = 'mfp:anaf:dgti:efactura:mesajEroriFactuta:v1';
export const SPV_SIGNATURE_NAMESPACE = 'http://www.w3.org/2000/09/xmldsig#';
export const SPV_DOWNLOAD_NAMESPACES = {
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
} as const;

export type SpvMessageType = 'FACTURA TRIMISA' | 'ERORI FACTURA' | 'FACTURA PRIMITA';

export interface SpvRawMessage {
  readonly tip: string;
  readonly id: string;
  readonly id_solicitare: string;
  readonly [key: string]: unknown;
}

export interface SpvMessagesByType<T extends SpvRawMessage = SpvRawMessage> {
  readonly sentInvoicesAcceptedMessages: T[];
  readonly sentInvoicesRefusedMessages: T[];
  readonly receivedBillsMessages: T[];
}

/**
 * _request_ciusro_synchronize_invoices classification (utils.py:271-287):
 * sent invoices that were validated, sent invoices that were refused, and
 * received bills, preserving the SPV order. Unknown types are dropped.
 */
export function classifySpvMessages<T extends SpvRawMessage>(
  messages: readonly T[],
): SpvMessagesByType<T> {
  const sentInvoicesAcceptedMessages: T[] = [];
  const sentInvoicesRefusedMessages: T[] = [];
  const receivedBillsMessages: T[] = [];
  for (const message of messages) {
    if (message.tip === 'FACTURA TRIMISA') {
      sentInvoicesAcceptedMessages.push(message);
    } else if (message.tip === 'ERORI FACTURA') {
      sentInvoicesRefusedMessages.push(message);
    } else if (message.tip === 'FACTURA PRIMITA') {
      receivedBillsMessages.push(message);
    }
  }
  return { sentInvoicesAcceptedMessages, sentInvoicesRefusedMessages, receivedBillsMessages };
}
