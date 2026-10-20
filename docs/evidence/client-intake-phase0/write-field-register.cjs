/* Documentation-only expansion of observed custom controls; not an application adapter. */
const fs=require('node:fs');const path=require('node:path');
const {out,questions,load}=require('./capture-source-inventory.cjs');
const groups=[];
function group(agreement,pathPattern,children,source,notes){groups.push({agreement,pathPattern,children,source,notes});}
group('house-rental','landlords[]',['value'],'HouseRentalWizard.tsx:198','String rows, not person-object rows. Same for tenants[] and additionalClausesList[].');
group('house-rental','tenants[]',['value'],'HouseRentalWizard.tsx:198','Names only; shared tenant contact/address fields remain separate.');
group('house-rental','additionalClausesList[]',['value'],'HouseRentalWizard.tsx:198','Legal-text input: staff candidate, not automatically client-publishable.');
group('house-rental','furnishingDetails',['beds','fans','tubes','sofas','acs','electricGeysers','gasGeysers','chairs','tables','washingMachines','curtains','bulbs'],'HouseRentalWizard.tsx:75','Nonnegative quantity controls; 12 actual grid item keys.');
group('house-rental','utilities',['utilElectricity','utilWater','utilSanitation','utilDrainage','utilAC','utilPropertyTax','utilStorage','utilOther','listUtilOther'],'HouseRentalWizard.tsx:133','Grid renders all utility rows; listUtilOther appears when utilOther != dns. Do not repeat the grid once per metadata row.');
for(const role of ['vendors','purchasers'])group('sale',role+'[].',['salutation','name','relationPrefix','relativeName','age','pronoun','address'],'AgreementOfSaleWizard.tsx:148','First row synchronizes vendor*/purchaser* scalar fields; pronoun is an actual editable input here.');
group('sale','paymentInstallments[].',['paymentMethod','amount','amountInWords','instrumentNumber','date','bank'],'AgreementOfSaleWizard.tsx:200','amountInWords is auto-updated but editable in this renderer; do not incorrectly classify all words fields as readonly. Instrument/bank/date visibility depends on payment method.');
group('sale','witnesses[].',['name','address'],'AgreementOfSaleWizard.tsx','First two witness rows alias witness1/2Name and Address. Row id is system metadata.');
for(const role of ['donors','donees'])group('gift',role+'[].',['salutation','name','relationPrefix','relativeName','age','address'],'GiftDeedWizard.tsx:38','gender exists in state but has no current rendered input. Preserve it internally; do not invent a Gender selection. First row synchronizes legacy fields.');
group('gift','witnesses[].',['name','address'],'GiftDeedWizard.tsx:91','Optional dynamic witnesses, not restricted by legacy witnessCount enum. First two legacy aliases are synchronized.');
group('release','releasors[].',['salutation','name','relationPrefix','relativeName','age','secondaryRelation','address','relationshipToReleasee'],'ReleaseDeedWizard.tsx:151','secondaryRelation and relationshipToReleasee are explicitly optional UI inputs. Minimum row removal behavior and validation are separate rules.');
group('release','releasees[].',['salutation','name','relationPrefix','relativeName','age','address'],'ReleaseDeedWizard.tsx:109','Custom renderer replaces legacy releasee* input group; synchronize first-row aliases.');
group('release','witnesses[].',['name'],'ReleaseDeedWizard.tsx:188','Optional dynamic names; do not invent witness addresses.');
for(const role of ['mortgagors','mortgagees'])group('mortgage',role+'[].',['title','fullName','relationType','relationName','occupation','ageYears','address'],'MortgageDeedWizard.tsx:152','State camelCase differs from error/preview snake_case. First row aliases singular mortgagor/mortgagee. Additional-row checks live in the wizard.');
group('mortgage','witnessEntries[].',['name'],'MortgageDeedWizard.tsx:200','First two names synchronize witnesses.witness1Name/witness2Name; additional rows supported.');
group('mortgage','execution date',['ISO date input'],'MortgageDeedWizard.tsx:34','One date picker maps to execution.day/month/year, not an ISO string stored literally in day.');
group('trust','authors[].',['title','fullName','relationType','relationName','address'],'TrustDeedWizard.tsx:41','Replaces author1/author2 controls; preview field names can use full_name/relation_type.');
group('trust','trustees[].',['name'],'TrustDeedWizard.tsx:80','UI caps trustee signature rows at five. Preserve source limit, not a universal unbounded repeater.');
group('trust','witnessEntries[].',['name'],'TrustDeedWizard.tsx:80','At least two retained rows; maps to legacy one-based witnesses slots.');
const will=load('src/config/agreements/willConfig.ts').WILL_BENEFICIARY_REPEATER;
group('will','beneficiaries[].',will.rowFields.map(q=>q.path),'willConfig.ts:154','Use exact rowFields metadata (included in JSON), guardian children only for rowIsMinor. Minor status is not inferred from age.');
group('will','witnessEntries[].',['name'],'WillWizard.tsx:524','Retains first two names, additional rows; legacy witnesses.witness1Name/witness2Name are aliases.');
for(const role of ['lessors','lessees'])group('lease',role+'[].',['salutation','fullName','relationType','relationName','age','address','mobile'],'LeaseAgreementWizard.tsx:363','Uses group questions for each row; legacy singular first party is synchronized. relationLine exists in type but is not a separate question.');
group('lease','financials.payments[].',['amount','method','date'],'LeaseAgreementWizard.tsx:515','At least one payment; technical id is generated, not client input.');
group('lease','utilities.additionalClauses[].',['text'],'LeaseAgreementWizard.tsx','Legal text, staff candidate; stable row ids internal.');
group('lease','witnesses[].',['name'],'LeaseAgreementWizard.tsx','At least one witness; state row id appears in validation paths.');
for(const role of ['principalEntries','attorneyEntries'])group('spa',role+'[].',['title','name','relationType','relationName','age','addressLine1','addressLine2'],'SpecialPowerOfAttorneyWizard.tsx:458','Reuses embedded fields; first row synchronizes flat principal*/attorney* values.');
group('spa','witnessEntries[].',['name'],'SpecialPowerOfAttorneyWizard.tsx:418','At least two witnesses in current UI; source fill fields are outputs, not the input schema.');
fs.writeFileSync(path.join(out,'custom-control-register.json'),JSON.stringify(groups,null,2)+'\n');
const md=['# Phase 0: full declared-field and custom-control register','','Audit evidence only. Config rows are not a publishable client schema. Ownership is not encoded consistently today; unresolved fields remain publication-blocked until Phase 1 policy. Use the renderer override register before calculating final selectable field counts.','','## Custom renderer overrides','','| Agreement | Actual input root | Children | Evidence / mapping notes |','|---|---|---|---|'];
for(const g of groups)md.push(`| ${g.agreement} | \`${g.pathPattern}\` | ${g.children.map(c=>'`'+c+'`').join(', ')} | ${g.source}; ${g.notes} |`);
for(const id of [...new Set(questions.map(q=>q.agreement))]){
 md.push('','## '+id,'','| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |','|---|---|---|---|---|---|');
 for(const q of questions.filter(q=>q.agreement===id)){
  const cond=q.condition?.executableSource||q.condition||'';
  md.push(`| ${q.section} / ${q.group} | \`${q.sourceId}\` | \`${q.statePath}\` | ${q.label} / ${q.control} | ${q.declaredRequired}; ${String(cond).replace(/\|/g,' or ').replace(/\n/g,' ')} | ${q.readOnly?'Readonly: locked. ':'Source path known; see custom overrides. '}${q.sourceFields.length?'Source fields: '+q.sourceFields.join(', '):''} |`);
 }
}
md.push('','## Per-field defaults, options and validation','','agreement-config-manifest.json/CSV retain each declared field\'s options, function source/condition, defaults, validation rules, rowFields, source file and compiler. state-interfaces.json preserves all typed state members and line references. rendered-control-evidence.json captures concrete JSX input/select/textarea and custom-component sites, including computed bindings. These evidence files do not claim that every typed state member is a visible user input.');
fs.writeFileSync(path.join(out,'FIELD_REGISTER.md'),md.join('\n')+'\n');
console.log('Custom control roots:',groups.length,'; config records:',questions.length);
