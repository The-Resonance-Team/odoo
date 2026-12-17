// sale.order extension (odoo-old/addons/sale_management/models/sale_order.py):
//   _compute_note               :31-36
//   _compute_require_signature  :38-42
//   _compute_prepayment_percent :44-48
//   _compute_validity_date      :50-56
//   _compute_journal_id         :58-62
//   _onchange_sale_order_template_id :66-88
//   _onchange_partner_id        :90-114
//   _get_confirmation_template  :118-120
//   action_confirm              :122-134
//   _prepare_template_order_values :150-173
//
// The ORM calls (template lines, mail sending, create) stay in the caller.
// The English template of the generated name is used (translation not ported).

export interface TemplateNoteInput {
  /** order.note before the compute. */
  readonly currentNote: string;
  /** sale_order_template_id.note in the order partner language. */
  readonly templateNote: string;
  /** odoo.tools.is_html_empty(template.note); the tool is not ported. */
  readonly templateNoteIsEmpty: boolean;
}

/**
 * _compute_note: for an order with a template, a non-empty template note wins;
 * an empty one keeps the order note.
 */
export function computeTemplateNote(input: TemplateNoteInput): string {
  return input.templateNoteIsEmpty ? input.currentNote : input.templateNote;
}

export interface TemplateFieldOverridesInput {
  /** Whether sale_order_template_id is set. */
  readonly hasTemplate: boolean;
  /** The order's super-computed values. */
  readonly requireSignature: boolean;
  readonly prepaymentPercent: number;
  readonly journalId: bigint | null;
  /** sale_order_template_id values. */
  readonly templateRequireSignature: boolean;
  readonly templatePrepaymentPercent: number;
  readonly templateJournalId: bigint | null;
}

export interface TemplateFieldOverrides {
  readonly requireSignature: boolean;
  readonly prepaymentPercent: number;
  readonly journalId: bigint | null;
}

/**
 * _compute_require_signature, _compute_prepayment_percent and
 * _compute_journal_id (:38-62): for an order with a template, the template
 * values replace the order's; without one the order's values are kept.
 */
export function computeTemplateFieldOverrides(
  input: TemplateFieldOverridesInput,
): TemplateFieldOverrides {
  if (!input.hasTemplate) {
    return {
      requireSignature: input.requireSignature,
      prepaymentPercent: input.prepaymentPercent,
      journalId: input.journalId,
    };
  }
  return {
    requireSignature: input.templateRequireSignature,
    prepaymentPercent: input.templatePrepaymentPercent,
    journalId: input.templateJournalId,
  };
}

export interface ValidityDateInput {
  /** order.validity_date before the compute. */
  readonly currentValidityDate: string | null;
  /** fields.Date.context_today(order), as an ISO day. */
  readonly today: string;
  /** sale_order_template_id.number_of_days. */
  readonly numberOfDays: number;
}

/**
 * _compute_validity_date: a positive template duration sets today plus that
 * many days; otherwise the current value is kept.
 */
export function computeTemplateValidityDate(input: ValidityDateInput): string | null {
  if (!(input.numberOfDays > 0)) return input.currentValidityDate;
  const parsed = Date.parse(`${input.today}T00:00:00Z`);
  if (Number.isNaN(parsed)) throw new Error(`invalid date: ${input.today}`);
  return new Date(parsed + input.numberOfDays * 86_400_000).toISOString().slice(0, 10);
}

export type OrderLineCommand = readonly [0, 0, Readonly<Record<string, unknown>>] | readonly [5];

/**
 * _onchange_sale_order_template_id (:75-88): clear the order lines, create one
 * per template line, then force the first created line's sequence to -99 so a
 * first-page resequence does not mix the following pages in.
 */
export function planTemplateOrderLines(
  templateLineValues: readonly Readonly<Record<string, unknown>>[],
): readonly OrderLineCommand[] {
  const commands: OrderLineCommand[] = [
    [5],
    ...templateLineValues.map((values): OrderLineCommand => [0, 0, { ...values }]),
  ];
  const second = commands[1];
  if (commands.length >= 2 && second !== undefined && second[0] === 0) {
    commands[1] = [0, 0, { ...second[2], sequence: -99 }];
  }
  return commands;
}

export interface ComparableOrderLine {
  readonly productId: bigint | null;
  readonly productUomId: bigint | null;
  readonly productUomQty: number;
  readonly displayType: string | false | null;
}

function sameField(
  left: ComparableOrderLine,
  right: ComparableOrderLine,
  field: keyof ComparableOrderLine,
): boolean {
  if (field === 'displayType') return (left[field] || null) === (right[field] || null);
  return left[field] === right[field];
}

/**
 * _onchange_partner_id (:100-114): with a template and unmodified lines (same
 * product, UoM, quantity and display type, same length), the template is
 * reloaded. zip_longest pairs a missing line with undefined, which never
 * matches.
 */
export function areTemplateLinesEquivalent(
  orderLines: readonly ComparableOrderLine[],
  templateLines: readonly ComparableOrderLine[],
): boolean {
  const length = Math.max(orderLines.length, templateLines.length);
  for (let index = 0; index < length; index += 1) {
    const line = orderLines[index];
    const templateLine = templateLines[index];
    if (line === undefined || templateLine === undefined) return false;
    for (const field of ['productId', 'productUomId', 'productUomQty', 'displayType'] as const) {
      if (!sameField(line, templateLine, field)) return false;
    }
  }
  return true;
}

/** _get_confirmation_template: the template mail when set, else the base one. */
export function getConfirmationTemplate(
  templateMailTemplateId: bigint | null,
  baseTemplateId: bigint | null,
): bigint | null {
  return templateMailTemplateId ?? baseTemplateId;
}

export interface TemplateMailInput {
  /** context send_email. */
  readonly sendEmailContext: boolean;
  readonly templateMailTemplateId: bigint | null;
}

/**
 * action_confirm (:122-134): when the confirmation did not send mail and the
 * template has a mail template, that template is sent.
 */
export function shouldSendTemplateMail(input: TemplateMailInput): boolean {
  return !input.sendEmailContext && input.templateMailTemplateId !== null;
}

export interface TemplateOrderValuesInput {
  readonly orderName: string;
  readonly companyId: bigint | null;
  readonly currencyId: bigint | null;
  readonly journalId: bigint | null;
  readonly note: string;
  readonly requireSignature: boolean;
  readonly prepaymentPercent: number;
  /** Command.create(line._prepare_template_line_values()) per saveable line. */
  readonly templateLineCommands: readonly (readonly [0, 0, Readonly<Record<string, unknown>>])[];
}

/**
 * _prepare_template_order_values: the create values of a quotation template
 * saved from an order, including the created lines.
 */
export function prepareTemplateOrderValues(
  input: TemplateOrderValuesInput,
): Record<string, unknown> {
  return {
    name: `Template from ${input.orderName}`,
    company_id: input.companyId,
    currency_id: input.currencyId,
    journal_id: input.journalId,
    note: input.note,
    require_signature: input.requireSignature,
    prepayment_percent: input.prepaymentPercent,
    sale_order_template_line_ids: input.templateLineCommands.map((command) => [
      0,
      0,
      { ...command[2] },
    ]),
  };
}
