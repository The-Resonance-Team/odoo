// Pure decision plan of Odoo 20 sale_project `_timesheet_service_generation`.
// Source: odoo-old/addons/sale_project/models/sale_order_line.py :320-421
//   _get_so_lines_task_global_project :320-321
//   _get_so_lines_new_project        :323-324
//   _timesheet_service_generation    :326-421
// The loop creates projects, tasks, analytic accounts and writes links. The
// port keeps the decisions in the original order but represents records as
// ids and not-yet-created projects as symbolic keys, so the caller can create
// and write them.

export type ProjectKey =
  | { readonly kind: 'project'; readonly id: bigint }
  | { readonly kind: 'generated'; readonly lineId: bigint };

export interface ServiceGenerationLine {
  readonly id: bigint;
  readonly sequence: number;
  readonly orderId: bigint;
  readonly isService: boolean;
  readonly isOptional: boolean;
  readonly productUomQty: number;
  readonly serviceTracking: string;
  /** `product_id.project_template_id`. */
  readonly projectTemplateId: bigint | null;
  /** `product_id.task_template_id`. */
  readonly taskTemplateId: bigint | null;
  readonly projectId: bigint | null;
  readonly taskId: bigint | null;
  /** `product_id.with_company(company_id).project_id`. */
  readonly globalProjectId: bigint | null;
}

export interface ExistingProjectLine {
  readonly orderId: bigint;
  readonly projectId: bigint;
  /** Set for the template search, null for the plain project search. */
  readonly projectTemplateId: bigint | null;
}

export interface ServiceGenerationInput {
  readonly lines: readonly ServiceGenerationLine[];
  /** Same orders, project set, tracking project-generating, no template. */
  readonly existingProjectLines: readonly ExistingProjectLine[];
  /** Same orders, project set, tracking project-generating, with template. */
  readonly existingTemplateProjectLines: readonly ExistingProjectLine[];
  /** `order.project_id` per order, mutable state of the caller. */
  readonly orderProjectIds: ReadonlyMap<bigint, bigint | null>;
  /** `order.project_account_id` per order. */
  readonly orderProjectAccountIds: ReadonlyMap<bigint, bigint | null>;
}

export type ServiceGenerationOperation =
  | {
      readonly kind: 'ensure-order-account';
      readonly orderId: bigint;
      readonly existingAccountId: bigint | null;
    }
  | {
      readonly kind: 'create-project';
      readonly lineId: bigint;
      readonly orderId: bigint;
      readonly projectTemplateId: bigint | null;
    }
  | {
      readonly kind: 'assign-line-project';
      readonly lineId: bigint;
      /** False in Odoo when no project is found; null here. */
      readonly project: ProjectKey | null;
    }
  | {
      readonly kind: 'set-order-project';
      readonly orderId: bigint;
      readonly project: ProjectKey | null;
    }
  | {
      readonly kind: 'create-task';
      readonly lineId: bigint;
      readonly project: ProjectKey | null;
    }
  | { readonly kind: 'handle-milestones'; readonly lineId: bigint };

export interface ServiceGenerationPlan {
  readonly operations: readonly ServiceGenerationOperation[];
  readonly orderProjects: ReadonlyMap<bigint, ProjectKey | null>;
}

/** `self.filtered(...)` at :333-338. */
export function isServiceGenerationCandidate(line: ServiceGenerationLine): boolean {
  return (
    line.isService &&
    ['project_only', 'task_in_project', 'task_global_project'].includes(line.serviceTracking) &&
    !(line.isOptional && line.productUomQty === 0)
  );
}

/** `_get_so_lines_task_global_project` (:320-321). */
export function isTaskGlobalProjectLine(line: ServiceGenerationLine): boolean {
  return line.isService && line.serviceTracking === 'task_global_project';
}

/** `_get_so_lines_new_project` (:323-324). */
export function isNewProjectLine(line: ServiceGenerationLine): boolean {
  return (
    line.isService &&
    (line.serviceTracking === 'project_only' || line.serviceTracking === 'task_in_project')
  );
}

