// FBR sandbox scenario preparation decisions.
// Source: odoo-old/addons/l10n_pk_edi/models/res_company.py:82-125
// at Odoo 20 commit 67611077d3ee. Running the scenarios is an HTTP flow and the
// SCENARIOS fixtures are data for it, both out of scope; the payload rewrite and
// the run's bookkeeping decisions are ported here.

export interface PkScenarioCompanyInput {
  readonly testAuthToken: string | false | null;
  /** `company.vat`. */
  readonly vat: string | false | null;
  /** `company.l10n_pk_edi_test_vat`. */
  readonly testVat: string | false | null;
}

/**
 * The required-field check of l10n_pk_edi_run_test_scenarios (models/res_company.py:91-100),
 * in Odoo's order. Odoo raises a UserError listing them; an empty list means it proceeds.
 */
export function missingPkScenarioFields(company: PkScenarioCompanyInput): string[] {
  const missing: string[] = [];
  if (!company.testAuthToken) {
    missing.push('Test Authentication Token');
  }
  if (!company.vat) {
    missing.push('Company Business Identification Number');
  }
  if (!company.testVat) {
    missing.push('Registered Business Identification Number');
  }
  return missing;
}

/**
 * _l10n_pk_edi_prepare_scenario_payload (models/res_company.py:115-125): the
 * seller identifier is the company number without dashes, and only a scenario
 * declaring a Registered buyer carries the registered test number; an
 * Unregistered scenario keeps the fixture's dummy CNIC because FBR resolves the
 * buyer number against its own records.
 */
export function preparePkScenarioPayload(
  jsonPayload: Readonly<Record<string, unknown>>,
  vat: string,
  testVat: string,
): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...jsonPayload };
  payload.sellerNTNCNIC = vat.replaceAll('-', '');
  if (payload.buyerRegistrationType === 'Registered') {
    payload.buyerNTNCNIC = testVat.replaceAll('-', '');
  }
  return payload;
}

/**
 * The whitelist bookkeeping of l10n_pk_edi_run_test_scenarios
 * (models/res_company.py:110-113): at least one successful scenario marks the
 * company whitelisted and a failure never clears it. With no scenarios Odoo
 * returns before touching it, so the current value is kept.
 */
export function pkScenariosWhitelisted(
  current: boolean,
  failedCount: number,
  scenarioCount: number,
): boolean {
  if (scenarioCount === 0) {
    return current;
  }
  return current || failedCount < scenarioCount;
}
