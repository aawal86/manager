# Offline readiness — Finance Manager

## Implemented on this feature branch
- PWA manifest is now linked from the document head.
- Service worker registration is enabled.
- App shell and the local financial-core script are cached.
- Navigation requests use network-first with a cached-page fallback.
- Same-origin static assets are cached at runtime.
- API / Google endpoints are excluded from caching to avoid stale financial information.
- Cache cleanup is scoped to this app's own cache namespace.
- A small Online / Offline indicator is included.

## Offline behavior and limits
- The app's existing LocalStorage ledger remains device-local and should continue to work offline after the app shell has been cached.
- Live external services and cloud synchronization require internet access.
- No financial/API responses are cached, and this branch does not yet add remote-write queueing or cross-device sync.

## Test checklist before merge
1. Load the app while online and create a clearly labelled test entry only if using a disposable test profile.
2. Reload in airplane mode and confirm the app shell opens.
3. Verify existing local ledger data remains visible and can be edited offline.
4. Restore internet and confirm no duplicate or unexpected entries were created.
5. Confirm no other app caches are deleted.
