// Pure analytic decisions of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/account_analytic_line.py
//   REVENUE_BILLABLE_TYPES            :5-13
//   _get_billable_types               :25-40
//   _selection_billable_type          :41-43
//   _compute_project_billable_type    :45-70
//   _get_billable_product             :72-73
//   _set_billable_cost                :75-79
//   _get_invoice_type                 :81-82
//   _compute_category_report          :84-90
// and models/account_move_line.py
//   _compute_analytic_distribution    :12-25
//   _get_so_mapping_domain            :27-35
//   _get_so_mapping_from_project      :37-78
// Searches, read groups and writes stay in the caller.

import type { DomainLeaf } from '@odoo/addon-project';

import { BILLABLE_TYPES, REVENUE_BILLABLE_TYPES } from './fields';

/** `_selection_billable_type` (:41-43): values ordered by declaration sequence. */
export function getBillableTypeValues(): string[] {
  return [...BILLABLE_TYPES]
    .sort((left, right) => left.sequence - right.sequence)
    .map((entry) => entry.value);
}

export interface BillableTypeInput {
  readonly amount: number;
  readonly unitAmount: number;
  readonly productType: string;
  readonly invoicePolicy: string;
  readonly serviceType: string;
  /** `category` of the analytic line. */
  readonly category: string;
}

export interface BillableTypeResult {
  readonly billableType: string;
  readonly isRevenue: boolean;
}

/**
 * `_compute_project_billable_type` (:45-70): a non-negative amount and unit
 * amount is a revenue, typed by the billable product; anything else is a cost.
 * `_get_invoice_type` is the identity in this addon.
 */
export function computeProjectBillableType(input: BillableTypeInput): BillableTypeResult {
  if (input.amount >= 0 && input.unitAmount >= 0) {
    let billableType: string;
    if (input.productType === 'consu') {
      billableType = '19_materials';
    } else if (input.productType !== 'service') {
      billableType = '11_other_revenues';
    } else if (input.invoicePolicy === 'delivery') {
      if (input.serviceType === 'timesheet') {
        billableType = '10_service_revenues';
      } else if (input.serviceType === 'milestones') {
        billableType = '05_revenues_milestones';
      } else if (input.serviceType === 'manual') {
        billableType = '07_revenues_manual';
      } else {
        billableType = '01_revenues_fixed';
      }
    } else if (input.invoicePolicy === 'order') {
      billableType = '01_revenues_fixed';
    } else {
      billableType = '11_other_revenues';
    }
    return { billableType, isRevenue: true };
  }
  return {
    billableType: input.category === 'vendor_bill' ? '12_vendor_bill' : '30_other_costs',
    isRevenue: false,
  };
}

/** `_get_billable_product` (:72-73): the line product, then the sale line product. */
export function getBillableProduct(
  productId: bigint | null,
  soLineProductId: bigint | null,
): bigint | null {
  return productId ?? soLineProductId;
}

/** `_get_invoice_type` (:81-82): the identity in this addon. */
export function getInvoiceType(invoiceType: string): string {
  return invoiceType;
}

/** `_compute_category_report` (:84-90): revenue types are revenues, the rest costs. */
export function computeCategoryReport(billableType: string): 'revenues' | 'costs' {
  return REVENUE_BILLABLE_TYPES.includes(billableType) ? 'revenues' : 'costs';
}

// ---------------------------------------------------------------------------
// Sale order mapping from analytic distributions
// (account_move_line.py:27-78)
// ---------------------------------------------------------------------------

/**
 * The domain Odoo builds: OR of per-key AND groups, or FALSE when no line has
 * a distribution (the test asserts Domain.FALSE).
 */
export type MappingDomain =
  | { readonly kind: 'false' }
  | { readonly kind: 'or'; readonly terms: readonly (readonly DomainLeaf[])[] };

export interface DistributionLine {
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
}

export interface RootPlanAccount {
  readonly id: bigint;
  readonly columnName: string;
}

/**
 * `_get_so_mapping_domain` (:27-35): for every account of every distribution
 * key, `column_name = account_id`, ANDed inside a key and ORed across keys.
 * Odoo browses the account to reach its root plan; unknown accounts are
 * skipped here (they would be an empty recordset in Odoo).
 */
