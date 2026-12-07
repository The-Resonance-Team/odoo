import { UK_TAXES } from './bundle';
import { UkLoadError } from './errors';
import type { UkLoadCtx } from './types';

/**
 * Company defaults from l10n_uk template_uk.py:16-38
 * (`_get_uk_res_company`), written last (Odoo delayed second pass).
 * Fields the schema defines are set: anglo_saxon_accounting, fiscal
 * country UK, the bank/cash/transfer code prefixes, chart template 'uk'
 * and the default sale/purchase tax when those taxes resolved. Every
 * account default references an account outside the tax-reference
 * closure this slice creates, and deferred expense/revenue have no field
 * in the pinned schema, so they warn and keep the existing value. The
 * Northern Ireland post-load activation (template_uk.py:40-55) is not
 * implemented.
 */
export async function applyUkCompanyDefaults(
  ctx: UkLoadCtx,
  args: {
    readonly companyId: bigint;
    readonly current: Record<string, unknown>;
    readonly taxIdByXmlid: ReadonlyMap<string, bigint>;
  },
): Promise<void> {
  const data: Record<string, unknown> = {};
  const setIfDiff = (field: string, value: unknown): void => {
    if (!Object.is(args.current[field], value)) data[field] = value;
  };

  setIfDiff('angloSaxonAccounting', true);
  setIfDiff('accountFiscalCountryId', ctx.ukId);
  setIfDiff('bankAccountCodePrefix', '1200');
  setIfDiff('cashAccountCodePrefix', '1210');
  setIfDiff('transferAccountCodePrefix', '1220');
  setIfDiff('chartTemplate', 'uk');

  const saleRow = UK_TAXES.find((t) => t.xmlid === 'ST11') ?? null;
  const purchaseRow = UK_TAXES.find((t) => t.xmlid === 'PT_20_G') ?? null;
  const saleId = args.taxIdByXmlid.get('ST11') ?? null;
  const purchaseId = args.taxIdByXmlid.get('PT_20_G') ?? null;
  if (saleId === null) {
    ctx.warnings.push('company_default_tax_unresolved:account_sale_tax_id:ST11');
  }
  if (purchaseId === null) {
    ctx.warnings.push('company_default_tax_unresolved:account_purchase_tax_id:PT_20_G');
  }
  // @api.constrains at company.py:455-460.
  if (saleId !== null && (saleRow?.typeTaxUse ?? '') !== 'sale') {
    throw new UkLoadError(
      'unsupported_reload_state',
      'default sale tax must have type_tax_use sale',
    );
  }
  if (purchaseId !== null && (purchaseRow?.typeTaxUse ?? '') !== 'purchase') {
    throw new UkLoadError(
      'unsupported_reload_state',
      'default purchase tax must have type_tax_use purchase',
    );
  }
  setIfDiff('accountSaleTaxId', saleId);
  setIfDiff('accountPurchaseTaxId', purchaseId);

  ctx.warnings.push('company_default_skipped_no_field:deferred_expense_account_id:110300');
  ctx.warnings.push('company_default_skipped_no_field:deferred_revenue_account_id:210900');
  for (const [field, xmlid] of [
    ['accountDefaultPosReceivableAccountId', '110400'],
    ['incomeCurrencyExchangeAccountId', '770000'],
    ['expenseCurrencyExchangeAccountId', '770000'],
    ['expenseAccountId', '500000'],
    ['incomeAccountId', '400000'],
    ['receivableAccountId', '110000'],
    ['payableAccountId', '210000'],
    ['accountStockValuationId', '100100'],
  ] as const) {
    ctx.warnings.push(`company_account_default_unresolved:${field}:${xmlid}`);
  }

  if (Object.keys(data).length > 0) {
    await ctx.tx.companyAccount.update({
      where: { companyId: args.companyId },
      data,
    });
  }
}
