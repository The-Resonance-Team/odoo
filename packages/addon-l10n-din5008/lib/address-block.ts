// Pure port of the DIN 5008 address block decisions.
//
// Source: odoo-old/addons/l10n_din5008/report/din5008_report.xml:53-99 and
// :245-270 (Odoo 20). QWeb rendering, the contact widget and the address
// markup stay in the caller: these functions decide which blocks appear and
// assemble the plain-text company address line.

/** The company fields of the main address line (din5008_report.xml:56-75). */
export interface CompanyAddressParts {
  readonly name?: string | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly countryName?: string | null;
}

/**
 * The main address of the company header (din5008_report.xml:56-75). Each
 * following part is preceded by " | ", except the city when a zip is set:
 * the template then leaves only the separating space before it. The span
 * markup around each part is out of scope.
 */
export function companyAddressLine(parts: CompanyAddressParts): string {
  const segments: string[] = [];
  if (parts.name) segments.push(parts.name);
  if (parts.street) segments.push(`| ${parts.street}`);
  if (parts.street2) segments.push(`| ${parts.street2}`);
  if (parts.zip) segments.push(`| ${parts.zip}`);
  if (parts.city) segments.push(parts.zip ? parts.city : `| ${parts.city}`);
  if (parts.countryName) segments.push(`| ${parts.countryName}`);
  return segments.join(' ');
}

/** A partner reduced to the fields the address block reads. */
export interface AddressPartner {
  readonly id: number;
  /** `partner.vat`, only read for the commercial partner. */
  readonly vat?: string | null;
}

export interface AddressBlockInput {
  /** `o.partner_id.commercial_partner_id`. */
  readonly commercialPartner?: AddressPartner | null;
  /** `o.partner_id`. */
  readonly invoicePartner?: AddressPartner | null;
  /** `o.partner_shipping_id`. */
  readonly deliveryPartner?: AddressPartner | null;
}

export interface AddressBlockPlan {
  /** `len({partner.id for partner in [...] if partner})`. */
  readonly differentPartnerCount: number;
  /** The `<tr>` renders: `different_partner_count > 1`. */
  readonly showBlock: boolean;
  /** "Shipping Address:" cell: a delivery partner other than the commercial one. */
  readonly showShippingAddress: boolean;
  /** "Beneficiary:" cell: an invoice partner other than the commercial one. */
  readonly showBeneficiary: boolean;
  /** The VAT identifier under the beneficiary: the commercial partner has a VAT. */
  readonly showBeneficiaryTaxIdentifier: boolean;
}

/**
 * The secondary address block of the invoice layout
 * (din5008_report.xml:245-270): the distinct partner count and which cells it
 * shows. Odoo compares partners as recordsets; ids are the equivalent here.
 */
export function addressBlockPlan(input: AddressBlockInput): AddressBlockPlan {
  const partners = [input.commercialPartner, input.invoicePartner, input.deliveryPartner];
  const differentPartnerCount = new Set(
    partners.filter((partner) => partner != null).map((partner) => partner.id),
  ).size;
  const showBlock = differentPartnerCount > 1;
  const commercialId = input.commercialPartner?.id;
  const showShippingAddress =
    showBlock && input.deliveryPartner != null && input.deliveryPartner.id !== commercialId;
  const showBeneficiary =
    showBlock && input.invoicePartner != null && input.invoicePartner.id !== commercialId;
  return {
    differentPartnerCount,
    showBlock,
    showShippingAddress,
    showBeneficiary,
    showBeneficiaryTaxIdentifier: showBeneficiary && Boolean(input.commercialPartner?.vat),
  };
}

/**
 * The snailmail recipient address (din5008_report.xml:96):
 * `o.partner_shipping_id or o.partner_id`.
 */
export function snailmailRecipient<T extends AddressPartner>(
  deliveryPartner: T | null | undefined,
  invoicePartner: T | null | undefined,
): T | null {
  return deliveryPartner ?? invoicePartner ?? null;
}
