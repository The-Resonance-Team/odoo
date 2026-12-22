// Pure ports of the Croatian sending decisions of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_move_send.py
//   _check_move_constraints                  :16-40
//   _get_default_invoice_edi_format          :42-46
//   _is_applicable_to_company                :48-52
//   _is_applicable_to_move                  :54-65
//   _hook_if_errors                         :67-75
// and odoo-old/addons/l10n_hr_edi/models/account_move.py:183-190 (the fiscal
// user default inside _post).
//
// Odoo raises UserError/ValidationError from the constraint checks; here the
// first failing message is returned with its Odoo error kind. ORM writes and
// the base checks after super() are the caller's.

import type { MoveType } from '@odoo/addon-account';

export interface HrSendTax {
  readonly taxExigibility: 'on_invoice' | 'on_payment';
  readonly invoiceLegalNotes?: string | null;
}

export interface HrSendLine {
  /** account.move.line.display_type; 'product' is the business line. */
  readonly displayType: string;
  readonly kpdCategoryId?: string | number | null;
  readonly taxes: readonly HrSendTax[];
}

export interface HrMoveConstraintInput {
  readonly countryCode?: string | null;
  readonly operatorName?: string | null;
  readonly operatorOib?: string | null;
  readonly processType?: string | null;
  readonly customerDefinedProcessName?: string | null;
  readonly lines: readonly HrSendLine[];
}

export interface HrConstraintError {
  readonly message: string;
  readonly kind: 'user' | 'validation';
}

/**
 * _check_move_constraints (account_move_send.py:16-40): the Croatian checks
 * in Odoo's order. The first failure wins, exactly as the sequence of any()
 * raises. Returns null when the move passes.
 */
export function hrMoveConstraintError(input: HrMoveConstraintInput): HrConstraintError | null {
  if (input.countryCode !== 'HR') {
    return null;
  }
  if (!input.operatorName) {
    return {
      message: 'Operator label is required for sending invoices in Croatia.',
      kind: 'user',
    };
  }
  if (!input.operatorOib) {
    return {
      message: 'Operator OIB is required for sending invoices in Croatia.',
      kind: 'user',
    };
  }
  const productLines = input.lines.filter((line) => line.displayType === 'product');
  if (input.processType !== 'P4' && productLines.some((line) => !line.kpdCategoryId)) {
    return {
      message:
        'KPD categories must be defined on every invoice line for any Business Process Type other than P4.',
      kind: 'user',
    };
  }
  if (input.processType === 'P99' && !input.customerDefinedProcessName) {
    return {
      message: 'Name of custom business process is required for Business Process Type P99.',
      kind: 'user',
    };
  }
  const exigibilities = new Set(
    productLines.flatMap((line) => line.taxes.map((tax) => tax.taxExigibility)),
  );
  if (exigibilities.size !== 1) {
    return {
      message: 'For Croatia, all VAT taxes on an invoice should either be cash basis or not.',
      kind: 'validation',
    };
  }
  const missingLegalNotes = productLines.some((line) =>
    line.taxes.some((tax) => tax.taxExigibility === 'on_payment' && !tax.invoiceLegalNotes),
  );
  if (missingLegalNotes) {
    return {
      message: 'For Croatia, Legal Notes should be provided for all cash basis taxes.',
      kind: 'validation',
    };
  }
  return null;
}

/**
 * _get_default_invoice_edi_format (account_move_send.py:42-46): sending via
 * MojEracun forces the Croatian UBL format.
 */
export function hrDefaultInvoiceEdiFormat(
  sendingMethods: readonly string[],
  fallback: string,
): string {
  return sendingMethods.includes('mojeracun') ? 'ubl_hr' : fallback;
}

export interface HrMojeracunCompanyInput {
  readonly connectionState?: string | null;
  readonly countryCode?: string | null;
}

/** _is_applicable_to_company (account_move_send.py:48-52) for MojEracun. */
export function hrMojeracunApplicableToCompany(input: HrMojeracunCompanyInput): boolean {
  return input.connectionState === 'active' && input.countryCode === 'HR';
}

export interface HrMojeracunMoveInput {
  readonly company: HrMojeracunCompanyInput;
  /** move.partner_id.commercial_partner_id.vat. */
  readonly partnerVat?: string | null;
  /** move._need_ubl_cii_xml(invoice_edi_format or 'ubl_hr'). */
  readonly needUblCiiXml: boolean;
  /** Boolean(move.ubl_cii_xml_id). */
  readonly hasUblCiiXml: boolean;
  /** move.l10n_hr_mer_document_status. */
  readonly merDocumentStatus?: string | null;
}

/**
 * _is_applicable_to_move (account_move_send.py:54-65) for MojEracun: the
 * company must be connected, the commercial partner must have a VAT number,
 * and either the XML still has to be generated or an existing XML can be
 * resent while the document status is not one of the active MER states.
 */
export function hrMojeracunApplicableToMove(input: HrMojeracunMoveInput): boolean {
  return (
    hrMojeracunApplicableToCompany(input.company) &&
    Boolean(input.partnerVat) &&
    (input.needUblCiiXml ||
      (input.hasUblCiiXml && !['20', '30', '40'].includes(input.merDocumentStatus ?? '')))
  );
}

export interface HrMoveSendData {
  readonly sendingMethods: readonly string[];
  readonly blockingError?: unknown;
}

/**
 * _hook_if_errors (account_move_send.py:67-75): moves that failed while
 * generating a file for MojEracun are marked with MER document status '50'.
 * Returns the affected move keys so the caller can write the status.
 */
export function hrMovesFailedFileGeneration<K>(movesData: ReadonlyMap<K, HrMoveSendData>): K[] {
  const failed: K[] = [];
  for (const [move, moveData] of movesData) {
    if (moveData.sendingMethods.includes('mojeracun') && moveData.blockingError) {
      failed.push(move);
    }
  }
  return failed;
}

export interface HrPostFiscalUserInput {
  readonly countryCode?: string | null;
  readonly moveType: MoveType;
  readonly isSaleDocument: boolean;
  readonly fiscalUserId?: number | null;
  readonly currentUserPartnerId: number;
}

/**
 * _post (account_move.py:183-190): a Croatian sales document without a fiscal
 * user takes the current user's partner before posting.
 */
export function hrPostFiscalUserId(input: HrPostFiscalUserInput): number | null {
  if (input.countryCode === 'HR' && input.isSaleDocument && !input.fiscalUserId) {
    return input.currentUserPartnerId;
  }
  return input.fiscalUserId ?? null;
}
