// Italian company data for FatturaPA.
//
// Source: odoo-old/addons/l10n_it_edi/models/res_company.py
//   TAX_SYSTEM                        :6-26
//   _check_l10n_it_edi_purchase_journal_id :86-91
//   _check_eco_admin_index            :95-104
//   _check_eco_incorporated           :106-117
//   _check_tax_representative         :119-129
//   _l10n_it_edi_export_check         :157-185
//   _l10n_it_get_edi_company          :195-204

/** A constraint's decision; the ORM layer raises when it is not ok. */
export type ItEdiCheck = { readonly ok: true } | { readonly ok: false; readonly message: string };

const OK: ItEdiCheck = { ok: true };
const fail = (message: string): ItEdiCheck => ({ ok: false, message });

/** TAX_SYSTEM (:6-26): the Tax System selection, code and label. */
export const TAX_SYSTEM: Readonly<Record<string, string>> = {
  RF01: '[RF01] Ordinario',
  RF02: '[RF02] Contribuenti minimi (art.1, c.96-117, L. 244/07)',
  RF04: '[RF04] Agricoltura e attività connesse e pesca (artt.34 e 34-bis, DPR 633/72)',
  RF05: '[RF05] Vendita sali e tabacchi (art.74, c.1, DPR. 633/72)',
  RF06: '[RF06] Commercio fiammiferi (art.74, c.1, DPR  633/72)',
  RF07: '[RF07] Editoria (art.74, c.1, DPR  633/72)',
  RF08: '[RF08] Gestione servizi telefonia pubblica (art.74, c.1, DPR 633/72)',
  RF09: '[RF09] Rivendita documenti di trasporto pubblico e di sosta (art.74, c.1, DPR  633/72)',
  RF10: '[RF10] Intrattenimenti, giochi e altre attività di cui alla tariffa allegata al DPR 640/72 (art.74, c.6, DPR 633/72)',
  RF11: '[RF11] Agenzie viaggi e turismo (art.74-ter, DPR 633/72)',
  RF12: '[RF12] Agriturismo (art.5, c.2, L. 413/91)',
  RF13: '[RF13] Vendite a domicilio (art.25-bis, c.6, DPR  600/73)',
  RF14: '[RF14] Rivendita beni usati, oggetti d’arte, d’antiquariato o da collezione (art.36, DL 41/95)',
  RF15: '[RF15] Agenzie di vendite all’asta di oggetti d’arte, antiquariato o da collezione (art.40-bis, DL 41/95)',
  RF16: '[RF16] IVA per cassa P.A. (art.6, c.5, DPR 633/72)',
  RF17: '[RF17] IVA per cassa (art. 32-bis, DL 83/2012)',
  RF18: '[RF18] Altro',
  RF19: '[RF19] Regime forfettario (art.1, c.54-89, L. 190/2014)',
};

export interface ItEdiCompanyInput {
  readonly id: number;
  readonly rootId: number;
  readonly vat?: string | false | null;
  readonly codiceFiscale?: string | false | null;
  readonly rootVat?: string | false | null;
  readonly rootCodiceFiscale?: string | false | null;
  readonly street?: string | false | null;
  readonly street2?: string | false | null;
  readonly zip?: string | false | null;
  readonly city?: string | false | null;
  readonly countryCode?: string | false | null;
  readonly taxSystem?: string | false | null;
  readonly hasProxyUser?: boolean;
}

/**
 * _l10n_it_get_edi_company (:195-204): a branch with the same VAT and
 * codice fiscale as its root company sends as the root; otherwise the
 * company itself.
 */
export function ediCompany(company: ItEdiCompanyInput): number {
  if (
    company.rootId !== company.id &&
    company.codiceFiscale === company.rootCodiceFiscale &&
    company.vat === company.rootVat
  ) {
    return company.rootId;
  }
  return company.id;
}

/**
 * _l10n_it_edi_export_check (:157-185): one error per incomplete company
 * field, plus the missing proxy user. Keyed like Odoo.
 */
export function companyExportCheck(
  companies: readonly ItEdiCompanyInput[],
): Record<string, { message: string }> {
  const checks = [
    {
      key: 'company_vat_codice_fiscale_missing',
      fields: [['vat', 'codiceFiscale']] as const,
      message: 'Company/ies should have a VAT number or Codice Fiscale.',
    },
    {
      key: 'company_address_missing',
      fields: [['street', 'street2'], ['zip'], ['city'], ['countryCode']] as const,
      message:
        'Company/ies should have a complete address, verify their Street, City, Zipcode and Country.',
    },
    {
      key: 'company_l10n_it_tax_system_missing',
      fields: [['taxSystem']] as const,
      message: 'Company/ies should have a Tax System',
    },
  ];
  const errors: Record<string, { message: string }> = {};
  for (const check of checks) {
    for (const fields of check.fields) {
      if (
        companies.some(
          (company) => !fields.some((field) => company[field as keyof ItEdiCompanyInput]),
        )
      ) {
        errors[`l10n_it_edi_${check.key}`] = { message: check.message };
      }
    }
  }
  if (companies.some((company) => !company.hasProxyUser)) {
    errors['l10n_it_edi_settings_l10n_it_edi_proxy_user_id'] = {
      message: 'You need to set the Codice Fiscale on your company.',
    };
  }
  return errors;
}

/** _check_l10n_it_edi_purchase_journal_id (:86-91). */
export function checkPurchaseJournal(
  journal: { readonly hasDefaultAccount: boolean } | null,
): ItEdiCheck {
  if (journal && !journal.hasDefaultAccount) {
    return fail('The Italian default purchase journal requires a default account.');
  }
  return OK;
}

/** _check_eco_admin_index (:95-104). */
export function checkEcoAdminIndex(company: {
  readonly hasEcoIndex: boolean;
  readonly ecoIndexOffice?: unknown;
  readonly ecoIndexNumber?: string | false | null;
  readonly ecoIndexLiquidationState?: string | false | null;
}): ItEdiCheck {
  if (
    company.hasEcoIndex &&
    (!company.ecoIndexOffice || !company.ecoIndexNumber || !company.ecoIndexLiquidationState)
  ) {
    return fail('All fields about the Economic and Administrative Index must be completed.');
  }
  return OK;
}

/** _check_eco_incorporated (:106-117): share capital and sole shareholder go together. */
export function checkEcoIncorporated(company: {
  readonly hasEcoIndex: boolean;
  readonly ecoIndexShareCapital?: number;
  readonly ecoIndexSoleShareholder?: string | false | null;
}): ItEdiCheck {
  const hasShareHolder = Boolean(
    company.ecoIndexSoleShareholder && company.ecoIndexSoleShareholder !== 'NO',
  );
  if (company.hasEcoIndex && Boolean(company.ecoIndexShareCapital) !== hasShareHolder) {
    return fail(
      'If one of Share Capital or Sole Shareholder is present, then they must be both filled out.',
    );
  }
  return OK;
}

/** _check_tax_representative (:119-129). */
export function checkTaxRepresentative(company: {
  readonly hasTaxRepresentative: boolean;
  readonly representative?: {
    readonly vat?: string | false | null;
    readonly countryCode?: string | false | null;
  } | null;
}): ItEdiCheck {
  if (!company.hasTaxRepresentative) return OK;
  const representative = company.representative;
  if (!representative) return fail('You must select a tax representative.');
  if (!representative.vat) return fail('Your tax representative partner must have a tax number.');
  if (!representative.countryCode)
    return fail('Your tax representative partner must have a country.');
  return OK;
}
