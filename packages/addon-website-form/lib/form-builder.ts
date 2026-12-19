// Pure port of the ir.model.fields website form configuration decisions.
// Source: odoo-old/addons/website/models/website_form.py:172-183 (init),
// :186-232 (_check_if_used_in_website_form), :235-261 (formbuilder_whitelist)
// and :263-266 (website_form_blacklisted). SQL, the ORM search/unlink and the
// group checks stay in the caller.

import { pythonRepr } from './python-values';

/** Error raised where Odoo raises ValueError. */
export class FieldConfigurationError extends Error {}

/** The whitelist guard of formbuilder_whitelist (website_form.py:239-247). */
export function checkFieldsExist(
  modelName: string,
  fields: readonly string[],
  existingFields: Iterable<string>,
): void {
  const existing = new Set(existingFields);
  const unexisting = fields.filter((field) => !existing.has(field));
  if (unexisting.length > 0) {
    throw new FieldConfigurationError(
      'Unable to whitelist field(s) ' +
        pythonRepr(unexisting) +
        ' for model ' +
        pythonRepr(modelName) +
        '.',
    );
  }
}

/**
 * The column default installed by init (website_form.py:172-183): fields are
 * blacklisted (a whitelist) unless explicitly allowed.
 */
export const WEBSITE_FORM_BLACKLISTED_DEFAULT = true;

export interface FormbuilderWhitelistInput {
  model: string;
  fields: readonly string[];
  /** The user has website.group_website_designer. */
  hasDesignerGroup: boolean;
  /** Field names known on the model. */
  existingFields: Iterable<string>;
}

export type FormbuilderWhitelistPlan =
  | { status: 'refused' }
  | { status: 'whitelisted'; model: string; fields: string[] };

/**
 * formbuilder_whitelist (website_form.py:235-261): an empty list or a user
 * without the designer group is refused (Odoo returns False); an unknown
 * field raises ValueError.
 */
export function planFormbuilderWhitelist(
  input: FormbuilderWhitelistInput,
): FormbuilderWhitelistPlan {
  if (input.fields.length === 0 || !input.hasDesignerGroup) {
    return { status: 'refused' };
  }
  checkFieldsExist(input.model, input.fields, input.existingFields);
  return { status: 'whitelisted', model: input.model, fields: [...input.fields] };
}

export interface WebsiteFormView {
  /** record.display_name, shown in the error. */
  displayName: string;
  /** The stored HTML (arch_db or another HTML column). */
  arch: string;
}

export interface ModelFieldRef {
  model: string;
  field: string;
}

export interface WebsiteFormFieldUsage {
  model: string;
  field: string;
  view: string;
}

/**
 * _check_if_used_in_website_form (website_form.py:186-232): the XPath
 * //form[@data-model_name="model"]//*[@name="field"] over each scanned HTML
 * source. Returns the first match in Odoo's iteration order (view, model,
 * field), or null.
 */
export function findWebsiteFormFieldUsage(
  views: readonly WebsiteFormView[],
  fields: readonly ModelFieldRef[],
): WebsiteFormFieldUsage | null {
  const fieldsByModel = new Map<string, Set<string>>();
  for (const reference of fields) {
    const names = fieldsByModel.get(reference.model) ?? new Set<string>();
    names.add(reference.field);
    fieldsByModel.set(reference.model, names);
  }

  for (const view of views) {
    const namedElements = collectNamedElements(view.arch);
    for (const [model, fieldNames] of fieldsByModel) {
      for (const field of fieldNames) {
        const found = namedElements.some(
          (element) => element.name === field && element.modelsInScope.has(model),
        );
        if (found) {
          return { model, field, view: view.displayName };
        }
      }
    }
  }
  return null;
}

/** The translated ValidationError text (website_form.py:213-220). */
export function formatFieldInUseError(usage: WebsiteFormFieldUsage): string {
  return (
    "The field '" +
    usage.field +
    "' cannot be deleted because it is referenced in a website view.\n" +
    'Model: ' +
    usage.model +
    '\n' +
    'View: ' +
    usage.view
  );
}

interface NamedElement {
  name: string;
  modelsInScope: Set<string>;
}

interface ScannedTag {
  closing: boolean;
  tag: string;
  attributes: Map<string, string>;
  selfClosing: boolean;
}

/**
 * Collects elements carrying a name attribute together with every
 * data-model_name form ancestor, matching the //form[...]//* scope.
 */
function collectNamedElements(arch: string): NamedElement[] {
  const elements: NamedElement[] = [];
  const formModels: string[] = [];
  for (const tag of scanTags(arch)) {
    if (tag.tag === 'form') {
      if (tag.closing) {
        formModels.pop();
      } else {
        formModels.push(tag.attributes.get('data-model_name') ?? '');
        if (tag.selfClosing) {
          formModels.pop();
        }
      }
      continue;
    }
    if (tag.closing) {
      continue;
    }
    const name = tag.attributes.get('name');
    if (!name) {
      continue;
    }
    const modelsInScope = new Set(formModels.filter(Boolean));
    if (modelsInScope.size > 0) {
      elements.push({ name, modelsInScope });
    }
  }
  return elements;
}

/** A small HTML tag scanner: comments and declarations are skipped, quotes respected. */
function* scanTags(arch: string): Generator<ScannedTag> {
  let index = 0;
  while ((index = arch.indexOf('<', index)) !== -1) {
    if (arch.startsWith('<!--', index)) {
      const end = arch.indexOf('-->', index + 4);
      index = end === -1 ? arch.length : end + 3;
      continue;
    }
    if (arch.startsWith('<!', index) || arch.startsWith('<?', index)) {
      const end = arch.indexOf('>', index);
      index = end === -1 ? arch.length : end + 1;
      continue;
    }
    let cursor = index + 1;
    const closing = arch[cursor] === '/';
    if (closing) {
      cursor += 1;
    }
    const nameMatch = /^[a-zA-Z][\w:-]*/.exec(arch.slice(cursor));
    if (!nameMatch) {
      index += 1;
      continue;
    }
    const tag = nameMatch[0].toLowerCase();
    cursor += nameMatch[0].length;
    let quote: string | null = null;
    let end = cursor;
    for (; end < arch.length; end += 1) {
      const character = arch[end];
      if (quote) {
        if (character === quote) {
          quote = null;
        }
      } else if (character === '"' || character === "'") {
        quote = character;
      } else if (character === '>') {
        break;
      }
    }
    const attributeText = arch.slice(cursor, end);
    yield {
      closing,
      tag,
      attributes: parseAttributes(attributeText),
      selfClosing: /\/\s*$/.test(attributeText),
    };
    index = end + 1;
  }
}

function parseAttributes(text: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
  for (const match of text.matchAll(pattern)) {
    const name = match[1];
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attributes.set(name, decodeEntities(value));
  }
  return attributes;
}

function decodeEntities(value: string): string {
  return value.replace(
    /&(amp|lt|gt|quot|apos|#39|#(\d+)|#x([0-9a-fA-F]+));/g,
    (whole, entity: string, decimal?: string, hex?: string) => {
      if (decimal) {
        return String.fromCodePoint(Number(decimal));
      }
      if (hex) {
        return String.fromCodePoint(Number.parseInt(hex, 16));
      }
      switch (entity.toLowerCase()) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
        case '#39':
          return "'";
        default:
          return whole;
      }
    },
  );
}
