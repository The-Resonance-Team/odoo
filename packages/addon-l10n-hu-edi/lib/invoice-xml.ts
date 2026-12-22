// The two steps of _l10n_hu_edi_generate_xml (account_move.py:811-816):
// build the template values, then render the NAV 3.0 invoice document.

import { renderHuInvoiceXml } from './invoice-xml-render';
import type { HuXmlInvoice } from './invoice-xml-types';
import { buildHuInvoiceValues } from './invoice-xml-values';

export function generateHuInvoiceXml(invoice: HuXmlInvoice): string {
  return renderHuInvoiceXml(buildHuInvoiceValues(invoice));
}
