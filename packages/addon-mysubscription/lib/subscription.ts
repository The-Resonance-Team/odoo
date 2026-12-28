// Pure ports of Odoo 20 mysubscription decisions.
// Source: odoo-old/addons/mysubscription/models/mysubscription.py

export function hasSubscription(input: {
  readonly enterpriseCode?: string | null;
  readonly expirationDate?: string | null;
  readonly now?: Date;
}): boolean {
  const code = input.enterpriseCode ?? '';
  const expiration = input.expirationDate ?? '';
  if (!code || !expiration) return false;
  // Odoo uses fields.Datetime.from_string then compares to datetime.utcnow()
  const exp = new Date(expiration.includes('T') ? expiration : expiration.replace(' ', 'T') + 'Z');
  if (Number.isNaN(exp.getTime())) return false;
  const now = input.now ?? new Date();
  return exp.getTime() > now.getTime();
}

export function dashboardData(input: {
  readonly isSystem: boolean;
  readonly baseUrl?: string | null;
  readonly enterpriseCode?: string | null;
  readonly expirationDate?: string | null;
  readonly showDatabaseAction?: boolean;
  readonly now?: Date;
}) {
  return {
    base_url: input.baseUrl ?? '',
    has_subscription: hasSubscription({
      enterpriseCode: input.enterpriseCode,
      expirationDate: input.expirationDate,
      now: input.now,
    }),
    enterprise_code: input.isSystem ? (input.enterpriseCode ?? '') : '',
    show_database_action: input.showDatabaseAction ?? true,
  };
}

export function canViewIapData(input: {
  readonly isSystem: boolean;
  readonly hasIapAccountModel: boolean;
}): boolean {
  return input.isSystem && input.hasIapAccountModel;
}
