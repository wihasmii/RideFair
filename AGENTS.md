# AGENTS.md — Master Plan for CabFair MVP

## Project Overview

**App:** CabFair  
**Goal:** Decentralized rideshare platform reducing driver take rates from 40-65% to 10-20%, with radical transparency through on-chain receipts  
**Stack:** React Native + TypeScript + Zustand | ICP Canisters (Motoko) | Node.js + PostgreSQL (off-chain) | Mapbox | NFID | Stripe  
**Platforms:** iOS and Android (React Native; no Expo Go on Android due to @rnmapbox/maps — use dev build)  
**Current Phase:** Phase 2 — Core Features (Apr-May 2026)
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

---

## Current State (UPDATE THIS!)

**Last Updated:** 2026-02-04
**Working On:** Phase 2 - Core Features
**Recently Completed:**
- Set up DFX (v0.30.2)
- Created canister project structure (`cabfair-canisters/`)
- Built and deployed `user_canister` with createUser, getUser, toggleDriverMode
- Built and deployed `driver_canister` with createDriverProfile, setOnlineStatus, updateBackgroundCheck
- Shared types in `types.mo` (UserRole, Vehicle, BackgroundCheckStatus, DriverProfile)
- Inter-canister call: user_canister → driver_canister for approval check
- Created React Native app with Expo (blank TypeScript) in `frontend/`
- Set up frontend folder structure: `src/screens/{rider,driver,shared}`, `src/components/common`, `src/store`, `src/services`, `src/types`, `src/theme`
- Added shared types (`src/types/index.ts`): AppMode, User, Ride, Location, FareBreakdown, etc.
- Implemented Zustand app-mode store (`src/store/useAppModeStore.ts`) with persist (AsyncStorage), Rider/Driver toggle
- Added theme colors (`src/theme/colors.ts`): RIDER_BLUE, DRIVER_GREEN
- Wired App.tsx: SafeAreaProvider, mode banner, CabFair title, mode toggle button (persists across reloads)
- Web dev working: react-dom, react-native-web, @expo/metro-runtime, react-native-safe-area-context; Zustand 3.x for web compatibility; Babel plugin to replace `import.meta.env` in deps; babel-preset-expo installed
- Added React Navigation: @react-navigation/native, native-stack, react-native-screens, react-native-gesture-handler; AppNavigator switches RiderStack/DriverStack by mode; RiderHomeScreen ("Where to?") and DriverHomeScreen ("Go Online") placeholders; gesture-handler in index.ts
- **NFID Authentication integrated:**
  - Installed @dfinity/identity, @dfinity/agent, @dfinity/principal, expo-web-browser, expo-linking, expo-secure-store
  - Configured deep linking (cabfair:// scheme) in app.json
  - Created auth service (`src/services/auth.ts`) with browser-based NFID flow: generates Ed25519 session key stored in SecureStore, opens NFID in system browser, receives DelegationChain via deep link, creates DelegationIdentity for authenticated canister calls
  - Updated useAuthStore with async login/logout, session initialization, principal storage
  - Simplified LoginScreen to single "Sign in with Email" button (no crypto jargon per CLAUDE.md)
  - Removed SignupScreen (NFID handles account creation)
  - App.tsx initializes auth on startup, shows loading state while checking existing session
- **Auth connected to user_canister:**
  - Created ICP service layer (`src/services/icp.ts`) with HttpAgent, Actor creation, typed methods for fetchUser, createUser, updateUser, toggleDriverMode
  - IDL definitions matching Motoko types (UserRole variant, User record, Result type)
  - Updated useAuthStore: after login, fetches user from canister; if not found, sets `needsOnboarding: true`
  - Created OnboardingScreen (`src/screens/shared/OnboardingScreen.tsx`) to collect name, email, phone
  - App.tsx shows OnboardingScreen for authenticated users without a profile
  - **Note:** Update `CANISTER_IDS.user_canister` in `src/services/icp.ts` after deploying canisters locally
- Pre-commit hooks: ESLint v9 (flat config), Prettier, Husky, lint-staged; scripts: lint, lint:fix, format, typecheck; pre-commit runs typecheck + lint-staged (ESLint auto-fix + Prettier on staged files); git hooks configured at `.husky/pre-commit`
- **End-to-end flow tested:** Fixed loading guard race condition in App.tsx (isLoading alone, not isLoading && !isAuthenticated); batched state updates in initialize() to prevent home screen flash; verified dfx replica + canister connectivity
- **GPS aggregator built** (`gps-aggregator/`):
  - Node.js + Express + WebSocket server on port 3001
  - PostgreSQL storage with geohash spatial indexing (ngeohash, precision 6)
  - WebSocket protocol: drivers send location pings every ~10s, auto-offline on disconnect
  - REST endpoint `GET /drivers/nearby?lat=&lon=` for finding available drivers
  - 30s stale TTL with periodic cleanup
  - Ready for Railway.app deployment
- **location_canister built** (`cabfair-canisters/src/location_canister/`):
  - Stores driver location snapshots synced from GPS aggregator (on-chain transparency)
  - Accepts pre-computed geohash from aggregator (no redundant on-chain geohash logic)
  - `findNearestDriver(request, candidateDriverIds)` — aggregator passes pre-filtered candidate list, canister verifies availability/staleness and sorts by haversine distance
  - `updateDriverLocation`, `removeDriver`, `getDriverLocation`, `getAvailableDriverCount`, `status`
  - Added shared types to `types.mo`: Geohash, DriverLocation
  - 60s stale threshold (accounts for aggregator→canister sync latency)
  - All canisters (user, driver, location) compile cleanly
- **ride_canister built** (`cabfair-canisters/src/ride_canister/`):
  - Full ride state machine: `#requested` → `#matched` → `#driverEnRoute` → `#inProgress` → `#completed` (+ `#cancelled`, `#noDriversAvailable`)
  - Fare calculation from Mapbox road distance/duration (not straight-line): base $3 + $2.50/mi + $0.30/min, with 8% tax, $1 insurance, 10% platform fee
  - `requestRide` (passenger), `matchDriver`/`setNoDriversAvailable` (orchestrator), `acceptRide`/`startRide`/`completeRide` (assigned driver), `cancelRide` (either party)
  - `getRide`, `getMyRides` query methods
  - Record updates use Motoko `with` syntax for cleaner state transitions
  - Caller validation: driver-only methods verify `msg.caller == ride.driverId`
  - Added shared types to `types.mo`: RideState, Ride
  - TODO: Restrict `getRide` to ride participants only; add `UserId → [rideId]` secondary index for `getMyRides` efficiency
  - All canisters (user, driver, location, ride) compile cleanly
- **Passenger home screen Phase B:** Mapbox service (geocoding + directions); useRideStore; fare calculation (matches ride_canister); DestinationSearch with autocomplete; FareEstimateCard; RequestScreen (confirmation); full flow: search destination → fare estimate → Request Ride → Confirm. Requires EXPO_PUBLIC_MAPBOX_TOKEN in .env
- **Driver home screen:** driver_canister added to ICP service (`src/services/icp.ts`): fetchDriverProfile, setDriverOnlineStatus; useDriverStore (`src/store/useDriverStore.ts`) with fetchDriverProfile, setOnlineStatus, reset; DriverHomeScreen (`src/screens/driver/DriverHomeScreen.tsx`) with map placeholder, location fetch, Go Online toggle, approval states (no profile → Apply to Drive; pending → Pending Approval; rejected → Not Approved; approved → Switch); Map component (`src/components/common/Map.tsx`) optional accentColor prop for driver green dot; useAuthStore resets useDriverStore on logout
- **C1 — Driver GPS to aggregator:** Created `src/services/gpsAggregator.ts` WebSocket client; when driver is online, connects to `ws://127.0.0.1:3001` (iOS) or `ws://10.0.2.2:3001` (Android emulator) via `getLocalHost()`, or `EXPO_PUBLIC_GPS_AGGREGATOR_WS_URL`; sends `{ type: "location", driverId, lat, lon }` every ~10s via `getCurrentPosition`; on offline sends `{ type: "offline", driverId }` and disconnects; wired into DriverHomeScreen via useEffect when `driverProfile.isOnline` and `principal` are set
- **C2 — Aggregator syncs to location_canister:** GPS aggregator syncs driver locations to ICP every 15s; calls `removeDriver` on offline/disconnect. **Security:** (1) Only aggregator principal can call updateDriverLocation/removeDriver; (2) driverId validated via driver_canister.getDriverProfile (must be approved); (3) geohash format validated (base32, 5–12 chars); (4) rate limit 5s per driver. New `gps-aggregator/src/locationCanister.ts` with Ed25519 identity; `setAggregatorPrincipal` one-time setup; env: `LOCATION_CANISTER_ID`, `ICP_REPLICA_URL`, `AGGREGATOR_IDENTITY_PATH`
- **B1 — Frontend-driven matching orchestrator:** After requestRide, frontend calls `orchestrator.runMatching(rideId, pickup)`: GET gps-aggregator/drivers/nearby → location_canister.findNearestDriver → ride_canister.matchDriver (or setNoDriversAvailable). New `src/services/orchestrator.ts`; location_canister + matchDriver/setNoDriversAvailable in ICP service; dev proxy forwards /gps/* to aggregator. **Future (B2):** Backend orchestrator for retries, 30s driver timeout, push-based notification — see agent_docs for migration notes.
- **D — Ride acceptance flow (driver):** D1: acceptRide in ICP service; D2: useDriverRidesStore polls getMyRides every 2.5s when online, filters #matched for this driver; D3: IncomingRideCard (pickup, dropoff, fare, Accept/Decline); D4: DriverStack has DriverEnRouteScreen, navigate on accept; DriverHomeScreen shows IncomingRideCard overlay when incoming ride; DriverEnRouteScreen placeholder for active ride (Phase 2: navigation + completion)
- **Android support:** `getLocalHost()` utility for emulator (10.0.2.2); `usesCleartextTraffic` in app.json; Android Studio setup in tech_stack.md

**Blocked By:** None
**Next Up:** Phase 2 polish — navigation to pickup/dropoff, ride completion, live tracking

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
- [ ] Integrate Mapbox Navigation SDK
- [x] Build ride request flow (passenger side)
- [x] Build ride acceptance flow (driver side)
- [ ] Implement live tracking (both sides)
- [ ] Build navigation screens (pickup → dropoff)

### Phase 3: Polish & Testing (Weeks 13-20) — Jun-Jul 2026
- [ ] Build payment_canister (mock payments, blockchain proofs)
- [ ] Build receipt screen (transparent breakdown)
- [ ] Integrate Checkr API (background checks)
- [ ] Add push notifications (Firebase)
- [ ] Deploy to TestFlight (iOS) and Google Play Internal Testing (Android)
- [ ] Recruit beta testers (8 drivers, 15 riders)
- [ ] Execute 20+ test rides
- [ ] Fix bugs, iterate on feedback
- [ ] Evaluate success metrics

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
5. **payment_canister** — Settlement, blockchain proofs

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
