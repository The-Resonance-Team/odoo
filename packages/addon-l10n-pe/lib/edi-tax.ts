// Pure port of the Peru EDI tax selections of l10n_pe.
//
// Source: odoo-old/addons/l10n_pe/models/account_tax.py:5-41
// (Odoo 20 @ 67611077d3ee). These Selection values feed the e-invoice export;
// the ORM fields and views stay in the caller.

export interface PeSelectionOption {
  readonly value: string;
  readonly label: string;
}

export interface PeSelectionField {
  readonly name: string;
  readonly label: string;
  readonly help: string | null;
  readonly options: readonly PeSelectionOption[];
}

/** `l10n_pe_edi_tax_code` (account_tax.py:8-22): SUNAT tax code. */
export const PE_EDI_TAX_CODE_FIELD: PeSelectionField = {
  name: 'l10n_pe_edi_tax_code',
  label: 'Code',
  help: 'Peru: SUNAT tax code',
  options: [
    { value: '1000', label: 'IGV - General Sales Tax' },
    { value: '1016', label: 'IVAP - Tax on Sale Paddy Rice' },
    { value: '2000', label: 'ISC - Selective Excise Tax' },
    { value: '7152', label: 'ICBPER - Plastic bag tax' },
    { value: '9995', label: 'EXP - Exportation' },
    { value: '9996', label: 'GRA - Free' },
    { value: '9997', label: 'EXO - Exonerated' },
    { value: '9998', label: 'INA - Unaffected' },
    { value: '9999', label: 'OTHERS - Other taxes' },
  ],
};

/** `l10n_pe_edi_unece_category` (account_tax.py:24-35): UN/ECE 5305 code. */
export const PE_EDI_UNECE_CATEGORY_FIELD: PeSelectionField = {
  name: 'l10n_pe_edi_unece_category',
  label: 'UNECE Code',
  help:
    'Peru: Follow the UN/ECE 5305 standard from the United Nations Economic Commission for Europe for more ' +
    'information http://www.unece.org/trade/untdid/d08a/tred/tred5305.html',
  options: [
    { value: 'E', label: 'Exempt from tax' },
    { value: 'G', label: 'Free export item, tax not charged' },
    { value: 'O', label: 'Services outside scope of tax' },
    { value: 'S', label: 'Standard rate' },
    { value: 'Z', label: 'Zero rated goods' },
  ],
};

/** `l10n_pe_edi_isc_type` (account_tax.py:36-41): ISC calculation type. */
export const PE_EDI_ISC_TYPE_FIELD: PeSelectionField = {
  name: 'l10n_pe_edi_isc_type',
  label: 'ISC Type',
  help: 'Used in Selective Consumption Tax to indicate the type of calculation for the ISC.',
  options: [
    { value: '01', label: 'System to value' },
    { value: '02', label: 'Application of the Fixed Amount' },
    { value: '03', label: 'Retail Price System' },
  ],
};

/** The three PE EDI selections, in the order account_tax.py declares them. */
export const PE_EDI_TAX_FIELDS: readonly PeSelectionField[] = [
  PE_EDI_TAX_CODE_FIELD,
  PE_EDI_UNECE_CATEGORY_FIELD,
  PE_EDI_ISC_TYPE_FIELD,
];