function compareLines(left: ServiceGenerationLine, right: ServiceGenerationLine): number {
  if (left.sequence !== right.sequence) {
    return left.sequence - right.sequence;
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

function templateKey(orderId: bigint, templateId: bigint): string {
  return `${orderId}:${templateId}`;
}

/**
 * The whole decision loop (:326-421). Projects created in the loop are
 * `{kind:'generated', lineId}` keys; existing projects keep their id. The
 * original order of operations is preserved: project creation and linking,
 * then task creation, then milestone handling per line, then the global
 * project order pass, then the global task pass.
 */
export function planServiceGeneration(input: ServiceGenerationInput): ServiceGenerationPlan {
  const operations: ServiceGenerationOperation[] = [];
  const eligible = input.lines.filter(isServiceGenerationCandidate);
  const newProjectLines = eligible.filter(
    (line) => line.serviceTracking === 'project_only' || line.serviceTracking === 'task_in_project',
  );
  const globalProjectLines = eligible.filter(
    (line) => line.serviceTracking === 'task_global_project',
  );

  const mapSoProject = new Map<bigint, ProjectKey>();
  for (const row of input.existingProjectLines) {
    mapSoProject.set(row.orderId, { kind: 'project', id: row.projectId });
  }
  const mapSoProjectTemplates = new Map<string, ProjectKey>();
  for (const row of input.existingTemplateProjectLines) {
    if (row.projectTemplateId !== null) {
      mapSoProjectTemplates.set(templateKey(row.orderId, row.projectTemplateId), {
        kind: 'project',
        id: row.projectId,
      });
    }
  }
  const mapSolProject = new Map<bigint, ProjectKey | null>();
  for (const line of globalProjectLines) {
    mapSolProject.set(
      line.id,
      line.globalProjectId !== null ? { kind: 'project', id: line.globalProjectId } : null,
    );
  }

  const mapSoTaskTemplates = new Map<bigint, Set<bigint>>();
  for (const line of eligible) {
    if (!mapSoTaskTemplates.has(line.orderId)) {
      mapSoTaskTemplates.set(line.orderId, new Set());
    }
  }

  const orderProjectIds = new Map<bigint, ProjectKey | null>(
    [...input.orderProjectIds].map(([orderId, projectId]) => [
      orderId,
      projectId !== null ? { kind: 'project', id: projectId } : null,
    ]),
  );
  const mapAccountPerSo = new Map<bigint, bigint | null>();

  const canCreateProject = (line: ServiceGenerationLine): boolean => {
    if (line.projectId !== null) {
      return false;
    }
    if (line.projectTemplateId !== null) {
      return !mapSoProjectTemplates.has(templateKey(line.orderId, line.projectTemplateId));
    }
    return !mapSoProject.has(line.orderId);
  };

  for (const line of [...newProjectLines].sort(compareLines)) {
    let project: ProjectKey | null = null;
    if (line.projectId !== null) {
      project = { kind: 'project', id: line.projectId };
    }
    if (project === null && canCreateProject(line)) {
      if (!mapAccountPerSo.has(line.orderId)) {
        const accountId = input.orderProjectAccountIds.get(line.orderId) ?? null;
        mapAccountPerSo.set(line.orderId, accountId);
        operations.push({
          kind: 'ensure-order-account',
          orderId: line.orderId,
          existingAccountId: accountId,
        });
      }
      operations.push({
        kind: 'create-project',
        lineId: line.id,
        orderId: line.orderId,
        projectTemplateId: line.projectTemplateId,
      });
      project = { kind: 'generated', lineId: line.id };
      if (!orderProjectIds.get(line.orderId)) {
        orderProjectIds.set(line.orderId, project);
        operations.push({ kind: 'set-order-project', orderId: line.orderId, project });
      }
      if (line.projectTemplateId !== null) {
        mapSoProjectTemplates.set(templateKey(line.orderId, line.projectTemplateId), project);
      } else {
        mapSoProject.set(line.orderId, project);
      }
    } else if (project === null) {
      const templateProject =
        line.projectTemplateId !== null
          ? mapSoProjectTemplates.get(templateKey(line.orderId, line.projectTemplateId))
          : undefined;
      project = templateProject ?? mapSoProject.get(line.orderId) ?? null;
      operations.push({ kind: 'assign-line-project', lineId: line.id, project });
    }
    if (line.serviceTracking === 'task_in_project') {
      if (project === null) {
        const templateProject =
          line.projectTemplateId !== null
            ? mapSoProjectTemplates.get(templateKey(line.orderId, line.projectTemplateId))
            : undefined;
        project = templateProject ?? mapSoProject.get(line.orderId) ?? null;
      }
      const templates = mapSoTaskTemplates.get(line.orderId);
      if (
        line.taskId === null &&
        templates !== undefined &&
        !(line.taskTemplateId !== null && templates.has(line.taskTemplateId))
      ) {
        if (line.taskTemplateId !== null) {
          templates.add(line.taskTemplateId);
        }
        operations.push({ kind: 'create-task', lineId: line.id, project });
      }
    }
    operations.push({ kind: 'handle-milestones', lineId: line.id });
  }

  for (const line of [...globalProjectLines].sort(compareLines)) {
    if (!orderProjectIds.get(line.orderId)) {
      const project = mapSolProject.get(line.id) ?? null;
      orderProjectIds.set(line.orderId, project);
      operations.push({ kind: 'set-order-project', orderId: line.orderId, project });
    }
  }

  for (const line of globalProjectLines) {
    if (line.taskId !== null) {
      continue;
    }
    const project = mapSolProject.get(line.id) ?? orderProjectIds.get(line.orderId) ?? null;
    if (project === null || line.productUomQty <= 0) {
      continue;
    }
    const templates = mapSoTaskTemplates.get(line.orderId);
    if (
      templates !== undefined &&
      !(line.taskTemplateId !== null && templates.has(line.taskTemplateId))
    ) {
      if (line.taskTemplateId !== null) {
        templates.add(line.taskTemplateId);
      }
      operations.push({ kind: 'create-task', lineId: line.id, project });
    }
    operations.push({ kind: 'handle-milestones', lineId: line.id });
  }

  return { operations, orderProjects: orderProjectIds };
}
