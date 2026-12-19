import { describe, expect, test } from 'bun:test';

import {
  cleanPeppolEndpoint,
  computeDisplayUseParentConnectionSelection,
  computeEdiUserId,
  computeParentCompanyId,
  computePeppolCanConnectDisplay,
  computePeppolEasEndpoint,
  computePeppolIdentifier,
  computeSelectedCompanyId,
  computeSmpRegistration,
  computeUseParentConnection,
  computeUseParentConnectionSelection,
  getPeppolEasSelection,
  isBranchWithSameAddress,
  shouldRedirectToPdp,
  validateCanConnect,
  validateMandatoryFields,
} from '../index';

describe('registration wizard values', () => {
  test('the EAS and endpoint come from the routing identifier or the preferred identifier', () => {
    // peppol_registration.py:112-124
    expect(
      computePeppolEasEndpoint({
        routingIdentifier: '0208:0239843188',
        routingScheme: '0208',
        routingEndpoint: '0239843188',
        preferredIdentifier: { scheme: '9925', value: 'BE1' },
        isFrenchCompany: false,
      }),
    ).toEqual({ eas: '0208', endpoint: '0239843188' });
    expect(
      computePeppolEasEndpoint({
        routingIdentifier: null,
        preferredIdentifier: { scheme: '9925', value: 'BE1' },
        isFrenchCompany: false,
      }),
    ).toEqual({ eas: '9925', endpoint: 'BE1' });
    // A French company always uses 0225; the endpoint is kept.
    expect(
      computePeppolEasEndpoint({
        routingIdentifier: '0208:0239843188',
        routingScheme: '0208',
        routingEndpoint: '0239843188',
        isFrenchCompany: true,
      }),
    ).toEqual({ eas: '0225', endpoint: '0239843188' });
  });

  test('the identifier needs both parts', () => {
    // peppol_registration.py:126-134
    expect(computePeppolIdentifier('0208', '123')).toBe('0208:123');
    expect(computePeppolIdentifier('0208', null)).toBe(false);
    expect(computePeppolIdentifier(null, '123')).toBe(false);
  });

  test('the endpoint keeps alphanumerics only', () => {
    // peppol_registration.py:138-142
    expect(cleanPeppolEndpoint('BE 0477-472-701')).toBe('BE0477472701');
    expect(cleanPeppolEndpoint(null)).toBeNull();
  });

  test('parent and selected company computes', () => {
    // peppol_registration.py:164-196
    expect(computeParentCompanyId(2, null)).toBe(2);
    expect(computeParentCompanyId(2, 1)).toBe(1);
    expect(computeDisplayUseParentConnectionSelection(2, 1)).toBe(true);
    expect(computeDisplayUseParentConnectionSelection(2, 2)).toBe(false);
    expect(computeUseParentConnectionSelection(true, true)).toBe('use_parent');
    expect(computeUseParentConnectionSelection(true, false)).toBe('use_self');
    expect(computeUseParentConnectionSelection(false, true)).toBe('use_self');
    expect(computeUseParentConnection(true, 'use_parent')).toBe(true);
    expect(computeUseParentConnection(false, 'use_parent')).toBe(false);
    expect(computeSelectedCompanyId(true, 1, 2)).toBe(1);
    expect(computeSelectedCompanyId(false, 1, 2)).toBe(2);
  });

  test('the EDI user is the first Peppol proxy user', () => {
    // peppol_registration.py:198-201
    expect(
      computeEdiUserId([
        { id: 3, proxyType: 'pdp' },
        { id: 4, proxyType: 'peppol' },
      ]),
    ).toBe(4);
    expect(computeEdiUserId([])).toBeNull();
  });

  test('SMP registration is needed when the company is not on Peppol', () => {
    // peppol_registration.py:255-266
    expect(computeSmpRegistration(false)).toBe(true);
    expect(computeSmpRegistration(true)).toBe(false);
  });

  test('the can-connect display flags', () => {
    // peppol_registration.py:268-278
    expect(computePeppolCanConnectDisplay({ auth_required: false })).toEqual({
      displayItsmeLogin: false,
      displayNoAuthButtons: true,
    });
    expect(
      computePeppolCanConnectDisplay({
        auth_required: true,
        available_auths: { itsme: { authorization_url: 'url' } },
      }),
    ).toEqual({ displayItsmeLogin: true, displayNoAuthButtons: false });
    expect(
      computePeppolCanConnectDisplay({ auth_required: true, available_auths: { generic: {} } }),
    ).toEqual({ displayItsmeLogin: true, displayNoAuthButtons: false });
  });

  test('the EAS selection hides deprecated schemes unless selected', () => {
    // peppol_registration.py:280-285
    expect(
      getPeppolEasSelection({
        selections: [
          ['0208', 'Belgian'],
          ['0088', 'Old'],
        ],
        deprecatedSchemes: new Set(['0088']),
        currentScheme: '0208',
      }),
    ).toEqual(['0208']);
  });
});

