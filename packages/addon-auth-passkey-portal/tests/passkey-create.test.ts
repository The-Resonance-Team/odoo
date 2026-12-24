import { describe, expect, test } from 'bun:test';

import {
  PASSKEY_CREATE_BINDINGS,
  PASSKEY_CREATE_DIALOG,
  PASSKEY_CREATE_SELECTOR,
  planPasskeyCreateAction,
  planPasskeyCreateStart,
  planPasskeyMakeKey,
  registrationOptions,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_passkey_portal
//   static/src/js/passkeys_portal_create.js

describe('PortalPasskeyCreate wiring', () => {
  test('mounts on the add button and binds a root click', () => {
    expect(PASSKEY_CREATE_SELECTOR).toBe('#portal_passkey_add');
    expect(PASSKEY_CREATE_BINDINGS).toEqual([
      { selector: '_root', event: 't-on-click', handler: 'startRegistrationFlow' },
    ]);
  });
});

describe('planPasskeyCreateAction', () => {
  test('asks res.users for this user registration behind the identity check', () => {
    expect(planPasskeyCreateAction(7)).toEqual({
      model: 'res.users',
      method: 'action_create_passkey',
      args: [7],
      identityCheck: true,
    });
  });
});

describe('registrationOptions', () => {
  const options = { challenge: 'abc', rp: { id: 'localhost', name: 'Odoo' } };

  test('reads context.registration from the server action', () => {
    expect(registrationOptions({ context: { registration: options } })).toEqual(options);
  });

  test('is null without an action, context or registration', () => {
    expect(registrationOptions(null)).toBeNull();
    expect(registrationOptions(undefined)).toBeNull();
    expect(registrationOptions({})).toBeNull();
    expect(registrationOptions({ context: {} })).toBeNull();
  });

  test('keeps a falsy registration value', () => {
    expect(registrationOptions({ context: { registration: 0 } })).toBe(0);
  });
});

describe('PASSKEY_CREATE_DIALOG', () => {
  test('is the Create Passkey input dialog', () => {
    expect(PASSKEY_CREATE_DIALOG).toEqual({
      title: 'Create Passkey',
      template: 'auth_passkey_portal.create',
      confirmLabel: 'Create',
    });
  });
});

describe('planPasskeyCreateStart', () => {
  const options = { challenge: 'abc' };

  test('a non-empty name starts registration and creates the named key', () => {
    expect(planPasskeyCreateStart(options, 'my key')).toEqual({
      startRegistration: { options },
      create: { model: 'auth.passkey.key.create', values: [{ name: 'my key' }] },
    });
  });

  test('an empty name does nothing', () => {
    expect(planPasskeyCreateStart(options, '')).toBeNull();
  });

  test('Odoo only checks length, so whitespace is accepted', () => {
    expect(planPasskeyCreateStart(options, ' ')).toEqual({
      startRegistration: { options },
      create: { model: 'auth.passkey.key.create', values: [{ name: ' ' }] },
    });
  });
});

describe('planPasskeyMakeKey', () => {
  test('makes the key from the created id and the registration, then reloads', () => {
    const registration = { id: 'credential', response: { attestationObject: 'abc' } };
    expect(planPasskeyMakeKey(5, registration)).toEqual({
      makeKey: {
        model: 'auth.passkey.key.create',
        method: 'make_key',
        args: [5, registration],
        identityCheck: true,
      },
      reload: true,
    });
  });

  test('does not guard a failed startRegistration (Odoo passes undefined)', () => {
    const plan = planPasskeyMakeKey(5, undefined);
    expect(plan.makeKey.args).toHaveLength(2);
    expect(plan.makeKey.args[0]).toBe(5);
    expect(plan.makeKey.args[1]).toBeUndefined();
    expect(plan.reload).toBe(true);
  });
});
