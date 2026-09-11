export type PageSize = 'A4' | 'LEGAL' | 'LETTER' | 'A3' | 'A5';

export interface PageSetup {
  size: PageSize;
  orientation: 'portrait';
  widthMm: number;
  heightMm: number;
  marginsPx: { top: number; right: number; bottom: number; left: number };
}

const SIZE_MM: Record<PageSize, [number, number]> = {
  A4: [210, 297], LEGAL: [216, 356], LETTER: [216, 279], A3: [297, 420], A5: [148, 210],
};

export const DEFAULT_PAGE_SETUP: PageSetup = {
  size: 'A4', orientation: 'portrait', widthMm: 210, heightMm: 297,
  marginsPx: { top: 48, right: 54, bottom: 48, left: 54 },
};

export function pageSetupDimensions(setup: PageSetup) {
  return { widthPx: setup.widthMm * 96 / 25.4, heightPx: setup.heightMm * 96 / 25.4 };
}

export function normalizePageSetup(input: unknown, fallback: PageSetup = DEFAULT_PAGE_SETUP): PageSetup {
  const value = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const size = typeof value.size === 'string' && value.size.toUpperCase() in SIZE_MM ? value.size.toUpperCase() as PageSize : fallback.size;
  const [defaultWidth, defaultHeight] = SIZE_MM[size];
  const margins = value.marginsPx && typeof value.marginsPx === 'object' ? value.marginsPx as Record<string, unknown> : {};
  const numberOr = (candidate: unknown, defaultValue: number) => typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0 ? candidate : defaultValue;
  return {
    size, orientation: 'portrait',
    widthMm: typeof value.widthMm === 'number' && value.widthMm > 0 ? value.widthMm : defaultWidth,
    heightMm: typeof value.heightMm === 'number' && value.heightMm > 0 ? value.heightMm : defaultHeight,
    marginsPx: {
      top: numberOr(margins.top, fallback.marginsPx.top), right: numberOr(margins.right, fallback.marginsPx.right),
      bottom: numberOr(margins.bottom, fallback.marginsPx.bottom), left: numberOr(margins.left, fallback.marginsPx.left),
    },
  };
}

export function pageSetupFromPreviewConfig(input: unknown): PageSetup {
  const value = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const width = typeof value.width === 'number' ? value.width : 0;
  const height = typeof value.height === 'number' ? value.height : 0;
  const size = (Object.keys(SIZE_MM) as PageSize[]).sort((a, b) => {
    const [aw, ah] = SIZE_MM[a]; const [bw, bh] = SIZE_MM[b];
    const da = Math.abs(aw * 96 / 25.4 - width) + Math.abs(ah * 96 / 25.4 - height);
    const db = Math.abs(bw * 96 / 25.4 - width) + Math.abs(bh * 96 / 25.4 - height);
    return da - db;
  })[0] || 'A4';
  return normalizePageSetup({ size, widthMm: width ? width * 25.4 / 96 : undefined, heightMm: height ? height * 25.4 / 96 : undefined,
    marginsPx: { top: value.top, right: value.right, bottom: value.bottom, left: value.left } });
}
