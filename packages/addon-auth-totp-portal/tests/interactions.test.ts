import { describe, expect, test } from 'bun:test';

import {
  INTERACTION_REGISTRY_CATEGORY,
  TOTP_CONFIRMATION_DIALOG_DEFAULTS,
  TOTP_CONFIRMATION_DIALOG_SELECTORS,
  TOTP_PORTAL_INTERACTIONS,
  planRevokeAllTrustedDevices,
  planRevokeTrustedDevice,
  planTotpDisable,
  planTotpEnable,
  planTotpEnableWizard,
  planTotpWizardRead,
  shouldReloadAfterEnableWizard,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/auth_totp_portal/static/src/interactions/*.js and
// static/src/components/totp_confirmation_dialog.js.

describe('TOTP_PORTAL_INTERACTIONS', () => {
  test('each interaction keeps its selector and registry key', () => {
    expect(INTERACTION_REGISTRY_CATEGORY).toBe('public.interactions');
    expect(TOTP_PORTAL_INTERACTIONS).toEqual({
      totpEnable: {
        selector: '#auth_totp_portal_enable',
        registryKey: 'auth_totp_portal.totp_enable',
      },
      totpDisable: {
        selector: '#auth_totp_portal_disable',
        registryKey: 'auth_totp_portal.totp_disable',
      },
      revokeAllTrustedDevices: {
        selector: '#auth_totp_portal_revoke_all_devices',
        registryKey: 'auth_totp_portal.revoke_all_trusted_devices',
      },
      revokeTrustedDevice: {
        selector: "#totp_wizard_view + * [data-icon='delete'].text-danger",
        registryKey: 'auth_totp_portal.revoke_trusted_device',
      },
    });
  });
});

describe('RPC plans', () => {
  test('the enable flow opens the wizard, reads it and enables with the code', () => {
    expect(planTotpEnableWizard(7)).toEqual({
      model: 'res.users',
      method: 'action_totp_enable_wizard',
      args: [7],
    });
    expect(planTotpWizardRead('auth_totp.wizard', 3)).toEqual({
      model: 'auth_totp.wizard',
      method: 'read',
      args: [[3], []],
    });
    expect(planTotpEnable('auth_totp.wizard', 3, '123456')).toEqual({
      model: 'auth_totp.wizard',
      method: 'enable',
      args: [3],
      context: { code: '123456' },
    });
  });

  test('disable and revoke-all call res.users with the user id', () => {
    expect(planTotpDisable(7)).toEqual({
      model: 'res.users',
      method: 'action_totp_disable',
      args: [7],
    });
    expect(planRevokeAllTrustedDevices(7)).toEqual({
      model: 'res.users',
      method: 'revoke_all_devices',
      args: [7],
    });
  });

  test('revoking one device parses the element id like parseInt', () => {
    expect(planRevokeTrustedDevice('42')).toEqual({
      model: 'auth_totp.device',
      method: 'remove',
      args: [42],
    });
    expect(planRevokeTrustedDevice('0x10').args).toEqual([16]);
    expect(String(planRevokeTrustedDevice('not-a-number').args[0])).toBe('NaN');
  });
});

describe('shouldReloadAfterEnableWizard', () => {
  test('an empty wizard action reloads the page', () => {
    for (const empty of [undefined, null, false, 0, '']) {
      expect(shouldReloadAfterEnableWizard(empty)).toBe(true);
    }
  });

  test('a wizard action opens the dialog instead', () => {
    expect(shouldReloadAfterEnableWizard({ res_model: 'auth_totp.wizard', res_id: 3 })).toBe(false);
  });
});

describe('dialog constants', () => {
  test('the selectors and defaults match the component', () => {
    expect(TOTP_CONFIRMATION_DIALOG_SELECTORS).toEqual({
      secret: "span[name='secret']",
      clipboardButtonWide: '.d-none.d-md-block .o_clipboard_button',
      clipboardButtonNarrow: '.d-block.d-md-none .o_clipboard_button',
    });
    expect(TOTP_CONFIRMATION_DIALOG_DEFAULTS).toEqual({
      tooltipPosition: 'bottom',
      copiedLabel: 'Copied!',
      tooltipCloseDelayMs: 800,
      confirmLabel: 'Activate',
      size: 'md',
    });
  });
});
