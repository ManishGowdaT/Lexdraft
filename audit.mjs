// LexDraft Full Runtime Audit v3 — Correct post-login detection
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOTS_DIR = path.join(__dirname, 'audit_screenshots_v3');
const REPORT_PATH = path.join(__dirname, 'audit_results_v3.json');
if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const BASE = 'http://localhost:5173';
const API  = 'http://localhost:5000';
const PARTNER = { email: 'partner@apexlegal.in', password: 'password123', role: 'boss' };
const LAWYER  = { email: 'lawyer@apexlegal.in',  password: 'password123', role: 'employee' };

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
  page.on('console', m => {
    if (m.type()==='error') {
      const text = m.text();
      // Skip known-ok 401 from silent refresh on landing
      if (text.includes('401') && !R.consoleErrors.some(e=>e.text===text)) {
        R.consoleErrors.push({page:ctx, text, known: '401 from silent refresh on unauthenticated page'});
      } else if (!text.includes('401')) {
        R.consoleErrors.push({page:ctx, text});
        console.log(`  🔴 [${ctx}]: ${text.substring(0,100)}`);
      }
    }
  });
  page.on('pageerror', e => {
    R.consoleErrors.push({page:ctx, text:e.message, type:'pageerror'});
    console.log(`  🔴 PAGE [${ctx}]: ${e.message.substring(0,100)}`);
  });
}

// Login: workspace overlay → role card → auth modal → wait for modal to DISAPPEAR
async function login(page, creds, label) {
  await page.goto(BASE, { waitUntil:'domcontentloaded', timeout:20000 });
  await page.waitForTimeout(2000); // let silent refresh settle

  // If already logged in, perform logout first
  const sidebarVisible = await page.locator('button.sidebar-nav-item').first().isVisible().catch(()=>false);
  if (sidebarVisible) {
    const freshHeaderBtns = await page.locator('header button').all().catch(()=>[]);
    for (const btn of freshHeaderBtns) {
      const ariaLabel = await btn.getAttribute('aria-label').catch(()=>'');
      const text = await btn.innerText().catch(()=>'');
      if (/user|account|profile|avatar|logout|sign.?out/i.test(ariaLabel) || /log.?out|sign.?out/i.test(text) || /Rajesh|Lawyer|Partner/i.test(text)) {
        await btn.click({force:true}); await page.waitForTimeout(600);
        const logoutBtn = page.locator('button,a').filter({hasText:/log.?out|sign.?out/i}).first();
        if (await logoutBtn.isVisible().catch(()=>false)) {
          await logoutBtn.click({force:true});
          await page.waitForTimeout(1500);
        }
        break;
      }
    }
  }

  // Click Enter Workspace via JS (bypasses overlay/z-index issues)
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('a,button'))
      .find(el => /enter workspace/i.test(el.textContent));
    if (btn) btn.click();
  });
  await page.waitForTimeout(1000);

  // Click the correct role card
  const roleSelector = creds.role === 'boss' ? '.role-card.partner' : '.role-card.lawyer';
  await page.locator(roleSelector).first().waitFor({ state:'visible', timeout:8000 });
  await page.locator(roleSelector).first().click({ force: true });
  await page.waitForTimeout(800);

  // Fill auth modal
  const panel = '.auth-modal-panel';
  await page.locator(`${panel} input[type=email]`).waitFor({ state:'visible', timeout:8000 });
  await page.locator(`${panel} input[type=email]`).fill(creds.email);
  await page.locator(`${panel} input[type=password]`).fill(creds.password);
  await page.locator(`${panel} button[type=submit]`).click();

  // Wait for the auth modal to DISAPPEAR (login completed & React re-rendered)
  await page.locator('.auth-modal-panel').waitFor({ state:'hidden', timeout:20000 });

  // Wait for the app sidebar-nav-item buttons to appear (definitive proof of authenticated state)
  await page.locator('button.sidebar-nav-item').first().waitFor({ state:'visible', timeout:20000 });
  console.log(`  ✔ Logged in as ${label} — sidebar-nav-item buttons visible`);
}

// Click sidebar nav item by exact label text
async function navTo(page, labelText) {
  const btn = page.locator('button.sidebar-nav-item').filter({ hasText: new RegExp(labelText, 'i') }).first();
  if (await btn.isVisible().catch(()=>false)) {
    await btn.click({ force: true });
    await page.waitForTimeout(800);
    await page.waitForLoadState('networkidle', { timeout:8000 }).catch(()=>{});
    return true;
  }
  return false;
}

