// The address-form rendering values the ID-type selector adds.
//
// Source: odoo-old/addons/l10n_es_website_sale_id_type/controllers/main.py:12-46
// (Odoo 20 @ 67611077d3ee).
import {
  L10N_ES_ID_TYPE_SELECTOR_KEYS,
  esIsIdTypeKey,
  type EsIdTypeMetadata,
  type EsIdTypeSelectorKey,
} from './id-type';

export interface AddressFormValuesInput {
  /** `rendering_values['is_used_as_billing']` (main.py:15). */
  readonly isUsedAsBilling: boolean;
  /** `self.env.company.country_code` (main.py:15). */
  readonly companyCountryCode?: string | null;
  /** `rendering_values['vat_label']` (main.py:19). */
  readonly vatLabel?: string | null;
  /** `_get_all_additional_identifiers_metadata()` (main.py:20). */
  readonly allAdditionalIdentifiersMetadata: Readonly<Record<string, EsIdTypeMetadata>>;
  /** `partner.vat` (main.py:28), where partner is partner_sudo or current_partner (main.py:25). */
  readonly partnerVat?: string | null;
  /** `partner.additional_identifiers` (main.py:28). */
  readonly partnerAdditionalIdentifiers?: Readonly<Record<string, string>> | null;
  /** `rendering_values['partner_additional_identifiers']` (main.py:37-40). */
  readonly renderedAdditionalIdentifiers?: Readonly<Record<string, string>> | null;
}

export interface AddressFormValuesUpdate {
  /** Hidden identifier inputs to render: the selector's own keys are removed (main.py:35-41). */
  readonly partnerAdditionalIdentifiers: Record<string, string>;
  /** Selector options with their metadata, in selector order (main.py:22-24). */
  readonly idTypeMetadata: Record<string, EsIdTypeMetadata>;
  /** The option the form opens on (main.py:29-32). */
  readonly currentKey: EsIdTypeSelectorKey;
  /** The stored value of `currentKey` (main.py:33). */
  readonly currentValue: string | null;
}

/**
 * `_prepare_address_form_values` (main.py:12-46): on a billing address of a
 * Spanish company, build the selector's options and pick the first stored
 * identifier in selector order (VAT first, then the ES documents).
 *
 * Returns null when Odoo would return `rendering_values` unchanged
 * (main.py:15-16): not a billing address, or a non-Spanish company.
 *
 * `self.env._` is not ported: the VAT fallback label is the English `VAT`
 * source string (main.py:19).
 */
export function esIdTypeAddressFormValues(
  input: AddressFormValuesInput,
): AddressFormValuesUpdate | null {
  if (!input.isUsedAsBilling || input.companyCountryCode !== 'ES') {
    return null;
  }

  const allMetadata: Record<string, EsIdTypeMetadata> = {
    vat: { label: input.vatLabel || 'VAT' },
    ...input.allAdditionalIdentifiersMetadata,
  };
  const idTypeMetadata: Record<string, EsIdTypeMetadata> = {};
  for (const key of L10N_ES_ID_TYPE_SELECTOR_KEYS) {
    if (key in allMetadata) {
      idTypeMetadata[key] = allMetadata[key];
    }
  }

  const storedIdentifiers: Record<string, string | null | undefined> = {
    vat: input.partnerVat,
    ...(input.partnerAdditionalIdentifiers ?? {}),
  };
  const currentKey = L10N_ES_ID_TYPE_SELECTOR_KEYS.find((key) => storedIdentifiers[key]) ?? 'vat';
  const currentValue = storedIdentifiers[currentKey] ?? null;

  const partnerAdditionalIdentifiers: Record<string, string> = {};
  for (const [key, value] of Object.entries(input.renderedAdditionalIdentifiers ?? {})) {
    if (!esIsIdTypeKey(key)) {
      partnerAdditionalIdentifiers[key] = value;
    }
  }

  return { partnerAdditionalIdentifiers, idTypeMetadata, currentKey, currentValue };
}
