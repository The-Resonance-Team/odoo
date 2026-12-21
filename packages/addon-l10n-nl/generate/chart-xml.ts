/**
 * XML readers for the Dutch chart bundle:
 *   data/account_account_tag.xml  (account.account.tag records)
 *   data/res_country_group.xml    (the l10n_nl.mainland_nl country group)
 */
import type { NlAccountTagBundleRow, NlCountryGroupBundleRow } from '../lib/types';
import { fieldEval, fieldRef, fieldText, recordFields, refsIn, translatedFields } from './odoo-xml';
import { elementsNamed, type XmlElement } from './xml';

export function parseAccountTags(root: XmlElement): NlAccountTagBundleRow[] {
  const rows: NlAccountTagBundleRow[] = [];
  for (const record of elementsNamed(root, 'record')) {
    if (record.attrs['model'] !== 'account.account.tag') continue;
    const key = record.attrs['id'];
    if (!key) throw new Error('account.account.tag record without id');
    const fields = recordFields(record);
    const countryRef = fieldRef(fields, 'country_id');
    if (countryRef !== 'base.nl') throw new Error(`${key}: unexpected country ${countryRef ?? ''}`);
    rows.push({
      xmlid: `l10n_nl.${key}`,
      name: translatedFields(fields, 'name'),
      applicability: fieldText(fields, 'applicability'),
      countryCode: 'NL',
      active: fieldEval(fields, 'active') !== 'False',
    });
  }
  return rows;
}

export function parseCountryGroup(root: XmlElement): NlCountryGroupBundleRow {
  const record = elementsNamed(root, 'record').find(
    (element) => element.attrs['model'] === 'res.country.group',
  );
  if (!record) throw new Error('no res.country.group record');
  const fields = recordFields(record);
  return {
    key: record.attrs['id'] ?? '',
    name: fieldText(fields, 'name'),
    code: fieldText(fields, 'code'),
    countryXmlids: refsIn(fieldEval(fields, 'country_ids') ?? ''),
    excludeStateXmlids: refsIn(fieldEval(fields, 'exclude_state_ids') ?? ''),
  };
}
