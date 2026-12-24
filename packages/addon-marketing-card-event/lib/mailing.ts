// Pure ports of Odoo 20 marketing_card_event's mailing.mailing extensions.
// Source: odoo-old/addons/marketing_card_event/models/mailing_mailing.py
//   _get_mailing_domain_event_id :46-60
//   _compute_mailing_domain      :12-44 (override)
// The ORM, field storage, model access and default domains stay with the
// caller. Domains use Odoo's prefix (Polish) notation; AND is serialized
// explicitly, matching Odoo's Domain repr.

import type { Domain as MailDomain } from '@odoo/addon-mail';

export type Domain = MailDomain;
export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];

// ---------- Domain tree helpers ----------

type Node =
  | { kind: 'leaf'; field: string | number; op: string; value: unknown }
  | { kind: 'and'; children: Node[] }
  | { kind: 'or'; children: Node[] }
  | { kind: 'not'; child: Node }
  | { kind: 'true' }
  | { kind: 'false' };

function isLeaf(value: unknown): value is DomainLeaf {
  return Array.isArray(value) && value.length === 3 && !isOperator(value[0]);
}

function isOperator(value: unknown): value is '&' | '|' | '!' {
  return value === '&' || value === '|' || value === '!';
}

function parseDomain(input: readonly unknown[]): Node {
  // Replicates odoo.orm.domains.Domain.__new__ list parsing.
  const stack: Node[] = [];
  for (let i = input.length - 1; i >= 0; i -= 1) {
    const item = input[i];
    if (isLeaf(item)) {
      stack.push({ kind: 'leaf', field: item[0], op: item[1], value: item[2] });
    } else if (item === '&') {
      const right = stack.pop();
      const left = stack.pop();
      if (!left || !right) continue;
      stack.push({ kind: 'and', children: [left, right] });
    } else if (item === '|') {
      const right = stack.pop();
      const left = stack.pop();
      if (!left || !right) continue;
      stack.push({ kind: 'or', children: [left, right] });
    } else if (item === '!') {
      const child = stack.pop();
      if (child) stack.push({ kind: 'not', child });
    } else if (Array.isArray(item)) {
      stack.push(parseDomain(item));
    } else if (item === true || (Array.isArray(item) && item.length === 0)) {
      stack.push({ kind: 'true' });
    } else if (item === false) {
      stack.push({ kind: 'false' });
    }
  }
  if (stack.length === 0) return { kind: 'true' };
  if (stack.length === 1) return stack[0];
  return { kind: 'and', children: stack.reverse() };
}

function optimizeLeaf(leaf: { field: string | number; op: string; value: unknown }): {
  field: string | number;
  op: string;
  value: unknown;
} {
  const { field, op, value } = leaf;
  if (op === '=') {
    if (Array.isArray(value)) {
      return { field, op: 'in', value };
    }
    return { field, op: 'in', value: [value] };
  }
  if (op === '!=') {
    if (Array.isArray(value)) {
      return { field, op: 'not in', value };
    }
    return { field, op: 'not in', value: [value] };
  }
  if (op === 'in' || op === 'not in') {
    if (!Array.isArray(value)) {
      return { field, op, value: [value] };
    }
  }
  return { field, op, value };
}

function optimizeNode(node: Node): Node {
  switch (node.kind) {
    case 'leaf':
      return { kind: 'leaf', ...optimizeLeaf(node) };
    case 'and':
      return { kind: 'and', children: node.children.map(optimizeNode) };
    case 'or':
      return { kind: 'or', children: node.children.map(optimizeNode) };
    case 'not':
      return { kind: 'not', child: optimizeNode(node.child) };
    default:
      return node;
  }
}

function mapLeaves(node: Node, mapper: (leaf: { field: string | number; op: string; value: unknown }) => Node): Node {
  switch (node.kind) {
    case 'leaf':
      return mapper(node);
    case 'and':
      return { kind: 'and', children: node.children.map((child) => mapLeaves(child, mapper)) };
    case 'or':
      return { kind: 'or', children: node.children.map((child) => mapLeaves(child, mapper)) };
    case 'not':
      return { kind: 'not', child: mapLeaves(node.child, mapper) };
    default:
      return node;
  }
}

function containsField(node: Node, field: string): boolean {
  switch (node.kind) {
    case 'leaf':
      return node.field === field;
    case 'and':
    case 'or':
      return node.children.some((child) => containsField(child, field));
    case 'not':
      return containsField(node.child, field);
    default:
      return false;
  }
}

function serializeNode(node: Node): unknown[] {
  switch (node.kind) {
    case 'leaf':
      return [[node.field, node.op, node.value]];
    case 'and': {
      if (node.children.length === 0) return [];
      if (node.children.length === 1) return serializeNode(node.children[0]);
      const out: unknown[] = [];
      for (let i = 0; i < node.children.length - 1; i += 1) out.push('&');
      for (const child of node.children) out.push(...serializeNode(child));
      return out;
    }
    case 'or': {
      if (node.children.length === 0) return [];
      if (node.children.length === 1) return serializeNode(node.children[0]);
      const out: unknown[] = [];
      for (let i = 0; i < node.children.length - 1; i += 1) out.push('|');
      for (const child of node.children) out.push(...serializeNode(child));
      return out;
    }
    case 'not':
      return ['!', ...serializeNode(node.child)];
    case 'true':
      return [];
    case 'false':
      return [[0, '=', 1]]; // not exact; unused
  }
}

