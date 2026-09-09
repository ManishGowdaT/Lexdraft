export interface ManualLayoutRect { x: number; y: number; width: number; height: number; }
export interface ManualLayoutResult {
  rect: ManualLayoutRect;
  lines: string[];
  lineHeight: number;
  overflow: boolean;
}

export function wrapManualValue(value: string, width: number, measure: (text: string) => number): string[] {
  const result: string[] = [];
  for (const paragraph of value.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { result.push(''); continue; }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= width || !line) {
        if (!line && measure(candidate) > width) {
          let part = '';
          for (const character of word) {
            if (part && measure(part + character) > width) { result.push(part); part = ''; }
            part += character;
          }
          line = part;
        } else line = candidate;
      } else { result.push(line); line = word; }
    }
    if (line) result.push(line);
  }
  return result.length ? result : [''];
}

export function calculateManualLayout(
  source: ManualLayoutRect,
  value: string,
  pageWidth: number,
  pageHeight: number,
  obstacles: ManualLayoutRect[],
  measure: (text: string) => number,
  lineHeight = 14,
): ManualLayoutResult {
  const width = Math.max(2, source.width);
  const nearestObstacle = obstacles
    .filter((obstacle) => obstacle.y >= source.y + source.height - 1 && obstacle.x < source.x + width && obstacle.x + obstacle.width > source.x)
    .sort((a, b) => a.y - b.y)[0];
  const safeBottom = Math.min(pageHeight, nearestObstacle ? nearestObstacle.y - 2 : pageHeight - 2);
  const availableHeight = Math.max(source.height, safeBottom - source.y);
  const lines = wrapManualValue(value, width, measure);
  const requiredHeight = Math.max(source.height, lines.length * lineHeight);
  const right = Math.min(pageWidth, source.x + width);
  const boundedWidth = Math.max(2, right - Math.max(0, source.x));
  return { rect: { x: Math.max(0, source.x), y: Math.max(0, source.y), width: boundedWidth, height: Math.min(requiredHeight, availableHeight) }, lines, lineHeight, overflow: requiredHeight > availableHeight + 0.5 };
}
