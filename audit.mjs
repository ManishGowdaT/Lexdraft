// LexDraft Full Runtime Audit v2 — Correct Selectors
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOTS_DIR = path.join(__dirname, 'audit_screenshots');
const REPORT_PATH = path.join(__dirname, 'audit_results.json');
if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const BASE = 'http://localhost:5173';
const API  = 'http://localhost:5000';
const PARTNER = { email: 'partner@lexdraft.com', password: 'password123', role: 'boss' };
const LAWYER  = { email: 'lawyer@lexdraft.com',  password: 'password123', role: 'employee' };

const R = { baseline:{}, landing:{}, partnerLogin:{}, pages:{}, controls:{}, formValidation:{}, lawyerRole:{}, consoleErrors:[], confirmedBugs:[], verified:[], blocked:[] };
let idx = 0;

async function shot(page, label) {
  const name = `${String(idx++).padStart(3,'0')}_${label.replace(/[^a-z0-9]/gi,'_')}.png`;
  await page.screenshot({ path: path.join(SHOTS_DIR, name), fullPage: false }).catch(()=>{});
  console.log(`  📸 ${name}`);
  return name;
}
const ok  = (cat,k,n) => { console.log(`  ✅ PASS  [${k}] ${n}`); R[cat][k]={result:'PASS',note:n};  R.verified.push(k); };
const err = (cat,k,n) => { console.log(`  ❌ FAIL  [${k}] ${n}`); R[cat][k]={result:'FAIL',note:n};  R.confirmedBugs.push({cat,k,n}); };
const blk = (cat,k,n) => { console.log(`  ⚠️  BLOCK [${k}] ${n}`); R[cat][k]={result:'BLOCKED',note:n}; R.blocked.push({k,n}); };

function listenConsole(page, ctx) {
  page.on('console', m => { if (m.type()==='error') { const e={page:ctx,text:m.text()}; R.consoleErrors.push(e); console.log(`  🔴 CON [${ctx}]: ${m.text().substring(0,120)}`); } });
  page.on('pageerror', e => { const entry={page:ctx,text:e.message}; R.consoleErrors.push(entry); console.log(`  🔴 PAGE [${ctx}]: ${e.message.substring(0,120)}`); });
}

async function login(page, creds, label) {
  await page.goto(BASE, { waitUntil:'domcontentloaded', timeout:20000 });
  await page.waitForTimeout(1500);

  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('a,button'))
      .find(el => /enter workspace/i.test(el.textContent));
    if (btn) btn.click();
  });
  await page.waitForTimeout(800);

  const roleSelector = creds.role === 'boss' ? '.role-card.partner' : '.role-card.lawyer';
  const roleCard = page.locator(roleSelector).first();
  await roleCard.waitFor({ state:'visible', timeout:8000 }).catch(()=>{});
  const roleVisible = await roleCard.isVisible().catch(()=>false);
  if (!roleVisible) throw new Error(`Role card ${roleSelector} not visible`);
  await roleCard.click({ force: true });
  await page.waitForTimeout(600);

  const emailInput = page.locator('.auth-modal-panel input[type=email], .auth-modal-panel input[name=email]').first();
  const passInput  = page.locator('.auth-modal-panel input[type=password]').first();
  await emailInput.waitFor({ state:'visible', timeout:8000 });
  await emailInput.fill(creds.email);
  await passInput.fill(creds.password);

  const submitBtn = page.locator('.auth-modal-panel button[type=submit]').first();
  await submitBtn.click();
  await page.waitForTimeout(2500);
  await page.waitForLoadState('networkidle', { timeout:15000 }).catch(()=>{});

  const sidebar = await page.locator('nav, aside').first().isVisible().catch(()=>false);
  if (!sidebar) throw new Error('Sidebar not visible after login');
  console.log(`  ✔ Logged in as ${label}`);
}

