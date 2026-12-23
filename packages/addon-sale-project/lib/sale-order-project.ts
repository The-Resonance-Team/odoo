// Pure sale order project/task action planning of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/sale_order.py
//   _compute_project_ids :129-146
//   action_create_project  :182-217
//   action_view_project_ids:219-255
//   action_view_milestone  :257-284
// Searches, access checks and the returned action dictionaries stay in the
// caller; these functions decide the values they carry.

import type { DomainLeaf } from '@odoo/addon-project';

import { computeCreateProjectDefaultName } from './naming';
import { type SaleOrderLineRef, sortLinesBySequence } from './sale-order';

// ---------------------------------------------------------------------------
// _compute_project_ids (:129-146)
// ---------------------------------------------------------------------------

export interface ProjectCandidate {
  readonly id: bigint;
  readonly saleOrderId: bigint | null;
  readonly reinvoicedSaleOrderId: bigint | null;
  readonly active: boolean;
  readonly readable: boolean;
}

export interface ProjectIdsInput {
  readonly orderId: bigint;
  /** `order._origin.id` when the order is not yet saved. */
  readonly originOrderId: bigint | null;
  readonly orderProjectId: bigint | null;
  /** `product_id.project_id` of the service lines kept at :133-137. */
  readonly serviceLineProductProjectIds: readonly bigint[];
  readonly orderLineProjectIds: readonly bigint[];
  /** `project.project` search on sale_order_id/reinvoiced_sale_order_id in the orders. */
  readonly linkedProjects: readonly ProjectCandidate[];
  /** Read access for project ids outside the linked search; omitted means readable. */
  readonly readableProjectIds?: ReadonlySet<bigint>;
  /** Active flags for project ids outside the linked search; omitted means active. */
  readonly activeProjectIds?: ReadonlySet<bigint>;
}

export interface ProjectIdsValues {
  readonly projectIds: readonly bigint[];
  readonly projectCount: number;
}

/**
 * `_compute_project_ids` (:129-146): a project belongs to the order when a
 * service line's product, the order, an order line or a project linked to the
 * order's sale order (or reinvoiced order) names it. Projects are readable-
 * filtered, the many2many keeps recordset (id) order, and the count only
 * includes active projects.
 */
export function computeProjectIds(input: ProjectIdsInput): ProjectIdsValues {
  const orderKey = input.orderId || input.originOrderId || input.orderId;
  const ids = new Set<bigint>([
    ...input.serviceLineProductProjectIds,
    ...(input.orderProjectId !== null ? [input.orderProjectId] : []),
    ...input.orderLineProjectIds,
  ]);
  for (const project of input.linkedProjects) {
    const linkedKey = project.saleOrderId ?? project.reinvoicedSaleOrderId;
    if (linkedKey === orderKey) {
      ids.add(project.id);
    }
  }
  const linkedById = new Map(input.linkedProjects.map((project) => [project.id, project]));
  const isReadable = (id: bigint): boolean =>
    linkedById.get(id)?.readable ?? input.readableProjectIds?.has(id) ?? true;
  const isActive = (id: bigint): boolean =>
    linkedById.get(id)?.active ?? input.activeProjectIds?.has(id) ?? true;
  const projectIds = [...ids]
    .filter(isReadable)
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  return { projectIds, projectCount: projectIds.filter(isActive).length };
}

// ---------------------------------------------------------------------------
// Action defaults (:182-284)
// ---------------------------------------------------------------------------

/** `action_create_project` (:186-191): first product line that is a service. */
export function selectCreateProjectSaleLine(
  lines: readonly SaleOrderLineRef[],
): SaleOrderLineRef | null {
  return (
    sortLinesBySequence(lines).find(
      (line) => line.isProductLine && line.productType === 'service',
    ) ?? null
  );
}

/** `action_view_project_ids` (:220-223): first service line, product line or not. */
export function selectViewProjectSaleLine(
  lines: readonly SaleOrderLineRef[],
): SaleOrderLineRef | null {
  return sortLinesBySequence(lines).find((line) => line.productType === 'service') ?? null;
}

export interface CreateProjectContextInput {
  readonly orderId: bigint;
  readonly orderName: string;
  readonly partnerId: bigint | null;
  readonly partnerCommercialCompanyName: string;
  readonly companyId: bigint | null;
  readonly userId: bigint;
  readonly defaultSaleLine: SaleOrderLineRef | null;
  /** `product_id.service_policy` of every order line. */
  readonly servicePolicies: readonly string[];
}

