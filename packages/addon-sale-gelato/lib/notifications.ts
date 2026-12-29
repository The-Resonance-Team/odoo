// Pure port of the display_notification action dicts returned by the
// sale_gelato product actions (product_product.py:42-50,
// product_template.py:67-94).

export interface GelatoNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'success' | 'danger';
    readonly title: string;
    readonly message: string;
    readonly sticky: boolean;
    readonly next?: { readonly type: 'ir.actions.client'; readonly tag: 'soft_reload' };
  };
}

const SOFT_RELOAD = { type: 'ir.actions.client', tag: 'soft_reload' } as const;

/** `action_sync_gelato_template_info` (product_template.py:67-94): danger on API error, success otherwise. */
export function buildGelatoSyncNotification(error: string | null): GelatoNotificationAction {
  if (error) {
    return {
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'danger',
        title: 'Could not synchronize with Gelato',
        message: error,
        sticky: true,
      },
    };
  }
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'success',
      title: 'Successfully synchronized with Gelato',
      message: 'Missing product variants and images have been successfully created.',
      sticky: false,
      next: SOFT_RELOAD,
    },
  };
}

/** `action_generate_variant_gelato_images` (product_product.py:42-50). */
export function buildGelatoVariantImagesNotification(): GelatoNotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'success',
      title: 'Successfully updated print images.',
      message: 'Missing images have been successfully created.',
      sticky: false,
      next: SOFT_RELOAD,
    },
  };
}
