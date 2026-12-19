import { describe, expect, test } from 'bun:test';

import {
  PEPPOL_JOURNAL_TYPE_ERROR,
  checkPeppolJournalTypeChange,
  computeAvailablePeppolEdiFormats,
  computeAvailablePeppolSendingMethods,
  computeShowFetchInEInvoicesButton,
  computeShowRefreshOutEInvoicesStatusButton,
  filterRoutingSchemesForEdiMode,
  getOnboardingActionData,
  selectPartnersForPeppolStateUpdate,
} from '../index';

const METHODS = [
  ['email', 'by Email'],
  ['peppol', 'by Peppol'],
] as const;
const FORMATS = [
  ['ubl_bis3', 'BIS3'],
  ['facturx', 'Factur-X'],
] as const;

describe('res.partner Peppol selections', () => {
  test('the Peppol sending method is hidden outside Peppol countries', () => {
    // res_partner.py:55-61; test_peppol_messages.py test_available_peppol_sending_methods
    expect(computeAvailablePeppolSendingMethods(METHODS, 'BE')).toEqual(['email', 'peppol']);
    expect(computeAvailablePeppolSendingMethods(METHODS, 'US')).toEqual(['email']);
    expect(computeAvailablePeppolSendingMethods(METHODS, null)).toEqual(['email']);
  });

  test('the available formats depend on the sending method', () => {
    // res_partner.py:63-69; test_peppol_messages.py test_available_peppol_edi_formats
    expect(
      computeAvailablePeppolEdiFormats({
        sendingMethod: 'peppol',
        peppolFormats: ['ubl_bis3'],
        allFormats: FORMATS.map(([code]) => code),
      }),
    ).toEqual(['ubl_bis3']);
    expect(
      computeAvailablePeppolEdiFormats({
        sendingMethod: 'email',
        peppolFormats: ['ubl_bis3'],
        allFormats: FORMATS.map(([code]) => code),
      }),
    ).toEqual(['ubl_bis3', 'facturx']);
  });

  test('the demo EAS is only offered in demo mode', () => {
    // res_partner.py:71-78; test_peppol_messages.py test_compute_available_routing_schemes
    expect(filterRoutingSchemesForEdiMode(['0208', 'odemo'], 'prod')).toEqual(['0208']);
    expect(filterRoutingSchemesForEdiMode(['0208', 'odemo'], 'demo')).toEqual(['0208', 'odemo']);
  });

  test('the partners updated for Peppol state', () => {
    // res_partner.py:197-223
    const partners = [
      { id: 1, routingScheme: '0208', routingEndpoint: '1', isUblFormat: true, countryCode: 'BE' },
      { id: 2, routingScheme: '0208', routingEndpoint: '2', isUblFormat: false, countryCode: 'BE' },
      { id: 3, routingScheme: '0208', routingEndpoint: '3', isUblFormat: true, countryCode: 'US' },
    ];
    expect(selectPartnersForPeppolStateUpdate({ partners }).map((partner) => partner.id)).toEqual([
      1,
    ]);
    expect(
      selectPartnersForPeppolStateUpdate({ vals: { routing_endpoint: 'x' }, partners }).map(
        (partner) => partner.id,
      ),
    ).toEqual([1, 2]);
    expect(selectPartnersForPeppolStateUpdate({ vals: { name: 'x' }, partners })).toEqual([]);
  });
});

describe('account.journal Peppol decisions', () => {
  test('a Peppol journal cannot change away from purchase', () => {
    // account_journal.py:13-19; test_account_journal.py
    expect(checkPeppolJournalTypeChange(true, 'sale')).toBe(PEPPOL_JOURNAL_TYPE_ERROR);
    expect(checkPeppolJournalTypeChange(true, 'purchase')).toBeNull();
    expect(checkPeppolJournalTypeChange(false, 'sale')).toBeNull();
  });

  test('the refresh button shows for sending states on sale or self-billing purchase journals', () => {
    // account_journal.py:21-36
    const states = ['sender', 'smp_registration', 'receiver'];
    expect(
      computeShowRefreshOutEInvoicesStatusButton({ type: 'sale', proxyState: 'sender' }, states),
    ).toBe(true);
    expect(
      computeShowRefreshOutEInvoicesStatusButton(
        { type: 'purchase', isSelfBilling: true, proxyState: 'receiver' },
        states,
      ),
    ).toBe(true);
    expect(
      computeShowRefreshOutEInvoicesStatusButton(
        { type: 'purchase', isSelfBilling: false, proxyState: 'receiver' },
        states,
      ),
    ).toBe(false);
    expect(
      computeShowRefreshOutEInvoicesStatusButton(
        { type: 'sale', proxyState: 'not_registered' },
        states,
      ),
    ).toBe(false);
  });

  test('the fetch button shows for the Peppol purchase journal of a receiver', () => {
    // account_journal.py:38-47
    expect(
      computeShowFetchInEInvoicesButton({
        type: 'purchase',
        isPeppolJournal: true,
        proxyState: 'receiver',
      }),
    ).toBe(true);
    expect(
      computeShowFetchInEInvoicesButton({
        type: 'purchase',
        isPeppolJournal: true,
        proxyState: 'receiver',
        isSelfBilling: true,
      }),
    ).toBe(false);
    expect(
      computeShowFetchInEInvoicesButton({
        type: 'sale',
        isPeppolJournal: true,
        proxyState: 'receiver',
      }),
    ).toBe(false);
    expect(
      computeShowFetchInEInvoicesButton({
        type: 'purchase',
        isPeppolJournal: false,
        proxyState: 'receiver',
      }),
    ).toBe(false);
  });

  test('the onboarding action depends on the country and the proxy state', () => {
    // account_journal.py:70-84
    const countries = ['BE', 'FR'];
    expect(
      getOnboardingActionData({
        countryCode: 'US',
        proxyState: 'sender',
        peppolDefaultCountries: countries,
      }),
    ).toBeNull();
    expect(
      getOnboardingActionData({
        countryCode: 'BE',
        proxyState: 'not_registered',
        peppolDefaultCountries: countries,
      }),
    ).toEqual({
      title: 'Activate Peppol',
      action: 'peppol-form',
    });
    expect(
      getOnboardingActionData({
        countryCode: 'BE',
        proxyState: 'sender',
        peppolDefaultCountries: countries,
      }),
    ).toEqual({
      title: 'Peppol Settings',
      action: 'account-config',
    });
  });
});
