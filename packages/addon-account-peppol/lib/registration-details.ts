// Pure ports of the Odoo 20 account_peppol registration details, connect
// token payload and notifications.
// Source: odoo-old/addons/account_peppol/wizard/peppol_registration.py
//   _decode_connect_token :390-403
//   _get_company_details :463-477
//   button_register_peppol_participant notifications :515-533
// The token signing, the record existence checks and the ORM writes are the
// caller's.

export interface CompanyDetailsInput {
  readonly displayName: string;
  readonly vat?: string | null;
  readonly street?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly countryCode?: string | null;
  readonly phoneNumber?: string | null;
  readonly contactEmail?: string | null;
  readonly migrationKey?: string | null;
  readonly webhookEndpoint: string;
  readonly webhookToken: string;
  readonly supportedIdentifiers: Readonly<Record<string, string>>;
}

/** _get_company_details (peppol_registration.py:463-477). */
export function getCompanyDetails(input: CompanyDetailsInput): Record<string, unknown> {
  return {
    peppol_company_name: input.displayName,
    peppol_company_vat: input.vat ?? false,
    peppol_company_street: input.street ?? false,
    peppol_company_city: input.city ?? false,
    peppol_company_zip: input.zip ?? false,
    peppol_country_code: input.countryCode ?? false,
    peppol_phone_number: input.phoneNumber ?? false,
    peppol_contact_email: input.contactEmail ?? false,
    peppol_migration_key: input.migrationKey ?? false,
    peppol_webhook_endpoint: input.webhookEndpoint,
    peppol_webhook_token: input.webhookToken,
    supported_identifiers: input.supportedIdentifiers,
  };
}

/** _decode_connect_token (peppol_registration.py:390-403): the validated payload or null. */
export function decodeConnectTokenPayload(
  payload:
    | {
        readonly peppol_identifier?: string;
        readonly company_id?: number;
        readonly partner_id?: number;
      }
    | null
    | undefined,
  exists: (model: 'company' | 'partner', id: number) => boolean,
): {
  readonly peppolIdentifier: string;
  readonly companyId: number;
  readonly partnerId: number;
} | null {
  if (!payload?.peppol_identifier) {
    return null;
  }
  const companyId = payload.company_id;
  const partnerId = payload.partner_id;
  if (companyId === undefined || partnerId === undefined) {
    return null;
  }
  if (!exists('company', companyId) || !exists('partner', partnerId)) {
    return null;
  }
  return { peppolIdentifier: payload.peppol_identifier, companyId, partnerId };
}

/** The notifications of button_register_peppol_participant (peppol_registration.py:515-533). */
export function getRegistrationNotification(proxyState: string): {
  readonly title?: string;
  readonly message: string;
} {
  switch (proxyState) {
    case 'sender':
      return { message: 'You can now send electronic invoices via Peppol.' };
    case 'smp_registration':
      return {
        message: 'Your Peppol registration will be activated soon. You can already send invoices.',
      };
    case 'receiver':
      return { message: 'You can now send and receive electronic invoices via Peppol' };
    case 'rejected':
      return {
        title: 'Registration rejected.',
        message:
          'Your registration has been rejected. Please contact the support for further assistance.',
      };
    default:
      return { message: '' };
  }
}
