// Pure ports of the Odoo 20 account_peppol cross-model helpers.
// Source: odoo-old/addons/account_peppol/models/account_edi_common.py:7-20
//   (_add_logs_import_invoice_ubl_cii, _log_import_invoice_ubl_cii)
// odoo-old/addons/account_peppol/models/account_edi_ubl_xml.py:7-20
//   (_ubl_add_values_supplier)
// odoo-old/addons/account_peppol/models/res_partner.py:303-322
//   (_get_frontend_writable_fields, _domain_peppol_do_not_modify_routing_identifier)
// The ORM values, the records and the logs are the caller's.

/**
 * _add_logs_import_invoice_ubl_cii (account_edi_common.py:7-12): a document
 * UUID prefixes the import log lines.
 */
export function addPeppolLogLines(
  uuid: string | null | undefined,
  logs: readonly string[],
): string[] {
  return uuid ? [`Peppol document UUID: ${uuid}`, ...logs] : [...logs];
}

/**
 * _log_import_invoice_ubl_cii (account_edi_common.py:14-20): the title becomes
 * 'Peppol invoice received' for a Peppol document.
 */
export function getImportInvoiceLogTitle(uuid: string | null | undefined): string | null {
  return uuid ? 'Peppol invoice received' : null;
}

/**
 * _ubl_add_values_supplier (account_edi_ubl_xml.py:7-20): when the company
 * sends through a parent Peppol company, the supplier becomes the parent's
 * commercial partner.
 */
export function resolveUblSupplier<T>(input: {
  readonly supplier: T;
  readonly parentPeppolCompanyId: number | null;
  readonly parentPartnerCommercialId: T;
}): T {
  return input.parentPeppolCompanyId ? input.parentPartnerCommercialId : input.supplier;
}

/** _get_frontend_writable_fields (res_partner.py:303-308): the Peppol routing fields. */
export function getPeppolFrontendWritableFields(base: ReadonlySet<string>): Set<string> {
  return new Set([...base, 'routing_scheme', 'routing_endpoint']);
}

/**
 * _domain_peppol_do_not_modify_routing_identifier (res_partner.py:310-322): the
 * partners of registered companies keep their routing identifier.
 */
export function getPeppolDoNotModifyRoutingIdentifierDomain(
  registeredCompanyPartnerIds: readonly number[],
): (readonly [string, string, unknown])[] {
  return [
    ['routing_scheme', '!=', false],
    ['routing_endpoint', '!=', false],
    ['id', 'in', registeredCompanyPartnerIds],
  ];
}
