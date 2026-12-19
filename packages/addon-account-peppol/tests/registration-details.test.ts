import { describe, expect, test } from 'bun:test';

import {
  computePeppolWarnings,
  decodeConnectTokenPayload,
  getCompanyDetails,
  getRegistrationNotification,
} from '../index';

describe('registration warnings', () => {
  const base = {
    isFrenchCompany: false,
    useParentConnection: false,
    smpRegistration: true,
  };

  test('no warning when nothing applies', () => {
    // peppol_registration.py:203-248
    expect(computePeppolWarnings(base)).toBeNull();
  });

  test('the French PDP warning', () => {
    expect(
      computePeppolWarnings({
        ...base,
        isFrenchCompany: true,
        pdpInstalled: false,
        pdpWarningMessage: 'install',
        pdpActionName: 'Go',
      })?.company_french_warning,
    ).toEqual({ level: 'warning', message: 'install', actionText: 'Go', action: undefined });
  });

  test('the endpoint warning only for an invalid endpoint', () => {
    expect(
      computePeppolWarnings({
        ...base,
        peppolEas: '0208',
        peppolEndpoint: '1',
        endpointValid: false,
      })?.company_peppol_endpoint_warning?.level,
    ).toBe('warning');
    expect(
      computePeppolWarnings({
        ...base,
        peppolEas: '0208',
        peppolEndpoint: '1',
        endpointValid: true,
      }),
    ).toBeNull();
  });

  test('an already registered company is informed it will be sender only', () => {
    expect(
      computePeppolWarnings({
        ...base,
        peppolEas: '0208',
        peppolEndpoint: '1',
        smpRegistration: false,
        peppolExternalProvider: 'Other AP',
      })?.company_already_on_smp,
    ).toEqual({
      level: 'info',
      message:
        'Your company is already registered on an Access Point (Other AP) for receiving invoices. ' +
        'We will register you on Odoo as a sender only.',
    });
  });

  test('the Belgian 9925 and KYC warnings', () => {
    expect(computePeppolWarnings({ ...base, peppolEas: '9925' })?.be_9925_warning?.level).toBe(
      'warning',
    );
    expect(
      computePeppolWarnings({ ...base, kycError: true })?.kyc_initiation_error?.message,
    ).toContain('Cannot initiate KYC');
  });
});

describe('registration details', () => {
  test('the company details payload', () => {
    // peppol_registration.py:463-477
    expect(
      getCompanyDetails({
        displayName: 'Company',
        vat: 'BE0477472701',
        street: 'Rue 1',
        city: 'Bruxelles',
        zip: '1000',
        countryCode: 'BE',
        phoneNumber: '+32483123456',
        contactEmail: 'hq@example.com',
        migrationKey: 'key',
        webhookEndpoint: 'https://db/peppol/webhook',
        webhookToken: 'token',
        supportedIdentifiers: { a: 'A' },
      }),
    ).toEqual({
      peppol_company_name: 'Company',
      peppol_company_vat: 'BE0477472701',
      peppol_company_street: 'Rue 1',
      peppol_company_city: 'Bruxelles',
      peppol_company_zip: '1000',
      peppol_country_code: 'BE',
      peppol_phone_number: '+32483123456',
      peppol_contact_email: 'hq@example.com',
      peppol_migration_key: 'key',
      peppol_webhook_endpoint: 'https://db/peppol/webhook',
      peppol_webhook_token: 'token',
      supported_identifiers: { a: 'A' },
    });
  });

  test('the connect token payload needs an identifier and existing records', () => {
    // peppol_registration.py:390-403
    const exists = (model: 'company' | 'partner', id: number) =>
      id > 0 && (model === 'company' ? id < 10 : id < 20);
    expect(
      decodeConnectTokenPayload(
        { peppol_identifier: '0208:1', company_id: 2, partner_id: 12 },
        exists,
      ),
    ).toEqual({ peppolIdentifier: '0208:1', companyId: 2, partnerId: 12 });
    expect(decodeConnectTokenPayload({ company_id: 2, partner_id: 12 }, exists)).toBeNull();
    expect(
      decodeConnectTokenPayload(
        { peppol_identifier: '0208:1', company_id: 20, partner_id: 12 },
        exists,
      ),
    ).toBeNull();
    expect(
      decodeConnectTokenPayload(
        { peppol_identifier: '0208:1', company_id: 2, partner_id: 30 },
        exists,
      ),
    ).toBeNull();
  });

  test('the registration notification per proxy state', () => {
    // peppol_registration.py:515-533
    expect(getRegistrationNotification('sender').message).toBe(
      'You can now send electronic invoices via Peppol.',
    );
    expect(getRegistrationNotification('smp_registration').message).toBe(
      'Your Peppol registration will be activated soon. You can already send invoices.',
    );
    expect(getRegistrationNotification('receiver').message).toBe(
      'You can now send and receive electronic invoices via Peppol',
    );
    expect(getRegistrationNotification('rejected')).toEqual({
      title: 'Registration rejected.',
      message:
        'Your registration has been rejected. Please contact the support for further assistance.',
    });
  });
});
