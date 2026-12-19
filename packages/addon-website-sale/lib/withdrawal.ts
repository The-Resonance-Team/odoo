// `withdrawal.request` form normalization and order lookup.
// Odoo 20 source:
// odoo-old/addons/website_sale/models/withdrawal_request.py:16-157.

import type { OdooDomainTerm } from './odoo-domain';

/** `models.MAGIC_COLUMNS` (odoo/orm/models.py:325-326). */
export const MAGIC_COLUMNS = [
  'id',
  'create_uid',
  'create_date',
  'write_uid',
  'write_date',
] as const;

/** `_blacklisted_fields` (withdrawal_request.py:77-88). */
export function getWithdrawalBlacklistedFields(): string[] {
  return [
    ...MAGIC_COLUMNS,
    'display_name',
    'model_name',
    'context',
    'website_form_signature',
    'recipient_emails',
  ];
}

/** `escape_like_value` (odoo/tools/sql.py:664-666). */
export function escapeLikeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export interface WithdrawalOrderLookup {
  readonly orderReference: string;
  readonly email: string;
  readonly companyId: number;
  readonly websiteId: number;
}

/**
 * `_find_order_by_ref_and_email` (withdrawal_request.py:55-75): a confirmed
 * order of the website's company whose reference and customer email match
 * case-insensitively, limited to one result.
 */
export function getOrderLookupDomain(input: WithdrawalOrderLookup): OdooDomainTerm[] {
  return [
    ['name', '=ilike', escapeLikeValue(input.orderReference)],
    ['partner_id.email', '=ilike', escapeLikeValue(input.email)],
    ['state', '=', 'sale'],
    ['company_id', '=', input.companyId],
    ['website_id', 'in', [input.websiteId, false]],
  ];
}

export interface WithdrawalFormInput {
  readonly values: Readonly<Record<string, unknown>>;
  readonly params: Readonly<Record<string, unknown>>;
  /** `_find_order_by_ref_and_email(...).id`, or undefined when no order matches. */
  readonly findOrderId: (orderReference: string, email: string) => number | undefined;
  /** `fields_get(names, attributes=['string'])`. */
  readonly fieldsGet: (
    fieldNames: readonly string[],
  ) => Readonly<Record<string, { readonly string: string }>>;
  readonly blacklistedFields?: readonly string[];
}

/** UserError text of an unknown order (withdrawal_request.py:30-36). */
export const WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE =
  'We could not find any order matching this email address and order number.';

/** `_blacklisted_fields`'s "Withdrawal Requested" header (:86). */
export const WITHDRAWAL_LOG_HEADER = 'Withdrawal Requested';

/**
 * The log message of `website_form_input_filter` (:38-46): the header then one
 * `label: value` line per non-blacklisted string field.
 */
export function buildWithdrawalLogMessage(
  formFields: Readonly<Record<string, unknown>>,
  fieldsInfo: Readonly<Record<string, { readonly string: string }>>,
  blacklistedFields: readonly string[],
): string {
  return [
    WITHDRAWAL_LOG_HEADER,
    ...Object.entries(formFields)
      .filter(
        ([name, value]) => value && typeof value === 'string' && !blacklistedFields.includes(name),
      )
      .map(([name, value]) => `${fieldsInfo[name]?.string ?? name}: ${value as string}`),
  ].join('\n');
}

/**
 * `website_form_input_filter` (withdrawal_request.py:24-49): resolve the order
 * from the reference and email, then keep the internal order id, the recipient
 * emails and the customer's message.
 *
 * @throws Error with `WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE` when no order matches.
 */
export function normalizeWithdrawalFormInput(input: WithdrawalFormInput): Record<string, unknown> {
  const values = { ...input.values };
  const orderReference = values.order_reference;
  const email = values.email;
  const orderId =
    typeof orderReference === 'string' && typeof email === 'string'
      ? input.findOrderId(orderReference, email)
      : undefined;
  if (!orderId) throw new Error(WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE);

  values.order_id = orderId;
  delete values.order_reference;
  values.recipient_emails = input.params.recipient_emails;
  if (Object.keys(input.params).length > 0) {
    values.log_message = buildWithdrawalLogMessage(
      input.params,
      input.fieldsGet(Object.keys(input.params)),
      input.blacklistedFields ?? getWithdrawalBlacklistedFields(),
    );
  }
  return values;
}

/** `_gc_withdrawal_requests` (withdrawal_request.py:149-152): one hour. */
export function getWithdrawalGcCutoff(now: Date): Date {
  return new Date(now.getTime() - 3_600_000);
}

/** `Website._get_website_form_signature_fields` (withdrawal_request.py:154-160). */
export function getWebsiteFormSignatureFields(
  modelName: string,
  signedFields: readonly string[],
): string[] {
  return modelName === 'withdrawal.request'
    ? [...signedFields, 'recipient_emails']
    : [...signedFields];
}
