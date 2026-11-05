/* Synthetic only. Calls the compiled extraction pipeline, never the database. */
const { performance, monitorEventLoopDelay } = require('node:perf_hooks');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const samples = Number(args.find(x => x.startsWith('--samples='))?.split('=')[1] || 100);
if (!Number.isInteger(samples) || samples < 1 || samples > 1000) throw Error('Samples must be 1..1000');
const useOcr = args.includes('--ocr');
// Never allow this tool to load-test Render or a shared service.
const target = new URL(process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8010');
if (target.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname)
  || target.username || target.password || target.search || target.hash || !['', '/'].includes(target.pathname)) {
  throw Error('Benchmark requires a loopback-only OCR URL without credentials or URL parameters');
}
process.env.OCR_SERVICE_URL = target.origin;
const dep = name => require(path.join(root, 'server/node_modules', name));
const PDFDocument = dep('pdfkit');
const JSZip = dep('jszip');
const { createCanvas } = dep('@napi-rs/canvas');
const { extractDocumentSource } = require(path.join(root, 'server/dist/server/src/services/document-autofill/documentExtractionPipeline.service'));
const { mapDocumentCandidates } = require(path.join(root, 'server/dist/server/src/services/document-autofill/partyMapping.service'));
const fields = [{ id: 'benchmark', sourceId: 'benchmark', label: 'Benchmark reference', section: 'Reference', group: 'Reference',
  control: 'text', owner: 'client', publishable: true, required: false, options: [], constraints: {}, conditions: [], dependencies: [],
  mapping: { statePath: 'private.benchmark', templateKeys: [] }, children: [] }];
const expected = 'SYNTHETIC-REFERENCE';
const line = `Benchmark reference: ${expected}`;
const quantile = (values, q) => values.length ? [...values].sort((a,b) => a-b)[Math.max(0, Math.ceil(q * values.length)-1)] : null;
const pdf = (image, pages = 1, mixed = false) => new Promise(resolve => {
  const d = new PDFDocument(); const chunks = [];
  d.on('data', chunk => chunks.push(chunk)); d.on('end', () => resolve(Buffer.concat(chunks)));
  for (let page = 0; page < pages; page++) {
    if (page) d.addPage();
    if (image && !(mixed && page === 0)) d.image(image, 30, 60, { width: 540 });
    else { d.text(line); d.text('Synthetic document created solely for local performance validation.'); }
  }
  d.end();
});

(async () => {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${line}</w:t></w:r></w:p></w:body></w:document>`);
  const fixtures = [ ['digital.pdf', await pdf(), 'application/pdf'],
    ['synthetic.docx', await zip.generateAsync({ type: 'nodebuffer' }), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'] ];
  if (useOcr) {
    const c = createCanvas(1200, 800); const ctx = c.getContext('2d');
    ctx.fillStyle = 'white'; ctx.fillRect(0,0,1200,800); ctx.fillStyle = 'black'; ctx.font = '30px sans-serif'; ctx.fillText(line,30,150);
    const png = c.toBuffer('image/png');
    fixtures.push(['synthetic.png', png, 'image/png'], ['synthetic.jpg', c.toBuffer('image/jpeg'), 'image/jpeg'], ['scanned.pdf', await pdf(png), 'application/pdf']);
    if (args.includes('--extended')) {
      fixtures.push(['3page-scanned.pdf', await pdf(png, 3), 'application/pdf'], ['mixed.pdf', await pdf(png, 3, true), 'application/pdf']);
      const rotated = createCanvas(800, 1200); const rotation = rotated.getContext('2d');
      rotation.translate(800, 0); rotation.rotate(Math.PI / 2); rotation.drawImage(c, 0, 0);
      fixtures.push(['rotated.png', rotated.toBuffer('image/png'), 'image/png']);
      rotated.width = 0; rotated.height = 0;
      ctx.font = '14px sans-serif';
      for (let row=0; row<28; row++) ctx.fillText('Synthetic legal document detail for local benchmarking only.',30,210+row*18);
      fixtures.push(['dense.png', c.toBuffer('image/png'), 'image/png']);
    }
    c.width = 0; c.height = 0;
  }
  const lag = monitorEventLoopDelay({ resolution: 10 }); lag.enable();
  try {
    for (const [filename, buffer, mimeType] of fixtures) {
      const run = async () => {
        const started = performance.now();
        try {
          const document = await extractDocumentSource({ filename, buffer, mimeType });
          const mappingStart = performance.now();
          const result = mapDocumentCandidates({ fields, document, answers: {} });
          return { ms: performance.now()-started, mappingMs: performance.now()-mappingStart,
            accurate: result.suggestions.some(s => s.fieldId === 'benchmark' && s.value === expected), status: 200 };
        } catch (error) { return { ms: performance.now()-started, status: Number(error.statusCode) || 500 }; }
      };
      const first = await run(); const warm = [];
      const cpu = process.cpuUsage(); const started = performance.now(); let peakRss = process.memoryUsage().rss;
      const sampler = setInterval(() => { peakRss = Math.max(peakRss, process.memoryUsage().rss); }, 10);
      try { for (let i=0; i<samples; i++) warm.push(await run()); }
      finally { clearInterval(sampler); }
      const duration = performance.now()-started; const usage = process.cpuUsage(cpu);
      const success = warm.filter(r => r.status === 200);
      console.log(JSON.stringify({ event: 'ocr_benchmark', case: filename, samples,
        firstMs: first.ms, firstStatus: first.status, p50Ms: quantile(success.map(r=>r.ms),.5),
        p95Ms: quantile(success.map(r=>r.ms),.95), p99Ms: quantile(success.map(r=>r.ms),.99),
        mappingP95Ms: quantile(success.map(r=>r.mappingMs),.95), successfulRps: success.length/(duration/1000),
        errors: warm.length-success.length, correctFields: success.filter(r=>r.accurate).length,
        processCpuMs: (usage.user+usage.system)/1000, sampledNodePeakRssBytes: peakRss, eventLoopP95Ms: lag.percentile(95)/1e6 }));
      for (const concurrency of [1,5,10,25,50]) {
        const results = await Promise.all(Array.from({ length: concurrency }, run));
        console.log(JSON.stringify({ event: 'ocr_burst', case: filename.split('.').pop(), concurrency,
          success: results.filter(r=>r.status===200).length, busy: results.filter(r=>r.status===503).length,
          otherErrors: results.filter(r=>r.status!==200 && r.status!==503).length }));
      }
      lag.reset();
    }
  } finally { lag.disable(); }
})().catch(() => { console.error('Synthetic benchmark failed; no document data logged.'); process.exitCode = 1; });
