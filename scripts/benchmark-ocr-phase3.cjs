/* Synthetic-only local A/B benchmark for the existing and raw-image OCR paths. */
const { performance } = require('node:perf_hooks');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const samples = Number(args.find(x => x.startsWith('--samples='))?.split('=')[1] || 10);
if (!Number.isInteger(samples) || samples < 1 || samples > 100) throw Error('Samples must be 1..100');
const target = new URL(process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8010');
if (target.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname)
  || target.username || target.password || target.search || target.hash || !['', '/'].includes(target.pathname)) {
  throw Error('Benchmark requires a loopback-only OCR URL without credentials or URL parameters');
}
process.env.OCR_SERVICE_URL = target.origin;
const dep = name => require(path.join(root, 'server/node_modules', name));
const { createCanvas } = dep('@napi-rs/canvas');
const { mapDocumentCandidates } = require(path.join(root, 'server/dist/server/src/services/document-autofill/partyMapping.service'));
const { positionedText } = require(path.join(root, 'server/dist/server/src/services/document-autofill/documentTextLayout'));
const { ocrClient } = require(path.join(root, 'server/dist/server/src/services/pdf-extraction/ocrClient.service'));
const expected = 'SYNTHETIC-REFERENCE';
const label = 'Benchmark reference';
const field = { id: 'phase3-reference', sourceId: 'phase3-reference', label, section: 'Reference', group: 'Reference',
  control: 'text', owner: 'client', publishable: true, required: false, options: [], constraints: {}, conditions: [], dependencies: [],
  mapping: { statePath: 'private.phase3-reference', templateKeys: [] }, children: [] };
const quantile = (values, q) => values.length ? [...values].sort((a,b) => a-b)[Math.max(0, Math.ceil(q * values.length)-1)] : null;
function map(text, format) {
  const blocks = text.split(/[\r\n]+/).map(line => line.trim()).filter(Boolean).map((line, index) => ({ text: line, source: { kind: 'line', line: index + 1 } }));
  return mapDocumentCandidates({ fields: [field], document: { contractVersion: 1, format, method: 'image-ocr', text, blocks, warnings: [] }, answers: {} }).suggestions;
}
(async () => {
  const canvas = createCanvas(1200, 800);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'black'; context.font = '30px sans-serif'; context.fillText(`${label}: ${expected}`, 30, 150);
  const fixtures = [
    ['png', 'image/png', canvas.toBuffer('image/png')],
    ['jpeg', 'image/jpeg', canvas.toBuffer('image/jpeg', 90)],
    ['webp', 'image/webp', canvas.toBuffer('image/webp')],
  ];
  const rotated = createCanvas(800, 1200); const rotation = rotated.getContext('2d');
  rotation.translate(800, 0); rotation.rotate(Math.PI / 2); rotation.drawImage(canvas, 0, 0);
  fixtures.push(['rotated-png', 'image/png', rotated.toBuffer('image/png')]);
  canvas.width = 0; canvas.height = 0; rotated.width = 0; rotated.height = 0;

  // Warm both paths once, then measure serially so the OCR service's one-slot
  // concurrency limit does not confound preprocessing measurements.
  for (const [name, mimeType, buffer] of fixtures) {
    const old = async () => {
      const { loadImage } = dep('@napi-rs/canvas');
      const decoded = await loadImage(buffer);
      const normalized = createCanvas(decoded.width, decoded.height);
      normalized.getContext('2d').drawImage(decoded, 0, 0);
      const png = normalized.toBuffer('image/png');
      normalized.width = 0; normalized.height = 0;
      const response = await ocrClient.performOCR(1, png, 1, 45_000, undefined, 'image/png');
      if (response.failure) return { text: '', suggestions: [], failure: response.failure };
      const text = positionedText(response.candidates.map(candidate => ({ text: candidate.text, ...candidate.bbox })));
      return { text, suggestions: map(text, 'image') };
    };
    const raw = async () => {
      const response = await ocrClient.performOCR(1, buffer, 1, 45_000, undefined, mimeType);
      if (response.failure) return { text: '', suggestions: [], failure: response.failure };
      const text = positionedText(response.candidates.map(candidate => ({ text: candidate.text, ...candidate.bbox })));
      return { text, suggestions: map(text, 'image') };
    };
    // Prove the synthetic fixture is readable on both paths before reporting.
    const oldWarm = await old(); const rawWarm = await raw();
    const oldValues = JSON.stringify(oldWarm.suggestions.map(item => [item.fieldId, item.value]));
    const rawValues = JSON.stringify(rawWarm.suggestions.map(item => [item.fieldId, item.value]));
    const oldReferenceMatched = oldWarm.suggestions.some(item => item.value === expected);
    const rawReferenceMatched = rawWarm.suggestions.some(item => item.value === expected);
    if (oldValues !== rawValues || !oldReferenceMatched || !rawReferenceMatched) {
      throw Error(`Synthetic accuracy check failed for ${name}`);
    }
    const oldTimes = []; const rawTimes = [];
    for (let i = 0; i < samples; i++) {
      let start = performance.now(); await old(); oldTimes.push(performance.now() - start);
      start = performance.now(); await raw(); rawTimes.push(performance.now() - start);
    }
    console.log(JSON.stringify({ event: 'ocr_phase3_ab', fixture: name, samples,
      outputsMatch: oldValues === rawValues, oldReferenceMatched, rawReferenceMatched,
      oldP50Ms: quantile(oldTimes, .5), oldP95Ms: quantile(oldTimes, .95),
      rawP50Ms: quantile(rawTimes, .5), rawP95Ms: quantile(rawTimes, .95) }));
  }
})().catch(() => { console.error('Synthetic Phase 3 benchmark failed; no document data logged.'); process.exitCode = 1; });
