// Pure kiosk CSS generation and color helpers ported from kiosk_style.js.
// Sources: odoo-old/addons/pos_self_order/static/src/app/kiosk_style.js:7-121.
// DOM style insertion stays with the caller.

export function expandHexColor(hex: string): string {
  const normalized = hex.replace('#', '').trim();
  return normalized.length === 3
    ? normalized
        .split('')
        .map((char) => char + char)
        .join('')
    : normalized.padEnd(6, '0');
}

export function hexToRgbString(hex: string): string {
  const fullHex = expandHexColor(hex);
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(fullHex.slice(index, index + 2), 16));
  return `${r}, ${g}, ${b}`;
}

export function getKioskLuminance(hex: string): number {
  const fullHex = expandHexColor(hex);
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(fullHex.slice(index, index + 2), 16)) as [
    number,
    number,
    number,
  ];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** `mixColors` (kiosk_style.js:94-107). */
export function mixHexColors(color1: string, color2: string, weight: number): string {
  const first = expandHexColor(color1);
  const second = expandHexColor(color2);
  let result = '#';
  for (let index = 0; index < 3; index += 1) {
    const component1 = parseInt(first.slice(index * 2, index * 2 + 2), 16);
    const component2 = parseInt(second.slice(index * 2, index * 2 + 2), 16);
    const mixed = Math.round(component1 * weight + component2 * (1 - weight));
    result += mixed.toString(16).padStart(2, '0');
  }
  return result;
}

export function shadeHexColor(color: string, weight: number): string {
  return mixHexColors('#000000', color, weight);
}

/** `generateKioskCSS` (kiosk_style.js:7-70). */
export function generateKioskCss(companyPrimaryColor?: string | null): string {
  let bgPrimary = companyPrimaryColor || '';
  if (!bgPrimary || bgPrimary === '#875A7B') bgPrimary = '#714B67';
  const luminance = getKioskLuminance(bgPrimary);
  const isLightBackground = luminance > 0.55;
  const shadedPrimary = shadeHexColor(bgPrimary, 0.6);
  const textBgPrimary = isLightBackground
    ? shadeHexColor(bgPrimary, 0.95)
    : mixHexColors('#FFFFFF', bgPrimary, 0.95);
  const primaryTextBorder = isLightBackground ? shadedPrimary : bgPrimary;
  const buttonActiveColor = shadeHexColor(bgPrimary, 0.2);
  return `
        :root {
            --primary-rgb: ${hexToRgbString(bgPrimary)};
            --primary: ${bgPrimary};
        }

        .btn-primary {
            --btn-color: ${textBgPrimary};
            --btn-bg: ${bgPrimary};
            --btn-border-color: ${bgPrimary};
            --btn-hover-color: ${textBgPrimary};
            --btn-hover-bg: ${bgPrimary};
            --btn-hover-border-color: ${bgPrimary};
            --btn-focus-shadow-rgb: ${hexToRgbString(mixHexColors(textBgPrimary, bgPrimary, 0.15))};
            --btn-active-color: ${textBgPrimary};
            --btn-active-bg: ${buttonActiveColor};
            --btn-active-border-color: ${buttonActiveColor};
            --btn-active-shadow: 0;
            --btn-disabled-color: ${textBgPrimary};
            --btn-disabled-bg: ${bgPrimary};
            --btn-disabled-border-color: ${bgPrimary};
        }

        .text-primary {
            --color: rgba(${hexToRgbString(primaryTextBorder)}, var(--text-opacity, 1));
        }

        .border-primary {
            border-color: ${primaryTextBorder} !important;
        }

        .text-bg-primary :is(h1, h2, h3, h4, h5, h6) {
            color: ${textBgPrimary};
        }
      
        .text-bg-primary .btn-link, .badge.text-bg-primary, .btn.text-bg-primary {
            color: ${textBgPrimary} !important;
        }

        .text-bg-primary .btn-link:hover {
            color: ${mixHexColors(textBgPrimary, bgPrimary, 0.85)} !important;
        }

        .o_self_background {
            background-color: ${mixHexColors('#ffffff', bgPrimary, 0.85)};
        }
    `;
}

export function isLightKioskBackground(hex: string): boolean {
  return getKioskLuminance(hex) > 0.55;
}
