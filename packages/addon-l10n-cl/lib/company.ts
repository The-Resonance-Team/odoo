/** The res.company fields _localization_use_documents reads. */
export interface ClLocalizationDocumentsInput {
  readonly chartTemplate: string | null;
  readonly fiscalCountryCode: string | null;
  /** The base-module result this override falls back to. */
  readonly superResult: boolean;
}

/** res_company.py:12-15 `_localization_use_documents`: Chile always uses documents. */
export function localizationUseDocuments(input: ClLocalizationDocumentsInput): boolean {
  return input.chartTemplate === 'cl' || input.fiscalCountryCode === 'CL' || input.superResult;
}
