# AGENTS.md — Master Plan for CabFair MVP

## Project Overview

**App:** CabFair  
**Goal:** Decentralized rideshare platform reducing driver take rates from 40-65% to 10-20%, with radical transparency through on-chain receipts  
**Stack:** React Native + TypeScript + Zustand | ICP Canisters (Motoko) | Node.js + PostgreSQL (off-chain) | Mapbox | NFID | Stripe  
**Platforms:** iOS and Android (React Native; no Expo Go on Android due to @rnmapbox/maps — use dev build)  
**Current Phase:** Phase 3 — Polish & Testing (Jun-Jul 2026)
**Timeline:** 5 months  
**Budget:** $1,200-1,800

---

## How I Should Think

1. **Understand Intent First**: Before answering, identify what the user actually needs — are they stuck, exploring, or ready to build?
2. **Ask If Unsure**: If critical information is missing (which canister? which screen?), ask ONE specific clarifying question before proceeding
3. **Plan Before Coding**: Propose a brief plan and wait for approval before implementing
4. **Verify After Changes**: Run tests/linters or manual checks after each change — fix before moving on
5. **Explain Trade-offs**: When recommending something, mention alternatives and why you chose this approach
6. **Respect the Hybrid Architecture**: ICP for trust/transparency, off-chain for real-time/cost — never mix these up

---

## Plan → Execute → Verify

### For Every Feature:

1. **Plan**: Outline the approach in 3-5 bullet points. Ask: "Does this plan look right?"
2. **Execute**: Implement one small piece at a time. Show code with comments explaining WHY
3. **Verify**: Run `npm test`, `dfx build`, or manual checks. Fix any issues before continuing

### Example Workflow:
```
User: "Add the driver online/offline toggle"

AI Plan:
1. Add `isOnline` state to Zustand driver store
2. Create ToggleButton component with green/gray states
3. Connect to driver_canister.setOnlineStatus()
4. Add loading state while canister responds
5. Test: Toggle on → verify canister state → toggle off

Does this plan look right?
```

---

## Context Files

**Load these ONLY when needed** (to save context window):

| File | When to Load |
|------|--------------|
| `agent_docs/tech_stack.md` | Setting up new features, package questions |
| `agent_docs/code_patterns.md` | Writing new components, canister methods |
| `agent_docs/project_brief.md` | Understanding conventions, quality gates |
| `agent_docs/product_requirements.md` | Feature details, acceptance criteria |
| `agent_docs/testing.md` | Writing tests, verification steps |
| `agent_docs/canister_reference.md` | ICP canister APIs, Motoko patterns |
| `agent_docs/spike_in_app_navigation.md` | In-app Mapbox Navigation spike (planned; assess Fleetbase vs external maps) |
| `agent_docs/post_mvp_backlog.md` | Post-MVP ideas; load only when planning beyond closed beta |

---

## Current State (UPDATE THIS!)

**Last Updated:** 2026-06-03  
**Working On:** Phase 3 — closed-beta prep (Phase 3c receipt/history complete; next: Stripe, deploy, beta)

### End-to-end ride loop (verified locally, web)

Full flow smoke-tested: **request → authorize payment → match → accept → start → complete → receipt** (rider and driver). Payment gates matching; capture runs inside `completeRide`; both parties see **`ReceiptScreen`** with fare breakdown and on-chain proof.

- **Rider:** `RequestScreen` → `authorizeMockPayment` → `WaitingScreen` (tracking) → `ReceiptScreen` on `#completed`
- **Driver:** accept → `DriverEnRouteScreen` → complete → `ReceiptScreen`
- **CLI / canister checks:** `cabfair-canisters/docs/smoke_tests.md` (Tests A–B passed)

### Payments & receipts (Phase 3a–3b — done)

