const fs = require('fs');

async function main() {
  const { isDistinctiveColor, hasMeaningfulCandidateText, extractDocumentContent } = require('./src/services/pdf-extraction/pdfExtractor.service');

  const masterPath = 'exports/template_d9510c2c-8be5-481e-8106-892f09df1efd_master.pdf';
  const masterBuf = fs.readFileSync(masterPath);

  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = require('@napi-rs/canvas');
  const masterDoc = await pdfjsLib.getDocument({ data: new Uint8Array(masterBuf), useSystemFonts: true }).promise;

  const page = await masterDoc.getPage(2);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();

  console.log('Page 2 ALL text items with y_topdown:');
  textContent.items.forEach((item, i) => {
    const y_topdown = viewport.height - item.transform[5] - (item.height || 12);
    console.log('  [' + i + '] str="' + JSON.stringify(item.str) + '" x=' + item.transform[4].toFixed(2) + ' y_topdown=' + y_topdown.toFixed(2) + ' h=' + (item.height||'?'));
  });

  console.log('\nhasMeaningfulCandidateText(",") =', hasMeaningfulCandidateText(','));
  console.log('hasMeaningfulCandidateText(",") for ", " =', hasMeaningfulCandidateText(', '));

  // Check if the comma is red by rendering and pixel-sampling  
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  const ctx = canvas.getContext('2d');

  // Sample at (74, 153-156) which we know has red pixels
  const px = ctx.getImageData(72, 138, 5, 25).data;
  console.log('\nPixels at x=72-77, y=138-162:');
  for (let i = 0; i < px.length; i += 4) {
    const pidx = i / 4;
    const pxx = 72 + (pidx % 5);
    const pxy = 138 + Math.floor(pidx / 5);
    const r = px[i], g = px[i+1], b = px[i+2], a = px[i+3];
    if (a <= 10 || (r > 242 && g > 242 && b > 242)) continue;
    console.log('  (' + pxx + ',' + pxy + ') rgb(' + r + ',' + g + ',' + b + ') a=' + a + ' isRed=' + isDistinctiveColor(r,g,b));
  }

  // Full extraction to see all extracted candidates on page 2
  const extraction = await extractDocumentContent(masterBuf);
  const page2candidates = extraction.allCandidates.filter(c => c.page === 2);
  console.log('\nExtracted candidates page 2: ' + page2candidates.length);
  page2candidates.forEach(c => console.log('  "' + c.text.replace(/\n/g,'NL').slice(0,50) + '" bbox:x=' + c.bbox.x.toFixed(2) + ' y=' + c.bbox.y.toFixed(2) + ' w=' + c.bbox.width.toFixed(2) + ' h=' + c.bbox.height.toFixed(2)));
}

main().catch(e => { console.error(e); process.exit(1); });
