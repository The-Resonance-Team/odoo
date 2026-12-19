import { basename } from './python-path';

export interface AttachmentValues {
  name: string;
  url: string;
  resModel: string;
  type: 'binary';
  public?: true;
}

/** Replace dots and spaces the way Odoo builds xmlids (ir_module.py:290, 300, 319). */
function sanitizeXmlId(value: string): string {
  return value.replaceAll('.', '_').replaceAll(' ', '_');
}

/**
 * Web URL of a static file of an imported module
 * (ir_module.py:286-290): `/{module}/{path under the module}`.
 */
export function staticFileUrl(moduleName: string, relativePath: string): string {
  return `/${moduleName}/${relativePath}`;
}

/**
 * `ir.attachment` values for a static file (ir_module.py:291-299): the file
 * name, the web URL, an `ir.ui.view` binary attachment. Odoo 20 has the
 * `public` field, so static data is marked public.
 */
export function staticAttachmentValues(moduleName: string, relativePath: string): AttachmentValues {
  const url = staticFileUrl(moduleName, relativePath);
  return {
    name: basename(url),
    url,
    resModel: 'ir.ui.view',
    type: 'binary',
    public: true,
  };
}

/** `ir.model.data.name` of a static attachment (ir_module.py:300-304). */
export function attachmentXmlId(urlPath: string): string {
  return `attachment_${sanitizeXmlId(urlPath)}`;
}

/** `ir.model.data.name` of a cloc-excluded static attachment (ir_module.py:305-311). */
export function clocExcludeAttachmentXmlId(urlPath: string): string {
  return `cloc_exclude_attachment_${sanitizeXmlId(urlPath)}`;
}

/**
 * `ir.model.data.name` under `__cloc_exclude__` for a cloc-excluded data
 * record (ir_module.py:257-269): the xmlid with dots replaced by underscores.
 */
export function clocExcludeXmlId(xmlId: string): string {
  return xmlId.replaceAll('.', '_');
}

/**
 * `ir.attachment` values for a translation file
 * (ir_module.py:314-323): `{module}_{lang}.po` at `/{module}/i18n/{lang}.po`.
 */
export function translationAttachmentValues(moduleName: string, lang: string): AttachmentValues {
  return {
    name: `${moduleName}_${lang}.po`,
    url: `/${moduleName}/i18n/${lang}.po`,
    resModel: 'ir.module.module',
    type: 'binary',
  };
}

/** `ir.model.data.name` of a translation attachment (ir_module.py:324-329). */
export function translationAttachmentXmlId(moduleName: string, lang: string): string {
  return sanitizeXmlId(`attachment_${moduleName}_${lang}`);
}

/** An i18n entry is imported only when it is a .po file (ir_module.py:316-318). */
export function isTranslationPoFile(filename: string): boolean {
  return filename.endsWith('.po');
}

/**
 * The language of a .po file: the part before the first dot
 * (ir_module.py:321). Returns null for a non-.po name.
 */
export function poLanguage(filename: string): string | null {
  if (!isTranslationPoFile(filename)) {
    return null;
  }
  return filename.split('.')[0];
}
