const fs = require('fs');

async function main() {
  const { isDistinctiveColor } = require('./src/services/pdf-extraction/pdfExtractor.service');

  const masterPath = 'exports/template_d9510c2c-8be5-481e-8106-892f09df1efd_master.pdf';
  const masterBuf = fs.readFileSync(masterPath);

  // Scan the MASTER PDF (not masked) at page 2, y=140-170 to see what text is there
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createCanvas } = require('@napi-rs/canvas');
  const masterDoc = await pdfjsLib.getDocument({ data: new Uint8Array(masterBuf), useSystemFonts: true }).promise;

  const page = await masterDoc.getPage(2);
  const viewport = page.getViewport({ scale: 1 });

  // Also get text content to understand what's at y=153-156
  const textContent = await page.getTextContent();
  console.log('\nAll text items on page 2:');
  textContent.items.forEach(item => {
    const y_topdown = viewport.height - item.transform[5] - (item.height || 12);
    if (y_topdown >= 100 && y_topdown <= 200) {
      console.log('  "' + item.str + '" => x=' + item.transform[4].toFixed(2) + ' y_topdown=' + y_topdown.toFixed(2) + ' h=' + (item.height||'?') + ' fillColor=' + item.fillColor);
    }
  });

  // Also check the operator list for fill colors in that region
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  const ctx = canvas.getContext('2d');
  // Scan a tight strip at y=148-162
  const strip = ctx.getImageData(60, 148, 100, 14).data;
  console.log('\nPixel strip at y=148-162, x=60-160 (master PDF):');
  for (let i = 0; i < strip.length; i += 4) {
    const pidx = i / 4;
    const px = 60 + (pidx % 100);
    const py = 148 + Math.floor(pidx / 100);
    const r = strip[i], g = strip[i+1], b = strip[i+2], a = strip[i+3];
    if (a <= 10 || (r > 240 && g > 240 && b > 240)) continue;
    console.log('  px=' + px + ' py=' + py + ' rgb(' + r + ',' + g + ',' + b + ') isRed=' + isDistinctiveColor(r,g,b));
  }
}

main().catch(e => { console.error(e); process.exit(1); });
