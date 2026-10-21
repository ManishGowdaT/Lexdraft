/* Synthetic compiler screenshot comparison only. No app, env, database or network. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { createCanvas, loadImage } = require('../../../server/node_modules/@napi-rs/canvas');
async function main() {
  const folder = __dirname;
  const output = path.resolve('output/client-intake-phase6');
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PHASE6_CHROMIUM_PATH || 'C:/Users/Manish gowda/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe' });
  const results = [];
  try {
    for (const file of fs.readdirSync(folder).filter(f => f.endsWith('.manual.html'))) {
      const agreement = file.replace('.manual.html', '');
      const pair = [];
      for (const mode of ['manual', 'autofill']) {
        const html = fs.readFileSync(path.join(folder, `${agreement}.${mode}.html`), 'utf8');
        const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
        await page.route('**/*', route => route.abort());
        await page.setContent(html, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const png = await page.screenshot({ path: path.join(output, `${agreement}.${mode}.png`), fullPage: true, animations: 'disabled' });
        const bitmap = await loadImage(png);
        const canvas = createCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d'); context.drawImage(bitmap, 0, 0);
        pair.push({ htmlHash: crypto.createHash('sha256').update(html).digest('hex'), imageHash: crypto.createHash('sha256').update(png).digest('hex'), width: bitmap.width, height: bitmap.height, pixels: context.getImageData(0, 0, bitmap.width, bitmap.height).data });
        await page.close();
      }
      let changedPixels = 0, maxChannelDelta = 0;
      for (let i = 0; i < pair[0].pixels.length; i += 4) {
        let changed = false;
        for (let c = 0; c < 4; c++) { const delta = Math.abs(pair[0].pixels[i+c] - pair[1].pixels[i+c]); if (delta) changed = true; maxChannelDelta = Math.max(maxChannelDelta, delta); }
        if (changed) changedPixels++;
      }
      // Allow only sparse low-level raster noise; HTML and geometry must remain exact.
      const passed = pair[0].htmlHash === pair[1].htmlHash && pair[0].width === pair[1].width && pair[0].height === pair[1].height && changedPixels <= 10 && maxChannelDelta <= 16;
      const { pixels, ...metadata } = pair[0];
      results.push({ agreement, passed, changedPixels, maxChannelDelta, ...metadata });
      if (!passed) throw Error(`Manual/autofill rendering differs: ${agreement} (${changedPixels} pixels, delta ${maxChannelDelta})`);
    }
    if (results.length !== 9) throw Error('Expected all nine built-in agreements');
    fs.writeFileSync(path.join(folder, 'RENDER_RESULTS.json'), JSON.stringify({ scope: 'Synthetic English compiler HTML screenshots, one long factual root field per agreement. Not production preview, PDF, DOCX or persisted document validation. External resources blocked.', results }, null, 2) + '\n');
    console.log(`All ${results.length} synthetic manual/autofill screenshot pairs pass the documented raster tolerance. Images: ${output}`);
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
