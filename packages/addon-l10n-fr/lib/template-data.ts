/**
 * Transcribed data of the Odoo 20 French chart templates
 * (addons/l10n_fr_account/models/template_fr.py, template_fr_comp.py,
 * template_fr_asso.py, template_gf.py, template_gp.py, template_mc.py,
 * template_mq.py, template_re.py and template_yt.py).
 *
 * Values keep Odoo's field names and xmlids. `ref` values name the model the
 * xmlid belongs to; the loader is out of scope, so they are not resolved here.
 */
import type {
  FrTemplateCode,
  FrTemplateDefaultValue,
  FrTemplateFieldValues,
  FrTemplateHeader,
} from './template-types';

const literal = (value: string | number | boolean): FrTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): FrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): FrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): FrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

/** `@template(...)` headers; code_digits is coerced with `int()` like Odoo. */
export const FR_TEMPLATE_HEADERS: Readonly<Record<FrTemplateCode, FrTemplateHeader>> = {
  fr: {
    code: 'fr',
    name: { en_US: 'General accounting plan' },
    parent: null,
    sequence: null,
    visible: false,
    codeDigits: '6',
  },
  fr_comp: {
    code: 'fr_comp',
    name: { en_US: 'Companies accounting plan' },
    parent: 'fr',
    sequence: 0,
    visible: null,
    codeDigits: '6',
  },
  fr_asso: {
    code: 'fr_asso',
    name: { en_US: 'Associations accounting plan' },
    parent: 'fr',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
  gf: {
    code: 'gf',
    name: null,
    parent: 'fr_comp',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
  gp: {
    code: 'gp',
    name: null,
    parent: 'fr_comp',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
  mc: {
    code: 'mc',
    name: null,
    parent: 'fr_comp',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
  mq: {
    code: 'mq',
    name: null,
    parent: 'fr_comp',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
  re: {
    code: 're',
    name: null,
    parent: 'fr_comp',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
  yt: {
    code: 'yt',
    name: null,
    parent: 'fr_comp',
    sequence: null,
    visible: null,
    codeDigits: '6',
  },
};

/** `_get_<code>_res_company` company field defaults. */
export const FR_COMPANY_DEFAULTS: Readonly<Record<FrTemplateCode, FrTemplateFieldValues>> = {
  fr: {
    accountFiscalCountryId: country('base.fr'),
    bankAccountCodePrefix: literal('512'),
    cashAccountCodePrefix: literal('53'),
    transferAccountCodePrefix: literal('58'),
    incomeCurrencyExchangeAccountId: account('pcg_766'),
    expenseCurrencyExchangeAccountId: account('pcg_666'),
    accountJournalSuspenseAccountId: account('pcg_471'),
    accountJournalEarlyPayDiscountLossAccountId: account('pcg_665'),
    accountJournalEarlyPayDiscountGainAccountId: account('pcg_765'),
    deferredExpenseAccountId: account('pcg_486'),
    deferredRevenueAccountId: account('pcg_487'),
    l10nFrRoundingDifferenceLossAccountId: account('pcg_658'),
    l10nFrRoundingDifferenceProfitAccountId: account('pcg_758'),
    accountSaleTaxId: tax('tva_normale'),
    accountPurchaseTaxId: tax('tva_acq_normale'),
  },
  fr_comp: {
    accountFiscalCountryId: country('base.fr'),
    bankAccountCodePrefix: literal('512'),
    cashAccountCodePrefix: literal('53'),
    transferAccountCodePrefix: literal('58'),
    accountDefaultPosReceivableAccountId: account('fr_pcg_recv_pos'),
    incomeCurrencyExchangeAccountId: account('pcg_766'),
    expenseCurrencyExchangeAccountId: account('pcg_666'),
    accountJournalSuspenseAccountId: account('pcg_471'),
    accountJournalEarlyPayDiscountLossAccountId: account('pcg_665'),
    accountJournalEarlyPayDiscountGainAccountId: account('pcg_765'),
    deferredExpenseAccountId: account('pcg_486'),
    deferredRevenueAccountId: account('pcg_487'),
    l10nFrRoundingDifferenceLossAccountId: account('pcg_4768'),
    l10nFrRoundingDifferenceProfitAccountId: account('pcg_4778'),
    accountSaleTaxId: tax('tva_normale'),
    accountPurchaseTaxId: tax('tva_acq_normale'),
    expenseAccountId: account('pcg_607_account'),
    incomeAccountId: account('pcg_707_account'),
    receivableAccountId: account('fr_pcg_recv'),
    payableAccountId: account('fr_pcg_pay'),
    downpaymentAccountId: account('pcg_4191'),
    accountStockValuationId: account('pcg_31_account'),
  },
  fr_asso: {
    accountFiscalCountryId: country('base.fr'),
    bankAccountCodePrefix: literal('512'),
    cashAccountCodePrefix: literal('53'),
    transferAccountCodePrefix: literal('58'),
    incomeCurrencyExchangeAccountId: account('pcg_766'),
    expenseCurrencyExchangeAccountId: account('pcg_666'),
    accountJournalSuspenseAccountId: account('pcg_471'),
    accountJournalEarlyPayDiscountLossAccountId: account('pcg_665'),
    accountJournalEarlyPayDiscountGainAccountId: account('pcg_765'),
    deferredExpenseAccountId: account('pcg_486'),
    deferredRevenueAccountId: account('pcg_487'),
    l10nFrRoundingDifferenceLossAccountId: account('pcg_658'),
    l10nFrRoundingDifferenceProfitAccountId: account('pcg_758'),
    accountSaleTaxId: tax('tva_normale'),
    accountPurchaseTaxId: tax('tva_acq_normale'),
    expenseAccountId: account('pcg_607_account'),
    incomeAccountId: account('pcg_707_account'),
    receivableAccountId: account('pcg_411_account'),
    payableAccountId: account('pcg_401_account'),
    downpaymentAccountId: account('pcg_4191'),
    accountStockValuationId: account('pcg_31_account'),
  },
  gf: {},
  gp: {},
  mc: {},
  mq: {},
  re: {},
  yt: {},
};

/** `_get_fr_account_journal`: only the `fr` template declares journal defaults. */
export const FR_JOURNAL_DEFAULTS: Readonly<
  Record<string, Readonly<Record<string, FrTemplateFieldValues>>>
> = {
  fr: {
    sale: { refundSequence: literal(true) },
    purchase: { refundSequence: literal(true) },
  },
};

/** `account.account` defaults shared by the `fr` template. */
export const FR_ACCOUNT_DEFAULTS: Readonly<Record<string, FrTemplateFieldValues>> = {
  pcg_31_account: {
    accountStockExpenseId: account('pcg_601_account'),
    accountStockVariationId: account('pcg_6031'),
  },
};
