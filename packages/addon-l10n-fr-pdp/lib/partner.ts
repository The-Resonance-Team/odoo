// Pure partner decisions of Odoo 20 l10n_fr_pdp: PDP membership, verification
// display state, suggested formats and annuaire verification.
// Source: odoo-old/addons/l10n_fr_pdp/models/res_partner.py:39-88,110-124,165-183,195-233,266-272

/** _compute_l10n_fr_is_pdp (res_partner.py:57-61). */
export function isPdpPartner(input: {
  readonly proxyType: string | null | undefined;
  readonly routingScheme: string | null | undefined;
}): boolean {
  return input.proxyType === 'pdp' && input.routingScheme === '0225';
}

/** _get_pdp_display_verification_state (res_partner.py:174-183). */
export function getPdpDisplayVerificationState(
  state: string | null | undefined,
  isPdp: boolean,
): string | null | undefined {
  if (!state || state === 'not_verified') {
    return state;
  }
  return isPdp ? 'pdp_' + state : 'peppol_' + state;
}

/** _l10n_fr_pdp_is_b2c (res_partner.py:110-113). */
export function isB2c(hasSiren: boolean): boolean {
  return !hasSiren;
}

/** _get_suggested_invoice_edi_format (res_partner.py:165-173). */
export function getSuggestedInvoiceEdiFormat(input: {
  readonly countryCode: string | null | undefined;
  readonly displayVerificationState: string | null | undefined;
  readonly fallback: string;
}): string {
  if (input.countryCode === 'FR') {
    if (input.displayVerificationState === 'peppol_valid') {
      return 'ubl_bis3';
    }
    if (input.displayVerificationState === 'pdp_valid') {
      return 'ubl_21_fr';
    }
  }
  return input.fallback;
}

/** _get_suggested_peppol_edi_format (res_partner.py:195-200). */
export function getSuggestedPeppolEdiFormat(isPdp: boolean, fallback: string): string {
  return isPdp ? 'ubl_21_fr' : fallback;
}

/** _get_peppol_verification_state's routing choice (res_partner.py:202-210). */
export function getVerificationChannel(routingIdentifier: string): 'pdp' | 'peppol' {
  const scheme = routingIdentifier.toLowerCase().split(':')[0];
  return scheme === '0225' ? 'pdp' : 'peppol';
}

export interface AnnuaireVerification {
  readonly state: 'not_verified' | 'not_valid_format' | 'valid' | 'not_valid';
  /** The B2G placeholder written to peppol_supported_documents. */
  readonly markB2g: boolean;
}

/** _get_pdp_annuaire_verification_state (res_partner.py:212-230). */
export function getAnnuaireVerificationState(input: {
  readonly ediIdentification: string | null | undefined;
  readonly invoiceEdiFormat: string | null | undefined;
  readonly participantInfo?: { readonly inAnnuaire?: boolean; readonly b2g?: boolean } | null;
  readonly hasPartner: boolean;
}): AnnuaireVerification {
  if (!input.ediIdentification) {
    return { state: 'not_verified', markB2g: false };
  }
  if (input.invoiceEdiFormat !== 'ubl_21_fr') {
    return { state: 'not_valid_format', markB2g: false };
  }
  const participantInfo = input.participantInfo ?? {};
  if (participantInfo.inAnnuaire) {
    return { state: 'valid', markB2g: input.hasPartner && Boolean(participantInfo.b2g) };
  }
  return { state: 'not_valid', markB2g: false };
}

/** action_pdp_annuaire_lookup's SIREN slice (res_partner.py:274). */
export function getAnnuaireLookupSiren(routingEndpoint: string): string {
  return routingEndpoint.slice(0, 9);
}

/**
 * fields_get's renamed 'peppol' sending-method option (res_partner.py:39-51):
 * only when not in studio context and the company uses French terminology.
 */
export function renameInvoiceSendingMethodSelection(input: {
  readonly selection: readonly (readonly [string, string])[];
  readonly studio: boolean;
  readonly usesFrenchTerminology: boolean;
}): readonly (readonly [string, string])[] {
  if (input.studio || !input.usesFrenchTerminology) {
    return input.selection;
  }
  return input.selection.map(([value, label]) =>
    value === 'peppol' ? [value, 'by the Approved Platform'] : [value, label],
  );
}

/** _check_pdp_send_ubl_21_fr (res_partner.py:73-83): the partners that break the rule. */
export function getInvalidPdpSendPartners(
  partners: readonly {
    readonly invoiceSendingMethod: string | null | undefined;
    readonly isPdp: boolean;
    readonly invoiceEdiFormat: string | null | undefined;
  }[],
): number {
  return partners.filter(
    (partner) =>
      partner.invoiceSendingMethod === 'peppol' &&
      partner.isPdp &&
      partner.invoiceEdiFormat !== 'ubl_21_fr',
  ).length;
}

/** The message of _check_pdp_send_ubl_21_fr (res_partner.py:82-83). */
export const PDP_SEND_UBL_21_FR_MESSAGE =
  'For French regulated invoices, only %(format_name)s is supported.';
