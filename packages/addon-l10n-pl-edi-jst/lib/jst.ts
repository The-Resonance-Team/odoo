// Pure port of the JST-specific values of Odoo 20's l10n_pl_edi_jst.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi_jst/models/account_move.py:9-30
//   odoo-old/addons/l10n_pl_edi_jst/data/fa3_template.xml:4-40
import { displayJstAddress, type JstPartner } from './partner';
import { vatCountryCode, vatNumber } from './vat';

/** The two partners the account.move override reads. */
export interface JstXmlValuesInput {
  /** account.move.commercial_partner_id. */
  readonly commercialPartner: JstPartner;
  /** commercial_partner_id.l10n_pl_parent_lgu, null when unset. */
  readonly parentLgu: JstPartner | null;
}

/**
 * The dictionary updates of _l10n_pl_edi_get_xml_values (account_move.py:9-30).
 * buyer and buyer_address are absent when no parent LGU is set: Odoo leaves
 * the parent's values untouched in that branch.
 */
export interface JstXmlValues {
  readonly buyer?: JstPartner;
  readonly buyer_address?: string;
  readonly jst_subordinate: JstPartner | null;
  readonly jst_subordinate_address: string | null;
}

/**
 * _l10n_pl_edi_get_xml_values (account_move.py:9-30): with a parent LGU the
 * buyer becomes the LGU, its address is the LGU's, and the commercial partner
 * becomes the JST subordinate. Without one only the subordinate keys are
 * cleared. Both addresses use get_address (see displayJstAddress).
 */
export function buildJstXmlValues(input: JstXmlValuesInput): JstXmlValues {
  if (input.parentLgu) {
    return {
      buyer: input.parentLgu,
      buyer_address: displayJstAddress(input.parentLgu),
      jst_subordinate: input.commercialPartner,
      jst_subordinate_address: displayJstAddress(input.commercialPartner),
    };
  }
  return { jst_subordinate: null, jst_subordinate_address: null };
}

/**
 * The JST flag (fa3_template.xml:4-11): 1 when there is a subordinate,
 * 2 otherwise. The template replaces the parent's constant <JST>2</JST>.
 */
export function jstFlag(subordinate: JstPartner | null): '1' | '2' {
  return subordinate ? '1' : '2';
}

/** The Adres block (fa3_template.xml:21-30). */
export interface JstPodmiot3Address {
  readonly kodKraju: string | null;
  readonly adresL1: string;
  readonly adresL2: string | null;
}

/** The DaneKontaktowe block (fa3_template.xml:31-36). */
export interface JstPodmiot3Contact {
  readonly email: string | null;
  readonly telefon: string | null;
}

/** The Podmiot3 block (fa3_template.xml:13-39). */
export interface JstPodmiot3 {
  readonly nip: string | null;
  readonly nazwa: string;
  readonly adres: JstPodmiot3Address | null;
  readonly daneKontaktowe: JstPodmiot3Contact | null;
  readonly rola: '8';
}

/**
 * Podmiot3 (fa3_template.xml:13-39): the subordinate's identification, address,
 * contact and role 8. subordinateAddress is the jst_subordinate_address
 * already built by buildJstXmlValues.
 *
 * NIP is emitted only when the partner has a VAT and its VAT country (or, when
 * the VAT has no country prefix, its country) is PL (line 15). Adres needs a
 * street, zip, city or country (line 21; country_id is represented by
 * countryCode, the only country value the block writes). DaneKontaktowe is
 * emitted when either email or phone is set (line 31); an unset value is an
 * empty element in QWeb, represented as null.
 */
export function buildJstPodmiot3(
  subordinate: JstPartner | null,
  subordinateAddress: string | null,
): JstPodmiot3 | null {
  if (!subordinate) {
    return null;
  }
  const country = vatCountryCode(subordinate.vat) ?? subordinate.countryCode ?? '';
  const nip = subordinate.vat && country === 'PL' ? vatNumber(subordinate.vat) : null;
  const hasAddress = Boolean(
    subordinate.street || subordinate.zip || subordinate.city || subordinate.countryCode,
  );
  const hasContact = Boolean(subordinate.email || subordinate.phone);
  return {
    nip,
    nazwa: subordinate.name,
    adres: hasAddress
      ? {
          kodKraju: subordinate.countryCode ?? null,
          adresL1: subordinateAddress ?? '',
          adresL2: subordinate.street2 || null,
        }
      : null,
    daneKontaktowe: hasContact
      ? { email: subordinate.email ?? null, telefon: subordinate.phone ?? null }
      : null,
    rola: '8',
  };
}
