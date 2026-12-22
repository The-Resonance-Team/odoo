// Chart template fragments of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/models/account_chart_template.py.

import type { CheckPaymentMethodCode } from './types';

/**
 * `_get_third_party_checks_country_codes`
 * (account_chart_template.py:8-12): third-party check journals are only
 * created for these countries.
 */
export function thirdPartyChecksCountryCodes(): readonly string[] {
  return ['AR'];
}

export interface ChartPaymentMethodLine {
  readonly paymentMethodCode: CheckPaymentMethodCode;
  /** The `payment_account_id` template key. */
  readonly paymentAccountKey: 'base_outstanding_payments' | 'base_outstanding_receipts';
}

export interface ChartJournal {
  readonly name: string;
  readonly type: 'cash';
  readonly outboundPaymentMethodLines: readonly ChartPaymentMethodLine[];
  readonly inboundPaymentMethodLines: readonly ChartPaymentMethodLine[];
}

export interface LatamCheckJournalTemplateValues {
  readonly thirdPartyCheck: ChartJournal;
  readonly rejectedThirdPartyCheck: ChartJournal;
}

function checkJournal(name: string): ChartJournal {
  return {
    name,
    type: 'cash',
    outboundPaymentMethodLines: [
      {
        paymentMethodCode: 'out_third_party_checks',
        paymentAccountKey: 'base_outstanding_payments',
      },
    ],
    inboundPaymentMethodLines: [
      {
        paymentMethodCode: 'new_third_party_checks',
        paymentAccountKey: 'base_outstanding_receipts',
      },
      {
        paymentMethodCode: 'in_third_party_checks',
        paymentAccountKey: 'base_outstanding_receipts',
      },
    ],
  };
}

/**
 * `_get_latam_check_account_journal` (account_chart_template.py:14-58): the two
 * cash journals and their payment method lines for an Argentinian company;
 * null is Odoo's implicit `None` for other countries. Odoo's `Command.create`
 * values are plain descriptors here, and the `_()` translations are not
 * ported (the English source strings are returned).
 */
export function latamCheckJournalTemplateValues(
  countryCode: string | null,
): LatamCheckJournalTemplateValues | null {
  if (countryCode === null || !thirdPartyChecksCountryCodes().includes(countryCode)) {
    return null;
  }
  return {
    thirdPartyCheck: checkJournal('Third Party Checks'),
    rejectedThirdPartyCheck: checkJournal('Rejected Third Party Checks'),
  };
}

export interface ChartAccount {
  readonly name: string;
  /** The parent xmlid prefix; Odoo resolves it with `_get_account_parent_xmlid`. */
  readonly parentPrefix: string;
  readonly code: string;
  readonly reconcile: true;
  readonly accountType: 'asset_current';
}

export interface LatamCheckOutstandingAccountTemplateValues {
  readonly baseOutstandingReceipts: ChartAccount;
  readonly baseOutstandingPayments: ChartAccount;
}

/**
 * `_get_latam_check_outstanding_account_account`
 * (account_chart_template.py:60-78): the two outstanding accounts for an
 * Argentinian company, or null elsewhere. Resolving the parent xmlid and the
 * `_()` translations are the caller's.
 */
export function latamCheckOutstandingAccountTemplateValues(
  countryCode: string | null,
): LatamCheckOutstandingAccountTemplateValues | null {
  if (countryCode === null || !thirdPartyChecksCountryCodes().includes(countryCode)) {
    return null;
  }
  return {
    baseOutstandingReceipts: {
      name: 'Outstanding Receipts',
      parentPrefix: '1.1.1.02.',
      code: '1.1.1.02.003',
      reconcile: true,
      accountType: 'asset_current',
    },
    baseOutstandingPayments: {
      name: 'Outstanding Payments',
      parentPrefix: '1.1.1.02.',
      code: '1.1.1.02.004',
      reconcile: true,
      accountType: 'asset_current',
    },
  };
}
