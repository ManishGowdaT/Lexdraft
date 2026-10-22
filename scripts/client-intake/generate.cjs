/* Generated JSON is shared runtime metadata. --check never writes and detects source drift. */
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const {root,read,load,literal,hashes,ts}=require('./source-loader.cjs');
const specs=[
 ['house-rental','houseRental','HouseRental','HOUSE_WIZARD_TABS'],['sale','agreementOfSale','AgreementOfSale','AGREEMENT_OF_SALE_WIZARD_TABS'],
 ['gift','giftDeed','GiftDeed','GIFT_DEED_WIZARD_TABS'],['release','releaseDeed','ReleaseDeed','RELEASE_DEED_WIZARD_TABS'],
 ['mortgage','mortgageDeed','MortgageDeed','MORTGAGE_WIZARD_SECTIONS'],['trust','trustDeed','TrustDeed','TRUST_DEED_WIZARD_TABS'],
 ['will','will','Will','WILL_WIZARD_TABS'],['lease','leaseAgreement','LeaseAgreement','LEASE_AGREEMENT_WIZARD_TABS'],['spa',null,'SpecialPowerOfAttorney',null],
];
// Explicit factual-input policy. Everything else is locked until deliberately reviewed.
const clientIds={
 'house-rental':'governingLaw leaseTermType leaseStartDate fixedEndDateEnd possessionDate renewalTermType renewalTermOther propertyAddress propertyType bhkType propertyPhoto furtherDescribe describeProperty furnished showFurnishedList furnishedList furnishingDetails landlordType landlords propertyManager propertyManagerName landlordPhone landlordEmail landlordAddress rentAddressSameLandlord rentAddress tenants otherOccupants otherOccupantsList tenantPhone tenantEmail tenantCurrentAddress guarantorRequired guarantorType guarantorName guarantorAddress rent rentPaymentPeriod rentPayDay rentPaidByCheque rentPaidByCash rentPaidByBank bankAccountName bankAccountNumber rentPaidByOnline rentPaidByOther rentPaidByOtherDescription securityDeposit securityDepositAmount specifyDepositDeadline specifySecurityDepositDeadline utilElectricity utilWater utilSanitation utilDrainage utilAC utilPropertyTax utilStorage utilOther listUtilOther tenantNoticeAddress landlordNoticeAddress longformDate signingCity',
 sale:'executionDate executionCity totalSaleConsideration totalSaleConsiderationInWords advanceReceivedToDate advanceReceivedInWords surveyNumber extentDescription village hobli taluk district boundaryEast boundaryWest boundaryNorth boundarySouth',
 gift:'executionDate executionCity priorSaleDeedDate priorRegistrationDate priorDocumentNumber priorBookNumber priorPageNumbers priorVolumeNumber priorSubRegistrarOffice houseListNumber siteNumbers propertyVillage propertyHobli propertyTaluk propertyDistrictCity relationshipToDonor eastWestMeasurement northSouthMeasurement totalArea builtDescription waterFacility electricityFacility sanitaryFacility boundaryEast boundaryWest boundaryNorth boundarySouth possessionHandedOver originalDocumentsHandedOver',
 release:'executionDate executionCity originalOwnerName acquisitionType acquisitionDate executingAuthority docNumber bookNumber volumeNumber pageNumbers registrationDate subRegistrarOffice deceasedOwnerName dateOfDeath khatadharName siteNumber stageBlock layoutExtension scheduleCity propertyDescription eastWestMeasure northSouthMeasure totalBuiltUpArea boundaryEast boundaryWest boundaryNorth boundarySouth',
 mortgage:'execution.day property.number property.name property.location property.measurement property.boundary_east property.boundary_west property.boundary_south property.boundary_north property.market_value_numeric property.market_value_words loan.purpose loan.amount_numeric loan.amount_words repayment.due_date repayment.installment_day interest.rate interest.day interest.month insurance.cover_amount',
 trust:'execution.executionDate corpus.amountNumeric corpus.amountWords trust.name trust.officeAddress',
 will:'execution-date execution-place testator-title testator-name testator-relationship-type testator-relationship-name testator-age testator-address schedule-description schedule-east schedule-west schedule-north schedule-south',
 lease:'execution.executionDate premises.premisesAddress premises.premisesComposition term.termYears term.occupationDate financials.totalLeaseAmount financials.totalLeaseAmountWords schedule.buildingDescription schedule.eastWestMeasurement schedule.northSouthMeasurement schedule.boundaryEast schedule.boundaryWest schedule.boundaryNorth schedule.boundarySouth',
 spa:'executionDate executionPlace appellantName appealNumber authorityName authorityShortName authorityLocation respondentOrdinal absenceReason propertyNumber measurement boundaryEast boundaryWest boundarySouth boundaryNorth',
};
const allowed=Object.fromEntries(Object.entries(clientIds).map(([k,v])=>[k,new Set(v.split(' '))]));
function sha(v){return crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');}
function predicate(fn){
 if(!fn)return undefined;
 const sf=ts.createSourceFile('condition.ts','const p = '+fn.toString()+';',ts.ScriptTarget.Latest,true);
 const arrow=sf.statements[0].declarationList.declarations[0].initializer;
 const parameter=arrow.parameters[0]?.name.getText(sf);
 const field=n=>{if(!ts.isPropertyAccessExpression(n)||n.expression.getText(sf)!==parameter)throw Error('Unsupported predicate path');return n.name.text;};
 const val=n=>{if(n.kind===ts.SyntaxKind.TrueKeyword)return true;if(n.kind===ts.SyntaxKind.FalseKeyword)return false;if(ts.isStringLiteral(n))return n.text;if(ts.isNumericLiteral(n))return Number(n.text);throw Error('Unsupported predicate value');};
 const parse=n=>{
  if(n.kind===ts.SyntaxKind.TrueKeyword||n.kind===ts.SyntaxKind.FalseKeyword)return {op:'constant',value:val(n)};
  if(ts.isParenthesizedExpression(n))return parse(n.expression);
  if(ts.isPropertyAccessExpression(n))return {op:'truthy',scope:'root',path:field(n)};
  if(ts.isBinaryExpression(n)){
   const op=n.operatorToken.kind;
   if(op===ts.SyntaxKind.AmpersandAmpersandToken||op===ts.SyntaxKind.BarBarToken)return {op:op===ts.SyntaxKind.AmpersandAmpersandToken?'all':'any',conditions:[parse(n.left),parse(n.right)]};
   if(op===ts.SyntaxKind.EqualsEqualsEqualsToken||op===ts.SyntaxKind.ExclamationEqualsEqualsToken)return {op:op===ts.SyntaxKind.EqualsEqualsEqualsToken?'equals':'notEquals',scope:'root',path:field(n.left),value:val(n.right)};
  }
  throw Error('Unsupported intake predicate: '+n.getText(sf));
 };
 return parse(arrow.body);
}
function paths(c,rowBase=''){if(!c||c.op==='constant')return [];if(c.conditions)return c.conditions.flatMap(x=>paths(x,rowBase));if(c.op==='some')return [c.path,...paths(c.condition,c.path+'.*.')];return c.scope==='row'?(rowBase?[rowBase+c.path]:[]):[c.path];}
function control(q){return ({textarea:'multiline',multiline:'multiline',checkbox:'boolean',radio:'select',yesno:'select',dns:'select',yesnodns:'select',utility_grid:'select',furnishing_grid:'group',readonly:'readonly'})[q.controlType||q.control||q.type||q.kind]||q.controlType||q.control||q.type||q.kind||'text';}
const definitions=[];
const reviewPolicy=JSON.parse(read('scripts/client-intake/field-policy.json'));
const reviewedRenderers=JSON.parse(read('scripts/client-intake/reviewed-renderers.json'));
for(const [key,config,wizard,exportName] of specs){
 const wf='src/components/agreements/'+wizard+'Wizard.tsx';read(wf);
 if(hashes[wf]!==reviewedRenderers[wf])throw Error('Agreement renderer changed: review its real controls and adapter before updating reviewed-renderers.json: '+wf);
 const typeFile=key==='spa'?'shared/specialPowerOfAttorney.ts':'src/types/'+config+'WizardTypes.ts';
 read(key==='house-rental'?'src/types/houseWizardTypes.ts':typeFile);
 const file=config?'src/config/agreements/'+config+'Config.ts':wf;
 let tabs=config?load(file)[exportName]:Object.entries(literal(wf,'fields')).map(([id,questions])=>({id,label:id,questions:questions.map(q=>({...q,id:q.key}))}));
 let fields=[];
 const idFor=id=>key+':'+id;
 function make(q,section,group){
  const sourceId=String(q.id);let c=control(q);let condition=predicate(q.showIf);let reason;
  if(q.showWhen==='rowIsMinor')condition={op:'truthy',scope:'row',path:'isMinor'};
  if(q.showWhen==='hasMinorBeneficiary')condition={op:'some',path:'beneficiaries',condition:{op:'truthy',scope:'row',path:'isMinor'}};
  if(!['text','multiline','date','number','currency','select','boolean','repeater','group','readonly'].includes(c)){reason='Unsupported input control.';c='readonly';}
  const internal=/stampPaper|includeStampPaper|requiresEsign|esignMethod/i.test(sourceId+' '+(q.statePath||q.path||'').replace(/_/g,''));
  const owner=q.readOnly||c==='readonly'?'calculated':internal?'system':allowed[key].has(sourceId)?'client':'lawyer';
  let options=(q.options||[]).map(o=>typeof o==='string'?{value:o,label:o}:o);
  if(c==='select'&&!options.length){
   const type=q.type||q.controlType||q.control;
   if(type==='yesno')options=['yes','no'].map(value=>({value,label:value==='yes'?'Yes':'No'}));
   else if(type==='dns'||type==='yesnodns')options=['yes','no','dns'].map(value=>({value,label:value==='dns'?'Do not specify':value}));
   else if(type==='utility_grid')options=['landlord','tenant','dns'].map(value=>({value,label:value}));
   else reason='Source choices need an explicit adapter.';
  }
  if(condition?.op==='constant'&&!condition.value)reason='This source control is not rendered.';
  const required=!!q.required;
  return {id:idFor(sourceId),sourceId,label:q.label,section,group,control:c,options,owner,publishable:owner==='client'&&!reason,lockedReason:reason||(owner!=='client'?owner==='system'?'Internal document or workflow control.':owner==='calculated'?'Read-only or derived source value.':'Staff review is required for this input.':undefined),documentRequired:required,requiredPolicy:required?'required':'configurable',constraints:{...(['text','multiline'].includes(c)?{maxLength:q.maxLength||(['gift','lease'].includes(key)?3000:2000)}:{}),...(q.type==='repeater'?{minItems:required?1:0,maxItems:100}:{})},condition,dependencies:[],mapping:{statePath:q.statePath||q.path||sourceId,transform:'identity',templateKeys:q.sourceFields||[]},children:[],source:{file,originalIds:[sourceId],validationRefs:[file,wf],legacyValidation:q.validation||[]},...(q.helpText||q.hint?{helpText:q.helpText||q.hint}:{})};
 }
 for(const tab of tabs)for(const group of tab.groups||[{id:tab.id,questions:tab.questions}])for(const q of group.questions){
  const f=make(q,tab.label||tab.id,group.title||group.id);
  if(q.rowFields)f.children=q.rowFields.map(row=>{const child=make({...row,id:q.id+'.*.'+row.path},f.section,f.group);child.owner='client';child.publishable=true;delete child.lockedReason;child.mapping.statePath=q.path+'.*.'+row.path;child.source.originalIds=[row.id];return child;});
  fields.push(f);
 }
 function scalar(path,label,type='text',required=true,options=[],alias=[]){return {path,label,type,required,options,alias};}
 function replace(ids,rootPath,label,children,{min=1,max=100,staff=false}={}){
  const removed=fields.filter(f=>ids.includes(f.sourceId));let first=removed[0]||fields.at(-1);
  if(!removed.length&&/witness/i.test(rootPath)){
   const tab=tabs.find(t=>t.groups?.some(g=>g.id==='witnesses'));
   if(tab)first={...first,section:tab.label,group:tab.groups.find(g=>g.id==='witnesses').title};
  }
  const position=removed.length?fields.indexOf(first):fields.length;
  fields=fields.filter(f=>!ids.includes(f.sourceId));
  const parent=make({id:rootPath,label,type:'repeater',required:min>0},first.section,first.group);
  parent.owner=staff?'lawyer':'client';parent.publishable=!staff;parent.lockedReason=staff?'Staff legal drafting input.':undefined;
  parent.mapping.statePath=rootPath;parent.collection={kind:'object'};parent.source.file=wf;parent.source.originalIds=removed.flatMap(f=>f.source.originalIds);parent.constraints={minItems:min,maxItems:max};
  parent.children=children.map(spec=>{
   const original=removed.find(f=>spec.alias.includes(f.sourceId)||spec.alias.includes(f.mapping.statePath));
   const f=make({id:rootPath+'.*.'+spec.path,label:spec.label,type:spec.type,required:spec.required,options:spec.options},first.section,first.group);
   f.owner=staff?'lawyer':'client';f.publishable=!staff;f.lockedReason=staff?'Staff legal drafting input.':undefined;f.mapping.statePath=rootPath+'.*.'+spec.path;f.mapping.firstRowAliases=spec.alias;
   f.source={file:wf,originalIds:original?.source.originalIds||[f.sourceId],validationRefs:[file,wf],legacyValidation:original?.source.legacyValidation||[]};
   // The custom renderer replaces scalar presentation (e.g. Sale pronoun showIf:false).
   // Only inherit validation constraints, not the old hidden-control predicate.
   if(original)f.constraints={...f.constraints,...original.constraints};
   if(spec.type==='number')f.constraints={...f.constraints,min:1,integer:true};
   if(spec.path==='name'||spec.path==='fullName')f.constraints.maxLength=2000;
   return f;
  });
  fields.splice(position,0,parent);
  return parent;
 }
 const titles=['Sri.','Smt.','Mr.','Mrs.','Ms.'];const relations=['S/o','W/o','D/o','C/o'];
 if(key==='house-rental'){
  fields.find(f=>f.sourceId==='governingLaw').options=load(file).INDIAN_STATES.map(s=>({value:s.value,label:s.label}));
  for(const f of fields.filter(f=>f.sourceId.startsWith('util')&&f.control==='select')){f.options=['landlord','tenant','dns'].map(value=>({value,label:value}));}
  const grid=fields.find(f=>f.sourceId==='furnishingDetails');
  grid.children=literal(wf,'FURNISHING_ITEMS').map(item=>{const f=make({id:'furnishingDetails.'+item.key,label:item.label,type:'number'},grid.section,grid.group);f.owner='client';f.publishable=true;delete f.lockedReason;f.constraints={min:0,integer:true};return f;});
  fields.find(f=>f.sourceId==='governingLawLabel').owner='calculated';
  for(const f of fields.filter(f=>['landlords','tenants','additionalClausesList'].includes(f.sourceId))){f.mapping.transform='identity';f.constraints={minItems:f.documentRequired?1:0,maxItems:100};f.children=[];f.collection={kind:'scalar',scalarControl:'text'};}
 }
 if(key==='sale'){
  for(const [plural,prefix] of [['vendors','vendor'],['purchasers','purchaser']]){
   const qs=fields.filter(f=>f.sourceId.startsWith(prefix));
   const specs=[['salutation','Salutation','select',titles],['name','Full name','text'],['relationPrefix','Relation type','select',relations],['relativeName',"Relative's name",'text'],['age','Age (years)','number'],['pronoun',prefix==='vendor'?'Vendor pronoun (used in clauses)':'Purchaser possessive pronoun (used in clauses)','text'],['address','Full residential address','multiline']].map(([p,l,t,opts])=>scalar(p,l,t,true,opts||[],[prefix+p[0].toUpperCase()+p.slice(1)]));
   replace(qs.map(f=>f.sourceId),plural,plural==='vendors'?'Vendors':'Purchasers',specs);
  }
  const pay=replace(['paymentInstallments'],'paymentInstallments','Payment installments',[scalar('paymentMethod','Payment mode','select',true,['cheque','dd','neft','cash']),scalar('amount','Amount','currency'),scalar('amountInWords','Amount in words','text',false),scalar('instrumentNumber','Instrument / transaction reference','text',false),scalar('date','Date','date',false),scalar('bank','Bank','text',false)],{min:0});
  for(const f of pay.children.filter(f=>['instrumentNumber','bank'].includes(f.sourceId.split('.').at(-1))))f.condition={op:'notEquals',scope:'row',path:'paymentMethod',value:'cash'};
  replace(['witness1Name','witness1Address','witness2Name','witness2Address'],'witnesses','Witnesses',[scalar('name','Full name','text',false),scalar('address','Full address','multiline',false)],{min:0});
 }
 if(key==='gift'){
  for(const role of ['donor','donee']){
   const ids=fields.filter(f=>f.group=== (role==='donor'?'Donor':'Donee')).map(f=>f.sourceId);
   const alias=role==='donor'?['donorSalutation','donorName','donorParentRelation','donorParentName','donorAge','donorAddress']:['doneeSalutation','doneeName','doneeRelationPrefix','doneeRelationPersonName','doneeAge','doneeAddress'];
   replace(ids,role+'s',role==='donor'?'Donors':'Donees',[scalar('salutation','Salutation','select',true,titles,[alias[0]]),scalar('name','Full name','text',true,[],[alias[1]]),scalar('relationPrefix','Relation type','select',role==='donor',role==='donor'?['S/o','D/o','W/o','C/o']:['S/o','D/o','W/o','C/o','H/o'],[alias[2]]),scalar('relativeName',"Relative's name",'text',role==='donor',[],[alias[3]]),scalar('age','Age','text',true,[],[alias[4]]),scalar('address','Full address','multiline',true,[],[alias[5]])]);
  }
  replace([],'witnesses','Witnesses',[scalar('name','Full name','text',false),scalar('address','Full address','multiline',false)],{min:0});
 }
 if(key==='release'){
  replace(['releasors'],'releasors','Releasors',[scalar('salutation','Salutation','select',false,titles),scalar('name','Full name'),scalar('relationPrefix','Relation type','select',false,load(file).RELEASE_DEED_RELATION_PREFIX_OPTIONS),scalar('relativeName',"Relative's name",'text',false),scalar('age','Age','text',false),scalar('secondaryRelation','Secondary relation','text',false),scalar('address','Full address','multiline',false),scalar('relationshipToReleasee','Relationship to releasee','text',false)]);
  const ids=fields.filter(f=>f.sourceId.startsWith('releasee')).map(f=>f.sourceId);
  replace(ids,'releasees','Releasees',[scalar('salutation','Salutation','select',false,titles,['releaseeSalutation']),scalar('name','Full name','text',true,[],['releaseeName']),scalar('relationPrefix','Relation type','select',true,load(file).RELEASE_DEED_RELATION_PREFIX_OPTIONS,['releaseeRelationPrefix']),scalar('relativeName',"Relative's name",'text',true,[],['releaseeRelativeName']),scalar('age','Age','text',true,[],['releaseeAge']),scalar('address','Full address','multiline',true,[],['releaseeAddress'])]);
  replace([],'witnesses','Witnesses',[scalar('name','Name','text',false)],{min:0});
 }
 if(key==='mortgage'){
  const date=fields.find(f=>f.sourceId==='execution.day');date.mapping.transform='mortgageDate';date.mapping.statePath='execution';
  for(const role of ['mortgagor','mortgagee']){
   const removed=fields.filter(f=>f.sourceId.startsWith(role+'.'));
   const children=[['title','Salutation','select',literal(wf,'MORTGAGE_TITLES')],['fullName','Full name','text'],['relationType','Relation type','select',literal(wf,'MORTGAGE_RELATIONS')],['relationName',"Relative's name",'text'],['occupation','Occupation','text'],['ageYears','Age (years)','number'],['address','Full address','multiline']].map(([p,l,t,o])=>scalar(p,l,t,true,o||[],[role+'.'+p]));
   replace(removed.map(f=>f.sourceId),role+'s',role==='mortgagor'?'Mortgagors':'Mortgagees',children);
  }
  replace(['witnesses.witness1_name','witnesses.witness2_name'],'witnessEntries','Witnesses',[scalar('name','Name')],{min:2});
 }
 if(key==='trust'){
  const authors=replace(fields.filter(f=>/^author[12]\./.test(f.sourceId)).map(f=>f.sourceId),'authors','Authors',[scalar('title','Salutation','select',true,titles,['author1.title']),scalar('fullName','Full name','text',true,[],['author1.fullName']),scalar('relationType','Relation type','select',true,['S/o.','W/o.','D/o.','C/o.'],['author1.relationType']),scalar('relationName',"Relative's name",'text',true,[],['author1.relationName']),scalar('address','Full residential address','multiline',true,[],['author1.address'])]);
  authors.children.forEach(f=>f.mapping.rowAliases=[{index:1,path:'author2.'+f.mapping.statePath.split('.').at(-1)}]);
  replace(fields.filter(f=>f.sourceId.startsWith('trusteeSignatures.')).map(f=>f.sourceId),'trustees','Trustee signatures',[scalar('name','Name','text',false)],{min:0,max:5});
  replace(fields.filter(f=>f.sourceId.startsWith('witnesses.')).map(f=>f.sourceId),'witnessEntries','Witnesses',[scalar('name','Name')],{min:2});
 }
 if(key==='will'){
  // Source IDs differ from state paths; factual policy is applied by exact state path as well.
  const eligible=new Set(['execution.date','execution.place','testator.title','testator.fullName','testator.relationshipType','testator.relationshipName','testator.ageYears','testator.address','schedule.propertyDescription','schedule.boundaryEast','schedule.boundaryWest','schedule.boundaryNorth','schedule.boundarySouth']);
  for(const f of fields)if(eligible.has(f.mapping.statePath)){f.owner='client';f.publishable=true;delete f.lockedReason;}
  const beneficiary=fields.find(f=>f.sourceId==='beneficiaries');beneficiary.control='repeater';beneficiary.owner='client';beneficiary.publishable=true;delete beneficiary.lockedReason;beneficiary.constraints={minItems:1,maxItems:100};beneficiary.collection={kind:'object'};
  replace(fields.filter(f=>f.mapping.statePath==='witnesses.witness1Name'||f.mapping.statePath==='witnesses.witness2Name').map(f=>f.sourceId),'witnessEntries','Witnesses',[scalar('name','Name','text',false)],{min:2});
 }
 if(key==='lease'){
  for(const role of ['lessor','lessee']){
   const old=fields.filter(f=>f.sourceId.startsWith(role+'.'));
   replace(old.map(f=>f.sourceId),role+'s',role==='lessor'?'Lessors':'Lessees',old.map(f=>scalar(f.sourceId.slice(role.length+1),f.label,f.control,f.documentRequired,f.options,[f.mapping.statePath])));
  }
  replace(['financials.payments'],'financials.payments','Payment installments',[scalar('amount','Amount','currency'),scalar('method','Payment method'),scalar('date','Payment date','date')]);
  replace(['utilities.additionalClauses'],'utilities.additionalClauses','Additional clauses',[scalar('text','Clause text','multiline',false)],{min:0,staff:true});
  replace(['witnesses'],'witnesses','Witness names',[scalar('name','Name')]);
 }
 if(key==='spa'){
  for(const role of ['principal','attorney']){
   const old=fields.filter(f=>f.sourceId.startsWith(role));
   const names={Title:'title',Name:'name',RelationType:'relationType',RelationName:'relationName',Age:'age',AddressLine1:'addressLine1',AddressLine2:'addressLine2'};
   const parties=replace(old.map(f=>f.sourceId),role+'Entries',role==='principal'?'Principals':'Attorney holders',old.map(f=>scalar(names[f.sourceId.slice(role.length)],f.label,f.control,f.documentRequired,f.options,[f.sourceId])));
   const age=parties.children.find(f=>f.sourceId.endsWith('.age'));age.mapping.transform='numericString';age.constraints={min:1,max:120,integer:true};
  }
  const witnesses=replace(['witness1Name','witness2Name'],'witnessEntries','Witnesses',[scalar('name','Name')],{min:2});witnesses.children[0].constraints.maxLength=70;
 }
 // Preserve exact legacy witness aliases as metadata; never expose a second copy of the control.
 for(const parent of fields.filter(f=>['witnesses','witnessEntries'].includes(f.sourceId))){
  if(['sale','gift','spa','mortgage','will'].includes(key))for(const f of parent.children){
   const prop=f.sourceId.split('.').at(-1);const paths=[0,1].map(i=>key==='mortgage'?'witnesses.witness'+(i+1)+'Name':key==='will'?'witnesses.witness'+(i+1)+'Name':'witness'+(i+1)+(prop==='address'?'Address':'Name'));
   f.mapping.rowAliases=paths.map((path,index)=>({index,path}));
  }
 }
 // Resolve condition dependencies to exact discovered controls, including parent-relative row controllers.
 const flat=[];function flatten(nodes){for(const f of nodes){flat.push(f);flatten(f.children);}}flatten(fields);
 for(const f of flat){
  if(key==='will')f.source.validationRefs.push('src/utils/willValidation.ts');
  const deps=paths(f.condition).map(p=>flat.find(x=>x.mapping.statePath===p||x.sourceId===p)?.id);
  const rowPaths=[];function rows(c){if(!c)return;if(c.conditions)c.conditions.forEach(rows);else if(c.scope==='row')rowPaths.push(c.path);}rows(f.condition);
  const prefix=f.mapping.statePath.includes('.*.')?f.mapping.statePath.split('.*.')[0]+'.*.':'';
  for(const p of rowPaths)deps.push(flat.find(x=>x.mapping.statePath===prefix+p)?.id);
  f.dependencies=[...new Set(deps.filter(Boolean))];
  if(deps.some(x=>!x)){f.publishable=false;f.lockedReason='Conditional dependency is not supported by this adapter.';}
 }
 const reviewed=new Set(reviewPolicy[key]);
 for(const id of reviewed){
  const f=flat.find(f=>f.sourceId===id);
  if(!f || f.owner!=='lawyer' || f.control==='readonly' || f.condition?.op==='constant' && !f.condition.value
    || f.lockedReason && !['Staff review is required for this input.','Staff legal drafting input.'].includes(f.lockedReason)) throw Error('Invalid reviewed field: '+key+':'+id);
  f.publishable=true;delete f.lockedReason;
  f.collectionPolicy={mode:'partner_authorized',reviewReason:'Client-supplied preference or legal narrative. The assigned legal team must verify it before use.',policyVersion:'2026-10-22'};
 }
 definitions.push({agreement:key,adapterVersion:'1.2.0',fields});
}
// Fingerprint complete source graph, including custom renderers and generator policy itself.
read('scripts/client-intake/generate.cjs');read('scripts/client-intake/source-loader.cjs');
read('src/utils/willValidation.ts');
read('shared/amountToWords.ts');
for(const f of ['types.ts','conditions.ts','mapping.ts','prefill.ts','collectionPolicy.ts'])read('shared/clientIntake/'+f);
for(const f of ['shared/inputValidation.ts','shared/clientIntake/inputPolicy.ts','shared/clientIntake/agreementInputValidation.ts','src/utils/agreementInputErrors.ts','src/utils/agreementBlurValidation.ts'])read(f);
const orderedHashes=Object.fromEntries(Object.entries(hashes).sort(([a],[b])=>a<b?-1:a>b?1:0));
for(const definition of definitions){definition.sourceHashes=orderedHashes;definition.sourceHash=sha({adapterVersion:definition.adapterVersion,fields:definition.fields,sourceHashes:orderedHashes});}
const target=path.join(root,'shared/clientIntake/builtin.generated.json');
const result=JSON.stringify(definitions,null,2)+'\n';
if(process.argv.includes('--check')){
 if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==result)throw Error('Intake metadata is stale. Run node scripts/client-intake/generate.cjs and review the diff.');
 console.log('Intake source parity verified for all nine agreements.');
}else {fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,result);console.log('Generated nine source-bound intake definitions.');}
