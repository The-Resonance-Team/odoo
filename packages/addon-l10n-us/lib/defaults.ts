import { optionsForCountry } from '@odoo/pkg-tax';

import type { UsLoadCtx } from './types';

/**
 * Company defaults from l10n_us_account template_us.py:16-108
 * (`_get_us_res_company`), written last (Odoo delayed second pass).
 * Set: anglo_saxon_accounting, fiscal country US, chart template 'us',
 * and the bank/cash/transfer prefixes cleared (the template sets False).
 *
 * NOT implemented: the state-dependent default sale/purchase tax. Odoo
 * reads `company.state_id.code` and picks a per-state pair (template_us.py
 * table); this schema has no state on Partner or Company, so the choice
 * cannot be reproduced faithfully and no default tax is written.
 *
 * Every account default references an account outside the tax-reference
 * closure this slice creates (or the production WIP sidecar), so it warns
 * and keeps the existing value.
 */
export async function applyUsCompanyDefaults(
  ctx: UsLoadCtx,
  args: {
    readonly companyId: bigint;
    readonly current: Record<string, unknown>;
  },
): Promise<void> {
  const data: Record<string, unknown> = {};
  const setIfDiff = (field: string, value: unknown): void => {
    if (!Object.is(args.current[field], value)) data[field] = value;
  };

  setIfDiff('angloSaxonAccounting', true);
  setIfDiff('accountFiscalCountryId', ctx.usId);
  setIfDiff('bankAccountCodePrefix', null);
  setIfDiff('cashAccountCodePrefix', null);
  setIfDiff('transferAccountCodePrefix', null);
  setIfDiff('chartTemplate', 'us');

  ctx.warnings.push('company_default_skipped_state_dependent:account_sale_tax_id');
  ctx.warnings.push('company_default_skipped_state_dependent:account_purchase_tax_id');
  for (const [field, xmlid] of [
    ['accountDefaultPosReceivableAccountId', 'account_account_us_pos_receivable'],
    ['incomeCurrencyExchangeAccountId', 'account_account_us_income_currency_exchange'],
    ['expenseCurrencyExchangeAccountId', 'account_account_us_expense_currency_exchange'],
    ['defaultCashDifferenceIncomeAccountId', 'account_account_us_cash_diff_income'],
    ['defaultCashDifferenceExpenseAccountId', 'account_account_us_cash_diff_expense'],
    ['accountJournalEarlyPayDiscountLossAccountId', 'account_account_us_cash_discount_loss'],
    ['accountJournalEarlyPayDiscountGainAccountId', 'account_account_us_cash_discount_gain'],
    ['expenseAccountId', 'account_account_us_cost_of_goods_sold'],
    ['incomeAccountId', 'account_account_us_income'],
    ['receivableAccountId', 'account_account_us_receivable'],
    ['payableAccountId', 'account_account_us_payable'],
    ['accountStockValuationId', 'account_account_us_inventory_valuation'],
  ] as const) {
    ctx.warnings.push(`company_account_default_unresolved:${field}:${xmlid}`);
  }
  ctx.warnings.push(
    'company_stock_default_unresolved:accountProductionWipAccountId:account_account_us_wip',
  );

  // ADR 0012: the US localization enables its default tax options. Only
  // missing rows are inserted (skipDuplicates), so a company that disabled
  // an option keeps it disabled on reload.
  const optionIds = optionsForCountry('US');
  if (optionIds.length > 0) {
    await ctx.tx.companyTaxOption.createMany({
      data: optionIds.map((optionId) => ({
        companyId: args.companyId,
        optionId,
        enabled: true,
      })),
      skipDuplicates: true,
    });
  }

  if (Object.keys(data).length > 0) {
    await ctx.tx.companyAccount.update({
      where: { companyId: args.companyId },
      data,
    });
  }
}
