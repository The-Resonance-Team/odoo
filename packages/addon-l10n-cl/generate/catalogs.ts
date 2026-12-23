// Generates lib/catalogs.json from l10n_cl's reference data.
import { findAll } from './xml';
import { numberOrNull, readCsv, readXml, refField, textField, writeBundle } from './io';

export async function generateCatalogs(): Promise<void> {
  const uomDoc = await readXml('data/uom_data.xml');
  const uomSiiCodes = findAll(uomDoc, 'record').map((record) => ({
    xmlid: record.attrs.id,
    siiCode: textField(record, 'l10n_cl_sii_code') ?? null,
  }));
  const currencies = (await readCsv('data/res.currency.csv')).map((row) => ({
    xmlid: row.id!,
    currencyCode: row.l10n_cl_currency_code,
    shortName: row.l10n_cl_short_name,
  }));
  const currencyDoc = await readXml('data/res_currency_data.xml');
  const extraCurrencies = findAll(currencyDoc, 'record').map((record) => ({
    xmlid: record.attrs.id,
    name: textField(record, 'name') ?? null,
    symbol: textField(record, 'symbol') ?? null,
    rounding: numberOrNull(textField(record, 'rounding')),
    position: textField(record, 'position') ?? null,
    unitLabel: textField(record, 'currency_unit_label') ?? null,
    shortName: textField(record, 'l10n_cl_short_name') ?? null,
    currencyCode: textField(record, 'l10n_cl_currency_code') ?? null,
  }));
  const countryCustomsCodes = (await readCsv('data/res.country.csv')).map((row) => ({
    xmlid: row.id!,
    customsCode: row.l10n_cl_customs_code,
  }));
  const partnerDoc = await readXml('data/res_partner.xml');
  const referencePartners = findAll(partnerDoc, 'record').map((record) => ({
    xmlid: record.attrs.id,
    name: textField(record, 'name') ?? null,
    taxpayerType: textField(record, 'l10n_cl_sii_taxpayer_type') ?? null,
    vat: textField(record, 'vat') ?? null,
    countryXmlid: refField(record, 'country_id') ?? null,
  }));
  if (
    uomSiiCodes.length !== 6 ||
    currencies.length !== 27 ||
    extraCurrencies.length !== 3 ||
    countryCustomsCodes.length !== 167 ||
    referencePartners.length !== 3
  ) {
    throw new Error(
      'catalog counts drifted: ' +
        JSON.stringify([
          uomSiiCodes.length,
          currencies.length,
          extraCurrencies.length,
          countryCustomsCodes.length,
          referencePartners.length,
        ]),
    );
  }
  await writeBundle('catalogs.json', {
    provenance: {
      sources: [
        'addons/l10n_cl/data/uom_data.xml',
        'addons/l10n_cl/data/res.currency.csv',
        'addons/l10n_cl/data/res_currency_data.xml',
        'addons/l10n_cl/data/res.country.csv',
        'addons/l10n_cl/data/res_partner.xml',
      ],
    },
    uomSiiCodes,
    currencies,
    extraCurrencies,
    countryCustomsCodes,
    referencePartners,
  });
}
