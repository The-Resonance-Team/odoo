/**
 * Fixes the id fields in import/export field paths and splits the path on
 * '/': `partner_id/.id` is a database id subfield, `partner_id/id` an
 * external id subfield.
 *
 * Odoo 20 source: odoo/orm/models.py:138-151.
 */
export function fixImportExportIdPaths(fieldName: string): string[] {
  const fixedDbId = fieldName.replace(/([^/])\.id/g, '$1/.id');
  const fixedExternalId = fixedDbId.replace(/([^/]):id/g, '$1/id');
  return fixedExternalId.split('/');
}
