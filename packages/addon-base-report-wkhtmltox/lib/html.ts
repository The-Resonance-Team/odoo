// Pure ports of the HTML tree handling in base_report_wkhtmltox.
// Source: odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py
//   _split_table             :27-45
//   _prepare_wkhtmltopdf_html :157-238 (the lxml tree part only)
// The caller parses HTML into `HtmlElement` and serializes it back; lxml,
// QWeb rendering and the report records stay outside this package.

/**
 * A minimal element tree, like lxml's elements: attributes, the text before
 * the first child element, and element children only (tails are the caller's).
 */
export interface HtmlElement {
  tag: string;
  attributes: Record<string, string>;
  /** Text before the first child element, like lxml's `element.text`. */
  text: string;
  children: HtmlElement[];
}

interface TableEntry {
  readonly table: HtmlElement;
  readonly parent: HtmlElement | null;
}

function collectTables(root: HtmlElement): TableEntry[] {
  const tables: TableEntry[] = [];
  const walk = (element: HtmlElement, parent: HtmlElement | null): void => {
    if (element.tag === 'table') {
      tables.push({ table: element, parent });
    }
    for (const child of element.children) {
      walk(child, element);
    }
  };
  walk(root, null);
  return tables;
}

/**
 * `_split_table` (:27-45): every table with more than `maxRows` element
 * children is split into sibling tables of at most `maxRows` rows, copying
 * its attributes. The tree is mutated in place, in the document-order
 * snapshot that lxml's `tree.iter('table')` gives.
 */
export function splitTable(tree: HtmlElement, maxRows: number): void {
  if (maxRows <= 0) {
    throw new RangeError('maxRows must be positive');
  }
  for (const { table, parent } of collectTables(tree)) {
    const rows = table.children;
    if (rows.length <= maxRows) {
      continue;
    }
    if (parent === null) {
      throw new Error('Cannot split the root table: it has no parent for its siblings');
    }
    table.children = rows.slice(0, maxRows);
    let previous = table;
    for (let start = maxRows; start < rows.length; start += maxRows) {
      const sibling: HtmlElement = {
        tag: 'table',
        attributes: { ...table.attributes },
        text: '',
        children: rows.slice(start, start + maxRows),
      };
      parent.children.splice(parent.children.indexOf(previous) + 1, 0, sibling);
      previous = sibling;
    }
  }
}

interface FoundDiv {
  readonly element: HtmlElement;
  readonly parent: HtmlElement;
}

// The class token test of the xpath `//div[contains(concat(' ', normalize-space(@class), ' '), ' <token> ')]`.
function hasClassToken(element: HtmlElement, token: string): boolean {
  if (element.tag !== 'div') {
    return false;
  }
  const normalized = (element.attributes['class'] ?? '').split(/\s+/).filter(Boolean).join(' ');
  return ` ${normalized} `.includes(` ${token} `);
}

function findDivsWithClass(root: HtmlElement, token: string): FoundDiv[] {
  const found: FoundDiv[] = [];
  const walk = (parent: HtmlElement): void => {
    for (const child of [...parent.children]) {
      if (hasClassToken(child, token)) {
        found.push({ element: child, parent });
      }
      walk(child);
    }
  };
  walk(root);
  return found;
}

function findFirst(root: HtmlElement, tag: string): HtmlElement | null {
  const pending: HtmlElement[] = [root];
  while (pending.length > 0) {
    const element = pending.pop() as HtmlElement;
    if (element.tag === tag) {
      return element;
    }
    for (let index = element.children.length - 1; index >= 0; index -= 1) {
      pending.push(element.children[index]);
    }
  }
  return null;
}

function createContainer(id: string): HtmlElement {
  return { tag: 'div', attributes: { id }, text: '', children: [] };
}

export interface WkhtmlBodyPart {
  readonly node: HtmlElement;
  readonly lang: string | null;
  readonly resId: number | null;
}

export interface WkhtmlLayoutParts {
  readonly header: HtmlElement;
  readonly footer: HtmlElement;
  readonly bodies: WkhtmlBodyPart[];
  /** Children to serialize as one body when there is no article, else null. */
  readonly fallbackBodyChildren: HtmlElement[] | null;
  readonly specificPaperformatArgs: Record<string, string>;
}

/**
 * `_prepare_wkhtmltopdf_html` (:157-238): the pure tree work. Header and
 * footer divs are moved into their containers in document order (headers
 * first, then footers), each article div becomes a body part with its
 * language and record id when it belongs to `reportModel`, and the root's
 * `data-report-*` attributes are collected. QWeb rendering of each part, the
 * layout lookup and the base URL stay with the caller.
 */
export function extractWkhtmlLayoutParts(
  root: HtmlElement,
  reportModel: string | null = null,
): WkhtmlLayoutParts {
  const main = findFirst(root, 'main');
  if (!main) {
    throw new Error('The report layout has no <main> element');
  }
  let bodyParent = main;
  const header = createContainer('minimal_layout_report_headers');
  const footer = createContainer('minimal_layout_report_footers');
  const containers = [
    ['header', header],
    ['footer', footer],
  ] as const;
  for (const [token, container] of containers) {
    for (const { element, parent } of findDivsWithClass(root, token)) {
      bodyParent = parent;
      const index = parent.children.indexOf(element);
      if (index >= 0) {
        parent.children.splice(index, 1);
      }
      container.children.push(element);
    }
  }

  const bodies: WkhtmlBodyPart[] = [];
  for (const { element } of findDivsWithClass(root, 'article')) {
    const model = element.attributes['data-oe-model'];
    bodies.push({
      node: element,
      lang: element.attributes['data-oe-lang'] ?? null,
      resId:
        model !== undefined && model === reportModel
          ? Number.parseInt(element.attributes['data-oe-id'] ?? '0', 10)
          : null,
    });
  }

  const specificPaperformatArgs: Record<string, string> = {};
  for (const [name, value] of Object.entries(root.attributes)) {
    if (name.startsWith('data-report-')) {
      specificPaperformatArgs[name] = value;
    }
  }

  return {
    header,
    footer,
    bodies,
    fallbackBodyChildren: bodies.length === 0 ? [...bodyParent.children] : null,
    specificPaperformatArgs,
  };
}