export interface CreateProjectContext {
  readonly defaultSaleOrderId: bigint;
  readonly defaultReinvoicedSaleOrderId: bigint;
  readonly defaultSaleLineId: bigint | null;
  readonly defaultPartnerId: bigint | null;
  readonly defaultUserIds: readonly bigint[];
  readonly defaultAllowBillable: 1;
  readonly hideAllowBillable: true;
  readonly defaultCompanyId: bigint | null;
  readonly generateMilestone: boolean;
  readonly defaultName: string;
  readonly defaultAllowMilestones: boolean;
  readonly saleCompanyId: bigint | null;
}

/** `action_create_project` context (:199-216). */
export function buildCreateProjectContext(input: CreateProjectContextInput): CreateProjectContext {
  return {
    defaultSaleOrderId: input.orderId,
    defaultReinvoicedSaleOrderId: input.orderId,
    defaultSaleLineId: input.defaultSaleLine?.id ?? null,
    defaultPartnerId: input.partnerId,
    defaultUserIds: [input.userId],
    defaultAllowBillable: 1,
    hideAllowBillable: true,
    defaultCompanyId: input.companyId,
    generateMilestone: input.defaultSaleLine?.productServicePolicy === 'delivered_milestones',
    defaultName: computeCreateProjectDefaultName(
      input.orderName,
      input.partnerCommercialCompanyName,
    ),
    defaultAllowMilestones: input.servicePolicies.includes('delivered_milestones'),
    saleCompanyId: input.companyId,
  };
}

export interface ViewProjectActionInput {
  readonly projectIds: readonly bigint[];
  readonly orderId: bigint;
  readonly partnerShippingId: bigint | null;
  readonly partnerId: bigint | null;
  readonly userId: bigint;
  readonly defaultSaleLineId: bigint | null;
  /** `self.env.context`, spread into the multi-project context (:250). */
  readonly baseContext: Readonly<Record<string, unknown>>;
}

export interface DomainGroup {
  readonly op: 'or';
  readonly operands: readonly DomainLeaf[];
}

export type ViewProjectActionPlan =
  | {
      readonly mode: 'single';
      readonly projectId: bigint;
      readonly context: {
        readonly active_id: bigint;
        readonly default_partner_id: bigint | null;
        readonly default_project_id: bigint;
        readonly default_sale_line_id: bigint | null;
        readonly default_user_ids: readonly bigint[];
        readonly search_default_sale_order_id: bigint;
      };
    }
  | {
      readonly mode: 'multi';
      readonly domain: DomainGroup;
      readonly context: Readonly<Record<string, unknown>>;
    };

/**
 * `action_view_project_ids` (:219-255): one project opens its task list with
 * that project prefilled; several open the project list filtered on the order
 * or the projects, with the sale order context.
 */
export function planViewProjectAction(input: ViewProjectActionInput): ViewProjectActionPlan {
  const partnerId = input.partnerShippingId ?? input.partnerId;
  if (input.projectIds.length === 1) {
    return {
      mode: 'single',
      projectId: input.projectIds[0],
      context: {
        active_id: input.projectIds[0],
        default_partner_id: partnerId,
        default_project_id: input.projectIds[0],
        default_sale_line_id: input.defaultSaleLineId,
        default_user_ids: [input.userId],
        search_default_sale_order_id: input.orderId,
      },
    };
  }
  return {
    mode: 'multi',
    domain: {
      op: 'or',
      operands: [
        { field: 'sale_order_id', operator: '=', value: input.orderId },
        { field: 'id', operator: 'in', value: [...input.projectIds] },
      ],
    },
    context: {
      ...input.baseContext,
      default_partner_id: partnerId,
      default_reinvoiced_sale_order_id: input.orderId,
      default_sale_line_id: input.defaultSaleLineId,
      default_allow_billable: 1,
      from_sale_order_action: true,
    },
  };
}

export interface MilestoneActionDefaults {
  readonly defaultProjectId: bigint | null;
  readonly defaultSaleLineId: bigint | null;
}

/** `action_view_milestone` defaults (:259-275). */
export function getMilestoneActionDefaults(
  projectIds: readonly bigint[],
  lines: readonly SaleOrderLineRef[],
): MilestoneActionDefaults {
  const defaultSaleLine =
    sortLinesBySequence(lines).find(
      (line) => line.isService && line.productServicePolicy === 'delivered_milestones',
    ) ?? null;
  return {
    defaultProjectId: projectIds[0] ?? null,
    defaultSaleLineId: defaultSaleLine?.id ?? null,
  };
}