function andNodes(left: Node, right: Node): Node {
  return { kind: 'and', children: [left, right] };
}

// ---------- Public helpers ----------

/**
 * `_get_mailing_domain_event_id` (mailing_mailing.py:46-60): extracts the
 * event id restricted by an `event_id` condition. Only explicit `=` on a
 * single integer or `in` on a single-element list are supported.
 */
export function getMailingDomainEventId(domain: Domain): number | bigint | null {
  const tree = parseDomain(domain as readonly unknown[]);
  const leaves: { field: string | number; op: string; value: unknown }[] = [];
  const collect = (node: Node) => {
    if (node.kind === 'leaf') leaves.push(node);
    else if (node.kind === 'and' || node.kind === 'or') node.children.forEach(collect);
    else if (node.kind === 'not') collect(node.child);
  };
  collect(tree);
  for (const leaf of leaves) {
    if (leaf.field !== 'event_id') continue;
    if (leaf.op === '=' && (typeof leaf.value === 'number' || typeof leaf.value === 'bigint')) {
      return leaf.value as number | bigint;
    }
    if (
      leaf.op === 'in' &&
      Array.isArray(leaf.value) &&
      leaf.value.length === 1 &&
      (typeof leaf.value[0] === 'number' || typeof leaf.value[0] === 'bigint')
    ) {
      return leaf.value[0] as number | bigint;
    }
  }
  return null;
}

/**
 * Core transformation of `_compute_mailing_domain` (mailing_mailing.py:34-44)
 * once the event id is known and the mailing is a card-event mailing.
 */
export function transformMailingDomain(baseDomain: Domain, eventId: number | bigint): Domain {
  const baseTree = parseDomain(baseDomain as readonly unknown[]);
  const hasEventId = containsField(baseTree, 'event_id');
  if (!hasEventId) {
    const eventLeaf: Node = { kind: 'leaf', field: 'event_id', op: '=', value: eventId };
    return serializeNode(andNodes(eventLeaf, baseTree)) as Domain;
  }
  // optimize -> map -> optimize
  let optimized = optimizeNode(baseTree);
  let mapped = mapLeaves(optimized, (leaf) => {
    if (leaf.field === 'event_id' && leaf.op === 'in') {
      return { kind: 'leaf', field: 'event_id', op: '=', value: eventId };
    }
    return { kind: 'leaf', field: leaf.field, op: leaf.op, value: leaf.value };
  });
  let final = optimizeNode(mapped);
  return serializeNode(final) as Domain;
}

export interface MailingDomainInput {
  readonly isCardEventMailing?: boolean;
  readonly is_card_event_mailing?: boolean;
  readonly cardEventMailing?: boolean;
  readonly card_event_mailing?: boolean;
  readonly resModel?: string | null;
  readonly res_model?: string | null;
  readonly cardCampaignResModel?: string | null;
  readonly card_campaign_res_model?: string | null;
  readonly cardCampaign?: { resModel?: string | null; res_model?: string | null; previewRecord?: { eventId?: number | bigint | null; event_id?: { id?: number | bigint | null } | number | bigint | null } | null; preview_record_ref?: { event_id?: { id?: number | bigint | null } | number | bigint | null } | null } | null;
  readonly card_campaign?: { res_model?: string | null; preview_record_ref?: { event_id?: { id?: number | bigint | null } | number | bigint | null } | null } | null;
  readonly allowedEventModelNames?: readonly string[];
  readonly allowed_event_model_names?: readonly string[];
  readonly allowedModels?: readonly string[];
  readonly allowed_models?: readonly string[];
  readonly previousDomain?: Domain;
  readonly previousMailingDomain?: Domain;
  readonly previous_domain?: Domain;
  readonly previous_mailing_domain?: Domain;
  readonly oldDomain?: Domain;
  readonly baseDomain?: Domain;
  readonly baseMailingDomain?: Domain;
  readonly mailingDomain?: Domain;
  readonly domain?: Domain;
  readonly superDomain?: Domain;
  readonly superMailingDomain?: Domain;
  readonly defaultDomain?: Domain;
  readonly default_domain?: Domain;
  readonly previewRecordEventId?: number | bigint | null;
  readonly previewEventId?: number | bigint | null;
  readonly preview_event_id?: number | bigint | null;
  readonly eventIdFromPreview?: number | bigint | null;
  readonly previewRecord?: { eventId?: number | bigint | null; event_id?: { id?: number | bigint | null } | number | bigint | null } | null;
  readonly preview_record?: { event_id?: { id?: number | bigint | null } | number | bigint | null } | null;
  readonly preview_record_ref?: { event_id?: { id?: number | bigint | null } | number | bigint | null } | null;
}

