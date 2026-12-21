// Pure port of the Peru company decision of l10n_pe.
//
// Source: odoo-old/addons/l10n_pe/models/res_company.py:6-12
// (Odoo 20 @ 67611077d3ee). ORM recordsets and ensure_one stay in the caller.

/**
 * `res.company._localization_use_documents` (res_company.py:9-12): PE uses
 * LATAM documents when its chart template is `pe`, its fiscal country is
 * Peru, or the base implementation says so.
 */
export function localizationUseDocuments(input: {
  readonly chartTemplate: string | null;
  readonly accountFiscalCountryCode: string | null;
  readonly superResult: boolean;
}): boolean {
  return (
    input.chartTemplate === 'pe' || input.accountFiscalCountryCode === 'PE' || input.superResult
  );
}
