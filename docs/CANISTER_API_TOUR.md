# Canister API Tour — RideFair

Backend-leaning walkthrough of the settlement path. For copy-paste `dfx` commands and pass/fail expectations, use [`../ridefair-canisters/docs/smoke_tests.md`](../ridefair-canisters/docs/smoke_tests.md).

---

## Mental model

Two canisters own the money story:

| Canister | Owns | Key methods |
|----------|------|-------------|
| `ride_canister` | Ride state machine, fare math, when money moves | `requestRide`, `matchDriver`, `acceptRide`, `startRide`, `completeRide`, `cancelRide`, `getRide`, `getMyRides` |
| `payment_canister` | Holds, captures, releases, proof hash | `authorizePayment`, `verifyAuthorization`, `setDriverForPayment`, `capturePayment`, `releasePayment`, `getPaymentByRideId` |

Matching may call into payment to **verify** authorization and attach a driver. **Capture** is only invoked from `completeRide` (ride canister as trusted caller).

---

## Ordered API narrative

1. **Passenger** `requestRide(pickup, dropoff, distanceKm, durationSec)`  
   → `#requested` + `estimatedFare`

2. **Passenger** `authorizePayment(rideId, estimatedFare, #mock)`  
   → hold ≈ fare × 1.20, status `#authorized`

3. **Orchestrator** (demo: default identity / client B1) `matchDriver(rideId, driverId)`  
   → fails if not authorized; on success `#matched` + payment learns driver

4. **Driver** `acceptRide` → `#driverEnRoute` → `startRide` → `#inProgress`  
   (start may re-check authorization)

5. **Driver** `completeRide(rideId, distance, duration)`  
   → actual fare → `capturePayment`  
   → success: `#captured` + `blockchainProof`  
   → capture fail: ride still `#completed`, payment `#failed`

6. **Either party** `getRide` / `getMyRides` + `getPaymentByRideId`  
   → receipt UI / history

**Cancel / no drivers:** `releasePayment` so the hold does not stick.

---

## Smoke tests map

| Test | Proves |
|------|--------|
| **A** | Match blocked without authorize |
| **B** | Full authorize → match → accept → start → complete → capture |
| *(see smoke doc)* | Release / over-hold / failure paths as listed there |

Run after every payment or ride canister change, and after `dfx start --clean` + ID sync.

---

## Interview sound bites

- “Authorize early so we never match a free ride.”
- “Capture is inside completeRide; the ride canister is the only caller allowed to settle.”
- “If capture fails, the trip still completes — payment goes to failed and the receipt says so.”
- “Rails are pluggable: mock today, Stripe stubbed for later.”

---

## Related docs

- [ARCHITECTURE.md](ARCHITECTURE.md) — diagrams + sequence  
- [DECISIONS.md](DECISIONS.md) — ADRs 2–4 (payments)  
- [DEMO.md](DEMO.md) — UI-level interview script  
- [smoke_tests.md](../ridefair-canisters/docs/smoke_tests.md) — CLI checklist  
