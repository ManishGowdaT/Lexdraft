export interface DocumentTextRun {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  breakAfter?: boolean;
}

/** Retain provider reading order while preserving physical lines and column boundaries. */
export function positionedText(runs: readonly DocumentTextRun[]): string {
  const lines: string[] = [];
  let parts: string[] = [];
  let previous: DocumentTextRun | undefined;
  let pendingBreak = false;
  const flush = () => { if (parts.length) lines.push(parts.join(' ').replace(/\s+/g, ' ').trim()); parts = []; };
  for (const run of runs) {
    const text = run.text.replace(/\0/g, '').trim();
    if (!text) { pendingBreak ||= Boolean(run.breakAfter); continue; }
    if (previous) {
      const height = Math.max(1, Math.min(Math.abs(previous.height), Math.abs(run.height)));
      const gap = run.x - (previous.x + previous.width);
      if (pendingBreak || Math.abs(run.y - previous.y) > Math.max(2, height * 0.45)
        || run.x < previous.x - 2 || gap > Math.max(60, height * 8)) flush();
    }
    parts.push(text);
    previous = run;
    pendingBreak = Boolean(run.breakAfter);
  }
  flush();
  return lines.join('\n');
}
