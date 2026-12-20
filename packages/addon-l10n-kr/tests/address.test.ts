import { describe, expect, test } from 'bun:test';

import { formatKrAddress, KR_ADDRESS_FORMAT, KR_ADDRESS_VIEW_FIELDS } from '@odoo/addon-l10n-kr';

describe('KR address layout (res_country_data.xml)', () => {
  test('the country format is the KR template line for line', () => {
    expect(KR_ADDRESS_FORMAT).toBe(
      '%(country_name)s %(state_name)s\n%(city)s %(street2)s %(street)s %(zip)s',
    );
  });

  test('the form field order is country, state, city, street2, street, zip', () => {
    expect(KR_ADDRESS_VIEW_FIELDS).toEqual([
      'country_id',
      'state_id',
      'city',
      'street2',
      'street',
      'zip',
    ]);
  });

  test('renders country/state then city, building, apartment and ZIP', () => {
    expect(
      formatKrAddress({
        countryName: 'South Korea',
        stateName: 'Seoul',
        city: 'Gangnam-gu',
        street2: '123 Teheran-ro',
        street: 'Tower 5F',
        zip: '06234',
      }),
    ).toBe('South Korea Seoul\nGangnam-gu 123 Teheran-ro Tower 5F 06234');
  });

  test('missing parts collapse like Odoo _display_address', () => {
    expect(
      formatKrAddress({
        stateName: 'Busan',
        city: 'Haeundae-gu',
        street: '1 Centum-daero',
        zip: '48058',
      }),
    ).toBe('Busan\nHaeundae-gu 1 Centum-daero 48058');
    // parent_name has no placeholder in the KR format, and withoutName only
    // clears parent_name, so a lone parent name renders nothing.
    expect(formatKrAddress({ parentName: 'ACME' })).toBe('');
    expect(formatKrAddress({ parentName: 'ACME', city: 'Seoul' }, { withoutName: true })).toBe(
      'Seoul',
    );
  });

  test('without a country the default address format is not used: KR always applies', () => {
    // The KR format is the country format; formatKrAddress never falls back to
    // the generic Odoo default even when countryName is absent.
    expect(formatKrAddress({ city: 'Seoul', zip: '04524' })).toBe('Seoul 04524');
  });
});