async function navTo(page, textPattern) {
  const link = page.locator('nav a, nav button, aside a, aside button, [role=navigation] a, [role=navigation] button')
    .filter({ hasText: textPattern }).first();
  if (await link.isVisible().catch(()=>false)) {
    await link.click({ force:true });
    await page.waitForTimeout(1000);
    await page.waitForLoadState('networkidle', {timeout:6000}).catch(()=>{});
    return true;
  }
  return false;
}

async function run() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  LexDraft Runtime Audit v2');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const browser = await chromium.launch({ headless:true, args:['--no-sandbox','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport:{width:1440,height:900} });
  const page = await ctx.newPage();

  console.log('PHASE 0 — Backend health');
  try {
    const res = await page.request.get(`${API}/api/status`, {timeout:8000});
    const body = await res.json();
    ok('baseline','backend_health',`status=${body.status} env=${body.env}`);
  } catch(e) { err('baseline','backend_health',`Cannot reach backend: ${e.message}`); }

  console.log('\nPHASE 1 — Landing page');
  listenConsole(page, 'landing');
  await page.goto(BASE, { waitUntil:'networkidle', timeout:20000 });
  await page.waitForTimeout(1200);
  await shot(page, 'landing_page');

  const h1 = await page.locator('h1,h2').first().textContent().catch(()=>null);
  if (h1) ok('landing','hero',`"${h1.trim().substring(0,80)}"`);
  else err('landing','hero','No h1/h2 heading found');

  const ewCount = await page.locator('a,button').filter({hasText:/enter workspace/i}).count();
  if (ewCount > 0) ok('landing','cta_button',`${ewCount} "Enter Workspace" element(s) found`);
  else err('landing','cta_button','No "Enter Workspace" element found');

  await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('a,button')).find(e=>/enter workspace/i.test(e.textContent));
    if(el) el.click();
  });
  await page.waitForTimeout(900);

  const overlay = await page.locator('[role=dialog], .auth-modal-backdrop, [class*=overlay]').first().isVisible().catch(()=>false);
  if (overlay) {
    ok('landing','workspace_overlay','Workspace overlay opened');
    await shot(page, 'landing_overlay');
    const partnerCard = await page.locator('.role-card.partner').first().isVisible().catch(()=>false);
    const lawyerCard  = await page.locator('.role-card.lawyer').first().isVisible().catch(()=>false);
    if (partnerCard) ok('landing','overlay_partner_card','Partner role card visible');
    else err('landing','overlay_partner_card','Partner role card NOT visible');
    if (lawyerCard) ok('landing','overlay_lawyer_card','Lawyer role card visible');
    else err('landing','overlay_lawyer_card','Lawyer role card NOT visible');

    if (partnerCard) {
      await page.locator('.role-card.partner').first().click({force:true});
      await page.waitForTimeout(500);
      const authModal = await page.locator('.auth-modal-panel').first().isVisible().catch(()=>false);
      if (authModal) { ok('landing','auth_modal_opens','Auth modal opened after Partner card click'); await shot(page,'landing_auth_modal'); }
      else err('landing','auth_modal_opens','Auth modal did NOT open');
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    }
  } else { err('landing','workspace_overlay','Workspace overlay did NOT open'); }

  console.log('\nPHASE 2 — Partner login');
  try {
    await login(page, PARTNER, 'Partner');
    await shot(page, 'partner_dashboard');
    ok('partnerLogin','login_success','Partner logged in, sidebar visible');
    const statCards = await page.locator('[class*=card],[class*=stat],[class*=metric],[class*=widget]').count();
    ok('partnerLogin','dashboard_loads',`${statCards} card/stat elements`);
  } catch(e) {
    err('partnerLogin','login_success',`Login failed: ${e.message}`);
    await shot(page, 'partner_login_error');
  }

  console.log('\nPHASE 3 — Page audit (as Partner)');
  const sidebarLinks = await page.locator('nav a, nav button, aside a, aside button').allTextContents().catch(()=>[]);
  console.log('  Sidebar:', sidebarLinks.map(t=>t.trim()).filter(Boolean).join(' | '));

  const pages = [
    { name:'Document Generator', pattern:/generator|document gen/i, key:'doc_gen', test: async ()=>{
      const btn = await page.locator('button').filter({hasText:/new draft|use template|generate|create/i}).first().isVisible().catch(()=>false);
      return btn ? 'Action button visible' : 'No action button';
    }},
    { name:'Document Vault', pattern:/vault/i, key:'doc_vault', test: async ()=>{
      const count = await page.locator('[class*=document],[class*=doc-],tr').count();
      const search = await page.locator('input').first().isVisible().catch(()=>false);
      if (search) { await page.locator('input').first().fill('test'); await page.waitForTimeout(500); }
      return `${count} elements; search=${search}`;
    }},
    { name:'Template Studio', pattern:/template studio|template/i, key:'templates', test: async ()=>{
      const count = await page.locator('[class*=template],[class*=card]').count();
      return `${count} template/card elements`;
    }},
    { name:'Workflow Kanban', pattern:/workflow|kanban/i, key:'kanban', test: async ()=>{
      const cols = await page.locator('[class*=column],[class*=stage],[class*=board],[class*=kanban]').count();
      const cards = await page.locator('[class*=card]').count();
      return `${cols} columns, ${cards} cards`;
    }},
    { name:'Activity Logs', pattern:/activity|log/i, key:'activity_logs', test: async ()=>{
      const rows = await page.locator('[class*=log-],[class*=activity-],tr').count();
      const nextBtn = page.locator('button').filter({hasText:/next/i}).first();
      const prevBtn = page.locator('button').filter({hasText:/prev/i}).first();
      let notes = [`${rows} rows`];
      const nextVisible = await nextBtn.isVisible().catch(()=>false);
      if (nextVisible) notes.push('Next btn visible');
      if (await prevBtn.isVisible().catch(()=>false)) notes.push('Prev btn visible');
      if (nextVisible) {
        const disabled = await nextBtn.isDisabled().catch(()=>true);
        if (!disabled) {
          await nextBtn.click(); await page.waitForTimeout(500);
          notes.push('Next→page advanced');
          await shot(page,'activity_page_2');
          const prevNowEnabled = !(await prevBtn.isDisabled().catch(()=>true));
          if (prevNowEnabled) notes.push('Prev enabled after Next ✅');
          if (!await prevBtn.isDisabled().catch(()=>true)) { await prevBtn.click(); await page.waitForTimeout(400); notes.push('Prev→back to p1'); }
        } else notes.push('Next disabled (1 page only)');
      }
      const filterVis = await page.locator('input').first().isVisible().catch(()=>false);
      if (filterVis) {
        await page.locator('input').first().fill('create'); await page.waitForTimeout(500);
        const filtered = await page.locator('[class*=log-],[class*=activity-],tr').count();
        notes.push(`Filter→${filtered} rows`);
        await page.locator('input').first().fill(''); await page.waitForTimeout(300);
      }
      return notes.join(' | ');
    }},
    { name:'Firm Analytics', pattern:/analytics|reports|firm/i, key:'analytics', test: async ()=>{
      const charts = await page.locator('canvas,svg[class*=chart],[class*=chart],[class*=analytic]').count();
      return `${charts} chart elements`;
    }},
    { name:'Settings/Team', pattern:/settings|team/i, key:'settings', test: async ()=>{
      const members = await page.locator('[class*=member],[class*=team],[class*=user-row]').count();
      return `${members} member/user elements`;
    }},
  ];

  for (const p of pages) {
    console.log(`\n  → ${p.name}`);
    const nav = await navTo(page, p.pattern);
    if (!nav) { blk('pages',p.key,`Sidebar link for "${p.name}" not found`); continue; }
    await shot(page, p.key);
    const bodyText = await page.locator('body').innerText().catch(()=>'');
    if (/something went wrong|unexpected error|cannot read/i.test(bodyText)) {
      err('pages',p.key,`Crash: "${bodyText.substring(0,120)}"`); continue;
    }
    try { ok('pages',p.key, await p.test()); } catch(e) { err('pages',p.key,`Test threw: ${e.message}`); }
  }

  console.log('\nPHASE 4 — Controls');
  // Notification bell
  const bellSels = ['button[aria-label*=notif i]','[class*=notif] button','[class*=bell]'];
  let bellDone = false;
  for (const sel of bellSels) {
    const el = page.locator(sel).first();
    if (await el.isVisible().catch(()=>false)) {
      await el.click({force:true}); await page.waitForTimeout(600);
      await shot(page,'notifications');
      ok('controls','notification_bell','Bell clicked');
      bellDone = true; await page.keyboard.press('Escape'); break;
    }
  }
  if (!bellDone) blk('controls','notification_bell','Bell not found');

  // Theme toggle
  const themeSels = ['button[aria-label*=theme i]','button[aria-label*=dark i]','button[aria-label*=light i]','[class*=theme-toggle]'];
  let themeDone = false;
  for (const sel of themeSels) {
    const el = page.locator(sel).first();
    if (await el.isVisible().catch(()=>false)) {
      await el.click({force:true}); await page.waitForTimeout(400);
      ok('controls','theme_toggle','Theme toggle clicked');
      await el.click({force:true}); themeDone = true; break;
    }
  }
  if (!themeDone) blk('controls','theme_toggle','Theme toggle not found');

  // Logout
  const avatarSels = ['[class*=avatar] button','[class*=user-menu]','[class*=profile] button','button[aria-label*=user i]'];
  let logoutDone = false;
  for (const sel of avatarSels) {
    const el = page.locator(sel).first();
    if (await el.isVisible().catch(()=>false)) {
      await el.click({force:true}); await page.waitForTimeout(500);
      const logout = await page.locator('button,a').filter({hasText:/log.?out|sign.?out/i}).first().isVisible().catch(()=>false);
      await shot(page,'user_menu');
      if (logout) { ok('controls','logout','Logout visible in user menu'); logoutDone = true; }
      else blk('controls','logout','User menu open but logout not found');
      await page.keyboard.press('Escape'); break;
    }
  }
  if (!logoutDone && !R.controls.logout) blk('controls','logout','User menu not found');

  // Tabs
  const tab = page.locator('[role=tab],[class*=tab-btn],[class*=tab-item]').first();
  if (await tab.isVisible().catch(()=>false)) {
    const allTabs = await page.locator('[role=tab],[class*=tab-btn],[class*=tab-item]').count();
    await tab.click({force:true}); await page.waitForTimeout(300);
    ok('controls','tabs',`${allTabs} tabs, click works`);
  } else blk('controls','tabs','No tabs found');

  console.log('\nPHASE 5 — Form validation');
  await page.goto(BASE, { waitUntil:'domcontentloaded', timeout:20000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('a,button')).find(e=>/enter workspace/i.test(e.textContent));
    if(el) el.click();
  });
  await page.waitForTimeout(700);
  const pc2 = page.locator('.role-card.partner').first();
  if (await pc2.isVisible().catch(()=>false)) {
    await pc2.click({force:true}); await page.waitForTimeout(500);
    const emailIn = page.locator('.auth-modal-panel input[type=email]').first();
    const passIn  = page.locator('.auth-modal-panel input[type=password]').first();
    const subBtn  = page.locator('.auth-modal-panel button[type=submit]').first();
    if (await emailIn.isVisible().catch(()=>false)) {
      await subBtn.click({force:true}); await page.waitForTimeout(400);
      const v1 = await emailIn.evaluate(el=>el.validity?.valid).catch(()=>null);
      await shot(page,'form_empty');
      if (v1===false) ok('formValidation','empty_blocked','HTML5 blocks empty email');
      else { const t = await page.locator('[class*=error],[role=alert]').first().textContent().catch(()=>null); t ? ok('formValidation','empty_blocked',`Error: ${t.trim()}`) : err('formValidation','empty_blocked','No error for empty fields'); }

      await emailIn.fill('bad@@email'); await passIn.fill('x');
      await subBtn.click({force:true}); await page.waitForTimeout(400);
      const v2 = await emailIn.evaluate(el=>el.validity?.valid).catch(()=>null);
      await shot(page,'form_bad_email');
      if (v2===false) ok('formValidation','invalid_email','HTML5 catches invalid email');
      else { const t2 = await page.locator('[class*=error],[role=alert]').first().textContent().catch(()=>null); t2 ? ok('formValidation','invalid_email',`Error: ${t2.trim()}`) : err('formValidation','invalid_email','No error for invalid email'); }

      await emailIn.fill(PARTNER.email); await passIn.fill(PARTNER.password);
      await subBtn.click({force:true}); await page.waitForTimeout(2500);
      await page.waitForLoadState('networkidle',{timeout:12000}).catch(()=>{});
      const sb = await page.locator('nav,aside').first().isVisible().catch(()=>false);
      await shot(page,'form_valid_result');
      if (sb) ok('formValidation','valid_login_success','Valid credentials → logged in');
      else err('formValidation','valid_login_success','Valid credentials did not log in');
    } else blk('formValidation','all','Login form fields not found');
  } else blk('formValidation','all','Partner card not visible for form test');

  console.log('\nPHASE 6 — Lawyer role');
  await page.goto(BASE, { waitUntil:'domcontentloaded', timeout:20000 });
  await page.waitForTimeout(1000);
  try {
    await login(page, LAWYER, 'Lawyer');
    await shot(page,'lawyer_dashboard');
    ok('lawyerRole','login','Lawyer logged in');
    const lawyerLinks = await page.locator('nav a, nav button, aside a, aside button').allTextContents().catch(()=>[]);
    const ls = lawyerLinks.map(t=>t.trim()).filter(Boolean);
    R.lawyerRole.sidebar_items = ls;
    console.log(`  Lawyer sidebar: ${ls.join(' | ')}`);
    const hasAnalytics = ls.some(t=>/analytics|firm report/i.test(t));
    if (hasAnalytics) {
      await navTo(page, /analytics/i);
      const body = await page.locator('body').innerText().catch(()=>'');
      /access denied|not authorized|forbidden|unauthorized/i.test(body)
        ? ok('lawyerRole','analytics_restricted','Analytics access denied for Lawyer ✅')
        : err('lawyerRole','analytics_restricted','Lawyer can access Firm Analytics — isolation missing');
      await shot(page,'lawyer_analytics');
    } else { ok('lawyerRole','analytics_restricted','Firm Analytics hidden from Lawyer sidebar ✅'); }
    ok('lawyerRole','sidebar_listed',`Sidebar: ${ls.join(', ')}`);
  } catch(e) {
    err('lawyerRole','login',`Lawyer login error: ${e.message}`);
    await shot(page,'lawyer_error');
  }

  await browser.close();
  fs.writeFileSync(REPORT_PATH, JSON.stringify(R, null, 2));

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  AUDIT COMPLETE');
  console.log(`  ✅ Verified:        ${R.verified.length}`);
  console.log(`  ❌ Confirmed bugs:  ${R.confirmedBugs.length}`);
  console.log(`  ⚠️  Blocked:         ${R.blocked.length}`);
  console.log(`  🔴 Console errors:  ${R.consoleErrors.length}`);
  R.confirmedBugs.forEach(b=>console.log(`    • [${b.k}] ${b.n}`));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

run().catch(e=>{ console.error('FATAL:', e.message); process.exit(1); });
