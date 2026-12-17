# Finance Manager — Offline Architecture

## Implemented in this feature branch
- PWA manifest linked and service worker registered.
- App shell, manifest, icon and local financial-core script are cached.
- Navigation uses network-first with cached-page fallback.
- Same-origin static assets use network-first caching with offline fallback.
- API, Google Apps Script and Google API requests are excluded from service-worker caching.
- Cache cleanup is limited to Finance Manager's own cache namespace.
- Shared Online / Offline indicator added.
- Existing LocalStorage ledger and financial calculations are unchanged.

## Offline behavior and limits
- Existing device-local ledger data remains available offline after the app shell has been cached.
- LocalStorage writes remain on this device; they are not automatically synchronized across devices.
- No remote-write queue or automatic cloud synchronization is implemented.
- API responses are never cached, so a stale server balance is not misrepresented as current.

## Manual release test checklist
1. Load Finance Manager online and verify the current local ledger.
2. Reload in airplane mode and confirm the app shell opens.
3. Verify existing ledger data remains visible and local edits persist after reload.
4. Restore internet and verify normal operation.
5. Use a disposable test profile for test entries; verify no duplicate/unexpected transactions.
6. Confirm no unrelated application caches are deleted.

Automated source check: service worker and inline script syntax passed. Browser/airplane-mode testing has not yet been performed.
