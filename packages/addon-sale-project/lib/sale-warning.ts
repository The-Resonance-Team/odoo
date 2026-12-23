// Pure sale warning text of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/project_project.py :95-109,
// models/project_task.py :106-120 and
// wizard/project_template_create_wizard.py :28-42.
// Odoo uses tools.OrderedSet: the customer's warning comes first, then its
// parent's, and an identical line is only shown once. The group check and the
// translated strings are the caller's; the port receives whether the user is in
// the warning group and the already-resolved partner data.

export interface WarningPartner {
  readonly name: string | null;
  readonly displayName: string;
  readonly parent: WarningPartner | null;
  /** `sale_warn_msg`; null or empty when the partner has no warning. */
  readonly saleWarnMsg: string | null;
}

function warningLine(partner: WarningPartner, message: string): string {
  return `${partner.name || partner.displayName} - ${message}`;
}

/**
 * `_compute_sale_warning_text` (project_project.py:95-109): the joined warning
 * lines, or an empty string without the sale warning group or partner.
 */
export function computeSaleWarningText(
  hasWarningGroup: boolean,
  partner: WarningPartner | null,
): string {
  if (!hasWarningGroup || !partner) {
    return '';
  }
  const warnings: string[] = [];
  if (partner.saleWarnMsg) {
    warnings.push(warningLine(partner, partner.saleWarnMsg));
  }
  const parent = partner.parent;
  if (parent?.saleWarnMsg) {
    const line = warningLine(parent, parent.saleWarnMsg);
    if (!warnings.includes(line)) {
      warnings.push(line);
    }
  }
  return warnings.join('\n');
}
