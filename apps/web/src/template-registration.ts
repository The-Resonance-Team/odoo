/**
 * Registers the direct template blocks of one parsed Odoo XML document in the
 * copied web client's template service.
 *
 * Mirrors `AssetsBundle.xml` and `generate_xml_bundle` from odoo-old at
 * 67611077d3ee: `t-inherit-mode` defaults to `primary` when `t-inherit` is
 * present, so a named inherited block is a separate `registerTemplate` call;
 * only an explicit `t-inherit-mode="extension"` is a
 * `registerTemplateExtension` call (its `t-name` is optional). Invalid modes
 * and missing primary names raise with the source file. Only the direct
 * children of the document's XML wrapper are template blocks, so nested local
 * `t-name` content never becomes a top-level template.
 *
 * The browser DOMParser document and the `@web/core/templates` functions are
 * passed in by templates-registry.js; this module has no DOM dependency.
 */
export interface TemplateNode {
  getAttribute(name: string): string | null;
  readonly outerHTML: string;
}

export interface TemplateDocument {
  readonly documentElement: {
    readonly children: ArrayLike<TemplateNode>;
  };
}

export interface TemplateSink {
  readonly registerTemplate: (name: string, url: string, templateString: string) => unknown;
  readonly registerTemplateExtension: (
    inheritFrom: string,
    url: string,
    templateString: string,
  ) => unknown;
}

type Call = [keyof TemplateSink, string, string, string];

/** Registers one XML file's template blocks, in source order, once per path. */
export function registerTemplateFile(
  document: TemplateDocument,
  path: string,
  sink: TemplateSink,
  registered: Set<string>,
): void {
  if (registered.has(path)) return;
  const calls: Call[] = [];
  const children = document.documentElement.children;
  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    const name = node.getAttribute('t-name');
    const inheritFrom = node.getAttribute('t-inherit');
    const inheritMode = inheritFrom ? (node.getAttribute('t-inherit-mode') ?? 'primary') : null;
    if (inheritMode !== null && inheritMode !== 'primary' && inheritMode !== 'extension') {
      throw new Error(
        `Invalid t-inherit-mode "${inheritMode}" in ${path} (template "${name ?? ''}")`,
      );
    }
    if (inheritMode === 'extension') {
      calls.push(['registerTemplateExtension', inheritFrom!, path, node.outerHTML]);
    } else if (name) {
      calls.push(['registerTemplate', name, path, node.outerHTML]);
    } else {
      throw new Error(`Missing t-name for primary template in ${path}`);
    }
  }
  for (const [method, first, url, templateString] of calls) {
    sink[method](first, url, templateString);
  }
  registered.add(path);
}
