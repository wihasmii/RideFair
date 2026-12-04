# AGENTS.md — Master Plan for RideFair (Portfolio Edition)

## Project Overview

**App:** RideFair  
**Goal:** Portfolio-grade full-stack project demonstrating transparent rideshare economics, hybrid on-chain/off-chain architecture, and production-shaped engineering (state machines, payments, mobile UX)  
**Why portfolio (not live beta):** Regulatory and TNC licensing constraints make a real closed beta impractical. The codebase is a **technical MVP** — runnable locally, documented, and interview-ready — not a live transportation network.  
**Stack:** React Native + TypeScript + Zustand | ICP Canisters (Motoko) | Node.js + PostgreSQL (off-chain) | Mapbox | NFID | Stripe (stubbed)  
**Platforms:** iOS and Android (React Native; no Expo Go on Android due to @rnmapbox/maps — use dev build); **web is the primary demo path** (`npm run demo` from the repo root)  
**Current Phase:** Portfolio polish — documentation, demo narrative, resume packaging  
**Primary audience:** Future employers (full-stack, mobile, or backend/systems roles)

---

## How I Should Think

1. **Portfolio first**: Every change should improve clarity, demo-ability, or interview story — not chase live-ops features (Checkr, TestFlight cohort, Stripe Connect production).
2. **Understand Intent First**: Is the user polishing docs, fixing demo friction, adding resume material, or exploring a technical idea?
3. **Ask If Unsure**: If critical information is missing (which doc? which screen? which role target?), ask ONE specific clarifying question before proceeding.
4. **Plan Before Coding**: Propose a brief plan and wait for approval before implementing.
5. **Verify After Changes**: Run `npm test`, `npm run lint`, `npm run typecheck`; confirm the local demo still works when relevant.
6. **Explain Trade-offs**: Architecture decisions (hybrid storage, authorize/capture, B1 matching) are the product — document and defend them.
7. **Respect the Hybrid Architecture**: ICP for trust/transparency, off-chain for real-time/cost — never mix these up.
8. **Be honest about scope**: Mock payments, local canisters, manual driver approval — say so clearly in UI and docs.

---

## Portfolio Success Criteria

RideFair is **portfolio-ready** when:

| Criterion | Target |
|-----------|--------|
| **Runnable demo** | Reviewer can follow README and complete one ride locally in &lt;30 min |
| **Architecture story** | 3-minute whiteboard explanation of hybrid storage + ride/payment flow |
| **Engineering depth** | 3+ documented decisions with trade-offs (see `docs/DECISIONS.md` when added) |
| **Correctness signal** | Fare unit tests green; smoke tests documented |
| **Presentation** | README + screenshots/GIF + resume-ready project blurb |
| **Honest scope** | Clear boundary between built vs deferred (no implied live TNC) |

*PRD closed-beta metrics (20 rides, matching %, etc.) are historical — see `agent_docs/product_requirements.md`. They are not the active success bar.*

---

## Plan → Execute → Verify

### For Every Portfolio Task:

1. **Plan**: Outline the approach in 3–5 bullets. Ask: "Does this plan look right?"
2. **Execute**: Small, focused changes — one doc section, one demo fix, or one test at a time.
3. **Verify**: Tests/lint/typecheck pass; demo steps still work when relevant; no crypto jargon in UI.

### Example Workflow:
```
User: "Add portfolio README section on payment design"

AI Plan:
1. Summarize authorize-early / capture-late flow
2. Note mock rail vs Stripe stub
3. Link to payment_canister + smoke_tests.md
4. Add sequence diagram or bullet flow
5. Verify no claim of real money movement

Does this plan look right?
```

---

## Context Files

**Load these ONLY when needed** (to save context window):

