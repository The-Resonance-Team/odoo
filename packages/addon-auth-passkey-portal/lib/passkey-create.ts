import { isPasskeyNameValid } from './passkey-name';

/**
 * Pure port of Odoo 20
 * `auth_passkey_portal/static/src/js/passkeys_portal_create.js`. The
 * `Interaction` subclass, dialog service, ORM calls, WebAuthn call and page
 * reload stay with the caller.
 */

/** Selector the create interaction is mounted on (`static selector`). */
export const PASSKEY_CREATE_SELECTOR = '#portal_passkey_add';

export type PasskeyCreateHandler = 'startRegistrationFlow';

export interface PasskeyCreateBinding {
  readonly selector: '_root';
  readonly event: 't-on-click';
  readonly handler: PasskeyCreateHandler;
}

/** `dynamicContent` of the create interaction. */
export const PASSKEY_CREATE_BINDINGS: readonly PasskeyCreateBinding[] = [
  { selector: '_root', event: 't-on-click', handler: 'startRegistrationFlow' },
];

export interface PasskeyCreateActionPlan {
  readonly model: 'res.users';
  readonly method: 'action_create_passkey';
  readonly args: readonly [number];
  readonly identityCheck: true;
}

/**
 * `startRegistrationFlow` first asks `res.users.action_create_passkey` for this
 * user's registration options; the response goes through the identity check
 * before the dialog opens.
 */
export function planPasskeyCreateAction(userId: number): PasskeyCreateActionPlan {
  return {
    model: 'res.users',
    method: 'action_create_passkey',
    args: [userId],
    identityCheck: true,
  };
}

export interface PasskeyAction<Registration = unknown> {
  readonly context?: { readonly registration?: Registration };
}

/**
 * `create_action.context.registration`: the server options handed to
 * `startRegistration`. Odoo assumes the action and its context exist; the port
 * returns null when either is missing.
 */
export function registrationOptions<Registration>(
  action: PasskeyAction<Registration> | null | undefined,
): Registration | null {
  return action?.context?.registration ?? null;
}

export interface PasskeyCreateDialog {
  readonly title: string;
  readonly template: string;
  readonly confirmLabel: string;
}

/** The input confirmation dialog; the template and labels are English msgids. */
export const PASSKEY_CREATE_DIALOG: PasskeyCreateDialog = {
  title: 'Create Passkey',
  template: 'auth_passkey_portal.create',
  confirmLabel: 'Create',
};

export interface PasskeyCreateStartPlan<Options> {
  readonly startRegistration: { readonly options: Options };
  readonly create: {
    readonly model: 'auth.passkey.key.create';
    readonly values: readonly [{ readonly name: string }];
  };
}

/**
 * The dialog confirm handler up to the server create: a non-empty name starts
 * the WebAuthn registration and creates the named key; an empty name does
 * nothing. `startRegistration` and its swallowed error stay with the caller.
 */
export function planPasskeyCreateStart<Options>(
  serverOptions: Options,
  name: string,
): PasskeyCreateStartPlan<Options> | null {
  if (!isPasskeyNameValid(name)) {
    return null;
  }
  return {
    startRegistration: { options: serverOptions },
    create: { model: 'auth.passkey.key.create', values: [{ name }] },
  };
}

export interface PasskeyMakeKeyPlan<Registration> {
  readonly makeKey: {
    readonly model: 'auth.passkey.key.create';
    readonly method: 'make_key';
    readonly args: readonly [number, Registration];
    readonly identityCheck: true;
  };
  readonly reload: true;
}

/**
 * `createPasskey` after the create: `make_key` receives the new key id and the
 * registration result behind the identity check, then the page reloads. Odoo
 * passes whatever `startRegistration` resolved, including undefined after a
 * logged failure; the port takes it as the generic value.
 */
export function planPasskeyMakeKey<Registration>(
  createdKeyId: number,
  registration: Registration,
): PasskeyMakeKeyPlan<Registration> {
  return {
    makeKey: {
      model: 'auth.passkey.key.create',
      method: 'make_key',
      args: [createdKeyId, registration],
      identityCheck: true,
    },
    reload: true,
  };
}
