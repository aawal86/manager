const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  // Accept native dialogs consistently; migration may raise a confirmation and a completion alert.
  page.on('dialog', dialog => dialog.accept());
  page.on('console', message => {
    if (message.type() === 'error') failures.push(message.text());
  });

  try {
    await page.goto('http://127.0.0.1:4173/bank-ledger.html', { waitUntil: 'networkidle' });
    if (!(await page.getByRole('heading', { name: /Personal Bank Ledger/ }).count())) {
      throw new Error('Bank Ledger page did not render its heading.');
    }

    // Exercise the legacy migration preview with synthetic, non-personal test data.
    const fixture = {
      rate: 34,
      uae: [{ name: 'Test UAE account', amt: 576 }],
      bd: [
        { name: 'Test usable A', kind: 'ব্যবহারযোগ্য', amt: 1662.97 },
        { name: 'Test usable B', kind: 'ব্যবহারযোগ্য', amt: 100 },
        { name: 'Test usable C', kind: 'ব্যবহারযোগ্য', amt: 109.82 },
        { name: 'Test usable D', kind: 'ব্যবহারযোগ্য', amt: 100 },
        { name: 'Test held A', kind: 'হোল্ডকৃত', amt: 5140.81 },
        { name: 'Test held B', kind: 'হোল্ডকৃত', amt: 251.5 },
        { name: 'Test held C', kind: 'হোল্ডকৃত', amt: 5100 }
      ]
    };
    const fixturePath = path.join(os.tmpdir(), 'bank-ledger-legacy-fixture.json');
    fs.writeFileSync(fixturePath, JSON.stringify(fixture));

    await page.locator('#legacyFile').setInputFiles(fixturePath);
    await page.getByRole('heading', { name: 'Legacy Finance Manager Migration' }).waitFor();
    const preview = await page.locator('#modal').innerText();
    for (const expected of ['1,972.79', '10,492.31', '12,465.10']) {
      if (!preview.includes(expected)) throw new Error('Migration preview is missing expected balance: ' + expected);
    }

    await page.locator('#confirmLegacy').click();
    await page.locator('#modal').waitFor({ state: 'hidden' });

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('afm_bank_ledger_v1')));
    const usable = stored.accounts.filter(a => a.currency === 'BDT' && a.kind === 'usable')
      .reduce((sum, a) => sum + a.opening, 0);
    const held = stored.accounts.filter(a => a.currency === 'BDT' && a.kind === 'held')
      .reduce((sum, a) => sum + a.opening, 0);
    if (Math.abs(usable - 1972.79) > 0.001) throw new Error('Imported usable balance is incorrect: ' + usable);
    if (Math.abs(held - 10492.31) > 0.001) throw new Error('Imported held balance is incorrect: ' + held);
    if (stored.transactions.length !== 0) throw new Error('Opening-balance migration unexpectedly created historical transactions.');

    const overviewText = await page.locator('#app').innerText();
    if (!overviewText.includes('Bangladesh · Usable') || !overviewText.includes('Bangladesh · Held')) {
      throw new Error('Overview does not display separate Bangladesh usable and held balances.');
    }

    // Confirm the account table preserves the held/usable distinction.
    await page.locator('[data-view="accounts"]').click();
    const accountsText = await page.locator('#app').innerText();
    if (!accountsText.includes('usable') || !accountsText.includes('held')) {
      throw new Error('Accounts view does not show both account kinds.');
    }

    // Mobile viewport smoke check: no horizontal page overflow.
    await page.locator('[data-view="overview"]').click();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth
    }));
    if (dimensions.page > dimensions.viewport + 2) {
      throw new Error('Mobile layout has horizontal overflow: ' + JSON.stringify(dimensions));
    }

    fs.mkdirSync('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/bank-ledger-mobile.png', fullPage: true });

    if (failures.length) throw new Error('Browser console/page errors: ' + failures.join(' | '));
    console.log('PASS: page render, migration preview, held/usable split, opening-only migration, account view, mobile width, and browser console.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
