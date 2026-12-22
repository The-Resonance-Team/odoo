// Pure send-flow decisions of Odoo 20 l10n_fr_pdp: default sending methods,
// EDI format, applicability, document size and the send wizard's annuaire pick.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_move_send.py:8-51,62-76,78-106
//         odoo-old/addons/l10n_fr_pdp/wizard/account_move_send_wizard.py:11-83

/** Maximum XML size the Approved Platform accepts, in bytes (account_move_send.py:38). */
export const PDP_MAX_XML_SIZE = 10_000_000;

/** _get_default_sending_methods (account_move_send.py:8-13): B2C goes by email. */
export function getDefaultSendingMethods(input: {
  readonly proxyType: string | null | undefined;
  readonly isB2c: boolean;
  readonly fallback: readonly string[];
}): readonly string[] {
  if (input.proxyType !== 'pdp' || !input.isB2c) {
    return input.fallback;
  }
  return ['email'];
}

/** _get_default_invoice_edi_format (account_move_send.py:19-26). */
export function getDefaultInvoiceEdiFormat(input: {
  readonly sendingMethods: readonly string[];
  readonly isPdpPartner: boolean;
  readonly fallback: string;
}): string {
  if (input.sendingMethods.includes('peppol') && input.isPdpPartner) {
    return 'ubl_21_fr';
  }
  return input.fallback;
}

/** _is_applicable_to_company (account_move_send.py:28-32). */
export function isPeppolMethodApplicableToCompany(input: {
  readonly method: string;
  readonly proxyType: string | null | undefined;
  readonly proxyState: string | null | undefined;
  readonly fallback: boolean;
}): boolean {
  if (input.method === 'peppol' && input.proxyType === 'pdp') {
    return input.proxyState === 'receiver';
  }
  return input.fallback;
}

export interface PeppolDocumentParams {
  readonly flow_number?: number;
  readonly force_peppol_only?: boolean;
  readonly [key: string]: unknown;
}

export interface PeppolDocumentParamsResult {
  readonly document: PeppolDocumentParams | null;
  readonly error?: string;
}

/**
 * _get_peppol_document_params (account_move_send.py:34-46): a PDP company's
 * XML over 10 MB is refused; otherwise the document is sent as flow 2 and is
 * forced to Peppol only when the PPF is not used.
 */
export function getPeppolDocumentParams(input: {
  readonly proxyType: string | null | undefined;
  readonly hasEdiUser: boolean;
  readonly invoiceName: string;
  readonly xmlSizeBytes: number | null | undefined;
  readonly document: PeppolDocumentParams | null;
  readonly sendToPpf: boolean;
}): PeppolDocumentParamsResult {
  if (!input.hasEdiUser || input.proxyType !== 'pdp') {
    return { document: input.document };
  }
  if (input.xmlSizeBytes != null && input.xmlSizeBytes > PDP_MAX_XML_SIZE) {
    return {
      document: null,
      error:
        'Invoice ' +
        input.invoiceName +
        ' exceeds the size limit of 10 MB to be sent via Approved Platform.',
    };
  }
  if (input.document) {
    return {
      document: {
        ...input.document,
        flow_number: 2,
        force_peppol_only: !input.sendToPpf,
      },
    };
  }
  return { document: input.document };
}

/** _get_peppol_checkbox_label (account_move_send_wizard.py:11-16). */
export function getPeppolCheckboxLabel(input: {
  readonly usesFrenchTerminology: boolean;
  readonly defaultLabel: string;
}): string {
  return input.usesFrenchTerminology ? 'by the Approved Platform' : input.defaultLabel;
}

export interface CheckboxReasonInput {
  readonly peppolIsSent: boolean;
  readonly partnerIsPdp: boolean;
  readonly usesFrenchTerminology: boolean;
  readonly verificationState: string | null | undefined;
  readonly companyProxyState: string | null | undefined;
  readonly canSendDomain: readonly string[];
  readonly partnerIsB2c: boolean;
  readonly verificationDisplayStateLabel: string;
  readonly fallbackReason: string;
}

/**
 * _get_peppol_checkbox_addendum_disable_reason (account_move_send_wizard.py:17-44):
 * the reason shown after the Peppol checkbox, in parentheses, or an empty
 * string. Already-sent moves keep the generic reason.
 */
