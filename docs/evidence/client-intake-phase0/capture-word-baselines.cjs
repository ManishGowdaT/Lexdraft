/* Exercise the current wordFromPdf function in isolation, without env/DB imports. */
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const ts=require('typescript');
const {root,out,load,read}=require('./capture-source-inventory.cjs');
const serverRequire=createRequire(path.join(root,'server/package.json'));
const source=read('server/src/services/wordExport.service.ts');
const sf=ts.createSourceFile('wordExport.service.ts',source,ts.ScriptTarget.Latest,true);
// Preserve the real implementation, omitting imports that would initialize app env.
const body=sf.statements.filter(n=>!ts.isImportDeclaration(n)).map(n=>n.getText(sf)).join('\n');
let js=ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
js=js.replace(/^export /gm,'');
js=js.replace("import('pdfjs-dist/legacy/build/pdf.mjs')",'loadPdfJs()');
// AppError is not exercised on valid baseline inputs. Stub avoids loading its logger/env.
const AppError=class extends Error {constructor(message,statusCode){super(message);this.statusCode=statusCode;}};
const get=vm.runInThisContext('(function(JSZip,DOMParser,createCanvas,path,normalizePageSetup,sanitizeHtml,AppError,require,loadPdfJs){'+js+'\nreturn {wordFromPdf};})',{filename:'phase0-word-baseline.cjs'});
const mod=get(serverRequire('jszip'),serverRequire('@xmldom/xmldom').DOMParser,serverRequire('@napi-rs/canvas').createCanvas,path,load('shared/pageSetup.ts').normalizePageSetup,()=>{throw Error('HTML branch must not be used');},AppError,serverRequire,()=>import(pathToFileURL(serverRequire.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href));
async function main(){
 const results=[];
 const dir=path.join(out,'baselines');
 for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.pdf'))){
  const bytes=await mod.wordFromPdf(fs.readFileSync(path.join(dir,name)));
  const target=name.replace('.pdf','.docx');fs.writeFileSync(path.join(dir,target),bytes);
  const zip=await serverRequire('jszip').loadAsync(bytes);
  const images=Object.keys(zip.files).filter(k=>/^word\/media\//.test(k)&&!zip.files[k].dir);
  const xml=await zip.file('word/document.xml').async('string');
  results.push({agreement:name.replace('.pdf',''),bytes:bytes.length,embeddedPages:images.length,drawingCount:(xml.match(/<w:drawing>/g)||[]).length,scope:'Actual wordFromPdf implementation; isolated imports; visual page-image copy, not editable paragraphs; no Office rendering'});
 }
 fs.writeFileSync(path.join(dir,'WORD_BASELINE_INDEX.json'),JSON.stringify(results,null,2)+'\n');
 console.log(JSON.stringify(results.map(({agreement,embeddedPages})=>({agreement,embeddedPages})),null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
