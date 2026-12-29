// Pure port of the button style helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/button_style.js
// (commit 67611077d3ee). Labels are the English source strings: the caller
// translates them. Elements are replaced by their class list.

export interface ButtonTypeOption {
  type: string;
  label: string;
  className?: string;
  style?: string;
}

export const BUTTON_TYPES: ButtonTypeOption[] = [
  { type: 'link', label: 'Link', style: 'color: #008f8c;' },
  { type: 'primary', label: 'Button Primary', className: 'btn btn-sm btn-primary' },
  { type: 'secondary', label: 'Button Secondary', className: 'btn btn-sm btn-secondary' },
  { type: 'custom', label: 'Custom' },
];

export const BUTTON_SHAPES = [
  { shape: '', label: 'Default' },
  { shape: 'rounded-pill', label: 'Default + Rounded' },
  { shape: 'outline', label: 'Outline' },
  { shape: 'outline rounded-pill', label: 'Outline + Rounded' },
  { shape: 'fill', label: 'Fill' },
  { shape: 'fill rounded-pill', label: 'Fill + Rounded' },
  { shape: 'flat', label: 'Flat' },
];

export const BUTTON_SIZES = [
  { size: 'sm', label: 'Small' },
  { size: '', label: 'Medium' },
  { size: 'lg', label: 'Large' },
];

/** Compute the class string for a button of the given type, size and shape. */
export function computeButtonClasses(
  classes: readonly string[],
  { type, size, shape }: { type?: string; size?: string; shape?: string },
): string {
  const result = classes.filter(
    (value) => !value.match(/^(btn.*|rounded-(circle|pill)|flat|(text|bg)-(o-color-\d$|\d{3}$))$/),
  );

  if (!type || type === 'link') {
    return result.filter(Boolean).join(' ');
  }

  result.push('btn');
  if (size) {
    result.push(`btn-${size}`);
  }

  let shapePrefix = '';
  if (shape) {
    const shapeValues = shape.split(' ');
    if (['outline', 'fill'].includes(shapeValues[0])) {
      shapePrefix = `${shapeValues[0]}-`;
      result.push(...shapeValues.slice(1));
    } else {
      result.push(...shapeValues);
    }
  }

  result.push(`btn-${shapePrefix}${type}`);

  return result.filter(Boolean).join(' ');
}

export function getButtonType(className: string): string {
  if (className.split(/\s+/).includes('btn')) {
    const match = className.match(/btn(-[a-z0-9_-]*)(primary|secondary|custom)/);
    return match?.pop() || 'link';
  }
  return 'link';
}

export function getButtonSize(className: string): string {
  return className.match(/btn-(sm|lg)/)?.[1] || '';
}

export function getButtonShape(className: string): string {
  const shapeToRegex = (shape: string) => {
    const parts = shape.trim().split(/\s+/);
    const regexParts = parts.map((cls) => {
      if (['outline', 'fill'].includes(cls)) {
        cls = `btn-${cls}`;
      } else if (cls === 'rounded-pill') {
        cls = 'rounded-(pill|circle)';
      }
      return `(?=.*\\b${cls}\\b)`;
    });
    return { regex: new RegExp(regexParts.join('')), nbParts: parts.length };
  };
  let shapeMatched = '';
  let matchScore = 0;
  for (const { shape } of BUTTON_SHAPES) {
    if (!shape) {
      continue;
    }
    const { regex, nbParts } = shapeToRegex(shape);
    if (regex.test(className) && matchScore < nbParts) {
      matchScore = nbParts;
      shapeMatched = shape;
    }
  }
  return shapeMatched;
}
