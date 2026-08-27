import { test, expect } from '@playwright/test';

test.describe('LexDraft End-to-End Signing & Workspace Workflows', () => {
  test('should successfully complete the landing page to partner dashboard login, vault navigation, and logout workflow', async ({ page }) => {
    // 1. Open the landing page
    await page.goto('/');
    await expect(page).toHaveTitle(/ellipsonic/);
    
    // Verify hero and specification details are visible
    await expect(page.locator('text=Bring your firm’s drafting process')).toBeVisible();

    // 2. Click "Enter workspace"
    await page.locator('button:has-text("Enter workspace")').first().click();
    
    // 3. Choose Partner role in Workspace Selection Overlay
    const partnerButton = page.locator('[aria-label="Enter Partner Workspace"]');
    await expect(partnerButton).toBeVisible();
    await partnerButton.click();

    // 4. Fill credentials in Workspace Sign In Modal
    await page.fill('#auth-email', 'partner@apexlegal.in');
    await page.fill('#auth-password', 'password123');

    // Make sure we select the 'Senior Partner' role button in the modal if needed
    const seniorPartnerRoleButton = page.locator('button:has-text("Senior Partner")');
    await seniorPartnerRoleButton.click();

    // Submit the form
    await page.click('button:has-text("Sign In to LexDraft")');

    // 5. Verify successful transition to dashboard
    // The Header displays current user's name: "Adv. Rajesh Varma"
    const profileName = page.locator('p:has-text("Adv. Rajesh Varma")');
    await expect(profileName).toBeVisible({ timeout: 10000 });

    // 6. Navigate to "Document Vault" using Sidebar
    await page.waitForTimeout(1000);
    const vaultTab = page.locator('button:has-text("Document Vault")');
    await expect(vaultTab).toBeVisible();
    await vaultTab.click({ force: true });

    // Verify Document Vault view is loaded
    await page.waitForTimeout(500);
    await expect(page.locator('h1:has-text("Document Vault")')).toBeVisible();

    // 7. Click User Profile Dropdown and Sign Out
    // Target the chevron down next to the user name or avatar button
    const userDropdownButton = page.locator('p:has-text("Adv. Rajesh Varma")').locator('xpath=../..');
    await userDropdownButton.click();

    // Click logout option
    const logoutButton = page.locator('button:has-text("Sign Out to Landing Page")');
    await logoutButton.click();

    // 8. Verify redirection back to landing page
    await expect(page.locator('button:has-text("Enter workspace")').first()).toBeVisible({ timeout: 5000 });
  });
});
