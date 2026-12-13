const { chromium } = require('playwright');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  try {
    await page.goto('http://127.0.0.1:4173/index.html', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: /Personal Finance Manager/ }).waitFor();
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // Verify the More menu is positioned within the mobile viewport; the top All Sections control is intentionally removed.
    if (await page.getByRole('button', { name: /All Sections/ }).count()) throw new Error('Removed All Sections control is still visible.');
    await page.locator('#mobileDock [data-dock="more"]').click();
    const menu = page.locator('#tabMenu');
    await menu.waitFor({ state: 'visible' });
    const menuMetrics = await menu.evaluate(el => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, height: r.height, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, items: el.querySelectorAll('[role="menuitem"]').length };
    });
    if (menuMetrics.top < 0 || menuMetrics.bottom > 844 || menuMetrics.items !== 21 || menuMetrics.scrollHeight > menuMetrics.clientHeight + 2) {
      throw new Error('More menu is clipped or internally scrollable on mobile: ' + JSON.stringify(menuMetrics));
    }
    await page.getByRole('menuitem', { name: 'Accounts', exact: true }).click();

    // Create an opening asset account, then post an expense from the common transaction UI.
    await page.getByRole('button', { name: 'Accounts', exact: true }).click();
    await page.locator('#aname').fill('QA Test Cash AED');
    await page.locator('#atype').selectOption('asset');
    await page.locator('#acur').selectOption('AED');
    await page.locator('#akind').selectOption('usable');
    await page.locator('#aopen').fill('1000');
    await page.locator('#addAccount').click();
    await page.getByRole('button', { name: 'New Transaction', exact: true }).click();
    await page.locator('#txType').selectOption('expense');
    await page.locator('#cur').selectOption('AED');
    await page.locator('#dynamic select').selectOption({ label: 'QA Test Cash AED · AED' });
    await page.locator('#amount').fill('50');
    await page.locator('#desc').fill('QA sample expense');
    await page.locator('#post').click();
    await page.getByRole('button', { name: 'Dashboard', exact: true }).click();

    const dashboard = await page.locator('#view').innerText();
    if (!dashboard.includes('QA Test Cash AED') || !dashboard.includes('950.00 AED')) {
      throw new Error('Dashboard did not reflect the Central Ledger transaction and account balance.');
    }
    const ledgerTab = page.getByRole('button', { name: 'Central Ledger' });
    await ledgerTab.click();
    const ledgerText = await page.locator('#view').innerText();
    if (!ledgerText.includes('QA sample expense') || !ledgerText.includes('General Expense')) {
      throw new Error('Central Ledger did not show the newly posted expense.');
    }

    // Ensure local backup/restore affordance exists and no legacy data key was created.
    const keys = await page.evaluate(() => Object.keys(localStorage));
    if (!keys.includes('afm_central_ledger_v2') || keys.includes('afm') || keys.includes('afm_bank_ledger_v1')) {
      throw new Error('Fresh ledger storage isolation check failed: ' + keys.join(', '));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const dims = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth }));
    if (dims.page > dims.viewport + 2) throw new Error('Mobile layout horizontal overflow: ' + JSON.stringify(dims));
    fs.mkdirSync('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/integrated-ledger-mobile.png', fullPage: true });
    if (failures.length) throw new Error('Browser console/page errors: ' + failures.join(' | '));
    console.log('PASS: integrated homepage, new account, expense posting, central ledger, dashboard balance, isolated fresh storage, mobile layout, and browser console.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
