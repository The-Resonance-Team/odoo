import { kunaChartTemplateDefaults } from './template-defaults';

/**
 * Odoo normalizes a chart account code to the template's code_digits width
 * before loading it: f'{code:<0{digits}}' (account/models/chart_template.py:462
 * and :548-553). For l10n_hr_kuna code_digits is '6'
 * (template_hr_kuna.py:13), so a 4- or 5-digit RRIF code is left-aligned and
 * padded on the right with '0': '1050' -> '105000', '14000' -> '140000'.
 *
 * Only active accounts are normalized; the Kuna account CSV has no active
 * column, so every row keeps the ORM default (active).
 */
export function kunaAccountCode(
  code: string,
  codeDigits: string = kunaChartTemplateDefaults().codeDigits,
): string {
  return code.padEnd(Number(codeDigits), '0');
}