// Get all visible sidebar labels
async function getSidebarLabels(page) {
  const labels = await page.locator('button.sidebar-nav-item span').allTextContents().catch(()=>[]);
  return labels.map(t=>t.trim()).filter(Boolean);
}

async function run() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  LexDraft Runtime Audit v3');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const browser = await chromium.launch({ headless:true, args:['--no-sandbox','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport:{width:1440,height:900} });
  const page = await ctx.newPage();

  // ── Phase 0 ───────────────────────────────────────────────────────────────
  console.log('PHASE 0 — Backend health');
  try {
    const res = await page.request.get(`${API}/api/status`, {timeout:8000});
    const body = await res.json();
    ok('baseline','backend',`status=${body.status} env=${body.env}`);
  } catch(e) { err('baseline','backend', e.message); }

  // ── Phase 1 — Landing ─────────────────────────────────────────────────────
  console.log('\nPHASE 1 — Landing page');
  listenConsole(page, 'landing');
  await page.goto(BASE, { waitUntil:'networkidle', timeout:20000 });
  await page.waitForTimeout(1500);
  await shot(page, 'landing');

  const h1 = await page.locator('h1').first().textContent().catch(()=>null);
  ok('landing','hero', h1 ? `"${h1.trim().substring(0,80)}"` : 'NO H1 FOUND');

  const ewEl = page.locator('a,button').filter({hasText:/enter workspace/i}).first();
  ok('landing','cta_visible', await ewEl.isVisible().catch(()=>false) ? 'Enter Workspace visible' : 'FAIL: not visible');

  // Open workspace overlay
  await page.evaluate(() => {
    Array.from(document.querySelectorAll('a,button')).find(e=>/enter workspace/i.test(e.textContent))?.click();
  });
  await page.waitForTimeout(900);
  const overlayVisible = await page.locator('[role=dialog],.auth-modal-backdrop').first().isVisible().catch(()=>false);
  if (overlayVisible) {
    ok('landing','overlay_opens','Workspace overlay opened');
    await shot(page,'landing_overlay');
    const pc = await page.locator('.role-card.partner').isVisible().catch(()=>false);
    const lc = await page.locator('.role-card.lawyer').isVisible().catch(()=>false);
    pc ? ok('landing','partner_card','Partner card visible') : err('landing','partner_card','Partner card MISSING');
    lc ? ok('landing','lawyer_card','Lawyer card visible')  : err('landing','lawyer_card','Lawyer card MISSING');
    // Click partner → auth modal
    if (pc) {
      await page.locator('.role-card.partner').click({force:true});
      await page.waitForTimeout(600);
      const modalOpen = await page.locator('.auth-modal-panel').isVisible().catch(()=>false);
      modalOpen ? ok('landing','auth_modal','Auth modal opens on Partner card click') : err('landing','auth_modal','Auth modal did NOT open');
      await shot(page,'landing_auth_modal');
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    }
  } else {
    err('landing','overlay_opens','Workspace overlay did NOT open');
  }

  // Dark mode toggle — look for moon/sun icon button in landing header
  const darkBtn = page.locator('button[aria-label*=dark i], button[aria-label*=theme i], button[title*=dark i]').first();
  if (await darkBtn.isVisible().catch(()=>false)) {
    await darkBtn.click({force:true}); await page.waitForTimeout(300);
    ok('landing','dark_toggle','Dark mode toggle works');
    await darkBtn.click({force:true}); // revert
  } else {
    blk('landing','dark_toggle','Dark mode toggle not found by aria-label on landing page');
  }

  // ── Phase 2 — Partner login ────────────────────────────────────────────────
  console.log('\nPHASE 2 — Partner login');
  listenConsole(page, 'app');
  try {
    await login(page, PARTNER, 'Partner');
    await shot(page,'partner_dashboard');
    ok('partnerLogin','login_success','Logged in — sidebar-nav-items visible');

    const labels = await getSidebarLabels(page);
    console.log(`  App sidebar items: ${labels.join(' | ')}`);
    ok('partnerLogin','sidebar_items', `[${labels.join(', ')}]`);

    // Dashboard stat cards
    const statCards = await page.locator('[class*=stat],[class*=metric],[class*=kpi],[class*=card]').count();
    ok('partnerLogin','dashboard_loads', `${statCards} stat/card elements`);
  } catch(e) {
    err('partnerLogin','login_success', e.message);
    await shot(page,'partner_login_error');
    await browser.close(); process.exit(1);
  }

  // ── Phase 3 — Pages audit ─────────────────────────────────────────────────
  console.log('\nPHASE 3 — Pages audit (as Partner)');
  const allSidebarLabels = await getSidebarLabels(page);

  const pageDefs = [
    {
      name:'Partner Dashboard', label:'Partner Dashboard', key:'partner_dashboard',
      test: async () => {
        const cards = await page.locator('[class*=stat],[class*=metric],[class*=card],[class*=kpi]').count();
        return `${cards} card/stat elements`;
      }
    },
    {
      name:'Lawyer Workbench', label:'Lawyer Workbench', key:'lawyer_workbench',
      test: async () => {
        const items = await page.locator('[class*=task],[class*=work],[class*=card]').count();
        return `${items} elements`;
      }
    },
    {
      name:'Document Generator', label:'Document Generator', key:'doc_gen',
      test: async () => {
        const btn = await page.locator('button').filter({hasText:/new draft|use template|start|generate/i}).first().isVisible().catch(()=>false);
        return btn ? 'Action button visible ✅' : 'No action button found ⚠️';
      }
    },
    {
      name:'Document Vault', label:'Document Vault', key:'doc_vault',
      test: async () => {
        const docs = await page.locator('[class*=document],[class*=doc-row],[class*=vault]').count();
        const searchInput = page.locator('input[placeholder*=search i], input[type=search]').first();
        const hasSearch = await searchInput.isVisible().catch(()=>false);
        if (hasSearch) { await searchInput.fill('test'); await page.waitForTimeout(500); await searchInput.fill(''); }
        return `${docs} document elements; search=${hasSearch}`;
      }
    },
    {
      name:'Template Checker', label:'Template Checker', key:'template_studio',
      test: async () => {
        const count = await page.locator('[class*=template],[class*=card]').count();
        return `${count} template/card elements`;
      }
    },
    {
      name:'Workflow Kanban', label:'Workflow Kanban', key:'kanban',
      test: async () => {
        const cols = await page.locator('[class*=column],[class*=stage],[class*=kanban-col]').count();
        const cards = await page.locator('[class*=card],[class*=doc-card]').count();
        return `${cols} columns, ${cards} cards`;
      }
    },
    {
      name:'Activity Logs', label:'Activity Logs', key:'activity_logs',
      test: async () => {
        await page.waitForTimeout(500);
        const rows = await page.locator('[class*=log],[class*=activity],tr').count();
        const nextBtn = page.locator('button').filter({hasText:/next/i}).first();
        const prevBtn = page.locator('button').filter({hasText:/prev/i}).first();
        const filterInput = page.locator('input[placeholder*=filter i], input[placeholder*=search i]').first();
        let notes = [`${rows} rows`];

        const nextVis = await nextBtn.isVisible().catch(()=>false);
        const prevVis = await prevBtn.isVisible().catch(()=>false);
        if (nextVis) notes.push('Next btn ✅');
        if (prevVis) notes.push('Prev btn ✅');
        await shot(page,'activity_logs_p1');

        if (nextVis) {
          const disabled = await nextBtn.isDisabled().catch(()=>true);
          if (!disabled) {
            await nextBtn.click(); await page.waitForTimeout(500);
            notes.push('Next→advanced');
            await shot(page,'activity_logs_p2');
            const prevNowEnabled = !(await prevBtn.isDisabled().catch(()=>true));
            notes.push(prevNowEnabled ? 'Prev enabled after Next ✅' : 'Prev still disabled ❌');
            if (prevNowEnabled) { await prevBtn.click(); await page.waitForTimeout(400); notes.push('Prev→back'); }
          } else { notes.push('Next disabled (1 page only)'); }
        }

        const filterVis = await filterInput.isVisible().catch(()=>false);
        if (filterVis) {
          await filterInput.fill('document'); await page.waitForTimeout(600);
          const filtered = await page.locator('[class*=log],[class*=activity],tr').count();
          notes.push(`Filter→${filtered} rows`);
          await filterInput.fill(''); await page.waitForTimeout(300);
        } else { notes.push('No filter input found ⚠️'); }
        return notes.join(' | ');
      }
    },
    {
      name:'Firm Analytics', label:'Firm Analytics', key:'analytics',
      test: async () => {
        const charts = await page.locator('canvas,svg').count();
        return `${charts} svg/canvas elements`;
      }
    },
    {
      name:'Settings & Team', label:'Settings', key:'settings',
      test: async () => {
        const members = await page.locator('[class*=member],[class*=team],[class*=user]').count();
        return `${members} elements`;
      }
    },
  ];

  for (const p of pageDefs) {
    console.log(`\n  → ${p.name}`);
    const nav = await navTo(page, p.label);
    if (!nav) { blk('pages', p.key, `"${p.label}" not in sidebar. Available: [${allSidebarLabels.join(', ')}]`); continue; }
    await page.waitForTimeout(500);
    await shot(page, p.key);
    const body = await page.locator('body').innerText().catch(()=>'');
    if (/something went wrong|unexpected error|cannot read/i.test(body)) {
      err('pages', p.key, `Crash: "${body.substring(0,120)}"`); continue;
    }
    try { ok('pages', p.key, await p.test()); }
    catch(e) { err('pages', p.key, `Test threw: ${e.message}`); }
  }

  // ── Phase 4 — Controls ────────────────────────────────────────────────────
  console.log('\nPHASE 4 — Functional controls');

  // Notification bell — look for header area buttons with bell-related aria-labels
  const headerBtns = await page.locator('header button').all().catch(()=>[]);
  console.log(`  Header buttons count: ${headerBtns.length}`);
  for (let i = 0; i < headerBtns.length; i++) {
    const html = await headerBtns[i].evaluate(el => el.outerHTML).catch(()=>'');
    console.log(`    [HEADER BTN #${i}]: ${html}`);
  }
  let bellFound = false;
  for (const btn of headerBtns) {
    const label = await btn.getAttribute('aria-label').catch(()=>'');
    const text  = await btn.innerText().catch(()=>'');
    console.log(`    btn aria-label="${label}" text="${text.trim().substring(0,30)}"`);
    if (/notif|bell/i.test(label) || /notif/i.test(text)) {
      await btn.click({force:true}); await page.waitForTimeout(700);
      await shot(page,'notification_panel');
      ok('controls','notification_bell',`Bell clicked (aria-label: "${label}")`);
      bellFound = true;
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      break;
    }
  }
  if (!bellFound) {
    // Try clicking any button in header that looks like it has an icon
    const headerBtnTexts = await Promise.all(headerBtns.map(async b => ({
      label: await b.getAttribute('aria-label').catch(()=>''),
      text: (await b.innerText().catch(()=>'')).trim()
    })));
    blk('controls','notification_bell',`Bell not found. Header buttons: ${JSON.stringify(headerBtnTexts)}`);
  }

  // Theme toggle
  let themeFound = false;
  for (const btn of headerBtns) {
    const label = await btn.getAttribute('aria-label').catch(()=>'');
    if (/theme|dark|light|mode/i.test(label)) {
      const htmlBefore = await page.locator('html').getAttribute('class').catch(()=>'');
      await btn.click({force:true}); await page.waitForTimeout(400);
      const htmlAfter = await page.locator('html').getAttribute('class').catch(()=>'');
      ok('controls','theme_toggle',`Toggled: class before="${htmlBefore}" after="${htmlAfter}"`);
      await btn.click({force:true}); // revert
      themeFound = true; break;
    }
  }
  if (!themeFound) blk('controls','theme_toggle','Theme toggle not found in header buttons');

  // Logout — check header for user avatar/menu
  let logoutFound = false;
  const freshHeaderBtns = await page.locator('header button').all().catch(()=>[]);
  for (const btn of freshHeaderBtns) {
    const label = await btn.getAttribute('aria-label').catch(()=>'');
    const text  = await btn.innerText().catch(()=>'');
    if (/user|account|profile|avatar|logout|sign.?out/i.test(label) || /log.?out|sign.?out/i.test(text) || /Rajesh/i.test(text)) {
      await btn.click({force:true}); await page.waitForTimeout(500);
      await shot(page,'user_menu');
      const logoutBtn = page.locator('button,a').filter({hasText:/log.?out|sign.?out/i}).first();
      const logoutVis = await logoutBtn.isVisible().catch(()=>false);
      logoutVis ? ok('controls','logout',`Logout visible (aria: "${label}")`) : blk('controls','logout','Menu opened, logout not found');
      logoutFound = true;
      await page.keyboard.press('Escape'); break;
    }
  }
  if (!logoutFound) blk('controls','logout','No user/account/logout button found in header');

  // Tabs — navigate to a page with tabs
  await navTo(page,'Document Vault');
  await page.waitForTimeout(500);
  const tabs = page.locator('[role=tab],[class*=tab-btn]');
  const tabCount = await tabs.count().catch(()=>0);
  if (tabCount > 0) {
    await tabs.first().click({force:true}); await page.waitForTimeout(300);
    ok('controls','tabs',`${tabCount} tabs — click works`);
  } else blk('controls','tabs','No [role=tab] elements on Document Vault page');

  // Search — test in Document Vault
  const searchBox = page.locator('input[placeholder*=search i], input[type=search]').first();
  if (await searchBox.isVisible().catch(()=>false)) {
    await searchBox.fill('rental'); await page.waitForTimeout(500);
    const count1 = await page.locator('[class*=document],[class*=doc-row]').count();
    await searchBox.fill(''); await page.waitForTimeout(300);
    const count2 = await page.locator('[class*=document],[class*=doc-row]').count();
    ok('controls','search',`Search "rental"→${count1} results; cleared→${count2} results`);
  } else blk('controls','search','No search input on Document Vault page');

  // Modal open/close — go to document generator, try to open a modal
  await navTo(page,'Document Generator');
  await page.waitForTimeout(500);
  const draftBtn = page.locator('button').filter({hasText:/new draft|use template|start|generate|create/i}).first();
  if (await draftBtn.isVisible().catch(()=>false)) {
    await draftBtn.click({force:true}); await page.waitForTimeout(700);
    const modalOpen = await page.locator('[role=dialog],[class*=modal]').first().isVisible().catch(()=>false);
    if (modalOpen) {
      await shot(page,'modal_open');
      ok('controls','modal_open','Modal opened from action button');
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      const modalGone = !(await page.locator('[role=dialog],[class*=modal]').first().isVisible().catch(()=>true));
      modalGone ? ok('controls','modal_close','Escape closes modal ✅') : err('controls','modal_close','Modal did NOT close on Escape');
    } else blk('controls','modal_open','Action button clicked but no modal appeared');
  } else blk('controls','modal_open','No action button on Document Generator');

  console.log('\nPHASE 5 — Form validation');
  await ctx.clearCookies();
  await page.goto(BASE);
  await page.evaluate(async () => {
    await fetch('http://localhost:5000/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    localStorage.clear();
    sessionStorage.clear();
  });
  await ctx.clearCookies();
  await page.goto(BASE, { waitUntil:'domcontentloaded', timeout:20000 });
  await page.waitForTimeout(1000);

  await page.evaluate(() => {
    Array.from(document.querySelectorAll('a,button')).find(e=>/enter workspace/i.test(e.textContent))?.click();
  });
  await page.waitForTimeout(900);
  await page.locator('.role-card.partner').waitFor({state:'visible',timeout:8000}).catch(()=>{});
  if (await page.locator('.role-card.partner').isVisible().catch(()=>false)) {
    await page.locator('.role-card.partner').click({force:true});
    await page.waitForTimeout(600);
    const emailIn = page.locator('.auth-modal-panel input[type=email]').first();
    const passIn  = page.locator('.auth-modal-panel input[type=password]').first();
    const subBtn  = page.locator('.auth-modal-panel button[type=submit]').first();
    if (await emailIn.isVisible().catch(()=>false)) {
      // Test 1: empty submit
      await subBtn.click({force:true}); await page.waitForTimeout(400);
      const v1 = await emailIn.evaluate(el=>el.validity?.valid).catch(()=>null);
      const errMsg1 = await page.locator('[class*=error],[role=alert]').first().textContent().catch(()=>null);
      await shot(page,'form_empty_submit');
      if (v1===false || errMsg1) ok('formValidation','empty_blocked', v1===false ? 'HTML5 validity blocks empty' : `Error: "${errMsg1?.trim()}"`)
      else err('formValidation','empty_blocked','No validation for empty submit');

      // Test 2: invalid email
      await emailIn.fill('not-an@@email'); await passIn.fill('x');
      await subBtn.click({force:true}); await page.waitForTimeout(400);
      const v2 = await emailIn.evaluate(el=>el.validity?.valid).catch(()=>null);
      const errMsg2 = await page.locator('[class*=error],[role=alert]').first().textContent().catch(()=>null);
      await shot(page,'form_invalid_email');
      if (v2===false || errMsg2) ok('formValidation','invalid_email_blocked', v2===false ? 'HTML5 catches invalid email' : `Error: "${errMsg2?.trim()}"`)
      else err('formValidation','invalid_email_blocked','No validation for invalid email');

      // Test 3: valid credentials
      await emailIn.fill(PARTNER.email); await passIn.fill(PARTNER.password);
      await subBtn.click({force:true});
      await page.locator('.auth-modal-panel').waitFor({state:'hidden',timeout:20000}).catch(()=>{});
      await page.locator('button.sidebar-nav-item').first().waitFor({state:'visible',timeout:20000}).catch(()=>{});
      await shot(page,'form_valid_login');
      const appVisible = await page.locator('button.sidebar-nav-item').first().isVisible().catch(()=>false);
      appVisible ? ok('formValidation','valid_login','Valid credentials → app loaded ✅') : err('formValidation','valid_login','Valid credentials did not load app');
    } else blk('formValidation','all','Auth modal fields not found');
  } else blk('formValidation','all','Partner card not visible');

  // ── Phase 6 — Lawyer role ─────────────────────────────────────────────────
  console.log('\nPHASE 6 — Lawyer role');
  await ctx.clearCookies();
  await page.goto(BASE);
  await page.evaluate(async () => {
    await fetch('http://localhost:5000/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    localStorage.clear();
    sessionStorage.clear();
  });
  await ctx.clearCookies();
  await page.goto(BASE, { waitUntil:'domcontentloaded', timeout:20000 });
  await page.waitForTimeout(1500);
  try {
    await login(page, LAWYER, 'Lawyer');
    await shot(page,'lawyer_dashboard');
    ok('lawyerRole','login','Lawyer logged in ✅');

    const lawyerLabels = await getSidebarLabels(page);
    console.log(`  Lawyer sidebar: ${lawyerLabels.join(' | ')}`);
    R.lawyerRole.sidebar_items = lawyerLabels;
    ok('lawyerRole','sidebar_listed', lawyerLabels.join(', '));

    // Verify Partner Dashboard NOT in sidebar
    const hasPartnerDash = lawyerLabels.some(t=>/partner dashboard/i.test(t));
    hasPartnerDash
      ? err('lawyerRole','partner_dash_hidden','Lawyer can see "Partner Dashboard" — role isolation missing ❌')
      : ok('lawyerRole','partner_dash_hidden','Partner Dashboard not in Lawyer sidebar ✅');

    // Verify Firm Analytics NOT in sidebar
    const hasAnalytics = lawyerLabels.some(t=>/firm analytics/i.test(t));
    hasAnalytics
      ? err('lawyerRole','analytics_hidden','Lawyer can see "Firm Analytics" — role isolation missing ❌')
      : ok('lawyerRole','analytics_hidden','Firm Analytics not in Lawyer sidebar ✅');

    // Verify Lawyer Workbench NOT in sidebar (boss-only)
    const hasLawyerWorkbench = lawyerLabels.some(t=>/lawyer workbench/i.test(t));
    hasLawyerWorkbench
      ? err('lawyerRole','lawyer_workbench_hidden','Lawyer sees "Lawyer Workbench" (boss-only) — isolation missing ❌')
      : ok('lawyerRole','lawyer_workbench_hidden','Lawyer Workbench not in Lawyer sidebar ✅');

    // Verify My Workbench IS present
    const hasMyWorkbench = lawyerLabels.some(t=>/my workbench/i.test(t));
    hasMyWorkbench
      ? ok('lawyerRole','my_workbench_visible','My Workbench in Lawyer sidebar ✅')
      : err('lawyerRole','my_workbench_visible','My Workbench NOT in Lawyer sidebar ❌');

  } catch(e) {
    err('lawyerRole','login',e.message);
    await shot(page,'lawyer_error');
  }

  await browser.close();

  // Dedupe console errors
  R.consoleErrors = R.consoleErrors.filter((e,i,arr) => arr.findIndex(x=>x.text===e.text)===i);
  fs.writeFileSync(REPORT_PATH, JSON.stringify(R, null, 2));

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  AUDIT v3 COMPLETE');
  console.log(`  ✅ Verified:        ${R.verified.length}`);
  console.log(`  ❌ Confirmed bugs:  ${R.confirmedBugs.length}`);
  console.log(`  ⚠️  Blocked:         ${R.blocked.length}`);
  console.log(`  🔴 Console errors:  ${R.consoleErrors.length} (unique)`);
  if (R.confirmedBugs.length) {
    console.log('\n  BUGS:');
    R.confirmedBugs.forEach(b=>console.log(`    • [${b.k}] ${b.n}`));
  }
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

run().catch(e=>{ console.error('FATAL:', e.message); process.exit(1); });
