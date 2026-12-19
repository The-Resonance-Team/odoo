// Pure ports of the pos_loyalty extensions of loyalty.program, pos.config
// and pos.session in Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/ (pinned 67611077d3ee):
//   loyalty_program.py:
//     _load_pos_data_domain   :30-31
//     _load_pos_data_fields   :34-40
//     _get_pos_order_points   :46-54
//     _unrelevant_records     :56-58
//     _compute_pos_report_print_id :61-63
//     _inverse_pos_report_print_id :65-91
//     _compute_pos_config_ids :94-97
//     _compute_pos_order_count :99-118 (row mapping only)
//     _compute_total_order_count :120-123
//   pos_config.py:
//     _get_program_ids        :11-26
//   pos_session.py:
//     _load_pos_data_models   :10-13
//     filter_local_data       :15-22
// Searches, SQL and writes stay in the caller.

import type { Domain } from '@odoo/addon-loyalty';

/** The loyalty.program values the config filter reads. */
export interface ProgramConfigRef {
  readonly id: bigint;
  readonly posOk: boolean;
  readonly posConfigIds: readonly bigint[];
  readonly dateFrom: string | null;
  readonly dateTo: string | null;
  readonly pricelistIds: readonly bigint[];
  readonly currencyId: bigint;
  readonly limitUsage: boolean;
  readonly totalOrderCount: number;
  readonly maxUsage: number;
}

/**
 * _get_program_ids (pos_config.py:11-26): the programs available to a config:
 * POS-enabled, either bound to it or to no config (an unset many2many applies
 * everywhere), inside their date window, pricelist-compatible (unset applies
 * everywhere), in the config currency, and, when check_usage, still under
 * their usage limit.
 */
export function filterProgramIds(
  programs: readonly ProgramConfigRef[],
  config: {
    readonly id: bigint;
    readonly currencyId: bigint;
    readonly availablePricelistIds: readonly bigint[];
    readonly today: string;
    readonly checkUsage: boolean;
  },
): bigint[] {
  return programs
    .filter(
      (program) =>
        program.posOk &&
        (program.posConfigIds.includes(config.id) || program.posConfigIds.length === 0) &&
        (program.dateFrom === null || program.dateFrom <= config.today) &&
        (program.dateTo === null || program.dateTo >= config.today) &&
        (program.pricelistIds.length === 0 ||
          program.pricelistIds.some((id) => config.availablePricelistIds.includes(id))) &&
        program.currencyId === config.currencyId &&
        (!config.checkUsage || !program.limitUsage || program.totalOrderCount < program.maxUsage),
    )
    .map((program) => program.id);
}

/** _load_pos_data_domain (loyalty_program.py:30-31): the config's programs. */
export function getProgramLoadDomain(programIds: readonly bigint[]): Domain {
  return [['id', 'in', programIds]];
}

/** _load_pos_data_fields (loyalty_program.py:34-40): the POS payload fields. */
export function getProgramLoadFields(): readonly string[] {
  return [
    'name',
    'trigger',
    'applies_on',
    'program_type',
    'pricelist_ids',
    'date_from',
    'date_to',
    'limit_usage',
    'max_usage',
    'total_order_count',
    'is_nominative',
    'portal_visible',
    'portal_point_name',
    'trigger_product_ids',
    'rule_ids',
    'reward_ids',
    'is_payment_program',
  ];
}

/** _compute_pos_config_ids (loyalty_program.py:94-97): an unpublished program loses its configs. */
export function computePosConfigIds(input: {
  readonly posOk: boolean;
  readonly currentIds: readonly bigint[];
}): bigint[] {
  return input.posOk ? [...input.currentIds] : [];
}

/**
 * _compute_pos_report_print_id (loyalty_program.py:61-63): the first
 * communication plan's print report.
 */
export function getPosReportPrintId(reportIds: readonly (bigint | null)[]): bigint | null {
  for (const id of reportIds) {
    if (id) {
      return id;
    }
  }
  return null;
}