function extractPreviewEventId(input: MailingDomainInput): number | bigint | null {
  const candidates = [
    input.previewRecordEventId,
    input.previewEventId,
    input.preview_event_id,
    input.eventIdFromPreview,
    input.previewRecord?.eventId,
    typeof input.previewRecord?.event_id === 'object' && input.previewRecord?.event_id !== null
      ? (input.previewRecord.event_id as { id?: number | bigint | null }).id
      : input.previewRecord?.event_id,
    typeof input.preview_record?.event_id === 'object' && input.preview_record?.event_id !== null
      ? (input.preview_record.event_id as { id?: number | bigint | null }).id
      : input.preview_record?.event_id,
    typeof input.preview_record_ref?.event_id === 'object' && input.preview_record_ref?.event_id !== null
      ? (input.preview_record_ref.event_id as { id?: number | bigint | null }).id
      : input.preview_record_ref?.event_id,
    typeof input.cardCampaign?.previewRecord?.event_id === 'object' && input.cardCampaign?.previewRecord?.event_id !== null
      ? (input.cardCampaign.previewRecord.event_id as { id?: number | bigint | null }).id
      : input.cardCampaign?.previewRecord?.event_id,
    typeof input.card_campaign?.preview_record_ref?.event_id === 'object' && input.card_campaign?.preview_record_ref?.event_id !== null
      ? (input.card_campaign.preview_record_ref.event_id as { id?: number | bigint | null }).id
      : input.card_campaign?.preview_record_ref?.event_id,
  ];
  for (const c of candidates) {
    if (typeof c === 'number' || typeof c === 'bigint') return c;
  }
  return null;
}

function resolveIsCardEventMailing(input: MailingDomainInput): boolean {
  const explicit =
    input.isCardEventMailing ??
    input.is_card_event_mailing ??
    input.cardEventMailing ??
    input.card_event_mailing;
  if (typeof explicit === 'boolean') return explicit;

  const resModel =
    input.resModel ??
    input.res_model ??
    input.cardCampaignResModel ??
    input.card_campaign_res_model ??
    input.cardCampaign?.resModel ??
    input.cardCampaign?.res_model ??
    input.card_campaign?.res_model ??
    null;
  const allowed =
    input.allowedEventModelNames ??
    input.allowed_event_model_names ??
    input.allowedModels ??
    input.allowed_models ??
    [];
  if (typeof resModel === 'string' && Array.isArray(allowed) && allowed.length > 0) {
    return allowed.includes(resModel);
  }
  if (typeof resModel === 'string' && resModel.startsWith('event.')) {
    return true;
  }
  return true;
}

/**
 * `_compute_mailing_domain` (mailing_mailing.py:12-44): ports the event-specific
 * branch. The caller supplies the domain before `super()` (for event-id
 * extraction) and the domain after `super()` (the rebuilt base domain).
 */
export function computeMailingDomain(...args: unknown[]): Domain {
  // Positional: computeMailingDomain(previousDomain, baseDomain, eventId?, previewEventId?)
  if (Array.isArray(args[0]) && Array.isArray(args[1])) {
    const previous = args[0] as Domain;
    const base = args[1] as Domain;
    const previousEventId = getMailingDomainEventId(previous);
    const fallback = (args[3] as number | bigint | null) ?? null;
    const eventId = (args[2] as number | bigint | null) ?? previousEventId ?? fallback;
    const isCard = args[4] !== false;
    if (!isCard || eventId === null || eventId === undefined) {
      return [...base];
    }
    return transformMailingDomain(base, eventId as number | bigint);
  }

  // Positional: computeMailingDomain(baseDomain, eventId)
  if (Array.isArray(args[0]) && (typeof args[1] === 'number' || typeof args[1] === 'bigint' || args[1] === null)) {
    const base = args[0] as Domain;
    const eventId = args[1] as number | bigint | null;
    if (eventId === null || eventId === undefined) {
      return [...base];
    }
    return transformMailingDomain(base, eventId as number | bigint);
  }

  const input = (args[0] ?? {}) as MailingDomainInput;
  const previous =
    input.previousDomain ??
    input.previousMailingDomain ??
    input.previous_domain ??
    input.previous_mailing_domain ??
    input.oldDomain ??
    ([] as unknown as Domain);
  const base =
    input.baseDomain ??
    input.baseMailingDomain ??
    input.mailingDomain ??
    input.domain ??
    input.superDomain ??
    input.superMailingDomain ??
    input.defaultDomain ??
    input.default_domain ??
    ([] as unknown as Domain);

  const isCard = resolveIsCardEventMailing(input);
  const previousEventId = getMailingDomainEventId(previous as Domain);
  const fallback = extractPreviewEventId(input);
  const eventId = previousEventId ?? fallback;

  if (!isCard || eventId === null || eventId === undefined) {
    return Array.isArray(base) ? [...base] : [];
  }
  return transformMailingDomain(base as Domain, eventId as number | bigint);
}
