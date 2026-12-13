# Unified Financial Engine — staged migration plan

## Goal
One logical entry creates one central transaction with balanced postings. Every tab, dashboard, ledger, statement and report becomes a view of that transaction source.

## Current legacy stores
- Finance Manager: `localStorage["afm"]`; account balances are calculated from several category arrays in `flowList()`.
- Bank Ledger: `localStorage["afm_bank_ledger_v1"]`; separate accounts and transactions.
- The old Finance Manager stores only country-level account selectors (`UAE ব্যাংক` / `BD ব্যাংক`) for many forms, not a stable named bank-account ID.
- Credit card payments currently reduce a country aggregate; they do not post against a specific named bank account.
- Transfers currently use country-level from/to selectors.
- The Bank Ledger must not be merged automatically: it may contain overlapping opening balances or transactions.

## Core model
- Accounts have stable IDs, currency, account type, normal side, and optional fund class (`usable` / `held`).
- A transaction contains two or more postings. Debits and credits must balance independently per currency.
- Account balances derive from opening balance plus posted journal lines.
- Transaction IDs are unique; edits should be represented by a controlled replacement/reversal workflow, not duplicated inserts.
- Void is an audit-preserving status; it never deletes a transaction.
- FX transfers use explicit source/destination amounts and balanced currency-specific clearing postings.
- Held and usable funds are separate accounts. A transfer from held to usable requires an explicit reclassification transaction.

## Migration stages
1. Snapshot both existing localStorage stores; calculate fingerprints and record counts.
2. Build account mapping from actual named bank accounts. Preserve held/usable split.
3. Preview legacy category flows and separate Bank Ledger entries; flag possible duplicates and unmapped transactions.
4. Reconcile opening balances + historical movements against each old tab and bank statement.
5. Import only approved, uniquely identified transactions; never auto-import on fingerprint alone.
6. Switch each UI form to create central transactions; all tabs read the central ledger.
7. Run regression tests and compare old/new balances for every account and report.
8. Enable central engine only after zero unexplained variance; retain rollback snapshots.

## Safety gates
- No live data is read from or written by GitHub. Financial records remain in the user's browser storage.
- No automatic migration is run by this code.
- No legacy store is deleted or overwritten.
- Do not activate the new engine while any account mapping, duplicate, or reconciliation exception remains.
- No deployment/merge before user review and explicit approval.

## Initial implementation
`financial-core.js` provides dependency-free ledger primitives and a read-only migration preview. It is not yet connected to the live Finance Manager UI. This is intentional: connecting before mapping named bank accounts would risk misposting transactions and corrupting balances.


## Browser UI delivered (feature branch)
- `unified.html` is a separate local-only unified ledger interface, linked from the existing Finance Manager header.
- It uses `financial-core.js` for balanced postings, per-currency balance calculation, duplicate transaction protection, and audit-preserving voids.
- Supported new entries: income, expense (daily/family/mosque/other categories), same-currency transfer, cross-currency transfer with separate AED/BDT clearing accounts, credit-card purchase/payment, loan given/received, and investment/asset purchase.
- Accounts are individual and currency-specific. Held Bangladesh accounts are excluded from normal payment/source selectors and remain separate from usable funds.
- Finance Manager JSON import creates opening-balance snapshots from its named `uae` and `bd` account records. All legacy arrays are retained locally as read-only archive; they are not re-posted as journal transactions, preventing duplicate balance effects.
- Bank Ledger backup is retained as an audit reference. Its consolidated opening snapshot is deliberately not added again because it derives from the Finance Manager balances; only the Finance Manager account balances seed the new ledger.
- Both imported backup files and all subsequent user-entered financial data remain in browser localStorage only. No private financial data is committed to this repository.
- Export creates a local JSON backup. The user must import both source JSON files in the browser on first use.

## Current scope and remaining validation
- The unified UI is an isolated new entry point; the legacy tabs are not yet converted into views of the new ledger. The feature branch does not alter legacy calculations or migrate localStorage automatically.
- Historical records are preserved for reference but not converted into balanced journal entries because legacy expense/payment records do not consistently identify the exact named source account. New transactions use the unified ledger.
- Credit-card and loan liability accounts should be created in Accounts before recording those transactions if they are not present in the source backup.
- Reconcile imported opening balances against current bank statements before relying on them as a live balance. Cross-currency clearing accounts expose the two currency legs separately; any exchange fee or bonus must be entered explicitly as its own transaction.
- No merge or deployment has been performed.


## Additional unified entry workflows
- Income now captures a source category (salary, business/profit, tips, gift, other).
- Expense entry has dedicated module categories for daily, family, mosque, CFA contribution, payroll/salary, zakat, investment fees and other expenses.
- Split purchase creates a dedicated expense posting and installment liability; installment payments debit that liability and credit the selected bank/cash account.
- Held-to-usable movement is available only as a separately named, explicit reclassification transaction; held accounts are not selectable as ordinary payment sources.
- Cash wallets and other asset accounts can be created in Accounts; investment and loan accounts are created from their respective transaction workflows.
- Inline browser JavaScript syntax is checked by `tests/unified-html-syntax.test.cjs` in CI in addition to the ledger unit tests.
