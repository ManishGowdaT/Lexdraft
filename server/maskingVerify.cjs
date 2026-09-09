const fs = require('fs');
const path = require('path');

async function main() {
  const { extractDocumentContent, isDistinctiveColor } = require('./src/services/pdf-extraction/pdfExtractor.service');
  const { createMaskedPdf } = require('./src/services/pdfMasking.service');

  const masterPath = 'exports/template_d9510c2c-8be5-481e-8106-892f09df1efd_master.pdf';
  const masterBuf = fs.readFileSync(masterPath);

  // Extract candidates (same as the worker does)
  const extraction = await extractDocumentContent(masterBuf);
  console.log('Candidates extracted:', extraction.allCandidates.length);

  // Apply the FIX — generate a new masked PDF
  const maskedBuf = await createMaskedPdf(masterBuf, extraction.allCandidates);
  const maskedPath = 'exports/_diagnostic_masked_fixed.pdf';
  fs.writeFileSync(maskedPath, maskedBuf);
  console.log('Fixed masked PDF written to', maskedPath);

  // Now scan the MASKED PDF — any remaining red pixels = remnants
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = require('@napi-rs/canvas');
  const maskedDoc = await pdfjsLib.getDocument({ data: new Uint8Array(maskedBuf), useSystemFonts: true }).promise;

  let totalHardRed = 0, totalFringeRed = 0;
  console.log('\nScanning MASKED PDF for red remnants:\n');

  for (let pageNum = 1; pageNum <= maskedDoc.numPages; pageNum++) {
    const page = await maskedDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

    let pageHardRed = 0, pageFringeRed = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i+1], b = pixels[i+2], a = pixels[i+3];
      if (a <= 10 || (r > 240 && g > 240 && b > 240)) continue;
      const isHardRed = isDistinctiveColor(r, g, b);
      const isFringeRed = !isHardRed && r >= 150 && r > g * 1.4 && r > b * 1.4 && g <= 160 && b <= 160;
      if (isHardRed) { pageHardRed++; totalHardRed++; }
      if (isFringeRed) { pageFringeRed++; totalFringeRed++; }
    }
    console.log('  Page ' + pageNum + ': hardRed=' + pageHardRed + ' fringeRed=' + pageFringeRed);
  }

  console.log('\nTOTAL remnant pixels in masked PDF: hard=' + totalHardRed + ' fringe=' + totalFringeRed);
  if (totalHardRed === 0 && totalFringeRed === 0) {
    console.log('RESULT: PASS — ZERO red pixels remain in the masked PDF');
  } else {
    console.log('RESULT: FAIL — red pixels still remain');
  }
}

main().catch(e => { console.error(e); process.exit(1); });