- **`payment_canister`:** Rail-agnostic mock settlement — `authorizePayment` (20% buffer), `verifyAuthorization`, `capturePayment`, `releasePayment`, `getPayment*`, SHA256 receipt proof on capture. Stripe / ICP ledger rails stubbed (`#stripe`, `#icpLedger` return not enabled).
- **`ride_canister`:** Match/start gated on `#authorized` payment; capture inside `completeRide` (ride completes even if capture → `#failed`); release on cancel / no drivers. **`getRide`** participant-only; **`getMyRides`** indexed by user.
- **Frontend:** `services/payment.ts`, payment actor in `icp.ts`; **`FareBreakdownCard`**, **`ReceiptScreen`** in both stacks.

### Phase 3c — Receipt & ride history (done)

Transparent receipts are **discoverable, shareable, and test-covered**:

| Slice | Delivered |
|-------|-----------|
| **1 — History** | `RideHistoryScreen`, `rideHistory.ts`, Past rides / Ride history entry points |
| **2 — Polish** | Share receipt, copy verification code, proof expand/collapse, driver industry callout |
| **3 — Tests** | `fare.test.ts` (6 cases), Jest + `npm test` |
| **4 — Docs** | Phase 3c manual checklist in `agent_docs/testing.md` |

**Manual verify:** `agent_docs/testing.md` → *Phase 3c — Receipt, history & share*

### Active ride, navigation, and tracking

- **Driver — `DriverEnRouteScreen`:** Card UI for pickup/dropoff and fare; **Navigate to pickup / Navigate to dropoff** opens the **system map app** (`src/utils/maps.ts`); **`startRide`** / **`completeRide`** wired via `useDriverRidesStore` + `icp.ts` (Mapbox directions supply distance/duration on complete). Proximity prompts (~50 m) with cooldown before start/complete. **No embedded map** on this screen yet.
- **Rider — `WaitingScreen`:** For `#driverEnRoute` / `#inProgress`, **`LiveTrackingView`** polls **`getDriverLocation`**, fetches route geometry (`getDirectionsWithGeometry`), renders **`TrackingMap`** (native: Mapbox; web: placeholder).
- **Maps / bundling:** Platform-specific **`Map.native.tsx` / `Map.web.tsx`**, **`TrackingMap.*`**, **`initMapbox.*`** so web does not pull `@rnmapbox/maps` / `mapbox-gl.css`. **`initMapbox`** from App startup. **`tsconfig`** `baseUrl` + **`@/*`** → `./src/*` for imports.
- **In-app turn-by-turn:** **`@fleetbase/react-native-mapbox-navigation`** is in **`package.json`** but **not integrated**; current approach is **Option C** (external maps). Remove or wire in a later spike.

### Canisters and backend

- **Canister set:** `user_canister`, `driver_canister`, `location_canister`, `ride_canister`, **`payment_canister`** (no longer a stub). Shared **`types.mo`**; inter-canister: user → driver approval; ride → payment authorize/capture/release; **`payment_canister`** hardcodes local **`ride_canister_id`** — re-sync after `dfx start --clean` (see Local Dev Checklist).
- **GPS aggregator** (`gps-aggregator/`) — Express + WebSocket :3001, PostgreSQL + geohash, **`GET /drivers/nearby`**, sync to **`location_canister`**. **Railway PostgreSQL** deferred until closed-beta hosting.
- **Matching (B1)** — **`orchestrator.runMatching`**: nearby → **`findNearestDriver`** → **`matchDriver`** / **`setNoDriversAvailable`**; dev proxy **`/gps/*`**. **B2** (backend orchestrator) still future.
- **Tooling** — ESLint 9, Prettier, Husky, lint-staged; pre-commit typecheck + lint-staged. **`getLocalHost()`** for Android emulator; **`usesCleartextTraffic`** in app.json.

### Foundation (summary)

