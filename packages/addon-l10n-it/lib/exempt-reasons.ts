// Italian exoneration codes of l10n_it (source data, not behavior).
//
// Transcribed verbatim from addons/l10n_it/models/account_tax.py:9-35, the
// l10n_it_exempt_reason selection of account.tax. The labels stay in the
// source language (English msgid with Italian legal terms); the it_IT
// translation from i18n/it.po is not ported.
export interface ItExemptReason {
  readonly code: string;
  readonly label: string;
}

/** The selection values in their declared order. */
export const IT_EXEMPT_REASONS: readonly ItExemptReason[] = [
  { code: 'N1', label: '[N1] Escluse ex art. 15' },
  {
    code: 'N2.1',
    label: '[N2.1] Non soggette ad IVA ai sensi degli artt. Da 7 a 7-septies del DPR 633/72',
  },
  { code: 'N2.2', label: '[N2.2] Non soggette - altri casi' },
  { code: 'N3.1', label: '[N3.1] Non imponibili - esportazioni' },
  { code: 'N3.2', label: '[N3.2] Non imponibili - cessioni intracomunitarie' },
  { code: 'N3.3', label: '[N3.3] Non imponibili - cessioni verso San Marino' },
  {
    code: 'N3.4',
    label: "[N3.4] Non imponibili - operazioni assimilate alle cessioni all'esportazione",
  },
  { code: 'N3.5', label: "[N3.5] Non imponibili - a seguito di dichiarazioni d'intento" },
  {
    code: 'N3.6',
    label:
      '[N3.6] Non imponibili - altre operazioni che non concorrono alla formazione del plafond',
  },
  { code: 'N4', label: '[N4] Esenti' },
  { code: 'N5', label: '[N5] Regime del margine / IVA non esposta in fattura' },
  {
    code: 'N6.1',
    label: '[N6.1] Inversione contabile - cessione di rottami e altri materiali di recupero',
  },
  { code: 'N6.2', label: '[N6.2] Inversione contabile - cessione di oro e argento puro' },
  { code: 'N6.3', label: '[N6.3] Inversione contabile - subappalto nel settore edile' },
  { code: 'N6.4', label: '[N6.4] Inversione contabile - cessione di fabbricati' },
  { code: 'N6.5', label: '[N6.5] Inversione contabile - cessione di telefoni cellulari' },
  { code: 'N6.6', label: '[N6.6] Inversione contabile - cessione di prodotti elettronici' },
  {
    code: 'N6.7',
    label: '[N6.7] Inversione contabile - prestazioni comparto edile esettori connessi',
  },
  { code: 'N6.8', label: '[N6.8] Inversione contabile - operazioni settore energetico' },
  { code: 'N6.9', label: '[N6.9] Inversione contabile - altri casi' },
  {
    code: 'N7',
    label:
      '[N7] IVA assolta in altro stato UE (prestazione di servizi di telecomunicazioni, tele-radiodiffusione ed elettronici ex art. 7-octies, comma 1 lett. a, b, art. 74-sexies DPR 633/72)',
  },
];

/**
 * The label of a code, or null for a code the selection does not declare
 * (account_tax.py:9-35; the selection has no plain N6).
 */
export function itExemptReasonLabel(code: string | null): string | null {
  if (code === null) return null;
  return IT_EXEMPT_REASONS.find((reason) => reason.code === code)?.label ?? null;
}
