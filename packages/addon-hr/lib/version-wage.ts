// Pure ports of the Odoo 20 hr.version wage helpers.
// Source: odoo-old/addons/hr/models/hr_version.py
//   _get_contract_wage       :643-652
//   _get_contract_wage_field :654-662
//   _get_normalized_wage     :664-680
//   _get_salary_costs_factor :902-911

/** The field holding the contractual wage; hr_payroll and localizations override it. */
export type ContractWageField = string;

export interface ContractWageVersion {
  /** `version.wage`; an unset Monetary value is False in Odoo, null in SQL. */
  readonly wage: number | null | false;
}

/**
 * _get_contract_wage: the contractual wage, read from the field given by
 * _get_contract_wage_field. An empty recordset gives 0; an unset value stays
 * False, like Odoo's Monetary field.
 */
export function getContractWage(version: ContractWageVersion | null | undefined): number | false {
  if (!version) {
    return 0;
  }
  return version.wage ?? false;
}

/** _get_contract_wage_field: the contractual wage field name ('wage' here). */
export function getContractWageField(): ContractWageField {
  return 'wage';
}

export interface NormalizedWageInput {
  /** `self._get_contract_wage()`. */
  readonly wage: number | false;
  /** Whether `self.resource_calendar_id` is set. */
  readonly hasCalendar: boolean;
  /** `self.resource_calendar_id.hours_per_week`. */
  readonly hoursPerWeek?: number | null;
}

/**
 * _get_normalized_wage: the hourly wage, assuming a monthly wage
 * (`wage * 12 / 52 / hours_per_week`). Without a calendar the wage is
 * returned as is (supposed hourly); with a calendar without hours, 0.
 * hr_payroll overrides this with the real pay frequency.
 */
export function getNormalizedWage(input: NormalizedWageInput): number | false {
  if (input.hasCalendar) {
    if (!input.hoursPerWeek) {
      return 0;
    }
    // Python: False * 12 is 0.
    return (Number(input.wage) * 12) / 52 / input.hoursPerWeek;
  }
  return input.wage;
}

/** _get_salary_costs_factor: the factor turning a monthly wage into a yearly cost. */
export function getSalaryCostsFactor(): number {
  return 12.0;
}
