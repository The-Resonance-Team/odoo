// TicketBAI recipient identification values.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:402-436.

import { l10nEsAdditionalIdentifierType, l10nEsIsForeign } from './vat';

/** The partner fields the recipient block reads. */
export interface TbaiPartner {
  readonly name: string;
  readonly vat: string | null;
  readonly countryCode: string | null;
  readonly countryGroupCodes?: readonly string[];
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly passport?: string | null;
  readonly foreignId?: string | null;
  readonly resCert?: string | null;
  readonly otherId?: string | null;
}

/** The values the `IDDestinatario` template consumes (template_invoice.xml:69-83). */
export interface TbaiRecipient {
  readonly partner: TbaiPartner;
  readonly partnerAddress: string;
  readonly altIdNumber: string;
  readonly nif?: string;
  readonly altIdType?: string;
  readonly altIdCountry?: string | null;
}

/**
 * `_l10n_es_tbai_partner_has_nif` (l10n_es_edi_tbai_document.py:402-410): a
 * domestic Spanish recipient identified by a real NIF. An intra-EU partner
 * with a NIF-IVA, a foreign partner without one, or a Spanish-resident partner
 * without a NIF must use DesgloseTipoOperacion instead of DesgloseFactura.
 */
export function l10nEsTbaiPartnerHasNif(partner: TbaiPartner): boolean {
  return (
    !l10nEsIsForeign({ countryCode: partner.countryCode, vat: partner.vat }) && Boolean(partner.vat)
  );
}

/**
 * `_get_recipient_values` (l10n_es_edi_tbai_document.py:412-436): the recipient
 * block, or `{}` for a simplified invoice whose partner has no VAT.
 *
 * - Spanish NIF: a `<NIF>` block without IDOtro, `ES` prefix stripped.
 * - Intra-EU NIF-IVA: IDType `02` and the full VAT, no country code.
 * - Otherwise: IDOtro with the country code (mandatory when known) and the
 *   `03`-`06` document type from `_l10n_es_get_additional_identifier_type`.
 */
export function getRecipientValues(
  partner: TbaiPartner,
  isSimplified = false,
): { recipient: TbaiRecipient } | Record<string, never> {
  if (isSimplified && !partner.vat) return {};
  const recipient: {
    partner: TbaiPartner;
    partnerAddress: string;
    altIdNumber: string;
    nif?: string;
    altIdType?: string;
    altIdCountry?: string | null;
  } = {
    partner,
    partnerAddress: [partner.street, partner.street2, partner.city].filter(Boolean).join(', '),
    altIdNumber: partner.vat || 'NO_DISPONIBLE',
  };
  if (l10nEsTbaiPartnerHasNif(partner)) {
    recipient.nif = partner.vat!.startsWith('ES') ? partner.vat!.slice(2) : partner.vat!;
  } else if (
    partner.vat &&
    partner.countryCode &&
    (partner.countryGroupCodes ?? []).includes('EU')
  ) {
    recipient.altIdType = '02';
    recipient.altIdNumber = partner.vat;
  } else {
    recipient.altIdCountry = partner.countryCode ?? null;
    const [idType, id] = l10nEsAdditionalIdentifierType(partner);
    recipient.altIdType = idType;
    recipient.altIdNumber = id;
  }
  return { recipient };
}
