// Public entry point: pure ports of Odoo 20 auth_passkey_portal behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// portal interactions' DOM, dialog, ORM and WebAuthn wiring stay with the
// caller; docs/diff/auth_passkey_portal.md maps every member to ported, gap
// or out of scope.

export type {
  PasskeyCountCheck,
  PasskeyDeletePlan,
  PasskeyEntry,
  PasskeyEntryBinding,
  PasskeyEntryHandler,
  PasskeyEntrySource,
  PasskeyRenameDialog,
  PasskeyRenamePlan,
} from './lib/passkey-portal';
export {
  PASSKEY_ENTRY_BINDINGS,
  PASSKEY_ENTRY_PARTS,
  PASSKEY_ENTRY_SELECTOR,
  checkPasskeyCount,
  passkeyRenameDialog,
  planPasskeyDelete,
  planPasskeyRename,
  readPasskeyEntry,
} from './lib/passkey-portal';

export type {
  PasskeyAction,
  PasskeyCreateActionPlan,
  PasskeyCreateBinding,
  PasskeyCreateDialog,
  PasskeyCreateHandler,
  PasskeyCreateStartPlan,
  PasskeyMakeKeyPlan,
} from './lib/passkey-create';
export {
  PASSKEY_CREATE_BINDINGS,
  PASSKEY_CREATE_DIALOG,
  PASSKEY_CREATE_SELECTOR,
  planPasskeyCreateAction,
  planPasskeyCreateStart,
  planPasskeyMakeKey,
  registrationOptions,
} from './lib/passkey-create';

export { isPasskeyNameValid } from './lib/passkey-name';
