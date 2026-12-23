// Pure project/task naming of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/sale_order_line.py
//   _timesheet_create_project            :199-244
//   _timesheet_create_task_prepare_values :251-275
// and wizard/project_template_create_wizard.py :63-91,
// models/sale_order.py :182-217 (default project name).
// The caller creates and writes the records; these functions only compose the
// names and descriptions.

export interface NamingProduct {
  readonly displayName: string;
  readonly defaultCode: string | null;
  readonly name: string;
}

export interface SaleLineShortName {
  readonly name: string;
  /** `<br/>`-joined remaining name parts, or null when Odoo sets no description. */
  readonly description: string | null;
}

/**
 * The shared block of `_timesheet_create_project` (:221-231) and
 * `action_create_project_from_so` (wizard :74-83): drop the product display
 * name from the first line, then use the single remaining part as the short
 * name or fall back to the product code and name, keeping the rest as the
 * description.
 */
export function computeSaleLineShortName(name: string, product: NamingProduct): SaleLineShortName {
  const parts = name.split('\n');
  if (parts.length > 0 && parts[0] === product.displayName) {
    parts.shift();
  }
  if (parts.length === 1 && parts[0]) {
    return { name: parts[0], description: null };
  }
  return {
    name: product.defaultCode ? `[${product.defaultCode}] ${product.name}` : product.name,
    description: parts.join('<br/>'),
  };
}

/**
 * `_timesheet_create_task_prepare_values` (sale_order_line.py:258-265): a
 * single non-empty name part is the task title, otherwise the product display
 * name is the title and every part becomes the description.
 */
export function computeTaskTitleAndDescription(
  name: string | null,
  productDisplayName: string,
): { readonly title: string; readonly description: string } {
  const parts = (name || '').split('\n');
  if (parts.length === 1 && parts[0]) {
    return { title: parts[0], description: '' };
  }
  return { title: productDisplayName, description: parts.join('<br/>') };
}

/**
 * `_timesheet_create_task_prepare_values` (:268): a project with a sale line
 * names the task after the line alone; otherwise the sale order name prefixes
 * it (an empty order name keeps the leading separator, as Python's % does).
 */
export function computeTaskName(
  projectHasSaleLine: boolean,
  orderName: string | null,
  title: string,
): string {
  return projectHasSaleLine ? title : `${orderName || ''} - ${title}`;
}

/** `_timesheet_create_project_prepare_values` (:185-187): base project name. */
export function computeBaseProjectName(
  clientOrderRef: string | null,
  orderName: string,
  partnerCompanyName: string,
): string {
  return clientOrderRef
    ? `${clientOrderRef} - ${orderName} - ${partnerCompanyName}`
    : `${orderName} - ${partnerCompanyName}`;
}

/**
 * The name suffix decisions of `_timesheet_create_project`: a project
 * template appends its name (:207-208); otherwise a single service line appends
 * its short name (:232). `saleLineShortName` is null when the order has more
 * than one project-generating line.
 */
export function computeGeneratedProjectName(
  baseName: string,
  templateName: string | null,
  saleLineShortName: string | null,
): string {
  if (templateName !== null) {
    return `${baseName} - ${templateName}`;
  }
  if (saleLineShortName !== null) {
    return `${baseName} - ${saleLineShortName}`;
  }
  return baseName;
}

/**
 * `action_create_project_from_so` (wizard :66-89): the wizard project name.
 * With a template it is the sale order name plus the template name. Without
 * one, a single-line order appends the product template name or the short
 * name; a multi-line order keeps the sale order name.
 */
export function computeWizardProjectName(input: {
  readonly soName: string;
  readonly templateName: string | null;
  readonly singleLine: boolean;
  readonly productTemplateName: string | null;
  readonly saleLineShortName: string | null;
}): string {
  if (input.templateName !== null) {
    return `${input.soName} - ${input.templateName}`;
  }
  if (input.singleLine) {
    return `${input.soName} - ${input.productTemplateName ?? input.saleLineShortName ?? ''}`;
  }
  return input.soName;
}

/** `action_create_project` default name (sale_order.py:205-211). */
export function computeCreateProjectDefaultName(
  orderName: string,
  partnerCommercialCompanyName: string,
): string {
  return `${orderName} - ${partnerCommercialCompanyName}`;
}