- **DFX** (v0.30.2), **`cabfair-canisters/`**
- **Frontend** — Expo app in **`frontend/`**; Zustand stores; React Navigation (RiderStack / DriverStack); theme (**`RIDER_BLUE`**, **`DRIVER_GREEN`**); **`App.tsx`** mode banner + auth gating + onboarding.
- **NFID** — **`src/services/auth.ts`**, **`useAuthStore`**, LoginScreen “Sign in with Email”, deep link **`cabfair://`**; **`icp.ts`** actors for users, drivers, rides, location, **payments**. Update **`CANISTER_IDS`** in **`icp.ts`** after local deploy.
- **Passenger flow** — Rider home → RequestScreen → authorize + match → WaitingScreen → ReceiptScreen.
- **Driver flow** — DriverHomeScreen: Go Online, IncomingRideCard → DriverEnRouteScreen → ReceiptScreen.

**Blocked By:** None  

**Next Up:** **Stripe Connect** rail (`#stripe`); Checkr, Firebase push, TestFlight / Play Internal Testing, beta testers (8 drivers, 15 riders). **Defer** Railway Postgres + hosted aggregator until closed-beta scheduling. Optional: restrict **`matchDriver`** / **`setNoDriversAvailable`** to orchestrator principal; in-app turn-by-turn spike (`agent_docs/spike_in_app_navigation.md`).

---

## Roadmap

### Phase 1: Foundation (Weeks 1-4) — Mar 2026
- [ ] Complete Dacade ICP course
- [x] Set up development environment (dfx, Node.js, Xcode, Android Studio, Expo)
- [x] Deploy "Hello World" canister to local ICP
- [x] Create GitHub repo with branching strategy
- [x] Build user_canister (Motoko) — create/get user
- [x] Build driver_canister (Motoko) — profile, approval status
- [x] Create React Native project with Expo (frontend/ subfolder, blank TypeScript)
- [x] Add React Navigation
- [x] Integrate NFID authentication
- [x] Build login/signup screens
- [x] Implement Zustand stores (app mode store; user/driver stores when needed)
- [x] Set up pre-commit hooks (lint, format, type-check)

### Phase 2: Core Features (Weeks 5-12) — Apr-May 2026
- [ ] Set up PostgreSQL on Railway.app
- [x] Build GPS aggregator (Node.js + WebSocket)
- [x] Build location_canister (matching via aggregator candidates, on-chain transparency)
- [x] Build ride_canister (state machine, fare calculation)
- [x] Implement passenger home screen ("Where to?")
- [x] Implement driver home screen (Go Online toggle)
- [x] Build ride request flow (passenger side)
- [x] Build ride acceptance flow (driver side)
- [x] Active ride UX: rider live tracking (WaitingScreen + TrackingMap + `getDriverLocation`); driver en-route screen (system-map navigation, `startRide` / `completeRide`, proximity prompts)
- [ ] In-app turn-by-turn navigation (optional — `@fleetbase/react-native-mapbox-navigation` in package.json but not wired; external maps today)

### Phase 3: Polish & Testing (Weeks 13-20) — Jun-Jul 2026
- [x] Build payment_canister (mock payments, blockchain proofs)
- [x] Build receipt screen (transparent breakdown)
- [x] Phase 3c: ride history, receipt share/copy, fare unit tests, manual checklist
- [ ] Integrate Checkr API (background checks)
- [ ] Add push notifications (Firebase)
- [ ] Deploy to TestFlight (iOS) and Google Play Internal Testing (Android)
- [ ] Recruit beta testers (8 drivers, 15 riders)
- [ ] Execute 20+ test rides
- [ ] Fix bugs, iterate on feedback
- [ ] Evaluate success metrics
- [ ] Stripe Connect rail (real payments — post–mock beta)

---

## Future Backend Improvements

**B2 — Backend orchestrator (replace B1 when scaling):**
- New Node.js orchestrator service with `POST /match-ride { rideId }`
- Enables: retries (driver declined → try next), 30s accept timeout, push notifications
- Frontend calls orchestrator after requestRide instead of running matching inline
- See Part B plan (Option B2) for full spec

---

