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
