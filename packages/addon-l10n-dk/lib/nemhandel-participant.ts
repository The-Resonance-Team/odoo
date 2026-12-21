import { createHash } from 'node:crypto';

import type { NemhandelVerificationState } from './nemhandel-identifiers';

// Pure Nemhandel participant lookup decisions from
// l10n_dk/models/res_partner.py and the proxy url table of
// l10n_dk/models/account_edi_proxy_user.py. No HTTP and no ORM: inputs are
// plain values, and the caller performs the request.
// Sources:
//   res_partner.py:151-167  _get_nemhandel_participant_info (SMP url)
//   res_partner.py:169-201  _nemhandel_lookup_participant (proxy query)
//   res_partner.py:203-222  _check_nemhandel_participant_exists
//   res_partner.py:284-298  _get_nemhandel_verification_state
//   account_edi_proxy_user.py:26-35 _get_proxy_urls

export type NemhandelEdiMode = 'demo' | 'test' | 'prod';

/** account_edi_proxy_user.py:26-35: per-mode Nemhandel proxy origins. */
export const NEMHANDEL_PROXY_ORIGINS: Readonly<Record<NemhandelEdiMode, string>> = {
  prod: 'https://nemhandel.api.odoo.com',
  test: 'https://nemhandel.test.odoo.com',
  demo: 'demo',
};

export interface ParticipantService {
  readonly href?: string | null;
  readonly document_id?: string | null;
}

export interface ParticipantInfo {
  readonly identifier?: string | null;
  readonly services?: readonly ParticipantService[];
}