export function getSoMappingDomain(
  lines: readonly DistributionLine[],
  accounts: readonly RootPlanAccount[],
): MappingDomain {
  const columnByAccount = new Map(accounts.map((account) => [account.id, account.columnName]));
  const terms: DomainLeaf[][] = [];
  for (const line of lines) {
    for (const key of Object.keys(line.analyticDistribution ?? {})) {
      const leaves: DomainLeaf[] = [];
      for (const part of key.split(',')) {
        const accountId = BigInt(part);
        const columnName = columnByAccount.get(accountId);
        if (columnName !== undefined) {
          leaves.push({ field: columnName, operator: '=', value: accountId });
        }
      }
      if (leaves.length > 0) {
        terms.push(leaves);
      }
    }
  }
  return terms.length > 0 ? { kind: 'or', terms } : { kind: 'false' };
}

export interface MoveLineRow {
  readonly id: bigint;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
}

export interface ProjectDistributionRow {
  readonly id: bigint;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
}

export interface SaleOrderRow {
  readonly id: bigint;
  readonly state: string;
  readonly createDate: string;
}

export interface SoMappingInput {
  readonly moveLines: readonly MoveLineRow[];
  /** Projects matching the mapping domain. */
  readonly projects: readonly ProjectDistributionRow[];
  /** `sale.order` read group by project_id. */
  readonly orderIdsByProject: ReadonlyMap<bigint, readonly bigint[]>;
  readonly saleOrders: readonly SaleOrderRow[];
}

function uniqueInOrder(ids: Iterable<bigint>): bigint[] {
  const result: bigint[] = [];
  const seen = new Set<bigint>();
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

/**
 * `_get_so_mapping_from_project` (:37-78): a move line is mapped to the sale
 * order of a project whose first distribution key equals one of the line's
 * keys. When several orders match, the most recent one wins and a confirmed
 * (`sale`) order wins over any other; a line without a matching order is
 * absent from the map.
 */
export function getSoMappingFromProject(input: SoMappingInput): Map<bigint, bigint> {
  const orderById = new Map(input.saleOrders.map((order) => [order.id, order]));
  const projectsPerAccounts = new Map<string, bigint[]>();
  for (const project of input.projects) {
    const keys = Object.keys(project.analyticDistribution ?? {});
    if (keys.length === 0) {
      continue;
    }
    const list = projectsPerAccounts.get(keys[0]) ?? [];
    list.push(project.id);
    projectsPerAccounts.set(keys[0], list);
  }

  const mapping = new Map<bigint, bigint>();
  for (const moveLine of input.moveLines) {
    const distribution = moveLine.analyticDistribution;
    if (!distribution || Object.keys(distribution).length === 0) {
      continue;
    }
    const matchingProjects = uniqueInOrder(
      Object.keys(distribution).flatMap((key) => projectsPerAccounts.get(key) ?? []),
    );
    const orderIds = uniqueInOrder(
      matchingProjects.flatMap((projectId) => input.orderIdsByProject.get(projectId) ?? []),
    );
    if (orderIds.length === 0) {
      continue;
    }
    const orders = orderIds
      .map((id) => orderById.get(id))
      .filter((order): order is SaleOrderRow => order !== undefined)
      .sort((left, right) =>
        left.createDate < right.createDate ? 1 : left.createDate > right.createDate ? -1 : 0,
      );
    if (orders.length === 0) {
      continue;
    }
    const inSaleState = orders.filter((order) => order.state === 'sale');
    mapping.set(moveLine.id, (inSaleState[0] ?? orders[0]).id);
  }
  return mapping;
}

// ---------------------------------------------------------------------------
// Analytic distribution of journal items (account_move_line.py:12-25)
// ---------------------------------------------------------------------------

/** The journal item fields the project distribution filter reads. */
export interface MoveLineDistributionTarget {
  readonly accountType: string;
  readonly hasPayment: boolean;
  readonly hasOriginPayment: boolean;
  readonly hasTaxRepartitionLine: boolean;
}

/**
 * `_compute_analytic_distribution` (:20-25): payable/receivable lines,
 * payment lines and tax repartition lines keep their own distribution.
 */
export function shouldReceiveProjectDistribution(input: MoveLineDistributionTarget): boolean {
  return (
    input.accountType !== 'asset_receivable' &&
    input.accountType !== 'liability_payable' &&
    !input.hasPayment &&
    !input.hasOriginPayment &&
    !input.hasTaxRepartitionLine
  );
}

/**
 * `_compute_analytic_distribution` (:15-18): a line with a distribution that
 * belongs to a sale line with a project is saved from the standard compute.
 */
export function keepsProjectDistribution(
  lineDistribution: Readonly<Record<string, number>> | null,
  anySaleLineHasProject: boolean,
): boolean {
  return Boolean(lineDistribution) && anySaleLineHasProject;
}
