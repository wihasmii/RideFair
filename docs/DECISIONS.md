# Architecture Decisions — RideFair

Short ADR-style notes for interviews. Each entry: **context → decision → consequences**.

---

## 1. Hybrid on-chain / off-chain storage

**Context:** Putting live GPS on ICP is expensive and slow; putting receipts only off-chain loses the transparency story.

**Decision:** Profiles, rides, payments, and receipt proofs on Motoko canisters. Real-time GPS in PostgreSQL + WebSocket aggregator. PII never on-chain.

**Consequences:** Clear interview story; operational complexity (two systems); local demo needs Postgres + dfx.

---

## 2. Authorize early, capture late

**Context:** Charging only after `completeRide` allows free rides if payment fails after service delivery.

**Decision:** Authorize (hold) estimated fare + ~20% buffer after `requestRide`, before matching. Capture inside `completeRide`. Release on cancel / no drivers.

**Consequences:** Match/start gated on `#authorized`. Requires payment_canister + inter-canister calls. Mock rail simulates delay; Stripe stubbed for later.

---

## 3. Capture failure does not block ride completion

**Context:** At dropoff, blocking “complete” on payment success traps the driver in-app.

**Decision:** Ride may enter `#completed` even if capture fails; payment marked `#failed`; receipt shows follow-up messaging.

**Consequences:** Honest UX; collections/retry deferred; good production-shaped failure story for interviews.

---

## 4. Rail-agnostic payment canister

**Context:** Want a path to Stripe (and later on-chain rails) without rewriting ride logic.

**Decision:** `PaymentRail` enum (`#mock`, `#stripe`, `#icpLedger`). Mock implemented; others return not-enabled.

**Consequences:** Clean extension point; demo uses mock only — say so in README/UI (no “real card charged” claims).

---

## 5. Client-side matching (B1), not backend orchestrator

**Context:** Full matching service needs retries, timeouts, push — weeks of work.

**Decision:** Frontend `orchestrator.runMatching` after authorize: nearby → nearest → `matchDriver`.

**Consequences:** Demoable with two browsers; weak if drivers leave the app; B2 deferred for portfolio.

---

## 6. Participant-only ride reads + user ride index

**Context:** Open `getRide` leaks trip data; scanning all rides for history is O(n).

**Decision:** Restrict `getRide` to passenger/driver; maintain `UserId → [rideId]` for `getMyRides` (rebuild on upgrade).

**Consequences:** Safer demo; history screens stay fast; upgrade hooks must rebuild index.

---

## 7. External maps for driver navigation (Option C)

**Context:** In-app Mapbox Navigation is heavy and incomplete for web.

**Decision:** Deep-link to Apple/Google Maps; keep `@fleetbase/...` unused for now. Platform-split Map components so web doesn’t load native Mapbox.

**Consequences:** Enough for portfolio demo; navigation success metric not instrumented; spike doc retained as deferred.

---

## 8. Portfolio pivot over closed beta

**Context:** TNC / regulatory barriers block a credible live beta in the near term.

**Decision:** Treat RideFair as a documented technical MVP: mock payments, local infra, honest scope in AGENTS.md + README.

**Consequences:** Success bar = runnable demo + architecture clarity + tests — not 20 city rides. Live-ops features (Checkr, push, TestFlight cohort) explicitly deferred.
