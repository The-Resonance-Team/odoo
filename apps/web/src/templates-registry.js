// Registers the Odoo XML templates with the web client template service.
//
// Odoo's asset pipeline compiles the XML files into registration calls at
// build time. Here every XML file is imported raw and parsed in the browser,
// keeping the templates byte-for-byte identical to the copied source.
import { registerTemplate, registerTemplateExtension } from '@web/core/templates';

const files = import.meta.glob('../web/**/*.xml', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const parser = new DOMParser();
const urls = Object.keys(files).sort();
for (const url of urls) {
  const document = parser.parseFromString(files[url], 'text/xml');
  for (const node of document.querySelectorAll('t[t-name]')) {
    const name = node.getAttribute('t-name');
    const inherit = node.getAttribute('t-inherit');
    if (inherit) {
      registerTemplateExtension(inherit, url, node.outerHTML);
    } else {
      registerTemplate(name, url, node.outerHTML);
    }
  }
}
