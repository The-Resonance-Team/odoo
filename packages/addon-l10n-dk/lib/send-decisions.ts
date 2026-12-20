// Pure Nemhandel sending decisions from l10n_dk/models/account_move_send.py
// and wizard/account_move_send_wizard.py. No ORM: moves, partners and
// checkboxes are plain values.
// Sources:
//   account_move_send.py:15-20  _get_default_invoice_edi_format
//   account_move_send.py:22-26  _is_applicable_to_company
//   account_move_send.py:28-40  _is_applicable_to_move
//   account_move_send.py:42-53  _hook_if_errors
//   account_move_send.py:55-110 _call_web_service_after_invoice_pdf_render
//   wizard/account_move_send_wizard.py:12-42 _compute_sending_method_checkboxes
//   wizard/account_move_send_wizard.py:44-53 action_send_and_print

/** _is_applicable_to_company (account_move_send.py:22-26): not rejected. */
export function nemhandelApplicableToCompany(proxyState: string | null): boolean {
  return proxyState !== 'rejected';
}

/**
 * _is_applicable_to_move (account_move_send.py:28-40): the company is
 * applicable, the partner endpoint is valid, and either the XML still has to
 * be generated or an existing one can be re-sent.
 */
export function nemhandelApplicableToMove(input: {
  readonly companyApplicable: boolean;
  readonly partnerVerificationState: string | null;
  readonly needUblCiiXml: boolean;
  readonly hasUblCiiXml: boolean;
  readonly moveState: string | null;
}): boolean {
  return Boolean(
    input.companyApplicable &&
    input.partnerVerificationState === 'valid' &&
    (input.needUblCiiXml ||
      (input.hasUblCiiXml && input.moveState !== 'processing' && input.moveState !== 'done')),
  );
}

export interface SendingMethodCheckbox {
  readonly label: string;
  readonly readonly?: boolean;
  readonly checked?: boolean;
}

/**
 * _compute_sending_method_checkboxes (account_move_send_wizard.py:12-42): a
 * not-verified partner or a partner without VAT disables the Nemhandel
 * checkbox with ' (no VAT)', and test/demo modes append their label.
 */
export function nemhandelSendingMethodCheckbox(input: {
  readonly checkbox: SendingMethodCheckbox;
  readonly partnerVerificationState: string | null;
  readonly partnerHasVat: boolean;
  readonly ediMode: 'demo' | 'test' | 'prod';
}): SendingMethodCheckbox {
  const disableReason =
    input.partnerVerificationState === 'not_verified' || !input.partnerHasVat ? ' (no VAT)' : '';
  const notValid = disableReason ? { readonly: true, checked: false } : {};
  const modeAddendum =
    input.ediMode === 'test' ? ' (Test)' : input.ediMode === 'demo' ? ' (Demo)' : '';
  if (disableReason || modeAddendum) {
    return {
      ...input.checkbox,
      ...notValid,
      label: `${input.checkbox.label}${disableReason}${modeAddendum}`,
    };
  }
  return input.checkbox;
}

export interface SendWizardDecision {
  /** Odoo's UserError message, or null when sending may continue. */
  readonly error: string | null;
  /** The move state Odoo writes before sending, or null when unchanged. */
  readonly moveState: 'to_send' | null;
}

/**
 * action_send_and_print (account_move_send_wizard.py:44-53): sending via
 * Nemhandel requires a valid partner and queues the move.
 */
export function nemhandelSendWizardDecision(input: {
  readonly sendingMethods: readonly string[];
  readonly partnerVerificationState: string | null;
}): SendWizardDecision {
  if (!input.sendingMethods.includes('nemhandel')) {
    return { error: null, moveState: null };
  }
  if (input.partnerVerificationState !== 'valid') {
    return { error: "Partner doesn't have a valid Nemhandel configuration.", moveState: null };
  }
  return { error: null, moveState: 'to_send' };
}

/**
 * _hook_if_errors (account_move_send.py:42-53): moves sent via Nemhandel whose
 * file generation failed are marked 'error'. Returns their ids.
 */
export function nemhandelFailedGenerationMoveIds(
  movesData: readonly {
    readonly moveId: number;
    readonly sendingMethods: readonly string[];
    readonly blockingError: string | null;
  }[],
): number[] {
  return movesData
    .filter((move) => move.sendingMethods.includes('nemhandel') && move.blockingError)
    .map((move) => move.moveId);
}

export type NemhandelDocumentDecision =
  | { readonly kind: 'skip' }
  | {
      readonly kind: 'send';
      /** 'attachment-values' or 'existing-attachment'. */
      readonly xmlSource: 'attachment-values' | 'existing-attachment';
    }
  | { readonly kind: 'error'; readonly error: string };

/**
 * The per-invoice branch of _call_web_service_after_invoice_pdf_render
 * (account_move_send.py:61-92). The builder description is the caller's.
 */
export function nemhandelDocumentDecision(input: {
  readonly sendingMethods: readonly string[];
  readonly identifierType: string | null;
  readonly identifierValue: string | null;
  readonly partnerVerificationState: string | null;
  readonly invoiceEdiFormat: string;
  readonly applicableToMove: boolean;
  readonly hasAttachmentValues: boolean;
  readonly hasUblCiiXml: boolean;
  readonly moveState: string | null;
  readonly builderDescription: string;
}): NemhandelDocumentDecision {
  if (!input.sendingMethods.includes('nemhandel')) {
    return { kind: 'skip' };
  }
  if (!input.identifierType || !input.identifierValue) {
    return { kind: 'error', error: 'The partner is missing Nemhandel Endpoint Type or Value.' };
  }
  if (input.partnerVerificationState !== 'valid') {
    return { kind: 'error', error: 'Please verify partner configuration in partner settings.' };
  }
  if (!input.applicableToMove) {
    return { kind: 'skip' };
  }
  if (input.hasAttachmentValues) {
    return { kind: 'send', xmlSource: 'attachment-values' };
  }
  if (input.hasUblCiiXml && input.moveState !== 'processing' && input.moveState !== 'done') {
    return { kind: 'send', xmlSource: 'existing-attachment' };
  }
  return {
    kind: 'error',
    error: `Errors occurred while creating the EDI document (format: ${input.builderDescription}):`,
  };
}

/** account_move_send.py:96-104: the receiver identification sent to the proxy. */
export function nemhandelReceiverIdentification(input: {
  readonly identifierType: string;
  readonly identifierValue: string;
}): string {
  return `${input.identifierType}:${input.identifierValue}`;
}
