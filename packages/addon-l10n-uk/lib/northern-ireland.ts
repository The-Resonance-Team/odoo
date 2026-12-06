import type { Tx } from './types';

/** Taxes and position Odoo's post-load hook activates for Northern Ireland
 * (template_uk.py:48-53). */
export const NI_TAX_XMLIDS: ReadonlySet<string> = new Set(['PT8', 'ST4', 'PT7']);
export const NI_FP_XMLID = 'account_fiscal_position_ni_to_eu_b2b';

/**
 * Odoo's post-load hook (template_uk.py:40-55) activates the NI taxes and
 * position when the company state is one of the Northern Ireland states
 * OR the company country is XI. This schema has no state on Partner, so
 * only the country branch is portable; the state branch is recorded as
 * not supported in docs/diff/tax.md.
 */
export async function isNorthernIrelandCompany(tx: Tx, companyId: bigint): Promise<boolean> {
  const company = await tx.company.findUnique({
    where: { id: companyId },
    select: { partnerId: true },
  });
  if (!company) return false;
  const partner = await tx.partner.findUnique({
    where: { id: company.partnerId },
    select: { countryId: true },
  });
  if (!partner || partner.countryId === null) return false;
  const country = await tx.country.findUnique({
    where: { id: partner.countryId },
    select: { code: true },
  });
  return country?.code === 'XI';
}

/** Activates the NI taxes and position (idempotent). Runs after the links. */
export async function applyNorthernIrelandActivation(
  tx: Tx,
  taxIdByXmlid: ReadonlyMap<string, bigint>,
  fpIdByXmlid: ReadonlyMap<string, bigint>,
): Promise<void> {
  const taxIds = [...NI_TAX_XMLIDS]
    .map((xmlid) => taxIdByXmlid.get(xmlid))
    .filter((id): id is bigint => id !== undefined);
  await Promise.all(
    taxIds.map((id) => tx.accountTax.update({ where: { id }, data: { active: true } })),
  );
  const fpId = fpIdByXmlid.get(NI_FP_XMLID);
  if (fpId !== undefined) {
    await tx.accountFiscalPosition.update({ where: { id: fpId }, data: { active: true } });
  }
}
