/**
 * The accounting capability catalog from ADR 0016. Capabilities are the
 * policy vocabulary; Odoo groups are only labels mapped onto them.
 */
export const CAPABILITIES = [
  'accounting.createInvoice',
  'accounting.readLedger',
  'accounting.postEntry',
  'accounting.registerPayment',
  'accounting.reverseEntry',
  'accounting.resetToDraft',
  'accounting.lockDates',
  'accounting.manageSettings',
] as const;

export type Capability = (typeof CAPABILITIES)[number];

const KNOWN_CAPABILITIES: ReadonlySet<string> = new Set(CAPABILITIES);

/**
 * Runtime guard for capabilities that arrive from outside the type system
 * (a session, a translated Odoo group): decisions never trust the TS shape.
 */
export function isCapability(value: unknown): value is Capability {
  return typeof value === 'string' && KNOWN_CAPABILITIES.has(value);
}
