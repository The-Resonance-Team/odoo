/** account.account.tag rows from the two Austrian tag data files. */
import { countryCodeOf } from './values';
import { descendantsNamed, elementsNamed, textOf, type XmlElement } from './xml';

export interface GeneratedTag {
  xmlid: string;
  name: string;
  applicability: string;
  color: number | null;
  countryCode: string | null;
}

function xmlFieldValue(field: XmlElement): string | number | boolean | null {
  if (field.attrs['ref']) return field.attrs['ref'];
  const text = textOf(field);
  if (field.attrs['eval'] !== undefined) {
    const raw = field.attrs['eval'];
    if (raw === 'True') return true;
    if (raw === 'False') return false;
    if (/^-?\d+$/.test(raw)) return Number(raw);
    return raw;
  }
  return text === '' ? null : text;
}

/** account_account_tag.xml records, in document order. */
export function xmlTagsFrom(root: XmlElement): GeneratedTag[] {
  return descendantsNamed(root, 'record')
    .filter((record) => record.attrs['model'] === 'account.account.tag')
    .map((record) => {
      const fields: Record<string, string | number | boolean | null> = {};
      for (const field of elementsNamed(record, 'field')) {
        const name = field.attrs['name'];
        if (name) fields[name] = xmlFieldValue(field);
      }
      return {
        xmlid: record.attrs['id'] ?? '',
        name: String(fields['name'] ?? ''),
        applicability: String(fields['applicability'] ?? ''),
        color: typeof fields['color'] === 'number' ? fields['color'] : null,
        countryCode: countryCodeOf(String(fields['country_id'] ?? '')),
      };
    });
}

/** account.account.tag.csv rows, in file order. */
export function csvTagsFrom(rows: Record<string, string>[]): GeneratedTag[] {
  return rows.map((r) => ({
    xmlid: r['id'] ?? '',
    name: r['name'] ?? '',
    applicability: r['applicability'] ?? '',
    color: null,
    countryCode: countryCodeOf(r['country_id/id'] ?? ''),
  }));
}
