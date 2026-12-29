// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   EPOS_PAPER_WIDTH_DOTS / EPOS_PAPER_WIDTH_CSS_PX :11-12
//   epos_template :14-25
//   get_print_jobs (epos branch) :73-83

/** Odoo `EPOS_PAPER_WIDTH_DOTS`: ePOS printer paper width in dots. */
export const EPOS_PAPER_WIDTH_DOTS = 576;

/** Odoo `EPOS_PAPER_WIDTH_CSS_PX`: CSS pixel width used for zoom. */
export const EPOS_PAPER_WIDTH_CSS_PX = 272;

/**
 * Odoo ePOS SOAP envelope template.
 *
 * Width and height are embedded as attributes; the image payload is base64.
 */
export function buildEposEnvelope(input: {
  widthDots: number;
  heightDots: number;
  base64Image: string;
}): string {
  return `
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
    <s:Body>
        <epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
            <image width="${input.widthDots}" height="${input.heightDots}" align="center">${input.base64Image}</image>
            <cut type="feed" />
        </epos-print>
    </s:Body>
</s:Envelope>
`;
}

/**
 * Odoo `get_print_jobs` ePOS HTML preparation.
 *
 * wkhtmltoimage renders a standalone file, so the report's relative URLs need a
 * `<base href>`. Odoo also injects a zoom style so the CSS pixel width maps to
 * the printer dot width. Only the first `<head>` is replaced.
 */
export function prepareEposHtml(html: string, baseUrl: string): string {
  const zoom = EPOS_PAPER_WIDTH_DOTS / EPOS_PAPER_WIDTH_CSS_PX;
  return html.replace(
    '<head>',
    `<head><base href="${baseUrl}"/><style>html { zoom: ${zoom} }</style>`,
  );
}

/** The ePOS zoom factor Odoo injects into the rendered HTML. */
export function computeEposZoom(): number {
  return EPOS_PAPER_WIDTH_DOTS / EPOS_PAPER_WIDTH_CSS_PX;
}
