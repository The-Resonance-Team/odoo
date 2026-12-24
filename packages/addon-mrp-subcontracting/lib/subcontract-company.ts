// Pure port of Odoo 20 mrp_subcontracting res.company defaults.
// Source: odoo-old/addons/mrp_subcontracting/models/res_company.py (pinned
// 67611077d3ee). The stock.location create and the ir.default write stay with
// the caller.

export interface SubcontractingLocationValues {
  readonly name: string;
  readonly usage: 'internal';
  readonly companyId: bigint;
}

/**
 * _create_subcontracting_location (res_company.py:19-30): the location created
 * for a company, with the caller's translated name.
 */
export function subcontractingLocationValues(
  name: string,
  companyId: bigint,
): SubcontractingLocationValues {
  return { name, usage: 'internal', companyId };
}

export interface SubcontractorLocationDefault {
  readonly model: 'res.partner';
  readonly field: 'property_stock_subcontractor';
  readonly value: bigint;
  readonly companyDependent: true;
}

/**
 * _create_subcontracting_location (res_company.py:26-29): the company default
 * of the subcontractor location field on partners.
 */
export function subcontractorLocationDefault(locationId: bigint): SubcontractorLocationDefault {
  return {
    model: 'res.partner',
    field: 'property_stock_subcontractor',
    value: locationId,
    companyDependent: true,
  };
}
