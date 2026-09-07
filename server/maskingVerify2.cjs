const fs = require('fs');
const path = require('path');

async function main() {
  const { extractDocumentContent, isDistinctiveColor } = require('./src/services/pdf-extraction/pdfExtractor.service');
  const { createMaskedPdf } = require('./src/services/pdfMasking.service');

  const masterPath = 'exports/template_d9510c2c-8be5-481e-8106-892f09df1efd_master.pdf';
  const masterBuf = fs.readFileSync(masterPath);
  const extraction = await extractDocumentContent(masterBuf);

  // Re-run diagnostic after fix to find the remaining 5 pixels' exact coordinates
  const maskedBuf = await createMaskedPdf(masterBuf, extraction.allCandidates);

  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = require('@napi-rs/canvas');
  const maskedDoc = await pdfjsLib.getDocument({ data: new Uint8Array(maskedBuf), useSystemFonts: true }).promise;

  console.log('Locating remaining red pixels in masked PDF (Page 2):');
  const page = await maskedDoc.getPage(2);
  const viewport = page.getViewport({ scale: 1 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  const foundPixels = [];
  for (let i = 0; i < pixels.length; i += 4) {
    const pidx = i / 4;
    const px = pidx % canvas.width;
    const py = Math.floor(pidx / canvas.width);
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2], a = pixels[i+3];
    if (a <= 10 || (r > 240 && g > 240 && b > 240)) continue;
    const isHardRed = isDistinctiveColor(r, g, b);
    const isFringeRed = !isHardRed && r >= 150 && r > g * 1.4 && r > b * 1.4 && g <= 160 && b <= 160;
    if (isHardRed || isFringeRed) {
      foundPixels.push({ px, py, r, g, b, a, type: isHardRed ? 'HARD' : 'FRINGE' });
    }
  }

  console.log('Remaining red pixels:');
  foundPixels.forEach(p => console.log('  ' + p.type + ' px=' + p.px + ' py=' + p.py + ' rgb(' + p.r + ',' + p.g + ',' + p.b + ') a=' + p.a));

  // Now find what candidate this belongs to (page 2 candidate bbox from extraction)
  const page2cands = extraction.allCandidates.filter(c => c.page === 2);
  console.log('\nPage 2 candidates (post-fix with MASK_PAD=3):');
  page2cands.forEach(c => {
    // The mask rect with MASK_PAD=3
    const maskX = Math.max(0, c.bbox.x - 3);
    const maskY = Math.max(0, c.bbox.y - 3);
    const maskRight = Math.min(viewport.width, c.bbox.x + c.bbox.width + 3);
    const maskBottom = Math.min(viewport.height, c.bbox.y + c.bbox.height + 3);
    console.log('  candidate: x=' + c.bbox.x.toFixed(2) + ' y=' + c.bbox.y.toFixed(2) + ' w=' + c.bbox.width.toFixed(2) + ' h=' + c.bbox.height.toFixed(2));
    console.log('    mask covers: x=' + maskX.toFixed(2) + '-' + maskRight.toFixed(2) + '  y=' + maskY.toFixed(2) + '-' + maskBottom.toFixed(2));
    foundPixels.forEach(fp => {
      const inside = fp.px >= maskX && fp.px <= maskRight && fp.py >= maskY && fp.py <= maskBottom;
      const distLeft = fp.px - maskX;
      const distRight = maskRight - fp.px;
      const distTop = fp.py - maskY;
      const distBottom = maskBottom - fp.py;
      if (!inside) {
        const overflow = Math.max(-distLeft, -distRight, -distTop, -distBottom);
        console.log('    PIXEL OUTSIDE MASK: px=' + fp.px + ' py=' + fp.py + ' overflow=' + overflow.toFixed(2) + ' (L=' + distLeft.toFixed(2) + ' R=' + distRight.toFixed(2) + ' T=' + distTop.toFixed(2) + ' B=' + distBottom.toFixed(2) + ')');
      }
    });
  });
}

main().catch(e => { console.error(e); process.exit(1); });
