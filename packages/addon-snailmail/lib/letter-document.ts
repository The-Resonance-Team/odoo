// Pure port of snailmail.letter document planning.
// Source: odoo-old/addons/snailmail/models/snailmail_letter.py (pinned
// 67611077d3ee), _snailmail_create:217-338. The attachment rendering, the
// base64 conversion, the IAP request and the letter writes stay in the caller.

export interface PostalPartnerAddress {
  readonly name?: string | null;
  readonly parentName?: string | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly stateCode?: string | null;
  readonly countryCode?: string | null;
}

export interface PostalAddress {
  readonly name: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly state: string | null;
  readonly city: string | null;
  readonly countryCode: string | null;
}

/** The name _snailmail_create sends: the partner name, else its parent's (:241-242). */
export function resolveRecipientName(
  partner: Pick<PostalPartnerAddress, 'name' | 'parentName'>,
): string | null {
  return partner.name || partner.parentName || null;
}

/** The address dicts _snailmail_create builds (:250-279). */
export function buildPostalAddress(partner: PostalPartnerAddress): PostalAddress {
  return {
    name: partner.name ?? null,
    street: partner.street ?? null,
    street2: partner.street2 ?? null,
    zip: partner.zip ?? null,
    state: partner.stateCode ?? null,
    city: partner.city ?? null,
    countryCode: partner.countryCode ?? null,
  };
}

export type LetterRoute = 'estimate' | 'print';

export interface LetterAttachmentValues {
  /** attachment.raw.to_base64(); empty when the attachment has no content. */
  readonly rawBase64?: string | null;
  /** _count_pages_pdf(attachment.raw), computed by the caller. */
  readonly pageCount?: number;
}

export interface LetterDocumentInput {
  readonly letterId: number | bigint;
  readonly resModel: string;
  readonly resId: number | bigint;
  /** partner.with_context(snailmail_layout=True, show_address=True).display_name. */
  readonly contactAddress: string;
  readonly partner: PostalPartnerAddress;
  readonly companyPartner: PostalPartnerAddress;
  readonly route: LetterRoute;
  readonly attachment?: LetterAttachmentValues | null;
  /** company.logo_web.to_base64(), empty without a logo. */
  readonly companyLogoBase64?: string | null;
  readonly externalReportLayoutIsDin5008?: boolean;
}

/** One document of the params _snailmail_create returns (:248-303). */
export interface LetterDocument {
  readonly letterId: number | bigint;
  readonly resModel: string;
  readonly resId: number | bigint;
  readonly contactAddress: string;
  readonly address: PostalAddress;
  readonly returnAddress: PostalAddress;
  readonly pages: number | false;
  readonly companyLogo?: string | false;
  readonly pdfBin?: string | false;
  readonly rightaddress?: 0;
}

export type LetterDocumentPlan =
  | { readonly kind: 'document'; readonly document: LetterDocument }
  | {
      readonly kind: 'error';
      readonly state: 'error';
      readonly errorCode: 'MISSING_REQUIRED_FIELDS' | 'ATTACHMENT_ERROR';
      readonly infoMsg: string;
    };

export const INVALID_RECIPIENT_NAME_MESSAGE = 'Invalid recipient name.';
export const ATTACHMENT_ERROR_MESSAGE = 'The attachment could not be generated.';

/**
 * _snailmail_create (:217-338) for one letter. An estimate only sends one
 * page and no attachment. A print needs an attachment and adds the company
 * logo, its base64 and the DIN 5008 right-address flag.
 */
export function planLetterDocument(input: LetterDocumentInput): LetterDocumentPlan {
  const recipientName = resolveRecipientName(input.partner);
  if (!recipientName) {
    return {
      kind: 'error',
      state: 'error',
      errorCode: 'MISSING_REQUIRED_FIELDS',
      infoMsg: INVALID_RECIPIENT_NAME_MESSAGE,
    };
  }
  const base = {
    letterId: input.letterId,
    resModel: input.resModel,
    resId: input.resId,
    contactAddress: input.contactAddress,
    address: buildPostalAddress({ ...input.partner, name: recipientName }),
    returnAddress: buildPostalAddress(input.companyPartner),
  };
  if (input.route === 'estimate') {
    return { kind: 'document', document: { ...base, pages: 1 } };
  }
  if (!input.attachment) {
    return {
      kind: 'error',
      state: 'error',
      errorCode: 'ATTACHMENT_ERROR',
      infoMsg: ATTACHMENT_ERROR_MESSAGE,
    };
  }
  return {
    kind: 'document',
    document: {
      ...base,
      companyLogo: input.companyLogoBase64 || false,
      pdfBin: input.attachment.rawBase64 ?? '',
      // The source writes `route == 'estimate' and ...` here; on the print
      // route that is False, and the estimate route returned above.
      pages: false,
      ...(input.externalReportLayoutIsDin5008 ? { rightaddress: 0 as const } : {}),
    },
  };
}
