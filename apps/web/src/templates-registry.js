// Registers the Odoo XML templates with the web client template service.
//
// Odoo's asset pipeline compiles the XML files into registration calls at
// build time. Here every XML file is imported raw and parsed in the browser,
// in the asset bundle order (src/generated/assets.json), keeping the templates
// byte-for-byte identical to the copied source.
import { registerTemplate, registerTemplateExtension } from '@web/core/templates';

import { registerTemplateFile } from './template-registration';

import assets from './generated/assets.json';

const files = import.meta.glob('../web/**/*.xml', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const parser = new DOMParser();
const registered = new Set();
const sink = { registerTemplate, registerTemplateExtension };

/**
 * Registers the Odoo templates of the given app-relative XML paths, in order.
 * Called at boot for the backend bundle and by asset-templates.<bundle>.js
 * when the client loads another bundle; a file is registered once.
 */
export function registerTemplateFiles(paths) {
  for (const path of paths) {
    if (registered.has(path)) continue;
    const xml = files['../' + path];
    if (xml === undefined) continue;
    const document = parser.parseFromString(xml, 'text/xml');
    registerTemplateFile(document, path, sink, registered);
  }
}

registerTemplateFiles(assets.templates);
