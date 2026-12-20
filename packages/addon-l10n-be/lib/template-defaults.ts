// Chart-template defaults of the Belgium localizations, as pure data.
//
// Source: odoo-old/addons/l10n_be/models/template_be.py,
// template_be_comp.py and template_be_asso.py (Odoo 20 @ 67611077d3ee).
// Keys are the Odoo field names of the template method; no database column
// mapping is claimed (there is no loader in this package). Record ids Odoo
// reads from self.env.company are the caller's: the mapping targets the
// company being loaded.
import {
  BE_FISCAL_POSITIONS,
  BE_TAXES,
  BE_TAX_GROUPS,
  beTemplateAccounts,
  type BeTemplateCode,
  type BeTranslatedText,
} from './bundle';
import { BeDataError } from './errors';
import { beAccountDefaults } from './template-accounts';

import type {
  BeTemplateDefaultValue,
  BeTemplateFieldValues,
  BeTemplateRefModel,
} from './template-types';

export interface BeTemplateMetadata {
  readonly name: BeTranslatedText;
  readonly parent: BeTemplateCode | null;
  /** account codes are padded to this many digits. */
  readonly codeDigits: string;
  /** null when the XML/Python data sets none (the field default applies). */
  readonly sequence: number | null;
  readonly visible: boolean;
}

export interface BeChartTemplateDefaults {
  readonly template: BeTemplateMetadata;
  readonly company: BeTemplateFieldValues;
  readonly journals: Readonly<Record<string, BeTemplateFieldValues>>;
  readonly accounts: Readonly<Record<string, BeTemplateFieldValues>>;
}

const literal = (value: string | boolean | number): BeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: BeTemplateRefModel, xmlid: string): BeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const account = (xmlid: string): BeTemplateDefaultValue => ref('account.account', xmlid);
const tax = (xmlid: string): BeTemplateDefaultValue => ref('account.tax', xmlid);
const position = (xmlid: string): BeTemplateDefaultValue => ref('account.fiscal.position', xmlid);
const country = (xmlid: string): BeTemplateDefaultValue => ref('res.country', xmlid);

/**
 * Template metadata: template_be.py:15-21 ('be'), template_be_comp.py:30-37
 * ('be_comp'), template_be_asso.py:30-36 ('be_asso'). visible defaults to
 * true; only 'be' sets it false.
 */
export function beTemplateMetadata(template: BeTemplateCode): BeTemplateMetadata {
  if (template === 'be') {
    return {
      name: { en_US: 'Base' },
      parent: null,
      codeDigits: '6',
      sequence: null,
      visible: false,
    };
  }
  if (template === 'be_comp') {
    return {
      name: { en_US: 'Companies' },
      parent: 'be',
      codeDigits: '6',
      sequence: 0,
      visible: true,
    };
  }
  return {
    name: { en_US: 'Associations and Foundations' },
    parent: 'be',
    codeDigits: '6',
    sequence: null,
    visible: true,
  };
}

/**
 * res.company defaults: template_be.py:23-46 (the full 'be' set),
 * template_be_comp.py:39-49 and template_be_asso.py:38-48 (fiscal country and
 * the three code prefixes only).
 */
export function beCompanyDefaults(template: BeTemplateCode): BeTemplateFieldValues {
  if (template !== 'be') {
    return {
      account_fiscal_country_id: country('base.be'),
      bank_account_code_prefix: literal('550'),
      cash_account_code_prefix: literal('570'),
      transfer_account_code_prefix: literal('580'),
    };
  }
  return {
    account_fiscal_country_id: country('base.be'),
    bank_account_code_prefix: literal('550'),
    cash_account_code_prefix: literal('570'),
    transfer_account_code_prefix: literal('580'),
    account_default_pos_receivable_account_id: account('a4001'),
    income_currency_exchange_account_id: account('a754'),
    expense_currency_exchange_account_id: account('a654'),
    account_journal_suspense_account_id: account('a499'),
    account_journal_early_pay_discount_loss_account_id: account('a657000'),
    account_journal_early_pay_discount_gain_account_id: account('a757000'),
    account_sale_tax_id: tax('attn_VAT-OUT-21-L'),
    account_purchase_tax_id: tax('attn_VAT-IN-V81-21'),
    account_purchase_receipt_fiscal_position_id: position('fiscal_position_template_6'),
    default_cash_difference_income_account_id: account('a757100'),
    default_cash_difference_expense_account_id: account('a657100'),
    transfer_account_id: account('a58'),
    expense_account_id: account('a600'),
    income_account_id: account('a7000'),
    receivable_account_id: account('a400'),
    payable_account_id: account('a440'),
    downpayment_account_id: account('a46'),
    account_stock_valuation_id: account('a300'),
  };
}

/**
 * account.journal defaults: template_be.py:48-54. Odoo keys the generic
 * 'sale' and 'purchase' journals; both keep a separate refund sequence.
 */
export function beJournalDefaults(): Readonly<Record<string, BeTemplateFieldValues>> {
  return {
    sale: { refund_sequence: literal(true) },
    purchase: { refund_sequence: literal(true) },
  };
}

/**
 * Every default of one template with its xmlid targets. The bundle arguments
 * exist for the fail-closed check: with the shipped Belgium bundle every
 * target resolves, and a missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function beChartTemplateDefaults(
  template: BeTemplateCode,
  accounts = beTemplateAccounts(template),
  taxes = BE_TAXES,
  positions = BE_FISCAL_POSITIONS,
  taxGroups = BE_TAX_GROUPS,
): BeChartTemplateDefaults {
  const defaults: BeChartTemplateDefaults = {
    template: beTemplateMetadata(template),
    company: beCompanyDefaults(template),
    journals: template === 'be' ? beJournalDefaults() : {},
    accounts: template === 'be' ? beAccountDefaults() : {},
  };
  assertBeTemplateTargets(defaults, accounts, taxes, positions, taxGroups);
  return defaults;
}

function assertBeTemplateTargets(
  defaults: BeChartTemplateDefaults,
  accounts: ReturnType<typeof beTemplateAccounts>,
  taxes: typeof BE_TAXES,
  positions: typeof BE_FISCAL_POSITIONS,
  taxGroups: typeof BE_TAX_GROUPS,
): void {
  // The tax groups declare the Belgium country (their country_id is base.be),
  // so their country codes are the evidence for a res.country ref.
  const known: Readonly<Record<BeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'account.fiscal.position': new Set(positions.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode?.toLowerCase() ?? ''}`)),
  };
  const visit = (where: string, fields: BeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new BeDataError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
