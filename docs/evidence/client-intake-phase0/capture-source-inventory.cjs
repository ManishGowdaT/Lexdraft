/* Phase 0 evidence capture only. Does not start the app, load env or connect to a DB. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '../../..');
const out = __dirname;
const cache = new Map();
const evidence = new Map();
const rel = p => path.relative(root, p).replace(/\\/g, '/');
function read(file) {
  const p = path.resolve(root, file);
  const text = fs.readFileSync(p, 'utf8');
  evidence.set(rel(p), crypto.createHash('sha256').update(text).digest('hex'));
  return text;
}
function load(file) {
  let p = path.resolve(root, file);
  if (p.endsWith('?raw')) return read(p.slice(0, -4));
  if (!path.extname(p)) p = ['.ts', '.tsx', '/index.ts'].map(x => p + x).find(fs.existsSync);
  if (!p || !p.startsWith(root + path.sep)) throw Error('Outside repository: ' + file);
  if (cache.has(p)) return cache.get(p).exports;
  if (!/^(src\/(config|types|assets|utils)\/|shared\/)/.test(rel(p))) throw Error('Blocked runtime import: ' + rel(p));
  const source = read(p);
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
  const mod = { exports: {} }; cache.set(p, mod);
  const localRequire = spec => {
    if (!spec.startsWith('.')) throw Error('Blocked external import: ' + spec);
    return load(path.resolve(path.dirname(p), spec));
  };
  const fn = vm.runInThisContext('(function(exports,require,module){' + result.outputText + '\n})', { filename: rel(p) });
  fn(mod.exports, localRequire, mod);
  return mod.exports;
}
const agreements = [
  ['house-rental','houseRental','HouseRental','house','HOUSE_WIZARD_TABS','DEFAULT_HOUSE_WIZARD_STATE','HouseAgreement','compileHouseAgreement'],
  ['sale','agreementOfSale','AgreementOfSale','agreementOfSale','AGREEMENT_OF_SALE_WIZARD_TABS','DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE','AgreementOfSale','compileAgreementOfSale'],
  ['gift','giftDeed','GiftDeed','giftDeed','GIFT_DEED_WIZARD_TABS','DEFAULT_GIFT_DEED_WIZARD_STATE','GiftDeed','compileGiftDeed'],
  ['release','releaseDeed','ReleaseDeed','releaseDeed','RELEASE_DEED_WIZARD_TABS','DEFAULT_RELEASE_DEED_WIZARD_STATE','ReleaseDeed','compileReleaseDeed'],
  ['mortgage','mortgageDeed','MortgageDeed','mortgageDeed','MORTGAGE_WIZARD_SECTIONS','DEFAULT_MORTGAGE_STATE','MortgageDeed','compileMortgageDeed'],
  ['trust','trustDeed','TrustDeed','trustDeed','TRUST_DEED_WIZARD_TABS','DEFAULT_TRUST_STATE','TrustDeed','compileTrustDeed'],
  ['will','will','Will','will','WILL_WIZARD_TABS','DEFAULT_WILL_STATE','Will','compileWill'],
  ['lease','leaseAgreement','LeaseAgreement','leaseAgreement','LEASE_AGREEMENT_WIZARD_TABS','DEFAULT_LEASE_STATE','LeaseAgreement','compileLeaseAgreement'],
  ['spa',null,'SpecialPowerOfAttorney',null,null,'DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE',null,'compileSpecialPowerOfAttorney'],
];
const clean = v => JSON.parse(JSON.stringify(v, (_k, x) => typeof x === 'function' ? { executableSource: x.toString() } : x));
function sourceAst(file) { return ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS); }
function literalDeclaration(file, name) {
  const sf = sourceAst(file); let result;
  function walk(n) {
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === name && n.initializer) {
      const source = 'module.exports = ' + n.initializer.getText(sf) + ';';
      const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
      const mod={exports:{}};
      vm.runInNewContext(code, { module:mod }); result=mod.exports;
    }
    ts.forEachChild(n,walk);
  }
  walk(sf); if (!result) throw Error('Missing literal ' + name); return result;
}
const questions=[], controls=[], interfaces=[], snapshots={};
function getPath(o, p) { return String(p).split('.').reduce((a,k)=>a?.[k],o); }
for (const a of agreements) {
  const [id,config,wizard,type,exportName,defaultName,compiler,fn] = a;
  const wizardFile='src/components/agreements/'+wizard+'Wizard.tsx';
  const typeFile=type ? 'src/types/'+type+'WizardTypes.ts' : 'shared/specialPowerOfAttorney.ts';
  const defs=type ? load(typeFile) : load('shared/specialPowerOfAttorney.ts');
  const defaults=defs[defaultName];
  let tabs;
  if (config) {
    const module=load('src/config/agreements/'+config+'Config.ts'); tabs=module[exportName];
  } else {
    const fields=literalDeclaration(wizardFile,'fields');
    tabs=Object.entries(fields).map(([id,questions])=>({id,label:id,questions:questions.map(q=>({...q,id:q.key}))}));
  }
  for (const tab of tabs) for (const group of tab.groups || [{id:tab.id,questions:tab.questions}]) for (const q of group.questions) {
    const row={agreement:id,section:tab.id,group:group.id,sourceId:q.id,statePath:q.statePath||q.path||q.id,label:q.label,control:q.controlType||q.control||q.type||'text',declaredRequired:q.required??false,options:q.options||[],condition:clean(q.showIf||q.showWhen||null),validation:q.validation||[],readOnly:!!(q.readOnly||q.type==='readonly'),defaultValue:getPath(defaults,q.statePath||q.path||q.id)??null,sourceFields:q.sourceFields||[],rowFields:clean(q.rowFields||[]),metadata:clean(q),source:config?'src/config/agreements/'+config+'Config.ts':wizardFile,compiler:compiler?'src/utils/'+compiler+'Compiler.ts':'shared/specialPowerOfAttorneyCompiler.ts',ownership:'UNCLASSIFIED: publication blocked until Phase 1 policy',mappingStatus:'Declared state path; custom renderer/alias overrides documented separately'};
    questions.push(row);
  }
  const sf=sourceAst(wizardFile);
  function walk(n) {
    if (ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)) {
      const tag=n.tagName.getText(sf);
      if (['input','select','textarea'].includes(tag) || /Repeater|Grid|Toggle|NumericInput|PersonTermField|ESignOption/.test(tag)) {
        const attrs={};
        for(const p of n.attributes.properties) if(ts.isJsxAttribute(p)) attrs[p.name.getText(sf)]=p.initializer?.getText(sf)||'true';
        const lc=sf.getLineAndCharacterOfPosition(n.getStart(sf));
        let parent=n.parent;
        while(parent && !ts.isJsxElement(parent) && parent!==sf) parent=parent.parent;
        controls.push({agreement:id,source:wizardFile,line:lc.line+1,tag,attributes:attrs,enclosingMarkup:parent?.getText(sf).slice(0,1600)||'',resolution:'Source evidence; dynamic bindings require named adapter, not label matching'});
      }
    }
    ts.forEachChild(n,walk);
  }
  walk(sf);
  const tf=sourceAst(typeFile);
  function types(n) {
    if(ts.isInterfaceDeclaration(n)) {
      interfaces.push({agreement:id,source:typeFile,name:n.name.text,members:n.members.filter(ts.isPropertySignature).map(m=>({name:m.name.getText(tf),optional:!!m.questionToken,type:m.type?.getText(tf)||'',line:tf.getLineAndCharacterOfPosition(m.getStart(tf)).line+1}))});
    }
    ts.forEachChild(n,types);
  }
  types(tf);
  snapshots[id]={defaults:clean(defaults),configRows:questions.filter(q=>q.agreement===id).length,compiler,fn};
}
function writeJson(name,v){fs.writeFileSync(path.join(out,name),JSON.stringify(v,null,2)+'\n');}
writeJson('agreement-config-manifest.json',questions);
writeJson('rendered-control-evidence.json',controls);
writeJson('state-interfaces.json',interfaces);
writeJson('default-state-snapshots.json',snapshots);
const quote=v=>'"'+String(typeof v==='object'?JSON.stringify(v):v??'').replace(/"/g,'""')+'"';
const columns=['agreement','section','group','sourceId','statePath','label','control','declaredRequired','options','condition','validation','readOnly','defaultValue','sourceFields','rowFields','source','compiler','ownership','mappingStatus'];
fs.writeFileSync(path.join(out,'agreement-config-manifest.csv'),columns.join(',')+'\n'+questions.map(q=>columns.map(c=>quote(q[c])).join(',')).join('\n')+'\n');
const summary=['# Phase 0: source inventory summary','','Counts are declared configuration rows, not final selectable fields. Custom repeater children and overridden aliases must be resolved using the companion register and renderer evidence.','','| Agreement | Config rows | Concrete/control component source sites |','|---|---:|---:|'];
for(const [id] of agreements)summary.push(`| ${id} | ${questions.filter(q=>q.agreement===id).length} | ${controls.filter(q=>q.agreement===id).length} |`);
fs.writeFileSync(path.join(out,'SOURCE_INVENTORY_SUMMARY.md'),summary.join('\n')+'\n');
// Export loader for isolated compiler fixture capture; it cannot import server/env/DB modules.
module.exports={root,out,load,agreements,snapshots,questions,read};
if(require.main===module) {
  writeJson('source-hashes.json',Object.fromEntries(evidence));
  console.log(summary.join('\n'));
}