describe('registration validations', () => {
  const valid = {
    selectedCompanyFiscalCountryCode: 'BE',
    contactEmail: 'yourcompany@example.com',
    phoneNumber: '+32483123456',
    peppolEas: '0208',
    peppolEndpoint: '0239843188',
    branchWithSameAddress: false,
    companyProxyState: 'not_registered',
  };

  test('each mandatory field error in Odoo order', () => {
    // peppol_registration.py:296-308
    expect(validateMandatoryFields(valid)).toBeNull();
    expect(validateMandatoryFields({ ...valid, selectedCompanyFiscalCountryCode: null })).toBe(
      'Please select a country for your company.',
    );
    expect(validateMandatoryFields({ ...valid, contactEmail: null })).toBe(
      'Contact email and phone number are required.',
    );
    expect(validateMandatoryFields({ ...valid, contactEmail: 'bad' })).toBe(
      'Please make sure the Contact email is a valid email address.',
    );
    expect(validateMandatoryFields({ ...valid, peppolEas: null })).toBe(
      'Peppol Address should be provided.',
    );
    expect(validateMandatoryFields({ ...valid, branchWithSameAddress: true })).toBe(
      'Peppol ID should be different from main company.',
    );
    expect(validateMandatoryFields({ ...valid, companyProxyState: 'sender' })).toBe(
      'Cannot register a user with a Can send but not receive application',
    );
  });

  test('a branch with the parent routing identifier is rejected', () => {
    // peppol_registration.py:287-294
    expect(
      isBranchWithSameAddress({
        useParentConnection: false,
        companyId: 2,
        parentCompanyId: 1,
        peppolIdentifier: '0208:1',
        parentRoutingIdentifier: '0208:1',
      }),
    ).toBe(true);
    expect(
      isBranchWithSameAddress({
        useParentConnection: true,
        companyId: 2,
        parentCompanyId: 1,
        peppolIdentifier: '0208:1',
        parentRoutingIdentifier: '0208:1',
      }),
    ).toBe(false);
  });

  test('the connect response errors', () => {
    // peppol_registration.py:360-377
    expect(validateCanConnect(null)).toBe('Could not connect to Proxy Server.');
    expect(validateCanConnect({ identifier_invalid: { code: 'IDENTIFIER_NOT_ON_PEPPOL' } })).toBe(
      'Your identifier you entered is invalid for Peppol.',
    );
    expect(
      validateCanConnect({
        identifier_invalid: { code: 'IDENTIFIER_INCORRECT_FORMAT', example: '0208:123' },
      }),
    ).toBe('Your identifier does not have a valid format. Expected format: 0208:123.');
    expect(validateCanConnect({ identifier_invalid: { code: 'OTHER' } })).toBe(
      'Your identifier is invalid.',
    );
    expect(validateCanConnect({ db_invalid: true })).toBe(
      'The database you are trying to connect to is not suitable for Peppol.',
    );
    expect(validateCanConnect({ auth_required: true })).toBe(
      'You need to authenticate to continue.',
    );
    expect(validateCanConnect({ available_auths: {} }, 'itsme')).toBe(
      'Selected authentication method is not available.',
    );
    expect(
      validateCanConnect({ auth_required: true, available_auths: { itsme: {} } }, 'itsme'),
    ).toBeNull();
  });

  test('the French EAS redirects to the PDP module', () => {
    // peppol_registration.py:310-319
    expect(shouldRedirectToPdp('0225')).toBe(true);
    expect(shouldRedirectToPdp('0208')).toBe(false);
  });
});
