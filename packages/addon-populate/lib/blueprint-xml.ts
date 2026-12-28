// Pure/structural ports of populate blueprint XML helpers.
// Source: odoo-old/addons/populate/utils/xml.py (pinned 67611077d3ee).
// Odoo uses lxml.etree; this module ports the blueprint-specific decisions
// (ensure_root wrapping, parse to operation blocks, import expansion, and
// namespace reference rewriting) over a minimal XML node representation.
// XPath-based template inheritance (apply_inheritance_specs/apply_inheritance)
// is delegated to Odoo in source and is not reimplemented here.

export interface XmlNode {
  readonly tag: string;
  readonly attrs: Record<string, string>;
  readonly children: XmlNode[];
  readonly text: string;
}

export interface BlueprintBlock {
  readonly operation: 'create' | 'write' | 'function';
  readonly model: string;
  readonly fields: Record<string, Record<string, unknown>>;
  readonly values: Record<string, Record<string, unknown>>;
  readonly args?: Record<string, Record<string, unknown>>;
  readonly name?: string;
  readonly count?: number;
  readonly scale?: boolean;
  readonly batched?: boolean;
  readonly id?: string;
  readonly ref?: string;
  readonly domain?: string;
  readonly parallel?: boolean;
  readonly context?: Record<string, unknown>;
}

/**
 * Wrap XML snippets in the `<data>` root expected by blueprint parsing
 * (xml.py:16-40). This is a string-level port of the same structural decision.
 */
export function ensureRoot(xml: string): string {
  const trimmed = xml.trim();
  if (!trimmed) {
    return '<data/>';
  }
  // If it already has a <data ...> root, keep as-is.
  if (/^<data(\s|>|\/>)/.test(trimmed) && /<\/data>\s*$|^<data[^>]*\/>\s*$/.test(trimmed)) {
    return trimmed;
  }
  // Multiple top-level elements or a single non-data root: wrap.
  // Detect multiple roots by seeing if there is content after the first top-level element closes.
  if (hasMultipleRoots(trimmed)) {
    return `<data>${trimmed}</data>`;
  }
  // Single non-data root.
  return `<data>${trimmed}</data>`;
}

function hasMultipleRoots(xml: string): boolean {
  // Minimal heuristic: more than one top-level element start.
  const tags = xml.match(/<([A-Za-z_][\w.-]*)(\s|\/?>)/g);
  if (!tags) return false;
  // If the string parses as one balanced root in our simple scanner, it's single.
  try {
    const nodes = parseXmlNodes(xml);
    return nodes.filter((n) => n.tag !== '#comment').length > 1;
  } catch {
    // Fall back: wrap (same as Odoo catching "Extra content at the end of the document").
    return true;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    attrs[m[1]] = decodeEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

/** Minimal XML parser for blueprint-shaped XML (elements, attrs, comments). */
export function parseXmlNodes(xml: string): XmlNode[] {
  const root: XmlNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let i = 0;
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) break;
    i = lt;
    if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i + 4);
      i = end === -1 ? xml.length : end + 3;
      continue;
    }
    if (xml.startsWith('<?', i) || xml.startsWith('<!', i)) {
      const end = xml.indexOf('>', i + 2);
      i = end === -1 ? xml.length : end + 1;
      continue;
    }
    if (xml.startsWith('</', i)) {
      const end = xml.indexOf('>', i + 2);
      const name = xml.slice(i + 2, end === -1 ? xml.length : end).trim();
      // pop until matching
      for (let s = stack.length - 1; s > 0; s--) {
        if (stack[s].tag === name) {
          stack.splice(s);
          break;
        }
      }
      i = end === -1 ? xml.length : end + 1;
      continue;
    }
    const end = xml.indexOf('>', i + 1);
    if (end === -1) break;
    const selfClose = xml[end - 1] === '/';
    const inner = xml.slice(i + 1, selfClose ? end - 1 : end).trim();
    const space = inner.search(/\s/);
    const tag = space === -1 ? inner : inner.slice(0, space);
    const attrStr = space === -1 ? '' : inner.slice(space + 1);
    const node: XmlNode = { tag, attrs: parseAttrs(attrStr), children: [], text: '' };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) {
      stack.push(node);
    }
    i = end + 1;
  }
  return root.children;
}

