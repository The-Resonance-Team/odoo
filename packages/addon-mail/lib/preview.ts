// Pure port of mail.message._compute_preview.
// Source: odoo-old/addons/mail/models/mail_message.py:326-334.
// The preview is the inner content of the HTML body (odoo/tools/mail.py:
// 597-611) shortened to 190 columns (textwrap.shorten). The docstring says
// 100, the code uses 190; the port follows the code.

import { htmlToInnerContent } from './html';
import { shorten } from './textwrap';

/** _compute_preview (mail_message.py:326-334). */
export function computePreview(body: string | null | undefined): string {
  return shorten(htmlToInnerContent(body), 190);
}
