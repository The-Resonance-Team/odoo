// Pure ports of Odoo 20 `privacy_lookup` decisions
// (`models/privacy_log.py`, `wizard/privacy_lookup_wizard.py`).
// The SQL lookup, ORM create/write, transient wizard and views stay out of
// scope; this module keeps the anonymization and formatting decisions the
// tests and log/wizard logic assert.
//
// Sources:
//   odoo-old/addons/privacy_lookup/models/privacy_log.py:29-48
//   odoo-old/addons/privacy_lookup/wizard/privacy_lookup_wizard.py:34-50,253-268,325-341

/** Error thrown when an email address cannot be anonymized. */
export class InvalidPrivacyEmailError extends Error {
  readonly email: string;

  constructor(email: string) {
    super(`This email address is not valid (${email})`);
    this.name = 'InvalidPrivacyEmailError';
    this.email = email;
  }
}

const KNOWN_PUBLIC_DOMAINS = new Set(['gmail.com', 'hotmail.com', 'yahoo.com']);

function anonymizeUser(label: string): string {
  return label
    .split('.')
    .filter((e) => e.length > 0)
    .map((e) => e[0] + '*'.repeat(e.length - 1))
    .join('.');
}

function anonymizeDomain(label: string): string {
  if (KNOWN_PUBLIC_DOMAINS.has(label)) return label;
  const parts = label.split('.');
  const masked = parts
    .slice(0, -1)
    .filter((e) => e.length > 0)
    .map((e) => e[0] + '*'.repeat(e.length - 1));
  return [...masked, parts[parts.length - 1] ?? ''].join('.');
}

/**
 * `privacy.log._anonymize_email` (:37-48): mask each dot-segment of the local
 * part and of the domain, except known public domains (kept whole) and the TLD
 * (kept). Odoo returns a UserError object for an invalid email; this port throws
 * `InvalidPrivacyEmailError` instead (see docs/diff/privacy_lookup.md).
 */
export function anonymizeEmail(label: string): string {
  if (!label || !label.includes('@')) {
    throw new InvalidPrivacyEmailError(label);
  }
  const parts = label.split('@');
  if (parts.length !== 2) {
    throw new InvalidPrivacyEmailError(label);
  }
  const [user, domain] = parts as [string, string];
  return `${anonymizeUser(user)}@${anonymizeDomain(domain)}`;
}

/**
 * `privacy.log._anonymize_name` (:29-35): mask each space-separated token by
 * keeping its first character. An email-shaped name delegates to email
 * anonymization. Falsy input returns an empty string.
 */
export function anonymizeName(label: string): string {
  if (!label) return '';
  if (label.includes('@')) return anonymizeEmail(label);
  return label
    .split(' ')
    .filter((e) => e.length > 0)
    .map((e) => e[0] + '*'.repeat(e.length - 1))
    .join(' ');
}

/**
 * `privacy.lookup.wizard._get_query_models_blacklist` (:34-50): models excluded
 * from the privacy lookup query (already managed, cascade-owned, direct messages
 * and accounting special cases).
 */
export function getQueryModelsBlacklist(): readonly string[] {
  return [
    'res.partner',
    'res.users',
    'mail.notification',
    'mail.followers',
    'discuss.channel.member',
    'mail.message',
    'account.return.type',
    'account.report',
  ];
}

export type ExecutionAction = 'Archived' | 'Unarchived' | 'Deleted';

/**
 * Execution detail line format used by the wizard line
 * (`_onchange_is_active` :329-331 and `action_unlink` :340).
 */
export function formatExecutionDetail(
  action: ExecutionAction,
  modelName: string,
  resId: number,
): string {
  return `${action} ${modelName} #${resId}`;
}

export interface PrivacyRecordLine {
  readonly modelName: string;
  readonly modelTechnicalName: string;
  readonly resIds: readonly number[];
}

/**
 * `privacy.lookup.wizard._compute_records_description` (:253-268): one line per
 * model with the count and record ids. When `includeModelTechnicalName` is
 * true (Odoo's `base.group_no_one`), the model technical name is appended.
 */
export function formatRecordsDescription(
  lines: readonly PrivacyRecordLine[],
  includeModelTechnicalName: boolean,
): string {
  return lines
    .map((line) => {
      const name = includeModelTechnicalName
        ? `${line.modelName} - ${line.modelTechnicalName}`
        : line.modelName;
      const idsStr = line.resIds.map((id) => `#${id}`).join(', ');
      return `${name} (${line.resIds.length}): ${idsStr}`;
    })
    .join('\n');
}
