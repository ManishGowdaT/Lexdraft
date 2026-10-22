/* Build-time only: load existing local metadata without React, env, database or network. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
const hashes = {};
const cache = new Map();
function read(file) {
  const absolute = path.resolve(root, file);
  const relative = path.relative(root, absolute).replace(/\\/g, '/');
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Source outside repository.');
  const text = fs.readFileSync(absolute, 'utf8');
  hashes[relative] = crypto.createHash('sha256').update(text).digest('hex');
  return text;
}
function load(file) {
  let absolute = path.resolve(root, file);
  if (!path.extname(absolute)) absolute += '.ts';
  const relative = path.relative(root, absolute).replace(/\\/g, '/');
  if (!/^(src\/(config\/agreements|types|assets)\/|shared\/)/.test(relative)) throw new Error('Blocked metadata import: ' + relative);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const source = read(absolute);
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} }; cache.set(absolute, mod);
  const req = id => { if (!id.startsWith('.')) throw new Error('External metadata import blocked.'); return load(path.resolve(path.dirname(absolute), id)); };
  vm.runInThisContext('(function(exports,require,module){' + js + '\n})', { filename: relative })(mod.exports, req, mod);
  return mod.exports;
}
/** Literal declarations used by an existing renderer; evaluation has no app globals/imports. */
function literal(file, name) {
  const source = read(file);
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let value;
  function walk(n) {
    if (ts.isVariableDeclaration(n) && n.name.getText(ast) === name && n.initializer) {
      const js = ts.transpileModule('module.exports = ' + n.initializer.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
      const mod = { exports: {} }; vm.runInNewContext(js, { module: mod }); value = mod.exports;
    }
    ts.forEachChild(n, walk);
  }
  walk(ast); if (value === undefined) throw new Error('Missing literal metadata: ' + file + ':' + name); return value;
}
module.exports = { root, read, load, literal, hashes, ts };
