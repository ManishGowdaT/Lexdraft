/* Isolated English compiler baselines, synthetic data only; no app/env/database. */
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {chromium}=require('playwright');
const {load,agreements,snapshots,out}=require('./capture-source-inventory.cjs');
const folder=path.join(out,'baselines');fs.mkdirSync(folder,{recursive:true});
function fill(v,key='') {
  if(Array.isArray(v))return v.map(x=>fill(x,key));
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,fill(x,k)]));
  if(typeof v==='boolean')return v;
  if(typeof v==='number'||v===null)return /age/i.test(key)?35:/trustee|quorum/i.test(key)?3:1000;
  if(typeof v==='string' && v!=='')return /date/i.test(key)?'2026-10-20':v;
  if(typeof v!=='string')return v;
  if(/date/i.test(key))return '2026-10-20';
  if(/email/i.test(key))return 'audit@example.invalid';
  if(/phone|mobile/i.test(key))return '9000000000';
  if(/age/i.test(key))return '35';
  if(/address|description/i.test(key))return 'Synthetic audit address, Bengaluru, Karnataka';
  if(/salutation|title/i.test(key))return 'Sri.';
  if(/relation(Type|Prefix)/i.test(key))return 'S/o';
  if(/name/i.test(key))return 'Synthetic Audit Person';
  if(/amount|rent/i.test(key))return '1000';
  return 'Audit example';
}
function set(o,p,v){const parts=p.split('.');let n=o;for(const k of parts.slice(0,-1))n=n[k]??={};n[parts.at(-1)]=v;}
async function main(){
 const executable='C:/Users/Manish gowda/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
 const browser=await chromium.launch({executablePath:executable,headless:true});
 const results=[];
 try{
 for(const a of agreements){
  const [id,,,,,,compiler,fn]=a;
  let state=fill(structuredClone(snapshots[id].defaults));
  const {questions}=require('./capture-source-inventory.cjs');
  for(const q of questions.filter(q=>q.agreement===id)){
   if(q.options?.length)set(state,q.statePath,q.options[0].value??q.options[0]);
   else if(q.control==='date')set(state,q.statePath,'2026-10-20');
  }
  if(id==='house-rental')Object.assign(state,{governingLaw:'KA',governingLawLabel:'Karnataka',landlords:['Synthetic Landlord'],tenants:['Synthetic Tenant'],rent:20000,leaseStartDate:'2026-10-20',possessionDate:'2026-10-20',fixedEndDateEnd:'2027-09-19',signingDateType:'specific',longformDate:'2026-10-20'});
  if(id==='mortgage')state.execution={day:'20',month:'10',year:'2026'};
  if(id==='trust'){state.accountingPeriod.useStandardPeriod=true;state.governance={minTrustees:2,maxTrustees:5,meetingIntervalMonths:3,noticeDays:7,quorumNumber:2};}
  if(id==='will')state.beneficiaries=[{id:'audit-beneficiary-1',fullName:'Synthetic Beneficiary',relationshipLine:'Daughter',ageYears:'30',isMinor:false,guardian:{title:'',fullName:'',relationshipType:'',relationshipName:'',address:''}}];
  const mod=load(compiler?'src/utils/'+compiler+'Compiler.ts':'shared/specialPowerOfAttorneyCompiler.ts');
  let html=mod[fn](state);
  if(id==='house-rental')html=mod.wrapDocument(html);
  fs.writeFileSync(path.join(folder,id+'.state.json'),JSON.stringify(state,null,2)+'\n');
  fs.writeFileSync(path.join(folder,id+'.html'),html);
  const page=await browser.newPage({viewport:{width:1100,height:900}});
  await page.route('**/*',r=>r.abort());
  await page.setContent(html,{waitUntil:'load'});
  await page.evaluate(()=>document.fonts.ready);
  const metrics=await page.evaluate(()=>({title:document.title,textLength:document.body.innerText.length,bodyWidth:document.body.scrollWidth,viewportWidth:innerWidth,fonts:[...document.fonts].map(f=>f.family)}));
  await page.screenshot({path:path.join(folder,id+'.preview.png'),fullPage:true});
  await page.pdf({path:path.join(folder,id+'.pdf'),format:'A4',preferCSSPageSize:true,printBackground:true});
  await page.close();
  results.push({agreement:id,compiler:compiler?'src/utils/'+compiler+'Compiler.ts':'shared/specialPowerOfAttorneyCompiler.ts',function:fn,htmlSha256:crypto.createHash('sha256').update(html).digest('hex'),...metrics,status:'isolated compiler baseline, not persisted UI or production export validation'});
 }
 }finally{await browser.close();}
 fs.writeFileSync(path.join(folder,'BASELINE_INDEX.json'),JSON.stringify({scope:'Synthetic English compiler snapshots. Browser print is not the production PDF service; no DB or app runtime.',renderer:'Local Playwright Chromium 1234; native source CSS retained',results},null,2)+'\n');
 console.log(JSON.stringify(results.map(r=>({agreement:r.agreement,textLength:r.textLength})),null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