function parseBool(value: string): boolean {
  const n = value.trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(n);
}

function parseContext(value: string): Record<string, unknown> {
  // Odoo uses ast.literal_eval for context; support a JSON-like/python-literal-ish subset.
  // Handle simple dict literals with quoted keys/values and numbers/booleans/None.
  const jsonish = value
    .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, s: string) =>
      JSON.stringify(s.replace(/\\'/g, "'")),
    )
    .replace(/\bNone\b/g, 'null')
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\(/g, '[')
    .replace(/\)/g, ']');
  return JSON.parse(jsonish) as Record<string, unknown>;
}

function parseTargetValue(name: string, value: string): unknown {
  if ((name === 'count' || name === 'std') && /^-?\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  return value;
}

/**
 * Convert a blueprint XML definition into JSON operation blocks (xml.py:43-175).
 * Returns Python/Odoo-shaped blocks (same field names/semantics).
 */
export function parseBlueprintXml(xml: string): BlueprintBlock[] {
  const nodes = parseXmlNodes(xml);
  const root = nodes.find((n) => n.tag === 'data') ?? (nodes.length === 1 ? nodes[0] : null);
  const blocksSource = root?.tag === 'data' ? root.children : nodes;
  const out: BlueprintBlock[] = [];

  for (const blockElem of blocksSource) {
    if (!blockElem.tag || blockElem.tag.startsWith('#')) continue;
    const operation = blockElem.tag as BlueprintBlock['operation'];
    if (!['create', 'write', 'function'].includes(operation)) {
      throw new Error(
        `Unsupported populate operation <${operation}>. Expected <create>, <write> or <function>.`,
      );
    }
    if (blockElem.attrs.operation !== undefined) {
      throw new Error(
        `<${operation}> cannot define an 'operation' attribute. The XML element name already defines the operation.`,
      );
    }
    const modelName = blockElem.attrs.model;
    if (!modelName) {
      throw new Error(
        `Missing required 'model' attribute on <${operation}> element. Each <${operation}> must specify the Odoo model name.`,
      );
    }
    if (operation === 'create' && blockElem.attrs.ref !== undefined) {
      throw new Error("<create> cannot define a 'ref' attribute. Use 'id' for create references.");
    }
    if ((operation === 'write' || operation === 'function') && blockElem.attrs.id !== undefined) {
      throw new Error(`<${operation}> cannot define an 'id' attribute. Use 'ref' for targets.`);
    }

    const block: BlueprintBlock = {
      operation,
      model: modelName,
      fields: {},
      values: {},
      ...(operation === 'function' ? { args: {} as Record<string, Record<string, unknown>> } : {}),
    };
    if (operation === 'function' && blockElem.attrs.name) {
      (block as { name?: string }).name = blockElem.attrs.name;
    }
    if (blockElem.attrs.count !== undefined)
      (block as { count?: number }).count = Number.parseInt(blockElem.attrs.count, 10);
    if (blockElem.attrs.scale !== undefined)
      (block as { scale?: boolean }).scale = parseBool(blockElem.attrs.scale);
    if (blockElem.attrs.batched !== undefined)
      (block as { batched?: boolean }).batched = parseBool(blockElem.attrs.batched);
    if (operation === 'create') {
      if (blockElem.attrs.id !== undefined) (block as { id?: string }).id = blockElem.attrs.id;
    } else if (blockElem.attrs.ref !== undefined) {
      (block as { ref?: string }).ref = blockElem.attrs.ref;
    }
    if (blockElem.attrs.domain !== undefined)
      (block as { domain?: string }).domain = blockElem.attrs.domain;
    if (blockElem.attrs.parallel !== undefined)
      (block as { parallel?: boolean }).parallel = parseBool(blockElem.attrs.parallel);
    if (blockElem.attrs.context !== undefined)
      (block as { context?: Record<string, unknown> }).context = parseContext(
        blockElem.attrs.context,
      );

    let argIndex = 0;
    for (const child of blockElem.children) {
      const childType = child.tag;
      if (!['field', 'value', 'arg'].includes(childType)) continue;
      let targetName = child.attrs.name;
      if (!targetName) {
        if (childType === 'arg') {
          targetName = String(argIndex);
          argIndex += 1;
        } else {
          throw new Error(
            `Missing required 'name' attribute on <${childType}> element in block for model '${block.model}'. Each <${childType}> must have a 'name'.`,
          );
        }
      } else if (childType === 'arg' && /^\d+$/.test(targetName)) {
        argIndex = Math.max(argIndex, Number.parseInt(targetName, 10) + 1);
      }

      const targetKey =
        childType === 'field' ? 'fields' : childType === 'value' ? 'values' : 'args';
      const bucket =
        (block as unknown as Record<string, Record<string, Record<string, unknown>>>)[targetKey] ??
        {};
      if (bucket[targetName]) {
        throw new Error(
          `Duplicate <${childType}> name '${targetName}' in block for model '${block.model}'.`,
        );
      }
      const targetData: Record<string, unknown> = {};
      for (const [attrName, attrValue] of Object.entries(child.attrs)) {
        if (attrName === 'name') continue;
        targetData[attrName] = parseTargetValue(attrName, attrValue);
      }
      bucket[targetName] = targetData;
      (block as unknown as Record<string, unknown>)[targetKey] = bucket;
    }

    out.push(block);
  }

  return out;
}

/**
 * Expand top-level <import> nodes (xml.py:194-216). `resolveImport` returns a
 * fragment node whose children are inserted.
 */
export function expandImports(
  definition: XmlNode,
  resolveImport: (element: XmlNode) => XmlNode,
): XmlNode {
  // Odoo forbids nested/non-direct-child imports; we enforce the direct-child case.
  const walk = (node: XmlNode, depth: number): void => {
    for (const child of node.children) {
      if (child.tag === 'import' && depth > 0) {
        throw new Error('<import> must be a direct child of <data>.');
      }
      walk(child, depth + 1);
    }
  };
  walk(definition, 0);

  const newChildren: XmlNode[] = [];
  for (const child of definition.children) {
    if (child.tag !== 'import') {
      newChildren.push(child);
      continue;
    }
    const fragment = resolveImport(child);
    for (const imported of fragment.children) {
      newChildren.push(imported);
    }
  }
  return { ...definition, children: newChildren };
}

/**
 * Prefix a fragment's declared IDs and internal refs with `namespace`
 * (xml.py:219-236).
 */
export function namespaceReferences(fragment: XmlNode, namespace: string): XmlNode {
  const declaredIds = new Set<string>();
  for (const block of fragment.children) {
    if (block.tag === 'create' && block.attrs.id) {
      declaredIds.add(block.attrs.id);
    }
  }

  const rewriteNode = (node: XmlNode): XmlNode => {
    const attrs = { ...node.attrs };
    if (node.tag === 'create' && attrs.id && declaredIds.has(attrs.id)) {
      attrs.id = `${namespace}/${attrs.id}`;
    }
    for (const [k, v] of Object.entries(attrs)) {
      if (k !== 'ref' || !v) continue;
      const dot = v.indexOf('.');
      const baseRef = dot === -1 ? v : v.slice(0, dot);
      const rest = dot === -1 ? '' : v.slice(dot);
      if (declaredIds.has(baseRef)) {
        attrs[k] = `${namespace}/${baseRef}${rest}`;
      }
    }
    return { ...node, attrs, children: node.children.map(rewriteNode) };
  };

  return { ...fragment, children: fragment.children.map(rewriteNode) };
}

export function parseXmlRoot(xml: string): XmlNode {
  const nodes = parseXmlNodes(xml);
  const root = nodes.find((n) => n.tag === 'data') ?? nodes[0];
  if (!root) {
    return { tag: 'data', attrs: {}, children: [], text: '' };
  }
  return root;
}