export function getPeppolCheckboxAddendumDisableReason(input: CheckboxReasonInput): string {
  if (input.peppolIsSent) {
    return input.fallbackReason;
  }
  if (!input.partnerIsPdp) {
    if (
      input.usesFrenchTerminology &&
      (input.verificationState === 'not_valid' || input.verificationState === 'not_verified')
    ) {
      return ' (Customer not available for French E-Invoicing)';
    }
    return input.fallbackReason;
  }
  const partnerIsValid = input.verificationState === 'valid';
  let reason: string | null = null;
  if (input.companyProxyState == null || !input.canSendDomain.includes(input.companyProxyState)) {
    reason = 'Not registered';
  } else if (input.partnerIsB2c) {
    reason = 'No Siren/Siret';
  } else if (!partnerIsValid) {
    reason = input.verificationDisplayStateLabel;
  } else if (input.peppolIsSent) {
    reason = 'Previously sent';
  }
  return reason ? ' (' + reason + ')' : '';
}

/**
 * The annuaire identifier pick in _compute_sending_method_checkboxes
 * (account_move_send_wizard.py:58-79): the only line when unique, else the
 * longest-prefix match on SIREN_SIRET, then the SIREN, then the shortest line.
 * Odoo iterates a Python set; this port keeps first-occurrence order for ties.
 */
export function chooseAnnuaireIdentifier(input: {
  readonly identifiers: readonly string[];
  readonly siren: string | null | undefined;
  readonly siret: string | null | undefined;
}): string | null {
  const identifiers = [...new Set(input.identifiers)];
  if (!identifiers.length) {
    return null;
  }
  if (identifiers.length === 1) {
    return identifiers[0];
  }
  const sirenSiret = input.siren && input.siret ? input.siren + '_' + input.siret : null;
  const sirenSiretIdentifiers = sirenSiret
    ? identifiers.filter((identifier) => identifier.startsWith(sirenSiret))
    : [];
  if (sirenSiret && sirenSiretIdentifiers.length) {
    return shortest(sirenSiretIdentifiers);
  }
  if (input.siren && identifiers.includes(input.siren)) {
    return input.siren;
  }
  return shortest(identifiers);
}

function shortest(values: readonly string[]): string {
  return values.reduce((best, value) => (value.length < best.length ? value : best));
}

/** _get_peppol_partner_want_peppol_message (account_move_send.py:67-76). */
export function getPeppolPartnerWantPeppolMessage(input: {
  readonly partnersDisplayName: string;
  readonly hasFrenchRelevantMoves: boolean;
  readonly fallback: string;
}): string {
  if (input.hasFrenchRelevantMoves) {
    return (
      input.partnersDisplayName +
      ' has requested electronic invoices reception via French E-Invoicing.'
    );
  }
  return input.fallback;
}

/** _get_peppol_what_is_peppol_message (account_move_send.py:62-66). */
export function getPeppolWhatIsPeppolMessage(input: {
  readonly usesFrenchTerminology: boolean;
  readonly fallback: string;
}): string {
  if (input.usesFrenchTerminology) {
    return 'You can send this invoice electronically via the Approved Platform.';
  }
  return input.fallback;
}

/** _get_peppol_what_is_pdp_message (account_move_send.py:78-80). */
export const PEPPOL_WHAT_IS_PDP_MESSAGE =
  'Consider registering to use the Approved Platform for French E-Invoicing';

/**
 * action_what_is_peppol_activate's French branch (account_move_send.py:81-102):
 * one company, French terminology and not already a sendable PDP -> open the
 * settings dialog. Otherwise Odoo delegates to the generic action.
 */
export function usesFrenchActivationDialog(input: {
  readonly companyCount: number;
  readonly usesFrenchTerminology: boolean;
  readonly proxyState: string | null | undefined;
  readonly canSendDomain: readonly string[];
  readonly proxyType: string | null | undefined;
}): boolean {
  return Boolean(
    input.companyCount === 1 &&
    input.usesFrenchTerminology &&
    (input.proxyState == null ||
      !input.canSendDomain.includes(input.proxyState) ||
      input.proxyType !== 'pdp'),
  );
}

/** _get_peppol_attachments_linked_message (account_move_send.py:103-106). */
export function getPeppolAttachmentsLinkedMessage(input: {
  readonly proxyType: string | null | undefined;
  readonly fallback: string;
}): string {
  return input.proxyType === 'pdp'
    ? 'The invoice has been sent to the Approved Platform. The following attachments were sent with the XML:'
    : input.fallback;
}
