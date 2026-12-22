# Royal Oriental Handoff

## Admin
- Route /admin. Demo PIN 8888 opens the visual ledger gate.
- Gate is a client-side demo. Production authentication requires a backend.
- Modules include overview, order board, reservations, floor plan, menu and ledger.
- State key rok_admin_state_v5; session key rok_admin_unlocked.
- BroadcastChannel rok_admin_sync_v1 and storage events synchronize same-origin tabs.
- Reset Data Demo restores seeded data.

## Integration
- src/lib/adminApi.ts is the backend adapter swap point.
- NEXT_PUBLIC_USE_LIVE_API=true currently requires implementing the admin adapter.
- Public reservation adapter is src/lib/api.ts.
- Missing steamer, indoor and VIP photography requires real assets.
- Public runtime remains legacy JavaScript bridged through KopitiamContext.

## Verification
- Typecheck and production build run locally.
- Admin gate and tab navigation smoke-tested in Edge.
- Full cross-tab booking and print verification remain pending.
- CSS is scoped under .rok-admin.
- Edge cross-tab smoke test passed for slot 20:30: admin change appeared disabled on the public page. Full booking, price editing, and print flows remain unverified.

