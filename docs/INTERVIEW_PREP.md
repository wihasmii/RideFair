# Interview Prep — RideFair (Phase 5)

Practice kit for behavioral + technical interviews. Pair with `[DEMO.md](DEMO.md)` and `[CANISTER_API_TOUR.md](CANISTER_API_TOUR.md)`.

**Repo:** [https://github.com/wihasmii/CabFair](https://github.com/wihasmii/CabFair) · **Tag:** `portfolio-v1.0`

---

## 30-second pitch

> RideFair is a portfolio MVP for transparent rideshare economics. Riders and drivers see the same itemized fare, and after a mock payment capture you get a verification hash on the receipt. I used Motoko canisters on ICP for rides and settlement, and Node plus Postgres for live GPS — because real-time location doesn’t belong on-chain. It’s not a live TNC; I pivoted from closed-beta plans because of regulatory constraints and focused on a production-shaped system I can demo and explain.

---



## 2-minute deep dive (pick one)



### Option A — Payments (recommended for backend lean)

> Early on I almost charged only at trip end. That allows free rides if payment fails after service. So I modeled authorize-early / capture-late: after requestRide the passenger authorizes a hold of about 120% of the estimate; matching is blocked until that hold exists. Capture runs inside completeRide. If capture fails, the ride still completes and payment is marked failed — the driver isn’t stuck at dropoff. The payment canister is rail-agnostic: mock works today, Stripe is stubbed. Happy to walk the smoke tests or the sequence diagram in ARCHITECTURE.md.



### Option B — Matching / hybrid data

> Matching needs nearby drivers in seconds. Putting every GPS ping on ICP would be expensive and slow, so an off-chain aggregator stores locations and serves nearby queries; the ride canister records the assignment for both parties. Today matching is client-side B1 after authorize — good enough for a demo, not for production retries. Next step would be a small orchestrator with accept timeouts and push.

---



## “If I had two more weeks”

Prioritized, honest:

1. **Stripe test mode** — real authorize/capture against test cards on the existing rail API
2. **Push notifications** — driver offer alerts so matching isn’t “eye on the app”
3. **Hosted GPS aggregator** — Railway Postgres + aggregator so demos aren’t laptop-only

Explicitly still deferred: Checkr, TestFlight beta cohort, in-app turn-by-turn, production Stripe Connect payouts.

---



## STAR stories (5)

Practice out loud until each is ~90–120 seconds.

### 1. Hybrid storage — why GPS isn’t on-chain


|       |                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S** | Building a rideshare MVP that needed both verifiable receipts and live driver location.                                                                                   |
| **T** | Decide where each data type lives so the system is trustworthy *and* practical.                                                                                           |
| **A** | Put profiles, rides, payments, and receipt proofs on Motoko canisters. Kept real-time GPS in PostgreSQL + WebSocket. Banned PII from chain. Documented the split in ADRs. |
| **R** | Clear architecture story for interviews; local demo stays fast; no false claim that “everything is on blockchain.”                                                        |


**Probe answers:** Cycles/cost, latency, privacy, what *does* need immutability (receipts).

---



### 2. Payment design — authorize / capture / failure


|       |                                                                                                                                                                                                          |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S** | Initial idea was “pay when the ride completes.”                                                                                                                                                          |
| **T** | Prevent free rides without trapping drivers if settlement fails.                                                                                                                                         |
| **A** | Authorize hold after request, before match (~20% buffer). Gate match/start on `#authorized`. Capture inside `completeRide`. On capture failure: ride `#completed`, payment `#failed`, receipt messaging. |
| **R** | Settlement path is demoable via UI and CLI smoke tests; failure mode is explicit and product-shaped.                                                                                                     |


**Probe answers:** Why 20% buffer; who may call `capturePayment` (ride canister); mock vs Stripe stub.

---



### 3. Ride canister hardening — access + history index


|       |                                                                                                                                         |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **S** | Needed receipt history for both modes without leaking other users’ trips.                                                               |
| **T** | Secure `getRide` and make `getMyRides` efficient.                                                                                       |
| **A** | Restricted `getRide` to passenger or assigned driver. Added `UserId → [rideId]` index, maintained on request/match, rebuilt on upgrade. |
| **R** | History screens work for both parties; participant-only reads are a concrete security decision, not hand-waving.                        |


**Probe answers:** Upgrade rebuild; cancel/no-drivers release path still consistent.

---



### 4. Cross-platform maps bundling


|       |                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **S** | Web is the primary demo path; native Mapbox breaks or bloats the web bundle.                                                          |
| **T** | Keep maps on native without poisoning web.                                                                                            |
| **A** | Platform-specific modules (`Map.native.tsx` / `Map.web.tsx`, TrackingMap, initMapbox). Driver navigation uses system maps (Option C). |
| **R** | Web demo runs without pulling `@rnmapbox/maps`; native path preserved for later.                                                      |


**Probe answers:** Metro resolution; why not Fleetbase in-app nav yet.

---



### 5. Scope pivot — regulatory → portfolio MVP


|       |                                                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **S** | PRD aimed at closed beta (TestFlight, Checkr, real testers).                                                                                                       |
| **T** | TNC/regulatory barriers made a credible live beta impractical near-term.                                                                                           |
| **A** | Reframed success: runnable demo, architecture docs, ADRs, tests, honest scope. Deferred live-ops features. Merged to `main` with portfolio README and resume copy. |
| **R** | Project remains strong hiring evidence; avoids overselling a product I can’t legally operate yet.                                                                  |


**Probe answers:** What you’d ship first if licensing cleared; what you learned about scoping.

---



## Common interviewer questions → pointers


| Question                   | Point to                                                    |
| -------------------------- | ----------------------------------------------------------- |
| Walk me through the system | ARCHITECTURE.md hybrid diagram + sequence                   |
| How do payments work?      | STAR #2 + CANISTER_API_TOUR.md                              |
| How do you test?           | `npm test` (fare) + smoke_tests.md                          |
| What’s incomplete?         | “If I had two more weeks” + Deferred in AGENTS.md           |
| Why Motoko / ICP?          | Receipts + settlement trust; not “crypto for crypto’s sake” |
| Scaling matching?          | B1 vs B2 in DECISIONS.md                                    |


---



## Dry-run checklist (Day-of)

- [ ] 30s pitch once, timed  
- [ ] One STAR story cold (no notes)  
- [ ] Open README + ARCHITECTURE on laptop  
- [ ] Know: authorize before match; capture in complete; GPS off-chain; not a live TNC  
- [ ] Optional: services up for live demo (`docs/DEMO.md`)

---



## Related files


| File                                         | Use                                         |
| -------------------------------------------- | ------------------------------------------- |
| [DEMO.md](DEMO.md)                           | Live walkthrough script                     |
| [CANISTER_API_TOUR.md](CANISTER_API_TOUR.md) | Backend deep dive                           |
| [DECISIONS.md](DECISIONS.md)                 | ADR backup for probes                       |
| [RESUME_LINKEDIN.md](RESUME_LINKEDIN.md)     | What you claimed on paper — stay consistent |


