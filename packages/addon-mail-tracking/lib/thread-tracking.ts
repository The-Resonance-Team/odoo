// Pure ports of the mail_tracking extensions of mail.thread.
// Source: odoo-old/addons/mail_tracking/models/mail_thread.py
//   _get_message_create_valid_field_names :12-17
//   _get_log_valid_parameters :19-23
//   _get_message_parameters_updated_for_rendering :25-43
//   _check_can_update_message_content :45-51
//   _message_create :53-58

export const MESSAGE_CREATE_TRACKING_FIELD_NAMES = [
  'source_template_id',
  'source_view_id',
  'tracking_value_ids',
] as const;

export const LOG_TRACKING_FIELD_NAMES = ['source_template_id', 'source_view_id'] as const;

/**
 * _get_message_create_valid_field_names (:12-17): the base allowed names plus
 * the tracking message fields.
 */
export function getMessageCreateValidFieldNames(base: Iterable<string>): Set<string> {
  return new Set([...base, ...MESSAGE_CREATE_TRACKING_FIELD_NAMES]);
}

/**
 * _get_log_valid_parameters (:19-23): the base parameters plus the message
 * source fields.
 */
export function getLogValidParameters(base: Iterable<string>): Set<string> {
  return new Set([...base, ...LOG_TRACKING_FIELD_NAMES]);
}

/** ir.ui.view.technical_usage accepted for a posting source view. */
export const MAIL_POST_SOURCE_TECHNICAL_USAGE = 'mail_post_source';

export interface MessageRenderParametersInput<T> {
  /** source_ref, used only in the warning message. */
  readonly sourceRef: string;
  /** mail.template id of source_template; null is the empty recordset. */
  readonly sourceTemplateId: number | null;
  /** ir.ui.view id of source_view; null is the empty recordset. */
  readonly sourceViewId: number | null;
  /** ir.ui.view.technical_usage of source_view, read only when it is set. */
  readonly sourceViewTechnicalUsage?: string | null;
  /** render_values from the base method. */
  readonly renderValues: T;
  /** kwargs from the caller, before the source fields are added. */
  readonly kwargs: Readonly<Record<string, unknown>>;
}

export interface MessageRenderParameters<T> {
  readonly renderValues: T;
  readonly kwargs: Readonly<Record<string, unknown>>;
  /** The untagged-view warning message, or null. */
  readonly warning: string | null;
}

/**
 * _get_message_parameters_updated_for_rendering (:25-43): a template source
 * adds template_id, a view source adds source_view_id and warns when the view
 * is not tagged mail_post_source. The base mail.thread method is the identity
 * (mail_thread.py:3304-3309), so render_values passes through unchanged.
 */
export function computeMessageRenderParameters<T>(
  input: MessageRenderParametersInput<T>,
): MessageRenderParameters<T> {
  const kwargs: Record<string, unknown> = { ...input.kwargs };
  let warning: string | null = null;
  if (input.sourceTemplateId !== null) {
    kwargs.template_id = input.sourceTemplateId;
  }
  if (input.sourceViewId !== null) {
    kwargs.source_view_id = input.sourceViewId;
    if ((input.sourceViewTechnicalUsage ?? null) !== MAIL_POST_SOURCE_TECHNICAL_USAGE) {
      warning = `Using an untagged view ${input.sourceRef} for rendering`;
    }
  }
  return { renderValues: input.renderValues, kwargs, warning };
}

export const MESSAGE_TRACKING_UPDATE_ERROR = 'Messages with tracking values cannot be modified';

/**
 * _check_can_update_message_content (:45-51): messages with tracking values
 * cannot be modified. The base mail.thread check on message_type stays with
 * the caller. Returns the UserError message, or null when the update is
 * allowed.
 */
export function checkCanUpdateMessageContent(hasTrackingValues: boolean): string | null {
  return hasTrackingValues ? MESSAGE_TRACKING_UPDATE_ERROR : null;
}

export interface MessageCreateTrackingValues {
  readonly [key: string]: unknown;
  /** mail.thread tracking values, converted to x2many create commands. */
  readonly tracking_values?: readonly Readonly<Record<string, unknown>>[] | null;
}

/**
 * _message_create (:53-58): tracking_values becomes tracking_value_ids as
 * [0, 0, values] commands. The tracking_values key stays; the base method
 * silently ignores it (_get_message_create_ignore_field_names).
 */
export function planMessageCreateTracking(
  valuesList: readonly MessageCreateTrackingValues[],
): readonly Readonly<Record<string, unknown>>[] {
  return valuesList.map((values) => ({
    ...values,
    tracking_value_ids: (values.tracking_values ?? []).map(
      (trackingValues) => [0, 0, trackingValues] as const,
    ),
  }));
}
