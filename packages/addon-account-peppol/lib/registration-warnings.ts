// Pure ports of the Odoo 20 account_peppol registration warnings.
// Source: odoo-old/addons/account_peppol/wizard/peppol_registration.py:203-248
// (_compute_peppol_warnings). The warning actions are records: the caller
// resolves them.

import { PEPPOL_ERROR_MESSAGES } from './peppol-error-codes';

export interface PeppolWarning {
  readonly level: 'warning' | 'info';
  readonly message: string;
  readonly actionText?: string;
  readonly action?: unknown;
}

export interface PeppolWarningsInput {
  readonly isFrenchCompany: boolean;
  readonly pdpInstalled?: boolean;
  readonly pdpWarningMessage?: string;
  readonly pdpActionName?: string;
  readonly pdpAction?: unknown;
  readonly peppolEas?: string | null;
  readonly peppolEndpoint?: string | null;
  readonly endpointValid?: boolean;
  readonly useParentConnection: boolean;
  readonly smpRegistration: boolean;
  readonly peppolExternalProvider?: string | null;
  readonly kycError?: boolean;
}

/**
 * _compute_peppol_warnings (peppol_registration.py:203-248): the warning map
 * keyed as Odoo does, or null when empty.
 */
export function computePeppolWarnings(
  input: PeppolWarningsInput,
): Record<string, PeppolWarning> | null {
  const warnings: Record<string, PeppolWarning> = {};
  if (input.isFrenchCompany && !input.pdpInstalled) {
    warnings.company_french_warning = {
      level: 'warning',
      message: input.pdpWarningMessage ?? '',
      actionText: input.pdpActionName ?? '',
      action: input.pdpAction,
    };
  }
  if (input.peppolEas && input.peppolEndpoint && input.endpointValid === false) {
    warnings.company_peppol_endpoint_warning = {
      level: 'warning',
      message:
        'The endpoint number might not be correct. Please check if you entered the right identification number.',
    };
  }
  if (
    !input.useParentConnection &&
    input.peppolEas &&
    input.peppolEndpoint &&
    !input.smpRegistration
  ) {
    warnings.company_already_on_smp = {
      level: 'info',
      message:
        `Your company is already registered on an Access Point (${input.peppolExternalProvider ?? ''}) for receiving invoices. ` +
        'We will register you on Odoo as a sender only.',
    };
  }
  if (input.peppolEas === '9925') {
    warnings.be_9925_warning = {
      level: 'warning',
      message:
        'You are about to register with your VAT number. Make sure you register with your ' +
        'Company Registry (BCE/KBO) first to be compliant with the new regulation.',
    };
  }
  if (input.kycError) {
    warnings.kyc_initiation_error = {
      level: 'warning',
      message: PEPPOL_ERROR_MESSAGES.kyc_error ?? '',
    };
  }
  return Object.keys(warnings).length ? warnings : null;
}