/** Python's urllib.parse.quote with an empty safe set (quote_plus before space). */
function quote(value: string): string {
  return encodeURIComponent(value).replaceAll(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Python's urllib.parse.quote_plus: quote() with spaces as '+'. */
export function quotePlus(value: string): string {
  return quote(value).replaceAll('%20', '+');
}

/** md5 hex of the lowercased identification (res_partner.py:153). */
export function nemhandelParticipantHash(ediIdentification: string): string {
  return createHash('md5').update(ediIdentification.toLowerCase(), 'utf8').digest('hex');
}

/** iso6523-actorid-upis endpoint, quoted (res_partner.py:154). */
export function nemhandelParticipantEndpoint(ediIdentification: string): string {
  return quotePlus(`iso6523-actorid-upis::${ediIdentification}`);
}

/**
 * The SML zone: edel.sml-demo in test mode, edel.sml otherwise
 * (res_partner.py:159 and :175).
 */
export function nemhandelSmlZone(ediMode: NemhandelEdiMode): string {
  return `edel.sml${ediMode === 'test' ? '-demo' : ''}.dataudveksling.dk`;
}

/** The direct SMP url of _get_nemhandel_participant_info (res_partner.py:160). */
export function nemhandelSmpUrl(input: {
  readonly ediIdentification: string;
  readonly ediMode: NemhandelEdiMode;
}): string {
  const hash = nemhandelParticipantHash(input.ediIdentification);
  const endpoint = nemhandelParticipantEndpoint(input.ediIdentification);
  return `http://B-${hash}.iso6523-actorid-upis.${nemhandelSmlZone(input.ediMode)}/${endpoint}`;
}

/**
 * The Odoo proxy lookup endpoint of _nemhandel_lookup_participant
 * (res_partner.py:175-178). In demo mode Odoo returns before building it.
 */
export function nemhandelLookupEndpoint(input: {
  readonly origin: string;
  readonly ediIdentification: string;
  readonly ediMode: NemhandelEdiMode;
}): string {
  const query = `peppol_identifier=${quotePlus(input.ediIdentification.toLowerCase())}&zone=${quotePlus(nemhandelSmlZone(input.ediMode))}`;
  return `${input.origin}/api/peppol/1/lookup?${query}`;
}

/**
 * _nemhandel_lookup_participant demo short-circuit (res_partner.py:172-173):
 * demo mode performs no lookup. Returns the endpoint or null.
 */
export function nemhandelLookupPlan(input: {
  readonly ediIdentification: string;
  readonly ediMode: NemhandelEdiMode;
}): { readonly origin: string; readonly endpoint: string } | null {
  if (input.ediMode === 'demo') return null;
  const origin = NEMHANDEL_PROXY_ORIGINS[input.ediMode];
  return {
    origin,
    endpoint: nemhandelLookupEndpoint({
      origin,
      ediIdentification: input.ediIdentification,
      ediMode: input.ediMode,
    }),
  };
}

/** The Nemhandel SMP host checked against the participant's service href (res_partner.py:220). */
export function nemhandelSmpHost(ediMode: NemhandelEdiMode): string {
  return ediMode === 'test' ? 'smp-demo.nemhandel.dk' : 'smp.nemhandel.dk';
}

/**
 * _check_nemhandel_participant_exists (res_partner.py:204-222), JSON branch:
 * the participant identifier matches (case-insensitive) and the first
 * service href points at the Nemhandel SMP host. The deprecated XML branch
 * (res_partner.py:210-216) is out of scope.
 */
export function nemhandelParticipantExists(input: {
  readonly participantInfo: ParticipantInfo | null;
  readonly ediIdentification: string;
  readonly ediMode: NemhandelEdiMode;
}): boolean {
  const info = input.participantInfo;
  if (!info) return false;
  const identifier = info.identifier ?? '';
  const serviceHref = info.services?.[0]?.href ?? '';
  let host = '';
  try {
    host = serviceHref ? new URL(serviceHref).hostname : '';
  } catch {
    host = '';
  }
  return (
    input.ediIdentification.toLowerCase() === identifier.toLowerCase() &&
    host === nemhandelSmpHost(input.ediMode)
  );
}

/** The document ids advertised by a participant (res_partner.py:296). */
export function nemhandelSupportedDocuments(info: ParticipantInfo | null): string[] {
  return (info?.services ?? [])
    .map((service) => service.document_id)
    .filter((documentId): documentId is string => Boolean(documentId));
}

/**
 * button_nemhandel_check_partner_endpoint (res_partner.py:263-282): recompute
 * the verification state, default the sending method to Nemhandel when the
 * endpoint is valid, and track the change when the state moved.
 */
export function nemhandelEndpointCheckPlan(input: {
  readonly oldState: NemhandelVerificationState | null;
  readonly newState: NemhandelVerificationState;
  readonly invoiceSendingMethod: string | null;
}): {
  readonly verificationState: NemhandelVerificationState;
  readonly invoiceSendingMethod: string | null;
  readonly trackedChange: boolean;
} {
  return {
    verificationState: input.newState,
    invoiceSendingMethod:
      input.newState === 'valid' && !input.invoiceSendingMethod
        ? 'nemhandel'
        : input.invoiceSendingMethod,
    trackedChange: input.oldState !== input.newState,
  };
}

/**
 * _get_nemhandel_verification_state (res_partner.py:284-298): missing endpoint
 * fields or a non-OIOUBL format is not_verified; no lookup result is
 * not_valid; a matching participant is valid, otherwise not_valid.
 */
export function nemhandelVerificationState(input: {
  readonly identifierType: string | null;
  readonly identifierValue: string | null;
  readonly invoiceEdiFormat: string | null;
  readonly participantInfo: ParticipantInfo | null;
  readonly ediMode: NemhandelEdiMode;
}): NemhandelVerificationState {
  if (!input.identifierType || !input.identifierValue || input.invoiceEdiFormat !== 'oioubl_21') {
    return 'not_verified';
  }
  if (input.participantInfo === null) {
    return 'not_valid';
  }
  const identification = `${input.identifierType}:${input.identifierValue}`.toLowerCase();
  return nemhandelParticipantExists({
    participantInfo: input.participantInfo,
    ediIdentification: identification,
    ediMode: input.ediMode,
  })
    ? 'valid'
    : 'not_valid';
}