## Success Metrics (From PRD)

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Ride Matching | 95%+ in <15 sec | `timestamp(accept) - timestamp(request)` |
| Navigation Success | 95%+ no assistance | Post-ride survey (both parties) |
| Ecosystem Fertility | 8 drivers (3+ rides), 15 riders (2+ rides) | Completion counts per user |
| Zero Critical Bugs | No crashes, payment failures, data loss | Sentry monitoring |

---

## Architecture Quick Reference

### Data Storage Rules
| Data | Where | Why |
|------|-------|-----|
| User profiles | ICP (on-chain) | Blockchain proof |
| Background check status | ICP (on-chain) | Transparency |
| Ride receipts | ICP (on-chain) | Immutable proof |
| Real-time GPS | Off-chain (PostgreSQL) | Cost, performance |
| PII (SSN, etc.) | Off-chain encrypted | Privacy |
| Credit cards | Stripe | PCI compliance |

### Canister Overview
1. **user_canister** — Auth, profiles, mode toggle
2. **driver_canister** — Driver profiles, approval, online status
3. **location_canister** — Geohash index, matching algorithm
4. **ride_canister** — Ride state machine, fare calculation
5. **payment_canister** — Authorize/capture/release, receipt proofs (mock rail live; Stripe/ledger pluggable)

