// Odoo 20 source: addons/pos_bancontact_pay/models/pos_config.py,
// models/account_journal.py, models/res_company.py, models/pos_payment.py.

import { SUPPORTED_CURRENCIES } from "./const";
import { isBancontactProvider, isSupportedBancontactCurrency } from "./payment-method";

export type PaymentMethodLike = {
  id: number;
  name?: string;
  paymentProvider: string;
  bancontactUsage?: string | null;
  configIds?: number[];
  journalId?: number | null;
  journalCurrencyName?: string | null;
  companyId?: number | null;
};

export type PosConfigLike = {
  id: number;
  name?: string;
  paymentMethodIds: number[];
};

export function filterDefaultPaymentMethods<T extends PaymentMethodLike>(methods: T[]): T[] {
  return methods.filter(
    (m) => !(isBancontactProvider(m.paymentProvider) && m.bancontactUsage === "sticker"),
  );
}

export function checkBancontactStickerConfigAssignment(
  config: PosConfigLike,
  methodsById: Map<number, PaymentMethodLike>,
): string | null {
  for (const methodId of config.paymentMethodIds) {
    const method = methodsById.get(methodId);
    if (!method) continue;
    if (isBancontactProvider(method.paymentProvider) && method.bancontactUsage === "sticker") {
      const otherConfigIds = (method.configIds ?? []).filter((id) => id !== config.id);
      if (otherConfigIds.length > 0) {
        const otherNames = otherConfigIds
          .map((id) => String(id))
          .join(", ");
        // Odoo uses config names; caller can format nicer message. Keep decision faithful.
        return (
          `The Bancontact sticker payment method '${method.name ?? String(method.id)}' is already assigned to another POS configuration (${otherNames}).
` +
          "A sticker can only be linked to one POS configuration at a time."
        );
      }
    }
  }
  return null;
}

export function checkJournalCurrencyForBancontact(
  journal: {
    name?: string;
    currencyName?: string | null;
    companyCurrencyName: string;
    posPaymentMethods: Array<{ paymentProvider: string }>;
  },
): string | null {
  const journalCurrency = journal.currencyName || journal.companyCurrencyName;
  if (isSupportedBancontactCurrency(journalCurrency)) return null;
  const usedByBancontact = journal.posPaymentMethods.some((pm) => isBancontactProvider(pm.paymentProvider));
  if (!usedByBancontact) return null;
  return (
    `The journal '${journal.name ?? ""}' is used by a Bancontact Pay payment method.\n` +
    "This payment method does not support the journal's currency.\n" +
    `Supported currencies: ${SUPPORTED_CURRENCIES.join(", ")}.`
  );}

export function checkCompanyCurrencyForBancontact(
  company: {
    currencyName: string;
    bancontactMethodsUsingJournalWithoutCurrency: number;
  },
): string | null {
  if (isSupportedBancontactCurrency(company.currencyName)) return null;
  if (company.bancontactMethodsUsingJournalWithoutCurrency > 0) {
    return (
      "A Bancontact Pay payment method is linked to a journal that uses the company's default currency.\n" +
      "This currency is not supported.\n" +
      `Supported currencies: ${SUPPORTED_CURRENCIES.join(", ")}.`
    );
  }
  return null;
}

export function getAdditionalPaymentFields(existing: string[] = []): string[] {
  return [...existing, "bancontact_id"];
}
