const fs = require('fs');
const path = require('path');

async function main() {
  const pdfPath = process.argv[2] || path.resolve(__dirname, '../exports/template_d9510c2c-8be5-481e-8106-892f09df1efd_master.pdf');
  console.log('\n' + '='.repeat(90));
  console.log('MASKING GEOMETRY DIAGNOSTIC');
  console.log('PDF: ' + pdfPath);
  console.log('='.repeat(90) + '\n');

  // Load server services using ts-node
  const { extractDocumentContent, isDistinctiveColor } = require('./src/services/pdf-extraction/pdfExtractor.service');

  const pdfBuffer = fs.readFileSync(pdfPath);
  const extraction = await extractDocumentContent(pdfBuffer);
  console.log(`Extracted: ${extraction.pageCount} pages, ${extraction.allCandidates.length} candidates`);

  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = require('@napi-rs/canvas');

  const pdfDoc = await (await pdfjsLib).getDocument({ data: new Uint8Array(pdfBuffer), useSystemFonts: true }).promise;

  let totalCandidates = 0;
  let overflowCandidates = 0;
  let maxOverflowAny = 0;
  let globalMaxL = 0, globalMaxR = 0, globalMaxT = 0, globalMaxB = 0;

  const SCAN_MARGIN = 6;

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const pageCandidates = extraction.allCandidates.filter(c => c.page === pageNum);
    if (!pageCandidates.length) continue;

    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    const ctx = canvas.getContext('2d');

    console.log(`\nPage ${pageNum} (${Math.ceil(viewport.width)}x${Math.ceil(viewport.height)}):`);

    for (const c of pageCandidates) {
      totalCandidates++;
      const bbox = c.bbox;

      const scanX = Math.max(0, Math.floor(bbox.x - SCAN_MARGIN));
      const scanY = Math.max(0, Math.floor(bbox.y - SCAN_MARGIN));
      const scanRight = Math.min(canvas.width, Math.ceil(bbox.x + bbox.width + SCAN_MARGIN));
      const scanBottom = Math.min(canvas.height, Math.ceil(bbox.y + bbox.height + SCAN_MARGIN));
      const scanW = scanRight - scanX;
      const scanH = scanBottom - scanY;

      let overflowLeft = 0, overflowRight = 0, overflowTop = 0, overflowBottom = 0;
      let hardRedCount = 0, fringeRedCount = 0;

      if (scanW > 0 && scanH > 0) {
        const pixels = ctx.getImageData(scanX, scanY, scanW, scanH).data;
        for (let i = 0; i < pixels.length; i += 4) {
          const pidx = i / 4;
          const px = scanX + (pidx % scanW);
          const py = scanY + Math.floor(pidx / scanW);
          const r = pixels[i], g = pixels[i+1], b = pixels[i+2], a = pixels[i+3];
          if (a <= 10) continue;
          if (r > 240 && g > 240 && b > 240) continue;
          const isHardRed = isDistinctiveColor(r, g, b);
          const isFringeRed = !isHardRed && r >= 150 && r > g * 1.4 && r > b * 1.4 && g <= 160 && b <= 160;
          if (!isHardRed && !isFringeRed) continue;
          if (isHardRed) hardRedCount++;
          else fringeRedCount++;
          if (px < bbox.x) overflowLeft = Math.max(overflowLeft, bbox.x - px);
          if (px > bbox.x + bbox.width - 1) overflowRight = Math.max(overflowRight, px - (bbox.x + bbox.width - 1));
          if (py < bbox.y) overflowTop = Math.max(overflowTop, bbox.y - py);
          if (py > bbox.y + bbox.height - 1) overflowBottom = Math.max(overflowBottom, py - (bbox.y + bbox.height - 1));
        }
      }

      const anyOverflow = overflowLeft > 0 || overflowRight > 0 || overflowTop > 0 || overflowBottom > 0;
      const text = c.text.replace(/\n/g, 'NEWLINE').substring(0, 50);
      console.log(`  ["${text}"]  sig=${c.signalType}`);
      console.log(`    bbox: x=${bbox.x.toFixed(2)} y=${bbox.y.toFixed(2)} w=${bbox.width.toFixed(2)} h=${bbox.height.toFixed(2)}`);
      console.log(`    pixels: hard=${hardRedCount} fringe=${fringeRedCount}`);
      if (anyOverflow) {
        overflowCandidates++;
        console.log(`    *** OVERFLOW: L=${overflowLeft.toFixed(2)} R=${overflowRight.toFixed(2)} T=${overflowTop.toFixed(2)} B=${overflowBottom.toFixed(2)}`);
        globalMaxL = Math.max(globalMaxL, overflowLeft);
        globalMaxR = Math.max(globalMaxR, overflowRight);
        globalMaxT = Math.max(globalMaxT, overflowTop);
        globalMaxB = Math.max(globalMaxB, overflowBottom);
        maxOverflowAny = Math.max(maxOverflowAny, overflowLeft, overflowRight, overflowTop, overflowBottom);
      } else {
        console.log(`    coverage: OK - bbox contains all red pixels`);
      }
    }
  }

  console.log('\n' + '='.repeat(90));
  console.log('SUMMARY');
  console.log('  Total candidates   : ' + totalCandidates);
  console.log('  With overflow      : ' + overflowCandidates);
  console.log('  Max overflow (any) : ' + maxOverflowAny.toFixed(2) + ' px');
  if (overflowCandidates > 0) {
    console.log('  Per-direction max  : L=' + globalMaxL.toFixed(2) + ' R=' + globalMaxR.toFixed(2) + ' T=' + globalMaxT.toFixed(2) + ' B=' + globalMaxB.toFixed(2));
    console.log('\n  ROOT CAUSE: bbox undercovers by up to ' + maxOverflowAny.toFixed(2) + ' px');
    console.log('  REQUIRED PADDING : ' + (Math.ceil(maxOverflowAny) + 1) + ' PDF units');
  } else {
    console.log('\n  All bboxes cover red pixels at scale=1. Root cause is NOT bbox undersize.');
  }
  console.log('='.repeat(90) + '\n');
}

main().catch(e => { console.error(e); process.exit(1); });
