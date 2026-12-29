// Port of the database-free decisions in Odoo 20 api_doc's controller:
// field/method ordering, public-method visibility, documentable models and
// fields, and the final method dictionary.

import type { Signature } from './signature';
import { signatureAsDict } from './signature-dict';

/** Odoo 20 odoo/orm/models.py: MAGIC_COLUMNS. */
export const MAGIC_COLUMNS = [
  'id',
  'create_uid',
  'create_date',
  'write_uid',
  'write_date',
] as const;

/** api_doc's DOC_API_MAGIC_COLUMNS: MAGIC_COLUMNS with display_name second. */
export const DOC_API_MAGIC_COLUMNS: readonly string[] = (() => {
  const columns: string[] = [...MAGIC_COLUMNS];
  columns.splice(1, 0, 'display_name');
  return columns;
})();

/** A class of a model's MRO, as far as api_doc looks at it. */
export interface ClassInfo {
  /** The model's technical name (_name), null for abstract classes. */
  model: string | null;
  /** The module that introduced the class (_module). */
  module: string | null;
  /** Names defined on the class. */
  methods: readonly string[];
}

/**
 * Port of the MRO walk shared by _doc_method and sort_key_method: Odoo walks
 * the MRO backwards and keeps the first (base-most) class that has the method.
 */
export function findIntroducingClass(
  mro: readonly ClassInfo[],
  methodName: string,
): ClassInfo | undefined {
  for (let index = mro.length - 1; index >= 0; index -= 1) {
    if (mro[index].methods.includes(methodName)) {
      return mro[index];
    }
  }
  return undefined;
}

export type FieldSortKey =
  | { group: 1; index: number }
  | { group: 2; depth: number; name: string }
  | { group: 3; name: string };

/**
 * Port of sort_key_field: magic columns first in their hardcoded order, then
 * fields by introducing module depth and name, then custom x_ fields by name.
 */
export function fieldSortKey(
  sortedModules: readonly string[],
  fieldModules: readonly string[] | null | undefined,
  fieldName: string,
): FieldSortKey {
  if (fieldModules && fieldModules.length > 0) {
    const depth = sortedModules.indexOf(fieldModules[0]);
    if (depth === -1) {
      throw new Error(`Module ${fieldModules[0]} is not in the sorted module list`);
    }
    return { group: 2, depth, name: fieldName };
  }
  const magicIndex = DOC_API_MAGIC_COLUMNS.indexOf(fieldName);
  if (magicIndex !== -1) {
    return { group: 1, index: magicIndex };
  }
  if (!fieldName.startsWith('x_')) {
    throw new Error(
      `Unexpected field ${fieldName}: neither a magic column, a module field nor x_ custom`,
    );
  }
  return { group: 3, name: fieldName };
}

/** Compare field sort keys with Python tuple ordering. */
export function compareFieldSortKeys(a: FieldSortKey, b: FieldSortKey): number {
  if (a.group !== b.group) {
    return a.group - b.group;
  }
  if (a.group === 1) {
    return b.group === 1 ? a.index - b.index : 0;
  }
  if (a.group === 2) {
    if (b.group !== 2) {
      return 0;
    }
    return a.depth !== b.depth ? a.depth - b.depth : compareStrings(a.name, b.name);
  }
  return b.group === 3 ? compareStrings(a.name, b.name) : 0;
}

export interface MethodSortKey {
  depth: number;
  name: string;
}

/**
 * Port of sort_key_method: depth of the module that introduced the method in
 * the dependency graph, then the method name. A method introduced by a class
 * without a module (core) sorts at depth -1.
 */
export function methodSortKey(
  sortedModules: readonly string[],
  mro: readonly ClassInfo[],
  methodName: string,
): MethodSortKey {
  const introducing = findIntroducingClass(mro, methodName);
  if (!introducing) {
    throw new Error(`No class in the MRO defines ${methodName}`);
  }
  if (introducing.module === null) {
    return { depth: -1, name: methodName };
  }
  const depth = sortedModules.indexOf(introducing.module);
  if (depth === -1) {
    throw new Error(`Module ${introducing.module} is not in the sorted module list`);
  }
  return { depth, name: methodName };
}

/** Compare method sort keys with Python tuple ordering. */
export function compareMethodSortKeys(a: MethodSortKey, b: MethodSortKey): number {
  return a.depth !== b.depth ? a.depth - b.depth : compareStrings(a.name, b.name);
}

function compareStrings(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
}

/** Everything get_public_method looks at, as plain values. */
export interface PublicMethodDescriptor {
  name: string;
  /** A callable attribute exists on the model class. */
  callable: boolean;
  /** False for classmethod/staticmethod (the class and instance attribute are equal). */
  instanceBound: boolean;
  /** Some class in the MRO declares it with @api.private. */
  apiPrivate?: boolean;
  /** The attribute carries __deprecated__. */
  deprecated?: boolean;
  /** The name is in Odoo's _UNSAFE_ATTRIBUTES. */
  unsafe?: boolean;
}

/**
 * Port of is_public_method over get_public_method's decision: null when the
 * method is missing, inaccessible or private; otherwise whether it is public.
 */
export function isPublicMethod(descriptor: PublicMethodDescriptor): boolean | null {
  if (descriptor.name.startsWith('_') || descriptor.unsafe) {
    return null;
  }
  if (!descriptor.callable || !descriptor.instanceBound) {
    return null;
  }
  if (descriptor.apiPrivate) {
    return null;
  }
  return !descriptor.deprecated;
}

/**
 * Port of the _doc_index filters: the model must be in the registry and the
 * user must have read access. A model row left in the database but missing
 * from the registry (a ghost model) is skipped instead of crashing.
 */
export function isDocumentableModel(
  modelName: string,
  registryModelNames: ReadonlySet<string>,
  hasReadAccess: boolean,
): boolean {
  return registryModelNames.has(modelName) && hasReadAccess;
}

/** Port of the per-field filter in _doc_index. */
export function isDocumentableField(
  fieldName: string,
  modelFieldNames: ReadonlySet<string>,
  hasReadAccess: boolean,
): boolean {
  return modelFieldNames.has(fieldName) && hasReadAccess;
}

/**
 * Port of _doc_method's result: the signature dictionary plus the model and
 * module that introduced the method, falling back to "core".
 */
export function docMethodDictionary(
  signature: Signature,
  introducing: Pick<ClassInfo, 'model' | 'module'>,
): ReturnType<typeof signatureAsDict> & { model: string; module: string } {
  return {
    ...signatureAsDict(signature),
    model: introducing.model || 'core',
    module: introducing.module || 'core',
  };
}