| File | When to Load |
|------|--------------|
| `agent_docs/tech_stack.md` | Stack questions, project structure |
| `agent_docs/code_patterns.md` | Components, canister patterns, Zustand |
| `agent_docs/project_brief.md` | Conventions, quality gates |
| `agent_docs/product_requirements.md` | Original PRD acceptance criteria (**historical reference**) |
| `agent_docs/testing.md` | Manual demo checklist, Jest, smoke tests |
| `agent_docs/canister_reference.md` | Canister APIs, Motoko patterns |
| `agent_docs/spike_in_app_navigation.md` | In-app navigation spike (**deferred**) |
| `agent_docs/post_mvp_backlog.md` | Ideas **beyond portfolio scope** |
| `docs/ARCHITECTURE.md` | When added — hybrid storage + data flow (portfolio) |
| `docs/DECISIONS.md` | When added — ADRs / interview trade-offs |
| `docs/DEMO.md` | When added — interview demo script |
| `docs/INTERVIEW_PREP.md` | STAR stories, pitches, dry-run checklist |
| `docs/RESUME_LINKEDIN.md` | Resume / LinkedIn copy-paste |
| `docs/PORTFOLIO_CHECKLIST.md` | **Your** in-person todos + Phase 6 lane boosts |

---

## Current State (UPDATE THIS!)

**Last Updated:** 2026-10-06  
**Working On:** Portfolio Phase 5 — interview prep (STAR scripts in `docs/INTERVIEW_PREP.md`)

### End-to-end ride loop (verified locally, web)

Full flow smoke-tested: **request → authorize payment → match → accept → start → complete → receipt** (rider and driver). Payment gates matching; capture runs inside `completeRide`; both parties see **`ReceiptScreen`** with fare breakdown and on-chain proof.

- **Rider:** `RequestScreen` → `authorizeMockPayment` → `WaitingScreen` (tracking) → `ReceiptScreen` on `#completed`
- **Driver:** accept → `DriverEnRouteScreen` → complete → `ReceiptScreen`
- **CLI / canister checks:** `ridefair-canisters/docs/smoke_tests.md` (Tests A–B passed)

### Payments & receipts (done)

- **`payment_canister`:** Rail-agnostic mock settlement — `authorizePayment` (20% buffer), `verifyAuthorization`, `capturePayment`, `releasePayment`, `getPayment*`, SHA256 receipt proof on capture. Stripe / ICP ledger rails stubbed (`#stripe`, `#icpLedger` return not enabled).
- **`ride_canister`:** Match/start gated on `#authorized` payment; capture inside `completeRide` (ride completes even if capture → `#failed`); release on cancel / no drivers. **`getRide`** participant-only; **`getMyRides`** indexed by user.
- **Frontend:** `services/payment.ts`, payment actor in `icp.ts`; **`FareBreakdownCard`**, **`ReceiptScreen`** in both stacks.

### Receipt & ride history (Phase 3c — done)

Transparent receipts are **discoverable, shareable, and test-covered**:

| Slice | Delivered |
|-------|-----------|
| **1 — History** | `RideHistoryScreen`, `rideHistory.ts`, Past rides / Ride history entry points |
| **2 — Polish** | Share receipt, copy verification code, proof expand/collapse, driver industry callout |
| **3 — Tests** | `fare.test.ts` (6 cases), Jest + `npm test` |
| **4 — Docs** | Phase 3c manual checklist in `agent_docs/testing.md` |

**Manual verify:** `agent_docs/testing.md` → *Phase 3c — Receipt, history & share*

### Active ride, navigation, and tracking

- **Driver — `DriverEnRouteScreen`:** External system maps for navigation; **`startRide`** / **`completeRide`** wired; proximity prompts (~50 m).
- **Rider — `WaitingScreen`:** **`LiveTrackingView`** + **`TrackingMap`** (native Mapbox; web placeholder).
- **Maps / bundling:** Native uses `@rnmapbox/maps`. Web loads Mapbox GL only from `Map.web.tsx` / `TrackingMap.web.tsx` (CDN), so the native bundle stays split.
- **Demo location (web):** Rider chips are landmarks (Dupont Circle, Arlington Cemetery, Navy Yard, and others). Driver chips are ~0.5 km from the same landmarks so matching still works. Stored per browser profile. **Navigate** on web opens Google Maps with an explicit origin.
- **In-app turn-by-turn:** Deferred — external maps (Option C) is sufficient for portfolio demo.

