/**
 * Pure port of the tax-template half of the Belgian POS restaurant addon:
 * `account.chart.template._get_be_pos_restaurant_account_tax`
 * (l10n_be_pos_restaurant/models/template_be.py:9-17) and the helpers it
 * calls: `_parse_csv` (account/models/chart_template.py:1346-1400),
 * `_get_tag_mapper` (:1287-1335) and `_deref_account_tags` (:1337-1344).
 *
 * CSV text reading and ORM loading are not ported: rows arrive as header to
 * cell objects and the result is plain values.
 */
import { BePosRestaurantError } from './errors';

/** One template CSV row: column header to raw cell text. */
export type CsvRow = Readonly<Record<string, string>>;

/**
 * Field kinds `_parse_csv` distinguishes (chart_template.py:1351-1363):
 * boolean/integer/float go through Python `ast.literal_eval`, char is
 * stripped, anything else is kept as text.
 */
export type TemplateFieldKind = 'boolean' | 'integer' | 'float' | 'char' | 'other';

/**
 * Field kinds by field name. A relational path is keyed
 * `<path>.<field>` (for example `repartition_line_ids.factor_percent`),
 * mirroring the per-model `_fields` lookup of the Odoo loop.
 */
export type TemplateFieldKinds = Readonly<Record<string, TemplateFieldKind>>;

/** A parsed `Command.create({'field': value})`.
 * The Odoo `(0, 0, values)` tuple is represented by its values.
 */
export interface TemplateCreateCommand {
  readonly command: 'create';
  readonly values: Record<string, TemplateValue>;
}

/** A parsed `Command.set(values)`, the Odoo `(6, 0, values)` tuple. */
export interface TemplateSetCommand {
  readonly command: 'set';
  /** Tag ids, or xmlid strings still to resolve (chart_template.py:641-646). */
  readonly values: readonly (number | string)[];
}

export type TemplateCommand = TemplateCreateCommand | TemplateSetCommand;

export type TemplateValue = string | number | boolean | readonly TemplateCommand[];

export type TemplateRecordValues = Record<string, TemplateValue>;
export type TemplateRecords = Record<string, TemplateRecordValues>;

/** Separator of tags in a CSV cell (chart_template.py:33). */
export const TAX_TAG_DELIMITER = '||';

/** Python `ast.literal_eval` for the scalar forms a template CSV uses. */
function literalEval(value: string): string | number | boolean {
  if (value === 'True') return true;
  if (value === 'False') return false;
  const text = value.trim();
  if (/^[+-]?\d+$/.test(text)) return Number.parseInt(text, 10);
  if (/^[+-]?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?$/.test(text)) return Number(text);
  throw new BePosRestaurantError('invalid_csv_literal', `invalid_csv_literal: ${value}`);
}

/** `_parse_csv.evaluate` (chart_template.py:1351-1363). */
function evaluate(key: string, value: string, kind: TemplateFieldKind | undefined): TemplateValue {
  if (!value) return value;
  if (key.includes('@')) return value;
  if (key.includes('/')) return [];
  if (kind === 'boolean' || kind === 'integer' || kind === 'float') {
    return literalEval(value);
  }
  if (kind === 'char') return value.trim();
  return value;
}

/**
 * `_parse_csv` for one model (chart_template.py:1346-1400).
 *
 * - a row with an `id` column starts (or reopens) that record; only known
 *   model fields and `@` translation columns are copied, and empty cells are
 *   skipped so the Odoo model default applies;
 * - a row without an id appends to the last record's one2many paths: each
 *   path gets one `Command.create` per row, and its cells fill that command.
 *
 * The file reading and the parent-template merge are the caller's. A
 * continuation row before any id row raises instead of Odoo's NameError.
 */
export function parseTemplateCsv(
  rows: readonly CsvRow[],
  fieldKinds: TemplateFieldKinds,
): TemplateRecords {
  const records = new Map<string, Map<string, TemplateValue>>();
  let current: Map<string, TemplateValue> | null = null;
  for (const row of rows) {
    const rowId = row['id'] ?? '';
    if (rowId) {
      const values = records.get(rowId) ?? new Map<string, TemplateValue>();
      records.set(rowId, values);
      current = values;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value) continue;
        if (!key.includes('@') && fieldKinds[key] === undefined) continue;
        values.set(key.split('/')[0] as string, evaluate(key, value, fieldKinds[key]));
      }
    }
    const hasRelationalValue = Object.entries(row).some(
      ([key, value]) => key.includes('/') && value,
    );
    if (current === null) {
      if (hasRelationalValue) {
        throw new BePosRestaurantError(
          'orphan_template_row',
          'orphan_template_row: a continuation row has no preceding id row',
        );
      }
      continue;
    }
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const parts = key.split('/');
      const field = parts.pop() as string;
      const path = parts.join('/');
      let commands = current.get(path);
      if (!Array.isArray(commands)) {
        commands = [];
        current.set(path, commands);
      }
      const list = commands as TemplateCreateCommand[];
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        list.push({ command: 'create', values: {} });
      }
      const last = list[list.length - 1] as TemplateCreateCommand;
      last.values[field] = evaluate(field, value, fieldKinds[`${path}.${field}`]);
    }
  }
  return Object.fromEntries(
    [...records].map(([xmlid, values]) => [xmlid, Object.fromEntries(values)]),
  );
}

