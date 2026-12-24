import { describe, expect, test } from 'bun:test';

import {
  PASSKEY_ENTRY_BINDINGS,
  PASSKEY_ENTRY_PARTS,
  PASSKEY_ENTRY_SELECTOR,
  checkPasskeyCount,
  isPasskeyNameValid,
  passkeyRenameDialog,
  planPasskeyDelete,
  planPasskeyRename,
  readPasskeyEntry,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_passkey_portal (commit 67611077d3ee).
//   static/src/js/passkeys_portal.js
//   static/tests/tours/test_passkey_portal.js

describe('PortalPasskey wiring', () => {
  test('mounts on the passkey row and binds rename and delete clicks', () => {
    expect(PASSKEY_ENTRY_SELECTOR).toBe('.o_passkey_portal_entry');
    expect(PASSKEY_ENTRY_PARTS).toEqual({
      name: '.o_passkey_name',
      rename: '.o_passkey_portal_rename',
      delete: '.o_passkey_portal_delete',
      dropdown: '.o_passkey_dropdown',
    });
    expect(PASSKEY_ENTRY_BINDINGS).toEqual([
      { selector: '.o_passkey_portal_rename', event: 't-on-click', handler: 'rename' },
      { selector: '.o_passkey_portal_delete', event: 't-on-click', handler: 'delete' },
    ]);
  });
});

describe('readPasskeyEntry', () => {
  test('parses the row id and keeps the name text', () => {
    expect(readPasskeyEntry({ id: '42', name: 'YubiKey' })).toEqual({ id: 42, name: 'YubiKey' });
  });

  test('keeps parseInt semantics: a numeric prefix parses, other text is NaN', () => {
    expect(readPasskeyEntry({ id: '7abc', name: '' }).id).toBe(7);
    expect(Number.isNaN(readPasskeyEntry({ id: 'abc', name: 'x' }).id)).toBe(true);
    expect(Number.isNaN(readPasskeyEntry({ id: '', name: 'x' }).id)).toBe(true);
  });
});

describe('passkeyRenameDialog', () => {
  test('is the Passkeys dialog with the row name as oldname', () => {
    expect(passkeyRenameDialog('old key')).toEqual({
      title: 'Passkeys',
      template: 'auth_passkey_portal.rename',
      templateValues: { oldname: 'old key' },
      confirmLabel: 'Rename',
    });
  });
});

describe('planPasskeyRename', () => {
  const entry = { id: 3, name: 'old' };

  test('a non-empty name writes the row and reloads', () => {
    expect(planPasskeyRename(entry, 'new')).toEqual({
      model: 'auth.passkey.key',
      ids: [3],
      values: { name: 'new' },
      reload: true,
    });
  });

  test('an empty name does nothing', () => {
    expect(planPasskeyRename(entry, '')).toBeNull();
  });

  test('Odoo only checks length, so whitespace is accepted', () => {
    expect(planPasskeyRename(entry, ' ')).toEqual({
      model: 'auth.passkey.key',
      ids: [3],
      values: { name: ' ' },
      reload: true,
    });
  });
});

describe('planPasskeyDelete', () => {
  test('calls action_delete_passkey behind the identity check and reloads', () => {
    expect(planPasskeyDelete({ id: 9, name: 'key' })).toEqual({
      model: 'auth.passkey.key',
      method: 'action_delete_passkey',
      args: [9],
      identityCheck: true,
      reload: true,
    });
  });
});

describe('isPasskeyNameValid', () => {
  test('accepts any non-empty string, including whitespace', () => {
    expect(isPasskeyNameValid('key')).toBe(true);
    expect(isPasskeyNameValid(' ')).toBe(true);
    expect(isPasskeyNameValid('')).toBe(false);
  });
});

describe('checkPasskeyCount', () => {
  test('a matching count passes', () => {
    expect(checkPasskeyCount(0, 0)).toEqual({ ok: true, message: null });
  });

  test('a mismatch carries the tour error message', () => {
    expect(checkPasskeyCount(1, 0)).toEqual({ ok: false, message: 'Amount of Passkeys must be 0' });
  });

  test('covers the counts the three tours assert', () => {
    // create: 0 before, 1 after; rename: 1 before; delete: 1 before, 0 after.
    expect(checkPasskeyCount(0, 0).ok).toBe(true);
    expect(checkPasskeyCount(1, 1).ok).toBe(true);
    expect(checkPasskeyCount(0, 1)).toEqual({ ok: false, message: 'Amount of Passkeys must be 1' });
    expect(checkPasskeyCount(1, 0)).toEqual({ ok: false, message: 'Amount of Passkeys must be 0' });
  });
});
