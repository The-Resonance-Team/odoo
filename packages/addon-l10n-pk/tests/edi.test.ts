import { describe, expect, test } from 'bun:test';

import {
  PK_ACCOUNT_CONFIG_ACTION_XMLID,
  PK_EDI_ACTIVATE_ACTION_XMLID,
  PK_EDI_MODULE,
  PK_IAP_ENDPOINT,
  pkEdiActivationAction,
  pkIapEndpointHostname,
  pkIapRefreshError,
  pkOnboardingDecision,
  type PkOnboardingInput,
} from '../index';

const input = (overrides: Partial<PkOnboardingInput> = {}): PkOnboardingInput => ({
  countryCode: 'PK',
  ediModuleExists: true,
  ediModuleState: 'uninstalled',
  activateActionAvailable: true,
  ...overrides,
});

describe('e-invoicing onboarding decision (account_journal.py:7-26)', () => {
  test('pins the constants', () => {
    expect(PK_EDI_MODULE).toBe('l10n_pk_edi');
    expect(PK_EDI_ACTIVATE_ACTION_XMLID).toBe('l10n_pk.action_l10n_pk_edi_activate');
    expect(PK_ACCOUNT_CONFIG_ACTION_XMLID).toBe('account.action_account_config');
    expect(PK_IAP_ENDPOINT).toBe('https://iap-services.odoo.com');
  });

  test('falls back to super for a non-PK journal or a missing module record', () => {
    // :11-12.
    expect(pkOnboardingDecision(input({ countryCode: 'BE' }))).toEqual({ kind: 'super' });
    expect(pkOnboardingDecision(input({ countryCode: null }))).toEqual({ kind: 'super' });
    expect(pkOnboardingDecision(input({ ediModuleExists: false }))).toEqual({ kind: 'super' });
  });

  test('offers activation while the module is not installed', () => {
    // :13-22.
    for (const state of ['uninstalled', 'to install', 'to upgrade']) {
      expect(pkOnboardingDecision(input({ ediModuleState: state }))).toEqual({
        kind: 'activate',
        title: 'Activate E-Invoicing',
      });
    }
  });

  test('falls back to super when the activation action is missing', () => {
    // :16-18: the xmlid may be missing when code is newer than l10n_pk.
    expect(pkOnboardingDecision(input({ activateActionAvailable: false }))).toEqual({
      kind: 'super',
    });
  });

  test('offers the settings once installed', () => {
    // :23-26.
    expect(pkOnboardingDecision(input({ ediModuleState: 'installed' }))).toEqual({
      kind: 'settings',
      title: 'E-Invoicing Settings',
      actionXmlid: 'account.action_account_config',
    });
  });
});

describe('e-invoicing activation action (res_company.py:30-41)', () => {
  test('builds the client reload carrying the settings action id', () => {
    expect(pkEdiActivationAction(42)).toEqual({
      type: 'ir.actions.client',
      tag: 'reload',
      params: { action_id: 42 },
    });
  });
});

describe('IAP endpoint helpers (res_company.py:22-28, res_config_settings.py:10-16)', () => {
  test('extracts the hostname the IP resolution would use', () => {
    expect(pkIapEndpointHostname('https://iap-services.odoo.com')).toBe('iap-services.odoo.com');
    expect(pkIapEndpointHostname('https://iap-services.odoo.com/path?q=1')).toBe(
      'iap-services.odoo.com',
    );
    expect(pkIapEndpointHostname('')).toBeNull();
    expect(pkIapEndpointHostname('not a url')).toBeNull();
  });

  test('reports the unresolved-IP user error only when no IP was found', () => {
    expect(pkIapRefreshError('203.0.113.7')).toBeNull();
    expect(pkIapRefreshError('')).toBe(
      'Could not resolve the address of the Odoo IAP service. Please try again later.',
    );
    expect(pkIapRefreshError(null)).toBe(
      'Could not resolve the address of the Odoo IAP service. Please try again later.',
    );
  });
});
