/**
 * ARCA responsibility types and the decisions that depend on them.
 *
 * The rows are l10n_ar data/l10n_ar_afip_responsibility_type_data.xml; the
 * chart-template pairing is models/account_chart_template.py:11-57 and the
 * company helpers are models/res_company.py:23-38.
 */

export interface ArResponsibilityType {
  /** Full Odoo xmlid (the module prefix is `l10n_ar`). */
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly active: boolean;
}

/**
 * The responsibility rows of the data file. `sequence` is not set in the XML,
 * so every row has the Integer default 0 and this is XML order.
 */
export const AR_RESPONSIBILITY_TYPES: readonly ArResponsibilityType[] = [
  { xmlid: 'l10n_ar.res_IVARI', code: '1', name: 'IVA Responsable Inscripto', active: true },
  {
    xmlid: 'l10n_ar.res_IVARNI',
    code: '2',
    name: '(Depreciado) IVA Responsable no Inscripto',
    active: false,
  },
  { xmlid: 'l10n_ar.res_IVANR', code: '3', name: '(Depreciado) IVA no Responsable', active: false },
  { xmlid: 'l10n_ar.res_IVAE', code: '4', name: 'IVA Sujeto Exento', active: true },
  { xmlid: 'l10n_ar.res_CF', code: '5', name: 'Consumidor Final', active: true },
  { xmlid: 'l10n_ar.res_RM', code: '6', name: 'Responsable Monotributo', active: true },
  { xmlid: 'l10n_ar.res_NOCATEG', code: '7', name: 'Sujeto no Categorizado', active: true },
  { xmlid: 'l10n_ar.res_EXT_Prov', code: '8', name: 'Proveedor del Exterior', active: true },
  { xmlid: 'l10n_ar.res_EXT', code: '9', name: 'Cliente del Exterior', active: true },
  { xmlid: 'l10n_ar.res_IVA_LIB', code: '10', name: 'IVA Liberado – Ley Nº 19.640', active: true },
  {
    xmlid: 'l10n_ar.res_IVARI_AP',
    code: '11',
    name: '(Depreciado) IVA Responsable Inscripto – Agente de Percepción',
    active: false,
  },
  {
    xmlid: 'l10n_ar.res_EVENTUAL',
    code: '12',
    name: '(Depreciado) Pequeño Contribuyente Eventual',
    active: false,
  },
  { xmlid: 'l10n_ar.res_MON_SOCIAL', code: '13', name: 'Monotributista Social', active: true },
  {
    xmlid: 'l10n_ar.res_EVENTUAL_SOCIAL',
    code: '14',
    name: '(Depreciado) Pequeño Contribuyente Eventual Social',
    active: false,
  },
  { xmlid: 'l10n_ar.res_IVA_NO_ALC', code: '15', name: 'IVA No Alcanzado', active: true },
  {
    xmlid: 'l10n_ar.res_MON_Ind',
    code: '16',
    name: 'Monotributo Trabajador / Independiente Promovido',
    active: true,
  },
];

export function responsibilityByXmlid(xmlid: string): ArResponsibilityType | undefined {
  return AR_RESPONSIBILITY_TYPES.find((row) => row.xmlid === xmlid);
}

export function responsibilityByCode(code: string): ArResponsibilityType | undefined {
  return AR_RESPONSIBILITY_TYPES.find((row) => row.code === code);
}

/** _get_ar_responsibility_match (models/account_chart_template.py:11-19). */
export function responsibilityForChartTemplate(chartTemplate: string): string | null {
  const match: Readonly<Record<string, string>> = {
    ar_base: 'l10n_ar.res_RM',
    ar_ex: 'l10n_ar.res_IVAE',
    ar_ri: 'l10n_ar.res_IVARI',
  };
  return match[chartTemplate] ?? null;
}

/** The inverse map used by try_loading (models/account_chart_template.py:44-57). */
export function chartTemplateForResponsibility(responsibilityXmlid: string): string | null {
  const match: Readonly<Record<string, string>> = {
    'l10n_ar.res_RM': 'ar_base',
    'l10n_ar.res_IVAE': 'ar_ex',
    'l10n_ar.res_IVARI': 'ar_ri',
  };
  return match[responsibilityXmlid] ?? null;
}

/** _compute_l10n_ar_company_requires_vat (models/res_company.py:29-33): only RI. */
export function companyRequiresVat(responsibilityCode: string | null | undefined): boolean {
  return responsibilityCode === '1';
}

/**
 * _localization_use_documents (models/res_company.py:35-38): AR charts, an AR
 * fiscal country, or the generic answer.
 */
export function localizationUseDocuments(input: {
  readonly chartTemplate: string | null | undefined;
  readonly fiscalCountryCode: string | null | undefined;
  readonly generic: boolean;
}): boolean {
  return (
    ['ar_base', 'ar_ex', 'ar_ri'].includes(input.chartTemplate ?? '') ||
    input.fiscalCountryCode === 'AR' ||
    input.generic
  );
}

/** onchange_country (models/res_company.py:23-27): AR companies round globally. */
export function roundingMethodForCountry(
  countryCode: string | null | undefined,
): 'round_globally' | null {
  return countryCode === 'AR' ? 'round_globally' : null;
}