/** An `account.account.tag` the mapper can find, already searched by the caller. */
export interface AccountTag {
  readonly id: number;
  readonly name: string;
}

/** A mapped tag: an id, or an xmlid string the loader resolves later. */
export type TagReference = number | string;

/** `_get_tag_mapper` result: tag names to mapped references. */
export type TagMapper = (tags: readonly string[]) => readonly TagReference[];

export interface TagMapperOptions {
  /** `ir.module.module._get(module)` existence, for the xmlid pass-through. */
  readonly moduleExists?: (module: string) => boolean;
  /** `ignore_missing_tags` context: skip instead of raising. */
  readonly ignoreMissingTags?: boolean;
  /** Observes every skipped tag when ignoring, like the `_logger.error`. */
  readonly onMissingTag?: (tag: string) => void;
}

/** Odoo's tag-name normalization: `re.sub(r'\s+', ' ', tag.strip())`. */
function normalizeTag(tag: string): string {
  return tag.trim().replace(/\s+/g, ' ');
}

const XMLID_TAG = /^(\w+)\.\w+$/;

/**
 * `_get_tag_mapper` (chart_template.py:1287-1335) over an already searched
 * tag list (the caller keeps the Odoo search: taxes applicability, country,
 * `active_test=False`, `lang='en_US'`).
 *
 * A `module.xmlid` whose module exists is passed through unchanged; every
 * other tag is normalized and looked up by name. A missing tag raises
 * `missing_tax_tag` (Odoo raises a RedirectWarning) unless
 * `ignoreMissingTags` is set, in which case it is skipped and reported.
 */
export function createTagMapper(
  tags: readonly AccountTag[],
  options: TagMapperOptions = {},
): TagMapper {
  const idByName = new Map<string, number>();
  for (const tag of tags) idByName.set(normalizeTag(tag.name), tag.id);
  return (names) => {
    const mapped: TagReference[] = [];
    for (const name of names) {
      const match = XMLID_TAG.exec(name);
      if (match && options.moduleExists?.(match[1] as string)) {
        mapped.push(name);
        continue;
      }
      const normalized = normalizeTag(name);
      const id = idByName.get(normalized);
      if (id !== undefined) {
        mapped.push(id);
        continue;
      }
      if (options.ignoreMissingTags) {
        options.onMissingTag?.(normalized);
        continue;
      }
      throw new BePosRestaurantError('missing_tax_tag', `missing tax tag ${normalized}`);
    }
    return mapped;
  };
}

const REPARTITION_FIELDS = [
  'repartition_line_ids',
  'invoice_repartition_line_ids',
  'refund_repartition_line_ids',
] as const;

/**
 * `_deref_account_tags` (chart_template.py:1337-1344): in every tax's
 * repartition commands, a string `tag_ids` cell is split on `||` and
 * replaced by one `Command.set` of the mapped references. Returns new
 * values; Odoo mutates its dict in place.
 */
export function derefAccountTags(taxData: TemplateRecords, mapper: TagMapper): TemplateRecords {
  const result: TemplateRecords = {};
  for (const [xmlid, values] of Object.entries(taxData)) {
    const copy: TemplateRecordValues = { ...values };
    for (const field of REPARTITION_FIELDS) {
      const commands = copy[field];
      if (!Array.isArray(commands)) continue;
      copy[field] = commands.map((command) => {
        if (command.command !== 'create') return command;
        const tags = command.values['tag_ids'];
        if (typeof tags !== 'string') return command;
        const set: TemplateSetCommand = {
          command: 'set',
          values: mapper(tags.split(TAX_TAG_DELIMITER)),
        };
        return {
          command: 'create',
          values: { ...command.values, tag_ids: [set] },
        };
      });
    }
    result[xmlid] = copy;
  }
  return result;
}

/**
 * `_get_be_pos_restaurant_account_tax` (template_be.py:9-17): dereference the
 * tags of every parsed tax first (so a missing tag of a filtered tax still
 * raises, like Odoo), then keep only the taxes whose base `name` is not
 * already in the company tree. Existing-name lookup, translations and the
 * subsequent `_load_data` are the caller's.
 */
export function bePosRestaurantAccountTax(
  taxData: TemplateRecords,
  existingTaxNames: ReadonlySet<string>,
  tagMapper: TagMapper,
): TemplateRecords {
  const dereferenced = derefAccountTags(taxData, tagMapper);
  const result: TemplateRecords = {};
  for (const [xmlid, values] of Object.entries(dereferenced)) {
    const name = values['name'];
    if (typeof name !== 'string') {
      throw new BePosRestaurantError('missing_tax_name', `missing_tax_name: ${xmlid}`);
    }
    if (!existingTaxNames.has(name)) result[xmlid] = values;
  }
  return result;
}
