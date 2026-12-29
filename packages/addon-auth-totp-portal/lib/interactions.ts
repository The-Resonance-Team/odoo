// Pure ports of the interaction wiring.
// Source: odoo-old/addons/auth_totp_portal/static/src/interactions/
//   totp_enable.js                :121, :128, :141, :164-167
//   totp_disable.js               :8, :15
//   revoke_all_trusted_devices.js :8, :15
//   revoke_trusted_device.js      :7, :14
// The Interaction classes, the registry, the orm/dialog services and the page
// reload stay with the caller; this module keeps the selectors, registry keys
// and RPC request plans.

/** Registry category every interaction of this addon is added to. */
export const INTERACTION_REGISTRY_CATEGORY = 'public.interactions';

export interface PortalInteraction {
  /** `static selector` of the interaction class. */
  selector: string;
  /** Key registered in `public.interactions`. */
  registryKey: string;
}

/** Selector and registry key per interaction (one per source file). */
export const TOTP_PORTAL_INTERACTIONS = {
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
} as const satisfies Record<string, PortalInteraction>;

/** One `orm.call` request an interaction makes. */
export interface OdooRpcCall {
  model: string;
  method: string;
  args: readonly unknown[];
  context?: Readonly<Record<string, unknown>>;
}

/** totp_enable.js:128: open (or refuse) the TOTP wizard for the user. */
export function planTotpEnableWizard(userId: number): OdooRpcCall {
  return { model: 'res.users', method: 'action_totp_enable_wizard', args: [userId] };
}

/** totp_enable.js:141: read the wizard record the action returned. */
export function planTotpWizardRead(model: string, wizardId: number): OdooRpcCall {
  return { model, method: 'read', args: [[wizardId], []] };
}

/** totp_enable.js:164-167: enable with the 6-digit code in the context. */
export function planTotpEnable(model: string, recordId: number, code: string): OdooRpcCall {
  return { model, method: 'enable', args: [recordId], context: { code } };
}

/** totp_disable.js:15: disable TOTP for the user. */
export function planTotpDisable(userId: number): OdooRpcCall {
  return { model: 'res.users', method: 'action_totp_disable', args: [userId] };
}

/** revoke_all_trusted_devices.js:15: revoke every trusted device of the user. */
export function planRevokeAllTrustedDevices(userId: number): OdooRpcCall {
  return { model: 'res.users', method: 'revoke_all_devices', args: [userId] };
}

/**
 * revoke_trusted_device.js:14: the element id is the device id. `parseInt` has
 * no radix in the source, so '0x10' is 16 and a non-numeric id is NaN.
 */
export function planRevokeTrustedDevice(elementId: string): OdooRpcCall {
  return { model: 'auth_totp.device', method: 'remove', args: [Number.parseInt(elementId)] };
}

/**
 * totp_enable.js:133-137: without a wizard action TOTP is probably already
 * enabled, so the page just reloads instead of opening the dialog.
 */
export function shouldReloadAfterEnableWizard(wizardAction: unknown): boolean {
  return !wizardAction;
}
