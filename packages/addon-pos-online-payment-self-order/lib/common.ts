export type OpaqueId = number | string;

export type CheckResult = { ok: true } | { ok: false; reason: string };

export type DomainLeaf = readonly [string, string, unknown];
export type DomainOr = readonly ['|', ...DomainExpr[]];
export type DomainAnd = readonly ['&', ...DomainExpr[]];
export type DomainExpr = DomainLeaf | DomainOr | DomainAnd;
