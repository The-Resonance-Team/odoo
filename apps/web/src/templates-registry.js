// Registers the Odoo XML templates with the web client template service.
//
// Odoo's asset pipeline compiles the XML files into registration calls at
// build time. Here every XML file is imported raw and parsed in the browser,
// in the asset bundle order (src/generated/assets.json), keeping the templates
// byte-for-byte identical to the copied source.
import { registerTemplate, registerTemplateExtension } from '@web/core/templates';

import assets from './generated/assets.json';

const files = import.meta.glob('../web/**/*.xml', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const parser = new DOMParser();
for (const path of assets.templates) {
  const xml = files['../' + path];
  if (xml === undefined) continue;
  const document = parser.parseFromString(xml, 'text/xml');
  for (const node of document.querySelectorAll('t[t-name]')) {
    const name = node.getAttribute('t-name');
    const inherit = node.getAttribute('t-inherit');
    if (inherit) {
      registerTemplateExtension(inherit, path, node.outerHTML);
    } else {
      registerTemplate(name, path, node.outerHTML);
    }
  }
}
