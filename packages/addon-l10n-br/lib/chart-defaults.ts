// Pure port of l10n_br/models/template_br.py.
//
// Source: odoo-old/addons/l10n_br/models/template_br.py (Odoo 20 @
// 67611077d3ee). The @template decorators register ORM defaults for the 'br'
// chart; this module carries the same values as plain data. Loading them
// into a chart, account records and companies stays with the ledger.

/** A value in a chart template field map: an xmlid, a scalar or false. */
export type BrTemplateDefaultValue = string | boolean | number;

export type BrTemplateFieldValues = Readonly<Record<string, BrTemplateDefaultValue>>;

export interface BrChartTemplateDefaults {
  /** `_get_br_template_data`: account code digits. */
  readonly codeDigits: string;
  /**
   * `_get_br_res_company`: field values for the company. Odoo keys this map
   * by `self.env.company.id`; the id is not part of the pure port.
   */
  readonly company: BrTemplateFieldValues;
  /** `_get_br_account_journal`: journal type -> field values. */
  readonly journals: Readonly<Record<string, BrTemplateFieldValues>>;
  /** `_get_br_account_account`: account template xmlid -> field values. */
  readonly accounts: Readonly<Record<string, BrTemplateFieldValues>>;
}

/**
 * The chart template values set by l10n_br (template_br.py:9-94).
 *
 * The company map is the body of the `self.env.company.id` entry
 * (template_br.py:15-43); the journal map is template_br.py:44-55 and the
 * account map template_br.py:56-94.
 */
export const BR_CHART_TEMPLATE_DEFAULTS: BrChartTemplateDefaults = Object.freeze({
  codeDigits: '6',
  company: Object.freeze({
    account_fiscal_country_id: 'base.br',
    bank_account_code_prefix: '1.01.01.02.00',
    cash_account_code_prefix: '1.01.01.01.00',
    transfer_account_code_prefix: '1.01.01.12.00',
    account_default_pos_receivable_account_id: 'account_template_101010402',
    income_currency_exchange_account_id: 'br_3_01_01_05_01_47',
    expense_currency_exchange_account_id: 'br_3_11_01_09_01_40',
    account_journal_early_pay_discount_loss_account_id: 'account_template_30101010202',
    account_journal_early_pay_discount_gain_account_id: 'account_template_30101050148',
    account_discount_expense_allocation_id: 'account_template_30101010202',
    account_sale_tax_id: 'tax_template_out_icms_interno17',
    account_purchase_tax_id: 'tax_template_in_icms_interno17',
    deferred_expense_account_id: 'account_template_101050109',
    deferred_revenue_account_id: 'account_template_201011901',
    expense_account_id: 'account_template_30101030102',
    income_account_id: 'account_template_30101010105',
    receivable_account_id: 'account_template_101010401',
    payable_account_id: 'account_template_201010301',
    downpayment_account_id: 'account_template_201010501',
    account_stock_valuation_id: 'account_template_101030101',
    account_production_wip_account_id: 'account_template_101030203',
    account_production_wip_overhead_account_id: 'account_template_30101090199',
  }),
  journals: Object.freeze({
    sale: Object.freeze({
      l10n_br_invoice_serial: '1',
      refund_sequence: false,
    }),
    purchase: Object.freeze({
      default_account_id: 'account_template_30101090199',
    }),
  }),
  accounts: Object.freeze({
    account_template_101030101: Object.freeze({
      account_stock_expense_id: 'account_template_30101030102',
      account_stock_variation_id: 'account_template_30101030102',
    }),
    account_template_102030102: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030103: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030105: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030231',
      asset_expense_account_id: 'account_template_30101090116',
    }),
    account_template_102030106: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030107: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030108: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030109: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030110: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030111: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030132',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030112: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030113: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030114: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030115: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030116: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030128: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030130: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030155: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030175: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030176: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030177: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030190: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030195: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030201: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030202: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030203: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030204: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030205: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030206: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030131',
      asset_expense_account_id: 'account_template_30101070123',
    }),
    account_template_102030209: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030231',
      asset_expense_account_id: 'account_template_30101090116',
    }),
    account_template_102030230: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030231',
      asset_expense_account_id: 'account_template_30101090116',
    }),
    account_template_102030255: Object.freeze({
      asset_depreciation_account_id: 'account_template_102030231',
      asset_expense_account_id: 'account_template_30101090116',
    }),
  }),
});
