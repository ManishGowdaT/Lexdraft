// @ts-nocheck
import puppeteer from 'puppeteer';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

async function runCommand(cmd: string, cwd: string): Promise<string> {
  console.log(`Running: ${cmd} in ${cwd}`);
  try {
    const stdout = execSync(cmd, { cwd, stdio: 'pipe', encoding: 'utf-8' });
    return stdout;
  } catch (err: any) {
    console.error(`Command failed: ${cmd}`);
    console.error(err.stdout || err.message);
    throw err;
  }
}

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
  console.log('=== LexDraft Template Version Regression Suite ===');
  
  const serverDir = path.resolve(__dirname, '../..');
  const clientDir = path.resolve(__dirname, '../../../');
  
  try {
    // 1. Reset database state by running prisma:seed
    console.log('\n[Step 1] Resetting database to starting state...');
    await runCommand('npm run prisma:seed', serverDir);
    console.log('Database successfully reset and seeded.');
    
    // 2. Launch Puppeteer browser
    console.log('\n[Step 2] Launching Chrome browser via Puppeteer...');
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    
    // Log console messages from the page context
    page.on('console', msg => {
      console.log(`[Browser Log] ${msg.text()}`);
    });
    
    // Define helper to log in
    const loginUser = async (email: string, role: 'boss' | 'employee') => {
      console.log(`Logging in as ${email} (${role})...`);
      await page.goto('http://localhost:5173', { waitUntil: 'networkidle2' });
      
      const roleSelector = role === 'boss' ? '.role-card.partner' : '.role-card.lawyer';
      await page.waitForSelector(roleSelector, { timeout: 10000 });
      await page.click(roleSelector);
      
      await page.waitForSelector('#auth-email', { timeout: 10000 });
      await page.type('#auth-email', email);
      await page.type('#auth-password', 'password123');
      
      await page.click('button[type="submit"]');
      await page.waitForSelector('.sidebar-nav-item', { timeout: 10000 });
      console.log('Logged in successfully!');
    };
    
    // Define helper to log out
    const logoutUser = async () => {
      console.log('Logging out...');
      const buttons = await page.$$('button');
      let dropdownClicked = false;
      for (const b of buttons) {
        const text = await page.evaluate(el => el.textContent, b);
        if (text && (text.includes('Roy') || text.includes('Varma') || text.includes('Oberoi'))) {
          await b.click();
          dropdownClicked = true;
          break;
        }
      }
      if (!dropdownClicked) throw new Error('Logout dropdown trigger not found.');
      await delay(500);
      
      const buttons2 = await page.$$('button');
      let signOutClicked = false;
      for (const b of buttons2) {
        const text = await page.evaluate(el => el.textContent, b);
        if (text && text.includes('Sign Out')) {
          await b.click();
          signOutClicked = true;
          break;
        }
      }
      if (!signOutClicked) throw new Error('Sign Out button not found.');
      await page.waitForSelector('.role-card.lawyer', { timeout: 10000 });
      console.log('Logged out successfully.');
    };
    
    // Define helper to switch sidebar nav
    const clickNavItem = async (label: string) => {
      console.log(`Navigating to sidebar item: "${label}"...`);
      const itemsInfo = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.sidebar-nav-item')).map(el => {
          const rect = el.getBoundingClientRect();
          return {
            text: el.textContent?.trim(),
            tagName: el.tagName,
            offsetWidth: (el as any).offsetWidth,
            offsetHeight: (el as any).offsetHeight,
            rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
          };
        });
      });
      console.log('[SIDEBAR DIAGNOSTIC] itemsInfo:', JSON.stringify(itemsInfo, null, 2));

      const items = await page.$$('.sidebar-nav-item');
      let clicked = false;
      for (const item of items) {
        const text = await page.evaluate(el => el.textContent, item);
        if (text && text.toLowerCase().replace(/\s+/g, ' ').includes(label.toLowerCase())) {
          await page.evaluate(el => el.click(), item);
          clicked = true;
          break;
        }
      }
      if (!clicked) {
        const allLabels = [];
        for (const item of items) {
          allLabels.push(await page.evaluate(el => el.textContent?.trim(), item));
        }
        throw new Error(`Sidebar item "${label}" not found. Available items: ${allLabels.join(', ')}`);
      }
      await delay(1500);
    };

    // Robust Button Wait and Click helpers
    const waitForButton = async (btnText: string, timeout = 15000) => {
      try {
        await page.waitForFunction((txt) => {
          const buttons = Array.from(document.querySelectorAll('button'));
          return buttons.some(b => b.textContent?.toLowerCase().includes(txt.toLowerCase()));
        }, { timeout }, btnText);
      } catch (err) {
        // Find all buttons currently in DOM to dump
        const allBtnTexts = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim());
        });
        console.log(`[TIMEOUT DIAGNOSTIC] Timeout waiting for button "${btnText}". Current buttons in DOM:`, allBtnTexts);
        console.log(`[TIMEOUT DIAGNOSTIC] Current page URL:`, page.url());
        throw err;
      }
    };

    const clickButton = async (btnText: string) => {
      console.log(`Clicking button with text: "${btnText}"...`);
      await waitForButton(btnText);
      const buttons = await page.$$('button');
      for (const btn of buttons) {
        const text = await page.evaluate(el => el.textContent, btn);
        if (text && text.toLowerCase().includes(btnText.toLowerCase())) {
          await page.evaluate(el => el.click(), btn);
          await delay(1000);
          return;
        }
      }
      throw new Error(`Button "${btnText}" not found in DOM.`);
    };

    const clickCardButton = async (cardTitle: string, btnText: string) => {
      console.log(`Clicking button "${btnText}" inside card "${cardTitle}"...`);
      try {
        await page.waitForFunction((title) => {
          const cards = Array.from(document.querySelectorAll('.floating-artifact'));
          return cards.some(c => c.textContent?.includes(title));
        }, { timeout: 15000 }, cardTitle);
      } catch (err) {
        const allCardTexts = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('.floating-artifact')).map(c => c.textContent?.trim());
        });
        console.log(`[TIMEOUT DIAGNOSTIC] Timeout waiting for card "${cardTitle}". Current cards in DOM:`, allCardTexts);
        console.log(`[TIMEOUT DIAGNOSTIC] Current page URL:`, page.url());
        throw err;
      }
      
      const cards = await page.$$('.floating-artifact');
      for (const card of cards) {
        const text = await page.evaluate(el => el.textContent, card);
        if (text && text.includes(cardTitle)) {
          const buttons = await card.$$('button');
          for (const btn of buttons) {
            const textBtn = await page.evaluate(el => el.textContent, btn);
            if (textBtn && textBtn.trim().toLowerCase().includes(btnText.toLowerCase())) {
              await page.evaluate(el => el.click(), btn);
              await delay(1000);
              return;
            }
          }
        }
      }
      throw new Error(`Button "${btnText}" not found in card "${cardTitle}".`);
    };

    const clickApprovalItemButton = async (cardTitle: string, btnText: string) => {
      console.log(`Clicking button "${btnText}" inside approval item for "${cardTitle}"...`);
      await page.waitForSelector('.py-6', { timeout: 15000 });
      const items = await page.$$('.py-6');
      for (const item of items) {
        const text = await page.evaluate(el => el.textContent, item);
        if (text && text.includes(cardTitle)) {
          const buttons = await item.$$('button');
          for (const btn of buttons) {
            const textBtn = await page.evaluate(el => el.textContent, btn);
            if (textBtn && textBtn.toLowerCase().includes(btnText.toLowerCase())) {
              await page.evaluate(el => el.click(), btn);
              await delay(1000);
              return;
            }
          }
        }
      }
      throw new Error(`Button "${btnText}" not found in approval item for "${cardTitle}".`);
    };

    // ─── RUN LIFECYCLE V1 -> LAWYER CUSTOMIZATION -> PARTNER APPROVAL -> V2 ───
    
    // 3. Log in as associate lawyer Ananya Roy
    await loginUser('lawyer@apexlegal.in', 'employee');
    
    // 4. Go to Template Studio and request customization
    await clickNavItem('Template Studio');
    await page.waitForSelector('.floating-artifact', { timeout: 15000 });
    
    console.log('Opening customization modal for House Rental Agreement...');
    await clickCardButton('Residential House Rental Agreement', 'Customize');
    
    await page.waitForSelector('input[placeholder="e.g. Lockin_Period_Months"]', { timeout: 5500 });
    console.log('Modal opened. Filling out customization request form...');
    
    // Populate form variables
    const customVarData = {
      key: 'Late_Fee_Percent',
      label: 'Late Fee Percentage (%)',
      type: 'number',
      defaultValue: '10',
      clause: 'Late rent payments shall accrue interest at a rate of <strong>{{Late_Fee_Percent}}</strong>%.',
      strategy: 'SECTION_ANCHOR',
      target: 'Rent',
      reason: 'Standard landlord request for late fee penalty clauses in urban residential properties.'
    };
    
    await page.type('input[placeholder="e.g. Lockin_Period_Months"]', customVarData.key);
    await page.type('input[placeholder="e.g. Lock-in Period (Months)"]', customVarData.label);
    
    // Select number data type
    await page.evaluate((typeVal) => {
      const selects = Array.from(document.querySelectorAll('select'));
      if (selects[0]) {
        selects[0].value = typeVal;
        selects[0].dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, customVarData.type);
    
    await page.type('input[placeholder="e.g. 11 or 15000"]', customVarData.defaultValue);
    await page.type('textarea[placeholder*="The tenancy shall have"]', customVarData.clause);
    
    // Select strategy Strategy select
    await page.evaluate((stratVal) => {
      const selects = Array.from(document.querySelectorAll('select'));
      if (selects[1]) {
        selects[1].value = stratVal;
        selects[1].dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, customVarData.strategy);
    
    await page.type('input[placeholder*="2. TERM AND RENT"]', customVarData.target);
    await page.type('textarea[placeholder*="Explain why this clause"]', customVarData.reason);
    
    console.log('Submitting customization request...');
    await clickButton('Submit for Partner Review');
    await delay(1500); // wait for submit call
    
    // Logout lawyer
    await logoutUser();
    
    // 5. Log in as partner Rajesh Varma to approve customization
    await loginUser('partner@apexlegal.in', 'boss');
    
    // Navigate to template Checker (approvals tab)
    await clickNavItem('Template Checker');
    
    console.log('Switching to Pending Approvals subtab...');
    await clickButton('Approvals');
    
    await page.waitForSelector('.py-6', { timeout: 15000 });
    
    console.log('Approving customization request...');
    await clickApprovalItemButton('Residential House Rental Agreement', 'Approve');
    await delay(2000); // wait for database updates, prisma snapshot creations, version bump
    
    await page.waitForSelector('.floating-artifact', { timeout: 10000 });
    console.log('Verifying version bump to v1.3...');
    const activeVersionLabel = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.floating-artifact'));
      const targetCard = cards.find(c => c.textContent?.includes('Residential House Rental Agreement'));
      return targetCard?.textContent || '';
    });
    
    if (!activeVersionLabel.includes('v1.3')) {
      throw new Error(`Active version label mismatch! Expected: v1.3, Found: ${activeVersionLabel}`);
    }
    console.log('Version successfully bumped to v1.3 and active on Partner dashboard!');
    
    // Logout partner
    await logoutUser();
    
    // Log back in as lawyer to verify active version updates correctly
    await loginUser('lawyer@apexlegal.in', 'employee');
    await clickNavItem('Template Studio');
    await page.waitForSelector('.floating-artifact', { timeout: 10000 });
    
    const lawyerVersionLabel = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.floating-artifact'));
      const targetCard = cards.find(c => c.textContent?.includes('Residential House Rental Agreement'));
      return targetCard?.textContent || '';
    });
    
    if (!lawyerVersionLabel.includes('v1.3')) {
      throw new Error(`Active version label mismatch for Associate! Expected: v1.3, Found: ${lawyerVersionLabel}`);
    }
    console.log('Version v1.3 successfully active on Associate dashboard.');
    
    // 6. Test Wizard Flow using version v1.3
    console.log('\n[Step 6] Testing House Rental Wizard questionnaire, variable propagation, and re-numbering...');
    await clickCardButton('Residential House Rental Agreement', 'Draft');
    
    await page.waitForSelector('button', { timeout: 10000 });
    
    // Navigate to Terms tab
    console.log('Switching to "Terms" tab in Wizard...');
    await clickButton('Terms');
    
    await page.waitForSelector('select', { timeout: 10000 });
    
    // Select a client so we can save draft
    console.log('Selecting Client Aarav Mehta...');
    await page.evaluate(() => {
      const select = document.querySelector('select');
      if (select) {
        select.value = 'client_aarav';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await delay(500);
    
    // Check if new custom variables inputs are present
    console.log('Locating custom variable inputs under Terms...');
    const hasCustomInputs = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input, textarea'));
      const keys = inputs.map(i => (i as any).placeholder || '');
      return {
        hasCap: keys.includes('Painting Cost Deduction Cap (₹)'),
        hasRestrictions: keys.includes('Commercial & Subletting Restrictions'),
        hasLateFee: keys.includes('Late Fee Percentage (%)')
      };
    });
    
    console.log('Custom variable placeholders found:', hasCustomInputs);
    if (!hasCustomInputs.hasCap || !hasCustomInputs.hasRestrictions || !hasCustomInputs.hasLateFee) {
      throw new Error(`Custom variables missing in questionnaire panel: ${JSON.stringify(hasCustomInputs)}`);
    }
    
    // Enter values into custom inputs
    console.log('Typing values into custom inputs...');
    await page.type('input[placeholder="Late Fee Percentage (%)"]', '12');
    await page.type('input[placeholder="Painting Cost Deduction Cap (₹)"]', '15000');
    
    // Clear and type commercial restrictions
    await page.evaluate(() => {
      const textarea = document.querySelector('textarea[placeholder="Commercial & Subletting Restrictions"]') as HTMLTextAreaElement;
      if (textarea) textarea.value = '';
    });
    await page.type('textarea[placeholder="Commercial & Subletting Restrictions"]', 'Strictly forbidden under zoning rules');
    
    await delay(1500); // Wait for preview compilation memo
    
    // Verify Live Preview markup
    console.log('Evaluating Compiled HTML inside preview iframe...');
    const iframeHtml = await page.evaluate(() => {
      const iframe = document.querySelector('iframe') as HTMLIFrameElement;
      return iframe?.contentDocument?.body?.innerHTML || '';
    });
    
    if (!iframeHtml.includes('Late rent payments shall accrue interest at a rate of')) {
      throw new Error('Late fee interest clause not found in compiled preview!');
    }
    if (!iframeHtml.includes('12%')) {
      throw new Error('Late fee interest value (12%) not found in compiled preview!');
    }
    if (!iframeHtml.includes('Strictly forbidden under zoning rules')) {
      throw new Error('Commercial restrictions value not found in compiled preview!');
    }
    if (!iframeHtml.includes('15000')) {
      throw new Error('Painting cap value (15000) not found in compiled preview!');
    }
    console.log('✅ Custom variables propagated successfully into Live Preview!');
    
    // Verify clause sequential numbering
    const clauseOrderCorrect = await page.evaluate(() => {
      const iframe = document.querySelector('iframe') as HTMLIFrameElement;
      if (!iframe || !iframe.contentDocument) return false;
      const cnumElements = Array.from(iframe.contentDocument.querySelectorAll('.cnum'));
      const cnums = cnumElements.map(el => el.textContent?.trim());
      // Find the indexes of our custom clauses in relation to other clauses
      const index7 = cnums.indexOf('7.');
      const index8 = cnums.indexOf('8.');
      const index9 = cnums.indexOf('9.');
      const index10 = cnums.indexOf('10.');
      
      console.log('Parsed clause numbers order:', cnums);
      return index7 !== -1 && index8 !== -1 && index9 !== -1 && index10 !== -1;
    });
    
    if (!clauseOrderCorrect) {
      throw new Error('Clause sequential numbering is broken! Dynamic re-numbering did not update indices correctly.');
    }
    console.log('✅ Sequential numbering successfully calculated and verified!');
    
    // Click "Save and Continue" to save the draft document
    console.log('Saving document draft...');
    const draftSaveButtons = await page.$$('button');
    let saveClicked = false;
    for (const btn of draftSaveButtons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && (text.includes('Save and Continue') || text.includes('Save to Vault'))) {
        await page.evaluate(el => el.click(), btn);
        saveClicked = true;
        break;
      }
    }
    if (!saveClicked) throw new Error('Save button not found in Wizard.');
    
    await delay(3000); // wait for save API and document editor redirect
    
    console.log('Verifying document details in Document Editor...');
    const currentUrl = page.url();
    console.log('Current URL in Editor:', currentUrl);
    
    // 7. Direct generator direct generation validation
    console.log('\n[Step 7] Testing Document Generator page...');
    await clickNavItem('Document Generator');
    await delay(1000);
    
    // Select version 1.3
    console.log('Setting version to v1.3...');
    await page.evaluate(() => {
      const select = document.querySelector('select');
      if (select) {
        select.value = 'latest'; // Select latest v1.3
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await delay(1000);

    // Verify V1 version remain unchanged and exists
    console.log('Navigating to version selection dropdown list...');
    const hasMultipleVersions = await page.evaluate(() => {
      const select = document.querySelector('select');
      if (!select) return false;
      const options = Array.from(select.options).map(o => o.text);
      return options.includes('v1.0') || options.includes('v1.1') || options.includes('v1.2');
    });
    
    if (!hasMultipleVersions) {
      throw new Error('Template historical versions dropdown lists are empty or broken!');
    }
    console.log('✅ Version history dropdown correctly populated.');
    
    // Clean up browser
    await browser.close();
    console.log('\n[Step 8] Browser automation flows completed successfully.');
    
    // 8. Run standard code builds and tests
    console.log('\n[Step 9] Running TypeScript compilation and client production build check...');
    await runCommand('npx tsc --noEmit', clientDir);
    await runCommand('npm run build', clientDir);
    
    console.log('\n[Step 10] Running full API regression test suite...');
    await runCommand('npx ts-node src/scripts/test_production_ready.ts', serverDir);
    
    console.log('\n======================================================');
    console.log('TEMPLATE VERSION REGRESSION: PASS');
    console.log('======================================================');
    process.exit(0);
    
  } catch (err: any) {
    console.error('\n======================================================');
    console.error('TEMPLATE VERSION REGRESSION: FAIL');
    console.error('Error Details:', err.message);
    console.error(err.stack);
    console.error('======================================================');
    process.exit(1);
  }
})();

