// Pure chart-template operations of the Belgium localizations.
//
// Source: odoo-old/addons/l10n_be/models/template_be.py and
// template_be_comp.py / template_be_asso.py (Odoo 20 @ 67611077d3ee).
// Recordset writes stay with the caller: these functions return the value
// Odoo would write, or the decision it would take.
import { beTemplateAccounts, type BeTemplateCode, type BeTranslatedText } from './bundle';
import { BeDataError } from './errors';
import type { BeTemplateFieldValues } from './template-types';

export interface BeReconcileModelDefault {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly lines: readonly BeTemplateFieldValues[];
}

/**
 * account.reconcile.model defaults: template_be.py:56-76. The cash-discount
 * model posts 100% of the discount to a653.
 */
export function beReconcileModelDefaults(): readonly BeReconcileModelDefault[] {
  return [
    {
      xmlid: 'escompte_template',
      name: {
        en_US: 'Cash Discount',
        fr: 'Escompte',
        nl: 'Betalingskorting',
        de: 'Skonto',
      },
      lines: [
        {
          account_id: { kind: 'ref', model: 'account.account', xmlid: 'a653' },
          amount_type: { kind: 'literal', value: 'percentage' },
          amount_string: { kind: 'literal', value: '100' },
          label: { kind: 'literal', value: 'Cash Discount Granted' },
        },
      ],
    },
  ];
}

export interface BeCashRoundingDefault {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly rounding: number;
  readonly strategy: string;
  readonly roundingMethod: string;
  readonly profitAccountXmlid: string;
  readonly lossAccountXmlid: string;
}

/**
 * account.cash.rounding defaults: template_be_comp.py:9-27 and
 * template_be_asso.py:9-27. company_id is the loaded company (the caller's).
 * The profit account is a743 for both; the loss account is a643 for companies
 * and a644 for associations.
 */
export function beCashRoundingDefault(template: 'be_comp' | 'be_asso'): BeCashRoundingDefault {
  return {
    xmlid: template === 'be_comp' ? 'cash_rounding_be_comp_05' : 'cash_rounding_be_asso_05',
    name: {
      en_US: 'Round to 0.05',
      fr: 'Arrondi à 0.05',
      nl: 'Afronding tot 0.05',
      de: 'Rundung auf 0,05',
    },
    rounding: 0.05,
    strategy: 'add_invoice_line',
    roundingMethod: 'HALF-UP',
    profitAccountXmlid: 'a743',
    lossAccountXmlid: template === 'be_comp' ? 'a643' : 'a644',
  };
}

/**
 * The Belgian account template_be.py:78-82 prefers for the bank-fees
 * reconciliation model: a6560, falling back to the base method when the
 * account is absent.
 */
export const BE_BANK_FEES_RECONCILIATION_ACCOUNT_XMLID = 'a6560';

export interface BeCashRoundingState {
  readonly profitAccountId: string | null;
  readonly lossAccountId: string | null;
}

export interface BeCashRoundingResetPlan {
  readonly xmlid: string;
  readonly clearProfitAccount: boolean;
  readonly clearLossAccount: boolean;
}

/**
 * The reset branch of account.chart.template._load: template_be.py:84-96.
 * For be_comp/be_asso, when the template's 0.05 rounding record exists and
 * has a profit or loss account, Odoo clears both. Returns null when Odoo
 * would not write.
 */
export function beCashRoundingResetPlan(
  template: BeTemplateCode,
  rounding: BeCashRoundingState | null,
): BeCashRoundingResetPlan | null {
  if (template === 'be' || rounding === null) return null;
  if (rounding.profitAccountId === null && rounding.lossAccountId === null) return null;
  return {
    xmlid: template === 'be_comp' ? 'cash_rounding_be_comp_05' : 'cash_rounding_be_asso_05',
    clearProfitAccount: true,
    clearLossAccount: true,
  };
}

/** template_be.py:98-104: the purchase journal's non-deductible account. */
export const BE_NON_DEDUCTIBLE_ACCOUNT_XMLID = 'a416';

/**
 * _post_load_data: template_be.py:98-104. Only be_comp/be_asso assign a416 to
 * the purchase journal, and only when both records exist; the caller resolves
 * the xmlids.
 */
export function bePostLoadNonDeductibleAccount(template: BeTemplateCode): string | null {
  return template === 'be_comp' || template === 'be_asso' ? BE_NON_DEDUCTIBLE_ACCOUNT_XMLID : null;
}

/**
 * Fail-closed check for the operation defaults: the rounding's profit and
 * loss accounts must be accounts of the template.
 */
export function assertBeCashRoundingTargets(
  template: 'be_comp' | 'be_asso',
  accounts = beTemplateAccounts(template),
): void {
  const rounding = beCashRoundingDefault(template);
  const known = new Set(accounts.map((row) => row.xmlid));
  for (const model of ['profitAccountXmlid', 'lossAccountXmlid'] as const) {
    const xmlid = rounding[model];
    if (!known.has(xmlid)) {
      throw new BeDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: cash_rounding.${model} -> account.account ${xmlid}`,
      );
    }
  }
}
