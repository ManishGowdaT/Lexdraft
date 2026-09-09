const fs = require('fs');

async function main() {
  const { extractDocumentContent, isDistinctiveColor } = require('./src/services/pdf-extraction/pdfExtractor.service');
  const { createMaskedPdf } = require('./src/services/pdfMasking.service');

  const masterPath = 'exports/template_d9510c2c-8be5-481e-8106-892f09df1efd_master.pdf';
  const masterBuf = fs.readFileSync(masterPath);

  console.log('Step 1: Extracting candidates (including red punctuation)...');
  const extraction = await extractDocumentContent(masterBuf);
  const colorCandidates = extraction.allCandidates.filter(c => c.signalType === 'color');
  console.log('  Total candidates: ' + extraction.allCandidates.length);
  console.log('  Color candidates: ' + colorCandidates.length);
  colorCandidates.forEach(c => console.log('    p' + c.page + ' "' + c.text.replace(/\n/g,'NL').slice(0,40) + '" bbox:x=' + c.bbox.x.toFixed(2) + ' y=' + c.bbox.y.toFixed(2) + ' w=' + c.bbox.width.toFixed(2) + ' h=' + c.bbox.height.toFixed(2)));

  console.log('\nStep 2: Generating masked PDF with MASK_PAD=3...');
  const maskedBuf = await createMaskedPdf(masterBuf, extraction.allCandidates);
  fs.writeFileSync('exports/_diagnostic_masked_final.pdf', maskedBuf);

  console.log('\nStep 3: Scanning masked PDF for ANY red pixels...');
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = require('@napi-rs/canvas');
  const maskedDoc = await pdfjsLib.getDocument({ data: new Uint8Array(maskedBuf), useSystemFonts: true }).promise;

  let totalHard = 0, totalFringe = 0;
  for (let pageNum = 1; pageNum <= maskedDoc.numPages; pageNum++) {
    const page = await maskedDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let pageHard = 0, pageFringe = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i+1], b = pixels[i+2], a = pixels[i+3];
      if (a <= 10 || (r > 240 && g > 240 && b > 240)) continue;
      if (isDistinctiveColor(r, g, b)) { pageHard++; totalHard++; }
      else if (r >= 150 && r > g * 1.4 && r > b * 1.4 && g <= 160 && b <= 160) { pageFringe++; totalFringe++; }
    }
    console.log('  Page ' + pageNum + ': hard=' + pageHard + ' fringe=' + pageFringe);
  }
  console.log('\nTOTAL: hard=' + totalHard + ' fringe=' + totalFringe);
  if (totalHard === 0 && totalFringe === 0) {
    console.log('RESULT: ✓ PASS — ZERO red pixels remain in the masked PDF');
  } else {
    console.log('RESULT: ✗ FAIL — ' + (totalHard + totalFringe) + ' red/fringe pixels still remain');
  }
}
main().catch(e => { console.error(e); process.exit(1); });