### Canisters and backend

- **Canister set:** `user_canister`, `driver_canister`, `location_canister`, `ride_canister`, **`payment_canister`**. Shared **`types.mo`**. Cross-canister IDs are hardcoded; **`npm run demo`** rewrites them after deploy (see Local Dev Checklist).
- **GPS aggregator** (`gps-aggregator/`) — Express + WebSocket :3001, PostgreSQL + geohash; runs **locally** for demo.
- **Matching (B1)** — client-side **`orchestrator.runMatching`**; B2 backend orchestrator deferred.
- **Tooling** — ESLint, Prettier, Husky, lint-staged, Jest, typecheck.

### Foundation (summary)

- **Frontend** — Expo app in **`frontend/`**; Zustand; RiderStack / DriverStack; NFID auth; mode toggle.
- **Canisters** — Motoko in **`ridefair-canisters/`**; local `dfx deploy` (mainnet optional for portfolio).
- **Passenger flow** — Rider home → RequestScreen → authorize + match → WaitingScreen → ReceiptScreen.
- **Driver flow** — DriverHomeScreen: Go Online, IncomingRideCard → DriverEnRouteScreen → ReceiptScreen.
- **Branch:** `cursor/phase-3-mock-payments-receipts` (Phase 3c work pushed).

**Blocked By:** None technically; live beta blocked by regulatory path (intentional portfolio pivot).

**Next Up (portfolio):**
1. **Your actions** — [`docs/PORTFOLIO_CHECKLIST.md`](docs/PORTFOLIO_CHECKLIST.md) (pitch aloud, screenshots, LinkedIn, Loom)
2. Explore **Phase 6 lanes** in the same doc (full-stack / backend / web3) — pick one primary boost
3. Rehearse [`docs/INTERVIEW_PREP.md`](docs/INTERVIEW_PREP.md)

---

## Roadmap

### Completed — Technical MVP (Phases 1–3)

**Phase 1: Foundation**
- [x] Dev environment, canisters, React Native, NFID, Zustand, pre-commit hooks

**Phase 2: Core Features**
- [x] GPS aggregator, location/ride canisters, rider/driver flows, live tracking, en-route UX

**Phase 3: Payments & Receipts**
- [x] `payment_canister`, mock authorize/capture/release, receipt screen
- [x] Phase 3c: ride history, share/copy, fare tests, manual checklist

### Active — Portfolio Polish (Phase 4)

- [x] README (employer-facing quick start + architecture summary)
- [x] `docs/ARCHITECTURE.md` — hybrid storage + mermaid payment/ride sequence
- [x] `docs/DECISIONS.md` — 8 ADRs
- [x] `docs/DEMO.md` — interview demo script
- [x] `docs/CANISTER_API_TOUR.md` — backend API narrative + smoke map
- [x] Phase 3 polish — engineering signals in README; payment story depth
- [x] `docs/RESUME_LINKEDIN.md` — resume bullets + LinkedIn Featured copy
- [x] `docs/INTERVIEW_PREP.md` — STAR stories, pitches, dry-run checklist
- [ ] Screenshots or GIF of receipt + history flow
- [ ] Optional: 2–3 min Loom/video walkthrough
- [x] Merge PR #3 → `main`; tag `portfolio-v1.0`

### Deferred — Live Product (not portfolio scope)

Do **not** build unless explicitly requested for a new direction:

