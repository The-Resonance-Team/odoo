// Pure port of the mail_tracking extension of mail.compose.message.
// Source: odoo-old/addons/mail_tracking/wizard/mail_compose_message.py
//   _prepare_mail_values_static :13-18
// The composer, its template/view recordsets and the values dict stay in the
// caller.

export interface ComposeMailSourceValues {
  /** mail.compose.message.template_id id; null is the empty recordset. */
  readonly templateId: number | null;
  /** mail.compose.message.source_view_id id; null is the empty recordset. */
  readonly sourceViewId: number | null;
}

export interface ComposeMailStaticValues {
  readonly source_template_id: number | null;
  readonly source_view_id: number | null;
}

/**
 * _prepare_mail_values_static (:13-18): propagates the composer template and
 * source view to the generated mail.message values. An empty recordset's
 * `.id` is Odoo False, kept here as null.
 */
export function computeComposeMailStaticValues(
  values: ComposeMailSourceValues,
): ComposeMailStaticValues {
  return {
    source_template_id: values.templateId,
    source_view_id: values.sourceViewId,
  };
}
