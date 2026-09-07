/**
 * Masking Geometry Diagnostic
 * Measures the gap between the stored candidate bbox and the actual rendered
 * red-pixel envelope at extraction scale (scale=1) for each candidate in a
 * real Agreement of Sale master PDF.
 *
 * Usage (from repo root):
 *   npx tsx tests/unit/maskingDiagnostic.mts [path-to-master.pdf]
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { isDistinctiveColor, extractDocumentContent } from '../../server/src/services/pdf-extraction/pdfExtractor.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Pixel measurement helpers ────────────────────────────────────────────────

/**
 * Scans a canvas region (bbox + SCAN_MARGIN on each side) and classifies every
 * non-background pixel as:
 *   - hardRed:  passes isDistinctiveColor() — full saturation red
 *   - fringeRed: blended anti-aliased edge pixel that is reddish but below the
 *                strict threshold  (r >= 150 && r > g*1.4 && r > b*1.4)
 *
 * Returns maximum pixel overflow beyond the bbox boundary in each direction.
 */
function measureOverflow(
  canvas: any,
  bbox: { x: number; y: number; width: number; height: number },
  SCAN_MARGIN = 6,
) {
  const ctx = canvas.getContext('2d');
  const scanX = Math.max(0, Math.floor(bbox.x - SCAN_MARGIN));
  const scanY = Math.max(0, Math.floor(bbox.y - SCAN_MARGIN));
  const scanRight = Math.min(canvas.width, Math.ceil(bbox.x + bbox.width + SCAN_MARGIN));
  const scanBottom = Math.min(canvas.height, Math.ceil(bbox.y + bbox.height + SCAN_MARGIN));
  const scanW = scanRight - scanX;
  const scanH = scanBottom - scanY;
  if (scanW <= 0 || scanH <= 0) return null;

  const pixels = ctx.getImageData(scanX, scanY, scanW, scanH).data;

  let overflowLeft = 0, overflowRight = 0, overflowTop = 0, overflowBottom = 0;
  let hardRedCount = 0, fringeRedCount = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < pixels.length; i += 4) {
    const pidx = i / 4;
    const px = scanX + (pidx % scanW);
    const py = scanY + Math.floor(pidx / scanW);
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];

    if (a <= 10) continue;
    if (r > 240 && g > 240 && b > 240) continue; // near-white background

    const isHardRed = isDistinctiveColor(r, g, b);
    // Fringe: reddish but below strict threshold — anti-aliased edge blended
    const isFringeRed = !isHardRed && r >= 150 && r > g * 1.4 && r > b * 1.4 && g <= 160 && b <= 160;

    if (!isHardRed && !isFringeRed) continue;

    if (isHardRed) hardRedCount++;
    else fringeRedCount++;

    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
    minY = Math.min(minY, py); maxY = Math.max(maxY, py);

    // Measure overflow beyond bbox
    if (px < bbox.x)                     overflowLeft   = Math.max(overflowLeft,   bbox.x - px);
    if (px > bbox.x + bbox.width - 1)    overflowRight  = Math.max(overflowRight,  px - (bbox.x + bbox.width - 1));
    if (py < bbox.y)                      overflowTop    = Math.max(overflowTop,    bbox.y - py);
    if (py > bbox.y + bbox.height - 1)   overflowBottom = Math.max(overflowBottom, py - (bbox.y + bbox.height - 1));
  }

  if (hardRedCount === 0 && fringeRedCount === 0) return null;

  return {
    envelope: { left: minX, top: minY, right: maxX, bottom: maxY },
    overflowLeft, overflowRight, overflowTop, overflowBottom,
    hardRedCount, fringeRedCount,
    anyOverflow: overflowLeft > 0 || overflowRight > 0 || overflowTop > 0 || overflowBottom > 0,
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function runDiagnostic(pdfPath: string) {
  console.log('\n' + '═'.repeat(100));
  console.log('MASKING GEOMETRY DIAGNOSTIC');
  console.log(`PDF: ${pdfPath}`);
  console.log('═'.repeat(100) + '\n');

  const pdfBuffer = fs.readFileSync(pdfPath);

  // ── Run the standard extraction pipeline (same as the worker) ─────────────
  const extraction = await extractDocumentContent(pdfBuffer);
  console.log(`Extraction complete: ${extraction.pageCount} pages, ${extraction.allCandidates.length} candidates\n`);

  // ── Render each page at scale=1 (exact same scale used in extraction) ─────
  const pdfjsLib: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const canvasModule: any = await import('@napi-rs/canvas');
  const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBuffer), useSystemFonts: true }).promise;

  let totalCandidates = 0;
  let overflowCandidates = 0;
  let maxOverflowAny = 0;
  let globalMaxL = 0, globalMaxR = 0, globalMaxT = 0, globalMaxB = 0;

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const pageCandidates = extraction.allCandidates.filter(c => c.page === pageNum);
    if (!pageCandidates.length) continue;

    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = canvasModule.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

    console.log(`── Page ${pageNum} (${viewport.width.toFixed(0)}×${viewport.height.toFixed(0)}, ${pageCandidates.length} candidates) ──`);

    for (const c of pageCandidates) {
      totalCandidates++;
      const m = measureOverflow(canvas, c.bbox);

      const text = c.text.replace(/\n/g, '↵').slice(0, 55).padEnd(55);
      console.log(`  [${c.signalType.padEnd(11)}] "${text}"`);
      console.log(`    Stored bbox   : x=${c.bbox.x.toFixed(2).padStart(7)} y=${c.bbox.y.toFixed(2).padStart(7)} w=${c.bbox.width.toFixed(2).padStart(7)} h=${c.bbox.height.toFixed(2).padStart(7)}`);

      if (!m) {
        console.log(`    No red pixels detected in scan region (already white/empty?)`);
        console.log('');
        continue;
      }

      console.log(`    Red envelope  : L=${m.envelope.left.toFixed(2).padStart(7)} T=${m.envelope.top.toFixed(2).padStart(7)} R=${m.envelope.right.toFixed(2).padStart(7)} B=${m.envelope.bottom.toFixed(2).padStart(7)}`);
      console.log(`    Pixels        : hardRed=${String(m.hardRedCount).padStart(5)}, fringeRed=${String(m.fringeRedCount).padStart(5)}`);

      if (m.anyOverflow) {
        overflowCandidates++;
        console.log(`    OVERFLOW ⚠    : L=${m.overflowLeft.toFixed(2).padStart(6)} R=${m.overflowRight.toFixed(2).padStart(6)} T=${m.overflowTop.toFixed(2).padStart(6)} B=${m.overflowBottom.toFixed(2).padStart(6)}`);
        globalMaxL = Math.max(globalMaxL, m.overflowLeft);
        globalMaxR = Math.max(globalMaxR, m.overflowRight);
        globalMaxT = Math.max(globalMaxT, m.overflowTop);
        globalMaxB = Math.max(globalMaxB, m.overflowBottom);
        maxOverflowAny = Math.max(maxOverflowAny, m.overflowLeft, m.overflowRight, m.overflowTop, m.overflowBottom);
      } else {
        console.log(`    Coverage      : ✓ bbox fully contains all red+fringe pixels`);
      }
      console.log('');
    }
  }

  console.log('═'.repeat(100));
  console.log('SUMMARY');
  console.log(`  Total candidates     : ${totalCandidates}`);
  console.log(`  With overflow        : ${overflowCandidates}`);
  console.log(`  Max overflow any dir : ${maxOverflowAny.toFixed(2)} px`);
  if (overflowCandidates > 0) {
    console.log(`  Max overflow per dir : L=${globalMaxL.toFixed(2)} R=${globalMaxR.toFixed(2)} T=${globalMaxT.toFixed(2)} B=${globalMaxB.toFixed(2)}`);
    console.log(`\n  ROOT CAUSE: Red pixels (including fringe) extend up to ${maxOverflowAny.toFixed(1)} px beyond stored bbox`);
    console.log(`  MINIMUM SAFE PADDING NEEDED: ${Math.ceil(maxOverflowAny) + 1} PDF user-space units`);
    console.log(`  (Must verify this padding does not reach adjacent non-red content)`);
  } else {
    console.log(`\n  All bboxes cover their red pixels at scale=1.`);
    console.log(`  Root cause is NOT bbox undershoot. Check coordinate system or rendering scale mismatch.`);
  }
  console.log('═'.repeat(100) + '\n');
}

// ─── Entry ────────────────────────────────────────────────────────────────────

const pdfArg = process.argv[2];
const exportsDir = path.resolve(__dirname, '../../server/exports');

let pdfToRun = pdfArg ? path.resolve(pdfArg) : null;

if (!pdfToRun) {
  const files = fs.readdirSync(exportsDir)
    .filter(f => f.endsWith('_master.pdf'))
    .map(f => ({ name: f, size: fs.statSync(path.join(exportsDir, f)).size, mtime: fs.statSync(path.join(exportsDir, f)).mtimeMs }))
    .filter(f => f.size > 60000) // Real PDFs are ~68KB
    .sort((a, b) => b.mtime - a.mtime); // Most recent first

  if (!files.length) { console.error('No real master PDF found. Pass one as argument.'); process.exit(1); }
  pdfToRun = path.join(exportsDir, files[0].name);
  console.log(`Auto-selected: ${files[0].name} (${files[0].size} bytes, ${new Date(files[0].mtime).toISOString()})`);
}

runDiagnostic(pdfToRun).catch(e => { console.error(e); process.exit(1); });
