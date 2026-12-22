import { describe, expect, test } from 'bun:test';
import { declarationLinePayload } from '@odoo/addon-l10n-it-edi-doi';

describe('FatturaPA line payload', () => {
  // data/invoice_it_template.xml:5-13.
  test('INTENTO carries the display name and the formatted issue date', () => {
    expect(
      declarationLinePayload(
        { displayName: 'test 2019-threshold 1000', issueDate: '2019-01-01' },
        (date) => date.split('-').reverse().join('/'),
      ),
    ).toEqual({
      tipoDato: 'INTENTO',
      riferimentoTesto: 'test 2019-threshold 1000',
      riferimentoData: '01/01/2019',
    });
  });
});