- [ ] Checkr / background checks
- [ ] Firebase push notifications
- [ ] TestFlight / Play Internal Testing + beta cohort (8 drivers, 15 riders)
- [ ] 20+ live test rides + PRD success metrics
- [ ] Stripe Connect production payouts
- [ ] Railway/hosted PostgreSQL + production GPS aggregator
- [ ] ICP mainnet deploy (optional nice-to-have for ICP-focused roles)
- [ ] B2 backend orchestrator (`POST /match-ride`, accept timeout, retries)
- [ ] In-app turn-by-turn navigation
- [ ] Emergency button / post-ride survey / Sentry

*Original PRD metrics and beta criteria remain in `agent_docs/product_requirements.md` and `docs/CabFair_PRD_MVP_v1.2.md` for historical reference (product was later renamed RideFair).*

---

## Interview Story Bank

Full STAR scripts + pitches: **[`docs/INTERVIEW_PREP.md`](docs/INTERVIEW_PREP.md)**.

1. **Hybrid architecture** — why receipts on-chain, GPS off-chain, PII never on-chain
2. **Payment design** — authorize before match, capture on complete, failed capture still completes ride
3. **Ride canister hardening** — participant-only reads, `getMyRides` index
4. **Cross-platform maps** — native vs web bundling to avoid pulling Mapbox on web
5. **Scope pivot** — regulatory constraints → portfolio MVP with honest boundaries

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
| Credit cards | Stripe (stubbed in demo) | PCI compliance |

### Canister Overview
1. **user_canister** — Auth, profiles, mode toggle
2. **driver_canister** — Driver profiles, approval, online status
3. **location_canister** — Geohash index, matching algorithm
4. **ride_canister** — Ride state machine, fare calculation
5. **payment_canister** — Authorize/capture/release, receipt proofs (mock rail live)