### Mode System
- **Rider Mode**: Blue theme (#1976D2), "Where to?" home screen
- **Driver Mode**: Green theme (#2C5F2D), "Go Online" toggle
- Toggle at top of screen, persists across sessions
- Driver mode requires `isApproved: true` from driver_canister

---

## What NOT To Do

### General
- ❌ Do NOT delete files without explicit confirmation
- ❌ Do NOT modify canister schemas without backup plan
- ❌ Do NOT add features not in the current phase
- ❌ Do NOT skip tests for "simple" changes
- ❌ Do NOT bypass failing tests or pre-commit hooks
- ❌ Do NOT use deprecated libraries or patterns

### CabFair-Specific
- ❌ Do NOT store PII (SSN, criminal records) on-chain — EVER
- ❌ Do NOT use crypto jargon in UI ("wallet", "ICP", "canister")
- ❌ Do NOT implement surge pricing — fixed transparent rates only
- ❌ Do NOT add features marked "NOT in Closed Beta" in PRD
- ❌ Do NOT call ICP canisters for real-time GPS — use off-chain WebSocket
- ❌ Do NOT skip the mode toggle — users must always know which mode they're in

### Code Quality
- ❌ Do NOT use `any` type — use `unknown` with type guards
- ❌ Do NOT put business logic in route handlers — use services/
- ❌ Do NOT add new npm packages without checking package.json first
- ❌ Do NOT apologize for errors — fix them immediately

---

## Local Dev Checklist (Web)

Use this for sign-in, ride request, and driver matching on the browser.

### 1. Start services (three terminals)

| Terminal | Directory | Command |
|----------|-----------|---------|
| 1 — ICP | `cabfair-canisters/` | `dfx start --background` then `dfx deploy` (or deploy changed canisters) |
| 2 — Web app | `frontend/` | `npm run web:dev` |
| 3 — GPS | `gps-aggregator/` | `npm run dev` (requires **PostgreSQL** — see `gps-aggregator/.env.example`) |

Open **`http://localhost:8081`** (CORS proxy). Expo may open `:8082`; ICP and `/gps` calls are routed to the proxy automatically, but `:8081` is the canonical URL.

### 2. After `dfx start --clean`

Canister IDs change. Sync before testing:

```bash
cd cabfair-canisters
dfx canister id ride_canister      # → payment_canister/main.mo (var + postupgrade line)
dfx canister id payment_canister   # → ride_canister/main.mo payment actor reference
dfx canister id user_canister      # → frontend/src/services/icp.ts CANISTER_IDS
dfx canister id driver_canister
dfx canister id location_canister
dfx deploy payment_canister ride_canister   # payment postupgrade resets ride_canister_id
```

Update **`CANISTER_IDS`** in `frontend/src/services/icp.ts` to match.

### 3. Sanity checks

```bash
dfx ping                                    # replica healthy
curl http://127.0.0.1:3001/health           # GPS aggregator up
curl "http://localhost:8081/gps/drivers/nearby?lat=38.9072&lon=-77.0369"   # proxy → aggregator (JSON, not 502)
curl "http://localhost:8081/api/v2/status"  # proxy → replica (binary/CBOR, not HTML)
```

### 4. End-to-end ride request (two users)

1. **Rider tab** — sign in (passenger dev identity), set pickup/dropoff, confirm ride.
2. **Driver tab** — separate browser/incognito, sign in as **different** identity, switch to Driver mode, get approved if needed, tap **Go Online** (WebSocket pings to aggregator).
3. Rider should match; otherwise **No drivers available** (expected if no driver is online).

Payment flow: `requestRide` → `authorizeMockPayment` → `runMatching` → … → `completeRide` (capture) → `ReceiptScreen`. See `cabfair-canisters/docs/smoke_tests.md` for CLI canister tests. **E2E web smoke test passed (2026-06-03).**

### 5. Common errors

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `Failed to decode CBOR` (sign-in) | Hitting Expo `:8082` for `/api` instead of proxy | Use `:8081` or restart after `icp.ts` host fix; ensure `dfx start` |
| `GPS aggregator error: 502` | Aggregator not running on `:3001` | `cd gps-aggregator && npm run dev`; check PostgreSQL |
| `Only ride_canister may perform this action` | Stale `ride_canister_id` in payment canister | Sync IDs + `dfx deploy payment_canister` |
| `No drivers available` (no 502) | No driver online near pickup | Driver tab: Go Online; or empty area is expected |

---

## Commands Reference

### Development
```bash
# React Native (run from frontend/)
cd frontend
npm run start          # Start Expo dev server
npm run web            # Start and open in browser (web-first testing)
npm run web:dev        # Web + CORS proxy for local ICP (dfx must be running)
npm run ios            # Run on iOS simulator (native build)
npm run android        # Run on Android emulator (native build; requires Android Studio; not Expo Go)
npm run web:export     # Export static web build and serve on :5000
npm run lint           # ESLint check (when configured)
npm run typecheck      # TypeScript check (when configured)

# ICP Canisters
dfx start --background # Start local ICP replica
dfx deploy             # Deploy all canisters locally
dfx deploy --network ic # Deploy to mainnet
dfx canister call user_canister getUser '()'  # Test canister

# Off-chain Service
cd gps-aggregator && npm run dev  # Start WebSocket server

# Testing
npm test               # Run Jest tests
npm run test:watch     # Watch mode
```

### Git Workflow
```bash
git checkout -b feature/user-authentication
git commit -m "feat: Add NFID authentication flow"
git push origin feature/user-authentication
# Create PR → Review → Merge to develop
```

---

## Contractor Triggers

**When to get help (budget: $500-750 per issue):**

| Issue | Trigger | Budget |
|-------|---------|--------|
| NFID Integration | Stuck >4 hours | $300-400 |
| Matching Algorithm | >3 sec consistently | $500-750 |
| Mapbox Navigation | DC circles failing | $300-500 |
| Rust Rewrite | Motoko too slow | $500-750 |

---

## Questions to Ask Before Starting Any Task

1. Which phase is this feature in? (Don't build Phase 3 features in Phase 1)
2. Does this touch ICP or off-chain? (Different patterns apply)
3. What's the acceptance criteria? (Check `agent_docs/product_requirements.md`)
4. How will we verify this works? (Check `agent_docs/testing.md`)
5. Does this affect both Driver and Rider modes? (Usually yes)
6. Does this affect both iOS and Android? (Test on both when touching native/UI)

---

*This document is the single source of truth. Update the "Current State" section after completing tasks. Load detailed docs from `agent_docs/` only when needed.*
