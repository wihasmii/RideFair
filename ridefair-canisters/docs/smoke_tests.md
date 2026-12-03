# Canister Smoke Tests — RideFair

Manual **`dfx canister call`** checklist for local replica testing. Run from **`ridefair-canisters/`**.

**Scope:** `ride_canister` ↔ `payment_canister` integration (Phase 3a). Frontend and GPS aggregator are out of scope here.

---

## Prerequisites

```bash
cd ridefair-canisters
dfx ping                    # replica_health_status: "healthy"
dfx deploy ride_canister
dfx deploy payment_canister
```

### Verify inter-canister principals

After deploy (especially after `dfx start --clean`), IDs must match the hardcoded references in source:

```bash
dfx canister id ride_canister
dfx canister id payment_canister
```

| File | Constant | Must equal |
|------|----------|------------|
| `src/ride_canister/main.mo` | `payment_canister` actor id | `dfx canister id payment_canister` |
| `src/payment_canister/main.mo` | `ride_canister_id` (and `postupgrade` overwrite) | `dfx canister id ride_canister` |

Update source if mismatched, redeploy **both** canisters, then re-run this checklist.

---

## One-time setup

```bash
dfx identity new passenger --storage-mode=plaintext 2>/dev/null || true
dfx identity new driver --storage-mode=plaintext 2>/dev/null || true
export DRIVER="$(dfx identity get-principal driver)"
echo "Driver principal: $DRIVER"
```

Sample route (copy into each test session):

```bash
export PICKUP='record { lat = 38.9072 : float64; lon = -77.0369 : float64 }'
export DROPOFF='record { lat = 38.8951 : float64; lon = -77.0364 : float64 }'
export DIST='5.2'
export DUR='900'
```

**Identities used in these tests**

| Role | Identity | Calls |
|------|----------|-------|
| Passenger | `passenger` | `requestRide`, `authorizePayment`, `cancelRide` (passenger) |
| Driver | `driver` | `acceptRide`, `startRide`, `completeRide` |
| Orchestrator | `default` | `matchDriver`, `setNoDriversAvailable` |

Copy `estimatedFare` from each `requestRide` response into `authorizePayment` — do not hand-calculate unless debugging.

---

## Test A — No payment → match fails

- [ ] **A1.** `dfx identity use passenger`  
      `dfx canister call ride_canister requestRide "($PICKUP, $DROPOFF, $DIST, $DUR)"`  
      **Expect:** `variant { ok = … state = variant { requested } }`  
      Set `RIDE_ID='"ride_…"'` from response.

- [ ] **A2.** Skip `authorizePayment`.

- [ ] **A3.** `dfx identity use default`  
      `dfx canister call ride_canister matchDriver "($RIDE_ID, principal \"$DRIVER\")"`  
      **Expect:** `variant { err = "Payment not authorized: No payment authorization for this ride" }`

---

## Test B — Authorize → match succeeds

Use a **new** ride (fresh `requestRide`).

- [ ] **B1.** `dfx identity use passenger` → `requestRide` (same args as Test A). Set `RIDE_ID`.

- [ ] **B2.** `dfx canister call payment_canister authorizePayment \
      "($RIDE_ID, <estimatedFare from B1>, variant { mock })"`  
      **Expect:** `variant { ok = … status = variant { authorized } }`  
      Hold amount = `estimatedFare.total × 1.20`.

- [ ] **B3.** Optional: `getPaymentByRideId "($RIDE_ID)"` as passenger → payment exists.

- [ ] **B4.** `dfx identity use default` → `matchDriver "($RIDE_ID, principal \"$DRIVER\")"`  
      **Expect:** `variant { ok = … state = variant { matched } }`

---

## Test C — Full ride → capture + receipt proof

Continue from Test B (matched ride) or run B1–B4 first. Keep the same `RIDE_ID`.

- [ ] **C1.** `dfx identity use driver`  
      `dfx canister call ride_canister acceptRide "($RIDE_ID)"`  
      **Expect:** `state = variant { driverEnRoute }`

- [ ] **C2.** `dfx canister call ride_canister startRide "($RIDE_ID)"`  
      **Expect:** `state = variant { inProgress }`

- [ ] **C3.** `dfx canister call ride_canister completeRide "($RIDE_ID, $DIST, $DUR)"`  
      **Expect:** `state = variant { completed }`, `actualFare = opt …`

- [ ] **C4.** `dfx identity use passenger`  
      `dfx canister call payment_canister getPaymentByRideId "($RIDE_ID)"`  
      **Expect:** `status = variant { captured }`, `blockchainProof = opt "…"` (non-empty SHA256 hex)

---

## Test D — Cancel → release hold

New ride: B1 → B2 (request + authorize). Do **not** call `matchDriver`.

- [ ] **D1.** `dfx identity use passenger`  
      `dfx canister call ride_canister cancelRide "($RIDE_ID, \"Passenger cancelled\")"`  
      **Expect:** `state = variant { cancelled }`

- [ ] **D2.** `getPaymentByRideId "($RIDE_ID)"`  
      **Expect:** `status = variant { released }`

---

## Test E — No drivers → release hold

New ride: B1 → B2. Do **not** call `matchDriver`.

- [ ] **E1.** `dfx identity use default`  
      `dfx canister call ride_canister setNoDriversAvailable "($RIDE_ID)"`  
      **Expect:** `state = variant { noDriversAvailable }`

- [ ] **E2.** `dfx identity use passenger` → `getPaymentByRideId "($RIDE_ID)"`  
      **Expect:** `status = variant { released }`

---

## Test F — Capture over hold → ride completes, payment fails

Proves `completeRide` still finishes when capture exceeds the 20% authorization buffer.

New ride: request + authorize with **short** route:

```bash
export SHORT_DIST='1.0'
export SHORT_DUR='300'
```

- [ ] **F1.** `requestRide` + `authorizePayment` using `SHORT_DIST` / `SHORT_DUR` and its `estimatedFare`.

- [ ] **F2.** Run B4 → C1 → C2 (match, accept, start).

- [ ] **F3.** `dfx identity use driver`  
      `dfx canister call ride_canister completeRide "($RIDE_ID, 50.0, 7200)"`  
      (actual fare far above hold)  
      **Expect ride:** `state = variant { completed }`  
      **Expect payment (`getPaymentByRideId`):** `status = variant { failed }`

---

## Quick reference — expected errors

| Situation | Substring in `err` |
|-----------|-------------------|
| Match without auth | `Payment not authorized` |
| Wrong caller on `getPaymentByRideId` | `Not authorized to view this payment` |
| `verifyAuthorization` from wrong canister | `Only ride_canister may perform this action` (wiring bug) |
| Match wrong state | `Ride must be in #requested state` |

---

## After a clean replica

```bash
dfx start --clean --background
dfx deploy ride_canister
dfx deploy payment_canister
# Fix principal IDs in source if needed, redeploy both
# Re-run Tests A–F
```

Update `frontend/src/services/icp.ts` **`CANISTER_IDS`** if local IDs changed.

---

*Last updated: Phase 3a payment integration. Tests A–B verified manually.*