### Mode System
- **Rider Mode**: Blue theme (#1976D2), "Where to?" home screen
- **Driver Mode**: Green theme (#2C5F2D), "Go Online" toggle
- Toggle at top of screen, persists across sessions
- Driver mode requires `isApproved: true` from driver_canister (manual/dev approval OK for demo)

---

## What NOT To Do

### Portfolio focus
- ❌ Do NOT add live-ops features (Checkr, push, beta recruitment, Stripe Connect) without explicit request
- ❌ Do NOT imply real money movement or live TNC operation in README/UI
- ❌ Do NOT chase PRD closed-beta metrics (20 rides, 8 drivers, etc.) — wrong success bar now
- ❌ Do NOT over-build (Android parity, hosted infra, mainnet) before README + demo narrative exist

### General
- ❌ Do NOT delete files without explicit confirmation
- ❌ Do NOT modify canister schemas without backup plan
- ❌ Do NOT skip tests for "simple" changes
- ❌ Do NOT bypass failing tests or pre-commit hooks
- ❌ Do NOT use deprecated libraries or patterns

### RideFair-Specific
- ❌ Do NOT store PII (SSN, criminal records) on-chain — EVER
- ❌ Do NOT use crypto jargon in UI ("wallet", "ICP", "canister")
- ❌ Do NOT implement surge pricing — fixed transparent rates only
- ❌ Do NOT call ICP canisters for real-time GPS — use off-chain WebSocket
- ❌ Do NOT skip the mode toggle — users must always know which mode they're in

### Code Quality
- ❌ Do NOT use `any` type — use `unknown` with type guards
- ❌ Do NOT put business logic in route handlers — use services/
- ❌ Do NOT add new npm packages without checking package.json first

---

## Local Dev Checklist (Web Demo)

Use this for portfolio demos and smoke verification.

### 1. Start the demo

From the repo root, with Node, dfx, and Docker (or a local Postgres via `gps-aggregator/.env`):

```bash
npm run demo
```

This starts or reuses Postgres, the ICP replica, the GPS aggregator (`:3001`), and the web app at **`http://localhost:8081`** (proxy; Expo’s `:8082` is internal). It rewrites canister IDs in `frontend/src/services/icp.ts` and the Motoko cross-canister references, and redeploys any canister whose ID changed.

Ctrl+C stops the web app and aggregator. Postgres and the replica keep running. Run `npm run demo:stop` before shutting down the computer so the replica saves its data cleanly.

If the computer restarted while the replica was running, `npm run demo` repairs the incomplete replica data (keeping accounts and rides). If that fails, it resets to a fresh replica and moves the old data to `ridefair-replica-backup` under the dfx data directory (Linux: `~/.local/share/dfx/ridefair-replica-backup`; latest copy only). Logic lives in `scripts/replica-state.mjs`; tests run with `npm run test:scripts`.

**By hand** (three terminals), if you are not using the script:

| Terminal | Directory | Command |
|----------|-----------|---------|
| 1 — ICP | `ridefair-canisters/` | `dfx start --background` then `dfx deploy` |
| 2 — Web app | `frontend/` | `npm run web:dev` |
| 3 — GPS | `gps-aggregator/` | `npm run dev` (requires **PostgreSQL** — see `gps-aggregator/.env.example`) |

`:8081` is the canonical URL for ICP + GPS proxy.

### 2. After `dfx start --clean`

Canister IDs change. Run `npm run demo` again — it reads `dfx canister id` and updates:

- `frontend/src/services/icp.ts` → `CANISTER_IDS`
- `user_canister` and `location_canister` → driver canister id
- `ride_canister` → payment canister id
- `payment_canister` → ride canister id

Then it redeploys the Motoko files that changed.

### 3. Sanity checks

```bash
dfx ping
curl http://127.0.0.1:3001/health
curl "http://localhost:8081/gps/drivers/nearby?lat=38.9072&lon=-77.0369"
curl "http://localhost:8081/api/v2/status"
```

### 4. Portfolio demo (two browsers)

1. **Rider tab** — sign in, set pickup/dropoff, confirm ride.
2. **Driver tab** — different identity, Driver mode, approved, **Go Online**.
3. Complete ride → both see **ReceiptScreen** → open **Past rides** / **Ride history** → share/copy proof.

See `agent_docs/testing.md` → *Phase 3c* and `ridefair-canisters/docs/smoke_tests.md`.

### 5. Common errors

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `Failed to decode CBOR` | Hitting `:8082` instead of proxy | Use `:8081` |
| `GPS aggregator error: 502` | Aggregator not running | `cd gps-aggregator && npm run dev` |
| `Only ride_canister may perform this action` | Stale payment canister ID | Sync IDs + redeploy |
| `No drivers available` | No driver online near pickup | Driver: Go Online |
| `Failed to initialize PocketIC ... 400 Bad Request` (repeats forever) | Replica data incomplete after an unclean shutdown | `npm run demo` repairs it (or resets + backs up); `dfx start` by hand cannot |

---

## Commands Reference

```bash
# Portfolio demo (from repo root)
npm run demo
npm run demo:stop   # stop the replica cleanly before shutdown

# Frontend (from frontend/)
npm run web:dev
npm run lint && npm run typecheck && npm test

# ICP (from ridefair-canisters/)
dfx start --background && dfx deploy

# GPS (from gps-aggregator/)
npm run dev

# Optional: native / mainnet (not required for portfolio)
# npm run ios | npm run android
# dfx deploy --network ic
```

---

## Questions to Ask Before Starting Any Task

1. Does this help the **portfolio narrative** (demo, docs, tests, clarity)?
2. Is this **deferred live-ops scope** disguised as polish? (If yes, skip unless requested.)
3. Does this touch ICP or off-chain? (Different patterns apply.)
4. How will a **reviewer or interviewer** verify this? (README step, test, or screenshot.)
5. Does this affect both Driver and Rider modes? (Usually yes for UI changes.)

---

*This document is the single source of truth. Update "Current State" after portfolio milestones. Original PRD and beta plans live in `agent_docs/` and `docs/` for reference — not as active build targets.*