/**
 * _inverse_pos_report_print_id (loyalty_program.py:65-91): only gift cards and
 * eWallets print a report; setting one requires a mail template, then creates
 * the create-triggered communication plan or writes the existing ones.
 */
export type PosReportInversePlan =
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'create';
      readonly values: {
        readonly program_id: bigint;
        readonly trigger: 'create';
        readonly mail_template_id: bigint;
        readonly pos_report_print_id: bigint;
      };
    }
  | {
      readonly kind: 'write';
      readonly values: { readonly trigger: 'create'; readonly pos_report_print_id: bigint };
    };

export function planPosReportPrintInverse(input: {
  readonly programId: bigint;
  readonly programType: string;
  readonly posReportPrintId: bigint | null;
  readonly mailTemplateId: bigint | null;
  readonly communicationPlanCount: number;
  readonly mailTemplateLabel: string;
  readonly posReportPrintLabel: string;
}): PosReportInversePlan | null {
  if (input.programType !== 'gift_card' && input.programType !== 'ewallet') {
    return null;
  }
  if (!input.posReportPrintId) {
    return null;
  }
  if (!input.mailTemplateId) {
    return {
      kind: 'error',
      message: `You must set '${input.mailTemplateLabel}' before setting '${input.posReportPrintLabel}'.`,
    };
  }
  if (input.communicationPlanCount === 0) {
    return {
      kind: 'create',
      values: {
        program_id: input.programId,
        trigger: 'create',
        mail_template_id: input.mailTemplateId,
        pos_report_print_id: input.posReportPrintId,
      },
    };
  }
  return {
    kind: 'write',
    values: { trigger: 'create', pos_report_print_id: input.posReportPrintId },
  };
}

/**
 * _compute_pos_order_count row mapping (loyalty_program.py:99-118): the SQL
 * aggregate rows ({id, sum}) become a count per program, zero when absent.
 */
export function getPosOrderCount(
  rows: readonly { readonly id: bigint; readonly sum: number | null }[],
  programId: bigint,
): number {
  return rows.find((row) => row.id === programId)?.sum ?? 0;
}

/** _compute_total_order_count (loyalty_program.py:120-123): the base count plus the POS orders. */
export function computeTotalOrderCount(baseCount: number, posOrderCount: number): number {
  return baseCount + posOrderCount;
}

/** _get_pos_order_points (loyalty_program.py:46-54): coupons earn nothing, other programs sum their rules. */
export function getProgramPoints(input: {
  readonly programType: string;
  readonly rulePoints: readonly number[];
}): number {
  if (input.programType === 'coupons') {
    return 0;
  }
  return input.rulePoints.reduce((sum, points) => sum + points, 0);
}

/** _unrelevant_records (loyalty_program.py:56-58): cached programs not valid for the config. */
export function getUnrelevantProgramIds(
  programIds: readonly bigint[],
  validProgramIds: readonly bigint[],
): bigint[] {
  return programIds.filter((id) => !validProgramIds.includes(id));
}

/**
 * filter_local_data (pos_session.py:15-22): the frontend keeps the archived
 * and deleted programs found by the base filter and adds back the locally
 * cached ones that are no longer valid for the config, so they can be
 * removed from IndexedDB.
 */
export function mergeLocalProgramIds(input: {
  readonly existingIds: readonly bigint[];
  readonly cachedExistingIds: readonly bigint[];
  readonly validIds: readonly bigint[];
}): bigint[] {
  const merged = [...input.existingIds];
  for (const id of input.cachedExistingIds) {
    if (!input.validIds.includes(id) && !merged.includes(id)) {
      merged.push(id);
    }
  }
  return merged;
}

/** _load_pos_data_models (pos_session.py:10-13): the POS data also carries the loyalty models. */
export function getPosSessionModels(baseModels: readonly string[]): string[] {
  return [...baseModels, 'loyalty.program', 'loyalty.rule', 'loyalty.reward', 'loyalty.card'];
}
