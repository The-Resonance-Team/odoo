import type { CnLoadCtx } from './types';

/**
 * Company defaults from l10n_cn template_cn_common.py
 * (`_get_cn_common_res_company`), written last (Odoo delayed second
 * pass). Only fields the schema defines are set:
 * - account_fiscal_country_id (base.cn),
 * - bank_account_code_prefix 1002.01, cash_account_code_prefix 1001.
 *
 * Every other cn_common default references an account outside the
 * tax-reference closure this slice creates (receivable 1122, payable
 * 2202, POS receivable 112201, stock valuation 1405, production cost
 * 1411, output VAT offset 22210103) or has no field in the pinned
 * schema (deferred expense 1801 / revenue 2401), so it warns and keeps
 * the existing value. The output VAT offset journal `general` is not
 * created here either. Fields set by the visible `cn` template
 * (chart_template 'cn', default sale/purchase taxes, round_per_line
 * rounding) are NOT cn_common defaults and are not written.
 */
export async function applyCnCompanyDefaults(
  ctx: CnLoadCtx,
  args: {
    readonly companyId: bigint;
    readonly current: Record<string, unknown>;
  },
): Promise<void> {
  const data: Record<string, unknown> = {};
  const setIfDiff = (field: string, value: unknown): void => {
    if (!Object.is(args.current[field], value)) data[field] = value;
  };

  setIfDiff('accountFiscalCountryId', ctx.cnId);
  setIfDiff('bankAccountCodePrefix', '1002.01');
  setIfDiff('cashAccountCodePrefix', '1001');

  ctx.warnings.push('company_default_skipped_no_field:deferred_expense_account_id:1801');
  ctx.warnings.push('company_default_skipped_no_field:deferred_revenue_account_id:2401');
  for (const [field, xmlid] of [
    ['receivableAccountId', 'l10n_cn_common_account_1122'],
    ['payableAccountId', 'l10n_cn_common_account_2202'],
    ['accountDefaultPosReceivableAccountId', 'l10n_cn_common_account_112201'],
    ['accountStockValuationId', 'l10n_cn_common_account_1405'],
    ['stockAccountProductionCostId', 'l10n_cn_common_account_1411'],
  ] as const) {
    ctx.warnings.push(`company_account_default_unresolved:${field}:${xmlid}`);
  }
  ctx.warnings.push(
    'company_sidecar_default_unresolved:l10n_cn_output_vat_offset_account_id:l10n_cn_common_account_22210103',
  );
  ctx.warnings.push('company_journal_unresolved:l10n_cn_output_vat_offset_journal_id:general');

  if (Object.keys(data).length > 0) {
    await ctx.tx.companyAccount.update({
      where: { companyId: args.companyId },
      data,
    });
  }
}
