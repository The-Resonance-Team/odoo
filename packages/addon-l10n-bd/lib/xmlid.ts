type CompanyId = number | bigint;

/**
 * Company-scoped xmlid of a chart-template record (chart_template.py:1266-1270).
 * A reference that already contains a dot is a full xmlid and is returned
 * unchanged; a bare one belongs to the `account` module and is prefixed with the
 * company id (`cash` -> `account.1_cash` for company 1).
 */
export function bdCompanyXmlid(xmlid: string, companyId: CompanyId): string {
  if (xmlid.includes('.')) return xmlid;
  return `account.${companyId}_${xmlid}`;
}

/**
 * The xmlids `ref` tries, in order (chart_template.py:1272-1277): the current
 * company's record first, then the root company's when the two differ. The
 * caller resolves the first candidate that exists.
 */
export function bdRefCandidates(
  xmlid: string,
  companyId: CompanyId,
  rootCompanyId: CompanyId,
): readonly string[] {
  const companyRef = bdCompanyXmlid(xmlid, companyId);
  const rootRef = bdCompanyXmlid(xmlid, rootCompanyId);
  return companyRef === rootRef ? [companyRef] : [companyRef, rootRef];
}
