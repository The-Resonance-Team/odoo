// Pure port of the SInvoice symbol behavior of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/
//   account_move.py _compute_l10n_vn_edi_invoice_symbol :158-165
//   sinvoice.py _constrains_changes                       :58-79
//   sinvoice.py _compute_display_name                     :81-85
//   sinvoice.py action_fetch_symbols                      :95-142
// (Odoo 20 @ 67611077d3ee).
// Recordsets, ORM writes and the API call stay in the caller.

export interface SymbolRef {
  readonly id: number;
  readonly name: string;
  readonly templateCode: string;
}

/**
 * _compute_l10n_vn_edi_invoice_symbol (account_move.py:158-165): for a
 * Vietnamese invoice the journal's default symbol wins, falling back to the
 * company default; other countries get no symbol.
 */
export function defaultInvoiceSymbol(input: {
  readonly countryCode: string | null;
  readonly journalSymbol: SymbolRef | null;
  readonly companySymbol: SymbolRef | null;
}): SymbolRef | null {
  if (input.countryCode !== 'VN') {
    return null;
  }
  return input.journalSymbol ?? input.companySymbol ?? null;
}

/**
 * _compute_display_name (sinvoice.py:81-85): the symbol name plus its
 * template in parentheses, since the same name may repeat across templates.
 */
export function symbolDisplayName(name: string, templateCode: string): string {
  return `${name} (${templateCode})`;
}

/**
 * _constrains_changes (sinvoice.py:58-79): a symbol already used by a sent
 * invoice may not change. Returns Odoo's message, or null when the change is
 * allowed.
 */
export function symbolChangeError(input: {
  readonly name: string;
  readonly sentInvoiceCount: number;
}): string | null {
  if (input.sentInvoiceCount <= 0) {
    return null;
  }
  return (
    `You cannot change the symbol value or template of the symbol ${input.name} ` +
    'because it has already been used to send invoices.'
  );
}

export interface SymbolCompany {
  readonly id: number;
  readonly displayName: string;
  readonly countryCode: string | null;
  readonly hasVat: boolean;
}

export interface FetchedTemplate {
  readonly invoiceSeri: string | null;
  readonly templateCode: string | null;
}

export interface SymbolLookup {
  readonly templates: readonly FetchedTemplate[];
  readonly error: string | null;
}

export interface ExistingSymbol {
  readonly id: number;
  readonly name: string;
  readonly templateCode: string;
  readonly companyId: number;
}

export interface SymbolSyncPlan {
  /** Values for `create`, in Odoo's company/template iteration order. */
  readonly create: readonly {
    readonly companyId: number;
    readonly name: string | null;
    readonly templateCode: string | null;
  }[];
  /** Symbol ids to archive: every existing symbol no longer returned. */
  readonly archive: readonly number[];
  /** The UserError message Odoo raises, or null. */
  readonly error: string | null;
}

function symbolKey(name: string | null, templateCode: string | null, companyId: number): string {
  return JSON.stringify([name, templateCode, companyId]);
}

/** Python's `msg.split(': ', 1)[-1]`. */
function afterFirstColon(message: string): string {
  const index = message.indexOf(': ');
  return index < 0 ? message : message.slice(index + 2);
}

/**
 * action_fetch_symbols (sinvoice.py:95-142): fetch each Vietnamese company's
 * templates, create unknown symbol/template/company combinations and archive
 * the ones the API no longer returns. `existing` is Odoo's read_group over the
 * Vietnamese companies (inactive included). Returns the plan and the exact
 * UserError message Odoo would raise instead of performing it.
 */
export function planSymbolSync(input: {
  readonly companies: readonly SymbolCompany[];
  readonly existing: readonly ExistingSymbol[];
  readonly lookups: ReadonlyMap<number, SymbolLookup>;
}): SymbolSyncPlan {
  const vnCompanies = input.companies.filter((company) => company.countryCode === 'VN');
  if (!vnCompanies.length) {
    return {
      create: [],
      archive: [],
      error: 'Please select a Vietnamese company to fetch SInvoice symbol!',
    };
  }

  const existingKeys = new Set(
    input.existing.map((symbol) => symbolKey(symbol.name, symbol.templateCode, symbol.companyId)),
  );
  const seenKeys = new Set<string>();
  const create: { companyId: number; name: string | null; templateCode: string | null }[] = [];
  const errors: string[] = [];

  for (const company of vnCompanies) {
    if (!company.hasVat) {
      errors.push(`VAT number is missing on company ${company.displayName}.`);
      continue;
    }
    const lookup = input.lookups.get(company.id) ?? { templates: [], error: null };
    if (lookup.error) {
      errors.push(`${company.displayName}: ${lookup.error}`);
      continue;
    }
    if (!lookup.templates.length) {
      errors.push(
        `No symbols found for company ${company.displayName}. Please check your configuration and try again.`,
      );
      continue;
    }
    for (const template of lookup.templates) {
      const key = symbolKey(template.invoiceSeri, template.templateCode, company.id);
      if (!existingKeys.has(key)) {
        create.push({
          companyId: company.id,
          name: template.invoiceSeri,
          templateCode: template.templateCode,
        });
      }
      seenKeys.add(key);
    }
  }

  const archive = input.existing
    .filter(
      (symbol) => !seenKeys.has(symbolKey(symbol.name, symbol.templateCode, symbol.companyId)),
    )
    .map((symbol) => symbol.id);

  let error: string | null = null;
  if (errors.length) {
    error =
      vnCompanies.length === 1
        ? errors.map(afterFirstColon).join('\n')
        : `Some companies encountered issues:\n\n${errors.join('\n')}`;
  }

  return { create, archive, error };
}
