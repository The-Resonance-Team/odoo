import { isPasskeyNameValid } from './passkey-name';

/**
 * Pure port of Odoo 20
 * `auth_passkey_portal/static/src/js/passkeys_portal.js`. The `Interaction`
 * subclass, DOM lookups, dialog service, ORM calls and page reload stay with
 * the caller.
 */

/** Selector the entry interaction is mounted on (`static selector`). */
export const PASSKEY_ENTRY_SELECTOR = '.o_passkey_portal_entry';

/** Selectors read inside one portal passkey row. */
export const PASSKEY_ENTRY_PARTS = {
  name: '.o_passkey_name',
  rename: '.o_passkey_portal_rename',
  delete: '.o_passkey_portal_delete',
  dropdown: '.o_passkey_dropdown',
} as const;

export type PasskeyEntryHandler = 'rename' | 'delete';

export interface PasskeyEntryBinding {
  readonly selector: string;
  readonly event: 't-on-click';
  readonly handler: PasskeyEntryHandler;
}

/** `dynamicContent` of the entry interaction, in source order. */
export const PASSKEY_ENTRY_BINDINGS: readonly PasskeyEntryBinding[] = [
  { selector: PASSKEY_ENTRY_PARTS.rename, event: 't-on-click', handler: 'rename' },
  { selector: PASSKEY_ENTRY_PARTS.delete, event: 't-on-click', handler: 'delete' },
];

export interface PasskeyEntrySource {
  /** Raw `id` attribute of the row. */
  readonly id: string;
  /** `innerText` of the row's name cell. */
  readonly name: string;
}

export interface PasskeyEntry {
  readonly id: number;
  readonly name: string;
}

/**
 * `setup()`: the id is `parseInt` of the row's id attribute and the name is the
 * name cell's text. The unused `.o_passkey_dropdown` lookup is not behavior.
 */
export function readPasskeyEntry(source: PasskeyEntrySource): PasskeyEntry {
  return { id: Number.parseInt(source.id), name: source.name };
}

export interface PasskeyRenameDialog {
  readonly title: string;
  readonly template: string;
  readonly templateValues: { readonly oldname: string };
  readonly confirmLabel: string;
}

/** `onRename` dialog, with the row name passed to the rename template. */
export function passkeyRenameDialog(name: string): PasskeyRenameDialog {
  return {
    title: 'Passkeys',
    template: 'auth_passkey_portal.rename',
    templateValues: { oldname: name },
    confirmLabel: 'Rename',
  };
}

export interface PasskeyRenamePlan {
  readonly model: 'auth.passkey.key';
  readonly ids: readonly [number];
  readonly values: { readonly name: string };
  readonly reload: true;
}

/**
 * `onRename` confirm: a non-empty name writes the row and reloads; an empty
 * name does nothing. Odoo checks `name.length > 0`, so whitespace is accepted.
 */
export function planPasskeyRename(entry: PasskeyEntry, name: string): PasskeyRenamePlan | null {
  if (!isPasskeyNameValid(name)) {
    return null;
  }
  return {
    model: 'auth.passkey.key',
    ids: [entry.id],
    values: { name },
    reload: true,
  };
}

export interface PasskeyDeletePlan {
  readonly model: 'auth.passkey.key';
  readonly method: 'action_delete_passkey';
  readonly args: readonly [number];
  readonly identityCheck: true;
  readonly reload: true;
}

/**
 * `onDelete`: the call runs behind the identity check and the page reloads
 * only after it resolves.
 */
export function planPasskeyDelete(entry: PasskeyEntry): PasskeyDeletePlan {
  return {
    model: 'auth.passkey.key',
    method: 'action_delete_passkey',
    args: [entry.id],
    identityCheck: true,
    reload: true,
  };
}

export interface PasskeyCountCheck {
  readonly ok: boolean;
  readonly message: string | null;
}

/**
 * The tours' row-count expectation: `amount != expected` throws
 * `Error("Amount of Passkeys must be <expected>")`. The port returns the
 * message instead of throwing.
 */
export function checkPasskeyCount(actual: number, expected: number): PasskeyCountCheck {
  if (actual === expected) {
    return { ok: true, message: null };
  }
  return { ok: false, message: `Amount of Passkeys must be ${expected}` };
}
