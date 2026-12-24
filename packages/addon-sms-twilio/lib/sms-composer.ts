// Pure port of the sms_twilio sms.composer extension.
// Source: odoo-old/addons/sms_twilio/models/sms_composer.py:7-16
// (pinned 67611077d3ee): _prepare_mass_sms_values. The values write and the
// recordset fields stay in the caller.

export interface MassSmsRecordFields {
  readonly id: bigint;
  /** The record's field names, `record._fields`. */
  readonly fields: Iterable<string>;
  readonly companyId?: bigint | null;
  readonly recordCompanyId?: bigint | null;
}

/**
 * `_prepare_mass_sms_values` (:7-16): the company stored on each SMS is the
 * record's company_id when the model has it, else its record_company_id when
 * it has that, else the current company. An unset company field yields null
 * (Odoo False), as `company.id` on an empty recordset does.
 */
export function planMassSmsRecordCompanies(
  records: readonly MassSmsRecordFields[],
  currentCompanyId: bigint,
): Map<bigint, bigint | null> {
  const result = new Map<bigint, bigint | null>();
  for (const record of records) {
    const fields = new Set(record.fields);
    let companyId: bigint | null = currentCompanyId;
    if (fields.has('company_id')) {
      companyId = record.companyId ?? null;
    } else if (fields.has('record_company_id')) {
      companyId = record.recordCompanyId ?? null;
    }
    result.set(record.id, companyId);
  }
  return result;
}
