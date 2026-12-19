// Pure ports of the Odoo 20 account_peppol Peppol participant checks.
// Sources:
//   odoo-old/addons/account_peppol/models/res_partner.py:15
//     (INVOICE_RESPONSE_CUSTOMISATION_ID)
//   odoo-old/addons/account_peppol/models/res_partner.py:80-86
//     (_compute_response_support)
//   odoo-old/addons/account_peppol/models/res_partner.py:117-135
//     (_check_peppol_participant_exists)
//   odoo-old/addons/account_peppol/models/res_partner.py:178-195
//     (_check_document_type_support, dict branch)
//   odoo-old/addons/account_peppol/models/res_partner.py:268-301
//     (_get_peppol_verification_state)
// The HTTP lookup, the ORM partner writes and the XML participant branch are
// the caller's; participant data is a plain object.

/** Busdox document id of a Peppol ApplicationResponse (res_partner.py:15). */
export const INVOICE_RESPONSE_CUSTOMISATION_ID =
  'busdox-docid-qns::urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2::ApplicationResponse##urn:fdc:peppol.eu:poacc:trns:invoice_response:3::2.1';

export interface ParticipantService {
  readonly href?: string;
  readonly document_id?: string;
  readonly formats?: readonly string[];
}

export interface ParticipantInfo {
  readonly identifier?: string;
  readonly services?: readonly ParticipantService[];
}

export type PeppolVerificationState = 'not_verified' | 'not_valid' | 'not_valid_format' | 'valid';

/**
 * _check_peppol_participant_exists (res_partner.py:117-135), dict branch: the
 * identifier must match case-insensitively (the first service href decides)
 * and hermes-belgium's pre-registered Belgian companies do not count.
 */
export function checkPeppolParticipantExists(
  participantInfo: ParticipantInfo,
  ediIdentification: string,
): boolean {
  const participantIdentifier = participantInfo.identifier ?? '';
  const serviceHref = participantInfo.services?.[0]?.href ?? '';
  return (
    ediIdentification.toLowerCase() === participantIdentifier.toLowerCase() &&
    !serviceHref.includes('hermes-belgium')
  );
}

/** _compute_response_support (res_partner.py:80-86). */
export function computeResponseSupport(
  verificationState: string | null | undefined,
  supportedDocuments: readonly string[] | null | undefined,
): boolean {
  return Boolean(
    verificationState === 'valid' &&
    supportedDocuments?.length &&
    supportedDocuments.includes(INVOICE_RESPONSE_CUSTOMISATION_ID),
  );
}

/** The document ids of a participant's services (res_partner.py:182-184). */
export function getSupportedDocuments(participantInfo: ParticipantInfo): string[] {
  return (participantInfo.services ?? [])
    .map((service) => service.document_id)
    .filter((documentId): documentId is string => Boolean(documentId));
}

/** The formats accepted by any service of a participant (res_partner.py:288-292). */
export function getAcceptedFormats(participantInfo: ParticipantInfo): Set<string> {
  const formats = new Set<string>();
  for (const service of participantInfo.services ?? []) {
    for (const format of service.formats ?? []) {
      formats.add(format);
    }
  }
  return formats;
}

/**
 * _check_document_type_support (res_partner.py:178-195), dict branch: whether
 * any service document id contains the expected customization id.
 */
export function checkDocumentTypeSupport(
  serviceDocumentIds: readonly string[],
  expectedCustomizationId: string,
): boolean {
  return serviceDocumentIds.some((documentId) => documentId.includes(expectedCustomizationId));
}

export interface VerificationStateInput {
  readonly routingIdentifier?: string | null;
  readonly invoiceEdiFormat?: string | null;
  /** _get_peppol_formats(): the Peppol-capable partner formats. */
  readonly peppolFormats: readonly string[];
  /** Per format, the builder customization id for the process; null when absent. */
  readonly customizationIds: Readonly<Record<string, string | undefined>>;
  /** The proxy lookup result; null or absent when the participant was not found. */
  readonly participantInfo?: ParticipantInfo | null;
}

/**
 * _get_peppol_verification_state (res_partner.py:268-301): without a routing
 * identifier or with a non-Peppol format the state is not_verified; a missing
 * participant is not_valid; a participant that does not accept the selected
 * format is not_valid_format; otherwise valid. The lookup itself is the
 * caller's (it is network backed, with a demo-mode mock).
 */
export function computePeppolVerificationState(
  input: VerificationStateInput,
): PeppolVerificationState {
  const invoiceEdiFormat = input.invoiceEdiFormat;
  if (
    !input.routingIdentifier ||
    !invoiceEdiFormat ||
    !input.peppolFormats.includes(invoiceEdiFormat)
  ) {
    return 'not_verified';
  }
  if (!input.participantInfo) {
    return 'not_valid';
  }
  const acceptedFormats = getAcceptedFormats(input.participantInfo);
  const expected = input.customizationIds[invoiceEdiFormat];
  if (!expected || !acceptedFormats.has(expected)) {
    return 'not_valid_format';
  }
  return 'valid';
}

/** The formats string sent to the lookup (res_partner.py:274-281), joined by ','. */
export function getLookupFormatsString(
  customizationIds: Readonly<Record<string, string | undefined>>,
  extraFormats: readonly string[] = ['urn:fdc:peppol.eu:poacc:trns:invoice_response:3'],
): string {
  return [
    ...Object.values(customizationIds).filter((value): value is string => Boolean(value)),
    ...extraFormats,
  ].join(',');
}
