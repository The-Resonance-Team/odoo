import { describe, expect, test } from 'bun:test';

import {
  computeAccountPeppolContactEmail,
  computePeppolCanSend,
  computePeppolParentCompanyId,
  computePeppolParticipationRole,
  computePeppolPurchaseJournalId,
  computePeppolPurchaseJournalRequired,
  computePeppolUseParentCompany,
  getActivePeppolParentCompany,
  getPeppolEdiMode,
  getPeppolProxyType,
  getProxyIdentification,
  peppolIsFrenchCompany,
  peppolSupportedDocumentTypes,
  planPeppolPurchaseJournalInverse,
  resetPeppolConfigurationPlan,
} from '../index';

describe('res.company Peppol decisions', () => {
  test('a French company is detected by fiscal country or routing scheme', () => {
    // res_company.py:148-158
    expect(peppolIsFrenchCompany({ fiscalCountryCode: 'FR' })).toBe(true);
    expect(peppolIsFrenchCompany({ fiscalCountryCode: 'RE' })).toBe(true);
    expect(peppolIsFrenchCompany({ fiscalCountryCode: 'BE', routingScheme: '0225' })).toBe(true);
    expect(peppolIsFrenchCompany({ fiscalCountryCode: 'BE', routingScheme: '9957' })).toBe(true);
    expect(peppolIsFrenchCompany({ fiscalCountryCode: 'BE', routingScheme: '0208' })).toBe(false);
  });

  test('the parent company is the closest ancestor sharing the routing identifier', () => {
    // res_company.py:187-200
    const ancestors = [
      { id: 1, routingIdentifier: '0208:1' },
      { id: 2, routingIdentifier: '0208:2' },
      { id: 3, routingIdentifier: '0208:2' },
    ];
    expect(computePeppolParentCompanyId({ routingIdentifier: '0208:2', ancestors })).toBe(3);
    expect(computePeppolParentCompanyId({ routingIdentifier: '0208:1', ancestors })).toBe(1);
    expect(computePeppolParentCompanyId({ routingIdentifier: '0208:9', ancestors })).toBeNull();
    // No identifier: the closest parent that has one.
    expect(computePeppolParentCompanyId({ routingIdentifier: null, ancestors })).toBe(3);
    expect(computePeppolParentCompanyId({ routingIdentifier: null, ancestors: [] })).toBeNull();
  });

  test('the active parent is the closest ancestor that can send', () => {
    // res_company.py:71-83
    expect(
      getActivePeppolParentCompany([
        { id: 1, peppolCanSend: true },
        { id: 2, peppolCanSend: false },
      ]),
    ).toBe(1);
    expect(
      getActivePeppolParentCompany([
        { id: 1, peppolCanSend: false },
        { id: 2, peppolCanSend: true },
      ]),
    ).toBe(2);
    expect(getActivePeppolParentCompany([])).toBeNull();
  });

  test('the purchase journal is kept, else the first purchase journal when able to send', () => {
    // res_company.py:202-209
    expect(
      computePeppolPurchaseJournalId({
        currentJournalId: 7,
        canSend: true,
        purchaseJournalIds: [1],
      }),
    ).toBe(7);
    expect(
      computePeppolPurchaseJournalId({
        currentJournalId: null,
        canSend: true,
        purchaseJournalIds: [1, 2],
      }),
    ).toBe(1);
    expect(
      computePeppolPurchaseJournalId({
        currentJournalId: null,
        canSend: false,
        purchaseJournalIds: [1],
      }),
    ).toBeNull();
  });

  test('the inverse clears every Peppol purchase journal then sets the selected one', () => {
    // res_company.py:211-218
    expect(
      planPeppolPurchaseJournalInverse({
        selectedJournalId: 2,
        purchaseJournals: [
          { id: 1, isPeppolJournal: true },
          { id: 2, isPeppolJournal: false },
          { id: 3, isPeppolJournal: true },
        ],
      }),
    ).toEqual({ toReset: [1, 3], toSet: 2 });
  });

  test('the reset plan is soft or full', () => {
    // res_company.py:88-108
    expect(resetPeppolConfigurationPlan(true)).toEqual({
      proxyState: 'not_registered',
      migrationKey: null,
      recomputeContactEmail: false,
      recomputePhoneNumber: false,
    });
    const full = resetPeppolConfigurationPlan();
    expect(full.proxyState).toBe('not_registered');
    expect(full.routingIdentifier).toBeNull();
    expect(full.contactEmail).toBeNull();
    expect(full.recomputeContactEmail).toBe(true);
  });

  test('can send states', () => {
    // account_edi_proxy_user.py:173-174
    expect(computePeppolCanSend('sender')).toBe(true);
    expect(computePeppolCanSend('smp_registration')).toBe(true);
    expect(computePeppolCanSend('receiver')).toBe(true);
    expect(computePeppolCanSend('not_registered')).toBe(false);
    expect(computePeppolCanSend('rejected')).toBe(false);
  });

  test('the EDI mode precedence', () => {
    // res_company.py:286-292
    expect(getPeppolEdiMode({ routingScheme: 'odemo' })).toBe('demo');
    expect(getPeppolEdiMode({ temporaryEas: 'odemo', peppolUserEdiMode: 'test' })).toBe('demo');
    expect(
      getPeppolEdiMode({ routingScheme: '0208', peppolUserEdiMode: 'test', configParam: 'demo' }),
    ).toBe('test');
    expect(getPeppolEdiMode({ configParam: 'test' })).toBe('test');
    expect(getPeppolEdiMode({})).toBe('prod');
  });

  test('the proxy type defaults to peppol', () => {
    // res_company.py:348-353
    expect(getPeppolProxyType(null)).toBe('peppol');
    expect(getPeppolProxyType('pdp')).toBe('pdp');
  });

  test('the proxy identification requires a routing identifier', () => {
    // account_edi_proxy_user.py:251-258
    expect(getProxyIdentification(null)).toEqual({
      ok: false,
      message: "Please fill in the company's routing identification.",
    });
    expect(getProxyIdentification('0208:1')).toEqual({ ok: true, value: '0208:1' });
  });

  test('the supported document types are flattened and include the response type', () => {
    // res_company.py:256-284
    const supported = peppolSupportedDocumentTypes();
    expect(Object.keys(supported)).toContain(
      'urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2::ApplicationResponse##urn:fdc:peppol.eu:poacc:trns:invoice_response:3::2.1',
    );
    expect(Object.keys(supported)).toHaveLength(7);
    expect(
      supported[
        'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0::2.1'
      ],
    ).toBe('Peppol BIS Billing UBL Invoice V3');
  });

  test('participation role and journal requirement follow the proxy state', () => {
    // res_config_settings.py:57-65,108-110
    expect(computePeppolParticipationRole('sender')).toBe('sending_only');
    expect(computePeppolParticipationRole('smp_registration')).toBe('sending_and_receiving');
    expect(computePeppolParticipationRole('receiver')).toBe('sending_and_receiving');
    expect(computePeppolParticipationRole('rejected')).toBe(false);
    expect(computePeppolPurchaseJournalRequired('receiver')).toBe(true);
    expect(computePeppolPurchaseJournalRequired('sender')).toBe(false);
  });

  test('the parent connection is only offered to a sending branch with a sending parent', () => {
    // res_config_settings.py:44-55
    expect(
      computePeppolUseParentCompany({
        companyId: 2,
        parentCompanyId: 1,
        companyCanSend: true,
        parentCanSend: true,
      }),
    ).toBe(true);
    expect(
      computePeppolUseParentCompany({
        companyId: 2,
        parentCompanyId: 1,
        companyCanSend: true,
        parentCanSend: false,
      }),
    ).toBe(false);
    expect(
      computePeppolUseParentCompany({
        companyId: 2,
        parentCompanyId: null,
        companyCanSend: true,
        parentCanSend: true,
      }),
    ).toBe(false);
  });

  test('the contact email falls back on the company email', () => {
    // res_company.py:230-234
    expect(computeAccountPeppolContactEmail(null, 'hq@example.com')).toBe('hq@example.com');
    expect(computeAccountPeppolContactEmail('peppol@example.com', 'hq@example.com')).toBe(
      'peppol@example.com',
    );
    expect(computeAccountPeppolContactEmail(null, null)).toBeNull();
  });
});
