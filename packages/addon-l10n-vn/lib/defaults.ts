import { VN_TAXES } from './bundle';
import { assertVnDefaultTaxTypes } from './taxes';
import type { VnLoadCtx } from './types';

/**
 * Company defaults, mirroring l10n_vn template_vn.py:15-46, written last
 * (Odoo delayed second pass). Missing res.company many2ones fall back
 * (deref company branch; default taxes via ref(..., raise_if_not_found=
 * None) at company.py:535 yield NULL). Default tax types are enforced
 * (company.py:455-460). Deferred expense/revenue have no field
 * definition anywhere in the pinned tree: skipped with a warning,
 * never set. Tax `active` is never toggled (vat_disabled needs EU
 * group or CH, company.py:499-501; Vietnam satisfies neither).
 * Account defaults outside the tax-reference closure warn and keep the
 * existing value — this slice creates only that closure.
 */
export async function applyVnCompanyDefaults(
  ctx: VnLoadCtx,
  args: {
    readonly companyId: bigint;
    readonly current: Record<string, unknown>;
    readonly taxIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
  },
): Promise<void> {
  const data: Record<string, unknown> = {};
  const setIfDiff = (field: string, value: unknown): void => {
    if (!Object.is(args.current[field], value)) data[field] = value;
  };

  setIfDiff('displayInvoiceAmountTotalWords', true);
  setIfDiff('angloSaxonAccounting', true);
  setIfDiff('bankAccountCodePrefix', '1121');
  setIfDiff('cashAccountCodePrefix', '1111');
  setIfDiff('transferAccountCodePrefix', '113');
  setIfDiff('taxCalculationRoundingMethod', 'round_per_line');
  setIfDiff('chartTemplate', 'vn');
  setIfDiff('accountFiscalCountryId', ctx.vnId);

  const saleRow = VN_TAXES.find((t) => t.xmlid === 'tax_sale_vat10') ?? null;
  const purchaseRow = VN_TAXES.find((t) => t.xmlid === 'tax_purchase_vat10') ?? null;
  const saleId = args.taxIdByXmlid.get('tax_sale_vat10') ?? null;
  const purchaseId = args.taxIdByXmlid.get('tax_purchase_vat10') ?? null;
  if (saleId === null) {
    ctx.warnings.push('company_default_tax_unresolved:account_sale_tax_id:tax_sale_vat10');
  }
  if (purchaseId === null) {
    ctx.warnings.push('company_default_tax_unresolved:account_purchase_tax_id:tax_purchase_vat10');
  }
  assertVnDefaultTaxTypes(
    saleId === null ? null : { typeTaxUse: saleRow?.typeTaxUse ?? '' },
    purchaseId === null ? null : { typeTaxUse: purchaseRow?.typeTaxUse ?? '' },
  );
  setIfDiff('accountSaleTaxId', saleId);
  setIfDiff('accountPurchaseTaxId', purchaseId);

  const accountDefaults: readonly (readonly [string, string])[] = [
    ['accountDefaultPosReceivableAccountId', 'chart1311'],
    ['incomeCurrencyExchangeAccountId', 'chart515'],
    ['expenseCurrencyExchangeAccountId', 'chart635'],
    ['accountJournalEarlyPayDiscountLossAccountId', 'chart635'],
    ['accountJournalEarlyPayDiscountGainAccountId', 'chart515'],
    ['transferAccountId', 'chart1131'],
    ['expenseAccountId', 'chart632'],
    ['incomeAccountId', 'chart5111'],
    ['receivableAccountId', 'chart1311'],
    ['payableAccountId', 'chart3311'],
    ['defaultCashDifferenceIncomeAccountId', 'chart711'],
    ['defaultCashDifferenceExpenseAccountId', 'chart811'],
    ['accountStockValuationId', 'chart152'],
    ['accountJournalSuspenseAccountId', 'chart1121'],
  ];
  for (const [field, xmlid] of accountDefaults) {
    const id = args.accountIdByXmlid.get(xmlid);
    if (id === undefined) {
      ctx.warnings.push(`company_account_default_unresolved:${field}:${xmlid}`);
    } else {
      setIfDiff(field, id);
    }
  }

  ctx.warnings.push('company_default_skipped_no_field:deferred_expense_account_id:chart2421');
  ctx.warnings.push('company_default_skipped_no_field:deferred_revenue_account_id:chart33871');
  ctx.warnings.push('company_account_default_unresolved:accountProductionWipAccountId:chart1541');

  if (Object.keys(data).length > 0) {
    await ctx.tx.companyAccount.update({
      where: { companyId: args.companyId },
      data,
    });
  }
}
